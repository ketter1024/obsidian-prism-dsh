/*!
 * Adapted from Obsidian Prism prism-rim-canvas.js. Copyright (C) 2026 RMvdesi.
 * Modified for DeepSeek Harness on 2026-12-03 by Obsidian Prism for DSH contributors.
 * SPDX-License-Identifier: GPL-3.0-only
 * https://github.com/RMvdesi/obsidian-prism
 * See LICENSE, NOTICE and THIRD_PARTY_NOTICES.md.
 */
/**
 * 近场光标追光棱镜边框与 Studio 卡片镜面反射（适配自 upstream `prism-rim-canvas.js`）。
 *
 * 严格零宿主 DOM 篡改，并与 Facet 连续圆角（`corner-shape: squircle` + 三档圆角预设）完全一致：
 * - 输入框近场追光通过原生 CSS `border-radius` + `corner-shape: squircle` + `mask-composite: exclude`
 *   外框精准复刻 `[data-composer-card]` 的四角曲线，内部 `<canvas>` 零样式重算实时绘制近场光谱，
 *   并向四宠舞台广播 `composer-rim` 轮廓光；
 * - 首页 Studio 卡片镜面高光与幽灵光标倒影使用精确 `superellipse(2)`（与 CSS `corner-shape: squircle`
 *   同方程）路径渲染，并随「紧凑 / 标准 / 圆润」圆角预设实时同步；
 * - 1.8s 空闲自动缩回 0×0 释放显存，窗口隐藏、拖拽像素伙伴或 `prefers-reduced-motion` 自动休眠。
 */

import { emitOpdEvent } from '../core/bus.js'

const RIM_PALETTES = {
  default: {
    dark: [
      [0, 'rgba(255,255,255,.96)'],
      [0.24, '#4285F4'],
      [0.5, '#9B72CB'],
      [0.74, '#EA4335'],
      [0.92, '#FBBC04'],
      [1, 'rgba(251,188,4,0)'],
    ],
    light: [
      [0, '#2563EB'],
      [0.32, '#7C3AED'],
      [0.64, '#EA4335'],
      [0.88, '#D97706'],
      [1, 'rgba(217,119,6,0)'],
    ],
  },
  warm: {
    dark: [
      [0, 'rgba(255,246,238,.95)'],
      [0.26, '#F6BD60'],
      [0.54, '#F0A37E'],
      [0.82, '#D97757'],
      [1, 'rgba(217,119,87,0)'],
    ],
    light: [
      [0, '#9A3412'],
      [0.34, '#C25934'],
      [0.68, '#D97757'],
      [0.9, '#D97706'],
      [1, 'rgba(217,119,6,0)'],
    ],
  },
  cobalt: {
    dark: [
      [0, 'rgba(240,249,255,.96)'],
      [0.26, '#7CE2FF'],
      [0.56, '#4285F4'],
      [0.86, '#1B49B2'],
      [1, 'rgba(27,73,178,0)'],
    ],
    light: [
      [0, '#1D4ED8'],
      [0.35, '#2563EB'],
      [0.7, '#0284C7'],
      [0.92, '#38BDF8'],
      [1, 'rgba(56,189,248,0)'],
    ],
  },
  iris: {
    dark: [
      [0, 'rgba(245,243,255,.95)'],
      [0.26, '#DDD6FE'],
      [0.56, '#A58AF8'],
      [0.86, '#6D28D9'],
      [1, 'rgba(109,40,217,0)'],
    ],
    light: [
      [0, '#5B21B6'],
      [0.36, '#7C3AED'],
      [0.7, '#8B5CF6'],
      [0.92, '#A855F7'],
      [1, 'rgba(168,85,247,0)'],
    ],
  },
  amber: {
    dark: [
      [0, 'rgba(255,251,235,.95)'],
      [0.26, '#FDE68A'],
      [0.56, '#F2B84B'],
      [0.86, '#D97706'],
      [1, 'rgba(217,119,6,0)'],
    ],
    light: [
      [0, '#92400E'],
      [0.36, '#B45309'],
      [0.7, '#D97706'],
      [0.92, '#F59E0B'],
      [1, 'rgba(245,158,11,0)'],
    ],
  },
  mono: {
    dark: [
      [0, 'rgba(248,250,252,.92)'],
      [0.28, '#E2E8F0'],
      [0.6, '#94A3B8'],
      [0.88, '#64748B'],
      [1, 'rgba(100,116,139,0)'],
    ],
    light: [
      [0, '#1E293B'],
      [0.36, '#334155'],
      [0.7, '#64748B'],
      [0.92, '#94A3B8'],
      [1, 'rgba(148,163,184,0)'],
    ],
  },
}

