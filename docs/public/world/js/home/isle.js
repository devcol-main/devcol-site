// The personal island and the room in its house: two scenes with their own coordinates (layout.js ISLE, ROOM).
// The walker and the pet are the normal ones; G.place lends them this ground (see modes/walk.js). Sky, light and sea are
// the main island's own objects, moved here while it is shown, so the time of day is the same everywhere.
// H.isle = { places: { out, room }, view, show(view), go(), leave(), refresh() }. `view` is null for the visitor's own island,
// or another player's { plots, out, room, paint } while visiting (js/online/visit.js).
import * as THREE from '../../vendor/three.module.min.js'
import * as D from './data.js'
import { createSet, solids, cells, plot, crop } from './furniture.js'
import { el } from './panels.js'
import * as A from './isle-art.js'

export function createIsle(G, H) {
  const K = G.kit, L = G.L, I = L.ISLE, P = G.player, S = H.store, T = G.t
  const scene = new THREE.Scene(), room = new THREE.Scene()
  scene.fog = G.scenes.island.fog
  let view = null
  const data = () => view || S.d
  const mine = () => !view

  // ---- ground ----
  const heightAt = (x, z) => { const t = Math.min(1, Math.max(0, (Math.hypot(x, z) - I.flat) / 13)); return I.h - 2.7 * t * t * (3 - 2 * t) }
  // What stands on it. Your own island has the DevCol look while the owner's code is active (world/character.js); every other one is plain.
  const colliders = [], roomColliders = [], ferry = { x: 2.4, z: 26, r: 0.45 }
  const owned = () => mine() && !!G.owner
  let set = null, style = null, wild = null, land = null
  function dress() {
    const o = owned()
    if (o === style) return
    style = o
    for (const g of [set && set.group, wild && wild.mesh, land]) if (g) { g.removeFromParent(); g.traverse(m => m.geometry && m.geometry.dispose()) }
    land = A.ground(heightAt, o); set = A.fixtures(I, heightAt, o); colliders.splice(0, colliders.length, ...set.colliders, ferry)
    wild = A.wild(heightAt, (x, z) => !A.paved(x, z) && !A.onDock(x, z) && Math.max(Math.abs(x - A.PLAZA.x), Math.abs(z - A.PLAZA.z)) > A.PLAZA.r + 0.5 && !inRect(x, z, -4.3, 4.3, -18, -9.6) && Math.abs(x) + (z > 10 || z < 0 ? 0 : 9) > 1.3 && !inRect(x, z, fx(0) - 1.1, fx(3) + 1.1, fz(0) - 1.1, fz(15) + 1.1) && !(z > -7 && z < -2.5 && x > -1 && x < 8) && colliders.every(c => Math.hypot(c.x - x, c.z - z) > c.r + 0.2))
    scene.add(land, set.group, wild.mesh)
  }
  const standAt = (x, z) => (A.onDock(x, z) ? A.DOCK.y : heightAt(x, z) + A.paved(x, z))
  scene.add(A.foam())

  // ---- rowing boats: one at each shore ----
  function rowboat(parent, x, y, z, h) { const g = K.grp(parent, x, y, z, h); g.add(A.boat()); return g }
  const ferryMan = (parent, x, y, z, h) => { const c = K.character({ shirt: '#5aa9e6', pants: '#34446b', hair: '#d8d3c8', hat: 'cap', hatColor: '#ffffff', outfit: 'hoodie', face: 'bold', backpack: 'none' }); c.group.scale.setScalar(K.CHAR_SCALE); c.group.position.set(x, y, z); c.group.rotation.y = h; c.pose(0, 0); parent.add(c.group) }
  const F = L.FERRY, main = G.scenes.island, fs = Math.sin(F.h), fc = Math.cos(F.h)
  const boats = [rowboat(main, F.x + fs * 6, 0, F.z + fc * 6, F.h), rowboat(scene, I.boat.x, 0, I.boat.z + 6.2, I.boat.h)]
  ferryMan(main, F.x + fc * 2.2, G.heightAt(F.x + fc * 2.2, F.z - fs * 2.2), F.z - fs * 2.2, F.h + Math.PI)
  G.addCollider(F.x + fc * 2.2, F.z - fs * 2.2, 0.45)
  ferryMan(scene, ferry.x, heightAt(ferry.x, ferry.z), ferry.z, Math.PI)
  G.ui.label3d('ferry', { scene: 'island', x: F.x, y: G.heightAt(F.x, F.z) + 3.4, z: F.z, text: 'Rowing boat', sub: 'To your own island', max: 120, cls: '' })

  // ---- house ----
  const HS = 1.45, smoke = A.smoke(); scene.add(smoke.mesh)
  let house = null, painted = ''
  function paint() {
    const p = data().paint, key = p + '|' + owned()
    if (key === painted) return
    painted = key
    if (house) { house.removeFromParent(); house.traverse(o => o.geometry && o.geometry.dispose()) }
    house = K.grp(scene, I.house.x, I.h, I.house.z, 0, HS)
    const t = new A.Art(0), b = A.bake(0.7, b => A.house(b, t, owned() && p === 0 ? A.OWNER_ROOF : A.ROOFS[p], owned()))
    b.mesh(house); t.mesh(house, false)
  }
  const houseBox = { x: I.house.x, z: I.house.z, w: 3.4, d: 3 }

  // ---- the room ----
  const RS = L.ROOM.size, RH = RS / 2
  room.background = new THREE.Color('#2b3350')
  const walls = A.room(RS, L.ROOM.door.x); room.add(walls.root, new THREE.HemisphereLight('#fff6e8', '#d9b48a', 1.25))
  const lamp = new THREE.DirectionalLight('#fff0d6', 1.7)
  lamp.position.set(-4, 11, 6); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.05
  { const c = lamp.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.near = 1; c.far = 24 }
  room.add(lamp, lamp.target)

  // ---- what stands where ----
  const inRect = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1
  const fx = i => I.field.x + (i % I.field.cols) * I.field.gap, fz = i => I.field.z + ((i / I.field.cols) | 0) * I.field.gap
  const places = {
    out: {
      id: 'out', sceneId: 'home', scene, floor: (x, z) => heightAt(x, z) + A.paved(x, z), max: D.LIMIT.out, list: () => data().out,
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
    const on = new Set(data().out.flatMap(e => cells(e)).map(([x, z]) => Math.floor(x) + ',' + Math.floor(z))) // wild plants step aside
    wild.clear((x, z) => on.has(Math.floor(x) + ',' + Math.floor(z)))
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
    home: { scene, heightAt, waterAt: flat, groundAt: standAt, colliders, slide: (x, z) => push(places.out.boxes, x, z) },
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
    if (!mine()) return H.canHelp && H.canHelp(i) ? 'Water ' + D.ITEM[p.c].name : ''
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
  G.registerScene('home', { scene, defaultMode: 'walk', enter() { G.place = ground.home; scene.add(...G.world.backdrop); draw(); document.body.classList.add('at-home') }, exit() { G.place = null; G.scenes.island.add(...G.world.backdrop); document.body.classList.remove('at-home') } })
  let sun = null
  G.registerScene('house', {
    scene: room, defaultMode: 'walk',
    enter() { G.place = ground.house; sun = G.sun; lamp.castShadow = sun.castShadow; G.sun = lamp; draw(); document.body.classList.add('at-home') },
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
  G.surfaceAt = (x, z) => (P.scene === 'house' ? 'wood' : P.scene === 'home' ? A.onDock(x, z) ? 'wood' : (heightAt(x, z) < 1.05 ? 'sand' : 'grass') : null)

  const home = () => P.scene === 'home' || P.scene === 'house'
  function draw() { dress(); paint(); grow(); furnish() } // on arrival: nothing of this is built for people who never come here
  function refresh() { if (home()) draw() }
  let last = null
  G.on('home', () => { if (!mine() || !home()) return; grow(); paint(); const k = JSON.stringify([S.d.out, S.d.room]); if (k !== last) { last = k; furnish() } })
  G.on('home-replaced', refresh); G.on('owner', refresh)
  let t = 0
  return {
    places, ground, get view() { return view }, mine, go, leave, refresh, furnish, tend, plotLabel, sow, price,
    show(v) { view = v; refresh() },
    update(dt) {
      boats[P.scene === 'home' ? 1 : 0].position.y = Math.sin(G.time * 1.3) * 0.07
      if (P.scene === 'home') { A.tick(G.time); set.tick(G.time); smoke.tick(G.time, I.house.x + A.SMOKE[0] * HS, I.h + A.SMOKE[1] * HS, I.house.z + A.SMOKE[2] * HS) } else if (P.scene === 'house') walls.tick(G.camera.position)
      if ((t += dt) > 1) { t = 0; if (P.scene === 'home') { S.today(); grow() } }
    },
  }
}
