import { AMBIENT_CSS, SQUIRCLE_CSS, THEMES } from './optical/themes.js'
import { clearVisualAccents, syncVisualAccents } from './optical/visual-accents.js'
import { clearCustomAssets, fetchHostCustomCss, syncCustomAssets } from './optical/custom-assets.js'
import { createComposerRim } from './optical/rim.js'
import { createHolidaySnow } from './optical/holiday-snow.js'
import { bindMotion } from './motion/motion.js'
import { bindSmoothCaret } from './motion/smooth-caret.js'
import { bindStreamChoreography, createConvAura } from './motion/stream-choreography.js'
import { CRYSTAL_CSS, createCrystalModelLabel } from './model/crystal.js'
import { createEffortSlider } from './model/reasoning.js'
import { createPeriodicPickerModal, createPeriodicTrigger } from './model/periodic-picker.js'
import { VIAL_CSS, bindInlineComposerDock, createContextVial } from './model/vial.js'
import { createWallpaperStage } from './wallpaper/wallpaper-stage.js'
import { createHeroSweep } from './home/hero-gl.js'
import { createHeroHeatmap } from './home/studio-panel.js'
import { createStudioExtras } from './home/studio-extras.js'
import { createComposerMascotOverlay, createPetSessionBridge } from './mascot/pet-stage.js'
import { bindWorkbenchEnhancer } from './workbench/enhancer.js'
import { bindComposerDrafts } from './workbench/composer-drafts.js'
import { GUARD_CSS, createContextGuard } from './workbench/context-guard.js'
import { bindThoughtTranslator } from './workbench/thought-translator.js'
import { mountSessionManager } from './workbench/session-manager.js'
import { createPrismDock, createPrismDockButton, createPrismSettingsPage } from './ui/prism-dock.js'
import { createSettingsRow } from './ui/settings-row.js'
import { COPY, createTranslator } from './core/i18n.js'
import { createController } from './core/store.js'

const React = require('react')

const LOCALE_NS = 'obsidian-prism-dsh'
const INPUT_DOCK_SLOT = 'conversation.input.dock'
const INPUT_RIGHT_SLOT = 'conversation.input.right'
const COMPOSER_DOCK_SLOT = 'conversation.composer.dock'
const MODEL_LABEL_SLOT = 'conversation.input.model.label'
const MODEL_OPTIONS_SLOT = 'conversation.input.model.options'
const HERO_FRAME_SLOT = 'conversation.hero.frame'
const SHELL_OVERLAY_SLOT = 'shell.overlay'

const SettingsRow = createSettingsRow(React)
const PrismDock = createPrismDock(React)
const PrismDockButton = createPrismDockButton(React)
const PrismSettingsPage = createPrismSettingsPage(React)
const EffortSlider = createEffortSlider(React)
const CrystalModelLabel = createCrystalModelLabel(React)
const PeriodicTrigger = createPeriodicTrigger(React)
const PeriodicPickerModal = createPeriodicPickerModal(React)
const ContextVial = createContextVial(React)
const ContextGuard = createContextGuard(React)
const WallpaperStage = createWallpaperStage(React)
const ComposerMascotOverlay = createComposerMascotOverlay(React)
const PetSessionBridge = createPetSessionBridge(React)
const HeroSweep = createHeroSweep(React)
const HeroHeatmap = createHeroHeatmap(React)
const StudioExtras = createStudioExtras(React)
const ComposerRim = createComposerRim(React)
const HolidaySnow = createHolidaySnow(React)
const ConvAura = createConvAura(React)

