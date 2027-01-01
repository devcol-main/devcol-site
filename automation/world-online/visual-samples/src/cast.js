// World characters: four candidates with the same clothes, side by side. Opened by chars.html, bundled into dist/cast.js.
// A style is a few body measures, a shape function for the head and its own face. Hair and hats are authored once on the
// base head and go through the same shape function, so they fit every candidate.
import { THREE, U, Bag, col, figure, material, smooth, cyl, sph, cap, torus, rbox, lathe, tube, plate, frame } from './art.js'
import { hair, LOOKS } from './life.js'
const PAPER = '#fbf9f3', PAPER2 = '#eae5d9', WOOD = '#c39a6d', WOODL = '#dcb88c', DARK = '#33262a', HY = 0.25
const MAT = material({ lambert: true, rim: ['#fffaf0', 0.26, 2.6], glow: [0.1, 1.15] })
const surf = (x, y) => 0.33 * Math.sqrt(Math.max(0, 1 - (x / 0.35) ** 2 - ((y - HY) / 0.3135) ** 2)) // face depth on the base head
const two = fn => { for (const x of [-1, 1]) fn(x) }

// ---- the four candidates. head(v) reshapes a point of the base head (centre at 0, HY, 0) ----
const STYLES = [
  { name: '지금 F', line: '머리가 크고 눈에 반짝임이 있는 지금 시안', hs: 1, leg: 0, bw: 1, bh: 1, arm: 0, eyeY: 0.232, mouthY: 0.14, head: v => v,
    eye: b => two(x => { b.put(sph(0.045, 12, 10), DARK, x * 0.125, 0, 0.311, { s: [0.86, 1.4, 0.45] }); b.put(sph(0.016, 7, 5), '#ffffff', x * 0.125 + 0.013, 0.027, 0.331); b.put(sph(0.009, 6, 4), '#d9c9c4', x * 0.125 - 0.012, -0.026, 0.33) }),
    brow: 1, ex: 0.125, cheek: [0.212, 0.152, 1], smile: 0.036, nose: 1 },
  { name: '말랑', line: '더 작고 통통하게. 볼이 넓고 점 같은 눈', hs: 1.16, leg: -0.07, bw: 1.1, bh: 0.84, arm: -0.05, eyeY: 0.196, mouthY: 0.15,
    head: v => { const k = smooth(0.42, 0.02, v.y); v.x *= 1.02 + 0.13 * k; v.z *= 1 + 0.05 * k; v.y = HY + (v.y - HY) * 0.91; return v },
    eye: b => two(x => { const z = surf(0.168, 0.196); b.put(sph(0.032, 12, 10), DARK, x * 0.168, 0, z, { s: [1, 1.12, 0.5] }); b.put(sph(0.01, 7, 5), '#ffffff', x * 0.168 + 0.009, 0.014, z + 0.014) }),
    brow: 0, ex: 0.168, cheek: [0.232, 0.135, 1.35], smile: 0.024, nose: 0 },
  { name: '날씬', line: '머리를 줄이고 팔다리를 길게. 눈동자에 색', hs: 0.84, leg: 0.15, bw: 0.9, bh: 1.13, arm: 0.07, eyeY: 0.236, mouthY: 0.125,
    head: v => { const k = smooth(0.24, -0.06, v.y); v.x *= 0.98 - 0.13 * k; v.z *= 1 - 0.05 * k; v.y = HY + (v.y - HY) * 1.04; return v },
    eye: (b, o) => two(x => { const z = surf(0.128, 0.236) - 0.004; b.put(sph(0.052, 14, 10), DARK, x * 0.128, 0, z, { s: [0.92, 1.3, 0.42] }); b.put(sph(0.037, 12, 8), o.iris, x * 0.128, -0.013, z + 0.013, { s: [0.9, 1.2, 0.34] }); b.put(sph(0.018, 10, 7), DARK, x * 0.128, -0.006, z + 0.022, { s: [1, 1.35, 0.4] }); b.put(sph(0.015, 7, 5), '#ffffff', x * 0.128 + 0.016, 0.03, z + 0.023, { s: [1, 1, 0.6] }); b.put(cap(0.0085, 0.03, 2, 5), DARK, x * 0.176, 0.04, surf(0.17, 0.27), { r: [0, 0, -x * 1.05] }) }),
    brow: 1, ex: 0.128, cheek: [0.205, 0.142, 0.7], smile: 0.032, nose: 1 },
  { name: '네모', line: 'DevCol 로고처럼 둥근 네모 머리. 세로로 긴 눈', hs: 1.02, leg: -0.02, bw: 1.06, bh: 0.95, arm: -0.02, eyeY: 0.222, mouthY: 0.135,
    head: v => { const x = v.x / 0.35, y = (v.y - HY) / 0.3135, z = v.z / 0.33, a = Math.hypot(x, y, z); if (a < 1e-4) return v; const k = 0.93 * a / Math.pow(x ** 4 + y ** 4 + z ** 4, 0.25); v.x *= k; v.z *= k; v.y = HY + (v.y - HY) * k; return v },
    brim: v => { // the same square, but every level ring stays level: for wide hats and bands
      const r = Math.hypot(v.x, v.z), y = v.y - HY; if (r < 1e-4 && Math.abs(y) < 1e-4) return v
      const q = r < 1e-4 ? 1 : r / Math.pow(v.x ** 4 + v.z ** 4, 0.25), k = 0.96 * Math.hypot(r, y) / Math.pow(r ** 4 + y ** 4, 0.25); v.x *= q * k; v.z *= q * k; v.y = HY + y * k; return v },
    eye: b => two(x => b.put(cap(0.024, 0.056, 4, 10), DARK, x * 0.13, 0, surf(0.13, 0.222), { s: [1, 1, 0.5] })),
    brow: 0, ex: 0.13, cheek: [0.222, 0.142, 1.05], smile: 0.028, nose: 0 },
]
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix3(), E = 1e-3
// Draw with fn, then push what it drew through f. Points are relative to the part's origin; normals follow the local slope of f.
const bend = (fn, f) => b => {
  const n0 = b.n, o = new THREE.Vector3().setFromMatrixPosition(b.m); fn(b)
  for (let i = n0; i < b.n; i++) {
    const j = i * 3, x = b.pos[j] - o.x, y = b.pos[j + 1] - o.y, z = b.pos[j + 2] - o.z, d = []
    for (const [u, v, w] of [[E, 0, 0], [0, E, 0], [0, 0, E]]) { f(_a.set(x + u, y + v, z + w)); f(_b.set(x - u, y - v, z - w)); d.push(_a.clone().sub(_b).divideScalar(2 * E)) }
    _m.set(d[0].x, d[1].x, d[2].x, d[0].y, d[1].y, d[2].y, d[0].z, d[1].z, d[2].z).invert().transpose()
    _n.set(b.nor[j], b.nor[j + 1], b.nor[j + 2]).applyMatrix3(_m).normalize(); f(_a.set(x, y, z))
    b.pos[j] = _a.x + o.x; b.pos[j + 1] = _a.y + o.y; b.pos[j + 2] = _a.z + o.z; b.nor[j] = _n.x; b.nor[j + 1] = _n.y; b.nor[j + 2] = _n.z
  }
}

