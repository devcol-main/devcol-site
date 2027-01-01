// World characters: one body and rounded-square head (chosen 2027-01-01), nine faces to put on it, six people.
// Dropped heads are in git history: round F in cb7c268, other square ones in 539f065. Opened by chars.html.
// One skinned mesh per person, one draw call. Everything on the head is authored on F's head and bent onto the square one.
import { THREE, U, Bag, col, material, rng, smooth, cyl, sph, cap, torus, rbox, lathe, blob, tube, frame, weld } from './art.js'
import { LOOKS } from './life.js'
const PAPER = '#fbf9f3', PAPER2 = '#eae5d9', WOOD = '#c39a6d', WOODL = '#dcb88c', DARK = '#2b1e22', GOLD = '#f0c250', HY = 0.25, PI = Math.PI
// fx.w picks the surface: 1 knit, .6 woven cloth, .3 hair, 0 smooth
const MAT = material({ rough: 0.82, rim: ['#fff1e2', 0.24, 2.8], glow: [0.1, 1.15], frag: `
  { float w=vFx.w; float px=max(fwidth(vL.y),max(fwidth(vL.x),fwidth(vL.z)));
    if(w>.9){ float k=smoothstep(.0045,.0012,px); float u=(abs(vL.x)+vL.z)*260.; float v=vL.y*460.+abs(fract(u/6.2832)-.5)*5.; diffuseColor.rgb*=1.-k*(.05+.05*sin(v))-k*.03*cos(u); }
    else if(w>.5){ float k=smoothstep(.004,.001,px); diffuseColor.rgb*=1.+k*.055*sin(vL.y*700.)*sin((vL.x+vL.z)*700.)+.05*(vn(vL.xy*22.+vL.z*9.)-.5); }
    else if(w>.2){ float a=atan(vL.x,vL.z); diffuseColor.rgb*=.93+.16*vn(vec2(a*34.,vL.y*5.))*smoothstep(.02,.004,px)+.03; } }` })
const two = fn => { for (const x of [-1, 1]) fn(x) }, mix = (a, b, t) => col(a).clone().lerp(col(b), t), dim = (c, k) => col(c).clone().multiplyScalar(k)
const g4 = (x, s) => Math.exp(-(x * x) / (s * s))

// ---- geometry made here ----
function mesh(pos, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g }
function rev(r, y0, y1, n, k) { // closed solid of revolution, r(y, angle from the front)
  const pos = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i < k; i++) { const y = y0 + (y1 - y0) * j / n, a = i / k * 2 * PI, q = r(y, a); pos.push(Math.sin(a) * q, y, Math.cos(a) * q) }
  for (let j = 0; j < n; j++) for (let i = 0; i < k; i++) { const a = j * k + i, b = j * k + (i + 1) % k; idx.push(a, b, b + k, a, b + k, a + k) }
  const c = pos.length / 3; pos.push(0, y0, 0, 0, y1, 0); for (let i = 0; i < k; i++) { const m = (i + 1) % k; idx.push(c, m, i, c + 1, n * k + i, n * k + m) } return mesh(pos, idx)
}
const spline = pts => y => { // radius through [[r, y], ...], bottom to top
  let i = 0; while (i < pts.length - 2 && y > pts[i + 1][1]) i++; const [r0, a] = pts[Math.max(0, i - 1)], [r1, b] = pts[i], [r2, c] = pts[i + 1], [r3, d] = pts[Math.min(pts.length - 1, i + 2)], h = c - b, t = Math.min(1, Math.max(0, (y - b) / h)), m1 = (r2 - r0) / (c - a || 1) * h, m2 = (r3 - r1) / (d - b || 1) * h, u = t * t, w = u * t
  return (2 * w - 3 * u + 1) * r1 + (w - 2 * u + t) * m1 + (3 * u - 2 * w) * r2 + (w - u) * m2
}
// Solid around 0 from a distance function: each ray finds its own surface, so joined shapes melt together like clay.
function clay(f, max, I = 20, J = 14) {
  const pos = [], idx = [], d = new THREE.Vector3(), p = new THREE.Vector3()
  for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const a = i / I * 2 * PI, q = j / J * PI; d.set(Math.sin(q) * Math.sin(a), Math.cos(q), Math.sin(q) * Math.cos(a)); let lo = 0, hi = max; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; f(p.copy(d).multiplyScalar(m)) < 0 ? lo = m : hi = m } pos.push(d.x * lo, d.y * lo, d.z * lo); if (i && j) { const n = I + 1, e = j * n + i; idx.push(e - n - 1, e - 1, e - n, e - n, e - 1, e) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), rod = (a, b, r0, r1) => p => { _q.subVectors(b, a); const t = Math.min(1, Math.max(0, _p.subVectors(p, a).dot(_q) / _q.lengthSq())); return _p.addScaledVector(_q, -t).length() - r0 - (r1 - r0) * t }, V3 = (...a) => new THREE.Vector3(...a)
const melt = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h) }
const PALM = rod(V3(0, 0.012, 0), V3(0, -0.04, 0.004), 0.041, 0.037), THUMB = rod(V3(0, 0.004, 0.02), V3(0, -0.012, 0.056), 0.021, 0.0185)
const MITT = () => clay(p => { const x = p.x; p.x *= 1.28; const d = melt(PALM(p), THUMB(p), 0.03); p.x = x; return d }, 0.12, 28, 22)
const org = b => new THREE.Vector3().setFromMatrixPosition(b.m)
function paint(b, n0, fn) { const o = org(b); for (let i = n0; i < b.n; i++) { const j = i * 3, c = fn(b.pos[j] - o.x, b.pos[j + 1] - o.y, b.pos[j + 2] - o.z, i - n0); if (c) { b.col[j] = c.r; b.col[j + 1] = c.g; b.col[j + 2] = c.b } } }
// Flat pieces laid on a surface S(x, y) = z. y0: height of the part they are drawn in.
function decal(b, S, x, y, w, h, off, c, o = {}) { // superellipse of power n; puff raises the middle; tone(u, v) paints it
  const pos = [], idx = [], uv = [], R = o.rings || 3, K = o.seg || 20, n = o.n || 2, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0)
  const at = (u, v, r) => { if (o.shape) [u, v] = o.shape(u, v); const p = u * w, q = v * h, X = x + p * cs - q * sn, Y = y + p * sn + q * cs; pos.push(X, Y - (o.y0 || 0), S(X, Y) + off + (o.puff || 0) * (1 - r ** 4) - (o.puff && r === 1 ? off + 0.006 : 0)); uv.push([u, v]) }
  at(0, 0, 0); for (let j = 1; j <= R; j++) for (let i = 0; i < K; i++) { const a = i / K * 2 * PI, p = Math.cos(a), q = Math.sin(a), e = Math.pow(Math.abs(p) ** n + Math.abs(q) ** n, -1 / n), r = o.puff ? 1 - (1 - j / R) ** 2 : j / R; at(p * e * r, q * e * r, r) }
  for (let i = 0; i < K; i++) { const m = (i + 1) % K; idx.push(0, 1 + i, 1 + m); for (let j = 0; j < R - 1; j++) { const a = 1 + j * K; idx.push(a + i, a + K + i, a + K + m, a + i, a + K + m, a + m) } }
  const n0 = b.n; b.put(mesh(pos, idx), c, 0, 0, 0, o); if (o.tone) paint(b, n0, (X, Y, Z, i) => o.tone(...uv[i]))
}
function stroke(b, S, pts, w, off, c, o = {}) { // rounded line, w(t) half width
  const C = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))), N = o.n || 14, pos = [], idx = [], W = typeof w === 'number' ? t => w * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 4), 0.5) : w
  for (let j = 0; j <= N; j++) { const t = j / N, p = C.getPoint(t), d = C.getTangent(t), q = W(t); for (const [k, e] of [[1, -0.25], [0.6, 0.45], [0, 0.7], [-0.6, 0.45], [-1, -0.25]]) { const X = p.x - d.y * q * k, Y = p.y + d.x * q * k; pos.push(X, Y - (o.y0 || 0), S(X, Y) + off + e * q) } }
  for (let j = 0; j < N; j++) for (let k = 0; k < 4; k++) { const a = j * 5 + k; idx.push(a, a + 1, a + 6, a, a + 6, a + 5) }
  b.put(mesh(pos, idx), c, 0, 0, 0, o)
}
function lock(b, at, w, h, c, hi, o = {}) { // a tapered lock of hair; at(t) gives [point, outward normal]
  const N = o.n || 12, K = o.k || 8, P = [], pos = [], idx = [], tt = [], tip = o.tip === undefined ? 0 : o.tip, S = new THREE.Vector3(), T = new THREE.Vector3()
  for (let j = 0; j <= N; j++) P.push(at(j / N))
  for (let j = 0; j <= N; j++) {
    const t = j / N, [p, n] = P[j], s = smooth(0.35 + tip * 0.35, 1, t), q = Math.min(1, (o.root === undefined ? 0.5 : o.root) + t * 2.2) * (tip ? Math.sqrt(Math.max(0, 1 - s ** 3)) : Math.pow(Math.max(0, 1 - s), 0.75)) + 0.02
    T.subVectors(P[Math.min(N, j + 1)][0], P[Math.max(0, j - 1)][0]).normalize(); S.crossVectors(T, n).normalize()
    for (let k = 0; k < K; k++) { const a = k / K * 2 * PI, u = Math.cos(a) * w * q, v = Math.sin(a) * h * Math.min(1, 1.5 * Math.sqrt(q)) * smooth(1.02, 0.8, t); pos.push(p.x + S.x * u + n.x * v, p.y + S.y * u + n.y * v, p.z + S.z * u + n.z * v); tt.push([t, Math.sin(a)]) }
  }
  for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) { const a = j * K + k, d = j * K + (k + 1) % K; idx.push(a, a + K, d, d, a + K, d + K) }
  const n0 = b.n, A = col(c), B = col(hi), D = dim(c, 0.72); b.put(mesh(pos, idx), c, 0, 0, 0, { k: 0.3, gloss: 0.3 }); paint(b, n0, (x, y, z, i) => { const [t, v] = tt[i]; return A.clone().lerp(B, 0.9 * g4(t - 0.5, 0.33) * Math.max(0, v)).lerp(D, 0.75 * Math.max(0, -v + 0.15)) })
}

