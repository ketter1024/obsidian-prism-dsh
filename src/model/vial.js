import vialCore from '../vendor/vial-core.cjs'
import { emitOpdEvent } from '../core/bus.js'

const ReactDOM = require('react-dom')

const VIAL_CSS = `
.opd-vial-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  height: 26px;
  border-radius: 999px;
  corner-shape: round;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l2) 80%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 72%, transparent);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease;
}
.opd-vial-btn:hover {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary);
}
.opd-vial-canvas {
  display: block;
  width: 16px;
  height: 22px;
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

export function createContextVial(React) {
  const h = React.createElement

  return function ContextVial({ useProjection, controller, t }) {
    const scheme = React.useSyncExternalStore(controller.subscribe, () => controller.getColorScheme())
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
      canvas.width = 16 * dpr
      canvas.height = 22 * dpr
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)

      const draw = () => {
        if (phys?.step) phys.step(1 / 60)
        ctx2d.clearRect(0, 0, 16, 22)
        // Tube clip
        ctx2d.save()
        ctx2d.beginPath()
        ctx2d.roundRect(2.5, 2, 11, 18, 4.5)
        ctx2d.clip()
        // Background glass
        ctx2d.fillStyle = scheme === 'light' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)'
        ctx2d.fillRect(2.5, 2, 11, 18)
        // Sloshing liquid surface from 24-node shallow-water physics
        const color = pressureColor(ratio)
        const surfY = 20 - Math.max(0.1, ratio) * 16.5
        ctx2d.beginPath()
        ctx2d.moveTo(2, 22)
        const nodes = 12
        for (let i = 0; i <= nodes; i++) {
          const x = 2 + (i / nodes) * 12
          const nx = (i / nodes) * 2 - 1
          const wave = phys?.sampleWaveAt ? phys.sampleWaveAt(nx) * 0.25 : Math.sin(frames * 0.08 + i) * 0.5
          ctx2d.lineTo(x, surfY + wave)
        }
        ctx2d.lineTo(14, 22)
        ctx2d.closePath()
        ctx2d.fillStyle = color
        ctx2d.globalAlpha = 0.88
        ctx2d.fill()
        // Gloss highlight
        ctx2d.globalAlpha = 0.45
        ctx2d.fillStyle = '#FFFFFF'
        ctx2d.fillRect(4.5, 3, 1.5, 16)
        ctx2d.restore()
        // Outer rim
        ctx2d.strokeStyle = scheme === 'light' ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.28)'
        ctx2d.lineWidth = 1
        ctx2d.beginPath()
        ctx2d.roundRect(2.5, 2, 11, 18, 4.5)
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
      h('style', { 'data-opd-vial': '1' }, VIAL_CSS),
      h('button', {
        ref: btnRef,
        type: 'button',
        className: 'opd-vial-btn',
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