function HeroStage({ hero, children, useSessions, useWorkspaces, controller, t }) {
  const heroSweep = React.useSyncExternalStore(controller.subscribe, () => controller.get().heroSweep)
  const convRipple = React.useSyncExternalStore(controller.subscribe, () => controller.get().convRipple)
  const darkAura = React.useSyncExternalStore(controller.subscribe, () => controller.get().darkAura)
  const ambient = React.useSyncExternalStore(controller.subscribe, () => controller.get().ambient)
  const targetFps = React.useSyncExternalStore(controller.subscribe, () => controller.get().targetFps)
  const showHeatmap = React.useSyncExternalStore(controller.subscribe, () => controller.get().showHeatmap)
  const heatmapCollapsed = React.useSyncExternalStore(controller.subscribe, () => controller.get().heatmapCollapsed)
  const convAura = React.useSyncExternalStore(controller.subscribe, () => controller.get().convAura)
  const holidaySnow = React.useSyncExternalStore(controller.subscribe, () => controller.get().holidaySnow)
  const batterySaver = React.useSyncExternalStore(controller.subscribe, () => controller.get().batterySaver)
  const palette = React.useSyncExternalStore(controller.subscribe, () => controller.getResolvedPalette())
  const accent = React.useSyncExternalStore(controller.subscribe, () => controller.getResolvedAccent())
  const glass = React.useSyncExternalStore(controller.subscribe, () => controller.get().glass)
  const radius = React.useSyncExternalStore(controller.subscribe, () => controller.get().radius)
  const scheme = React.useSyncExternalStore(controller.subscribe, () => controller.getColorScheme())
  const stageHandleRef = React.useRef(null)
  const rippleActive = !batterySaver && (hero ? heroSweep : (convRipple !== 'off' || convAura))

  React.useEffect(() => {
    if (!rippleActive) return undefined
    const id = window.requestAnimationFrame?.(() => {
      stageHandleRef.current?.refreshCalmZones?.()
    })
    return () => { if (id) window.cancelAnimationFrame?.(id) }
  }, [hero, rippleActive, showHeatmap, heatmapCollapsed])

  // Keep host children in a fixed React tree slot.
  return React.createElement(
    'div',
    {
      className: 'opd-hero-stage',
      'data-opd-studio': hero && showHeatmap ? '1' : undefined,
      style: { display: 'var(--opd-hero-display, contents)' },
    },
    rippleActive
      ? React.createElement(HeroSweep, {
        palette,
        accent,
        scheme,
        glass,
        mode: hero ? 'home' : 'conv',
        convLevel: convRipple,
        convAura,
        darkAura,
        ambient,
        targetFps,
        handleRef: stageHandleRef,
      })
      : null,
    hero && showHeatmap
      ? React.createElement(HeroHeatmap, {
        useSessions,
        useWorkspaces,
        collapsePreference: heatmapCollapsed,
        onToggleCollapse: controller.setHeatmapCollapsed,
        scheme,
        glass,
        radius,
        t,
      })
      : null,
    hero && showHeatmap && !heatmapCollapsed
      ? React.createElement(StudioExtras, { useSessions, t })
      : null,
    React.createElement(ConvAura, { enabled: convAura && !batterySaver }),
    React.createElement(HolidaySnow, { enabled: holidaySnow && !batterySaver, scheme }),
    React.createElement(ComposerRim, { controller }),
    React.createElement(ComposerMascotOverlay, { controller, t }),
    children,
  )
}

