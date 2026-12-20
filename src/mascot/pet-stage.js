import mascotRig from '../vendor/dual-mascot-rig.cjs'
import { emitOpdEvent, onOpdEvent } from '../core/bus.js'
import { recordBondInteraction, setWinterDecorEnabled } from './bond-service.js'

const STAGE_CSS = `
.opd-pet-overlay {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  z-index: 22;
  visibility: hidden;
  pointer-events: none;
  overflow: visible;
  user-select: none;
}
/* 窄窗或开启右侧边栏时，会话面板切换为浮层（z-index: 9）；让出层叠高度以免像素伙伴遮挡或抢占面板底部行点击。 */
[data-conversation-region="chat"]:has([data-session-panel="overlay"]) .opd-pet-overlay {
  z-index: 8;
}
.opd-mascot-stage {
  position: absolute;
  inset-inline: 0;
  bottom: -9px;
  width: auto;
  height: 84px;
  z-index: 22;
  pointer-events: none;
  user-select: none;
  overflow: visible;
}
/* Keep sprite effects and hit areas out of the queue, including during a drag. */
.opd-pet-overlay[data-opd-above-queue] {
  clip-path: inset(-100vh -100vw 0);
}
.opd-pet-overlay[data-opd-above-queue] .opd-mascot-stage {
  bottom: 6px;
}
.opd-mascot-stage .ag-v2-mascot-actor {
  position: absolute;
  inset: auto auto 0 0;
  width: 96px;
  height: 84px;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  transition: transform .22s cubic-bezier(.22, 1, .36, 1);
  outline: 0;
}
.opd-mascot-stage .ag-v2-mascot-actor:is(:focus, :focus-visible) {
  outline: none !important;
  box-shadow: none !important;
}
.opd-mascot-stage .ag-v2-mascot-actor::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 5px;
  width: 44px;
  height: 8px;
  transform: translateX(-50%);
  border-radius: 999px;
  corner-shape: round;
  background: radial-gradient(50% 50% at 50% 50%, #0000006B, #00000029 58%, transparent);
  pointer-events: none;
  z-index: 0;
}
.opd-mascot-stage[data-opd-scheme="light"] .ag-v2-mascot-actor::after {
  background: radial-gradient(50% 50% at 50% 50%, rgb(15 23 42 / 0.24), rgb(15 23 42 / 0.08) 58%, transparent);
}
.opd-mascot-stage .ag-v2-mascot-actor:is(:active, [data-direct="1"]) {
  transition: none !important;
  will-change: transform;
}
.opd-mascot-stage .ag-v2-mascot-actor:is(:active, [data-dragging="1"]) {
  cursor: grabbing !important;
}
.opd-mascot-stage .ag-v2-mascot-canvas {
  position: relative;
  z-index: 1;
  width: 96px;
  height: 84px;
  display: block;
  image-rendering: pixelated;
  pointer-events: none;
}
.opd-mascot-stage .ag-v2-mini-pile {
  position: absolute;
  left: 12px;
  bottom: 1px;
  height: 32px;
  display: none;
  align-items: flex-end;
  pointer-events: none;
  z-index: 20;
}
.opd-mascot-stage .ag-v2-mini-crab-canvas {
  position: absolute;
  inset: auto auto 0 0;
  width: 40px;
  height: 32px;
  image-rendering: pixelated;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  transition: transform .1s linear;
}
.opd-mascot-stage .ag-v2-mini-crab-canvas:is(:active, [data-direct="1"]) {
  transition: none !important;
  will-change: transform;
}
.opd-mascot-stage .ag-v2-mini-crab-canvas:is(:active, [data-dragging="1"]) {
  cursor: grabbing !important;
}
.opd-mascot-stage[data-ag-mascot-peek="1"] {
  z-index: 8 !important;
  pointer-events: none !important;
  user-select: none !important;
  clip-path: inset(-48px -24px 8px -24px) !important;
}
.opd-mascot-stage[data-ag-mascot-peek="1"] .ag-v2-mascot-actor::after {
  opacity: 0 !important;
}
`

