// Fixed places: plaza, tunnel hill with portals, docks, airstrip + hangar, launch pad, garage, sky isles.
// Rings, unlock logic and vehicles belong to the vehicle modules; these are only the surroundings.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'
import * as K from '../engine/kit.js'

const hash = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s) }

export function buildPlaza(G, scene) {
  const P = L.PLAZA, y = G.heightAt(P.x, P.z)
  const disc = (r, c, dy, seg = 40) => { const m = K.add(scene, K.cyl(r, r, 0.08, seg), c, P.x, y + dy, P.z); m.castShadow = false; m.material = m.material.clone(); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1; return m }
  disc(P.r, '#f6e7c0', 0.04); disc(8.6, '#ecd08e', 0.07); disc(8.0, '#f6e7c0', 0.1); disc(4.2, '#e9cc8c', 0.13)
  // fountain
  K.add(scene, K.cyl(2.5, 2.7, 0.7, 14), '#cfd3de', P.x, y + 0.35, P.z)
  K.add(scene, K.cyl(2.2, 2.2, 0.1, 14), K.mat('#59c9ec', { opacity: 0.9, rough: 0.2 }), P.x, y + 0.66, P.z).castShadow = false
  K.add(scene, K.cyl(0.25, 0.35, 1.8, 8), '#cfd3de', P.x, y + 1.4, P.z)
  K.add(scene, K.ico(0.45), K.glow('#8fd3ff', 0.5), P.x, y + 2.5, P.z)
  G.addCollider(P.x, P.z, 2.9)
  // lamps and benches around the edge
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = P.x + Math.cos(a) * (P.r - 1), z = P.z + Math.sin(a) * (P.r - 1)
    K.add(scene, K.cyl(0.08, 0.12, 3.2, 6), '#46587a', x, y + 1.6, z)
    K.add(scene, K.ico(0.28), K.glow('#ffe9a8', 1.0), x, y + 3.3, z)
    G.addCollider(x, z, 0.3)
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.5 + 0.5, x = P.x + Math.cos(a) * (P.r - 3.2), z = P.z + Math.sin(a) * (P.r - 3.2)
    const b = K.grp(scene, x, y + 0.1, z, -a + Math.PI / 2)
    K.add(b, K.box(2, 0.12, 0.6), '#9a6a45', 0, 0.45, 0); K.add(b, K.box(2, 0.5, 0.1), '#9a6a45', 0, 0.8, -0.28)
    K.add(b, K.box(0.12, 0.45, 0.5), '#46587a', -0.85, 0.22, 0); K.add(b, K.box(0.12, 0.45, 0.5), '#46587a', 0.85, 0.22, 0)
    G.addCollider(x, z, 1)
  }
}

