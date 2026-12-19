const listeners = new Map()

export function emitOpdEvent(type, payload) {
  const set = listeners.get(type)
  if (!set || set.size === 0) return
  for (const handler of [...set]) {
    try {
      handler(payload)
    } catch {
      /* isolate module listeners */
    }
  }
}

export function onOpdEvent(type, handler) {
  if (typeof handler !== 'function') return () => {}
  let set = listeners.get(type)
  if (!set) {
    set = new Set()
    listeners.set(type, set)
  }
  set.add(handler)
  return () => {
    const current = listeners.get(type)
    if (!current) return
    current.delete(handler)
    if (current.size === 0) listeners.delete(type)
  }
}

// Backwards-compatible aliases used by adapted vendor/UI helpers
export const emitFacetEvent = emitOpdEvent
export const onFacetEvent = onOpdEvent
