import vialCore from '../vendor/vial-core.cjs'
import { emitOpdEvent } from '../core/bus.js'

const ReactDOM = require('react-dom')

export const VIAL_CSS = `
[data-conversation-region="chat"][data-content-phase="active"] [data-composer-seat]:has([data-opd-dock-inline="1"]) {
  padding-bottom: 20px !important;
}
[data-opd-dock-host="1"] {
  position: relative !important;
}
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"] {
  position: absolute !important;
  left: var(--opd-dock-left, 160px) !important;
  top: var(--opd-dock-top, 0px) !important;
  width: var(--opd-dock-width, auto) !important;
  height: 28px !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  display: flex !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 10px !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  pointer-events: none !important;
  z-index: 6 !important;
}
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"] [data-slot="conversation.composer.dock"],
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"] [data-slot="conversation.composer.dock"] > div {
  display: flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 10px !important;
  max-width: 100% !important;
  min-width: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  pointer-events: none !important;
}
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"] [data-slot="conversation.composer.dock"] > *,
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"][data-slot="conversation.composer.dock"] > * {
  pointer-events: auto !important;
  flex-shrink: 0 !important;
  white-space: nowrap !important;
}
/* Narrow mode (matching Antigravity): hide secondary telemetry cleanly, keep ONLY the compact 34% context pill on 1 line */
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"][data-opd-dock-mode="vial-only"] [data-slot="conversation.composer.dock"] > :not([data-slot-item="usage"]):not(.opd-vial-btn):not(:has(.opd-vial-btn)):not(:has(circle[stroke-dasharray])),
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"][data-opd-dock-mode="vial-only"][data-slot="conversation.composer.dock"] > :not([data-slot-item="usage"]):not(.opd-vial-btn):not(:has(.opd-vial-btn)):not(:has(circle[stroke-dasharray])),
[data-opd-dock-host="1"] > [data-opd-dock-inline="1"][data-opd-dock-mode="vial-only"] [data-composer-stat]:not(:has(.opd-vial-btn)):not(:has(circle[stroke-dasharray])) {
  display: none !important;
}
[data-composer-seat] [data-slot="conversation.composer.dock"]:not([data-opd-dock-inline="1"]) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 10px;
}
[data-composer-seat]:has(.opd-vial-btn[data-opd-vial-mode="replace"]) :is(
  [data-slot-item="usage"]:not(:has(.opd-vial-btn)),
  button:not(.opd-vial-btn):has(circle[stroke-dasharray])
) {
  display: none !important;
}
.opd-vial-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 4px;
  margin: 0;
  height: 18px;
  line-height: 1;
  border-radius: 5px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
  vertical-align: middle;
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease;
}
.opd-vial-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-bg-layer-2) 72%, transparent));
  color: var(--dsw-alias-label-primary);
}
.opd-vial-canvas {
  display: block;
  width: 11px;
  height: 15px;
  flex-shrink: 0;
}
.opd-vial-popover {
  position: fixed;
  z-index: 2147483000;
  width: 264px;
  padding: 12px 14px;
  border-radius: var(--dsw-radius-md, 14px);
  corner-shape: var(--dsw-corner-shape, squircle);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(28px) saturate(135%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(28px) saturate(135%));
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 46px -12px rgb(0 0 0 / 0.52), inset 0 1px 0 rgb(255 255 255 / 0.14);
  font-size: 12px;
}
.opd-vial-bar {
  display: flex;
  height: 6px;
  border-radius: 999px;
  corner-shape: round;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-3);
  margin: 8px 0 10px;
}
.opd-vial-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 3px 0;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.opd-vial-row strong {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
}
`