// Tunnel hill: a solid mound. The rail enters through a stone-lined stub ending in a black wall at each side:
// the train drives into the black end and the mound hides it (train module: just run along L.RAIL).
export function buildHill(G, scene, T) {
  const H = L.TUNNEL_HILL, base = G.heightAt(H.x, H.z)
  // steep rocky flanks: the train must be fully inside the mound by the time it passes the cliff face (r ~ 22)
  const prof = [[0, H.h], [7, H.h * 0.97], [12, H.h * 0.88], [16, H.h * 0.74], [19.5, H.h * 0.6], [21.4, H.h * 0.46], [22.2, H.h * 0.4], [22.5, -0.6]]
  const g = new THREE.LatheGeometry(prof.slice().reverse().map(p => new THREE.Vector2(p[0] * (H.r / 22), p[1])), 18)
  const pa = g.attributes.position, col = []
  const cg = new THREE.Color('#72cf55'), cr = new THREE.Color('#aeb4c2'), c = new THREE.Color()
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), j = hash(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4))
    const r = Math.hypot(x, z)
    if (r > 0.5 && y > 0) { const k = 1 + (j - 0.5) * 0.09; pa.setXYZ(i, x * k, y + (j - 0.5) * 0.9, z * k) }
    c.copy(cg).lerp(cr, Math.max(0, Math.min(1, (H.h * 0.55 - y) / (H.h * 0.2) + (j - 0.5) * 0.4)))
    col.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  const hill = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }))
  hill.position.set(H.x, base, H.z)
  hill.castShadow = true; hill.receiveShadow = true
  scene.add(hill)
  G.addCollider(H.x, H.z, H.r - 0.5)

  // find where the rail crosses 25 m from the hill centre
  const R = L.RAIL, cross = []
  let prev = null
  for (let i = 0; i <= 3600; i++) {
    const a = (i / 3600) * Math.PI * 2, x = R.x + R.rx * Math.cos(a), z = R.z + R.rz * Math.sin(a), d = Math.hypot(x - H.x, z - H.z) - (H.r + 3)
    if (prev !== null && (prev < 0) !== (d < 0)) cross.push(a)
    prev = d
  }
  const stone = '#b9bcc6'
  cross.forEach(a => {
    const x = R.x + R.rx * Math.cos(a), z = R.z + R.rz * Math.sin(a), y = G.heightAt(x, z)
    const tx = -R.rx * Math.sin(a), tz = R.rz * Math.cos(a)
    let hx = x - H.x, hz = z - H.z // outward from the hill
    const out = tx * hx + tz * hz >= 0 ? 1 : -1
    const ry = Math.atan2(tx * out, tz * out) // local +z points out of the hill
    const p = K.grp(scene, x, y, z, ry)
    // stub against the cliff face: open front at local z = +0.4, black end wall at z = -2.6
    K.add(p, K.box(0.9, 5.4, 3.2), stone, -2.9, 2.7, -1.1); K.add(p, K.box(0.9, 5.4, 3.2), stone, 2.9, 2.7, -1.1)
    K.add(p, K.box(6.7, 0.9, 3.2), '#a6abb9', 0, 5.4, -1.1)
    K.add(p, K.box(6.9, 0.5, 0.8), '#e2574c', 0, 6.1, 0)
    K.add(p, K.box(5, 5.1, 0.3), '#0b0f1a', 0, 2.55, -2.55)
    K.add(p, K.box(5, 0.05, 3), '#2f3441', 0, 0.03, -1.1).castShadow = false
    ;[-1, 1].forEach(sd => { for (let k = 0; k < 2; k++) { const q = new THREE.Vector3(sd * 2.9, 0, -k * 1.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); G.addCollider(x + q.x, z + q.z, 1.5) } })
  })
}

export function buildDocks(G, scene) {
  const parts = {}
  L.DOCKS.forEach(d => {
    const g = K.grp(scene, d.x, 0, d.z, d.h)
    const top = 0.62
    K.add(g, K.box(3.4, 0.3, d.len), '#c99a66', 0, top, d.len / 2)
    for (let z = 0.8; z < d.len; z += 1.4) K.add(g, K.box(3.45, 0.02, 0.1), '#a97a4a', 0, top + 0.16, z).castShadow = false
    for (let z = 0.5; z <= d.len; z += 3.5) [-1.55, 1.55].forEach(x => K.add(g, K.cyl(0.17, 0.2, 3.4, 6), '#8a5a3c', x, top - 1.1, z))
    ;[-1.4, 1.4].forEach(x => { K.add(g, K.cyl(0.18, 0.18, 0.5, 6), '#46587a', x, top + 0.4, d.len - 0.3) })
    K.add(g, K.cyl(0.07, 0.07, 2.6, 6), '#46587a', 1.5, top + 1.4, d.len * 0.5)
    K.add(g, K.ico(0.2), K.glow('#ffe9a8', 1), 1.5, top + 2.8, d.len * 0.5)
    parts[d.id] = { x: d.x + Math.sin(d.h) * d.len, z: d.z + Math.cos(d.h) * d.len, h: d.h, deckY: top + 0.15 }
  })
  return parts
}

