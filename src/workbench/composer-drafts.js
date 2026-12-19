/**
 * Composer Draft Persistence (Ch25).
 * Opt-in LRU (max 30 sessions) draft storage under localStorage['obsidian-prism-dsh:drafts'].
 */

const DRAFT_KEY = 'obsidian-prism-dsh:drafts'
const MAX_DRAFTS = 30

export function createDraftStore(storage) {
  const getSt = () => storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)
  let lastAt = 0

  function readAll() {
    try {
      const raw = getSt()?.getItem?.(DRAFT_KEY)
      const parsed = raw ? JSON.parse(raw) : null
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }

  function writeAll(map) {
    try {
      const entries = Object.entries(map)
        .filter(([, v]) => v && typeof v.text === 'string' && v.text.length > 0)
        .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
        .slice(0, MAX_DRAFTS)
      const next = Object.fromEntries(entries)
      getSt()?.setItem?.(DRAFT_KEY, JSON.stringify(next))
    } catch {
      /* ignore quota errors */
    }
  }

  return {
    get(sessionKey) {
      const map = readAll()
      return map[sessionKey]?.text || ''
    },
    set(sessionKey, text) {
      if (!sessionKey) return
      const map = readAll()
      const clean = String(text || '')
      if (!clean.trim()) delete map[sessionKey]
      else {
        const at = Math.max(Date.now(), lastAt + 1)
        lastAt = at
        map[sessionKey] = { text: clean, at }
      }
      writeAll(map)
    },
    remove(sessionKey) {
      if (!sessionKey) return
      const map = readAll()
      if (sessionKey in map) {
        delete map[sessionKey]
        writeAll(map)
      }
    },
    clearAll() {
      try { getSt()?.removeItem?.(DRAFT_KEY) } catch { /* ignore */ }
    },
  }
}

export function bindComposerDrafts() {
  const store = createDraftStore()
  let enabled = false
  let attached = false
  let timer = 0

  function currentKey() {
    if (typeof window === 'undefined') return 'home'
    return window.location?.pathname + window.location?.search || 'home'
  }

  function onInput(event) {
    if (!enabled) return
    const target = event?.target
    if (!target?.closest?.('[data-composer-card]')) return
    const value = typeof target.value === 'string' ? target.value : (target.textContent || '')
    const key = currentKey()
    if (timer) window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      timer = 0
      store.set(key, value)
    }, 220)
  }

  function onKeyDown(event) {
    if (!enabled) return
    const target = event?.target
    if (!target?.closest?.('[data-composer-card]')) return
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      store.remove(currentKey())
    }
  }

  function onFocusIn(event) {
    if (!enabled) return
    const target = event?.target
    if (!target?.closest?.('[data-composer-card]')) return
    const currentVal = typeof target.value === 'string' ? target.value : (target.textContent || '')
    if (currentVal.trim()) return
    const saved = store.get(currentKey())
    if (!saved) return
    if (typeof target.value === 'string') {
      target.value = saved
      target.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }

  function attach() {
    if (attached || typeof document === 'undefined') return
    attached = true
    document.addEventListener('input', onInput, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('focusin', onFocusIn, true)
  }

  function detach() {
    if (attached && typeof document !== 'undefined') {
      attached = false
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('focusin', onFocusIn, true)
    }
    if (timer && typeof window !== 'undefined') { window.clearTimeout(timer); timer = 0 }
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
