// F only: the finished look of a player's island. Landscape, people, houses, evening and small moving things.
import { THREE, U, Bag, col, figure, rng, vary, smooth, cyl, sph, cap, torus, rbox, lathe, blob, ico, prism, tube, frame, plate, weld, squircle } from './art.js'
import * as P from './plan.js'
const INK = '#2a2826', INK2 = '#3b3835', PAPER = '#fbf9f3', PAPER2 = '#eae5d9', PAPER3 = '#d9d2c3', WOOD = '#c39a6d', WOODL = '#dcb88c', WOODD = '#8d6a4b', AMBER = '#e58a3a'

// ---- ground: two low hills, trodden paths, the dock ----
export const HILLS = [] // the land itself carries the heights now, see terra.js
export const hillH = (x, z) => HILLS.reduce((h, [a, b, r, k]) => { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); return q < 1 ? h + k * (1 - q) ** 2 : h }, 0)
export const onHill = (x, z, m = 0) => HILLS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + m)
const PATHS = [[[0.5, 4.2], [1.5, 6], [1.2, 7.8], [0.2, 9.4], [0, 11.6]], [[3.55, -3.5], [3.7, -6.2], [4.5, -8.4], [5.2, -10.4]], [[-5.1, -3], [-3.6, -2.4]], [[-4, 2.7], [-5.8, 3.6]]]
const SEG = PATHS.flatMap(p => p.slice(1).map((q, i) => [...p[i], ...q]))
export const pathD = (x, z) => Math.min(...SEG.map(([a, b, c, d]) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); return Math.hypot(x - a - u * t, z - b - v * t) }))
const f3 = v => v.toFixed(2)
export const GROUND_FN = `uniform vec4 uPath[4]; float sg(vec2 p,vec2 a,vec2 b){vec2 u=b-a;return distance(p,a+u*clamp(dot(p-a,u)/dot(u,u),0.,1.));}
float pathD(vec2 p){float d=9.;${SEG.slice(0, -2).map(s => `d=min(d,sg(p,vec2(${f3(s[0])},${f3(s[1])}),vec2(${f3(s[2])},${f3(s[3])})));`).join('')}for(int i=0;i<4;i++)d=min(d,sg(p,uPath[i].xy,uPath[i].zw));return d;}
`
export const CLOUDSHADE = p => `(1.-.13*smoothstep(.5,.72,vn(${p}*.055+vec2(uT*.02,uT*.008)))*(1.-uNight))`
export const PATH_FRAG = `if(vFx.w>.12){ float w=vn(p*1.7)*.24+vn(p*5.)*.1; float k=smoothstep(.62,.42,pathD(p)+w-.17); vec3 s=vec3(.76,.6,.36)*(.93+.12*vn(p*4.)); diffuseColor.rgb=mix(diffuseColor.rgb,s,k*.92); diffuseColor.rgb*=${CLOUDSHADE('p')}; }`
export function hills(b, c) { // same colour and shader as the grass, flat at the rim so no seam shows
  for (const [x, z, r, h] of HILLS) { const g = new THREE.RingGeometry(0.01, r, 32, 9); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = (p.getX(i) ** 2 + p.getZ(i) ** 2) / (r * r); p.setY(i, h * Math.max(0, 1 - q) ** 2 + 0.004); const e = 0.05, H = (u, v) => { const k = (u * u + v * v) / (r * r); return k < 1 ? h * (1 - k) ** 2 : 0 }, a = p.getX(i), c2 = p.getZ(i), n = new THREE.Vector3(H(a - e, c2) - H(a + e, c2), 2 * e, H(a, c2 - e) - H(a, c2 + e)).normalize(); g.attributes.normal.setXYZ(i, n.x, n.y, n.z) } b.put(g, c, x, 0, z, { k: 1 }) }
}
export function blade(b, x, y, z, h, a, c, to, lean = 0.3) { // five triangles
  const w = 0.028 + h * 0.03, g = new THREE.BufferGeometry(), l = h * lean
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.8, h * 0.5, l * 0.3, w * 0.8, h * 0.5, l * 0.3, 0, h, l, -w, 0, 0, w, 0, 0, -w * 0.8, h * 0.5, l * 0.3, w * 0.8, h * 0.5, l * 0.3, 0, h, l], 3)); g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4, 6, 5, 8, 5, 7, 8, 8, 7, 9]); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(10).fill([0, 0.95, 0.3]).flat(), 3))
  b.put(g, c, x, y, z, { r: [0, a, 0], to, sway: 0.35 + h * 0.6 })
}
export function rock(b, x, y, z, r, seed, c, to) { // a soft ball with a few flat faces cut into it
  const g = ico(1, 4), p = g.attributes.position, R = rng(seed), v = new THREE.Vector3(), cut = []
  for (let i = 0; i < 11; i++) cut.push([new THREE.Vector3(R() * 2 - 1, R() * 1.5 - 0.35, R() * 2 - 1).normalize(), 0.7 + R() * 0.16])
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cut) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * 0.9) } p.setXYZ(i, v.x, v.y, v.z) }
  b.put(weld(g), c, x, y, z, { s: [r * 1.25, r * 0.88, r * 1.1], r: [0, seed, 0], to })
}
const LUMPS = [
  [[1.2, 0, 2.45, 0], [0.8, 0.8, 2.08, 0.32], [0.72, -0.8, 2.2, 0.35], [0.72, 0.1, 3.22, 0.05]],
  [[1.02, 0, 2.2, 0], [0.92, 0.1, 3, 0], [0.64, 0, 3.82, 0.05], [0.62, -0.72, 2.5, 0.35]],
  [[1.08, -0.62, 2.3, 0], [1, 0.72, 2.62, 0.1], [0.78, -0.05, 3.15, -0.1], [0.55, 0.2, 2.05, 0.75]],
]
export function tree(b, x, z, s, v, i, C, bloom) {
  const [lo, hi] = bloom ? C.bloom : v > 0.4 ? C.leaf1 : C.leaf2, L = LUMPS[i % 3]
  b.in(x, hillH(x, z), z, v * 6, s, () => {
    b.put(lathe([[0.44, -0.08], [0.29, 0.16], [0.21, 0.6], [0.19, 1.2], [0.25, 1.9]], 10), C.trunk[0], 0, 0, 0, { to: C.trunk[1] }); b.put(cap(0.08, 0.5, 2, 6), C.trunk[0], 0.28, 1.4, 0.05, { r: [0, 0, -0.8] })
    L.forEach(([r, X, Y, Z], j) => b.put(blob(r, j ? 3 : 4, 0.055, v * 9 + j, 3.4), lo, X, Y, Z, { to: hi, sway: 0.5, nc: [0, 2.4, 0] }))
    if (!bloom) for (const a of [0.5, 2.6, 4.4]) { const q = a - v * 6; b.put(sph(0.14, 9, 6), C.red, Math.cos(q) * 1.22, 2.2 + Math.sin(a * 3) * 0.25, Math.sin(q) * 1.22, { sway: 0.5 }) }
  })
}
export function flower(b, x, z, sz, v, F, leaf) { // round petals, cup and stem; no two exactly alike
  const y = hillH(x, z), h = 0.24 + sz * 0.16, c = F[(v * 4) | 0], q = 0.85 + sz * 0.4, sw = { sway: 0.6 }, n = v * 40 % 2 < 1 ? 5 : 6
  b.put(cyl(0.016, 0.022, h, 4, true), leaf, x, y + h / 2, z, sw); for (const s of [-1, 1]) blade(b, x, y, z, 0.15, x * 5 + s * 1.5, leaf, '#9ccb6c', 0.9)
  b.rot(x, y + h, z, [0.5, x * 0.4, 0], () => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; b.put(sph(0.072 * q, 8, 4), c, Math.cos(a) * 0.082 * q, 0.008, Math.sin(a) * 0.082 * q, { s: [1.05, 0.38, 0.92], r: [0, -a, 0.25], sway: 0.6 }) } b.put(sph(0.046 * q, 8, 5), (v * 4 | 0) === 2 ? '#fff6dd' : '#ffc53d', 0, 0.028, 0, sw) })
}
export function dock(b, C) {
  const X = 5.2, z0 = -9.95, n = 12, r = rng(6)
  for (let i = 0; i < n; i++) b.put(rbox(1.5 + r() * 0.08, 0.09, 0.4, 0.035, 1), vary(WOODL, r, 0.008, 0.05, 0.035), X + (r() - 0.5) * 0.05, 0.02, z0 - i * 0.43, { r: [0, (r() - 0.5) * 0.03, 0] })
  for (const s of [-1, 1]) { b.put(rbox(0.1, 0.12, n * 0.43, 0.03, 1), WOODD, X + s * 0.55, -0.08, z0 - n * 0.43 / 2 + 0.2); for (const k of [2, 6.6, 11.2]) { const z = z0 - k * 0.43; b.put(cap(0.095, 2.1, 3, 8), WOODD, X + s * 0.78, -0.75, z, { to: WOOD }); b.put(cyl(0.11, 0.11, 0.05, 10), PAPER, X + s * 0.78, 0.36, z) } }
  for (const s of [-1, 1]) for (const [a, c] of [[2, 6.6], [6.6, 11.2]]) { const za = z0 - a * 0.43, zc = z0 - c * 0.43; b.put(tube([[X + s * 0.78, 0.26, za], [X + s * 0.78, 0.08, (za + zc) / 2], [X + s * 0.78, 0.26, zc]], 0.022, 8, 5), PAPER2) }
  const zl = z0 - 11.2 * 0.43; b.put(cap(0.045, 1.5, 3, 8), INK, X + 0.78, 1, zl); b.put(tube([[X + 0.78, 1.7, zl], [X + 0.6, 1.92, zl], [X + 0.4, 1.8, zl]], 0.035, 8, 6), INK); b.put(torus(0.05, 0.017, 6, 6), C.red, X + 0.4, 1.72, zl); b.put(rbox(0.25, 0.28, 0.25, 0.09, 2), '#ffd9a0', X + 0.4, 1.52, zl, { glow: 1.05 }); b.put(lathe([[0.2, 0], [0.14, 0.09], [0, 0.14]], 14), INK, X + 0.4, 1.64, zl)
  return [X + 0.4, 1.5, zl]
}
export function boat(mat, C) {
  const b = new Bag(); b.put(lathe([[0, -0.36], [0.34, -0.33], [0.52, -0.1], [0.6, 0.14], [0.53, 0.15], [0.42, -0.08], [0.28, -0.2], [0, -0.22]], 26), C.top[0], 0, 0, 0, { to: C.top[1], s: [1, 1, 1.85] }); b.put(torus(0.57, 0.045, 6, 30), PAPER, 0, 0.15, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1.85, 1] })
  for (const z of [-0.35, 0.4]) b.put(rbox(0.92, 0.05, 0.24, 0.02, 1), WOODL, 0, 0.05, z); for (const s of [-1, 1]) { b.put(cap(0.022, 1.3, 2, 6), WOOD, s * 0.34, 0.2, 0.1, { r: [1.45, s * 0.2, 0] }); b.put(rbox(0.14, 0.03, 0.34, 0.012, 1), WOOD, s * 0.22, 0.14, -0.75, { r: [0.1, s * 0.2, 0] }) }
  const m = b.mesh(mat, null, false); m.position.set(6.75, P.SEA + 0.2, -13.1); m.rotation.y = 0.12; return m
}
export function beach(b, wet = () => false) { // shells, a starfish and driftwood on the sand
  const at = (a, d) => { const R = P.landR(a) + d; return [Math.cos(a) * R, Math.sin(a) * R] }
  for (const [a, k] of [[1.95, 0], [2.12, 1], [2.3, 0], [-0.28, 1], [-0.95, 0], [0.62, 1], [-1.9, 0]]) { const [x, z] = at(a, 1.15), y = -0.42; if (wet(x, z)) continue; k ? b.put(sph(0.13, 9, 5), '#f3c9b4', x, y, z, { s: [1, 0.45, 0.85], r: [0.2, a * 3, 0], to: '#fff1e4' }) : b.put(lathe([[0.1, 0], [0.09, 0.05], [0.055, 0.1], [0, 0.2]], 8), '#f0e2cc', x, y, z, { r: [1.1, a * 5, 0], to: '#fffaf0' }) }
  const [x, z] = at(2.2, 0.75); if (!wet(x - 0.6, z) && !wet(x, z) && !wet(x + 0.6, z)) { b.put(tube([[-0.7, 0, 0], [-0.1, 0.07, 0.08], [0.6, 0.02, -0.05]], 0.1, 8, 7), '#b9a68c', x, -0.32, z, { r: [0, 0.5, 0] }); b.put(cap(0.045, 0.3, 2, 6), '#b9a68c', x + 0.15, -0.16, z, { r: [0.3, 0, -0.8] }) }
}
export function clouds(scene) {
  const b = new Bag(), r = rng(12)
  for (const [yaw, y, s] of [[0.78, 14, 1], [0.42, 22, 1.25], [0.08, 11, 0.9], [-0.3, 19, 1.2], [1.25, 20, 1.3], [-0.9, 15, 1.1], [2.4, 18, 1.4], [3.7, 16, 1.3]]) b.in(-Math.sin(yaw) * 150, y, -Math.cos(yaw) * 150, yaw, s, () => { for (const [x, Y, R] of [[0, 0, 5], [5.5, -0.8, 4], [-5.6, -1, 3.8], [2.2, 2.4, 3.6], [-10, -2, 2.4], [10, -1.9, 2.5]]) b.put(blob(R * (0.9 + r() * 0.2), 2, 0.04, r() * 9), '#d3e4ee', x, Y, 0, { to: '#ffffff', s: [1.15, 0.62, 0.6] }) })
  const g = b.geo(), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.userData.keep = true; scene.add(m); return m
}

