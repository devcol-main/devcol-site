// Shape helpers for the World person (person.js). Everything is collected in a Bag and becomes one vertex-coloured geometry.
// Segment counts pass through N(), so the same drawing code gives a close-up, an everyday and a far version (see DETAIL).
import * as THREE from '../../vendor/three.module.min.js'
export { THREE }
export const PI = Math.PI
let D = 1
export const detail = v => { D = v }
export const fine = () => D > 0.6 // worth drawing knit ribs, pleats and other small things
export const N = (n, min) => Math.max(D < 0.3 ? Math.max(3, Math.ceil(min * 0.6)) : min, Math.round(n * D)) // min keeps the everyday version round
export const col = c => c.isColor ? c : new THREE.Color(c)
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
export const two = fn => { for (const x of [-1, 1]) fn(x) }, mix = (a, b, t) => col(a).clone().lerp(col(b), t), dim = (c, k) => col(c).clone().multiplyScalar(k)
export const g4 = (x, s) => Math.exp(-(x * x) / (s * s))

// ---- plain shapes ----
export const cyl = (a, b, h, s = 12, open) => new THREE.CylinderGeometry(a, b, h, N(s, 6), 1, !!open)
export const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, N(s, 5))
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, N(a, 5), N(b, 4))
export const cap = (r, l, a = 4, b = 10) => new THREE.CapsuleGeometry(r, l, N(a, 2), N(b, 5))
export const torus = (r, t, a = 8, b = 24, arc = PI * 2) => new THREE.TorusGeometry(r, t, N(a, 4), N(b, 9), arc)
export const tube = (pts, r, n = 14, s = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), N(n, 8), r, N(s, 4))
export function rbox(w, h, d, r, s = 2) { // rounded box; s = 1 is a plain chamfer (108 triangles)
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)
  if (!fine()) s = 1
  const n = 2 * s + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3(), e = 0.5 / n
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const a = Math.sign(v.x), b = Math.sign(v.y), c = Math.sign(v.z)
    v.set(v.x - a * e, v.y - b * e, v.z - c * e).normalize()
    p.setXYZ(i, a * (w / 2 - r) + v.x * r, b * (h / 2 - r) + v.y * r, c * (d / 2 - r) + v.z * r); q.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}
export function lathe(pts, seg = 20, curve = true) { // [[radius, y], ...] from bottom to top
  let v = pts.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]))
  if (curve) v = new THREE.SplineCurve(v).getPoints((pts.length - 1) * (fine() ? 3 : 1)).map(p => (p.x = Math.max(p.x, 0.0001), p))
  return new THREE.LatheGeometry(v, N(seg, 12))
}
export function weld(g) { // shared vertices, smooth normals
  const p = g.attributes.position, map = new Map(), pos = [], idx = [], ix = g.index
  for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) { const j = ix ? ix.getX(i) : i, f = v => +v.toFixed(3) || 0, k = f(p.getX(j)) + ',' + f(p.getY(j)) + ',' + f(p.getZ(j)); let a = map.get(k); if (a === undefined) { a = pos.length / 3; map.set(k, a); pos.push(p.getX(j), p.getY(j), p.getZ(j)) } idx.push(a) }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o
}
export function blob(r, d = 4, amp = 0.08, seed = 1, freq = 3) { // a soft lumpy ball
  const g = new THREE.IcosahedronGeometry(1, fine() ? d : 1), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * freq + seed * 1.7) * Math.sin(y * freq * 1.1 + seed * 2.3) + Math.sin(z * freq * 0.9 + seed) * Math.cos(x * freq * 0.8 - seed), k = r * (1 + amp * n); p.setXYZ(i, x * k, y * k, z * k) }
  return weld(g)
}
export function extrude(shape, d, bevel = 0, seg = 2, cs = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(d - bevel * 2, 0.001), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: cs })
  g.translate(0, 0, -(d - bevel * 2) / 2); return g
}
export function rrect(w, h, r, S = THREE.Shape, n = 7) { // built from points: no doubled corner points, which would fold the bevel
  const s = new S(), x = w / 2 - r, y = h / 2 - r, p = []
  ;[[x, -y, -1], [x, y, 0], [-x, y, 1], [-x, -y, 2]].forEach(([a, b, q]) => { for (let i = 0; i <= n; i++) { const t = (q + i / n) * Math.PI / 2; p.push(new THREE.Vector2(a + Math.cos(t) * r, b + Math.sin(t) * r)) } })
  s.setFromPoints(p); return s
}
export function frame(w, h, r, t, d, bevel = 0.03, seg = 3) { const s = rrect(w, h, r); s.holes.push(rrect(w - t * 2, h - t * 2, Math.max(r - t, 0.012), THREE.Path)); return extrude(s, d, bevel, seg, 8) }

