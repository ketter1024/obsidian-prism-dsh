import { emitOpdEvent, onOpdEvent } from '../core/bus.js'

const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official'])
const EFFORT_MEM_KEY = 'obsidian-prism-dsh:effort-memory'

let latestKnownSessionId = undefined

export function setPeriodicSessionId(sessionId) {
  if (sessionId !== undefined) latestKnownSessionId = sessionId
}

function resolveDshDirectory(ctx, explicitSessionId) {
  const service = ctx?.get?.('modelDirectories')
  if (!service || typeof service.directoryFor !== 'function') return { directory: null, sessionId: null }

  const domChat = typeof document !== 'undefined'
    ? document.querySelector('[data-conversation-region="chat"]:not([data-conversation-variant="embedded"])')
      || document.querySelector('[data-conversation-region="chat"]')
    : null
  const domSession = domChat?.getAttribute?.('data-conversation-session')

  const candidates = []
  const push = (v) => {
    if (v !== undefined && !candidates.includes(v)) candidates.push(v)
  }
  push(explicitSessionId)
  if (domSession) push(domSession)
  push(latestKnownSessionId)
  push(null)
  push('')

  let fallback = null
  for (const sid of candidates) {
    try {
      const dir = service.directoryFor(sid)
      if (!dir?.store) continue
      const snap = dir.store.getSnapshot?.()
      if (snap?.groups?.length > 0 || snap?.current) {
        return { directory: dir, sessionId: sid }
      }
      if (!fallback) fallback = { directory: dir, sessionId: sid }
    } catch {
      /* try next candidate */
    }
  }
  return fallback || { directory: null, sessionId: null }
}

function readEffortMemory(provider, modelId) {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(EFFORT_MEM_KEY) : null
    const mem = raw ? JSON.parse(raw) : null
    return mem && typeof mem === 'object' ? mem[`${provider}/${modelId}`] : undefined
  } catch {
    return undefined
  }
}

