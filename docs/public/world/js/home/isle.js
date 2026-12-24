// The personal island and the room in its house: two scenes with their own coordinates (layout.js ISLE, ROOM).
// The walker and the pet are the normal ones; G.place lends them this ground (see modes/walk.js). Sky, light and sea are
// the main island's own objects, moved here while it is shown, so the time of day is the same everywhere.
// H.isle = { places: { out, room }, view, show(view), go(), leave(), refresh() }. `view` is null for the visitor's own island,
// or another player's { plots, out, room, paint } while visiting (js/home/visit.js).
import * as THREE from '../../vendor/three.module.min.js'
import * as D from './data.js'
import { createSet, solids, plot, crop } from './furniture.js'
import { el } from './panels.js'

export const ROOFS = ['#ff7a5c', '#5aa9e6', '#57c06a', '#f2b632', '#a184e8', '#4a5468']

export function createIsle(G, H) {
  const K = G.kit, L = G.L, I = L.ISLE, P = G.player, S = H.store, T = G.t
  const scene = new THREE.Scene(), room = new THREE.Scene()
  scene.fog = G.scenes.island.fog
  let view = null
  const data = () => view || S.d
  const mine = () => !view

  // ---- ground ----
  const heightAt = (x, z) => { const t = Math.min(1, Math.max(0, (Math.hypot(x, z) - I.flat) / 13)); return I.h - 2.7 * t * t * (3 - 2 * t) }
  {
    const pos = [], col = [], c = new THREE.Color(), seg = 64, rs = [0, 4, 8, 12, 16, 20, 23, 25, 27, 29, 31, 33.5, 37, 60]
    const at = (r, i) => { const a = i / seg * 6.28319, w = r > 24 ? r + Math.sin(a * 5) * 0.35 + Math.sin(a * 3 + 1) * 0.4 : r, x = Math.cos(a) * w, z = Math.sin(a) * w; return [x, r > 50 ? -5 : heightAt(x, z), z] }
    const rnd = K.rng(5)
    for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < seg; i++) {
      const a = at(rs[j], i), b = at(rs[j], i + 1), p = at(rs[j + 1], i), q = at(rs[j + 1], i + 1)
      for (const t of j ? [[a, b, p], [b, q, p]] : [[a, q, p]]) {
        c.set(rs[j] < 25 ? '#7fd35f' : rs[j] < 31 ? '#f3dfa2' : '#d9c48e'); c.offsetHSL(0, 0, (rnd() - 0.5) * 0.025)
        for (const v of t) { pos.push(...v); col.push(c.r, c.g, c.b) }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })); m.receiveShadow = true; scene.add(m)
  }
  const colliders = [], roomColliders = []
  const NS = K.NATURE_SCALE
  I.trees.forEach(([x, z, k], i) => { [K.tree, K.palm, K.pine][k](scene, x, heightAt(x, z), z, NS, (i * 0.37 + 0.2) % 1); colliders.push({ x, z, r: 0.5 }) })
  ;[[-14, 21, 0.8], [17, 19.5, 1.1], [-25.5, -11, 1]].forEach(([x, z, s], i) => { K.rock(scene, x, heightAt(x, z) + 0.2, z, s, i * 0.3); colliders.push({ x, z, r: s }) })
  for (let z = 20; z > -9; z -= 1.9) { const m = K.add(scene, K.cyl(0.55, 0.6, 0.08, 7), '#efd596', Math.sin(z * 1.7) * 0.25, I.h + 0.02, z); m.castShadow = false }

  // ---- rowing boats: one at each shore ----
  function rowboat(parent, x, y, z, h) {
    const g = K.grp(parent, x, y, z, h)
    K.add(g, K.box(1.5, 0.3, 3.4), '#a9744a', 0, 0.12, 0); for (const s of [-1, 1]) K.add(g, K.box(0.14, 0.5, 3.6), '#e2574c', s * 0.8, 0.38, 0)
    K.add(g, K.box(1.6, 0.5, 0.14), '#e2574c', 0, 0.38, -1.8); const bow = K.add(g, K.cone(0.98, 1.1, 4), '#e2574c', 0, 0.36, 2.2); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.z = 0.42
    for (const q of [-0.7, 0.6]) K.add(g, K.box(1.5, 0.1, 0.4), '#fff3dc', 0, 0.5, q)
    for (const s of [-1, 1]) { const o = K.add(g, K.box(0.08, 0.08, 2.4), '#fff3dc', s * 1.25, 0.6, 0.2); o.rotation.set(0.1, s * 0.9, 0) }
    return g
  }
  const ferryMan = (parent, x, y, z, h) => { const c = K.character({ shirt: '#5aa9e6', pants: '#34446b', hair: '#d8d3c8', hat: 'cap', hatColor: '#ffffff', backpack: 'none' }); c.group.scale.setScalar(K.CHAR_SCALE); c.group.position.set(x, y, z); c.group.rotation.y = h; c.pose(0, 0); parent.add(c.group) }
  const F = L.FERRY, main = G.scenes.island, fs = Math.sin(F.h), fc = Math.cos(F.h)
  const boats = [rowboat(main, F.x + fs * 6, 0, F.z + fc * 6, F.h), rowboat(scene, I.boat.x, 0, I.boat.z + 5, I.boat.h)]
  ferryMan(main, F.x + fc * 2.2, G.heightAt(F.x + fc * 2.2, F.z - fs * 2.2), F.z - fs * 2.2, F.h + Math.PI)
  G.addCollider(F.x + fc * 2.2, F.z - fs * 2.2, 0.45)
  ferryMan(scene, 2.4, heightAt(2.4, 26), 26, Math.PI); colliders.push({ x: 2.4, z: 26, r: 0.45 })
  G.ui.label3d('ferry', { scene: 'island', x: F.x, y: G.heightAt(F.x, F.z) + 3.4, z: F.z, text: 'Rowing boat', sub: 'To your own island', max: 120, cls: '' })

  // ---- house ----
  let house = null, painted = -1
  function paint() {
    const p = data().paint
    if (p === painted) return
    painted = p
    if (house) { house.removeFromParent(); house.traverse(o => o.geometry && o.geometry.dispose()) }
    house = K.house(scene, I.house.x, I.h, I.house.z, 0, 2.2, ROOFS[p])
    if (G.world.winMat) house.traverse(o => { if (o.isMesh && o.material === K.mat('#8fd3ff')) o.material = G.world.winMat })
  }
  const houseBox = { x: I.house.x, z: I.house.z, w: 3.4, d: 3 }

  // ---- the room ----
  const RS = L.ROOM.size, RH = RS / 2
  room.background = new THREE.Color('#2b3350')
  {
    for (let i = 0; i < RS; i++) { const m = K.add(room, K.box(RS, 0.1, 0.98), i % 2 ? '#c9935f' : '#d29d69', 0, -0.05, -RH + 0.5 + i); m.castShadow = false }
    const wall = (w, x, z, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.2), K.mat(c)); m.position.set(x, 1.6, z); m.rotation.y = ry; m.receiveShadow = true; room.add(m); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.3), K.mat('#fff9ee')); b.position.set(x + Math.sin(ry) * 0.02, 0.15, z + Math.cos(ry) * 0.02); b.rotation.y = ry; room.add(b) }
    wall(RS, 0, -RH, 0, '#ffe9c9'); wall(RS, 0, RH, Math.PI, '#ffe9c9'); wall(RS, -RH, 0, Math.PI / 2, '#ffdfb5'); wall(RS, RH, 0, -Math.PI / 2, '#ffdfb5')
    for (const x of [-2, 2]) { K.add(room, K.box(1.5, 1.3, 0.08), '#fff9ee', x, 1.9, -RH + 0.02).castShadow = false; K.add(room, K.box(1.25, 1.05, 0.1), K.glow('#a9dcff', 0.5), x, 1.9, -RH + 0.03).castShadow = false }
    K.add(room, K.box(1.6, 0.04, 0.8), '#4f7a5c', L.ROOM.door.x, 0.02, L.ROOM.door.z).castShadow = false
    room.add(new THREE.HemisphereLight('#fff6e8', '#d9b48a', 1.25))
  }
  const lamp = new THREE.DirectionalLight('#fff0d6', 1.7)
  lamp.position.set(-4, 11, 6); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.05
  { const c = lamp.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.near = 1; c.far = 24 }
  room.add(lamp, lamp.target)

  // ---- what stands where ----
  const inRect = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1
  const fx = i => I.field.x + (i % I.field.cols) * I.field.gap, fz = i => I.field.z + ((i / I.field.cols) | 0) * I.field.gap
  const places = {
    out: {
      id: 'out', sceneId: 'home', scene, floor: heightAt, max: D.LIMIT.out, list: () => data().out,
      free: (x, z) => Math.hypot(x, z) < 26 && !inRect(x, z, -4, 4, -18, -10.5) && !inRect(x, z, -2, 2, -11, -7) && !inRect(x, z, fx(0) - 1.2, fx(3) + 1.2, fz(0) - 1.2, fz(15) + 1.2) && !inRect(x, z, -3, 4, 20, 30) && colliders.every(c => Math.hypot(c.x - x, c.z - z) > c.r + 0.6),
    },
    room: { id: 'room', sceneId: 'house', scene: room, floor: () => 0, max: D.LIMIT.room, list: () => data().room, free: (x, z) => Math.abs(x) < RH && Math.abs(z) < RH && !inRect(x, z, -1, 1, 2.4, 5) },
  }
  for (const k in places) { const p = places[k]; p.set = createSet(p.scene, p.floor); p.boxes = []; p.skip = -1 }
  function furnish() {
    for (const k in places) {
      const p = places[k], list = p.list().filter((e, i) => i !== p.skip)
      p.set.sync(list)
      p.boxes = list.flatMap(solids)
      if (k === 'out') p.boxes.push(houseBox)
    }
  }
  const BODY = 0.4
  function push(boxes, x, z) { // out of every rectangle, by the shortest way
    for (let n = 0; n < 3; n++) for (const b of boxes) {
      const dx = x - b.x, dz = z - b.z, w = b.w + BODY, d = b.d + BODY
      if (Math.abs(dx) >= w || Math.abs(dz) >= d) continue
      if (w - Math.abs(dx) < d - Math.abs(dz)) x = b.x + (dx < 0 ? -w : w); else z = b.z + (dz < 0 ? -d : d)
    }
    return [x, z]
  }
  const flat = () => 0
  const ground = {
    home: { scene, heightAt, waterAt: flat, groundAt: heightAt, colliders, slide: (x, z) => push(places.out.boxes, x, z) },
    house: { scene: room, heightAt: () => 1, waterAt: flat, groundAt: flat, colliders: roomColliders, camera: { kind: 'follow', yaw: 0, pitch: 0.82, dist: 11.5, lookY: 1.2 }, slide(x, z) { const s = push(places.room.boxes, x, z), m = RH - BODY; return [Math.max(-m, Math.min(m, s[0])), Math.max(-m, Math.min(m, s[1]))] } },
  }

  // ---- field ----
  const field = new THREE.Group(); scene.add(field)
  let drawn = ''
  const stage = p => { const day = S.day, g = D.grown(p, day), n = D.ITEM[p.c].days; return g >= n ? 3 : g === 0 ? 0 : g / n < 0.5 ? 1 : 2 }
  const price = () => D.PLOT_PRICE * (S.d.plots.length - D.LIMIT.startPlots + 1)
  function grow() {
    const plots = data().plots, key = S.day + '|' + mine() + JSON.stringify(plots)
    if (key === drawn) return
    drawn = key
    field.clear()
    const put = (m, i) => { m.position.set(fx(i), I.h, fz(i)); field.add(m) }
    plots.forEach((p, i) => { put(plot(p && p.w >= S.day ? 'wet' : 'soil'), i); if (p) put(crop(p.c, stage(p)), i) })
    if (mine() && plots.length < D.LIMIT.plots) put(plot('sale'), plots.length)
  }
  const seeds = G.ui.createPanel('seeds', 'Plant')
  let target = 0
  seeds.onOpen = () => {
    const own = D.SEEDS.filter(i => S.count(i.id))
    seeds.body.replaceChildren(own.length
      ? el('ul', { class: 'hm-grid' }, own.map(i => H.panels.card(i, '×' + S.count(i.id) + ' · ' + D.ITEM[i.crop].days + T(' days'), el('button', { type: 'button', 'aria-label': T('Plant') + ' ' + H.nameOf(i), onclick: () => sow(i) }, T('Plant')))))
      : el('p', null, T('You have no seeds. The shop on the plaza sells them.')))
  }
  function sow(i) {
    if (S.d.plots[target] || target >= S.d.plots.length || !S.take(i.id)) return
    S.d.plots[target] = { c: i.crop, s: 0, w: 0, b: 0, f: 0 }; S.changed()
    G.emit('sfx', 'plant'); seeds.close()
  }
  const plotLabel = i => {
    const plots = data().plots, p = plots[i], day = S.day
    if (!mine()) return p && D.thirsty(p, day) && p.f !== day && H.canHelp && H.canHelp(i) ? 'Water ' + D.ITEM[p.c].name : ''
    if (i === plots.length) return 'Buy this plot'
    if (i > plots.length) return ''
    if (!p) return 'Plant'
    if (D.ripe(p, day)) return 'Harvest ' + D.ITEM[p.c].name
    return D.thirsty(p, day) ? 'Water ' + D.ITEM[p.c].name : ''
  }
  function tend(i) {
    const plots = data().plots, p = plots[i], day = S.day
    if (!mine()) { if (H.help) H.help(i); return }
    if (i === plots.length) {
      if (i >= D.LIMIT.plots) return
      if (!S.pay(price())) { G.ui.toast('Not enough coins.'); G.emit('sfx', 'error'); return }
      plots.push(null); S.changed(); G.emit('sfx', 'coin')
    } else if (!p) { target = i; seeds.open() } else if (D.ripe(p, day)) {
      const n = S.add(p.c, D.YIELD + p.b)
      if (!n) { G.ui.toast('Your bag cannot hold more of these.'); return }
      plots[i] = null; S.changed(); G.emit('sfx', 'harvest'); G.ui.toast('Got: ' + D.ITEM[p.c].name + ' ×' + n)
    } else if (D.thirsty(p, day)) { p.s++; p.w = day; S.changed(); G.emit('sfx', 'water') }
  }
  G.registerScene('home', { scene, defaultMode: 'walk', enter() { G.place = ground.home; scene.add(...G.world.backdrop); refresh(); document.body.classList.add('at-home') }, exit() { G.place = null; G.scenes.island.add(...G.world.backdrop); document.body.classList.remove('at-home') } })
  let sun = null
  G.registerScene('house', {
    scene: room, defaultMode: 'walk',
    enter() { G.place = ground.house; sun = G.sun; lamp.castShadow = sun.castShadow; G.sun = lamp; refresh(); document.body.classList.add('at-home') },
    exit() { G.place = null; sun.castShadow = lamp.castShadow; G.sun = sun; document.body.classList.remove('at-home') },
  })
  const here = () => !(H.deco && H.deco.on)
  for (let i = 0; i < D.LIMIT.plots; i++) G.interact.add({ id: 'plot-' + i, scene: 'home', x: fx(i), z: fz(i), y: I.h, r: 1.45, ring: false, enabled: () => here() && !!plotLabel(i), label: () => plotLabel(i), hint: () => (mine() && i === data().plots.length ? price() + ' coins' : ''), onUse: () => tend(i) })

  // ---- coming and going ----
  let told = false
  async function go() {
    const ok = await G.switchScene('home', I.arrive)
    if (ok && mine() && !G.save.setting('isle_seen')) { G.save.setting('isle_seen', 1); if (!told) { told = true; G.ui.hint('This island is yours. Plant seeds in the field, water them once a day, and press Decorate to place furniture.') } }
    return ok
  }
  const leave = () => G.switchScene('island', { x: F.x - fs * 1.5, z: F.z - fc * 1.5, h: F.h + Math.PI })
  G.interact.add({ id: 'ferry', x: F.x, z: F.z, r: 3, ring: '#5fe3a1', label: 'Row to my island', onUse: () => { G.emit('sfx', 'boat'); go() } })
  G.interact.add({ id: 'ferry-back', scene: 'home', x: I.boat.x, z: I.boat.z - 0.6, y: heightAt(0, 26), r: 2.4, ring: '#5fe3a1', enabled: here, label: 'Row back', onUse: () => (H.leaveVisit && !mine() ? H.leaveVisit() : leave()) })
  G.interact.add({ id: 'door', scene: 'home', x: I.door.x, z: I.door.z, y: I.h, r: 1.7, enabled: here, label: 'Go inside', onUse: () => { G.emit('sfx', 'open'); G.switchScene('house', { x: L.ROOM.door.x, z: 2.4, h: Math.PI }) } })
  G.interact.add({ id: 'door-out', scene: 'house', x: L.ROOM.door.x, z: L.ROOM.door.z, y: 0, r: 1, enabled: here, label: 'Go outside', onUse: () => { G.emit('sfx', 'open'); G.switchScene('home', { x: I.door.x, z: I.door.z + 1.2, h: 0 }) } })
  G.surfaceAt = (x, z) => (P.scene === 'house' ? 'wood' : P.scene === 'home' ? (heightAt(x, z) < 1.05 ? 'sand' : 'grass') : null)

  function refresh() { paint(); grow(); furnish() }
  let last = null
  G.on('home', () => { if (!mine() || (P.scene !== 'home' && P.scene !== 'house')) return; grow(); paint(); const k = JSON.stringify([S.d.out, S.d.room]); if (k !== last) { last = k; furnish() } })
  G.on('home-replaced', refresh)
  let t = 0
  return {
    places, ground, get view() { return view }, mine, go, leave, refresh, furnish, tend, plotLabel, sow, price,
    show(v) { view = v; refresh() },
    update(dt) {
      boats[P.scene === 'home' ? 1 : 0].position.y = Math.sin(G.time * 1.3) * 0.07
      if ((t += dt) > 1) { t = 0; if (P.scene === 'home') { S.today(); grow() } }
    },
  }
}
