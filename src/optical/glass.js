import { THEME_OPTICS } from './themes.js'

export const GLASS_LEVELS = ['off', 'standard', 'strong']

const GLASS_STYLE_ATTR = 'data-opd-glass'
const SIDEBAR_STYLE_ATTR = 'data-opd-sidebar'
const ACTIVE_CHAT_SELECTOR = [
  '[data-conversation-region="chat"]:has(',
  '[data-chat-running]:not([data-holding]),',
  '[data-streaming="true"],',
  '[data-variant="think"][data-state="running"],',
  '.opd-pet-overlay:is([data-state="thinking"],[data-state="streaming"],[data-state="tool"],[data-state="waiting"])',
  ') [data-composer-card]',
].join('')
const SENDING_CARD_SELECTOR = '[data-conversation-region="chat"] [data-composer-card]:has([data-sending])'

const MATERIALS = {
  standard: {
    menuOpacity: 93,
    menuFilter: 'blur(28px) saturate(125%)',
    inputOpacity: 93,
    cardBlur: 'blur(18px) saturate(128%)',
    tintOpacity: 78,
    edge: 4,
    highlight: 0.14,
    glow: 4,
    ambientCore: { dark: 11, light: 12 },
    ambientAccent: { dark: 7, light: 9 },
    ambientSecondary: { dark: 6, light: 7 },
    seatCore: { dark: 9, light: 10 },
    seatAccent: { dark: 6, light: 7 },
    seatSecondary: { dark: 5, light: 6 },
    dot: { dark: 0, light: 0 },
    restRimOpacity: 0.86,
    focusRimOpacity: 0.92,
    activeRimOpacity: 1,
    focusBrandPct: 68,
    focusSecPct: 48,
    focusTertPct: 34,
    activeBrandPct: 82,
    activeSecPct: 66,
    activeTertPct: 52,
    focusBloom: { dark: 14, light: 11 },
    activeBloom: { dark: 20, light: 15 },
    focusDuration: '10s',
    activeDuration: '7.5s',
  },
  strong: {
    menuOpacity: 84,
    menuFilter: 'blur(44px) saturate(148%)',
    inputOpacity: 86,
    cardBlur: 'blur(26px) saturate(145%)',
    tintOpacity: 64,
    edge: 8,
    highlight: 0.24,
    glow: 7,
    ambientCore: { dark: 18, light: 20 },
    ambientAccent: { dark: 12, light: 14 },
    ambientSecondary: { dark: 10, light: 11 },
    seatCore: { dark: 14, light: 16 },
    seatAccent: { dark: 10, light: 11 },
    seatSecondary: { dark: 8, light: 9 },
    dot: { dark: 6, light: 5.5 },
    restRimOpacity: 0.96,
    focusRimOpacity: 0.96,
    activeRimOpacity: 1,
    focusBrandPct: 76,
    focusSecPct: 58,
    focusTertPct: 44,
    activeBrandPct: 92,
    activeSecPct: 78,
    activeTertPct: 64,
    focusBloom: { dark: 20, light: 15 },
    activeBloom: { dark: 28, light: 21 },
    focusDuration: '8.5s',
    activeDuration: '6.2s',
  },
}

let styleEl = null
let sidebarStyleEl = null

function mix(color, weight, withColor) {
  return `color-mix(in srgb, ${color} ${weight}%, ${withColor})`
}

function litSurface(fill, { highlight, glow }) {
  const light = `rgb(255 255 255 / ${highlight})`
  const reflection = `linear-gradient(90deg, transparent, ${light} 36%, ${light} 64%, transparent)`
  const ambient = mix('var(--dsw-alias-brand-primary)', glow, 'transparent')
  return `${reflection} top / 100% 1px no-repeat, radial-gradient(ellipse at 50% 0%, ${ambient}, transparent 72%), ${fill}`
}

