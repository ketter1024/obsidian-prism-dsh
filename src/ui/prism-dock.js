import { emitOpdEvent, onOpdEvent } from '../core/bus.js'
import {
  AUTO_PAIR_MODES,
  BUBBLE_STYLES,
  CODE_FONTS,
  CONV_RIPPLE_LEVELS,
  DARK_AURA_LEVELS,
  HIDEABLE_MODULES,
  LANG_OPTIONS,
  MOTION_TIERS,
  PET_ROSTERS,
  PROCEDURAL_WORLDS,
  TARGET_FPS_OPTIONS,
  TRANSLATOR_MODES,
  TRANSLATOR_VIEWS,
  VIAL_MODES,
  WALLPAPER_MODES,
} from '../core/store.js'
import { ACCENTS, AMBIENT_IDS, RADII, THEMES } from '../optical/themes.js'
import { GLASS_LEVELS } from '../optical/glass.js'
import { saveHostCustomCss } from '../optical/custom-assets.js'
import {
  deleteHostWallpaper,
  listHostWallpapers,
  uploadHostWallpaper,
} from '../wallpaper/wallpaper-stage.js'
import {
  getBondSnapshot,
  getBondStore,
  getCodexCatalog,
  getPetSpecies,
  resolveBondLevel,
} from '../mascot/bond-service.js'
import { clearTranslationCache, diagnoseTranslator } from '../workbench/thought-translator.js'

const ReactDOM = require('react-dom')

const DOCK_CSS = `
.opd-dock-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-xs, 7px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
}
.opd-dock-nav-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.opd-dock-nav-btn[aria-pressed="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.opd-dock-shell {
  position: fixed;
  top: 46px;
  right: 10px;
  bottom: 12px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 58px);
  z-index: 2147483600;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg, 16px);
  corner-shape: var(--dsw-corner-shape, squircle);
  overflow: hidden;
  background: color-mix(in srgb, var(--dsw-alias-bg-overlay, #1a1a1f) 94%, transparent);
  -webkit-backdrop-filter: blur(28px) saturate(140%);
  backdrop-filter: blur(28px) saturate(140%);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 20px 60px -16px rgb(0 0 0 / 0.65), inset 0 1px 0 rgb(255 255 255 / 0.12);
  font-size: 12.5px;
}
.opd-dock-resizer {
  position: absolute;
  top: 10px;
  left: 0;
  bottom: 16px;
  width: 9px;
  z-index: 5;
  cursor: ew-resize;
  touch-action: none;
}
.opd-dock-resizer::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 36px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3);
  opacity: 0.45;
  transition: opacity 140ms ease, background-color 140ms ease, height 140ms ease;
}
.opd-dock-resizer:hover::after {
  opacity: 1;
  height: 56px;
  background: var(--dsw-alias-brand-primary);
}
.opd-dock-resizer-bottom {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 0;
  height: 9px;
  z-index: 5;
  cursor: ns-resize;
  touch-action: none;
}
.opd-dock-resizer-bottom::after {
  content: "";
  position: absolute;
  bottom: 2px;
  left: 50%;
  transform: translateX(-50%);
  width: 40px;
  height: 3px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3);
  opacity: 0.4;
  transition: opacity 140ms ease, background-color 140ms ease, width 140ms ease;
}
.opd-dock-resizer-bottom:hover::after {
  opacity: 1;
  width: 64px;
  background: var(--dsw-alias-brand-primary);
}
.opd-dock-resizer-corner {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  z-index: 6;
  cursor: nesw-resize;
  touch-action: none;
}
.opd-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.opd-dock-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.opd-dock-sub {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
.opd-dock-search-wrap {
  padding: 8px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.opd-dock-search {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  outline: none;
}
.opd-dock-search:focus { border-color: var(--dsw-alias-brand-primary); }
.opd-dock-tabs {
  display: flex;
  flex-wrap: nowrap;
  gap: 3px;
  padding: 6px 10px;
  overflow-x: auto;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.opd-dock-tab {
  position: relative;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border: 0;
  border-radius: var(--dsw-radius-xs, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  cursor: pointer;
}
.opd-dock-tab[aria-selected="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
}
.opd-dock-tab-hide {
  opacity: 0.45;
  font-size: 11px;
  margin-left: 2px;
}
.opd-dock-tab-hide:hover { opacity: 1; }
.opd-dock-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px 14px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.opd-dock-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border-radius: var(--dsw-radius-md, 12px);
  corner-shape: var(--dsw-corner-shape, squircle);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l2) 78%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 66%, transparent);
}
.opd-dock-section-title {
  font-size: 11px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--dsw-alias-label-tertiary);
}
.opd-dock-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 10px;
  min-height: 26px;
}
.opd-dock-label {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.opd-seg {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.opd-seg-btn {
  padding: 3px 8px;
  border-radius: var(--dsw-radius-xs, 6px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  cursor: pointer;
}
.opd-seg-btn[aria-pressed="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.opd-btn {
  padding: 5px 10px;
  border-radius: var(--dsw-radius-xs, 6px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  cursor: pointer;
}
.opd-btn:hover { border-color: var(--dsw-alias-brand-primary); }
.opd-btn-primary {
  background: var(--dsw-alias-brand-primary);
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.opd-switch {
  position: relative;
  width: 34px;
  height: 19px;
  border-radius: 999px;
  corner-shape: round;
  border: 0;
  padding: 0;
  background: var(--dsw-alias-bg-layer-3);
  cursor: pointer;
  flex: none;
}
.opd-switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary);
}
.opd-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  corner-shape: round;
  background: #fff;
  transition: transform 160ms ease;
}
.opd-switch[aria-checked="true"]::after {
  transform: translateX(15px);
  background: var(--dsw-alias-label-primary-foreground, #fff);
}
.opd-input, .opd-textarea, .opd-select {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-xs, 6px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
}
.opd-textarea {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  min-height: 76px;
  resize: vertical;
}
.opd-slider {
  width: 140px;
  accent-color: var(--dsw-alias-brand-primary);
}
.opd-codex-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.opd-codex-item {
  padding: 6px 8px;
  border-radius: var(--dsw-radius-xs, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  opacity: 0.56;
  font-size: 11px;
}
.opd-codex-item[data-unlocked="1"] {
  opacity: 1;
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-2));
}
.opd-bond-bar {
  height: 5px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-bg-layer-3);
  overflow: hidden;
  flex: 1;
}
.opd-bond-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--dsw-alias-brand-primary), #a78bfa);
}
.opd-wp-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-xs, 6px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  font-size: 11.5px;
}
.opd-undo-toast {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 2147483500;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: var(--dsw-radius-sm, 10px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 14px 36px -10px rgb(0 0 0 / 0.55);
  font-size: 12px;
}
.opd-settings-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 780px;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
}
.opd-settings-page .opd-dock-head {
  padding: 4px 0 10px;
}
.opd-settings-page .opd-dock-search-wrap {
  padding: 0 0 8px;
  border-bottom: 0;
}
.opd-settings-page .opd-dock-tabs {
  padding: 4px 0 10px;
  flex-wrap: wrap;
}
.opd-settings-page .opd-dock-body {
  padding: 4px 0 18px;
  overflow: visible;
}
`

