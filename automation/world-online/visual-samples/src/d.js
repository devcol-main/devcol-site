// D, E and F: A's round shapes with the look of devcol.net. Ink and paper, one red point per object, rounded square frames, a graph grid, the logo's hook.
// D keeps the island's colours; E goes all the way to the site's paper page (evening = its charcoal theme).
import { THREE, U, Bag, material, land, sea, pool, drops, halos, figure, rng, vary, cyl, sph, cap, torus, rbox, lathe, blob, prism, tube, cone, streams, frame, plate, squircle, weld } from './art.js'
import * as P from './plan.js'
import * as F2 from './life.js'
import { builder, rectSd, rectsMeet } from './build.js'
import { terra, shore } from './terra.js'
import { play, GEARS } from './play.js'
import { room, EXTRA, ROOM_KINDS, ROOM_START, DOOR, WALLS, FLOORS, RW, RD, inRoom } from './room.js'
import { tree, pine, palm, flower, person, puppy } from './a.js'
let RED = '#d2463f' // the one point colour; F sets its own
const INK = '#2a2826', INK2 = '#3b3835', PAPER = '#fbf9f3', PAPER2 = '#eae5d9', PAPER3 = '#d9d2c3', WOOD = '#c39a6d', WOODL = '#dcb88c', WOODD = '#8d6a4b', GLASS = '#bfdfe4'
const WINDOW = 'if (vFx.w > .5) diffuseColor.rgb = mix(vec3(.56, .74, .78), diffuseColor.rgb, uNight);'
const one = (g, c, o) => new Bag().put(g, c, 0, 0, 0, o).geo()
const PL = 4.35 // half the plaza
const sq = (x, z) => Math.pow(x ** 4 + z ** 4, 0.25)
const CAB = [6.15, 3.55, -0.32], BOARD = [-6.55, 4.35, 0.5], MAST = [2.75, -5.35], SY = 0.3
const ok = (x, z, m) => P.free(x, z, m) && sq(x, z) > PL + 0.25 + m && [CAB, BOARD, MAST].every(q => Math.hypot(x - q[0], z - q[1]) > 1)

// ---- the logo, in metres: K per unit of devcol-logo.svg, y = 0 under the front square ----
const K = 0.0155, lx = x => (x - 121.5) * K, ly = y => (218.5 - y) * K, LM = ly(152.5), TILT = 0.21
const ring = d => frame(99 * K, 101 * K, 20.5 * K, 15 * K, d, 0.035, 3)
// each square leans a little so the two really pass through each other, as drawn in the logo
const lean = (b, s, fn) => { const k = Math.SQRT1_2, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(k, k, 0), TILT * s), e = new THREE.Euler().setFromQuaternion(q); b.rot(0, LM, 0, [e.x, e.y, e.z], () => b.in(0, -LM, 0, 0, 1, fn)) }
function hook(b, c) { // hexagon, hook, sling: the red part of the logo
  const t = 0.05, p = (x, y, z = 0) => [lx(x), ly(y), z]
  b.put(torus(0.158, t, 10, 6), c, lx(145), ly(30), 0, { r: [0, 0, Math.PI / 6] })
  b.put(tube([p(145, 40), p(145, 45), p(150.5, 48.5), p(151, 54), p(146, 58.2), p(139, 57), p(136.4, 53)], t, 26, 10), c); b.put(sph(t, 10, 8), c, ...p(136.4, 53)); b.put(tube([p(145, 58), p(145, 63), p(145, 68)], t, 4, 10), c); b.put(sph(t * 1.15, 12, 10), c, ...p(145, 68))
  for (const x of [122, 168]) { b.put(tube([p(145, 68), p((145 + x) / 2, 80), p(x, 92)], t, 4, 10), c) }
}
function mark(b, s, ink, red) { // small flat logo for signs and clothes, s = height of the two squares
  const k = s / 134; b.put(frame(99 * k, 99 * k, 20 * k, 17 * k, 0.03, 0.006, 1), ink, -17.5 * k, -17.5 * k, 0); b.put(frame(99 * k, 99 * k, 20 * k, 17 * k, 0.03, 0.006, 1), ink, 17.5 * k, 17.5 * k, 0.012); if (red) b.put(sph(11 * k, 10, 8), red, 23 * k, 80 * k, 0.01)
}

function crane(b, hx, hz, C) {
  const [mx, mz] = MAST, a = Math.atan2(-(hz - mz), hx - mx), L = Math.hypot(hx - mx, hz - mz), H = 5.7, m = C.mast
  b.in(mx, 0, mz, a, 1, () => {
    b.put(rbox(1.5, 0.34, 1.5, 0.15, 3), PAPER2, 0, 0.12, 0); b.put(rbox(1.1, 0.16, 1.1, 0.07, 2), INK2, 0, 0.34, 0)
    for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) b.put(cap(0.055, H - 0.4, 3, 8), m, x, H / 2 + 0.2, z)
    for (let i = 0; i < 6; i++) { const y = 0.72 + i * 0.82; for (const s of [-1, 1]) { b.put(cap(0.032, 0.78, 3, 6), m, 0, y + 0.3, s * 0.25, { r: [0, 0, (i % 2 ? 1 : -1) * 0.66] }); b.put(cap(0.032, 0.78, 3, 6), m, s * 0.25, y + 0.3, 0, { r: [(i % 2 ? 1 : -1) * 0.66, 0, 0] }) } }
    b.put(cyl(0.46, 0.4, 0.18, 24), INK2, 0, H + 0.12, 0); b.put(rbox(0.72, 0.68, 0.74, 0.2, 4), PAPER, 0.16, H + 0.5, 0.46, { to: '#ffffff' }); b.put(plate(0.5, 0.36, 0.1, 0.05), '#e58a3a', 0.535, H + 0.54, 0.46, { r: [0, Math.PI / 2, 0], glow: 0.9, k: 1 }); b.put(plate(0.46, 0.36, 0.1, 0.05), '#e58a3a', 0.16, H + 0.54, 0.84, { glow: 0.9, k: 1 })
    const y = H + 0.4, e = L + 0.75
    for (const z of [-0.17, 0.17]) b.put(cap(0.05, e + 1.9, 3, 8), m, (e - 1.9) / 2, y, z, { r: [0, 0, Math.PI / 2] }); b.put(cap(0.05, e - 0.5, 3, 8), m, (e - 0.3) / 2, y + 0.46, 0, { r: [0, 0, Math.PI / 2] })
    for (let i = 0; i < 10; i++) { const x = 0.25 + i * (e - 0.6) / 9.6; for (const s of [-1, 1]) b.put(cap(0.026, 0.52, 3, 6), m, x + 0.12, y + 0.23, s * 0.085, { r: [s * -0.36, 0, (i % 2 ? 1 : -1) * 0.52] }) }
    b.put(cap(0.05, 0.62, 3, 8), m, e - 0.12, y + 0.22, 0, { r: [0, 0, 0.45] })
    b.put(lathe([[0.16, 0], [0.09, 0.3], [0.06, 1.25]], 12), m, 0, y + 0.1, 0); b.put(sph(0.1, 14, 10), RED, 0, y + 1.42, 0, { glow: 1.1 })
    b.put(tube([[0, y + 1.28, 0], [1.6, y + 0.98, 0], [3.4, y + 0.5, 0]], 0.022, 8, 6), m); b.put(tube([[0, y + 1.28, 0], [-0.8, y + 0.7, 0], [-1.7, y + 0.06, 0]], 0.022, 8, 6), m)
    b.put(rbox(0.72, 0.8, 0.62, 0.15, 3), PAPER2, -1.55, y - 0.32, 0, { to: PAPER }); b.put(rbox(0.74, 0.12, 0.64, 0.05, 2), INK2, -1.55, y - 0.32, 0)
    b.put(rbox(0.42, 0.14, 0.5, 0.06, 2), INK2, L, y - 0.1, 0)
  })
  return H + 0.3
}

