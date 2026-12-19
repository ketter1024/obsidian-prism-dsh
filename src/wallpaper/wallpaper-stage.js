/**
 * Wallpaper Studio Backdrop (Ch7):
 * - 5 curated procedural worlds rendered via WebGL2 (with static Canvas 2D fallback)
 * - Local image/video wallpapers served from Host /api/obsidian-prism/wallpaper-media
 * - Live opacity, blur, dim, and conversation scrim (convOverlay) controls
 * - 0fps pause on document.hidden, prefers-reduced-motion, or batterySaver
 */

export const WORLD_PALETTES = {
  'obsidian-aurora': { a: [0.05, 0.06, 0.10], b: [0.14, 0.42, 0.92], c: [0.46, 0.24, 0.88] },
  'prism-caustics': { a: [0.04, 0.07, 0.12], b: [0.06, 0.72, 0.85], c: [0.58, 0.42, 0.96] },
  'porcelain-mist': { a: [0.90, 0.93, 0.97], b: [0.68, 0.78, 0.94], c: [0.84, 0.79, 0.96] },
  'deep-space': { a: [0.02, 0.03, 0.06], b: [0.12, 0.18, 0.42], c: [0.36, 0.16, 0.52] },
  'warm-ember': { a: [0.08, 0.06, 0.05], b: [0.78, 0.40, 0.14], c: [0.56, 0.22, 0.16] },
}

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`

const FRAG_SRC = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 outColor;
uniform float u_time;
uniform vec2 u_res;
uniform vec3 u_colA;
uniform vec3 u_colB;
uniform vec3 u_colC;
uniform float u_mode;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float t = u_time * 0.14;

  float n1 = noise(p * 2.4 + vec2(t, -t * 0.6));
  float n2 = noise(p * 4.2 + vec2(-t * 0.7, t * 0.8) + n1 * 1.4);
  float wave = 0.5 + 0.5 * sin(p.x * 3.1 + n2 * 4.0 + t * 1.8);
  float band = smoothstep(0.15, 0.85, wave * (1.0 - abs(p.y * 1.4)));

  vec3 col = mix(u_colA, u_colB, band * 0.65);
  col = mix(col, u_colC, n2 * 0.42 * smoothstep(-0.6, 0.7, p.y));

  if (u_mode > 0.5 && u_mode < 1.5) {
    float c = abs(sin((p.x * 4.0 + n1 * 3.2) + t * 2.0) * cos((p.y * 4.0 - n2 * 2.6) - t * 1.3));
    col += u_colB * pow(c, 5.0) * 0.55;
  } else if (u_mode > 2.5 && u_mode < 3.5) {
    vec2 cell = floor(uv * vec2(120.0 * aspect, 120.0));
    float s = hash(cell);
    if (s > 0.994) {
      float twinkle = 0.45 + 0.55 * sin(u_time * (1.5 + s * 4.0) + s * 99.0);
      col += vec3(0.85, 0.92, 1.0) * twinkle * 0.85;
    }
  }

  float grain = (hash(uv * u_res + fract(u_time)) - 0.5) * 0.015;
  outColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
}`

function modeIndex(world) {
  if (world === 'prism-caustics') return 1
  if (world === 'porcelain-mist') return 2
  if (world === 'deep-space') return 3
  if (world === 'warm-ember') return 4
  return 0
}

function isVideoId(id) {
  return /\.(mp4|webm)$/i.test(String(id || ''))
}

const WALLPAPER_CSS = `
.opd-wallpaper-host {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.opd-wallpaper-media, .opd-wallpaper-canvas {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.opd-wallpaper-dim {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
`

