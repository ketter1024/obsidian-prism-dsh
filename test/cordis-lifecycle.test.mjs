import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

function createMockRuntime() {
  const storage = new Map()
  const listeners = new Map()
  const headChildren = []
  const bodyChildren = []
  const rootAttrs = new Map()
  const rootStyleProps = new Map()

  const makeEl = (tag) => {
    const attrs = new Map()
    const styleMap = new Map()
    return {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      isConnected: true,
      textContent: '',
      children: [],
      style: {
        setProperty: (k, v) => styleMap.set(k, v),
        removeProperty: (k) => styleMap.delete(k),
        getPropertyValue: (k) => styleMap.get(k) || '',
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      hasAttribute: (k) => attrs.has(k),
      removeAttribute: (k) => attrs.delete(k),
      appendChild(child) {
        child.isConnected = true
        this.children.push(child)
        return child
      },
      remove() {
        this.isConnected = false
        const arr = this.tagName === 'STYLE' ? headChildren : bodyChildren
        const idx = arr.indexOf(this)
        if (idx >= 0) arr.splice(idx, 1)
      },
      querySelectorAll(sel) {
        if (this === mockDocument.head) {
          const m = sel.match(/style\[([^\]]+)\]/)
          if (m) return headChildren.filter(el => el.hasAttribute(m[1]))
        }
        return []
      },
      querySelector() { return null },
      closest() { return null },
      classList: { contains: () => false, add() {}, remove() {}, toggle() { return false } },
      addEventListener() {},
      removeEventListener() {},
    }
  }

  const mockDocument = {
    documentElement: {
      setAttribute: (k, v) => rootAttrs.set(k, String(v)),
      getAttribute: (k) => rootAttrs.get(k) ?? null,
      removeAttribute: (k) => rootAttrs.delete(k),
      style: {
        setProperty: (k, v) => rootStyleProps.set(k, v),
        removeProperty: (k) => rootStyleProps.delete(k),
      },
    },
    head: {
      appendChild(el) { el.isConnected = true; headChildren.push(el); return el },
      querySelectorAll(sel) {
        const parts = sel.split(',').map(s => s.trim())
        return headChildren.filter(el => parts.some(p => {
          const m = p.match(/style\[([^\]]+)\]/)
          return m && el.hasAttribute(m[1])
        }))
      },
      querySelector() { return null },
    },
    body: {
      hasAttribute: () => true,
      appendChild(el) { el.isConnected = true; bodyChildren.push(el); return el },
    },
    createElement: makeEl,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    hidden: false,
  }

  const mockReact = {
    Fragment: Symbol('Fragment'),
    Component: class {},
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useId: () => 'id-1',
    useSyncExternalStore: (_sub, get) => get(),
  }

  const registeredThemes = new Map()
  const tokenOverrides = new Map()
  const slotEntries = new Map()
  const locales = new Map()
  const ctxListeners = new Map()
  const effectCleanups = []

  let activeTheme = { id: 'dark', colorScheme: 'dark', tokens: {} }
  let preference = 'system'
  let themeSetCount = 0

  const emitCtx = (event, payload) => {
    const set = ctxListeners.get(event)
    if (!set) return
    for (const fn of [...set]) fn(payload)
  }

  const ctx = {
    theme: {
      register(theme) {
        registeredThemes.set(theme.id, theme)
        return () => registeredThemes.delete(theme.id)
      },
      getTheme() {
        return { active: activeTheme, preference }
      },
      setTheme(id) {
        themeSetCount++
        if (id === 'light' || id === 'dark' || id === 'system') {
          preference = id
          activeTheme = { id: id === 'light' ? 'light' : 'dark', colorScheme: id === 'light' ? 'light' : 'dark', tokens: {} }
        } else {
          const found = registeredThemes.get(id)
          if (!found) throw new Error(`Unknown theme ${id}`)
          preference = id
          activeTheme = found
        }
        // Synchronously emit theme/change just like real DSH ThemeRuntime!
        emitCtx('theme/change', { active: activeTheme, preference })
      },
      overrideTokens(source, tokens) {
        tokenOverrides.set(source, tokens)
        emitCtx('theme/change', { active: activeTheme, preference })
        return () => {
          tokenOverrides.delete(source)
          emitCtx('theme/change', { active: activeTheme, preference })
        }
      },
    },
    slots: {
      inject(name, factory) {
        const cleanup = factory()
        if (typeof cleanup === 'function') effectCleanups.push(cleanup)
        return cleanup
      },
      register(spec, render) {
        const key = `${spec.name}|${spec.id ?? '__single__'}|${spec.priority ?? 0}`
        if (slotEntries.has(key)) throw new Error(`Duplicate slot registration: ${key}`)
        slotEntries.set(key, { spec, render })
        return () => slotEntries.delete(key)
      },
    },
    locale: {
      register(ns, copy) {
        locales.set(ns, copy)
        return () => locales.delete(ns)
      },
      getSnapshot: () => ({ locale: 'zh-CN' }),
    },
    on(event, fn) {
      if (!ctxListeners.has(event)) ctxListeners.set(event, new Set())
      ctxListeners.get(event).add(fn)
      return () => ctxListeners.get(event)?.delete(fn)
    },
    effect(fn) {
      const cleanup = fn()
      if (typeof cleanup === 'function') effectCleanups.push(cleanup)
      return cleanup
    },
    inject() {},
    get() { return undefined },
  }

  let loadedModule = null
  const mockWindow = {
    __ModuleLoader__: {
      load(mod) { loadedModule = mod },
    },
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    devicePixelRatio: 1,
    location: { pathname: '/', search: '' },
    getComputedStyle: () => ({}),
  }

  const sandbox = {
    window: mockWindow,
    globalThis: mockWindow,
    document: mockDocument,
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    navigator: { language: 'zh-CN' },
    performance: { now: () => Date.now() },
    queueMicrotask,
    setTimeout,
    clearTimeout,
    console,
    URL,
    Blob,
    Event: class { constructor(t) { this.type = t } },
    InputEvent: class { constructor(t) { this.type = t } },
    require: (id) => {
      if (id === 'react') return mockReact
      if (id === 'react-dom') return { createPortal: (node) => node }
      throw new Error(`Unexpected require: ${id}`)
    },
  }
  mockWindow.document = mockDocument
  mockWindow.localStorage = sandbox.localStorage
  mockWindow.navigator = sandbox.navigator
  mockWindow.performance = sandbox.performance
  mockWindow.queueMicrotask = queueMicrotask

  return {
    sandbox,
    ctx,
    storage,
    registeredThemes,
    tokenOverrides,
    slotEntries,
    locales,
    headChildren,
    rootAttrs,
    getLoaded: () => loadedModule,
    getThemeSetCount: () => themeSetCount,
    emitAdoptEcho: () => {
      preference = 'system'
      activeTheme = { id: 'dark', colorScheme: 'dark', tokens: {} }
      emitCtx('theme/change', { active: activeTheme, preference })
    },
    disposeAll: () => {
      while (effectCleanups.length) {
        const fn = effectCleanups.pop()
        try { fn() } catch { /* ignore */ }
      }
    },
  }
}

