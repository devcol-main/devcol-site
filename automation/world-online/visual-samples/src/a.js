// A: round and cosy. Smooth shading, plump shapes, pastel light with a soft rim. Everything still is one mesh.
import { THREE, U, Bag, material, land, sea, pool, drops, halos, figure, rng, vary, box, cyl, sph, cap, torus, rbox, lathe, blob, arch, prism, tube, cone, extrude, streams } from './art.js'
import * as P from './plan.js'
const CREAM = '#fff2dc', WOOD = '#c98d58', WOODD = '#9a6440', WOODL = '#e3b27c', CORAL = '#f2806a', TEAL = '#4fb3a4', BUTTER = '#ffd873', INK = '#4a3a3a', LEAF = '#4f9f55'
const WINDOW = 'if (vFx.w > .5) diffuseColor.rgb = mix(vec3(.5, .78, .88), diffuseColor.rgb, uNight);' // panes are sky blue by day, warm at night
const one = (g, c, o) => new Bag().put(g, c, 0, 0, 0, o).geo()

export function tree(b, x, z, s, v, kind, C) {
  const bloom = kind === 'bloom', TR = C ? C.trunk : [WOODD, '#b98056'], lo = C ? C[bloom ? 'bloom' : v > 0.4 ? 'leaf1' : 'leaf2'][0] : bloom ? '#e07f9f' : v > 0.4 ? '#4f9e52' : '#3f9560', hi = C ? C[bloom ? 'bloom' : v > 0.4 ? 'leaf1' : 'leaf2'][1] : bloom ? '#ffdbe2' : v > 0.4 ? '#b5dc6c' : '#9fd667'
  b.in(x, 0, z, v * 6, s, () => {
    b.put(lathe([[0.42, -0.05], [0.3, 0.16], [0.22, 0.55], [0.2, 1.1], [0.26, 1.7]], 12), TR[0], 0, 0, 0, { to: TR[1] })
    b.put(cap(0.09, 0.5), TR[0], 0.3, 1.35, 0.05, { r: [0, 0, -0.8] })
    b.put(blob(1.28, 6, 0.045, v * 9), lo, 0, 2.45, 0, { to: hi, sway: 0.5, s: [1.05, 0.9, 1.05], nc: [0, 2.3, 0] })
    b.put(blob(0.8, 4, 0.05, 3), lo, 0.78, 2.1, 0.35, { to: hi, sway: 0.6, nc: [0, 2.3, 0] }); b.put(blob(0.74, 4, 0.05, 5), lo, -0.75, 2.2, 0.38, { to: hi, sway: 0.6, nc: [0, 2.3, 0] }); b.put(blob(0.76, 4, 0.05, 7), lo, 0.05, 2.15, -0.75, { to: hi, sway: 0.6, nc: [0, 2.3, 0] }); b.put(blob(0.72, 4, 0.05, 8), lo, 0.15, 3.2, 0.1, { to: hi, sway: 0.7, nc: [0, 2.3, 0] })
    if (!bloom) for (const [a, y] of C ? [[1.45 + v, 2.3]] : [[0.5, 2.1], [2.1, 2.35], [3.7, 2.15], [5.1, 2.5]]) { const q = a - v * 6; b.put(sph(0.17, 12, 9), C ? C.red : '#ff9a4a', Math.cos(q) * 1.36, y, Math.sin(q) * 1.36, { sway: 0.6, to: C ? C.red : '#ffb45e' }); b.put(sph(0.06, 6, 4), LEAF, Math.cos(q) * 1.36, y + 0.17, Math.sin(q) * 1.36, { sway: 0.6, s: [1.6, 0.5, 1] }) }
  })
}
export function pine(b, x, z, s, v, C) {
  b.in(x, 0, z, v * 6, s, () => {
    b.put(lathe([[0.32, -0.05], [0.2, 0.2], [0.18, 0.9]], 12), C ? C.trunk[0] : WOODD)
    ;[[1.25, 0.55, 1.5], [1.02, 1.45, 1.4], [0.74, 2.3, 1.35]].forEach(([r, y, h], i) => b.put(lathe([[r * 0.35, 0.12], [r * 0.85, 0.02], [r, 0.14], [r * 0.86, 0.36], [r * 0.5, h * 0.62], [0.09, h * 0.98], [0, h]], 18), C ? C.pine[0] : '#3d8a63', 0, y, 0, { to: C ? C.pine[1] : '#93cf83', sway: 0.2 + i * 0.2 }))
  })
}
export function palm(b, x, z, s, C) {
  b.in(x, -0.08, z, 0.6, s, () => {
    const p = [[0, 0, 0], [0.1, 1, 0], [0.38, 2, 0], [0.85, 2.95, 0]]; b.put(tube(p, 0.19, 12, 10), C ? C.trunk[0] : '#b98a5a', 0, 0, 0, { to: C ? C.trunk[1] : '#e0b684' }); b.put(sph(0.3, 12, 8), C ? C.trunk[0] : '#b98a5a', 0, 0, 0, { s: [1, 0.5, 1] })
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, c = Math.cos(a), q = Math.sin(a), g = tube([[0, 0, 0], [0.55, 0.42, 0], [1.15, 0.36, 0], [1.62, -0.12, 0], [1.8, -0.6, 0]], 0.24, 10, 8); const t = g.attributes.position; for (let k = 0; k < t.count; k++) { const X = t.getX(k), f = Math.sin(Math.min(1, Math.max(0.05, X / 1.85)) * 2.9); t.setZ(k, t.getZ(k) * (0.35 + f * 1.25)); t.setY(k, t.getY(k) - Math.abs(t.getZ(k)) * 0.35) } g.computeVertexNormals(); b.put(g, C ? C.palm[i % 2] : i % 2 ? '#5cb665' : '#78c96b', 0.85, 2.95, 0, { r: [0, a, 0], sway: 0.9 }) }
    for (const [a, c] of [[0.4, 0], [2.4, 0], [4.4, 0]]) b.put(sph(0.17), '#8a5a3c', 0.85 + Math.cos(a) * 0.2, 2.82, Math.sin(a) * 0.2)
  })
}
const FC = ['#ff9b8e', '#ffd45e', '#ffffff', '#b99cf0']
export function flower(b, x, z, sz, v, F = FC) {
  const h = 0.24 + sz * 0.14, c = F[(v * 4) | 0], q = 0.8 + sz * 0.4, sw = { sway: 0.6 }
  b.put(cyl(0.018, 0.024, h, 5), F.leaf || LEAF, x, h / 2, z, sw); b.put(sph(0.1, 7, 4), F.leaf || '#69b85e', x + 0.07, 0.06, z, { s: [1.2, 0.35, 0.6], r: [0, x * 5, 0.4] }); b.put(sph(0.1, 7, 4), F.leaf || '#69b85e', x - 0.07, 0.06, z + 0.02, { s: [1.2, 0.35, 0.6], r: [0, x * 5, -0.4] })
  b.rot(x, h, z, [0.55, x * 0.4, 0], () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.put(sph(0.075 * q, 7, 5), c, Math.cos(a) * 0.085 * q, 0, Math.sin(a) * 0.085 * q, { s: [1, 0.45, 1], sway: 0.6 }) } b.put(sph(0.05 * q, 7, 5), (v * 4 | 0) === 1 ? '#fff6dd' : '#ffc53d', 0, 0.025, 0, sw) })
}

