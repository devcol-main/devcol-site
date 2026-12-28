// Furniture and crop models. A model is baked into one vertex-coloured geometry (plus one for the parts that glow), and
// every kind is drawn with one instanced mesh, so 200 pieces cost at most two draw calls per kind.
// Origin: centre of the footprint on the floor, front = +z. Footprints come from data.js.
import * as THREE from '../../vendor/three.module.min.js'
import * as K from '../engine/kit.js'
import { ITEM } from './data.js'

const WOOD = '#a9744a', DARK = '#7d5233', CREAM = '#fff3dc', RED = '#e2574c', BLUE = '#5aa9e6', STONE = '#b9bcc6', INK = '#3a4660', GREEN = '#4fbf5e', GOLD = '#ffc83d'
function kit(g) {
  const put = (geo, c, x, y, z, r) => { const m = K.add(g, geo, c, x, y, z); if (r) m.rotation.set(r[0], r[1], r[2]); return m }
  return {
    b: (w, h, d, c, x = 0, y = 0, z = 0, r) => put(K.box(w, h, d), c, x, y, z, r),
    c: (a, b, h, c, x = 0, y = 0, z = 0, s = 10, r) => put(K.cyl(a, b, h, s), c, x, y, z, r),
    n: (a, h, c, x = 0, y = 0, z = 0, s = 6, r) => put(K.cone(a, h, s), c, x, y, z, r),
    o: (a, c, x = 0, y = 0, z = 0, d = 1) => put(K.ico(a, d), c, x, y, z),
    glow: K.glow,
    legs(w, d, h, c, t = 0.1) { for (const x of [-1, 1]) for (const z of [-1, 1]) put(K.box(t, h, t), c, x * w / 2, h / 2, z * d / 2) },
  }
}
const arch = (k, c, dot) => { for (const x of [-1.25, 1.25]) k.b(0.22, 2.2, 0.3, c, x, 1.1, 0); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, x = Math.cos(a) * 1.25, y = 2.2 + Math.sin(a) * 0.75; k.b(0.55, 0.22, 0.3, c, x, y, 0, [0, 0, a + Math.PI / 2]); dot(x, y, i) } for (let y = 0.4; y < 2.2; y += 0.6) for (const x of [-1.25, 1.25]) dot(x, y, y * 10 | 0) }

