// Furniture and crop models. A model is baked into one vertex-coloured geometry and every kind is drawn with one
// instanced mesh, so 200 pieces cost one draw call per kind.
// Origin: centre of the footprint on the floor, front = +z. Footprints come from data.js.
import * as THREE from '../../vendor/three.module.min.js'
import { rbox, cyl as round, cap, sph, lathe, blob, torus, tube, frame, extrude } from '../engine/person-shapes.js'
import { MAT, bake, plate, mark, INK, INK2, PAPER, PAPER2, PAPER3, WOOD, WOODL, WOODD, RED } from './isle-art.js'
import { ITEM } from './data.js'

// The island's palette (isle-art.js): ink, paper, wood, one red point per piece, teal cloth.
const DARK = WOODD, CREAM = PAPER, BLUE = '#5f8fb8', STONE = '#cfc7b6', GREEN = '#5f9a50', GOLD = '#e6b23c', TEAL = '#3f8078', TEAL2 = '#62a89c', SKY = '#86c6d6', LEAF = ['#4f9a45', '#b4dc6c']
// Short names for the plain pieces. Thin parts stay simple boxes, so a garden full of fences is cheap.
function kit(bag) {
  const put = (geo, c, x, y, z, r, o) => bag.put(geo, c && c.glow ? c.c : c, x, y, z, { r, glow: c && c.glow || 0, ...o })
  const k = {
    bag, put: (g, c, x, y, z, o) => bag.put(g, c, x, y, z, o),
    b: (w, h, d, c, x = 0, y = 0, z = 0, r) => { const m = Math.min(w, h, d); put(m < 0.045 ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, Math.min(0.09, m * 0.42), 1), c, x, y, z, r) },
    c: (a, b, h, c, x = 0, y = 0, z = 0, s = 10, r) => put(h < 0.09 || Math.min(a, b) < 0.06 ? round(a, b, h, s * 2) : lathe([[0, 0], [b * 0.9, 0], [b, Math.min(0.05, h / 4)], [a, h - Math.min(0.05, h / 4)], [a * 0.9, h], [0, h]], 24, false).translate(0, -h / 2, 0), c, x, y, z, r),
    n: (a, h, c, x = 0, y = 0, z = 0, s = 6, r) => put(s === 4 && a > 0.3 ? hip(a, h) : new THREE.ConeGeometry(a, h, Math.max(8, s)), c, x, y, z, r && s === 4 && a > 0.3 ? [0, 0, 0] : r),
    o: (a, c, x = 0, y = 0, z = 0, d = 1, s) => put(sph(a, a < 0.13 ? 12 : 18, a < 0.13 ? 9 : 13), c, x, y, z, undefined, s && { s }),
    glow: (c, i) => ({ c, glow: Math.max(0.5, i) }),
    legs(w, d, h, c, t = 0.1) { for (const x of [-1, 1]) for (const z of [-1, 1]) put(round(t * 0.55, t * 0.42, h, 12), c, x * w / 2, h / 2, z * d / 2) },
  }
  return k
}
const hip = (a, h) => { const q = a * Math.SQRT1_2, g = rbox(q * 2, h, q * 2, 0.08, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 1 - 0.93 * (p.getY(i) / h + 0.5); p.setX(i, p.getX(i) * t); p.setZ(i, p.getZ(i) * t) } const f = g.toNonIndexed(); f.computeVertexNormals(); return f } // square roof
const arch = (k, c, dot) => { for (const x of [-1.25, 1.25]) k.b(0.22, 2.2, 0.3, c, x, 1.1, 0); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, x = Math.cos(a) * 1.25, y = 2.2 + Math.sin(a) * 0.75; k.b(0.55, 0.22, 0.3, c, x, y, 0, [0, 0, a + Math.PI / 2]); dot(x, y, i) } for (let y = 0.4; y < 2.2; y += 0.6) for (const x of [-1.25, 1.25]) dot(x, y, y * 10 | 0) }