// ---- people ----
const F1 = (a, x, y) => smooth(x, y, a)
const EDGE = { // lower edge of the hair by angle from the face: 0 = top of the head, pi / 2 = eye height
  short: a => { const s = Math.abs(a); return (1.02 + 0.14 * Math.sin(a * 1.7 + 0.5)) * (1 - F1(s, 0.66, 1)) + 1.5 * F1(s, 0.66, 1) + 0.5 * F1(s, 1.75, 2.3) },
  bob: a => { const s = Math.abs(a); return 1.06 + 0.03 * Math.cos(a * 3) + 1.13 * F1(s, 0.62, 0.86) },
  tail: a => { const s = Math.abs(a); return 1.2 - 0.46 * Math.exp(-((a - 0.28) ** 2) * 9) + 0.36 * F1(s, 0.7, 1.05) + 0.4 * F1(s, 1.7, 2.4) },
}
function shell(edge, ridge, amp) { // one solid piece of hair with a rolled lower edge
  const I = 44, J = 9, R = 0.366, pos = [], idx = []
  for (let j = 0; j <= J + 2; j++) for (let i = 0; i <= I; i++) { const a = (i / I - 0.5) * 6.28319, q = Math.min(1, j / J), th = edge(a) * (j > J ? (j === J + 1 ? 1.015 : 0.97) : q), R2 = (j > J ? (j === J + 1 ? 0.345 : 0.31) : R) * (1 + amp * Math.cos(a * ridge) * smooth(0.25, 1, q)); pos.push(Math.sin(th) * Math.sin(a) * R2, Math.cos(th) * R2, Math.sin(th) * Math.cos(a) * R2); if (i && j) { const n = I + 1, d = j * n + i, c = d - 1, b = d - n, e = b - 1; idx.push(e, c, b, b, c, d) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
export function hair(b, o) {
  const [c, hi] = o.hc, H = { s: [1.07, 1, 1.04], to: hi }
  if (o.hair === 'curly') { const r = rng(5); for (let i = 0; i < 46; i++) { const y = 1 - (i + 0.5) / 46 * 1.5, a = i * 2.39996, q = Math.sqrt(1 - y * y), fr = Math.cos(a); if (fr > 0.35 && y < 0.42) continue; b.put(sph(0.105 + r() * 0.03, 7, 5), c, Math.sin(a) * q * 0.335, 0.27 + y * 0.32, fr * q * 0.32 - 0.02, { to: hi }) } b.put(shell(EDGE.short, 1, 0), c, 0, 0.255, -0.03, { s: [1, 0.96, 0.98] }); return }
  b.put(shell(EDGE[o.hair], o.hair === 'bob' ? 16 : 11, o.hair === 'bob' ? 0.012 : 0.024), c, 0, 0.262, -0.012, H)
  if (o.hair === 'short') b.put(tube([[0, 0.6, -0.03], [0.02, 0.68, -0.02], [0.08, 0.71, 0.01]], 0.022, 6, 6), c)
  if (o.hair === 'tail') { b.put(torus(0.055, 0.028, 7, 12), o.top[0], 0, 0.42, -0.37, { r: [0.5, 0, 0] }); b.put(lathe([[0.03, -0.42], [0.1, -0.3], [0.13, -0.12], [0.06, 0.02]], 12), hi, 0, 0.41, -0.43, { to: c, r: [0.28, 0, 0] }) }
}
export const LOOKS = C => [
  { skin: ['#f9cfae', '#fddcbf'], hair: 'short', hc: ['#64402f', '#8d5f45'], top: C.top, low: 'pants', bc: '#5b5750', shoe: '#8d6a4b', bag: 1 },
  { skin: ['#a86f4c', '#bd8460'], hair: 'curly', hc: ['#2d2222', '#4a3733'], top: ['#e9b44c', '#f2ca74'], low: 'overall', bc: '#4d6a8c', shoe: '#f4efe2' },
  { skin: ['#f3c39c', '#f9d3b1'], hair: 'bob', hc: ['#2f2b33', '#524b59'], top: ['#f1ebdf', '#fffaf0'], low: 'skirt', bc: '#b9634c', shoe: '#5a4238' },
  { skin: ['#d79a6e', '#e6ae84'], hair: 'tail', hc: ['#a8562f', '#cf7d4a'], top: ['#6f8f68', '#8dab82'], low: 'pants', bc: '#e2d5bd', shoe: '#6b4a38' },
]
export function person(mat, o) {
  const [SK, SK2] = o.skin, arm = b => { b.put(cap(0.066, 0.19, 3, 9), o.top[0], 0, -0.12, 0, { to: o.top[1] }); b.put(torus(0.06, 0.018, 6, 12), o.top[1], 0, -0.225, 0, { r: [Math.PI / 2, 0, 0] }); b.put(sph(0.073, 10, 8), SK, 0, -0.285, 0); b.put(sph(0.03, 7, 5), SK, 0, -0.262, 0.06) }
  const bare = o.low === 'skirt', leg = b => { b.put(cap(0.084, 0.12, 3, 9), bare ? SK : o.bc, 0, -0.1, 0); if (bare) b.put(cyl(0.082, 0.078, 0.07, 10), PAPER, 0, -0.17, 0); b.put(sph(0.115, 12, 8), o.shoe, 0, -0.255, 0.035, { s: [0.95, 0.7, 1.35] }); b.put(sph(0.115, 12, 6), PAPER2, 0, -0.298, 0.035, { s: [0.99, 0.4, 1.39] }) }
  const f = figure(mat, {
    hip: [0, 0.33, 0, () => { }],
    body: [0, 0, 0, b => {
      b.put(lathe([[0.03, -0.06], [0.2, -0.04], [0.245, 0.06], [0.225, 0.22], [0.15, 0.38], [0.09, 0.44]], 20), o.top[0], 0, 0, 0, { to: o.top[1] }); b.put(torus(0.112, 0.042, 7, 18), o.low === 'pants' ? o.top[1] : o.top[0], 0, 0.4, 0, { r: [Math.PI / 2, 0, 0] })
      if (o.low === 'pants') { b.put(torus(0.214, 0.026, 7, 22), o.top[1], 0, -0.02, 0, { r: [Math.PI / 2, 0, 0] }); for (const y of [0.1, 0.2]) b.put(sph(0.021, 7, 5), PAPER, 0, y, y === 0.1 ? 0.245 : 0.228) }
      if (o.low === 'skirt') { b.put(lathe([[0.33, -0.13], [0.335, -0.1], [0.27, 0.02], [0.235, 0.09]], 24), o.bc, 0, 0, 0); b.put(torus(0.236, 0.02, 6, 22), '#8f4a38', 0, 0.09, 0, { r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) b.put(sph(0.045, 8, 6), '#b9634c', s * 0.05, 0.37, 0.125, { s: [1.2, 0.75, 0.6], r: [0, 0, s * 0.4] }) }
      if (o.low === 'overall') { b.put(lathe([[0.03, -0.07], [0.212, -0.05], [0.257, 0.06], [0.246, 0.13]], 20), o.bc, 0, 0, 0); b.put(plate(0.24, 0.2, 0.05, 0.05, 0.02), o.bc, 0, 0.2, 0.215, { r: [-0.2, 0, 0] }); b.put(plate(0.12, 0.08, 0.02, 0.02, 0.006), '#6483a5', 0, 0.18, 0.247, { r: [-0.15, 0, 0] }); for (const s of [-1, 1]) { b.put(tube([[s * 0.09, 0.28, 0.2], [s * 0.12, 0.38, 0.07], [s * 0.1, 0.33, -0.12], [s * 0.05, 0.14, -0.235]], 0.02, 8, 5), o.bc); b.put(sph(0.02, 7, 5), '#ffd873', s * 0.09, 0.27, 0.222) } }
      if (o.bag) { b.put(rbox(0.32, 0.34, 0.17, 0.08, 3), WOODL, 0, 0.2, -0.26); b.put(rbox(0.28, 0.12, 0.18, 0.055, 2), WOOD, 0, 0.32, -0.265); b.put(rbox(0.2, 0.13, 0.08, 0.035, 2), '#ecd2a8', 0, 0.12, -0.35); for (const x of [-0.13, 0.13]) b.put(tube([[x, 0.38, -0.12], [x * 1.1, 0.37, 0.08], [x * 1.15, 0.22, 0.2], [x * 1.2, 0.08, 0.12]], 0.02, 8, 5), WOOD) }
    }, 'hip'],
    head: [0, 0.46, 0, b => {
      b.put(sph(0.33, 24, 18), SK, 0, 0.25, 0, { s: [1.06, 0.95, 1], to: SK2 }); b.put(sph(0.021, 8, 6), new THREE.Color(SK).multiplyScalar(0.86), 0, 0.195, 0.331, { s: [1, 0.8, 0.7] })
      for (const x of [-1, 1]) { b.put(sph(0.062, 9, 7), SK, x * 0.345, 0.2, 0, { s: [0.6, 1, 0.9] }); b.put(sph(0.052, 10, 7), new THREE.Color(SK).lerp(col('#f0604f'), 0.42), x * 0.212, 0.152, 0.262, { s: [1.1, 0.66, 0.3], r: [0, x * 0.65, 0] }); b.put(cap(0.0085, 0.05, 2, 5), o.hc[0], x * 0.125, 0.33, 0.309, { r: [0, 0, Math.PI / 2 - x * 0.12] }) }
      hair(b, o)
    }, 'body'],
    eye: [0, 0.232, 0, b => { for (const x of [-1, 1]) { b.put(sph(0.045, 12, 10), '#33262a', x * 0.125, 0, 0.311, { s: [0.86, 1.4, 0.45] }); b.put(sph(0.016, 7, 5), '#ffffff', x * 0.125 + 0.013, 0.027, 0.331); b.put(sph(0.009, 6, 4), '#d9c9c4', x * 0.125 - 0.012, -0.026, 0.33) } }, 'head'],
    lid: [0, 0.225, 0, b => { for (const x of [-1, 1]) b.put(torus(0.042, 0.0105, 6, 10, Math.PI), '#33262a', x * 0.125, -0.01, 0.318, { r: [0, x * 0.35, 0] }) }, 'head'],
    smile: [0, 0.14, 0, b => b.put(torus(0.036, 0.0085, 6, 12, Math.PI), '#8f4038', 0, 0.012, 0.32, { r: [0.1, 0, Math.PI] }), 'head'],
    laugh: [0, 0.14, 0, b => { b.put(sph(0.05, 12, 8), '#8a3a36', 0, 0, 0.3, { s: [1, 0.85, 0.5] }); b.put(sph(0.032, 9, 6), '#ee8a80', 0, -0.018, 0.313, { s: [1, 0.6, 0.5] }) }, 'head'],
    a1: [-0.2, 0.33, 0, arm, 'body'], a2: [0.2, 0.33, 0, arm, 'body'], l1: [-0.1, 0, 0, leg, 'hip'], l2: [0.1, 0, 0, leg, 'hip'],
  }), p = f.p, ph0 = o.ph || 0
  f.face = (t, joy) => { const q = (t + ph0 * 1.7) % 3.9, bl = q < 0.14 ? 0.1 : 1, g = joy > 0.5; p.eye.scale.set(1, g ? 0.001 : bl, 1); p.lid.scale.setScalar(g ? 1 : 0.001); p.laugh.scale.setScalar(g ? 1 : 0.001); p.smile.scale.setScalar(g ? 0.001 : 1) }
  f.pose = (ph, a, t) => {
    t += ph0; const s = Math.sin(ph), i = 1 - a, w = Math.max(0, Math.sin((t % 7) / 7 * 6.283) - 0.75) * 4 * i
    p.l1.rotation.x = s * 0.95 * a; p.l2.rotation.x = -s * 0.95 * a; p.a1.rotation.set(-s * 0.9 * a, 0, -0.3 - Math.sin(t * 2) * 0.03); p.a2.rotation.set(s * 0.9 * a, 0, 0.3 + Math.sin(t * 2) * 0.03 + Math.min(1, w * 1.6) * (2.1 + Math.sin(t * 11) * 0.25))
    p.hip.position.y = 0.33 + Math.abs(Math.cos(ph)) * 0.05 * a; p.body.rotation.z = s * 0.06 * a; p.body.rotation.x = 0.07 * a; const br = Math.sin(t * 2) * 0.012 * i; p.body.scale.set(1 - br, 1 + br, 1 - br)
    p.head.rotation.set(0.02 + Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.55) * 0.2 * i, Math.sin(t * 0.7) * 0.05 * i - w * 0.1); f.face(t, w)
  }
  f.sit = t => { t += ph0; p.l1.rotation.set(-1.2 + Math.sin(t * 2.1) * 0.16, 0, -0.06); p.l2.rotation.set(-1.2 - Math.sin(t * 2.1) * 0.16, 0, 0.06); p.a1.rotation.set(-0.35, 0, -0.42); p.a2.rotation.set(-0.35, 0, 0.42); p.body.rotation.x = -0.05; p.head.rotation.set(0.04, Math.sin(t * 0.5) * 0.35, Math.sin(t * 1.05) * 0.07); f.face(t, Math.sin(t * 0.45) - 0.35) }
  return f
}

// ---- houses: 0 cottage, 1 two floors, 2 round. All use the same door, windows and roof colour ----
export const HOUSES = [['오두막', 0.33, 4.95, 4.9], ['이층집', 0.42, 4.15, 4.65], ['둥근집', 0.36, 4.6, 5.15]]
export function win(B, x, y, z, s, C, box) {
  const b = thin(B)()
  b.in(x, y, z, 0, s, () => {
    b.put(frame(1.06, 1.06, 0.25, 0.12, 0.16, 0.035, 2), INK, 0, 0, 0.08); b.put(plate(0.86, 0.86, 0.15, 0.06), AMBER, 0, 0, 0.05, { glow: 1.05, k: 1 }); b.put(rbox(0.055, 0.86, 0.05, 0.02, 1), INK, 0, 0, 0.11); b.put(rbox(0.86, 0.055, 0.05, 0.02, 1), INK, 0, 0, 0.11)
    if (box) { b.put(rbox(1, 0.2, 0.3, 0.08, 2), WOOD, 0, -0.68, 0.2); for (let i = 0; i < 7; i++) b.put(blob(0.11, 1, 0.1, i), C.leaf1[i % 2], -0.39 + i * 0.13, -0.54, 0.2 + (i % 2) * 0.05); for (let i = 0; i < 4; i++) b.put(sph(0.06, 7, 5), i % 2 ? PAPER : C.top[1], -0.32 + i * 0.21, -0.45, 0.27) }
  })
}
function door(b, z, C, roof) {
  b.put(plate(1.2, 1.86, 0.3, 0.16, 0.05), INK, 0, 1.2, z + 0.05); b.put(plate(0.96, 1.66, 0.2, 0.16, 0.05), WOODL, 0, 1.17, z + 0.12, { to: '#e6c79e' }); for (const x of [-0.2, 0.2]) b.put(rbox(0.018, 0.86, 0.012, 0.005, 1), WOOD, x, 0.86, z + 0.202); b.put(frame(0.52, 0.52, 0.13, 0.07, 0.08, 0.02, 2), INK, 0, 1.6, z + 0.2); b.put(plate(0.42, 0.42, 0.08, 0.05), AMBER, 0, 1.6, z + 0.19, { glow: 1, k: 1 }); b.put(sph(0.065, 12, 8), C.red, 0.33, 1.05, z + 0.24)
  b.put(rbox(1.7, 0.26, 0.8, 0.12, 3), PAPER2, 0, 0.1, z + 0.42); b.put(rbox(1.15, 0.05, 0.5, 0.024, 1), C.roof, 0, 0.25, z + 0.42)
  // little porch roof on two brackets
  const r = rng(9); if (!roof) b.rot(0, 2.52, z + 0.02, [0.42, 0, 0], () => { b.put(rbox(1.72, 0.09, 0.84, 0.04, 1), WOOD, 0, 0, 0.36); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) b.put(rbox(0.36, 0.09, 0.46, 0.038, 1), vary(C.roof, r, 0.012, 0.02, 0.035), -0.7 + i * 0.35, 0.08 - j * 0.015, 0.2 + j * 0.36, { r: [0.1, 0, 0] }) })
  if (!roof) for (const s of [-1, 1]) b.put(cap(0.035, 0.6, 2, 6), WOODD, s * 0.74, 2.15, z + 0.27, { r: [0.78, 0, 0] })
  b.put(cap(0.02, 0.1, 2, 5), INK, 0.86, 2.02, z + 0.12, { r: [Math.PI / 2, 0, 0] }); b.put(rbox(0.17, 0.2, 0.17, 0.06, 2), '#ffd9a0', 0.86, 1.86, z + 0.2, { glow: 1.1 }); b.put(lathe([[0.13, 0], [0.09, 0.06], [0, 0.1]], 10), INK, 0.86, 1.95, z + 0.2)
}
// pieces lying on something that already casts the shadow go to a second mesh without a shadow pass
const thin = b => () => { if (!b.thin) return b; b.thin.m = b.m.clone(); return b.thin }
function gable(b, W, D, H, R, C) {
  const T = thin(b), f = D / 2, an = Math.atan2(R, W / 2), len = (W / 2 + 0.5) / Math.cos(an), r = rng(4), nr = Math.round(len / 0.55), nc = Math.round((D + 0.7) / 0.505)
  b.put(prism(W - 0.12, R, D - 0.16, 0.1), C.wall, 0, H, 0, { to: PAPER })
  for (const s of [-1, 1]) b.rot(0, H + R + 0.1, 0, [0, s > 0 ? 0 : Math.PI, -an], () => { b.put(rbox(len, 0.2, D + 0.7, 0.1, 2), new THREE.Color(C.roof).multiplyScalar(0.45), len / 2 - 0.05, -0.02, 0); for (let i = 0; i < nr; i++) for (let k = 0; k < nc; k++) T().put(rbox(0.62, 0.1, 0.47, 0.042, 1), vary(C.roof, r, 0.014, 0.025, 0.04), 0.42 + i * (len - 0.62) / (nr - 1), 0.12, (k - (nc - 1) / 2 + (i % 2 ? 0.25 : -0.25)) * 0.5, { r: [0, 0, 0.13] }) })
  b.put(cap(0.17, D + 0.46, 4, 10), PAPER2, 0, H + R + 0.2, 0, { r: [Math.PI / 2, 0, 0] })
  for (const s of [-1, 1]) b.rot(0, H + R + 0.08, f + 0.37, [0, 0, -s * an], () => b.put(rbox(len, 0.24, 0.13, 0.06, 2), PAPER, s * (len / 2 - 0.05), -0.03, 0))
}
const chimney = (b, x, y, z) => { b.put(rbox(0.66, 1.7, 0.66, 0.14, 3), PAPER2, x, y, z); for (const [u, v] of [[-0.12, 0.1], [0.14, 0.4], [-0.05, 0.62]]) b.put(rbox(0.24, 0.11, 0.05, 0.02, 1), '#cdbfa8', x + u, y + v, z + 0.325); b.put(rbox(0.84, 0.2, 0.84, 0.09, 2), INK2, x, y + 0.85, z) }
const beam = (b, x, y, z, w, h, d = 0.14, r) => b.put(rbox(w, h, d, 0.045, 2), WOOD, x, y, z, r ? { r: [0, 0, r] } : {})
function ivy(B, x, y0, y1, z, dx, C) { const r = rng(21), b = thin(B)(); for (let i = 0; i < 64; i++) { const f = i / 64, y = y0 + (y1 - y0) * f, w = 0.12 + 0.3 * Math.sin(f * 2.4 + 0.4); b.put(sph(0.115, 6, 4), vary(C.leaf2[r() < 0.5 ? 0 : 1], r, 0.015, 0.06, 0.05), x + dx * (r() - 0.25) * w * 2.4, y + (r() - 0.5) * 0.12, z + 0.03 + r() * 0.05, { s: [1, 1.1, 0.42], r: [0, 0, r() * 3], sway: 0.12 }) } }
export function house(b, C, kind) { // returns where the smoke starts, in the house's own axes
  const keep = b.ao; b.ao = 0.1; let top
  b.in(0, 0, 0, 0, 1, () => {
    if (kind === 2) {
      b.put(lathe([[2.32, 0], [2.36, 0.14], [2.28, 0.34], [2.14, 0.38]], 40), PAPER3, 0, 0, 0); b.put(lathe([[2.12, 0.3], [2.17, 1.2], [2.1, 2.3], [2, 3]], 40), C.wall, 0, 0, 0, { to: PAPER })
      const r = rng(3), n = 8; for (let i = 0; i < n; i++) { const q = i / n, R0 = 2.72 * Math.pow(1 - q, 0.82) + 0.12, y = 2.62 + 2.6 * Math.pow(q, 0.92), m = Math.max(8, Math.round(R0 * 5) * 2), g = lathe([[R0 * 0.8, -0.03], [R0, 0], [R0 + 0.03, 0.07], [R0 * 0.62, 0.46]], m * 6); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getX(k), p.getZ(k)), rr = Math.hypot(p.getX(k), p.getZ(k)); p.setY(k, p.getY(k) - Math.sqrt(Math.abs(Math.cos(a * m / 2 + (i % 2) * Math.PI / 2))) * 0.13 * smooth(R0 * 0.7, R0, rr)) } b.put(weld(g), vary(C.roof, r, 0.01, 0.03, 0.05), 0, y, 0) }
      b.put(lathe([[0.45, 5.3], [0.41, 5.37], [0.22, 5.56], [0.07, 5.76], [0, 5.78]], 20), C.roof, 0, 0, 0); b.put(sph(0.15, 12, 8), PAPER, 0, 5.84, 0); b.put(sph(0.07, 10, 6), C.red, 0, 6.02, 0)
      door(b, 2.12, C, true); for (const a of [-0.78, 0.78]) b.in(0, 0, 0, a, 1, () => win(b, 0, 1.5, 2.1, 0.92, C, true)); for (const a of [-1.9, 1.9]) b.in(0, 0, 0, a, 1, () => win(b, 0, 1.5, 2.1, 0.8, C, false))
      b.in(0, 0, 0, 1.32, 1, () => ivy(b, 0, 0.4, 2.3, 2.15, 0.5, C)); chimney(b, 1.25, 3.95, -0.7); top = [1.25, 5.05, -0.7]; return
    }
    const [W, D, H, R] = kind === 1 ? [3.8, 3.6, 4.05, 1.55] : [4.6, 3.9, 2.35, 1.95], f = D / 2
    b.put(rbox(W + 0.3, 0.5, D + 0.3, 0.2, 3), PAPER3, 0, 0.12, 0); b.put(rbox(W, H + 0.3, D, 0.2, 3), C.wall, 0, H / 2 + 0.1, 0, { to: PAPER }); gable(b, W, D, H, R, C)
    for (const s of [-1, 1]) { beam(b, s * (W / 2 - 0.07), H / 2 + 0.2, f + 0.01, 0.2, H - 0.05); beam(b, s * (W / 2 - 0.07), H / 2 + 0.2, -f - 0.01, 0.2, H - 0.05) } beam(b, 0, H + 0.1, f + 0.02, W + 0.06, 0.2, 0.18); door(b, f, C)
    // the sides and the back show once the house can be turned
    for (const [r, n, w] of [[-Math.PI / 2, W, D], [Math.PI / 2, W, D], [Math.PI, D, W]]) b.in(0, 0, 0, r, 1, () => { beam(b, 0, H + (r === Math.PI ? 0.1 : 0), n / 2 + 0.02, w + 0.06, 0.2, 0.16); for (const x of [-0.95, 0.95]) win(b, x * w / 4, 1.5, n / 2, 0.8, C, r !== Math.PI); if (kind === 1) { beam(b, 0, 2.72, n / 2 + 0.01, w, 0.16); for (const x of [-0.95, 0.95]) win(b, x * w / 4, 3.4, n / 2, 0.72, C, false) } })
    if (kind === 1) {
      beam(b, 0, 2.72, f + 0.01, W, 0.16); for (const x of [-1.2, 1.2]) { win(b, x * 0.98, 1.5, f, 0.74, C, false); win(b, x * 0.82, 3.5, f, 0.8, C, true) } win(b, 0, H + 0.68, f - 0.02, 0.46, C); ivy(b, -1.86, 0.4, 3.9, f + 0.06, 0.2, C); chimney(b, 1.05, H + 1.45, -0.7); top = [1.05, H + 2.5, -0.7]
    } else {
      for (const x of [-1.45, 1.45]) win(b, x, 1.46, f, 1, C, true); win(b, 0, H + 0.74, f - 0.02, 0.6, C); for (const s of [-1, 1]) beam(b, s * 0.86, H + 0.52, f - 0.03, 0.13, 0.95, 0.1, s * 0.62)
      ivy(b, 2.12, 0.4, 2.5, f + 0.06, -0.55, C); chimney(b, 1.25, H + 1.75, -0.7); top = [1.25, H + 2.8, -0.7]
    }
  })
  b.ao = keep; return top
}