function house(b) {
  b.in(P.HOUSE.x, 0, P.HOUSE.z, P.HOUSE.ry, 1, () => {
    const W = 4.6, D = 3.9, H = 2.35, R = 1.95
    b.put(rbox(W + 0.3, 0.5, D + 0.3, 0.2, 3), '#c9b6a4', 0, 0.12, 0); b.put(rbox(W, H + 0.3, D, 0.34, 4), CREAM, 0, H / 2 + 0.1, 0, { to: '#fff8ea' }); b.put(prism(W - 0.12, R, D - 0.16, 0.1), '#fff8ea', 0, H, 0)
    const r = rng(4), an = Math.atan2(R, W / 2), len = (W / 2 + 0.5) / Math.cos(an)
    for (const s of [-1, 1]) b.rot(0, H + R + 0.1, 0, [0, s > 0 ? 0 : Math.PI, -an], () => {
      b.put(rbox(len, 0.2, D + 0.7, 0.1, 2), '#c95f50', len / 2 - 0.05, -0.02, 0)
      for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) { const z = (k - 4 + (i % 2 ? 0.25 : -0.25)) * 0.505; b.put(cyl(0.31, 0.33, 0.1, 12), vary('#f4836c', r, 0.012, 0.04, 0.035), 0.42 + i * (len - 0.62) / 5, 0.12, z, { r: [0, 0, 0.13], s: [1.05, 1, 0.86] }) }
    })
    b.put(cap(0.17, D + 0.46, 5, 12), '#ffd9c2', 0, H + R + 0.2, 0, { r: [Math.PI / 2, 0, 0] })
    for (const s of [-1, 1]) b.rot(0, H + R + 0.08, D / 2 + 0.37, [0, 0, -s * an], () => b.put(rbox(len, 0.24, 0.13, 0.06, 2), '#fffaf0', s * (len / 2 - 0.05), -0.03, 0))
    const f = D / 2
    b.put(arch(1.28, 1.95, 0.22, 0.07), '#fffaf0', 0, 0.3, f + 0.02); b.put(arch(0.98, 1.72, 0.2, 0.06), '#5a9e94', 0, 0.36, f + 0.08, { to: '#76beb0' }); b.put(sph(0.2, 16, 10), '#ffe9b0', 0, 1.62, f + 0.15, { s: [1, 1, 0.3], glow: 1, k: 1 }); b.put(torus(0.2, 0.035, 6, 20), '#fffaf0', 0, 1.62, f + 0.19); b.put(sph(0.06), BUTTER, 0.32, 1.02, f + 0.22)
    b.put(rbox(1.7, 0.26, 0.8, 0.12, 3), '#d9c7b4', 0, 0.1, f + 0.42); b.put(rbox(1.15, 0.05, 0.5, 0.024, 1), '#e8957f', 0, 0.25, f + 0.42)
    for (const x of [-1.5, 1.5]) {
      b.put(rbox(0.92, 1, 0.16, 0.16, 3), '#fffaf0', x, 1.42, f + 0.02); b.put(rbox(0.7, 0.78, 0.1, 0.13, 3), '#a9dcea', x, 1.42, f + 0.08, { to: '#d9f3f5' }); 
      b.put(rbox(0.06, 0.8, 0.05, 0.02, 1), '#fffaf0', x, 1.42, f + 0.15); b.put(rbox(0.72, 0.06, 0.05, 0.02, 1), '#fffaf0', x, 1.42, f + 0.15)
      b.put(rbox(1, 0.24, 0.32, 0.1, 2), WOOD, x, 0.82, f + 0.2); for (let i = 0; i < 6; i++) { b.put(blob(0.12, 1, 0.1, i), '#6fbb5f', x - 0.38 + i * 0.15, 0.98, f + 0.2 + (i % 2) * 0.05); b.put(sph(0.075, 8, 6), FC[i % 3], x - 0.36 + i * 0.145, 1.08, f + 0.25 + (i % 2) * 0.04) }
    }
    b.put(torus(0.38, 0.09, 8, 24), '#fffaf0', 0, H + 0.78, f - 0.02); b.put(cyl(0.37, 0.37, 0.1, 24), '#ffd98a', 0, H + 0.78, f - 0.03, { r: [Math.PI / 2, 0, 0], glow: 0.9, k: 1 }); b.put(rbox(0.05, 0.72, 0.05, 0.02, 1), '#fffaf0', 0, H + 0.78, f + 0.03); b.put(rbox(0.72, 0.05, 0.05, 0.02, 1), '#fffaf0', 0, H + 0.78, f + 0.03)
    b.put(rbox(0.66, 1.7, 0.66, 0.14, 3), '#e9d3bd', 1.25, H + 1.75, -0.7); b.put(rbox(0.84, 0.2, 0.84, 0.09, 2), '#c98f7a', 1.25, H + 2.6, -0.7)
    b.put(cap(0.03, 0.2), INK, 0.86, 2.02, f + 0.14, { r: [Math.PI / 2, 0, 0] }); b.put(sph(0.13, 12, 9), '#ffdc8c', 0.86, 1.88, f + 0.28, { glow: 1.3, s: [1, 1.15, 1] }); b.put(sph(0.1, 10, 5), INK, 0.86, 2.02, f + 0.28, { s: [1, 0.5, 1] })
  })
}
function windows(b) { // glowing panes sit in their own spot so the day colour can stay cool
  b.in(P.HOUSE.x, 0, P.HOUSE.z, P.HOUSE.ry, 1, () => { for (const x of [-1.5, 1.5]) b.put(rbox(0.68, 0.76, 0.03, 0.012, 1), '#ffd58c', x, 1.42, 1.95 + 0.115, { glow: 1.05, k: 1 }) })
}

