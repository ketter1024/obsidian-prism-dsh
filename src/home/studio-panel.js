import { attachMirrorRim } from '../optical/rim.js'

/**
 * Facet 首页轻量 Studio 活跃概览与热力图。
 *
 * 仅消费 DSH 官方 `conversation.hero.frame` 根级标准属性 `useSessions` 与 `useWorkspaces`：
 * - 三段式呼吸构图：顶部左对齐标题 → 上方左对齐烟熏玻璃 Studio 卡片（含镜面追光与幽灵光标倒影）→
 *   中段留白展示 2D 流体色散波纹与叠塔空间 → 底部锚定工作区栏、四宠舞台与输入框
 * - 支持工作区筛选（全部 / 指定工作区 / 未分组）与时间窗口切换（全部 26 周 / 30 天 / 7 天）
 * - 汇总本地主会话数（含活跃/归档分布）、活跃天数与连续天数、总 Token 用量及缓存命中率
 * - 近 26 个日历周热力图矩阵，支持格子上方暗色悬浮气泡、方向键导航与矮窗自动折叠
 */

const WEEKS = 26
const DAYS_PER_WEEK = 7
const COMPACT_HEIGHT = '(max-height: 660px)'
const RANGES = ['all', '30d', '7d']
const UNGROUPED_ID = '__ungrouped__'