// ---- bending and rigging ----
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix3(), E = 1e-3
const bend = (fn, f) => b => { // draw with fn, then push what it drew through f; normals follow the local slope of f
  const n0 = b.n, o = org(b); fn(b)
  for (let i = n0; i < b.n; i++) {
    const j = i * 3, x = b.pos[j] - o.x, y = b.pos[j + 1] - o.y, z = b.pos[j + 2] - o.z, d = []
    for (const [u, v, w] of [[E, 0, 0], [0, E, 0], [0, 0, E]]) { f(_a.set(x + u, y + v, z + w)); f(_b.set(x - u, y - v, z - w)); d.push(_a.clone().sub(_b).divideScalar(2 * E)) }
    _m.set(d[0].x, d[1].x, d[2].x, d[0].y, d[1].y, d[2].y, d[0].z, d[1].z, d[2].z); if (Math.abs(_m.determinant()) > 1e-5) { _m.invert().transpose(); _n.set(b.nor[j], b.nor[j + 1], b.nor[j + 2]).applyMatrix3(_m).normalize(); b.nor[j] = _n.x; b.nor[j + 1] = _n.y; b.nor[j + 2] = _n.z }
    f(_a.set(x, y, z)); b.pos[j] = _a.x + o.x; b.pos[j + 1] = _a.y + o.y; b.pos[j + 2] = _a.z + o.z
  }
}
function rig(mat, parts) { // like figure() in art.js, plus a 6th entry: weigh(x, y, z) -> { part: share } for cloth and joints that bend softly
  const group = new THREE.Group(), p = {}, bag = new Bag(), si = [], sw = [], bones = [], off = {}, id = {}; Object.keys(parts).forEach((k, i) => { id[k] = i })
  for (const k in parts) {
    const [x, y, z, fn, on, weigh] = parts[k], g = new THREE.Bone(), o = on ? off[on] : [0, 0, 0]; g.position.set(x, y, z); off[k] = [o[0] + x, o[1] + y, o[2] + z]; const n0 = bag.n
    bag.in(...off[k], 0, 1, () => fn(bag))
    for (let i = n0; i < bag.n; i++) { const W = weigh ? Object.entries(weigh(bag.pos[i * 3] - off[k][0], bag.pos[i * 3 + 1] - off[k][1], bag.pos[i * 3 + 2] - off[k][2])) : [], rest = 1 - W.reduce((s, e) => s + e[1], 0); si.push(id[k], ...[0, 1, 2].map(j => W[j] ? id[W[j][0]] : 0)); sw.push(rest, ...[0, 1, 2].map(j => W[j] ? W[j][1] : 0)) }
    ;(on ? p[on] : group).add(g); p[k] = g; bones.push(g)
  }
  const g = bag.geo(); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  const m = new THREE.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); return { group, p, tris: bag.idx.length / 3 }
}