const FURN = {
  rug(b) { b.put(cyl(0.93, 0.95, 0.035, 40), '#f3b9a6', 0, 0.02, 0); b.put(cyl(0.78, 0.78, 0.02, 40), CREAM, 0, 0.034, 0); b.put(cyl(0.6, 0.6, 0.02, 40), '#8fd0c0', 0, 0.042, 0); b.put(cyl(0.3, 0.3, 0.02, 30), CREAM, 0, 0.05, 0); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; b.put(cyl(0.085, 0.085, 0.03, 10), '#f3b9a6', Math.cos(a) * 0.91, 0.017, Math.sin(a) * 0.91) } },
  sofa(b) {
    for (const x of [-0.72, 0.72]) for (const z of [-0.26, 0.26]) b.put(lathe([[0.05, 0], [0.075, 0.14]], 10, false), WOODD, x, 0, z)
    b.put(rbox(1.78, 0.26, 0.84, 0.12, 3), '#3f9e90', 0, 0.23, 0); b.put(rbox(1.72, 0.62, 0.3, 0.15, 4), '#4fb3a4', 0, 0.52, -0.26, { to: '#68c6b6', r: [-0.1, 0, 0] })
    for (const x of [-0.8, 0.8]) b.put(rbox(0.28, 0.42, 0.84, 0.135, 4), '#4fb3a4', x, 0.36, 0, { to: '#68c6b6' })
    for (const x of [-0.33, 0.33]) b.put(rbox(0.64, 0.2, 0.62, 0.1, 4), '#79d0c0', x, 0.4, 0.08)
    b.put(rbox(0.36, 0.34, 0.16, 0.08, 4), BUTTER, 0.42, 0.62, -0.02, { r: [-0.3, 0, 0.18] }); b.put(rbox(0.32, 0.3, 0.15, 0.075, 4), '#ffb7a3', -0.45, 0.6, -0.02, { r: [-0.3, 0, -0.15] })
  },
  table(b) {
    for (const x of [-0.62, 0.62]) for (const z of [-0.24, 0.24]) b.put(lathe([[0.045, 0], [0.06, 0.12], [0.05, 0.3], [0.085, 0.5]], 10), WOOD, x, 0, z)
    b.put(rbox(1.72, 0.1, 0.84, 0.05, 3), WOODL, 0, 0.54, 0); b.put(rbox(1.5, 0.02, 0.36, 0.009, 1), CREAM, 0, 0.6, 0)
    b.put(lathe([[0.08, 0], [0.15, 0.08], [0.13, 0.18], [0.05, 0.23]], 18), '#f6f0e6', 0.36, 0.6, 0); b.put(sph(0.035), CORAL, 0.36, 0.86, 0); b.put(torus(0.07, 0.018, 6, 14), '#f6f0e6', 0.52, 0.7, 0); b.put(tube([[0, 0, 0], [-0.08, 0.02, 0], [-0.13, 0.1, 0]], 0.022, 6, 6), '#f6f0e6', 0.24, 0.67, 0)
    b.put(lathe([[0.03, 0], [0.12, 0.03], [0.19, 0.09]], 18), TEAL, -0.32, 0.6, 0.04); for (const [x, y, z, c] of [[-0.38, 0.72, 0.04, '#ff9a4a'], [-0.25, 0.72, 0.09, '#f2645a'], [-0.3, 0.72, -0.05, '#ffd45e'], [-0.31, 0.83, 0.03, '#ff9a4a']]) b.put(sph(0.08, 12, 8), c, x, y, z)
  },
  chair(b) {
    for (const x of [-0.2, 0.2]) for (const z of [-0.18, 0.2]) b.put(cap(0.035, 0.28), WOOD, x, 0.17, z, { r: [z * -0.4, 0, x * 0.35] })
    b.put(rbox(0.6, 0.1, 0.58, 0.05, 3), WOODL, 0, 0.36, 0); b.put(rbox(0.5, 0.1, 0.48, 0.05, 3), CORAL, 0, 0.43, 0.02)
    b.put(arch(0.58, 0.58, 0.09, 0.04), WOODL, 0, 0.36, -0.26, { r: [-0.13, 0, 0] }); b.put(sph(0.09, 14, 8), CREAM, 0, 0.7, -0.25, { s: [1, 1, 0.3], r: [-0.13, 0, 0] })
  },
  lamp(b) { b.put(lathe([[0.23, 0], [0.22, 0.05], [0.05, 0.09], [0.035, 0.3], [0.035, 1.2]], 18), WOOD); b.put(lathe([[0.33, 0], [0.34, 0.05], [0.28, 0.2], [0.17, 0.34], [0, 0.38]], 24), '#ffe3a3', 0, 1.12, 0, { glow: 0.95 }); b.put(sph(0.045), WOODD, 0, 1.53, 0); b.put(torus(0.335, 0.02, 6, 28), '#fff6e0', 0, 1.13, 0, { r: [Math.PI / 2, 0, 0] }) },
}