function house(b, C) {
  b.in(P.HOUSE.x, 0, P.HOUSE.z, P.HOUSE.ry, 1, () => {
    const W = 4.6, D = 3.9, H = 2.35, R = 1.95, f = D / 2
    b.put(rbox(W + 0.3, 0.5, D + 0.3, 0.2, 3), PAPER3, 0, 0.12, 0); b.put(rbox(W, H + 0.3, D, 0.34, 4), C.wall, 0, H / 2 + 0.1, 0, { to: PAPER }); b.put(prism(W - 0.12, R, D - 0.16, 0.1), PAPER, 0, H, 0)
    const r = rng(4), an = Math.atan2(R, W / 2), len = (W / 2 + 0.5) / Math.cos(an)
    for (const s of [-1, 1]) b.rot(0, H + R + 0.1, 0, [0, s > 0 ? 0 : Math.PI, -an], () => {
      b.put(rbox(len, 0.2, D + 0.7, 0.1, 2), '#24221f', len / 2 - 0.05, -0.02, 0)
      for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) { const z = (k - 4 + (i % 2 ? 0.25 : -0.25)) * 0.505; b.put(rbox(0.6, 0.1, 0.47, 0.04, 1), vary(C.roof, r, 0.012, 0.015, 0.035), 0.42 + i * (len - 0.62) / 5, 0.12, z, { r: [0, 0, 0.13] }) }
    })
    b.put(cap(0.17, D + 0.46, 5, 12), PAPER2, 0, H + R + 0.2, 0, { r: [Math.PI / 2, 0, 0] })
    for (const s of [-1, 1]) b.rot(0, H + R + 0.08, f + 0.37, [0, 0, -s * an], () => b.put(rbox(len, 0.24, 0.13, 0.06, 2), PAPER, s * (len / 2 - 0.05), -0.03, 0))
    // door and windows are the logo's rounded square
    b.put(plate(1.2, 1.86, 0.3, 0.16, 0.05), INK, 0, 1.2, f + 0.05); b.put(plate(0.96, 1.66, 0.2, 0.16, 0.05), WOODL, 0, 1.17, f + 0.12, { to: '#e6c79e' }); b.put(frame(0.52, 0.52, 0.13, 0.07, 0.08, 0.02), INK, 0, 1.6, f + 0.2); b.put(plate(0.42, 0.42, 0.08, 0.05), '#e58a3a', 0, 1.6, f + 0.19, { glow: 1, k: 1 }); b.put(sph(0.065, 14, 10), RED, 0.33, 1.05, f + 0.24)
    b.put(rbox(1.7, 0.26, 0.8, 0.12, 3), PAPER2, 0, 0.1, f + 0.42); b.put(rbox(1.15, 0.05, 0.5, 0.024, 1), INK2, 0, 0.25, f + 0.42)
    for (const x of [-1.45, 1.45]) {
      b.put(frame(1.06, 1.06, 0.25, 0.12, 0.16, 0.035), INK, x, 1.46, f + 0.08); b.put(plate(0.86, 0.86, 0.15, 0.06), '#e58a3a', x, 1.46, f + 0.05, { glow: 1.05, k: 1 }); b.put(rbox(0.055, 0.86, 0.05, 0.02, 1), INK, x + 0.12, 1.46, f + 0.11); b.put(rbox(0.86, 0.055, 0.05, 0.02, 1), INK, x, 1.36, f + 0.11)
      b.put(rbox(1, 0.22, 0.3, 0.1, 2), WOOD, x, 0.76, f + 0.2); for (let i = 0; i < 7; i++) b.put(blob(0.115, 1, 0.1, i), C.leaf1[i % 2], x - 0.39 + i * 0.13, 0.9, f + 0.2 + (i % 2) * 0.05); for (const i of [0, 2, 4]) b.put(sph(0.065, 8, 6), PAPER, x - 0.28 + i * 0.14, 1, f + 0.26)
    }
    if (C.plain) { b.put(frame(0.66, 0.66, 0.17, 0.085, 0.12, 0.03), INK, 0, H + 0.68, f + 0.02); b.put(plate(0.54, 0.54, 0.1, 0.05), '#e58a3a', 0, H + 0.68, f, { glow: 0.95, k: 1 }); b.put(rbox(0.045, 0.52, 0.04, 0.015, 1), INK, 0, H + 0.68, f + 0.03) } else b.in(0, H + 0.68, f + 0.02, 0, 1, () => mark(b, 0.78, INK, RED))
    b.put(rbox(0.66, 1.7, 0.66, 0.14, 3), PAPER2, 1.25, H + 1.75, -0.7); b.put(rbox(0.84, 0.2, 0.84, 0.09, 2), INK2, 1.25, H + 2.6, -0.7)
  })
}

const FURN = {
  rug(b, C) { if (C.plain) { b.put(rbox(1.9, 0.035, 1.9, 0.017, 1), C.sofa[1], 0, 0.018, 0); b.put(rbox(1.7, 0.03, 1.7, 0.014, 1), PAPER, 0, 0.028, 0); b.put(frame(1.4, 1.4, 0.3, 0.07, 0.012, 0.003, 1), C.sofa[1], 0, 0.044, 0, { r: [-Math.PI / 2, 0, 0] }); return }  b.put(rbox(1.9, 0.035, 1.9, 0.017, 1), INK, 0, 0.018, 0); b.put(rbox(1.66, 0.03, 1.66, 0.014, 1), PAPER, 0, 0.028, 0); for (let i = -2; i <= 2; i++) { b.put(rbox(0.016, 0.012, 1.64, 0.005, 1), PAPER3, i * 0.33, 0.041, 0); b.put(rbox(1.64, 0.012, 0.016, 0.005, 1), PAPER3, 0, 0.041, i * 0.33) } },
  sofa(b, C) {
    for (const x of [-0.72, 0.72]) for (const z of [-0.26, 0.26]) b.put(lathe([[0.045, 0], [0.065, 0.14]], 10, false), WOOD, x, 0, z)
    const [c, hi, cu] = C.sofa; b.put(rbox(1.78, 0.26, 0.84, 0.12, 3), c, 0, 0.23, 0); b.put(rbox(1.72, 0.62, 0.3, 0.15, 4), c, 0, 0.52, -0.26, { to: hi, r: [-0.1, 0, 0] })
    for (const x of [-0.8, 0.8]) b.put(rbox(0.28, 0.42, 0.84, 0.135, 4), c, x, 0.36, 0, { to: hi })
    for (const x of [-0.33, 0.33]) b.put(rbox(0.64, 0.2, 0.62, 0.1, 4), cu, x, 0.4, 0.08)
    b.put(rbox(0.36, 0.34, 0.16, 0.08, 4), RED, 0.42, 0.62, -0.02, { r: [-0.3, 0, 0.18] }); b.put(rbox(0.34, 0.32, 0.15, 0.075, 4), PAPER, -0.45, 0.6, -0.02, { r: [-0.3, 0, -0.15] })
  },
  table(b) {
    for (const x of [-0.7, 0.7]) b.put(frame(0.72, 0.56, 0.16, 0.075, 0.09, 0.03), INK, x, 0.28, 0, { r: [0, Math.PI / 2, 0] })
    b.put(rbox(1.74, 0.09, 0.84, 0.045, 3), WOODL, 0, 0.55, 0)
    // laptop with a build running, mug, notebook
    b.put(rbox(0.46, 0.03, 0.3, 0.014, 2), PAPER3, -0.2, 0.61, 0.06); b.put(rbox(0.38, 0.008, 0.15, 0.003, 1), INK2, -0.2, 0.628, 0.03); b.rot(-0.2, 0.62, -0.09, [-0.22, 0, 0], () => { b.put(plate(0.46, 0.31, 0.03, 0.025, 0.008), INK, 0, 0.16, 0); for (const [y, w, c] of [[0.24, 0.2, PAPER], [0.19, 0.3, '#9fc3ba'], [0.14, 0.14, PAPER], [0.09, 0.25, '#e2b978']]) b.put(rbox(w, 0.02, 0.008, 0.003, 1), c, w / 2 - 0.18, y, 0.014, { glow: 0.7 }) })
    b.put(lathe([[0.065, 0], [0.075, 0.03], [0.075, 0.15], [0.062, 0.15], [0.055, 0.1]], 18), PAPER, 0.36, 0.595, 0.12); b.put(torus(0.045, 0.014, 6, 14), PAPER, 0.45, 0.67, 0.12); b.put(sph(0.017, 8, 6), RED, 0.36, 0.67, 0.195)
    b.put(rbox(0.24, 0.035, 0.32, 0.012, 1), INK, 0.56, 0.61, -0.12, { r: [0, 0.25, 0] }); b.put(rbox(0.22, 0.02, 0.3, 0.008, 1), PAPER, 0.565, 0.632, -0.12, { r: [0, 0.25, 0] })
  },
  chair(b) {
    for (const x of [-0.21, 0.21]) for (const z of [-0.19, 0.21]) b.put(cap(0.032, 0.3), INK, x, 0.17, z)
    b.put(rbox(0.6, 0.09, 0.58, 0.044, 3), INK, 0, 0.36, 0); b.put(rbox(0.5, 0.1, 0.48, 0.05, 3), PAPER, 0, 0.43, 0.02)
    b.put(frame(0.58, 0.58, 0.14, 0.085, 0.09, 0.035), INK, 0, 0.7, -0.27, { r: [-0.13, 0, 0] })
  },
  lamp(b) { // a small hook holds the shade
    b.put(lathe([[0.24, 0], [0.23, 0.05], [0.06, 0.08], [0.03, 0.14]], 20), INK, -0.12); b.put(tube([[-0.12, 0.08, 0], [-0.12, 0.9, 0], [-0.12, 1.45, 0], [0.02, 1.66, 0], [0.17, 1.6, 0], [0.2, 1.5, 0]], 0.028, 24, 8), INK); b.put(torus(0.045, 0.014, 6, 6), RED, 0.2, 1.45, 0)
    b.put(lathe([[0.27, 0], [0.275, 0.05], [0.23, 0.19], [0.13, 0.3], [0, 0.33]], 24), '#fff0cf', 0.2, 1.08, 0, { glow: 0.95 }); b.put(torus(0.272, 0.016, 6, 28), INK, 0.2, 1.09, 0, { r: [Math.PI / 2, 0, 0] })
  },
}
function cabinet(b) { // Arcade Web
  b.put(rbox(1, 0.16, 0.92, 0.07, 2), INK2, 0, 0.08, 0); for (const s of [-1, 1]) b.put(rbox(0.1, 1.72, 0.86, 0.048, 2), PAPER, s * 0.45, 0.98, -0.02)
  b.put(rbox(0.84, 0.86, 0.72, 0.06, 2), INK, 0, 0.55, 0); b.put(rbox(0.84, 0.14, 0.42, 0.06, 2), INK2, 0, 0.98, 0.28, { r: [0.2, 0, 0] }); b.put(rbox(0.84, 0.9, 0.4, 0.06, 2), INK, 0, 1.35, -0.2, { r: [-0.12, 0, 0] })
  b.rot(0, 1.32, 0.03, [-0.14, 0, 0], () => { b.put(plate(0.68, 0.56, 0.1, 0.05), '#20323a', 0, 0, 0); const B = [[-0.13, -0.17, 0.3, '#8fc7b8'], [-0.08, -0.09, 0.26, '#e2b978'], [-0.03, -0.01, 0.22, '#f1ede2'], [-0.07, 0.07, 0.18, '#7fb0c9']]; for (const [x, y, w, c] of B) b.put(rbox(w, 0.065, 0.02, 0.008, 1), c, x + 0.08, y, 0.032, { glow: 1 }) })
  b.put(rbox(0.9, 0.24, 0.5, 0.09, 3), PAPER, 0, 1.86, -0.06, { glow: 0.35 }); for (let i = 0; i < 3; i++) b.put(plate(0.12, 0.12, 0.03, 0.03, 0.008), INK, -0.2 + i * 0.2, 1.86, 0.2)
  b.put(cyl(0.016, 0.016, 0.15, 8), PAPER2, -0.2, 1.1, 0.3); b.put(sph(0.055, 14, 10), RED, -0.2, 1.19, 0.3); for (const x of [0.08, 0.22]) b.put(cyl(0.042, 0.042, 0.04, 14), PAPER, x, 1.055, 0.32, { r: [0.2, 0, 0] }); b.put(plate(0.2, 0.26, 0.05, 0.03, 0.008), INK2, 0, 0.5, 0.375); b.put(rbox(0.04, 0.012, 0.02, 0.004, 1), PAPER, 0, 0.55, 0.395)
}
function board(b) { // DevLog
  for (const x of [-0.92, 0.92]) b.put(cap(0.065, 1.75), INK, x, 0.95, 0); b.put(frame(2.1, 1.3, 0.24, 0.1, 0.14, 0.04), INK, 0, 1.36, 0); b.put(plate(1.95, 1.15, 0.16, 0.07), WOODL, 0, 1.36, 0)
  const card = (x, y, w, h, z, n) => b.rot(x, y, 0.06, [0, 0, z], () => { b.put(plate(w, h, 0.04, 0.02, 0.005), PAPER, 0, 0, 0); for (let i = 0; i < n; i++) b.put(rbox((i ? 0.72 : 0.5) * w * (i === n - 1 ? 0.6 : 1), i ? 0.022 : 0.045, 0.008, 0.003, 1), i ? '#a9a69f' : INK, -w * 0.14 + (i === n - 1 && i ? -0.03 : 0), h / 2 - 0.1 - i * 0.075, 0.013) })
  card(-0.52, 1.4, 0.62, 0.7, 0.04, 6); card(0.16, 1.55, 0.56, 0.42, -0.05, 4); card(0.2, 1.08, 0.5, 0.36, 0.03, 3); card(0.7, 1.34, 0.34, 0.5, -0.02, 4); b.put(sph(0.045, 10, 8), RED, -0.52, 1.71, 0.09)
}
function hero(mat) { // ink hoodie with the mark, paper beanie, one red scarf
  return person(mat, { top: INK, topTo: '#46423d', sleeve: '#34312e', pants: '#cfc5b2', shoe: PAPER, collar: RED, bag: PAPER2, bag2: PAPER3, bag3: PAPER, hair: '#35292a', hair2: '#42332f', hair3: '#5a463d',
    chest: b => b.rot(0, 0.15, 0.252, [-0.12, 0, 0], () => mark(b, 0.15, PAPER)),
    hat: b => { b.put(new THREE.SphereGeometry(0.372, 28, 14, 0, 6.2832, 0, 1.45), PAPER2, 0, 0.315, -0.04, { s: [1.06, 1.02, 1.03], r: [-0.3, 0, 0], to: PAPER }); b.rot(0, 0.3, -0.045, [-0.3, 0, 0], () => { b.put(torus(0.372, 0.05, 10, 32), PAPER, 0, 0.05, 0, { r: [Math.PI / 2, 0, 0], s: [1.06, 1.03, 1] }); b.put(frame(0.11, 0.11, 0.028, 0.022, 0.02, 0.004, 1), INK, 0.17, 0.05, 0.39, { r: [0, 0.4, 0] }) }) } })
}

