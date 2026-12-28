// Today's look, made with copies of the World's own kit.js and furniture.js (only the pet is retyped from world/pet.js).
import { THREE, U, rng } from './art.js'
import * as K from '../js/engine/kit.js'
import { piece } from '../js/home/furniture.js'
import * as P from './plan.js'
const mat = K.mat
export const now = {
  key: 'now', title: '지금 World', line: '비교용입니다. 실제 World 코드의 도형, 색, 빛을 가져와 같은 배치에 놓았습니다. 저녁 가로등 불빛만 비슷하게 흉내 냈습니다.', tone: THREE.ACESFilmicToneMapping, plazaY: 0.13, speed: 2.4, stride: 2.6,
  day: { top: '#3b97e6', hor: '#d2ecff', fog: [110, 420], sun: '#fff1d8', si: 2.3, dir: [-28, 52, 30], hs: '#eaf6ff', hg: '#c3e6a2', hi: 0.95, exp: 0.9 },
  eve: { top: '#2b3170', hor: '#c8607a', fog: [95, 390], sun: '#ffa890', si: 1.1, dir: [-40, 18, 14], hs: '#a8a8d8', hg: '#70749a', hi: 0.9, exp: 0.9, glow: '#5a2818' },
  build(X) {
    const s = X.scene, r = K.rng(5)
    const pos = [], c = [], seg = 64, C = new THREE.Color(), rs = [0, 0.3, 0.55, 0.8, 1], ds = [2, 4, 6, 8.5, 12, 40], y = d => { const t = Math.min(1, Math.max(0, d / 13)); return -2.7 * t * t * (3 - 2 * t) * 1.6 }
    const ring = [...rs.map(k => [k, 0]), ...ds.map(d => [1, d])], at = (q, i) => { const a = i / seg * 6.28319, R = P.landR(a) * q[0] + q[1]; return [Math.cos(a) * R, q[1] > 20 ? -5 : y(q[1]), Math.sin(a) * R] }
    for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < seg; i++) { const a = at(ring[j], i), b = at(ring[j], i + 1), p = at(ring[j + 1], i), q = at(ring[j + 1], i + 1); for (const t of j ? [[a, b, p], [b, q, p]] : [[a, q, p]]) { C.set(j < 5 ? '#7fd35f' : j < 8 ? '#f3dfa2' : '#d9c48e').offsetHSL(0, 0, (r() - 0.5) * 0.025); for (const v of t) { pos.push(...v); c.push(C.r, C.g, C.b) } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals()
    const L = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })); L.receiveShadow = true; s.add(L)
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500, 110, 110).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#25b3ea', transparent: true, opacity: 0.84, roughness: 0.35, flatShading: true })); sea.position.y = P.SEA
    sea.material.onBeforeCompile = q => { q.uniforms.uTime = U.uT; q.vertexShader = 'uniform float uTime;\n' + q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position);\n transformed.y += sin(position.x*0.27+uTime*0.9)*0.1 + cos(position.z*0.23-uTime*0.7)*0.1 + sin((position.x+position.z)*0.5+uTime*1.3)*0.045;') }; s.add(sea)
    const disc = (R, cc, dy) => { K.add(s, K.cyl(R, R, 0.08, 40), cc, 0, dy, 0).castShadow = false }
    disc(P.PLAZA_R, '#f6e7c0', 0.04); disc(4.1, '#ecd08e', 0.07); disc(3.7, '#f6e7c0', 0.1); disc(3, '#e9cc8c', 0.13)
    const f = K.grp(s, 0, 0.1, 0, 0, 0.8)
    K.add(f, K.cyl(2.5, 2.7, 0.7, 14), '#cfd3de', 0, 0.35, 0); K.add(f, K.cyl(2.2, 2.2, 0.1, 14), mat('#59c9ec', { opacity: 0.9, rough: 0.2 }), 0, 0.66, 0).castShadow = false; K.add(f, K.cyl(0.25, 0.35, 1.8, 8), '#cfd3de', 0, 1.4, 0); K.add(f, K.ico(0.45), K.glow('#8fd3ff', 0.5), 0, 2.5, 0)
    const hs = K.house(s, P.HOUSE.x, 0, P.HOUSE.z, P.HOUSE.ry, K.WORLD_SCALE, '#ff7a5c'), win = new THREE.MeshStandardMaterial({ color: '#8fd3ff', flatShading: true, roughness: 0.85, emissive: new THREE.Color('#ffd68a'), emissiveIntensity: 0 }); hs.traverse(o => { if (o.material === mat('#8fd3ff')) o.material = win })
    for (const [k, x, z, sc, v] of P.TREES) (k === 'pine' ? K.pine : k === 'palm' ? K.palm : K.tree)(s, x, k === 'palm' ? -0.02 : 0, z, sc * K.NATURE_SCALE, k === 'bloom' ? 0.8 : v)
    for (const [x, z, , v] of P.flowers(rng)) K.flower(s, x, 0, z, Math.min(0.99, v))
    for (const [x, z, sc, v] of P.ROCKS) K.rock(s, x, 0.1, z, sc * 1.1, v)
    const lamp = K.glow('#ffe9a8', 1)
    for (const [x, z] of P.LAMPS) { K.add(s, K.cyl(0.08, 0.12, 3.2, 6), '#46587a', x, 1.6, z); K.add(s, K.ico(0.28), lamp, x, 3.3, z); X.points.push([x, 3.1, z, '#ffd68c', 16, 9]) }
    { const B = P.BENCH, b = K.grp(s, B.x, 0.1, B.z, B.ry); K.add(b, K.box(2, 0.12, 0.6), '#9a6a45', 0, 0.45, 0); K.add(b, K.box(2, 0.5, 0.1), '#9a6a45', 0, 0.8, -0.28); for (const q of [-0.85, 0.85]) K.add(b, K.box(0.12, 0.45, 0.5), '#46587a', q, 0.22, 0) }
    const D = P.DECK; for (let i = 0; i < D.w; i++) K.add(s, K.box(0.98, D.y, D.d), i % 2 ? '#c9935f' : '#d29d69', D.x - D.w / 2 + 0.5 + i, D.y / 2, D.z)
    for (const [id, x, z, q] of P.FURN) { const m = piece(id); m.position.set(D.x + x, D.y + (id === 'rug' ? 0.005 : 0), D.z + z); m.rotation.y = q * Math.PI / 2; s.add(m) }
    const fig = K.character({}); fig.group.scale.setScalar(K.CHAR_SCALE); s.add(fig.group)
    X.player = { group: fig.group, pose(ph, a, t) { fig.pose(ph, a); if (a < 0.1) fig.pivots.body.scale.y = 1 + Math.sin(t * 2) * 0.008 } }
    X.pet = dog(s)
    X.update = (t, dt, n) => { win.emissiveIntensity = n * 1.2; lamp.emissiveIntensity = 1 + n * 1.3 }
  },
}
function dog(s) {
  const root = new THREE.Group(), rig = new THREE.Group(), S = { b: '#c98f56', d: '#7a4a2a', l: '#f0dcb8', n: '#2b2320' }, p = (g, w, h, d, c, x, y, z) => K.add(g, K.box(w, h, d), c, x, y, z); rig.position.set(0, 0.58, 0.45); root.add(rig); s.add(root); root.scale.setScalar(0.46)
  const leg = (g, x, y, z) => { const l = K.grp(g, x, y, z); p(l, 0.2, 0.58, 0.22, S.b, 0, -0.29, 0); p(l, 0.22, 0.1, 0.28, S.l, 0, -0.55, 0.03); return l }
  const L = [leg(root, -0.21, 0.58, 0.45), leg(root, 0.21, 0.58, 0.45), leg(rig, -0.21, 0, -0.9), leg(rig, 0.21, 0, -0.9)]
  p(rig, 0.62, 0.6, 1.4, S.b, 0, 0.22, -0.45); p(rig, 0.52, 0.1, 1, S.l, 0, -0.05, -0.4)
  const h = K.grp(rig, 0, 0.62, 0.38); p(h, 0.56, 0.5, 0.52, S.b, 0, 0, 0); p(h, 0.32, 0.24, 0.3, S.l, 0, -0.08, 0.41); p(h, 0.14, 0.1, 0.1, S.n, 0, -0.01, 0.58); for (const q of [-1, 1]) { p(h, 0.09, 0.11, 0.05, S.n, q * 0.17, 0.08, 0.27); p(h, 0.14, 0.38, 0.22, S.d, q * 0.34, -0.02, -0.05) }
  const tail = K.grp(rig, 0, 0.35, -1.12); p(tail, 0.14, 0.14, 0.55, S.d, 0, 0.12, -0.2)
  return { group: root, pose(ph, a, t) { const sit = 1 - a, w = Math.sin(ph) * 0.85 * a; L[0].rotation.x = w + sit * 0.1; L[1].rotation.x = -w + sit * 0.1; L[2].rotation.x = -w - sit * 1.25; L[3].rotation.x = w - sit * 1.25; rig.rotation.x = -0.4 * sit; rig.position.y = 0.58 - sit * 0.06; tail.rotation.set(0.7, Math.sin(t * 9) * 0.6, 0); h.rotation.x = sit * 0.2 + Math.sin(t * 1.7) * 0.03 } }
}
