import motionEngine from '../vendor/motion-engine.cjs'

const MOTION_STYLE_ATTR = 'data-opd-motion'

export function buildMotionCss(tier, snappy, bouncy, gentle) {
  if (!tier || tier === 'off') return ''
  const isSubtle = tier === 'subtle'
  const dur = isSubtle ? '140ms' : `${Math.min(480, Math.max(180, snappy.durationMs))}ms`
  const bDur = isSubtle ? '160ms' : `${Math.min(540, Math.max(220, bouncy.durationMs))}ms`
  const ease = isSubtle ? 'cubic-bezier(0.22, 1, 0.36, 1)' : snappy.easing
  const bEase = isSubtle ? 'cubic-bezier(0.22, 1, 0.36, 1)' : bouncy.easing
  const gEase = isSubtle ? 'cubic-bezier(0.22, 1, 0.36, 1)' : gentle.easing
  return [
    `:root { --opd-spring-snappy: ${ease}; --opd-spring-bouncy: ${bEase}; --opd-spring-gentle: ${gEase}; }`,
    `button, [role="tab"], [role="switch"], [role="menuitem"] { transition: transform ${dur} ${ease}, background-color 160ms ease, border-color 160ms ease, box-shadow 180ms ease; }`,
    `[role="dialog"], [data-menu-material] { transition: opacity 180ms ease, transform ${bDur} ${bEase}; }`,
    '@media (prefers-reduced-motion: reduce) { button, [role="tab"], [role="switch"], [role="menuitem"], [role="dialog"], [data-menu-material] { transition: none !important; } }',
  ].join('\n')
}

export function bindMotion() {
  const root = typeof document !== 'undefined' ? document.documentElement : null
  const snappy = motionEngine.springLinear('snappy')
  const bouncy = motionEngine.springLinear('bouncy')
  const gentle = motionEngine.springLinear('gentle')
  let live = null
  let styleEl = null

  if (typeof document !== 'undefined') {
    try { live = motionEngine.bindMicroInteractions(document, {}) } catch { live = null }
  }

  function apply(tier, batterySaver) {
    const effective = batterySaver ? 'off' : (tier || 'ultra')
    if (root) {
      root.setAttribute('data-opd-motion', effective)
      root.setAttribute('data-ag-cs-motion', effective)
      if (effective !== 'off') root.setAttribute('data-ag-cs-ignore-rm', '1')
      else root.removeAttribute('data-ag-cs-ignore-rm')
    }
    const css = buildMotionCss(effective, snappy, bouncy, gentle)
    if (typeof document !== 'undefined' && document.head) {
      if (!css) {
        if (styleEl) { styleEl.remove(); styleEl = null }
      } else {
        if (!styleEl || !styleEl.isConnected) {
          styleEl = document.createElement('style')
          styleEl.setAttribute(MOTION_STYLE_ATTR, '1')
          document.head.appendChild(styleEl)
        }
        if (styleEl.textContent !== css) styleEl.textContent = css
      }
    }
  }

  function dispose() {
    if (live && typeof live.unbind === 'function') {
      try { live.unbind() } catch { /* ignore */ }
    }
    live = null
    if (styleEl) { styleEl.remove(); styleEl = null }
    if (typeof document !== 'undefined' && document.head) {
      document.head.querySelectorAll?.(`style[${MOTION_STYLE_ATTR}]`)?.forEach?.(n => n.remove())
    }
    if (root) {
      root.removeAttribute('data-opd-motion')
      root.removeAttribute('data-ag-cs-motion')
      root.removeAttribute('data-ag-cs-ignore-rm')
    }
  }

  return { apply, dispose, engine: motionEngine }
}