export function buildAirstrip(G, scene) {
  const A = L.AIRSTRIP, y = G.heightAt(A.x, A.z)
  const g = K.grp(scene, A.x, y, A.z, A.h)
  K.add(g, K.box(A.width, 0.14, A.len), '#4a5468', 0, 0.07, 0).castShadow = false
  const w = '#f4f4f0'
  for (let z = -A.len / 2 + 8; z < A.len / 2 - 6; z += 8) K.add(g, K.box(0.5, 0.02, 4), w, 0, 0.16, z).castShadow = false
  ;[-1, 1].forEach(s => K.add(g, K.box(0.3, 0.02, A.len - 2), w, s * (A.width / 2 - 0.8), 0.16, 0).castShadow = false)
  ;[-1, 1].forEach(e => { for (let i = -3; i <= 3; i++) if (i) K.add(g, K.box(0.7, 0.02, 4), w, i * 1.6, 0.16, e * (A.len / 2 - 4)).castShadow = false })
  // windsock
  const sx = A.width / 2 + 3, sz = -A.len / 2 + 14
  K.add(g, K.cyl(0.08, 0.1, 4, 6), '#46587a', sx, 2, sz)
  const sock = K.add(g, K.cone(0.5, 1.8, 8), '#ff7a3c', sx, 3.9, sz + 0.9); sock.rotation.x = Math.PI / 2
  // parking pad
  const pk = L.AIRSTRIP.parking, py = G.heightAt(pk.x, pk.z)
  const pad = K.add(scene, K.cyl(6.5, 6.5, 0.12, 24), '#4a5468', pk.x, py + 0.06, pk.z); pad.castShadow = false
  K.add(scene, K.cyl(5.8, 5.8, 0.02, 24), '#ffd166', pk.x, py + 0.13, pk.z).castShadow = false
  K.add(scene, K.cyl(5.3, 5.3, 0.03, 24), '#4a5468', pk.x, py + 0.14, pk.z).castShadow = false

  // hangar: front faces the runway
  const hg = L.AIRSTRIP.hangar, hy = G.heightAt(hg.x, hg.z), face = Math.atan2(A.x - hg.x, A.z - hg.z)
  const h = K.grp(scene, hg.x, hy, hg.z, face)
  const sh = new THREE.Shape()
  sh.moveTo(-5.5, 0); sh.lineTo(-5.5, 3.6); sh.absarc(0, 3.6, 5.5, Math.PI, 0, true); sh.lineTo(5.5, 0); sh.lineTo(-5.5, 0)
  const eg = new THREE.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: false, curveSegments: 10 })
  eg.translate(0, 0, -7)
  K.add(h, eg, '#cfd6e6', 0, 0, 0)
  K.add(h, K.box(7.4, 4.6, 0.3), '#3a4660', 0, 2.3, 7.05)
  K.add(h, K.box(7.8, 0.5, 0.4), '#e2574c', 0, 4.9, 7.05)
  ;[-4, 0, 4].forEach(zz => { const q = new THREE.Vector3(0, 0, zz).applyAxisAngle(new THREE.Vector3(0, 1, 0), face); G.addCollider(hg.x + q.x, hg.z + q.z, 6) })
  return { parking: pk, hangar: hg, runway: { x: A.x, z: A.z, y: y + 0.14 } }
}