function selectSessionState(session) {
  if (session?.running === true) return 'running'
  if (session?.promptError != null || session?.lastAgentError != null) return 'error'
  return 'idle'
}

function selectLiveState(chat) {
  try {
    const nodes = chat?.nodes?.values()
    if (!Array.isArray(nodes)) return null
    const step = nodes.findLast(node => node?.kind === 'assistant-step' && node.data?.status === 'running')
    const blocks = step?.data?.blocks
    if (Array.isArray(blocks)) {
      if (blocks.some(block => block?.kind === 'text')) return 'streaming'
      if (blocks.some(block => block?.kind === 'tool-call')) return 'tool'
      if (blocks.some(block => block?.kind === 'reasoning')) return 'thinking'
    }
    // DSH 0.3+ renders running tool executions as standalone tool-call nodes after assistant-step settles.
    if (nodes.some(node => node?.kind === 'tool-call' && node.data?.root && !('kind' in node.data.root))) {
      return 'tool'
    }
    if (Array.isArray(chat?.legacy?.runningCalls) && chat.legacy.runningCalls.length > 0) {
      return 'tool'
    }
  } catch {
    // Live node store may be unavailable while Conversation binding changes.
  }
  return null
}

const selectNoLiveState = () => null

/** 根据当前模型标识推导活跃阵营（用于多宠轮值与交接演出）。 */
function inferCampFromSnapshot(snapshot) {
  const cur = snapshot?.current
  if (!cur) return 'deepseek'
  const group = Array.isArray(snapshot.groups)
    ? snapshot.groups.find(item => item?.id === cur.provider)
    : null
  const model = Array.isArray(group?.models)
    ? group.models.find(item => item?.id === cur.model)
    : null
  const haystack = `${cur.provider || ''} ${cur.model || ''} ${model?.name || ''}`.toLowerCase()
  if (/claude|anthropic|sonnet|opus|haiku/.test(haystack)) return 'claude'
  if (/gemini|google|gemma/.test(haystack)) return 'gemini'
  if (/gpt|openai|\bo1\b|\bo3\b|\bo4\b|codex/.test(haystack)) return 'gpt'
  return 'deepseek'
}

const HERO_ROW_CONTROLS_SELECTOR = 'button, [role="button"], a, label, input:not([type="hidden"]), select, [role="checkbox"], [role="switch"]'
const SELF_MUTATION_SELECTOR = '.opd-pet-overlay, .opd-rim-frame, .opd-hero-bg, .opd-heatmap-dock'
// Each main actor box is 96px wide with a ~44px body centered inside (+26px transparent margin per side).
const ACTOR_EDGE_PAD = 28

/** 穿透 display:contents 插槽包裹层，收集实际有布局盒体的可见元素。 */
function collectVisibleBoxes(root, out = [], depth = 0) {
  if (!root || depth > 5) return out
  for (const child of Array.from(root.children)) {
    if (!(child instanceof Element)) continue
    const r = child.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) {
      out.push({ el: child, rect: r })
      continue
    }
    if (child.childElementCount > 0) {
      const style = window.getComputedStyle(child)
      if (style.display === 'contents' || child.hasAttribute('data-slot') || child.hasAttribute('data-slot-item')) {
        collectVisibleBoxes(child, out, depth + 1)
      }
    }
  }
  return out
}

/**
 * 测量紧邻 `[data-composer-card]` 上方的全部 Dock / 提示面板（排队消息、待办面板、目标栏、
 * 工作树进度卡、Timeline TaskDock、InputBar notice 及任意第三方 `conversation.input.dock` 面板）。
 */