// ---- Bag ----
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _e = new THREE.Euler()
export class Bag {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; this.idx = []; this.m = new THREE.Matrix4(); this.n = 0 }
  in(x, y, z, ry, s, fn) { const keep = this.m.clone(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_v.set(0, 1, 0), ry || 0), new THREE.Vector3(s || 1, s || 1, s || 1))); fn(this); this.m = keep; return this }
  rot(x, y, z, r, fn) { const keep = this.m.clone(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(r[0], r[1], r[2])), new THREE.Vector3(1, 1, 1))); fn(this); this.m = keep; return this }
  // o: r rotation, s scale, to: colour at the top (gradient), glow, gloss, k: surface (1 knit, .6 woven cloth, .3 hair, 0 smooth)
  put(g, c, x = 0, y = 0, z = 0, o = {}) {
    const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s, r = o.r || [0, 0, 0]
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(...s)).premultiply(this.m)
    const nm = new THREE.Matrix3().getNormalMatrix(m), p = g.attributes.position, q = g.attributes.normal, a = col(c), b = o.to ? col(o.to) : null
    let y0 = 0, y1 = 1
    if (b) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y }
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i); _c.copy(a); if (b) _c.lerp(b, (_v.y - y0) / (y1 - y0 || 1))
      _v.applyMatrix4(m); _n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize()
      this.pos.push(_v.x, _v.y, _v.z); this.nor.push(_n.x, _n.y, _n.z); this.col.push(_c.r, _c.g, _c.b); this.fx.push(o.glow || 0, o.gloss || 0, o.k || 0)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(this.n + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(this.n + i)
    this.n += p.count; return this
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(this.fx, 3)); g.setIndex(this.idx); return g }
}