function mailbox(b) { // F: the only place a small mark stays
  b.put(rbox(0.13, 0.95, 0.13, 0.045, 2), WOOD, 0, 0.47, 0); b.put(rbox(0.46, 0.42, 0.66, 0.17, 4), PAPER, 0, 1.1, 0); b.put(plate(0.34, 0.3, 0.1, 0.03, 0.01), INK, 0, 1.09, 0.325); b.rot(0.235, 1.09, -0.02, [0, Math.PI / 2, 0], () => mark(b, 0.17, INK))
  b.put(cap(0.018, 0.26, 3, 8), INK, -0.25, 1.24, 0.05); b.put(rbox(0.03, 0.13, 0.19, 0.012, 1), RED, -0.25, 1.36, 0.13)
}
function garden(b) { // 3 x 2 beds; the crops themselves are drawn by play.js
  b.put(rbox(2.94, 0.26, 1.94, 0.09, 3), WOODL, 0, 0.11, 0); for (const x of [-0.93, 0, 0.93]) for (const z of [-0.45, 0.45]) b.put(rbox(0.84, 0.12, 0.8, 0.055, 2), '#7a5b45', x, 0.23, z)
}
// What stands on F, at any angle: [x, z, w, d, ry]. Build mode paints these real outlines; the 1 m cells are only a guide.
const qs = new URLSearchParams(location.search), HK = (+qs.get('h') || 0) % 3, HS = F2.HOUSES[HK]
const FIXED = [[-8.4, -1.3, 0.7, 0.8, -0.75], [P.BENCH.x, P.BENCH.z, 1.9, 0.85, P.BENCH.ry], [7.5, -7, 1.9, 0.95, 0], [7.5, -5, 1.8, 0.9, 0], [9, -4.9, 0.7, 0.7, 0.35], [6, -7, 0.6, 0.6, 0], [10, -7, 0.6, 0.6, 0]]
const DOTS = P.LAMPS.map(([x, z]) => [x + Math.sign(x) * 0.3, z, 0.32])
// Pieces the player can move: the front of the footprint, width and depth. Turns count in steps of 15 degrees.
const KINDS = {
  flower: { name: '꽃', max: 70, foot: [0, 0.8, 0.8], again: 1, tab: 'nature' }, tree: { name: '나무', max: 14, foot: [0, 0.95, 0.95], vary: 5, tab: 'nature' },
  bush: { name: '덤불', max: 10, foot: [0.05, 1.5, 1], vary: 2, tab: 'nature' }, rock: { name: '바위', max: 8, foot: [0, 2.3, 2], size: 0.55, vary: 3, tab: 'nature' }, garden: { name: '텃밭', max: 4, foot: [0, 3, 2], front: 1, tab: 'farm' }, ...GEARS, house: { name: '집', max: 1, foot: [HS[1], HS[2], HS[3]], one: 1, front: 1, tab: 'look' },
}
const START = {
  items: [{ k: 'house', x: -6.75, z: -5.75, q: 2, v: 0 }, { k: 'garden', x: -7, z: 4.5, q: 0, v: 0 }, { k: 'tree', x: -10.75, z: 0.5, q: 0, v: 0, s: 1.15 }, { k: 'tree', x: -0.5, z: -8, q: 0, v: 1, s: 1.15 }, { k: 'tree', x: -9.25, z: 6.25, q: 0, v: 4, s: 0.95 }, { k: 'tree', x: -11, z: -4, q: 0, v: 2, s: 0.95 }, { k: 'tree', x: 3, z: -9, q: 0, v: 2, s: 0.85 }, { k: 'tree', x: 11, z: 4.25, q: 0, v: 3, s: 1 },
    { k: 'rock', x: 9, z: 6, q: 0, v: 0, s: 0.72 }, { k: 'rock', x: -11.5, z: 3, q: 3, v: 1, s: 0.5 }, { k: 'bush', x: -3, z: 8, q: 0, v: 0 }, { k: 'bush', x: -8.5, z: 2, q: 0, v: 1 }, { k: 'bush', x: 8, z: 2.5, q: 0, v: 0 }],
  land: { size: 0, l: [-3, -2, -1, 0, 1].flatMap(x => [-9, -8, -7].map(z => [x, z, 1])).filter(([x, z]) => !(x === -3 && z === -9)), w: [] },
}
// first plants and beds; genes stay hidden on screen
const FL = (x, z, s, g, w = 1) => ({ k: 'flower', x, z, q: 0, v: 0, d: { s, g, a: 2, w, f: 0, u: 0 } }), bed = (...l) => ({ p: l.map(([c, g]) => ({ c, g, w: 0 })) })
START.items[1].d = bed(['strawberry', 3], ['strawberry', 3], ['strawberry', 2], ['tomato', 3], ['tomato', 2], ['carrot', 1])
START.items.push(FL(6.5, 1.25, 0, [2, 0, 0, 1]), FL(7.5, 1.25, 0, [0, 2, 0, 0]), FL(6.5, 3.75, 1, [2, 0, 0]), FL(7.5, 3.75, 1, [0, 0, 1]))
// ?demo: a finished example with its own storage: a strawberry line, a robot, and rows of flowers
const DEMO = {
  land: { size: 1, l: START.land.l, w: [] },
  items: [...START.items.filter(i => !['garden', 'flower', 'bush'].includes(i.k) && !(i.k === 'tree' && i.x < -9 && i.z > -1) && !(i.k === 'rock' && i.x < 0)), { k: 'tree', x: -12.75, z: 1.5, q: 0, v: 0, s: 1.1 }, { k: 'tree', x: 11.75, z: 9, q: 0, v: 4, s: 0.9 },
    { k: 'garden', x: -8.5, z: 3, q: 0, v: 0, d: bed(...Array(6).fill(['strawberry', 3])) }, { k: 'garden', x: -8.5, z: 6.5, q: 0, v: 0, d: bed(['corn', 3], ['corn', 3], ['corn', 2], ['pumpkin', 4], ['pumpkin', 3], ['pumpkin', 2]) }, { k: 'sprinkler', x: -8.5, z: 4.75, q: 0, v: 0 },
    { k: 'bot', x: -6, z: 4.75, q: 6, v: 0, d: { b: [['pick', 'any', ''], ['put', 'cook', ''], ['put', 'chest', ''], ['water', '', '']], h: [] } }, { k: 'chest', x: -6.25, z: 8.25, q: 9, v: 0 },
    { k: 'cook', x: -4.25, z: 7, q: 6, v: 0 }, { k: 'belt', x: -3.25, z: 7, q: 6, v: 0 }, { k: 'belt', x: -2.25, z: 7, q: 6, v: 0 }, { k: 'pack', x: -1.25, z: 7, q: 6, v: 0 }, { k: 'belt', x: -0.25, z: 7, q: 6, v: 0 }, { k: 'belt', x: 0.75, z: 7, q: 6, v: 0 }, { k: 'ship', x: 2, z: 7, q: 0, v: 0 },
    ...[[2, 0, 0, 1], [0, 2, 0, 0], [2, 0, 0, 1], [2, 0, 0, 0], [1, 1, 1, 0], [1, 1, 1, 0]].map((g, i) => FL(6.5 + (i % 3), 1.25 + ((i / 3) | 0), 0, g)), ...[[0, 0, 1], [2, 0, 1], [0, 0, 1], [1, 0, 1]].map((g, i) => FL(6.75 + (i % 2), 4.5 + ((i / 2) | 0), 7, g)), ...[[2, 0, 0], [0, 2, 0], [0, 0, 1], [1, 1, 0]].map((g, i) => FL(9.75 + (i % 2), 1.5 + ((i / 2) | 0), 6, g)), FL(4.75, 6.5, 3, [0, 2, 0]), FL(5.75, 6.5, 3, [2, 0, 0]), FL(4.75, 7.5, 4, [0, 0, 1]), FL(5.75, 7.5, 4, [2, 0, 2])],
}
const demo = qs.has('demo'), KEY = demo ? '-demo' : ''
const DECK_R = [P.DECK.x, P.DECK.z, P.DECK.w + 0.1, P.DECK.d + 0.1, 0]
const coastZ = x => { let z = -8; while (Math.hypot(x, z) < P.landR(Math.atan2(z, x))) z -= 0.05; return z }
let cellTex = null
function cellMap(rects, T) { // 40 m square: r = distance to the nearest thing (0.5 is its edge), g = flat dry cell
  const N = 320, all = [...FIXED, ...rects]
  if (!cellTex) {
    const a = new Uint8Array(N * N * 4), far = new Float32Array(N * N)
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / 8 - 20, z = (j + 0.5) / 8 - 20, k = j * N + i; far[k] = Math.min(sq(x, z) - 2.12, ...DOTS.map(([u, v, r]) => Math.hypot(x - u, z - v) - r)); a[k * 4 + 3] = 255 }
    cellTex = new THREE.DataTexture(a, N, N); cellTex.minFilter = cellTex.magFilter = THREE.LinearFilter; cellTex.userData = far; U.uCells.value = cellTex
  }
  const a = cellTex.image.data, far = cellTex.userData, open = new Uint8Array(41 * 41)
  for (let z = -20; z <= 20; z++) for (let x = -20; x <= 20; x++) open[(z + 20) * 41 + x + 20] = shore(x, z) < -0.7 && T.wetAt(x, z) < 0.5 ? 255 : 0
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / 8 - 20, z = (j + 0.5) / 8 - 20, k = j * N + i; a[k * 4] = Math.max(0, Math.min(255, (0.5 - far[k]) * 255)); a[k * 4 + 1] = open[Math.floor(z + 20.5) * 41 + Math.floor(x + 20.5)] }
  for (const t of all) { const R = Math.hypot(t[2], t[3]) / 2 + 0.6; for (let j = Math.max(0, ((t[1] - R + 20) * 8) | 0); j < Math.min(N, (t[1] + R + 20) * 8); j++) for (let i = Math.max(0, ((t[0] - R + 20) * 8) | 0); i < Math.min(N, (t[0] + R + 20) * 8); i++) { const k = (j * N + i) * 4, v = (0.5 - rectSd((i + 0.5) / 8 - 20, (j + 0.5) / 8 - 20, t)) * 255; if (v > a[k]) a[k] = Math.min(255, v) } }
  cellTex.needsUpdate = true
}

