/**
 * Workbench Enhancer (Ch15 + Ch16):
 * - Manual fold/unfold pill on completed long code blocks (>= 40 lines)
 * - Right-edge conversation turn outline ticks with click jump & Alt+Up/Down navigation
 * Strictly reversible: removes every injected node & style on disable/dispose.
 */

const ENHANCER_ATTR = 'data-opd-enhancer'
const FOLD_MIN_LINES = 40

const ENHANCER_CSS = `
.opd-code-folded > code {
  display: block;
  max-height: 180px;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to bottom, #000 55%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 55%, transparent 100%);
}
.opd-fold-btn {
  position: absolute;
  top: 6px;
  right: 8px;
  z-index: 4;
  padding: 2px 8px;
  border-radius: var(--dsw-radius-xs, 6px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 86%, transparent);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  cursor: pointer;
}
.opd-fold-btn:hover {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary);
}
.opd-turn-rail {
  position: absolute;
  right: calc(var(--dsh-chat-end-inset, 0px) + 8px);
  top: 50%;
  transform: translateY(-50%);
  z-index: 15;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 3px;
  border-radius: 999px;
  corner-shape: round;
  pointer-events: auto;
}
.opd-turn-tick {
  width: 10px;
  height: 4px;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  padding: 0;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 55%, transparent);
  cursor: pointer;
  transition: width 140ms ease, background-color 140ms ease;
}
.opd-turn-tick:hover, .opd-turn-tick:focus-visible {
  width: 18px;
  background: var(--dsw-alias-brand-primary, #3186ff);
  outline: none;
}
`

export function bindWorkbenchEnhancer() {
  let foldEnabled = false
  let outlineEnabled = false
  let styleEl = null
  let railEl = null
  let observer = null
  let scanTimer = 0
  let keyAttached = false
  let activeTurnIdx = 0

  function ensureStyle() {
    if (typeof document === 'undefined' || !document.head) return
    if (!styleEl || !styleEl.isConnected) {
      styleEl = document.createElement('style')
      styleEl.setAttribute(ENHANCER_ATTR, '1')
      styleEl.textContent = ENHANCER_CSS
      document.head.appendChild(styleEl)
    }
  }

  function clearFolds() {
    if (typeof document === 'undefined') return
    document.querySelectorAll('.opd-fold-btn').forEach(btn => btn.remove())
    document.querySelectorAll('.opd-code-folded').forEach(pre => pre.classList.remove('opd-code-folded'))
  }

  function clearRail() {
    if (railEl) { railEl.remove(); railEl = null }
    if (typeof document !== 'undefined') {
      document.querySelectorAll('.opd-turn-rail').forEach(el => el.remove())
    }
  }

  function scanCodeBlocks() {
    if (!foldEnabled || typeof document === 'undefined') return
    const pres = document.querySelectorAll('[data-conversation-region="chat"] pre')
    for (const pre of pres) {
      if (pre.closest('[data-streaming="true"], [data-chat-running]')) continue
      if (pre.querySelector('.opd-fold-btn')) continue
      const code = pre.querySelector('code')
      const text = code?.textContent || pre.textContent || ''
      const lines = text.split('\n').length
      if (lines < FOLD_MIN_LINES) continue
      if (window.getComputedStyle(pre).position === 'static') {
        pre.style.position = 'relative'
      }
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'opd-fold-btn'
      btn.setAttribute('data-opd-owned', '1')
      btn.textContent = `↕ ${lines}L`
      btn.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        const folded = pre.classList.toggle('opd-code-folded')
        btn.textContent = folded ? `▸ ${lines}L` : `▾ ${lines}L`
      })
      pre.appendChild(btn)
    }
  }

  function getTurnNodes() {
    if (typeof document === 'undefined') return []
    return [...document.querySelectorAll('[data-conversation-region="chat"] [data-message-role="user"]')]
  }

  function scanOutline() {
    if (!outlineEnabled || typeof document === 'undefined' || !document.body) {
      clearRail()
      return
    }
    const turns = getTurnNodes()
    if (turns.length < 2) {
      clearRail()
      return
    }
    const chatRoot = document.querySelector('[data-conversation-region="chat"]:not([data-conversation-variant="embedded"])')
      || document.querySelector('[data-conversation-region="chat"]')
      || document.body
    if (!railEl || !railEl.isConnected || railEl.parentElement !== chatRoot) {
      if (railEl) railEl.remove()
      railEl = document.createElement('nav')
      railEl.className = 'opd-turn-rail'
      railEl.setAttribute('aria-label', 'Turn outline')
      railEl.setAttribute('data-opd-owned', '1')
      if (chatRoot === document.body) railEl.style.position = 'fixed'
      chatRoot.appendChild(railEl)
    }
    railEl.textContent = ''
    turns.slice(-24).forEach((el, idx) => {
      const tick = document.createElement('button')
      tick.type = 'button'
      tick.className = 'opd-turn-tick'
      const preview = (el.textContent || '').trim().slice(0, 60)
      tick.title = `#${idx + 1} ${preview}`
      tick.setAttribute('aria-label', `Jump to turn ${idx + 1}`)
      tick.addEventListener('click', () => {
        activeTurnIdx = idx
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
      railEl.appendChild(tick)
    })
  }

  function scheduleScan() {
    if (scanTimer || typeof window === 'undefined') return
    scanTimer = window.setTimeout(() => {
      scanTimer = 0
      scanCodeBlocks()
      scanOutline()
    }, 240)
  }

  function onKeyDown(event) {
    if (!outlineEnabled || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    const turns = getTurnNodes()
    if (turns.length === 0) return
    event.preventDefault()
    activeTurnIdx = event.key === 'ArrowUp'
      ? Math.max(0, activeTurnIdx - 1)
      : Math.min(turns.length - 1, activeTurnIdx + 1)
    turns[activeTurnIdx]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }

  function syncRuntime() {
    const anyOn = foldEnabled || outlineEnabled
    if (!anyOn) {
      if (observer) { observer.disconnect(); observer = null }
      if (scanTimer && typeof window !== 'undefined') { window.clearTimeout(scanTimer); scanTimer = 0 }
      if (keyAttached && typeof window !== 'undefined') { window.removeEventListener('keydown', onKeyDown); keyAttached = false }
      clearFolds()
      clearRail()
      if (styleEl) { styleEl.remove(); styleEl = null }
      return
    }
    ensureStyle()
    if (!foldEnabled) clearFolds()
    if (!outlineEnabled) clearRail()
    if (outlineEnabled && !keyAttached && typeof window !== 'undefined') {
      keyAttached = true
      window.addEventListener('keydown', onKeyDown)
    } else if (!outlineEnabled && keyAttached && typeof window !== 'undefined') {
      keyAttached = false
      window.removeEventListener('keydown', onKeyDown)
    }
    if (!observer && typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
      observer = new MutationObserver(scheduleScan)
      observer.observe(document.body, { childList: true, subtree: true })
    }
    scheduleScan()
  }

  return {
    apply(prefs) {
      foldEnabled = Boolean(prefs?.codeFold)
      outlineEnabled = Boolean(prefs?.turnOutline)
      syncRuntime()
    },
    dispose() {
      foldEnabled = false
      outlineEnabled = false
      syncRuntime()
    },
  }
}
