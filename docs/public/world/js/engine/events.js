// Tiny event bus. Handlers must not throw; a throwing handler is isolated so it cannot break the frame.
export function createBus() {
  const map = new Map()
  return {
    on(ev, fn) {
      let a = map.get(ev)
      if (!a) map.set(ev, (a = []))
      a.push(fn)
      return () => this.off(ev, fn)
    },
    off(ev, fn) {
      const a = map.get(ev)
      if (!a) return
      const i = a.indexOf(fn)
      if (i >= 0) a.splice(i, 1)
    },
    emit(ev, data) {
      const a = map.get(ev)
      if (!a) return
      for (let i = 0; i < a.length; i++) {
        try { a[i](data) } catch (e) { setTimeout(() => { throw e }) }
      }
    },
  }
}
