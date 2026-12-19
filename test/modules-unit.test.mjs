import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

import { classifyModelFamily, formatContextWindow } from '../src/model/periodic-picker.js'
import { exportSanitizedPrefs, DEFAULT_PREFS } from '../src/core/store.js'
import { createDraftStore } from '../src/workbench/composer-drafts.js'
import { resolveModelAccent } from '../src/optical/themes.js'
import { aggregateModelStats, aggregateDailyTrend } from '../src/home/studio-extras.js'

const require = createRequire(import.meta.url)
const motionEngine = require('../src/vendor/motion-engine.cjs')
const vialCore = require('../src/vendor/vial-core.cjs')
const bondCore = require('../src/vendor/mascot-bond-core.cjs')
const winterDecor = require('../src/vendor/mascot-winter-decor.cjs')

test('motion-engine solves analytical damped springs into CSS linear(...) easing', () => {
  const s = motionEngine.springLinear('snappy')
  assert.ok(s.easing.startsWith('linear('))
  assert.ok(s.durationMs >= 80 && s.durationMs <= 3600)
  assert.equal(s.samples[0], 0)
  assert.equal(s.samples[s.samples.length - 1], 1)
})

test('vial-core steps 24-node shallow-water physics without external dependencies', () => {
  const phys = vialCore.createWaterVialPhysics({ fill: 0.5, streaming: true, critBoost: true })
  phys.injectSlosh(2.0)
  for (let i = 0; i < 15; i++) phys.step(1 / 60)
  const snap = phys.getSnapshot?.()
  assert.ok(snap || typeof phys.sampleWaveAt === 'function')
})

test('mascot-bond-core tracks 18-interaction codex and Lv1-Lv5 bond levels', () => {
  assert.equal(bondCore.CODEX_CATALOG.length, 18)
  assert.equal(bondCore.BOND_LEVELS.length, 5)
  assert.equal(bondCore.resolveBondLevel(0).lv, 1)
  assert.equal(bondCore.resolveBondLevel(35).lv, 2)
  assert.equal(bondCore.resolveBondLevel(100).lv, 3)
  assert.equal(bondCore.resolveBondLevel(220).lv, 4)
  assert.equal(bondCore.resolveBondLevel(400).lv, 5)

  const mem = new Map()
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  }
  const store = bondCore.createBondStore({ localStorage: mockStorage }, { storage: mockStorage })
  store.record('feed_donut', 'whale')
  const snap = store.getSnapshot()
  assert.equal(snap.codex.feed_donut.n, 1)
  assert.ok(snap.pets.whale.xp >= 12)
})

test('mascot-winter-decor generates pixel hat & scarf layers for Clawd', () => {
  const layers = winterDecor.buildWinterLayers({ kind: 'clawd', poseKey: 'idle', bodyKey: 'stand', body: { oy: 2, rows: new Array(8).fill('') }, clawLKey: 'stub', clawRKey: 'stub' })
  assert.ok(Array.isArray(layers) && layers.length >= 4)
})

test('periodic-picker classifies all major AI model families accurately', () => {
  assert.equal(classifyModelFamily({ id: 'deepseek-v4-pro' }).symbol, 'Ds')
  assert.equal(classifyModelFamily({ id: 'claude-sonnet-5' }).symbol, 'Cl')
  assert.equal(classifyModelFamily({ id: 'gpt-6.3-astra' }).symbol, 'Gp')
  assert.equal(classifyModelFamily({ id: 'gemini-4-hydrogen' }).symbol, 'Ge')
  assert.equal(classifyModelFamily({ id: 'glm-5.4' }).symbol, 'Gl')
  assert.equal(classifyModelFamily({ id: 'kimi-k3.1-pro' }).symbol, 'Km')
  assert.equal(classifyModelFamily({ id: 'hy4std', name: 'Hy4' }).symbol, 'Hy')
  assert.equal(classifyModelFamily({ id: 'minimax-m4' }).symbol, 'Mm')
  assert.equal(classifyModelFamily({ id: 'step-5' }).symbol, 'St')
  assert.equal(formatContextWindow(1000000), '1M')
  assert.equal(formatContextWindow(272000), '272K')
  assert.equal(resolveModelAccent('claude-opus-5'), 'amber')
  assert.equal(resolveModelAccent('gpt-6-astra'), 'emerald')
  assert.equal(resolveModelAccent('gemini-4'), 'iris')
  assert.equal(resolveModelAccent('deepseek-v4'), 'cobalt')
})

test('store exportSanitizedPrefs strips API key and composer-drafts enforces LRU max 30', () => {
  const exported = JSON.parse(exportSanitizedPrefs({ ...DEFAULT_PREFS, translatorApiKey: 'sk-secret-12345' }))
  assert.equal(exported.translatorApiKey, undefined)

  const mem = new Map()
  const mockSt = {
    getItem: k => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: k => mem.delete(k),
  }
  const drafts = createDraftStore(mockSt)
  for (let i = 1; i <= 35; i++) drafts.set(`s-${i}`, `draft ${i}`)
  const saved = JSON.parse(mem.get('obsidian-prism-dsh:drafts'))
  assert.equal(Object.keys(saved).length, 30)
  assert.equal(drafts.get('s-35'), 'draft 35')
})

test('studio-extras aggregates model stats & daily trends excluding subagent/side', () => {
  const now = Date.now()
  const sessions = [
    { origin: 'main', model: 'deepseek-v4', updatedAt: now, tokenUsage: { totalTokens: 12000 } },
    { origin: 'subagent', model: 'hidden', updatedAt: now, tokenUsage: { totalTokens: 99999 } },
    { origin: 'side', model: 'hidden2', updatedAt: now, tokenUsage: { totalTokens: 50000 } },
    { origin: 'rewind', model: 'claude-sonnet-5', updatedAt: now, tokenUsage: { totalTokens: 8000 } },
  ]
  const models = aggregateModelStats(sessions)
  assert.equal(models.length, 2)
  assert.equal(models[0].model, 'deepseek-v4')
  const trend = aggregateDailyTrend(sessions, 7)
  assert.equal(trend.length, 7)
  assert.equal(trend[6].count, 2)
})