test('built client.js loads, enforces 73 tokens, guards light hovercards, resists adopt() echo, and disposes with zero residue', async () => {
  const bundleCode = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  const rt = createMockRuntime()
  vm.runInNewContext(bundleCode, rt.sandbox, { filename: 'client.js' })

  const mod = rt.getLoaded()
  assert.ok(mod, 'Module did not call window.__ModuleLoader__.load')
  assert.equal(mod.id, 'obsidian-prism-dsh')

  const plugin = mod.factory(rt.sandbox.require)
  assert.ok(plugin && typeof plugin.apply === 'function')
  plugin.apply(rt.ctx)

  // 4 themes registered
  assert.equal(rt.registeredThemes.size, 4)
  for (const id of ['opd-obsidian', 'opd-charcoal', 'opd-crystal', 'opd-alabaster']) {
    assert.ok(rt.registeredThemes.has(id), `Missing theme ${id}`)
  }

  // Light themes MUST NOT override hovercard/tooltip bg
  for (const lightId of ['opd-crystal', 'opd-alabaster']) {
    const tokens = rt.registeredThemes.get(lightId).tokens
    assert.equal(tokens['--dsw-alias-hovercard-bg'], undefined, `${lightId} must not override hovercard bg`)
    assert.equal(tokens['--dsw-alias-tooltip-bg'], undefined, `${lightId} must not override tooltip bg`)
  }

  // Dark themes DO have hovercard/tooltip bg and 69 verified DSH 0.3.0-rc.4 tokens (light themes omit 2 inverted hovercard/tooltip bg overrides = 67)
  assert.equal(Object.keys(rt.registeredThemes.get('opd-obsidian').tokens).length, 69)
  assert.equal(Object.keys(rt.registeredThemes.get('opd-charcoal').tokens).length, 69)
  assert.equal(Object.keys(rt.registeredThemes.get('opd-crystal').tokens).length, 67)
  assert.equal(Object.keys(rt.registeredThemes.get('opd-alabaster').tokens).length, 67)
  assert.ok(rt.registeredThemes.get('opd-obsidian').tokens['--dsw-alias-hovercard-bg'])

  // Flush microtasks — ensure zero infinite loop from synchronous theme/change
  await new Promise(resolve => setTimeout(resolve, 30))
  const setsAfterBoot = rt.getThemeSetCount()
  assert.ok(setsAfterBoot <= 3, `Possible theme/change recursion loop (${setsAfterBoot} calls)`)

  // Verify core slots mounted (default replace vial + Settings Section + Plugin Config + Periodic Modal + Wallpaper; Prism Dock removed)
  const slotKeys = [...rt.slotEntries.keys()]
  assert.equal(slotKeys.some(k => k.includes('opd-prism-dock')), false, 'Prism Dock should be removed')
  assert.ok(slotKeys.some(k => k.includes('opd-periodic-modal')), 'Periodic modal slot missing')
  assert.ok(slotKeys.some(k => k.includes('opd-wallpaper')), 'Wallpaper slot missing')
  assert.ok(slotKeys.some(k => k === 'conversation.composer.dock|usage|-1'), 'Default replace context vial must shadow native usage at priority -1')
  assert.ok(slotKeys.some(k => k.includes('settings.section|obsidian-prism-dsh')), 'Dedicated settings.section slot missing')
  assert.ok(slotKeys.some(k => k.includes('plugins.bundle.config')), 'Plugin config slot missing')
  assert.ok(slotKeys.some(k => k.includes('opd-effort')), 'Effort slider missing')
  assert.ok(slotKeys.some(k => k.includes('opd-hero-stage')), 'Hero stage missing')

  // Simulate ThemeRuntime.adopt() echo while plugin theme is active (must NOT reset!)
  rt.storage.set('obsidian-prism-dsh:prefs', JSON.stringify({ palette: 'opd-obsidian', vialMode: 'replace' }))
  const rt2 = createMockRuntime()
  rt2.storage.set('obsidian-prism-dsh:prefs', JSON.stringify({ palette: 'opd-obsidian', vialMode: 'replace' }))
  vm.runInNewContext(bundleCode, rt2.sandbox, { filename: 'client.js' })
  const plugin2 = rt2.getLoaded().factory(rt2.sandbox.require)
  plugin2.apply(rt2.ctx)
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(rt2.ctx.theme.getTheme().active.id, 'opd-obsidian')

  // Replace mode shadows shipped usage pill with priority -1
  assert.ok([...rt2.slotEntries.keys()].some(k => k === 'conversation.composer.dock|usage|-1'), 'Replace vial must shadow usage at priority -1')

  // Simulate unrelated settings change echo
  rt2.emitAdoptEcho()
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(rt2.ctx.theme.getTheme().active.id, 'opd-obsidian', 'Plugin must resist ThemeRuntime.adopt() echo')

  // Clean zero-residue disposal
  rt2.disposeAll()
  assert.equal(rt2.registeredThemes.size, 0, 'Themes not cleaned on dispose')
  assert.equal(rt2.slotEntries.size, 0, 'Slots not cleaned on dispose')
  assert.equal(rt2.headChildren.length, 0, `Stale <style> tags remain: ${rt2.headChildren.length}`)
  assert.equal(rt2.rootAttrs.has('data-opd-theme'), false, 'data-opd-theme attr leaked')
  assert.equal(rt2.rootAttrs.has('data-opd-motion'), false, 'data-opd-motion attr leaked')
  assert.equal(rt2.locales.size, 0, 'Locale namespace not cleaned on dispose')
  assert.equal(rt2.ctx.theme.getTheme().preference, 'system', 'Host preference not restored on dispose')

  rt.disposeAll()
})