export function person(mat, C = {}) {
  const c = (k, d) => C[k] || d, SK = '#f9cfae', HR = c('hair', '#6a4434'), arm = b => { b.put(cap(0.068, 0.2, 5, 12), c('sleeve', '#ee6f61'), 0, -0.13, 0); b.put(sph(0.074, 12, 9), SK, 0, -0.29, 0) }
  const leg = b => { b.put(cap(0.088, 0.12, 5, 12), c('pants', '#4b6293'), 0, -0.1, 0); b.put(sph(0.115, 14, 9), c('shoe', '#7a4c38'), 0, -0.255, 0.035, { s: [0.95, 0.68, 1.35] }); b.put(rbox(0.2, 0.035, 0.29, 0.016, 1), '#fff2dc', 0, -0.315, 0.035) }
  const f = figure(mat, {
    hip: [0, 0.33, 0, () => { }],
    body: [0, 0, 0, b => {
      b.put(lathe([[0.03, -0.06], [0.2, -0.04], [0.245, 0.06], [0.225, 0.22], [0.15, 0.38], [0.09, 0.44]], 22), c('top', '#e8655a'), 0, 0, 0, { to: c('topTo', '#f58273') }); b.put(torus(0.215, 0.028, 8, 24), c('pants', '#4b6293'), 0, -0.025, 0, { r: [Math.PI / 2, 0, 0] }); b.put(torus(0.115, 0.045, 8, 20), c('collar', '#fff2dc'), 0, 0.4, 0, { r: [Math.PI / 2, 0, 0] })
      if (C.chest) C.chest(b); else for (const y of [0.12, 0.23]) b.put(sph(0.02, 8, 6), '#fff2dc', 0, y, y === 0.12 ? 0.245 : 0.215)
      b.put(rbox(0.32, 0.34, 0.17, 0.08, 4), c('bag', BUTTER), 0, 0.2, -0.26); b.put(rbox(0.28, 0.12, 0.18, 0.055, 3), c('bag2', '#f3b94e'), 0, 0.32, -0.265); b.put(rbox(0.2, 0.13, 0.08, 0.035, 3), c('bag3', '#ffe49c'), 0, 0.12, -0.35); b.put(sph(0.02, 8, 6), WOODD, 0, 0.27, -0.36)
      for (const x of [-0.13, 0.13]) b.put(tube([[x, 0.38, -0.12], [x * 1.1, 0.37, 0.08], [x * 1.15, 0.22, 0.2], [x * 1.2, 0.08, 0.12]], 0.02, 10, 6), c('bag2', '#f3b94e'))
    }, 'hip'],
    head: [0, 0.46, 0, b => {
      b.put(sph(0.33, 28, 20), SK, 0, 0.25, 0, { s: [1.06, 0.95, 1], to: '#fddcbf' }); for (const x of [-1, 1]) { b.put(sph(0.065, 10, 8), SK, x * 0.345, 0.2, 0, { s: [0.6, 1, 0.9] }); b.put(sph(0.043, 12, 10), '#3a2a2c', x * 0.125, 0.235, 0.312, { s: [0.85, 1.4, 0.45] }); b.put(sph(0.015, 8, 6), '#ffffff', x * 0.125 + 0.013, 0.262, 0.333); b.put(sph(0.052, 12, 8), '#f79a8b', x * 0.215, 0.15, 0.262, { s: [1.1, 0.7, 0.3], r: [0, x * 0.65, 0] }) }
      b.put(torus(0.035, 0.0085, 6, 12, Math.PI), '#a3503f', 0, 0.155, 0.323, { r: [0.1, 0, Math.PI] })
      b.put(new THREE.SphereGeometry(0.352, 28, 14, 0, 6.2832, 0, 1.75), HR, 0, 0.275, -0.035, { s: [1.07, 1, 1.02], r: [-0.42, 0, 0], to: c('hair3', '#86583f') })
      for (const [x, y, z, a, l] of [[-0.2, 0.44, 0.235, 0.7, 1.15], [-0.05, 0.475, 0.275, 0.25, 1.2], [0.11, 0.47, 0.262, -0.35, 1.15], [0.235, 0.41, 0.19, -0.85, 1]]) b.put(sph(0.105, 12, 9), c('hair2', '#7a4e3a'), x, C.hat ? y - 0.075 : y, C.hat ? z + 0.02 : z, { s: [0.95, l * 0.8, 0.55], r: [-0.5, 0, a] })
      if (!C.hat) b.put(tube([[0, 0.58, -0.05], [0.02, 0.68, -0.05], [0.1, 0.7, -0.02]], 0.028, 8, 7), HR); else C.hat(b)
    }, 'body'],
    a1: [-0.2, 0.33, 0, arm, 'body'], a2: [0.2, 0.33, 0, arm, 'body'], l1: [-0.1, 0, 0, leg, 'hip'], l2: [0.1, 0, 0, leg, 'hip'],
  }), p = f.p
  f.pose = (ph, a, t) => {
    const s = Math.sin(ph), i = 1 - a, w = Math.max(0, Math.sin((t % 7) / 7 * 6.283) - 0.75) * 4 * i // a small wave now and then
    p.l1.rotation.x = s * 0.95 * a; p.l2.rotation.x = -s * 0.95 * a; p.a1.rotation.set(-s * 0.9 * a, 0, -0.32 - Math.sin(t * 2) * 0.03); p.a2.rotation.set(s * 0.9 * a, 0, 0.32 + Math.sin(t * 2) * 0.03 + w * (2.1 + Math.sin(t * 11) * 0.25))
    p.hip.position.y = 0.33 + Math.abs(Math.cos(ph)) * 0.05 * a; p.body.rotation.z = Math.sin(ph) * 0.06 * a; p.body.rotation.x = 0.07 * a; const br = Math.sin(t * 2) * 0.012 * i; p.body.scale.set(1 - br, 1 + br, 1 - br)
    p.head.rotation.set(0.02 + Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.55) * 0.2 * i, Math.sin(t * 0.7) * 0.05 * i - w * 0.1)
  }
  return f
}
export function puppy(mat, C = {}) {
  const A = C.fur || '#e8b57c', AT = C.furTo || '#f0c48e', B = C.muzzle || '#fff1da', D = C.ear || '#a8683f', leg = b => { b.put(cap(0.05, 0.08, 4, 10), A, 0, -0.06, 0); b.put(sph(0.062, 10, 8), B, 0, -0.14, 0.015, { s: [1, 0.65, 1.2] }) }
  const f = figure(mat, {
    rig: [0, 0.17, 0.12, b => { b.put(sph(0.17, 20, 14), A, 0, 0.09, -0.15, { s: [0.95, 0.9, 1.35], to: AT }); b.put(sph(0.13, 16, 10), B, 0, 0.05, 0, { s: [0.9, 0.95, 0.8] }); b.put(torus(0.115, 0.024, 8, 20), C.collar || '#ee6f61', 0, 0.185, 0.02, { r: [1.2, 0, 0] }); b.put(sph(0.026), C.tag || BUTTER, 0, 0.13, 0.135) }],
    head: [0, 0.2, 0.05, b => {
      b.put(sph(0.18, 22, 16), A, 0, 0.12, 0.02, { s: [1.08, 0.95, 1], to: AT }); b.put(sph(0.1, 16, 10), B, 0, 0.075, 0.15, { s: [1.05, 0.75, 0.9] }); b.put(sph(0.034, 12, 8), '#3a2a2c', 0, 0.12, 0.238, { s: [1.2, 0.8, 0.7] }); b.put(sph(0.06, 12, 8), B, 0.07, 0.16, 0.15, { s: [0.9, 1.1, 0.4] })
      for (const x of [-1, 1]) { b.put(sph(0.024, 10, 8), '#3a2a2c', x * 0.078, 0.158, 0.178, { s: [0.9, 1.3, 0.6] }); b.put(sph(0.095, 14, 10), D, x * 0.185, 0.1, -0.005, { s: [0.45, 1.25, 0.8], r: [0, 0, x * 0.22] }) }
    }, 'rig'],
    tail: [0, 0.16, -0.35, b => b.put(tube([[0, 0, 0], [0, 0.08, -0.07], [0, 0.17, -0.05], [0, 0.2, 0.02]], 0.035, 8, 8), D), 'rig'],
    f1: [-0.08, 0.17, 0.1, leg], f2: [0.08, 0.17, 0.1, leg], h1: [-0.085, 0, -0.3, leg, 'rig'], h2: [0.085, 0, -0.3, leg, 'rig'],
  }), p = f.p; f.group.scale.setScalar(1.12)
  f.pose = (ph, a, t) => { const i = 1 - a, s = Math.sin(ph) * 0.9 * a; p.f1.rotation.x = s; p.f2.rotation.x = -s; p.h1.rotation.x = -s - i * 1.15; p.h2.rotation.x = s - i * 1.15; p.rig.rotation.x = -0.42 * i; p.rig.position.y = 0.17 + i * 0.015 + Math.abs(Math.cos(ph)) * 0.04 * a; p.tail.rotation.set(0, Math.sin(t * 10) * 0.55, 0); p.head.rotation.set(0.42 * i + Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.8 + 1) * 0.25 * i, Math.sin(t * 0.6) * 0.16 * i) }
  return f
}