function make(C) {
  return { ...C.base, tone: THREE.LinearToneMapping, softShadow: 5, plazaY: 0.1, speed: 1.7, stride: 4.6, cross: true,
    build(X) {
      RED = C.red; const onRect = (x, z, m) => FIXED.some(t => rectSd(x, z, t) < m)
      const free = (x, z, m) => ok(x, z, m) && !(C.plain && (onRect(x, z, m) || F2.pathD(x, z) < 0.62 + m)), HO = P.HOUSE; const s = X.scene, r = rng(8), mat = material({ lambert: true, rim: ['#fffaf0', 0.26, 2.6], glow: [0.1, 1.15], cells: C.plain, frag: WINDOW + (C.plain ? ' if (vFx.x > .45) diffuseColor.rgb *= .9 + .2 * vn(vL.xy * 2.6 + vL.zy * 2.1); if (vFx.w > .2 && vFx.w < .3 && abs(normalize(cross(dFdx(vL), dFdy(vL))).y) > .7) diffuseColor.rgb = cells(diffuseColor.rgb, vL.xz);' : '') })
      const g = C.grid, grass = material({ lambert: true, cells: C.plain, fn: C.plain ? F2.GROUND_FN : '', rim: ['#fdffe8', 0.08, 3], frag: `{ vec2 p=vL.xz; float n=vn(p*.32)*.6+vn(p*.9)*.4;
        if(vFx.w>.5){ diffuseColor.rgb*=mix(vec3(${g.lo}),vec3(${g.hi}),smoothstep(.25,.75,n)); } else diffuseColor.rgb*=.97+.05*vn(p*3.);
        ${C.plain ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.36,.2)*(.86+.22*vn(vec2(p.x*1.4+p.y*1.4,vL.y*7.))),smoothstep(.36,.56,vFx.z+(vn(p*3.)-.5)*.16));' + F2.PATH_FRAG + 'diffuseColor.rgb=mix(cells(diffuseColor.rgb,p),diffuseColor.rgb,smoothstep(.3,.5,vFx.z)); }' : `vec2 q=abs(fract(p-.5)-.5), w=fwidth(p)*1.1+.012; float l=max(1.-smoothstep(0.,w.x,q.x),1.-smoothstep(0.,w.y,q.y)); l*=smoothstep(.6,.05,max(w.x,w.y)*2.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${g.c}),l*${g.a}*(1.-.35*uNight)*step(.5,vFx.w)); }`}` })
      let T = null; if (C.plain) T = terra(s, grass, C.rings, START.land); else { const L = new THREE.Mesh(land(C.rings, { wob: 0.35, grassTo: -0.1 }), grass); L.receiveShadow = true; s.add(L) }
      const DL = [5.6, 1.5, -14.77], S = sea({ ...C.sea, shore: 3.1, extra: C.plain ? F2.SEA_EXTRA(DL) : '' }); S.position.y = P.SEA; s.add(S)
      const b = new Bag({ ao: 0.24 }), nb = C.plain ? new Bag({ ao: 0.24 }) : b // nb: plants and flat pieces, no shadow pass
      if (C.plain) b.thin = nb
      // plaza: 1 m tiles in an ink frame
      const slab = (h, w, y, c) => b.put(plate(w * 2, w * 2, w * 0.42, h, 0.04), c, 0, y, 0, { r: [-Math.PI / 2, 0, 0], k: C.plain ? 0.25 : 0 })
      slab(0.16, PL + 0.12, 0.0, C.edge); slab(0.16, PL - 0.24, 0.005, C.joint)
      if (C.plain) { // loose stones that follow the plaza's outline, not a grid
        for (const [j, R] of [2.4, 2.92, 3.44, 3.9].entries()) {
          const pt = a => { const c = Math.cos(a), q = Math.sin(a), k = R / Math.pow(c ** 4 + q ** 4, 0.25); return [c * k, q * k] }, N = 480, len = [0]; for (let i = 1; i <= N; i++) { const [a, b2] = pt((i - 1) / N * 6.28319), [u, v] = pt(i / N * 6.28319); len.push(len[i - 1] + Math.hypot(u - a, v - b2)) }
          const n = Math.round(len[N] / 0.72); let at = 0
          for (let i = 0; i < n; i++) { const L0 = (i + (j % 2) * 0.5 + (r() - 0.5) * 0.16) / n * len[N]; while (at < N && len[at + 1] < L0) at++; const a = at / N * 6.28319, [x, z] = pt(a), [u, v] = pt(a + 0.02), w = 0.62 + r() * 0.1; nb.put(rbox(w, 0.1, 0.46 * Math.hypot(x, z) / R * (0.94 + r() * 0.08), 0.045, 1), vary(['#f4eee0', '#eadfca', '#f8f4ea', '#e4d8c2'][(r() * 4) | 0], r, 0.008, 0.03, 0.015), x, 0.065, z, { r: [0, -Math.atan2(v - z, u - x) + (r() - 0.5) * 0.1, 0], k: 0.25 }) }
        }
        for (const x of [-1, 1]) for (const z of [-1, 1]) nb.put(rbox(0.5, 0.1, 0.36, 0.049, 2), '#eadfca', x * 3.62, 0.065, z * 3.62, { r: [0, x * z * Math.PI / 4, 0], k: 0.25 })
      } else for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) { const x = i * 0.905, z = k * 0.905; if (Math.max(Math.abs(x), Math.abs(z)) > PL - 0.5 || (Math.abs(i) === 4 && Math.abs(k) === 4) || sq(x, z) < 1.4) continue; const dark = !C.plain && ((i === -3 && k === 3) || (i === 4 && k === -1) || (i === -4 && k === 0) || (i === 1 && k === 4)); b.put(rbox(0.86, 0.08, 0.86, 0.03, 1), dark ? INK2 : vary(C.tile[(i * 5 + k * 3 + 90) % 3], r, 0.006, 0.02, 0.012), x, 0.075, z) }
      // fountain: a rounded square basin around the logo
      b.put(squircle(weld(lathe([[1.95, 0], [2.02, 0.12], [1.93, 0.28], [2.02, 0.44], [2.02, 0.56], [1.9, 0.62], [1.76, 0.56], [1.72, 0.4]], 56))), PAPER2, 0, 0.05, 0, { to: '#ffffff' })
      if (!C.plain) b.put(squircle(weld(lathe([[0.95, 0.2], [0.95, 0.62], [0.9, 0.74], [0.8, 0.78], [0.3, 0.79], [0, 0.79]], 48, false))), PAPER2, 0, 0, 0, { to: PAPER, s: [1.1, 1, 0.72], r: [0, SY, 0] })
      if (C.plain) b.put(squircle(weld(lathe([[0.46, 0.3], [0.36, 0.55], [0.2, 0.8], [0.2, 1.05], [0.34, 1.24], [0.8, 1.38], [0.9, 1.5], [0.82, 1.55], [0.7, 1.48]], 48))), PAPER2, 0, 0, 0, { to: '#ffffff' })
      const y0 = 0.76
      if (!C.plain) b.in(0, y0, 0, SY, 1, () => lean(b, -1, () => b.put(ring(0.21), C.logo, lx(104), ly(169), 0, { gloss: 0.4 })))
      const hx = Math.cos(SY) * lx(145), hz = -Math.sin(SY) * lx(145), top = C.plain ? 0 : crane(b, hx, hz, C)
      const F = C.plain ? null : figure(mat, { back: [0, 0, 0, q => { lean(q, 1, () => q.put(ring(0.21), C.logo, lx(139), ly(134.5), 0)); hook(q, RED) }], rope: [lx(145), 0, 0, q => q.put(cyl(0.02, 0.02, 1, 6), INK2, 0, 0.5, 0)] }); if (F) { F.group.position.y = y0; F.group.rotation.y = SY; s.add(F.group) }
      const ropeY = ly(17)

      const plants = [], plant = (x, z, fn) => { const n = nb.n; fn(); plants.push([n, nb.n, x, z, false]) } // wild plants step aside for a piece
      let smoke = [1.25, 5.15, -0.7]; if (!C.plain) house(b, C)
      if (!C.plain) P.TREES.forEach(([k, x, z, sc, v]) => { k === 'pine' ? pine(b, x, z, sc, v, C) : k === 'palm' ? palm(b, x, z, sc, C) : tree(b, x, z, sc, v, k, C) })
      P.flowers(rng).forEach(([x, z, sz, v], i) => { if (free(x, z, 0.1)) C.plain ? plant(x, z, () => F2.flower(nb, x, z, sz, i % 16 === 3 ? 0.99 : Math.min(v, 0.74), C.petals, C.leaf1[0])) : flower(b, x, z, sz, i % 16 === 3 ? 0.99 : Math.min(v, 0.74), Object.assign(C.petals, { leaf: C.leaf1[0] })) })
      if (!C.plain) for (const [x, z, sc, v] of P.ROCKS) b.put(blob(sc, 4, 0.09, v * 9, 2.2), PAPER3, x, 0.1 * sc, z, { s: [1.15, 0.72, 1], to: PAPER })
      const tuft = (x, z) => plant(x, z, () => { const y = F2.hillH(x, z); for (let k = 0; k < 4; k++) F2.blade(nb, x + (k - 1.5) * 0.05, y, z + (k % 2) * 0.05, 0.17 + r() * 0.12, k * 1.7 + x, C.tuft[0], C.tuft[1]) })
      for (let i = 0; i < C.tufts; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 13, x = Math.cos(a) * q, z = Math.sin(a) * q; if (!free(x, z, 0.15)) continue; if (C.plain) { tuft(x, z); continue } for (let k = -1; k < 2; k++) b.put(cone(0.035, 0.17 + r() * 0.07, 4), C.tuft[0], x + k * 0.055, 0.075, z + (k ? 0 : 0.03), { r: [0, 0, -k * 0.4], to: C.tuft[1], sway: 0.35 }) }
      if (!C.plain) for (const [x, z] of [[-3.2, 7.9], [-8.6, 1.9], [7.9, 2.6]]) { b.put(blob(0.5, 4, 0.08, x), C.leaf2[0], x, 0.32, z, { to: C.leaf1[1], sway: 0.2, s: [1.2, 0.9, 1] }); b.put(blob(0.36, 3, 0.08, z), C.leaf2[0], x + 0.5, 0.24, z + 0.15, { to: C.leaf1[1], sway: 0.2 }) }
      // lamp posts: ink gooseneck, red hook, hanging lantern
      const lamps = P.LAMPS.map(([x, z]) => { const d = x > 0 ? 1 : -1, X0 = x + d * 0.3, lxx = X0 - d * 0.62; b.in(X0, 0, z, d > 0 ? Math.PI : 0, 1, () => { b.put(lathe([[0.2, 0], [0.19, 0.1], [0.08, 0.18], [0.055, 0.4]], 16), INK); b.put(tube([[0, 0.2, 0], [0, 1.6, 0], [0, 2.5, 0], [0.16, 2.88, 0], [0.45, 2.88, 0], [0.6, 2.66, 0]], 0.05, 30, 10), INK); b.put(torus(0.06, 0.02, 8, 6), RED, 0.62, 2.58, 0); b.put(lathe([[0.27, 0], [0.22, 0.12], [0.06, 0.2], [0, 0.23]], 20), INK, 0.62, 2.29, 0); b.put(rbox(0.34, 0.36, 0.34, 0.13, 4), '#ffd9a0', 0.62, 2.14, 0, { glow: 1.05 }) }); X.points.push([lxx, 2.1, z, '#ffc889', 14, 9]); return [lxx, 2.14, z, 3.1, '#ffb65c'] })
      b.in(P.BENCH.x, 0.08, P.BENCH.z, P.BENCH.ry, 1, () => { for (const z of [-0.14, 0.06, 0.26]) b.put(rbox(1.8, 0.08, 0.18, 0.04, 2), WOODL, 0, 0.44, z); for (const y of [0.62, 0.82]) b.put(rbox(1.8, 0.16, 0.08, 0.04, 2), WOODL, 0, y, -0.3, { r: [-0.15, 0, 0] }); for (const x of [-0.68, 0.68]) { b.put(frame(0.58, 0.42, 0.12, 0.07, 0.09, 0.03), INK, x, 0.21, 0.06, { r: [0, Math.PI / 2, 0] }); b.put(cap(0.04, 0.5), INK, x, 0.66, -0.25, { r: [-0.15, 0, 0] }) } })
      if (C.plain) { b.in(-8.4, 0, -1.3, -0.75, 1, () => mailbox(b))
        const MD = [[4.6, 8.3], [-1.4, 8.4], [-6.4, 8.2], [11.2, 1.6], [-11.6, 2.2], [6.9, -9.2], [-4.4, -8.9], [1.9, -8.6]]; for (const [mx, mz] of MD) for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.1, x = mx + Math.cos(a) * q, z = mz + Math.sin(a) * q; if (ok(x, z, 0) && F2.pathD(x, z) > 0.7) plant(x, z, () => F2.blade(nb, x, F2.hillH(x, z), z, 0.35 + r() * 0.4, a, '#76ab58', i % 5 ? '#c3dd90' : '#ead9a0')) }
        for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 3.6, x = P.HOUSE.x + Math.cos(a) * q, z = P.HOUSE.z + Math.sin(a) * q; if (shore(x, z) < -0.5 && sq(x, z) > PL + 0.3) tuft(x, z) } for (let i = 0; i < 8; i++) tuft(-8.3 + r() * 2.6, 3.7 + r() * 1.6); for (let i = 0; i < 90; i++) { const a = r() * 6.283, q = P.landR(a) - 0.7 + r() * 3.2; tuft(Math.cos(a) * q, Math.sin(a) * q) } for (let j = 0; j < 7; j++) { const a = j * 0.9 + 0.35, q = P.landR(a) + 0.9; for (let i = 0; i < 14; i++) { const x = Math.cos(a) * q + (r() - 0.5) * 1.8, z = Math.sin(a) * q + (r() - 0.5) * 1.8; plant(x, z, () => F2.blade(nb, x, 0, z, 0.35 + r() * 0.35, r() * 6, '#76ab58', '#c3dd90')) } } } else { b.in(CAB[0], 0, CAB[1], CAB[2], 1.05, () => cabinet(b)); b.in(BOARD[0], 0, BOARD[1], BOARD[2], 1, () => board(b)) }
      // deck and furniture
      const D = P.DECK
      for (let j = 0; j < 10; j++) nb.put(rbox(D.w, D.y, 0.48, 0.05, 2), vary(C.deck, r, 0.006, 0.03, 0.02), D.x, D.y / 2, D.z - D.d / 2 + 0.25 + j * 0.5, { k: C.plain ? 0.25 : 0 })
      const e = new Bag(); for (const [id, x, z, q] of C.furn || P.FURN) e.in(D.x + x, D.y, D.z + z, q * Math.PI / 2, 1, () => FURN[id](e, C))
      b.in(D.x + (C.plain ? 2.5 : 2.45), D.y, D.z - (C.plain ? 2 : 1.9), 0, 1, () => { b.put(squircle(weld(lathe([[0.2, 0], [0.25, 0.12], [0.25, 0.34], [0.2, 0.34]], 28))), PAPER, 0, 0, 0); for (let i = 0; i < 6; i++) b.put(sph(0.16, 10, 8), C.palm[i % 2], Math.cos(i) * 0.15, 0.5 + (i % 3) * 0.12, Math.sin(i) * 0.15, { s: [0.7, 1.3, 0.7], r: [Math.sin(i) * 0.5, 0, -Math.cos(i) * 0.5], sway: 0.2 }) })
      let wild = null; if (C.plain) { wild = nb.mesh(mat, s, false); X.points.push([DL[0], DL[1], DL[2], '#ffc889', 10, 7]) }
      b.mesh(mat, s); e.mesh(mat, s)
      const c = Math.cos(HO.ry), q = Math.sin(HO.ry); X.points.push([D.x - 1.7, 1.5, D.z - 1.4, '#ffbf7a', 9, 7], [HO.x + q * 3, 1.7, HO.z + c * 3, '#ffbf7a', 9, 7])
      halos(s, [...lamps, [D.x - 1.7, D.y + 1.2, D.z - 1.6, 2.4, '#ffb65c'], ...(C.plain ? [] : [[MAST[0], 7.5, MAST[1], 1.8, '#ff5a4e'], [CAB[0], 1.4, CAB[1] + 0.3, 2, '#7fc4c0']])])
      let coast = null; if (C.plain) { coast = new THREE.Group(); const k = new Bag({ ao: 0.24 }); F2.dock(k, C); k.mesh(mat, coast, false); halos(coast, [[DL[0], DL[1], DL[2], 2.6, '#ffb65c']]); s.add(coast) }
      // water: jets arc in from the basin rim to the plinth
      const w1 = pool(1.78, { a: C.water[0], b: C.water[1], spots: 8, land: 1.12, sq: 1, extra: C.plain ? F2.POOL_EXTRA : '' }, 56); w1.position.y = 0.5; s.add(w1)
      if (C.plain) { // a plain two tier fountain in the same rounded square
        const w2 = pool(0.78, { a: C.water[0], b: C.water[1], spots: 4, land: 0.05, sq: 1 }, 40); w2.position.y = 1.51; s.add(w2); streams(s, 8, [0.86, 1.52], [1.2, 0.5], 0.14, 0.045, { a: C.water[0] }); streams(s, 4, [0.03, 1.5], [0.36, 1.5], 0.34, 0.035, { a: C.water[0], turn: 0.5 })
      } else streams(s, 8, [1.72, 0.6], [1.12, 0.5], 0.42, 0.04, { a: C.water[0], turn: 0.5 })
      const d1 = drops(s, one(sph(0.04, 6, 4), '#ffffff', { glow: 1 }), material({ lambert: true, rim: ['#ffffff', 0.5, 1.5], glow: [0.3, 0.45] }), 16, 2, [1.16, 0.5], [0.96, 0.5], 0.16, 1.3)
      const sm = new THREE.InstancedMesh(one(sph(0.2, 10, 8), '#ffffff'), new THREE.MeshLambertMaterial({ color: '#fffdf8', transparent: true, opacity: 0.75, depthWrite: false }), 5); sm.frustumCulled = false; s.add(sm)
      const M = new THREE.Matrix4(), puff = [HO.x + smoke[0] * c + smoke[2] * q, HO.z - smoke[0] * q + smoke[2] * c]; let hy = 0, cx = puff[0], cz = puff[1]; const HL = X.points.length - 1, DLI = X.points.findIndex(p => p[2] === DL[2])
      const LK = C.plain ? F2.LOOKS(C) : []; X.player = C.plain ? F2.person(mat, LK[0]) : hero(mat); X.pet = puppy(mat, C.plain ? { collar: RED, tag: PAPER } : { fur: PAPER2, furTo: '#ffffff', muzzle: '#ffffff', ear: INK, collar: RED, tag: PAPER }); s.add(X.player.group, X.pet.group)
      let live = null
      if (C.plain) {
        const bk = F2.boat(mat, C); coast.add(bk); const cl = F2.clouds(s); F2.fireflies(s); F2.critters(s, C)
        const V = [[2.75, 4.05, -0.25, 0.1, 1], [-1.55, 4.5, 0.62, 0.1, 2], [P.BENCH.x + Math.sin(P.BENCH.ry) * 0.22 + 0.3, P.BENCH.z + Math.cos(P.BENCH.ry) * 0.22 + 0.22, P.BENCH.ry, 0.27, 3]].map(([x, z, ry, y, k]) => { const f = F2.person(mat, { ...LK[k], ph: k * 2.3 }); f.group.position.set(x, y, z); f.group.rotation.y = ry; s.add(f.group); return f })
        const day = new THREE.Color('#ffffff'), eve = new THREE.Color('#e9a69a')
        live = (t, n) => { V[0].pose(0, 0, t); V[1].pose(0, 0, t); V[2].sit(t); bk.position.y = P.SEA + 0.34 + Math.sin(t * 1.1) * 0.05; bk.rotation.z = Math.sin(t * 0.9) * 0.05; bk.rotation.x = Math.sin(t * 0.7) * 0.02; cl.rotation.y = t * 0.0025; cl.material.color.copy(day).lerp(eve, n) }
      }
      if (C.plain) {
        const red = material({ lambert: true, rim: ['#fffaf0', 0.26, 2.6], glow: [0.1, 1.15], fn: 'uniform float uBad;\n', frag: WINDOW + ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .12, .08), uBad * .6);' }), geo = {}
        const shape = (k, v) => geo[k + v] || (geo[k + v] = (() => {
          const a = new Bag({ ao: 0.24 }), t = new Bag({ ao: 0.24 })
          if (k === 'house') { a.thin = t; smoke = F2.house(a, C, HK); return [a.geo(), t.geo()] }
          if (k === 'garden') garden(t, C)
          else if (k === 'tree') { if (v === 2) pine(a, 0, 0, 1, 0.4, C); else if (v === 3) palm(a, 0, 0, 1, C); else F2.tree(a, 0, 0, 1, [0.2, 0.75, 0, 0, 0.5][v], [0, 2, 0, 0, 1][v], C, v === 1) }
          else if (k === 'bush') { const q = v ? -1 : 1; for (const [r, x, y, z] of [[0.5, -0.22, 0.32, 0.05], [0.36, 0.3, 0.24, -0.05]]) a.put(blob(r, r > 0.4 ? 4 : 3, 0.08, x + v * 5), C.leaf2[0], x * q, y, z, { to: C.leaf1[1], sway: 0.2, s: [1.15, 0.9, 1] }) }
          else if (k === 'rock') { F2.rock(a, -0.05, 0.12, 0, 0.8, v * 4 + 2, '#b9b2a6', '#ece7db'); if (v !== 1) F2.rock(a, 0.75, 0.05, 0.4, 0.42, v * 3 + 5, '#b9b2a6', '#ece7db') }
          return [a.n ? a.geo() : null, t.n ? t.geo() : null]
        })())
        const old = wild.geometry.attributes.position, up = old.array.slice(), edge = (x, z) => { const k = (PL - 0.3) / sq(x, z); return [x * k, z * k] }, gone = v => v.set(99, 99, 99, 98)
        const shells = new THREE.Group(); s.add(shells); let was = -1, shellKey = ''; const dz0 = coastZ(DL[0])
        const spot = (x, z) => T.flat(x, z) || (sq(x, z) < PL + 0.12 ? '광장에는 놓을 수 없습니다' : rectSd(x, z, DECK_R) < 0 ? '나무 데크에는 놓을 수 없습니다' : Math.abs(x - 5.2) < 0.95 && z < -9.2 - P.GROW.v ? '선착장 앞은 비워 두어야 합니다' : '')
        const PY = X.play = play(X, s, mat, C, { T, key: 'devcol-sample-f-play' + KEY, save: !qs.has('clean'), boat: coast.children.find(m => m.isMesh && m.position.y > P.SEA + 0.1 && m.position.x > 6), maxFlowers: KINDS.flower.max, blocked: (x, z) => shore(x, z) > -0.5 || T.wetAt(x, z) > 0.15 || sq(x, z) < 2.35 || rectSd(x, z, DECK_R) < 0.3 || onRect(x, z, 0.3) || DOTS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.25) })
        const yard = new THREE.Group(); s.add(yard); const outside = X.build = builder(X, {
          key: 'devcol-sample-f-2' + KEY, tabs: [['nature', '자연'], ['farm', '공방'], ['land', '땅'], ['look', '집과 색']], seeds: PY.seeds, fresh: PY.fresh, check: PY.check, gone: PY.gone, extra: X.looks, hints: { nature: '심을 것을 고르거나, 섬에 있는 것을 눌러 옮기세요.', farm: '기계의 앞을 컨베이어나 상자에 이어 주세요. 화살표가 앞입니다.', look: '집을 옮기거나 집 모양과 섬 색을 바꿉니다.' }, kinds: KINDS, root: yard, lim: [18, 16], tops: [2.4, 1.6, 0.8, 0], y: T.y, terra: T, onTab: () => X.sync && X.sync(), rects: FIXED, dots: DOTS, start: demo ? DEMO : START, spot, save: !qs.has('clean'), hello: '놓을 것을 고르거나, 섬에 있는 것을 눌러 옮기세요.',
          keepOff: R => (sq(R[0], R[1]) < PL + 0.9 ? '광장 옆은 고칠 수 없습니다' : rectsMeet(R, DECK_R) ? '나무 데크 옆은 고칠 수 없습니다' : Math.abs(R[0] - 5.2) < 1.3 && R[1] < -8.6 - P.GROW.v ? '선착장 앞은 고칠 수 없습니다' : FIXED.some(t => rectsMeet(R, t)) || DOTS.some(([x, z, r]) => rectSd(x, z, R) < r) ? '이미 있는 물건 옆은 고칠 수 없습니다' : ''),
          make(k, v, d) { if (k === 'flower' || GEARS[k]) return PY.make(k, v, d); const g = new THREE.Group(); shape(k, v).forEach((e, i) => { if (!e) return; const m = new THREE.Mesh(e, mat); m.castShadow = !i; m.receiveShadow = true; g.add(m) }); return g },
          ghost(g, on) { PY.ghost(g, on, red) },
          changed(rects, items) {
            PY.changed()
            cellMap(rects, T); let any = false
            for (const p of plants) { const x = p[2], z = p[3], y = shore(x, z) > -0.45 || T.wetAt(x, z) > 0.08 || T.flat(x, z) || rects.some(t => rectSd(x, z, t) < 0.08) ? -40 : T.y(x, z); if (y === p[4]) continue; p[4] = y; any = true; for (let i = p[0]; i < p[1]; i++) old.array[i * 3 + 1] = up[i * 3 + 1] + y }
            if (any) old.needsUpdate = true
            const wk = T.size + JSON.stringify(T.save().w); if (wk !== shellKey) { shellKey = wk; for (const m of shells.children) m.geometry.dispose(); shells.clear(); const k = new Bag(); F2.beach(k, (x, z) => T.wetAt(x, z) > 0.05); if (k.n) k.mesh(mat, shells, false) }
            if (was !== T.size) { was = T.size; const dz = coastZ(DL[0]) - dz0; coast.position.z = dz; U.uDock.value = -dz; if (X.lamps) X.lamps[DLI].position.z = DL[2] + dz; U.uPath.value[2].set(5.2, -10.4, 5.2, -10.4 + dz); U.uPath.value[3].set(0, 10, 0, 10 + P.GROW.v) }
            const bl = items.find(i => i.k === 'tree' && i.v === 1); if (bl) U.uPetal.value.set(bl.x + 0.7, T.y(bl.x, bl.z), bl.z + 8.05); else U.uPetal.value.set(0, -99, 0)
            const [u0, u1] = U.uPath.value, h = items.find(i => i.k === 'house'), v = items.find(i => i.k === 'garden')
            if (h) { const a = h.q * Math.PI / 12, fx = Math.sin(a), fz = Math.cos(a), x = h.x + fx * 2.6, z = h.z + fz * 2.6, [ex, ez] = edge(x, z), l = Math.hypot(ex - x, ez - z), near = (fx * (ex - x) + fz * (ez - z)) / l > 0.35 && l < 7; u0.set(x, z, near ? ex : x + fx * 1.3, near ? ez : z + fz * 1.3) } else gone(u0)
            if (v && sq(v.x, v.z) < 10) u1.set(v.x, v.z, ...edge(v.x, v.z)); else gone(u1)
          },
        })
        PY.start(outside)
        // the inside of the house, far behind the island; its own list of pieces
        const wallMat = material({ lambert: true, rim: ['#fffaf0', 0.1, 3], frag: ' diffuseColor.rgb *= .97 + .05 * vn(vL.xy * 3. + vL.z);' }), floorMat = material({ lambert: true, rim: ['#fffaf0', 0.1, 3] }), rm = room(mat, wallMat, floorMat, C), look = { w: 0, f: 0 }; rm.root.position.set(0, 0, 70); rm.root.visible = false; s.add(rm.root)
        try { const v = JSON.parse(localStorage.getItem('devcol-sample-f-look')); if (v && !qs.has('clean')) { look.w = (v.w | 0) % WALLS.length || 0; look.f = (v.f | 0) % FLOORS.length || 0 } } catch (e) { /* private window */ }
        const extra = document.createElement('div'), paint = () => { wallMat.color.set(WALLS[look.w][1]); floorMat.color.set(FLOORS[look.f][1]); extra.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(look[b.dataset.k] === +b.dataset.i))); if (!qs.has('clean')) try { localStorage.setItem('devcol-sample-f-look', JSON.stringify(look)) } catch (e) { /* private window */ } }
        extra.className = 'looks'; for (const [k, t, list] of [['w', '벽', WALLS], ['f', '바닥', FLOORS]]) { const l = document.createElement('span'); l.textContent = t; const g = document.createElement('div'); g.className = 'swatch'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', t); g.append(l); list.forEach(([n, c], i) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'dot'; x.title = n; x.setAttribute('aria-label', n); x.dataset.k = k; x.dataset.i = i; x.style.setProperty('--c', k === 'f' ? ['#e3c193', '#a5794f', '#bdaa8b'][i] : c); x.onclick = () => { look[k] = i; paint() }; g.append(x) }); extra.append(g) } paint()
        wallMat.emissive.set('#fff2dc'); wallMat.emissiveIntensity = 0.05; const parts = {}, piece = k => parts[k] || (parts[k] = (() => { const a = new Bag({ ao: 0.18 }); (EXTRA[k] || FURN[k])(a, C); return a.geo() })())
        const inside = builder(X, {
          key: 'devcol-sample-f-room', kinds: ROOM_KINDS, root: rm.root, lim: [RW / 2, RD / 2], tops: [0], y: () => 0, rects: [], dots: [], start: { items: ROOM_START }, save: !qs.has('clean'), extra, hello: '가구를 고르거나, 방에 있는 것을 눌러 옮기세요.',
          spot: (x, z) => inRoom(x, z) || (rectSd(x, z, DOOR) < 0 ? '문 앞은 비워 두어야 합니다' : ''),
          make(k) { const g = new THREE.Group(), m = new THREE.Mesh(piece(k), mat); m.castShadow = k !== 'rug'; m.receiveShadow = true; g.add(m); return g }, ghost(g, on) { g.children.forEach(m => { m.material = on ? red : mat }) }, changed() { },
        })
        X.room = { rm, build: inside, base: rm.root.position, lamp() { const l = inside.of('lamp'); return l ? [l.x, 1.5, l.z] : [0, 2.3, 0] } }
      }
      X.update = (t, dt, night) => {
        if (live) live(t, night || 0)
        if (X.play) X.play.tick(t, dt)
        if (X.build) { X.build.tick(dt); const g = X.build.of('house').g, a = g.rotation.y; X.room.build.tick(dt); X.room.rm.tick(X.cam); hy = g.position.y; const c = Math.cos(a), q = Math.sin(a); cx = g.position.x + smoke[0] * c + smoke[2] * q; cz = g.position.z - smoke[0] * q + smoke[2] * c; if (X.lamps) { if (X.indoor) { const l = X.room.lamp(); X.lamps[HL].position.set(l[0] * 0.72, l[1] + 0.35, l[2] * 0.55 + 70) } else X.lamps[HL].position.set(g.position.x + q * 3, 1.7 + hy, g.position.z + c * 3) } }
        d1(t); for (let i = 0; i < 5; i++) { const f = (t * 0.16 + i / 5) % 1, k = Math.sin(f * 3.14) * (0.6 + f); M.makeScale(k, k, k).setPosition(cx + f * 0.9 + Math.sin(t + i) * 0.08, hy + smoke[1] + f * 1.9, cz - f * 0.3); sm.setMatrixAt(i, M) } sm.instanceMatrix.needsUpdate = true
        // every 9 s the hook lifts the back square, holds, and sets it down again; it never clears the front square
        if (!F) return
        const p = t % 9, up = p < 3.5 ? 0 : p < 5 ? (1 - Math.cos((p - 3.5) / 1.5 * Math.PI)) / 2 : p < 6 ? 1 : p < 7.6 ? (1 + Math.cos((p - 6) / 1.6 * Math.PI)) / 2 : 0, lift = up * 0.32
        F.p.back.position.y = lift; F.p.rope.position.y = ropeY + lift; F.p.rope.scale.y = Math.max(0.1, top - y0 - ropeY - lift)
      }
    } }
}