export function glassTokens(theme, level) {
  if (!theme || level === 'off') return {}
  const material = MATERIALS[level]
  if (!material) return {}
  const base = theme.tokens
  const optics = THEME_OPTICS[theme.id]
  const menu = mix(base['--dsw-specific-menu'], material.menuOpacity, 'transparent')
  const input = mix(base['--dsw-specific-input-major'], material.inputOpacity, 'transparent')
  const edgeTint = theme.colorScheme === 'dark' ? '#FFFFFF' : base['--dsw-alias-label-primary']
  const washTopColor = optics ? optics.ambientCore : 'var(--dsw-alias-brand-primary)'
  const washBottomColor = optics ? optics.ambientAccent : 'var(--dsw-alias-brand-primary)'
  const values = {
    '--dsw-specific-menu': menu,
    '--dsw-alias-menu-group-header-fill': menu,
    '--dsw-menu-surface-fill': litSurface(menu, material),
    '--dsw-menu-backdrop-filter': material.menuFilter,
    '--dsw-specific-input-major': litSurface(input, material),
    '--dsw-specific-sidebar-tint': mix(base['--dsw-specific-sidebar-tint'], material.tintOpacity, 'transparent'),
    '--dsw-specific-sidebar-wash-top': mix(washTopColor, material.glow + 3, 'transparent'),
    '--dsw-specific-sidebar-wash-top-clear': mix(washTopColor, 0, 'transparent'),
    '--dsw-specific-sidebar-wash-bottom': mix(washBottomColor, material.glow, 'transparent'),
    '--dsw-specific-sidebar-wash-bottom-clear': mix(washBottomColor, 0, 'transparent'),
    '--dsw-alias-border-l1': mix(base['--dsw-alias-border-l1'], 100 - material.edge, edgeTint),
    '--dsw-alias-border-l2': mix(base['--dsw-alias-border-l2'], 100 - material.edge, edgeTint),
    '--dsw-alias-border-l3': mix(base['--dsw-alias-border-l3'], 100 - material.edge, edgeTint),
    '--dsw-alias-border-l4': mix(base['--dsw-alias-border-l3'], 91 - material.edge, edgeTint),
  }
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { light: value, dark: value }]))
}

