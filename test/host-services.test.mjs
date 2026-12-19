import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  isLocalHostname,
  validateTargetUrl,
  resolveChatCompletionsUrl,
} from '../host/translate-service.js'
import {
  handleListWallpapers,
  handleUploadWallpaper,
  handleDeleteWallpaper,
  handleWallpaperMedia,
  handleGetCustomCss,
  handleSaveCustomCss,
} from '../host/wallpaper-service.js'
import {
  isUnsupportedPersistence,
  registerSessionManager,
} from '../host/session-manager.js'

test('translate-service blocks SSRF metadata hosts and unsafe ports while keeping custom relay URLs', () => {
  assert.equal(validateTargetUrl('http://169.254.169.254/latest/meta-data').ok, false)
  assert.equal(validateTargetUrl('http://100.100.100.200/latest').ok, false)
  assert.equal(validateTargetUrl('http://metadata.google.internal/v1').ok, false)
  assert.equal(validateTargetUrl('http://127.0.0.1:22/v1').ok, false)
  assert.equal(validateTargetUrl('file:///etc/passwd').ok, false)
  assert.equal(validateTargetUrl('http://user:pass@api.example.com/v1').ok, false)

  assert.equal(validateTargetUrl('http://127.0.0.1:11434/v1').ok, true)
  assert.equal(isLocalHostname('127.0.0.1'), true)
  assert.equal(isLocalHostname('localhost'), true)
  assert.equal(isLocalHostname('api.openai.com'), false)

  // Preserve custom relay path without forcing /v1
  assert.equal(
    resolveChatCompletionsUrl('https://relay.example.com/custom-api'),
    'https://relay.example.com/custom-api/chat/completions',
  )
  assert.equal(
    resolveChatCompletionsUrl('https://relay.example.com/v1/chat/completions'),
    'https://relay.example.com/v1/chat/completions',
  )
})

test('wallpaper-service enforces allowlist, blocks traversal, streams 206 Range, and saves custom.css', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'opd-wp-test-'))
  const oldHome = process.env.DSH_HOME
  process.env.DSH_HOME = tmp
  try {
    // Reject unsupported extension
    const bad = await handleUploadWallpaper(new Request('http://local/api', {
      method: 'POST',
      body: JSON.stringify({ name: 'evil.html', mime: 'text/html', dataBase64: Buffer.from('<script>').toString('base64') }),
    }))
    assert.equal(bad.status, 400)

    // Upload valid webm video payload
    const bytes = Buffer.from('0123456789ABCDEFGH')
    const up = await handleUploadWallpaper(new Request('http://local/api', {
      method: 'POST',
      body: JSON.stringify({ name: 'clip.webm', mime: 'video/webm', dataBase64: bytes.toString('base64') }),
    }))
    assert.equal(up.status, 200)
    const { item } = await up.json()
    assert.equal(item.kind, 'video')

    // List
    const listRes = await handleListWallpapers()
    const listData = await listRes.json()
    assert.equal(listData.items.length, 1)

    // 206 Range streaming
    const rangeRes = await handleWallpaperMedia(new Request(`http://local/api/obsidian-prism/wallpaper-media?id=${encodeURIComponent(item.id)}`, {
      headers: { Range: 'bytes=2-7' },
    }))
    assert.equal(rangeRes.status, 206)
    assert.equal(rangeRes.headers.get('Content-Range'), `bytes 2-7/${bytes.length}`)
    assert.equal(await rangeRes.text(), '234567')

    // Block path traversal
    const trav = await handleWallpaperMedia(new Request('http://local/api/obsidian-prism/wallpaper-media?id=..%2F..%2Fsecret.png'))
    assert.equal(trav.status, 400)

    // Delete
    const del = await handleDeleteWallpaper(new Request('http://local/api', {
      method: 'DELETE',
      body: JSON.stringify({ id: item.id }),
    }))
    assert.equal(del.status, 200)

    // Custom CSS roundtrip
    const saveCss = await handleSaveCustomCss(new Request('http://local/api', {
      method: 'POST',
      body: JSON.stringify({ css: 'body { --test: 1; }' }),
    }))
    assert.equal(saveCss.status, 200)
    const gotCss = await (await handleGetCustomCss()).json()
    assert.equal(gotCss.css, 'body { --test: 1; }')
  } finally {
    if (oldHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = oldHome
    await rm(tmp, { recursive: true, force: true })
  }
})

