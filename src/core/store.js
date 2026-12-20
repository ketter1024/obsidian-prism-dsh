import { ACCENTS, AMBIENT_IDS, RADII, THEMES, ambientMul, accentMul, resolveModelAccent, resolvePairedTheme } from '../optical/themes.js'
import { GLASS_LEVELS, clearGlassStyle, glassTokens, syncGlassStyle } from '../optical/glass.js'
import { onOpdEvent } from './bus.js'

export const AUTO_PAIR_MODES = ['off', 'cool', 'warm']
export const PET_ROSTERS = ['quad-minis', 'quad', 'minis', 'crab']
export const CONV_RIPPLE_LEVELS = ['off', 'subtle', 'medium', 'full']
export const DARK_AURA_LEVELS = ['subtle', 'balanced', 'vivid']
export const TARGET_FPS_OPTIONS = ['auto', '30', '60', '120']
export const MOTION_TIERS = ['off', 'subtle', 'standard', 'ultra']
export const VIAL_MODES = ['off', 'coexist', 'replace']
export const BUBBLE_STYLES = ['classic', 'prism', 'aura']
export const CODE_FONTS = ['system', 'jetbrains', 'fira', 'cascadia', 'custom']
export const WALLPAPER_MODES = ['off', 'procedural', 'media']
export const PROCEDURAL_WORLDS = ['obsidian-aurora', 'prism-caustics', 'porcelain-mist', 'deep-space', 'warm-ember']
export const TRANSLATOR_MODES = ['off', 'machine', 'openai']
export const TRANSLATOR_VIEWS = ['bilingual', 'immersive']
export const LANG_OPTIONS = ['auto', 'zh', 'en']
export const HIDEABLE_MODULES = ['wallpaper', 'mascot', 'ai']

export const PREF_KEY = 'obsidian-prism-dsh:prefs'
export const LAYER_SOURCE = 'obsidian-prism-dsh/layers'
export const PREFS_SCHEMA_VERSION = 2

export const DEFAULT_PREFS = Object.freeze({
  _v: PREFS_SCHEMA_VERSION,
  palette: 'auto',
  autoPair: 'cool',
  accent: 'auto',
  radius: 'soft',
  glass: 'standard',
  ambient: '100',
  darkAura: 'balanced',
  targetFps: 'auto',
  motion: 'ultra',
  smoothCaret: true,
  streamChoreography: true,
  convAura: true,
  convRipple: 'medium',
  userBubbleStyle: 'classic',
  facetedCards: false,
  duotoneIcons: false,
  sidebarCompact: false,
  composerCompact: false,
  uiFont: '',
  codeFont: 'system',
  codeFontCustom: '',
  codeLigatures: true,
  terminalFont: '',
  customCss: '',
  showPet: true,
  petRoster: 'quad-minis',
  winterDecor: false,
  holidaySnow: false,
  heroSweep: true,
  showHeatmap: true,
  heatmapCollapsed: false,
  periodicPickerEnabled: true,
  effortSlider: true,
  vialMode: 'replace',
  codeFold: true,
  turnOutline: true,
  composerDrafts: false,
  contextGuard: true,
  compactThreshold: 80,
  sessionManager: true,
  wallpaperMode: 'off',
  wallpaperWorld: 'obsidian-aurora',
  wallpaperMediaId: '',
  wallpaperOpacity: 45,
  wallpaperBlur: 0,
  wallpaperDim: 20,
  convOverlay: 55,
  translatorMode: 'off',
  translatorView: 'bilingual',
  translatorTargetLang: 'zh-CN',
  translatorEndpoint: 'https://api.openai.com/v1',
  translatorModel: 'gpt-4o-mini',
  translatorApiKey: '',
  language: 'auto',
  batterySaver: false,
  showDockTrigger: true,
  dockWidth: 420,
  dockHeight: 0,
  hiddenDockTabs: [],
})

const clamp = (v, min, max, fallback) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback
}