function measureAboveCardDocks(seat, card, cardRect) {
  if (!seat || !card || !cardRect) return { top: null, elements: [] }
  const seen = new Set()
  const boxes = []
  const addBox = (el, rect) => {
    if (!el || seen.has(el) || !rect || rect.width <= 0 || rect.height <= 0) return
    if (rect.bottom > cardRect.top + 12) return
    if (el.closest(SELF_MUTATION_SELECTOR)) return
    seen.add(el)
    boxes.push({ el, rect })
  }

  // 1. DSH 0.3+ 官方 conversation.input.dock 槽位（覆盖 QueueDock / TodoPanel / GoalBar / WorktreeProgress / TaskDock 等）。
  for (const slotHost of Array.from(seat.querySelectorAll('[data-slot="conversation.input.dock"]'))) {
    for (const item of collectVisibleBoxes(slotHost)) {
      addBox(item.el, item.rect)
    }
  }

  // 2. InputBar 内位于 [data-composer-card] 之前的同级提示条（如 .notice[role="status"]）。
  const cardParent = card.parentElement
  if (cardParent) {
    for (const sibling of Array.from(cardParent.children)) {
      if (sibling === card) break
      if (!(sibling instanceof Element)) continue
      const r = sibling.getBoundingClientRect()
      addBox(sibling, r)
    }
  }

  // 3. 兼容旧版未包裹 data-slot="conversation.input.dock" 的宿主。
  for (const fallback of Array.from(seat.querySelectorAll('[data-queue-dock], [data-testid="todo-panel"]'))) {
    addBox(fallback, fallback.getBoundingClientRect())
  }

  let top = null
  const elements = []
  for (const { el, rect } of boxes) {
    top = top === null ? rect.top : Math.min(top, rect.top)
    elements.push(el)
  }
  return { top, elements }
}

/**
 * 测量 Hero 首页紧邻输入框（或上方 Dock）的工作区行左右控件占据范围：
 * - 优先直接识别 DSH 0.3+ `[data-slot="conversation.hero.options"]`（如新建工作树、分支按钮、远程执行主机等）；
 * - 同步覆盖 checkbox / label / switch / button 等全部可交互控件，避免透明点击区或视觉重叠。
 */
function measureHeroWorkspaceRow(chatEl, cardRect, baseTop) {
  const empty = { rowEl: null, rowTop: null, leftReserve: 0, rightReserve: 0, hasRightOptions: false }
  if (!chatEl || !cardRect || cardRect.width < 220) return empty
  if (chatEl.getAttribute('data-content-phase') !== 'hero') return empty
  const bar = chatEl.querySelector('[data-slot="conversation.composer.bar"]')
  const stack = bar?.parentElement
  if (!stack) return empty

  let rowEl = null
  let rowRect = null
  for (const child of Array.from(stack.children)) {
    if (child === bar) continue
    if (child.getAttribute?.('data-slot') === 'conversation.input.dock') continue
    if (child.querySelector?.('[data-slot="conversation.hero.brand.mark"]')) continue
    const r = child.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0 || r.height > 96) continue
    const verticalGap = baseTop - r.bottom
    if (verticalGap < -16 || verticalGap > 56) continue
    rowEl = child
    rowRect = r
    break
  }
  if (!rowEl || !rowRect) return empty

  const inRowBand = rect => rect.width > 0 && rect.height > 0 && rect.top >= rowRect.top - 10 && rect.bottom <= rowRect.bottom + 10
  let leftRightMost = cardRect.left
  let rightLeftMost = null
  let rightOptionsTop = null

  // 1. 直接读取右侧官方插槽 conversation.hero.options（兼容 checkbox/label/button/自定义组件）。
  const optionsSlot = rowEl.querySelector('[data-slot="conversation.hero.options"]')
  if (optionsSlot) {
    for (const { rect } of collectVisibleBoxes(optionsSlot)) {
      if (!inRowBand(rect)) continue
      rightLeftMost = rightLeftMost === null ? rect.left : Math.min(rightLeftMost, rect.left)
      rightOptionsTop = rightOptionsTop === null ? rect.top : Math.min(rightOptionsTop, rect.top)
    }
  }

  // 2. 扫描行内其余交互控件（左侧工作区/模式选择，以及旧版宿主可能不在 hero.options 内的右侧控件）。
  for (const ctrl of Array.from(rowEl.querySelectorAll(HERO_ROW_CONTROLS_SELECTOR))) {
    if (optionsSlot && optionsSlot.contains(ctrl)) continue
    const cr = ctrl.getBoundingClientRect()
    if (!inRowBand(cr)) continue
    if (cr.left - cardRect.left > cardRect.width * 0.62) {
      rightLeftMost = rightLeftMost === null ? cr.left : Math.min(rightLeftMost, cr.left)
      rightOptionsTop = rightOptionsTop === null ? cr.top : Math.min(rightOptionsTop, cr.top)
      continue
    }
    if (cr.right > leftRightMost) leftRightMost = cr.right
  }

  const leftReserve = leftRightMost > cardRect.left
    ? Math.max(0, Math.ceil(leftRightMost - cardRect.left + ACTOR_EDGE_PAD))
    : 0
  const rightReserve = rightLeftMost !== null && rightLeftMost < cardRect.right
    ? Math.max(0, Math.ceil(cardRect.right - rightLeftMost + ACTOR_EDGE_PAD))
    : 0

  return {
    rowEl,
    rowTop: rightOptionsTop !== null ? Math.min(rowRect.top, rightOptionsTop) : rowRect.top,
    leftReserve,
    rightReserve,
    hasRightOptions: rightLeftMost !== null,
  }
}