// ---- evening and motion ----
const MY = 0.12, ME = 0.075 // the moon hangs low so it shows from the usual camera heights
export const MOON = [-Math.sin(MY) * Math.cos(ME), Math.sin(ME), -Math.cos(MY) * Math.cos(ME)]
const v3 = a => `vec3(${a.map(v => v.toFixed(4)).join(',')})`
export const MOON_SKY = `{ float a=acos(clamp(dot(n,${v3(MOON)}),-1.,1.)); float k=smoothstep(.04,.038,a); vec3 q=n-${v3(MOON)}; float s=.93+.07*step(.012,distance(q.xy,vec2(.012,.008)))*step(.008,distance(q.xy,vec2(-.014,-.006))); c=mix(c,vec3(1.,.95,.82)*s,k*uNight); c+=vec3(.55,.5,.42)*exp(-a*13.)*.55*uNight*(1.-k); }`
export const SEA_EXTRA = L => `c*=${CLOUDSHADE('vW.xz')}; { vec2 d=normalize(vW.xz-cameraPosition.xz); float al=dot(d,normalize(vec2(${MOON[0].toFixed(3)},${MOON[2].toFixed(3)}))); float g=vn(vec2(vW.x*1.5+uT*.3,vW.z*3.6+uT*.9))*vn(vec2(vW.x*2.3-uT*.5,vW.z*5.1)); float far=smoothstep(75.,22.,distance(vW.xz,cameraPosition.xz)); c+=vec3(1.,.9,.72)*pow(smoothstep(.962,1.,al),2.)*mix(.22,smoothstep(.3,.55,g),far)*uNight*.62*smoothstep(1.,8.,sd);
  vec2 l=vW.xz-vec2(${L[0].toFixed(2)},${L[2].toFixed(2)}-uDock); float r=exp(-abs(l.x-l.y*.28)*1.5)*exp(-abs(l.y-1.)*.55); c+=vec3(1.,.55,.2)*r*uNight*(.5+smoothstep(.15,.45,g)*1.6); }`
