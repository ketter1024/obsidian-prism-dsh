/**
 * Facet Hero 2D 浅水波动场 + 斜率棱镜色散字符矩阵 + 地平线极光画布。
 *
 * 复用并适配 Obsidian Prism `ripple-core.js` 双画布渲染内核：
 *   1. 底层画布（opd-hero-glow）：WebGL2 / 2D 降级地平线极光（线性光 lmix + 3 通道 TPDF 抖动 + 半调微点）。
 *   2. 上层画布（opd-hero-canvas）：2D 波动方程物理模拟（高度场 + 速度场 + 分形湍流 + 边界阻尼）驱动的
 *      等宽字符波纹场，支持鼠标快速划过流体尾迹（skimmer）、空白点击全屏湍流冲击波（disturb）、
 *      波面斜率四色光谱色散、分形云雾呼吸遮罩、3 团漫游星云与指针光晕。
 *
 * 生命周期与功耗纪律：
 *   - 仅在 Hero 空白主页挂载；离开主页或关闭开关即时销毁资源并释放 WebGL 上下文。
 *   - 波纹/尾迹/指针光晕活跃期满帧运行；平息后降频至 ~30fps 轻呼吸；鼠标与键盘连续 20 秒无操作
 *     后自动停帧至 0fps（data-running="false" / data-phase="idle"），指针移入/移动/点击立即唤醒；
 *     页面隐藏、失焦、不可见或 prefers-reduced-motion 自动停帧。
 */

import rippleCore from '../vendor/ripple-core.cjs'
import { emitOpdEvent } from '../core/bus.js'

const INTRO_MS = 1600
const AURA_IDLE_MS = 1200
const TIDE_MS = 480
const AMBIENT_GAP_MS = 33
const IDLE_PAUSE_MS = 20_000
const CW = rippleCore.RIPPLE.cellWidth
const CH = rippleCore.RIPPLE.cellHeight

const CONV_PRESETS = {
  subtle: { alphaScale: 0.6, nebulaLiftScale: 0.4, auraLiftScale: 0.45, auraStrength: 0.55, radius: 196, prismScale: 0.62, speedMin: 260, carryStep: 56 },
  medium: { alphaScale: 0.85, nebulaLiftScale: 0.75, auraLiftScale: 0.75, auraStrength: 0.82, radius: 215, prismScale: 0.85, speedMin: 220, carryStep: 44 },
  full: { alphaScale: 1, nebulaLiftScale: 1, auraLiftScale: 1, auraStrength: 1, radius: 230, prismScale: 1, speedMin: 180, carryStep: 36 },
}

const EXCLUDE_POINTER_SELECTOR = 'aside,[role="menu"],[role="listbox"],[role="dialog"],.opd-dock-shell,.opd-periodic-modal'
const PRESS_INTERACTIVE_SELECTOR = 'button,a,input,textarea,select,label,[contenteditable],[role="button"],[role="checkbox"],[role="switch"],[role="tab"],[role="combobox"],[role="dialog"],[role="menu"],[role="listbox"],[data-composer-card],[data-opd-heatmap],.ag-v2-mascot-actor,.ag-v2-mini-crab-canvas,.opd-pet-overlay'

const STAGE_CSS = [
  '[data-conversation-region="chat"]{position:relative;isolation:isolate}',
  '.opd-hero-bg{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}',
  '[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"]) .opd-hero-bg{right:var(--dsh-chat-end-inset,0px)}',
  '[data-conversation-region="chat"]:has([data-session-panel-moving]) .opd-hero-bg{transition:right 160ms cubic-bezier(0.4,0,0.2,1)}',
  '.opd-hero-glow{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}',
  '.opd-hero-canvas{position:relative;display:block;pointer-events:none;z-index:1}',
  '@media (prefers-reduced-transparency:reduce){.opd-hero-bg{opacity:.72}}',
].join('')

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/**
 * 将 Facet 配色与强调色映射为 ripple-core 光谱模式键。
 */
function resolveSpectrum(paletteId, accentId) {
  if (accentId === 'cobalt' || accentId === 'iris' || accentId === 'amber' || accentId === 'mono') {
    return accentId
  }
  if (paletteId === 'opd-charcoal' || paletteId === 'opd-alabaster') return 'warm'
  return 'default'
}