export function sanitizePrefs(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const paletteValid = src.palette === 'auto' || THEMES.some(t => t.id === src.palette)
  const accentValid = src.accent === 'auto' || src.accent === 'follow-model' || ACCENTS.some(a => a.id === src.accent)
  const radiusValid = src.radius === 'soft' || RADII.some(r => r.id === src.radius)
  const hidden = Array.isArray(src.hiddenDockTabs)
    ? [...new Set(src.hiddenDockTabs.filter(id => HIDEABLE_MODULES.includes(id)))]
    : []

  return {
    _v: PREFS_SCHEMA_VERSION,
    palette: paletteValid ? src.palette : DEFAULT_PREFS.palette,
    autoPair: AUTO_PAIR_MODES.includes(src.autoPair) ? src.autoPair : DEFAULT_PREFS.autoPair,
    accent: accentValid ? src.accent : DEFAULT_PREFS.accent,
    radius: radiusValid ? src.radius : DEFAULT_PREFS.radius,
    glass: GLASS_LEVELS.includes(src.glass) ? src.glass : DEFAULT_PREFS.glass,
    ambient: src.ambient !== undefined && Number.isFinite(Number(src.ambient))
      ? String(clamp(src.ambient, 0, 100, Number(DEFAULT_PREFS.ambient)))
      : DEFAULT_PREFS.ambient,
    darkAura: DARK_AURA_LEVELS.includes(src.darkAura) ? src.darkAura : DEFAULT_PREFS.darkAura,
    targetFps: TARGET_FPS_OPTIONS.includes(String(src.targetFps)) ? String(src.targetFps) : DEFAULT_PREFS.targetFps,
    motion: MOTION_TIERS.includes(src.motion) ? src.motion : DEFAULT_PREFS.motion,
    smoothCaret: typeof src.smoothCaret === 'boolean' ? src.smoothCaret : DEFAULT_PREFS.smoothCaret,
    streamChoreography: typeof src.streamChoreography === 'boolean' ? src.streamChoreography : DEFAULT_PREFS.streamChoreography,
    convAura: typeof src.convAura === 'boolean' ? src.convAura : DEFAULT_PREFS.convAura,
    convRipple: CONV_RIPPLE_LEVELS.includes(src.convRipple) ? src.convRipple : DEFAULT_PREFS.convRipple,
    userBubbleStyle: BUBBLE_STYLES.includes(src.userBubbleStyle) ? src.userBubbleStyle : DEFAULT_PREFS.userBubbleStyle,
    facetedCards: typeof src.facetedCards === 'boolean' ? src.facetedCards : DEFAULT_PREFS.facetedCards,
    duotoneIcons: typeof src.duotoneIcons === 'boolean' ? src.duotoneIcons : DEFAULT_PREFS.duotoneIcons,
    sidebarCompact: typeof src.sidebarCompact === 'boolean' ? src.sidebarCompact : DEFAULT_PREFS.sidebarCompact,
    composerCompact: typeof src.composerCompact === 'boolean' ? src.composerCompact : DEFAULT_PREFS.composerCompact,
    uiFont: typeof src.uiFont === 'string' ? src.uiFont.slice(0, 160) : '',
    codeFont: CODE_FONTS.includes(src.codeFont) ? src.codeFont : DEFAULT_PREFS.codeFont,
    codeFontCustom: typeof src.codeFontCustom === 'string' ? src.codeFontCustom.slice(0, 160) : '',
    codeLigatures: typeof src.codeLigatures === 'boolean' ? src.codeLigatures : DEFAULT_PREFS.codeLigatures,
    terminalFont: typeof src.terminalFont === 'string' ? src.terminalFont.slice(0, 160) : '',
    customCss: typeof src.customCss === 'string' ? src.customCss.slice(0, 262144) : '',
    showPet: typeof src.showPet === 'boolean' ? src.showPet : DEFAULT_PREFS.showPet,
    petRoster: PET_ROSTERS.includes(src.petRoster) ? src.petRoster : DEFAULT_PREFS.petRoster,
    winterDecor: typeof src.winterDecor === 'boolean' ? src.winterDecor : DEFAULT_PREFS.winterDecor,
    holidaySnow: typeof src.holidaySnow === 'boolean' ? src.holidaySnow : DEFAULT_PREFS.holidaySnow,
    heroSweep: typeof src.heroSweep === 'boolean' ? src.heroSweep : DEFAULT_PREFS.heroSweep,
    showHeatmap: typeof src.showHeatmap === 'boolean' ? src.showHeatmap : DEFAULT_PREFS.showHeatmap,
    heatmapCollapsed: typeof src.heatmapCollapsed === 'boolean' ? src.heatmapCollapsed : DEFAULT_PREFS.heatmapCollapsed,
    periodicPickerEnabled: typeof src.periodicPickerEnabled === 'boolean' ? src.periodicPickerEnabled : DEFAULT_PREFS.periodicPickerEnabled,
    effortSlider: typeof src.effortSlider === 'boolean' ? src.effortSlider : DEFAULT_PREFS.effortSlider,
    vialMode: VIAL_MODES.includes(src.vialMode) ? src.vialMode : DEFAULT_PREFS.vialMode,
    codeFold: typeof src.codeFold === 'boolean' ? src.codeFold : DEFAULT_PREFS.codeFold,
    turnOutline: typeof src.turnOutline === 'boolean' ? src.turnOutline : DEFAULT_PREFS.turnOutline,
    composerDrafts: typeof src.composerDrafts === 'boolean' ? src.composerDrafts : DEFAULT_PREFS.composerDrafts,
    contextGuard: typeof src.contextGuard === 'boolean' ? src.contextGuard : DEFAULT_PREFS.contextGuard,
    compactThreshold: clamp(src.compactThreshold, 60, 95, DEFAULT_PREFS.compactThreshold),
    sessionManager: typeof src.sessionManager === 'boolean' ? src.sessionManager : DEFAULT_PREFS.sessionManager,
    wallpaperMode: WALLPAPER_MODES.includes(src.wallpaperMode) ? src.wallpaperMode : DEFAULT_PREFS.wallpaperMode,
    wallpaperWorld: PROCEDURAL_WORLDS.includes(src.wallpaperWorld) ? src.wallpaperWorld : DEFAULT_PREFS.wallpaperWorld,
    wallpaperMediaId: typeof src.wallpaperMediaId === 'string' ? src.wallpaperMediaId.slice(0, 120) : '',
    wallpaperOpacity: clamp(src.wallpaperOpacity, 0, 100, DEFAULT_PREFS.wallpaperOpacity),
    wallpaperBlur: clamp(src.wallpaperBlur, 0, 32, DEFAULT_PREFS.wallpaperBlur),
    wallpaperDim: clamp(src.wallpaperDim, 0, 80, DEFAULT_PREFS.wallpaperDim),
    convOverlay: clamp(src.convOverlay, 0, 100, DEFAULT_PREFS.convOverlay),
    translatorMode: TRANSLATOR_MODES.includes(src.translatorMode) ? src.translatorMode : DEFAULT_PREFS.translatorMode,
    translatorView: TRANSLATOR_VIEWS.includes(src.translatorView) ? src.translatorView : DEFAULT_PREFS.translatorView,
    translatorTargetLang: typeof src.translatorTargetLang === 'string' ? src.translatorTargetLang.slice(0, 16) : 'zh-CN',
    translatorEndpoint: typeof src.translatorEndpoint === 'string' ? src.translatorEndpoint.slice(0, 300) : DEFAULT_PREFS.translatorEndpoint,
    translatorModel: typeof src.translatorModel === 'string' ? src.translatorModel.slice(0, 120) : DEFAULT_PREFS.translatorModel,
    translatorApiKey: typeof src.translatorApiKey === 'string' ? src.translatorApiKey.slice(0, 500) : '',
    language: LANG_OPTIONS.includes(src.language) ? src.language : DEFAULT_PREFS.language,
    batterySaver: typeof src.batterySaver === 'boolean' ? src.batterySaver : DEFAULT_PREFS.batterySaver,
    showDockTrigger: typeof src.showDockTrigger === 'boolean' ? src.showDockTrigger : DEFAULT_PREFS.showDockTrigger,
    dockWidth: clamp(src.dockWidth, 320, 760, DEFAULT_PREFS.dockWidth),
    dockHeight: Number(src.dockHeight) === 0 ? 0 : clamp(src.dockHeight, 300, 1200, 0),
    hiddenDockTabs: hidden,
  }
}

