// The six Arcade Planet buildings, the signpost and the return portal. Each builder fills a group whose origin is the
// centre of its plinth, +y up, +z toward the glowing ring. Builders return { tagY, colliders: [[x, z, r]], update?(t) }.
import * as THREE from '../../vendor/three.module.min.js'
import * as K from '../engine/kit.js'
import { textMaterial } from './planet-props.js'

const Y0 = 0.3 // top of the plinth
const cream = '#fff6e6', dark = '#46587a', wood = '#9a6a45', steel = '#cfd3de'
const add = K.add

function plinth(g, r) { add(g, K.cyl(r, r + 0.3, 0.8, 24), '#f1e0b4', 0, -0.1, 0).castShadow = false }

// ---- Jet Rush: arched hangar with a jet parked on the roof ----
function jetRush(g, c) {
  plinth(g, 4.7)
  add(g, K.box(7.2, 2.6, 6), cream, 0, Y0 + 1.3, 0)
  const arch = add(g, new THREE.CylinderGeometry(3.6, 3.6, 6.2, 22, 1, false, Math.PI / 2, Math.PI), K.mat(c, { side: THREE.DoubleSide }), 0, Y0 + 2.6, 0)
  arch.rotation.x = Math.PI / 2
  add(g, K.box(4.6, 2.3, 0.14), dark, 0, Y0 + 1.15, 3.02)
  add(g, K.box(5.0, 0.32, 0.22), c, 0, Y0 + 2.5, 3.08)
  for (const x of [-2.9, 2.9]) add(g, K.box(0.9, 0.9, 0.12), K.glow('#8ff0d0', 0.6), x, Y0 + 1.6, 3.04).castShadow = false
  const top = Y0 + 6.2
  // jet: nose toward +z, climbing
  const j = K.grp(g, 0, top + 0.95, 0.2, 0, 1.4)
  j.rotation.x = -0.16
  add(j, K.cyl(0.46, 0.34, 3.8, 10), cream, 0, 0, 0).rotation.x = Math.PI / 2
  add(j, K.cone(0.46, 1.5, 10), c, 0, 0, 2.65).rotation.x = Math.PI / 2
  add(j, K.ico(0.42), K.mat('#8fd3ff', { rough: 0.2 }), 0, 0.36, 0.9).scale.set(0.85, 0.8, 1.7)
  for (const s of [-1, 1]) {
    const w = add(j, K.box(2.6, 0.1, 1.5), c, s * 1.5, -0.05, -0.2)
    w.rotation.y = s * -0.55
    add(j, K.box(0.9, 0.08, 0.6), cream, s * 0.75, 0.04, -1.55).rotation.y = s * -0.4
  }
  add(j, K.box(0.1, 1.1, 1.0), c, 0, 0.7, -1.6).rotation.x = 0.35
  add(j, K.ico(0.3), K.glow('#ffb347', 1.2), 0, 0, -2.0).castShadow = false
  for (const x of [-1.2, 1.2]) add(g, K.cyl(0.12, 0.12, 0.9, 6), dark, x, top + 0.2, 0.2)
  // windsock
  add(g, K.cyl(0.07, 0.09, 3.4, 6), steel, 4.3, Y0 + 1.7, 2.2)
  const sock = add(g, K.cone(0.42, 1.6, 8), '#ff8a3d', 4.3 + 0.8, Y0 + 3.3, 2.2)
  sock.rotation.z = -Math.PI / 2 + 0.25
  return { tagY: 11.2, colliders: [[0, 0, 4.3]], update(t) { j.position.y = top + 0.95 + Math.sin(t * 1.6) * 0.1; sock.rotation.z = -Math.PI / 2 + 0.25 + Math.sin(t * 2.3) * 0.12 } }
}