// ---- shapes made here ----
export function mesh(pos, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g }
export function rev(r, y0, y1, n, k) { // closed solid of revolution, r(y, angle from the front)
  n = N(n, n > 3 ? 3 : n); k = N(k, 10)
  const pos = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i < k; i++) { const y = y0 + (y1 - y0) * j / n, a = i / k * 2 * PI, q = r(y, a); pos.push(Math.sin(a) * q, y, Math.cos(a) * q) }
  for (let j = 0; j < n; j++) for (let i = 0; i < k; i++) { const a = j * k + i, b = j * k + (i + 1) % k; idx.push(a, b, b + k, a, b + k, a + k) }
  const c = pos.length / 3; pos.push(0, y0, 0, 0, y1, 0); for (let i = 0; i < k; i++) { const m = (i + 1) % k; idx.push(c, m, i, c + 1, n * k + i, n * k + m) } return mesh(pos, idx)
}
export const spline = pts => y => { // radius through [[r, y], ...], bottom to top
  let i = 0; while (i < pts.length - 2 && y > pts[i + 1][1]) i++; const [r0, a] = pts[Math.max(0, i - 1)], [r1, b] = pts[i], [r2, c] = pts[i + 1], [r3, d] = pts[Math.min(pts.length - 1, i + 2)], h = c - b, t = Math.min(1, Math.max(0, (y - b) / h)), m1 = (r2 - r0) / (c - a || 1) * h, m2 = (r3 - r1) / (d - b || 1) * h, u = t * t, w = u * t
  return (2 * w - 3 * u + 1) * r1 + (w - 2 * u + t) * m1 + (3 * u - 2 * w) * r2 + (w - u) * m2
}
// Solid around 0 from a distance function: each ray finds its own surface, so joined shapes melt together like clay.
export function clay(f, max, I = 20, J = 14) {
  I = N(I, 7); J = N(J, 6)
  const pos = [], idx = [], d = new THREE.Vector3(), p = new THREE.Vector3()
  for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const a = i / I * 2 * PI, q = j / J * PI; d.set(Math.sin(q) * Math.sin(a), Math.cos(q), Math.sin(q) * Math.cos(a)); let lo = 0, hi = max; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; f(p.copy(d).multiplyScalar(m)) < 0 ? lo = m : hi = m } pos.push(d.x * lo, d.y * lo, d.z * lo); if (i && j) { const n = I + 1, e = j * n + i; idx.push(e - n - 1, e - 1, e - n, e - n, e - 1, e) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
const _p = new THREE.Vector3(), _q2 = new THREE.Vector3()
export const rod = (a, b, r0, r1) => p => { _q2.subVectors(b, a); const t = Math.min(1, Math.max(0, _p.subVectors(p, a).dot(_q2) / _q2.lengthSq())); return _p.addScaledVector(_q2, -t).length() - r0 - (r1 - r0) * t }
export const V3 = (...a) => new THREE.Vector3(...a)
export const melt = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h) }
export const org = b => new THREE.Vector3().setFromMatrixPosition(b.m)
export function paint(b, n0, fn) { const o = org(b); for (let i = n0; i < b.n; i++) { const j = i * 3, c = fn(b.pos[j] - o.x, b.pos[j + 1] - o.y, b.pos[j + 2] - o.z, i - n0); if (c) { b.col[j] = c.r; b.col[j + 1] = c.g; b.col[j + 2] = c.b } } }
// Flat pieces laid on a surface S(x, y) = z. y0: height of the part they are drawn in.
export function decal(b, S, x, y, w, h, off, c, o = {}) { // superellipse of power n; puff raises the middle; tone(u, v) paints it
  const pos = [], idx = [], uv = [], R = o.rings === undefined ? N(3, 2) : o.rings, K = N(o.seg || 20, 8), n = o.n || 2, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0)
  const at = (u, v, r) => { if (o.shape) [u, v] = o.shape(u, v); const p = u * w, q = v * h, X = x + p * cs - q * sn, Y = y + p * sn + q * cs; pos.push(X, Y - (o.y0 || 0), S(X, Y) + off + (o.puff || 0) * (1 - r ** 4) - (o.puff && r === 1 ? off + 0.006 : 0)); uv.push([u, v]) }
  at(0, 0, 0); for (let j = 1; j <= R; j++) for (let i = 0; i < K; i++) { const a = i / K * 2 * PI, p = Math.cos(a), q = Math.sin(a), e = Math.pow(Math.abs(p) ** n + Math.abs(q) ** n, -1 / n), r = o.puff ? 1 - (1 - j / R) ** 2 : j / R; at(p * e * r, q * e * r, r) }
  for (let i = 0; i < K; i++) { const m = (i + 1) % K; idx.push(0, 1 + i, 1 + m); for (let j = 0; j < R - 1; j++) { const a = 1 + j * K; idx.push(a + i, a + K + i, a + K + m, a + i, a + K + m, a + m) } }
  const n0 = b.n; b.put(mesh(pos, idx), c, 0, 0, 0, o); if (o.tone) paint(b, n0, (X, Y, Z, i) => o.tone(...uv[i]))
}
export function stroke(b, S, pts, w, off, c, o = {}) { // rounded line, w(t) half width
  const C = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))), M = N(o.n || 14, 5), pos = [], idx = [], W = typeof w === 'number' ? t => w * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 4), 0.5) : w
  for (let j = 0; j <= M; j++) { const t = j / M, p = C.getPoint(t), d = C.getTangent(t), q = W(t); for (const [k, e] of [[1, -0.25], [0.6, 0.45], [0, 0.7], [-0.6, 0.45], [-1, -0.25]]) { const X = p.x - d.y * q * k, Y = p.y + d.x * q * k; pos.push(X, Y - (o.y0 || 0), S(X, Y) + off + e * q) } }
  for (let j = 0; j < M; j++) for (let k = 0; k < 4; k++) { const a = j * 5 + k; idx.push(a, a + 1, a + 6, a, a + 6, a + 5) }
  b.put(mesh(pos, idx), c, 0, 0, 0, o)
}
export function lock(b, at, w, h, c, hi, o = {}) { // a tapered lock of hair; at(t) gives [point, outward normal]
  const M = N(o.n || 12, 5), K = N(o.k || 8, 4), P = [], pos = [], idx = [], tt = [], tip = o.tip === undefined ? 0 : o.tip, S = new THREE.Vector3(), T = new THREE.Vector3()
  for (let j = 0; j <= M; j++) P.push(at(j / M))
  for (let j = 0; j <= M; j++) {
    const t = j / M, [p, n] = P[j], s = smooth(0.35 + tip * 0.35, 1, t), q = Math.min(1, (o.root === undefined ? 0.5 : o.root) + t * 2.2) * (tip ? Math.sqrt(Math.max(0, 1 - s ** 3)) : Math.pow(Math.max(0, 1 - s), 0.75)) + 0.02
    T.subVectors(P[Math.min(M, j + 1)][0], P[Math.max(0, j - 1)][0]).normalize(); S.crossVectors(T, n).normalize()
    for (let k = 0; k < K; k++) { const a = k / K * 2 * PI, u = Math.cos(a) * w * q, v = Math.sin(a) * h * Math.min(1, 1.5 * Math.sqrt(q)) * smooth(1.02, 0.8, t); pos.push(p.x + S.x * u + n.x * v, p.y + S.y * u + n.y * v, p.z + S.z * u + n.z * v); tt.push([t, Math.sin(a)]) }
  }
  for (let j = 0; j < M; j++) for (let k = 0; k < K; k++) { const a = j * K + k, d = j * K + (k + 1) % K; idx.push(a, a + K, d, d, a + K, d + K) }
  const n0 = b.n, A = col(c), B = col(hi), D = dim(c, 0.72); b.put(mesh(pos, idx), c, 0, 0, 0, { k: 0.3, gloss: 0.3 }); paint(b, n0, (x, y, z, i) => { const [t, v] = tt[i]; return A.clone().lerp(B, 0.9 * g4(t - 0.5, 0.33) * Math.max(0, v)).lerp(D, 0.75 * Math.max(0, -v + 0.15)) })
}