export const a = {
  key: 'a', title: 'A. 둥글고 포근하게', line: '모서리를 전부 굴리고 머리를 크게 키웠습니다. 색은 파스텔, 빛은 부드럽게 번집니다.', tone: THREE.LinearToneMapping, softShadow: 5, plazaY: 0.1, speed: 1.7, stride: 4.6,
  day: { top: '#7cc7ee', hor: '#e9f6ef', fog: [60, 210], sun: '#fff0cf', si: 2.3, dir: [-22, 42, 36], hs: '#e6f3ff', hg: '#e6dcb4', hi: 1.75, exp: 1.12, glow: '#2a2010' },
  eve: { top: '#5a5fa8', hor: '#ffb99a', fog: [50, 190], sun: '#ffa27a', si: 1.7, dir: [-40, 22, 24], hs: '#bfb2f0', hg: '#b08fa6', hi: 1.45, exp: 1.12, glow: '#6b3216', water: '#b39bc0' },
  build(X) {
    const s = X.scene, r = rng(8)
    const mat = material({ lambert: true, rim: ['#fff6e2', 0.3, 2.6], glow: [0.1, 1.15], frag: WINDOW })
    const grass = material({ lambert: true, rim: ['#fdffd8', 0.1, 3], frag: `if(vFx.w>.5){ vec2 p=vL.xz; float n=vn(p*.32)*.6+vn(p*.9)*.4; diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.95,.88),diffuseColor.rgb*vec3(1.1,1.06,.95),smoothstep(.25,.75,n));
      vec2 g=p*1.55; vec2 c=floor(g); vec2 q=fract(g)-.5; float h=h21(c); q+=(vec2(h,fract(h*7.3))-.5)*.5; float an=h*6.28; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; float k=min(min(length(q-vec2(0,.085)),length(q-vec2(.08,-.05))),length(q-vec2(-.08,-.05))); diffuseColor.rgb*=1.+.11*smoothstep(.085,.06,k)*step(.35,fract(h*3.7)); }
      else { diffuseColor.rgb*=.97+.06*vn(vL.xz*3.); }` })
    const L = new THREE.Mesh(land([[-1.6, 0, '#8fd06c'], [-0.7, -0.01, '#93d26e'], [-0.15, -0.07, '#a3d873'], [0.12, -0.17, '#bfdc84'], [0.3, -0.26, '#f3e0ae'], [1, -0.4, '#f8e6b8'], [2, -0.72, '#f6e0ac'], [3, -1.12, '#ecd09a'], [4.2, -1.6, '#d9c08e'], [7, -2.6, '#c9b58a']], { wob: 0.35, grassTo: -0.1 }), grass); L.receiveShadow = true; s.add(L)
    s.add(sea({ shallow: '#a5ecdf', mid: '#5fd0dc', deep: '#3fa9d8', shore: 3.1 })); s.children.at(-1).position.y = P.SEA
    const b = new Bag({ ao: 0.28 })
    // plaza: ring stones
    b.put(cyl(P.PLAZA_R - 0.05, P.PLAZA_R + 0.1, 0.12, 56), '#dcc9a6', 0, 0, 0)
    ;[[2.42, 17], [3.08, 21], [3.74, 25], [4.4, 30]].forEach(([R, n], j) => { for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * 6.283; b.put(lathe([[0.27, 0], [0.31, 0.03], [0.27, 0.075], [0, 0.085]], 13, false), vary(['#f7e8c8', '#f4d9b4', '#f9eed8', '#efcfae'][(i * 7 + j) % 4], r, 0.01, 0.05, 0.02), Math.cos(a) * R, 0.035, Math.sin(a) * R, { r: [0, -a, 0], s: [0.98, 1, 2 * Math.PI * R / n / 0.66] }) } })
    P.STEPS.forEach(([x, z]) => b.put(lathe([[0.4, 0], [0.44, 0.05], [0.38, 0.1], [0, 0.11]], 14), '#f4dfbd', x, 0, z, { s: [1.05, 0.9, 0.85] }))
    // fountain
    b.put(lathe([[2.1, 0], [2.18, 0.12], [2.05, 0.3], [2.16, 0.46], [2.16, 0.58], [2.02, 0.64], [1.88, 0.58], [1.84, 0.4]], 44), '#d8d0cc', 0, 0.05, 0, { to: '#fbf4ea' })
    b.put(lathe([[0.5, 0.3], [0.42, 0.5], [0.24, 0.75], [0.2, 1.1], [0.32, 1.3], [0.85, 1.46], [0.95, 1.58], [0.86, 1.62], [0.7, 1.55]], 32), '#e2d8d0', 0, 0, 0, { to: '#fff8ee' }); b.put(lathe([[0.2, 1.5], [0.12, 1.7], [0.13, 1.95], [0.3, 2.06], [0.34, 2.14], [0.26, 2.14]], 22), '#f3eae0', 0, 0, 0, { to: '#fff8ee' })

    house(b); windows(b)
    for (const [k, x, z, sc, v] of P.TREES) k === 'pine' ? pine(b, x, z, sc, v) : k === 'palm' ? palm(b, x, z, sc) : tree(b, x, z, sc, v, k)
    for (const [x, z, sz, v] of P.flowers(rng)) if (P.free(x, z, 0.1)) flower(b, x, z, sz, Math.min(v, 0.99))
    for (const [x, z, sc, v] of P.ROCKS) b.put(blob(sc, 4, 0.09, v * 9, 2.2), '#b3aeb6', x, 0.1 * sc, z, { s: [1.15, 0.72, 1], to: '#e6e0de' })
    for (let i = 0; i < 260; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 13, x = Math.cos(a) * q, z = Math.sin(a) * q; if (!P.free(x, z, 0.15)) continue; for (let k = -1; k < 2; k++) b.put(cone(0.035, 0.17 + r() * 0.07, 4), '#7cc05c', x + k * 0.055, 0.075, z + (k ? 0 : 0.03), { r: [0, 0, -k * 0.4], to: '#b6e07c', sway: 0.35 }) }
    for (const [x, z] of [[-3.2, 7.9], [-7.3, 2.2], [6.8, 1.9]]) { b.put(blob(0.5, 4, 0.08, x), '#5aa95c', x, 0.32, z, { to: '#a9d96c', sway: 0.2, s: [1.2, 0.9, 1] }); b.put(blob(0.36, 3, 0.08, z), '#5aa95c', x + 0.5, 0.24, z + 0.15, { to: '#a9d96c', sway: 0.2 }) }
    // lamp posts, bench
    for (const [x, z] of P.LAMPS) { b.put(lathe([[0.2, 0], [0.19, 0.1], [0.07, 0.2], [0.05, 0.6], [0.05, 2.1], [0.1, 2.2]], 14), '#5f8a86', x, 0.06, z); b.put(sph(0.27, 18, 14), '#ffe9b8', x, 2.48, z, { glow: 1.1, s: [1, 1.05, 1] }); b.put(lathe([[0.31, 0], [0.24, 0.12], [0.05, 0.2], [0, 0.26]], 18), '#5f8a86', x, 2.66, z); X.points.push([x, 2.45, z, '#ffc889', 14, 9]) }
    b.in(P.BENCH.x, 0.08, P.BENCH.z, P.BENCH.ry, 1, () => { for (const z of [-0.14, 0.06, 0.26]) b.put(rbox(1.8, 0.08, 0.18, 0.04, 2), WOODL, 0, 0.36, z); for (const y of [0.56, 0.76]) b.put(rbox(1.8, 0.16, 0.08, 0.04, 2), WOODL, 0, y, -0.3, { r: [-0.15, 0, 0] }); for (const x of [-0.7, 0.7]) { b.put(torus(0.2, 0.045, 8, 16, Math.PI), '#5f8a86', x, 0.12, 0.06, { r: [0, Math.PI / 2, 0], s: [1, 1.1, 1] }); b.put(cap(0.045, 0.56), '#5f8a86', x, 0.55, -0.27, { r: [-0.15, 0, 0] }) } })
    // deck and furniture
    const D = P.DECK
    for (let j = 0; j < 10; j++) b.put(rbox(D.w, D.y, 0.48, 0.05, 2), vary('#dba873', r, 0.008, 0.05, 0.03), D.x, D.y / 2, D.z - D.d / 2 + 0.25 + j * 0.5)
    const e = new Bag({ ao: 0 }); for (const [id, x, z, q] of P.FURN) e.in(D.x + x, D.y, D.z + z, q * Math.PI / 2, 1, () => FURN[id](e))
    b.in(D.x + 2.45, D.y, D.z - 1.9, 0, 1, () => { b.put(lathe([[0.2, 0], [0.27, 0.12], [0.24, 0.32], [0.29, 0.38], [0.24, 0.38]], 18), CORAL); for (let i = 0; i < 6; i++) b.put(sph(0.16, 10, 8), i % 2 ? '#5fae5e' : '#86c96c', Math.cos(i) * 0.15, 0.55 + (i % 3) * 0.12, Math.sin(i) * 0.15, { s: [0.7, 1.3, 0.7], r: [Math.sin(i) * 0.5, 0, -Math.cos(i) * 0.5], sway: 0.2 }) })
    b.mesh(mat, s); e.mesh(mat, s)
    X.points.push([D.x - 1.9, 1.5, D.z - 1.4, '#ffbf7a', 9, 7]); { const c = Math.cos(P.HOUSE.ry), q = Math.sin(P.HOUSE.ry); X.points.push([P.HOUSE.x + q * 3, 1.7, P.HOUSE.z + c * 3, '#ffbf7a', 9, 7]) }
    halos(s, [...P.LAMPS.map(([x, z]) => [x, 2.48, z, 3.2, '#ffb65c']), [D.x - 1.9, D.y + 1.3, D.z - 1.6, 2.6, '#ffb65c']])
    // water
    const w1 = pool(1.9, { a: '#a6ecec', b: '#6fd3e2', spots: 8, land: 1.42 }), w2 = pool(0.82, { a: '#c9f5f2', b: '#8fe0ea', spots: 6, land: 0.5 }); w1.position.y = 0.52; w2.position.y = 1.6; s.add(w1, w2)
    streams(s, 8, [0.9, 1.6], [1.42, 0.52], 0.2, 0.05); streams(s, 6, [0.16, 2.12], [0.52, 1.6], 0.28, 0.035)
    const dm = material({ lambert: true, rim: ['#ffffff', 0.5, 1.5], glow: [0.3, 0.45] }), dg = one(sph(0.045, 6, 4), '#eefcff', { glow: 1 }), d1 = drops(s, dg, dm, 16, 2, [1.36, 0.52], [1.6, 0.52], 0.2, 1.3), d2 = drops(s, dg, dm, 6, 3, [0.05, 2.12], [0.3, 2.0], 0.42, 1)
    // chimney smoke
    const sm = new THREE.InstancedMesh(one(sph(0.2, 10, 8), '#ffffff'), new THREE.MeshLambertMaterial({ color: '#fffaf2', transparent: true, opacity: 0.75, depthWrite: false }), 5); sm.frustumCulled = false; s.add(sm)
    const M = new THREE.Matrix4(), hc = Math.cos(P.HOUSE.ry), hq = Math.sin(P.HOUSE.ry), cx = P.HOUSE.x + 1.25 * hc - 0.7 * hq, cz = P.HOUSE.z - 1.25 * hq - 0.7 * hc
    X.player = person(mat); X.pet = puppy(mat); s.add(X.player.group, X.pet.group)
    X.update = t => { d1(t); d2(t); for (let i = 0; i < 5; i++) { const f = (t * 0.16 + i / 5) % 1, k = Math.sin(f * 3.14) * (0.6 + f); M.makeScale(k, k, k).setPosition(cx + f * 0.9 + Math.sin(t + i) * 0.08, 5.15 + f * 1.9, cz - f * 0.3); sm.setMatrixAt(i, M) } sm.instanceMatrix.needsUpdate = true }
  },
}