// ---- Melon Merge: fruit crate stand with a big melon ----
function melonMerge(g, c) {
  plinth(g, 4.6)
  const crate = K.mat('#c99a66')
  add(g, K.box(3.2, 1.3, 3.0), crate, 0, Y0 + 0.65, -1.0)
  add(g, K.box(3.3, 0.16, 3.1), wood, 0, Y0 + 1.3, -1.0)
  const melon = K.grp(g, 0, Y0 + 3.5, -1.0)
  add(melon, K.ico(2.1, 1), c, 0, 0, 0)
  for (let i = 0; i < 5; i++) add(melon, K.torus(2.12, 0.07, 4, 28), '#2f8f4a', 0, 0, 0).rotation.y = (i / 5) * Math.PI
  add(melon, K.cyl(0.1, 0.14, 0.5, 6), '#7a5a35', 0, 2.2, 0)
  add(melon, K.cone(0.5, 1.0, 4), '#3fae6a', 0.5, 2.4, 0).rotation.z = -1.1
  // counter, posts, striped awning
  add(g, K.box(6, 1.1, 1.3), '#d9a066', 0, Y0 + 0.55, 2.0)
  add(g, K.box(6.2, 0.14, 1.5), wood, 0, Y0 + 1.15, 2.0)
  for (const x of [-3.0, 3.0]) add(g, K.cyl(0.1, 0.1, 3.2, 6), wood, x, Y0 + 1.6, 2.9)
  for (let i = 0; i < 8; i++) {
    const s = add(g, K.box(0.8, 0.14, 2.6), i % 2 ? cream : '#e2574c', -2.8 + i * 0.8, Y0 + 3.3 - 0.1, 1.95)
    s.rotation.x = 0.22
  }
  // fruit
  const fruit = ['#ffa53a', '#e2574c', '#ffd166', '#8bd44a']
  for (let i = 0; i < 3; i++) {
    const bx = -2 + i * 2
    add(g, K.box(1.4, 0.5, 1.0), crate, bx, Y0 + 1.5, 2.0)
    for (let k = 0; k < 4; k++) add(g, K.ico(0.28), fruit[(i + k) % 4], bx - 0.45 + (k % 2) * 0.9 + (k > 1 ? 0 : 0), Y0 + 1.9, 1.75 + (k > 1 ? 0.5 : 0))
  }
  const half = K.grp(g, 2.2, Y0 + 1.7, 2.0)
  add(half, K.ico(0.55, 1), c, 0, 0, 0).scale.set(1, 0.9, 1)
  add(half, K.cyl(0.46, 0.46, 0.08, 12), '#ff6b78', 0, 0, 0.35).rotation.x = Math.PI / 2
  return { tagY: 8.6, colliders: [[0, -1, 3.0], [0, 2.0, 3.0]], update(t) { melon.rotation.y = Math.sin(t * 0.6) * 0.25; melon.position.y = Y0 + 3.5 + Math.sin(t * 1.4) * 0.07 } }
}

