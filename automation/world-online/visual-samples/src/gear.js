// F only: the shapes for flowers, crops, the workshop, robots and the lighthouse. Parts with k = 1 take the colour of the single plant or parcel.
import { THREE, U, Bag, cyl, sph, cap, torus, rbox, lathe, blob, cone, tube, material, rng, frame, plate } from './art.js'
import { blade, rock } from './life.js'
const INK = '#2a2826', PAPER = '#fbf9f3', PAPER2 = '#eae5d9', WOOD = '#c39a6d', WOODL = '#dcb88c', WOODD = '#8d6a4b', W = '#ffffff', LEAF = '#6fa557', LEAF2 = '#9ccb6c'
const tint = { k: 1, sway: 0.5 }, sw = { sway: 0.5 }

// ---- flowers: three stems of one plant, each species with its own head ----
const HEAD = {
  rose(b) { b.put(sph(0.1, 9, 6), W, 0, 0.02, 0, { ...tint, s: [1, 0.85, 1] }); for (let i = 0; i < 5; i++) { const a = i * 1.257; b.put(sph(0.075, 7, 4), W, Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07, { ...tint, s: [0.6, 1, 1], r: [0, -a, 0.35] }) } b.put(torus(0.045, 0.014, 4, 8), '#d8c8c0', 0, 0.105, 0, { ...tint, r: [1.57, 0, 0] }) },
  tulip(b) { for (let i = 0; i < 5; i++) { const a = i * 1.257; b.put(sph(0.075, 7, 6), W, Math.cos(a) * 0.045, 0.05, Math.sin(a) * 0.045, { ...tint, s: [0.6, 1.5, 0.95], r: [0, -a, -0.12] }) } },
  daisy(b) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.put(sph(0.06, 6, 4), W, Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1, { ...tint, s: [1.25, 0.3, 0.55], r: [0, -a, 0.15] }) } b.put(sph(0.055, 8, 5), '#ffc53d', 0, 0.02, 0, { ...sw, s: [1, 0.7, 1] }) },
  sunflower(b) { for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; b.put(sph(0.075, 6, 4), W, Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15, { ...tint, s: [1.3, 0.25, 0.6], r: [0, -a, 0.2] }) } b.put(sph(0.12, 10, 6), '#7a5236', 0, 0.01, 0, { ...sw, s: [1, 0.45, 1] }) },
  lavender(b) { for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const a = j * 2.09 + i, q = 0.05 - i * 0.004; b.put(sph(0.04, 5, 4), W, Math.cos(a) * q, i * 0.055 - 0.08, Math.sin(a) * q, tint) } },
  pansy(b) { for (const [x, z, r] of [[-0.065, -0.06, 0.085], [0.065, -0.06, 0.085], [-0.08, 0.03, 0.075], [0.08, 0.03, 0.075], [0, 0.085, 0.09]]) b.put(sph(r, 8, 4), W, x, 0, z, { ...tint, s: [1, 0.28, 1] }); b.put(sph(0.05, 7, 4), '#4a3350', 0, 0.018, 0.035, { ...sw, s: [1, 0.35, 1] }); b.put(sph(0.022, 6, 4), '#ffc53d', 0, 0.035, 0.01, sw) },
  cosmos(b) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.put(sph(0.075, 7, 4), W, Math.cos(a) * 0.1, 0.01, Math.sin(a) * 0.1, { ...tint, s: [1.1, 0.22, 0.75], r: [0, -a, 0.3] }) } b.put(sph(0.035, 7, 4), '#f0b83c', 0, 0.01, 0, sw) },
  hydrangea(b) { const r = rng(5); for (let i = 0; i < 20; i++) { const y = 1 - (i + 0.5) / 20 * 1.35, q = Math.sqrt(1 - y * y), a = i * 2.4; b.put(sph(0.052 + r() * 0.012, 5, 4), W, Math.cos(a) * q * 0.13, y * 0.1, Math.sin(a) * q * 0.13, tint) } },
}
const TALL = { rose: 0.36, tulip: 0.32, daisy: 0.28, sunflower: 0.66, lavender: 0.4, pansy: 0.2, cosmos: 0.46, hydrangea: 0.3 }, WIDE = { sunflower: 1.05, hydrangea: 1.35, rose: 1.1 }
export function bloom(id, stage) { // 0 sprout, 1 bud, 2 bloom
  const b = new Bag({ ao: 0.2 }), n = id === 'sunflower' ? 2 : id === 'hydrangea' ? 3 : 4
  if (!stage) { for (let i = 0; i < 3; i++) { const a = i * 2.1; b.in(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12, a, 1, () => { b.put(cyl(0.012, 0.016, 0.1, 4, true), LEAF2, 0, 0.05, 0); for (const s of [-1, 1]) b.put(sph(0.05, 6, 4), LEAF2, s * 0.045, 0.11, 0, { s: [1, 0.3, 0.6], r: [0, 0, s * 0.5] }) }) } return b.geo() }
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + 0.4, d = i ? 0.17 : 0.06, x = Math.cos(a) * d, z = Math.sin(a) * d, h = TALL[id] * (1 - (i % 3) * 0.13) * (stage === 1 ? 0.72 : 1)
    b.put(cyl(0.015, 0.022, h, 5, true), LEAF, x, h / 2, z, sw); for (const s of [-1, 1]) blade(b, x, 0, z, h * 0.62, a + s * 1.4, LEAF, LEAF2, 0.8)
    if (stage === 1) b.put(sph(0.055, 7, 5), LEAF2, x, h + 0.03, z, { ...sw, s: [0.8, 1.3, 0.8] }), b.put(sph(0.035, 6, 4), W, x, h + 0.09, z, { ...tint, s: [0.8, 1.1, 0.8] })
    else b.rot(x, h, z, [id === 'lavender' || id === 'tulip' ? 0.08 : 0.62, x * 0.6, -x * 0.5], () => b.in(0, 0, 0, a, WIDE[id] || 1.05, () => HEAD[id](b)))
  }
  return b.geo()
}