const MODEL = {
  chair(k) { k.legs(0.5, 0.5, 0.45, DARK); k.b(0.64, 0.1, 0.64, WOOD, 0, 0.5, 0); k.b(0.64, 0.7, 0.1, WOOD, 0, 0.88, -0.27); k.b(0.5, 0.06, 0.5, RED, 0, 0.57, 0.02) },
  table(k) { k.legs(1.5, 0.6, 0.72, DARK, 0.12); k.b(1.8, 0.1, 0.86, WOOD, 0, 0.77, 0); k.c(0.13, 0.1, 0.2, CREAM, 0.4, 0.92, 0.05); k.o(0.12, RED, -0.35, 0.92, 0.05) },
  bed(k) { k.b(1.7, 0.35, 1.85, DARK, 0, 0.22, 0); k.b(1.6, 0.22, 1.75, '#ffffff', 0, 0.48, 0); k.b(1.64, 0.14, 1.15, BLUE, 0, 0.58, 0.32); k.b(1.7, 1, 0.14, WOOD, 0, 0.6, -0.9); k.b(0.62, 0.16, 0.4, CREAM, -0.38, 0.66, -0.6); k.b(0.62, 0.16, 0.4, CREAM, 0.38, 0.66, -0.6) },
  lamp(k) { k.c(0.22, 0.26, 0.08, INK, 0, 0.04, 0); k.c(0.03, 0.03, 1.4, INK, 0, 0.75, 0, 6); k.c(0.18, 0.32, 0.4, k.glow('#ffe2a0', 0.8), 0, 1.6, 0) },
  rug(k) { k.b(1.9, 0.03, 1.9, RED, 0, 0.015, 0); k.b(1.6, 0.03, 1.6, CREAM, 0, 0.025, 0); k.b(1.3, 0.03, 1.3, '#3fb5a0', 0, 0.035, 0) },
  shelf(k) { k.b(1.8, 1.8, 0.08, DARK, 0, 0.9, -0.3); for (const y of [0.05, 0.62, 1.2, 1.78]) k.b(1.8, 0.07, 0.5, WOOD, 0, y, -0.1); for (const x of [-0.87, 0.87]) k.b(0.07, 1.8, 0.5, WOOD, x, 0.9, -0.1); [RED, BLUE, GOLD, GREEN, '#9b8cff', RED, CREAM].forEach((c, i) => k.b(0.13, 0.36 + (i % 3) * 0.05, 0.3, c, -0.7 + i * 0.16, 0.86, -0.08)); k.c(0.12, 0.09, 0.2, CREAM, 0.6, 1.34, -0.08); k.o(0.16, GREEN, 0.6, 1.52, -0.08, 0); k.b(0.4, 0.26, 0.3, BLUE, -0.5, 1.37, -0.08); k.b(0.5, 0.3, 0.32, '#c99a66', 0.4, 0.24, -0.08) },
  fence(k) { for (const x of [-0.42, 0, 0.42]) { k.b(0.14, 0.85, 0.08, CREAM, x, 0.42, 0); k.n(0.1, 0.14, CREAM, x, 0.92, 0, 4, [0, Math.PI / 4, 0]) } k.b(1, 0.09, 0.06, CREAM, 0, 0.32, -0.05); k.b(1, 0.09, 0.06, CREAM, 0, 0.64, -0.05) },
  pot(k) { k.c(0.3, 0.22, 0.42, '#c8693f', 0, 0.21, 0); k.c(0.34, 0.34, 0.08, '#d97a4e', 0, 0.42, 0); k.o(0.34, GREEN, 0, 0.72, 0, 0); [[0.2, 0.9, 0.12, RED], [-0.18, 0.95, 0.1, GOLD], [0.02, 1.05, -0.12, '#ffffff'], [0, 0.82, 0.3, '#ff8fc0']].forEach(q => k.o(0.1, q[3], q[0], q[1], q[2], 0)) },
  bench(k) { k.b(1.7, 0.1, 0.5, WOOD, 0, 0.48, 0.05); k.b(1.7, 0.16, 0.08, WOOD, 0, 0.75, -0.22); k.b(1.7, 0.16, 0.08, WOOD, 0, 0.98, -0.24); for (const x of [-0.7, 0.7]) { k.b(0.1, 0.48, 0.5, INK, x, 0.24, 0.05); k.b(0.1, 0.6, 0.08, INK, x, 0.78, -0.28) } },
  mailbox(k) { k.b(0.12, 1, 0.12, DARK, 0, 0.5, 0); k.b(0.42, 0.34, 0.62, RED, 0, 1.12, 0); k.c(0.21, 0.21, 0.62, RED, 0, 1.29, 0, 10, [Math.PI / 2, 0, 0]); k.b(0.05, 0.3, 0.08, GOLD, 0.25, 1.36, 0.1) },
  sofa(k) { k.b(1.85, 0.4, 0.85, '#3fb5a0', 0, 0.3, 0); k.b(1.85, 0.7, 0.24, '#359c8a', 0, 0.75, -0.34); for (const x of [-0.85, 0.85]) k.b(0.2, 0.62, 0.85, '#359c8a', x, 0.42, 0); k.b(0.72, 0.14, 0.62, '#5fd0bc', -0.38, 0.55, 0.08); k.b(0.72, 0.14, 0.62, '#5fd0bc', 0.38, 0.55, 0.08); k.b(0.34, 0.34, 0.14, GOLD, 0.5, 0.78, -0.12, [-0.3, 0, 0.2]) },
  tv(k) { k.b(1.7, 0.42, 0.5, WOOD, 0, 0.21, 0); k.b(1.3, 0.8, 0.1, '#20262f', 0, 0.94, 0); k.b(1.18, 0.68, 0.02, k.glow('#7fd8ff', 0.6), 0, 0.95, 0.06); k.b(0.4, 0.1, 0.24, '#20262f', 0, 0.47, 0) },
  piano(k) { k.b(1.7, 1.15, 0.45, '#2b2f3a', 0, 0.58, -0.2); k.b(1.7, 0.14, 0.4, '#2b2f3a', 0, 0.66, 0.2); k.b(1.5, 0.04, 0.26, '#ffffff', 0, 0.75, 0.24); for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) k.b(0.06, 0.05, 0.15, '#111111', -0.66 + i * 0.147, 0.78, 0.18); k.b(0.6, 0.34, 0.03, CREAM, 0, 0.98, 0.05, [-0.2, 0, 0]) },
  fireplace(k) { k.b(1.8, 1.3, 0.6, '#c9796a', 0, 0.65, -0.1); k.b(1, 0.8, 0.1, '#22252e', 0, 0.42, 0.2); k.b(1.95, 0.14, 0.75, CREAM, 0, 1.36, -0.05); k.n(0.22, 0.5, k.glow('#ff9a3c', 1), -0.12, 0.35, 0.28, 5); k.n(0.16, 0.36, k.glow('#ffd45a', 1), 0.16, 0.28, 0.3, 5); k.c(0.07, 0.07, 0.7, DARK, 0, 0.1, 0.3, 6, [0, 0, Math.PI / 2]); k.c(0.1, 0.08, 0.2, BLUE, 0.6, 1.53, 0) },
  clock(k) { k.b(0.56, 1.9, 0.4, DARK, 0, 0.95, 0); k.b(0.66, 0.12, 0.48, WOOD, 0, 1.94, 0); k.n(0.4, 0.3, WOOD, 0, 2.14, 0, 4, [0, Math.PI / 4, 0]); k.c(0.2, 0.2, 0.04, CREAM, 0, 1.6, 0.21, 16, [Math.PI / 2, 0, 0]); k.b(0.02, 0.14, 0.02, INK, 0, 1.65, 0.24); k.b(0.1, 0.02, 0.02, INK, 0.04, 1.6, 0.24); k.b(0.34, 0.8, 0.02, '#2b2320', 0, 0.85, 0.2); k.c(0.09, 0.09, 0.03, GOLD, 0, 0.65, 0.22, 12, [Math.PI / 2, 0, 0]) },
  aquarium(k) { k.b(1.7, 0.5, 0.6, WOOD, 0, 0.25, 0); k.b(1.6, 0.8, 0.52, k.glow('#6fd0f0', 0.35), 0, 0.92, 0); k.b(1.7, 0.08, 0.6, INK, 0, 1.36, 0); [[-0.5, 1, '#ff8a3c'], [0.1, 1.15, GOLD], [0.45, 0.85, RED]].forEach(q => { k.b(0.22, 0.13, 0.04, q[2], q[0], q[1], 0.28); k.b(0.08, 0.16, 0.04, q[2], q[0] - 0.14, q[1], 0.28) }); k.b(0.06, 0.36, 0.04, GREEN, -0.1, 0.72, 0.28); k.b(0.06, 0.26, 0.04, GREEN, 0.02, 0.67, 0.28) },
  desk(k) { k.b(1.8, 0.08, 0.8, WOOD, 0, 0.76, 0); k.b(0.5, 0.72, 0.7, DARK, 0.6, 0.36, 0); k.b(0.08, 0.72, 0.7, DARK, -0.85, 0.36, 0); k.b(0.7, 0.44, 0.05, '#20262f', -0.1, 1.12, -0.18); k.b(0.62, 0.36, 0.02, k.glow('#9fe8c8', 0.5), -0.1, 1.12, -0.145); k.b(0.1, 0.14, 0.05, '#20262f', -0.1, 0.86, -0.18); k.b(0.55, 0.03, 0.18, CREAM, -0.1, 0.82, 0.14); k.b(0.3, 0.04, 0.02, GOLD, 0.6, 0.5, 0.36) },
  fridge(k) { k.b(0.78, 1.75, 0.72, '#dfe8f0', 0, 0.88, 0); k.b(0.74, 0.03, 0.02, INK, 0, 1.15, 0.37); k.b(0.05, 0.3, 0.05, INK, -0.3, 1.42, 0.38); k.b(0.05, 0.4, 0.05, INK, -0.3, 0.85, 0.38); k.b(0.14, 0.14, 0.02, RED, 0.12, 1.5, 0.37); k.b(0.12, 0.1, 0.02, GOLD, 0.22, 1.32, 0.37) },
  stove(k) { k.b(0.85, 0.85, 0.75, '#eef1f6', 0, 0.43, 0); k.b(0.6, 0.4, 0.03, '#20262f', 0, 0.36, 0.38); k.b(0.87, 0.05, 0.77, INK, 0, 0.88, 0); for (const x of [-0.2, 0.2]) for (const z of [-0.17, 0.17]) k.c(0.12, 0.12, 0.03, '#20262f', x, 0.92, z); for (const x of [-0.25, 0, 0.25]) k.b(0.07, 0.07, 0.04, RED, x, 0.7, 0.39); k.c(0.17, 0.15, 0.2, RED, -0.2, 1.03, 0.17) },
  parasol(k) { k.c(0.05, 0.05, 2.3, CREAM, 0, 1.15, 0, 6); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.n(0.55, 0.55, i % 2 ? '#ffffff' : RED, Math.cos(a) * 0.5, 2.15, Math.sin(a) * 0.5, 4) } k.n(0.5, 0.4, RED, 0, 2.5, 0, 8); k.c(0.42, 0.42, 0.06, WOOD, 0, 0.75, 0, 12) },
  lantern(k) { k.b(0.6, 0.2, 0.6, STONE, 0, 0.1, 0); k.c(0.14, 0.18, 0.7, STONE, 0, 0.55, 0, 6); k.b(0.55, 0.12, 0.55, STONE, 0, 0.94, 0); k.b(0.36, 0.34, 0.36, k.glow('#ffd889', 0.9), 0, 1.16, 0); k.n(0.55, 0.36, STONE, 0, 1.5, 0, 4, [0, Math.PI / 4, 0]); k.o(0.08, STONE, 0, 1.72, 0, 0) },
  well(k) { k.c(0.85, 0.9, 0.75, STONE, 0, 0.38, 0, 12); k.c(0.68, 0.68, 0.06, '#3d8fb5', 0, 0.74, 0, 12); for (const x of [-0.75, 0.75]) k.b(0.12, 1.7, 0.12, DARK, x, 1.2, 0); k.n(1.3, 0.8, RED, 0, 2.4, 0, 4, [0, Math.PI / 4, 0]); k.c(0.07, 0.07, 1.4, WOOD, 0, 1.6, 0, 6, [0, 0, Math.PI / 2]); k.c(0.15, 0.12, 0.24, WOOD, 0.1, 1.1, 0); k.b(0.02, 0.4, 0.02, CREAM, 0.1, 1.4, 0) },
  windmill(k) { k.c(0.75, 1.15, 2.8, CREAM, 0, 1.4, 0, 8); k.n(0.95, 0.9, RED, 0, 3.25, 0, 8); k.b(0.6, 1, 0.1, DARK, 0, 0.5, 1.08); k.b(0.3, 0.36, 0.1, BLUE, 0, 1.75, 0.93); k.o(0.16, DARK, 0, 2.7, 1); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5, x = Math.cos(a), y = Math.sin(a); k.b(0.36, 1.25, 0.05, '#ffffff', x * 0.78, 2.7 + y * 0.78, 1.08, [0, 0, a - Math.PI / 2]) } },
  fountain(k) { k.c(1.35, 1.45, 0.5, STONE, 0, 0.25, 0, 14); k.c(1.18, 1.18, 0.05, '#59c9ec', 0, 0.49, 0, 14); k.c(0.18, 0.26, 1, STONE, 0, 0.9, 0, 8); k.c(0.6, 0.25, 0.24, STONE, 0, 1.4, 0, 12); k.c(0.5, 0.5, 0.05, '#59c9ec', 0, 1.52, 0, 12); k.o(0.2, '#c9f0ff', 0, 1.72, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.c(0.04, 0.05, 0.9, '#c9f0ff', Math.cos(a) * 0.62, 1, Math.sin(a) * 0.62, 5) } },
  tent(k) { k.n(1.75, 2.1, '#ff9a4a', 0, 1.05, 0, 4, [0, Math.PI / 4, 0]); k.n(0.62, 1.45, '#6b3f2a', 0, 0.72, 0.62, 3, [0.18, Math.PI, 0]); k.c(0.03, 0.03, 0.5, DARK, 0, 2.25, 0, 5); k.b(0.34, 0.2, 0.02, RED, 0.18, 2.4, 0) },
  swing(k) { for (const x of [-1.3, 1.3]) for (const z of [-0.4, 0.4]) k.b(0.12, 2.3, 0.12, WOOD, x, 1.1, z * 0.6, [z > 0 ? -0.17 : 0.17, 0, 0]); k.b(2.8, 0.14, 0.14, WOOD, 0, 2.2, 0); for (const x of [-0.35, 0.35]) k.b(0.03, 1.6, 0.03, CREAM, x, 1.4, 0); k.b(0.85, 0.08, 0.36, RED, 0, 0.6, 0) },
  trophy(k) { k.b(0.6, 0.35, 0.6, DARK, 0, 0.18, 0); k.b(0.4, 0.1, 0.02, GOLD, 0, 0.18, 0.31); k.c(0.06, 0.14, 0.35, GOLD, 0, 0.52, 0); const f = k.o(0.36, GOLD, 0.05, 0.95, 0); f.scale.set(1.1, 0.7, 0.45); k.n(0.24, 0.32, GOLD, -0.42, 0.95, 0, 4, [0, 0, -Math.PI / 2]); k.o(0.05, INK, 0.28, 1, 0.13) },
  shellarch(k) { arch(k, '#ffe2cf', (x, y, i) => k.o(0.15, ['#ff9f8a', '#ffffff', '#ffcaa8'][i % 3], x, y, 0.16, 0)) },
  fruitcart(k) { k.b(1.6, 0.4, 0.8, WOOD, 0, 0.75, 0); k.b(1.7, 0.06, 0.9, DARK, 0, 0.56, 0); for (const z of [-0.45, 0.45]) k.c(0.36, 0.36, 0.08, DARK, 0.35, 0.36, z, 12, [Math.PI / 2, 0, 0]); k.b(0.08, 0.5, 0.08, DARK, -0.7, 0.28, 0); ['#e2473f', '#ff9a2e', '#ffd23e', '#ffb199', '#c42548'].forEach((c, i) => { for (const z of [-0.2, 0.18]) k.o(0.17, c, -0.6 + i * 0.3, 1.02, z, 0) }); for (const x of [-0.72, 0.72]) k.b(0.06, 1.1, 0.06, DARK, x, 1.45, 0); k.b(1.8, 0.08, 1, GREEN, 0, 2, 0) },
  rosearch(k) { arch(k, '#4aa35a', (x, y, i) => k.o(0.16, ['#d92b45', '#ff8fa8', '#ffffff'][i % 3], x, y, 0.16, 0)) },
}
const PLANT = {
  soil(k) { k.b(1.5, 0.22, 1.5, '#8a5f3f', 0, 0.06, 0); for (const x of [-0.45, 0, 0.45]) k.b(0.24, 0.08, 1.35, '#7a5236', x, 0.19, 0) },
  wet(k) { k.b(1.5, 0.22, 1.5, '#5d3f2b', 0, 0.06, 0); for (const x of [-0.45, 0, 0.45]) k.b(0.24, 0.08, 1.35, '#4f3424', x, 0.19, 0) },
  sale(k) { k.b(1.5, 0.05, 1.5, '#a5d876', 0, 0.02, 0); k.b(0.08, 0.7, 0.08, DARK, 0, 0.35, 0); k.b(0.7, 0.42, 0.07, CREAM, 0, 0.8, 0); k.b(0.3, 0.08, 0.03, GREEN, 0, 0.8, 0.05); k.b(0.08, 0.3, 0.03, GREEN, 0, 0.8, 0.05) },
}
const SPOTS = [[-0.42, -0.4], [0.42, -0.4], [-0.42, 0.4], [0.42, 0.4]]
function plant(k, id, stage) { // 0 seed, 1 sprout, 2 leaves, 3 ripe
  const c = ITEM[id].color
  for (const [x, z] of id === 'pumpkin' && stage === 3 ? [[0, 0]] : SPOTS) {
    if (stage === 0) { k.o(0.06, '#e8d3a4', x, 0.24, z, 0); continue }
    const h = stage === 1 ? 0.18 : stage === 2 ? 0.42 : 0.55
    const tall = id === 'corn' || id === 'tomato' ? 1.9 : 1
    if (stage === 1) { k.n(0.07, h, '#6fcf6a', x - 0.05, 0.3, z, 4, [0, 0, 0.4]); k.n(0.07, h, '#6fcf6a', x + 0.05, 0.3, z, 4, [0, 0, -0.4]); continue }
    if (tall > 1) { k.c(0.03, 0.04, h * tall, '#4aa35a', x, 0.2 + h * tall / 2, z, 5); k.o(0.2, '#5cc25a', x, 0.2 + h * tall * 0.8, z, 0); k.o(0.16, '#4fb052', x + 0.08, 0.2 + h * tall * 0.5, z, 0) } else { k.o(0.2 + stage * 0.03, '#5cc25a', x, 0.36, z, 0); k.n(0.09, 0.3, '#4fb052', x + 0.1, 0.45, z, 4, [0, 0, -0.5]); k.n(0.09, 0.3, '#4fb052', x - 0.1, 0.45, z, 4, [0, 0, 0.5]) }
    if (stage < 3) continue
    if (id === 'carrot') { k.n(0.13, 0.34, c, x, 0.26, z + 0.16, 6, [Math.PI, 0, 0]) } else if (id === 'potato') { k.o(0.14, c, x + 0.12, 0.24, z + 0.14, 0); k.o(0.11, c, x - 0.12, 0.23, z + 0.16, 0) } else if (id === 'tomato') { k.o(0.12, c, x + 0.14, 0.7, z + 0.1); k.o(0.12, c, x - 0.12, 0.95, z + 0.1) } else if (id === 'corn') { k.c(0.07, 0.09, 0.34, c, x + 0.12, 0.85, z + 0.06, 7, [0, 0, -0.25]) } else if (id === 'strawberry') { k.n(0.1, 0.17, c, x + 0.14, 0.3, z + 0.18, 6, [Math.PI, 0, 0]); k.n(0.1, 0.17, c, x - 0.12, 0.3, z + 0.18, 6, [Math.PI, 0, 0]) } else if (id === 'pumpkin') { const p = k.o(0.5, c, 0, 0.52, 0.05); p.scale.y = 0.75; k.c(0.05, 0.07, 0.2, '#4aa35a', 0, 0.95, 0.05, 5) }
  }
}