// ---- Bug Squash: retro terminal with bugs on it ----
function bugSquash(g, c) {
  plinth(g, 4.6)
  const my = Y0 + 0.2
  add(g, K.box(3.4, 0.4, 2.6), dark, 0, my, -0.6)
  add(g, K.box(1.2, 0.9, 1.0), dark, 0, my + 0.65, -0.6)
  add(g, K.box(5.8, 4.4, 3.2), '#e8e2d2', 0, my + 3.3, -0.7)
  add(g, K.box(6.0, 0.4, 3.0), c, 0, my + 5.7, -0.7)
  add(g, K.box(5.0, 3.6, 0.2), '#141f1a', 0, my + 3.3, 0.95)
  const glow = K.mat('#6dffb0', { em: '#6dffb0', ei: 1.1 })
  const lines = [[-0.9, 1.2, 2.6], [-1.3, 0.7, 1.6], [-0.6, 0.2, 3.0], [-1.0, -0.3, 2.0]]
  for (const l of lines) add(g, K.box(l[2], 0.14, 0.06), glow, l[0], my + 3.3 + l[1], 1.07).castShadow = false
  const cursor = add(g, K.box(0.34, 0.2, 0.06), glow, -1.9, my + 3.3 - 0.9, 1.07)
  cursor.castShadow = false
  add(g, K.box(0.1, 0.1, 0.06), glow, -2.2, my + 3.3 - 0.9, 1.07).castShadow = false
  // bug on the screen
  const sb = K.grp(g, 1.2, my + 3.3 - 0.5, 1.1)
  add(sb, K.ico(0.28), '#ff6b78', 0, 0, 0).scale.set(1, 1, 0.4)
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) add(sb, K.box(0.34, 0.05, 0.04), '#ff6b78', s * 0.3, (i - 1) * 0.14, 0).rotation.z = s * (0.3 + i * 0.2)
  // a real bug on top
  const bug = K.grp(g, -1.4, my + 6.1, -0.7)
  add(bug, K.ico(0.55, 1), c, 0, 0.4, 0).scale.set(1, 0.7, 1.4)
  add(bug, K.ico(0.32), '#2f3a52', 0, 0.45, 0.85)
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const l = add(bug, K.box(0.8, 0.09, 0.09), '#2f3a52', s * 0.7, 0.3, (i - 1) * 0.42); l.rotation.z = s * -0.5 }
  add(bug, K.cyl(0.03, 0.03, 0.9, 4), '#2f3a52', 0.16, 0.9, 1.15).rotation.x = 0.5
  add(bug, K.cyl(0.03, 0.03, 0.9, 4), '#2f3a52', -0.16, 0.9, 1.15).rotation.x = 0.5
  // keyboard and mallet
  add(g, K.box(5.0, 0.3, 1.5), cream, 0, Y0 + 0.15, 2.9)
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) add(g, K.box(0.46, 0.14, 0.34), (r === 2 && k > 5) ? c : '#ffffff', -1.75 + k * 0.5, Y0 + 0.37, 2.4 + r * 0.45).castShadow = false
  const mallet = K.grp(g, 3.9, Y0, 2.0)
  mallet.rotation.z = -0.25
  add(mallet, K.cyl(0.1, 0.12, 3.0, 6), wood, 0, 1.5, 0)
  add(mallet, K.box(1.2, 0.8, 0.8), '#e2574c', 0, 3.1, 0)
  return { tagY: 9.4, colliders: [[0, -0.5, 3.2], [0, 2.9, 2.4]], update(t) { cursor.visible = Math.sin(t * 5) > 0; bug.position.x = -1.4 + Math.sin(t * 0.9) * 1.6; bug.rotation.y = Math.cos(t * 0.9) > 0 ? 0.0 : Math.PI; sb.position.x = 1.2 + Math.sin(t * 1.7) * 0.5 } }
}

// ---- Stack Up: a tower of sliding blocks, one big button ----
function stackUp(g, c) {
  plinth(g, 4.4)
  add(g, K.cyl(3.1, 3.3, 0.3, 16), dark, 0, Y0 + 0.15, 0)
  const cols = ['#ffb347', '#ff8a5c', '#e2574c', '#c77dff', '#5aa9e6', '#3fb5a0', '#8bd44a', '#ffd166', '#ff8a5c', '#ffb347']
  const w = [4.2, 4.0, 3.7, 3.5, 3.5, 3.1, 2.9, 2.7, 2.7, 2.4], off = [0, 0.35, -0.3, 0.4, -0.2, 0.35, -0.3, 0.15, -0.25, 0]
  let top = null
  const bh = 0.82
  for (let i = 0; i < 10; i++) {
    const b = add(g, K.box(w[i], bh - 0.04, 3.0), cols[i], off[i], Y0 + 0.3 + bh * (i + 0.5), 0)
    top = b
  }
  const topY = top.position.y
  const tx = top.position.x
  // the big one-button controller
  add(g, K.cyl(0.8, 0.95, 0.9, 12), dark, 0, Y0 + 0.45, 3.7)
  const btn = add(g, K.cyl(0.62, 0.62, 0.3, 14), K.mat('#e2574c', { em: '#e2574c', ei: 0.35 }), 0, Y0 + 1.05, 3.7)
  return { tagY: 10.6, colliders: [[0, 0, 3.0], [0, 3.7, 1.1]], update(t) { top.position.x = tx + Math.sin(t * 1.5) * 1.1; top.position.y = topY; btn.position.y = Y0 + 1.05 - (Math.sin(t * 3) > 0.92 ? 0.12 : 0) } }
}