const HEATMAP_CSS = `
.opd-hero-stage {
  --opd-hero-display: contents;
}

.opd-hero-stage[data-opd-studio="1"] {
  --opd-hero-display: flex;
  position: relative;
  flex: 1 1 0%;
  min-height: 0;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
}

/* 三段式呼吸首页构图：顶部左对齐标题 → 左上 Studio 卡片 → 中段大留白流体舞台 → 底部输入框与四宠。 */
/* DSH 0.3+ HOC 插槽会在 children 外包裹 [data-slot-children]，需用后代选择器而非直接子代。 */
.opd-hero-stage[data-opd-studio="1"] [data-conversation-scroll] {
  flex: 1 1 0%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
}

.opd-hero-stage[data-opd-studio="1"] [data-composer-seat] {
  flex: 1 0 auto;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  box-sizing: border-box;
  padding-top: 18px;
  padding-bottom: 18px;
}

.opd-hero-stage[data-opd-studio="1"] [data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  box-sizing: border-box;
  margin-block: 0;
  padding-bottom: 0;
}

.opd-hero-stage[data-opd-studio="1"] [data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) > :first-child:not([data-slot="conversation.composer.bar"]) {
  flex: none;
  height: auto;
  min-height: 40px;
  width: 100%;
  box-sizing: border-box;
  margin: 0 0 auto;
  padding-inline: var(--dsh-composer-side-clearance, 16px);
  padding-bottom: calc(var(--opd-heatmap-h, 290px) + 72px);
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  text-align: left;
  pointer-events: none;
}

.opd-hero-stage[data-opd-studio="1"] [data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) > :first-child:not([data-slot="conversation.composer.bar"]) > * {
  align-items: flex-start;
  justify-content: flex-start;
  text-align: left;
}

.opd-hero-stage[data-opd-studio="1"] [data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) > :first-child:not([data-slot="conversation.composer.bar"]) > * > * {
  justify-content: flex-start;
}

.opd-hero-stage[data-opd-studio="1"] [data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) > :first-child:not([data-slot="conversation.composer.bar"]) :is(button, a, [role="button"]) {
  pointer-events: auto;
}

.opd-heatmap-dock {
  position: absolute;
  top: var(--opd-heatmap-top, 72px);
  left: 0;
  right: 0;
  z-index: 2;
  display: flex;
  justify-content: center;
  pointer-events: none;
  will-change: transform;
}

.opd-heatmap-dock[data-aligned="1"] {
  left: var(--opd-col-left, 0px);
  right: auto;
  display: block;
}

.opd-heatmap-column {
  box-sizing: border-box;
  width: var(--opd-col-w, min(920px, calc(100% - 32px)));
  display: flex;
  justify-content: flex-start;
  pointer-events: none;
}

.opd-heatmap-card {
  position: relative;
  pointer-events: auto;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(520px, 100%);
  padding: 11px 13px 9px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-border-l2) 82%, transparent);
  border-radius: var(--dsw-radius-lg, 14px);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 66%, transparent);
  -webkit-backdrop-filter: blur(22px) saturate(135%);
  backdrop-filter: blur(22px) saturate(135%);
  box-shadow:
    inset 0 1px 0 0 color-mix(in srgb, #fff 13%, transparent),
    var(--dsw-elevation-soft, 0 12px 32px -14px rgb(0 0 0 / 0.34));
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  line-height: 16px;
}

.opd-heatmap-rim {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  pointer-events: none;
  z-index: 3;
  display: block;
}

.opd-heatmap-card[data-collapsed="true"] {
  width: fit-content;
  max-width: min(520px, 100%);
  padding: 6px 12px;
  border-radius: 999px;
  corner-shape: round;
}

.opd-heatmap-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}

.opd-heatmap-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}

.opd-heatmap-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 8px color-mix(in srgb, var(--dsw-alias-brand-primary) 58%, transparent);
  flex: none;
}

.opd-heatmap-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  flex-wrap: wrap;
}

.opd-heatmap-select {
  box-sizing: border-box;
  max-width: 146px;
  height: 22px;
  padding: 0 20px 0 8px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-border-l2) 86%, transparent);
  border-radius: var(--dsw-radius-xs, 6px);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 78%, transparent);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 20px;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
  background-position: calc(100% - 10px) 9px, calc(100% - 6.5px) 9px;
  background-size: 3.5px 3.5px, 3.5px 3.5px;
  background-repeat: no-repeat;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.opd-heatmap-select:hover {
  color: var(--dsw-alias-label-primary);
  border-color: var(--dsw-alias-border-l3);
}

.opd-heatmap-select:focus-visible {
  outline: 1.5px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}

.opd-heatmap-ranges {
  display: inline-flex;
  align-items: center;
  padding: 1.5px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-border-l2) 80%, transparent);
  border-radius: var(--dsw-radius-xs, 6px);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 66%, transparent);
}

.opd-heatmap-range {
  box-sizing: border-box;
  height: 19px;
  padding: 0 7px;
  border: 0;
  border-radius: calc(var(--dsw-radius-xs, 6px) - 1px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 10.5px;
  line-height: 19px;
  cursor: pointer;
  white-space: nowrap;
}

.opd-heatmap-range:hover:not([aria-pressed="true"]) {
  color: var(--dsw-alias-label-primary);
}

.opd-heatmap-range[aria-pressed="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}

.opd-heatmap-range:focus-visible {
  outline: 1.5px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}

.opd-heatmap-stats {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.opd-heatmap-stats strong {
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.opd-heatmap-sep {
  color: var(--dsw-alias-label-dimmed, var(--dsw-alias-label-tertiary));
}

.opd-heatmap-mini {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.opd-heatmap-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 4px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  flex: none;
}

.opd-heatmap-card[data-collapsed="true"] .opd-heatmap-toggle {
  margin-left: auto;
}

.opd-heatmap-toggle:hover {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-interactive-bg-hover);
}

.opd-heatmap-toggle:focus-visible {
  outline: 1.5px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}

.opd-heatmap-kpis {
  display: grid;
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 0.86fr) minmax(0, 1.38fr) minmax(0, 0.9fr);
  gap: 7px;
}

.opd-heatmap-kpi {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 6px 9px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-border-l1) 88%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 64%, transparent);
  min-width: 0;
}

.opd-heatmap-kpi-label {
  font-size: 10px;
  line-height: 14px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opd-heatmap-kpi-val {
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  letter-spacing: -0.01em;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opd-heatmap-kpi-sub {
  font-size: 9.5px;
  line-height: 13px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opd-heatmap-well {
  box-sizing: border-box;
  padding: 8px 10px 7px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-border-l1) 88%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 38%, transparent);
}

.opd-heatmap-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}

.opd-heatmap-body::-webkit-scrollbar {
  display: none;
}

.opd-heatmap-matrix-wrap {
  display: grid;
  grid-template-columns: 16px max-content;
  column-gap: 6px;
  row-gap: 4px;
  align-items: start;
  width: max-content;
  margin-inline: auto;
}

.opd-heatmap-months {
  grid-column: 2;
  display: grid;
  grid-template-columns: repeat(26, 12px);
  column-gap: 3px;
  padding-inline-end: 10px;
  height: 12px;
  font-size: 9.5px;
  line-height: 12px;
  color: var(--dsw-alias-label-tertiary);
  user-select: none;
}

.opd-heatmap-month {
  grid-row: 1;
  white-space: nowrap;
  overflow: visible;
}

.opd-heatmap-month[data-edge="end"] {
  justify-self: end;
}

.opd-heatmap-weekdays {
  grid-column: 1;
  display: grid;
  grid-template-rows: repeat(7, 12px);
  row-gap: 3px;
  font-size: 9px;
  line-height: 12px;
  color: var(--dsw-alias-label-tertiary);
  text-align: right;
  user-select: none;
}

.opd-heatmap-grid {
  grid-column: 2;
  display: grid;
  grid-template-rows: repeat(7, 12px);
  grid-auto-flow: column;
  grid-auto-columns: 12px;
  gap: 3px;
  padding: 1px;
}

.opd-heatmap-cell {
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-border-l2) 50%, transparent);
  cursor: pointer;
  transition: transform 120ms ease, background-color 140ms ease, opacity 140ms ease;
}

.opd-heatmap-cell[data-out-of-range="true"] {
  opacity: 0.28;
}

.opd-heatmap-cell[data-level="1"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-bg-layer-2));
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
}

.opd-heatmap-cell[data-level="2"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-bg-layer-2));
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);
}

.opd-heatmap-cell[data-level="3"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 78%, var(--dsw-alias-bg-layer-2));
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-brand-primary) 66%, transparent);
}

.opd-heatmap-cell[data-level="4"] {
  background: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 7px color-mix(in srgb, var(--dsw-alias-brand-primary) 52%, transparent);
}

.opd-heatmap-cell[data-today="true"] {
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 66%, transparent),
    0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, transparent);
}

.opd-heatmap-cell:hover,
.opd-heatmap-cell:focus-visible {
  opacity: 1;
  transform: scale(1.22);
  outline: 1.5px solid var(--dsw-alias-label-primary);
  outline-offset: 1px;
  z-index: 2;
}

.opd-heatmap-spacer {
  width: 12px;
  height: 12px;
  pointer-events: none;
}

.opd-heatmap-mini-cell {
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
}

.opd-heatmap-mini-cell[data-level="1"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, var(--dsw-alias-bg-layer-2)); }
.opd-heatmap-mini-cell[data-level="2"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 58%, var(--dsw-alias-bg-layer-2)); }
.opd-heatmap-mini-cell[data-level="3"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 80%, var(--dsw-alias-bg-layer-2)); }
.opd-heatmap-mini-cell[data-level="4"] { background: var(--dsw-alias-brand-primary); }

.opd-heatmap-tooltip {
  position: absolute;
  z-index: 6;
  pointer-events: none;
  transform: translate(-50%, -100%);
  padding: 5px 9px;
  border-radius: var(--dsw-radius-xs, 6px);
  background: var(--dsw-alias-tooltip-bg, #23232A);
  border: 0.5px solid rgb(255 255 255 / 0.14);
  box-shadow: 0 8px 20px -4px rgb(0 0 0 / 0.42);
  color: var(--dsw-alias-hovercard-label-primary, #FFFFFF);
  font-size: 11px;
  line-height: 15px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.opd-heatmap-tooltip::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 100%;
  transform: translateX(-50%);
  border: 4px solid transparent;
  border-top-color: var(--dsw-alias-tooltip-bg, #23232A);
}

.opd-heatmap-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 15px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10px;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
}

.opd-heatmap-readout {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opd-heatmap-legend {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
}

.opd-heatmap-swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-border-l2) 52%, transparent);
}

.opd-heatmap-swatch[data-level="1"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-bg-layer-2)); box-shadow: none; }
.opd-heatmap-swatch[data-level="2"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-bg-layer-2)); box-shadow: none; }
.opd-heatmap-swatch[data-level="3"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 78%, var(--dsw-alias-bg-layer-2)); box-shadow: none; }
.opd-heatmap-swatch[data-level="4"] { background: var(--dsw-alias-brand-primary); box-shadow: none; }

@media (max-width: 560px) {
  .opd-heatmap-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-height: 660px) {
  .opd-heatmap-dock {
    top: 56px;
  }
  .opd-heatmap-card[data-collapsed="false"] {
    padding: 8px 12px;
    gap: 6px;
  }
  .opd-heatmap-kpi {
    padding: 4px 7px;
  }
  .opd-heatmap-kpi-val {
    font-size: 13px;
    line-height: 17px;
  }
  .opd-heatmap-months {
    grid-template-columns: repeat(26, 9px);
    column-gap: 2px;
  }
  .opd-heatmap-weekdays {
    grid-template-rows: repeat(7, 9px);
    row-gap: 2px;
  }
  .opd-heatmap-grid {
    grid-template-rows: repeat(7, 9px);
    grid-auto-columns: 9px;
    gap: 2px;
  }
  .opd-heatmap-cell,
  .opd-heatmap-spacer {
    width: 9px;
    height: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .opd-heatmap-cell {
    transition: none;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .opd-heatmap-card {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    background: var(--dsw-alias-bg-layer-1);
  }
}
`

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`
}

function dateKeyOf(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function localDay(date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

function intensityLevel(count, maxCount) {
  if (count <= 0) return 0
  if (maxCount <= 1) return 3
  return Math.min(4, Math.max(1, Math.ceil((count / maxCount) * 4)))
}

function formatCompactTokens(n) {
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.round(n))
}

function formatShortDate(key, isZh) {
  const parts = key.split('-')
  if (parts.length !== 3) return key
  const month = Number(parts[1])
  const day = Number(parts[2])
  if (isZh) return `${month}月${day}日`
  const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${EN_MONTHS[month - 1] || parts[1]} ${day}`
}