const DP = {
  base: { key: 'd', title: 'D. A에 DevCol을 입힌 섬', line: '둥근 모양은 A 그대로입니다. 광장 가운데에 로고를 세웠고, 색은 잉크와 종이가 중심이며 빨강은 물건마다 한 점만 씁니다.',
    day: { top: '#8fc4dc', hor: '#f4f1e6', fog: [60, 210], sun: '#fff1d8', si: 2.2, dir: [-22, 42, 36], hs: '#eef3f6', hg: '#e2dabb', hi: 1.7, exp: 1.1, glow: '#2a2010' },
    eve: { top: '#454d72', hor: '#efb294', fog: [50, 190], sun: '#ffa67e', si: 1.55, dir: [-40, 22, 24], hs: '#b3acd8', hg: '#a88c92', hi: 1.35, exp: 1.1, glow: '#6b3216', water: '#a797b4' } },
  rings: [[-1.6, 0, '#a3c97a'], [-0.7, -0.01, '#a6cb7c'], [-0.15, -0.07, '#b1d084'], [0.12, -0.17, '#cbd89a'], [0.3, -0.26, '#efe5cb'], [1, -0.4, '#f4ecd8'], [2, -0.72, '#f0e6d0'], [3, -1.12, '#e2d5b8'], [4.2, -1.6, '#cdbf9f'], [7, -2.6, '#bfb294']],
  grid: { lo: '.9,.96,.9', hi: '1.06,1.04,.97', c: '1.,1.,.94', a: '.3' }, sea: { shallow: '#b5e3da', mid: '#73c2cb', deep: '#58a5c0' }, water: ['#c0e9e8', '#86cdd8'],
  wall: '#f3eee2', roof: '#45413d', mast: INK, logo: '#1f1d1b', edge: INK, joint: '#ddd6c6', tile: ['#f6f2e8', '#efe9db', '#fbf8f0'], deck: '#d6b082', sofa: ['#3f5a55', '#54736c', '#f0eadd'], red: RED,
  trunk: ['#7a5c45', '#a07f60'], leaf1: ['#5f9a50', '#b9d97c'], leaf2: ['#4f8a5c', '#a5cd7b'], bloom: ['#e9d9d2', '#ffffff'], pine: ['#3c7a62', '#8fbf90'], palm: ['#74b56a', '#5ba062'], petals: ['#ffffff', '#fbf3dc', '#f3d98c', RED], tufts: 230, tuft: ['#82b562', '#c3dd90'],
}
export const d = make(DP)
export const e = make({
  base: { key: 'e', title: 'E. 사이트 화면 같은 종이 섬', line: 'D를 사이트 쪽으로 더 밀었습니다. 땅은 모눈종이이고 나무만 옅은 초록입니다. 저녁 하늘은 사이트 다크 모드의 숯색입니다.',
    day: { top: '#cfdcdc', hor: '#f4f3ef', fog: [55, 170], sun: '#fff6e8', si: 1.75, dir: [-22, 42, 36], hs: '#f7f8fa', hg: '#e6e2d8', hi: 1.85, exp: 1.05, glow: '#141008' },
    eve: { top: '#1a1a1b', hor: '#4a4644', fog: [45, 170], sun: '#ffc79c', si: 0.95, dir: [-40, 26, 24], hs: '#8f929c', hg: '#6f655c', hi: 1.15, exp: 1.08, glow: '#3a2114', water: '#6f7682' } },
  rings: [[-1.6, 0, '#fdfcfa'], [-0.7, -0.01, '#fdfcfa'], [-0.15, -0.07, '#faf8f3'], [0.12, -0.17, '#f1ede4'], [0.3, -0.26, '#e9e4d9'], [1, -0.4, '#e3ddd0'], [2, -0.72, '#dbd4c5'], [3, -1.12, '#cac0a9'], [4.2, -1.6, '#b8ae98'], [7, -2.6, '#a8a08c']],
  grid: { lo: '.975,.975,.965', hi: '1.01,1.01,1.', c: '.07,.07,.07', a: '.2' }, sea: { shallow: '#e3eeea', mid: '#c3dcdb', deep: '#9dc1c8' }, water: ['#dcefee', '#a9d0d6'],
  wall: '#f6f2e9', roof: '#393633', mast: INK, logo: '#1a1918', edge: INK, joint: '#ddd8cc', tile: ['#fbf9f4', '#f5f2ea', '#ffffff'], deck: '#dcc3a0', sofa: ['#3a3734', '#4f4b46', '#f0eadd'], red: RED,
  trunk: ['#6d6258', '#978a7c'], leaf1: ['#83a07a', '#cfdcb6'], leaf2: ['#718f74', '#bfd0ae'], bloom: ['#ece6da', '#ffffff'], pine: ['#5b7d6e', '#a9c2ad'], palm: ['#8fb08a', '#769a78'], petals: ['#ffffff', '#fffdf6', '#e9dfc6', RED], tufts: 110, tuft: ['#9db18c', '#cbd8b4'],
})