const MODEL = {
  chair(k) { for (const x of [-0.21, 0.21]) for (const z of [-0.19, 0.21]) k.put(cap(0.032, 0.36), INK, x, 0.2, z); k.put(rbox(0.62, 0.09, 0.6, 0.044, 2), INK, 0, 0.42, 0); k.put(rbox(0.52, 0.1, 0.5, 0.05, 2), PAPER, 0, 0.49, 0.02); k.put(frame(0.6, 0.6, 0.14, 0.085, 0.09, 0.035, 1), INK, 0, 0.78, -0.27, { r: [-0.13, 0, 0] }) },
  table(k) { for (const x of [-0.72, 0.72]) k.put(frame(0.74, 0.7, 0.16, 0.075, 0.09, 0.03, 1), INK, x, 0.35, 0, { r: [0, Math.PI / 2, 0] }); k.put(rbox(1.84, 0.09, 0.88, 0.045, 2), WOODL, 0, 0.72, 0); k.put(lathe([[0.065, 0], [0.075, 0.03], [0.075, 0.15], [0.062, 0.15], [0.055, 0.1]], 18), PAPER, 0.42, 0.765, 0.12); k.put(torus(0.045, 0.014, 6, 14), PAPER, 0.51, 0.84, 0.12); k.put(rbox(0.24, 0.035, 0.32, 0.012, 1), INK, 0.05, 0.78, -0.1, { r: [0, 0.25, 0] }); k.put(lathe([[0.1, 0], [0.2, 0.07], [0.19, 0.08], [0.05, 0.03]], 18), TEAL2, -0.45, 0.765, 0); k.o(0.08, RED, -0.5, 0.85, 0.02); k.o(0.08, GOLD, -0.38, 0.85, -0.03) },
  bed(k) { k.put(rbox(1.66, 0.22, 1.86, 0.09, 2), WOOD, 0, 0.2, 0); for (const x of [-0.68, 0.68]) for (const z of [-0.82, 0.82]) k.put(round(0.06, 0.05, 0.14, 8), WOODD, x, 0.06, z); k.put(rbox(1.72, 1, 0.14, 0.13, 3), WOODL, 0, 0.62, -0.88); k.put(rbox(1.56, 0.24, 1.74, 0.11, 3), PAPER, 0, 0.4, 0.03); k.put(rbox(1.66, 0.24, 1.2, 0.115, 3), TEAL, 0, 0.45, 0.33, { to: TEAL2 }); k.put(rbox(1.68, 0.13, 0.3, 0.06, 2), PAPER, 0, 0.53, -0.24); for (const x of [-0.39, 0.39]) k.put(rbox(0.66, 0.2, 0.4, 0.1, 3), PAPER2, x, 0.58, -0.6, { to: PAPER, r: [0.22, 0, 0] }) },
  lamp(k) { k.put(lathe([[0.24, 0], [0.23, 0.05], [0.06, 0.08], [0.03, 0.14]], 20), INK, -0.12); k.put(tube([[-0.12, 0.08, 0], [-0.12, 0.9, 0], [-0.12, 1.55, 0], [0.02, 1.78, 0], [0.17, 1.72, 0], [0.2, 1.6, 0]], 0.028, 24, 8), INK); k.put(torus(0.045, 0.014, 6, 6), RED, 0.2, 1.55, 0); k.put(lathe([[0.27, 0], [0.275, 0.05], [0.23, 0.19], [0.13, 0.3], [0, 0.33]], 24), '#ffe2a8', 0.2, 1.18, 0, { glow: 1 }); k.put(torus(0.272, 0.016, 6, 28), INK, 0.2, 1.19, 0, { r: [Math.PI / 2, 0, 0] }) },
  rug(k) { k.b(1.9, 0.03, 1.9, TEAL, 0, 0.015, 0); k.b(1.7, 0.03, 1.7, CREAM, 0, 0.024, 0); k.put(frame(1.42, 1.42, 0.3, 0.07, 0.012, 0.003, 1), TEAL, 0, 0.043, 0, { r: [-Math.PI / 2, 0, 0] }); k.put(plate(0.3, 0.3, 0.07, 0.012, 0.003), RED, 0, 0.043, 0, { r: [-Math.PI / 2, 0, 0] }) },
  shelf(k) { k.b(1.8, 1.8, 0.08, DARK, 0, 0.9, -0.3); for (const y of [0.05, 0.62, 1.2, 1.78]) k.b(1.8, 0.07, 0.5, WOOD, 0, y, -0.1); for (const x of [-0.87, 0.87]) k.b(0.07, 1.8, 0.5, WOOD, x, 0.9, -0.1); [RED, BLUE, GOLD, GREEN, '#9b8cff', RED, CREAM].forEach((c, i) => k.b(0.13, 0.36 + (i % 3) * 0.05, 0.3, c, -0.7 + i * 0.16, 0.86, -0.08)); k.c(0.12, 0.09, 0.2, CREAM, 0.6, 1.34, -0.08); k.o(0.16, GREEN, 0.6, 1.52, -0.08, 0); k.b(0.4, 0.26, 0.3, BLUE, -0.5, 1.37, -0.08); k.b(0.5, 0.3, 0.32, '#c99a66', 0.4, 0.24, -0.08) },
  fence(k) { for (const x of [-0.42, 0, 0.42]) { k.b(0.14, 0.85, 0.08, CREAM, x, 0.42, 0); k.n(0.1, 0.14, CREAM, x, 0.92, 0, 4, [0, Math.PI / 4, 0]) } k.b(1, 0.09, 0.06, CREAM, 0, 0.32, -0.05); k.b(1, 0.09, 0.06, CREAM, 0, 0.64, -0.05) },
  pot(k) { k.put(lathe([[0.19, 0], [0.28, 0.07], [0.31, 0.38], [0.25, 0.41], [0.22, 0.33]], 20), PAPER, 0, 0, 0); k.put(blob(0.33, 2, 0.1, 3), LEAF[0], 0, 0.62, 0, { to: LEAF[1], s: [1, 0.85, 1] }); [[0.2, 0.82, 0.14, RED], [-0.18, 0.86, 0.12, GOLD], [0.02, 0.95, -0.1, '#ffffff'], [0, 0.74, 0.29, '#f0a3b4']].forEach(q => k.o(0.085, q[3], q[0], q[1], q[2])) },
  bench(k) { for (const z of [-0.14, 0.06, 0.26]) k.b(1.8, 0.08, 0.18, WOODL, 0, 0.46, z); for (const y of [0.66, 0.88]) k.put(rbox(1.8, 0.17, 0.08, 0.035, 1), WOODL, 0, y, -0.28, { r: [-0.15, 0, 0] }); for (const x of [-0.68, 0.68]) { k.put(frame(0.58, 0.44, 0.12, 0.07, 0.09, 0.03, 1), INK, x, 0.22, 0.06, { r: [0, Math.PI / 2, 0] }); k.put(cap(0.04, 0.52), INK, x, 0.7, -0.23, { r: [-0.15, 0, 0] }) } },
  mailbox(k) { k.b(0.13, 0.95, 0.13, WOOD, 0, 0.47, 0); k.put(rbox(0.46, 0.42, 0.66, 0.17, 3), PAPER, 0, 1.1, 0); k.put(plate(0.34, 0.3, 0.1, 0.03, 0.01), INK, 0, 1.09, 0.325); k.bag.rot(0.235, 1.09, -0.02, [0, Math.PI / 2, 0], () => mark(k.bag, 0.17, INK)); k.put(cap(0.018, 0.26, 3, 8), INK, -0.25, 1.24, 0.05); k.b(0.05, 0.13, 0.19, RED, -0.25, 1.36, 0.13) },
  sofa(k) { for (const x of [-0.72, 0.72]) for (const z of [-0.26, 0.26]) k.put(round(0.06, 0.045, 0.14, 10), WOOD, x, 0.07, z); k.put(rbox(1.84, 0.26, 0.86, 0.12, 2), TEAL, 0, 0.25, 0); k.put(rbox(1.78, 0.66, 0.3, 0.15, 3), TEAL, 0, 0.56, -0.27, { to: TEAL2, r: [-0.1, 0, 0] }); for (const x of [-0.83, 0.83]) k.put(rbox(0.28, 0.44, 0.86, 0.135, 3), TEAL, x, 0.39, 0, { to: TEAL2 }); for (const x of [-0.34, 0.34]) k.put(rbox(0.66, 0.2, 0.64, 0.1, 3), PAPER2, x, 0.43, 0.08, { to: PAPER }); k.put(rbox(0.36, 0.34, 0.16, 0.08, 3), RED, 0.42, 0.66, -0.02, { r: [-0.3, 0, 0.18] }); k.put(rbox(0.34, 0.32, 0.15, 0.075, 3), PAPER, -0.45, 0.64, -0.02, { r: [-0.3, 0, -0.15] }) },
  tv(k) { k.b(1.7, 0.42, 0.5, WOOD, 0, 0.21, 0); k.b(1.3, 0.8, 0.1, '#20262f', 0, 0.94, 0); k.b(1.18, 0.68, 0.02, k.glow('#7fd8ff', 0.6), 0, 0.95, 0.06); k.b(0.4, 0.1, 0.24, '#20262f', 0, 0.47, 0) },
  piano(k) { k.b(1.7, 1.15, 0.45, '#2b2f3a', 0, 0.58, -0.2); k.b(1.7, 0.14, 0.4, '#2b2f3a', 0, 0.66, 0.2); k.b(1.5, 0.04, 0.26, '#ffffff', 0, 0.75, 0.24); for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) k.b(0.06, 0.05, 0.15, '#111111', -0.66 + i * 0.147, 0.78, 0.18); k.b(0.6, 0.34, 0.03, CREAM, 0, 0.98, 0.05, [-0.2, 0, 0]) },
  fireplace(k) { k.b(1.8, 1.3, 0.6, '#c0705a', 0, 0.65, -0.1); k.b(1, 0.8, 0.1, '#22252e', 0, 0.42, 0.2); k.b(1.95, 0.14, 0.75, CREAM, 0, 1.36, -0.05); k.n(0.22, 0.5, k.glow('#ff9a3c', 1), -0.12, 0.35, 0.28, 5); k.n(0.16, 0.36, k.glow('#ffd45a', 1), 0.16, 0.28, 0.3, 5); k.c(0.07, 0.07, 0.7, DARK, 0, 0.1, 0.3, 6, [0, 0, Math.PI / 2]); k.c(0.1, 0.08, 0.2, BLUE, 0.6, 1.53, 0) },
  clock(k) { k.b(0.56, 1.9, 0.4, DARK, 0, 0.95, 0); k.b(0.66, 0.12, 0.48, WOOD, 0, 1.94, 0); k.n(0.4, 0.3, WOOD, 0, 2.14, 0, 4, [0, Math.PI / 4, 0]); k.c(0.2, 0.2, 0.04, CREAM, 0, 1.6, 0.21, 16, [Math.PI / 2, 0, 0]); k.b(0.02, 0.14, 0.02, INK, 0, 1.65, 0.24); k.b(0.1, 0.02, 0.02, INK, 0.04, 1.6, 0.24); k.b(0.34, 0.8, 0.02, '#2b2320', 0, 0.85, 0.2); k.c(0.09, 0.09, 0.03, GOLD, 0, 0.65, 0.22, 12, [Math.PI / 2, 0, 0]) },
  aquarium(k) { k.b(1.7, 0.5, 0.6, WOOD, 0, 0.25, 0); k.b(1.6, 0.8, 0.52, k.glow('#6fd0f0', 0.35), 0, 0.92, 0); k.b(1.7, 0.08, 0.6, INK, 0, 1.36, 0); [[-0.5, 1, '#ff8a3c'], [0.1, 1.15, GOLD], [0.45, 0.85, RED]].forEach(q => { k.b(0.22, 0.13, 0.04, q[2], q[0], q[1], 0.28); k.b(0.08, 0.16, 0.04, q[2], q[0] - 0.14, q[1], 0.28) }); k.b(0.06, 0.36, 0.04, GREEN, -0.1, 0.72, 0.28); k.b(0.06, 0.26, 0.04, GREEN, 0.02, 0.67, 0.28) },
  desk(k) { k.b(1.8, 0.08, 0.8, WOOD, 0, 0.76, 0); k.b(0.5, 0.72, 0.7, DARK, 0.6, 0.36, 0); k.b(0.08, 0.72, 0.7, DARK, -0.85, 0.36, 0); k.b(0.7, 0.44, 0.05, '#20262f', -0.1, 1.12, -0.18); k.b(0.62, 0.36, 0.02, k.glow('#9fe8c8', 0.5), -0.1, 1.12, -0.145); k.b(0.1, 0.14, 0.05, '#20262f', -0.1, 0.86, -0.18); k.b(0.55, 0.03, 0.18, CREAM, -0.1, 0.82, 0.14); k.b(0.3, 0.04, 0.02, GOLD, 0.6, 0.5, 0.36) },
  fridge(k) { k.b(0.78, 1.75, 0.72, '#dfe8f0', 0, 0.88, 0); k.b(0.74, 0.03, 0.02, INK, 0, 1.15, 0.37); k.b(0.05, 0.3, 0.05, INK, -0.3, 1.42, 0.38); k.b(0.05, 0.4, 0.05, INK, -0.3, 0.85, 0.38); k.b(0.14, 0.14, 0.02, RED, 0.12, 1.5, 0.37); k.b(0.12, 0.1, 0.02, GOLD, 0.22, 1.32, 0.37) },
  stove(k) { k.b(0.85, 0.85, 0.75, '#eef1f6', 0, 0.43, 0); k.b(0.6, 0.4, 0.03, '#20262f', 0, 0.36, 0.38); k.b(0.87, 0.05, 0.77, INK, 0, 0.88, 0); for (const x of [-0.2, 0.2]) for (const z of [-0.17, 0.17]) k.c(0.12, 0.12, 0.03, '#20262f', x, 0.92, z); for (const x of [-0.25, 0, 0.25]) k.b(0.07, 0.07, 0.04, RED, x, 0.7, 0.39); k.c(0.17, 0.15, 0.2, RED, -0.2, 1.03, 0.17) },
  parasol(k) { k.put(round(0.05, 0.05, 2.3, 10), WOODL, 0, 1.15, 0); k.put(lathe([[0.28, 0], [0.26, 0.08], [0.07, 0.12]], 20), INK); for (let i = 0; i < 10; i++) { const g = new THREE.SphereGeometry(1.25, 4, 6, i * Math.PI / 5, Math.PI / 5, 0, 1.25); g.scale(1, 0.62, 1); const back = g.clone(), ix = back.index.array; for (let j = 0; j < ix.length; j += 3) { const a = ix[j]; ix[j] = ix[j + 1]; ix[j + 1] = a } const c = i % 2 ? PAPER : RED; k.put(g, c, 0, 1.72, 0); k.put(back, c, 0, 1.71, 0) } k.o(0.08, WOODL, 0, 2.52, 0); k.put(round(0.48, 0.48, 0.06, 28), WOODL, 0, 0.75, 0); k.put(lathe([[0.065, 0], [0.075, 0.03], [0.075, 0.15], [0.062, 0.15], [0.055, 0.1]], 14), TEAL2, 0.25, 0.78, 0.12) },
  lantern(k) { k.b(0.6, 0.2, 0.6, STONE, 0, 0.1, 0); k.c(0.14, 0.18, 0.7, STONE, 0, 0.55, 0, 6); k.b(0.55, 0.12, 0.55, STONE, 0, 0.94, 0); k.b(0.36, 0.34, 0.36, k.glow('#ffd889', 0.9), 0, 1.16, 0); k.n(0.55, 0.36, STONE, 0, 1.5, 0, 4, [0, Math.PI / 4, 0]); k.o(0.08, STONE, 0, 1.72, 0, 0) },
  well(k) { k.c(0.85, 0.9, 0.75, STONE, 0, 0.38, 0, 12); k.c(0.68, 0.68, 0.06, '#3d8fb5', 0, 0.74, 0, 12); for (const x of [-0.75, 0.75]) k.b(0.12, 1.7, 0.12, DARK, x, 1.2, 0); k.n(1.3, 0.8, RED, 0, 2.4, 0, 4, [0, Math.PI / 4, 0]); k.c(0.07, 0.07, 1.4, WOOD, 0, 1.6, 0, 6, [0, 0, Math.PI / 2]); k.c(0.15, 0.12, 0.24, WOOD, 0.1, 1.1, 0); k.b(0.02, 0.4, 0.02, CREAM, 0.1, 1.4, 0) },
  windmill(k) { k.c(0.75, 1.15, 2.8, CREAM, 0, 1.4, 0, 8); k.n(0.95, 0.9, RED, 0, 3.25, 0, 8); k.b(0.6, 1, 0.1, DARK, 0, 0.5, 1.08); k.b(0.3, 0.36, 0.1, BLUE, 0, 1.75, 0.93); k.o(0.16, DARK, 0, 2.7, 1); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5, x = Math.cos(a), y = Math.sin(a); k.b(0.36, 1.25, 0.05, '#ffffff', x * 0.78, 2.7 + y * 0.78, 1.08, [0, 0, a - Math.PI / 2]) } },
  fountain(k) { k.put(lathe([[1.38, 0], [1.44, 0.1], [1.36, 0.24], [1.43, 0.38], [1.43, 0.48], [1.34, 0.54], [1.24, 0.48], [1.2, 0.34]], 40), PAPER2, 0, 0, 0, { to: '#ffffff' }); k.put(round(1.25, 1.25, 0.04, 40), SKY, 0, 0.42, 0, { gloss: 0.9 }); k.put(lathe([[0.42, 0.3], [0.3, 0.5], [0.16, 0.75], [0.16, 1], [0.28, 1.18], [0.62, 1.3], [0.7, 1.42], [0.63, 1.46], [0.54, 1.4]], 32), PAPER2, 0, 0, 0, { to: '#ffffff' }); k.put(round(0.58, 0.58, 0.04, 28), SKY, 0, 1.4, 0, { gloss: 0.9 }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); k.put(tube([[c * 0.66, 1.42, s * 0.66], [c * 0.8, 1.4, s * 0.8], [c * 0.93, 1, s * 0.93], [c * 0.98, 0.43, s * 0.98]], 0.03, 8, 5), '#dff3f4', 0, 0, 0, { glow: 0.2 }) } k.put(lathe([[0.05, 0], [0.04, 0.2], [0.07, 0.3], [0, 0.36]], 10), '#dff3f4', 0, 1.4, 0, { glow: 0.2 }) },
  tent(k) { const C = '#e08a3e', S = new THREE.Shape(); S.moveTo(-1.35, 0); S.lineTo(1.35, 0); S.lineTo(0, 2); S.closePath(); k.put(extrude(S, 2.5, 0.06, 1), C, 0, 0.03, 0, { to: '#f0a65a' }); const D = new THREE.Shape(); D.moveTo(-0.5, 0); D.quadraticCurveTo(-0.3, 1.1, 0, 1.55); D.quadraticCurveTo(0.3, 1.1, 0.5, 0); D.closePath(); k.put(extrude(D, 0.05, 0.01, 1), '#4a2f22', 0, 0.05, 1.25); for (const s of [-1, 1]) { k.put(tube([[s * 0.52, 0.06, 1.3], [s * 0.4, 0.8, 1.31], [s * 0.04, 1.6, 1.3]], 0.05, 10, 6), PAPER); k.put(tube([[s * 1.36, 0.1, 1.24], [s * 0.7, 1.08, 1.26], [0, 2.08, 1.25]], 0.045, 6, 6), PAPER) } k.put(cap(0.05, 2.5, 3, 8), PAPER, 0, 2.06, 0, { r: [Math.PI / 2, 0, 0] }); k.put(cap(0.025, 0.5, 3, 6), INK, 0, 2.3, 1.2); k.b(0.34, 0.2, 0.04, RED, 0.19, 2.45, 1.2) },
  swing(k) { for (const x of [-1.3, 1.3]) for (const z of [-0.4, 0.4]) k.b(0.12, 2.3, 0.12, WOOD, x, 1.1, z * 0.6, [z > 0 ? -0.17 : 0.17, 0, 0]); k.b(2.8, 0.14, 0.14, WOOD, 0, 2.2, 0); for (const x of [-0.35, 0.35]) k.b(0.03, 1.6, 0.03, CREAM, x, 1.4, 0); k.b(0.85, 0.08, 0.36, RED, 0, 0.6, 0) },
  trophy(k) { k.b(0.6, 0.35, 0.6, DARK, 0, 0.18, 0); k.b(0.4, 0.1, 0.02, GOLD, 0, 0.18, 0.31); k.c(0.06, 0.14, 0.35, GOLD, 0, 0.52, 0); k.o(0.36, GOLD, 0.05, 0.95, 0, 1, [1.1, 0.7, 0.45]); k.n(0.24, 0.32, GOLD, -0.42, 0.95, 0, 4, [0, 0, -Math.PI / 2]); k.o(0.05, INK, 0.28, 1, 0.13) },
  shellarch(k) { arch(k, '#ffe2cf', (x, y, i) => k.o(0.15, ['#ff9f8a', '#ffffff', '#ffcaa8'][i % 3], x, y, 0.16, 0)) },
  fruitcart(k) { k.b(1.6, 0.4, 0.8, WOOD, 0, 0.75, 0); k.b(1.7, 0.06, 0.9, DARK, 0, 0.56, 0); for (const z of [-0.45, 0.45]) k.c(0.36, 0.36, 0.08, DARK, 0.35, 0.36, z, 12, [Math.PI / 2, 0, 0]); k.b(0.08, 0.5, 0.08, DARK, -0.7, 0.28, 0); ['#e2473f', '#ff9a2e', '#ffd23e', '#ffb199', '#c42548'].forEach((c, i) => { for (const z of [-0.2, 0.18]) k.o(0.17, c, -0.6 + i * 0.3, 1.02, z, 0) }); for (const x of [-0.72, 0.72]) k.b(0.06, 1.1, 0.06, DARK, x, 1.45, 0); k.b(1.8, 0.08, 1, GREEN, 0, 2, 0) },
  rosearch(k) { arch(k, '#4f9a45', (x, y, i) => k.o(0.16, ['#d92b45', '#ff8fa8', '#ffffff'][i % 3], x, y, 0.16, 0)) },
}
const PLANT = {
  soil(k) { k.b(1.72, 0.24, 1.72, WOODL, 0, 0.05, 0); k.b(1.48, 0.2, 1.48, '#8f6442', 0, 0.09, 0); for (const x of [-0.45, 0, 0.45]) k.b(0.24, 0.08, 1.35, '#7a5236', x, 0.19, 0) },
  wet(k) { k.b(1.72, 0.24, 1.72, WOODL, 0, 0.05, 0); k.b(1.48, 0.2, 1.48, '#5d3f2b', 0, 0.09, 0); for (const x of [-0.45, 0, 0.45]) k.b(0.24, 0.08, 1.35, '#4f3424', x, 0.19, 0) },
  sale(k) { k.b(1.5, 0.05, 1.5, '#b9d98a', 0, 0.02, 0); k.b(0.08, 0.7, 0.08, DARK, 0, 0.35, 0); k.b(0.7, 0.42, 0.07, CREAM, 0, 0.8, 0); k.b(0.3, 0.08, 0.03, GREEN, 0, 0.8, 0.05); k.b(0.08, 0.3, 0.03, GREEN, 0, 0.8, 0.05) },
}
const SPOTS = [[-0.4, -0.38], [0.4, -0.38], [-0.4, 0.38], [0.4, 0.38]]
function plant(k, id, stage) { // 0 seed, 1 sprout, 2 leaves, 3 ripe
  const c = ITEM[id].color, tall = id === 'corn' || id === 'tomato', G = ['#3f8a3c', '#9ccf5c'], ripe = stage === 3
  const leaf = (x, y, z, a, h, w, lean) => k.bag.rot(x, y, z, [0, a, 0], () => k.bag.rot(0, 0, 0, [lean, 0, 0], () => k.put(sph(1, 8, 6), G[0], 0, h / 2, 0, { s: [w, h / 2, w * 0.35], to: G[1] }))) // one broad leaf, leaning out from the stem
  const tuft = (x, y, z, n, h, w, lean) => { for (let i = 0; i < n; i++) leaf(x, y, z, i / n * Math.PI * 2 + x * 3, h * (i % 2 ? 0.85 : 1), w, lean) }
  for (const [x, z] of id === 'pumpkin' && ripe ? [[0, 0]] : SPOTS) {
    if (stage === 0) { k.o(0.06, '#e8d3a4', x, 0.24, z, 0); continue }
    if (stage === 1) { tuft(x, 0.2, z, 2, 0.24, 0.07, 0.6); continue }
    if (tall) {
      const h = ripe ? 1.1 : 0.7; k.put(round(0.026, 0.04, h, 8), '#5b9a44', x, 0.2 + h / 2, z)
      for (let i = 0; i < (ripe ? 4 : 3); i++) tuft(x, 0.28 + i * 0.24, z, 2 + (i % 2), id === 'corn' ? 0.5 : 0.32, id === 'corn' ? 0.06 : 0.1, 0.95 + i * 0.1)
      if (!ripe) continue
      if (id === 'corn') for (const s of [-1, 1]) { k.put(cap(0.075, 0.2, 4, 10), c, x + s * 0.12, 0.78 + s * 0.12, z + 0.06, { r: [0, 0, -s * 0.3] }); leaf(x + s * 0.09, 0.6 + s * 0.12, z + 0.1, 0, 0.26, 0.07, 0) } else for (const [u, v, w] of [[0.15, 0.55, 0.12], [-0.14, 0.78, 0.13], [0.1, 1.02, 0.14], [-0.12, 0.45, -0.1]]) k.o(0.11, c, x + u, v, z + w)
      continue
    }
    if (!ripe || id !== 'pumpkin') tuft(x, 0.2, z, ripe ? 6 : 5, id === 'carrot' ? 0.42 : 0.34, id === 'carrot' ? 0.05 : 0.1, id === 'carrot' ? 0.45 : 0.85)
    if (!ripe) continue
    if (id === 'carrot') k.put(lathe([[0.02, -0.1], [0.11, 0.02], [0.12, 0.1], [0.05, 0.15]], 14), c, x, 0.2, z)
    if (id === 'potato') for (const [u, w, r] of [[0.2, 0.16, 0.13], [-0.17, 0.2, 0.11], [0.02, 0.28, 0.1]]) k.o(r, c, x + u, 0.25, z + w, 1, [1.25, 0.85, 1])
    if (id === 'strawberry') for (const [u, w] of [[0.22, 0.14], [-0.2, 0.18], [0.02, 0.27], [0.16, -0.2]]) { k.put(lathe([[0, 0], [0.07, 0.08], [0.085, 0.15], [0, 0.2]], 12), c, x + u, 0.2, z + w); k.o(0.05, G[0], x + u, 0.4, z + w, 1, [1.2, 0.3, 1.2]) }
    if (id === 'pumpkin') { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.o(0.3, c, Math.cos(a) * 0.24, 0.5, Math.sin(a) * 0.24, 1, [1, 1.08, 1]) } k.put(tube([[0, 0.72, 0], [0.01, 0.9, 0], [0.09, 1, 0.02]], 0.05, 6, 8), '#5b9a44'); for (const a of [0.6, 2.7, 4.6]) leaf(Math.sin(a) * 0.45, 0.2, Math.cos(a) * 0.45, a, 0.36, 0.16, 1.1) }
  }
}

