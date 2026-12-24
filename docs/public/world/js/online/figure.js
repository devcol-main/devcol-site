// Meshes for other players. A kit figure is about 20 small meshes; with 15 players on screen that is too many draw calls,
// so every rigid part is baked into one vertex-coloured mesh: 5 per person, 5 per pet, 1 per vehicle. One shared material.
import * as THREE from '../../vendor/three.module.min.js'
import { buildCar } from '../modes/car.js'
import { createBoat } from '../modes/boat-model.js'
import { buildPlane } from '../modes/plane-model.js'

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 })
const MAT2 = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide }) // sails

// Merge the meshes under `root` (its own transform excluded unless `own`) except the subtrees in `skip`.
// See-through parts are left out.
function bake(root, skip, own) {
  root.updateWorldMatrix(true, true)
  const inv = new THREE.Matrix4()
  if (!own) inv.copy(root.matrixWorld).invert()
  const pos = [], col = [], v = new THREE.Vector3(), m = new THREE.Matrix4()
  const walk = o => {
    if (skip && skip.includes(o)) return
    if (o.isMesh && !o.material.transparent) {
      const g = o.geometry, p = g.attributes.position, ix = g.index, c = o.material.color
      m.multiplyMatrices(inv, o.matrixWorld)
      for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) {
        v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m)
        pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b)
      }
    }
    for (const k of o.children) walk(k)
  }
  walk(root)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return geo
}
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat || MAT); m.castShadow = true; return m }

// -> { group, pivots, pose(phase, amt), dispose() }: same handles as kit.character, 1.8 m tall
export function person(K, look) {
  const ch = K.character(look), { body, l1, l2, a1, a2 } = ch.pivots, limbs = [l1, l2, a1, a2], geos = []
  for (const part of [body, ...limbs]) {
    const geo = bake(part, part === body ? limbs : null)
    for (const o of [...part.children]) if (!limbs.includes(o)) { part.remove(o); o.traverse(q => { if (q.isMesh) q.geometry.dispose() }) }
    part.add(mesh(geo)); geos.push(geo)
  }
  ch.group.scale.setScalar(K.CHAR_SCALE)
  return { group: ch.group, pivots: ch.pivots, pose: ch.pose, dispose() { ch.group.removeFromParent(); geos.forEach(g => g.dispose()) } }
}

const pets = {} // geometry per kind, shared and kept
export function petFigure(G, kind) {
  let s = pets[kind]
  if (!s) {
    const m = G.pet.model(kind), legs = [m.legsFL, m.legsFR, m.legsHL, m.legsHR]
    s = pets[kind] = {
      scale: m.root.scale.x, rigPos: m.rig.position.clone(), rig: bake(m.rig, legs),
      legs: legs.map((l, i) => ({ geo: bake(l), pos: l.position.clone(), hind: i > 1 })),
    }
    m.root.traverse(o => { if (o.isMesh && o.geometry.type !== 'BoxGeometry') o.geometry.dispose() }) // boxes are shared with the visitor's own pet
  }
  const group = new THREE.Group(), rig = new THREE.Group()
  group.scale.setScalar(s.scale); rig.position.copy(s.rigPos); group.add(rig); rig.add(mesh(s.rig))
  const legs = s.legs.map(l => { const p = new THREE.Group(); p.position.copy(l.pos); p.add(mesh(l.geo)); (l.hind ? rig : group).add(p); return p })
  return {
    group,
    // swing: walk-cycle angle and amount; sit 0..1
    pose(phase, amt, sit) {
      const sw = Math.sin(phase) * 0.85 * amt
      legs[0].rotation.x = sw + sit * 0.1; legs[1].rotation.x = -sw + sit * 0.1
      legs[2].rotation.x = -sw - sit * 1.25; legs[3].rotation.x = sw - sit * 1.25
      rig.rotation.x = -0.4 * sit
      rig.position.y = s.rigPos.y - sit * 0.06 + Math.abs(Math.cos(phase)) * 0.07 * amt
    },
  }
}

