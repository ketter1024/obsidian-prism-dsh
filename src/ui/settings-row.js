import { THEMES } from '../optical/themes.js'

const ROW_CSS = `
.opd-settings-row {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.opd-settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.opd-settings-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.opd-settings-desc {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
}
.opd-settings-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.opd-swatch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  corner-shape: var(--dsw-corner-shape, squircle);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  cursor: pointer;
}
.opd-swatch[aria-pressed="true"] {
  border-color: var(--dsw-alias-appearance-selected-border, var(--dsw-alias-brand-primary));
  background: var(--dsw-alias-appearance-selected-fill, color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent));
}
.opd-swatch-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  corner-shape: round;
  border: 1px solid rgb(255 255 255 / 0.25);
}
.opd-open-dock-btn {
  padding: 6px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
`

export function createSettingsRow(React) {
  const h = React.createElement

  return function SettingsRow({ controller, t }) {
    const prefs = React.useSyncExternalStore(controller.subscribe, () => controller.get())
    const resolved = React.useSyncExternalStore(controller.subscribe, () => controller.getResolvedPalette())

    const items = [
      { id: 'auto', color: 'linear-gradient(135deg, #e2e8f0 50%, #0f172a 50%)' },
      ...THEMES.map(th => ({ id: th.id, color: th.tokens['--dsw-alias-brand-primary'] })),
    ]

    return h('div', { className: 'opd-settings-row', 'data-opd-settings-row': '1' },
      h('style', { 'data-opd-settings-style': '1' }, ROW_CSS),
      h('div', { className: 'opd-settings-head' },
        h('div', null,
          h('div', { className: 'opd-settings-title' }, t('title')),
          h('div', { className: 'opd-settings-desc' }, t('desc')),
        ),
        h('button', {
          type: 'button',
          className: 'opd-open-dock-btn',
          onClick: () => controller.setDockOpen(true),
        }, `${t('openDock')} (Alt+Shift+P)`),
      ),
      h('div', { className: 'opd-settings-swatches' },
        items.map(item => h('button', {
          key: item.id,
          type: 'button',
          className: 'opd-swatch',
          'aria-pressed': (prefs.autoPair !== 'off' ? resolved : prefs.palette) === item.id,
          onClick: () => controller.setPalette(item.id),
        },
          h('span', { className: 'opd-swatch-dot', style: { background: item.color } }),
          h('span', null, t(item.id)),
        )),
      ),
    )
  }
}
