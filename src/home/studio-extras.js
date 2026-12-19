/**
 * Pure aggregation & compact visualizers for Studio Models distribution & Trends sparkline.
 */

export function aggregateModelStats(sessions) {
  const list = Array.isArray(sessions) ? sessions : []
  const map = new Map()
  for (const s of list) {
    if (!s || s.origin === 'subagent' || s.origin === 'side') continue
    const key = String(s.model || s.provider || 'unknown')
    const cur = map.get(key) || { model: key, sessions: 0, tokens: 0 }
    cur.sessions += 1
    const usage = s.tokenUsage || s.usage || {}
    const total = Number(usage.totalTokens ?? (
      (Number(usage.inputTokens ?? usage.input ?? 0))
      + (Number(usage.outputTokens ?? usage.output ?? 0))
      + (Number(usage.cacheReadTokens ?? usage.cacheRead ?? 0))
      + (Number(usage.cacheWriteTokens ?? usage.cacheWrite ?? 0))
    ))
    if (Number.isFinite(total) && total > 0) cur.tokens += total
    map.set(key, cur)
  }
  return [...map.values()].sort((a, b) => (b.tokens - a.tokens) || (b.sessions - a.sessions)).slice(0, 6)
}

export function aggregateDailyTrend(sessions, days = 14) {
  const list = Array.isArray(sessions) ? sessions : []
  const buckets = new Map()
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    buckets.set(key, { key, count: 0, tokens: 0 })
  }
  for (const s of list) {
    if (!s || s.origin === 'subagent' || s.origin === 'side') continue
    const ts = Number(s.updatedAt ?? s.createdAt)
    if (!Number.isFinite(ts) || ts <= 0) continue
    const d = new Date(ts)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const b = buckets.get(key)
    if (!b) continue
    b.count += 1
    const usage = s.tokenUsage || s.usage || {}
    b.tokens += Number(usage.totalTokens ?? 0) || 0
  }
  return [...buckets.values()]
}

function fmtTok(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`
  return String(Math.round(n))
}

const EXTRAS_CSS = `
.opd-studio-extras {
  position: absolute;
  top: calc(var(--opd-heatmap-top, 72px) + var(--opd-heatmap-h, 290px) + 10px);
  left: var(--opd-col-left, 24px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: auto;
}
.opd-studio-pill-bar {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  corner-shape: round;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l2) 78%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 76%, transparent);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  width: fit-content;
}
.opd-studio-pill {
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  padding: 3px 10px;
  font-size: 11px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.opd-studio-pill[aria-pressed="true"] {
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.opd-studio-subcard {
  width: min(420px, calc(100vw - 48px));
  padding: 12px 14px;
  border-radius: var(--dsw-radius-md, 14px);
  corner-shape: var(--dsw-corner-shape, squircle);
  border: 1px solid var(--dsw-alias-border-l2);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 86%, transparent);
  -webkit-backdrop-filter: blur(22px);
  backdrop-filter: blur(22px);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  box-shadow: 0 12px 32px -14px rgb(0 0 0 / 0.45);
}
.opd-model-bar-row {
  display: grid;
  grid-template-columns: 120px 1fr 56px;
  align-items: center;
  gap: 8px;
  margin: 5px 0;
  font-size: 11px;
}
.opd-model-bar-track {
  height: 6px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-bg-layer-3);
  overflow: hidden;
}
.opd-model-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--dsw-alias-brand-primary), #8b5cf6);
}
`

export function createStudioExtras(React) {
  const h = React.createElement

  return function StudioExtras({ useSessions, t }) {
    const [tab, setTab] = React.useState('overview')
    const rawSessions = typeof useSessions === 'function'
      ? useSessions(map => (map && typeof map.values === 'function' ? [...map.values()] : (Array.isArray(map) ? map : [])))
      : []

    if (tab === 'overview') {
      return h('div', { className: 'opd-studio-extras', 'data-opd-studio-extras': '1' },
        h('style', { 'data-opd-studio-extras-style': '1' }, EXTRAS_CSS),
        h('div', { className: 'opd-studio-pill-bar', role: 'tablist' },
          ['overview', 'models', 'trends'].map(id => h('button', {
            key: id,
            type: 'button',
            role: 'tab',
            className: 'opd-studio-pill',
            'aria-pressed': tab === id,
            onClick: () => setTab(id),
          }, t(`heatmap.tab.${id}`))),
        ),
      )
    }

    const models = tab === 'models' ? aggregateModelStats(rawSessions) : []
    const trend = tab === 'trends' ? aggregateDailyTrend(rawSessions, 14) : []
    const maxTok = Math.max(1, ...models.map(m => m.tokens || m.sessions))
    const maxCount = Math.max(1, ...trend.map(b => b.count))

    const sparkW = 360
    const sparkH = 68
    const pts = trend.map((b, i) => {
      const x = trend.length > 1 ? (i / (trend.length - 1)) * sparkW : 0
      const y = sparkH - 6 - (b.count / maxCount) * (sparkH - 14)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    }).join(' ')

    return h('div', { className: 'opd-studio-extras', 'data-opd-studio-extras': '1' },
      h('style', { 'data-opd-studio-extras-style': '1' }, EXTRAS_CSS),
      h('div', { className: 'opd-studio-pill-bar', role: 'tablist' },
        ['overview', 'models', 'trends'].map(id => h('button', {
          key: id,
          type: 'button',
          role: 'tab',
          className: 'opd-studio-pill',
          'aria-pressed': tab === id,
          onClick: () => setTab(id),
        }, t(`heatmap.tab.${id}`))),
      ),
      tab === 'models' && h('div', { className: 'opd-studio-subcard' },
        models.length === 0
          ? h('div', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('heatmap.noUsage'))
          : models.map(item => {
            const val = item.tokens || item.sessions
            return h('div', { key: item.model, className: 'opd-model-bar-row' },
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: item.model }, item.model.split('/').pop()),
              h('div', { className: 'opd-model-bar-track' },
                h('div', { className: 'opd-model-bar-fill', style: { width: `${Math.max(4, Math.round((val / maxTok) * 100))}%` } }),
              ),
              h('span', { style: { textAlign: 'right', color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums' } }, item.tokens > 0 ? fmtTok(item.tokens) : `${item.sessions}×`),
            )
          }),
      ),
      tab === 'trends' && h('div', { className: 'opd-studio-subcard' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
          h('span', null, '14d'),
          h('span', null, `${trend.reduce((a, b) => a + b.count, 0)} ${t('heatmap.sessions')}`),
        ),
        h('svg', { viewBox: `0 0 ${sparkW} ${sparkH}`, width: '100%', height: sparkH, fill: 'none', 'aria-hidden': true },
          h('polyline', {
            points: pts,
            stroke: 'var(--dsw-alias-brand-primary, #3186ff)',
            strokeWidth: 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          }),
          trend.map((b, i) => {
            const x = trend.length > 1 ? (i / (trend.length - 1)) * sparkW : 0
            const y = sparkH - 6 - (b.count / maxCount) * (sparkH - 14)
            return b.count > 0 ? h('circle', { key: b.key, cx: x, cy: y, r: 2.6, fill: 'var(--dsw-alias-brand-primary, #3186ff)' }) : null
          }),
        ),
      ),
    )
  }
}