export function exportSanitizedPrefs(prefs) {
  const clean = sanitizePrefs(prefs)
  delete clean.translatorApiKey
  return JSON.stringify({ _schema: 'obsidian-prism-dsh/prefs-v1', ...clean }, null, 2)
}

function migratePrefs(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const out = { ...parsed }
  const ver = Number(out._v || 1)
  if (ver < 2) {
    // Upgrade v1.0.0 defaults that caused duplicate context %, missing mini pets, and inactive optical theme.
    if (out.vialMode === 'coexist') out.vialMode = 'replace'
    if (out.petRoster === 'quad') out.petRoster = 'quad-minis'
    if (out.palette === 'auto' && out.autoPair === 'off') out.autoPair = 'cool'
    if (!out.convRipple) out.convRipple = 'medium'
    out._v = PREFS_SCHEMA_VERSION
  }
  return out
}

function loadPrefs() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PREF_KEY) : null
    if (!raw) return sanitizePrefs(null)
    const parsed = JSON.parse(raw)
    const migrated = migratePrefs(parsed)
    const clean = sanitizePrefs(migrated)
    if (parsed && Number(parsed._v || 1) < PREFS_SCHEMA_VERSION) savePrefs(clean)
    return clean
  } catch {
    return sanitizePrefs(null)
  }
}