function formatMonthLabel(monthIndex, isZh) {
  if (isZh) return `${monthIndex + 1}月`
  const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return EN_MONTHS[monthIndex] || ''
}

function readSessionTokenUsage(sessionState, id, row) {
  const usage = sessionState?.projectionsBySession?.[id]?.values?.tokenUsage ?? row?.projectionValues?.tokenUsage
  if (!usage || typeof usage !== 'object') return null
  const uncachedInput = Math.max(0, Number(usage.uncachedInputTokens) || 0)
  const output = Math.max(0, Number(usage.outputTokens) || 0)
  const cacheRead = Math.max(0, Number(usage.cacheReadTokens) || 0)
  const cacheWrite = Math.max(0, Number(usage.cacheWriteTokens) || 0)
  const total = uncachedInput + output + cacheRead + cacheWrite
  if (total <= 0) return null
  return { uncachedInput, output, cacheRead, cacheWrite, total }
}

/**
 * 将宿主 SessionListState + WorkspaceSnapshot 聚合为 Studio 概览指标与 26 周日历热力图模型。
 */
export function buildHeatmapModel(sessionState, workspaceState = null, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date()
  const workspaceFilter = typeof options.workspaceFilter === 'string' ? options.workspaceFilter : 'all'
  const range = RANGES.includes(options.range) ? options.range : 'all'

  const today = localDay(now)
  const todayKey = dateKeyOf(today)
  const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : null
  const rangeStartMs = rangeDays !== null ? localDay(today, -(rangeDays - 1)).getTime() : -Infinity

  // 建立工作区索引与归档集合
  const wsItems = Array.isArray(workspaceState?.items) ? workspaceState.items : []
  const archivedSet = new Set(Array.isArray(workspaceState?.archivedSessionIds) ? workspaceState.archivedSessionIds : [])
  const sessionToWorkspace = new Map()
  const pathToWorkspace = new Map()
  for (const ws of wsItems) {
    if (!ws || typeof ws.workspaceId !== 'string') continue
    if (typeof ws.path === 'string' && ws.path) pathToWorkspace.set(ws.path, ws.workspaceId)
    if (Array.isArray(ws.sessionIds)) {
      for (const sid of ws.sessionIds) sessionToWorkspace.set(sid, ws.workspaceId)
    }
  }

  const byId = sessionState?.byId && typeof sessionState.byId === 'object' ? sessionState.byId : null
  const ids = Array.isArray(sessionState?.ids) ? sessionState.ids : (byId ? Object.keys(byId) : [])

  const counts = new Map()
  const dayTokens = new Map()
  const wsSessionCounts = new Map()
  let hasUngrouped = false

  let scopedSessions = 0
  let scopedArchived = 0
  const scopedDaySet = new Set()
  let uncachedInputSum = 0
  let outputSum = 0
  let cacheReadSum = 0
  let cacheWriteSum = 0
  let totalTokens = 0
  let tokenSessions = 0

  if (byId) {
    const seen = new Set()
    for (const id of ids) {
      if (seen.has(id)) continue
      seen.add(id)
      const row = byId[id]
      // Keep 'rewind' sessions (DSH 0.3.0-rc.3+) alongside regular sessions, matching dsh-api-session-controller/list.ts.
      if (!row || row.blank === true || row.origin === 'subagent' || row.origin === 'side') continue
      const updated = new Date(row.updatedAt)
      if (!Number.isFinite(updated.getTime()) || updated.getTime() <= 0) continue

      const ownerWs = sessionToWorkspace.get(id) ?? (row.cwd ? pathToWorkspace.get(row.cwd) : undefined) ?? UNGROUPED_ID
      if (ownerWs === UNGROUPED_ID) hasUngrouped = true
      wsSessionCounts.set(ownerWs, (wsSessionCounts.get(ownerWs) || 0) + 1)

      if (workspaceFilter !== 'all' && ownerWs !== workspaceFilter) continue

      const key = dateKeyOf(updated)
      counts.set(key, (counts.get(key) || 0) + 1)

      const usage = readSessionTokenUsage(sessionState, id, row)
      if (usage) {
        dayTokens.set(key, (dayTokens.get(key) || 0) + usage.total)
      }

      const dayStartMs = localDay(updated).getTime()
      if (dayStartMs >= rangeStartMs) {
        scopedSessions += 1
        if (archivedSet.has(id)) scopedArchived += 1
        scopedDaySet.add(key)
        if (usage) {
          tokenSessions += 1
          uncachedInputSum += usage.uncachedInput
          outputSum += usage.output
          cacheReadSum += usage.cacheRead
          cacheWriteSum += usage.cacheWrite
          totalTokens += usage.total
        }
      }
    }
  }

  // 周一为每周首行（Mon=0 .. Sun=6），末尾对齐至本周周日；未来日期占位不可点击。
  const todayDow = (today.getDay() + 6) % 7
  const firstDayOffset = todayDow + (WEEKS - 1) * DAYS_PER_WEEK

  const cells = []
  const monthMarkers = []
  let prevMonth = -1
  let maxCount = 0
  let windowSessions = 0
  let activeDays = 0

  for (let i = 0; i < WEEKS * DAYS_PER_WEEK; i++) {
    const dayDate = localDay(today, i - firstDayOffset)
    const key = dateKeyOf(dayDate)
    const future = i > firstDayOffset
    const count = future ? 0 : (counts.get(key) || 0)
    const tokens = future ? 0 : (dayTokens.get(key) || 0)
    const inRange = !future && dayDate.getTime() >= rangeStartMs

    if (!future) {
      const col = Math.floor(i / DAYS_PER_WEEK)
      const month = dayDate.getMonth()
      // 首列记录起始月；后续若某周内包含月初（1 日）或跨入新月，则在对应周列标注月份。
      if (col === 0 && i === 0) {
        monthMarkers.push({ col: 0, month })
        prevMonth = month
      } else if (month !== prevMonth) {
        if (monthMarkers.length === 0 || col - monthMarkers[monthMarkers.length - 1].col >= 3) {
          monthMarkers.push({ col, month })
        }
        prevMonth = month
      }
      windowSessions += count
      if (count > 0) activeDays += 1
      if (count > maxCount) maxCount = count
    }
    cells.push({
      key,
      count,
      tokens,
      future,
      inRange,
      isToday: key === todayKey,
      level: 0,
    })
  }

  for (const cell of cells) {
    if (!cell.future) cell.level = intensityLevel(cell.count, maxCount)
  }

  // 连续活跃天数：从今天或昨天向前回溯。
  let streak = 0
  const startOffset = (counts.get(todayKey) || 0) > 0 ? 0 : 1
  for (let offset = startOffset; counts.has(dateKeyOf(localDay(today, -offset))); offset++) streak += 1

  // 近 7 日微缩点列（用于折叠胶囊预览）
  const recent7 = []
  for (let offset = 6; offset >= 0; offset--) {
    const dayDate = localDay(today, -offset)
    const key = dateKeyOf(dayDate)
    const count = counts.get(key) || 0
    recent7.push({ key, count, level: intensityLevel(count, maxCount) })
  }

  // 构建工作区下拉选项
  const workspaces = wsItems
    .filter(ws => ws && typeof ws.workspaceId === 'string')
    .map(ws => ({
      id: ws.workspaceId,
      title: ws.title || (typeof ws.path === 'string' ? ws.path.split('/').filter(Boolean).pop() : ws.workspaceId),
      count: wsSessionCounts.get(ws.workspaceId) || 0,
    }))

  const promptDenom = uncachedInputSum + cacheReadSum + cacheWriteSum
  const cacheHitPct = promptDenom > 0 ? (cacheReadSum / promptDenom) * 100 : null

  return {
    cells,
    monthMarkers,
    recent7,
    workspaces,
    hasUngrouped,
    windowSessions,
    activeDays,
    scopedSessions,
    scopedActive: Math.max(0, scopedSessions - scopedArchived),
    scopedArchived,
    scopedActiveDays: scopedDaySet.size,
    streak,
    tokenSessions,
    totalTokens,
    uncachedInputSum,
    outputSum,
    cacheSum: cacheReadSum + cacheWriteSum,
    cacheHitPct,
  }
}

