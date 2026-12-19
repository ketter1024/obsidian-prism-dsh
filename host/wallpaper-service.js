import { randomBytes } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, extname, join, resolve, sep } from 'node:path'

const WALLPAPERS_PATH = '/api/obsidian-prism/wallpapers'
const MEDIA_PATH = '/api/obsidian-prism/wallpaper-media'
const CUSTOM_CSS_PATH = '/api/obsidian-prism/custom-css'

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024
const MAX_CSS_BYTES = 256 * 1024

const EXT_TO_META = {
  '.jpg': { mime: 'image/jpeg', kind: 'image' },
  '.jpeg': { mime: 'image/jpeg', kind: 'image' },
  '.png': { mime: 'image/png', kind: 'image' },
  '.webp': { mime: 'image/webp', kind: 'image' },
  '.gif': { mime: 'image/gif', kind: 'image' },
  '.avif': { mime: 'image/avif', kind: 'image' },
  '.mp4': { mime: 'video/mp4', kind: 'video' },
  '.webm': { mime: 'video/webm', kind: 'video' },
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
}

export function resolveStorageRoot() {
  const configuredHome = process.env.DSH_HOME
  const home = configuredHome?.trim() ? configuredHome : join(homedir(), '.dsh')
  const expanded = home === '~' ? homedir()
    : home.startsWith('~/') || home.startsWith(`~${sep}`) ? join(homedir(), home.slice(2))
      : home
  return resolve(expanded, 'obsidian-prism-dsh')
}

function wallpapersDir() {
  return join(resolveStorageRoot(), 'wallpapers')
}

function customCssPath() {
  return join(resolveStorageRoot(), 'custom.css')
}

function isSafeWallpaperId(id) {
  if (typeof id !== 'string' || !id || id.length > 120) return false
  if (id.includes('/') || id.includes('\\') || id.includes('..') || id.includes('\0')) return false
  if (basename(id) !== id) return false
  return Boolean(EXT_TO_META[extname(id).toLowerCase()])
}

function resolveSafeMediaPath(id) {
  if (!isSafeWallpaperId(id)) return null
  const dir = resolve(wallpapersDir())
  const target = resolve(dir, id)
  if (!target.startsWith(dir + sep)) return null
  return target
}

function json(status, body) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