// ---- crops: 0 sown, 1 growing, 2 ripe; one plot is 0.84 m ----
export function crop(id, stage) {
  const b = new Bag({ ao: 0.2 }), y = 0.28, C = { carrot: '#ef8a35', potato: '#cfa463', tomato: '#d94a3c', corn: '#f4cb45', strawberry: '#dc3a50', pumpkin: '#e98a30' }[id]
  const four = f => { for (const [x, z] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) f(x, z) }, bush = (x, z, r, h) => { for (let k = 0; k < 3; k++) b.put(sph(r, 7, 5), k ? LEAF : LEAF2, x + Math.cos(k * 2.1) * r * 0.6, y + h + k * 0.02, z + Math.sin(k * 2.1) * r * 0.6, { sway: 0.12 }) }
  if (!stage) { four((x, z) => { b.put(sph(0.05, 6, 4), '#6a4d3a', x, y, z, { s: [1.3, 0.5, 1.3] }); for (const s of [-1, 1]) b.put(sph(0.04, 5, 4), LEAF2, x + s * 0.035, y + 0.07, z, { s: [1, 0.35, 0.6], r: [0, 0, s * 0.5] }) }); return b.geo() }
  const big = stage === 2, s = big ? 1 : 0.62
  if (id === 'carrot' || id === 'potato') four((x, z) => { for (let k = 0; k < 5; k++) blade(b, x, y, z, 0.3 * s, k * 1.26, LEAF, LEAF2, 0.7); if (big) id === 'carrot' ? b.put(lathe([[0.02, -0.06], [0.075, 0.02], [0.06, 0.08], [0, 0.09]], 9), C, x, y, z) : b.put(sph(0.08, 7, 5), C, x + 0.08, y + 0.03, z + 0.06, { s: [1.3, 0.8, 1] }) })
  else if (id === 'strawberry') four((x, z) => { bush(x, z, 0.075 * (big ? 1.15 : 0.8), 0.06); if (big) for (const a of [0.4, 2.5, 4.4]) b.put(sph(0.055, 7, 5), C, x + Math.cos(a) * 0.12, y + 0.04, z + Math.sin(a) * 0.12, { s: [1, 1.25, 1], gloss: 0.4 }) })
  else if (id === 'tomato') four((x, z) => { b.put(cyl(0.014, 0.014, 0.6 * s, 4), WOODD, x, y + 0.3 * s, z); bush(x, z, 0.1 * s, 0.18 * s); bush(x, z, 0.085 * s, 0.42 * s); if (big) for (const [a, h] of [[0.6, 0.2], [2.6, 0.34], [4.4, 0.44]]) b.put(sph(0.06, 8, 6), C, x + Math.cos(a) * 0.12, y + h, z + Math.sin(a) * 0.12, { gloss: 0.5 }) })
  else if (id === 'corn') four((x, z) => { b.put(cyl(0.02, 0.028, 0.9 * s, 5), LEAF, x, y + 0.45 * s, z, { sway: 0.2 }); for (let k = 0; k < 5; k++) b.in(x, y + (0.1 + k * 0.15) * s, z, 0, 1, () => blade(b, 0, 0, 0, 0.34 * s, k * 2.2 + x, LEAF, LEAF2, 0.9)); if (big) b.put(sph(0.065, 8, 6), C, x + 0.05, y + 0.52, z + 0.05, { s: [0.85, 1.9, 0.85], r: [0.2, 0, -0.3] }) })
  else { for (let k = 0; k < 6; k++) b.put(sph(0.12 * s, 7, 4), k % 2 ? LEAF : LEAF2, Math.cos(k * 1.05) * 0.26, y + 0.08, Math.sin(k * 1.05) * 0.26, { s: [1.2, 0.35, 1], r: [0, -k, 0.3] }); if (big) { for (let k = 0; k < 7; k++) b.put(sph(0.17, 8, 6), C, Math.cos(k * 0.9) * 0.1, y + 0.16, Math.sin(k * 0.9) * 0.1, { s: [0.65, 0.95, 0.65] }); b.put(cyl(0.025, 0.035, 0.1, 5), LEAF, 0, y + 0.35, 0, { r: [0, 0, 0.2] }) } }
  return b.geo()
}