// ---- Press Plane: a prop plane on a pole above a press pad ----
function pressPlane(g, c) {
  plinth(g, 4.6)
  add(g, K.cyl(0.24, 0.32, 7.2, 8), steel, 0, Y0 + 3.6, 0)
  add(g, K.ico(0.45), c, 0, Y0 + 7.3, 0)
  add(g, K.box(2.6, 0.25, 2.6), dark, 0, Y0 + 0.12, 3.3)
  const pad = add(g, K.box(2.2, 0.2, 2.2), K.mat(c, { em: c, ei: 0.25 }), 0, Y0 + 0.32, 3.3)
  add(g, K.cone(0.6, 0.9, 4), cream, 0, Y0 + 0.5, 3.0).castShadow = false
  add(g, K.box(0.38, 0.1, 0.8), cream, 0, Y0 + 0.44, 3.65).castShadow = false
  const pl = K.grp(g, 0, Y0 + 8.2, 0, 0.8, 1.2)
  const tilt = K.grp(pl, 0, 0, 0)
  tilt.rotation.x = -0.35
  add(tilt, K.cyl(0.5, 0.34, 3.2, 10), c, 0, 0, 0).rotation.x = Math.PI / 2
  add(tilt, K.cone(0.5, 0.7, 10), cream, 0, 0, 1.95).rotation.x = Math.PI / 2
  add(tilt, K.box(6, 0.13, 1.15), cream, 0, 0.05, 0.45)
  for (const s of [-1, 1]) add(tilt, K.box(0.9, 0.14, 1.17), c, s * 2.6, 0.05, 0.45)
  add(tilt, K.box(2.2, 0.1, 0.7), cream, 0, 0.1, -1.5)
  add(tilt, K.box(0.1, 0.95, 0.8), c, 0, 0.55, -1.5)
  add(tilt, K.ico(0.48), K.mat('#8fd3ff', { rough: 0.2 }), 0, 0.42, 0.35).scale.set(0.9, 0.8, 1.3)
  add(tilt, K.box(0.5, 0.5, 0.5), dark, 0, -0.45, 0)
  const prop = K.grp(tilt, 0, 0, 2.45)
  add(prop, K.box(2.3, 0.16, 0.06), dark, 0, 0, 0)
  add(prop, K.box(0.16, 2.3, 0.06), dark, 0, 0, 0)
  const disc = add(prop, K.cyl(1.15, 1.15, 0.02, 20), K.mat('#ffffff', { opacity: 0.2 }), 0, 0, 0.02)
  disc.rotation.x = Math.PI / 2; disc.castShadow = false
  return { tagY: 11.8, colliders: [[0, 0, 1.0], [0, 3.3, 1.7]], update(t) { prop.rotation.z = t * 22; tilt.rotation.x = -0.35 + Math.sin(t * 1.3) * 0.1; pl.position.y = Y0 + 8.2 + Math.sin(t * 1.7) * 0.2; pad.position.y = Y0 + 0.32 - (Math.sin(t * 1.3) > 0.6 ? 0.08 : 0) } }
}

