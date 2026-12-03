// Standing rings. The nearest enabled ring around the player shows a prompt; the action key runs onUse.
// def: { id, x, z, y?, r, scene?='island', modes?=['walk'], label, hint?, onUse, onEnter?, onLeave?, enabled?,
//        ring?=true | '#hex' | false, ringHeight? }
// label / hint may be strings or functions returning strings (re-evaluated every frame while inside).
// Returns a handle { id, def, mesh, remove(), setColor(hex) }.
export function createInteract(G) {
  const list = []
  let current = null
  let lastLabel = null, lastHint = null, shown = false

  function add(def) {
    const h = { id: def.id, def, mesh: null, inside: false, remove() { remove(h) }, setColor(c) { if (h.mesh) h.mesh.userData.setColor(c) } }
    def.scene = def.scene || 'island'
    def.modes = def.modes || ['walk']
    if (def.ring !== false) {
      const y = def.y
      h.mesh = G.kit.groundRing(def.r, typeof def.ring === 'string' ? def.ring : '#ffcf4a', y !== undefined ? () => y : G.heightAt, def.x, def.z, { y })
      ;(G.scenes[def.scene] || G.scenes.island).add(h.mesh)
    }
    list.push(h)
    return h
  }

  function remove(h) {
    const i = list.indexOf(h)
    if (i >= 0) list.splice(i, 1)
    if (h.mesh && h.mesh.parent) h.mesh.parent.remove(h.mesh)
    if (current === h) { current = null; if (shown) { G.ui.clearPrompt(); shown = false } }
  }

  const str = v => (typeof v === 'function' ? v() : v)

  function update() {
    const p = G.player
    let best = null, bestD = 1e9
    for (let i = 0; i < list.length; i++) {
      const h = list[i], d = h.def
      const on = d.scene === p.scene && d.modes.indexOf(p.mode) >= 0 && (!d.enabled || d.enabled())
      if (h.mesh) {
        h.mesh.visible = d.scene === p.scene && (!d.enabled || d.enabled())
        if (h.mesh.visible) h.mesh.userData.update(G.time)
      }
      let inside = false
      if (on) {
        const dx = p.x - d.x, dz = p.z - d.z, dd = dx * dx + dz * dz
        if (dd < d.r * d.r && (d.y === undefined || Math.abs(p.y - d.y) < 8)) {
          inside = true
          if (dd < bestD) { bestD = dd; best = h }
        }
      }
      if (inside !== h.inside) {
        h.inside = inside
        if (inside) d.onEnter && d.onEnter(h)
        else d.onLeave && d.onLeave(h)
      }
    }
    if (best !== current) current = best
    const label = current && str(current.def.label)
    if (label) {
      const hint = str(current.def.hint)
      if (!shown || label !== lastLabel || hint !== lastHint) { G.ui.prompt(label, hint); shown = true; lastLabel = label; lastHint = hint }
      if (G.input.action && current.def.onUse) current.def.onUse(current)
    } else if (shown) { G.ui.clearPrompt(); shown = false }
  }

  return { add, remove, update, get current() { return current } }
}