// ---- hats: today's four, refitted to the base head ----
const HATS = {
  none: ['없음'],
  cap: ['캡', b => { b.rot(0, 0.28, -0.02, [-0.16, 0, 0], () => { b.put(new THREE.SphereGeometry(0.41, 26, 10, 0, 6.2832, 0, 1.3), '#c8453d', 0, 0, 0, { s: [1.05, 1, 1.03], to: '#dc6156' }); b.put(sph(0.028, 8, 6), '#a93a33', 0, 0.41, 0) }); b.put(sph(0.25, 18, 10), '#b63d36', 0, 0.45, 0.4, { s: [1.05, 0.13, 0.85], r: [0.16, 0, 0] }) }],
  beanie: ['비니', (b, o) => { const [B1, B2, B3] = o.gm ? [PAPER2, PAPER, PAPER] : ['#e0a43a', '#efbd5f', '#f2e3c4']; b.rot(0, 0.28, -0.03, [-0.2, 0, 0], () => { b.put(new THREE.SphereGeometry(0.415, 26, 10, 0, 6.2832, 0, 1.35), B1, 0, 0, 0, { s: [1.05, 1.05, 1.03], to: B2 }); b.put(torus(0.395, 0.05, 9, 30), B3, 0, 0.11, 0, { r: [Math.PI / 2, 0, 0], s: [1.05, 1.03, 1] }); b.put(sph(0.085, 12, 9), B3, 0, 0.47, 0) }) }],
  straw: ['밀짚모자', b => b.rot(0, 0.41, -0.03, [-0.12, 0, 0], () => { b.put(lathe([[0.3, -0.01], [0.66, -0.03], [0.67, 0.0], [0.42, 0.035], [0.395, 0.16], [0.3, 0.28], [0, 0.31]], 32), '#dcb56a', 0, 0, 0, { to: '#f0d08c' }); b.put(torus(0.408, 0.03, 7, 30), '#4f8580', 0, 0.065, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1.3] }) })],
  crown: ['왕관', b => { b.put(cyl(0.27, 0.25, 0.12, 24), '#e6b23c', 0, 0.6, -0.02); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.52; b.put(new THREE.ConeGeometry(0.075, 0.15, 10), '#f0c456', Math.sin(a) * 0.235, 0.72, Math.cos(a) * 0.235 - 0.02); b.put(sph(0.03, 8, 6), '#fff1c4', Math.sin(a) * 0.235, 0.8, Math.cos(a) * 0.235 - 0.02) } b.put(sph(0.04, 10, 8), '#c8453d', 0, 0.6, 0.245, { s: [1, 1, 0.5] }) }],
}
function crownOfHair(b, o, hat) { // under a hat the curls it would cover and the tuft go
  if (hat === 'none') return hair(b, o)
  const top = hat === 'crown' ? 9 : 0.37, put = b.put
  b.put = function (g, c, x, y, z, a) { return g.type === 'TubeGeometry' || g.type === 'SphereGeometry' && y > top ? this : put.call(this, g, c, x, y, z, a) }
  hair(b, o); delete b.put
}

