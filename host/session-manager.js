import { lstat, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'

const DELETE_PATH = '/api/obsidian-prism/session-manager/delete'
const STATE_PATH = '/api/obsidian-prism/session-manager/state'
const startedPurges = new Set()
let pendingWrites = Promise.resolve()

function resolveDshHome() {
  const configuredHome = process.env.DSH_HOME
  const home = configuredHome?.trim() ? configuredHome : join(homedir(), '.dsh')
  return home === '~' ? homedir()
    : home.startsWith('~/') || home.startsWith(`~${sep}`) ? join(homedir(), home.slice(2))
      : home
}

export function pendingFile() {
  return resolve(resolveDshHome(), 'obsidian-prism-dsh', 'pending-deletes.json')
}

function isSessionId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 200
    && value !== '.' && value !== '..' && !/[/\\\u0000-\u001f\u007f]/u.test(value)
}

async function readPending(path) {
  try {
    const data = JSON.parse(await readFile(path, 'utf8'))
    const ids = Array.isArray(data?.sessionIds) ? data.sessionIds : []
    return [...new Set(ids.filter(isSessionId))]
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return []
    throw error
  }
}

async function writePending(path, sessionIds) {
  const temporary = `${path}.${process.pid}.tmp`
  await mkdir(dirname(path), { recursive: true })
  await writeFile(temporary, JSON.stringify({ version: 1, sessionIds }, null, 2) + '\n', { mode: 0o600 })
  await rename(temporary, path)
}

function serializePending(operation) {
  const result = pendingWrites.then(operation)
  pendingWrites = result.catch(() => {})
  return result
}

function rememberPending(path, id) {
  return serializePending(async () => {
    const ids = await readPending(path)
    if (!ids.includes(id)) await writePending(path, [...ids, id])
  })
}

async function forgetPending(path, id) {
  const ids = await readPending(path)
  if (ids.includes(id)) await writePending(path, ids.filter(item => item !== id))
}

function isLive(ctx, id) {
  return ctx.get('sessions')?.get(id) !== undefined || ctx.get('agents')?.get(id) !== undefined
}

function json(status, body) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

async function forgetSession(ctx, id) {
  const registry = ctx.workspaceRegistry
  try {
    await registry.unarchiveSession(id)
    await registry.unpinSession(id)
  } catch (error) {
    ctx.logger?.warn?.('Obsidian Prism Session Manager could not clear workspace state for %s: %s', id, error)
  }
  ctx.emit('api-session/removed', id)
}

function jsonlLocation(location) {
  return location?.kind === 'jsonl' && typeof location.path === 'string'
    && isAbsolute(location.path) && /\.jsonl(?:\.zstd)?$/u.test(location.path)
}

/** Reject opt-in SQLite persistence before open(id, 'write') can trigger legacy JSONL migration. */
export function isUnsupportedPersistence(persistence) {
  const ctorName = persistence?.constructor?.name
  return ctorName === 'SqliteSessionPersistence' || typeof persistence?.compactStorage === 'function'
}

async function removeArtifacts(ctx, location) {
  if (!jsonlLocation(location)) return false
  const directory = dirname(location.path)
  const parent = dirname(directory)
  if (parent === directory || !(await lstat(directory)).isDirectory()) return false
  const entries = await readdir(directory, { withFileTypes: true })
  if (entries.some(entry => !entry.isFile()) || !(await lstat(location.path)).isFile()) return false

  const temporary = await mkdtemp(join(parent, '.opd-delete-'))
  try {
    await rename(directory, join(temporary, 'session'))
  } finally {
    await rm(temporary, { recursive: true, force: true }).catch(error => {
      ctx.logger?.warn?.('Obsidian Prism Session Manager could not clean up %s: %s', temporary, error)
    })
  }
  return true
}

