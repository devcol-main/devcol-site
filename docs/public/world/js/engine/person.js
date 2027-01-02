// The World person: one body, one rounded-square head, nine faces, four outfits and the owner's. One skinned mesh and one draw call each.
// Drawn at three levels of detail that share one skeleton; the mesh picks a level from its size on screen, and the drawing
// of a level happens between frames. engine/kit.js wraps this as kit.character(). The look was designed in
// automation/world-online/visual-samples (chars.html); this file is the one in use.
import { THREE, PI, detail, fine, N, col, smooth, two, mix, dim, g4, cyl, cone, sph, cap, torus, tube, rbox, lathe, weld, blob, frame, Bag, mesh, rev, spline, clay, rod, V3, melt, org, paint, decal, stroke, lock } from './person-shapes.js'

const PAPER = '#fbf9f3', PAPER2 = '#eae5d9', WOOD = '#c39a6d', WOODL = '#dcb88c', DARK = '#2b1e22', SCARF = '#c8453d', GOLD = '#f0c250', HY = 0.25, IRIS = '#7a5236'
const rng = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

// ---- one material for everybody. fx = glow, gloss, surface (1 knit, .6 woven cloth, .3 hair, 0 smooth) ----
export const personNight = { value: 0 } // 0 day .. 1 night, set by world/daynight.js
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
MAT.customProgramCacheKey = () => 'world-person'
MAT.onBeforeCompile = s => {
  s.uniforms.uNight = personNight; s.uniforms.uRim = { value: new THREE.Color('#fff1e2') }
  s.vertexShader = 'attribute vec3 fx; varying vec3 vFx; varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFx = fx; vL = position;')
  s.fragmentShader = 'varying vec3 vFx; varying vec3 vL; uniform float uNight; uniform vec3 uRim;\n' + NOISE + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
  { float w=vFx.z; float px=max(fwidth(vL.y),max(fwidth(vL.x),fwidth(vL.z)));
    if(w>.9){ float k=smoothstep(.0045,.0012,px); float u=(abs(vL.x)+vL.z)*260.; float v=vL.y*460.+abs(fract(u/6.2832)-.5)*5.; diffuseColor.rgb*=1.-k*(.05+.05*sin(v))-k*.03*cos(u); }
    else if(w>.5){ float k=smoothstep(.004,.001,px); diffuseColor.rgb*=1.+k*.055*sin(vL.y*700.)*sin((vL.x+vL.z)*700.)+.05*(vn(vL.xy*22.+vL.z*9.)-.5); }
    else if(w>.2){ float a=atan(vL.x,vL.z); diffuseColor.rgb*=.93+.16*vn(vec2(a*34.,vL.y*5.))*smoothstep(.02,.004,px)+.03; } }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.16, vFx.y);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vFx.x * 0.1;')
    .replace('#include <opaque_fragment>', '{ float f = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.8); outgoingLight += uRim * (diffuseColor.rgb * .7 + .3) * f * .24 * (1. - .85 * uNight); }\n#include <opaque_fragment>')
}

// ---- bending: draw a part on round forms, then push it through f onto the square ones ----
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