export function build(st, o, hat, bag) {
  const [SK, SK2] = o.skin, dark = new THREE.Color(SK).multiplyScalar(0.86), pink = new THREE.Color(SK).lerp(col('#f0604f'), 0.42), L = st.leg, A = st.arm, HIP = 0.33 + L, EY = st.eyeY, MY = st.mouthY
  const body = fn => bend(fn, v => { v.x *= st.bw; v.y *= st.bh; v.z *= st.bw; return v })
  const face = (y, fn, by = st.head) => bend(fn, v => { v.y += y; by(v).multiplyScalar(st.hs); v.y -= y * st.hs; return v })
  const arm = b => { b.put(cap(0.066, 0.19 + A, 3, 9), o.top[0], 0, -0.12 - A / 2, 0, { to: o.top[1] }); b.put(torus(0.06, 0.018, 6, 12), o.top[1], 0, -0.225 - A, 0, { r: [Math.PI / 2, 0, 0] }); b.put(sph(0.073, 10, 8), SK, 0, -0.285 - A, 0); b.put(sph(0.03, 7, 5), SK, 0, -0.262 - A, 0.06) }
  const bare = o.low === 'skirt', leg = b => { b.put(cap(0.084, 0.12 + L, 3, 9), bare ? SK : o.bc, 0, -0.1 - L / 2, 0); if (bare) b.put(cyl(0.086, 0.082, 0.07, 10), PAPER, 0, -0.17 - L, 0); b.put(sph(0.115, 12, 8), o.shoe, 0, -0.255 - L, 0.035, { s: [0.95, 0.7, 1.35] }); b.put(sph(0.115, 12, 6), PAPER2, 0, -0.298 - L, 0.035, { s: [0.99, 0.4, 1.39] }) }
  const f = figure(MAT, {
    hip: [0, HIP, 0, () => { }],
    body: [0, 0, 0, body(b => {
      b.put(lathe([[0.03, -0.06], [0.2, -0.04], [0.245, 0.06], [0.225, 0.22], [0.15, 0.38], [0.09, 0.44]], 20), o.top[0], 0, 0, 0, { to: o.top[1] }); b.put(torus(0.112, 0.042, 7, 18), o.low === 'pants' ? o.top[1] : o.top[0], 0, 0.4, 0, { r: [Math.PI / 2, 0, 0] })
      if (o.low === 'pants') { b.put(torus(0.214, 0.026, 7, 22), o.top[1], 0, -0.02, 0, { r: [Math.PI / 2, 0, 0] }); if (!o.gm) for (const y of [0.1, 0.2]) b.put(sph(0.021, 7, 5), PAPER, 0, y, y === 0.1 ? 0.245 : 0.228) }
      if (o.low === 'skirt') { b.put(lathe([[0.33, -0.13], [0.335, -0.1], [0.27, 0.02], [0.235, 0.09]], 24), o.bc, 0, 0, 0); b.put(torus(0.236, 0.02, 6, 22), '#8f4a38', 0, 0.09, 0, { r: [Math.PI / 2, 0, 0] }); two(s => b.put(sph(0.045, 8, 6), '#b9634c', s * 0.05, 0.37, 0.125, { s: [1.2, 0.75, 0.6], r: [0, 0, s * 0.4] })) }
      if (o.low === 'overall') { b.put(lathe([[0.03, -0.07], [0.212, -0.05], [0.257, 0.06], [0.246, 0.13]], 20), o.bc, 0, 0, 0); b.put(plate(0.24, 0.2, 0.05, 0.05, 0.02), o.bc, 0, 0.2, 0.215, { r: [-0.2, 0, 0] }); b.put(plate(0.12, 0.08, 0.02, 0.02, 0.006), '#6483a5', 0, 0.18, 0.247, { r: [-0.15, 0, 0] }); two(s => { b.put(tube([[s * 0.09, 0.28, 0.2], [s * 0.12, 0.38, 0.07], [s * 0.1, 0.33, -0.12], [s * 0.05, 0.14, -0.235]], 0.02, 8, 5), o.bc); b.put(sph(0.02, 7, 5), '#ffd873', s * 0.09, 0.27, 0.222) }) }
      if (o.gm) { b.put(torus(0.125, 0.056, 9, 22), '#c8453d', 0, 0.385, 0.005, { r: [Math.PI / 2, 0, 0] }); b.rot(0.1, 0.27, 0.215, [-0.25, 0, -0.12], () => b.put(rbox(0.085, 0.2, 0.045, 0.02, 2), '#c8453d')); b.rot(-0.06, 0.13, 0.25, [-0.12, 0, 0], () => b.put(frame(0.1, 0.1, 0.028, 0.022, 0.02, 0.004, 1), PAPER)) }
      const [W1, W2, W3] = o.gm ? [PAPER2, '#d9d2c3', PAPER] : [WOODL, WOOD, '#ecd2a8']
      if (bag) { b.put(rbox(0.32, 0.34, 0.17, 0.08, 3), W1, 0, 0.2, -0.26); b.put(rbox(0.28, 0.12, 0.18, 0.055, 2), W2, 0, 0.32, -0.265); b.put(rbox(0.2, 0.13, 0.08, 0.035, 2), W3, 0, 0.12, -0.35); for (const x of [-0.13, 0.13]) b.put(tube([[x, 0.38, -0.12], [x * 1.1, 0.37, 0.08], [x * 1.15, 0.22, 0.2], [x * 1.2, 0.08, 0.12]], 0.02, 8, 5), W2) }
    }), 'hip'],
    head: [0, 0.46 * st.bh, 0, B => { face(0, b => {
      b.put(sph(0.33, 32, 24), SK, 0, HY, 0, { s: [1.06, 0.95, 1], to: SK2 }); if (st.nose) b.put(sph(0.021, 8, 6), dark, 0, 0.195, 0.331, { s: [1, 0.8, 0.7] })
      two(x => { b.put(sph(0.062, 9, 7), SK, x * 0.345, 0.2, 0, { s: [0.6, 1, 0.9] }); const [cx, cy, cs] = st.cheek; b.put(sph(0.052, 12, 8), pink, x * cx, cy, surf(cx, cy) - 0.003, { s: [1.1 * cs, 0.66 * cs, 0.3], r: [0, x * 0.65, 0] }); if (st.brow) b.put(cap(0.0085, 0.05, 2, 5), o.hc[0], x * st.ex, 0.33, surf(st.ex, 0.33) + 0.004, { r: [0, 0, Math.PI / 2 - x * 0.12] }) })
      crownOfHair(b, o, hat)
    })(B); if (HATS[hat][1]) face(0, b => HATS[hat][1](b, o), (hat === 'straw' || hat === 'beanie') && st.brim || st.head)(B) }, 'body'],
    eye: [0, EY * st.hs, 0, face(EY, b => st.eye(b, o)), 'head'],
    lid: [0, EY * st.hs, 0, face(EY, b => two(x => b.put(torus(0.042, 0.0105, 6, 10, Math.PI), DARK, x * st.ex, -0.014, surf(st.ex, EY) + 0.007, { r: [0, x * 0.35, 0] }))), 'head'],
    smile: [0, MY * st.hs, 0, face(MY, b => b.put(torus(st.smile, 0.0085, 6, 12, Math.PI), '#8f4038', 0, 0.012, surf(0, MY) + 0.006, { r: [0.1, 0, Math.PI] })), 'head'],
    laugh: [0, MY * st.hs, 0, face(MY, b => { const z = surf(0, MY) - 0.012, k = 0.6 + st.smile * 11; b.put(sph(0.05, 12, 8), '#8a3a36', 0, 0, z, { s: [k, 0.85 * k, 0.5] }); b.put(sph(0.032, 9, 6), '#ee8a80', 0, -0.018 * k, z + 0.013, { s: [k, 0.6 * k, 0.5] }) }), 'head'],
    a1: [-0.2 * st.bw, 0.33 * st.bh, 0, arm, 'body'], a2: [0.2 * st.bw, 0.33 * st.bh, 0, arm, 'body'], l1: [-0.1 * st.bw, 0, 0, leg, 'hip'], l2: [0.1 * st.bw, 0, 0, leg, 'hip'],
  }), p = f.p
  f.hip = HIP; f.chin = HIP + 0.46 * st.bh
  f.tall = f.chin + st.head(new THREE.Vector3(0, HY + 0.366, 0)).y * st.hs
  const mood = (t, joy) => { const q = t % 3.9, bl = q < 0.14 ? 0.1 : 1, g = joy > 0.5; p.eye.scale.set(1, g ? 0.001 : bl, g ? 0.001 : 1); p.lid.scale.setScalar(g ? 1 : 0.001); p.laugh.scale.setScalar(g ? 1 : 0.001); p.smile.scale.setScalar(g ? 0.001 : 1) }
  f.act = (k, t) => { // stand, walk, wave, sit
    const a = k === 'walk' ? 1 : 0, ph = t * 8.5, s = Math.sin(ph), i = 1 - a, w = k === 'wave' ? 1 : 0
    p.hip.position.y = HIP + Math.abs(Math.cos(ph)) * 0.05 * a; p.body.rotation.set(0.07 * a, 0, s * 0.06 * a); const br = Math.sin(t * 2) * 0.012 * i; p.body.scale.set(1 - br, 1 + br, 1 - br)
    p.l1.rotation.set(s * 0.95 * a, 0, 0); p.l2.rotation.set(-s * 0.95 * a, 0, 0); p.a1.rotation.set(-s * 0.9 * a, 0, -0.3 - Math.sin(t * 2) * 0.03); p.a2.rotation.set(s * 0.9 * a, 0, 0.3 + Math.sin(t * 2) * 0.03 + w * (2.1 + Math.sin(t * 11) * 0.25))
    p.head.rotation.set(0.02 + Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.55) * 0.14 * i, Math.sin(t * 0.7) * 0.04 * i - w * 0.08)
    if (k === 'sit') { const q = Math.sin(t * 2.1) * 0.14; p.l1.rotation.set(-1.25 + q, 0, -0.06); p.l2.rotation.set(-1.25 - q, 0, 0.06); p.a1.rotation.set(-0.35, 0, -0.42); p.a2.rotation.set(-0.35, 0, 0.42); p.body.rotation.x = -0.05 }
    mood(t, w)
  }
  return f
}

