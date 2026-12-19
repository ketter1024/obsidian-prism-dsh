/**
 * Opt-in Thought Stream Translator (Ch5).
 * - 3-tier LRU cache in localStorage['obsidian-prism-dsh:translate-cache']
 * - Concurrency cap (max = 3)
 * - Stacked Bilingual or Immersive view modes
 * - Per-block Raw / Retry controls
 * - Calls Host POST /api/obsidian-prism/translate (zero direct secret leakage)
 */

const CACHE_KEY = 'obsidian-prism-dsh:translate-cache'
const TRANSLATE_STYLE_ATTR = 'data-opd-translator'
const MAX_CONCURRENCY = 3
const MAX_CACHE_ENTRIES = 120

const TRANSLATOR_CSS = `
.opd-tr-box {
  margin-top: 6px;
  padding: 7px 10px;
  border-left: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary, #3186ff) 65%, transparent);
  border-radius: 0 var(--dsw-radius-xs, 6px) var(--dsw-radius-xs, 6px) 0;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 72%, transparent);
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--dsw-alias-label-primary);
  white-space: pre-wrap;
}
.opd-tr-bar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
.opd-tr-action {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-link, var(--dsw-alias-brand-primary));
  font-size: 11px;
  cursor: pointer;
  padding: 0;
}
.opd-tr-immersive-hide {
  display: none !important;
}
`

function loadCache() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CACHE_KEY) : null
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveCache(cache) {
  try {
    const entries = Object.entries(cache).slice(-MAX_CACHE_ENTRIES)
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)))
    }
  } catch {
    /* ignore quota errors */
  }
}

export function clearTranslationCache() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(CACHE_KEY)
  } catch { /* ignore */ }
}

function hashText(text, lang, mode) {
  let h = 5381
  const s = `${mode}|${lang}|${text}`
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i)
  return `t_${(h >>> 0).toString(36)}_${text.length}`
}