/**
 * 解析当前主题对应的字符底色（ink）与波峰高光色（wave）。
 */
function resolveRippleTokens(paletteId, accentId, scheme) {
  const dark = scheme !== 'light'
  const spectrum = resolveSpectrum(paletteId, accentId)

  let ink = dark ? [146, 148, 156] : [85, 102, 130]
  let wave = dark ? [214, 218, 228] : [37, 99, 235]

  if (paletteId === 'opd-charcoal') {
    ink = [180, 174, 162]
    wave = [217, 119, 87]
  } else if (paletteId === 'opd-alabaster') {
    ink = [102, 92, 78]
    wave = [194, 89, 52]
  }

  if (accentId === 'cobalt') {
    wave = dark ? [102, 157, 246] : [37, 99, 235]
  } else if (accentId === 'iris') {
    wave = dark ? [165, 138, 248] : [124, 58, 237]
  } else if (accentId === 'amber') {
    wave = dark ? [242, 184, 75] : [217, 119, 6]
  } else if (accentId === 'mono') {
    wave = dark ? [203, 213, 225] : [51, 65, 85]
  }

  let fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  try {
    const cs = document.body ? window.getComputedStyle(document.body) : null
    const hostMono = cs?.getPropertyValue('--ds-font-family-code')?.trim()
    if (hostMono) fontFamily = hostMono
  } catch {
    /* 保持默认等宽字体栈 */
  }

  return { ink, wave, dark, spectrum, fontFamily }
}

/**
 * 挂载并管理 Hero 2D 波动字符场 + 地平线极光双画布的完整生命周期。
 */