// Seat = where the driver's feet go, in the vehicle's space. lift = ground to the height the mode reports as player.y.
function wagon(K) { // one small open carriage per rider: each visitor's train runs on its own timetable
  const g = new THREE.Group(), add = (geo, c, x, y, z) => K.add(g, geo, c, x, y, z)
  add(K.box(2.0, 0.25, 3.2), '#46587a', 0, 0.62, 0)
  add(K.box(0.14, 0.7, 3.2), '#e2574c', -0.95, 1.05, 0); add(K.box(0.14, 0.7, 3.2), '#e2574c', 0.95, 1.05, 0)
  add(K.box(2.0, 0.7, 0.14), '#e2574c', 0, 1.05, 1.55); add(K.box(2.0, 0.7, 0.14), '#e2574c', 0, 1.05, -1.55)
  add(K.box(2.3, 0.14, 3.6), '#fff6e6', 0, 3.2, 0)
  for (const x of [-0.9, 0.9]) for (const z of [-1.5, 1.5]) add(K.box(0.1, 1.9, 0.1), '#fff6e6', x, 2.25, z)
  for (const x of [-0.85, 0.85]) for (const z of [-1, 1]) add(K.cyl(0.4, 0.4, 0.2, 10), '#2f3a52', x, 0.42, z).rotation.z = Math.PI / 2
  return g
}
const VEHICLES = {
  car: { build: K => buildCar(K, { driver: false }).root, seat: [0.41, 0.53, -0.18], lift: 0, tag: 3.2 },
  train: { build: wagon, seat: [0, 0.75, 0], lift: 1, tag: 4.4 },
  boat: { build: K => createBoat(K, { helm: false }).root, seat: [0.4, 0.99, -1.86], lift: 0.1, tag: 8.2 },
  plane: { build: K => buildPlane(K).root, seat: [0, -0.55, -0.75], lift: 0, tag: 2.6 },
}
export function vehicle(K, kind) {
  const d = VEHICLES[kind]
  if (!d) return null
  if (!d.geo) { const src = d.build(K); d.geo = bake(src, null, true); src.traverse(o => { if (o.isMesh) o.geometry.dispose() }) }
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'
  group.add(mesh(d.geo, MAT2))
  return { group, seat: d.seat, lift: d.lift, tag: d.tag }
}

// Body language for the 8 emotes, laid over the walk pose. `t` = seconds since it began. rest() undoes what pose() does not reset.
export function gesture(pv, i, t) {
  const { body, a1, a2 } = pv, s = Math.sin(t * 9)
  if (i === 0) { a2.rotation.x = -2.7; a2.rotation.z = -0.25 + s * 0.35 }
  else if (i === 1) { body.rotation.x = -0.12 + s * 0.06; a1.rotation.x = a2.rotation.x = -0.5 }
  else if (i === 2) { a1.rotation.x = a2.rotation.x = -1.5; a1.rotation.z = 0.5; a2.rotation.z = -0.5; body.position.y = Math.abs(s) * 0.08 }
  else if (i === 3) { const c = 0.28 + Math.abs(Math.sin(t * 10)) * 0.35; a1.rotation.x = a2.rotation.x = -1.45; a1.rotation.z = c; a2.rotation.z = -c }
  else if (i === 4) { body.position.y = Math.max(0, Math.sin(Math.min(t * 7, Math.PI))) * 0.5; a1.rotation.z = -0.9; a2.rotation.z = 0.9 }
  else if (i === 5) { body.rotation.x = 0.28; a1.rotation.x = a2.rotation.x = -0.3 }
  else if (i === 6) { body.rotation.y = t * 5; body.position.y = Math.abs(s) * 0.22; a1.rotation.z = -1.4 + s * 0.4; a2.rotation.z = 1.4 + s * 0.4 }
  else { body.position.y = Math.abs(Math.sin(t * 7)) * 0.4; a1.rotation.x = a2.rotation.x = -2.8; a1.rotation.z = -0.3; a2.rotation.z = 0.3 }
}
export function rest(pv) { pv.body.rotation.set(0, 0, 0); pv.a1.rotation.z = pv.a2.rotation.z = 0 }
export const GESTURE_S = 2.6
