/**
 * Low-overhead read/write-separated smooth typing caret for DSH composer.
 * Uses GPU transform: translate3d(...) and pauses completely when blurred, idle, or disabled.
 */

const CARET_STYLE_ATTR = 'data-opd-smooth-caret'

export function bindSmoothCaret() {
  let enabled = false
  let caretEl = null
  let mirrorEl = null
  let styleEl = null
  let rafId = 0
  let hideTimer = 0
  let activeEl = null
  let listenersAttached = false

  function ensureElements() {
    if (typeof document === 'undefined' || !document.body || !document.head) return false
    if (!styleEl || !styleEl.isConnected) {
      styleEl = document.createElement('style')
      styleEl.setAttribute(CARET_STYLE_ATTR, '1')
      styleEl.textContent = [
        '.opd-smooth-caret { position: fixed; top: 0; left: 0; width: 2px; border-radius: 2px; pointer-events: none; z-index: 9998; background: var(--dsw-alias-brand-primary, #3186ff); box-shadow: 0 0 8px color-mix(in srgb, var(--dsw-alias-brand-primary, #3186ff) 55%, transparent); opacity: 0; transition: transform 85ms cubic-bezier(0.22, 1, 0.36, 1), height 85ms ease, opacity 140ms ease; will-change: transform; }',
        '.opd-smooth-caret[data-visible="1"] { opacity: 1; }',
        '@media (prefers-reduced-motion: reduce) { .opd-smooth-caret { display: none !important; } }',
      ].join('\n')
      document.head.appendChild(styleEl)
    }
    if (!caretEl || !caretEl.isConnected) {
      caretEl = document.createElement('div')
      caretEl.className = 'opd-smooth-caret'
      caretEl.setAttribute('aria-hidden', 'true')
      document.body.appendChild(caretEl)
    }
    return true
  }

  function isComposerInput(el) {
    if (!el || typeof el.closest !== 'function') return false
    if (!el.closest('[data-composer-card]')) return false
    return el.tagName === 'TEXTAREA' || el.getAttribute?.('contenteditable') === 'true'
  }

  function measureTextarea(el) {
    if (!document.body) return null
    const cs = window.getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    if (!mirrorEl || !mirrorEl.isConnected) {
      mirrorEl = document.createElement('div')
      mirrorEl.setAttribute('aria-hidden', 'true')
      mirrorEl.style.cssText = 'position:fixed;top:-9999px;left:-9999px;visibility:hidden;white-space:pre-wrap;word-wrap:break-word;pointer-events:none;'
      document.body.appendChild(mirrorEl)
    }
    const copyProps = ['font', 'fontSize', 'fontFamily', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderLeftWidth', 'boxSizing']
    for (const prop of copyProps) mirrorEl.style[prop] = cs[prop]
    mirrorEl.style.width = `${rect.width}px`
    const pos = el.selectionEnd ?? el.value.length
    mirrorEl.textContent = el.value.slice(0, pos)
    const marker = document.createElement('span')
    marker.textContent = '\u200b'
    mirrorEl.appendChild(marker)
    const mRect = mirrorEl.getBoundingClientRect()
    const kRect = marker.getBoundingClientRect()
    const x = rect.left + (kRect.left - mRect.left) - el.scrollLeft
    const y = rect.top + (kRect.top - mRect.top) - el.scrollTop
    const h = Math.max(14, Math.min(34, kRect.height || parseFloat(cs.lineHeight) || 20))
    return { x, y, h }
  }

  function measureContentEditable() {
    const sel = window.getSelection?.()
    if (!sel || sel.rangeCount === 0) return null
    const range = sel.getRangeAt(0).cloneRange()
    range.collapse(true)
    const rects = range.getClientRects()
    const rect = rects?.[0]
    if (!rect || (rect.left === 0 && rect.top === 0)) return null
    return { x: rect.left, y: rect.top, h: Math.max(14, Math.min(34, rect.height || 20)) }
  }

  function scheduleMeasure() {
    if (!enabled || !activeEl || rafId) return
    rafId = window.requestAnimationFrame(() => {
      rafId = 0
      if (!enabled || !activeEl || !ensureElements()) return
      const pos = activeEl.tagName === 'TEXTAREA' ? measureTextarea(activeEl) : measureContentEditable()
      if (!pos) {
        caretEl.removeAttribute('data-visible')
        return
      }
      caretEl.style.height = `${pos.h}px`
      caretEl.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`
      caretEl.setAttribute('data-visible', '1')
      if (hideTimer) window.clearTimeout(hideTimer)
      hideTimer = window.setTimeout(() => {
        caretEl?.removeAttribute('data-visible')
      }, 2400)
    })
  }

  function onFocusIn(event) {
    if (isComposerInput(event.target)) {
      activeEl = event.target
      scheduleMeasure()
    }
  }

  function onFocusOut() {
    activeEl = null
    if (caretEl) caretEl.removeAttribute('data-visible')
  }

  function onActivity(event) {
    if (isComposerInput(event.target)) {
      activeEl = event.target
      scheduleMeasure()
    }
  }

  function attach() {
    if (listenersAttached || typeof document === 'undefined') return
    listenersAttached = true
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('focusout', onFocusOut, true)
    document.addEventListener('input', onActivity, true)
    document.addEventListener('keyup', onActivity, true)
    document.addEventListener('mouseup', onActivity, true)
  }

  function detach() {
    if (listenersAttached && typeof document !== 'undefined') {
      listenersAttached = false
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('focusout', onFocusOut, true)
      document.removeEventListener('input', onActivity, true)
      document.removeEventListener('keyup', onActivity, true)
      document.removeEventListener('mouseup', onActivity, true)
    }
    if (rafId && typeof window !== 'undefined') { window.cancelAnimationFrame(rafId); rafId = 0 }
    if (hideTimer && typeof window !== 'undefined') { window.clearTimeout(hideTimer); hideTimer = 0 }
    if (caretEl) { caretEl.remove(); caretEl = null }
    if (mirrorEl) { mirrorEl.remove(); mirrorEl = null }
    if (styleEl) { styleEl.remove(); styleEl = null }
    activeEl = null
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