// ---- baking ----
const LIT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 })
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true })
const cache = new Map()
function baked(key, draw) {
  let r = cache.get(key)
  if (r) return r
  const g = new THREE.Group(); draw(kit(g)); g.updateWorldMatrix(true, true)
  const part = shine => {
    const pos = [], col = [], v = new THREE.Vector3()
    g.traverse(o => {
      if (!o.isMesh || (o.material.emissiveIntensity > 0 && o.material.emissive.getHex() !== 0) !== shine) return
      const p = o.geometry.attributes.position, ix = o.geometry.index, c = o.material.color
      for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b) }
    })
    if (!pos.length) return null
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals()
    return geo
  }
  r = { lit: part(false), glow: part(true) }
  g.traverse(o => { if (o.isMesh) o.geometry.dispose() })
  cache.set(key, r)
  return r
}
const of = id => baked(id, MODEL[id])
export const hasModel = id => !!MODEL[id]
export function single(b) { // a stand-alone figure from baked parts
  const g = new THREE.Group()
  if (b.lit) { const m = new THREE.Mesh(b.lit, LIT); m.castShadow = m.receiveShadow = true; g.add(m) }
  if (b.glow) g.add(new THREE.Mesh(b.glow, GLOW))
  return g
}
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
      for (const [id, es] of by) for (const [geo, mat] of [[of(id).lit, LIT], [of(id).glow, GLOW]]) {
        if (!geo) continue
        const im = new THREE.InstancedMesh(geo, mat, es.length)
        es.forEach((e, i) => im.setMatrixAt(i, m.compose(p.set(e[1], floor(e[1], e[2]), e[2]), q.setFromAxisAngle(up, e[3] * Math.PI / 2), one)))
        im.castShadow = mat === LIT && id !== 'rug'; im.receiveShadow = true; im.frustumCulled = false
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