function attachHeroRipple(stage, initialOptions) {
  const doc = stage.ownerDocument || document
  const win = doc.defaultView || window

  const bgHost = doc.createElement('div')
  bgHost.className = 'opd-hero-bg'
  bgHost.setAttribute('aria-hidden', 'true')
  bgHost.setAttribute('data-ripple-mode', initialOptions.mode || 'home')

  const glowCanvas = doc.createElement('canvas')
  glowCanvas.className = 'opd-hero-glow'
  glowCanvas.setAttribute('aria-hidden', 'true')

  const fieldCanvas = doc.createElement('canvas')
  fieldCanvas.className = 'opd-hero-canvas'
  fieldCanvas.setAttribute('aria-hidden', 'true')

  bgHost.appendChild(glowCanvas)
  bgHost.appendChild(fieldCanvas)
  stage.appendChild(bgHost)

  let disposed = false
  let visible = true
  let winBlurred = false
  let resizing = false
  let resizeTimer = 0
  let mode = initialOptions.mode || 'home'
  let convLevel = initialOptions.convLevel || 'medium'
  let convAuraEnabled = initialOptions.convAura !== false
  let darkAura = initialOptions.darkAura || 'balanced'
  let ambientPct = Number.isFinite(Number(initialOptions.ambient)) ? clamp(Number(initialOptions.ambient), 0, 100) : 100
  let targetFps = initialOptions.targetFps || 'auto'
  let paletteId = initialOptions.palette
  let accentId = initialOptions.accent
  let scheme = initialOptions.scheme
  let tokens = resolveRippleTokens(paletteId, accentId, scheme)

  const ambientScale = () => clamp(ambientPct / 100, 0, 1)
  const darkAuraScale = () => (tokens.dark ? ({ subtle: 0.72, balanced: 1, vivid: 1.24 }[darkAura] || 1) : 1)
  const convGlowParams = () => {
    if (!tokens.dark) return { strength: 0.36, reach: 0.16, prism: 0.5 }
    if (darkAura === 'subtle') return { strength: 0.24, reach: 0.145, prism: 0.72 }
    if (darkAura === 'vivid') return { strength: 0.54, reach: 0.21, prism: 0.92 }
    return { strength: 0.38, reach: 0.175, prism: 0.84 }
  }
  const targetMinGapMs = () => {
    const n = Number(targetFps)
    return Number.isFinite(n) && n > 0 ? Math.max(4, Math.floor(1000 / n)) : 0
  }

  function syncModeDisplay() {
    const showGlow = mode === 'home' || (mode === 'conv' && convAuraEnabled)
    const showField = mode === 'home' || (mode === 'conv' && convLevel !== 'off')
    glowCanvas.style.display = showGlow ? '' : 'none'
    fieldCanvas.style.display = showField ? '' : 'none'
  }
  syncModeDisplay()

  let width = 0
  let height = 0
  let cols = 0
  let rows = 0
  let fieldDpr = 1
  let glowDpr = 0.72

  let waves = null
  let field = null
  let glow = null

  let rafId = 0
  let mountAt = performance.now()
  let lastActivityAt = mountAt
  let lastFrameNow = mountAt
  let lastDrawNow = 0
  let animTime = mountAt
  let wasSleeping = false
  let forceDraw = true
  let tideAt = mountAt

  // 鼠标追踪与速度尾迹状态
  let lastPtrX = null
  let lastPtrY = null
  let lastMoveAt = 0
  let auraWakeAt = 0
  let moveCarry = 0
  let cachedRect = null
  let cachedRectAt = 0
  const auraState = { x: 0, y: 0, active: false, f: 0 }
  const auraPayload = { x: 0, y: 0, radius: 230, strength: 0, active: false }
  const horizonState = { reach: 0.47, strength: 1.0 }

  const reducedMotionQuery = typeof win.matchMedia === 'function'
    ? win.matchMedia('(prefers-reduced-motion: reduce)')
    : null
  const isReducedMotion = () => Boolean(reducedMotionQuery?.matches)

  function setStatusAttrs(running, phase) {
    fieldCanvas.setAttribute('data-running', running ? 'true' : 'false')
    fieldCanvas.setAttribute('data-phase', phase)
    fieldCanvas.setAttribute('data-opd-hero-gl', field?.mode || 'none')
  }

  function resolveFieldDpr() {
    const raw = win.devicePixelRatio || 1
    return Math.min(raw, 2)
  }

  function resolveGlowDpr() {
    const raw = win.devicePixelRatio || 1
    return rippleCore.resolveHorizonDpr(raw, 0.72)
  }

  function updateCalmZones() {
    if (!field || typeof field.setCalmZones !== 'function') return
    const cRect = fieldCanvas.getBoundingClientRect()
    if (!cRect || cRect.width <= 0 || cRect.height <= 0) return
    cachedRect = cRect
    cachedRectAt = performance.now()

    const zones = []
    const root = bgHost.closest('.opd-hero-stage') || bgHost.closest('[data-conversation-region="chat"]')
    if (root) {
      // 柔和避让 Studio 概览卡片与首页标题，避免字符干扰正文阅读
      const card = root.querySelector('.opd-heatmap-card')
      if (card) {
        const r = card.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) {
          zones.push({
            x: r.left - cRect.left - 18,
            y: r.top - cRect.top - 14,
            w: r.width + 36,
            h: r.height + 28,
            alpha: 0.28,
            feather: 38,
          })
        }
      }
      const composerHero = root.querySelector(
        '[data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) > :first-child:not([data-slot="conversation.composer.bar"])',
      )
      const headlineBox = composerHero?.firstElementChild || composerHero
      if (headlineBox && !headlineBox.hasAttribute('data-composer-card')) {
        const r = headlineBox.getBoundingClientRect()
        if (r.width > 0 && r.height > 0 && r.height < 180) {
          zones.push({
            x: r.left - cRect.left - 28,
            y: r.top - cRect.top - 12,
            w: r.width + 56,
            h: r.height + 24,
            alpha: 0.42,
            feather: 36,
          })
        }
      }
    }
    field.setCalmZones(zones)
  }

  function ensureGlow() {
    if (glow && !glow.isContextLost?.()) return
    try {
      glow?.dispose?.(false)
    } catch { /* ignore */ }
    glow = rippleCore.mountBrandHorizonGlow(glowCanvas, {
      width: Math.max(1, width),
      height: Math.max(1, height),
      dpr: glowDpr,
      reach: 0.47,
      spectrum: tokens.spectrum,
    })
  }

  function layout(triggerIntro = false) {
    if (disposed) return
    const host = bgHost.parentElement || bgHost
    const nextW = Math.max(0, Math.round(host.clientWidth || bgHost.clientWidth || 0))
    const nextH = Math.max(0, Math.round(host.clientHeight || bgHost.clientHeight || 0))
    if (nextW <= 0 || nextH <= 0) return

    const nextFDpr = resolveFieldDpr()
    const nextGDpr = resolveGlowDpr()
    const nextCols = Math.max(1, Math.ceil(nextW / CW))
    const nextRows = Math.max(1, Math.ceil(nextH / CH))
    const dimsChanged = nextW !== width || nextH !== height || nextFDpr !== fieldDpr || nextCols !== cols || nextRows !== rows

    width = nextW
    height = nextH
    fieldDpr = nextFDpr
    glowDpr = nextGDpr

    ensureGlow()
    glow?.resize?.(width, height, glowDpr)

    if (!field || field.isContextLost?.() || dimsChanged) {
      cols = nextCols
      rows = nextRows
      const pixelW = Math.max(1, Math.round(cols * CW * fieldDpr))
      const pixelH = Math.max(1, Math.round(rows * CH * fieldDpr))
      fieldCanvas.width = pixelW
      fieldCanvas.height = pixelH
      fieldCanvas.style.width = `${cols * CW}px`
      fieldCanvas.style.height = `${rows * CH}px`

      waves = rippleCore.createWaveField(cols, rows)
      if (field && !field.isContextLost?.() && typeof field.resize === 'function' && field.mode !== 'none') {
        field.resize(cols, rows, waves, fieldDpr)
      } else {
        try { field?.dispose?.(false) } catch { /* ignore */ }
        field = rippleCore.createGlyphField(fieldCanvas, cols, rows, waves, {})
      }
      if (triggerIntro && !isReducedMotion()) {
        tideAt = performance.now()
        field?.triggerTideSwell?.()
      }
    }

    cachedRect = null
    updateCalmZones()
    forceDraw = true
    glow?.invalidate?.()
    field?.invalidate?.()
  }

  function canRun() {
    return !disposed && !doc.hidden && visible && !winBlurred && !resizing && !isReducedMotion()
  }

  function buildFieldPalette(now) {
    const isConv = mode === 'conv'
    const cp = isConv ? (CONV_PRESETS[convLevel] || CONV_PRESETS.medium) : null
    const active = auraState.active && auraState.f > 0.005 && !isReducedMotion()
    auraPayload.x = active ? auraState.x : 0
    auraPayload.y = active ? auraState.y : 0
    auraPayload.radius = cp ? cp.radius : 230
    auraPayload.strength = active ? auraState.f * (cp ? cp.auraStrength : 1) : 0
    auraPayload.active = active

    const da = darkAuraScale()
    return {
      ink: tokens.ink,
      wave: tokens.wave,
      dark: tokens.dark,
      fontFamily: tokens.fontFamily,
      spectrum: tokens.spectrum,
      conv: isConv,
      da,
      ambientIntensity: 1,
      prismStrength: (tokens.spectrum === 'mono' ? 0.55 : 1) * (cp ? cp.prismScale : 1) * da,
      aura: auraPayload,
      auraPhase: now * (isConv ? 0.00052 : 0.0006),
      alphaScale: cp ? cp.alphaScale : 1,
      nebulaLiftScale: cp ? cp.nebulaLiftScale : 1,
      auraLiftScale: cp ? cp.auraLiftScale : 1,
    }
  }

  function stopLoop(phase = 'idle') {
    if (rafId !== 0) {
      win.cancelAnimationFrame(rafId)
      rafId = 0
    }
    wasSleeping = true
    setStatusAttrs(false, phase)
  }

  function drawOneFrame(now, still = false) {
    if (disposed || doc.hidden || width <= 0 || height <= 0) return false
    const dtMs = still
      ? 0
      : wasSleeping
        ? Math.min(16, Math.max(0, now - lastFrameNow))
        : clamp(now - lastFrameNow, 0, 50)
    lastFrameNow = now
    wasSleeping = false
    animTime += dtMs

    if (waves && !still) {
      waves.advance(clamp(dtMs / 1000, 0, 0.05), 12)
    }

    // 潮汐开场过渡
    const tideElapsed = tideAt > 0 ? now - tideAt : -1
    const inTide = !still && tideElapsed >= 0 && tideElapsed < TIDE_MS
    if (tideAt > 0 && !inTide) {
      tideAt = 0
      horizonState.reach = 0.47
      horizonState.strength = 1.0
      forceDraw = true
    } else if (inTide) {
      const ease = 1 - Math.pow(1 - clamp(tideElapsed / TIDE_MS, 0, 1), 2.2)
      horizonState.reach = +(0.2 + 0.27 * ease).toFixed(4)
      horizonState.strength = +(0.32 + 0.68 * ease).toFixed(4)
    }

    // 指针光晕淡入淡出包络（与上游 home-ripple-host 一致）
    if (!still && auraState.active && lastMoveAt > 0) {
      const age = Math.max(0, now - lastMoveAt)
      if (age >= AURA_IDLE_MS) {
        auraState.active = false
        auraState.f = 0
        forceDraw = true
      } else {
        const u = age <= 750 ? 1 : (AURA_IDLE_MS - age) / 450
        const fadeOut = u * u * (3 - 2 * u)
        const fadeIn = auraWakeAt && now - auraWakeAt < 180 ? clamp((now - auraWakeAt) / 180, 0.12, 1) : 1
        auraState.f = fadeOut * fadeIn
      }
    } else if (still) {
      auraState.active = false
      auraState.f = 0
    }

    const pal = buildFieldPalette(animTime)
    const amb = ambientScale()
    if (mode === 'home') {
      glow?.draw?.(animTime, {
        dark: pal.dark,
        still,
        strength: inTide ? horizonState.strength : 1,
        reach: horizonState.reach,
        ambientIntensity: amb,
        spectrum: tokens.spectrum,
      })
    } else if (convAuraEnabled) {
      const gp = convGlowParams()
      const mw = still ? 0 : (0.65 * Math.sin(animTime * 0.00084) + 0.35 * Math.sin(animTime * 0.00051 + 1.3))
      glow?.draw?.(animTime, {
        dark: pal.dark,
        still,
        conv: true,
        strength: clamp(gp.strength * (1 + 0.05 * mw), 0.05, 1),
        reach: clamp(gp.reach + 0.008 * mw, 0.1, 0.35),
        prism: gp.prism,
        speed: 0.72,
        ambientIntensity: amb,
        spectrum: tokens.spectrum,
      })
    }
    if (mode === 'home' || convLevel !== 'off') {
      field?.draw?.(animTime, pal, still)
    }

    lastDrawNow = now
    forceDraw = false
    return true
  }

  function isInteractiveNow(now) {
    const waveBusy = Boolean(waves?.active?.() || field?.busy?.())
    const auraFresh = auraState.active && lastMoveAt > 0 && now - lastMoveAt < AURA_IDLE_MS
    const inIntro = now - mountAt < INTRO_MS
    const inTide = tideAt > 0 && now - tideAt < TIDE_MS
    return waveBusy || auraFresh || inIntro || inTide
  }

  function tick(now) {
    rafId = 0
    if (!canRun()) {
      stopLoop(isReducedMotion() ? 'static' : 'idle')
      if (isReducedMotion() && !doc.hidden && visible) {
        drawOneFrame(now, true)
      }
      return
    }

    const interactive = isInteractiveNow(now)
    if (!interactive && now - lastActivityAt >= IDLE_PAUSE_MS) {
      // 鼠标与键盘连续 20 秒无操作且波纹平息：保留静帧并 0fps 停表
      stopLoop('idle')
      return
    }

    const capGap = targetMinGapMs()
    const minGap = interactive ? capGap : Math.max(AMBIENT_GAP_MS, capGap)
    if (!forceDraw && minGap > 0 && lastDrawNow > 0 && now - lastDrawNow < minGap) {
      rafId = win.requestAnimationFrame(tick)
      return
    }

    drawOneFrame(now, false)
    setStatusAttrs(true, interactive ? 'active' : 'ambient')
    rafId = win.requestAnimationFrame(tick)
  }

  function wake(immediate = false) {
    if (disposed) return
    if (!canRun()) {
      if (isReducedMotion() && !doc.hidden && visible) {
        drawOneFrame(performance.now(), true)
        setStatusAttrs(false, 'static')
      } else {
        stopLoop('idle')
      }
      return
    }
    if (immediate) {
      if (rafId !== 0) {
        win.cancelAnimationFrame(rafId)
        rafId = 0
      }
      forceDraw = true
      const now = performance.now()
      drawOneFrame(now, false)
      setStatusAttrs(true, isInteractiveNow(now) ? 'active' : 'ambient')
      rafId = win.requestAnimationFrame(tick)
      return
    }
    if (rafId === 0) {
      lastFrameNow = performance.now()
      setStatusAttrs(true, isInteractiveNow(lastFrameNow) ? 'active' : 'ambient')
      rafId = win.requestAnimationFrame(tick)
    }
  }

  function markActivity(now = performance.now()) {
    lastActivityAt = now
  }

  function getRect(now) {
    if (!cachedRect || now - cachedRectAt > 1200) {
      cachedRect = fieldCanvas.getBoundingClientRect()
      cachedRectAt = now
    }
    return cachedRect
  }

  function onPointerEnter(clientX, clientY) {
    if (disposed || isReducedMotion()) return
    const now = performance.now()
    markActivity(now)
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      const rect = getRect(now)
      if (rect && rect.width > 0 && rect.height > 0) {
        const x = clientX - rect.left
        const y = clientY - rect.top
        if (x >= 0 && y >= 0 && x <= rect.width && y <= rect.height) {
          if (!auraState.active || wasSleeping) auraWakeAt = now
          auraState.x = x
          auraState.y = y
          auraState.active = true
          lastMoveAt = now
          lastPtrX = x
          lastPtrY = y
        }
      }
    }
    wake()
  }

  function onPointerMove(clientX, clientY) {
    if (disposed || isReducedMotion() || !waves) return
    const now = performance.now()
    markActivity(now)
    const rect = getRect(now)
    if (!rect || rect.width <= 0 || rect.height <= 0) return

    const x = clientX - rect.left
    const y = clientY - rect.top
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
      lastPtrX = lastPtrY = null
      moveCarry = 0
      if (auraState.active) {
        auraState.active = false
        forceDraw = true
        wake()
      }
      return
    }

    // 速度门控流体尾迹（skimmer）：复现鼠标划过激发棱镜色散波纹尾流
    const cp = mode === 'conv' ? (CONV_PRESETS[convLevel] || CONV_PRESETS.medium) : null
    const minSpd = cp ? cp.speedMin : 190
    const stepDist = cp ? cp.carryStep : 38
    if (lastPtrX !== null && lastPtrY !== null) {
      const dist = Math.hypot(x - lastPtrX, y - lastPtrY)
      const dtSec = Math.max(0.004, (now - lastMoveAt) / 1000)
      const spd = dist / dtSec
      if (spd >= minSpd) {
        moveCarry += dist
        if (moveCarry >= stepDist) {
          moveCarry = Math.min(20, moveCarry - stepDist)
          const speedNorm = clamp((spd - minSpd) / 1600, 0.08, 1)
          waves.skimmer(Math.floor(x / CW), Math.floor(y / CH), speedNorm)
        }
      } else {
        moveCarry *= 0.85
      }
    }

    lastPtrX = x
    lastPtrY = y
    lastMoveAt = now
    if (!auraState.active || wasSleeping) auraWakeAt = now
    auraState.x = x
    auraState.y = y
    auraState.active = true
    if (wasSleeping) lastFrameNow = now
    wake()
  }

  function onPointerLeave() {
    lastPtrX = lastPtrY = null
    moveCarry = 0
    if (auraState.active) {
      auraState.active = false
      forceDraw = true
      wake()
    }
  }

  function onPointerDown(clientX, clientY) {
    if (disposed || isReducedMotion() || !waves) return
    const now = performance.now()
    markActivity(now)
    const rect = getRect(now)
    if (!rect || rect.width <= 0 || rect.height <= 0) return
    const x = clientX - rect.left
    const y = clientY - rect.top
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return

    if (wasSleeping) lastFrameNow = now
    waves.disturb(Math.floor(x / CW), Math.floor(y / CH))
    field?.invalidate?.()
    emitOpdEvent('ripple', { x: clientX })
    wake()
  }

  function onInteraction() {
    if (disposed || isReducedMotion()) return
    markActivity()
    wake()
  }

  function onKeyDown() {
    if (disposed) return
    markActivity()
  }

  function onVisibilityChange() {
    if (doc.hidden || !visible || winBlurred) {
      stopLoop('idle')
    } else if (canRun()) {
      markActivity()
      layout(false)
      wake(true)
    } else if (isReducedMotion() && !doc.hidden && visible) {
      drawOneFrame(performance.now(), true)
    }
  }

  function onBlur() {
    winBlurred = true
    stopLoop('idle')
  }

  function onFocus() {
    winBlurred = false
    onVisibilityChange()
  }

  function onMotionChange() {
    if (isReducedMotion()) {
      stopLoop('static')
      if (!doc.hidden && visible) drawOneFrame(performance.now(), true)
    } else {
      markActivity()
      wake(true)
    }
  }

  function onThemeMutation() {
    if (disposed) return
    tokens = resolveRippleTokens(paletteId, accentId, scheme)
    glow?.invalidate?.()
    field?.invalidate?.()
    forceDraw = true
    if (rafId === 0) drawOneFrame(performance.now(), isReducedMotion())
  }

  const onResizeDebounced = () => {
    if (disposed) return
    resizing = true
    doc.documentElement?.setAttribute?.('data-opd-resizing', '1')
    stopLoop('idle')
    if (resizeTimer) win.clearTimeout(resizeTimer)
    resizeTimer = win.setTimeout(() => {
      resizeTimer = 0
      resizing = false
      doc.documentElement?.removeAttribute?.('data-opd-resizing')
      if (disposed) return
      layout(false)
      if (canRun()) wake(true)
      else if (!doc.hidden && visible) drawOneFrame(performance.now(), true)
    }, 150)
  }

  const resizeObserver = new ResizeObserver(onResizeDebounced)
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
    onVisibilityChange()
  })

  const onWinPointerMove = (event) => {
    if (disposed || doc.hidden || winBlurred) return
    const target = event.target
    if (target instanceof Element && target.closest(EXCLUDE_POINTER_SELECTOR)) {
      onPointerLeave()
      return
    }
    onPointerMove(event.clientX, event.clientY)
  }

  const onWinPointerDown = (event) => {
    if (disposed || doc.hidden || winBlurred) return
    if (event.button !== 0) {
      onInteraction()
      return
    }
    const target = event.target
    if (target instanceof Element && (target.closest(EXCLUDE_POINTER_SELECTOR) || target.closest(PRESS_INTERACTIVE_SELECTOR))) {
      onInteraction()
      return
    }
    onPointerDown(event.clientX, event.clientY)
  }

  resizeObserver.observe(bgHost)
  visibilityObserver.observe(bgHost)
  doc.addEventListener('visibilitychange', onVisibilityChange)
  doc.addEventListener('keydown', onKeyDown, { passive: true })
  win.addEventListener('pointermove', onWinPointerMove, { passive: true, capture: true })
  win.addEventListener('pointerdown', onWinPointerDown, { passive: true, capture: true })
  doc.documentElement?.addEventListener('pointerleave', onPointerLeave)
  win.addEventListener('blur', onBlur)
  win.addEventListener('focus', onFocus)
  reducedMotionQuery?.addEventListener?.('change', onMotionChange)

  const themeObserver = new MutationObserver(onThemeMutation)
  if (doc.body) themeObserver.observe(doc.body, { attributes: true, attributeFilter: ['data-ds-dark-theme', 'style'] })
  if (doc.documentElement) themeObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ['style', 'data-ds-theme-source'] })

  layout(true)
  if (canRun()) {
    wake(true)
  } else {
    drawOneFrame(performance.now(), true)
    setStatusAttrs(false, isReducedMotion() ? 'static' : 'idle')
  }

  return {
    onPointerEnter,
    onPointerMove,
    onPointerLeave,
    onPointerDown,
    onInteraction,
    refreshCalmZones: updateCalmZones,
    updateMode(nextMode, nextConvLevel, nextDarkAura, nextTargetFps, nextConvAura, nextAmbient) {
      const m = nextMode || 'home'
      const lv = nextConvLevel || 'medium'
      const da = nextDarkAura || 'balanced'
      const fps = nextTargetFps || 'auto'
      const ca = nextConvAura !== false
      const ap = Number.isFinite(Number(nextAmbient)) ? clamp(Number(nextAmbient), 0, 100) : 100
      if (m === mode && lv === convLevel && da === darkAura && fps === targetFps && ca === convAuraEnabled && ap === ambientPct) return
      mode = m
      convLevel = lv
      darkAura = da
      targetFps = fps
      convAuraEnabled = ca
      ambientPct = ap
      bgHost.setAttribute('data-ripple-mode', mode)
      syncModeDisplay()
      glow?.invalidate?.()
      field?.invalidate?.()
      forceDraw = true
      if (canRun()) wake(true)
      else if (rafId === 0) drawOneFrame(performance.now(), isReducedMotion())
    },
    updateTheme(nextPalette, nextAccent, nextScheme, replay) {
      paletteId = nextPalette
      accentId = nextAccent
      scheme = nextScheme
      tokens = resolveRippleTokens(paletteId, accentId, scheme)
      syncModeDisplay()
      glow?.invalidate?.()
      field?.invalidate?.()
      forceDraw = true
      if (replay && canRun()) {
        const now = performance.now()
        mountAt = now
        tideAt = now
        markActivity(now)
        field?.triggerTideSwell?.()
        wake(true)
      } else if (rafId === 0) {
        drawOneFrame(performance.now(), isReducedMotion())
      }
    },
    dispose() {
      disposed = true
      resizing = false
      if (resizeTimer) { win.clearTimeout(resizeTimer); resizeTimer = 0 }
      doc.documentElement?.removeAttribute?.('data-opd-resizing')
      stopLoop('idle')
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      themeObserver.disconnect()
      doc.removeEventListener('visibilitychange', onVisibilityChange)
      doc.removeEventListener('keydown', onKeyDown)
      win.removeEventListener('pointermove', onWinPointerMove, true)
      win.removeEventListener('pointerdown', onWinPointerDown, true)
      doc.documentElement?.removeEventListener('pointerleave', onPointerLeave)
      win.removeEventListener('blur', onBlur)
      win.removeEventListener('focus', onFocus)
      reducedMotionQuery?.removeEventListener?.('change', onMotionChange)
      try { field?.dispose?.(false) } catch { /* ignore */ }
      try { glow?.dispose?.(false) } catch { /* ignore */ }
      field = null
      glow = null
      waves = null
      bgHost.remove()
    },
  }
}