export function createWallpaperStage(React) {
  const h = React.createElement

  return function WallpaperStage({ controller }) {
    const mode = React.useSyncExternalStore(controller.subscribe, () => controller.get().wallpaperMode)
    const world = React.useSyncExternalStore(controller.subscribe, () => controller.get().wallpaperWorld)
    const mediaId = React.useSyncExternalStore(controller.subscribe, () => controller.get().wallpaperMediaId)
    const opacity = React.useSyncExternalStore(controller.subscribe, () => controller.get().wallpaperOpacity)
    const blur = React.useSyncExternalStore(controller.subscribe, () => controller.get().wallpaperBlur)
    const dim = React.useSyncExternalStore(controller.subscribe, () => controller.get().wallpaperDim)
    const convOverlay = React.useSyncExternalStore(controller.subscribe, () => controller.get().convOverlay)
    const batterySaver = React.useSyncExternalStore(controller.subscribe, () => controller.get().batterySaver)

    const canvasRef = React.useRef(null)
    const videoRef = React.useRef(null)

    // Conversation scrim style keeping chat text legible over busy wallpapers.
    React.useEffect(() => {
      if (typeof document === 'undefined' || !document.head) return undefined
      const attr = 'data-opd-wp-scrim'
      if (mode === 'off' || (mode === 'media' && !mediaId)) {
        document.head.querySelectorAll?.(`style[${attr}]`)?.forEach?.(n => n.remove())
        return undefined
      }
      let el = document.head.querySelector(`style[${attr}]`)
      if (!el) {
        el = document.createElement('style')
        el.setAttribute(attr, '1')
        document.head.appendChild(el)
      }
      const alpha = (convOverlay / 100).toFixed(2)
      el.textContent = `[data-conversation-region="chat"] { background: color-mix(in srgb, var(--dsw-alias-bg-base) ${Math.round(Number(alpha) * 100)}%, transparent) !important; }`
      return () => { el?.remove() }
    }, [mode, mediaId, convOverlay])

    // Procedural WebGL2 world renderer (with Canvas 2D fallback and 0fps pause).
    React.useEffect(() => {
      if (mode !== 'procedural') return undefined
      const canvas = canvasRef.current
      if (!canvas) return undefined

      const pal = WORLD_PALETTES[world] || WORLD_PALETTES['obsidian-aurora']
      const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
      const shouldAnimate = !reduced && !batterySaver

      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })
      if (!gl) {
        // Static Canvas 2D fallback
        const ctx2d = canvas.getContext('2d')
        if (!ctx2d) return undefined
        const drawFallback = () => {
          canvas.width = window.innerWidth
          canvas.height = window.innerHeight
          const g = ctx2d.createLinearGradient(0, 0, canvas.width, canvas.height)
          const toRgb = c => `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`
          g.addColorStop(0, toRgb(pal.a))
          g.addColorStop(0.55, toRgb(pal.b))
          g.addColorStop(1, toRgb(pal.c))
          ctx2d.fillStyle = g
          ctx2d.fillRect(0, 0, canvas.width, canvas.height)
        }
        drawFallback()
        window.addEventListener('resize', drawFallback)
        return () => window.removeEventListener('resize', drawFallback)
      }

      const compile = (type, src) => {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, src)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader)
          return null
        }
        return shader
      }

      const vs = compile(gl.VERTEX_SHADER, VERT_SRC)
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC)
      if (!vs || !fs) return undefined
      const prog = gl.createProgram()
      gl.attachShader(prog, vs)
      gl.attachShader(prog, fs)
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return undefined
      gl.useProgram(prog)

      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, 'a_pos')
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

      const uTime = gl.getUniformLocation(prog, 'u_time')
      const uRes = gl.getUniformLocation(prog, 'u_res')
      const uColA = gl.getUniformLocation(prog, 'u_colA')
      const uColB = gl.getUniformLocation(prog, 'u_colB')
      const uColC = gl.getUniformLocation(prog, 'u_colC')
      const uMode = gl.getUniformLocation(prog, 'u_mode')

      const resize = () => {
        const dpr = Math.min(1, window.devicePixelRatio || 1)
        canvas.width = Math.max(1, Math.round(window.innerWidth * 0.5 * dpr))
        canvas.height = Math.max(1, Math.round(window.innerHeight * 0.5 * dpr))
        gl.viewport(0, 0, canvas.width, canvas.height)
      }
      resize()

      const start = performance.now()
      let raf = 0
      const render = (now) => {
        const t = (now - start) / 1000
        gl.uniform1f(uTime, t)
        gl.uniform2f(uRes, canvas.width, canvas.height)
        gl.uniform3fv(uColA, pal.a)
        gl.uniform3fv(uColB, pal.b)
        gl.uniform3fv(uColC, pal.c)
        gl.uniform1f(uMode, modeIndex(world))
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        if (shouldAnimate && !document.hidden) {
          raf = window.requestAnimationFrame(render)
        }
      }
      render(start)

      const onVis = () => {
        if (!document.hidden && shouldAnimate && !raf) raf = window.requestAnimationFrame(render)
        else if (document.hidden && raf) { window.cancelAnimationFrame(raf); raf = 0 }
      }
      window.addEventListener('resize', resize)
      document.addEventListener('visibilitychange', onVis)
      return () => {
        if (raf) window.cancelAnimationFrame(raf)
        window.removeEventListener('resize', resize)
        document.removeEventListener('visibilitychange', onVis)
        gl.deleteBuffer(buf)
        gl.deleteProgram(prog)
        gl.deleteShader(vs)
        gl.deleteShader(fs)
        gl.getExtension?.('WEBGL_lose_context')?.loseContext?.()
      }
    }, [mode, world, batterySaver])

    // Auto-pause video wallpaper when tab is hidden or batterySaver enabled.
    React.useEffect(() => {
      const video = videoRef.current
      if (!video) return undefined
      const syncPlay = () => {
        if (document.hidden || batterySaver) video.pause?.()
        else video.play?.().catch?.(() => {})
      }
      syncPlay()
      document.addEventListener('visibilitychange', syncPlay)
      return () => document.removeEventListener('visibilitychange', syncPlay)
    }, [mode, mediaId, batterySaver])

    if (mode === 'off' || (mode === 'media' && !mediaId)) return null

    const mediaUrl = mode === 'media' && mediaId
      ? `/api/obsidian-prism/wallpaper-media?id=${encodeURIComponent(mediaId)}`
      : ''
    const filterStyle = blur > 0 ? { filter: `blur(${blur}px)` } : undefined

    return h('div', {
      className: 'opd-wallpaper-host',
      'data-opd-wallpaper': mode,
      'aria-hidden': 'true',
      style: { opacity: opacity / 100 },
    },
      h('style', { 'data-opd-wallpaper-style': '1' }, WALLPAPER_CSS),
      mode === 'procedural' && h('canvas', { ref: canvasRef, className: 'opd-wallpaper-canvas', style: filterStyle }),
      mode === 'media' && mediaUrl && (
        isVideoId(mediaId)
          ? h('video', { ref: videoRef, className: 'opd-wallpaper-media', src: mediaUrl, muted: true, loop: true, autoPlay: true, playsInline: true, style: filterStyle })
          : h('img', { className: 'opd-wallpaper-media', src: mediaUrl, alt: '', style: filterStyle })
      ),
      dim > 0 && h('div', { className: 'opd-wallpaper-dim', style: { background: `rgb(0 0 0 / ${(dim / 100).toFixed(2)})` } }),
    )
  }
}

export async function listHostWallpapers() {
  try {
    const res = await fetch('/api/obsidian-prism/wallpapers', { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data?.items) ? data.items : []
  } catch {
    return []
  }
}

export async function uploadHostWallpaper(file) {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  const res = await fetch('/api/obsidian-prism/wallpapers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, mime: file.type, dataBase64: btoa(binary) }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Upload failed')
  return data.item
}

export async function deleteHostWallpaper(id) {
  const res = await fetch('/api/obsidian-prism/wallpapers', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  return res.ok
}