// ---- workshop. Every machine hands its work out at the front (+z), marked with a chute. ----
const chute = (b, z, C) => { b.put(rbox(0.44, 0.09, 0.26, 0.04, 2), INK, 0, 0.36, z + 0.04, { r: [0.35, 0, 0] }); b.put(prism3(), C.red, 0, 0.43, z + 0.05, { r: [0.35, 0, 0] }) }
const prism3 = () => cone(0.07, 0.02, 3)
export const GEAR = {
  sprinkler(b, C) { b.put(lathe([[0.17, 0], [0.16, 0.08], [0.06, 0.14], [0.045, 0.42]], 14), INK, 0, 0, 0); b.put(sph(0.085, 10, 7), C.top[0], 0, 0.47, 0); for (let i = 0; i < 4; i++) b.put(cap(0.02, 0.13, 2, 5), PAPER, Math.cos(i * 1.57) * 0.12, 0.5, Math.sin(i * 1.57) * 0.12, { r: [Math.sin(i * 1.57) * 1.1, 0, -Math.cos(i * 1.57) * 1.1] }) },
  cook(b, C) { // a rounded stove with a pot
    b.put(rbox(0.94, 0.62, 0.86, 0.16, 4), PAPER, 0, 0.33, -0.02); b.put(rbox(0.98, 0.1, 0.9, 0.05, 2), C.top[0], 0, 0.66, -0.02); b.put(plate(0.4, 0.26, 0.08, 0.05), INK, 0, 0.2, 0.42); b.put(plate(0.32, 0.18, 0.05, 0.05), '#f0a24a', 0, 0.2, 0.435, { glow: 0.9 })
    b.put(lathe([[0.24, 0], [0.33, 0.1], [0.34, 0.28], [0.3, 0.33]], 22), INK, 0, 0.71, -0.04); b.put(lathe([[0.33, 0], [0.22, 0.09], [0, 0.13]], 22), INK, 0, 1.04, -0.04); b.put(sph(0.05, 8, 6), C.red, 0, 1.19, -0.04); for (const s of [-1, 1]) b.put(torus(0.06, 0.02, 5, 10), INK, s * 0.36, 0.95, -0.04); chute(b, 0.44, C)
  },
  pack(b, C) { // a table with a roll of ribbon
    b.put(rbox(0.94, 0.14, 0.86, 0.06, 3), WOODL, 0, 0.6, -0.02); b.put(rbox(0.82, 0.5, 0.74, 0.1, 3), C.top[0], 0, 0.3, -0.02, { to: C.top[1] }); b.put(rbox(0.36, 0.3, 0.36, 0.05, 2), '#f3dcc0', -0.2, 0.82, -0.12); b.put(rbox(0.08, 0.31, 0.37, 0.02, 1), C.red, -0.2, 0.82, -0.12)
    for (const x of [0.12, 0.42]) b.put(rbox(0.05, 0.42, 0.08, 0.02, 1), WOOD, x, 0.86, -0.15); b.put(cyl(0.11, 0.11, 0.22, 14), C.red, 0.27, 0.98, -0.15, { r: [0, 0, 1.57] }); b.put(cyl(0.05, 0.05, 0.3, 8), PAPER, 0.27, 0.98, -0.15, { r: [0, 0, 1.57] }); chute(b, 0.44, C)
  },
  chest(b, C) { b.put(rbox(0.94, 0.44, 0.62, 0.08, 3), WOODL, 0, 0.24, 0); b.put(cyl(0.31, 0.31, 0.92, 18), WOOD, 0, 0.44, 0, { r: [0, 0, 1.57], s: [0.62, 1, 1] }); for (const x of [-0.32, 0.32]) b.put(rbox(0.08, 0.5, 0.66, 0.03, 1), INK, x, 0.24, 0); b.put(rbox(0.16, 0.18, 0.06, 0.03, 2), C.red, 0, 0.42, 0.32) },
  ship(b, C) { b.put(rbox(1.14, 0.56, 0.94, 0.06, 2), WOOD, 0, 0.3, 0); b.put(rbox(0.98, 0.04, 0.78, 0.02, 1), '#6d5340', 0, 0.575, 0); for (const z of [-0.46, 0.46]) for (const y of [0.14, 0.32, 0.5]) b.put(rbox(1.18, 0.13, 0.05, 0.02, 1), WOODL, 0, y, z); for (const x of [-0.57, 0.57]) for (const z of [-0.46, 0.46]) b.put(rbox(0.1, 0.62, 0.1, 0.03, 1), WOODD, x, 0.32, z); b.put(cap(0.03, 0.9, 2, 6), INK, 0.5, 0.9, -0.42); b.put(plate(0.4, 0.28, 0.09, 0.05), PAPER, 0.5, 1.28, -0.4); b.put(sph(0.07, 9, 6), C.red, 0.5, 1.28, -0.36, { s: [1, 1, 0.4] }) },
  bot(b, C) { b.put(lathe([[0.4, 0], [0.4, 0.05], [0.34, 0.08], [0, 0.08]], 24), INK, 0, 0, 0); b.put(torus(0.3, 0.025, 5, 26), C.top[1], 0, 0.085, 0, { r: [1.57, 0, 0], glow: 0.7 }) },
  belt(b) { b.put(rbox(0.6, 0.16, 1.02, 0.05, 2), INK, 0, 0.17, 0); b.put(rbox(0.46, 0.05, 1.02, 0.02, 1), '#6b6660', 0, 0.245, 0); for (const z of [-0.32, 0.02, 0.36]) for (const s of [-1, 1]) b.put(rbox(0.2, 0.02, 0.05, 0.008, 1), PAPER2, s * 0.065, 0.272, z, { r: [0, s * 0.75, 0] }); for (const s of [-1, 1]) { b.put(rbox(0.07, 0.12, 1.02, 0.03, 2), WOODL, s * 0.27, 0.26, 0); for (const z of [-0.35, 0.35]) b.put(cyl(0.035, 0.045, 0.16, 6), WOODD, s * 0.2, 0.06, z) } },
}
export function robot(b, C) { // a round helper that floats a hand above the ground; +z is its face
  b.put(sph(0.3, 22, 16), PAPER, 0, 0.42, 0, { s: [1, 0.92, 1] }); b.put(torus(0.285, 0.035, 6, 28), C.top[0], 0, 0.34, 0, { r: [1.57, 0, 0] }); b.put(sph(0.24, 16, 10), INK, 0, 0.48, 0.095, { s: [0.92, 0.62, 0.9], gloss: 0.7 })
  for (const s of [-1, 1]) { b.put(sph(0.035, 8, 6), '#bff1ea', s * 0.085, 0.5, 0.3, { glow: 1.1, s: [1, 1.4, 0.5] }); b.put(sph(0.09, 10, 8), C.top[1], s * 0.31, 0.38, 0.05, { s: [0.55, 1.1, 0.8] }) }
  b.put(cyl(0.014, 0.014, 0.16, 5), INK, 0, 0.77, 0); b.put(sph(0.045, 9, 7), C.red, 0, 0.87, 0); b.put(lathe([[0, 0.06], [0.12, 0.08], [0.17, 0.14]], 16), INK, 0, 0, 0); b.put(sph(0.1, 10, 5), '#bff1ea', 0, 0.09, 0, { s: [1, 0.2, 1], glow: 0.9 })
}
// what travels: raw crop, jar, gift box, and the water drops on a wet plant
export const PARCEL = {
  crop(b) { b.put(sph(0.11, 9, 7), W, 0, 0.1, 0, { k: 1, s: [1, 0.95, 1] }); for (let i = 0; i < 3; i++) b.put(sph(0.04, 5, 4), LEAF, Math.cos(i * 2.1) * 0.035, 0.2, Math.sin(i * 2.1) * 0.035, { s: [1, 0.5, 1] }) },
  jar(b) { b.put(lathe([[0.08, 0], [0.105, 0.03], [0.105, 0.15], [0.08, 0.18]], 12), W, 0, 0, 0, { k: 1, gloss: 0.6 }); b.put(cyl(0.09, 0.09, 0.05, 12), PAPER, 0, 0.2, 0) },
  box(b) { b.put(rbox(0.24, 0.19, 0.24, 0.03, 1), '#f3dcc0', 0, 0.1, 0); b.put(rbox(0.05, 0.2, 0.25, 0.01, 1), W, 0, 0.1, 0, { k: 1 }); b.put(rbox(0.25, 0.2, 0.05, 0.01, 1), W, 0, 0.1, 0, { k: 1 }); for (const s of [-1, 1]) b.put(sph(0.04, 6, 4), W, s * 0.045, 0.215, 0, { k: 1, s: [1.2, 0.6, 0.7], r: [0, 0, s * 0.5] }) },
  drop(b) { for (let i = 0; i < 4; i++) b.put(sph(0.028, 6, 4), '#c8f0ff', Math.cos(i * 1.57 + 0.6) * 0.27, 0.09 + (i % 2) * 0.13, Math.sin(i * 1.57 + 0.6) * 0.27, { glow: 0.7, s: [1, 1.35, 1] }) },
}