const RIM_CSS = `
.opd-rim-frame {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 12;
  box-sizing: border-box;
  padding: 1.5px;
  pointer-events: none;
  overflow: hidden;
  isolation: isolate;
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0) border-box;
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0) border-box;
  mask-composite: exclude;
}
.opd-rim-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  display: block;
  margin: 0;
  padding: 0;
  border: 0;
}
`

const CHROME_EXCLUDE_SELECTOR = [
  'aside',
  '[role="tree"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="dialog"]',
  '[data-shortcut-modal="sidebar"]',
  '[data-sidebar-scrollport]',
  '[data-sidebar-list-area]',
  '[data-sidebar-mask]',
  '[data-slot="sidebar"]',
  '[data-sidebar-right-panel]',
  '[data-dockkit-host]',
  '[data-dockkit-pane]',
  '[data-dockkit-float]',
  '[data-session-panel]',
  '[data-model-menu]',
].join(', ')

// 预计算 superellipse(2)（即 CSS corner-shape: squircle，|x|^4 + |y|^4 = 1）单位角点表，24 段亚像素贴合。
const SQUIRCLE_STEPS = 24
const SQUIRCLE_UV = Array.from({ length: SQUIRCLE_STEPS + 1 }, (_, i) => {
  const t = (Math.PI * 0.5 * i) / SQUIRCLE_STEPS
  return [Math.sqrt(Math.cos(t)), Math.sqrt(Math.sin(t))]
})

export function resolveRimTone(palette, accent) {
  if (accent === 'cobalt' || accent === 'iris' || accent === 'amber' || accent === 'mono') {
    return accent
  }
  if (palette === 'opd-charcoal' || palette === 'opd-alabaster') {
    return 'warm'
  }
  return 'default'
}

function addStops(grad, stops) {
  for (let i = 0; i < stops.length; i += 2) {
    grad.addColorStop(stops[i], stops[i + 1])
  }
  return grad
}

function addPaletteStops(grad, toneKey, dark) {
  const pal = RIM_PALETTES[toneKey] || RIM_PALETTES.default
  for (const [offset, color] of pal[dark ? 'dark' : 'light']) {
    grad.addColorStop(offset, color)
  }
  return grad
}

function rgba(rgb, alpha) {
  return `rgba(${rgb},${alpha.toFixed(4)})`
}

function supportsSquircle() {
  return typeof CSS !== 'undefined'
    && typeof CSS.supports === 'function'
    && CSS.supports('corner-shape', 'squircle')
}

function usesSquircle(el) {
  if (!supportsSquircle()) return false
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return true
  }
  try {
    const cs = window.getComputedStyle(el)
    const shape = cs.cornerShape || cs.getPropertyValue?.('corner-shape') || ''
    if (shape) return /squircle|superellipse\(\s*2(?:\.0+)?\s*\)/i.test(shape)
  } catch {
    /* 降级沿用特性检测结果 */
  }
  return true
}

function readCornerRadii(el, fallback = 14) {
  const fb = [fallback, fallback, fallback, fallback]
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return { values: fb, css: `${fallback}px` }
  }
  try {
    const cs = window.getComputedStyle(el)
    const parse = prop => {
      const v = parseFloat(cs[prop] || '')
      return Number.isFinite(v) && v >= 0 ? v : fallback
    }
    const tl = parse('borderTopLeftRadius')
    const tr = parse('borderTopRightRadius')
    const br = parse('borderBottomRightRadius')
    const bl = parse('borderBottomLeftRadius')
    return {
      values: [tl, tr, br, bl],
      css: `${tl}px ${tr}px ${br}px ${bl}px`,
    }
  } catch {
    return { values: fb, css: `${fallback}px` }
  }
}