// ---- head ----
const relief = (x, y) => 0.011 * (g4(x - 0.17, 0.09) + g4(x + 0.17, 0.09)) * g4(y - 0.14, 0.075) - 0.008 * (g4(x - 0.125, 0.06) + g4(x + 0.125, 0.06)) * g4(y - 0.245, 0.07) + 0.006 * g4(x, 0.07) * g4(y - 0.06, 0.05) // cheeks, eye hollows, chin
const FACE = (x, y) => 0.33 * Math.sqrt(Math.max(0, 1 - (x / 0.35) ** 2 - ((y - HY) / 0.3135) ** 2)) + relief(x, y)
function skull() { // finer in front, where the face is
  const pos = [], idx = [], I = N(40, 18), J = N(26, 13); for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const u = (i / I - 0.5) * 2 * PI, a = u - 0.4 * Math.sin(u), t = j / J * PI, x = Math.sin(t) * Math.sin(a) * 0.35, y = HY + Math.cos(t) * 0.3135, z = Math.sin(t) * Math.cos(a) * 0.33; pos.push(x, y, z + relief(x, y) * smooth(0, 0.14, z)); if (i && j) { const n = I + 1, d = j * n + i, c = d - 1, b = d - n, e = b - 1; idx.push(e, c, b, b, c, d) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
function bump(cx, cy, w, h, d) { // soft swelling of the face, flush at its rim
  const pos = [], idx = [], R = N(6, 3), K = N(20, 9); for (let j = 0; j <= R; j++) for (let i = 0; i < K; i++) { const r = j / R, a = i / K * 2 * PI, x = cx + Math.cos(a) * r * w, y = cy + Math.sin(a) * r * h; pos.push(x, y, FACE(x, y) + 0.0006 + d * (1 - r * r) ** 2); if (j) { const m = (i + 1) % K, e = (j - 1) * K; idx.push(e + i, e + K + i, e + K + m, e + i, e + K + m, e + m) } } return weld(mesh(pos, idx))
}
function EAR(s) { // a cupped shell, wider at the top; its inner half sits inside the head
  const g = sph(1, 24, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = p.getX(i) * s, y = p.getY(i), z = p.getZ(i), r = Math.hypot(y * 0.95, z - 0.12); let x = o * 0.04; if (o > 0) x -= 0.02 * smooth(0.78, 0.1, r); p.setXYZ(i, s * (x + 0.006), y * 0.06, z * (0.044 + 0.008 * y) - 0.006 * y) } return weld(g)
}
const taper = (w, p = 0.5) => t => w * Math.pow(Math.max(0.02, Math.sin(PI * t)), p)
const arc = (b, x, y) => stroke(b, FACE, [[x - 0.044, y - 0.016], [x - 0.024, y + 0.017], [x, y + 0.027], [x + 0.024, y + 0.017], [x + 0.044, y - 0.016]], taper(0.0095, 0.35), 0.003, DARK, { y0: y }) // closed, happy eye
function eyes(b, o, y0, st) { // tall rounded bars, like the gap in the logo
  two(s => {
    if (st.wink && s > 0) return arc(b, st.ex, y0)
    const k = st.es || 1, x = s * st.ex, y = st.eyeY, D = col(DARK), I = mix(DARK, o.iris, 0.75), q = { y0, gloss: 1 }
    const cut = st.lidCut, sq = st.pn > 5, shape = cut ? (u, v) => [u, Math.min(v, cut)] : undefined
    decal(b, FACE, x, y, 0.029 * k, 0.056 * k, 0.002, DARK, { ...q, n: st.pn || 3, puff: 0.009, shape, tone: (u, v) => D.clone().lerp(I, smooth(-0.15, -1, v)) }); decal(b, FACE, x + 0.006 * k, y + (cut ? 0.006 : 0.027) * k, 0.0105 * k, (sq ? 0.0115 : 0.014) * k, 0.0125, '#ffffff', { ...q, n: sq ? 6 : 2.6, rings: 2, seg: 20, glow: 2 })
    if (cut) stroke(b, FACE, [[x - s * 0.035 * k, y + 0.056 * k * cut - 0.001], [x, y + 0.056 * k * cut + 0.003], [x + s * 0.04 * k, y + 0.056 * k * cut - 0.001]], taper(0.0078, 0.3), 0.007, DARK, { y0, n: 10 })
  })
}

// ---- hair ----
const scalp = (a, t, r) => { const d = new THREE.Vector3(Math.sin(t) * Math.sin(a) * 1.07, Math.cos(t), Math.sin(t) * Math.cos(a) * 1.04); return [new THREE.Vector3(d.x * r, 0.262 + d.y * r, d.z * r - 0.012), d.normalize()] }
const F1 = (a, x, y) => smooth(x, y, a)
const EDGE = { // lower edge by angle from the face
  short: a => { const s = Math.abs(a); return 0.9 * (1 - F1(s, 0.7, 1.05)) + 1.16 * F1(s, 0.7, 1.05) + 0.5 * F1(s, 1.5, 2.5) },
  bob: a => { const s = Math.abs(a); return 0.95 + 1.13 * F1(s, 0.68, 0.95) },
  tail: a => { const s = Math.abs(a); return 1.02 + 0.33 * F1(s, 0.7, 1.15) + 0.42 * F1(s, 1.5, 2.9) },
}
function shell(edge) {
  const I = N(48, 20), J = N(9, 5), R = 0.35, pos = [], idx = []
  for (let j = 0; j <= J + 2; j++) for (let i = 0; i <= I; i++) { const a = (i / I - 0.5) * 2 * PI, q = Math.min(1, j / J), [p] = scalp(a, edge(a) * (j > J ? (j === J + 1 ? 1.015 : 0.97) : q), (j > J ? (j === J + 1 ? 0.338 : 0.305) : R) * (1 + 0.007 * Math.cos(a * 16) * smooth(0.25, 1, q) * +fine())); pos.push(p.x, p.y, p.z); if (i && j) { const n = I + 1, d = j * n + i, c = d - 1, b = d - n, e = b - 1; idx.push(e, c, b, b, c, d) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g)
}
function hair(b, o, hat) {
  if (o.hair === 'none') return
  const [c, hi] = o.hc, L = (a0, t0, a1, t1, w, q = {}) => lock(b, t => { const e = q.sweep ? t ** q.sweep : t; return scalp(a0 + (a1 - a0) * e, t0 + (t1 - t0) * t, 0.351 + (q.lift || 0.012) * Math.sin(PI * t) + (q.flick || 0) * t ** 3) }, w, q.h || 0.026, c, hi, q)
  if (o.hair === 'curly') {
    const r = rng(5), A = col(c), B = col(hi); b.put(shell(EDGE.short), c, 0, 0, 0, { k: 0.3 })
    for (let i = 0; i < 66; i++) { const y = 1 - (i + 0.5) / 66 * 1.52, a = i * 2.39996, q = Math.sqrt(1 - y * y), fr = Math.cos(a); if (fr > 0.3 && y < 0.46 - 0.1 * Math.abs(Math.sin(a))) continue; const s = 0.068 + r() * 0.03, n0 = b.n; b.put(sph(s, 12, 8), c, Math.sin(a) * q * 0.368, 0.265 + y * 0.345, fr * q * 0.355 - 0.02, { s: [1, 0.92, 1], r: [r() * 3, r() * 3, 0], k: 0.3, gloss: 0.25 }); const Y = 0.265 + y * 0.345; paint(b, n0, (u, v) => A.clone().lerp(B, smooth(-0.3, 1, (v - Y) / s))) } return
  }
  b.put(shell(EDGE[o.hair === 'long' ? 'bob' : o.hair === 'bun' ? 'tail' : o.hair]), c, 0, 0, 0, { to: mix(c, hi, 0.5), k: 0.3, gloss: 0.2 })
  if (o.hair === 'short') {
    for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * 0.36, e = Math.abs(i - 4) / 4; L(PI + (a - PI) * 0.8, 0.8, a, 2.1 - 0.22 * e - (i % 2) * 0.07, 0.082, { flick: 0.004 + (i % 2) * 0.008, h: 0.024, tip: 0.45 }) } // nape
    two(s => { for (const [a, t, w, f] of [[1.2, 1.62, 0.046, 0.002], [1.42, 1.5, 0.068, 0.012], [1.72, 1.62, 0.076, 0.008], [2.02, 1.78, 0.08, 0.01]]) L(s * (a + 0.2), 0.55, s * a, t, w * 1.12, { flick: f, h: 0.024, tip: 0.45 }) }) // over and behind the ear
    for (let i = 0; i < 7; i++) { const a = PI + (i - 3) * 0.56; L(PI + (a - PI) * 0.75, 0.2, a, 1.52 + (i % 2) * 0.13, 0.105, { flick: 0.012, h: 0.032, lift: 0.018 }) } // crown
    two(s => L(s * 1.3, -0.12, s * 1.5, 1.36, 0.1, { flick: 0.01, lift: 0.024, h: 0.034, root: 0.2 })) // closes the parting
    for (const [a, t, w, f] of [[1.2, 1.4, 0.08, 0.012], [0.9, 1.28, 0.084, 0.018], [0.64, 1.17, 0.07, 0.024], [0.44, 1.1, 0.07, 0.026]]) L(0.5, 0.12, a, t, w, { flick: f, sweep: 0.8, lift: 0.018, h: 0.034 })
    for (const [a, t, w, f] of [[-1.2, 1.44, 0.088, 0.01], [-0.88, 1.36, 0.096, 0.016], [-0.53, 1.28, 0.1, 0.022], [-0.15, 1.21, 0.098, 0.026], [0.21, 1.14, 0.084, 0.028]]) L(0.52, 0.1, a, t, w, { flick: f, sweep: 0.75, lift: 0.022, h: 0.036 })
  }
  if (o.hair === 'bob' || o.hair === 'long') {
    for (let i = 0; i < 13; i++) { const a = PI - 2.1 + i * 0.35; L(a * 0.96 + 0.12, 0.2, a, 2.16, 0.088, { tip: 1, flick: -0.012, lift: 0.03, h: 0.022 }) }
    two(s => { L(s * 0.55, 0.3, s * 0.92, 2.1, 0.062, { tip: 0.7, flick: -0.004, lift: 0.034, h: 0.03, sweep: 0.6 }) })
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.235; L(a * 0.5, 0.2, a, 1.2 + 0.03 * Math.abs(i - 3) + (i % 2) * 0.015, 0.06, { tip: 1, flick: 0.008, lift: 0.018, h: 0.024 }) }
  }
  if (o.hair === 'long') { // falls from the crown over the shoulders
    for (let i = 0; i < 9; i++) { const A = PI + (i - 4) * 0.4, e = Math.abs(i - 4) / 4; lock(b, t => { const k = Math.min(1, t / 0.62), [p, n] = scalp(A, 0.35 + 1.5 * k, 0.37 + 0.012 * Math.sin(PI * t)); if (t > 0.62) { p.y -= (t - 0.62) / 0.38 * (0.3 - 0.06 * e - (i % 2) * 0.035); n.y *= 0.3; n.normalize() } return [p, n] }, 0.1, 0.03, c, hi, { n: 16, tip: 0.5 }) }
  }
  if (o.hair === 'bun') { const low = hat !== 'none' && hat !== 'crown', [p] = scalp(PI, low ? 1.5 : 0.72, 0.42); b.put(sph(0.125, 18, 12), c, p.x, p.y, p.z, { s: [1, 0.92, 0.95], to: hi, k: 0.3, gloss: 0.25 }); const [q] = scalp(PI, low ? 1.5 : 0.72, 0.345); b.put(torus(0.075, 0.022, 7, 18), o.top[1], q.x, q.y, q.z, { r: [low ? 0.1 : -0.85, 0, 0], k: 0.6 }) }
  if (o.hair === 'tail' || o.hair === 'bun') {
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
const ribs = (r, n, k) => fine() ? (y, a) => r(y) * (1 + k * Math.cos(a * n)) : r
const HATS = {
  none: [],
  cap: [(b, o) => {
    const H = o.hatc || '#c8453d', H1 = mix(H, '#ffffff', 0.14), H2 = dim(H, 0.8)
    b.rot(0, 0.28, -0.02, [-0.16, 0, 0], () => { const q = { s: [1.05, 1, 1.03], k: 0.6 }; b.put(new THREE.SphereGeometry(0.41, N(40, 16), N(14, 6), 0, 2 * PI, 0, 1.33), H, 0, 0, 0, { ...q, to: H1 }); for (let i = 0; i < 3; i++) b.put(torus(0.4105, 0.0045, 5, 30, PI - 0.52).rotateZ(0.26), H2, 0, 0, 0, { s: [1.05, 1, 1.03], r: [0, i * PI / 3 + PI / 6, 0] }); b.put(torus(0.398, 0.016, 7, 44), dim(H, 0.9), 0, 0.098, 0, { r: [PI / 2, 0, 0], s: [1.05, 1.03, 1], k: 0.6 }); b.put(sph(0.026, 12, 8), H2, 0, 0.412, 0, { s: [1, 0.6, 1] }) })
    bend(b => { b.put(sph(0.25, 32, 12), dim(H, 0.9), 0, 0.47, 0.4, { s: [1.1, 0.1, 0.9], r: [0.2, 0, 0], k: 0.6, to: H }) }, v => { v.y -= 0.75 * v.x * v.x; return v })(b); b.rot(0, 0.568, 0.283, [-0.76, 0, 0], () => b.put(frame(0.11, 0.11, 0.028, 0.022, 0.02, 0.004, 1), PAPER))
  }, 0.37, 0.16],
  beanie: [(b, o) => {
    const B1 = o.hatc || '#3a86d9', B2 = mix(B1, '#ffffff', 0.2), B3 = '#f2e3c4'
    b.rot(0, 0.28, -0.03, [-0.2, 0, 0], () => { const R = y => 0.402 * Math.sqrt(Math.max(0, 1 - (y / 0.44) ** 2.3)) + 0.004, q = { s: [1.05, 1, 1.03], k: 1 }; b.put(rev(ribs(R, 30, 0.014), 0.07, 0.438, 10, 90), B1, 0, 0, 0, { ...q, to: B2 }); b.put(rev(ribs(y => 0.385 + 0.036 * Math.pow(Math.max(0, 1 - ((y - 0.11) / 0.065) ** 4), 0.5), 30, 0.014), 0.046, 0.174, 5, 90), B3, 0, 0, 0, q); b.put(blob(0.088, 3, 0.16, 3, 9), B3, 0, 0.485, 0, { k: 0.6 }) })
  }, 0.335, 0.2],
  straw: [b => b.rot(0, 0.41, -0.03, [-0.12, 0, 0], () => { const pts = []; for (let i = 0; i <= 12; i++) pts.push([0.4 + i * 0.022, 0.03 - 0.045 * (i / 12) ** 2 + (i % 2) * 0.006]); b.put(lathe([[0.3, -0.02], [0.66, -0.045], [0.672, -0.025], ...pts.reverse().slice(1), [0.4, 0.06], [0.392, 0.16], [0.35, 0.245], [0.24, 0.285], [0, 0.295]], 56), '#d9b064', 0, 0, 0, { to: '#f0d08c', k: 1 }); b.put(rev(y => 0.41 + 0.008 * Math.sin((y - 0.03) / 0.07 * PI), 0.03, 0.1, 5, 48), '#4f8580', 0, 0, 0, { k: 0.6 }); two(s => b.put(sph(0.04, 12, 8), '#5d9790', 0.41, 0.065, 0.03 + s * 0.035, { s: [0.4, 0.7, 1.1], k: 0.6 })); b.put(sph(0.02, 10, 8), '#3f6f6a', 0.425, 0.065, 0.03) }), 0.39, 0.12],
  crown: [b => { const q = { gloss: 0.75 }; b.put(cyl(0.262, 0.245, 0.11, 40, true), '#e6b23c', 0, 0.63, -0.02, q); b.put(cyl(0.24, 0.225, 0.11, 40), '#a93a33', 0, 0.622, -0.02, { k: 0.6 }); for (const y of [0.578, 0.684]) b.put(torus(y < 0.6 ? 0.246 : 0.261, 0.013, 8, 44), '#f4cf6a', 0, y, -0.02, { r: [PI / 2, 0, 0], ...q }); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; b.put(cone(0.056, 0.12, 16), '#f0c456', Math.sin(a) * 0.25, 0.745, Math.cos(a) * 0.25 - 0.02, { ...q, s: [1, 1, 0.5], r: [0, a, 0] }); b.put(sph(0.021, 12, 8), '#fff1c4', Math.sin(a) * 0.25, 0.81, Math.cos(a) * 0.25 - 0.02, q); b.put(sph(0.022, 12, 8), i % 2 ? '#4f8580' : '#c8453d', Math.sin(a) * 0.256, 0.63, Math.cos(a) * 0.256 - 0.02, { gloss: 1 }) } }],
}
const press = ([, line, tilt]) => v => { const x = v.x / 1.07, y = v.y - 0.262, z = (v.z + 0.012) / 1.04, r = Math.hypot(x, y, z), s = smooth(-0.035, 0.03, v.y - line - tilt * v.z), k = r > 0.345 ? 1 + (0.345 / r - 1) * s : 1; v.x *= k; v.y = 0.262 + y * k; v.z = (v.z + 0.012) * k - 0.012; return v }

// ---- body and head ----
const square = (n, m) => v => { const r = Math.hypot(v.x, v.z); if (r > 1e-4) { const k = m * r / Math.pow(Math.abs(v.x) ** n + Math.abs(v.z) ** n, 1 / n); v.x *= k; v.z *= k } return v }
const block = (n, m, sx = 1, sy = 1) => ({ // squared head of power n
  head: v => { const x = v.x / 0.35, y = (v.y - HY) / 0.3135, z = v.z / 0.33, a = Math.hypot(x, y, z); if (a < 1e-4) return v; const k = m * a / Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n, 1 / n); v.x *= k * sx; v.z *= k; v.y = HY + (v.y - HY) * k * sy; return v },
  brim: v => { // the same square, but every level ring stays level: for hats and bands
    const r = Math.hypot(v.x, v.z), y = v.y - HY; if (r < 1e-4 && Math.abs(y) < 1e-4) return v
    const q = r < 1e-4 ? 1 : r / Math.pow(Math.abs(v.x) ** n + Math.abs(v.z) ** n, 1 / n), k = (m + 0.025) * Math.hypot(r, y) / Math.pow(r ** n + Math.abs(y) ** n, 1 / n); v.x *= q * k * sx; v.z *= q * k; v.y = HY + y * k * sy; return v },
})
const BASE = { hs: 1.02, leg: -0.02, bw: 1.05, bh: 0.95, arm: -0.02, limb: square(3, 0.95), ...block(4, 0.935) }

// ---- faces: what may differ between people on the same head ----
// brow: height, half length, half width, tilt (+ worried, - stern), lift of one side, straight
const PLAIN = { ex: 0.13, eyeY: 0.224, mouthY: 0.132, smile: 0.029, brow: [0.325, 0.024, 0.0085], nose: [0.024, 0.02, 0.0095], noseY: 0.178, blush: 1 }
export const FACES = {
  plain: PLAIN,
  logo: { ...PLAIN, pn: 7, es: 1.02, ex: 0.136, mouthY: 0.128, smile: 0.034, brow: [0.322, 0.03, 0.0125, 0, 0, 1], nose: null, blush: 0.45 },
  rascal: { ...PLAIN, lidCut: 0.52, es: 1.1, mouthY: 0.124, smile: 0.036, mouth: 'smirk', brow: [0.308, 0.028, 0.0095, -0.007, 0.026], freckles: 1, blush: 0.8 },
  happy: { ...PLAIN, es: 0.84, ex: 0.146, eyeY: 0.214, mouthY: 0.148, mouth: 'open', brow: [0.3, 0.018, 0.008], nose: null, blush: 1.3 },
  aloof: { ...PLAIN, lidCut: 0.3, es: 1.1, ex: 0.132, eyeY: 0.228, mouthY: 0.13, mouth: 'pout', brow: [0.318, 0.03, 0.007, 0.004], blush: 0.9 },
  bold: { ...PLAIN, es: 1.02, mouthY: 0.14, mouth: 'grin', brow: [0.313, 0.032, 0.0125, -0.013], blush: 0.7 },
  wow: { ...PLAIN, es: 1.16, ex: 0.136, eyeY: 0.226, mouthY: 0.122, mouth: 'o', brow: [0.36, 0.024, 0.0085], noseY: 0.17, blush: 0.9 },
  shy: { ...PLAIN, es: 0.96, ex: 0.136, eyeY: 0.21, mouthY: 0.126, smile: 0.019, brow: [0.303, 0.024, 0.008, 0.012], noseY: 0.166, blush: 1.9 },
  wink: { ...PLAIN, es: 1.06, wink: 1, mouthY: 0.136, smile: 0.034, mouth: 'tongue', brow: [0.322, 0.025, 0.009, 0, -0.012], blush: 1.1 },
}

// ---- clothes and hands ----
const PALM = rod(V3(0, 0.012, 0), V3(0, -0.04, 0.004), 0.041, 0.037), THUMB = rod(V3(0, 0.004, 0.02), V3(0, -0.012, 0.056), 0.021, 0.0185)
const MITT = () => clay(p => { const x = p.x; p.x *= 1.28; const d = melt(PALM(p), THUMB(p), 0.03); p.x = x; return d }, 0.12, 28, 22)
const TORSO = spline([[0.2, -0.1], [0.236, -0.06], [0.246, 0.04], [0.226, 0.2], [0.172, 0.33], [0.105, 0.41], [0.08, 0.45]])
const COAT = spline([[0.25, -0.14], [0.262, -0.09], [0.257, 0.04], [0.233, 0.2], [0.176, 0.33], [0.108, 0.41], [0.08, 0.45]])
const PANTS = spline([[0.19, -0.1], [0.236, -0.06], [0.262, 0.03], [0.258, 0.11], [0.25, 0.14]])
const on = r => (x, y) => Math.sqrt(Math.max(0, r(y) ** 2 - x * x))
const over = o => o.wear === 'overalls'
function torso(b, o) {
  const [T, T2] = o.top, K = { k: 0.6 }, CT = on(COAT), TS = on(TORSO), line = dim(T, 0.62), ring = (r, y, t, c, q = {}) => b.put(torus(r, t, 6, 32), c, 0, y, 0, { r: [PI / 2, 0, 0], k: 0.6, ...q })
  if (o.wear === 'coat') { // wool coat
    b.put(rev(COAT, -0.13, 0.43, 14, 32), T, 0, 0, 0, { ...K, to: T2 }); ring(0.25, -0.125, 0.016, T2); stroke(b, CT, [[0.045, 0.36], [0.048, 0.2], [0.048, 0.04], [0.045, -0.12]], t => 0.0042, 0.002, line, { n: 16 })
    for (const y of [0.27, 0.165, 0.06]) { const z = CT(0, y); b.put(cyl(0.021, 0.023, 0.013, 18), PAPER, 0, y, z + 0.004, { r: [PI / 2 - 0.12, 0, 0], gloss: 0.5 }); if (fine()) two(s => b.put(sph(0.004, 6, 5), '#a89a84', s * 0.006, y, z + 0.0115)) }
    two(s => { decal(b, CT, s * 0.142, -0.005, 0.05, 0.05, 0.001, T, { n: 5, puff: 0.011, k: 0.6, to: T2 }); decal(b, CT, s * 0.142, 0.042, 0.055, 0.019, 0.006, T2, { n: 4, puff: 0.012, k: 0.6 }) })
    b.put(rev(ribs(y => 0.112 + 0.052 * Math.pow(Math.max(0, 1 - ((y - 0.405) / 0.056) ** 2), 0.5), 17, 0.018), 0.35, 0.46, 6, 68), T2, 0, 0, 0, { k: 1, to: mix(T2, '#ffffff', 0.12) }) // rolled knit collar
  } else {
    b.put(rev(TORSO, over(o) ? 0.04 : -0.1, 0.43, 13, 32), T, 0, 0, 0, { k: over(o) ? 1 : 0.6, to: T2 }); if (o.wear !== 'owner') b.put(rev(ribs(y => 0.1 + 0.04 * Math.pow(Math.max(0, 1 - ((y - 0.405) / 0.045) ** 2), 0.5), 15, 0.018), 0.362, 0.448, 5, 60), T2, 0, 0, 0, { k: 1 })
  }
  if (o.wear === 'hoodie' || o.wear === 'owner') { // hood at the back, one wide pocket, two cords
    ring(0.222, -0.088, 0.026, T2, { k: 1 }); decal(b, TS, 0, 0.005, 0.125, 0.062, 0.001, T2, { puff: 0.014, k: 0.6, shape: (u, v) => [u * (v > 0 ? 1 - 0.38 * v : 1), v], n: 5 }); b.put(sph(0.17, 26, 16), T, 0, 0.35, -0.13, { s: [1, 0.62, 0.72], r: [0.35, 0, 0], k: 0.6, to: T2 })
    if (o.wear === 'owner') { // the small square of the logo and a knitted scarf
      b.rot(-0.095, 0.2, TS(0.095, 0.2) + 0.002, [-0.14, -0.42, 0], () => b.put(frame(0.075, 0.075, 0.02, 0.016, 0.014, 0.003, 1), PAPER)); b.put(rev(ribs(y => 0.118 + 0.072 * Math.pow(Math.max(0, 1 - ((y - 0.39) / 0.068) ** 2), 0.5), 18, 0.02), 0.324, 0.456, 7, 72), SCARF, 0, 0, 0, { k: 1, to: '#dc5d53' })
    } else two(s => b.put(cap(0.008, 0.1, 3, 7), PAPER, s * 0.045, 0.27, TS(0.045, 0.27) + 0.006, { r: [-0.25, 0, s * 0.06] }))
  }
  if (o.wear === 'overalls') {
    const P = o.bc, P2 = mix(P, '#ffffff', 0.16), D = dim(P, 0.62), S = on(y => Math.max(PANTS(Math.min(0.14, y)), TORSO(y) + 0.014)); b.put(rev(PANTS, -0.1, 0.14, 7, 32), P, 0, 0, 0, { ...K, to: P2 }); ring(0.247, 0.135, 0.011, P2)
    decal(b, S, 0, 0.19, 0.118, 0.105, 0.004, P, { n: 6, puff: 0.014, k: 0.6, rings: 6, seg: 36, to: P2 }); decal(b, S, 0, 0.17, 0.062, 0.05, 0.019, P2, { n: 5, puff: 0.007, k: 0.6 }); stroke(b, S, [[-0.055, 0.2], [0, 0.198], [0.055, 0.2]], 0.0028, 0.026, D); stroke(b, S, [[0, 0.07], [0.002, 0], [0, -0.06]], 0.0035, 0.003, D); two(s => stroke(b, S, [[s * 0.1, 0.1], [s * 0.15, 0.06], [s * 0.2, 0.055]], 0.0035, 0.003, D))
    two(s => { b.put(tube([[s * 0.088, 0.265, 0.205], [s * 0.1, 0.33, 0.163], [s * 0.112, 0.392, 0.05], [s * 0.1, 0.36, -0.11], [s * 0.06, 0.24, -0.212], [s * 0.03, 0.12, -0.25]], 0.021, 18, 6), P, 0, 0, 0, K); b.put(cyl(0.021, 0.023, 0.014, 18), GOLD, s * 0.088, 0.262, 0.243, { r: [PI / 2 - 0.3, 0, 0], gloss: 0.8 }) })
  }
  if (o.wear === 'skirt') { b.put(rev(y => 0.23, 0.05, 0.1, 2, 40), dim(o.bc, 0.7), 0, 0, 0, K); two(s => { b.put(sph(0.05, 16, 12), o.bc, s * 0.05, 0.362, 0.152, { s: [1.15, 0.78, 0.5], r: [0, s * 0.2, s * 0.35], k: 0.6 }); b.put(sph(0.03, 12, 8), o.bc, s * 0.026, 0.315, 0.178, { s: [0.6, 1.3, 0.35], r: [0, 0, s * 0.35], k: 0.6 }) }); b.put(sph(0.02, 12, 8), dim(o.bc, 0.8), 0, 0.36, 0.175, K); for (const y of [0.25, 0.17]) b.put(sph(0.014, 10, 8), '#d9c9a8', 0, y, TS(0, y), { s: [1, 1, 0.6], gloss: 0.5 }) }
}
function skirt(b, o) { // pleats
  const P = fine() ? 0.035 : 0, R = spline([[0.355, -0.15], [0.345, -0.11], [0.285, 0], [0.236, 0.09]]); b.put(rev((y, a) => R(y) * (1 + P * smooth(0.09, -0.12, y) * Math.cos(a * 18)), -0.15, 0.09, 8, 108), o.bc, 0, 0, 0, { k: 0.6, to: mix(o.bc, '#ffffff', 0.1) })
  b.put(rev((y, a) => R(y) * (1.006 + P * smooth(0.09, -0.12, y) * Math.cos(a * 18)), -0.125, -0.108, 1, 108), PAPER2, 0, 0, 0, { k: 0.6 })
}
function pack(b, big, owner) {
  const [W1, W2, W3] = owner ? [PAPER2, '#d9d2c3', PAPER] : [WOODL, WOOD, '#ecd2a8'], k = big ? 1.12 : 0.9, q = { k: 0.6 }
  b.in(0, 0.18 * (1 - k), -0.2 * (1 - k), 0, k, () => { b.put(rbox(0.34, 0.35, 0.18, 0.085, 3), W1, 0, 0.18, -0.285, { ...q, to: mix(W1, '#ffffff', 0.15) }); b.put(rbox(0.3, 0.15, 0.19, 0.07, 2), W2, 0, 0.3, -0.292, q); b.put(rbox(0.22, 0.15, 0.09, 0.042, 2), W3, 0, 0.1, -0.375, q); b.put(rbox(0.2, 0.05, 0.095, 0.022, 2), W2, 0, 0.165, -0.378, q); b.put(rbox(0.035, 0.05, 0.02, 0.008, 1), GOLD, 0, 0.14, -0.426, { gloss: 0.8 }); two(s => { b.put(rbox(0.03, 0.12, 0.014, 0.006, 1), dim(W2, 0.75), s * 0.085, 0.24, -0.387); b.put(rbox(0.04, 0.03, 0.016, 0.007, 1), GOLD, s * 0.085, 0.215, -0.392, { gloss: 0.8 }) }); b.put(torus(0.035, 0.011, 7, 16, PI), W2, 0, 0.365, -0.27) })
  if (big) { b.put(cap(0.055, 0.24, 6, 18), owner ? SCARF : '#8fa98b', 0, 0.42, -0.3, { r: [0, 0, PI / 2], k: 1 }); two(s => b.put(torus(0.057, 0.01, 7, 20), W2, s * 0.085, 0.42, -0.3, { r: [0, PI / 2, 0] })) }
  two(s => b.put(tube([[s * 0.1, 0.33, -0.25], [s * 0.115, 0.385, -0.14], [s * 0.13, 0.405, -0.04], [s * 0.15, 0.345, 0.12], [s * 0.172, 0.22, 0.188], [s * 0.2, 0.08, 0.16], [s * 0.25, 0.03, 0.02], [s * 0.225, 0.06, -0.14], [s * 0.12, 0.1, -0.275]], 0.019, 20, 6), W2, 0, 0, 0, q))
}
const swing = (k, y1, y0) => (x, y) => { const t = smooth(y1, y0, y) * k, s = smooth(-0.07, 0.07, x); return { l1: t * (1 - s), l2: t * s } } // cloth follows the thighs


const EYE_Y = PLAIN.eyeY, MOUTH_Y = PLAIN.mouthY

// The drawing of every bone for one look: { bone: [draw(bag), weigh?] }. Places come from BONES.
function parts(o) {
  const st = { ...BASE, ...o.face }, hat = o.hat
  const [SK, SK2] = o.skin, L = st.leg, A = st.arm, EY = st.eyeY, MY = st.mouthY, pink = mix(SK, '#f0604f', 0.5), bare = o.wear === 'skirt'
  const body = fn => bend(fn, v => { st.limb(v); v.x *= st.bw; v.y *= st.bh; v.z *= st.bw; return v }), limb = fn => bend(fn, st.limb)
  const face = (y, fn, by = st.head, pre) => bend(fn, v => { v.y += y; if (pre) pre(v); by(v).multiplyScalar(st.hs); v.y -= y * st.hs; return v })
  const at = (y, rest, fn) => b => b.in(0, (y - rest) * st.hs, 0, 0, 1, () => face(y, fn)(b)) // the bone rests at one height for every face
  const EL = -0.115 - A / 2, WR = -0.225 - A, KN = -0.115 - L / 2, FT = -0.33 - L // joints, measured from the shoulder and the hip
  const sk = (x, y, z) => { const q = col(SK).clone().lerp(col(SK2), smooth(0, 0.5, y)); if (z > 0) q.lerp(pink, 0.8 * st.blush * (g4(x - st.ex - 0.085, 0.062) + g4(x + st.ex + 0.085, 0.062)) * g4(y - st.mouthY - 0.014, 0.045)); return q.lerp(dim(SK, 0.8), 0.5 * smooth(0.02, -0.06, y)) }
  const arm = limb(b => { b.put(rev(y => 0.064 + 0.01 * g4(y + 0.02, 0.05) + 0.006 * smooth(EL, WR, y) + 0.0025 * Math.sin((y - EL) * 150) * g4(y - EL, 0.035), WR, 0.045, 11, 16), o.top[0], 0, 0, 0, { to: o.top[1], k: over(o) ? 1 : 0.6 }); b.put(sph(0.066, 14, 8), o.top[1], 0, 0.025, 0, { k: over(o) ? 1 : 0.6 }) })
  const fore = s => b => { // cuff and a mitten hand, one piece
    limb(b => b.put(rev(ribs(y => 0.06 + 0.019 * Math.pow(Math.max(0, 1 - ((y - WR + EL) / 0.026) ** 4), 0.5), 10, 0.014), WR - EL - 0.026, WR - EL + 0.026, 4, 40), o.top[1], 0, 0, 0, { k: 1 }))(b)
    b.put(MITT(), SK, 0, WR - EL - 0.046, 0.002, { to: SK2, r: [-0.12, 0, s * 0.1] })
  }
  const leg = limb(b => { if (bare) { b.put(rev(y => 0.07 + 0.007 * g4(y + 0.15, 0.05), FT + 0.06, 0.03, 12, 20), SK, 0, 0, 0, { to: SK2 }); b.put(rev(ribs(y => 0.076 + 0.006 * smooth(FT + 0.14, FT + 0.16, y), 11, 0.015), FT + 0.05, FT + 0.165, 5, 44), PAPER, 0, 0, 0, { k: 1 }) } else { b.put(rev(y => 0.082 + 0.006 * g4(y, 0.06) + 0.003 * Math.sin((y - KN) * 130) * g4(y - KN, 0.04), FT + 0.07, 0.04, 10, 16), o.bc, 0, 0, 0, { to: mix(o.bc, '#ffffff', 0.07), k: 0.6 }); b.put(rev(y => 0.083 + 0.012 * Math.pow(Math.max(0, 1 - ((y - FT - 0.095) / (over(o) ? 0.026 : 0.014)) ** 4), 0.5), FT + (over(o) ? 0.069 : 0.081), FT + (over(o) ? 0.121 : 0.109), 4, 18), over(o) ? mix(o.bc, '#ffffff', 0.3) : dim(o.bc, 0.88), 0, 0, 0, { k: 0.6 }) } })
  const shoe = () => b => {
    const y = FT - KN, c = o.shoe, lite = mix(c, '#ffffff', 0.22), pale = col(c).getHSL({}).l > 0.7, sole = pale ? '#e2d8c4' : PAPER2, n = 2.9, out = (r, ang) => r / Math.pow(Math.abs(Math.sin(ang)) ** n + Math.abs(Math.cos(ang)) ** n, 1 / n), q = { s: [0.096, 1, 0.152] }
    const up = spline([[0.97, 0.03], [0.985, 0.05], [0.93, 0.085], [0.76, 0.115], [0.5, 0.135], [0.1, 0.146]]); b.put(rev((v, a) => out(up(v), a), 0.028, 0.146, 8, 24), c, 0, y, 0.036, { ...q, to: lite, gloss: 0.28 }); b.put(rev((v, a) => out(0.9 + 0.13 * Math.pow(Math.max(0, 1 - ((v - 0.021) / 0.022) ** 4), 0.5), a), 0, 0.042, 4, 24), sole, 0, y, 0.036, q)
    b.put(rev((v, a) => 0.07 + 0.017 * Math.pow(Math.max(0, 1 - ((v - 0.118) / 0.026) ** 2), 0.5), 0.092, 0.144, 5, 18), lite, 0, y, 0, { gloss: 0.2 })
    if (fine()) for (const [z, v] of [[0.082, 0.137], [0.108, 0.126]]) b.put(cap(0.0075, 0.05, 4, 8), pale ? '#c8453d' : PAPER, 0, y + v, z, { r: [0.4, 0, PI / 2] })
  }
  const out = {
    body: [body(b => { torso(b, o); if (o.pack !== 'none') pack(b, o.pack === 'big', o.wear === 'owner') }), o.wear === 'coat' ? swing(0.16, 0.02, -0.14) : undefined],
    head: [B => {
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
      const H = HATS[hat], dome = H[1] ? 0 : 0.05, top = v => { st.head(v); if (dome) v.y += dome * smooth(HY + 0.06, HY + 0.3, v.y) * Math.max(0, 1 - (v.x * v.x + v.z * v.z) / 0.15); return v }; face(0, b => hair(b, o, hat), top, H[1] && press(H))(B); if (H[0]) face(0, b => H[0](b, o), hat === 'crown' ? top : st.brim)(B)
    }],
    eye: [at(EY, EYE_Y, b => eyes(b, o, EY, st))],
    lid: [at(EY, EYE_Y, b => two(s => arc(b, s * st.ex, EY)))],
    smile: [at(MY, MOUTH_Y, b => { const w = st.smile
      if (st.mouth === 'open') { const q = { y0: MY, n: 2.3, shape: (u, v) => [u, v > 0 ? v * 0.22 : v] }; decal(b, FACE, 0, MY + 0.006, 0.033, 0.034, 0.002, '#7a2c2e', q); decal(b, FACE, 0, MY - 0.014, 0.02, 0.0115, 0.0035, '#ee8a80', { y0: MY }); return }
      if (st.mouth === 'o') { decal(b, FACE, 0, MY, 0.019, 0.025, 0.002, '#7a2c2e', { y0: MY, n: 2.3 }); decal(b, FACE, 0, MY - 0.011, 0.012, 0.01, 0.0035, '#ee8a80', { y0: MY, rings: 2 }); return }
      if (st.mouth === 'pout') return stroke(b, FACE, [[-0.02, MY - 0.005], [-0.008, MY + 0.004], [0.008, MY + 0.004], [0.02, MY - 0.005]], taper(0.0072, 0.35), 0.002, '#8a3a34', { y0: MY })
      if (st.mouth === 'grin') { const q = { y0: MY, n: 2.6, shape: (u, v) => [u, v > 0 ? v * 0.25 : v] }; decal(b, FACE, 0, MY + 0.007, 0.046, 0.032, 0.002, '#7a2c2e', q); decal(b, FACE, 0, MY + 0.0055, 0.04, 0.0235, 0.004, '#fffaf0', q); stroke(b, FACE, [[-0.036, MY - 0.005], [0, MY - 0.007], [0.036, MY - 0.005]], 0.0016, 0.005, '#d8c9bd', { y0: MY }); return }
      if (st.mouth === 'tongue') { const q = { y0: MY, n: 2.3, shape: (u, v) => [u, v > 0 ? v * 0.3 : v] }; decal(b, FACE, 0.01, MY - 0.008, 0.0165, 0.027, 0.002, '#ee8a80', { ...q, puff: 0.005 }); stroke(b, FACE, [[0.01, MY - 0.012], [0.01, MY - 0.024]], 0.0016, 0.0075, '#cf6a64', { y0: MY, n: 5 }) }
      if (st.mouth === 'smirk') return stroke(b, FACE, [[-w * 0.75, MY - 0.005], [-w * 0.2, MY - 0.01], [w * 0.5, MY - 0.004], [w * 1.05, MY + 0.016]], taper(0.0072, 0.4), 0.002, '#8a3a34', { y0: MY })
      stroke(b, FACE, [[-w, MY + 0.01], [-w * 0.55, MY - 0.006], [0, MY - 0.012], [w * 0.55, MY - 0.006], [w, MY + 0.01]], taper(0.0068, 0.4), 0.002, '#8a3a34', { y0: MY }) })],
    laugh: [at(MY, MOUTH_Y, b => { const w = st.smile + 0.014, y = MY + 0.008, sh = (u, v) => [u, v > 0 ? v * 0.22 : v], q = { y0: MY, shape: sh, n: 2.3 }; decal(b, FACE, 0, y, w, 0.046, 0.002, '#7a2c2e', q); decal(b, FACE, 0, y - 0.027, w * 0.62, 0.0155, 0.0035, '#ee8a80', { y0: MY }); decal(b, FACE, 0, y - 0.002, w * 0.78, 0.01, 0.0045, '#fffaf0', { y0: MY, n: 4, rings: 2 }) })],
    a1: [arm, (x, y) => ({ e1: smooth(EL + 0.035, EL - 0.035, y) })], a2: [arm, (x, y) => ({ e2: smooth(EL + 0.035, EL - 0.035, y) })],
    e1: [fore(-1)], e2: [fore(1)],
    l1: [leg, (x, y) => ({ k1: smooth(KN + 0.04, KN - 0.04, y) })], l2: [leg, (x, y) => ({ k2: smooth(KN + 0.04, KN - 0.04, y) })],
    k1: [shoe()], k2: [shoe()],
  }
  if (bare) out.skirt = [body(b => skirt(b, o)), swing(0.5, 0.07, -0.13)]
  if (o.wear === 'owner') out.scarf = [body(b => { b.put(rbox(0.1, 0.22, 0.045, 0.02, 3), SCARF, 0, -0.1, 0, { k: 1, to: '#d4534a' }); for (let i = 0; i < 4; i++) b.put(cap(0.01, 0.03, 3, 7), '#dc5d53', -0.036 + i * 0.024, -0.225, 0) })]
  if (o.hair === 'tail') out.tail = [b => b.in(0, hat === 'none' || hat === 'crown' ? 0 : -0.1, 0, 0, 1, () => pony(b, o))]
  return out
}

// ---- skeleton: the same for every look, in metres of a 1.37 m person ----
const B = BASE, TAIL = B.head(new THREE.Vector3(0, 0.37, -0.375)).multiplyScalar(B.hs), HIP = 0.33 + B.leg, ELBOW = -0.115 - B.arm / 2, KNEE = -0.115 - B.leg / 2
const BONES = { // name: [parent, x, y, z]
  hip: [null, 0, HIP, 0], body: ['hip', 0, 0, 0], head: ['body', 0, 0.46 * B.bh, 0], skirt: ['body', 0, 0, 0], scarf: ['body', 0.09 * B.bw, 0.35 * B.bh, 0.19 * B.bw], tail: ['head', TAIL.x, TAIL.y, TAIL.z],
  eye: ['head', 0, EYE_Y * B.hs, 0], lid: ['head', 0, EYE_Y * B.hs, 0], smile: ['head', 0, MOUTH_Y * B.hs, 0], laugh: ['head', 0, MOUTH_Y * B.hs, 0],
  a1: ['body', -0.205 * B.bw, 0.325 * B.bh, 0], a2: ['body', 0.205 * B.bw, 0.325 * B.bh, 0], e1: ['a1', 0, ELBOW, 0], e2: ['a2', 0, ELBOW, 0],
  l1: ['hip', -0.103 * B.bw, 0, 0], l2: ['hip', 0.103 * B.bw, 0, 0], k1: ['l1', 0, KNEE, 0], k2: ['l2', 0, KNEE, 0],
}
const NAMES = Object.keys(BONES), ID = {}, OFF = {}
NAMES.forEach((k, i) => { const [p, x, y, z] = BONES[k], o = p ? OFF[p] : [0, 0, 0]; ID[k] = i; OFF[k] = [o[0] + x, o[1] + y, o[2] + z] })

// ---- geometry of a look at one level of detail, shared by everybody who wears it ----
const DETAIL = [0.2, 0.42, 1] // far, everyday, close-up: about 3, 7 and 30 thousand triangles
const light = c => mix(c, '#ffffff', 0.17)
function draw(l, level) {
  detail(DETAIL[level])
  const skin = col(l.skin).clone().offsetHSL(-0.012, 0.16, 0.012) // the World's light and tone mapping pale it
  const o = { skin: [skin, light(skin)], hair: l.hairStyle, hc: [l.hair, light(l.hair)], top: [l.shirt, light(l.shirt)], wear: l.outfit, bc: l.pants, shoe: l.shoes, hat: HATS[l.hat] ? l.hat : 'none', hatc: l.hatColor, pack: l.backpack, iris: IRIS, face: FACES[l.face] || PLAIN }
  const bag = new Bag(), si = [], sw = [], P = parts(o)
  for (const k of NAMES) {
    if (!P[k]) continue
    const [fn, weigh] = P[k], [x, y, z] = OFF[k], n0 = bag.n
    bag.in(x, y, z, 0, 1, () => fn(bag))
    for (let i = n0; i < bag.n; i++) {
      const w = weigh ? Object.entries(weigh(bag.pos[i * 3] - x, bag.pos[i * 3 + 1] - y)) : [], a = w[0], b = w[1]
      si.push(ID[k], a ? ID[a[0]] : 0, b ? ID[b[0]] : 0, 0); sw.push(1 - (a ? a[1] : 0) - (b ? b[1] : 0), a ? a[1] : 0, b ? b[1] : 0, 0)
    }
  }
  const g = bag.geo()
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  return g
}
const FIELDS = ['skin', 'hair', 'hairStyle', 'shirt', 'pants', 'shoes', 'outfit', 'face', 'hat', 'hatColor', 'backpack']
const keyOf = l => FIELDS.map(k => l[k]).join()
const store = new Map() // key + level -> { geo, users }
const SPARE = 16 // geometries kept although nobody wears them now
function make(look, key, level) {
  const id = key + '|' + level
  let e = store.get(id)
  if (!e) {
    e = { geo: draw(look, level), users: 0 }
    let spare = 0
    for (const v of store.values()) if (!v.users) spare++
    for (const [k, v] of store) { if (spare <= SPARE) break; if (!v.users) { v.geo.dispose(); store.delete(k); spare-- } }
  }
  store.delete(id); store.set(id, e) // most recently used last
  return e
}
// Drawing waits in line: one geometry per turn, so a crowd coming into view does not stop the picture.
const queue = []
let busy = false
const work = () => { const f = queue.shift(); if (f) f(); busy = queue.length > 0; if (busy) setTimeout(work, 30) }
const later = (f, first) => { first ? queue.unshift(f) : queue.push(f); if (!busy) { busy = true; setTimeout(work, 0) } }

// ---- the figure ----
const UNIT = 2 // kit characters are drawn 2.9 units tall and scaled down by CHAR_SCALE: this makes the person about 1.75 m
const BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.2)
const _at = new THREE.Vector3(), _sz = new THREE.Vector2()
let seed = 0