test('session-manager rejects SQLite persistence and handles cold delete + live deferred delete', async () => {
  assert.equal(isUnsupportedPersistence({ constructor: { name: 'SqliteSessionPersistence' } }), true)
  assert.equal(isUnsupportedPersistence({ compactStorage() {} }), true)
  assert.equal(isUnsupportedPersistence({ constructor: { name: 'JsonlSessionPersistence' } }), false)

  const tmp = await mkdtemp(join(tmpdir(), 'opd-sm-test-'))
  const oldHome = process.env.DSH_HOME
  process.env.DSH_HOME = tmp
  try {
    const routes = new Map()
    const events = new Map()
    const sessionDir = join(tmp, 'sessions', 'cold-1')
    await mkdir(sessionDir, { recursive: true })
    const logPath = join(sessionDir, 'log.jsonl')
    await writeFile(logPath, '{}\n')

    const archived = []
    const liveIds = new Set(['live-1'])
    const mockCtx = {
      connection: {
        fetch: {
          register(spec) {
            routes.set(`${spec.methods[0]} ${spec.path}`, spec.fetch)
            return () => routes.delete(`${spec.methods[0]} ${spec.path}`)
          },
        },
      },
      sessionPersistence: {
        constructor: { name: 'JsonlSessionPersistence' },
        async stat(id) {
          if (id === 'cold-1') {
            try {
              await readFile(logPath)
              return { location: { kind: 'jsonl', path: logPath } }
            } catch {
              return undefined
            }
          }
          return undefined
        },
        async open() { return { async close() {} } },
      },
      workspaceRegistry: {
        archivedSessionIds: archived,
        async archiveSession(id) { if (!archived.includes(id)) archived.push(id) },
        async unarchiveSession(id) { const i = archived.indexOf(id); if (i >= 0) archived.splice(i, 1) },
        async unpinSession() {},
      },
      sessions: { get: (id) => liveIds.has(id) ? {} : undefined },
      agents: { get: () => undefined },
      get(name) { return this[name] },
      emit() {},
      on(ev, fn) { events.set(ev, fn) },
      effect(fn) { return fn() },
      logger: { warn() {}, error() {} },
    }

    registerSessionManager(mockCtx)
    const delRoute = routes.get('POST /api/obsidian-prism/session-manager/delete')
    const stateRoute = routes.get('GET /api/obsidian-prism/session-manager/state')
    assert.ok(delRoute && stateRoute)

    // Cold delete removes session immediately
    const coldRes = await (await delRoute(new Request('http://local/api', {
      method: 'POST',
      body: JSON.stringify({ sessionId: 'cold-1' }),
    }))).json()
    assert.deepEqual(coldRes, { ok: true, deferred: false })

    // Live delete defers and archives
    const liveRes = await (await delRoute(new Request('http://local/api', {
      method: 'POST',
      body: JSON.stringify({ sessionId: 'live-1' }),
    }))).json()
    assert.deepEqual(liveRes, { ok: true, deferred: true })
    assert.ok(archived.includes('live-1'))

    const pending1 = await (await stateRoute()).json()
    assert.deepEqual(pending1.pending, ['live-1'])

    // Unarchive cancels pending deletion
    await events.get('workspace/session-unarchiving')({ sessionId: 'live-1' })
    const pending2 = await (await stateRoute()).json()
    assert.deepEqual(pending2.pending, [])
  } finally {
    if (oldHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = oldHome
    await rm(tmp, { recursive: true, force: true })
  }
})