/** 按 CSS Backgrounds 3 规范对四角半径做防重叠归一化，并支持精确 `superellipse(2)` 连续圆角路径。 */
function traceCornerRect(ctx, x, y, w, h, radii, squircle) {
  let [tl, tr, br, bl] = Array.isArray(radii) ? radii : [radii, radii, radii, radii]
  tl = Math.max(0, tl || 0)
  tr = Math.max(0, tr || 0)
  br = Math.max(0, br || 0)
  bl = Math.max(0, bl || 0)
  const scale = Math.min(
    1,
    tl + tr > 0 ? w / (tl + tr) : 1,
    bl + br > 0 ? w / (bl + br) : 1,
    tl + bl > 0 ? h / (tl + bl) : 1,
    tr + br > 0 ? h / (tr + br) : 1,
  )
  tl *= scale
  tr *= scale
  br *= scale
  bl *= scale

  ctx.beginPath()
  if (!squircle) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, [tl, tr, br, bl])
      return
    }
    ctx.moveTo(x + tl, y)
    ctx.lineTo(x + w - tr, y)
    ctx.arcTo(x + w, y, x + w, y + tr, tr)
    ctx.lineTo(x + w, y + h - br)
    ctx.arcTo(x + w, y + h, x + w - br, y + h, br)
    ctx.lineTo(x + bl, y + h)
    ctx.arcTo(x, y + h, x, y + h - bl, bl)
    ctx.lineTo(x, y + tl)
    ctx.arcTo(x, y, x + tl, y, tl)
    ctx.closePath()
    return
  }

  // 顶边左 → 右，顺时针绘制四角 superellipse(2)
  ctx.moveTo(x + tl, y)
  ctx.lineTo(x + w - tr, y)
  if (tr > 0.25) {
    const cx = x + w - tr
    const cy = y + tr
    for (let i = SQUIRCLE_STEPS - 1; i >= 0; i--) {
      const [u, v] = SQUIRCLE_UV[i]
      ctx.lineTo(cx + u * tr, cy - v * tr)
    }
  }
  ctx.lineTo(x + w, y + h - br)
  if (br > 0.25) {
    const cx = x + w - br
    const cy = y + h - br
    for (let i = 1; i <= SQUIRCLE_STEPS; i++) {
      const [u, v] = SQUIRCLE_UV[i]
      ctx.lineTo(cx + u * br, cy + v * br)
    }
  }
  ctx.lineTo(x + bl, y + h)
  if (bl > 0.25) {
    const cx = x + bl
    const cy = y + h - bl
    for (let i = SQUIRCLE_STEPS - 1; i >= 0; i--) {
      const [u, v] = SQUIRCLE_UV[i]
      ctx.lineTo(cx - u * bl, cy + v * bl)
    }
  }
  ctx.lineTo(x, y + tl)
  if (tl > 0.25) {
    const cx = x + tl
    const cy = y + tl
    for (let i = 1; i <= SQUIRCLE_STEPS; i++) {
      const [u, v] = SQUIRCLE_UV[i]
      ctx.lineTo(cx - u * tl, cy - v * tl)
    }
  }
  ctx.closePath()
}

function traceGhostCursor(ctx, s) {
  const pts = [0, 0, 0, 13.8, 3.6, 10.5, 6.1, 15.6, 8, 14.7, 5.5, 9.6, 10.1, 9.6]
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let i = 2; i < pts.length; i += 2) {
    ctx.lineTo(pts[i] * s, pts[i + 1] * s)
  }
  ctx.closePath()
}