// -> { group, pivots, setLook, pose, seated, dispose }. pivots: body is a real group (feet at 0); arms and legs are plain
// { rotation } handles in the old box figure's terms (x swings, z spreads), turned into shoulders, elbows and knees by settle().
export function person() {
  const group = new THREE.Group(), body = new THREE.Group(), rig = new THREE.Group(), p = {}, bones = []
  group.add(body); body.add(rig); rig.scale.setScalar(UNIT)
  for (const k of NAMES) { const [on, x, y, z] = BONES[k], b = p[k] = new THREE.Bone(); b.position.set(x, y, z); (on ? p[on] : rig).add(b); bones.push(b) }
  const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), MAT)
  m.castShadow = m.receiveShadow = true; m.boundingSphere = BOUNDS; rig.add(m)
  rig.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), m.matrixWorld)
  const hand = () => ({ rotation: new THREE.Euler() }), l1 = hand(), l2 = hand(), a1 = hand(), a2 = hand(), late = (seed++ * 1.37) % 11
  let look = null, key = '', worn = null, wornKey = '', level = 0, wait = '', phase = 0, amt = 0, gone = false

  function wear(k, n) { // put on level n of the current look
    if (gone || k !== key) return
    const e = make(look, key, n)
    e.users++; if (worn) worn.users--
    worn = e; wornKey = k; level = n; m.geometry = e.geo
  }
  function want(n) {
    if (wornKey === key && level === n) return
    const id = key + n
    if (wait === id) return
    wait = id
    const k = key
    later(() => { if (wait === id) wait = ''; wear(k, n) }, n === 2)
  }
  // Called by the renderer whenever the person is in view: choose a level from the height in pixels.
  m.onBeforeRender = (renderer, scene, cam) => {
    if (!cam.isPerspectiveCamera) return
    const d = Math.max(0.5, _at.setFromMatrixPosition(group.matrixWorld).distanceTo(cam.position))
    const px = renderer.getDrawingBufferSize(_sz).y * cam.projectionMatrix.elements[5] / d * 0.875
    want(px > (level === 2 ? 330 : 380) ? 2 : px > (level ? 50 : 62) ? 1 : 0)
  }

  const fig = {
    group, pivots: { body, l1, l2, a1, a2 }, seated: false,
    setLook(l) { look = Object.assign({}, l); key = keyOf(look); if (!worn) wear(key, 0); else if (wornKey !== key) want(level) },
    pose(ph, a) {
      const s = Math.sin(ph)
      phase = ph; amt = a
      l1.rotation.x = s * 0.72 * a; l2.rotation.x = -l1.rotation.x; a1.rotation.x = -s * 0.75 * a; a2.rotation.x = -a1.rotation.x
      body.position.y = (Math.abs(Math.cos(ph)) * 0.09 - 0.024) * a
    },
    dispose() { gone = true; group.removeFromParent(); if (worn) worn.users--; worn = null; m.skeleton.dispose() },
  }

  function settle() {
    const t = performance.now() / 1000 + late, a = amt, i = 1 - a, s = Math.sin(phase), c = Math.cos(phase), br = Math.sin(t * 2) * 0.01 * i, sit = fig.seated
    const up1 = smooth(1.5, 2.5, -a1.rotation.x), up2 = smooth(1.5, 2.5, -a2.rotation.x), joy = Math.max(up1, up2) > 0.3 || Math.abs(a2.rotation.z) > 0.6
    p.hip.rotation.y = -s * 0.12 * a; p.body.rotation.set(sit ? -0.04 : 0.08 * a, s * 0.2 * a, s * 0.035 * a); p.body.scale.set(1 - br, 1 + br, 1 - br)
    if (sit) { p.l1.rotation.set(-1.42, 0, -0.07); p.l2.rotation.set(-1.42, 0, 0.07); p.k1.rotation.x = p.k2.rotation.x = 1 } else {
      p.l1.rotation.set(l1.rotation.x, 0, 0); p.l2.rotation.set(l2.rotation.x, 0, 0)
      p.k1.rotation.x = a * (0.1 + 0.95 * Math.max(0, -c)); p.k2.rotation.x = a * (0.1 + 0.95 * Math.max(0, c))
    }
    // the head is wide: raised arms spread to pass it
    const reach = sit ? -0.85 : 0
    p.a1.rotation.set(a1.rotation.x + reach, 0, a1.rotation.z - 0.3 - 0.5 * up1 - Math.sin(t * 2) * 0.03 * i); p.a2.rotation.set(a2.rotation.x + reach, 0, a2.rotation.z + 0.3 + 0.5 * up2 + Math.sin(t * 2) * 0.03 * i)
    p.e1.rotation.set((-0.16 - 0.55 * a) * (1 - up1), 0, 0.1); p.e2.rotation.set((-0.16 - 0.55 * a) * (1 - up2), 0, -0.1)
    p.head.rotation.set(0.02 + Math.sin(t * 0.9) * 0.025 - 0.04 * a, Math.sin(t * 0.55) * 0.13 * i - s * 0.08 * a, Math.sin(t * 0.7) * 0.035 * i - (up2 - up1) * 0.09)
    p.scarf.rotation.set(Math.sin(phase * 2 - 0.9) * 0.14 * a + Math.sin(t * 1.7) * 0.03 - 0.12 - 0.1 * a, 0, Math.sin(phase - 0.7) * 0.22 * a + Math.sin(t * 1.2) * 0.04)
    p.tail.rotation.set(Math.sin(phase * 2 - 0.9) * 0.14 * a + Math.sin(t * 1.7) * 0.03 + 0.12 * a, 0, Math.sin(phase - 0.7) * 0.22 * a + Math.sin(t * 1.2) * 0.04)
    const shut = t % 3.9 < 0.13 ? 0.08 : 1
    p.eye.scale.set(1, joy ? 0.001 : shut, joy ? 0.001 : 1); p.lid.scale.setScalar(joy ? 1 : 0.001); p.laugh.scale.setScalar(joy ? 1 : 0.001); p.smile.scale.setScalar(joy ? 0.001 : 1)
  }
  // Bones are set just before three.js works out world matrices, after whoever moved the pivots this frame.
  group.updateMatrixWorld = function (force) { if (group.visible) settle(); THREE.Object3D.prototype.updateMatrixWorld.call(this, force) }
  return fig
}
