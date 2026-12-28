// B: today's blocks and proportions, with chamfered edges, layered detail, hue-shifted light and real depth in the materials.
import { THREE, Bag, material, land, sea, pool, drops, streams, halos, figure, rng, vary, box, cyl, cone, ico, rbox, blob } from './art.js'
import * as P from './plan.js'
const cb = (w, h, d, r = 0.045) => rbox(w, h, d, r, 1)
const CREAM = '#ffe8c2', WOOD = '#b0703a', WOODD = '#6b3d26', WOODL = '#d9995a', RED = '#e0443c', TEAL = '#1f9d94', GOLD = '#ffb92e', INK = '#2b3358', STONE = '#a9a7bd', STONEL = '#d8d2dc'
const one = (g, c, o) => new Bag().put(g, c, 0, 0, 0, o).geo()
const WINDOW = 'if (vFx.w > .5) diffuseColor.rgb = mix(vec3(.12, .42, .62) + .25 * step(.5, fract((vL.x + vL.y) * 1.1)), diffuseColor.rgb, uNight);'

const CROWN = { round: [['#177a5a', '#9ed43c'], ['#1a8a4e', '#c7dc3e']], bloom: [['#b8285e', '#ff9ab4'], ['#c22a66', '#ff9ec0']] }
function tree(b, x, z, s, v, kind) {
  const c = CROWN[kind][v > 0.4 ? 1 : 0], r = rng((v * 100) | 0)
  b.in(x, 0, z, v * 6, s * 1.2, () => {
    b.put(cyl(0.19, 0.32, 1.5, 6), WOODD, 0, 0.7, 0, { to: '#a86a3c' }); for (const a of [0.4, 2.6, 4.6]) b.put(box(0.16, 0.16, 0.42), WOODD, Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26, { r: [0.35, 1.57 - a, 0] }); b.put(cyl(0.06, 0.1, 0.8, 5), '#8a5230', 0.32, 1.35, 0.1, { r: [0, 0, -0.85] })
    const P2 = [[0, 2.2, 0, 1.12], [0.78, 1.75, 0.3, 0.72], [-0.72, 1.95, 0.35, 0.66], [0.1, 1.85, -0.78, 0.7], [-0.3, 2.95, -0.1, 0.66], [0.45, 2.65, 0.45, 0.5]]
    P2.forEach(([X, Y, Z, R], i) => b.put(ico(R, i ? 0 : 1), vary(c[0], r, 0.02, 0.05, 0.03), X, Y, Z, { to: vary(c[1], r, 0.02, 0.05, 0.03), r: [i, i * 2, 0], sway: 0.5 }))
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.5 + (i % 5) * 0.36, R = 1.2 - Math.abs(y - 2.1) * 0.35; b.put(cb(0.24, 0.16, 0.24, 0.04), vary(c[1], r, 0.02, 0.05, 0.08), Math.cos(a) * R, y, Math.sin(a) * R, { r: [a, a, 0], sway: 0.6 }) }
  })
}
function pine(b, x, z, s, v) {
  b.in(x, 0, z, v * 6, s * 1.2, () => { b.put(cyl(0.15, 0.24, 1, 6), WOODD, 0, 0.45, 0, { to: '#95572f' }); [[1.28, 1.0, 1.1], [1.08, 1.0, 1.75], [0.86, 0.95, 2.4], [0.62, 0.9, 3], [0.36, 0.8, 3.6]].forEach(([R, h, y], i) => { b.put(cyl(R * 0.28, R, h, 7), '#0f5c55', 0, y, 0, { to: i < 3 ? '#3fae6b' : '#7fcf6a', r: [0, i * 0.5, 0], sway: 0.1 + i * 0.12 }); b.put(cyl(R * 0.96, R * 0.8, 0.12, 7), '#0c4a4c', 0, y - h / 2 - 0.04, 0, { r: [0, i * 0.5, 0], sway: 0.1 + i * 0.12 }) }) })
}
function palm(b, x, z, s) {
  b.in(x, -0.08, z, 0.4, s * 1.2, () => {
    let px = 0, py = 0; for (let i = 0; i < 7; i++) { b.put(cyl(0.21, 0.15, 0.5, 6), i % 2 ? '#a86f3e' : '#c98d50', px, py + 0.25, 0, { r: [0, i, -i * 0.055] }); px += i * 0.032; py += 0.45 }
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, w = i % 2; b.rot(px, py + 0.1, 0, [0, a, 0], () => { for (const [X, Y, L, t, R] of [[0.42, 0.14, 0.9, 0.15, 0.36], [1.12, 0.05, 0.75, -0.5, 0.3], [1.6, -0.36, 0.6, -1, 0.18]]) b.put(cone(R, L * 1.15, 4), w ? '#1d8f5b' : '#2fa95a', X, Y, 0, { r: [0, 0, -Math.PI / 2 + t], s: [0.35, 1, 1], to: w ? '#6cc84e' : '#a9dc4a', sway: 0.8 }) }) }
    for (const a of [0.5, 2.4, 4.4]) b.put(ico(0.17, 0), '#7a4526', px + Math.cos(a) * 0.24, py - 0.06, Math.sin(a) * 0.24)
  })
}
const FC = ['#ff5a4e', '#ffc21f', '#fff4e4', '#a35bff']
function flower(b, x, z, sz, v) {
  const h = 0.3 + sz * 0.2, c = FC[(v * 4) | 0], w = { sway: 0.6 }; b.put(box(0.045, h, 0.045), '#2a8a4a', x, h / 2, z, w); b.put(box(0.2, 0.04, 0.09), '#4db354', x + 0.09, h * 0.4, z, { r: [0, x, 0.5], ...w }); b.put(box(0.2, 0.04, 0.09), '#4db354', x - 0.08, h * 0.55, z, { r: [0, x, -0.5], ...w })
  b.rot(x, h, z, [0.4, x, 0], () => { b.put(box(0.3, 0.07, 0.11), c, 0, 0, 0, w); b.put(box(0.11, 0.07, 0.3), c, 0, 0.004, 0, w); b.put(box(0.2, 0.06, 0.2), vary(c, () => 0.9, 0, 0, 0.08), 0, 0.01, 0, { r: [0, 0.78, 0], ...w }); b.put(box(0.1, 0.09, 0.1), v * 4 >= 1 && v * 4 < 2 ? '#a8482a' : GOLD, 0, 0.04, 0, w) })
}
function house(b) {
  const r = rng(9)
  b.in(P.HOUSE.x, 0, P.HOUSE.z, P.HOUSE.ry, 1.6, () => {
    b.put(box(2.94, 2.2, 2.54), '#f2c489', 0, 1.1, 0, { to: '#fff0d2' })
    for (let j = 0; j < 2; j++) for (const [n, ax, L, o] of [[7, 0, 3.1, 1.33], [7, 0, 3.1, -1.33], [6, 1, 2.7, 1.53], [6, 1, 2.7, -1.53]]) for (let i = 0; i < n; i++) { const w = L / n, q = -L / 2 + w * (i + 0.5) + (j ? w * 0.25 : 0); if (ax === 0 && o > 0 && Math.abs(q) < 0.5) continue; b.put(cb(ax ? 0.14 : w * 0.95, 0.2, ax ? w * 0.95 : 0.14, 0.03), vary(STONE, r, 0.03, 0.06, 0.07), ax ? o : q, 0.1 + j * 0.2, ax ? q : o) }
    for (const x of [-1.46, 1.46]) for (const z of [-1.26, 1.26]) b.put(cb(0.18, 2.24, 0.18, 0.03), WOODD, x, 1.12, z, { to: '#8f5a34' })
    for (const z of [-1.29, 1.29]) b.put(cb(3.06, 0.16, 0.14, 0.03), WOODD, 0, 2.12, z); for (const x of [-1.49, 1.49]) { b.put(cb(0.14, 0.16, 2.66, 0.03), WOODD, x, 2.12, 0); b.put(cb(0.1, 1.9, 0.12, 0.02), WOODD, x, 1.2, 0, { r: [0.75, 0, 0], s: [1, 0.85, 1] }) }
    // roof: the same four-sided pyramid, in five stepped courses of tiles
    const n = 6; for (let i = 0; i < n; i++) { const R = 2.62 * (1 - i / n) + 0.06, R2 = 2.62 * (1 - (i + 1) / n) + 0.14, y = 2.3 + i * 0.28; b.put(cyl(R2, R, 0.3, 4), i % 2 ? '#c23a30' : '#b02f33', 0, y, 0, { r: [0, Math.PI / 4, 0], to: '#e8603a' }); const L = R * 1.414, k = Math.max(1, Math.round(L / 0.4)); for (let q = 0; q < 4; q++) b.rot(0, y - 0.07, 0, [0, q * Math.PI / 2, 0], () => { for (let t = 0; t < k; t++) b.put(cb((L - 0.12) / k * 0.93, 0.11, 0.32, 0.025), vary(t % 3 ? '#e2553a' : '#f0743c', r, 0.012, 0.06, 0.05), (t - (k - 1) / 2) * (L - 0.12) / k, 0, L / 2 - 0.05, { r: [0.75, 0, 0] }) }) }
    b.put(cb(0.3, 0.3, 0.3, 0.04), GOLD, 0, 4.04, 0, { gloss: 0.8, r: [0, 0.78, 0] })
    // door, awning, step
    b.put(cb(0.98, 1.42, 0.12, 0.03), WOODD, 0, 0.7, 1.3); for (let i = 0; i < 4; i++) b.put(cb(0.185, 1.22, 0.1, 0.02), vary('#1d8c86', r, 0.01, 0.05, 0.03), -0.285 + i * 0.19, 0.62, 1.35, { to: '#35b8a4' }); for (const y of [0.3, 0.95]) b.put(box(0.76, 0.07, 0.04), INK, 0, y, 1.41); b.put(cb(0.08, 0.08, 0.08, 0.02), GOLD, 0.27, 0.62, 1.43, { gloss: 1 })
    for (let i = 0; i < 6; i++) b.put(cb(0.21, 0.06, 0.6, 0.015), i % 2 ? '#fff1d6' : '#f2a02e', -0.525 + i * 0.21, 1.56, 1.56, { r: [0.42, 0, 0] }); for (const x of [-0.6, 0.6]) b.put(box(0.05, 0.05, 0.5), WOODD, x, 1.4, 1.52, { r: [0.6, 0, 0] })
    b.put(cb(1.3, 0.12, 0.5, 0.03), STONEL, 0, 0.06, 1.62); b.put(cb(1.05, 0.12, 0.3, 0.03), STONEL, 0, 0.16, 1.5)
    for (const x of [-0.98, 0.98]) { b.put(cb(0.72, 0.76, 0.1, 0.02), CREAM, x, 1.3, 1.29); b.put(box(0.54, 0.56, 0.04), '#ffc45e', x, 1.3, 1.335, { glow: 1.2, gloss: 1, k: 1 }); b.put(box(0.05, 0.58, 0.05), CREAM, x, 1.3, 1.36); b.put(box(0.56, 0.05, 0.05), CREAM, x, 1.3, 1.36); for (const q of [-1, 1]) if (Math.abs(x + q * 0.47) < 1.42 && Math.abs(x + q * 0.47) > 0.4) b.put(cb(0.14, 0.72, 0.06, 0.015), '#2a6f9e', x + q * 0.45, 1.3, 1.34); b.put(cb(0.78, 0.18, 0.22, 0.03), WOOD, x, 0.86, 1.42); for (let i = 0; i < 5; i++) { b.put(ico(0.09, 0), '#3f9e4c', x - 0.3 + i * 0.15, 0.98, 1.42); b.put(box(0.09, 0.09, 0.09), FC[(i * 2 + 1) % 4], x - 0.29 + i * 0.145, 1.06, 1.45, { r: [0.4, i, 0] }) } }
    for (let j = 0; j < 6; j++) for (let q = 0; q < 4; q++) b.rot(0.85, 2.72 + j * 0.2, -0.35, [0, q * Math.PI / 2 + (j % 2) * 0.0, 0], () => b.put(cb(0.3 + (j % 2) * 0.1, 0.18, 0.16, 0.025), vary('#b5705c', r, 0.02, 0.06, 0.08), j % 2 ? 0.05 : -0.08, 0, 0.17)); b.put(box(0.4, 1.5, 0.4), '#7a4638', 0.85, 3.2, -0.35); b.put(cb(0.66, 0.12, 0.66, 0.03), STONEL, 0.85, 3.92, -0.35)
    b.put(box(0.16, 0.2, 0.16), '#ffcf6a', 0.62, 1.28, 1.45, { glow: 1.4 }); b.put(cb(0.22, 0.05, 0.22, 0.015), INK, 0.62, 1.4, 1.45)
  })
}
const legs = (b, w, d, h, c, t = 0.1) => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(cb(t, h, t, 0.02), c, x * w / 2, h / 2, z * d / 2) }
const FURN = { // footprints and heights are exactly today's
  rug(b) { b.put(box(1.9, 0.03, 1.9), '#c22f3c', 0, 0.015, 0); b.put(box(1.66, 0.03, 1.66), '#ffe0ae', 0, 0.024, 0); b.put(box(1.5, 0.03, 1.5), '#1b7f86', 0, 0.032, 0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) b.put(box(0.3, 0.02, 0.3), '#f0a23a', -0.54 + i * 0.36, 0.044, -0.54 + j * 0.36, { r: [0, 0.785, 0] }); for (let i = 0; i < 16; i++) for (const s of [-1, 1]) b.put(box(0.05, 0.02, 0.1), '#ffe0ae', -0.9 + i * 0.12, 0.012, s * 0.98) },
  sofa(b) { legs(b, 1.6, 0.6, 0.12, WOODD, 0.12); b.put(cb(1.85, 0.32, 0.85), '#126e70', 0, 0.27, 0); b.put(cb(1.82, 0.74, 0.24, 0.06), '#187f80', 0, 0.74, -0.32, { to: '#2fb5a6', r: [-0.06, 0, 0] }); for (const x of [-0.84, 0.84]) { b.put(cb(0.2, 0.62, 0.85, 0.05), '#187f80', x, 0.42, 0, { to: '#2fb5a6' }); b.put(cb(0.22, 0.06, 0.7, 0.02), WOOD, x, 0.75, 0.04) } for (const x of [-0.37, 0.37]) { b.put(cb(0.72, 0.18, 0.64, 0.05), '#3cc4b2', x, 0.52, 0.09); b.put(cb(0.68, 0.36, 0.14, 0.05), '#33b3a4', x, 0.8, -0.17, { r: [-0.16, 0, 0] }) } b.put(cb(0.34, 0.34, 0.13, 0.045), GOLD, 0.52, 0.8, -0.04, { r: [-0.3, 0, 0.2] }); b.put(cb(0.3, 0.3, 0.12, 0.045), '#f0604a', -0.55, 0.78, -0.02, { r: [-0.3, 0, -0.2] }) },
  table(b) { legs(b, 1.5, 0.6, 0.72, WOODD, 0.12); b.put(box(1.5, 0.1, 0.05), WOODD, 0, 0.64, 0.3); for (let i = 0; i < 4; i++) b.put(cb(1.8, 0.1, 0.205, 0.02), i % 2 ? '#c98244' : WOODL, 0, 0.77, -0.32 + i * 0.213); b.put(box(0.5, 0.012, 0.8), '#fff0d0', 0, 0.826, 0); b.put(cyl(0.15, 0.09, 0.2, 8), '#f7f2ff', 0.42, 0.92, 0.05, { to: '#6fb4ef', gloss: 1 }); b.put(cyl(0.12, 0.12, 0.02, 8), '#7a4526', 0.42, 1.015, 0.05); b.put(cyl(0.28, 0.16, 0.1, 8), '#2a6f9e', -0.2, 0.88, 0, { gloss: 0.7 }); for (const [x, z, y, c] of [[-0.28, 0.05, 0.99, RED], [-0.1, 0.06, 0.99, GOLD], [-0.2, -0.09, 0.99, '#ff7a2e'], [-0.19, 0.02, 1.1, RED]]) b.put(ico(0.1, 0), c, x, y, z, { gloss: 0.5 }) },
  chair(b) { legs(b, 0.5, 0.5, 0.48, WOODD); b.put(cb(0.64, 0.1, 0.64, 0.025), WOODL, 0, 0.5, 0); for (const x of [-0.27, 0.27]) b.put(cb(0.09, 0.78, 0.09, 0.02), WOODD, x, 0.9, -0.27); for (const y of [0.78, 0.96, 1.16]) b.put(cb(0.54, 0.12, 0.06, 0.02), WOODL, 0, y, -0.27); b.put(cb(0.52, 0.09, 0.5, 0.035), RED, 0, 0.58, 0.02, { to: '#ff6a4e' }) },
  lamp(b) { b.put(cyl(0.2, 0.28, 0.1, 8), INK, 0, 0.05, 0, { gloss: 0.7 }); b.put(box(0.06, 1.4, 0.06), GOLD, 0, 0.75, 0, { gloss: 0.9 }); b.put(cyl(0.18, 0.34, 0.42, 8), '#ffc664', 0, 1.6, 0, { glow: 1.1, to: '#ffe9a8' }); b.put(cyl(0.355, 0.355, 0.05, 8), '#d86a2c', 0, 1.4, 0); b.put(cyl(0.19, 0.19, 0.04, 8), '#d86a2c', 0, 1.82, 0); b.put(box(0.02, 0.24, 0.02), GOLD, 0.16, 1.28, 0.1) },
}
function person(mat) { // same skeleton and slots as today, so every outfit item still fits
  const SK = '#f3bd8c', arm = b => { b.put(cb(0.28, 0.62, 0.3), '#c8322f', 0, -0.27, 0, { to: '#ee5a44' }); b.put(cb(0.31, 0.12, 0.33, 0.03), '#ffe3b8', 0, -0.6, 0); b.put(cb(0.24, 0.24, 0.26), SK, 0, -0.78, 0) }
  const leg = b => { b.put(cb(0.38, 0.7, 0.4), '#26305e', 0, -0.34, 0, { to: '#3f5196' }); b.put(cb(0.4, 0.1, 0.42, 0.03), '#5a70bd', 0, -0.62, 0); b.put(cb(0.4, 0.2, 0.54, 0.05), '#6b3d26', 0, -0.77, 0.06, { to: '#8f5a34' }); b.put(box(0.42, 0.06, 0.58), CREAM, 0, -0.865, 0.06) }
  const f = figure(mat, {
    body: [0, 0, 0, b => {
      b.put(cb(0.98, 0.95, 0.58, 0.07), '#c02c30', 0, 1.33, 0, { to: '#f0583f' }); b.put(cb(1.02, 0.14, 0.62, 0.03), WOODD, 0, 0.9, 0); b.put(cb(0.18, 0.14, 0.05, 0.015), GOLD, 0, 0.9, 0.32, { gloss: 1 }); b.put(box(0.05, 0.78, 0.02), '#8f1f2a', 0, 1.36, 0.3); b.put(cb(0.24, 0.2, 0.05, 0.02), '#d8433a', 0.25, 1.4, 0.3); b.put(cb(0.62, 0.16, 0.5, 0.04), '#ffe3b8', 0, 1.8, 0)
      for (const x of [-0.33, 0.33]) b.put(box(0.12, 0.9, 0.03), '#c9812a', x, 1.4, 0.3)
      b.put(cb(0.72, 0.8, 0.34, 0.06), '#e89a24', 0, 1.38, -0.47, { to: '#ffc93c' }); b.put(cb(0.76, 0.24, 0.38, 0.04), '#d87f22', 0, 1.74, -0.47); b.put(cb(0.5, 0.32, 0.14, 0.04), '#ffc93c', 0, 1.22, -0.68); b.put(cb(0.1, 0.16, 0.04, 0.012), WOODD, 0, 1.6, -0.68); b.put(cb(0.84, 0.22, 0.24, 0.07), '#2c8f86', 0, 2.0, -0.47)
    }],
    head: [0, 1.84, 0, b => {
      b.put(cb(0.8, 0.74, 0.74, 0.07), SK, 0, 0.37, 0, { to: '#ffd6a8' }); for (const x of [-1, 1]) { b.put(box(0.13, 0.18, 0.03), '#ffffff', x * 0.19, 0.38, 0.365); b.put(box(0.09, 0.16, 0.03), '#2b2030', x * 0.18, 0.375, 0.375); b.put(box(0.035, 0.05, 0.02), '#ffffff', x * 0.18 + 0.02, 0.42, 0.388); b.put(box(0.15, 0.045, 0.03), '#4a2a22', x * 0.19, 0.525, 0.37, { r: [0, 0, x * -0.12] }); b.put(box(0.13, 0.07, 0.02), '#ef8f70', x * 0.28, 0.23, 0.366); b.put(cb(0.08, 0.18, 0.18, 0.02), SK, x * 0.42, 0.34, 0) }
      b.put(box(0.14, 0.04, 0.02), '#a5483a', 0, 0.15, 0.372); for (const x of [-0.085, 0.085]) b.put(box(0.04, 0.04, 0.02), '#a5483a', x, 0.185, 0.372); b.put(cb(0.08, 0.08, 0.06, 0.02), '#eda874', 0, 0.28, 0.385)
      const H = '#3f241f', H2 = '#7a4630'; b.put(cb(0.9, 0.3, 0.86, 0.07), H, 0, 0.79, -0.02, { to: H2 }); b.put(cb(0.88, 0.56, 0.22, 0.05), H, 0, 0.5, -0.36); for (const x of [-0.42, 0.42]) b.put(cb(0.12, 0.36, 0.5, 0.03), H, x, 0.62, -0.12); [[-0.3, 0.12, 0.26], [-0.06, 0.1, 0.24], [0.2, 0.14, 0.3]].forEach(([x, y, w], i) => b.put(cb(w, 0.2, 0.14, 0.03), i % 2 ? '#5a3226' : '#6b3c2a', x, 0.72 - y * 0.4, 0.39, { r: [0, 0, 0.12 * (i - 1)] })); b.put(cb(0.3, 0.14, 0.3, 0.04), H2, 0.14, 0.98, 0.06, { r: [0, 0.4, 0.2] })
    }, 'body'],
    a1: [-0.64, 1.72, 0, arm, 'body'], a2: [0.64, 1.72, 0, arm, 'body'], l1: [-0.22, 0.88, 0, leg, 'body'], l2: [0.22, 0.88, 0, leg, 'body'],
  }), p = f.p; f.group.scale.setScalar(0.62)
  f.pose = (ph, a, t) => { const s = Math.sin(ph), i = 1 - a; p.l1.rotation.x = s * 0.8 * a; p.l2.rotation.x = -s * 0.8 * a; p.a1.rotation.set(-s * 0.75 * a, 0, -0.05 - Math.sin(t * 1.8) * 0.02); p.a2.rotation.set(s * 0.75 * a, 0, 0.05 + Math.sin(t * 1.8) * 0.02); p.body.position.y = Math.abs(Math.cos(ph)) * 0.09 * a; p.head.rotation.set(Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.5) * 0.28 * i, 0); p.head.position.y = 1.84 + Math.sin(t * 1.8) * 0.012 * i }
  return f
}
function dog(mat) {
  const A = '#c97a3a', D = '#6e3a24', L = '#ffe3b4', leg = b => { b.put(cb(0.2, 0.5, 0.22, 0.03), A, 0, -0.25, 0); b.put(cb(0.23, 0.13, 0.3, 0.03), L, 0, -0.52, 0.03) }
  const f = figure(mat, {
    rig: [0, 0.58, 0.45, b => { b.put(cb(0.62, 0.6, 1.4, 0.07), '#b8672e', 0, 0.22, -0.45, { to: '#e09a50' }); b.put(cb(0.52, 0.12, 1, 0.03), L, 0, -0.06, -0.4); b.put(cb(0.44, 0.42, 0.1, 0.04), L, 0, 0.16, 0.24); b.put(cb(0.5, 0.05, 0.5, 0.02), D, 0, 0.51, -0.55); b.put(cb(0.52, 0.12, 0.5, 0.03), RED, 0, 0.42, 0.24, { r: [0.5, 0, 0] }); b.put(cb(0.12, 0.12, 0.05, 0.02), GOLD, 0, 0.28, 0.42, { gloss: 1 }) }],
    head: [0, 0.62, 0.38, b => { b.put(cb(0.58, 0.5, 0.54, 0.06), '#c97a3a', 0, 0, 0, { to: '#e6a25a' }); b.put(cb(0.34, 0.24, 0.32, 0.05), L, 0, -0.08, 0.4); b.put(cb(0.16, 0.11, 0.1, 0.03), '#2b2030', 0, 0.02, 0.57, { gloss: 0.9 }); b.put(box(0.14, 0.2, 0.02), L, 0, 0.12, 0.275); b.put(cb(0.12, 0.04, 0.16, 0.015), '#ef6a6a', 0, -0.2, 0.46); for (const x of [-1, 1]) { b.put(box(0.1, 0.13, 0.03), '#2b2030', x * 0.17, 0.08, 0.275); b.put(box(0.035, 0.045, 0.02), '#fff', x * 0.17 + 0.02, 0.115, 0.293); b.put(cb(0.14, 0.4, 0.24, 0.035), D, x * 0.35, -0.02, -0.05, { r: [0, 0, x * 0.14] }) } }, 'rig'],
    tail: [0, 0.35, -1.12, b => { b.put(cb(0.15, 0.15, 0.5, 0.035), D, 0, 0.1, -0.18); b.put(cb(0.13, 0.13, 0.14, 0.03), L, 0, 0.1, -0.46) }, 'rig'],
    f1: [-0.21, 0.58, 0.45, leg], f2: [0.21, 0.58, 0.45, leg], h1: [-0.21, 0, -0.9, leg, 'rig'], h2: [0.21, 0, -0.9, leg, 'rig'],
  }), p = f.p; f.group.scale.setScalar(0.46)
  f.pose = (ph, a, t) => { const i = 1 - a, w = Math.sin(ph * 0.8) * 0.85 * a; p.f1.rotation.x = w + i * 0.1; p.f2.rotation.x = -w + i * 0.1; p.h1.rotation.x = -w - i * 1.25; p.h2.rotation.x = w - i * 1.25; p.rig.rotation.x = -0.4 * i; p.rig.position.y = 0.58 - i * 0.06 + Math.abs(Math.cos(ph * 0.8)) * 0.07 * a; p.tail.rotation.set(0.7, Math.sin(t * 10) * 0.55, 0); p.head.rotation.set(0.25 * i + Math.sin(t * 1.7) * 0.03, Math.sin(t * 0.7) * 0.3 * i, 0) }
  return f
}
export const b = {
  key: 'b', title: 'B. 지금의 블록을 더 풍부하게', line: '비율과 크기는 지금과 같습니다. 모서리를 깎고 기와, 돌, 널빤지를 쌓고, 따뜻한 빛과 푸른 그림자를 썼습니다.', tone: THREE.ACESFilmicToneMapping, plazaY: 0.12, speed: 2.4, stride: 2.6,
  day: { top: '#1f78d6', hor: '#ffe9c4', fog: [90, 260], sun: '#ffd9a0', si: 4.2, dir: [-17, 32, 35], hs: '#8fb6ff', hg: '#c98f5a', hi: 1.75, exp: 0.86, glow: '#5a3208' },
  eve: { top: '#1c1c5e', hor: '#ff7a5a', fog: [50, 190], sun: '#ff9c78', si: 2.3, dir: [-32, 17, 28], hs: '#8c90ff', hg: '#8a5a9a', hi: 2.2, exp: 0.92, glow: '#a03a10', water: '#b496dc' },
  build(X) {
    const s = X.scene, r = rng(8), mat = material({ flat: true, rough: 0.78, rim: ['#ffdca0', 0.16, 3], glow: [0.25, 1.7], frag: WINDOW })
    const ground = material({ flat: true, rough: 0.95, frag: `{ vec2 c=floor(vL.xz*1.6); float h=h21(c); if(vFx.w>.5){ float n=vn(vL.xz*.26+3.); diffuseColor.rgb=mix(vec3(.055,.30,.095),vec3(.36,.50,.05),smoothstep(.2,.85,n+.16*(h-.5))); diffuseColor.rgb*=.9+.2*h; float d=length(vL.xz); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.1,.85,.7),diffuseColor.rgb,smoothstep(4.7,5.9,d+h*.7)); } else diffuseColor.rgb*=.92+.14*h; }` })
    const L = new THREE.Mesh(land([[-0.8, 0, '#6bb840'], [0, 0, '#6bb840'], [0.12, -0.2, '#3f8f3a'], [0.02, -0.21, '#8a4f30'], [0.22, -0.62, '#6f4a4a'], [0.5, -0.66, '#ffd68a'], [1.5, -0.82, '#ffcf7c'], [2.3, -0.98, '#f2b866'], [2.45, -1.22, '#d99a58'], [4.2, -1.5, '#b98450'], [7, -2.6, '#6a5a5a']], { wob: 0.5, jit: 0.34, jy: 0, seg: 80, grassTo: 0.13, inner: [0, 0.3, 0.55, 0.8] }), ground); L.receiveShadow = true; s.add(L)
    const w0 = sea({ shallow: '#3fe0c8', mid: '#0f9fc0', deep: '#0b4f96', foam: '#fff3dc', shore: 2.5, facets: true }); w0.position.y = P.SEA; s.add(w0)
    const b = new Bag({ ao: 0.42 })
    // cliff rocks along the edge
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + r() * 0.08, R = P.landR(a) + 0.22, k = 0.22 + r() * 0.32; b.put(cb(k * 1.3, k * 1.1, k, 0.06), vary(i % 3 ? '#84707c' : '#a08a86', r, 0.02, 0.05, 0.06), Math.cos(a) * R, -0.5 + r() * 0.12, Math.sin(a) * R, { r: [r() * 0.5, r() * 6, r() * 0.4] }) }
    // plaza: brick rings
    b.put(cyl(P.PLAZA_R + 0.12, P.PLAZA_R + 0.2, 0.12, 40), '#8d6a58', 0, 0, 0)
    ;[[2.45, 16, '#f0c98a'], [3.02, 20, '#ffe0a8'], [3.6, 24, '#d98c5a'], [4.12, 28, '#ffe0a8'], [4.66, 32, '#c9b2a6']].forEach(([R, n, c], j) => { for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * 6.283; b.put(cb(0.5, 0.12, 2 * Math.PI * R / n * 0.95, 0.025), vary(c, r, 0.012, 0.08, 0.055), Math.cos(a) * R, 0.055 + r() * 0.012, Math.sin(a) * R, { r: [0, -a, 0] }) } })
    P.STEPS.forEach(([x, z], i) => b.put(cb(0.75, 0.12, 0.6, 0.03), vary('#e9c08a', r, 0.01, 0.05, 0.05), x, 0.02, z, { r: [0, 0.6 + i * 0.2, 0] }))
    // fountain, same size as today
    b.put(cyl(2.08, 2.2, 0.16, 14), '#8f8aa8', 0, 0.16, 0); b.put(cyl(2, 2.02, 0.32, 14), '#9c98b6', 0, 0.38, 0); for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * 6.283; b.put(cb(0.36, 0.18, 0.94, 0.04), vary(STONEL, r, 0.02, 0.03, 0.04), Math.cos(a) * 1.94, 0.66, Math.sin(a) * 1.94, { r: [0, -a, 0] }); if (i % 2) b.put(cb(0.2, 0.42, 0.24, 0.03), '#c5bccb', Math.cos(a) * 2, 0.4, Math.sin(a) * 2, { r: [0, -a, 0] }) }
    b.put(cyl(0.34, 0.5, 0.5, 8), STONE, 0, 0.6, 0); b.put(cyl(0.2, 0.28, 0.9, 8), STONEL, 0, 1.1, 0, { to: '#f2e6e4' }); b.put(cyl(0.78, 0.34, 0.24, 8), STONE, 0, 1.5, 0, { to: STONEL }); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.283; b.put(cb(0.14, 0.1, 0.6, 0.02), STONEL, Math.cos(a) * 0.72, 1.64, Math.sin(a) * 0.72, { r: [0, -a, 0] }) } b.put(ico(0.34, 0), '#5fc8ff', 0, 2.02, 0, { to: '#d8f6ff', gloss: 1, glow: 0.8 })
    house(b)
    for (const [k, x, z, sc, v] of P.TREES) k === 'pine' ? pine(b, x, z, sc, v) : k === 'palm' ? palm(b, x, z, sc) : tree(b, x, z, sc, v, k)
    for (const [x, z, sz, v] of P.flowers(rng)) if (P.free(x, z, 0.1)) flower(b, x, z, sz, Math.min(v, 0.99))
    for (const [x, z, sc, v] of P.ROCKS) { b.put(new THREE.DodecahedronGeometry(sc), '#6f6a8a', x, 0.2 * sc, z, { s: [1.15, 0.75, 1], r: [v * 3, v * 5, v], to: '#d6cdd0' }); b.put(cb(sc * 0.9, 0.08, sc * 0.6, 0.02), '#5fae3f', x, sc * 0.86, z, { r: [0.1, v * 5, 0.1] }) }
    for (let i = 0; i < 420; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 13, x = Math.cos(a) * q, z = Math.sin(a) * q; if (!P.free(x, z, 0.12)) continue; const h = 0.12 + r() * 0.16; for (let k = 0; k < 3; k++) b.put(cone(0.04, h * (1 - k * 0.2), 3), '#1f7a3c', x + (k - 1) * 0.07, h / 2 - 0.02, z + (k % 2) * 0.05, { r: [(k % 2) * 0.3, k, (1 - k) * 0.35], to: r() < 0.4 ? '#d6dc4a' : '#7cc93f', sway: 0.3 }) }
    for (const [x, z] of [[-3.2, 7.9], [-7.3, 2.2], [6.8, 1.9]]) for (const [dx, dz, k] of [[0, 0, 0.55], [0.5, 0.15, 0.4], [-0.4, 0.25, 0.34]]) b.put(ico(k, 0), '#157052', x + dx, k * 0.6, z + dz, { r: [k * 9, x, 0], to: '#a5d23c' })
    for (const [x, z] of P.LAMPS) { b.put(cb(0.4, 0.24, 0.4, 0.04), INK, x, 0.18, z); b.put(cb(0.13, 2.7, 0.13, 0.03), INK, x, 1.6, z, { to: '#4f5f9e' }); b.put(cb(0.4, 0.08, 0.4, 0.02), INK, x, 2.95, z); b.put(box(0.3, 0.38, 0.3), '#ffc65c', x, 3.18, z, { glow: 1.4 }); for (const a of [-1, 1]) for (const c of [-1, 1]) b.put(box(0.05, 0.42, 0.05), INK, x + a * 0.16, 3.18, z + c * 0.16); b.put(cyl(0.08, 0.34, 0.2, 4), INK, x, 3.48, z, { r: [0, Math.PI / 4, 0] }); X.points.push([x, 3, z, '#ff9f45', 30, 10]) }
    b.in(P.BENCH.x, 0.1, P.BENCH.z, P.BENCH.ry, 1, () => { for (const z of [-0.2, 0, 0.2]) b.put(cb(2, 0.08, 0.17, 0.02), vary(WOODL, r, 0.01, 0.05, 0.05), 0, 0.47, z); for (const y of [0.7, 0.92]) b.put(cb(2, 0.17, 0.07, 0.02), vary(WOODL, r, 0.01, 0.05, 0.05), 0, y, -0.3); for (const x of [-0.8, 0.8]) { b.put(cb(0.12, 0.45, 0.52, 0.03), INK, x, 0.22, 0); b.put(cb(0.1, 0.62, 0.08, 0.02), INK, x, 0.74, -0.35) } })
    const D = P.DECK; for (let i = 0; i < 12; i++) { const k = i / 12; b.put(cb(0.48, D.y, D.d, 0.02), vary(['#b8743c', '#cf8c4c', '#a8652f'][i % 3], r, 0.008, 0.05, 0.03), D.x - D.w / 2 + 0.25 + i * 0.5, D.y / 2, D.z) } for (const z of [-1, 1]) b.put(cb(D.w + 0.2, 0.16, 0.12, 0.02), WOODD, D.x, 0.06, D.z + z * (D.d / 2 + 0.05))
    const e = new Bag(); for (const [id, x, z, q] of P.FURN) e.in(D.x + x, D.y, D.z + z, q * Math.PI / 2, 1, () => FURN[id](e))
    e.in(D.x + 2.45, D.y, D.z - 1.9, 0, 1, () => { e.put(cyl(0.3, 0.2, 0.42, 8), '#b5492c', 0, 0.21, 0, { to: '#e8784a' }); e.put(cyl(0.35, 0.35, 0.09, 8), '#e8784a', 0, 0.43, 0); for (let i = 0; i < 6; i++) e.put(cone(0.13, 0.75, 4), '#157052', Math.cos(i * 1.05) * 0.15, 0.78, Math.sin(i * 1.05) * 0.15, { r: [Math.sin(i * 1.05) * 0.45, 0, -Math.cos(i * 1.05) * 0.45], to: '#a5d23c' }) })
    b.mesh(mat, s); e.mesh(mat, s)
    X.points.push([D.x - 1.9, 1.7, D.z - 1.2, '#ff9f45', 14, 7]); X.points.push([P.HOUSE.x + Math.sin(P.HOUSE.ry) * 3.2, 2, P.HOUSE.z + Math.cos(P.HOUSE.ry) * 3.2, '#ff9f45', 14, 7])
    halos(s, [...P.LAMPS.map(([x, z]) => [x, 3.18, z, 4.2, '#ff9a3c']), [D.x - 1.9, D.y + 1.6, D.z - 1.6, 3, '#ff9a3c'], [0, 2.02, 0, 2.2, '#3fb8ff']])
    const w1 = pool(1.86, { a: '#5fe6dc', b: '#1594bd', spots: 8, land: 1.36, facets: true }, 14), w2 = pool(0.68, { a: '#b5f6ee', b: '#3fc4d8', spots: 4, land: 0.5, facets: true }, 8); w1.position.y = 0.56; w2.position.y = 1.66; s.add(w1, w2)
    streams(s, 8, [0.76, 1.66], [1.36, 0.56], 0.16, 0.06, { seg: 4, facets: true, a: '#5fd6ea' })
    const d1 = drops(s, one(box(0.09, 0.09, 0.09), '#e4fbff', { glow: 0.6 }), mat, 8, 3, [1.3, 0.56], [1.62, 0.56], 0.26, 1.2)
    // drifting petals and leaves
    const pg = one(box(0.13, 0.02, 0.09), '#ff9d9a'), pm = new THREE.InstancedMesh(pg, mat, 22), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1); pm.frustumCulled = false; s.add(pm)
    const T = P.TREES[1]
    X.player = person(mat); X.pet = dog(mat); s.add(X.player.group, X.pet.group)
    X.update = t => { d1(t); for (let i = 0; i < 22; i++) { const f = (t * 0.07 + i * 0.618) % 1; M.compose(V.set(T[1] + Math.sin(i * 9) * 1.4 + f * 3.4 + Math.sin(t + i) * 0.25, 3.4 * (1 - f) + 0.03, T[2] + Math.cos(i * 5) * 1.3 + f * 2.2), Q.setFromEuler(E.set(t * 1.5 + i, i, t + i)), O); pm.setMatrixAt(i, M) } pm.instanceMatrix.needsUpdate = true }
  },
}
