/**
 * Winter Snowfall, Composer Roof Snowdrift & Typing Snow-Shedding FX for DSH.
 * Inspired by Antigravity Holiday Snow + Obsidian Prism holiday-snow-enhancer.js.
 * Lightweight single-canvas renderer; auto-pauses during resize, hidden tab, or batterySaver.
 */

const SNOW_CSS = `
.opd-snow-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 18;
  display: block;
}
[data-conversation-region="chat"]:is([data-content-phase="active"],[data-content-phase="settling"]) .opd-snow-canvas {
  right: var(--dsh-chat-end-inset, 0px);
  width: calc(100% - var(--dsh-chat-end-inset, 0px));
}
`

const MAX_FLAKES = 46
const MAX_PUFFS = 36

function makeFlake(w, h, randomY) {
  const r = 1.1 + Math.random() * 2.1
  return {
    x: Math.random() * Math.max(1, w),
    y: randomY ? Math.random() * Math.max(1, h) : -r * 2 - Math.random() * 24,
    r,
    vy: 18 + Math.random() * 26 + r * 4,
    vx: (Math.random() - 0.5) * 14,
    phase: Math.random() * Math.PI * 2,
    freq: 0.7 + Math.random() * 1.1,
    alpha: 0.35 + Math.random() * 0.5,
  }
}