// ---- Rock Paper Scissors: three big sign shapes on pedestals ----
function rps(g, c) {
  plinth(g, 5.0)
  const px = [-3.0, 0, 3.0], pz = [0.8, -0.5, 0.8]
  for (let i = 0; i < 3; i++) {
    add(g, K.cyl(1.2, 1.4, 1.0, 12), cream, px[i], Y0 + 0.5, pz[i])
    add(g, K.cyl(1.25, 1.25, 0.16, 12), c, px[i], Y0 + 1.05, pz[i])
  }
  const y = Y0 + 1.13
  const rock = K.grp(g, px[0], y + 1.3, pz[0])
  add(rock, K.dod(1.5), '#9aa0b0', 0, 0, 0).scale.set(1, 0.9, 1)
  add(rock, K.dod(0.7), '#b9bcc6', 0.8, 0.4, 0.9)
  const paper = K.grp(g, px[1], y + 1.6, pz[1])
  add(paper, K.box(2.6, 3.0, 0.14), '#ffffff', 0, 0, 0)
  for (let i = 0; i < 4; i++) add(paper, K.box(1.9 - (i === 3 ? 0.8 : 0), 0.11, 0.06), '#5aa9e6', i === 3 ? -0.4 : 0, 0.9 - i * 0.5, 0.1).castShadow = false
  const fold = add(paper, K.box(0.7, 0.7, 0.16), '#e6e9f2', 0.95, -1.15, 0.06)
  fold.rotation.z = Math.PI / 4
  const sc = K.grp(g, px[2], y + 1.1, pz[2])
  const blades = []
  for (const s of [-1, 1]) {
    const b = K.grp(sc, 0, 0, 0)
    add(b, K.box(0.3, 2.7, 0.1), steel, 0, 1.0, 0)
    add(b, K.cone(0.22, 0.7, 4), steel, 0, 2.7, 0)
    add(b, K.torus(0.4, 0.1, 5, 14), c, 0, -0.65, 0)
    b.rotation.z = s * 0.35
    blades.push([b, s])
  }
  add(sc, K.cyl(0.14, 0.14, 0.2, 8), '#e2574c', 0, 0.25, 0.1).rotation.x = Math.PI / 2
  return { tagY: 8.2, colliders: [[px[0], pz[0], 1.7], [px[1], pz[1], 1.7], [px[2], pz[2], 1.7]], update(t) { rock.rotation.y = t * 0.7; rock.position.y = y + 1.3 + Math.sin(t * 1.5) * 0.08; paper.rotation.y = Math.sin(t * 1.1) * 0.5; for (let i = 0; i < 2; i++) blades[i][0].rotation.z = blades[i][1] * (0.18 + (Math.sin(t * 1.8) * 0.5 + 0.5) * 0.35); sc.rotation.y = Math.sin(t * 0.8) * 0.25 } }
}

// ---- Toy Claw: a glass claw-machine cabinet with a swinging claw over a pile of toys ----
function toyClaw(g, c) {
  plinth(g, 4.2)
  add(g, K.box(4.4, 1.6, 4.4), c, 0, Y0 + 0.8, 0)
  add(g, K.box(4.6, 0.5, 4.6), c, 0, Y0 + 6.05, 0)
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) add(g, K.box(0.3, 4.2, 0.3), cream, x, Y0 + 3.7, z)
  add(g, K.box(4.1, 4.2, 4.1), K.mat('#bfe8ff', { opacity: 0.22 }), 0, Y0 + 3.7, 0).castShadow = false
  add(g, K.box(1.3, 0.7, 0.3), dark, 1.1, Y0 + 0.75, 2.2)
  add(g, K.cyl(0.14, 0.14, 0.6, 6), '#e2574c', -1.2, Y0 + 1.75, 1.7)
  add(g, K.ico(0.26), '#e2574c', -1.2, Y0 + 2.1, 1.7)
  const toys = ['#ffd166', '#e2574c', '#5aa9e6', '#57c06a', '#9b8cff', '#ffb347']
  toys.forEach((col, i) => { const a = i * 1.05; add(g, i % 2 ? K.ico(0.55) : K.dod(0.55), col, Math.cos(a) * 1.1, Y0 + 2.05 + (i % 3) * 0.12, Math.sin(a) * 1.1) })
  const arm = K.grp(g, 0, Y0 + 5.8, 0)
  add(arm, K.cyl(0.07, 0.07, 1.6, 6), steel, 0, -0.8, 0)
  add(arm, K.cyl(0.3, 0.3, 0.25, 8), steel, 0, -1.65, 0)
  for (let i = 0; i < 3; i++) { const a = i * 2.094, f = add(arm, K.box(0.12, 0.8, 0.12), steel, Math.cos(a) * 0.32, -2.1, Math.sin(a) * 0.32); f.rotation.z = Math.cos(a) * 0.35; f.rotation.x = -Math.sin(a) * 0.35 }
  return { tagY: 8.6, colliders: [[0, 0, 3.1]], update(t) { arm.position.x = Math.sin(t * 0.7) * 1.2; arm.position.z = Math.cos(t * 0.5) * 1.0; arm.position.y = Y0 + 5.8 - (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.9 } }
}