/**
 * 构建 Hero 2D 波动字符矩阵与地平线极光画布组件。
 */
export function createHeroSweep(React) {
  const h = React.createElement

  return function HeroSweepCanvas({ palette, accent, scheme, glass, mode = 'home', convLevel = 'medium', convAura = true, darkAura = 'balanced', ambient = '100', targetFps = 'auto', handleRef }) {
    const stageRef = React.useRef(null)
    const engineRef = React.useRef(null)
    const prevKeyRef = React.useRef(`${palette}:${accent}:${scheme}`)

    React.useEffect(() => {
      const stage = stageRef.current
      if (!stage) return
      const engine = attachHeroRipple(stage, { palette, accent, scheme, mode, convLevel, convAura, darkAura, ambient, targetFps })
      engineRef.current = engine
      if (handleRef) handleRef.current = engine
      return () => {
        if (handleRef && handleRef.current === engine) handleRef.current = null
        engineRef.current = null
        engine.dispose()
      }
    }, [])

    React.useEffect(() => {
      engineRef.current?.updateMode?.(mode, convLevel, darkAura, targetFps, convAura, ambient)
    }, [mode, convLevel, darkAura, targetFps, convAura, ambient])

    React.useEffect(() => {
      const engine = engineRef.current
      if (!engine) return
      const nextKey = `${palette}:${accent}:${scheme}`
      const themeSwitched = prevKeyRef.current !== nextKey
      prevKeyRef.current = nextKey
      const frame = requestAnimationFrame(() => {
        engine.updateTheme(palette, accent, scheme, themeSwitched)
      })
      return () => cancelAnimationFrame(frame)
    }, [palette, accent, scheme, glass])

    return h(
      React.Fragment,
      null,
      h('style', null, STAGE_CSS),
      h('div', {
        ref: stageRef,
        style: { display: 'contents' },
        'aria-hidden': true,
      }),
    )
  }
}