function isDragSuspended() {
  if (typeof document === 'undefined') return false
  const root = document.documentElement
  return root?.getAttribute('data-opd-mascot-drag') === '1'
    || root?.getAttribute('data-opd-resizing') === '1'
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function shrinkCanvas(canvas) {
  if (!canvas) return
  if (canvas.width || canvas.height) {
    canvas.width = 0
    canvas.height = 0
  }
  if (canvas.style) canvas.style.display = 'none'
}

/**
 * 为插件自有的 Studio 概览卡片挂载镜面反射追光与幽灵光标倒影（仅绘制传入的 `<canvas>`）。
 * 自动同步 Facet 连续圆角（`superellipse(2)`）与三档圆角预设。
 * @returns 清理函数。
 */
export function attachMirrorRim(cardEl, canvasEl, getOptions) {
  if (!cardEl || !canvasEl || typeof window === 'undefined') return () => {}
  const ctx = typeof canvasEl.getContext === 'function' ? canvasEl.getContext('2d') : null
  if (!ctx || typeof ctx.createRadialGradient !== 'function') return () => {}

  let disposed = false
  let rafId = 0
  let idleTimer = 0
  let cleared = true
  let winBlurred = false
  let rect = null
  let radii = [16, 16, 16, 16]
  let squircle = true
  let lastRadiusKey = ''
  let lastSig = ''
  let lastLx = -9999
  let lastLy = -9999
  const ptr = { x: -9999, y: -9999 }

  const cancelIdle = () => {
    if (idleTimer) {
      window.clearTimeout(idleTimer)
      idleTimer = 0
    }
  }

  const armIdle = () => {
    cancelIdle()
    if (!disposed && cleared && (canvasEl.width > 0 || canvasEl.height > 0)) {
      idleTimer = window.setTimeout(() => {
        idleTimer = 0
        if (!disposed && cleared) shrinkCanvas(canvasEl)
      }, 1800)
    }
  }

  const clearFrame = (immediateShrink = false) => {
    lastSig = ''
    if (!cleared && canvasEl.width > 0 && canvasEl.height > 0) {
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height)
    }
    cleared = true
    if (immediateShrink) {
      cancelIdle()
      shrinkCanvas(canvasEl)
    } else {
      armIdle()
    }
  }

  const measure = () => {
    if (!cardEl.isConnected) {
      rect = null
      return
    }
    rect = cardEl.getBoundingClientRect()
    radii = readCornerRadii(cardEl, 16).values
    squircle = usesSquircle(cardEl)
  }

  const draw = () => {
    rafId = 0
    if (disposed) return
    if (document.hidden || winBlurred || prefersReducedMotion() || isDragSuspended()) {
      clearFrame(document.hidden)
      return
    }
    const opts = typeof getOptions === 'function' ? getOptions() : {}
    if (opts.enabled === false) {
      clearFrame(true)
      return
    }
    const radiusKey = `${opts.radius || 'soft'}|${cardEl.getAttribute('data-collapsed') || ''}`
    if (!rect || radiusKey !== lastRadiusKey) {
      lastRadiusKey = radiusKey
      measure()
    }
    if (!rect || rect.width < 8 || rect.height < 8 || ptr.x < -1000) {
      clearFrame(false)
      return
    }

    const maxR = 260
    const inRange = ptr.x >= rect.left - maxR && ptr.x <= rect.right + maxR
      && ptr.y >= rect.top - maxR && ptr.y <= rect.bottom + maxR
    if (!inRange) {
      clearFrame(false)
      return
    }

    const dark = opts.scheme !== 'light'
    const amb = opts.glass === 'strong' ? 1 : 0.85
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.max(4, Math.round(rect.width * dpr))
    const h = Math.max(4, Math.round(rect.height * dpr))
    const lx = ptr.x - rect.left
    const ly = ptr.y - rect.top
    const sig = `${w}|${h}|${radii.join(',')}|${squircle ? 1 : 0}|${dark ? 1 : 0}|${amb.toFixed(2)}`

    if (!cleared && canvasEl.style.display !== 'none' && canvasEl.width === w && canvasEl.height === h
      && lastSig === sig && Math.abs(lx - lastLx) < 0.5 && Math.abs(ly - lastLy) < 0.5) {
      return
    }

    cancelIdle()
    if (canvasEl.style.display === 'none') canvasEl.style.display = ''
    if (canvasEl.width !== w || canvasEl.height !== h) {
      canvasEl.width = w
      canvasEl.height = h
    }
    cleared = false
    lastSig = sig
    lastLx = lx
    lastLy = ly

    ctx.clearRect(0, 0, w, h)
    const gx = lx * dpr
    const gy = ly * dpr
    const inset = 0.75 * dpr
    const rw = Math.max(2, w - inset * 2)
    const rh = Math.max(2, h - inset * 2)
    const outerR = radii.map(r => r * dpr)
    const strokeR = radii.map(r => Math.max(0, r * dpr - inset))

    // 1. 卡片内部烟熏黑曜微反光 + 幽灵光标倒影（按精确 squircle 裁切）
    ctx.save()
    traceCornerRect(ctx, 0, 0, w, h, outerR, squircle)
    ctx.clip()

    const sheenR = 210 * dpr
    const sheenGrad = addStops(
      ctx.createRadialGradient(gx, gy, 0, gx, gy, sheenR),
      dark
        ? [0, rgba('238,245,255', 0.068 * amb), 0.42, rgba('206,224,250', 0.026 * amb), 0.8, rgba('180,202,238', 0.006 * amb), 1, 'rgba(180,202,238,0)']
        : [0, rgba('37,99,235', 0.042 * amb), 0.5, rgba('37,99,235', 0.014 * amb), 1, 'rgba(37,99,235,0)'],
    )
    ctx.fillStyle = sheenGrad
    ctx.fillRect(0, 0, w, h)

    const dOut = Math.hypot(
      lx < 0 ? -lx : lx > rect.width ? lx - rect.width : 0,
      ly < 0 ? -ly : ly > rect.height ? ly - rect.height : 0,
    )
    if (dOut <= 42 && rect.width * rect.height <= 240000) {
      const reflA = amb * Math.max(0, 1 - dOut / 42) * (dark ? 1 : 0.65)
      if (reflA > 0.01) {
        const rx = gx + 3.2 * dpr
        const ry = gy + 4.2 * dpr
        ctx.save()
        ctx.globalAlpha = reflA
        const halo = addStops(
          ctx.createRadialGradient(rx + 2 * dpr, ry + 3 * dpr, 0, rx + 2 * dpr, ry + 3 * dpr, 26 * dpr),
          dark
            ? [0, rgba('248,252,255', 0.135), 0.45, rgba('216,232,252', 0.05), 1, 'rgba(200,220,250,0)']
            : [0, rgba('37,99,235', 0.065), 1, 'rgba(37,99,235,0)'],
        )
        ctx.fillStyle = halo
        ctx.fillRect(Math.max(0, rx - 26 * dpr), Math.max(0, ry - 26 * dpr), 56 * dpr, 56 * dpr)

        ctx.save()
        ctx.translate(rx, ry)
        traceGhostCursor(ctx, 1.04 * dpr)
        ctx.fillStyle = addStops(
          ctx.createLinearGradient(0, 0, 7 * dpr, 15 * dpr),
          dark
            ? [0, rgba('252,254,255', 0.11), 0.45, rgba('222,235,252', 0.045), 1, rgba('190,210,240', 0.005)]
            : [0, rgba('15,23,42', 0.055), 1, 'rgba(15,23,42,0.004)'],
        )
        ctx.fill()
        ctx.restore()
        ctx.restore()
      }
    }
    ctx.restore()

    // 2. 镜面描边高光（同方程 squircle 曲线）
    const rimGrad = addStops(
      ctx.createRadialGradient(gx, gy, 0, gx, gy, 240 * dpr),
      dark
        ? [0, 'rgba(255,255,255,.92)', 0.24, 'rgba(232,240,252,.52)', 0.54, 'rgba(186,202,228,.16)', 0.85, 'rgba(148,168,198,.03)', 1, 'rgba(148,168,198,0)']
        : [0, 'rgba(30,64,175,.48)', 0.42, 'rgba(59,130,246,.18)', 1, 'rgba(59,130,246,0)'],
    )
    ctx.save()
    ctx.globalAlpha = amb
    traceCornerRect(ctx, inset, inset, rw, rh, strokeR, squircle)
    ctx.lineWidth = 1.35 * dpr
    ctx.strokeStyle = rimGrad
    ctx.stroke()
    ctx.restore()
  }

  const schedule = () => {
    if (!disposed && !rafId) {
      rafId = window.requestAnimationFrame(draw)
    }
  }

  const onPointerMove = event => {
    if (disposed || document.hidden) return
    winBlurred = false
    const target = event.target
    if (target instanceof Element && target.closest(CHROME_EXCLUDE_SELECTOR)) {
      ptr.x = ptr.y = -9999
      if (!cleared) schedule()
      return
    }
    ptr.x = event.clientX
    ptr.y = event.clientY
    schedule()
  }

  const onLeave = () => {
    ptr.x = ptr.y = -9999
    if (!cleared) schedule()
  }

  const onBlur = () => {
    winBlurred = true
    clearFrame(false)
  }

  const onFocus = () => {
    winBlurred = false
  }

  const onVis = () => {
    if (document.hidden) clearFrame(true)
  }

  const onLayout = () => {
    rect = null
    if (!cleared) schedule()
  }

  const stageEl = cardEl.closest('.opd-hero-stage') || cardEl.closest('[data-conversation-region="chat"]')
  let ro = null
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(onLayout)
    ro.observe(cardEl)
    if (stageEl) ro.observe(stageEl)
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true, capture: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  window.addEventListener('blur', onBlur)
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVis)
  window.addEventListener('resize', onLayout, { passive: true })
  window.addEventListener('scroll', onLayout, { passive: true, capture: true })
  stageEl?.addEventListener('transitionend', onLayout, true)

  return () => {
    disposed = true
    if (rafId) window.cancelAnimationFrame(rafId)
    cancelIdle()
    ro?.disconnect()
    window.removeEventListener('pointermove', onPointerMove, true)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('blur', onBlur)
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVis)
    window.removeEventListener('resize', onLayout)
    window.removeEventListener('scroll', onLayout, true)
    stageEl?.removeEventListener('transitionend', onLayout, true)
    shrinkCanvas(canvasEl)
  }
}