/**
 * 挂载于 `conversation.hero.frame` 内的四宠物理舞台覆盖层：
 * - 无论首页是否已选择工作区，以及从首页过渡到活跃对话，舞台均持续存在并精准贴合 `[data-composer-card]` 上缘；
 * - 有排队消息时，舞台改栖在排队面板及待办面板上方，保留宿主布局和舞台状态。
 */
export function createComposerMascotOverlay(React) {
  const h = React.createElement

  class StageBoundary extends React.Component {
    state = { failed: false }

    static getDerivedStateFromError() {
      return { failed: true }
    }

    render() {
      return this.state.failed ? null : this.props.children
    }
  }

  function OverlayInner({ controller, t }) {
    const enabled = React.useSyncExternalStore(controller.subscribe, () => controller.get().showPet)
    const roster = React.useSyncExternalStore(controller.subscribe, () => controller.get().petRoster)
    const winterDecor = React.useSyncExternalStore(controller.subscribe, () => controller.get().winterDecor)
    const scheme = React.useSyncExternalStore(controller.subscribe, () => controller.getColorScheme())
    const accent = React.useSyncExternalStore(controller.subscribe, () => controller.get().accent)
    const resolvedPalette = React.useSyncExternalStore(controller.subscribe, () => controller.getResolvedPalette())

    const [sessionInfo, setSessionInfo] = React.useState({ state: 'idle', camp: 'deepseek' })
    const overlayRef = React.useRef(null)
    const stageRef = React.useRef(null)
    const rigRef = React.useRef(null)
    const alignRef = React.useRef(null)
    const prevRunningRef = React.useRef(false)
    const initialRef = React.useRef({ roster, camp: 'deepseek', winterDecor })
    initialRef.current.roster = roster
    initialRef.current.winterDecor = winterDecor

    const paletteTone = resolvedPalette === 'opd-charcoal' || resolvedPalette === 'opd-alabaster'
      ? 'warm'
      : 'default'

    const state = sessionInfo.state
    const camp = sessionInfo.camp
    const isRunning = state === 'thinking' || state === 'tool' || state === 'streaming' || state === 'waiting'
    const isError = state === 'error'
    const streamTier = state === 'thinking' ? 3 : state === 'tool' ? 2 : 1

    React.useEffect(() => {
      if (!enabled) return undefined
      const overlayEl = overlayRef.current
      const hostEl = stageRef.current
      if (!overlayEl || !hostEl || typeof mascotRig?.mountDualMascotStage !== 'function') return undefined

      const chatEl = overlayEl.closest('[data-conversation-region="chat"]')
      // DSH 0.3+ / Better Sidebar 可在侧栏/分屏中复用 conversation.content（variant="embedded" / Sidechat）；像素伙伴仅挂载在主对话区。
      if (chatEl?.getAttribute('data-conversation-variant') === 'embedded' || overlayEl.closest('[data-better-sidechat-phase]')) return undefined
      let disposed = false
      let syncRaf = 0
      let trackUntil = 0
      let observedScroller = null
      let observedLayout = []

      const observeLayout = (...elements) => {
        if (!ro) return
        const nextLayout = elements.filter(Boolean)
        for (const element of observedLayout) {
          if (!nextLayout.includes(element)) ro.unobserve(element)
        }
        for (const element of nextLayout) {
          if (!observedLayout.includes(element)) ro.observe(element)
        }
        observedLayout = nextLayout
      }

      const alignToCard = () => {
        syncRaf = 0
        if (disposed || !overlayEl.isConnected) return { leftReserve: 0, rightReserve: 0 }
        const card = chatEl?.querySelector('[data-composer-card]')
        const seat = card?.closest('[data-composer-seat]')

        const parent = overlayEl.offsetParent
        const settling = chatEl?.getAttribute('data-content-phase') === 'settling'
        const cardHidden = !card || window.getComputedStyle(card).visibility === 'hidden'
        if (!card || !parent || settling || cardHidden) {
          observeLayout(seat, card)
          overlayEl.style.visibility = 'hidden'
          return { leftReserve: 0, rightReserve: 0 }
        }
        const cr = card.getBoundingClientRect()
        if (cr.width < 120 || cr.height < 24) {
          observeLayout(seat, card)
          overlayEl.style.visibility = 'hidden'
          return { leftReserve: 0, rightReserve: 0 }
        }
        const pr = parent.getBoundingClientRect()
        const dockInfo = measureAboveCardDocks(seat, card, cr)
        const aboveDock = dockInfo.top !== null
        const baseTop = aboveDock ? Math.min(cr.top, dockInfo.top) : cr.top
        const heroRow = measureHeroWorkspaceRow(chatEl, cr, baseTop)
        observeLayout(seat, card, heroRow.rowEl, ...dockInfo.elements)

        const minFreeSpan = initialRef.current.roster === 'crab' ? 176 : 248
        const freeSpan = cr.width - heroRow.leftReserve - heroRow.rightReserve
        let anchorTop = baseTop
        let lifted = aboveDock
        let leftReserve = 0
        let rightReserve = 0

        if (heroRow.rowEl) {
          if (aboveDock && heroRow.rowTop !== null && baseTop - heroRow.rowTop < 64 && freeSpan < minFreeSpan) {
            anchorTop = Math.min(anchorTop, heroRow.rowTop)
            lifted = true
          } else if (heroRow.hasRightOptions && freeSpan < minFreeSpan) {
            anchorTop = Math.min(anchorTop, heroRow.rowTop)
            lifted = true
          } else if (!heroRow.hasRightOptions && heroRow.leftReserve > 0 && cr.width - heroRow.leftReserve < minFreeSpan) {
            anchorTop = Math.min(anchorTop, heroRow.rowTop)
            lifted = true
          } else {
            leftReserve = heroRow.leftReserve
            rightReserve = heroRow.rightReserve
          }
        }

        overlayEl.style.visibility = 'visible'
        overlayEl.style.left = `${(cr.left - pr.left).toFixed(1)}px`
        overlayEl.style.top = `${(anchorTop - pr.top).toFixed(1)}px`
        overlayEl.style.width = `${cr.width.toFixed(1)}px`
        overlayEl.toggleAttribute('data-opd-above-queue', lifted)

        rigRef.current?.setState?.({ leftReserveWidth: leftReserve, rightReserveWidth: rightReserve })
        if (trackUntil > performance.now() && !disposed && !syncRaf) {
          syncRaf = window.requestAnimationFrame(alignToCard)
        }
        return { leftReserve, rightReserve }
      }

      const scheduleAlign = () => {
        if (!disposed && !syncRaf) {
          syncRaf = window.requestAnimationFrame(alignToCard)
        }
      }
      const LAYOUT_PROPS = new Set(['width', 'flex-basis', 'margin-left', 'margin-right', 'left', 'right', 'grid-template-columns'])
      const trackTransition = (event) => {
        if (!LAYOUT_PROPS.has(event?.propertyName)) return
        trackUntil = performance.now() + 240
        scheduleAlign()
      }
      const onLayoutTransitionEnd = (event) => {
        if (LAYOUT_PROPS.has(event?.propertyName)) scheduleAlign()
      }
      alignRef.current = scheduleAlign

      const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleAlign) : null
      if (chatEl) ro?.observe(chatEl)

      // Ensure winter decor global is registered BEFORE mounting the rig if winterDecor is already on.
      setWinterDecorEnabled(Boolean(initialRef.current.winterDecor))
      // 先做一次几何对齐，让 dual-mascot-rig 初始化时就能读到真实舞台宽度与左右避让宽度。
      const initialLayout = alignToCard()
      const rig = mascotRig.mountDualMascotStage(hostEl, {
        mascot: initialRef.current.roster || 'quad-minis',
        camp: initialRef.current.camp || 'deepseek',
        winter: Boolean(initialRef.current.winterDecor),
        streaming: false,
        hasError: false,
        leftReserveWidth: initialLayout.leftReserve,
        rightReserveWidth: initialLayout.rightReserve,
      })
      rigRef.current = rig
      scheduleAlign()

      const onScroll = () => scheduleAlign()
      const bindScroller = () => {
        const scroller = chatEl?.querySelector('[data-conversation-scroll]') || null
        if (scroller !== observedScroller) {
          observedScroller?.removeEventListener('scroll', onScroll)
          observedScroller = scroller
          observedScroller?.addEventListener('scroll', onScroll, { passive: true })
        }
      }
      bindScroller()

      let mo = null
      if (chatEl && typeof MutationObserver === 'function') {
        mo = new MutationObserver(records => {
          const relevant = records.some(rec => {
            const target = rec.target instanceof Element ? rec.target : rec.target?.parentElement
            return !target || !target.closest(SELF_MUTATION_SELECTOR)
          })
          if (!relevant) return
          bindScroller()
          scheduleAlign()
        })
        mo.observe(chatEl, {
          attributes: true,
          attributeFilter: ['data-content-phase', 'hidden', 'style'],
          childList: true,
          subtree: true,
        })
      }

      const onInput = event => {
        const target = event.target
        if (!(target instanceof Element) || !target.closest('[data-composer-card]')) return
        const text = typeof target.value === 'string' ? target.value : (target.textContent || '')
        rigRef.current?.onUserType?.(text)
      }
      const onKeyDown = event => {
        if (event.key !== 'Enter' || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
        const target = event.target
        if (!(target instanceof Element) || !target.closest('[data-composer-card]')) return
        const text = (typeof target.value === 'string' ? target.value : (target.textContent || '')).trim()
        if (!text) return
        if (text.startsWith('/')) {
          const cmd = text.slice(1).split(/\s+/)[0]
          rigRef.current?.notify?.('slash-cmd', { cmd })
        } else {
          rigRef.current?.notify?.('send')
        }
      }
      chatEl?.addEventListener('input', onInput, true)
      chatEl?.addEventListener('keydown', onKeyDown, true)
      window.addEventListener('resize', scheduleAlign, { passive: true })
      document.addEventListener('transitionrun', trackTransition, true)
      document.addEventListener('transitionend', onLayoutTransitionEnd, true)

      const matchesSession = payload => {
        const incoming = payload?.sessionId
        if (incoming === undefined || incoming === null || incoming === '') return true
        const current = chatEl?.getAttribute('data-conversation-session')
        return !current || incoming === current
      }

      const unsubs = [
        onOpdEvent('pet-session', payload => {
          if (!payload || !matchesSession(payload)) return
          setSessionInfo(prev => (
            prev.state === payload.state && prev.camp === payload.camp
              ? prev
              : { state: payload.state || 'idle', camp: payload.camp || 'deepseek' }
          ))
        }),
        onOpdEvent('ripple', payload => {
          const r = rigRef.current
          if (!r || !hostEl.isConnected) return
          const clientX = Number(payload?.x)
          if (!Number.isFinite(clientX)) return
          const rect = hostEl.getBoundingClientRect()
          r.notify('ripple', { x: clientX - rect.left })
        }),
        onOpdEvent('composer-rim', payload => {
          rigRef.current?.setRimLight?.(payload || null)
        }),
        onOpdEvent('effort-tier', payload => {
          if (!matchesSession(payload)) return
          rigRef.current?.notify?.('effort-tier', payload)
        }),
        onOpdEvent('model-shift', payload => {
          if (!matchesSession(payload)) return
          rigRef.current?.notify?.('model-shift')
        }),
      ]

      return () => {
        disposed = true
        trackUntil = 0
        if (syncRaf) window.cancelAnimationFrame(syncRaf)
        ro?.disconnect()
        mo?.disconnect()
        observedScroller?.removeEventListener('scroll', onScroll)
        chatEl?.removeEventListener('input', onInput, true)
        chatEl?.removeEventListener('keydown', onKeyDown, true)
        document.removeEventListener('transitionrun', trackTransition, true)
        document.removeEventListener('transitionend', onLayoutTransitionEnd, true)
        window.removeEventListener('resize', scheduleAlign)
        unsubs.forEach(off => off())
        alignRef.current = null
        rigRef.current = null
        rig?.dispose?.()
      }
    }, [enabled])

    React.useEffect(() => {
      const rig = rigRef.current
      if (!rig) return
      rig.setState({
        mascot: roster || 'quad-minis',
        camp: camp || 'deepseek',
        winter: Boolean(winterDecor),
        streaming: isRunning,
        streamTier,
        hasError: isError,
      })
      alignRef.current?.()
      if (prevRunningRef.current && !isRunning) {
        rig.notify('streamDone', { error: isError })
      }
      prevRunningRef.current = isRunning
    }, [roster, camp, winterDecor, isRunning, streamTier, isError])

    React.useEffect(() => {
      rigRef.current?.refreshTheme?.()
    }, [scheme, accent, paletteTone])

    React.useEffect(() => {
      setWinterDecorEnabled(Boolean(winterDecor))
      rigRef.current?.setState?.({ winter: Boolean(winterDecor) })
      rigRef.current?.refreshTheme?.()
      return () => setWinterDecorEnabled(false)
    }, [winterDecor])

    React.useEffect(() => {
      if (roster === 'quad-minis' || roster === 'minis') recordBondInteraction('mini_crabs', 'whale')
    }, [roster])

    React.useEffect(() => {
      return onOpdEvent('mascot-action', (evt) => {
        const action = evt?.action
        const species = evt?.species || 'whale'
        if (action === 'feed_donut') {
          rigRef.current?.triggerDemo?.('feedDonut')
          recordBondInteraction('feed_donut', species)
        } else if (action === 'feed_coffee') {
          rigRef.current?.triggerDemo?.('feedCoffee')
          recordBondInteraction('feed_coffee', species)
        } else if (action === 'pat') {
          rigRef.current?.triggerDemo?.('poke')
          recordBondInteraction('pet', species)
        }
      })
    }, [])

    React.useEffect(() => {
      return onOpdEvent('ripple', () => {
        recordBondInteraction('ripple_gaze', 'whale')
      })
    }, [])

    if (!enabled) return null

    return h(
      React.Fragment,
      null,
      h('style', { 'data-opd-pet-stage': '1' }, STAGE_CSS),
      h(
        'div',
        {
          ref: overlayRef,
          className: 'opd-pet-overlay',
          'data-opd-pet-overlay': '1',
          'data-state': state,
        },
        h('div', {
          ref: stageRef,
          className: 'opd-mascot-stage ag-cs-dual-stage',
          'data-opd-scheme': scheme,
          'data-opd-accent': accent,
          'data-opd-palette': paletteTone,
          'aria-label': t('pet.label'),
        }),
      ),
    )
  }

  return function ComposerMascotOverlay({ controller, t }) {
    return h(StageBoundary, null, h(OverlayInner, { controller, t }))
  }
}