async function atomicWrite(targetPath, data) {
  const dir = resolve(targetPath, '..')
  await mkdir(dir, { recursive: true })
  const tmp = `${targetPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await writeFile(tmp, data, { mode: 0o600 })
  await rename(tmp, targetPath)
}

export async function handleListWallpapers() {
  const dir = wallpapersDir()
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    const items = []
    for (const entry of entries) {
      if (!entry.isFile() || !isSafeWallpaperId(entry.name)) continue
      const meta = EXT_TO_META[extname(entry.name).toLowerCase()]
      const info = await stat(join(dir, entry.name)).catch(() => null)
      if (!info) continue
      items.push({
        id: entry.name,
        name: entry.name,
        mime: meta.mime,
        kind: meta.kind,
        size: info.size,
        url: `${MEDIA_PATH}?id=${encodeURIComponent(entry.name)}`,
      })
    }
    items.sort((a, b) => b.name.localeCompare(a.name))
    return json(200, { ok: true, items })
  } catch (error) {
    if (error.code === 'ENOENT') return json(200, { ok: true, items: [] })
    return json(500, { ok: false, error: 'Failed to list wallpapers' })
  }
}

export async function handleUploadWallpaper(request) {
  let payload
  try {
    payload = await request.json()
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON body' })
  }
  const rawName = String(payload?.name || '')
  const rawMime = String(payload?.mime || '').toLowerCase().trim()
  const extFromName = extname(rawName).toLowerCase()
  const ext = EXT_TO_META[extFromName] ? extFromName : (MIME_TO_EXT[rawMime] || '')
  if (!ext || !EXT_TO_META[ext]) {
    return json(400, { ok: false, error: 'Unsupported file type' })
  }
  const b64 = String(payload?.dataBase64 || '').replace(/^data:[^;]+;base64,/i, '')
  if (!b64) return json(400, { ok: false, error: 'Empty file data' })

  const buf = Buffer.from(b64, 'base64')
  if (buf.length === 0) return json(400, { ok: false, error: 'Decoded file is empty' })
  if (buf.length > MAX_UPLOAD_BYTES) return json(413, { ok: false, error: 'File exceeds 30MB limit' })

  const id = `wp-${Date.now()}-${randomBytes(4).toString('hex')}${ext}`
  const target = resolveSafeMediaPath(id)
  if (!target) return json(400, { ok: false, error: 'Invalid target path' })

  await atomicWrite(target, buf)
  const meta = EXT_TO_META[ext]
  return json(200, {
    ok: true,
    item: {
      id,
      name: basename(rawName) || id,
      mime: meta.mime,
      kind: meta.kind,
      size: buf.length,
      url: `${MEDIA_PATH}?id=${encodeURIComponent(id)}`,
    },
  })
}

export async function handleDeleteWallpaper(request) {
  let payload
  try {
    payload = await request.json()
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON body' })
  }
  const target = resolveSafeMediaPath(payload?.id)
  if (!target) return json(400, { ok: false, error: 'Invalid wallpaper id' })
  await rm(target, { force: true })
  return json(200, { ok: true, id: payload.id })
}

export async function handleWallpaperMedia(request) {
  const url = new URL(request.url, 'http://localhost')
  const id = url.searchParams.get('id') || ''
  const target = resolveSafeMediaPath(id)
  if (!target) return new Response('Invalid wallpaper id', { status: 400 })

  let data
  try {
    data = await readFile(target)
  } catch (error) {
    if (error.code === 'ENOENT') return new Response('Not found', { status: 404 })
    return new Response('Read error', { status: 500 })
  }

  const meta = EXT_TO_META[extname(id).toLowerCase()]
  const total = data.length
  const rangeHeader = request.headers.get('range')

  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/i)
    if (!match) return new Response('Range Not Satisfiable', { status: 416, headers: { 'Content-Range': `bytes */${total}` } })
    const start = match[1] ? Number(match[1]) : 0
    const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1
    if (!Number.isInteger(start) || !Number.isInteger(end) || start > end || start >= total) {
      return new Response('Range Not Satisfiable', { status: 416, headers: { 'Content-Range': `bytes */${total}` } })
    }
    const slice = data.subarray(start, end + 1)
    return new Response(slice, {
      status: 206,
      headers: {
        'Content-Type': meta.mime,
        'Content-Length': String(slice.length),
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }

  return new Response(data, {
    status: 200,
    headers: {
      'Content-Type': meta.mime,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

export async function handleGetCustomCss() {
  try {
    const css = await readFile(customCssPath(), 'utf8')
    return json(200, { ok: true, css })
  } catch (error) {
    if (error.code === 'ENOENT') return json(200, { ok: true, css: '' })
    return json(500, { ok: false, error: 'Failed to read custom.css' })
  }
}

export async function handleSaveCustomCss(request) {
  let payload
  try {
    payload = await request.json()
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON body' })
  }
  const css = typeof payload?.css === 'string' ? payload.css : ''
  if (Buffer.byteLength(css, 'utf8') > MAX_CSS_BYTES) {
    return json(413, { ok: false, error: 'custom.css exceeds 256KB limit' })
  }
  await atomicWrite(customCssPath(), css)
  return json(200, { ok: true, bytes: Buffer.byteLength(css, 'utf8') })
}

export function registerWallpaperService(ctx) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: WALLPAPERS_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: () => handleListWallpapers(),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: WALLPAPERS_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleUploadWallpaper(request),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: WALLPAPERS_PATH,
    methods: ['DELETE'],
    requestBody: 'buffered',
    fetch: request => handleDeleteWallpaper(request),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: MEDIA_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handleWallpaperMedia(request),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: CUSTOM_CSS_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: () => handleGetCustomCss(),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: CUSTOM_CSS_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleSaveCustomCss(request),
  }))
}