function savePrefs(prefs) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs))
    }
  } catch {
    /* ignore storage quota errors */
  }
}

function isBuiltinPreference(preference) {
  return preference === 'light' || preference === 'dark' || preference === 'system'
}

export function createController(ctx) {
  let prefs = loadPrefs()
  let layerDisposer = null
  let ownWrites = 0
  let pendingLayerSync = false
  let pendingHostEcho = null
  let hostEchoTimer = null
  let appearanceGestureUntil = 0
  let watchExternal = false
  let disposed = false
  let activeModelAccent = 'cobalt'
  let undoState = null
  let undoTimer = null
  let dockOpen = false
  let periodicOpen = false
  const listeners = new Set()

  const systemMedia = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

  function emit() {
    for (const fn of [...listeners]) {
      try { fn() } catch { /* isolate subscriber errors */ }
    }
  }

  function clearHostEcho() {
    pendingHostEcho = null
    if (hostEchoTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(hostEchoTimer)
      hostEchoTimer = null
    }
  }

  function armHostEcho(preference) {
    clearHostEcho()
    if (!disposed && isBuiltinPreference(preference) && typeof window !== 'undefined') {
      pendingHostEcho = { preference, until: Date.now() + 800 }
      hostEchoTimer = window.setTimeout(clearHostEcho, 800)
    }
  }

  /** Re-entry guard preventing synchronous theme/change microtask infinite loops. */
  function withOwnWrite(fn) {
    ownWrites += 1
    try {
      return fn()
    } finally {
      ownWrites -= 1
    }
  }

  function isPrismThemeId(id) {
    return THEMES.some(t => t.id === id)
  }

  function activeId() {
    try {
      return ctx.theme.getTheme().active.id
    } catch {
      return ''
    }
  }

  function getColorScheme() {
    try {
      const scheme = ctx.theme.getTheme().active.colorScheme
      if (scheme === 'dark' || scheme === 'light') return scheme
    } catch {
      /* fallback to body attr */
    }
    return typeof document !== 'undefined' && document.body?.hasAttribute?.('data-ds-dark-theme') ? 'dark' : 'light'
  }

  let hostPreference = 'system'

  function rememberHostPreference() {
    try {
      const preference = ctx.theme.getTheme().preference
      if (isBuiltinPreference(preference)) hostPreference = preference
    } catch {
      /* keep previous value */
    }
  }

  rememberHostPreference()

  function resolveHostScheme() {
    if (hostPreference === 'dark') return 'dark'
    if (hostPreference === 'light') return 'light'
    return systemMedia?.matches ? 'dark' : 'light'
  }

  function getResolvedPalette() {
    if (prefs.autoPair !== 'off') {
      return resolvePairedTheme(prefs.autoPair, resolveHostScheme()) || prefs.palette
    }
    return prefs.palette
  }

  function getResolvedAccent() {
    if (prefs.accent === 'follow-model') return activeModelAccent
    return prefs.accent
  }

  function isPrismActive() {
    const target = getResolvedPalette()
    return target !== 'auto' && isPrismThemeId(target)
  }

  function restoreHostPreference() {
    try {
      if (ctx.theme.getTheme().preference === hostPreference) return
    } catch {
      /* attempt restore anyway */
    }
    armHostEcho(hostPreference)
    withOwnWrite(() => {
      try {
        ctx.theme.setTheme(hostPreference)
      } catch {
        clearHostEcho()
      }
    })
  }

  function syncPalette() {
    const target = getResolvedPalette()
    if (target === 'auto' || activeId() === target) return
    rememberHostPreference()
    withOwnWrite(() => {
      try {
        ctx.theme.setTheme(target)
      } catch {
        /* ignore if theme not registered */
      }
    })
  }

  function clearLayer() {
    clearGlassStyle()
    const dispose = layerDisposer
    layerDisposer = null
    if (dispose) withOwnWrite(dispose)
  }

  function applyRootAttrs(theme) {
    if (typeof document === 'undefined' || !document.documentElement) return
    const root = document.documentElement
    const resolvedAccent = getResolvedAccent()
    if (theme) {
      root.setAttribute('data-opd-theme', theme.id)
      root.setAttribute('data-opd-ambient', prefs.ambient)
      root.style?.setProperty?.('--opd-ambient-mul', String(ambientMul(prefs.ambient)))
      root.style?.setProperty?.('--opd-accent-prism-mul', String(accentMul(resolvedAccent)))
    } else {
      root.removeAttribute('data-opd-theme')
      root.removeAttribute('data-opd-ambient')
      root.style?.removeProperty?.('--opd-ambient-mul')
      root.style?.removeProperty?.('--opd-accent-prism-mul')
    }
  }

  function syncLayer() {
    if (disposed) return clearLayer()
    const id = activeId()
    const target = getResolvedPalette()
    const theme = THEMES.find(item => item.id === id && item.id === target)
    syncGlassStyle(theme, prefs.glass)
    applyRootAttrs(theme)
    const resolvedAccent = getResolvedAccent()
    const accentEntry = ACCENTS.find(item => item.id === resolvedAccent)
    const radiusEntry = RADII.find(item => item.id === prefs.radius)
    const tokens = {
      ...accentEntry?.tokens,
      ...radiusEntry?.tokens,
      ...(theme ? glassTokens(theme, prefs.glass) : null),
    }
    if (Object.keys(tokens).length === 0) {
      const dispose = layerDisposer
      layerDisposer = null
      if (dispose) withOwnWrite(dispose)
      return
    }
    const prev = layerDisposer
    layerDisposer = null
    withOwnWrite(() => {
      if (prev) prev()
      try {
        layerDisposer = ctx.theme.overrideTokens(LAYER_SOURCE, tokens)
      } catch {
        layerDisposer = null
      }
    })
  }

  function scheduleSync(includePalette) {
    if (pendingLayerSync || disposed) return
    pendingLayerSync = true
    queueMicrotask(() => {
      pendingLayerSync = false
      if (disposed) return
      if (includePalette) syncPalette()
      syncLayer()
      emit()
    })
  }

  function commit(patch, options = {}) {
    const prevPrefs = prefs
    prefs = sanitizePrefs({ ...prefs, ...patch })
    savePrefs(prefs)
    if (options.undoLabel && typeof window !== 'undefined') {
      if (undoTimer !== null) window.clearTimeout(undoTimer)
      undoState = { label: options.undoLabel, snapshot: prevPrefs }
      undoTimer = window.setTimeout(() => {
        undoState = null
        undoTimer = null
        emit()
      }, 6000)
    }
    if (options.restoreHost) restoreHostPreference()
    syncPalette()
    syncLayer()
    emit()
  }

  function onThemeChange() {
    if (disposed || ownWrites > 0) return
    const currentId = activeId()
    let currentPref = ''
    try {
      currentPref = ctx.theme.getTheme().preference
    } catch {
      currentPref = ''
    }

    if (watchExternal && isBuiltinPreference(currentPref)) {
      const now = Date.now()
      const explicitGesture = now <= appearanceGestureUntil
      if (pendingHostEcho && now <= pendingHostEcho.until && currentPref === pendingHostEcho.preference) {
        clearHostEcho()
        if (isPrismActive()) {
          scheduleSync(true)
          return
        }
      }
      if (!explicitGesture && currentPref === hostPreference && isPrismActive()) {
        // Ignore ThemeRuntime.adopt() replay triggered by unrelated DSH settings changes.
        scheduleSync(true)
        return
      }
      appearanceGestureUntil = 0
      hostPreference = currentPref
      if (prefs.autoPair !== 'off') {
        scheduleSync(true)
        return
      }
      if (prefs.palette !== 'auto' && !isPrismThemeId(currentId)) {
        prefs = sanitizePrefs({ ...prefs, palette: 'auto' })
        savePrefs(prefs)
        scheduleSync(false)
        return
      }
    }
    scheduleSync(false)
  }

  function onPointerDownCapture(event) {
    const target = event?.target
    if (!target || typeof target.closest !== 'function') return
    if (target.closest('[data-appearance-row],[data-slot="settings.general.item"] [role="radiogroup"],[aria-label*="外观"],[aria-label*="Appearance"]')) {
      appearanceGestureUntil = Date.now() + 1200
    }
  }

  function onSystemSchemeChange() {
    if (disposed || prefs.autoPair === 'off') return
    scheduleSync(true)
  }

  const offTheme = typeof ctx.on === 'function' ? ctx.on('theme/change', onThemeChange) : null
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('pointerdown', onPointerDownCapture, true)
  }
  if (systemMedia) {
    if (typeof systemMedia.addEventListener === 'function') systemMedia.addEventListener('change', onSystemSchemeChange)
    else if (typeof systemMedia.addListener === 'function') systemMedia.addListener(onSystemSchemeChange)
  }

  const offModelShift = onOpdEvent('model-shift', (info) => {
    const next = resolveModelAccent(info?.model, info?.provider)
    if (next && next !== activeModelAccent) {
      activeModelAccent = next
      if (prefs.accent === 'follow-model' && !disposed) {
        syncLayer()
        emit()
      }
    }
  })

  const offDockToggle = onOpdEvent('dock-toggle', (next) => {
    dockOpen = typeof next === 'boolean' ? next : !dockOpen
    emit()
  })

  const offPeriodicOpen = onOpdEvent('periodic-open', (next) => {
    periodicOpen = typeof next === 'boolean' ? next : !periodicOpen
    emit()
  })

  // Enable external watching after initial microtask so boot replay settles cleanly.
  queueMicrotask(() => { watchExternal = true })

  return {
    get: () => prefs,
    getResolvedPalette,
    getResolvedAccent,
    getColorScheme,
    isPrismActive,
    isFacetActive: isPrismActive,
    isDockOpen: () => dockOpen,
    setDockOpen: (open) => {
      const next = typeof open === 'boolean' ? open : !dockOpen
      if (next !== dockOpen) { dockOpen = next; emit() }
    },
    isPeriodicOpen: () => periodicOpen,
    setPeriodicOpen: (open) => {
      const next = typeof open === 'boolean' ? open : !periodicOpen
      if (next !== periodicOpen) { periodicOpen = next; emit() }
    },
    getUndo: () => undoState,
    undo: () => {
      if (!undoState) return
      const snap = undoState.snapshot
      undoState = null
      if (undoTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(undoTimer)
        undoTimer = null
      }
      prefs = sanitizePrefs(snap)
      savePrefs(prefs)
      syncPalette()
      syncLayer()
      emit()
    },
    dismissUndo: () => {
      undoState = null
      if (undoTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(undoTimer)
        undoTimer = null
      }
      emit()
    },
    update: (patch, options) => commit(patch, options),
    setPalette: (palette) => {
      if (palette === 'auto') {
        commit({ palette: 'auto', autoPair: 'off' }, { restoreHost: true })
      } else {
        commit({ palette, autoPair: 'off' })
      }
    },
    setAutoPair: (autoPair) => commit({ autoPair }),
    setHeatmapCollapsed: (heatmapCollapsed) => commit({ heatmapCollapsed: Boolean(heatmapCollapsed) }),
    hideModule: (moduleId, label) => {
      if (!HIDEABLE_MODULES.includes(moduleId)) return
      if (prefs.hiddenDockTabs.includes(moduleId)) return
      commit(
        { hiddenDockTabs: [...prefs.hiddenDockTabs, moduleId] },
        { undoLabel: label || moduleId },
      )
    },
    showModule: (moduleId) => {
      if (!prefs.hiddenDockTabs.includes(moduleId)) return
      commit({ hiddenDockTabs: prefs.hiddenDockTabs.filter(id => id !== moduleId) })
    },
    exportJson: () => exportSanitizedPrefs(prefs),
    importJson: (text) => {
      const parsed = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid config JSON')
      }
      // Preserve existing local API key if omitted from sanitized export.
      const merged = { ...parsed }
      if (typeof merged.translatorApiKey !== 'string') {
        merged.translatorApiKey = prefs.translatorApiKey
      }
      commit(merged)
    },
    resetDefaults: (label) => {
      commit({ ...DEFAULT_PREFS }, { restoreHost: true, undoLabel: label || 'Defaults' })
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    sync: () => {
      syncPalette()
      syncLayer()
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      watchExternal = false
      clearHostEcho()
      if (undoTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(undoTimer)
        undoTimer = null
      }
      undoState = null
      if (typeof offTheme === 'function') offTheme()
      offModelShift()
      offDockToggle()
      offPeriodicOpen()
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('pointerdown', onPointerDownCapture, true)
      }
      if (systemMedia) {
        if (typeof systemMedia.removeEventListener === 'function') systemMedia.removeEventListener('change', onSystemSchemeChange)
        else if (typeof systemMedia.removeListener === 'function') systemMedia.removeListener(onSystemSchemeChange)
      }
      clearLayer()
      applyRootAttrs(null)
      restoreHostPreference()
      listeners.clear()
    },
  }
}