// ---- one draw call per shape, however many plants, belts and parcels there are ----
export function pools(scene, base) {
  const all = {}, M = new THREE.Matrix4(), Q = new THREE.Color()
  return {
    begin() { for (const k in all) all[k].count = 0 },
    add(key, geo, matrix, color) {
      let m = all[key]; if (!m) { const g = geo(); g.setAttribute('pet', new THREE.InstancedBufferAttribute(new Float32Array(72 * 3).fill(1), 3)); m = all[key] = new THREE.InstancedMesh(g, base, 72); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m) }
      if (m.count >= 72) { const n = key + '+'; return this.add(n, () => { const g = m.geometry.clone(); g.deleteAttribute('pet'); return g }, matrix, color) }
      m.setMatrixAt(m.count, matrix); Q.set(color || '#ffffff'); m.geometry.attributes.pet.setXYZ(m.count++, Q.r, Q.g, Q.b)
    },
    end() { for (const k in all) { const m = all[k]; m.visible = m.count > 0; if (!m.visible) continue; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.pet.needsUpdate = true } },
    hide(v) { for (const k in all) all[k].visible = !v && all[k].count > 0 },
  }
}
export function baked(geo, color) { const g = geo.clone(), c = g.attributes.color, f = g.attributes.fx, q = new THREE.Color(color); for (let i = 0; i < c.count; i++) if (f.getW(i) > 0.9) c.setXYZ(i, c.getX(i) * q.r, c.getY(i) * q.g, c.getZ(i) * q.b); return g }