export function buildGlassCss(theme, level) {
  if (!theme || level === 'off') return ''
  const material = MATERIALS[level]
  const optics = THEME_OPTICS[theme.id]
  if (!material || !optics) return ''

  const scheme = theme.colorScheme === 'light' ? 'light' : 'dark'
  const isStrong = level === 'strong'

  const coreGlow = mix(optics.ambientCore, material.ambientCore[scheme], 'transparent')
  const accentGlow = mix(optics.ambientAccent, material.ambientAccent[scheme], 'transparent')
  const secondaryGlow = mix(optics.ambientSecondary, material.ambientSecondary[scheme], 'transparent')
  const seatCoreGlow = mix(optics.ambientCore, material.seatCore[scheme], 'transparent')
  const seatAccentGlow = mix(optics.ambientAccent, material.seatAccent[scheme], 'transparent')
  const seatSecondaryGlow = mix(optics.ambientSecondary, material.seatSecondary[scheme], 'transparent')
  const activeEndInset = 'calc(var(--dsh-chat-end-inset,0px) + var(--dsh-scrollbar-width,5px) + 2px)'

  const rimTop = isStrong ? optics.rimTopStrong : optics.rimTop
  const innerTop = isStrong ? optics.innerTopStrong : optics.innerTop
  const depthShadow = isStrong ? optics.depthShadowStrong : optics.depthShadow

  const focusStop1 = mix('var(--dsw-alias-brand-primary)', material.focusBrandPct, 'transparent')
  const focusStop2 = mix(optics.flowSecondary, material.focusSecPct, 'transparent')
  const focusStop3 = mix(optics.flowTertiary, material.focusTertPct, 'transparent')
  const activeStop1 = mix('var(--dsw-alias-brand-primary)', material.activeBrandPct, 'transparent')
  const activeStop2 = mix(optics.flowSecondary, material.activeSecPct, 'transparent')
  const activeStop3 = mix(optics.flowTertiary, material.activeTertPct, 'transparent')
  const focusBloom = mix('var(--dsw-alias-brand-primary)', material.focusBloom[scheme], 'transparent')
  const focusBloomSoft = mix(optics.bloom, Math.max(4, material.focusBloom[scheme] - 5), 'transparent')
  const activeBloom = mix('var(--dsw-alias-brand-primary)', material.activeBloom[scheme], 'transparent')
  const activeBloomAlt = mix(optics.bloomAlt, Math.max(6, material.activeBloom[scheme] - 6), 'transparent')

  const rules = [
    '@property --opd-rim-angle{syntax:"<angle>";inherits:false;initial-value:324deg}',
    '@keyframes opd-rim-orbit{from{--opd-rim-angle:324deg}to{--opd-rim-angle:684deg}}',
    '[data-conversation-region="chat"]{isolation:isolate}',
    '[data-conversation-region="chat"]::before{'
      + 'content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;'
      + `background:radial-gradient(ellipse 84% 46% at 50% 104%,${coreGlow},transparent 72%),`
      + `radial-gradient(ellipse 52% 36% at 78% 102%,${accentGlow},transparent 68%),`
      + `radial-gradient(ellipse 46% 32% at 22% 106%,${secondaryGlow},transparent 70%)}`,
    '[data-conversation-region="chat"][data-content-phase="hero"]:has(.opd-hero-bg)::before{opacity:0}',
    // Docked session panel right-edge convergence (active & settling phases)
    '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"])::before{'
      + `right:${activeEndInset};`
      + `background:radial-gradient(ellipse 64% 46% at 50% 104%,${coreGlow},transparent 72%),`
      + `radial-gradient(ellipse 36% 34% at 68% 102%,${accentGlow},transparent 68%),`
      + `radial-gradient(ellipse 36% 32% at 32% 106%,${secondaryGlow},transparent 70%)}`,
    '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"]):has([data-session-panel-moving])::before{'
      + 'transition:right 160ms cubic-bezier(0.4,0,0.2,1)}',
    // Suppress ambient glow on full-bleed trace/stats overlays
    '[data-conversation-region="chat"]:has([data-conversation-composer-overlay])::before{display:none}',
    '[data-conversation-region="chat"][data-content-phase="active"]:not(:has([data-conversation-composer-overlay])) [data-composer-seat][data-conversation-region="composer"]{'
      + `background:radial-gradient(ellipse 64% 160% at 50% 120%,${seatCoreGlow},transparent 72%),`
      + `radial-gradient(ellipse 36% 140% at 68% 118%,${seatAccentGlow},transparent 68%),`
      + `radial-gradient(ellipse 36% 135% at 32% 122%,${seatSecondaryGlow},transparent 70%),`
      + 'linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-bg-base) 0%,transparent) 0px,'
      + 'color-mix(in srgb,var(--dsw-alias-bg-base) 92%,transparent) 36px,var(--dsw-alias-bg-base) 76px)}',
  ]

  if (isStrong && material.dot[scheme] > 0) {
    const dotColor = mix(optics.dotTint, material.dot[scheme], 'transparent')
    rules.push(
      '[data-conversation-region="chat"]::after{'
        + 'content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;'
        + `background-image:radial-gradient(circle at 1px 1px,${dotColor} 1px,transparent 0);background-size:18px 18px;`
        + '-webkit-mask-image:linear-gradient(to top,rgba(0,0,0,.92) 0%,rgba(0,0,0,.42) 26%,transparent 56%);'
        + 'mask-image:linear-gradient(to top,rgba(0,0,0,.92) 0%,rgba(0,0,0,.42) 26%,transparent 56%)}',
      '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"])::after{'
        + `right:${activeEndInset};`
        + '-webkit-mask-image:radial-gradient(ellipse 64% 58% at 50% 100%,rgba(0,0,0,.92) 0%,rgba(0,0,0,.42) 44%,transparent 72%);'
        + 'mask-image:radial-gradient(ellipse 64% 58% at 50% 100%,rgba(0,0,0,.92) 0%,rgba(0,0,0,.42) 44%,transparent 72%)}',
      '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"]):has([data-session-panel-moving])::after{'
        + 'transition:right 160ms cubic-bezier(0.4,0,0.2,1)}',
      '[data-conversation-region="chat"]:has([data-conversation-composer-overlay])::after{display:none}',
    )
  }

  rules.push(
    '[data-conversation-region="chat"] [data-composer-card]{'
      + `-webkit-backdrop-filter:${material.cardBlur};backdrop-filter:${material.cardBlur};`
      + `box-shadow:inset 0 1px 0 0 ${innerTop},inset 0 -1px 0 0 ${optics.innerBottom},var(--dsw-elevation-soft),${depthShadow};`
      + 'transition:box-shadow 260ms ease}',
    '[data-conversation-region="chat"] [data-composer-card]::before{'
      + 'content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;'
      + `background:linear-gradient(180deg,${rimTop} 0%,${optics.rimMid} 42%,${optics.rimBottom} 100%);`
      + '-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;'
      + 'mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);mask-composite:exclude;'
      + `opacity:${material.restRimOpacity};transition:opacity 260ms ease}`,
    '[data-conversation-region="chat"]:has(.opd-rim-canvas) [data-composer-card]:not(:focus-within)::before{'
      + `opacity:${Math.max(0.42, material.restRimOpacity - 0.34).toFixed(2)}}`,
    '[data-conversation-region="chat"] [data-composer-card]:focus-within{'
      + `box-shadow:inset 0 1px 0 0 ${innerTop},inset 0 -1px 0 0 ${optics.innerBottom},var(--dsw-elevation-soft),0 0 22px -4px ${focusBloom},0 10px 28px -10px ${focusBloomSoft}}`,
    '[data-conversation-region="chat"] [data-composer-card]:focus-within::before{'
      + `background:conic-gradient(from var(--opd-rim-angle),${focusStop1} 0deg,${focusStop2} 54deg,${focusStop3} 108deg,${optics.rimQuiet} 175deg,${optics.rimQuiet} 295deg,${focusStop1} 360deg);`
      + `opacity:${material.focusRimOpacity};animation:opd-rim-orbit ${material.focusDuration} linear infinite}`,
    `${ACTIVE_CHAT_SELECTOR},${SENDING_CARD_SELECTOR}{`
      + `box-shadow:inset 0 1px 0 0 ${innerTop},inset 0 -1px 0 0 ${optics.innerBottom},var(--dsw-elevation-soft),0 0 26px -3px ${activeBloom},0 12px 32px -10px ${activeBloomAlt}}`,
    `${ACTIVE_CHAT_SELECTOR}::before,${SENDING_CARD_SELECTOR}::before{`
      + `background:conic-gradient(from var(--opd-rim-angle),${activeStop1} 0deg,${activeStop2} 66deg,${activeStop3} 132deg,${optics.rimQuiet} 200deg,${optics.rimQuiet} 285deg,${activeStop1} 360deg);`
      + `opacity:${material.activeRimOpacity};animation:opd-rim-orbit ${material.activeDuration} linear infinite}`,
    '@media (prefers-reduced-motion:reduce){'
      + '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"])::before{transition:none}'
      + (isStrong ? '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"])::after{transition:none}' : '')
      + '[data-conversation-region="chat"] [data-composer-card]{transition:none}'
      + '[data-conversation-region="chat"] [data-composer-card]::before{animation:none !important;transition:none}}',
    '@media (prefers-reduced-transparency:reduce){'
      + '[data-conversation-region="chat"] [data-composer-card]{-webkit-backdrop-filter:none;backdrop-filter:none}'
      + (isStrong ? '[data-conversation-region="chat"]::after{display:none}' : '')
      + '}',
  )
  return rules.join('\n')
}