// ---- page ----
const h = (tag, at, ...kids) => { const e = document.createElement(tag); for (const k in at || {}) k.startsWith('on') ? e.addEventListener(k.slice(2), at[k]) : e.setAttribute(k, at[k]); e.append(...kids); return e }
const q = new URLSearchParams(location.search), clean = q.has('clean'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
const GM = { skin: ['#f9cfae', '#fddcbf'], hair: 'short', hc: ['#35292a', '#5a463d'], top: ['#2a2826', '#46423d'], low: 'pants', bc: '#cfc5b2', shoe: PAPER, gm: 1 } // D: the owner's outfit
const PEOPLE = [...LOOKS({ top: ['#3f8078', '#5d9f94'] }), GM].map((l, i) => ({ ...l, iris: ['#7a5236', '#8a5a2c', '#5b6fa0', '#5f8a5a', '#6a4a3a'][i] }))
const S = { who: Math.min(4, +q.get('p') || 0), hat: HATS[q.get('hat')] ? q.get('hat') : 'none', bag: q.get('bag') !== '0', act: q.get('act') || 'stand', view: q.get('v') || 'all', night: q.has('eve') }
const canvas = h('canvas', { 'aria-label': '캐릭터 후보 네 가지를 나란히 세운 3D 화면' }); document.body.append(canvas)
let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true }) } catch (e) { document.body.append(h('p', { class: 'fail' }, '이 브라우저에서 WebGL을 켤 수 없어 3D 화면을 보여줄 수 없습니다.')) }
if (R) {
  R.toneMapping = THREE.LinearToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 200), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight()
  sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); scene.add(hemi, sun, sun.target)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial()); ground.receiveShadow = true; scene.add(ground)
  const light = () => {
    const n = S.night; U.uNight.value = n ? 1 : 0; const sky = n ? '#b98f8c' : '#dcecea'
    scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 22, 60); ground.material.color.set(n ? '#c4ea9a' : '#a9cf78')
    sun.color.set(n ? '#ffa67e' : '#fff1d8'); sun.intensity = n ? 1.9 : 2.2; sun.position.set(...(n ? [-9, 5, 5.5] : [-5, 9.5, 8])); hemi.color.set(n ? '#b3acd8' : '#eef3f6'); hemi.groundColor.set(n ? '#b7968f' : '#f0e3c0'); hemi.intensity = n ? 1.7 : 1.8; R.toneMappingExposure = 1.1
  }
  const slots = STYLES.map((st, i) => {
    const g = new THREE.Group(), b = new Bag(); b.put(lathe([[0.62, -0.02], [0.66, 0.02], [0.62, 0.06], [0, 0.06]], 40, false), '#d6c8aa', 0, 0, 0, { to: '#e6dabd' }); b.mesh(MAT, g)
    const seat = new Bag(); seat.put(rbox(0.56, 1, 0.42, 0.06, 2), WOOD, 0, 0.5, 0, { to: WOODL }); const sm = seat.mesh(MAT, g); scene.add(g)
    const tag = h('button', { type: 'button', class: 'tag', onclick: () => set('view', S.view === String(i + 1) ? 'all' : String(i + 1)) }, h('b', {}, `${i + 1}.`, h('i', {}, ` ${st.name}`)), h('span', {}, '')); return { st, g, sm, tag, f: null }
  })
  const dress = () => { for (const s of slots) { if (s.f) { s.g.remove(s.f.group); s.f.group.traverse(o => o.geometry && o.geometry.dispose()) } s.f = build(s.st, PEOPLE[S.who], S.hat, S.bag); s.f.group.position.y = 0.06; s.g.add(s.f.group); const H = s.f.hip - 0.085; s.sm.scale.y = H; s.sm.position.y = 0.06; s.tag.lastChild.textContent = `키 ${s.f.tall.toFixed(2)} m, 머리 ${Math.round((1 - s.f.chin / s.f.tall) * 100)}%` } window.__tall = slots.map(s => [s.f.tall, s.f.chin]) }
  const rig = { yaw: 0, pitch: 0.12, dist: 8, x: 0, y: 0.75, z: 0 }, want = { ...rig }
  const aim = snap => {
    const a = innerWidth / innerHeight, tall = a < 0.9, far = S.view === 'far', one = +S.view
    slots.forEach((s, i) => { s.g.position.set(tall ? (i % 2 - 0.5) * 1.5 : (i - 1.5) * 1.5, 0, tall ? (i < 2 ? -2.1 : 2.1) : 0); s.g.visible = !one || one === i + 1 })
    const fit = w => w / 2 / Math.tan(cam.fov * Math.PI / 360) / a
    if (one) { const p = slots[one - 1].g.position; Object.assign(want, { yaw: 0.28, pitch: 0.06, x: p.x, y: 0.82, z: p.z, dist: Math.max(5.9, fit(1.5)) }) }
    else if (far) Object.assign(want, { yaw: 0.35, pitch: 0.42, x: 0, y: 0.6, z: 0, dist: 28 })
    else Object.assign(want, { yaw: 0, pitch: tall ? 0.62 : 0.1, x: 0, y: tall ? 0.35 : 0.72, z: 0, dist: Math.max(tall ? 13 : 8.2, fit(tall ? 3.5 : 6.5)) })
    if (snap) Object.assign(rig, want)
  }
  const ptr = new Map()
  canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 1) { want.yaw -= (e.clientX - p[0]) * 0.008; want.pitch = Math.min(1.3, Math.max(0, want.pitch + (e.clientY - p[1]) * 0.005)) } else if (ptr.size === 2) { const o = [...ptr].find(a => a[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (b > 5) want.dist = Math.min(36, Math.max(3, want.dist * a / b)) } p[0] = e.clientX; p[1] = e.clientY })
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => ptr.delete(e.pointerId))
  canvas.addEventListener('wheel', e => { e.preventDefault(); want.dist = Math.min(36, Math.max(3, want.dist * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022))) }, { passive: false })

  const rows = [], group = (key, label, list) => { const bs = list.map(([v, n]) => [v, h('button', { type: 'button', onclick: () => set(key, v) }, n)]); rows.push([key, bs]); return h('div', { class: 'grp', role: 'group', 'aria-label': label }, h('span', { class: 'lb' }, label), ...bs.map(b => b[1])) }
  const ui = h('div', { class: 'ui' }, h('header', {}, h('div', { class: 'head' }, h('a', { href: 'index.html', class: 'back' }, '비교 목록')), h('h1', {}, 'World 캐릭터 후보'), h('p', { class: 'note' }, '')),
    ...slots.map(s => s.tag),
    h('div', { class: 'bar' }, group('view', '보기', [['all', '나란히'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['far', '게임 거리']]), group('act', '동작', [['stand', '서기'], ['walk', '걷기'], ['wave', '인사'], ['sit', '앉기']]), group('who', '사람', [[0, '코트'], [1, '멜빵'], [2, '치마'], [3, '묶은 머리'], [4, 'D 내 캐릭터']]), group('hat', '모자', Object.keys(HATS).map(k => [k, HATS[k][0]])), group('bag', '가방', [[true, '멤'], [false, '안 멤']]), group('night', '시간', [[false, '낮'], [true, '저녁']])))
  const sync = () => { document.body.classList.toggle('far', S.view === 'far'); for (const [k, bs] of rows) for (const [v, b] of bs) b.setAttribute('aria-pressed', String(S[k] === v)); const one = +S.view; ui.querySelector('.note').textContent = one ? `${one}. ${STYLES[one - 1].name}: ${STYLES[one - 1].line}` : S.view === 'far' ? '섬에서 놀 때와 비슷하게 작게 보이는 거리입니다.' : '옷은 모두 같고 비율과 얼굴만 다릅니다. 끌어서 돌려 볼 수 있습니다.' }
  function set(k, v) { S[k] = v; if (k === 'view') aim(still); if (k === 'who') S.hat = v === 4 ? 'beanie' : S.hat; if (k === 'who' || k === 'hat' || k === 'bag') dress(); if (k === 'night') light(); sync() }
  if (!clean) document.body.append(ui); else document.body.append(h('div', { class: 'ui' }, ...slots.map(s => s.tag)))
  const size = () => { R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); aim(true) }
  addEventListener('resize', size); light(); dress(); size(); sync()
  let last = performance.now(), t = +q.get('t') || 1; const V = new THREE.Vector3()
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * (still ? 0 : 1); U.uT.value = t
    const k = 1 - Math.exp(-9 * dt); for (const n in rig) rig[n] += (want[n] - rig[n]) * k
    const c = Math.cos(rig.pitch); cam.position.set(rig.x + Math.sin(rig.yaw) * c * rig.dist, Math.max(0.15, rig.y + Math.sin(rig.pitch) * rig.dist), rig.z + Math.cos(rig.yaw) * c * rig.dist); cam.lookAt(rig.x, rig.y, rig.z); cam.updateMatrixWorld()
    const one = +S.view
    slots.forEach((s, i) => { s.f.act(S.act, t); s.sm.visible = S.act === 'sit'; V.copy(s.g.position).project(cam); const X = V.x; V.copy(s.g.position); V.x += Math.sin(rig.yaw) * 0.72; V.z += Math.cos(rig.yaw) * 0.72; V.project(cam); V.x = X; s.tag.hidden = V.z > 1 || !!one && one !== i + 1; s.tag.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,0)` })
    R.render(scene, cam); window.__ready = 1; requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