async function removeStored(ctx, id) {
  const persistence = ctx.sessionPersistence
  if (isUnsupportedPersistence(persistence)) return 'unknown-location'
  const snapshot = await persistence.stat(id)
  if (snapshot === undefined) return 'missing'
  if (!jsonlLocation(snapshot.location)) return 'unknown-location'

  let handle
  try {
    handle = await persistence.open(id, 'write')
  } catch (error) {
    if (error.name === 'SessionAlreadyOwnedError') return 'session-busy'
    if (error.name === 'SessionPersistenceNotFoundError') return 'missing'
    throw error
  }
  try {
    const current = await persistence.stat(id)
    if (current === undefined) return 'missing'
    if (!await removeArtifacts(ctx, current.location)) return 'delete-failed'
  } finally {
    await handle.close()
  }
  return await persistence.stat(id) === undefined ? 'deleted' : 'delete-failed'
}

function wasRemoved(status) {
  return status === 'missing' || status === 'deleted'
}

async function deferRemoval(ctx, path, id) {
  await rememberPending(path, id)
  try {
    await ctx.workspaceRegistry.archiveSession(id, { stopActivity: true })
  } catch (error) {
    await serializePending(() => forgetPending(path, id))
    throw error
  }
  return json(200, { ok: true, deferred: true })
}

async function handleDelete(ctx, path, request) {
  let input
  try {
    input = await request.json()
  } catch {
    return json(400, { ok: false, code: 'bad-request' })
  }
  const id = input?.sessionId
  if (!isSessionId(id)) return json(400, { ok: false, code: 'bad-request' })

  try {
    const status = await serializePending(async () => {
      if (isLive(ctx, id)) return 'live'
      const result = await removeStored(ctx, id)
      if (wasRemoved(result)) await forgetPending(path, id)
      return result
    })
    if (status === 'live') return await deferRemoval(ctx, path, id)
    if (wasRemoved(status)) {
      await forgetSession(ctx, id)
      return json(200, { ok: true, deferred: false, ...(status === 'missing' && { missing: true }) })
    }
    return json(status === 'session-busy' ? 409 : 500, { ok: false, code: status })
  } catch (error) {
    ctx.logger?.error?.('Obsidian Prism Session Manager could not delete %s: %s', id, error)
    return json(500, { ok: false, code: 'delete-failed' })
  }
}

async function purgePending(ctx, path, signal) {
  for (const id of await readPending(path)) {
    if (signal.aborted) return
    try {
      const status = await serializePending(async () => {
        if (signal.aborted || isLive(ctx, id) || !(await readPending(path)).includes(id)) return
        if (!ctx.workspaceRegistry.archivedSessionIds.includes(id)) {
          await forgetPending(path, id)
          return
        }
        const result = await removeStored(ctx, id)
        if (wasRemoved(result)) await forgetPending(path, id)
        return result
      })
      if (wasRemoved(status)) await forgetSession(ctx, id)
      else if (status !== undefined) {
        ctx.logger?.warn?.('Obsidian Prism Session Manager will retry %s at next start: %s', id, status)
      }
    } catch (error) {
      ctx.logger?.error?.('Obsidian Prism Session Manager could not finish deleting %s: %s', id, error)
    }
  }
}

export function registerSessionManager(ctx) {
  const path = pendingFile()

  ctx.effect(() => ctx.connection.fetch.register({
    path: DELETE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleDelete(ctx, path, request),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: STATE_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => {
      try {
        return json(200, { pending: await readPending(path) })
      } catch (error) {
        ctx.logger?.error?.('Obsidian Prism Session Manager could not read pending deletions: %s', error)
        return json(500, { ok: false, code: 'state-failed' })
      }
    },
  }))
  ctx.on('workspace/session-unarchiving', ({ sessionId }) => (
    serializePending(() => forgetPending(path, sessionId))
  ))

  if (!startedPurges.has(path)) {
    startedPurges.add(path)
    ctx.effect(() => {
      const lifetime = new AbortController()
      void purgePending(ctx, path, lifetime.signal).catch(error => {
        ctx.logger?.error?.('Obsidian Prism Session Manager could not start pending purge: %s', error)
      })
      return () => lifetime.abort()
    })
  }
}