function formatTokens(n) {
  const num = Number(n) || 0
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`
  if (num >= 1000) return `${(num / 1000).toFixed(num >= 100_000 ? 0 : 1)}K`
  return String(Math.round(num))
}

function pressureColor(ratio) {
  if (ratio >= 0.85) return '#ef635f'
  if (ratio >= 0.65) return '#e7a12d'
  if (ratio >= 0.4) return '#8b5cf6'
  return '#3186ff'
}

export function bindInlineComposerDock() {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { dispose() {} }
  }

  let disposed = false
  let raf = 0
  let mutTimer = 0
  const activeMap = new Map() // seatEl -> { dockRow, hostEl, fullWidth, sig }
  const observedEls = new Set()

  const resolveDockRow = (seatEl, dockEl, card) => {
    let node = dockEl
    while (
      node.parentElement &&
      node.parentElement !== seatEl &&
      (!card || !node.parentElement.contains(card))
    ) {
      node = node.parentElement
    }
    if (card && node.contains(card)) return null
    return node
  }

  const clearEntry = (seatEl) => {
    const prev = activeMap.get(seatEl)
    if (!prev) return
    prev.dockRow?.removeAttribute?.('data-opd-dock-inline')
    prev.dockRow?.removeAttribute?.('data-opd-dock-mode')
    prev.dockRow?.style?.removeProperty?.('--opd-dock-left')
    prev.dockRow?.style?.removeProperty?.('--opd-dock-top')
    prev.dockRow?.style?.removeProperty?.('--opd-dock-width')
    prev.hostEl?.removeAttribute?.('data-opd-dock-host')
    activeMap.delete(seatEl)
  }

  const measureDockNaturalWidth = (dockEl) => {
    let total = 0
    let count = 0
    for (const child of Array.from(dockEl.children)) {
      if (!(child instanceof Element)) continue
      const r = child.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      total += Math.max(r.width, child.scrollWidth || 0)
      count++
    }
    return count > 0 ? Math.ceil(total + Math.max(0, count - 1) * 10) : 0
  }

  const syncSeat = (seatEl) => {
    if (
      seatEl.closest('[data-better-sidechat-phase]') ||
      seatEl.closest('[data-conversation-region="chat"]')?.getAttribute('data-conversation-variant') === 'embedded'
    ) {
      clearEntry(seatEl)
      return
    }
    const card = seatEl.querySelector('[data-composer-card]')
    const dockEl = seatEl.querySelector('[data-slot="conversation.composer.dock"]')
    if (!card || !dockEl || !dockEl.isConnected || dockEl.childElementCount === 0) {
      clearEntry(seatEl)
      return
    }
    const dockRow = resolveDockRow(seatEl, dockEl, card)
    const hostEl = dockRow?.parentElement || null
    if (!dockRow || !hostEl) {
      clearEntry(seatEl)
      return
    }
    const cr = card.getBoundingClientRect()
    if (cr.width < 320 || cr.height < 48) {
      clearEntry(seatEl)
      return
    }
    // Explicit priority lookup so upstream/plugin buttons in conversation.input.dock (e.g. dsh-cost-meter qstrip)
    // never hijack rowEl ahead of the bottom composer toolbar.
    const anchor =
      card.querySelector('[data-slot="conversation.input.right"]') ||
      card.querySelector('[data-slot="conversation.input.model"]') ||
      card.querySelector('[data-slot="conversation.input.left"]') ||
      card.querySelector('button')
    let rowEl = anchor
    while (rowEl && rowEl.parentElement && rowEl.parentElement !== card) {
      rowEl = rowEl.parentElement
    }
    if (!rowEl || rowEl.tagName === 'TEXTAREA') rowEl = card.lastElementChild
    if (!rowEl || rowEl === card) {
      clearEntry(seatEl)
      return
    }
    const rowCtrlCount = rowEl.querySelectorAll('button, [role="button"], [role="combobox"], a').length
    const dockTextLen = (dockEl.textContent || '').trim().length
    const prev = activeMap.get(seatEl)
    const quickSig = `${Math.round(cr.left)}|${Math.round(cr.top)}|${Math.round(cr.width)}|${Math.round(cr.height)}|${dockEl.childElementCount}|${dockTextLen}|${rowCtrlCount}`
    if (prev && prev.dockRow === dockRow && prev.hostEl === hostEl && prev.sig === quickSig) {
      return
    }
    const rr = rowEl.getBoundingClientRect()
    if (rr.height <= 0 || rr.height > 72) {
      clearEntry(seatEl)
      return
    }
    const midX = cr.left + cr.width * 0.5
    let leftMax = cr.left + 12
    let rightMin = cr.right - 12
    const candidates = [
      ...Array.from(rowEl.children),
      ...Array.from(rowEl.querySelectorAll('button, [role="button"], [role="combobox"], a, [data-slot="conversation.input.model"], [data-slot="conversation.input.right"]')),
    ]
    for (const ctrl of candidates) {
      if (!(ctrl instanceof Element)) continue
      const r = ctrl.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0 || r.width > cr.width * 0.65) continue
      if (r.bottom < rr.top - 6 || r.top > rr.bottom + 6) continue
      const cx = (r.left + r.right) * 0.5
      if (cx < midX) {
        if (r.right > leftMax) leftMax = r.right
      } else {
        if (r.left < rightMin) rightMin = r.left
      }
    }
    const leftPad = Math.max(14, Math.ceil(leftMax - cr.left + 10))
    const rightPad = Math.max(14, Math.ceil(cr.right - rightMin + 10))
    const freeSpan = cr.width - leftPad - rightPad
    if (freeSpan < 64) {
      clearEntry(seatEl)
      return
    }
    if (prev && (prev.dockRow !== dockRow || prev.hostEl !== hostEl)) {
      clearEntry(seatEl)
    }

    // Read all geometry BEFORE writing any styles (zero forced synchronous layout thrash).
    const hostRect = hostEl.getBoundingClientRect()
    const targetCenterY = (rr.top + rr.bottom) * 0.5
    const dockHeight = 28
    const topOffset = Math.round(targetCenterY - hostRect.top - dockHeight / 2)
    const leftOffset = Math.round(cr.left - hostRect.left + leftPad)

    const wasVialOnly = dockRow.getAttribute('data-opd-dock-mode') === 'vial-only'
    const dockContentChanged = prev && (prev.dockTextLen !== dockTextLen || prev.dockChildCount !== dockEl.childElementCount)
    let fullWidth = prev?.fullWidth || 0
    if (!wasVialOnly || fullWidth === 0 || dockContentChanged) {
      const measured = measureDockNaturalWidth(dockEl)
      if (measured > 0) fullWidth = measured
    }
    const nextMode = fullWidth > freeSpan - 4 ? 'vial-only' : 'full'

    hostEl.setAttribute('data-opd-dock-host', '1')
    dockRow.setAttribute('data-opd-dock-inline', '1')
    dockRow.setAttribute('data-opd-dock-mode', nextMode)
    dockRow.style.setProperty('--opd-dock-left', `${leftOffset}px`)
    dockRow.style.setProperty('--opd-dock-top', `${topOffset}px`)
    dockRow.style.setProperty('--opd-dock-width', `${Math.floor(freeSpan)}px`)
    activeMap.set(seatEl, {
      dockRow,
      hostEl,
      fullWidth,
      dockTextLen,
      dockChildCount: dockEl.childElementCount,
      sig: quickSig,
    })
  }

  const refreshObservers = (seats) => {
    if (!ro) return
    const next = new Set()
    for (const seat of seats) {
      next.add(seat)
      const card = seat.querySelector('[data-composer-card]')
      if (card) next.add(card)
    }
    for (const el of [...observedEls]) {
      if (!next.has(el)) { ro.unobserve(el); observedEls.delete(el) }
    }
    for (const el of next) {
      if (!observedEls.has(el)) { ro.observe(el); observedEls.add(el) }
    }
  }

  const syncAll = () => {
    raf = 0
    if (disposed) return
    const seats = Array.from(document.querySelectorAll('[data-composer-seat]'))
    refreshObservers(seats)
    const live = new Set(seats)
    for (const oldSeat of [...activeMap.keys()]) {
      if (!live.has(oldSeat) || !oldSeat.isConnected) clearEntry(oldSeat)
    }
    for (const seat of seats) syncSeat(seat)
  }

  const schedule = () => {
    if (!disposed && !raf) raf = window.requestAnimationFrame(syncAll)
  }

  const scheduleDebounced = () => {
    if (disposed || mutTimer) return
    mutTimer = window.setTimeout(() => {
      mutTimer = 0
      schedule()
    }, 120)
  }

  const LAYOUT_PROPS = new Set(['width', 'flex-basis', 'margin-left', 'margin-right', 'left', 'right', 'grid-template-columns'])
  const onTransitionEnd = (event) => {
    if (LAYOUT_PROPS.has(event.propertyName)) schedule()
  }

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
  const mo = typeof MutationObserver === 'function'
    ? new MutationObserver((records) => {
      for (const rec of records) {
        const t = rec.target instanceof Element ? rec.target : rec.target?.parentElement
        if (t && t.closest('[data-composer-seat]')) {
          scheduleDebounced()
          return
        }
      }
    })
    : null

  if (document.body) {
    mo?.observe(document.body, { childList: true, subtree: true })
  }
  window.addEventListener('resize', schedule, { passive: true })
  document.addEventListener('transitionend', onTransitionEnd, true)
  schedule()

  return {
    dispose() {
      disposed = true
      if (raf) window.cancelAnimationFrame(raf)
      if (mutTimer) { window.clearTimeout(mutTimer); mutTimer = 0 }
      ro?.disconnect()
      observedEls.clear()
      mo?.disconnect()
      window.removeEventListener('resize', schedule)
      document.removeEventListener('transitionend', onTransitionEnd, true)
      for (const seat of [...activeMap.keys()]) clearEntry(seat)
    },
  }
}

export function createContextVial(React) {
  const h = React.createElement

  return function ContextVial({ useProjection, controller, t }) {
    const scheme = React.useSyncExternalStore(controller.subscribe, () => controller.getColorScheme())
    const vialMode = React.useSyncExternalStore(controller.subscribe, () => controller.get().vialMode)
    const pressure = typeof useProjection === 'function' ? useProjection('contextPressure') : null
    const breakdown = typeof useProjection === 'function' ? useProjection('contextBreakdown') : null
    const usage = typeof useProjection === 'function' ? useProjection('tokenUsage') : null

    const [open, setOpen] = React.useState(false)
    const [pos, setPos] = React.useState({ left: 0, bottom: 0 })
    const [hitMode, setHitMode] = React.useState('avg')
    const btnRef = React.useRef(null)
    const canvasRef = React.useRef(null)
    const physRef = React.useRef(null)

    const projected = Number(pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0)
    const windowSize = Number(pressure?.contextWindow ?? 0)
    const ratio = windowSize > 0 ? Math.max(0, Math.min(1, projected / windowSize)) : 0
    const pct = Math.round(ratio * 100)

    React.useEffect(() => {
      emitOpdEvent('vial-pressure', { ratio, pct, projected, windowSize })
    }, [ratio, pct, projected, windowSize])

    React.useEffect(() => {
      const canvas = canvasRef.current
      if (!canvas) return undefined
      const ctx2d = canvas.getContext('2d')
      if (!ctx2d) return undefined

      if (!physRef.current && typeof vialCore?.createWaterVialPhysics === 'function') {
        physRef.current = vialCore.createWaterVialPhysics({
          fill: Math.max(0.08, ratio),
          streaming: false,
          critBoost: ratio >= 0.85,
        })
      }
      const phys = physRef.current
      phys?.setTargetFill?.(Math.max(0.08, ratio))
      phys?.setCritBoost?.(ratio >= 0.85)

      let raf = 0
      let frames = 0
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const cw = 12
      const ch = 16
      canvas.width = cw * dpr
      canvas.height = ch * dpr
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)

      const draw = () => {
        if (phys?.step) phys.step(1 / 60)
        ctx2d.clearRect(0, 0, cw, ch)
        // Tube clip
        ctx2d.save()
        ctx2d.beginPath()
        ctx2d.roundRect(1.5, 1.25, 9, 13.5, 3.5)
        ctx2d.clip()
        // Background glass
        ctx2d.fillStyle = scheme === 'light' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)'
        ctx2d.fillRect(1.5, 1.25, 9, 13.5)
        // Sloshing liquid surface from 24-node shallow-water physics
        const color = pressureColor(ratio)
        const surfY = 14.75 - Math.max(0.1, ratio) * 12.2
        ctx2d.beginPath()
        ctx2d.moveTo(1, 16)
        const nodes = 10
        for (let i = 0; i <= nodes; i++) {
          const x = 1 + (i / nodes) * 10
          const nx = (i / nodes) * 2 - 1
          const wave = phys?.sampleWaveAt ? phys.sampleWaveAt(nx) * 0.2 : Math.sin(frames * 0.08 + i) * 0.4
          ctx2d.lineTo(x, surfY + wave)
        }
        ctx2d.lineTo(11, 16)
        ctx2d.closePath()
        ctx2d.fillStyle = color
        ctx2d.globalAlpha = 0.88
        ctx2d.fill()
        // Gloss highlight
        ctx2d.globalAlpha = 0.45
        ctx2d.fillStyle = '#FFFFFF'
        ctx2d.fillRect(3.2, 2.2, 1.2, 11.6)
        ctx2d.restore()
        // Outer rim
        ctx2d.strokeStyle = scheme === 'light' ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.28)'
        ctx2d.lineWidth = 0.9
        ctx2d.beginPath()
        ctx2d.roundRect(1.5, 1.25, 9, 13.5, 3.5)
        ctx2d.stroke()

        frames++
        if (!document.hidden && (frames < 90 || ratio >= 0.85)) {
          raf = window.requestAnimationFrame(draw)
        }
      }
      draw()
      return () => { if (raf) window.cancelAnimationFrame(raf) }
    }, [ratio, scheme])

    React.useEffect(() => {
      if (!open) return undefined
      const onKey = (e) => {
        if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus?.() }
      }
      const onClickOutside = (e) => {
        if (btnRef.current?.contains(e.target)) return
        if (e.target?.closest?.('.opd-vial-popover')) return
        setOpen(false)
      }
      window.addEventListener('keydown', onKey)
      window.addEventListener('pointerdown', onClickOutside, true)
      return () => {
        window.removeEventListener('keydown', onKey)
        window.removeEventListener('pointerdown', onClickOutside, true)
      }
    }, [open])

    const toggle = () => {
      physRef.current?.injectSlosh?.(1.6)
      if (!open && btnRef.current) {
        const rect = btnRef.current.getBoundingClientRect()
        setPos({
          left: Math.max(12, Math.min(window.innerWidth - 276, rect.left)),
          bottom: Math.max(12, window.innerHeight - rect.top + 8),
        })
      }
      setOpen(v => !v)
    }

    const inputTok = Number(usage?.inputTokens ?? usage?.input ?? 0)
    const cacheReadTok = Number(usage?.cacheReadTokens ?? usage?.cacheRead ?? 0)
    const cacheWriteTok = Number(usage?.cacheWriteTokens ?? usage?.cacheWrite ?? 0)
    const outputTok = Number(usage?.outputTokens ?? usage?.output ?? 0)
    const totalTok = inputTok + cacheReadTok + cacheWriteTok + outputTok
    const denom = inputTok + cacheReadTok + cacheWriteTok
    const avgHit = denom > 0 ? Math.round((cacheReadTok / denom) * 100) : 0
    const latestHit = Number.isFinite(Number(usage?.lastCacheHitRate))
      ? Math.round(Number(usage.lastCacheHitRate) * 100)
      : avgHit

    const sysTok = Number(breakdown?.systemTokens ?? 0)
    const toolTok = Number(breakdown?.toolsTokens ?? 0)
    const msgTok = Number(breakdown?.messageTokens ?? 0)
    const bTotal = Math.max(1, sysTok + toolTok + msgTok)

    const popover = open && typeof document !== 'undefined' && document.body
      ? ReactDOM.createPortal(
        h('div', {
          className: 'opd-vial-popover',
          role: 'dialog',
          'aria-label': t('vial.title'),
          style: { left: `${pos.left}px`, bottom: `${pos.bottom}px` },
        },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
            h('strong', null, t('vial.title')),
            h('span', { style: { color: pressureColor(ratio), fontWeight: 700 } }, `${pct}%`),
          ),
          windowSize > 0 && h('div', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '11px', marginTop: '2px' } },
            `~${formatTokens(projected)} / ${formatTokens(windowSize)}`,
          ),
          h('div', { className: 'opd-vial-bar' },
            h('div', { style: { width: `${(sysTok / bTotal) * 100}%`, background: '#3186ff' } }),
            h('div', { style: { width: `${(toolTok / bTotal) * 100}%`, background: '#8b5cf6' } }),
            h('div', { style: { width: `${(msgTok / bTotal) * 100}%`, background: '#45b58a' } }),
          ),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.system')), h('strong', null, formatTokens(sysTok))),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.tools')), h('strong', null, formatTokens(toolTok))),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.messages')), h('strong', null, formatTokens(msgTok))),
          h('div', { style: { borderTop: '1px solid var(--dsw-alias-border-l1)', margin: '8px 0 6px' } }),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.input')), h('strong', null, formatTokens(inputTok))),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.cacheRead')), h('strong', null, formatTokens(cacheReadTok))),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.cacheWrite')), h('strong', null, formatTokens(cacheWriteTok))),
          h('div', { className: 'opd-vial-row' }, h('span', null, t('vial.output')), h('strong', null, formatTokens(outputTok))),
          h('div', {
            style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', paddingTop: '6px', borderTop: '1px solid var(--dsw-alias-border-l1)', fontSize: '11px' },
          },
            h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, `${t('vial.total')} ${formatTokens(totalTok)}`),
            h('button', {
              type: 'button',
              style: {
                border: '1px solid var(--dsw-alias-border-l2)',
                borderRadius: '999px',
                padding: '1px 7px',
                background: 'var(--dsw-alias-bg-layer-2)',
                color: 'var(--dsw-alias-label-primary)',
                fontSize: '11px',
                cursor: 'pointer',
              },
              onClick: () => setHitMode(m => m === 'avg' ? 'latest' : 'avg'),
            }, hitMode === 'avg' ? `${t('vial.cacheHitAvg')} ${avgHit}%` : `${t('vial.cacheHitLatest')} ${latestHit}%`),
          ),
        ),
        document.body,
      )
      : null

    return h(React.Fragment, null,
      h('button', {
        ref: btnRef,
        type: 'button',
        className: 'opd-vial-btn',
        'data-opd-vial-mode': vialMode,
        'aria-expanded': open,
        onClick: toggle,
        onPointerEnter: () => physRef.current?.injectSlosh?.(0.9),
      },
        h('canvas', { ref: canvasRef, className: 'opd-vial-canvas', 'aria-hidden': true }),
        h('span', null, windowSize > 0 ? `${pct}%` : formatTokens(totalTok)),
      ),
      popover,
    )
  }
}