// ---- the shared lighthouse: four stages on its own rock ----
export const LIGHT = [-21, -33]
export function lighthouse(scene, mat, C, sea) {
  const root = new THREE.Group(); root.position.set(LIGHT[0], sea, LIGHT[1]); scene.add(root)
  const stage = [b => { for (const [x, z, r, s] of [[0, 0, 3.6, 3], [2.6, 1.2, 1.7, 5], [-2.6, 1.4, 1.5, 8], [0.6, 2.8, 1.2, 9]]) rock(b, x, 0.1, z, r, s, '#a9a297', '#e6e0d2') },
    b => { b.put(lathe([[2.1, 2.6], [2.1, 3.1], [1.9, 3.15], [1.72, 3.2], [1.6, 5]], 32, false), PAPER, 0, 0, 0); b.put(plate(0.8, 1.3, 0.25, 0.3), INK, 0, 3.85, 1.72) },
    b => { b.put(lathe([[1.6, 5], [1.48, 6.6]], 32, false), C.red, 0, 0, 0); b.put(lathe([[1.48, 6.6], [1.36, 8.4]], 32, false), PAPER, 0, 0, 0); b.put(lathe([[1.36, 8.4], [1.24, 10]], 32, false), C.red, 0, 0, 0); for (const y of [5.9, 7.6]) b.put(plate(0.4, 0.55, 0.15, 0.3), INK, 0, y, 1.45) },
    b => { b.put(lathe([[1.24, 10], [1.75, 10.1], [1.75, 10.3], [1.2, 10.34]], 32, false), INK, 0, 0, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.put(cyl(0.03, 0.03, 0.6, 5), INK, Math.cos(a) * 1.62, 10.6, Math.sin(a) * 1.62) } b.put(torus(1.62, 0.04, 5, 32), INK, 0, 10.9, 0, { r: [1.57, 0, 0] }); b.put(cyl(0.85, 0.85, 1.4, 16), '#ffe2a6', 0, 11, 0, { glow: 1.1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.put(cyl(0.045, 0.045, 1.5, 5), INK, Math.cos(a) * 0.9, 11, Math.sin(a) * 0.9) } b.put(lathe([[1.15, 11.7], [0.7, 12.3], [0.1, 12.7], [0, 12.75]], 24), C.top[0], 0, 0, 0); b.put(sph(0.14, 10, 8), C.red, 0, 12.85, 0) }]
  const parts = stage.map((f, i) => { const b = new Bag({ ao: 0.1 }); f(b); const m = b.mesh(mat, root, false); m.visible = i === 0; return m })
  const poles = new Bag(); for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) poles.put(cyl(0.07, 0.07, 8, 6), WOODD, x, 5, z); for (const y of [3.6, 6, 8.4]) for (const s of [-1, 1]) { poles.put(rbox(4.7, 0.1, 0.1, 0.03, 1), WOOD, 0, y, s * 2.3); poles.put(rbox(0.1, 0.1, 4.7, 0.03, 1), WOOD, s * 2.3, y, 0) } const scaffold = poles.mesh(mat, root, false)
  const g = new THREE.ConeGeometry(2.6, 34, 20, 1, true); g.translate(0, -17, 0); g.rotateZ(Math.PI / 2 + 0.06); const beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float d; void main(){ d=length(position.xz)/34.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float d; uniform float uNight; void main(){ gl_FragColor=vec4(vec3(1.,.84,.52)*pow(max(1.-d,0.),1.6)*uNight*.42,1.); }' })); beam.position.y = 11; root.add(beam)
  return { root, set(n) { parts.forEach((m, i) => { m.visible = i <= n }); scaffold.visible = n > 0 && n < 3; beam.visible = n >= 3 }, tick(t) { if (beam.visible) beam.rotation.y = t * 0.45 } }
}