export const BUILDERS = {
  'toy-claw': toyClaw,
  'jet-rush': jetRush, 'melon-merge': melonMerge, 'bug-squash': bugSquash, 'stack-up': stackUp, 'press-plane': pressPlane, 'rps-advance': rps,
}

// ---- signpost: one arrow board per game, pointing along the ground toward it ----
// entries: [{ name, sub, color, angle }] with angle = rotation about +y that turns local +z toward the game.
export function buildSignpost(entries) {
  const g = K.grp(null, 0, 0, 0)
  add(g, K.cyl(0.16, 0.22, 6.2, 7), wood, 0, 3.1, 0)
  add(g, K.ico(0.32), '#ffd166', 0, 6.35, 0)
  add(g, K.cyl(0.6, 0.75, 0.3, 8), '#e8dcc6', 0, 0.1, 0)
  entries.forEach((e, i) => {
    const b = K.grp(g, 0, 1.45 + i * 0.78, 0, e.angle)
    add(b, K.box(0.14, 0.62, 3.6), e.color, 0, 0, 2.1)
    add(b, K.cone(0.44, 0.8, 4), e.color, 0, 0, 4.1).rotation.x = Math.PI / 2
    const m = textMaterial([e.name, e.sub], 640, 116, { stripe: e.color })
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.55), m)
      p.position.set(s * 0.085, 0, 2.05)
      p.rotation.y = s * Math.PI / 2
      b.add(p)
    }
  })
  return g
}

// ---- return portal: an arch with a swirling disc ----
export function buildPortal() {
  const g = K.grp(null, 0, 0, 0)
  plinth(g, 4.0)
  const ring = add(g, K.torus(2.6, 0.32, 6, 28), K.mat('#e8dcc6'), 0, Y0 + 3.4, 0)
  add(g, K.box(0.9, 1.2, 0.9), dark, -2.6, Y0 + 0.6, 0)
  add(g, K.box(0.9, 1.2, 0.9), dark, 2.6, Y0 + 0.6, 0)
  const swirl = K.mat('#9bd8ff', { em: '#5aa9e6', ei: 0.9, opacity: 0.7, side: THREE.DoubleSide })
  const d1 = add(g, new THREE.CircleGeometry(2.4, 6), swirl, 0, Y0 + 3.4, 0)
  const d2 = add(g, new THREE.CircleGeometry(1.5, 5), K.mat('#e9f6ff', { em: '#ffffff', ei: 0.9, opacity: 0.75, side: THREE.DoubleSide }), 0, Y0 + 3.4, 0.03)
  d1.castShadow = d2.castShadow = false
  const gems = []
  for (let i = 0; i < 4; i++) gems.push(add(g, K.ico(0.2), K.glow('#ffd166', 0.9), 0, 0, 0))
  return { group: g, tagY: 8.4, colliders: [[-2.6, 0, 0.9], [2.6, 0, 0.9]], update(t) { d1.rotation.z = t * 0.9; d2.rotation.z = -t * 1.4; ring.rotation.z = t * 0.1; for (let i = 0; i < 4; i++) { const a = t * 1.2 + i * 1.5708; gems[i].position.set(Math.cos(a) * 3.1, Y0 + 3.4 + Math.sin(a) * 3.1, 0) } } }
}