// ---- baking ----
const cache = new Map()
function baked(key, draw) {
  let g = cache.get(key)
  if (!g) cache.set(key, g = bake(0.55, b => draw(kit(b)), 0.16).geo())
  return g
}
const of = id => baked(id, MODEL[id])
export const hasModel = id => !!MODEL[id]
const single = geo => { const g = new THREE.Group(), m = new THREE.Mesh(geo, MAT); m.castShadow = m.receiveShadow = true; g.add(m); return g }
export const piece = id => single(of(id))
export const plot = kind => single(baked('plot-' + kind, PLANT[kind]))
export const crop = (id, stage) => single(baked('crop-' + id + stage, k => plant(k, id, stage)))

// All placed pieces of one place. sync(list) redraws; list entries are [id, x, z, r].
export function createSet(scene, floor) {
  let meshes = []
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
  return {
    sync(list) {
      for (const x of meshes) { x.removeFromParent(); x.dispose() }
      meshes = []
      const by = new Map()
      for (const e of list) { if (!by.has(e[0])) by.set(e[0], []); by.get(e[0]).push(e) }
      for (const [id, es] of by) {
        const im = new THREE.InstancedMesh(of(id), MAT, es.length)
        es.forEach((e, i) => im.setMatrixAt(i, m.compose(p.set(e[1], floor(e[1], e[2]), e[2]), q.setFromAxisAngle(up, e[3] * Math.PI / 2), one)))
        im.castShadow = id !== 'rug'; im.receiveShadow = true; im.frustumCulled = false
        scene.add(im); meshes.push(im)
      }
    },
  }
}

// ---- footprints ----
export const size = (id, r) => { const f = ITEM[id]; return r % 2 ? [f.d, f.w] : [f.w, f.d] }
export const cells = ([id, x, z, r]) => { const [w, d] = size(id, r), out = []; for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push([x - w / 2 + i + 0.5, z - d / 2 + j + 0.5]); return out }
// What a walker bumps into: rectangles { x, z, w, d } (half sizes).
export function solids(e) {
  const [id, x, z, r] = e, f = ITEM[id]
  if (f.flat) return []
  const local = id === 'shellarch' || id === 'rosearch' ? [[-1.25, 0, 0.15, 0.18], [1.25, 0, 0.15, 0.18]] : id === 'fence' ? [[0, 0, 0.5, 0.12]] : [[0, 0, f.w / 2 - 0.12, f.d / 2 - 0.12]]
  const c = [1, 0, -1, 0][r], s = [0, 1, 0, -1][r]
  return local.map(([a, b, w, d]) => ({ x: x + a * c + b * s, z: z - a * s + b * c, w: r % 2 ? d : w, d: r % 2 ? w : d }))
}