export function buildSidebarCss(theme, level) {
  if (!theme) return ''
  const isLight = theme.colorScheme === 'light'
  const glowPct = level === 'strong' ? (isLight ? 42 : 68) : level === 'standard' ? (isLight ? 34 : 56) : (isLight ? 26 : 44)
  const tintPct = isLight ? 8 : 11
  const itemSelector = ':is([data-sidebar-list-area],[data-sidebar-scrollport]) [role="tree"] [role="treeitem"][aria-selected="true"]'
  return [
    `${itemSelector}{position:relative;background-color:color-mix(in srgb,var(--dsw-alias-brand-primary) ${tintPct}%,var(--dsw-alias-interactive-bg-hover))}`,
    `${itemSelector}::before{content:"";position:absolute;left:1px;top:6px;bottom:6px;width:3px;border-radius:999px;corner-shape:round;background:var(--dsw-alias-brand-primary);box-shadow:0 0 8px color-mix(in srgb,var(--dsw-alias-brand-primary) ${glowPct}%,transparent);pointer-events:none}`,
  ].join('\n')
}

function removeStyleNodes(attr) {
  if (typeof document === 'undefined' || !document.head) return
  document.head.querySelectorAll?.(`style[${attr}]`)?.forEach?.(node => node.remove())
}

function mountStyleNode(currentEl, attr, css) {
  if (!css) {
    if (currentEl) currentEl.remove()
    removeStyleNodes(attr)
    return null
  }
  if (typeof document === 'undefined' || !document.head) return null
  if (!currentEl || !currentEl.isConnected) {
    removeStyleNodes(attr)
    const node = document.createElement('style')
    node.setAttribute(attr, '1')
    node.textContent = css
    document.head.appendChild(node)
    return node
  }
  if (currentEl.textContent !== css) currentEl.textContent = css
  return currentEl
}

export function clearGlassStyle() {
  if (styleEl) { styleEl.remove(); styleEl = null }
  if (sidebarStyleEl) { sidebarStyleEl.remove(); sidebarStyleEl = null }
  removeStyleNodes(GLASS_STYLE_ATTR)
  removeStyleNodes(SIDEBAR_STYLE_ATTR)
}

export function syncGlassStyle(theme, level) {
  styleEl = mountStyleNode(styleEl, GLASS_STYLE_ATTR, buildGlassCss(theme, level))
  sidebarStyleEl = mountStyleNode(sidebarStyleEl, SIDEBAR_STYLE_ATTR, buildSidebarCss(theme, level))
}