export function buildLaunchPad(G, scene) {
  const P = L.LAUNCH_PAD, y = G.heightAt(P.x, P.z)
  K.add(scene, K.cyl(P.r, P.r + 0.4, 0.3, 32), '#c9ccd6', P.x, y + 0.15, P.z)
  K.add(scene, K.cyl(P.r - 1.2, P.r - 1.2, 0.03, 32), '#9aa0b0', P.x, y + 0.31, P.z).castShadow = false
  K.add(scene, K.cyl(P.r - 2.4, P.r - 2.4, 0.03, 32), '#c9ccd6', P.x, y + 0.33, P.z).castShadow = false
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, b = K.add(scene, K.box(1.6, 0.05, 0.6), i % 2 ? '#ffd166' : '#2f3a52', P.x + Math.cos(a) * (P.r - 0.5), y + 0.32, P.z + Math.sin(a) * (P.r - 0.5))
    b.rotation.y = -a; b.castShadow = false
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = P.x + Math.cos(a) * (P.r + 2.6), z = P.z + Math.sin(a) * (P.r + 2.6)
    K.add(scene, K.cyl(0.1, 0.14, 3.6, 6), '#46587a', x, G.heightAt(x, z) + 1.8, z)
    K.add(scene, K.ico(0.3), K.glow('#ff8a7a', 1), x, G.heightAt(x, z) + 3.8, z)
    G.addCollider(x, z, 0.3)
  }
  return { x: P.x, z: P.z, r: P.r, topY: y + 0.3 }
}

export function buildGarage(G, scene) {
  const g0 = L.GARAGE, y = G.heightAt(g0.x, g0.z), ry = g0.h
  const g = K.grp(scene, g0.x, y, g0.z, ry)
  K.add(g, K.box(10, 4, 7), '#e8dcc6', 0, 2, 0)
  K.add(g, K.box(10.8, 0.5, 7.8), '#46587a', 0, 4.2, 0)
  K.add(g, K.box(10.8, 0.3, 0.5), '#e2574c', 0, 3.7, 3.7)
  K.add(g, K.box(5.4, 3.2, 0.3), '#2c3446', 0, 1.6, 3.5)
  K.add(g, K.box(5.8, 0.3, 0.4), '#ffd166', 0, 3.3, 3.55)
  K.add(g, K.box(1.2, 1.2, 0.2), '#8fd3ff', -4, 2.4, 3.52)
  ;[-3, 0, 3].forEach(x => { const q = new THREE.Vector3(x, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); G.addCollider(g0.x + q.x, g0.z + q.z, 3.6) })
  const fx = Math.sin(ry), fz = Math.cos(ry)
  return { x: g0.x, z: g0.z, front: { x: g0.x + fx * 7, z: g0.z + fz * 7, h: ry } }
}

// Floating isles with a flat top at altitude y; registers walkable platforms.
export function buildSkyIsles(G, scene, platforms) {
  L.SKY_ISLES.forEach((s, i) => {
    const g = K.grp(scene, s.x, s.y, s.z)
    K.add(g, K.cyl(s.r, s.r * 0.93, 0.9, 14), '#7fd45a', 0, -0.45, 0)
    K.add(g, K.cyl(s.r * 0.93, s.r * 0.8, 0.7, 14), '#c9a27a', 0, -1.2, 0)
    K.add(g, K.cone(s.r * 0.8, s.r * 1.5, 10), '#b88f6a', 0, -1.55 - s.r * 0.75, 0).rotation.x = Math.PI
    const q = K.rng(70 + i)
    for (let k = 0; k < 4; k++) { const a = q() * 6.28; K.add(g, K.cone(s.r * 0.25, s.r * 0.7, 5), '#a67f5d', Math.cos(a) * s.r * 0.5, -1.8 - s.r * 0.35, Math.sin(a) * s.r * 0.5).rotation.x = Math.PI }
    const n = Math.round(s.r / 5)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.28 + q(), d = s.r * (0.72 + q() * 0.18), x = Math.cos(a) * d, z = Math.sin(a) * d
      if (Math.hypot(s.x + x - s.pad.x, s.z + z - s.pad.z) < s.pad.r + 4) continue
      ;(q() > 0.5 ? K.tree : K.pine)(g, x, 0, z, (0.8 + q() * 0.4) * K.NATURE_SCALE, q())
    }
    for (let k = 0; k < 3; k++) { const a = q() * 6.28; K.rock(g, Math.cos(a) * s.r * 0.85, 0.1, Math.sin(a) * s.r * 0.85, 0.7 + q() * 0.5, q()) }
    platforms.push({ x: s.x, z: s.z, r: s.r, y: s.y })
  })
}
