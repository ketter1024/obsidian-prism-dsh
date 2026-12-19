import en from '../../locale/en.json'
import zh from '../../locale/zh.json'
import { SESSION_MANAGER_CSS } from './session-manager/styles.js'

const React = require('react')
const { createElement: h, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = React

const NS = 'opd-session-manager'
const OVERLAY = 'shell.overlay'
const API = '/api/obsidian-prism/session-manager'
const DICTIONARIES = { zh: zh.sessionManager, en: en.sessionManager }

function createStore() {
  let snapshot = { dialog: null, pending: new Set() }
  const listeners = new Set()
  return {
    get: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(patch) {
      snapshot = { ...snapshot, ...patch }
      for (const listener of listeners) listener()
    },
  }
}

function TrashIcon({ size }) {
  return h('svg', {
    viewBox: '0 0 16 16', width: size, height: size, 'aria-hidden': true,
    fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
    strokeLinecap: 'round', strokeLinejoin: 'round',
  }, h('path', { d: 'M2.5 4h11M6 4V2.8a.8.8 0 0 1 .8-.8h2.4a.8.8 0 0 1 .8.8V4M4 4l.6 8.4c.06.9.8 1.6 1.7 1.6h3.4c.9 0 1.64-.7 1.7-1.6L12 4M6.6 7v4m2.8-4v4' }))
}

function ArchiveIcon({ size }) {
  return h('svg', {
    viewBox: '0 0 16 16', width: size, height: size, 'aria-hidden': true,
    fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
    strokeLinecap: 'round', strokeLinejoin: 'round',
  }, h('path', { d: 'M2 3.2A1.2 1.2 0 0 1 3.2 2h9.6A1.2 1.2 0 0 1 14 3.2v1.6A1.2 1.2 0 0 1 12.8 6H3.2A1.2 1.2 0 0 1 2 4.8V3.2ZM3.2 6v6.5A1.5 1.5 0 0 0 4.7 14h6.6a1.5 1.5 0 0 0 1.5-1.5V6M6.3 9h3.4' }))
}

function relativeTime(t, updatedAt) {
  if (!Number.isFinite(updatedAt)) return ''
  const elapsed = Math.max(0, Date.now() - updatedAt)
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (elapsed < minute) return t('time.now')
  if (elapsed < hour) return t('time.minutes', { n: Math.floor(elapsed / minute) })
  if (elapsed < day) return t('time.hours', { n: Math.floor(elapsed / hour) })
  if (elapsed < 7 * day) return t('time.days', { n: Math.floor(elapsed / day) })
  const date = new Date(updatedAt)
  return t('time.date', { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() })
}

function failureText(t, outcome) {
  const key = `error.${outcome.code}`
  const message = t(key)
  return message === key ? t('error.unknown') : message
}

async function requestDeletion(sessionId, lifetime) {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), 20_000)
  try {
    const response = await fetch(`${API}/delete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sessionId }),
      signal: AbortSignal.any([lifetime, timeout.signal]),
    })
    const body = await response.json().catch(() => null)
    if (response.ok && body?.ok === true) return { ok: true, deferred: body.deferred === true }
    if (response.status === 403) return { ok: false, code: 'forbidden' }
    return { ok: false, code: body?.code ?? 'unknown' }
  } catch {
    return { ok: false, code: timeout.signal.aborted ? 'timeout' : 'unknown' }
  } finally {
    clearTimeout(timer)
  }
}

function Action({ danger, children, ...props }) {
  return h('button', {
    ...props, type: 'button',
    className: danger ? 'opd-session-button opd-session-button-danger' : 'opd-session-button',
  }, children)
}

function DeleteMenuItem({ sessionId, displayTitle, useMenuOpenState, store, t }) {
  const [, closeMenu] = useMenuOpenState()
  return h('button', {
    type: 'button',
    role: 'menuitem',
    className: 'opd-session-menu-item',
    onClick(event) {
      event.preventDefault()
      event.stopPropagation()
      closeMenu(false)
      store.set({ dialog: { sessionId, title: displayTitle } })
    },
  }, h(TrashIcon, { size: 14 }), t('menu.delete'))
}

function DeleteDialog({ request, deleteSession, lifetime, close, t }) {
  const titleId = useId()
  const bodyId = useId()
  const dialogRef = useRef(null)
  const doneRef = useRef(null)
  const [phase, setPhase] = useState('confirm')
  const [error, setError] = useState(null)
  const busy = phase === 'busy'
  const deferred = phase === 'deferred'
  const title = request.title?.trim() || t('archived.untitled')

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  useLayoutEffect(() => {
    if (busy) dialogRef.current.focus()
    if (deferred) doneRef.current.focus()
  }, [busy, deferred])

  async function confirm() {
    setPhase('busy')
    setError(null)
    const result = await deleteSession(request.sessionId)
    if (lifetime.aborted) return
    if (!result.ok) {
      setPhase('confirm')
      setError(failureText(t, result))
    } else if (result.deferred) {
      setPhase('deferred')
    } else {
      close()
    }
  }

  return h('dialog', {
    className: 'opd-session-dialog',
    ref: dialogRef,
    'aria-labelledby': titleId,
    'aria-describedby': bodyId,
    'aria-busy': busy || undefined,
    onCancel(event) {
      event.preventDefault()
      if (!busy) close()
    },
    onClick(event) {
      if (!busy && event.target === event.currentTarget) close()
    },
  },
  h('div', { className: 'opd-session-dialog-content' },
    h('h2', { id: titleId }, t(deferred ? 'dialog.deferredTitle' : 'dialog.title')),
    h('p', { id: bodyId }, t(deferred ? 'dialog.deferredBody' : 'dialog.body', { title })),
    error && h('p', { className: 'opd-session-error', role: 'alert' }, error),
    h('div', { className: 'opd-session-dialog-actions' }, deferred
      ? h('button', { type: 'button', ref: doneRef, className: 'opd-session-button', onClick: close }, t('dialog.close'))
      : h(React.Fragment, null,
        h(Action, { autoFocus: true, disabled: busy, onClick: close }, t('dialog.cancel')),
        h(Action, { danger: true, disabled: busy, onClick: confirm }, t(busy ? 'dialog.deleting' : 'dialog.delete')),
      )),
  ))
}

function DialogSeat({ store, ...props }) {
  const request = useSyncExternalStore(store.subscribe, () => store.get().dialog)
  return request && h(DeleteDialog, {
    ...props, key: request.sessionId, request, close: () => store.set({ dialog: null }),
  })
}

function usePending({ store, sessionId }) {
  return useSyncExternalStore(store.subscribe, () => store.get().pending.has(sessionId))
}

function PendingBadge(props) {
  if (!usePending(props)) return null
  const label = props.t('archived.pending')
  return h('span', { className: 'opd-session-badge', role: 'img', title: label, 'aria-label': label },
    h(TrashIcon, { size: 12 }))
}

function PendingHover(props) {
  return usePending(props) ? h('div', { className: 'opd-session-note' }, props.t('archived.pending')) : null
}

function ArchivedRow({ row, busy, pending, confirming, onConfirm, onCancel, onDelete, onUnarchive, t }) {
  return h('li', { className: 'opd-session-row' },
    h('div', { className: 'opd-session-row-main' },
      h('span', { className: 'opd-session-title', title: row.title }, row.title),
      h('span', { className: 'opd-session-meta' },
        [row.workspace, relativeTime(t, row.updatedAt)].filter(Boolean).join(' · ')),
      pending && h('span', { className: 'opd-session-pending' }, t('archived.pending')),
    ),
    h('div', {
      className: 'opd-session-row-actions',
      role: 'group',
      'aria-label': row.title,
      onKeyDown(event) {
        if (!confirming || busy || event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        onCancel()
      },
    }, pending
      ? h(Action, { disabled: busy, onClick: onUnarchive }, t('archived.cancelDeletion'))
      : confirming
        ? h(React.Fragment, null,
          h('span', { className: 'opd-session-confirm' }, t('archived.confirm')),
          h(Action, { key: 'cancel', autoFocus: true, disabled: busy, onClick: onCancel }, t('dialog.cancel')),
          h(Action, { key: 'confirm', danger: true, disabled: busy, onClick: onDelete },
            t(busy ? 'dialog.deleting' : 'dialog.delete')),
        )
        : h(React.Fragment, null,
          h(Action, { key: 'restore', disabled: busy, onClick: onUnarchive }, t('archived.unarchive')),
          h(Action, { key: 'delete', danger: true, disabled: busy, onClick: onConfirm }, t('dialog.delete')),
        )),
  )
}

function ArchivedPage({ useSessions, useWorkspaces, store, lifetime, loadPending, deleteSession, unarchive, t }) {
  const sessions = useSessions(snapshot => snapshot.byId)
  const workspaces = useWorkspaces(snapshot => snapshot)
  const pending = useSyncExternalStore(store.subscribe, () => store.get().pending)
  const [confirmingId, setConfirmingId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => { void loadPending() }, [loadPending])

  const rows = useMemo(() => {
    const workspaceBySession = new Map()
    for (const workspace of workspaces.items) {
      for (const id of workspace.sessionIds) workspaceBySession.set(id, workspace.title)
    }
    const rows = []
    for (const id of workspaces.archivedSessionIds) {
      const session = sessions[id]
      if (!session) continue
      rows.push({
        id,
        title: session.displayTitle?.trim() || session.title?.trim() || t('archived.untitled'),
        updatedAt: session.updatedAt,
        workspace: workspaceBySession.get(id),
      })
    }
    return rows.sort((left, right) => right.updatedAt - left.updatedAt)
  }, [sessions, workspaces, t])

  async function restore(id) {
    setBusy(true)
    setError(null)
    try {
      await unarchive(id)
    } catch {
      if (!lifetime.aborted) setError(t('archived.unarchiveFailed'))
    } finally {
      if (!lifetime.aborted) {
        setBusy(false)
        setConfirmingId(null)
      }
    }
  }

  async function remove(id) {
    setBusy(true)
    setError(null)
    const result = await deleteSession(id)
    if (lifetime.aborted) return
    setBusy(false)
    setConfirmingId(null)
    if (!result.ok) setError(failureText(t, result))
  }

  return h('section', { className: 'opd-session-page', 'aria-label': t('archived.title') },
    h('h2', null, t('archived.title')),
    h('p', null, t('archived.intro')),
    error && h('p', { className: 'opd-session-error', role: 'alert' }, error),
    rows.length === 0
      ? h('p', null, t('archived.empty'))
      : h('ul', { className: 'opd-session-list' }, rows.map(row => h(ArchivedRow, {
        key: row.id, row, busy, pending: pending.has(row.id), confirming: confirmingId === row.id, t,
        onConfirm: () => setConfirmingId(row.id),
        onCancel: () => setConfirmingId(null),
        onDelete: () => remove(row.id),
        onUnarchive: () => restore(row.id),
      }))),
  )
}

function mount(ctx) {
  const disposers = []
  const aborter = new AbortController()
  const lifetime = aborter.signal
  const store = createStore()
  let pendingRevision = 0

  async function loadPending() {
    const revision = ++pendingRevision
    try {
      const response = await fetch(`${API}/state`, { headers: { accept: 'application/json' }, signal: lifetime })
      if (!response.ok) return
      const { pending } = await response.json()
      if (!lifetime.aborted && revision === pendingRevision && Array.isArray(pending)) {
        store.set({ pending: new Set(pending) })
      }
    } catch {
      // A request failure leaves the last known state available.
    }
  }

  async function deleteSession(id) {
    const result = await requestDeletion(id, lifetime)
    if (!result.ok || lifetime.aborted) return result

    ++pendingRevision
    const pending = new Set(store.get().pending)
    if (result.deferred) pending.add(id)
    else pending.delete(id)
    store.set({ pending })

    void loadPending()
    void ctx.sessions.refresh().catch(() => {})
    return result
  }

  async function unarchive(id) {
    await ctx.uiWorkspace.unarchiveSession(id)
    if (lifetime.aborted) return
    void loadPending()
  }

  const dispose = () => {
    aborter.abort()
    for (const remove of disposers.reverse()) remove()
  }

  try {
    disposers.push(ctx.locale.register(NS, DICTIONARIES))
    const t = ctx.locale.bind(NS)
    const face = { store, lifetime, loadPending, deleteSession, unarchive }
    const seat = (name, id, Component, options = {}) => ctx.slots.inject(name, () => ctx.slots.register({
      name, id, locale: NS, ...options,
    }, props => h(Component, { ...face, ...props, t: props.t ?? t })))

    disposers.push(seat(OVERLAY, 'opd-session-style', () => (
      h('style', { 'data-opd-session-manager': '' }, SESSION_MANAGER_CSS)
    )))
    disposers.push(seat(OVERLAY, 'opd-session-dialog', DialogSeat, { order: 50 }))
    const contextMenus = ctx.get?.('contextMenus')
    if (contextMenus && typeof contextMenus.register === 'function') {
      disposers.push(ctx.slots.inject('contextMenu.icon', () => ctx.slots.register(
        { name: 'contextMenu.icon', key: 'opd-session.delete' },
        () => h(TrashIcon, { size: 15 }),
      )))
      disposers.push(contextMenus.register({
        id: 'opd-session.delete',
        target: 'session',
        order: 650,
        observe: ({ sessionId }) => {
          const sources = [ctx.locale]
          const remoteAccess = ctx.get?.('remoteAccess')
          if (remoteAccess?.source) {
            sources.push(remoteAccess.source('session', sessionId, 'workspace/archiveSession'))
          }
          return sources
        },
        resolve: ({ sessionId, displayTitle }) => {
          const remoteAccess = ctx.get?.('remoteAccess')
          if (remoteAccess?.source && !remoteAccess.source('session', sessionId, 'workspace/archiveSession').getSnapshot()) {
            return []
          }
          return [{
            id: 'delete',
            label: t('menu.delete'),
            icon: { key: 'opd-session.delete' },
            danger: true,
            afterContent: true,
            run: () => { store.set({ dialog: { sessionId, title: displayTitle } }) },
          }]
        },
      }))
    } else {
      disposers.push(seat('sidebar.workspaces.session.menu.item', 'opd-session-delete', DeleteMenuItem, { order: 500 }))
    }
    disposers.push(seat('settings.section', 'opd-archived-sessions', ArchivedPage, {
      order: 12, label: () => t('archived.title'),
    }))
    disposers.push(ctx.slots.inject('settings.section.icon', () => ctx.slots.register(
      { name: 'settings.section.icon', id: 'opd-archived-sessions', order: 12 },
      ({ size }) => h(ArchiveIcon, { size: size || 16 }),
    )))
    disposers.push(seat('sidebar.session.row.trailing', 'opd-session-pending', PendingBadge, { order: 10 }))
    disposers.push(seat('sidebar.session.row.hover', 'opd-session-pending-note', PendingHover, { order: 10 }))

    let archived = ctx.workspaces.list.getSnapshot().archivedSessionIds
    disposers.push(ctx.workspaces.list.subscribe(() => {
      const current = ctx.workspaces.list.getSnapshot().archivedSessionIds
      if (current === archived) return
      archived = current
      void loadPending()
    }))
    void loadPending()
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}

export function mountSessionManager(ctx, controller) {
  ctx.inject(['sessions', 'workspaces', 'uiWorkspace'], sessionCtx => {
    sessionCtx.effect(() => {
      let dispose
      const sync = () => {
        if (controller.isPrismActive() && controller.get().sessionManager) {
          dispose ??= mount(sessionCtx)
        } else {
          dispose?.()
          dispose = undefined
        }
      }
      sync()
      const unsubscribe = controller.subscribe(sync)
      return () => {
        unsubscribe()
        dispose?.()
      }
    })
  })
}