const plugin = {
  inject: ['theme', 'slots', 'locale'],
  apply(ctx) {
    let controller
    ctx.effect(() => {
      const unregister = []
      const dispose = () => {
        try {
          controller?.dispose()
        } finally {
          unregister.reverse().forEach(remove => remove())
        }
      }
      try {
        for (const theme of THEMES) unregister.push(ctx.theme.register(theme))
        controller = createController(ctx)
        controller.sync()
        return dispose
      } catch (error) {
        dispose()
        throw error
      }
    })

    const t = createTranslator(ctx, () => controller?.get().language || 'auto')

    // Damped spring motion, visual accents, custom fonts/CSS, smooth caret, stream ink choreography
    ctx.effect(() => {
      const motion = bindMotion()
      const caret = bindSmoothCaret()
      const stream = bindStreamChoreography()
      const enhancer = bindWorkbenchEnhancer()
      const drafts = bindComposerDrafts()
      const translator = bindThoughtTranslator()
      const inlineDock = bindInlineComposerDock()

      const applyAll = () => {
        const prefs = controller.get()
        const scheme = controller.getColorScheme()
        motion.apply(prefs.motion, prefs.batterySaver)
        caret.apply(prefs.smoothCaret && prefs.motion !== 'off' && !prefs.batterySaver)
        stream.apply(prefs.streamChoreography && prefs.motion !== 'off' && !prefs.batterySaver)
        syncVisualAccents(prefs, scheme)
        syncCustomAssets(prefs)
        enhancer.apply(prefs)
        drafts.apply(prefs.composerDrafts)
        translator.apply(prefs)
      }
      applyAll()
      void fetchHostCustomCss().then((hostCss) => {
        if (hostCss && !controller.get().customCss) {
          controller.update({ customCss: hostCss })
        }
      })
      const unsub = controller.subscribe(applyAll)
      return () => {
        unsub()
        motion.dispose()
        caret.dispose()
        stream.dispose()
        enhancer.dispose()
        drafts.dispose()
        translator.dispose()
        inlineDock.dispose()
        clearVisualAccents()
        clearCustomAssets()
      }
    })

    ctx.effect(() => ctx.locale.register(LOCALE_NS, COPY))
    mountSessionManager(ctx, controller)

    // Shell overlay: Squircle, Ambient, Crystal CSS, Wallpaper Stage, Periodic Picker Modal, Prism Dock
    ctx.slots.inject(SHELL_OVERLAY_SLOT, () => {
      const disposeSquircle = ctx.slots.register(
        { name: SHELL_OVERLAY_SLOT, id: 'opd-squircle' },
        () => React.createElement('style', { 'data-opd-squircle': '' }, SQUIRCLE_CSS),
      )
      const disposeAmbientStyle = ctx.slots.register(
        { name: SHELL_OVERLAY_SLOT, id: 'opd-ambient-style' },
        () => React.createElement('style', { 'data-opd-ambient': '' }, `${AMBIENT_CSS}\n${VIAL_CSS}\n${GUARD_CSS}`),
      )
      const disposeWallpaper = ctx.slots.register(
        { name: SHELL_OVERLAY_SLOT, id: 'opd-wallpaper' },
        () => React.createElement(WallpaperStage, { controller }),
      )
      const disposePeriodicModal = ctx.slots.register(
        { name: SHELL_OVERLAY_SLOT, id: 'opd-periodic-modal' },
        () => React.createElement(PeriodicPickerModal, { ctx, controller, t }),
      )
      const disposeDock = ctx.slots.register(
        { name: SHELL_OVERLAY_SLOT, id: 'opd-prism-dock' },
        () => React.createElement(PrismDock, { controller, t }),
      )
      let disposeCrystalStyle
      const syncCrystalStyle = () => {
        if (controller.isPrismActive()) {
          disposeCrystalStyle ??= ctx.slots.register(
            { name: SHELL_OVERLAY_SLOT, id: 'opd-crystal-style' },
            () => React.createElement('style', { 'data-opd-crystal': '1' }, CRYSTAL_CSS),
          )
        } else {
          disposeCrystalStyle?.()
          disposeCrystalStyle = undefined
        }
      }
      syncCrystalStyle()
      const unsub = controller.subscribe(syncCrystalStyle)
      return () => {
        unsub()
        disposeCrystalStyle?.()
        disposeDock()
        disposePeriodicModal()
        disposeWallpaper()
        disposeAmbientStyle()
        disposeSquircle()
      }
    })

    // 512K Physical Context Vial & Context Guard (/compact)
    ctx.slots.inject(COMPOSER_DOCK_SLOT, () => {
      let disposeVial
      let currentMode = null
      const syncVial = () => {
        const mode = controller.get().vialMode
        if (mode === currentMode) return
        disposeVial?.()
        disposeVial = undefined
        currentMode = mode
        if (mode === 'replace') {
          disposeVial = ctx.slots.register(
            { name: COMPOSER_DOCK_SLOT, id: 'usage', priority: -1, locale: LOCALE_NS },
            props => React.createElement(ContextVial, { ...props, controller, t }),
          )
        } else if (mode === 'coexist') {
          disposeVial = ctx.slots.register(
            { name: COMPOSER_DOCK_SLOT, id: 'opd-context-vial', order: 1, locale: LOCALE_NS },
            props => React.createElement(ContextVial, { ...props, controller, t }),
          )
        }
      }
      const disposeGuard = ctx.slots.register(
        { name: COMPOSER_DOCK_SLOT, id: 'opd-context-guard', order: 3, locale: LOCALE_NS },
        props => React.createElement(ContextGuard, { ...props, controller, t }),
      )
      syncVial()
      const unsub = controller.subscribe(syncVial)
      return () => {
        unsub()
        disposeVial?.()
        disposeGuard()
      }
    })

    // Periodic Picker Trigger button in composer toolbar
    ctx.slots.inject(INPUT_RIGHT_SLOT, () => ctx.slots.register(
      { name: INPUT_RIGHT_SLOT, id: 'opd-periodic-trigger', order: 20, locale: LOCALE_NS },
      props => React.createElement(PeriodicTrigger, { ...props, controller, t }),
    ))

    // Starfield Reasoning Effort Slider in model menu
    ctx.slots.inject(MODEL_OPTIONS_SLOT, () => {
      let disposeEffort
      const syncEffort = () => {
        if (controller.get().effortSlider) {
          disposeEffort ??= ctx.slots.register(
            { name: MODEL_OPTIONS_SLOT, id: 'opd-effort', order: 50, locale: LOCALE_NS },
            props => React.createElement(EffortSlider, Object.assign({}, props, {
              ctx,
              t: typeof props.t === 'function' ? props.t : t,
            })),
          )
        } else {
          disposeEffort?.()
          disposeEffort = undefined
        }
      }
      syncEffort()
      const unsub = controller.subscribe(syncEffort)
      return () => {
        unsub()
        disposeEffort?.()
      }
    })

    // Cut-crystal model pill (only while an Obsidian Prism theme is active)
    ctx.slots.inject(MODEL_LABEL_SLOT, () => {
      let unregister
      const syncCrystal = () => {
        if (controller.isPrismActive()) {
          unregister ??= ctx.slots.register(
            { name: MODEL_LABEL_SLOT },
            props => React.createElement(CrystalModelLabel, { ...props, ctx, controller }),
          )
        } else {
          unregister?.()
          unregister = undefined
        }
      }
      syncCrystal()
      const unsub = controller.subscribe(syncCrystal)
      return () => {
        unsub()
        unregister?.()
      }
    })

    // Zero-DOM Pet & Session State bridge
    ctx.slots.inject(INPUT_DOCK_SLOT, () => {
      let unregister
      const syncPetBridge = () => {
        if (controller.get().showPet || controller.get().convAura || controller.get().accent === 'follow-model') {
          unregister ??= ctx.slots.register(
            { name: INPUT_DOCK_SLOT, id: 'opd-pet-bridge', order: 50, locale: LOCALE_NS },
            props => React.createElement(PetSessionBridge, { ...props, ctx, controller }),
          )
        } else {
          unregister?.()
          unregister = undefined
        }
      }
      syncPetBridge()
      const unsub = controller.subscribe(syncPetBridge)
      return () => {
        unsub()
        unregister?.()
      }
    })

    // Hero Stage HOC
    ctx.slots.inject(HERO_FRAME_SLOT, () => ctx.slots.register(
      { name: HERO_FRAME_SLOT, id: 'opd-hero-stage', locale: LOCALE_NS, order: 10 },
      props => React.createElement(HeroStage, {
        ...props,
        controller,
        t: typeof props.t === 'function' ? props.t : t,
      }),
    ))

    // Native Sidebar Footer icon button for Prism Dock (clean native placement, no floating right-edge tab)
    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register(
      { name: 'sidebar.footer.action', id: 'opd-prism-dock-btn', order: 12, locale: LOCALE_NS },
      () => React.createElement(PrismDockButton, { controller, t }),
    ))

    // Native Settings -> General quick row
    ctx.slots.inject('settings.general.item', () => ctx.slots.register(
      { name: 'settings.general.item', id: 'obsidian-prism-dsh', order: 13, locale: LOCALE_NS },
      () => React.createElement(SettingsRow, { controller, t }),
    ))

    // Native Settings -> Dedicated Obsidian Prism Section (full customizable UI)
    ctx.slots.inject('settings.section', () => ctx.slots.register(
      {
        name: 'settings.section',
        id: 'obsidian-prism-dsh',
        order: 23,
        locale: LOCALE_NS,
        label() { return t('title') },
      },
      () => React.createElement(PrismSettingsPage, { controller, t }),
    ))

    // Native Plugins -> Obsidian Prism DSH -> Config page (same full customizable UI)
    ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register(
      {
        name: 'plugins.bundle.config',
        key: 'obsidian-prism-dsh',
        locale: LOCALE_NS,
        label() { return t('title') },
      },
      () => React.createElement(PrismSettingsPage, { controller, t }),
    ))
  },
}
