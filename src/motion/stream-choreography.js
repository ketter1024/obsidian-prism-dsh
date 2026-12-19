import { onOpdEvent } from '../core/bus.js'

const CHOREO_STYLE_ATTR = 'data-opd-stream-choreo'
const HIGHLIGHT_NAMES = ['opd-stream-f0', 'opd-stream-f1', 'opd-stream-f2', 'opd-stream-f3', 'opd-stream-f4']

/**
 * 5-step CSS.highlights ink fade-in for streaming text in DSH conversations.
 * Zero wrapper DOM nodes, zero forced layout reflow, automatic fallback if unsupported.
 */
export function bindStreamChoreography() {
  let enabled = false
  let observer = null
  let styleEl = null
  let stepTimer = 0
  let buckets = HIGHLIGHT_NAMES.map(() => [])

  function supportsHighlights() {
    return typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function'
  }

  function ensureStyle() {
    if (typeof document === 'undefined' || !document.head) return
    if (!styleEl || !styleEl.isConnected) {
      styleEl = document.createElement('style')
      styleEl.setAttribute(CHOREO_STYLE_ATTR, '1')
      styleEl.textContent = [
        '::highlight(opd-stream-f0) { color: color-mix(in srgb, var(--dsw-alias-label-primary) 26%, transparent); }',
        '::highlight(opd-stream-f1) { color: color-mix(in srgb, var(--dsw-alias-label-primary) 46%, transparent); }',
        '::highlight(opd-stream-f2) { color: color-mix(in srgb, var(--dsw-alias-label-primary) 66%, transparent); }',
        '::highlight(opd-stream-f3) { color: color-mix(in srgb, var(--dsw-alias-label-primary) 84%, transparent); }',
        '::highlight(opd-stream-f4) { color: var(--dsw-alias-label-primary); }',
      ].join('\n')
      document.head.appendChild(styleEl)
    }
  }

  function flushHighlights() {
    if (!supportsHighlights()) return
    for (let i = 0; i < HIGHLIGHT_NAMES.length; i++) {
      if (buckets[i].length > 0) CSS.highlights.set(HIGHLIGHT_NAMES[i], new Highlight(...buckets[i].slice(-32)))
      else CSS.highlights.delete(HIGHLIGHT_NAMES[i])
    }
  }

  function advance() {
    stepTimer = 0
    buckets.pop()
    buckets.unshift([])
    flushHighlights()
    if (buckets.some(b => b.length > 0)) {
      stepTimer = window.setTimeout(advance, 62)
    }
  }

  function pushTextNode(node, prevLen) {
    if (!supportsHighlights() || !node || node.nodeType !== 3) return
    const text = node.data || ''
    const start = Math.max(0, Math.min(prevLen || 0, text.length))
    if (text.length <= start) return
    try {
      const range = document.createRange()
      range.setStart(node, start)
      range.setEnd(node, text.length)
      buckets[0].push(range)
      if (buckets[0].length > 32) buckets[0].shift()
      flushHighlights()
      if (!stepTimer) stepTimer = window.setTimeout(advance, 62)
    } catch {
      /* range may fail during rapid unmounts */
    }
  }

  function attach() {
    if (observer || typeof document === 'undefined' || !supportsHighlights()) return
    ensureStyle()
    observer = new MutationObserver((mutations) => {
      if (!enabled) return
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target?.parentElement?.closest?.('[data-conversation-region="chat"] [data-streaming="true"], [data-conversation-region="chat"] [data-chat-running]')) {
          const oldLen = typeof m.oldValue === 'string' ? m.oldValue.length : 0
          pushTextNode(m.target, oldLen)
        }
      }
    })
    observer.observe(document.body, { characterData: true, characterDataOldValue: true, subtree: true })
  }

  function detach() {
    if (observer) { observer.disconnect(); observer = null }
    if (stepTimer && typeof window !== 'undefined') { window.clearTimeout(stepTimer); stepTimer = 0 }
    buckets = HIGHLIGHT_NAMES.map(() => [])
    if (supportsHighlights()) {
      for (const name of HIGHLIGHT_NAMES) CSS.highlights.delete(name)
    }
    if (styleEl) { styleEl.remove(); styleEl = null }
  }

  return {
    apply(nextEnabled) {
      enabled = Boolean(nextEnabled)
      if (enabled) attach()
      else detach()
    },
    dispose() {
      enabled = false
      detach()
    },
  }
}

const AURA_CSS = `
.opd-conv-aura {
  position: absolute;
  inset: auto 0 0 0;
  height: 150px;
  pointer-events: none;
  z-index: 2;
  opacity: 0;
  transition: opacity 420ms ease;
  background: radial-gradient(ellipse 68% 95% at 50% 108%, var(--opd-aura-color, transparent), transparent 72%);
}
.opd-conv-aura[data-active="1"] { opacity: 0.42; }
.opd-conv-aura[data-state="thinking"] { --opd-aura-color: rgba(139, 92, 246, 0.42); }
.opd-conv-aura[data-state="streaming"] { --opd-aura-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #3186ff) 44%, transparent); }
.opd-conv-aura[data-state="tool"] { --opd-aura-color: rgba(34, 211, 238, 0.36); }
.opd-conv-aura[data-state="error"] { --opd-aura-color: rgba(240, 97, 106, 0.42); }
.opd-conv-aura[data-state="complete"] { --opd-aura-color: rgba(69, 181, 138, 0.34); }
@media (prefers-reduced-motion: reduce) { .opd-conv-aura { transition: none; } }
`

export function createConvAura(React) {
  const h = React.createElement
  return function ConvAura({ enabled }) {
    const [state, setState] = React.useState('idle')
    const prevRef = React.useRef('idle')
    React.useEffect(() => {
      if (!enabled) { prevRef.current = 'idle'; setState('idle'); return undefined }
      let completeTimer = 0
      const off = onOpdEvent('session-state', (info) => {
        const next = info?.state || 'idle'
        const prev = prevRef.current
        if (next === 'idle' && (prev === 'thinking' || prev === 'streaming' || prev === 'tool')) {
          prevRef.current = 'complete'
          setState('complete')
          if (completeTimer) window.clearTimeout(completeTimer)
          completeTimer = window.setTimeout(() => { prevRef.current = 'idle'; setState('idle') }, 1400)
        } else {
          if (completeTimer) { window.clearTimeout(completeTimer); completeTimer = 0 }
          prevRef.current = next
          setState(next)
        }
      })
      return () => {
        off()
        if (completeTimer) window.clearTimeout(completeTimer)
      }
    }, [enabled])

    if (!enabled) return null
    const active = state !== 'idle' && state !== 'waiting'
    return h('div', { className: 'opd-conv-aura', 'data-state': state, 'data-active': active ? '1' : '0', 'aria-hidden': 'true' },
      h('style', { 'data-opd-aura-style': '1' }, AURA_CSS),
    )
  }
}