export function createComposerRim(React) {
  const h = React.createElement

  return function ComposerRim({ controller }) {
    const active = React.useSyncExternalStore(controller.subscribe, () => controller.isFacetActive())
    const glass = React.useSyncExternalStore(controller.subscribe, () => controller.get().glass)
    const scheme = React.useSyncExternalStore(controller.subscribe, () => controller.getColorScheme())
    const accent = React.useSyncExternalStore(controller.subscribe, () => controller.get().accent)
    const palette = React.useSyncExternalStore(controller.subscribe, () => controller.getResolvedPalette())
    const radius = React.useSyncExternalStore(controller.subscribe, () => controller.get().radius)

    const frameRef = React.useRef(null)
    const canvasRef = React.useRef(null)
    const refreshRef = React.useRef(null)
    const themeRef = React.useRef({ scheme, accent, palette, glass, radius })
    themeRef.current = { scheme, accent, palette, glass, radius }

    React.useEffect(() => {
      if (!active || glass === 'off') return undefined
      const frameEl = frameRef.current
      const canvasEl = canvasRef.current
      if (!frameEl || !canvasEl || typeof window === 'undefined') return undefined
      const ctx = typeof canvasEl.getContext === 'function' ? canvasEl.getContext('2d') : null
      if (!ctx || typeof ctx.createRadialGradient !== 'function') return undefined

      const chatEl = frameEl.closest('[data-conversation-region="chat"]')
      // DSH 0.3+ 中 conversation.hero.frame 也会包裹嵌入式对话；近场追光边框仅服务主对话区域。
      if (chatEl?.getAttribute('data-conversation-variant') === 'embedded') return undefined
      let disposed = false
      let rafId = 0
      let idleTimer = 0
      let cleared = true
      let winBlurred = false
      let cardEl = null
      let seatEl = null
      let cardRect = null
      let ro = null
      let radiusCss = ''
      let lastSig = ''
      let lastLx = -9999
      let lastLy = -9999
      let lastEmitSig = '0'
      const ptr = { x: -9999, y: -9999 }

      const emitRimLight = payload => {
        const on = !!(payload && payload.strength > 0.015)
        const sig = on
          ? `1|${Math.round(payload.localX / 24)}|${Math.round(payload.strength * 6)}|${payload.toneKey}|${payload.dark ? 1 : 0}`
          : '0'
        if (sig === lastEmitSig) return
        lastEmitSig = sig
        emitOpdEvent('composer-rim', on
          ? { active: true, ...payload }
          : { active: false, localX: -9999, strength: 0, toneKey: 'default', dark: true })
      }

      const cancelIdle = () => {
        if (idleTimer) {
          window.clearTimeout(idleTimer)
          idleTimer = 0
        }
      }

      const hideFrameAndShrink = () => {
        frameEl.style.display = 'none'
        shrinkCanvas(canvasEl)
      }

      const armIdle = () => {
        cancelIdle()
        if (!disposed && cleared && (canvasEl.width > 0 || canvasEl.height > 0 || frameEl.style.display !== 'none')) {
          idleTimer = window.setTimeout(() => {
            idleTimer = 0
            if (!disposed && cleared) hideFrameAndShrink()
          }, 1800)
        }
      }

      const clearFrame = (immediateShrink = false) => {
        lastSig = ''
        if (!cleared && canvasEl.width > 0 && canvasEl.height > 0) {
          ctx.clearRect(0, 0, canvasEl.width, canvasEl.height)
        }
        cleared = true
        emitRimLight(null)
        if (immediateShrink) {
          cancelIdle()
          hideFrameAndShrink()
        } else {
          armIdle()
        }
      }

      const observeLayoutTargets = (card) => {
        if (!ro) return
        const nextSeat = card?.closest('[data-composer-seat]') || null
        if (nextSeat !== seatEl) {
          if (seatEl) ro.unobserve(seatEl)
          seatEl = nextSeat
          if (seatEl) ro.observe(seatEl)
        }
      }

      const findCard = () => {
        if (cardEl && cardEl.isConnected) {
          observeLayoutTargets(cardEl)
          return cardEl
        }
        const prevCard = cardEl
        cardEl = chatEl?.querySelector('[data-composer-card]') || null
        if (ro && prevCard !== cardEl) {
          if (prevCard) ro.unobserve(prevCard)
          if (cardEl) ro.observe(cardEl)
        }
        observeLayoutTargets(cardEl)
        return cardEl
      }

      const resolveOffsetParent = () => (
        (frameEl.style.display !== 'none' && frameEl.offsetParent)
        || frameEl.closest('.opd-hero-stage[data-opd-studio="1"]')
        || chatEl
      )

      const syncGeometry = () => {
        const card = findCard()
        const parent = resolveOffsetParent()
        if (!card || !parent || !frameEl.isConnected
          || chatEl?.getAttribute('data-content-phase') === 'settling') {
          cardRect = null
          return false
        }
        const cardStyle = window.getComputedStyle(card)
        if (cardStyle.visibility === 'hidden' || cardStyle.display === 'none') {
          cardRect = null
          return false
        }
        const pr = parent.getBoundingClientRect()
        const cr = card.getBoundingClientRect()
        if (cr.width < 12 || cr.height < 12) {
          cardRect = null
          return false
        }
        cardRect = cr
        const nextRadiusCss = readCornerRadii(card, 28).css
        if (nextRadiusCss !== radiusCss) {
          radiusCss = nextRadiusCss
          frameEl.style.borderRadius = nextRadiusCss
        }
        frameEl.style.left = `${(cr.left - pr.left).toFixed(1)}px`
        frameEl.style.top = `${(cr.top - pr.top).toFixed(1)}px`
        frameEl.style.width = `${cr.width.toFixed(1)}px`
        frameEl.style.height = `${cr.height.toFixed(1)}px`
        return true
      }

      const draw = () => {
        rafId = 0
        if (disposed) return
        if (document.hidden || winBlurred || prefersReducedMotion() || isDragSuspended()) {
          clearFrame(document.hidden)
          return
        }
        if (ptr.x < -1000) {
          clearFrame(false)
          return
        }
        if (!syncGeometry() || !cardRect) {
          clearFrame(true)
          return
        }

        const maxR = 280
        const inRange = ptr.x >= cardRect.left - maxR && ptr.x <= cardRect.right + maxR
          && ptr.y >= cardRect.top - maxR && ptr.y <= cardRect.bottom + maxR
        if (!inRange) {
          clearFrame(false)
          return
        }

        const { scheme: curScheme, accent: curAccent, palette: curPalette, glass: curGlass, radius: curRadius } = themeRef.current
        const dark = curScheme !== 'light'
        const toneKey = resolveRimTone(curPalette, curAccent)
        const baseAmb = curGlass === 'strong' ? 1 : 0.9
        const effA = Math.max(0, Math.min(1, baseAmb * (toneKey === 'mono' ? 0.62 : 1)))

        const lx = ptr.x - cardRect.left
        const ly = ptr.y - cardRect.top
        const strength = Math.abs(ly) < 220 ? effA * (1 - Math.abs(ly) / 220) : 0
        emitRimLight({ localX: lx, strength, toneKey, dark })

        const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
        const w = Math.max(4, Math.round(cardRect.width * dpr))
        const h = Math.max(4, Math.round(cardRect.height * dpr))
        const sig = `${w}|${h}|${radiusCss}|${curRadius}|${dark ? 1 : 0}|${toneKey}|${effA.toFixed(3)}`

        if (!cleared && frameEl.style.display !== 'none' && canvasEl.style.display !== 'none'
          && canvasEl.width === w && canvasEl.height === h
          && lastSig === sig && Math.abs(lx - lastLx) < 0.5 && Math.abs(ly - lastLy) < 0.5) {
          return
        }

        cancelIdle()
        if (frameEl.style.display === 'none') frameEl.style.display = ''
        if (canvasEl.style.display === 'none') canvasEl.style.display = ''
        if (canvasEl.width !== w || canvasEl.height !== h) {
          canvasEl.width = w
          canvasEl.height = h
        }
        cleared = false
        lastSig = sig
        lastLx = lx
        lastLy = ly

        ctx.clearRect(0, 0, w, h)
        const gx = lx * dpr
        const gy = ly * dpr
        const gr = 240 * dpr
        const x0 = Math.max(0, Math.floor(gx - gr))
        const y0 = Math.max(0, Math.floor(gy - gr))
        const x1 = Math.min(w, Math.ceil(gx + gr))
        const y1 = Math.min(h, Math.ceil(gy + gr))
        if (x1 <= x0 || y1 <= y0) return

        // 外层 .opd-rim-frame 已用浏览器原生 corner-shape: squircle + mask-composite: exclude 裁出 1.5px 边环，
        // 画布仅在局部受光包围盒内填充径向光谱，确保四角与 [data-composer-card] 完全零误差重合。
        const grad = addPaletteStops(ctx.createRadialGradient(gx, gy, 0, gx, gy, gr), toneKey, dark)
        ctx.save()
        ctx.globalAlpha = effA
        ctx.fillStyle = grad
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
        ctx.restore()
      }

      const schedule = () => {
        if (!disposed && !rafId) {
          rafId = window.requestAnimationFrame(draw)
        }
      }

      refreshRef.current = () => {
        cardRect = null
        radiusCss = ''
        if (!cleared) schedule()
      }

      const onPointerMove = event => {
        if (disposed || document.hidden) return
        winBlurred = false
        const target = event.target
        if (target instanceof Element && target.closest(CHROME_EXCLUDE_SELECTOR)) {
          ptr.x = ptr.y = -9999
          if (!cleared) schedule()
          return
        }
        ptr.x = event.clientX
        ptr.y = event.clientY
        schedule()
      }

      const onLeave = () => {
        ptr.x = ptr.y = -9999
        if (!cleared) schedule()
      }

      const onBlur = () => {
        winBlurred = true
        clearFrame(false)
      }

      const onFocus = () => {
        winBlurred = false
      }

      const onVis = () => {
        if (document.hidden) clearFrame(true)
      }

      const onLayout = () => {
        cardRect = null
        if (!cleared) schedule()
      }

      if (typeof ResizeObserver === 'function') {
        ro = new ResizeObserver(onLayout)
        if (chatEl) ro.observe(chatEl)
        findCard()
      }

      let mo = null
      if (chatEl && typeof MutationObserver === 'function') {
        mo = new MutationObserver(onLayout)
        mo.observe(chatEl, { attributes: true, attributeFilter: ['data-content-phase'] })
      }

      const LAYOUT_PROPS = new Set(['width', 'flex-basis', 'margin-left', 'margin-right', 'left', 'right', 'grid-template-columns'])
      const onLayoutTransition = (event) => {
        if (LAYOUT_PROPS.has(event?.propertyName)) onLayout()
      }

      window.addEventListener('pointermove', onPointerMove, { passive: true, capture: true })
      document.documentElement.addEventListener('pointerleave', onLeave)
      window.addEventListener('blur', onBlur)
      window.addEventListener('focus', onFocus)
      document.addEventListener('visibilitychange', onVis)
      window.addEventListener('resize', onLayout, { passive: true })
      window.addEventListener('scroll', onLayout, { passive: true, capture: true })
      document.addEventListener('transitionend', onLayoutTransition, true)

      return () => {
        disposed = true
        refreshRef.current = null
        if (rafId) window.cancelAnimationFrame(rafId)
        cancelIdle()
        ro?.disconnect()
        mo?.disconnect()
        window.removeEventListener('pointermove', onPointerMove, true)
        document.documentElement.removeEventListener('pointerleave', onLeave)
        window.removeEventListener('blur', onBlur)
        window.removeEventListener('focus', onFocus)
        document.removeEventListener('visibilitychange', onVis)
        window.removeEventListener('resize', onLayout)
        window.removeEventListener('scroll', onLayout, true)
        document.removeEventListener('transitionend', onLayoutTransition, true)
        emitRimLight(null)
        hideFrameAndShrink()
      }
    }, [active, glass])

    // 切换圆角预设、配色或强调色时即时同步外框圆角并重绘
    React.useEffect(() => {
      refreshRef.current?.()
    }, [radius, scheme, accent, palette, glass])

    if (!active || glass === 'off') return null

    return h(
      React.Fragment,
      null,
      h('style', { 'data-opd-rim': '1' }, RIM_CSS),
      h(
        'div',
        {
          ref: frameRef,
          className: 'opd-rim-frame',
          'data-opd-rim-frame': '1',
          style: { display: 'none' },
          'aria-hidden': true,
        },
        h('canvas', {
          ref: canvasRef,
          className: 'opd-rim-canvas',
          'data-opd-rim-canvas': '1',
          width: 0,
          height: 0,
          style: { display: 'none' },
          'aria-hidden': true,
        }),
      ),
    )
  }
}