const SPECIES_LABEL = {
  whale: '🐳 Whale',
  clawd: '🦀 Clawd',
  dragon: '🐉 Dragon',
  cat: '🐱 Cat',
}

export function createPrismDock(React) {
  const h = React.createElement

  function Switch({ checked, onChange, label }) {
    return h('button', {
      type: 'button',
      role: 'switch',
      className: 'opd-switch',
      'aria-checked': Boolean(checked),
      'aria-label': label,
      onClick: () => onChange(!checked),
    })
  }

  function Seg({ options, value, onChange, labelFn }) {
    return h('div', { className: 'opd-seg' },
      options.map(opt => h('button', {
        key: opt,
        type: 'button',
        className: 'opd-seg-btn',
        'aria-pressed': value === opt,
        onClick: () => onChange(opt),
      }, labelFn ? labelFn(opt) : opt)),
    )
  }

  function PrismPanel({ controller, t, inline = false }) {
    const open = React.useSyncExternalStore(controller.subscribe, () => controller.isDockOpen())
    const prefs = React.useSyncExternalStore(controller.subscribe, () => controller.get())
    const undo = React.useSyncExternalStore(controller.subscribe, () => controller.getUndo())
    const resolvedPalette = React.useSyncExternalStore(controller.subscribe, () => controller.getResolvedPalette())
    const isVisible = inline || open

    const [activeTab, setActiveTab] = React.useState('appearance')
    const [search, setSearch] = React.useState('')
    const [cssDraft, setCssDraft] = React.useState(prefs.customCss)
    const [cssStatus, setCssStatus] = React.useState('')
    const [wallpapers, setWallpapers] = React.useState([])
    const [wpError, setWpError] = React.useState('')
    const [diagResult, setDiagResult] = React.useState(null)
    const [diagBusy, setDiagBusy] = React.useState(false)
    const [bondSnap, setBondSnap] = React.useState(() => getBondSnapshot())
    const [importStatus, setImportStatus] = React.useState('')
    const [dragSize, setDragSize] = React.useState(null)
    const shellRef = React.useRef(null)
    const searchRef = React.useRef(null)
    const fileRef = React.useRef(null)
    const importRef = React.useRef(null)

    const visibleTabs = React.useMemo(() => {
      const base = ['appearance', 'workspace', 'system']
      for (const m of HIDEABLE_MODULES) {
        if (!prefs.hiddenDockTabs.includes(m)) base.push(m)
      }
      return base
    }, [prefs.hiddenDockTabs])

    React.useEffect(() => {
      if (!visibleTabs.includes(activeTab)) setActiveTab('appearance')
    }, [visibleTabs, activeTab])

    React.useEffect(() => {
      setCssDraft(prefs.customCss)
    }, [prefs.customCss])

    // Global Alt+Shift+P shortcut + Escape / 1-6 / '/' inside Dock
    React.useEffect(() => {
      if (inline) return undefined
      const onKey = (event) => {
        if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'p') {
          event.preventDefault()
          controller.setDockOpen(!controller.isDockOpen())
          return
        }
        if (!controller.isDockOpen()) return
        if (event.key === 'Escape') {
          event.preventDefault()
          controller.setDockOpen(false)
          return
        }
        const tag = event.target?.tagName
        const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
        if (!typing && event.key === '/') {
          event.preventDefault()
          searchRef.current?.focus?.()
        } else if (!typing && /^[1-6]$/.test(event.key)) {
          const idx = Number(event.key) - 1
          if (visibleTabs[idx]) setActiveTab(visibleTabs[idx])
        }
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }, [controller, visibleTabs])

    // Refresh wallpapers when opening wallpaper tab
    React.useEffect(() => {
      if (!isVisible || activeTab !== 'wallpaper') return
      void listHostWallpapers().then(setWallpapers)
    }, [isVisible, activeTab])

    // Refresh mascot bond snapshot when opening mascot tab or receiving bond event
    React.useEffect(() => {
      if (!isVisible || activeTab !== 'mascot') return undefined
      setBondSnap(getBondSnapshot())
      const offBus = onOpdEvent('mascot-bond', () => setBondSnap(getBondSnapshot()))
      const store = getBondStore()
      const offStore = store?.subscribe?.(() => setBondSnap(getBondSnapshot()))
      return () => { offBus(); if (typeof offStore === 'function') offStore() }
    }, [isVisible, activeTab])

    const startResize = (axis) => (event) => {
      event.preventDefault()
      event.stopPropagation()
      const rect = shellRef.current?.getBoundingClientRect?.()
      const startX = event.clientX
      const startY = event.clientY
      const startW = rect ? Math.round(rect.width) : prefs.dockWidth
      const startH = rect ? Math.round(rect.height) : (prefs.dockHeight || Math.max(360, window.innerHeight - 58))
      const maxW = Math.min(760, Math.max(320, window.innerWidth - 24))
      const maxH = Math.max(320, window.innerHeight - 58)
      let latestW = startW
      let latestH = prefs.dockHeight
      document.documentElement?.setAttribute?.('data-opd-resizing', '1')

      const onMove = (e) => {
        if (axis === 'x' || axis === 'xy') {
          latestW = Math.round(Math.max(320, Math.min(maxW, startW + (startX - e.clientX))))
        }
        if (axis === 'y' || axis === 'xy') {
          latestH = Math.round(Math.max(300, Math.min(maxH, startH + (e.clientY - startY))))
        }
        setDragSize({ w: latestW, h: latestH })
      }
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        window.removeEventListener('pointercancel', onUp)
        document.documentElement?.removeAttribute?.('data-opd-resizing')
        setDragSize(null)
        controller.update({ dockWidth: latestW, dockHeight: latestH })
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onUp)
    }

    const resetDockSize = () => {
      setDragSize(null)
      controller.update({ dockWidth: 420, dockHeight: 0 })
    }

    const q = search.trim().toLowerCase()
    const match = (...words) => !q || words.some(w => String(w || '').toLowerCase().includes(q))

    const undoToast = undo
      ? h('div', { className: 'opd-undo-toast', role: 'status' },
        h('span', null, `${t('dock.moduleHidden')} ${undo.label}`),
        h('button', { type: 'button', className: 'opd-btn opd-btn-primary', onClick: () => controller.undo() }, t('dock.undo')),
      )
      : null

    if (!isVisible) {
      if (!undoToast) return null
      const closedNode = h(React.Fragment, null,
        h('style', { 'data-opd-dock': '1' }, DOCK_CSS),
        undoToast,
      )
      if (typeof document !== 'undefined' && document.body && typeof ReactDOM?.createPortal === 'function') {
        return ReactDOM.createPortal(closedNode, document.body)
      }
      return closedNode
    }

    const renderAppearance = () => h(React.Fragment, null,
      match('theme', 'palette', '配色', 'auto pair', 'accent', 'radius', '黑曜', '晶石', '暖炭', '雪石') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.theme')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('palette')),
          h(Seg, {
            options: ['auto', ...THEMES.map(th => th.id)],
            value: prefs.autoPair !== 'off' ? resolvedPalette : prefs.palette,
            onChange: (id) => controller.setPalette(id),
            labelFn: (id) => t(id),
          }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('autoPair')),
          h(Seg, {
            options: AUTO_PAIR_MODES,
            value: prefs.autoPair,
            onChange: (id) => controller.setAutoPair(id),
            labelFn: (id) => t(`autoPair.${id}`),
          }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('accent')),
          h(Seg, {
            options: ['auto', 'follow-model', ...ACCENTS.map(a => a.id)],
            value: prefs.accent,
            onChange: (id) => controller.update({ accent: id }),
            labelFn: (id) => id === 'follow-model' ? t('accent.follow-model') : t(id),
          }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('radius')),
          h(Seg, {
            options: ['crisp', 'soft', 'round'],
            value: prefs.radius,
            onChange: (id) => controller.update({ radius: id }),
            labelFn: (id) => t(id),
          }),
        ),
      ),
      match('glass', 'ambient', 'motion', 'caret', 'stream', 'aura', '磨砂', '氛围', '动效', '光标', '墨迹') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.optics')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('glass')),
          h(Seg, { options: GLASS_LEVELS, value: prefs.glass, onChange: (v) => controller.update({ glass: v }), labelFn: (v) => t(`glass.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, `${t('ambient')}: ${prefs.ambient}%`),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
            h('input', {
              type: 'range',
              className: 'opd-slider',
              min: 0,
              max: 100,
              step: 5,
              value: Number(prefs.ambient) || 0,
              onChange: (e) => controller.update({ ambient: String(e.target.value) }),
            }),
            h(Seg, { options: AMBIENT_IDS, value: String(prefs.ambient), onChange: (v) => controller.update({ ambient: v }), labelFn: (v) => `${v}%` }),
          ),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('darkAura')),
          h(Seg, { options: DARK_AURA_LEVELS, value: prefs.darkAura, onChange: (v) => controller.update({ darkAura: v }), labelFn: (v) => t(`darkAura.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('motion')),
          h(Seg, { options: MOTION_TIERS, value: prefs.motion, onChange: (v) => controller.update({ motion: v }), labelFn: (v) => t(`motion.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('targetFps')),
          h(Seg, { options: TARGET_FPS_OPTIONS, value: prefs.targetFps, onChange: (v) => controller.update({ targetFps: v }), labelFn: (v) => v === 'auto' ? t('targetFps.auto') : `${v} FPS` }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('smoothCaret')),
          h(Switch, { checked: prefs.smoothCaret, onChange: (v) => controller.update({ smoothCaret: v }), label: t('smoothCaret') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('streamChoreography')),
          h(Switch, { checked: prefs.streamChoreography, onChange: (v) => controller.update({ streamChoreography: v }), label: t('streamChoreography') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('convAura')),
          h(Switch, { checked: prefs.convAura, onChange: (v) => controller.update({ convAura: v }), label: t('convAura') }),
        ),
      ),
      match('ripple', 'hero', 'conv', '字符', '波纹', '背景', '首页', '对话', '热力图') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.ripple')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('heroSweep.label')),
          h(Switch, { checked: prefs.heroSweep, onChange: (v) => controller.update({ heroSweep: v }), label: t('heroSweep.label') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('convRipple')),
          h(Seg, { options: CONV_RIPPLE_LEVELS, value: prefs.convRipple, onChange: (v) => controller.update({ convRipple: v }), labelFn: (v) => t(`convRipple.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('heatmap.setting')),
          h(Switch, { checked: prefs.showHeatmap, onChange: (v) => controller.update({ showHeatmap: v }), label: t('heatmap.setting') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('holidaySnow')),
          h(Switch, { checked: prefs.holidaySnow, onChange: (v) => controller.update({ holidaySnow: v }), label: t('holidaySnow') }),
        ),
      ),
      match('bubble', 'facet', 'duotone', 'compact', 'sidebar', 'composer', '气泡', '切面', '双色', '紧凑', '侧栏', '输入框') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.accents')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('userBubbleStyle')),
          h(Seg, { options: BUBBLE_STYLES, value: prefs.userBubbleStyle, onChange: (v) => controller.update({ userBubbleStyle: v }), labelFn: (v) => t(`bubble.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('facetedCards')),
          h(Switch, { checked: prefs.facetedCards, onChange: (v) => controller.update({ facetedCards: v }), label: t('facetedCards') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('duotoneIcons')),
          h(Switch, { checked: prefs.duotoneIcons, onChange: (v) => controller.update({ duotoneIcons: v }), label: t('duotoneIcons') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('sidebarCompact')),
          h(Switch, { checked: prefs.sidebarCompact, onChange: (v) => controller.update({ sidebarCompact: v }), label: t('sidebarCompact') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('composerCompact')),
          h(Switch, { checked: prefs.composerCompact, onChange: (v) => controller.update({ composerCompact: v }), label: t('composerCompact') }),
        ),
      ),
      match('font', 'css', 'ligature', '字体', '连字', '自定义') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.fonts')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('uiFont')),
          h('input', {
            type: 'text',
            className: 'opd-input',
            style: { width: '170px' },
            placeholder: 'Inter, system-ui',
            value: prefs.uiFont,
            onChange: (e) => controller.update({ uiFont: e.target.value }),
          }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('codeFont')),
          h(Seg, { options: CODE_FONTS, value: prefs.codeFont, onChange: (v) => controller.update({ codeFont: v }) }),
        ),
        prefs.codeFont === 'custom' && h('input', {
          type: 'text',
          className: 'opd-input',
          placeholder: '"Berkeley Mono", monospace',
          value: prefs.codeFontCustom,
          onChange: (e) => controller.update({ codeFontCustom: e.target.value }),
        }),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('codeLigatures')),
          h(Switch, { checked: prefs.codeLigatures, onChange: (v) => controller.update({ codeLigatures: v }), label: t('codeLigatures') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('terminalFont')),
          h('input', {
            type: 'text',
            className: 'opd-input',
            style: { width: '170px' },
            placeholder: 'JetBrains Mono',
            value: prefs.terminalFont,
            onChange: (e) => controller.update({ terminalFont: e.target.value }),
          }),
        ),
        h('span', { className: 'opd-dock-label' }, t('customCss')),
        h('textarea', {
          className: 'opd-textarea',
          placeholder: '/* Custom CSS rules */',
          value: cssDraft,
          onChange: (e) => setCssDraft(e.target.value),
        }),
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          h('button', {
            type: 'button',
            className: 'opd-btn opd-btn-primary',
            onClick: async () => {
              controller.update({ customCss: cssDraft })
              await saveHostCustomCss(cssDraft)
              setCssStatus(t('cssSaved'))
              window.setTimeout(() => setCssStatus(''), 1800)
            },
          }, t('saveCss')),
          h('button', {
            type: 'button',
            className: 'opd-btn',
            onClick: async () => {
              setCssDraft('')
              controller.update({ customCss: '' })
              await saveHostCustomCss('')
            },
          }, t('clearCss')),
          cssStatus && h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-state-success-primary, #45b58a)' } }, cssStatus),
        ),
      ),
    )

    const renderWorkspace = () => h(React.Fragment, null,
      match('periodic', 'vial', 'context', 'effort', '周期表', '试管', '上下文', '推理') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.models')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('periodic.enabled')),
          h(Switch, { checked: prefs.periodicPickerEnabled, onChange: (v) => controller.update({ periodicPickerEnabled: v }), label: t('periodic.enabled') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('effortSlider')),
          h(Switch, { checked: prefs.effortSlider, onChange: (v) => controller.update({ effortSlider: v }), label: t('effortSlider') }),
        ),
        h('button', {
          type: 'button',
          className: 'opd-btn',
          onClick: () => { controller.setPeriodicOpen(true) },
        }, `${t('periodic.open')} (Alt+M)`),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('vial.mode')),
          h(Seg, { options: VIAL_MODES, value: prefs.vialMode, onChange: (v) => controller.update({ vialMode: v }), labelFn: (v) => t(`vial.${v}`) }),
        ),
      ),
      match('hero', 'ripple', 'conv', 'heatmap', 'studio', '首页', '对话', '字符', '波纹', '流体', '热力图') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.ripple')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('heroSweep.label')),
          h(Switch, { checked: prefs.heroSweep, onChange: (v) => controller.update({ heroSweep: v }), label: t('heroSweep.label') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('convRipple')),
          h(Seg, { options: CONV_RIPPLE_LEVELS, value: prefs.convRipple, onChange: (v) => controller.update({ convRipple: v }), labelFn: (v) => t(`convRipple.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('heatmap.setting')),
          h(Switch, { checked: prefs.showHeatmap, onChange: (v) => controller.update({ showHeatmap: v }), label: t('heatmap.setting') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('holidaySnow')),
          h(Switch, { checked: prefs.holidaySnow, onChange: (v) => controller.update({ holidaySnow: v }), label: t('holidaySnow') }),
        ),
      ),
      match('fold', 'outline', 'draft', 'guard', 'compact', 'session', '折叠', '大纲', '草稿', '临界', '会话') &&
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.workbench')),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('codeFold.setting')),
          h(Switch, { checked: prefs.codeFold, onChange: (v) => controller.update({ codeFold: v }), label: t('codeFold.setting') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('turnOutline.setting')),
          h(Switch, { checked: prefs.turnOutline, onChange: (v) => controller.update({ turnOutline: v }), label: t('turnOutline.setting') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('composerDrafts.setting')),
          h(Switch, { checked: prefs.composerDrafts, onChange: (v) => controller.update({ composerDrafts: v }), label: t('composerDrafts.setting') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('contextGuard.setting')),
          h(Switch, { checked: prefs.contextGuard, onChange: (v) => controller.update({ contextGuard: v }), label: t('contextGuard.setting') }),
        ),
        prefs.contextGuard && h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, `${t('contextGuard.threshold')}: ${prefs.compactThreshold}%`),
          h('input', {
            type: 'range', className: 'opd-slider', min: 60, max: 95, step: 1,
            value: prefs.compactThreshold,
            onChange: (e) => controller.update({ compactThreshold: Number(e.target.value) }),
          }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('sessionManager.setting')),
          h(Switch, { checked: prefs.sessionManager, onChange: (v) => controller.update({ sessionManager: v }), label: t('sessionManager.setting') }),
        ),
      ),
    )

    const renderWallpaper = () => h(React.Fragment, null,
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('wallpaper.mode')),
        h(Seg, {
          options: WALLPAPER_MODES,
          value: prefs.wallpaperMode,
          onChange: (v) => controller.update({ wallpaperMode: v }),
          labelFn: (v) => t(`wallpaper.${v}`),
        }),
        prefs.wallpaperMode === 'procedural' && h('div', { style: { marginTop: '6px' } },
          h(Seg, {
            options: PROCEDURAL_WORLDS,
            value: prefs.wallpaperWorld,
            onChange: (v) => controller.update({ wallpaperWorld: v }),
            labelFn: (v) => t(`wp.${v}`),
          }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, `${t('wallpaper.opacity')}: ${prefs.wallpaperOpacity}%`),
          h('input', { type: 'range', className: 'opd-slider', min: 0, max: 100, value: prefs.wallpaperOpacity, onChange: e => controller.update({ wallpaperOpacity: Number(e.target.value) }) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, `${t('wallpaper.blur')}: ${prefs.wallpaperBlur}px`),
          h('input', { type: 'range', className: 'opd-slider', min: 0, max: 32, value: prefs.wallpaperBlur, onChange: e => controller.update({ wallpaperBlur: Number(e.target.value) }) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, `${t('wallpaper.dim')}: ${prefs.wallpaperDim}%`),
          h('input', { type: 'range', className: 'opd-slider', min: 0, max: 80, value: prefs.wallpaperDim, onChange: e => controller.update({ wallpaperDim: Number(e.target.value) }) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, `${t('wallpaper.convOverlay')}: ${prefs.convOverlay}%`),
          h('input', { type: 'range', className: 'opd-slider', min: 0, max: 100, value: prefs.convOverlay, onChange: e => controller.update({ convOverlay: Number(e.target.value) }) }),
        ),
      ),
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('wallpaper.media')),
        h('input', {
          ref: fileRef,
          type: 'file',
          accept: 'image/*,video/mp4,video/webm',
          style: { display: 'none' },
          onChange: async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            setWpError('')
            try {
              const item = await uploadHostWallpaper(file)
              setWallpapers(prev => [item, ...prev])
              controller.update({ wallpaperMode: 'media', wallpaperMediaId: item.id })
            } catch (err) {
              setWpError(err?.message || 'Upload failed')
            }
          },
        }),
        h('button', { type: 'button', className: 'opd-btn', onClick: () => fileRef.current?.click?.() }, t('wallpaper.upload')),
        wpError && h('div', { style: { color: 'var(--dsw-alias-state-error-primary, #f0616a)', fontSize: '11px' } }, wpError),
        wallpapers.length === 0
          ? h('div', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '11.5px' } }, t('wallpaper.empty'))
          : wallpapers.map(item => h('div', { key: item.id, className: 'opd-wp-card' },
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, `${item.kind === 'video' ? '🎬' : '🖼️'} ${item.name}`),
            h('button', {
              type: 'button',
              className: prefs.wallpaperMode === 'media' && prefs.wallpaperMediaId === item.id ? 'opd-btn opd-btn-primary' : 'opd-btn',
              onClick: () => controller.update({ wallpaperMode: 'media', wallpaperMediaId: item.id }),
            }, 'Use'),
            h('button', {
              type: 'button',
              className: 'opd-btn',
              onClick: async () => {
                await deleteHostWallpaper(item.id)
                setWallpapers(prev => prev.filter(w => w.id !== item.id))
                if (prefs.wallpaperMediaId === item.id) controller.update({ wallpaperMediaId: '', wallpaperMode: 'off' })
              },
            }, t('wallpaper.delete')),
          )),
      ),
    )

    const renderMascot = () => {
      const catalog = getCodexCatalog()
      const speciesList = getPetSpecies()
      const unlockedCount = catalog.filter(entry => (bondSnap?.codex?.[entry.id]?.n || 0) > 0).length
      return h(React.Fragment, null,
        h('div', { className: 'opd-dock-section' },
          h('div', { className: 'opd-dock-section-title' }, t('pet.label')),
          h('div', { className: 'opd-dock-row' },
            h('span', { className: 'opd-dock-label' }, t('pet.label')),
            h(Switch, { checked: prefs.showPet, onChange: (v) => controller.update({ showPet: v }), label: t('pet.label') }),
          ),
          h('div', { className: 'opd-dock-row' },
            h('span', { className: 'opd-dock-label' }, t('pet.roster')),
            h(Seg, { options: PET_ROSTERS, value: prefs.petRoster, onChange: (v) => controller.update({ petRoster: v }), labelFn: (v) => t(`pet.roster.${v}`) }),
          ),
          h('div', { className: 'opd-dock-row' },
            h('span', { className: 'opd-dock-label' }, t('pet.winterDecor')),
            h(Switch, { checked: prefs.winterDecor, onChange: (v) => controller.update({ winterDecor: v }), label: t('pet.winterDecor') }),
          ),
          h('div', { className: 'opd-dock-row' },
            h('span', { className: 'opd-dock-label' }, t('holidaySnow')),
            h(Switch, { checked: prefs.holidaySnow, onChange: (v) => controller.update({ holidaySnow: v }), label: t('holidaySnow') }),
          ),
          h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' } },
            h('button', { type: 'button', className: 'opd-btn', onClick: () => emitOpdEvent('mascot-action', { action: 'feed_donut', species: 'whale' }) }, `🍩 ${t('pet.feedDonut')}`),
            h('button', { type: 'button', className: 'opd-btn', onClick: () => emitOpdEvent('mascot-action', { action: 'feed_coffee', species: 'clawd' }) }, `☕ ${t('pet.feedCoffee')}`),
            h('button', { type: 'button', className: 'opd-btn', onClick: () => emitOpdEvent('mascot-action', { action: 'pat', species: 'cat' }) }, `👋 ${t('pet.pat')}`),
          ),
        ),
        h('div', { className: 'opd-dock-section' },
          h('div', { className: 'opd-dock-section-title' }, t('pet.bondTitle')),
          speciesList.map(sp => {
            const xp = bondSnap?.pets?.[sp]?.xp || 0
            const info = resolveBondLevel(xp)
            return h('div', { key: sp, className: 'opd-dock-row' },
              h('span', { style: { width: '88px', fontSize: '12px' } }, SPECIES_LABEL[sp] || sp),
              h('div', { className: 'opd-bond-bar' },
                h('div', { className: 'opd-bond-fill', style: { width: `${Math.round(info.progress * 100)}%` } }),
              ),
              h('span', { style: { width: '64px', textAlign: 'right', fontSize: '11px', color: 'var(--dsw-alias-label-tertiary)' } }, `Lv.${info.lv} ${xp}XP`),
            )
          }),
        ),
        h('div', { className: 'opd-dock-section' },
          h('div', { className: 'opd-dock-section-title' }, `${t('pet.codexTitle')} · ${unlockedCount}/${catalog.length}`),
          h('div', { className: 'opd-codex-grid' },
            catalog.map(entry => {
              const rec = bondSnap?.codex?.[entry.id]
              const unlocked = (rec?.n || 0) > 0
              return h('div', { key: entry.id, className: 'opd-codex-item', 'data-unlocked': unlocked ? '1' : '0' },
                h('div', { style: { fontWeight: 600 } }, `${entry.secret ? '✨ ' : ''}${t(entry.titleKey)}`),
                h('div', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '10px', marginTop: '2px' } }, unlocked ? `${rec.n}× · +${entry.xp}XP` : t(entry.hintKey)),
              )
            }),
          ),
        ),
      )
    }

    const renderAi = () => h(React.Fragment, null,
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('ai.mode')),
        h(Seg, { options: TRANSLATOR_MODES, value: prefs.translatorMode, onChange: (v) => controller.update({ translatorMode: v }), labelFn: (v) => t(`ai.${v}`) }),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('ai.view')),
          h(Seg, { options: TRANSLATOR_VIEWS, value: prefs.translatorView, onChange: (v) => controller.update({ translatorView: v }), labelFn: (v) => t(`ai.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('ai.targetLang')),
          h('select', {
            className: 'opd-select',
            style: { width: '130px' },
            value: prefs.translatorTargetLang,
            onChange: (e) => controller.update({ translatorTargetLang: e.target.value }),
          },
            ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'].map(code => h('option', { key: code, value: code }, code)),
          ),
        ),
        prefs.translatorMode === 'openai' && h(React.Fragment, null,
          h('span', { className: 'opd-dock-label' }, t('ai.endpoint')),
          h('input', { className: 'opd-input', value: prefs.translatorEndpoint, onChange: e => controller.update({ translatorEndpoint: e.target.value }) }),
          h('span', { className: 'opd-dock-label' }, t('ai.model')),
          h('input', { className: 'opd-input', value: prefs.translatorModel, onChange: e => controller.update({ translatorModel: e.target.value }) }),
          h('span', { className: 'opd-dock-label' }, t('ai.apiKey')),
          h('input', { className: 'opd-input', type: 'password', value: prefs.translatorApiKey, onChange: e => controller.update({ translatorApiKey: e.target.value }) }),
        ),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' } },
          h('button', {
            type: 'button',
            className: 'opd-btn opd-btn-primary',
            disabled: diagBusy,
            onClick: async () => {
              setDiagBusy(true)
              setDiagResult(null)
              const res = await diagnoseTranslator(prefs)
              setDiagResult(res)
              setDiagBusy(false)
            },
          }, diagBusy ? '…' : t('ai.diagnose')),
          h('button', {
            type: 'button',
            className: 'opd-btn',
            onClick: () => {
              clearTranslationCache()
              setDiagResult({ ok: true, sample: t('ai.cacheCleared') })
            },
          }, t('ai.clearCache')),
        ),
        diagResult && h('div', {
          style: {
            marginTop: '6px', padding: '7px 9px', borderRadius: '6px', fontSize: '11px',
            border: `1px solid ${diagResult.ok ? 'var(--dsw-alias-state-success-primary, #45b58a)' : 'var(--dsw-alias-state-error-primary, #f0616a)'}`,
            color: diagResult.ok ? 'var(--dsw-alias-state-success-primary, #45b58a)' : 'var(--dsw-alias-state-error-primary, #f0616a)',
          },
        }, diagResult.ok
          ? `OK${diagResult.latencyMs ? ` (${diagResult.latencyMs}ms)` : ''}${diagResult.sample ? ` · ${diagResult.sample}` : ''}`
          : `ERR: ${diagResult.error || 'Unknown error'}`),
      ),
    )

    const renderSystem = () => h(React.Fragment, null,
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.modules')),
        HIDEABLE_MODULES.map(mod => {
          const shown = !prefs.hiddenDockTabs.includes(mod)
          return h('div', { key: mod, className: 'opd-dock-row' },
            h('span', { className: 'opd-dock-label' }, t(`dock.tab.${mod}`)),
            h(Switch, {
              checked: shown,
              label: t(`dock.tab.${mod}`),
              onChange: (next) => {
                if (next) controller.showModule(mod)
                else controller.hideModule(mod, t(`dock.tab.${mod}`))
              },
            }),
          )
        }),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('language')),
          h(Seg, { options: LANG_OPTIONS, value: prefs.language, onChange: v => controller.update({ language: v }), labelFn: v => t(`lang.${v}`) }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('batterySaver')),
          h(Switch, { checked: prefs.batterySaver, onChange: v => controller.update({ batterySaver: v }), label: t('batterySaver') }),
        ),
        h('div', { className: 'opd-dock-row' },
          h('span', { className: 'opd-dock-label' }, t('showDockTrigger')),
          h(Switch, { checked: prefs.showDockTrigger, onChange: v => controller.update({ showDockTrigger: v }), label: t('showDockTrigger') }),
        ),
      ),
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.config')),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('button', {
            type: 'button',
            className: 'opd-btn',
            onClick: () => {
              const json = controller.exportJson()
              const blob = new Blob([json], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'obsidian-prism-dsh-config.json'
              a.click()
              URL.revokeObjectURL(url)
            },
          }, t('exportConfig')),
          h('input', {
            ref: importRef, type: 'file', accept: 'application/json', style: { display: 'none' },
            onChange: async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                controller.importJson(await f.text())
                setImportStatus('OK')
              } catch (err) {
                setImportStatus(err?.message || 'Invalid JSON')
              }
            },
          }),
          h('button', { type: 'button', className: 'opd-btn', onClick: () => importRef.current?.click?.() }, t('importConfig')),
          h('button', { type: 'button', className: 'opd-btn', onClick: () => controller.resetDefaults(t('dock.resetDone')) }, t('resetDefaults')),
        ),
        importStatus && h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, importStatus),
      ),
      h('div', { className: 'opd-dock-section' },
        h('div', { className: 'opd-dock-section-title' }, t('section.about')),
        h('div', { style: { fontSize: '11.5px', lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)' } },
          h('strong', { style: { color: 'var(--dsw-alias-label-primary)' } }, 'Obsidian Prism DSH v1.0.0'),
          ' · GPL-3.0-only',
          h('br'),
          'Built upon ',
          h('a', { href: 'https://github.com/RMvdesi/obsidian-prism', target: '_blank', rel: 'noreferrer', style: { color: 'var(--dsw-alias-link)' } }, 'RMvdesi/obsidian-prism'),
          ' by @RMvdesi. Preserves LICENSE, NOTICE, and THIRD_PARTY_NOTICES.md.',
        ),
      ),
    )

    const panelInner = h(React.Fragment, null,
      h('div', { className: 'opd-dock-head' },
        h('div', null,
          h('h2', { className: 'opd-dock-title' }, inline ? t('title') : t('dock.title')),
          h('div', { className: 'opd-dock-sub' }, inline ? t('desc') : t('dock.subtitle')),
        ),
        !inline && h('button', { type: 'button', className: 'opd-btn', onClick: () => controller.setDockOpen(false) }, 'Esc'),
      ),
      h('div', { className: 'opd-dock-search-wrap' },
        h('input', {
          ref: searchRef,
          type: 'search',
          className: 'opd-dock-search',
          placeholder: t('dock.search'),
          value: search,
          onChange: e => setSearch(e.target.value),
        }),
      ),
      h('div', { className: 'opd-dock-tabs', role: 'tablist' },
        visibleTabs.map((tabId, idx) => h('button', {
          key: tabId,
          type: 'button',
          role: 'tab',
          className: 'opd-dock-tab',
          'aria-selected': activeTab === tabId,
          onClick: () => setActiveTab(tabId),
        },
          h('span', null, `${idx + 1}. ${t(`dock.tab.${tabId}`)}`),
          HIDEABLE_MODULES.includes(tabId) && h('span', {
            className: 'opd-dock-tab-hide',
            title: 'Hide tab',
            onClick: (e) => {
              e.stopPropagation()
              controller.hideModule(tabId, t(`dock.tab.${tabId}`))
            },
          }, '×'),
        )),
      ),
      h('div', { className: 'opd-dock-body' },
        activeTab === 'appearance' && renderAppearance(),
        activeTab === 'workspace' && renderWorkspace(),
        activeTab === 'system' && renderSystem(),
        activeTab === 'wallpaper' && renderWallpaper(),
        activeTab === 'mascot' && renderMascot(),
        activeTab === 'ai' && renderAi(),
      ),
    )

    if (inline) {
      return h('div', { className: 'opd-settings-page', 'data-opd-settings-page': '1' },
        h('style', { 'data-opd-dock': '1' }, DOCK_CSS),
        panelInner,
      )
    }

    const activeW = dragSize?.w ?? prefs.dockWidth
    const activeH = dragSize?.h ?? prefs.dockHeight
    const shellStyle = activeH > 0
      ? { width: `${activeW}px`, height: `${activeH}px`, bottom: 'auto' }
      : { width: `${activeW}px` }

    const dockNode = h(React.Fragment, null,
      h('style', { 'data-opd-dock': '1' }, DOCK_CSS),
      h('aside', {
        ref: shellRef,
        className: 'opd-dock-shell',
        role: 'dialog',
        'aria-label': t('dock.title'),
        style: shellStyle,
      },
        h('div', {
          className: 'opd-dock-resizer',
          title: '拖拽调节宽度 · 双击还原',
          onPointerDown: startResize('x'),
          onDoubleClick: resetDockSize,
        }),
        h('div', {
          className: 'opd-dock-resizer-bottom',
          title: '拖拽调节高度 · 双击还原',
          onPointerDown: startResize('y'),
          onDoubleClick: resetDockSize,
        }),
        h('div', {
          className: 'opd-dock-resizer-corner',
          title: '拖拽调节宽高 · 双击还原',
          onPointerDown: startResize('xy'),
          onDoubleClick: resetDockSize,
        }),
        panelInner,
      ),
      undoToast,
    )
    if (typeof document !== 'undefined' && document.body && typeof ReactDOM?.createPortal === 'function') {
      return ReactDOM.createPortal(dockNode, document.body)
    }
    return dockNode
  }

  return PrismPanel
}

export function createPrismSettingsPage(React) {
  const PrismPanel = createPrismDock(React)
  return function PrismSettingsPage({ controller, t }) {
    return React.createElement(PrismPanel, { controller, t, inline: true })
  }
}

export function createPrismDockButton(React) {
  const h = React.createElement
  return function PrismDockButton({ controller, t }) {
    const show = React.useSyncExternalStore(controller.subscribe, () => controller.get().showDockTrigger)
    const open = React.useSyncExternalStore(controller.subscribe, () => controller.isDockOpen())
    if (!show) return null
    return h(React.Fragment, null,
      h('style', { 'data-opd-dock-btn': '1' }, DOCK_CSS),
      h('button', {
        type: 'button',
        className: 'opd-dock-nav-btn',
        title: `${t('dock.title')} (Alt+Shift+P)`,
        'aria-label': t('dock.title'),
        'aria-pressed': open,
        onClick: () => controller.setDockOpen(!open),
      },
        h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round', 'aria-hidden': true },
          h('polygon', { points: '8,1.5 14,12.8 2,12.8' }),
          h('line', { x1: 8, y1: 1.5, x2: 8, y2: 12.8, strokeOpacity: 0.5 }),
        ),
      ),
    )
  }
}