// F: a regular player's island. D's shapes and palette without the brand: no logo sculpture, crane, sign or badge, and the player picks the colour.
const PICK = [['청록', '#4f8580', '#d2463f', ['#3f8078', '#5d9f94'], ['#4d7f79', '#669a92']], ['벽돌', '#bb6b52', '#4f8580', ['#b9634c', '#d08468'], ['#a9634e', '#c27f67']], ['남색', '#54678f', '#e0a43a', ['#4a5f8c', '#6c82ad'], ['#4c5f88', '#6a7da5']], ['겨자', '#cc9d45', '#54678f', ['#c79236', '#dcb05c'], ['#b98f45', '#d0aa66']]]
const c = (+new URLSearchParams(location.search).get('c') || 0) % 4, [, roof, point, top, sf] = PICK[c]
export const f = make({ ...DP, base: { ...DP.base, key: 'f', title: 'F. 다른 유저의 섬', line: `D와 모양과 재질은 같고 로고는 우체통 옆면에만 작게 있습니다. 집 모양과 색은 섬 주인이 고릅니다. 꽃, 텃밭, 기계, 로봇을 누르면 할 일이 나옵니다.`, cells: true, colors: PICK.map(p => [p[0], p[1]]), houses: F2.HOUSES.map(h => h[0]), pick: { c, h: HK }, sky: F2.MOON_SKY,
    day: { ...DP.base.day, hor: '#e2f0f0', fog: [30, 230], hg: '#f0e3c0', hi: 1.8 }, eve: { ...DP.base.eve, top: '#3a4270', fog: [35, 220], hg: '#b7968f' } },
  plain: 1, wall: '#f8efdc', furn: [['rug', 0, -0.5, 0], ['sofa', 0, -2, 0], ['table', 0, 0, 0], ['chair', 1.5, 0.1, 3.22], ['lamp', -1.5, -2, 0]], roof, red: point, top, sofa: [...sf, '#f0eadd'], edge: '#cdbfa6', bloom: ['#e6a9b4', '#fbe3e2'], petals: ['#ffffff', '#fbf3dc', '#f3d98c', point] })
