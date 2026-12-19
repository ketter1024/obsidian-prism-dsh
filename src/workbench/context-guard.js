/**
 * Context Guard & Auto-Compact Shield (Ch24).
 * Stays silent below threshold; renders a compact alert pill with one-click /compact insert when high.
 */

const GUARD_CSS = `
.opd-context-guard {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  corner-shape: round;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid color-mix(in srgb, var(--opd-guard-color) 52%, transparent);
  background: color-mix(in srgb, var(--opd-guard-color) 16%, var(--dsw-alias-bg-layer-1));
  color: var(--opd-guard-color);
  cursor: pointer;
}
.opd-context-guard:hover {
  background: color-mix(in srgb, var(--opd-guard-color) 26%, var(--dsw-alias-bg-layer-1));
}
`

function insertCompactIntoComposer() {
  if (typeof document === 'undefined') return
  const el = document.querySelector('[data-composer-card] textarea, [data-composer-card] [contenteditable="true"]')
  if (!el) {
    navigator.clipboard?.writeText?.('/compact').catch?.(() => {})
    return
  }
  el.focus()
  if (typeof el.value === 'string') {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set
    if (setter) setter.call(el, '/compact')
    else el.value = '/compact'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  } else {
    el.textContent = '/compact'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: '/compact' }))
  }
}

export function createContextGuard(React) {
  const h = React.createElement

  return function ContextGuard({ useProjection, controller, t }) {
    const enabled = React.useSyncExternalStore(controller.subscribe, () => controller.get().contextGuard)
    const threshold = React.useSyncExternalStore(controller.subscribe, () => controller.get().compactThreshold)
    const pressure = typeof useProjection === 'function' ? useProjection('contextPressure') : null

    if (!enabled) return null
    const projected = Number(pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0)
    const windowSize = Number(pressure?.contextWindow ?? 0)
    if (windowSize <= 0 || projected <= 0) return null
    const pct = Math.round((projected / windowSize) * 100)
    if (pct < threshold) return null

    const severe = pct >= 90
    const color = severe ? 'var(--dsw-alias-state-error-primary, #f0616a)' : 'var(--dsw-alias-state-warn-primary, #e3a63f)'

    return h(React.Fragment, null,
      h('style', { 'data-opd-guard': '1' }, GUARD_CSS),
      h('button', {
        type: 'button',
        className: 'opd-context-guard',
        style: { '--opd-guard-color': color },
        title: t('contextGuard.insert'),
        onClick: insertCompactIntoComposer,
      }, `⚠ ${pct}% · /compact`),
    )
  }
}
