import bondCore from '../vendor/mascot-bond-core.cjs'
import winterDecor from '../vendor/mascot-winter-decor.cjs'
import { emitOpdEvent } from '../core/bus.js'

let storeInstance = null

export function getBondStore() {
  if (!storeInstance && typeof bondCore?.createBondStore === 'function') {
    storeInstance = bondCore.createBondStore(typeof window !== 'undefined' ? window : undefined)
  }
  return storeInstance
}

export function getCodexCatalog() {
  return Array.isArray(bondCore?.CODEX_CATALOG) ? bondCore.CODEX_CATALOG : []
}

export function getPetSpecies() {
  return Array.isArray(bondCore?.PET_SPECIES) ? bondCore.PET_SPECIES : ['clawd', 'cat', 'dragon', 'whale']
}

export function resolveBondLevel(xp) {
  return bondCore?.resolveBondLevel?.(xp) || { lv: 1, titleKey: 'mascotBondLv1', xp: 0, progress: 0 }
}

export function recordBondInteraction(interactionId, species = 'whale') {
  try {
    const store = getBondStore()
    if (!store?.record) return null
    const result = store.record(interactionId, species)
    emitOpdEvent('mascot-bond', { interactionId, species, result })
    return result
  } catch {
    return null
  }
}

export function getWinterDecorApi() {
  return winterDecor
}

export function setWinterDecorEnabled(enabled) {
  if (typeof globalThis === 'undefined') return
  if (enabled) {
    globalThis.__opdWinterDecor = winterDecor
    globalThis.__agPrismMascotWinterDecor = winterDecor
  } else {
    delete globalThis.__opdWinterDecor
    delete globalThis.__agPrismMascotWinterDecor
  }
}

export function getBondSnapshot() {
  try {
    const store = getBondStore()
    return store?.getSnapshot?.() || { v: 1, pets: { clawd: { xp: 0 }, cat: { xp: 0 }, dragon: { xp: 0 }, whale: { xp: 0 } }, codex: {} }
  } catch {
    return { v: 1, pets: { clawd: { xp: 0 }, cat: { xp: 0 }, dragon: { xp: 0 }, whale: { xp: 0 } }, codex: {} }
  }
}