// ---- the head both share ----
const relief = (x, y) => 0.011 * (g4(x - 0.17, 0.09) + g4(x + 0.17, 0.09)) * g4(y - 0.14, 0.075) - 0.008 * (g4(x - 0.125, 0.06) + g4(x + 0.125, 0.06)) * g4(y - 0.245, 0.07) + 0.006 * g4(x, 0.07) * g4(y - 0.06, 0.05) // cheeks, eye hollows, chin
const FACE = (x, y) => 0.33 * Math.sqrt(Math.max(0, 1 - (x / 0.35) ** 2 - ((y - HY) / 0.3135) ** 2)) + relief(x, y)
function skull() { // finer in front, where the face is
  const pos = [], idx = [], I = 40, J = 26; for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const u = (i / I - 0.5) * 2 * PI, a = u - 0.4 * Math.sin(u), t = j / J * PI, x = Math.sin(t) * Math.sin(a) * 0.35, y = HY + Math.cos(t) * 0.3135, z = Math.sin(t) * Math.cos(a) * 0.33; pos.push(x, y, z + relief(x, y) * smooth(0, 0.14, z)); if (i && j) { const n = I + 1, d = j * n + i, c = d - 1, b = d - n, e = b - 1; idx.push(e, c, b, b, c, d) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
function bump(cx, cy, w, h, d) { // soft swelling of the face, flush at its rim
  const pos = [], idx = [], R = 6, K = 20; for (let j = 0; j <= R; j++) for (let i = 0; i < K; i++) { const r = j / R, a = i / K * 2 * PI, x = cx + Math.cos(a) * r * w, y = cy + Math.sin(a) * r * h; pos.push(x, y, FACE(x, y) + 0.0006 + d * (1 - r * r) ** 2); if (j) { const m = (i + 1) % K, e = (j - 1) * K; idx.push(e + i, e + K + i, e + K + m, e + i, e + K + m, e + m) } } return weld(mesh(pos, idx))
}
function EAR(s) { // a cupped shell, wider at the top; its inner half sits inside the head
  const g = sph(1, 24, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = p.getX(i) * s, y = p.getY(i), z = p.getZ(i), r = Math.hypot(y * 0.95, z - 0.12); let x = o * 0.04; if (o > 0) x -= 0.02 * smooth(0.78, 0.1, r); p.setXYZ(i, s * (x + 0.006), y * 0.06, z * (0.044 + 0.008 * y) - 0.006 * y) } return weld(g)
}
const taper = (w, p = 0.5) => t => w * Math.pow(Math.max(0.02, Math.sin(PI * t)), p)
const EYES = { // every one takes its place and size from the style
  big(b, o, y0, st) { // layered iris, two lights, a lash line; st.lidCut lowers a straight upper lid
    two(s => {
      const k = st.es || 1, x = s * st.ex, y = st.eyeY, D = col(DARK), I = col(o.iris), L = mix(o.iris, '#ffe2b0', 0.45), cutY = st.lidCut === undefined ? 9 : st.lidCut * k, q = (dy, h) => ({ y0, gloss: 1, shape: (u, v) => [u, Math.min(v, (cutY - dy * k) / (h * k))] }), P = (dx, dy, w, h, off, c, e = {}) => decal(b, FACE, x + dx * k, y + dy * k, w * k, h * k, off, c, { ...q(dy, h), ...e })
      P(0, 0, 0.046, 0.065, 0.002, DARK, { n: 2.2, puff: 0.006, tone: (u, v) => D.clone().lerp(I, 0.5 * smooth(0, -1, v)) })
      P(0, -0.009, 0.036, 0.048, 0.0095, o.iris, { tone: (u, v) => D.clone().lerp(I, smooth(0.75, -0.1, v)).lerp(L, 0.9 * smooth(-0.05, -0.95, v)) }); P(0, -0.002, 0.019, 0.028, 0.0115, '#1a1114', { rings: 2 })
      const hy = st.lidCut === undefined ? 0.027 : 0.008; P(0.014, hy, 0.0155, 0.018, 0.0135, '#ffffff', { rings: 2, seg: 16, glow: 2, shape: undefined }); P(-0.015, -0.027, 0.0075, 0.0085, 0.0135, '#ffffff', { rings: 2, seg: 12, glow: 1.5 })
      const line = st.lidCut === undefined ? [[-0.047, 0.027], [-0.026, 0.06], [0.012, 0.069], [0.043, 0.046], [o.lash ? 0.07 : 0.053, o.lash ? 0.052 : 0.026]] : [[-0.05, cutY / k - 0.008], [-0.02, cutY / k + 0.004], [0.02, cutY / k + 0.004], [0.05, cutY / k - 0.004], [o.lash ? 0.072 : 0.06, cutY / k + (o.lash ? 0.008 : -0.014)]]
      stroke(b, FACE, line.map(([u, v]) => [x + s * u * k, y + v * k]), t => 0.0088 * Math.pow(Math.sin(PI * Math.min(1, t * 0.93 + 0.05)), 0.6), 0.006, DARK, { y0 })
      if (o.lash) stroke(b, FACE, [[0.046, 0.03], [0.06, 0.031], [0.071, 0.037]].map(([u, v]) => [x + s * u * k, y + Math.min(v, cutY / k - 0.012) * k]), t => 0.005 * (1 - t), 0.005, DARK, { y0, n: 6 })
    })
  },
  bead(b, o, y0, st) { // one glossy dark bead
    two(s => {
      const k = st.es || 1, x = s * st.ex, y = st.eyeY, D = col(DARK), I = mix(DARK, o.iris, 0.7), q = { y0, gloss: 1 }
      decal(b, FACE, x, y, 0.034 * k, 0.042 * k, 0.002, DARK, { ...q, puff: 0.011, tone: (u, v) => D.clone().lerp(I, smooth(-0.1, -1, v)) }); decal(b, FACE, x + 0.009 * k, y + 0.015 * k, 0.0115 * k, 0.0125 * k, 0.0135, '#ffffff', { ...q, rings: 2, seg: 16, glow: 2 }); decal(b, FACE, x - 0.011 * k, y - 0.017 * k, 0.005 * k, 0.005 * k, 0.0125, '#ffffff', { ...q, rings: 2, seg: 10, glow: 1 })
      if (o.lash) lashes(b, x + s * 0.005, y - 0.006, s, y0)
    })
  },
  pill(b, o, y0, st) { // one tall rounded bar, like the gap in the logo
    two(s => {
      if (st.wink && s > 0) return arc(b, st.ex, y0)
      const k = st.es || 1, x = s * st.ex, y = st.eyeY, D = col(DARK), I = mix(DARK, o.iris, 0.75), q = { y0, gloss: 1 }
      const cut = st.lidCut, sq = st.pn > 5, shape = cut ? (u, v) => [u, Math.min(v, cut)] : undefined
      decal(b, FACE, x, y, 0.029 * k, 0.056 * k, 0.002, DARK, { ...q, n: st.pn || 3, puff: 0.009, shape, tone: (u, v) => D.clone().lerp(I, smooth(-0.15, -1, v)) }); decal(b, FACE, x + 0.006 * k, y + (cut ? 0.006 : 0.027) * k, 0.0105 * k, (sq ? 0.0115 : 0.014) * k, 0.0125, '#ffffff', { ...q, n: sq ? 6 : 2.6, rings: 2, seg: 20, glow: 2 })
      if (cut) stroke(b, FACE, [[x - s * 0.035 * k, y + 0.056 * k * cut - 0.001], [x, y + 0.056 * k * cut + 0.003], [x + s * 0.04 * k, y + 0.056 * k * cut - 0.001]], taper(0.0078, 0.3), 0.007, DARK, { y0, n: 10 })
      if (o.lash) lashes(b, x, y, s, y0)
    })
  },
}
const arc = (b, x, y) => stroke(b, FACE, [[x - 0.044, y - 0.016], [x - 0.024, y + 0.017], [x, y + 0.027], [x + 0.024, y + 0.017], [x + 0.044, y - 0.016]], taper(0.0095, 0.35), 0.003, DARK, { y0: y }) // closed, happy eye
function lashes(b, x, y, s, y0) { for (const [d, e] of [[0.036, 0.014], [0.02, 0.022]]) stroke(b, FACE, [[x + s * 0.024, y + d], [x + s * 0.038, y + d + 0.006], [x + s * 0.05, y + d + e]], t => 0.0062 * (1 - t * 0.9), 0.005, DARK, { y0, n: 6 }) }

// ---- hair ----
const scalp = (a, t, r) => { const d = new THREE.Vector3(Math.sin(t) * Math.sin(a) * 1.07, Math.cos(t), Math.sin(t) * Math.cos(a) * 1.04); return [new THREE.Vector3(d.x * r, 0.262 + d.y * r, d.z * r - 0.012), d.normalize()] }
const F1 = (a, x, y) => smooth(x, y, a)
const EDGE = { // lower edge by angle from the face
  short: a => { const s = Math.abs(a); return 0.9 * (1 - F1(s, 0.7, 1.05)) + 1.16 * F1(s, 0.7, 1.05) + 0.5 * F1(s, 1.5, 2.5) },
  bob: a => { const s = Math.abs(a); return 0.95 + 1.13 * F1(s, 0.68, 0.95) },
  tail: a => { const s = Math.abs(a); return 1.02 + 0.33 * F1(s, 0.7, 1.15) + 0.42 * F1(s, 1.5, 2.9) },
}
function shell(edge) {
  const I = 48, J = 9, R = 0.35, pos = [], idx = []
  for (let j = 0; j <= J + 2; j++) for (let i = 0; i <= I; i++) { const a = (i / I - 0.5) * 2 * PI, q = Math.min(1, j / J), [p] = scalp(a, edge(a) * (j > J ? (j === J + 1 ? 1.015 : 0.97) : q), (j > J ? (j === J + 1 ? 0.338 : 0.305) : R) * (1 + 0.007 * Math.cos(a * 16) * smooth(0.25, 1, q))); pos.push(p.x, p.y, p.z); if (i && j) { const n = I + 1, d = j * n + i, c = d - 1, b = d - n, e = b - 1; idx.push(e, c, b, b, c, d) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
function hair(b, o, hat) {
  const [c, hi] = o.hc, L = (a0, t0, a1, t1, w, q = {}) => lock(b, t => { const e = q.sweep ? t ** q.sweep : t; return scalp(a0 + (a1 - a0) * e, t0 + (t1 - t0) * t, 0.351 + (q.lift || 0.012) * Math.sin(PI * t) + (q.flick || 0) * t ** 3) }, w, q.h || 0.026, c, hi, q)
  if (o.hair === 'curly') {
    const r = rng(5), A = col(c), B = col(hi); b.put(shell(EDGE.short), c, 0, 0, 0, { k: 0.3 })
    for (let i = 0; i < 66; i++) { const y = 1 - (i + 0.5) / 66 * 1.52, a = i * 2.39996, q = Math.sqrt(1 - y * y), fr = Math.cos(a); if (fr > 0.3 && y < 0.46 - 0.1 * Math.abs(Math.sin(a))) continue; const s = 0.068 + r() * 0.03, n0 = b.n; b.put(sph(s, 12, 8), c, Math.sin(a) * q * 0.368, 0.265 + y * 0.345, fr * q * 0.355 - 0.02, { s: [1, 0.92, 1], r: [r() * 3, r() * 3, 0], k: 0.3, gloss: 0.25 }); const Y = 0.265 + y * 0.345; paint(b, n0, (u, v) => A.clone().lerp(B, smooth(-0.3, 1, (v - Y) / s))) } return
  }
  b.put(shell(EDGE[o.hair]), c, 0, 0, 0, { to: mix(c, hi, 0.5), k: 0.3, gloss: 0.2 })
  if (o.hair === 'short') {
    for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * 0.36, e = Math.abs(i - 4) / 4; L(PI + (a - PI) * 0.8, 0.8, a, 2.1 - 0.22 * e - (i % 2) * 0.07, 0.082, { flick: 0.004 + (i % 2) * 0.008, h: 0.024, tip: 0.45 }) } // nape
    two(s => { for (const [a, t, w, f] of [[1.2, 1.62, 0.046, 0.002], [1.42, 1.5, 0.068, 0.012], [1.72, 1.62, 0.076, 0.008], [2.02, 1.78, 0.08, 0.01]]) L(s * (a + 0.2), 0.55, s * a, t, w * 1.12, { flick: f, h: 0.024, tip: 0.45 }) }) // over and behind the ear
    for (let i = 0; i < 7; i++) { const a = PI + (i - 3) * 0.56; L(PI + (a - PI) * 0.75, 0.2, a, 1.52 + (i % 2) * 0.13, 0.105, { flick: 0.012, h: 0.032, lift: 0.018 }) } // crown
    two(s => L(s * 1.3, -0.12, s * 1.5, 1.36, 0.1, { flick: 0.01, lift: 0.024, h: 0.034, root: 0.2 })) // closes the parting
    for (const [a, t, w, f] of [[1.2, 1.4, 0.08, 0.012], [0.9, 1.28, 0.084, 0.018], [0.64, 1.17, 0.07, 0.024], [0.44, 1.1, 0.07, 0.026]]) L(0.5, 0.12, a, t, w, { flick: f, sweep: 0.8, lift: 0.018, h: 0.034 })
    for (const [a, t, w, f] of [[-1.2, 1.44, 0.088, 0.01], [-0.88, 1.36, 0.096, 0.016], [-0.53, 1.28, 0.1, 0.022], [-0.15, 1.21, 0.098, 0.026], [0.21, 1.14, 0.084, 0.028]]) L(0.52, 0.1, a, t, w, { flick: f, sweep: 0.75, lift: 0.022, h: 0.036 })
  }
  if (o.hair === 'bob') {
    for (let i = 0; i < 13; i++) { const a = PI - 2.1 + i * 0.35; L(a * 0.96 + 0.12, 0.2, a, 2.16, 0.088, { tip: 1, flick: -0.012, lift: 0.03, h: 0.022 }) }
    two(s => { L(s * 0.55, 0.3, s * 0.92, 2.1, 0.062, { tip: 0.7, flick: -0.004, lift: 0.034, h: 0.03, sweep: 0.6 }) })
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.235; L(a * 0.5, 0.2, a, 1.2 + 0.03 * Math.abs(i - 3) + (i % 2) * 0.015, 0.06, { tip: 1, flick: 0.008, lift: 0.018, h: 0.024 }) }
  }
  if (o.hair === 'tail') {
    two(s => { for (let i = 0; i < 6; i++) { const e = i / 5; L(s * (0.42 + 0.95 * e), 0.56 + 0.82 * e, s * 3.05, 0.78 + 0.5 * e, 0.082, { lift: 0.016, h: 0.018, tip: 0.5, root: 0.15, sweep: 0.95, n: 14 }) } })
    for (const [a, t, w, f] of [[-0.98, 1.46, 0.07, 0.014], [-0.7, 1.34, 0.085, 0.022], [-0.36, 1.24, 0.09, 0.027], [-0.02, 1.15, 0.08, 0.03]]) L(0.38, 0.45, a, t, w, { flick: f, sweep: 0.8, lift: 0.024, h: 0.034 })
    L(0.44, 0.45, 0.88, 1.4, 0.075, { flick: 0.016, sweep: 0.9, h: 0.03 }); two(s => L(s * 1.1, 1, s * 1.12, 1.78, 0.03, { h: 0.014, flick: 0.006 }))
  }
}
function pony(b, o) { // hangs from its own bone
  const [c, hi] = o.hc; b.put(torus(0.05, 0.03, 9, 20), o.top[1], 0, 0, 0, { r: [0.5, 0, 0], k: 0.6 })
  for (const [x, d, l, w] of [[0, 0, 0.44, 0.1], [0.055, 0.02, 0.38, 0.07], [-0.055, 0.02, 0.36, 0.07], [0, -0.035, 0.34, 0.08]]) { const C = new THREE.CatmullRomCurve3([[0, 0.02, 0], [x * 0.9, -0.02, -0.09 + d], [x * 1.3, -l * 0.5, -0.13 + d], [x * 0.7 + 0.02, -l, -0.06 + d]].map(p => new THREE.Vector3(...p))); lock(b, t => [C.getPoint(t), new THREE.Vector3(x * 6, 0.15, d < 0 ? -1 : d ? -0.6 : -1).normalize()], w, 0.05, c, hi, { n: 14, k: 10 }) }
}

// ---- hats. line: where the hair gets pressed flat ----
const ribs = (r, n, k) => (y, a) => r(y) * (1 + k * Math.cos(a * n))
const HATS = {
  none: ['없음'],
  cap: ['캡', b => {
    b.rot(0, 0.28, -0.02, [-0.16, 0, 0], () => { const q = { s: [1.05, 1, 1.03], k: 0.6 }; b.put(new THREE.SphereGeometry(0.41, 40, 14, 0, 2 * PI, 0, 1.33), '#c8453d', 0, 0, 0, { ...q, to: '#dc6156' }); for (let i = 0; i < 3; i++) b.put(torus(0.4105, 0.0045, 5, 30, PI - 0.52).rotateZ(0.26), '#a93a33', 0, 0, 0, { s: [1.05, 1, 1.03], r: [0, i * PI / 3 + PI / 6, 0] }); b.put(torus(0.398, 0.016, 7, 44), '#b63d36', 0, 0.098, 0, { r: [PI / 2, 0, 0], s: [1.05, 1.03, 1], k: 0.6 }); b.put(sph(0.026, 12, 8), '#a93a33', 0, 0.412, 0, { s: [1, 0.6, 1] }) })
    bend(b => { b.put(sph(0.25, 32, 12), '#b63d36', 0, 0.47, 0.4, { s: [1.1, 0.1, 0.9], r: [0.2, 0, 0], k: 0.6, to: '#cf5148' }) }, v => { v.y -= 0.75 * v.x * v.x; return v })(b); b.rot(0, 0.568, 0.283, [-0.76, 0, 0], () => b.put(frame(0.11, 0.11, 0.028, 0.022, 0.02, 0.004, 1), PAPER))
  }, 0.37, 0.16],
  beanie: ['비니', (b, o) => {
    const [B1, B2, B3] = o.gm ? [PAPER2, PAPER, PAPER] : ['#e0a43a', '#efbd5f', '#f2e3c4']
    b.rot(0, 0.28, -0.03, [-0.2, 0, 0], () => { const R = y => 0.402 * Math.sqrt(Math.max(0, 1 - (y / 0.44) ** 2.3)) + 0.004, q = { s: [1.05, 1, 1.03], k: 1 }; b.put(rev(ribs(R, 30, 0.014), 0.07, 0.438, 10, 90), B1, 0, 0, 0, { ...q, to: B2 }); b.put(rev(ribs(y => 0.385 + 0.036 * Math.pow(Math.max(0, 1 - ((y - 0.11) / 0.065) ** 4), 0.5), 30, 0.014), 0.046, 0.174, 5, 90), B3, 0, 0, 0, q); b.put(blob(0.088, 3, 0.16, 3, 9), B3, 0, 0.485, 0, { k: 0.6 }) })
  }, 0.335, 0.2],
  straw: ['밀짚모자', b => b.rot(0, 0.41, -0.03, [-0.12, 0, 0], () => { const pts = []; for (let i = 0; i <= 12; i++) pts.push([0.4 + i * 0.022, 0.03 - 0.045 * (i / 12) ** 2 + (i % 2) * 0.006]); b.put(lathe([[0.3, -0.02], [0.66, -0.045], [0.672, -0.025], ...pts.reverse().slice(1), [0.4, 0.06], [0.392, 0.16], [0.35, 0.245], [0.24, 0.285], [0, 0.295]], 56), '#d9b064', 0, 0, 0, { to: '#f0d08c', k: 1 }); b.put(rev(y => 0.41 + 0.008 * Math.sin((y - 0.03) / 0.07 * PI), 0.03, 0.1, 5, 48), '#4f8580', 0, 0, 0, { k: 0.6 }); two(s => b.put(sph(0.04, 12, 8), '#5d9790', 0.41, 0.065, 0.03 + s * 0.035, { s: [0.4, 0.7, 1.1], k: 0.6 })); b.put(sph(0.02, 10, 8), '#3f6f6a', 0.425, 0.065, 0.03) }), 0.39, 0.12],
  crown: ['왕관', b => { const q = { gloss: 0.75 }; b.put(cyl(0.262, 0.245, 0.11, 40, true), '#e6b23c', 0, 0.63, -0.02, q); b.put(cyl(0.24, 0.225, 0.11, 40), '#a93a33', 0, 0.622, -0.02, { k: 0.6 }); for (const y of [0.578, 0.684]) b.put(torus(y < 0.6 ? 0.246 : 0.261, 0.013, 8, 44), '#f4cf6a', 0, y, -0.02, { r: [PI / 2, 0, 0], ...q }); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; b.put(new THREE.ConeGeometry(0.056, 0.12, 16), '#f0c456', Math.sin(a) * 0.25, 0.745, Math.cos(a) * 0.25 - 0.02, { ...q, s: [1, 1, 0.5], r: [0, a, 0] }); b.put(sph(0.021, 12, 8), '#fff1c4', Math.sin(a) * 0.25, 0.81, Math.cos(a) * 0.25 - 0.02, q); b.put(sph(0.022, 12, 8), i % 2 ? '#4f8580' : '#c8453d', Math.sin(a) * 0.256, 0.63, Math.cos(a) * 0.256 - 0.02, { gloss: 1 }) } }],
}
const press = ([, , line, tilt]) => v => { const x = v.x / 1.07, y = v.y - 0.262, z = (v.z + 0.012) / 1.04, r = Math.hypot(x, y, z), s = smooth(-0.035, 0.03, v.y - line - tilt * v.z), k = r > 0.345 ? 1 + (0.345 / r - 1) * s : 1; v.x *= k; v.y = 0.262 + y * k; v.z = (v.z + 0.012) * k - 0.012; return v }

// ---- the chosen body and head ----
const square = (n, m) => v => { const r = Math.hypot(v.x, v.z); if (r > 1e-4) { const k = m * r / Math.pow(Math.abs(v.x) ** n + Math.abs(v.z) ** n, 1 / n); v.x *= k; v.z *= k } return v }
const block = (n, m, sx = 1, sy = 1) => ({ // squared head of power n
  head: v => { const x = v.x / 0.35, y = (v.y - HY) / 0.3135, z = v.z / 0.33, a = Math.hypot(x, y, z); if (a < 1e-4) return v; const k = m * a / Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n, 1 / n); v.x *= k * sx; v.z *= k; v.y = HY + (v.y - HY) * k * sy; return v },
  brim: v => { // the same square, but every level ring stays level: for hats and bands
    const r = Math.hypot(v.x, v.z), y = v.y - HY; if (r < 1e-4 && Math.abs(y) < 1e-4) return v
    const q = r < 1e-4 ? 1 : r / Math.pow(Math.abs(v.x) ** n + Math.abs(v.z) ** n, 1 / n), k = (m + 0.025) * Math.hypot(r, y) / Math.pow(r ** n + Math.abs(y) ** n, 1 / n); v.x *= q * k * sx; v.z *= q * k; v.y = HY + y * k * sy; return v },
})
const BASE = { hs: 1.02, leg: -0.02, bw: 1.05, bh: 0.95, arm: -0.02, limb: square(3, 0.95), ...block(4, 0.935) }

// ---- faces: everything that may differ between people on the same head ----
// brow: height, half length, half width, tilt (+ worried, - stern), lift of one side, straight
const PLAIN = { eye: 'pill', ex: 0.13, eyeY: 0.224, mouthY: 0.132, smile: 0.029, brow: [0.325, 0.024, 0.0085], nose: [0.024, 0.02, 0.0095], noseY: 0.178, blush: 1 }
const FACES = [
  { ...PLAIN, name: '기본' },
  { ...PLAIN, name: '로고', pn: 7, es: 1.02, ex: 0.136, mouthY: 0.128, smile: 0.034, brow: [0.322, 0.03, 0.0125, 0, 0, 1], nose: null, blush: 0.45 },
  { ...PLAIN, name: '장난꾸러기', lidCut: 0.52, es: 1.1, mouthY: 0.124, smile: 0.036, mouth: 'smirk', brow: [0.308, 0.028, 0.0095, -0.007, 0.026], freckles: 1, blush: 0.8 },
  { ...PLAIN, name: '방긋', es: 0.84, ex: 0.146, eyeY: 0.214, mouthY: 0.148, mouth: 'open', brow: [0.3, 0.018, 0.008], nose: null, blush: 1.3 },
  { ...PLAIN, name: '새침', lidCut: 0.3, es: 1.1, ex: 0.132, eyeY: 0.228, mouthY: 0.13, mouth: 'pout', brow: [0.318, 0.03, 0.007, 0.004], blush: 0.9 },
  { ...PLAIN, name: '씩씩', es: 1.02, mouthY: 0.14, mouth: 'grin', brow: [0.313, 0.032, 0.0125, -0.013], blush: 0.7 },
  { ...PLAIN, name: '깜짝', es: 1.16, ex: 0.136, eyeY: 0.226, mouthY: 0.122, mouth: 'o', brow: [0.36, 0.024, 0.0085], noseY: 0.17, blush: 0.9 },
  { ...PLAIN, name: '수줍', es: 0.96, ex: 0.136, eyeY: 0.21, mouthY: 0.126, smile: 0.019, brow: [0.303, 0.024, 0.008, 0.012], noseY: 0.166, blush: 1.9 },
  { ...PLAIN, name: '윙크', es: 1.06, wink: 1, mouthY: 0.136, smile: 0.034, mouth: 'tongue', brow: [0.322, 0.025, 0.009, 0, -0.012], blush: 1.1 },
]

// ---- clothes ----
const TORSO = spline([[0.2, -0.1], [0.236, -0.06], [0.246, 0.04], [0.226, 0.2], [0.172, 0.33], [0.105, 0.41], [0.08, 0.45]])
const COAT = spline([[0.25, -0.14], [0.262, -0.09], [0.257, 0.04], [0.233, 0.2], [0.176, 0.33], [0.108, 0.41], [0.08, 0.45]])
const PANTS = spline([[0.19, -0.1], [0.236, -0.06], [0.262, 0.03], [0.258, 0.11], [0.25, 0.14]])
const on = r => (x, y) => Math.sqrt(Math.max(0, r(y) ** 2 - x * x))
const over = o => o.low === 'overall'
function torso(b, o, bag) {
  const [T, T2] = o.top, K = { k: 0.6 }, CT = on(COAT), TS = on(TORSO), line = dim(T, 0.62), ring = (r, y, t, c, q = {}) => b.put(torus(r, t, 6, 32), c, 0, y, 0, { r: [PI / 2, 0, 0], k: 0.6, ...q })
  if (o.low === 'pants' && !o.gm) { // wool coat
    b.put(rev(COAT, -0.13, 0.43, 14, 32), T, 0, 0, 0, { ...K, to: T2 }); ring(0.25, -0.125, 0.016, T2); stroke(b, CT, [[0.045, 0.36], [0.048, 0.2], [0.048, 0.04], [0.045, -0.12]], t => 0.0042, 0.002, line, { n: 16 })
    for (const y of [0.27, 0.165, 0.06]) { const z = CT(0, y); b.put(cyl(0.021, 0.023, 0.013, 18), PAPER, 0, y, z + 0.004, { r: [PI / 2 - 0.12, 0, 0], gloss: 0.5 }); two(s => b.put(sph(0.004, 6, 5), '#a89a84', s * 0.006, y, z + 0.0115)) }
    two(s => { decal(b, CT, s * 0.142, -0.005, 0.05, 0.05, 0.001, T, { n: 5, puff: 0.011, k: 0.6, to: T2 }); decal(b, CT, s * 0.142, 0.042, 0.055, 0.019, 0.006, T2, { n: 4, puff: 0.012, k: 0.6 }) })
    b.put(rev(ribs(y => 0.112 + 0.052 * Math.pow(Math.max(0, 1 - ((y - 0.405) / 0.056) ** 2), 0.5), 17, 0.018), 0.35, 0.46, 6, 68), T2, 0, 0, 0, { k: 1, to: mix(T2, '#ffffff', 0.12) }) // rolled knit collar
  } else {
    b.put(rev(TORSO, over(o) ? 0.04 : -0.1, 0.43, 13, 32), T, 0, 0, 0, { k: over(o) ? 1 : 0.6, to: T2 }); if (!o.gm) b.put(rev(ribs(y => 0.1 + 0.04 * Math.pow(Math.max(0, 1 - ((y - 0.405) / 0.045) ** 2), 0.5), 15, 0.018), 0.362, 0.448, 5, 60), T2, 0, 0, 0, { k: 1 })
  }
  if (o.gm) { // hoodie, scarf and the small square of the logo
    ring(0.222, -0.088, 0.026, T2, { k: 1 }); decal(b, TS, 0, 0.005, 0.125, 0.062, 0.001, T2, { puff: 0.014, k: 0.6, shape: (u, v) => [u * (v > 0 ? 1 - 0.38 * v : 1), v], n: 5 }); b.put(sph(0.17, 26, 16), T, 0, 0.35, -0.13, { s: [1, 0.62, 0.72], r: [0.35, 0, 0], k: 0.6, to: T2 })
    b.rot(-0.095, 0.2, TS(0.095, 0.2) + 0.002, [-0.14, -0.42, 0], () => b.put(frame(0.075, 0.075, 0.02, 0.016, 0.014, 0.003, 1), PAPER)); b.put(rev(ribs(y => 0.118 + 0.072 * Math.pow(Math.max(0, 1 - ((y - 0.39) / 0.068) ** 2), 0.5), 18, 0.02), 0.324, 0.456, 7, 72), '#c8453d', 0, 0, 0, { k: 1, to: '#dc5d53' })
  }
  if (o.low === 'overall') {
    const P = o.bc, P2 = mix(P, '#ffffff', 0.16), D = dim(P, 0.62), S = on(y => Math.max(PANTS(Math.min(0.14, y)), TORSO(y) + 0.014)); b.put(rev(PANTS, -0.1, 0.14, 7, 32), P, 0, 0, 0, { ...K, to: P2 }); ring(0.247, 0.135, 0.011, P2)
    decal(b, S, 0, 0.19, 0.118, 0.105, 0.004, P, { n: 6, puff: 0.014, k: 0.6, rings: 6, seg: 36, to: P2 }); decal(b, S, 0, 0.17, 0.062, 0.05, 0.019, P2, { n: 5, puff: 0.007, k: 0.6 }); stroke(b, S, [[-0.055, 0.2], [0, 0.198], [0.055, 0.2]], 0.0028, 0.026, D); stroke(b, S, [[0, 0.07], [0.002, 0], [0, -0.06]], 0.0035, 0.003, D); two(s => stroke(b, S, [[s * 0.1, 0.1], [s * 0.15, 0.06], [s * 0.2, 0.055]], 0.0035, 0.003, D))
    two(s => { b.put(tube([[s * 0.088, 0.265, 0.205], [s * 0.1, 0.33, 0.163], [s * 0.112, 0.392, 0.05], [s * 0.1, 0.36, -0.11], [s * 0.06, 0.24, -0.212], [s * 0.03, 0.12, -0.25]], 0.021, 18, 6), P, 0, 0, 0, K); b.put(cyl(0.021, 0.023, 0.014, 18), GOLD, s * 0.088, 0.262, 0.243, { r: [PI / 2 - 0.3, 0, 0], gloss: 0.8 }) })
  }
  if (o.low === 'skirt') { b.put(rev(y => 0.23, 0.05, 0.1, 2, 40), dim(o.bc, 0.7), 0, 0, 0, K); two(s => { b.put(sph(0.05, 16, 12), o.bc, s * 0.05, 0.362, 0.152, { s: [1.15, 0.78, 0.5], r: [0, s * 0.2, s * 0.35], k: 0.6 }); b.put(sph(0.03, 12, 8), o.bc, s * 0.026, 0.315, 0.178, { s: [0.6, 1.3, 0.35], r: [0, 0, s * 0.35], k: 0.6 }) }); b.put(sph(0.02, 12, 8), dim(o.bc, 0.8), 0, 0.36, 0.175, K); for (const y of [0.25, 0.17]) b.put(sph(0.014, 10, 8), '#d9c9a8', 0, y, TS(0, y), { s: [1, 1, 0.6], gloss: 0.5 }) }
  if (bag) {
    const [W1, W2, W3] = o.gm ? [PAPER2, '#d9d2c3', PAPER] : [WOODL, WOOD, '#ecd2a8'], dz = o.gm ? -0.035 : 0, q = { k: 0.6 }
    b.put(rbox(0.34, 0.35, 0.18, 0.085, 3), W1, 0, 0.18, -0.285 + dz, { ...q, to: mix(W1, '#ffffff', 0.15) }); b.put(rbox(0.3, 0.15, 0.19, 0.07, 2), W2, 0, 0.3, -0.292 + dz, q); b.put(rbox(0.22, 0.15, 0.09, 0.042, 2), W3, 0, 0.1, -0.375 + dz, q); b.put(rbox(0.2, 0.05, 0.095, 0.022, 2), W2, 0, 0.165, -0.378 + dz, q); b.put(rbox(0.035, 0.05, 0.02, 0.008, 1), GOLD, 0, 0.14, -0.426 + dz, { gloss: 0.8 }); two(s => { b.put(rbox(0.03, 0.12, 0.014, 0.006, 1), dim(W2, 0.75), s * 0.085, 0.24, -0.387 + dz); b.put(rbox(0.04, 0.03, 0.016, 0.007, 1), GOLD, s * 0.085, 0.215, -0.392 + dz, { gloss: 0.8 }) }); b.put(torus(0.035, 0.011, 7, 16, PI), W2, 0, 0.365, -0.27 + dz)
    b.put(cap(0.055, 0.24, 6, 18), o.gm ? '#c8453d' : '#8fa98b', 0, 0.42, -0.3 + dz, { r: [0, 0, PI / 2], k: 1 }); two(s => b.put(torus(0.057, 0.01, 7, 20), W2, s * 0.085, 0.42, -0.3 + dz, { r: [0, PI / 2, 0] }))
    two(s => b.put(tube([[s * 0.1, 0.33, -0.25], [s * 0.115, 0.385, -0.14], [s * 0.13, 0.405, -0.04], [s * 0.15, 0.345, 0.12], [s * 0.172, 0.22, 0.188], [s * 0.2, 0.08, 0.16], [s * 0.25, 0.03, 0.02], [s * 0.225, 0.06, -0.14], [s * 0.12, 0.1, -0.275]], 0.019, 20, 6), W2, 0, 0, 0, q))
  }
}
function skirt(b, o) { // pleats
  const R = spline([[0.355, -0.15], [0.345, -0.11], [0.285, 0], [0.236, 0.09]]); b.put(rev((y, a) => R(y) * (1 + 0.035 * smooth(0.09, -0.12, y) * Math.cos(a * 18)), -0.15, 0.09, 8, 108), o.bc, 0, 0, 0, { k: 0.6, to: mix(o.bc, '#ffffff', 0.1) })
  b.put(rev((y, a) => R(y) * (1.006 + 0.035 * smooth(0.09, -0.12, y) * Math.cos(a * 18)), -0.125, -0.108, 1, 108), PAPER2, 0, 0, 0, { k: 0.6 })
}
const swing = (k, y1, y0) => (x, y) => { const t = smooth(y1, y0, y) * k, s = smooth(-0.07, 0.07, x); return { l1: t * (1 - s), l2: t * s } } // cloth follows the thighs

export function build(st, o, hat, bag) {
  const [SK, SK2] = o.skin, L = st.leg, A = st.arm, HIP = 0.33 + L, EY = st.eyeY, MY = st.mouthY, pink = mix(SK, '#f0604f', 0.5), bare = o.low === 'skirt'
  const body = fn => bend(fn, v => { st.limb(v); v.x *= st.bw; v.y *= st.bh; v.z *= st.bw; return v }), limb = fn => bend(fn, st.limb)
  const face = (y, fn, by = st.head, pre) => bend(fn, v => { v.y += y; if (pre) pre(v); by(v).multiplyScalar(st.hs); v.y -= y * st.hs; return v })
  const EL = -0.115 - A / 2, WR = -0.225 - A, KN = -0.115 - L / 2, FT = -0.33 - L // joints, measured from the shoulder and the hip
  const sk = (x, y, z) => { const q = col(SK).clone().lerp(col(SK2), smooth(0, 0.5, y)); if (z > 0) q.lerp(pink, 0.8 * st.blush * (g4(x - st.ex - 0.085, 0.062) + g4(x + st.ex + 0.085, 0.062)) * g4(y - st.mouthY - 0.014, 0.045)); return q.lerp(dim(SK, 0.8), 0.5 * smooth(0.02, -0.06, y)) }
  const arm = limb(b => { b.put(rev(y => 0.064 + 0.01 * g4(y + 0.02, 0.05) + 0.006 * smooth(EL, WR, y) + 0.0025 * Math.sin((y - EL) * 150) * g4(y - EL, 0.035), WR, 0.045, 11, 16), o.top[0], 0, 0, 0, { to: o.top[1], k: over(o) ? 1 : 0.6 }); b.put(sph(0.066, 14, 8), o.top[1], 0, 0.025, 0, { k: over(o) ? 1 : 0.6 }) })
  const fore = s => b => { // cuff and a mitten hand, one piece
    limb(b => b.put(rev(ribs(y => 0.06 + 0.019 * Math.pow(Math.max(0, 1 - ((y - WR + EL) / 0.026) ** 4), 0.5), 10, 0.014), WR - EL - 0.026, WR - EL + 0.026, 4, 40), o.top[1], 0, 0, 0, { k: 1 }))(b)
    b.put(MITT(), SK, 0, WR - EL - 0.046, 0.002, { to: SK2, r: [-0.12, 0, s * 0.1] })
  }
  const leg = limb(b => { if (bare) { b.put(rev(y => 0.07 + 0.007 * g4(y + 0.15, 0.05), FT + 0.06, 0.03, 12, 20), SK, 0, 0, 0, { to: SK2 }); b.put(rev(ribs(y => 0.076 + 0.006 * smooth(FT + 0.14, FT + 0.16, y), 11, 0.015), FT + 0.05, FT + 0.165, 5, 44), PAPER, 0, 0, 0, { k: 1 }) } else { b.put(rev(y => 0.082 + 0.006 * g4(y, 0.06) + 0.003 * Math.sin((y - KN) * 130) * g4(y - KN, 0.04), FT + 0.07, 0.04, 10, 16), o.bc, 0, 0, 0, { to: mix(o.bc, '#ffffff', 0.07), k: 0.6 }); b.put(rev(y => 0.083 + 0.012 * Math.pow(Math.max(0, 1 - ((y - FT - 0.095) / (over(o) ? 0.026 : 0.014)) ** 4), 0.5), FT + (over(o) ? 0.069 : 0.081), FT + (over(o) ? 0.121 : 0.109), 4, 18), over(o) ? mix(o.bc, '#ffffff', 0.3) : dim(o.bc, 0.88), 0, 0, 0, { k: 0.6 }) } })
  const shoe = s => b => {
    const y = FT - KN, c = o.shoe, lite = mix(c, '#ffffff', 0.22), pale = col(c).getHSL({}).l > 0.7, sole = pale ? '#e2d8c4' : PAPER2, n = st.brim ? 2.9 : 2.35, out = (r, ang) => r / Math.pow(Math.abs(Math.sin(ang)) ** n + Math.abs(Math.cos(ang)) ** n, 1 / n), q = { s: [0.096, 1, 0.152] }
    const up = spline([[0.97, 0.03], [0.985, 0.05], [0.93, 0.085], [0.76, 0.115], [0.5, 0.135], [0.1, 0.146]]); b.put(rev((v, a) => out(up(v), a), 0.028, 0.146, 8, 24), c, 0, y, 0.036, { ...q, to: lite, gloss: 0.28 }); b.put(rev((v, a) => out(0.9 + 0.13 * Math.pow(Math.max(0, 1 - ((v - 0.021) / 0.022) ** 4), 0.5), a), 0, 0.042, 4, 24), sole, 0, y, 0.036, q)
    b.put(rev((v, a) => 0.07 + 0.017 * Math.pow(Math.max(0, 1 - ((v - 0.118) / 0.026) ** 2), 0.5), 0.092, 0.144, 5, 18), lite, 0, y, 0, { gloss: 0.2 })
    for (const [z, v] of [[0.082, 0.137], [0.108, 0.126]]) b.put(cap(0.0075, 0.05, 4, 8), pale ? '#c8453d' : PAPER, 0, y + v, z, { r: [0.4, 0, PI / 2] })
  }
  const parts = {
    hip: [0, HIP, 0, () => { }],
    body: [0, 0, 0, body(b => torso(b, o, bag)), 'hip', o.low === 'pants' && !o.gm ? swing(0.16, 0.02, -0.14) : undefined],
    head: [0, 0.46 * st.bh, 0, B => {
      face(0, b => {
        let n0 = b.n; b.put(skull(), SK, 0, 0, 0, { gloss: 0.12 }); paint(b, n0, sk)
        if (st.nose) { const [w, h, d] = st.nose, y0 = st.noseY; n0 = b.n; b.put(bump(0, y0, w, h, d), SK, 0, 0, 0, { gloss: 0.12 }); paint(b, n0, (x, y, z) => sk(x, y, z).lerp(pink, 0.3 * Math.max(0, 1 - Math.hypot(x / w, (y - y0) / h)))) } // grows out of the face, no edge
        if (st.freckles) two(s => { for (const [x, y, r] of [[0.085, 0.172, 0.0062], [0.108, 0.158, 0.0054], [0.126, 0.175, 0.0058], [0.148, 0.16, 0.005]]) decal(b, FACE, s * x, y, r, r, 0.0016, mix(SK, '#8a4a2c', 0.5), { rings: 1, seg: 10 }) })
        two(s => {
          n0 = b.n; b.put(EAR(s), SK, s * 0.338, 0.208, -0.004, { r: [-0.1, -s * 0.42, 0], gloss: 0.1 }); paint(b, n0, (x, y, z) => sk(x, y, 0).lerp(pink, 0.4 * smooth(0.042, 0.008, Math.hypot(y - 0.208, (z - 0.01) * 1.3)) * smooth(0.335, 0.35, s * x)))
          if (!st.brow) return; const [by, bl, bw, tilt = 0, up = 0, flat = 0] = st.brow, Y = by + (s > 0 ? up : 0), m = flat ? 0.001 : 0.009
          stroke(B, FACE, [[s * (st.ex - bl), Y - (flat ? 0 : 0.004) + tilt], [s * st.ex, Y + m], [s * (st.ex + bl), Y - (flat ? 0 : 0.006) - tilt]], flat ? bw : taper(bw, 0.45), 0.003, dim(o.hc[0], 0.85), { n: 10 })
        })
      })(B)
      const H = HATS[hat], dome = st.brim && !H[2] ? 0.05 : 0, top = v => { st.head(v); if (dome) v.y += dome * smooth(HY + 0.06, HY + 0.3, v.y) * Math.max(0, 1 - (v.x * v.x + v.z * v.z) / 0.15); return v }; face(0, b => hair(b, o, hat), top, H[2] && press(H))(B); if (H[1]) face(0, b => H[1](b, o), hat === 'crown' ? top : st.brim || st.head)(B)
    }, 'body'],
    eye: [0, EY * st.hs, 0, face(EY, b => EYES[st.eye](b, o, EY, st)), 'head'],
    lid: [0, EY * st.hs, 0, face(EY, b => two(s => arc(b, s * st.ex, EY))), 'head'],
    smile: [0, MY * st.hs, 0, face(MY, b => { const w = st.smile
      if (st.mouth === 'open') { const q = { y0: MY, n: 2.3, shape: (u, v) => [u, v > 0 ? v * 0.22 : v] }; decal(b, FACE, 0, MY + 0.006, 0.033, 0.034, 0.002, '#7a2c2e', q); decal(b, FACE, 0, MY - 0.014, 0.02, 0.0115, 0.0035, '#ee8a80', { y0: MY }); return }
      if (st.mouth === 'o') { decal(b, FACE, 0, MY, 0.019, 0.025, 0.002, '#7a2c2e', { y0: MY, n: 2.3 }); decal(b, FACE, 0, MY - 0.011, 0.012, 0.01, 0.0035, '#ee8a80', { y0: MY, rings: 2 }); return }
      if (st.mouth === 'pout') return stroke(b, FACE, [[-0.02, MY - 0.005], [-0.008, MY + 0.004], [0.008, MY + 0.004], [0.02, MY - 0.005]], taper(0.0072, 0.35), 0.002, '#8a3a34', { y0: MY })
      if (st.mouth === 'grin') { const q = { y0: MY, n: 2.6, shape: (u, v) => [u, v > 0 ? v * 0.25 : v] }; decal(b, FACE, 0, MY + 0.007, 0.046, 0.032, 0.002, '#7a2c2e', q); decal(b, FACE, 0, MY + 0.0055, 0.04, 0.0235, 0.004, '#fffaf0', q); stroke(b, FACE, [[-0.036, MY - 0.005], [0, MY - 0.007], [0.036, MY - 0.005]], 0.0016, 0.005, '#d8c9bd', { y0: MY }); return }
      if (st.mouth === 'tongue') { const q = { y0: MY, n: 2.3, shape: (u, v) => [u, v > 0 ? v * 0.3 : v] }; decal(b, FACE, 0.01, MY - 0.008, 0.0165, 0.027, 0.002, '#ee8a80', { ...q, puff: 0.005 }); stroke(b, FACE, [[0.01, MY - 0.012], [0.01, MY - 0.024]], 0.0016, 0.0075, '#cf6a64', { y0: MY, n: 5 }) }
      if (st.mouth === 'smirk') return stroke(b, FACE, [[-w * 0.75, MY - 0.005], [-w * 0.2, MY - 0.01], [w * 0.5, MY - 0.004], [w * 1.05, MY + 0.016]], taper(0.0072, 0.4), 0.002, '#8a3a34', { y0: MY })
      if (st.mouth === 'cat') return two(s => stroke(b, FACE, [[0, MY + 0.006], [s * 0.007, MY - 0.005], [s * 0.019, MY - 0.008], [s * 0.031, MY + 0.005]], t => 0.0062 * Math.sqrt(Math.max(0.05, 1 - t ** 3)), 0.002, '#8a3a34', { y0: MY })); stroke(b, FACE, [[-w, MY + 0.01], [-w * 0.55, MY - 0.006], [0, MY - 0.012], [w * 0.55, MY - 0.006], [w, MY + 0.01]], taper(0.0068, 0.4), 0.002, '#8a3a34', { y0: MY }) }), 'head'],
    laugh: [0, MY * st.hs, 0, face(MY, b => { const w = st.smile + 0.014, y = MY + 0.008, sh = (u, v) => [u, v > 0 ? v * 0.22 : v], q = { y0: MY, shape: sh, n: 2.3 }; decal(b, FACE, 0, y, w, 0.046, 0.002, '#7a2c2e', q); decal(b, FACE, 0, y - 0.027, w * 0.62, 0.0155, 0.0035, '#ee8a80', { y0: MY }); decal(b, FACE, 0, y - 0.002, w * 0.78, 0.01, 0.0045, '#fffaf0', { y0: MY, n: 4, rings: 2 }) }), 'head'],
    a1: [-0.205 * st.bw, 0.325 * st.bh, 0, arm, 'body', (x, y) => ({ e1: smooth(EL + 0.035, EL - 0.035, y) })], a2: [0.205 * st.bw, 0.325 * st.bh, 0, arm, 'body', (x, y) => ({ e2: smooth(EL + 0.035, EL - 0.035, y) })],
    e1: [0, EL, 0, fore(-1), 'a1'], e2: [0, EL, 0, fore(1), 'a2'],
    l1: [-0.103 * st.bw, 0, 0, leg, 'hip', (x, y) => ({ k1: smooth(KN + 0.04, KN - 0.04, y) })], l2: [0.103 * st.bw, 0, 0, leg, 'hip', (x, y) => ({ k2: smooth(KN + 0.04, KN - 0.04, y) })],
    k1: [0, KN, 0, shoe(-1), 'l1'], k2: [0, KN, 0, shoe(1), 'l2'],
  }
  if (bare) parts.skirt = [0, 0, 0, body(b => skirt(b, o)), 'body', swing(0.5, 0.07, -0.13)]
  if (o.hair === 'tail') { const p = st.head(new THREE.Vector3(0, hat === 'none' || hat === 'crown' ? 0.37 : 0.29, -0.375)).multiplyScalar(st.hs); parts.tail = [p.x, p.y, p.z, b => pony(b, o), 'head'] }
  if (o.gm) parts.tail = [0.09 * st.bw, 0.35 * st.bh, 0.19 * st.bw, b => { b.put(rbox(0.1, 0.22, 0.045, 0.02, 3), '#c8453d', 0, -0.1, 0, { k: 1, to: '#d4534a' }); for (let i = 0; i < 4; i++) b.put(cap(0.01, 0.03, 3, 7), '#dc5d53', -0.036 + i * 0.024, -0.225, 0) }, 'body']
  const f = rig(MAT, parts), p = f.p
  f.hip = HIP; f.chin = HIP + 0.46 * st.bh; f.tall = f.chin + st.head(new THREE.Vector3(0, 0.262 + 0.37, 0)).y * st.hs
  const mood = (t, joy) => { const q = t % 3.9, bl = q < 0.13 ? 0.08 : 1; p.eye.scale.set(1, joy ? 0.001 : bl, joy ? 0.001 : 1); p.lid.scale.setScalar(joy ? 1 : 0.001); p.laugh.scale.setScalar(joy ? 1 : 0.001); p.smile.scale.setScalar(joy ? 0.001 : 1) }
  f.act = (k, t, late = 0) => { // stand, walk, wave, sit
    const a = k === 'walk' ? 1 : 0, D = bare ? 0.5 : 0.72, ph = t * 8.2, s = Math.sin(ph), c = Math.cos(ph), i = 1 - a, w = k === 'wave' ? 1 : 0, br = Math.sin(t * 2) * 0.01 * i
    p.hip.position.y = HIP + (Math.abs(c) * 0.045 - 0.012) * a; p.hip.rotation.y = -s * 0.12 * a; p.body.rotation.set(0.08 * a, s * 0.2 * a, s * 0.035 * a); p.body.scale.set(1 - br, 1 + br, 1 - br)
    p.l1.rotation.set(s * D * a, 0, 0); p.l2.rotation.set(-s * D * a, 0, 0); p.k1.rotation.x = a * (0.1 + 0.95 * Math.max(0, -c)); p.k2.rotation.x = a * (0.1 + 0.95 * Math.max(0, c))
    p.a1.rotation.set(-s * 0.75 * a, 0, -0.3 - Math.sin(t * 2) * 0.03); p.a2.rotation.set(s * 0.75 * a, 0, 0.3 + Math.sin(t * 2) * 0.03 + w * 1.55); p.e1.rotation.set(-0.16 - 0.55 * a, 0, 0.1); p.e2.rotation.set(w ? 0 : -0.16 - 0.55 * a, 0, w ? 0.55 + Math.sin(t * 9) * 0.38 : -0.1)
    p.head.rotation.set(0.02 + Math.sin(t * 0.9) * 0.025 - 0.04 * a, Math.sin(t * 0.55) * 0.13 * i - s * 0.08 * a, Math.sin(t * 0.7) * 0.035 * i - w * 0.09)
    if (p.tail) p.tail.rotation.set(Math.sin(ph * 2 - 0.9) * 0.14 * a + Math.sin(t * 1.7) * 0.03 + (o.gm ? -0.12 - 0.1 * a : 0.12 * a), 0, (Math.sin(ph - 0.7) * 0.22) * a + Math.sin(t * 1.2) * 0.04)
    if (k === 'sit') { const q = Math.sin(t * 2.1) * 0.16; p.l1.rotation.set(-1.42, 0, -0.07); p.l2.rotation.set(-1.42, 0, 0.07); p.k1.rotation.x = 1.0 + q; p.k2.rotation.x = 1.0 - q; p.a1.rotation.set(-0.45, 0, -0.34); p.a2.rotation.set(-0.45, 0, 0.34); p.body.rotation.x = -0.04 }
    mood(t + late, w)
  }
  return f
}

// ---- page ----
const h = (tag, at, ...kids) => { const e = document.createElement(tag); for (const k in at || {}) k.startsWith('on') ? e.addEventListener(k.slice(2), at[k]) : e.setAttribute(k, at[k]); e.append(...kids); return e }
const q = new URLSearchParams(location.search), clean = q.has('clean'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
const GM = { skin: ['#f9cfae', '#fddcbf'], hair: 'short', hc: ['#35292a', '#5a463d'], top: ['#2a2826', '#46423d'], low: 'pants', bc: '#cfc5b2', shoe: PAPER, gm: 1 } // D: the owner's outfit
const PEOPLE = [...LOOKS({ top: ['#3f8078', '#5d9f94'] }), GM, { skin: ['#e2aa7e', '#eebd94'], hair: 'bob', hc: ['#b98545', '#dcae6c'], top: ['#6f93ad', '#93b3c8'], low: 'overall', bc: '#a8584a', shoe: '#f4efe2' }].map((l, i) => ({ ...l, iris: ['#7a5236', '#8a5a2c', '#5b6fa0', '#5f8a5a', '#6a4a3a', '#4f7f86'][i] }))
const WHO = ['코트', '멜빵', '치마', '묶은 머리', 'D 내 캐릭터', '단발'], OWN = [0, 2, 4, 5, 1, 3] // each person's own face
const S = { who: Math.min(5, +q.get('p') || 0), face: q.has('f') ? +q.get('f') : 'own', hat: HATS[q.get('hat')] ? q.get('hat') : 'none', bag: q.get('bag') !== '0', act: q.get('act') || 'stand', view: q.get('v') || 'people', night: q.has('eve'), zoom: q.get('z') || 'body' }
const canvas = h('canvas', { 'aria-label': 'World 캐릭터들을 나란히 세운 3D 화면' }); document.body.append(canvas)
let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true }) } catch (e) { document.body.append(h('p', { class: 'fail' }, '이 브라우저에서 WebGL을 켤 수 없어 3D 화면을 보여줄 수 없습니다.')) }
if (R) {
  R.toneMapping = THREE.LinearToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 200), back = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight()
  sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 34 }); back.position.set(4, 5, -8); scene.add(hemi, sun, sun.target, back)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial()); ground.receiveShadow = true; scene.add(ground)
  const light = () => {
    const n = S.night; U.uNight.value = n ? 1 : 0; const sky = n ? '#b98f8c' : '#dcecea'
    scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 22, 60); ground.material.color.set(n ? '#c4ea9a' : '#a9cf78')
    sun.color.set(n ? '#ffa67e' : '#fff1d8'); sun.intensity = n ? 1.9 : 2.2; sun.position.set(...(n ? [-9, 7, 8] : [-5, 10.5, 9])); back.color.set(n ? '#9fb0ff' : '#fff8ea'); back.intensity = n ? 0.9 : 0.8; hemi.color.set(n ? '#b3acd8' : '#eef3f6'); hemi.groundColor.set(n ? '#b7968f' : '#f0e3c0'); hemi.intensity = n ? 1.7 : 1.8; R.toneMappingExposure = 1.1
  }
  const slots = FACES.map((_, i) => { // nine places: people fill the first six, faces all nine
    const g = new THREE.Group(), b = new Bag(); b.put(lathe([[0.62, -0.02], [0.66, 0.02], [0.62, 0.06], [0, 0.06]], 72, false), '#d6c8aa', 0, 0, 0, { to: '#e6dabd' }); b.mesh(MAT, g)
    const seat = new Bag(); seat.put(rbox(0.56, 1, 0.42, 0.06, 2), WOOD, 0, 0.5, 0, { to: WOODL }); const sm = seat.mesh(MAT, g); scene.add(g)
    const post = new Bag(); post.put(cyl(0.6, 0.6, 1, 56), '#e6dabd', 0, -0.5, 0, { to: '#f3ead4' }); const pm = post.mesh(MAT, g); pm.position.y = -0.01
    const tag = h('button', { type: 'button', class: 'tag', onclick: () => set('view', +S.view ? S.back || 'people' : String(i + 1)) }, h('b', {}, ''), h('span', {}, '')); return { g, sm, pm, tag, f: null, key: '' }
  })
  const many = () => +S.view ? S.back || 'people' : S.view
  const cast = i => many() === 'faces' ? [S.who, i] : [i, S.face === 'own' ? OWN[i] : S.face]
  const dress = () => slots.forEach((s, i) => { // only what is on show is built, and only when it changed
    if (!s.g.visible) return; const [w, f] = cast(i), hat = S.hat === 'none' && w === 4 ? 'beanie' : S.hat, key = [w, f, hat, S.bag].join(); if (key === s.key) return
    if (s.f) { s.g.remove(s.f.group); s.f.group.traverse(o => o.geometry && o.geometry.dispose()) }
    s.key = key; s.f = build({ ...BASE, ...FACES[f] }, PEOPLE[w], hat, S.bag); s.f.group.position.y = 0.06; s.g.add(s.f.group); const H = s.f.hip - 0.085; s.sm.scale.y = H; s.sm.position.y = 0.06
    s.tag.firstChild.textContent = many() === 'faces' ? FACES[f].name : WHO[w]; s.tag.lastChild.textContent = many() === 'faces' ? '' : FACES[f].name
  })
  const rig = { yaw: 0, pitch: 0.12, dist: 8, x: 0, y: 0.75, z: 0 }, want = { ...rig }
  const aim = snap => {
    const a = innerWidth / innerHeight, one = +S.view || 0, near = S.zoom === 'face', n = one ? 1 : S.view === 'faces' ? 9 : 6, rows = one ? 1 : a < 1.3 ? n / 3 : n > 6 ? 2 : 1, per = Math.ceil(n / rows), gap = near ? 1.1 : 1.44, up = near ? 1.82 : 1.95, T = Math.tan(cam.fov * Math.PI / 360)
    let k = 0; slots.forEach((s, i) => { if (!(s.g.visible = one ? one === i + 1 : i < n)) return; const r = rows - 1 - Math.floor(k / per), c = k % per, m = Math.min(per, n - (rows - 1 - r) * per); k++; s.g.position.set((c - (m - 1) / 2) * gap, r * up, -r * 0.9); s.pm.visible = r > 0; s.pm.scale.y = Math.max(0.01, r * up) })
    const c = sun.shadow.camera, e = Math.max(2, per * gap / 2 + 1, rows * up * 0.9); Object.assign(c, { left: -e, right: e, top: e, bottom: -e }); c.updateProjectionMatrix(); const mid = (rows - 1) * up / 2; sun.target.position.y = mid
    const high = ((near && rows === 1 ? 1 : clean ? 1.9 : 2.3) + (rows - 1) * up) / 2 / T * (clean || rows === 1 ? 1 : a < 1.3 ? 1.2 : 1.32), dist = Math.max(high, (per * gap + 0.1) / 2 / T / a) + (rows - 1) * 0.5
    if (S.zoom === 'far') Object.assign(want, { yaw: 0.35, pitch: 0.42, x: 0, y: 0.6 + mid, z: 0, dist: 28 })
    else Object.assign(want, { yaw: one ? 0.28 : 0, pitch: rows > 1 ? 0.04 : near ? 0.03 : 0.1, x: 0, y: (near && rows === 1 ? 1.04 : clean ? 0.68 : rows === 1 ? 0.58 : a < 1.3 ? 0.66 : 0.47) + mid, z: 0, dist })
    dress()
    if (snap && q.has('yaw')) want.yaw = +q.get('yaw'); if (snap) Object.assign(rig, want)
  }
  const ptr = new Map()
  canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 1) { want.yaw -= (e.clientX - p[0]) * 0.008; want.pitch = Math.min(1.3, Math.max(0, want.pitch + (e.clientY - p[1]) * 0.005)) } else if (ptr.size === 2) { const o = [...ptr].find(a => a[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (b > 5) want.dist = Math.min(36, Math.max(1.6, want.dist * a / b)) } p[0] = e.clientX; p[1] = e.clientY })
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => ptr.delete(e.pointerId))
  canvas.addEventListener('wheel', e => { e.preventDefault(); want.dist = Math.min(36, Math.max(1.6, want.dist * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022))) }, { passive: false })

  const rows = [], group = (key, label, list) => { const bs = list.map(([v, n]) => [v, h('button', { type: 'button', onclick: () => set(key, v) }, n)]); rows.push([key, bs]); return h('div', { class: 'grp', role: 'group', 'aria-label': label }, h('span', { class: 'lb' }, label), ...bs.map(b => b[1])) }
  const ui = h('div', { class: 'ui' }, h('header', {}, h('div', { class: 'head' }, h('a', { href: 'index.html', class: 'back' }, '비교 목록')), h('h1', {}, 'World 캐릭터'), h('p', { class: 'note' }, '')),
    ...slots.map(s => s.tag),
    h('div', { class: 'bar' }, group('view', '보기', [['people', '사람 여섯'], ['faces', '표정 아홉']]), group('zoom', '거리', [['body', '전신'], ['face', '얼굴'], ['far', '게임 거리']]), group('act', '동작', [['stand', '서기'], ['walk', '걷기'], ['wave', '인사'], ['sit', '앉기']]), group('face', '표정', [['own', '각자 다르게'], ...FACES.map((f, i) => [i, f.name])]), group('who', '사람', WHO.map((n, i) => [i, n])), group('hat', '모자', Object.keys(HATS).map(k => [k, HATS[k][0]])), group('bag', '가방', [[true, '멤'], [false, '안 멤']]), group('night', '시간', [[false, '낮'], [true, '저녁']])))
  const sync = () => {
    document.body.classList.toggle('far', S.zoom === 'far'); const m = many()
    for (const [k, bs] of rows) { for (const [v, b] of bs) b.setAttribute('aria-pressed', String((k === 'view' ? m : S[k]) === v)); if (k === 'face' || k === 'who') bs[0][1].parentNode.hidden = (k === 'face') === (m === 'faces') }
    ui.querySelector('.note').textContent = +S.view ? '이름표를 다시 누르면 모두 보입니다.' : S.zoom === 'far' ? '섬에서 놀 때와 비슷하게 작게 보이는 거리입니다.' : '이름표를 누르면 한 명만 크게 보입니다. 끌어서 돌려 보세요.'
  }
  function set(k, v) { if (k === 'view' && +v && !+S.view) S.back = S.view; S[k] = v; if (k === 'view' || k === 'zoom') aim(still); else if (k === 'night') light(); else if (k !== 'act') dress(); sync() }
  if (!clean) document.body.append(ui); else document.body.append(h('div', { class: 'ui' }, ...slots.map(s => s.tag)))
  const size = () => { R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); aim(true) }
  addEventListener('resize', size); light(); size(); sync()
  let last = performance.now(), t = +q.get('t') || 1; const V = new THREE.Vector3()
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * (still ? 0 : 1); U.uT.value = t
    const k = 1 - Math.exp(-9 * dt); for (const n in rig) rig[n] += (want[n] - rig[n]) * k
    const c = Math.cos(rig.pitch); cam.position.set(rig.x + Math.sin(rig.yaw) * c * rig.dist, Math.max(0.15, rig.y + Math.sin(rig.pitch) * rig.dist), rig.z + Math.cos(rig.yaw) * c * rig.dist); cam.lookAt(rig.x, rig.y, rig.z); cam.updateMatrixWorld()
    slots.forEach((s, i) => { if ((s.tag.hidden = !s.g.visible)) return; s.f.act(S.act, t, i * 1.37); s.sm.visible = S.act === 'sit'; V.copy(s.g.position).project(cam); const X = V.x; V.copy(s.g.position); V.x += Math.sin(rig.yaw) * 0.72; V.z += Math.cos(rig.yaw) * 0.72; V.project(cam); V.x = X; s.tag.hidden = V.z > 1; s.tag.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,0)` })
    R.render(scene, cam); window.__ready = 1; requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