export function createHolidaySnow(React) {
  const h = React.createElement

  return function HolidaySnow({ enabled, scheme }) {
    const canvasRef = React.useRef(null)

    React.useEffect(() => {
      if (!enabled || typeof window === 'undefined') return undefined
      const canvas = canvasRef.current
      if (!canvas) return undefined
      const ctx = canvas.getContext('2d')
      if (!ctx) return undefined

      const chatEl = canvas.closest('[data-conversation-region="chat"]')
      if (chatEl?.getAttribute('data-conversation-variant') === 'embedded' || canvas.closest('[data-better-sidechat-phase]')) return undefined

      const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      let disposed = false
      let raf = 0
      let resizeTimer = 0
      let width = 0
      let height = 0
      let dpr = 1
      let lastNow = performance.now()
      let lastTypeAt = 0
      const flakes = []
      const puffs = []

      const resize = () => {
        if (disposed || !canvas.isConnected) return
        const rect = canvas.getBoundingClientRect()
        if (rect.width < 10 || rect.height < 10) return
        dpr = Math.min(1.5, window.devicePixelRatio || 1)
        width = Math.round(rect.width)
        height = Math.round(rect.height)
        canvas.width = Math.max(1, Math.round(width * dpr))
        canvas.height = Math.max(1, Math.round(height * dpr))
        if (flakes.length === 0) {
          const count = reducedMotion ? 18 : MAX_FLAKES
          for (let i = 0; i < count; i++) flakes.push(makeFlake(width, height, true))
        }
      }

      const spawnPuffs = (x, y, count = 5) => {
        for (let i = 0; i < count; i++) {
          if (puffs.length >= MAX_PUFFS) puffs.shift()
          puffs.push({
            x: x + (Math.random() - 0.5) * 44,
            y: y + (Math.random() - 0.5) * 4,
            vx: (Math.random() - 0.5) * 28,
            vy: -10 - Math.random() * 18,
            r: 1.5 + Math.random() * 2.4,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.45,
          })
        }
      }

      const drawSnowRidge = (cardRect, canvasRect) => {
        const left = cardRect.left - canvasRect.left + 14
        const right = cardRect.right - canvasRect.left - 14
        const top = cardRect.top - canvasRect.top
        const span = right - left
        if (span < 80 || top < 0 || top > height) return

        // Organic layered snowdrift perched along the composer card top edge
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(left, top + 1)
        const steps = 28
        for (let i = 0; i <= steps; i++) {
          const u = i / steps
          const x = left + u * span
          const edge = Math.sin(u * Math.PI)
          const mound = (
            Math.sin(u * Math.PI * 3.2 + 0.4) * 0.35 +
            Math.sin(u * Math.PI * 7.5 + 1.8) * 0.22 +
            0.78
          ) * edge
          const hPx = Math.max(0, mound * 7.2)
          ctx.lineTo(x, top + 1 - hPx)
        }
        ctx.lineTo(right, top + 1)
        ctx.closePath()

        const grad = ctx.createLinearGradient(0, top - 8, 0, top + 2)
        if (scheme === 'light') {
          grad.addColorStop(0, 'rgba(241, 246, 255, 0.96)')
          grad.addColorStop(1, 'rgba(210, 224, 244, 0.85)')
        } else {
          grad.addColorStop(0, 'rgba(240, 247, 255, 0.92)')
          grad.addColorStop(0.65, 'rgba(212, 228, 248, 0.82)')
          grad.addColorStop(1, 'rgba(176, 198, 230, 0.55)')
        }
        ctx.fillStyle = grad
        ctx.fill()

        // Subtle crisp frost glint on the snow ridge crest
        ctx.strokeStyle = scheme === 'light' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.48)'
        ctx.lineWidth = 0.8
        ctx.stroke()
        ctx.restore()
      }

      const draw = (now) => {
        raf = 0
        if (disposed) return
        if (document.hidden || document.documentElement?.getAttribute('data-opd-resizing') === '1') {
          lastNow = now
          raf = window.requestAnimationFrame(draw)
          return
        }
        const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000))
        lastNow = now

        if (width <= 0 || height <= 0) {
          resize()
        }
        if (width > 0 && height > 0) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.clearRect(0, 0, width, height)

          const card = chatEl?.querySelector('[data-composer-card]')
          const canvasRect = canvas.getBoundingClientRect()
          const cardRect = card ? card.getBoundingClientRect() : null

          if (cardRect && cardRect.width > 120 && cardRect.height > 24) {
            drawSnowRidge(cardRect, canvasRect)
          }

          const flakeColor = scheme === 'light' ? '148, 178, 224' : '232, 242, 255'
          for (const f of flakes) {
            if (!reducedMotion) {
              f.phase += dt * f.freq
              f.x += (f.vx + Math.sin(f.phase) * 14) * dt
              f.y += f.vy * dt
              if (f.y > height + 6) {
                Object.assign(f, makeFlake(width, height, false))
              } else if (f.x < -8) {
                f.x = width + 6
              } else if (f.x > width + 8) {
                f.x = -6
              }
            }
            ctx.beginPath()
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
            ctx.fillStyle = `rgba(${flakeColor}, ${f.alpha.toFixed(2)})`
            ctx.fill()
          }

          for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i]
            p.life += dt
            if (p.life >= p.maxLife) {
              puffs.splice(i, 1)
              continue
            }
            p.vy += 42 * dt
            p.x += p.vx * dt
            p.y += p.vy * dt
            const a = (1 - p.life / p.maxLife) * 0.65
            ctx.beginPath()
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
            ctx.fillStyle = `rgba(${flakeColor}, ${a.toFixed(2)})`
            ctx.fill()
          }
        }

        if (!reducedMotion) {
          raf = window.requestAnimationFrame(draw)
        }
      }

      const onInput = (event) => {
        if (reducedMotion || disposed) return
        const target = event.target
        if (!(target instanceof Element) || !target.closest('[data-composer-card]')) return
        const now = performance.now()
        if (now - lastTypeAt < 110) return
        lastTypeAt = now
        const card = chatEl?.querySelector('[data-composer-card]')
        if (!card) return
        const cr = card.getBoundingClientRect()
        const cvr = canvas.getBoundingClientRect()
        const x = (cr.left - cvr.left) + cr.width * (0.15 + Math.random() * 0.7)
        const y = cr.top - cvr.top - 2
        spawnPuffs(x, y, 4)
      }

      const onResize = () => {
        if (resizeTimer) window.clearTimeout(resizeTimer)
        resizeTimer = window.setTimeout(() => {
          resizeTimer = 0
          resize()
          if (reducedMotion) draw(performance.now())
        }, 160)
      }

      const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null
      if (chatEl) ro?.observe(chatEl)
      chatEl?.addEventListener('input', onInput, true)
      window.addEventListener('resize', onResize, { passive: true })

      resize()
      raf = window.requestAnimationFrame(draw)

      return () => {
        disposed = true
        if (raf) window.cancelAnimationFrame(raf)
        if (resizeTimer) window.clearTimeout(resizeTimer)
        ro?.disconnect()
        chatEl?.removeEventListener('input', onInput, true)
        window.removeEventListener('resize', onResize)
      }
    }, [enabled, scheme])

    if (!enabled) return null
    return h(
      React.Fragment,
      null,
      h('style', { 'data-opd-snow': '1' }, SNOW_CSS),
      h('canvas', { ref: canvasRef, className: 'opd-snow-canvas', 'aria-hidden': true }),
    )
  }
}