export const POOL_EXTRA = `{ float g=.6+.8*vn(vW.xz*7.+uT*.8); for(int i=0;i<2;i++){ vec2 l=i==0?vec2(1.15,.75):vec2(-1.2,.45); vec2 q=vW.xz-l; c+=vec3(1.,.62,.25)*exp(-dot(q,q)*5.)*g*uNight*.8; } }`
export function fireflies(scene) {
  const n = 46, r = rng(31), p = [], a = []; while (p.length < n * 3) { const x = (r() - 0.5) * 25, z = (r() - 0.5) * 20; if (!P.free(x, z, 0.2)) continue; p.push(x, 0.35 + r() * 1.3 + hillH(x, z), z); a.push(r() * 6.28) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(a, 1)); const uH = { value: 600 }
  const m = new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uNight: U.uNight, uH }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float ph; varying float k; uniform float uT,uH; void main(){ vec3 p=position+vec3(sin(uT*.5+ph)*.7,sin(uT*.8+ph*2.)*.28,cos(uT*.43+ph*3.)*.7); k=pow(.5+.5*sin(uT*1.6+ph*5.),2.); vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=max(.24*uH/-q.z,3.); }', fragmentShader: 'varying float k; uniform float uNight; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.92,.42)*(pow(max(1.-d,0.),3.)+smoothstep(.24,.12,d))*k*uNight,1.); }' })
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; const V = new THREE.Vector2(); o.onBeforeRender = (R, s, cam) => { uH.value = R.getDrawingBufferSize(V).y * cam.projectionMatrix.elements[5] / 2 }; scene.add(o)
}
export function critters(scene, C) { // butterflies, falling petals and gulls: one mesh, moved in the vertex shader
  const pos = [], org = [], c = [], kp = [], r = rng(77)
  const add = (tris, o, color, k, ph) => { const q = col(color); for (const t of tris) { pos.push(...t); org.push(...o); c.push(q.r, q.g, q.b); kp.push(k, ph) } }
  const wing = s => [[.06, .13, .1, .155], [.1, .155, .15, .14], [.15, .14, .165, .09], [.165, .09, .13, .03], [.0, -.01, .11, -.02], [.11, -.02, .115, -.07], [.115, -.07, .075, -.115], [.075, -.115, .03, -.1]].map(([a, b, c, d], i) => [[0, 0, i < 4 ? 0.03 : 0], [s * a, 0, b], [s * c, 0, d]]).flat()
  ;[[-6, 2.6], [5.9, 1.2], [5.4, 7.4], [-5.2, 7.2], [9.4, 0.6], [-9.6, 2.6], [-7, 4.6]].forEach(([x, z], i) => add([...wing(1), ...wing(-1)], [x, 0.5, z], ['#ffffff', '#ffd45e', C.top[1], '#ffb3a1'][i % 4], 0, r() * 6.28))
  for (let i = 0; i < 26; i++) { const s = 0.075; add([[-s, 0, 0], [0, 0, s * 1.2], [s, 0, 0], [-s, 0, 0], [s, 0, 0], [0, 0, -s]], [-0.7 + (r() - 0.5) * 2.4, 3.7, -8.05 + (r() - 0.5) * 2.2], r() < 0.5 ? '#ffd9de' : '#f7b7c3', 1, r()) }
  const gull = s => [[0, 0, 0.2], [s * 0.5, 0, 0.2], [s * 0.5, 0, -0.12], [0, 0, 0.2], [s * 0.5, 0, -0.12], [0, 0, -0.16], [s * 0.5, 0, 0.2], [s * 0.85, 0, 0.08], [s * 0.5, 0, -0.12], [s * 0.85, 0, 0.08], [s * 1.12, 0, -0.16], [s * 0.5, 0, -0.12]], body = [[-0.09, 0.03, 0], [0, 0.05, 0.36], [0.09, 0.03, 0], [-0.09, 0.03, 0], [0.09, 0.03, 0], [0, 0.03, -0.38]]
  for (let i = 0; i < 4; i++) add([...gull(1), ...gull(-1), ...body], [2 + i * 1.5, 5.6 + i * 0.7, -12 - i], '#ffffff', 2, i * 0.55 + (i > 1 ? 2.4 : 0))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('org', new THREE.Float32BufferAttribute(org, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('kp', new THREE.Float32BufferAttribute(kp, 2))
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: U.uT, uNight: U.uNight, uPetal: U.uPetal }, vertexShader: `attribute vec3 org,color; attribute vec2 kp; varying vec3 vC; uniform float uT,uNight; uniform vec3 uPetal;
    vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
    vec3 bf(float t,float h){return vec3(sin(t*.5+h)*1.3+sin(t*1.3+h*2.)*.35,.35+.3*sin(t*1.7+h),cos(t*.43+h*1.7)*1.1);}
    void main(){ vec3 p=position,o; float h=kp.y; vC=color*mix(1.,.55,uNight);
      if(kp.x<.5){ float f=.15+1.15*abs(sin(uT*8.+h*3.)); p=vec3(p.x*cos(f),abs(p.x)*sin(f),p.z)*.8*(1.-uNight); vec3 a=bf(uT,h),b=bf(uT+.05,h); o=org+a; p=ry(p,atan(b.x-a.x,b.z-a.z)); }
      else if(kp.x<1.5){ float f=fract(uT*.075+h); float a=uT*2.+h*30.; p=ry(vec3(p.x,p.x*sin(a)*.8+p.z*cos(a*.7),p.z),a*.6)*smoothstep(0.,.06,f)*smoothstep(1.,.93,f); o=org+uPetal+vec3(f*4.6+sin(uT*.9+h*20.)*.5,-f*3.62,f*3.4+cos(uT*.8+h*17.)*.5); }
      else { float a=uT*.16+h; float f=sin(uT*3.2+h*9.)*(.35+.25*sin(uT*.6+h)); p.y+=abs(p.x)*f; p.x*=cos(f*.6); p=ry(p,a)*(1.-smoothstep(.5,.9,uNight)); o=vec3(sin(a)*0.,0.,0.)+vec3(cos(a)*-14.,org.y+sin(uT*.4+h)*.6,sin(a)*14.)+vec3(org.x,1.5,-24.); }
      gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.); }`, fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);\n#include <colorspace_fragment>\n}' })
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; scene.add(M)
}
