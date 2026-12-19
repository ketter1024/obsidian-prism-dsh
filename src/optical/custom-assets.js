const FONT_STYLE_ATTR = 'data-opd-custom-fonts'
const CSS_STYLE_ATTR = 'data-opd-custom-css'

export const CODE_FONT_STACKS = {
  system: '',
  jetbrains: '"JetBrains Mono", "Cascadia Code", ui-monospace, SFMono-Regular, Menlo, monospace',
  fira: '"Fira Code", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  cascadia: '"Cascadia Code", "Cascadia Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
}

let fontStyleEl = null
let cssStyleEl = null

function sanitizeFont(name) {
  return String(name || '').replace(/[;{}<>]/g, '').trim().slice(0, 140)
}

export function buildCustomFontsCss(prefs) {
  const rules = []
  const uiFont = sanitizeFont(prefs?.uiFont)
  const codeKey = prefs?.codeFont || 'system'
  const codeStack = codeKey === 'custom'
    ? sanitizeFont(prefs?.codeFontCustom)
    : (CODE_FONT_STACKS[codeKey] || '')
  const terminalFont = sanitizeFont(prefs?.terminalFont)
  const ligatures = prefs?.codeLigatures !== false

  if (uiFont) {
    rules.push(`body { font-family: ${uiFont}, system-ui, sans-serif; }`)
  }
  if (codeStack) {
    rules.push(
      `code, pre, kbd, samp, [data-code-font] { font-family: ${codeStack}; font-variant-ligatures: ${ligatures ? 'normal' : 'none'}; }`,
    )
  } else if (!ligatures) {
    rules.push('code, pre, kbd, samp { font-variant-ligatures: none; }')
  }
  if (terminalFont) {
    rules.push(`.xterm, [data-terminal] { font-family: ${terminalFont}, ui-monospace, monospace; }`)
  }
  return rules.join('\n')
}

function applyStyle(current, attr, css) {
  if (typeof document === 'undefined' || !document.head) return null
  if (!css) {
    if (current) current.remove()
    document.head.querySelectorAll?.(`style[${attr}]`)?.forEach?.(n => n.remove())
    return null
  }
  if (!current || !current.isConnected) {
    const el = document.createElement('style')
    el.setAttribute(attr, '1')
    el.textContent = css
    document.head.appendChild(el)
    return el
  }
  if (current.textContent !== css) current.textContent = css
  return current
}

export function syncCustomAssets(prefs) {
  fontStyleEl = applyStyle(fontStyleEl, FONT_STYLE_ATTR, buildCustomFontsCss(prefs))
  const css = typeof prefs?.customCss === 'string' ? prefs.customCss.trim() : ''
  cssStyleEl = applyStyle(cssStyleEl, CSS_STYLE_ATTR, css)
}

export function clearCustomAssets() {
  if (fontStyleEl) { fontStyleEl.remove(); fontStyleEl = null }
  if (cssStyleEl) { cssStyleEl.remove(); cssStyleEl = null }
  if (typeof document !== 'undefined' && document.head) {
    document.head.querySelectorAll?.(`style[${FONT_STYLE_ATTR}],style[${CSS_STYLE_ATTR}]`)?.forEach?.(n => n.remove())
  }
}

export async function fetchHostCustomCss() {
  try {
    const res = await fetch('/api/obsidian-prism/custom-css', { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return typeof data?.css === 'string' ? data.css : ''
  } catch {
    return null
  }
}

export async function saveHostCustomCss(css) {
  try {
    const res = await fetch('/api/obsidian-prism/custom-css', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ css: String(css || '') }),
    })
    return res.ok
  } catch {
    return false
  }
}