function writeEffortMemory(provider, modelId, effortId) {
  try {
    if (typeof localStorage === 'undefined') return
    const raw = localStorage.getItem(EFFORT_MEM_KEY)
    const mem = raw ? JSON.parse(raw) : {}
    if (effortId !== undefined && effortId !== null && effortId !== '') {
      mem[`${provider}/${modelId}`] = effortId
    } else {
      delete mem[`${provider}/${modelId}`]
    }
    localStorage.setItem(EFFORT_MEM_KEY, JSON.stringify(mem))
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Pure-DOM 2D Flat Periodic Table Model Picker (Ch8) — adapted for DSH modelDirectories.
 * Zero resident WebGL2 / AudioContext / rAF overhead.
 */

export const MODEL_FAMILIES = [
  { key: 'deepseek', symbol: 'Ds', color: '#3186FF', group: 1, match: /deepseek|ds[-_]?v/i },
  { key: 'claude', symbol: 'Cl', color: '#D97757', group: 2, match: /claude|anthropic|sonnet|opus|haiku/i },
  { key: 'openai', symbol: 'Gp', color: '#10A37F', group: 3, match: /gpt|openai|codex|\bo[134](?:[-_]|$)/i },
  { key: 'gemini', symbol: 'Ge', color: '#8B5CF6', group: 4, match: /gemini|google|bard|gemma/i },
  { key: 'glm', symbol: 'Gl', color: '#06B6D4', group: 5, match: /\bglm|chatglm|zhipu/i },
  { key: 'kimi', symbol: 'Km', color: '#EC4899', group: 6, match: /kimi|moonshot/i },
  { key: 'hunyuan', symbol: 'Hy', color: '#3B82F6', group: 7, match: /hunyuan|\bhy\d/i },
  { key: 'minimax', symbol: 'Mm', color: '#F59E0B', group: 8, match: /minimax|abab/i },
  { key: 'step', symbol: 'St', color: '#6366F1', group: 9, match: /\bstep[-_\d]|stepfun/i },
  { key: 'qwen', symbol: 'Qw', color: '#7C3AED', group: 10, match: /qwen|qwq|tongyi/i },
  { key: 'doubao', symbol: 'Db', color: '#0EA5E9', group: 11, match: /doubao|seed|volc|ark/i },
  { key: 'grok', symbol: 'Gk', color: '#E2E8F0', group: 12, match: /grok|xai/i },
  { key: 'mimo', symbol: 'Mi', color: '#FB7185', group: 13, match: /mimo|xiaomi/i },
  { key: 'other', symbol: 'Mx', color: '#94A3B8', group: 14, match: /.*/ },
]

export function classifyModelFamily(model, providerId) {
  const id = typeof model === 'string' ? model : (model?.id || '')
  const name = typeof model === 'object' ? (model?.name || '') : ''
  const haystack = `${id} ${name} ${providerId || ''}`
  for (const fam of MODEL_FAMILIES) {
    if (fam.match.test(haystack)) return fam
  }
  return MODEL_FAMILIES[MODEL_FAMILIES.length - 1]
}

export function formatContextWindow(tokens) {
  const n = Number(tokens)
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return String(n)
}

function shortModelName(model) {
  const raw = String(model?.name || model?.id || '').split('·')[0].trim()
  return raw.length > 18 ? `${raw.slice(0, 17)}…` : raw
}

const PERIODIC_CSS = `
.opd-periodic-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147482000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgb(5 7 12 / 0.56);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.opd-periodic-panel {
  width: min(1040px, 94vw);
  max-height: min(760px, 88vh);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px;
  border-radius: var(--dsw-radius-panel, 20px);
  corner-shape: var(--dsw-corner-shape, squircle);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 28px 80px -16px rgb(0 0 0 / 0.6), inset 0 1px 0 rgb(255 255 255 / 0.14);
}
.opd-periodic-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.opd-periodic-title {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
}
.opd-periodic-close {
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  border-radius: var(--dsw-radius-sm, 8px);
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}
.opd-periodic-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.opd-periodic-search {
  flex: 1 1 220px;
  padding: 7px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  outline: none;
}
.opd-periodic-search:focus {
  border-color: var(--dsw-alias-brand-primary);
}
.opd-periodic-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.opd-periodic-chip {
  padding: 4px 10px;
  border-radius: 999px;
  corner-shape: round;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  cursor: pointer;
}
.opd-periodic-chip[aria-pressed="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
  color: var(--dsw-alias-label-primary);
}
.opd-periodic-grid {
  flex: 1 1 auto;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(126px, 1fr));
  gap: 8px;
  padding: 2px;
}
.opd-element-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 98px;
  padding: 8px 9px;
  border-radius: var(--dsw-radius-md, 12px);
  corner-shape: var(--dsw-corner-shape, squircle);
  border: 1px solid color-mix(in srgb, var(--opd-el-color) 32%, var(--dsw-alias-border-l2));
  background: linear-gradient(145deg, color-mix(in srgb, var(--opd-el-color) 11%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 75%);
  color: var(--dsw-alias-label-primary);
  text-align: left;
  cursor: pointer;
  transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
}
.opd-element-tile:hover, .opd-element-tile[data-focused="1"] {
  transform: translateY(-2px);
  border-color: var(--opd-el-color);
  box-shadow: 0 8px 20px -10px color-mix(in srgb, var(--opd-el-color) 65%, transparent);
}
.opd-element-tile[data-active="1"] {
  border-color: var(--opd-el-color);
  box-shadow: 0 0 0 1px var(--opd-el-color), 0 0 18px -6px color-mix(in srgb, var(--opd-el-color) 70%, transparent);
}
.opd-el-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  font-family: ui-monospace, monospace;
  color: var(--dsw-alias-label-tertiary);
}
.opd-el-symbol {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.05;
  color: var(--opd-el-color);
  letter-spacing: -0.02em;
}
.opd-el-name {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.opd-el-dots {
  display: flex;
  gap: 3px;
  margin-top: 2px;
}
.opd-el-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--opd-el-color);
  opacity: 0.72;
}
.opd-periodic-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-size: 12px;
}
.opd-periodic-efforts {
  display: flex;
  align-items: center;
  gap: 6px;
}
.opd-periodic-effort-btn {
  padding: 3px 9px;
  border-radius: var(--dsw-radius-xs, 6px);
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  cursor: pointer;
}
.opd-periodic-effort-btn[aria-pressed="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.opd-periodic-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-xs, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.opd-periodic-trigger:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
`

export function createPeriodicTrigger(React) {
  const h = React.createElement
  return function PeriodicTrigger({ controller, sessionId, t }) {
    const enabled = React.useSyncExternalStore(controller.subscribe, () => controller.get().periodicPickerEnabled)
    React.useEffect(() => {
      if (sessionId !== undefined) setPeriodicSessionId(sessionId)
    }, [sessionId])
    if (!enabled) return null
    return h('button', {
      type: 'button',
      className: 'opd-periodic-trigger',
      title: `${t('periodic.title')} (Alt+M)`,
      'aria-label': t('periodic.open'),
      onClick: () => {
        if (sessionId !== undefined) setPeriodicSessionId(sessionId)
        controller.setPeriodicOpen(true)
      },
    },
      h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, 'aria-hidden': true },
        h('rect', { x: 1.5, y: 2, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 6.25, y: 2, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 11, y: 2, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 1.5, y: 6.5, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 6.25, y: 6.5, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 11, y: 6.5, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 1.5, y: 11, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 6.25, y: 11, width: 3.5, height: 3.5, rx: 0.7 }),
        h('rect', { x: 11, y: 11, width: 3.5, height: 3.5, rx: 0.7 }),
      ),
    )
  }
}