const selectIdentity = snapshot => snapshot
const useEmptyWorkspaces = () => null

export function createHeroHeatmap(React) {
  const h = React.createElement

  class HeatmapBoundary extends React.Component {
    state = { failed: false }

    static getDerivedStateFromError() {
      return { failed: true }
    }

    render() {
      return this.state.failed ? null : this.props.children
    }
  }

  function ChevronIcon({ collapsed }) {
    return h(
      'svg',
      {
        width: 12,
        height: 12,
        viewBox: '0 0 12 12',
        fill: 'none',
        'aria-hidden': true,
      },
      h('path', {
        d: collapsed ? 'M3 7.5L6 4.5L9 7.5' : 'M3 4.5L6 7.5L9 4.5',
        stroke: 'currentColor',
        strokeWidth: 1.35,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
    )
  }

  function HeatmapInner({ useSessions, useWorkspaces, collapsePreference, onToggleCollapse, scheme, glass, radius, t }) {
    const readWorkspaces = typeof useWorkspaces === 'function' ? useWorkspaces : useEmptyWorkspaces
    const sessionState = useSessions(selectIdentity)
    const workspaceState = readWorkspaces(selectIdentity)

    const [day, setDay] = React.useState(() => localDay(new Date()))
    const [compact, setCompact] = React.useState(() => window.matchMedia(COMPACT_HEIGHT).matches)
    const [workspaceFilter, setWorkspaceFilter] = React.useState('all')
    const [range, setRange] = React.useState('all')
    const [tooltip, setTooltip] = React.useState(null) // { key, left, top }
    const [focusKey, setFocusKey] = React.useState(null)
    const dockRef = React.useRef(null)
    const cardRef = React.useRef(null)
    const rimCanvasRef = React.useRef(null)
    const rimOptsRef = React.useRef({ scheme, glass, radius, enabled: true })
    rimOptsRef.current = { scheme, glass, radius, enabled: true }
    const collapsed = collapsePreference ?? compact
    const sessionReady = sessionState?.phase !== 'pending'

    const isZh = /[\u4e00-\u9fff]/.test(t('heatmap.title'))

    // 1. 挂载 Studio 卡片镜面追光与幽灵光标倒影（等待 sessionReady 确保卡片已实际挂载）
    React.useEffect(() => {
      if (!sessionReady) return undefined
      const card = cardRef.current
      const canvas = rimCanvasRef.current
      if (!card || !canvas) return undefined
      return attachMirrorRim(card, canvas, () => rimOptsRef.current)
    }, [sessionReady])

    // 2. 测量卡片实际高度、输入框列左缘/宽度与标题底缘写入 CSS 变量，并与 [data-conversation-scroll] 同步滚动偏移
    React.useEffect(() => {
      if (!sessionReady) return undefined
      const dock = dockRef.current
      const card = cardRef.current
      const stage = dock?.closest('.opd-hero-stage')
      if (!dock || !card || !stage) return undefined

      const scroller = stage.querySelector('[data-conversation-scroll]')
      const heroRootSelector = '[data-composer-seat] :has(> [data-slot="conversation.composer.bar"]) > :first-child:not([data-slot="conversation.composer.bar"])'
      const updateMetrics = () => {
        const hPx = Math.ceil(card.getBoundingClientRect().height)
        if (hPx > 0) stage.style.setProperty('--opd-heatmap-h', `${hPx}px`)
        const stageRect = stage.getBoundingClientRect()
        const composerCard = stage.querySelector('[data-composer-card]')
        if (composerCard && stageRect.width > 0) {
          const cardRect = composerCard.getBoundingClientRect()
          const wPx = Math.round(cardRect.width)
          if (wPx >= 240) {
            const leftPx = Math.max(0, cardRect.left - stageRect.left)
            dock.style.setProperty('--opd-col-w', `${wPx}px`)
            dock.style.setProperty('--opd-col-left', `${leftPx.toFixed(1)}px`)
            dock.setAttribute('data-aligned', '1')
          }
        }
        const heroRoot = stage.querySelector(heroRootSelector)
        const headlineBox = heroRoot?.firstElementChild
        if (headlineBox && stageRect.height > 0) {
          const hr = headlineBox.getBoundingClientRect()
          const scrollTop = scroller?.scrollTop || 0
          if (hr.height > 0 && hr.height < 220) {
            const topPx = Math.max(52, Math.round(hr.bottom - stageRect.top + scrollTop + 12))
            dock.style.setProperty('--opd-heatmap-top', `${topPx}px`)
          }
        }
      }
      updateMetrics()
      const rafId = window.requestAnimationFrame(updateMetrics)

      let ro = null
      if (typeof ResizeObserver === 'function') {
        ro = new ResizeObserver(updateMetrics)
        ro.observe(card)
        ro.observe(stage)
        if (scroller) ro.observe(scroller)
        const composerCard = stage.querySelector('[data-composer-card]')
        if (composerCard) ro.observe(composerCard)
        const headlineBox = stage.querySelector(heroRootSelector)?.firstElementChild
        if (headlineBox) ro.observe(headlineBox)
      }

      const onScroll = () => {
        if (!scroller) return
        const top = scroller.scrollTop || 0
        dock.style.transform = top > 0 ? `translate3d(0, ${-top}px, 0)` : ''
      }
      onScroll()
      scroller?.addEventListener('scroll', onScroll, { passive: true })
      window.addEventListener('resize', updateMetrics, { passive: true })
      stage.addEventListener('transitionend', updateMetrics, true)

      return () => {
        window.cancelAnimationFrame(rafId)
        ro?.disconnect()
        scroller?.removeEventListener('scroll', onScroll)
        window.removeEventListener('resize', updateMetrics)
        stage.removeEventListener('transitionend', updateMetrics, true)
        dock.style.transform = ''
        dock.removeAttribute('data-aligned')
        dock.style.removeProperty('--opd-col-w')
        dock.style.removeProperty('--opd-col-left')
        dock.style.removeProperty('--opd-heatmap-top')
        stage.style.removeProperty('--opd-heatmap-h')
      }
    }, [sessionReady, collapsed])

    React.useEffect(() => {
      let timeout
      const updateDay = () => {
        window.clearTimeout(timeout)
        const now = new Date()
        const nextDay = localDay(now)
        setDay(previous => previous.getTime() === nextDay.getTime() ? previous : nextDay)
        timeout = window.setTimeout(updateDay, localDay(now, 1).getTime() - now.getTime() + 50)
      }
      updateDay()
      document.addEventListener('visibilitychange', updateDay)
      return () => {
        window.clearTimeout(timeout)
        document.removeEventListener('visibilitychange', updateDay)
      }
    }, [])

    React.useEffect(() => {
      if (collapsePreference !== null) return
      const media = window.matchMedia(COMPACT_HEIGHT)
      const updateCompact = () => setCompact(media.matches)
      updateCompact()
      media.addEventListener('change', updateCompact)
      return () => media.removeEventListener('change', updateCompact)
    }, [collapsePreference])

    const model = React.useMemo(
      () => buildHeatmapModel(sessionState, workspaceState, { now: day, workspaceFilter, range }),
      [sessionState?.ids, sessionState?.byId, sessionState?.projectionsBySession, workspaceState?.items, workspaceState?.archivedSessionIds, day, workspaceFilter, range],
    )

    // 所选工作区被删除时自动复位至「全部工作区」。
    React.useEffect(() => {
      if (workspaceFilter === 'all' || workspaceFilter === UNGROUPED_ID) return
      if (!model.workspaces.some(ws => ws.id === workspaceFilter)) {
        setWorkspaceFilter('all')
      }
    }, [workspaceFilter, model.workspaces])

    if (sessionState?.phase === 'pending') return null

    const todayKey = dateKeyOf(day)
    const focused = model.cells.find(cell => !cell.future && cell.key === focusKey)
    const activeCell = tooltip ? model.cells.find(cell => !cell.future && cell.key === tooltip.key) : null

    const formatCount = count => {
      if (count <= 0) return t('heatmap.none')
      return `${count} ${count === 1 ? t('heatmap.sessionOne') : t('heatmap.sessions')}`
    }

    const showTooltipFor = (cellKey, el) => {
      const card = cardRef.current
      if (!card || !el) return
      const cardRect = card.getBoundingClientRect()
      const btnRect = el.getBoundingClientRect()
      const rawLeft = btnRect.left - cardRect.left + btnRect.width / 2
      const clampedLeft = Math.min(Math.max(rawLeft, 76), Math.max(76, cardRect.width - 76))
      const top = btnRect.top - cardRect.top - 7
      setTooltip({ key: cellKey, left: clampedLeft, top })
    }

    function onGridKeyDown(event) {
      if (event.key === 'Escape') {
        setTooltip(null)
        return
      }
      const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
      const index = buttons.indexOf(event.target)
      if (index < 0) return
      const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -DAYS_PER_WEEK, ArrowRight: DAYS_PER_WEEK }[event.key]
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : index + step
      if (!Number.isInteger(next)) return
      event.preventDefault()
      event.stopPropagation()
      buttons[Math.max(0, Math.min(buttons.length - 1, next))]?.focus()
    }

    const showWorkspaceSelect = model.workspaces.length > 0 || model.hasUngrouped
    const sessionSub = model.scopedArchived > 0
      ? `${t('heatmap.active')} ${model.scopedActive} · ${t('heatmap.archived')} ${model.scopedArchived}`
      : t('heatmap.localOnly')
    const tokenVal = model.tokenSessions > 0 ? formatCompactTokens(model.totalTokens) : '—'
    const tokenSub = model.tokenSessions > 0
      ? `${t('heatmap.inShort')}${formatCompactTokens(model.uncachedInputSum)} · ${t('heatmap.outShort')}${formatCompactTokens(model.outputSum)} · ${t('heatmap.cacheShort')}${formatCompactTokens(model.cacheSum)}`
      : t('heatmap.noUsage')
    const cacheVal = model.cacheHitPct !== null ? `${model.cacheHitPct.toFixed(1)}%` : '—'

    const weekdayLabels = isZh ? ['一', '', '三', '', '五', '', ''] : ['M', '', 'W', '', 'F', '', '']

    return h(
      React.Fragment,
      null,
      h('style', null, HEATMAP_CSS),
      h(
        'div',
        { ref: dockRef, className: 'opd-heatmap-dock' },
        h(
          'div',
          { className: 'opd-heatmap-column' },
          h(
            'section',
            {
              ref: cardRef,
              className: 'opd-heatmap-card',
              'data-opd-heatmap': '',
              'data-collapsed': collapsed ? 'true' : 'false',
              'aria-label': t('heatmap.title'),
              onPointerDown: event => event.stopPropagation(),
              onClick: event => event.stopPropagation(),
            },
            h('canvas', {
              ref: rimCanvasRef,
              className: 'opd-heatmap-rim',
              width: 0,
              height: 0,
              style: { display: 'none' },
              'aria-hidden': true,
            }),
          h(
            'div',
            { className: 'opd-heatmap-head' },
            h(
              'span',
              { className: 'opd-heatmap-title' },
              h('span', { className: 'opd-heatmap-dot', 'aria-hidden': true }),
              t('heatmap.title'),
            ),
            collapsed && h(
              'span',
              { className: 'opd-heatmap-stats', title: t('heatmap.scope') },
              h('span', null, h('strong', null, String(model.scopedSessions)), ' ', model.scopedSessions === 1 ? t('heatmap.sessionOne') : t('heatmap.sessions')),
              h('span', { className: 'opd-heatmap-sep', 'aria-hidden': true }, '·'),
              h('span', null, h('strong', null, String(model.streak)), ' ', t('heatmap.streak')),
            ),
            collapsed && h(
              'span',
              { className: 'opd-heatmap-mini', 'aria-hidden': true },
              model.recent7.map(item => h('span', {
                key: item.key,
                className: 'opd-heatmap-mini-cell',
                'data-level': String(item.level),
              })),
            ),
            !collapsed && h(
              'div',
              { className: 'opd-heatmap-controls' },
              showWorkspaceSelect && h(
                'select',
                {
                  className: 'opd-heatmap-select',
                  'aria-label': t('heatmap.workspaceFilter'),
                  value: workspaceFilter,
                  onChange: event => {
                    setTooltip(null)
                    setWorkspaceFilter(event.target.value)
                  },
                },
                h('option', { value: 'all' }, t('heatmap.allWorkspaces')),
                model.workspaces.map(ws => h('option', { key: ws.id, value: ws.id }, ws.title)),
                model.hasUngrouped && h('option', { value: UNGROUPED_ID }, t('heatmap.ungrouped')),
              ),
              h(
                'div',
                { className: 'opd-heatmap-ranges', role: 'group', 'aria-label': t('heatmap.rangeFilter') },
                RANGES.map(id => h(
                  'button',
                  {
                    key: id,
                    type: 'button',
                    className: 'opd-heatmap-range',
                    'aria-pressed': range === id,
                    onClick: () => {
                      setTooltip(null)
                      setRange(id)
                    },
                  },
                  t(`heatmap.range.${id}`),
                )),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'opd-heatmap-toggle',
                  'aria-expanded': true,
                  'aria-label': t('heatmap.collapse'),
                  title: t('heatmap.collapse'),
                  onClick: () => {
                    setTooltip(null)
                    onToggleCollapse(true)
                  },
                },
                h(ChevronIcon, { collapsed: false }),
              ),
            ),
            collapsed && h(
              'button',
              {
                type: 'button',
                className: 'opd-heatmap-toggle',
                'aria-expanded': false,
                'aria-label': t('heatmap.expand'),
                title: t('heatmap.expand'),
                onClick: () => {
                  setTooltip(null)
                  onToggleCollapse(false)
                },
              },
              h(ChevronIcon, { collapsed: true }),
            ),
          ),
          !collapsed && h(
            'div',
            { className: 'opd-heatmap-kpis' },
            h(
              'div',
              { className: 'opd-heatmap-kpi' },
              h('span', { className: 'opd-heatmap-kpi-label' }, t('heatmap.kpi.sessions')),
              h('span', { className: 'opd-heatmap-kpi-val' }, String(model.scopedSessions)),
              h('span', { className: 'opd-heatmap-kpi-sub', title: sessionSub }, sessionSub),
            ),
            h(
              'div',
              { className: 'opd-heatmap-kpi' },
              h('span', { className: 'opd-heatmap-kpi-label' }, t('heatmap.kpi.activeDays')),
              h('span', { className: 'opd-heatmap-kpi-val' }, String(model.scopedActiveDays)),
              h('span', { className: 'opd-heatmap-kpi-sub' }, `${model.streak} ${t('heatmap.streak')}`),
            ),
            h(
              'div',
              { className: 'opd-heatmap-kpi' },
              h('span', { className: 'opd-heatmap-kpi-label' }, t('heatmap.kpi.tokens')),
              h('span', { className: 'opd-heatmap-kpi-val' }, tokenVal),
              h('span', { className: 'opd-heatmap-kpi-sub', title: tokenSub }, tokenSub),
            ),
            h(
              'div',
              { className: 'opd-heatmap-kpi' },
              h('span', { className: 'opd-heatmap-kpi-label' }, t('heatmap.kpi.cacheHit')),
              h('span', { className: 'opd-heatmap-kpi-val' }, cacheVal),
              h('span', { className: 'opd-heatmap-kpi-sub' }, t('heatmap.localOnly')),
            ),
          ),
          !collapsed && h(
            'div',
            { className: 'opd-heatmap-well' },
            h(
              'div',
              {
                className: 'opd-heatmap-body',
                onScroll: () => setTooltip(null),
              },
              h(
                'div',
                { className: 'opd-heatmap-matrix-wrap' },
                h(
                  'div',
                  { className: 'opd-heatmap-months', 'aria-hidden': true },
                  model.monthMarkers.map(m => h(
                    'span',
                    {
                      key: `${m.col}:${m.month}`,
                      className: 'opd-heatmap-month',
                      'data-edge': m.col >= WEEKS - 2 ? 'end' : undefined,
                      style: { gridColumnStart: m.col + 1 },
                    },
                    formatMonthLabel(m.month, isZh),
                  )),
                ),
                h(
                  'div',
                  { className: 'opd-heatmap-weekdays', 'aria-hidden': true },
                  weekdayLabels.map((lbl, idx) => h('span', { key: idx }, lbl)),
                ),
                h(
                  'div',
                  {
                    className: 'opd-heatmap-grid',
                    role: 'group',
                    'aria-label': t('heatmap.title'),
                    onMouseLeave: () => {
                      const activeEl = document.activeElement
                      if (activeEl instanceof HTMLElement && activeEl.classList.contains('opd-heatmap-cell')) {
                        const dateAttr = activeEl.getAttribute('data-date')
                        if (dateAttr) showTooltipFor(dateAttr, activeEl)
                        else setTooltip(null)
                      } else {
                        setTooltip(null)
                      }
                    },
                    onKeyDown: onGridKeyDown,
                  },
                  model.cells.map(cell => (cell.future
                    ? h('span', { key: cell.key, className: 'opd-heatmap-spacer', 'aria-hidden': true })
                    : h('button', {
                        key: cell.key,
                        type: 'button',
                        className: 'opd-heatmap-cell',
                        'data-level': String(cell.level),
                        'data-date': cell.key,
                        'data-count': String(cell.count),
                        'data-today': cell.isToday ? 'true' : undefined,
                        'data-out-of-range': !cell.inRange ? 'true' : undefined,
                        tabIndex: cell.key === (focused?.key ?? todayKey) ? 0 : -1,
                        'aria-label': `${cell.key} · ${formatCount(cell.count)}${cell.tokens > 0 ? ` · ${formatCompactTokens(cell.tokens)}` : ''}`,
                        onMouseEnter: event => showTooltipFor(cell.key, event.currentTarget),
                        onFocus: event => {
                          setFocusKey(cell.key)
                          showTooltipFor(cell.key, event.currentTarget)
                        },
                        onBlur: () => setTooltip(prev => (prev?.key === cell.key ? null : prev)),
                      }))),
                ),
              ),
            ),
          ),
          !collapsed && activeCell && h(
            'div',
            {
              className: 'opd-heatmap-tooltip',
              role: 'tooltip',
              style: { left: `${tooltip.left}px`, top: `${tooltip.top}px` },
            },
            `${formatShortDate(activeCell.key, isZh)} · ${formatCount(activeCell.count)}${activeCell.tokens > 0 ? ` · ${formatCompactTokens(activeCell.tokens)}` : ''}`,
          ),
          !collapsed && h(
            'div',
            { className: 'opd-heatmap-foot' },
            h('span', { className: 'opd-heatmap-readout', title: t('heatmap.scope') }, t('heatmap.footnote')),
            h(
              'span',
              { className: 'opd-heatmap-legend', 'aria-hidden': true },
              h('span', null, t('heatmap.less')),
              [0, 1, 2, 3, 4].map(lvl => h('span', {
                key: lvl,
                className: 'opd-heatmap-swatch',
                'data-level': String(lvl),
              })),
              h('span', null, t('heatmap.more')),
            ),
          ),
        ),
        ),
      ),
    )
  }

  return function HeroHeatmap({ useSessions, useWorkspaces, collapsePreference, onToggleCollapse, scheme, glass, radius, t }) {
    if (typeof useSessions !== 'function') return null
    return h(
      HeatmapBoundary,
      null,
      h(HeatmapInner, { useSessions, useWorkspaces, collapsePreference, onToggleCollapse, scheme, glass, radius, t }),
    )
  }
}
