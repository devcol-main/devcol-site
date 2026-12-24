// Things to pick up on the shared island (each player has their own, new every day) and fishing.
import * as D from './data.js'

const SPOTS = { shell: 12, fruit: 8, flower: 10 }
const BITE_S = 1.5 // how long the float stays under

export function createGather(G, H) {
  const K = G.kit, L = G.L, P = G.player, scene = G.scenes.island, S = H.store
  const root = new G.THREE.Group(); scene.add(root)
  let spots = []

  // ---- where ----
  const clear = (x, z, m) => G.colliders.every(c => c.npc || Math.hypot(c.x - x, c.z - z) > c.r + m)
  const nearRing = (x, z) => [...L.ENTRANCES, ...L.WAYPOINTS, ...L.FUEL_CELLS, ...L.DOCKS, L.GARAGE, L.SHOP, L.REQUEST_SPOT].some(e => e.x !== undefined && Math.hypot(e.x - x, e.z - z) < 9)
  const main = L.LAND[0]
  const okBeach = (x, z) => { const h = G.heightAt(x, z); return h > 0.12 && h < 0.7 && G.waterAt(x, z) === 0 && clear(x, z, 0.8) && !nearRing(x, z) }
  const okGrass = (x, z) => G.world.scatterOk(x, z, 1.5) && clear(x, z, 1.4) && !nearRing(x, z)
  function find(r, ok, used, gap) {
    for (let i = 0; i < 900; i++) {
      const a = r() * 6.2832, d = Math.sqrt(r()), x = main.x + Math.cos(a) * d * main.rx, z = main.z + Math.sin(a) * d * main.rz
      if (ok(x, z) && used.every(u => Math.hypot(u.x - x, u.z - z) > gap)) return { x: +x.toFixed(2), z: +z.toFixed(2) }
    }
    return null
  }
  // Shells lie on a thin strip, so look along the shore instead of across the island.
  function shore(r, used) {
    for (let i = 0; i < 200; i++) {
      const a = r() * 6.2832
      for (let k = 1.02; k > 0.8; k -= 0.004) { const x = Math.cos(a) * main.rx * k, z = Math.sin(a) * main.rz * k; if (okBeach(x, z) && used.every(u => Math.hypot(u.x - x, u.z - z) > 9)) return { x: +x.toFixed(2), z: +z.toFixed(2) } }
    }
    return null
  }
  function plan(day) { // the same for the same player and day, so a reload changes nothing
    const out = [], r = D.daily(day, S.d.seed, 3)
    const put = (item, at) => { if (at) out.push({ n: out.length, item, ...at }) }
    for (let i = 0; i < SPOTS.shell; i++) put(D.weighted(D.SHELLS, r), shore(r, out))
    for (let i = 0; i < SPOTS.fruit; i++) put(D.FRUITS[(r() * D.FRUITS.length) | 0], find(r, okGrass, out, 12))
    for (let i = 0; i < SPOTS.flower; i++) put(D.FLOWERS[(r() * D.FLOWERS.length) | 0], find(r, okGrass, out, 7))
    return out
  }

  // ---- looks ----
  function model(item) {
    const g = new G.THREE.Group()
    if (item.kind === 'shell') {
      if (item.id === 'starfish') for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, m = K.add(g, K.cone(0.13, 0.42, 4), '#ff8f5a', Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.2); m.rotation.set(0, -a, -Math.PI / 2) } else if (item.id === 'conch') { K.add(g, K.cone(0.24, 0.6, 7), '#ffcaa8', 0, 0.2, 0).rotation.z = 1.2; K.add(g, K.ico(0.2), '#ffe2cf', -0.15, 0.17, 0) } else {
        const c = { cockle: '#f3ead8', clam: '#d9c3a0', scallop: '#ff9f8a', pearl: '#cfd8e8' }[item.id]
        const s = K.add(g, K.ico(0.3), c, 0, 0.1, 0); s.scale.set(1, 0.45, 0.85)
        for (let i = -1; i < 2; i++) K.add(g, K.box(0.05, 0.05, 0.4), '#ffffff', i * 0.14, 0.22, 0).rotation.y = i * 0.3
        if (item.id === 'pearl') K.add(g, K.ico(0.1, 1), K.glow('#ffffff', 0.5), 0, 0.27, 0.12)
      }
      g.scale.setScalar(1.25)
    } else if (item.kind === 'fruit') {
      K.add(g, K.cyl(0.09, 0.13, 0.8, 6), '#9a6a45', 0, 0.4, 0); K.add(g, K.ico(0.72), '#4fbf5e', 0, 1.2, 0)
      g.userData.pick = new G.THREE.Group(); g.add(g.userData.pick)
      for (const [x, y, z] of [[0.55, 1.1, 0.35], [-0.5, 1.3, 0.42], [0.05, 0.85, 0.68], [0.3, 1.65, 0.4], [-0.45, 0.95, -0.5]]) K.add(g.userData.pick, K.ico(0.15, 1), item.color, x, y, z)
    } else {
      for (const [x, z, y] of [[0, 0, 0.62], [0.24, 0.12, 0.46], [-0.2, 0.16, 0.5]]) { K.add(g, K.cyl(0.03, 0.03, y, 4), '#4aa35a', x, y / 2, z); K.add(g, K.ico(item.id === 'lavender' ? 0.1 : 0.15), item.color, x, y + 0.05, z); K.add(g, K.ico(0.06), '#ffe08a', x, y + 0.08, z + 0.12) }
    }
    return g
  }
  function clearSpots() { for (const s of spots) { s.ring.remove(); s.g.removeFromParent(); s.g.traverse(o => o.geometry && o.geometry.dispose()) } spots = [] }
  function lay() {
    clearSpots()
    const day = S.today()
    H.planned = plan(day)
    for (const p of H.planned) {
      const taken = S.d.taken.includes(p.n)
      if (taken && p.item.kind !== 'fruit') continue
      const g = model(p.item)
      g.position.set(p.x, G.heightAt(p.x, p.z), p.z); g.rotation.y = p.n * 1.7
      if (g.userData.pick) g.userData.pick.visible = !taken
      root.add(g)
      const s = { ...p, g, gone: taken }
      s.ring = G.interact.add({ id: 'pick-' + p.n, x: p.x, z: p.z, r: p.item.kind === 'fruit' ? 2.6 : 2, ring: false, enabled: () => !s.gone && !H.fishing(), label: 'Pick up ' + p.item.name, onUse: () => pick(s) })
      spots.push(s)
    }
    laid = day
  }
  let laid = -1
  function pick(s) {
    if (s.gone) return
    if (laid !== S.day) { lay(); return } // midnight passed while standing here
    if (!S.add(s.item.id, 1)) { G.ui.toast('Your bag cannot hold more of these.'); return }
    s.gone = true
    S.d.taken.push(s.n); S.changed()
    if (s.g.userData.pick) s.g.userData.pick.visible = false; else s.g.visible = false
    G.emit('sfx', s.item.kind === 'fruit' ? 'harvest' : 'pickup')
    H.got(s.item)
  }

  // ---- fishing: cast, wait, pull when the float goes under. One button; the float and a big mark show it, not only a sound ----
  let state = 'idle', t = 0, bite = 0, spot = null, from = null, fish = null
  const float = new G.THREE.Group()
  K.add(float, K.ico(0.16, 1), '#e2473f', 0, 0.06, 0); K.add(float, K.ico(0.13, 1), '#ffffff', 0, -0.06, 0); K.add(float, K.cyl(0.02, 0.02, 0.3, 4), '#2b2320', 0, 0.25, 0)
  float.scale.setScalar(1.5); float.visible = false; scene.add(float)
  const rod = new G.THREE.Group(); K.add(rod, K.cyl(0.025, 0.05, 2.6, 5), '#8a5a3c', 0, 1.3, 0); rod.rotation.x = 0.9; rod.visible = false
  const hand = new G.THREE.Group(); hand.add(rod); scene.add(hand)
  const line = new G.THREE.Line(new G.THREE.BufferGeometry().setFromPoints([new G.THREE.Vector3(), new G.THREE.Vector3()]), new G.THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }))
  line.frustumCulled = false; line.visible = false; scene.add(line)
  let mark = null, show = null
  const wet = (x, z) => G.heightAt(x, z) < G.waterAt(x, z) - 0.25
  function water() { // a spot of water in front of the player, 4 to 7 m away
    if (P.y > 6) return null
    for (const a of [0, 0.35, -0.35, 0.8, -0.8]) for (const d of [5, 6.5, 4, 8]) {
      const x = P.x + Math.sin(P.h + a) * d, z = P.z + Math.cos(P.h + a) * d
      if (wet(x, z)) return { x, z, y: G.waterAt(x, z), where: G.waterAt(x, z) > 0 ? 'lake' : 'sea' }
    }
    return null
  }
  let sense = 0, near = null
  const ring = G.interact.add({
    id: 'fishing', x: 0, z: 0, r: 3, ring: false, enabled: () => H.outside() && (state !== 'idle' || !!near),
    label: () => (state === 'idle' ? 'Cast a line' : state === 'bite' ? 'Pull!' : 'Reel in'), hint: () => (state === 'wait' ? 'Wait until the float goes under' : ''),
    onUse: use,
  })
  function use() {
    if (state === 'idle') {
      const w = water(); if (!w) return
      spot = w; from = { x: P.x, z: P.z }; state = 'wait'; t = 0; bite = 2 + Math.random() * 4.5
      P.h = Math.atan2(w.x - P.x, w.z - P.z)
      float.position.set(w.x, w.y, w.z); float.visible = rod.visible = line.visible = true
      G.emit('sfx', 'cast'); setTimeout(() => state === 'wait' && G.emit('sfx', { name: 'plop', x: w.x, z: w.z }), 350)
    } else if (state === 'bite') {
      const night = !!(G.clock && G.clock.isNight), today = D.todaysFish(S.day)
      const list = D.FISH.filter(f => f.where === spot.where && (f.time === 'any' || f.time === (night ? 'night' : 'day'))).map(f => ({ ...f, weight: f.weight * (f.id === today.id ? 3 : 1) }))
      fish = D.ITEM[D.weighted(list, Math.random).id]
      stop()
      if (!S.add(fish.id, 1)) { G.ui.toast('Your bag cannot hold more of these.'); return }
      G.emit('sfx', 'catch'); H.got(fish); hold(fish)
    } else stop()
  }
  function stop() {
    state = 'idle'; float.visible = rod.visible = line.visible = false
    if (mark) { mark.remove(); mark = null }
  }
  // The catch, held up for a moment.
  function hold(f) {
    if (show) show.g.removeFromParent()
    const g = new G.THREE.Group(), c = { goldcarp: '#ffc83d', squid: '#ff9fb0', seabream: '#ff7d6b', puffer: '#ffe08a', eel: '#6b5a4a', carp: '#c98a4a', catfish: '#5a6478', perch: '#8fbf5a' }[f.id] || '#7fa8d8'
    const b = K.add(g, K.ico(0.5, 1), c, 0, 0, 0); b.scale.set(0.45, f.id === 'puffer' ? 1 : 0.6, 1)
    const tail = K.add(g, K.cone(0.28, 0.4, 4), c, 0, 0, -0.6); tail.rotation.x = Math.PI / 2; tail.scale.x = 0.3
    K.add(g, K.ico(0.07, 1), '#ffffff', 0.18, 0.1, 0.3); K.add(g, K.ico(0.07, 1), '#ffffff', -0.18, 0.1, 0.3)
    g.scale.setScalar(Math.max(0.5, f.size)); scene.add(g); show = { g, t: 1.8 }
  }
  const tip = new G.THREE.Vector3()
  function update(dt) {
    if (show) { show.t -= dt; show.g.position.set(P.x, P.y + 2.7, P.z); show.g.rotation.y += dt * 2.5; if (show.t <= 0 || P.scene !== 'island') { show.g.removeFromParent(); show = null } }
    if (!H.outside()) { if (state !== 'idle') stop(); return }
    if ((sense -= dt) <= 0) { sense = 0.2; near = state === 'idle' ? water() : near; if (laid !== S.day) lay() }
    // Sits just inside its own edge, so any real ring nearby wins the prompt.
    ring.def.x = P.x + 2.95; ring.def.z = P.z
    if (state === 'idle') return
    if (Math.hypot(P.x - from.x, P.z - from.z) > 0.6) { stop(); return } // walking away reels in
    t += dt
    if (state === 'wait' && t > bite) {
      state = 'bite'; t = 0; G.emit('sfx', { name: 'bite', x: spot.x, z: spot.z })
      mark = G.ui.label3d('bite', { scene: 'island', x: spot.x, y: spot.y + 1.6, z: spot.z, text: '!', sub: '', cls: 'bite', max: 60 })
    } else if (state === 'bite' && t > BITE_S) { stop(); G.ui.toast('It got away. Pull when the float goes under.'); return }
    const nib = state === 'wait' && bite - t < 1.2 ? Math.max(0, Math.sin(t * 9)) * 0.08 : 0
    float.position.y = spot.y + (state === 'bite' ? -0.45 + Math.sin(t * 30) * 0.06 : Math.sin(G.time * 2.4) * 0.05 - nib)
    hand.position.set(P.x + Math.cos(P.h) * -0.35, P.y + 1, P.z + Math.sin(P.h) * 0.35); hand.rotation.y = P.h
    rod.rotation.x = state === 'bite' ? 0.5 + Math.sin(t * 40) * 0.04 : 0.9
    rod.updateWorldMatrix(true, false); tip.set(0, 2.6, 0).applyMatrix4(rod.matrixWorld)
    const a = line.geometry.attributes.position; a.setXYZ(0, tip.x, tip.y, tip.z); a.setXYZ(1, float.position.x, float.position.y + 0.4, float.position.z); a.needsUpdate = true
  }
  G.on('home-replaced', () => { laid = -1 })
  G.on('scene', stop)
  return { update, lay, plan, use, get state() { return state }, get spots() { return spots }, water }
}