export function createPeriodicPickerModal(React) {
  const h = React.createElement

  return function PeriodicPickerModal({ ctx, controller, t }) {
    const open = React.useSyncExternalStore(controller.subscribe, () => controller.isPeriodicOpen())
    const [query, setQuery] = React.useState('')
    const [providerFilter, setProviderFilter] = React.useState('all')
    const [selectedIdx, setSelectedIdx] = React.useState(0)
    const [chosenEffort, setChosenEffort] = React.useState(null)
    const [snap, setSnap] = React.useState({ current: null, groups: [], loading: false, pending: null })
    const [selectError, setSelectError] = React.useState('')
    const dirRef = React.useRef(null)
    const sessionRef = React.useRef(null)
    const searchRef = React.useRef(null)

    React.useEffect(() => {
      return onOpdEvent('pet-session', (payload) => {
        if (payload?.sessionId !== undefined) setPeriodicSessionId(payload.sessionId)
      })
    }, [])

    React.useEffect(() => {
      const onKey = (event) => {
        if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'm') {
          event.preventDefault()
          controller.setPeriodicOpen(!controller.isPeriodicOpen())
        }
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }, [controller])

    React.useEffect(() => {
      if (!open) return undefined
      setSelectError('')
      setChosenEffort(null)
      const { directory, sessionId } = resolveDshDirectory(ctx, undefined)
      dirRef.current = directory
      sessionRef.current = sessionId
      if (!directory?.store) {
        setSnap({ current: null, groups: [], loading: false, pending: null })
        return undefined
      }
      const update = () => {
        try {
          const s = directory.store.getSnapshot()
          setSnap({
            current: s?.current || null,
            groups: Array.isArray(s?.groups) ? s.groups : [],
            loading: Boolean(s?.loading),
            pending: s?.pending ?? null,
          })
        } catch {
          setSnap({ current: null, groups: [], loading: false, pending: null })
        }
      }
      update()
      const unsub = directory.store.subscribe?.(update)
      void directory.load?.().catch?.(() => {})
      window.requestAnimationFrame(() => searchRef.current?.focus?.())
      return () => { if (typeof unsub === 'function') unsub() }
    }, [open, ctx])

    const allElements = React.useMemo(() => {
      const out = []
      let num = 1
      for (const group of snap.groups) {
        for (const model of (group.models || [])) {
          const family = classifyModelFamily(model, group.id)
          out.push({
            atomicNumber: num++,
            provider: group.id,
            providerName: group.name || group.id,
            model,
            family,
          })
        }
      }
      return out
    }, [snap.groups])

    const filtered = React.useMemo(() => {
      const q = query.trim().toLowerCase()
      return allElements.filter(el => {
        if (providerFilter !== 'all' && el.provider !== providerFilter) return false
        if (!q) return true
        return el.model.id?.toLowerCase().includes(q)
          || el.model.name?.toLowerCase().includes(q)
          || el.provider?.toLowerCase().includes(q)
          || el.family.symbol.toLowerCase().includes(q)
      })
    }, [allElements, providerFilter, query])

    if (!open) return null

    const safeIdx = Math.max(0, Math.min(filtered.length - 1, selectedIdx))
    const focused = filtered[safeIdx] || null
    const rawEfforts = focused?.model?.reasoning?.efforts || []
    const hidesOff = focused?.provider !== undefined && OFF_HIDDEN_PROVIDERS.has(focused.provider)
    const filteredEfforts = hidesOff
      ? rawEfforts.filter(e => e.id !== 'off' || e.id === focused?.model?.reasoning?.defaultEffort)
      : rawEfforts
    const efforts = filteredEfforts.length > 0 && focused?.model?.reasoning?.defaultEffort === undefined
      ? [{ id: undefined, name: t('effort.default') }, ...filteredEfforts]
      : filteredEfforts

    const selectElement = async (el, effortOverride) => {
      if (!el || !dirRef.current?.select || snap.pending !== null) return
      setSelectError('')
      const payload = { provider: el.provider, model: el.model.id }
      const rawModelEfforts = el.model.reasoning?.efforts || []
      const remembered = readEffortMemory(el.provider, el.model.id)
      const validRemembered = remembered && rawModelEfforts.some(e => e.id === remembered) ? remembered : undefined
      const effort = effortOverride !== undefined
        ? effortOverride
        : (chosenEffort !== null ? chosenEffort : (validRemembered ?? el.model.reasoning?.defaultEffort))
      if (effort !== undefined && effort !== null && effort !== '') payload.reasoningEffort = effort
      try {
        const result = await dirRef.current.select(payload)
        if (result && result.ok === false) {
          setSelectError(result.error?.message || t('effort.error'))
          return
        }
        writeEffortMemory(el.provider, el.model.id, payload.reasoningEffort)
        emitOpdEvent('model-shift', { provider: el.provider, model: el.model.id, sessionId: sessionRef.current })
        controller.setPeriodicOpen(false)
      } catch (err) {
        setSelectError(err?.message || t('effort.error'))
      }
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        controller.setPeriodicOpen(false)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setSelectedIdx(i => Math.min(filtered.length - 1, i + 1))
        setChosenEffort(null)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setSelectedIdx(i => Math.max(0, i - 1))
        setChosenEffort(null)
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        setSelectedIdx(i => Math.min(filtered.length - 1, i + 6))
        setChosenEffort(null)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setSelectedIdx(i => Math.max(0, i - 6))
        setChosenEffort(null)
      } else if (event.key === 'Enter' && focused) {
        event.preventDefault()
        void selectElement(focused)
      }
    }

    return h('div', {
      className: 'opd-periodic-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': t('periodic.title'),
      onClick: (event) => { if (event.target === event.currentTarget) controller.setPeriodicOpen(false) },
      onKeyDown,
    },
      h('style', { 'data-opd-periodic': '1' }, PERIODIC_CSS),
      h('div', { className: 'opd-periodic-panel' },
        h('div', { className: 'opd-periodic-head' },
          h('h2', { className: 'opd-periodic-title' }, t('periodic.title')),
          h('button', { type: 'button', className: 'opd-periodic-close', onClick: () => controller.setPeriodicOpen(false) }, 'Esc'),
        ),
        h('div', { className: 'opd-periodic-controls' },
          h('input', {
            ref: searchRef,
            type: 'search',
            className: 'opd-periodic-search',
            placeholder: t('periodic.search'),
            value: query,
            onChange: (event) => { setQuery(event.target.value); setSelectedIdx(0) },
          }),
          h('div', { className: 'opd-periodic-chips' },
            h('button', {
              type: 'button',
              className: 'opd-periodic-chip',
              'aria-pressed': providerFilter === 'all',
              onClick: () => { setProviderFilter('all'); setSelectedIdx(0) },
            }, t('periodic.all')),
            snap.groups.map(group => h('button', {
              key: group.id,
              type: 'button',
              className: 'opd-periodic-chip',
              'aria-pressed': providerFilter === group.id,
              onClick: () => { setProviderFilter(group.id); setSelectedIdx(0) },
            }, group.name || group.id)),
          ),
        ),
        h('div', { className: 'opd-periodic-grid' },
          filtered.length === 0
            ? h('div', { style: { gridColumn: '1 / -1', textAlign: 'center', padding: '32px', color: 'var(--dsw-alias-label-tertiary)' } }, snap.loading ? 'Loading…' : t('dock.noMatch'))
            : filtered.map((el, idx) => {
              const isActive = snap.current?.provider === el.provider && snap.current?.model === el.model.id
              const ctxText = formatContextWindow(el.model.contextWindow)
              const effortCount = el.model.reasoning?.efforts?.length || 0
              return h('button', {
                key: `${el.provider}:${el.model.id}`,
                type: 'button',
                className: 'opd-element-tile',
                'data-active': isActive ? '1' : '0',
                'data-focused': idx === safeIdx ? '1' : '0',
                style: { '--opd-el-color': el.family.color },
                onMouseEnter: () => { setSelectedIdx(idx); setChosenEffort(null) },
                onClick: () => { void selectElement(el) },
              },
                h('div', { className: 'opd-el-top' },
                  h('span', null, el.atomicNumber),
                  h('span', null, ctxText),
                ),
                h('div', { className: 'opd-el-symbol' }, el.family.symbol),
                h('div', null,
                  h('div', { className: 'opd-el-name', title: el.model.name || el.model.id }, shortModelName(el.model)),
                  effortCount > 0 && h('div', { className: 'opd-el-dots', 'aria-hidden': true },
                    Array.from({ length: Math.min(5, effortCount) }).map((_, i) => h('span', { key: i, className: 'opd-el-dot' })),
                  ),
                ),
              )
            }),
        ),
        selectError && h('div', { style: { fontSize: '11.5px', color: 'var(--dsw-alias-state-error-primary, #f0616a)', padding: '2px 2px 0' } }, selectError),
        focused && h('div', { className: 'opd-periodic-footer' },
          h('div', null,
            h('strong', { style: { color: focused.family.color, marginRight: '8px' } }, `${focused.family.symbol} · ${focused.model.name || focused.model.id}`),
            h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, `${focused.providerName} ${formatContextWindow(focused.model.contextWindow) ? `· ${formatContextWindow(focused.model.contextWindow)}` : ''}`),
          ),
          efforts.length > 0 && h('div', { className: 'opd-periodic-efforts' },
            efforts.map(eff => h('button', {
              key: eff.id === undefined ? 'default' : eff.id,
              type: 'button',
              className: 'opd-periodic-effort-btn',
              disabled: snap.pending !== null,
              'aria-pressed': (chosenEffort !== null ? chosenEffort : (snap.current?.provider === focused.provider && snap.current?.model === focused.model.id ? snap.current?.reasoningEffort : focused.model.reasoning?.defaultEffort)) === eff.id,
              onClick: () => { setChosenEffort(eff.id); void selectElement(focused, eff.id) },
            }, eff.name || eff.id)),
          ),
        ),
      ),
    )
  }
}