/**
 * 零 DOM 会话状态桥接器：挂入 `conversation.input.dock`，将真实 `useSession` / `useChat` /
 * `modelDirectories` 阵营状态转发给持久的 `ComposerMascotOverlay` 四宠舞台。
 */
export function createPetSessionBridge(React) {
  const h = React.createElement

  class BridgeBoundary extends React.Component {
    state = { failed: false }

    static getDerivedStateFromError() {
      return { failed: true }
    }

    render() {
      return this.state.failed ? null : this.props.children
    }
  }

  function BridgeInner({ useSession, useChat, ctx, sessionId }) {
    const sessionState = useSession(selectSessionState) ?? 'idle'
    const liveState = useChat(sessionState === 'running' ? selectLiveState : selectNoLiveState)
    const state = sessionState === 'running' ? (liveState ?? 'waiting') : sessionState
    const [camp, setCamp] = React.useState('deepseek')

    React.useEffect(() => {
      const service = ctx?.get?.('modelDirectories')
      if (!service || sessionId === undefined) {
        setCamp('deepseek')
        return undefined
      }
      let directory
      try {
        directory = service.directoryFor(sessionId)
      } catch {
        setCamp('deepseek')
        return undefined
      }
      const read = () => {
        try {
          const snap = directory.store.getSnapshot()
          const nextCamp = inferCampFromSnapshot(snap)
          setCamp(nextCamp)
          if (snap?.current?.model) {
            emitOpdEvent('model-shift', { provider: snap.current.provider, model: snap.current.model, sessionId })
          }
        } catch {
          setCamp('deepseek')
        }
      }
      read()
      const unsub = directory.store.subscribe(read)
      return () => {
        if (typeof unsub === 'function') unsub()
      }
    }, [ctx, sessionId])

    React.useEffect(() => {
      emitOpdEvent('pet-session', { sessionId, state, camp })
      emitOpdEvent('session-state', { sessionId, state, camp })
      if (state === 'tool') recordBondInteraction('files_changed', 'dragon')
    }, [sessionId, state, camp])

    React.useEffect(() => () => {
      emitOpdEvent('pet-session', { sessionId, state: 'idle', camp: 'deepseek' })
      emitOpdEvent('session-state', { sessionId, state: 'idle', camp: 'deepseek' })
    }, [sessionId])

    return null
  }

  return function PetSessionBridge({ controller, ctx, sessionId, useSession, useChat }) {
    const visible = React.useSyncExternalStore(controller.subscribe, () => controller.get().showPet)
    if (!visible || typeof useSession !== 'function') return null
    const hasChat = typeof useChat === 'function'
    return h(
      BridgeBoundary,
      { key: `${sessionId ?? ''}:${hasChat}` },
      h(BridgeInner, { useSession, useChat: hasChat ? useChat : selectNoLiveState, ctx, sessionId }),
    )
  }
}