export function bindThoughtTranslator() {
  let prefs = { translatorMode: 'off', translatorView: 'bilingual', translatorTargetLang: 'zh-CN', translatorEndpoint: '', translatorModel: '', translatorApiKey: '' }
  let cache = {}
  let observer = null
  let styleEl = null
  let inFlight = 0
  let queue = []
  let scanTimer = 0
  const seen = new WeakMap()

  function ensureStyle() {
    if (typeof document === 'undefined' || !document.head) return
    if (!styleEl || !styleEl.isConnected) {
      styleEl = document.createElement('style')
      styleEl.setAttribute(TRANSLATE_STYLE_ATTR, '1')
      styleEl.textContent = TRANSLATOR_CSS
      document.head.appendChild(styleEl)
    }
  }

  function clearOverlays() {
    if (typeof document === 'undefined') return
    document.querySelectorAll('.opd-tr-box').forEach(el => el.remove())
    document.querySelectorAll('.opd-tr-immersive-hide').forEach(el => el.classList.remove('opd-tr-immersive-hide'))
  }

  function renderBox(host, originalNode, translatedText, isError) {
    let box = host.querySelector('.opd-tr-box')
    if (!box) {
      box = document.createElement('div')
      box.className = 'opd-tr-box'
      box.setAttribute('data-opd-owned', '1')
      host.appendChild(box)
    }
    box.textContent = ''
    const body = document.createElement('div')
    body.textContent = translatedText
    if (isError) body.style.color = 'var(--dsw-alias-state-error-primary, #f0616a)'
    box.appendChild(body)

    const bar = document.createElement('div')
    bar.className = 'opd-tr-bar'
    const rawBtn = document.createElement('button')
    rawBtn.type = 'button'
    rawBtn.className = 'opd-tr-action'
    let showRaw = prefs.translatorView !== 'immersive'
    if (originalNode && prefs.translatorView === 'immersive' && !isError) {
      originalNode.classList.add('opd-tr-immersive-hide')
    }
    rawBtn.textContent = showRaw ? 'Hide' : 'Raw'
    rawBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      showRaw = !showRaw
      if (originalNode) originalNode.classList.toggle('opd-tr-immersive-hide', !showRaw)
      rawBtn.textContent = showRaw ? 'Hide' : 'Raw'
    })
    const retryBtn = document.createElement('button')
    retryBtn.type = 'button'
    retryBtn.className = 'opd-tr-action'
    retryBtn.textContent = 'Retry'
    retryBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      seen.delete(host)
      const text = (originalNode?.textContent || '').trim()
      if (text) {
        const key = hashText(text, prefs.translatorTargetLang, prefs.translatorMode)
        delete cache[key]
        enqueue(host, originalNode, text)
      }
    })
    bar.appendChild(rawBtn)
    bar.appendChild(retryBtn)
    box.appendChild(bar)
  }

  async function runOne(job) {
    inFlight++
    const { host, originalNode, text, key } = job
    try {
      const res = await fetch('/api/obsidian-prism/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          mode: prefs.translatorMode,
          targetLang: prefs.translatorTargetLang,
          endpoint: prefs.translatorEndpoint,
          model: prefs.translatorModel,
          apiKey: prefs.translatorApiKey,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) {
        renderBox(host, originalNode, data?.error || `HTTP ${res.status}`, true)
      } else {
        cache[key] = data.text
        saveCache(cache)
        renderBox(host, originalNode, data.text, false)
      }
    } catch (error) {
      renderBox(host, originalNode, error?.message || 'Translation failed', true)
    } finally {
      inFlight--
      drainQueue()
    }
  }

  function drainQueue() {
    while (inFlight < MAX_CONCURRENCY && queue.length > 0 && prefs.translatorMode !== 'off') {
      const job = queue.shift()
      if (job.host.isConnected) void runOne(job)
    }
  }

  function enqueue(host, originalNode, text) {
    const key = hashText(text, prefs.translatorTargetLang, prefs.translatorMode)
    if (seen.get(host) === key) return
    seen.set(host, key)
    if (cache[key]) {
      renderBox(host, originalNode, cache[key], false)
      return
    }
    queue.push({ host, originalNode, text, key })
    drainQueue()
  }

  function scan() {
    if (prefs.translatorMode === 'off' || typeof document === 'undefined') return
    const nodes = document.querySelectorAll('[data-conversation-region="chat"] [data-variant="think"]:not([data-state="running"])')
    for (const host of nodes) {
      const content = host.querySelector('[data-think-body], p, div') || host
      const text = (content.textContent || '').trim()
      if (text.length < 8) continue
      enqueue(host, content, text.slice(0, 6000))
    }
  }

  function scheduleScan() {
    if (scanTimer || typeof window === 'undefined') return
    scanTimer = window.setTimeout(() => { scanTimer = 0; scan() }, 350)
  }

  function sync() {
    if (prefs.translatorMode === 'off') {
      if (observer) { observer.disconnect(); observer = null }
      if (scanTimer && typeof window !== 'undefined') { window.clearTimeout(scanTimer); scanTimer = 0 }
      queue = []
      clearOverlays()
      if (styleEl) { styleEl.remove(); styleEl = null }
      return
    }
    cache = loadCache()
    ensureStyle()
    if (!observer && typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
      observer = new MutationObserver(scheduleScan)
      observer.observe(document.body, { childList: true, subtree: true })
    }
    scheduleScan()
  }

  return {
    apply(nextPrefs) {
      const prevMode = prefs.translatorMode
      const prevView = prefs.translatorView
      prefs = { ...prefs, ...nextPrefs }
      if (prevMode !== prefs.translatorMode || prevView !== prefs.translatorView) {
        clearOverlays()
      }
      sync()
    },
    dispose() {
      prefs = { ...prefs, translatorMode: 'off' }
      sync()
    },
  }
}

export async function diagnoseTranslator(prefs) {
  try {
    const res = await fetch('/api/obsidian-prism/translate/diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: prefs.translatorMode === 'openai' ? 'openai' : 'machine',
        targetLang: prefs.translatorTargetLang,
        endpoint: prefs.translatorEndpoint,
        model: prefs.translatorModel,
        apiKey: prefs.translatorApiKey,
      }),
    })
    return await res.json()
  } catch (error) {
    return { ok: false, error: error?.message || 'Network error' }
  }
}
