// Shared art helpers: cached flat-shaded materials, geometry shortcuts, prop builders, instancing, ground rings.
// Props are authored at "reference scale" (a tree is ~3.3 units, the character ~2.9). Use NATURE_SCALE for trees/rocks/flowers
// and WORLD_SCALE for houses so they read correctly next to a 1.8 m walker (character is scaled by CHAR_SCALE).
import * as THREE from '../../vendor/three.module.min.js'

export const WORLD_SCALE = 1.6 // houses
export const NATURE_SCALE = 1.25 // trees, flowers, rocks
export const CHAR_SCALE = 0.62

const matCache = new Map()
// o: { em: emissive hex, ei: emissive intensity, opacity, rough, metal, side, flat:false for smooth shading }
export function mat(hex, o) {
  o = o || {}
  const key = hex + '|' + (o.em || '') + (o.ei || '') + '|' + (o.opacity === undefined ? '' : o.opacity) + (o.rough === undefined ? '' : o.rough) + (o.metal || '') + (o.side || '') + (o.flat === false ? 'S' : '')
  let m = matCache.get(key)
  if (m) return m
  m = new THREE.MeshStandardMaterial({ color: hex, flatShading: o.flat !== false, roughness: o.rough === undefined ? 0.85 : o.rough, metalness: o.metal || 0 })
  if (o.em) { m.emissive = new THREE.Color(o.em); m.emissiveIntensity = o.ei === undefined ? 0.6 : o.ei }
  if (o.opacity !== undefined && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity }
  if (o.side) m.side = o.side
  matCache.set(key, m)
  return m
}
export const glow = (hex, i) => mat(hex, { em: hex, ei: i === undefined ? 0.6 : i })

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s)
export const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s)
export const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d)
export const dod = r => new THREE.DodecahedronGeometry(r, 0)
export const torus = (r, t, rs = 6, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts)

// Seeded random generator (mulberry32).
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Adds a shadow-casting mesh to `p`. `color` is a hex string (cached material) or a material.
export function add(p, geo, color, x, y, z, o) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, o) : color)
  m.position.set(x || 0, y || 0, z || 0)
  m.castShadow = true
  m.receiveShadow = true
  p.add(m)
  return m
}
export function grp(p, x, y, z, ry, s) {
  const g = new THREE.Group()
  g.position.set(x || 0, y || 0, z || 0)
  if (ry) g.rotation.y = ry
  if (s) g.scale.setScalar(s)
  if (p) p.add(g)
  return g
}

export const GREENS = ['#3fb558', '#2c9c58', '#62cc5c', '#35a868']

// ---- Single-object props (use for a handful; use instancedProp for many) ----
export function tree(p, x, y, z, s, v) {
  const g = grp(p, x, y, z, v * 6, s)
  add(g, cyl(0.16, 0.24, 1.3, 6), '#9a6a45', 0, 0.65, 0)
  add(g, ico(1.15), GREENS[(v * 4) | 0], 0, 2.1, 0)
  if (v > 0.35) add(g, ico(0.75), GREENS[((v * 9) | 0) % 4], 0.75, 1.6, 0.3)
  if (v > 0.7) add(g, ico(0.6), GREENS[((v * 13) | 0) % 4], -0.6, 2.6, -0.3)
  return g
}
export function pine(p, x, y, z, s, v) {
  const g = grp(p, x, y, z, v * 6, s)
  add(g, cyl(0.14, 0.2, 1, 6), '#8a5a3c', 0, 0.5, 0)
  add(g, cone(1.2, 1.7, 7), '#3a9d6b', 0, 1.7, 0)
  add(g, cone(0.92, 1.5, 7), '#43ab74', 0, 2.6, 0)
  add(g, cone(0.6, 1.2, 7), '#52ba80', 0, 3.4, 0)
  return g
}
export function palm(p, x, y, z, s, v) {
  const g = grp(p, x, y, z, v * 6, s)
  let px = 0, py = 0
  for (let i = 0; i < 5; i++) {
    const seg = add(g, cyl(0.16, 0.2, 0.8, 6), '#b98a5a', px, py + 0.4, 0)
    seg.rotation.z = -i * 0.07
    px += i * 0.055; py += 0.76
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283
    const l = add(g, cone(0.42, 2, 4), i % 2 ? '#57c06a' : '#3fae6a', px + Math.cos(a) * 0.85, py - 0.1, Math.sin(a) * 0.85)
    l.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25)
    l.scale.z = 0.45
  }
  return g
}
export function rock(p, x, y, z, s, v, col) {
  const m = add(p, dod(1), col || '#b9bcc6', x, y, z)
  m.scale.set(s * (0.8 + v * 0.5), s * (0.55 + v * 0.3), s)
  m.rotation.set(v * 3, v * 5, v)
  return m
}
export function cloud(p, x, y, z, s, v) {
  const g = grp(p, x, y, z, v * 3, s)
  const m = mat('#ffffff', { em: '#ffffff', ei: 0.32 })
  ;[[0, 0, 0, 1.6], [1.8, -0.1, 0.3, 1.2], [-1.7, -0.15, -0.2, 1.1], [0.5, 0.5, -0.4, 1.1]].forEach(q => {
    const c = add(g, ico(q[3]), m, q[0], q[1], q[2])
    c.scale.y = 0.62
    c.castShadow = false; c.receiveShadow = false
  })
  return g
}
const FLOWER_COLS = ['#ff8a7a', '#ffd166', '#ffffff', '#c59bff']
export function flower(p, x, y, z, v) {
  add(p, cyl(0.03, 0.03, 0.35, 4), '#4aa35a', x, y + 0.17, z)
  add(p, ico(0.13), FLOWER_COLS[(v * 4) | 0], x, y + 0.4, z)
}
export function house(p, x, y, z, ry, s, roof) {
  const g = grp(p, x, y, z, ry, s)
  add(g, box(3, 2.2, 2.6), '#fff3dc', 0, 1.1, 0)
  const r = add(g, cone(2.5, 1.6, 4), roof || '#ff7a5c', 0, 3, 0)
  r.rotation.y = Math.PI / 4
  add(g, box(0.7, 1.2, 0.1), '#9a6a45', 0, 0.6, 1.31)
  add(g, box(0.6, 0.6, 0.1), '#8fd3ff', -0.95, 1.3, 1.31)
  add(g, box(0.6, 0.6, 0.1), '#8fd3ff', 0.95, 1.3, 1.31)
  add(g, box(0.45, 1, 0.45), '#e8dcc6', 0.8, 3.2, -0.3)
  return g
}

// Name-tag anchor height (metres above the landmark's base, at scale 1) for a kind.
export const TAG_HEIGHT = { obelisk: 8.6, cabinet: 5.6, board: 6, hall: 6.4, beacon: 8.4 }
export const tagHeight = kind => TAG_HEIGHT[kind] || 7

// kinds: obelisk | cabinet | board | hall | beacon. Front faces local +z. Unknown kinds fall back to obelisk.
export function landmark(p, kind, x, y, z, ry, s) {
  const g = grp(p, x, y, z, ry, s)
  const m = (geo, c, a, b, d, o) => add(g, geo, c, a, b, d, o)
  const body = '#fff6e6', dark = '#46587a'
  if (kind === 'cabinet') {
    m(box(2.6, 3.4, 2), '#5aa9e6', 0, 1.7, 0); m(box(2.8, 0.7, 2.2), '#ffd166', 0, 3.75, 0)
    add(g, box(2, 1.3, 0.12), glow('#8ff0d0', 0.7), 0, 2.5, 1.02)
    m(box(2.6, 0.3, 0.9), dark, 0, 1.45, 1.3); m(box(0.25, 0.25, 0.25), '#e2574c', -0.5, 1.72, 1.4); m(box(0.25, 0.25, 0.25), '#ffd166', 0.4, 1.72, 1.4)
  } else if (kind === 'board') {
    m(box(0.25, 3.2, 0.25), '#9a6a45', -1.7, 1.6, 0); m(box(0.25, 3.2, 0.25), '#9a6a45', 1.7, 1.6, 0)
    m(box(4.6, 2.8, 0.25), body, 0, 3.6, 0); m(box(3.8, 0.4, 0.1), '#e2574c', 0, 4.5, 0.17)
    for (let q = 0; q < 3; q++) m(box(3.8 - q * 0.7, 0.16, 0.1), dark, -q * 0.35, 3.8 - q * 0.5, 0.17)
  } else if (kind === 'hall') {
    m(box(5, 0.4, 4.6), '#e8dcc6', 0, 0.2, 0); m(box(3.4, 2.4, 2.6), '#ffe9c2', 0, 1.6, -0.5)
    ;[-2, -0.67, 0.67, 2].forEach(xx => m(cyl(0.22, 0.22, 2.4, 8), body, xx, 1.6, 1.8))
    m(box(5, 0.35, 4.6), body, 0, 2.98, 0); m(cone(3.2, 1.3, 4), '#3fb5a0', 0, 3.8, 0).rotation.y = Math.PI / 4
    m(box(1, 1.5, 0.1), '#9a6a45', 0, 1.15, 0.82)
  } else if (kind === 'beacon') {
    m(cyl(1.2, 1.4, 0.5, 8), dark, 0, 0.25, 0); m(cyl(0.16, 0.22, 5.4, 6), body, 0, 3.2, 0)
    add(g, ico(0.75), glow('#9b8cff', 0.7), 0, 6.3, 0)
    m(torus(1.4, 0.08, 5, 22), '#9b8cff', 0, 4.8, 0).rotation.x = Math.PI / 2
    m(torus(2, 0.08, 5, 26), '#c9bfff', 0, 3.9, 0).rotation.x = Math.PI / 2
  } else { // obelisk
    m(box(2.6, 0.6, 2.6), dark, 0, 0.3, 0); m(box(1.3, 5, 1.3), body, 0, 3.1, 0)
    m(cone(1, 1.5, 4), '#e2574c', 0, 6.35, 0).rotation.y = Math.PI / 4
    m(box(0.9, 1.6, 0.9), '#cfd3de', -2.1, 0.8, 0.6); m(box(0.7, 1, 0.7), '#cfd3de', 2, 0.5, -0.4)
    add(g, box(0.5, 0.5, 0.14), glow('#ffd166', 0.8), 0, 3.7, 0.68)
  }
  return g
}

// Walking character. Faces local +z, feet at y = 0, ~2.9 units tall (scale by CHAR_SCALE for 1.8 m).
// pose(phase, amount): phase is the walk-cycle angle in radians, amount 0 (idle) .. 1 (full stride).
// Look options (all optional, defaults are the original look): skin, hair (colour), hairStyle 'short'|'long'|'bun'|'none',
// shirt, pants, shoes, hat 'none'|'cap'|'beanie'|'straw'|'crown', hatColor, backpack 'none'|'small'|'big'.
// setLook(partial) re-dresses the figure in place. `player: true` marks a figure that wears the visitor's own look: it is
// registered here and follows setPlayerLook() (js/world/character.js), whatever order modules are installed in.
export const DEFAULT_LOOK = { skin: '#f6cfa6', hair: '#3a2a22', hairStyle: 'short', shirt: '#e2574c', pants: '#34446b', shoes: '#3a2a22', hat: 'none', hatColor: '', backpack: 'small' }
const playerFigures = []
let playerLook = null
export function setPlayerLook(look) {
  playerLook = look ? Object.assign({}, look) : null
  for (const c of playerFigures) c.setLook(playerLook || DEFAULT_LOOK)
}
export function getPlayerLook() { return playerLook }

const HAT_DEFAULT = { cap: '#d9473f', beanie: '#3a86d9', straw: '#f0d68a', crown: '#ffc83d' }
export function character(o) {
  o = o || {}
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  const parts = { skin: [], shirt: [], pants: [], shoes: [] }
  const reg = (slot, m) => { parts[slot].push(m); return m }
  const l1 = grp(body, -0.22, 0.85, 0), l2 = grp(body, 0.22, 0.85, 0)
  ;[l1, l2].forEach(l => { reg('pants', add(l, box(0.36, 0.85, 0.38), '#fff', 0, -0.42, 0)); reg('shoes', add(l, box(0.38, 0.2, 0.5), '#fff', 0, -0.85, 0.06)) })
  reg('shirt', add(body, box(0.98, 0.95, 0.58), '#fff', 0, 1.33, 0)); reg('shoes', add(body, box(1, 0.14, 0.6), '#fff', 0, 0.9, 0))
  const a1 = grp(body, -0.63, 1.72, 0), a2 = grp(body, 0.63, 1.72, 0)
  ;[a1, a2].forEach(a => { reg('shirt', add(a, box(0.26, 0.8, 0.28), '#fff', 0, -0.36, 0)); reg('skin', add(a, box(0.24, 0.22, 0.26), '#fff', 0, -0.84, 0)) })
  reg('skin', add(body, box(0.78, 0.72, 0.72), '#fff', 0, 2.2, 0))
  add(body, box(0.1, 0.14, 0.05), '#2b2320', -0.18, 2.22, 0.37); add(body, box(0.1, 0.14, 0.05), '#2b2320', 0.18, 2.22, 0.37)
  // Hair, hat and backpack are rebuilt on every setLook (a handful of boxes; geometry is disposed).
  const dyn = new THREE.Group()
  body.add(dyn)
  const look = Object.assign({}, DEFAULT_LOOK)
  const mine = (geo, color, x, y, z) => add(dyn, geo, color, x, y, z)
  function dress() {
    for (let i = dyn.children.length - 1; i >= 0; i--) { dyn.children[i].geometry.dispose(); dyn.remove(dyn.children[i]) }
    const hc = look.hair, hs = look.hairStyle
    if (hs !== 'none') {
      mine(box(0.84, 0.3, 0.8), hc, 0, 2.62, -0.02); mine(box(0.84, 0.5, 0.2), hc, 0, 2.3, -0.36)
      if (hs === 'long') { mine(box(0.9, 0.95, 0.2), hc, 0, 2.15, -0.38); mine(box(0.12, 0.7, 0.5), hc, -0.45, 2.3, -0.08); mine(box(0.12, 0.7, 0.5), hc, 0.45, 2.3, -0.08) }
      if (hs === 'bun') mine(box(0.42, 0.42, 0.42), hc, 0, 2.98, -0.12)
    }
    const hat = look.hat, col = look.hatColor || HAT_DEFAULT[hat]
    if (hat === 'cap') { mine(box(0.9, 0.3, 0.88), col, 0, 2.7, -0.02); mine(box(0.8, 0.06, 0.46), col, 0, 2.58, 0.62) }
    else if (hat === 'beanie') { mine(box(0.92, 0.42, 0.9), col, 0, 2.66, -0.02); mine(box(0.96, 0.12, 0.94), '#fff', 0, 2.5, -0.02); mine(box(0.2, 0.2, 0.2), '#fff', 0, 2.97, -0.02) }
    else if (hat === 'straw') { mine(cyl(1.05, 1.05, 0.07, 12), col, 0, 2.62, 0); mine(cyl(0.5, 0.56, 0.36, 10), col, 0, 2.82, 0); mine(cyl(0.57, 0.57, 0.1, 10), '#c9523f', 0, 2.72, 0) }
    else if (hat === 'crown') {
      mine(cyl(0.5, 0.5, 0.3, 8), col, 0, 2.74, 0)
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; mine(cone(0.13, 0.32, 4), col, Math.sin(a) * 0.4, 3.04, Math.cos(a) * 0.4) }
      mine(box(0.14, 0.14, 0.06), '#e2574c', 0, 2.74, 0.5)
    }
    if (look.backpack === 'small') { mine(box(0.66, 0.78, 0.32), '#ffd166', 0, 1.38, -0.45); mine(box(0.5, 0.2, 0.34), '#f0b84a', 0, 1.82, -0.45) }
    else if (look.backpack === 'big') { mine(box(0.9, 1.05, 0.46), '#ffd166', 0, 1.36, -0.5); mine(box(0.74, 0.26, 0.48), '#f0b84a', 0, 1.9, -0.5); mine(box(0.5, 0.36, 0.14), '#f0b84a', 0, 1.1, -0.76) }
  }
  function setLook(l) {
    Object.assign(look, l)
    for (const slot in parts) { const m = mat(look[slot]); for (const mesh of parts[slot]) mesh.material = m }
    dress()
  }
  setLook(o)
  const fig = {
    group: root,
    pivots: { body, l1, l2, a1, a2 }, // hips and shoulders (rotation.x swings); a2 is the figure's left arm
    setLook,
    get look() { return look },
    pose(phase, amt) {
      const s = Math.sin(phase)
      l1.rotation.x = s * 0.8 * amt; l2.rotation.x = -s * 0.8 * amt
      a1.rotation.x = -s * 0.7 * amt; a2.rotation.x = s * 0.7 * amt
      body.position.y = Math.abs(Math.cos(phase)) * 0.09 * amt
    },
  }
  if (o.player) { playerFigures.push(fig); if (playerLook) fig.setLook(playerLook) }
  return fig
}

// ---- Instancing ----
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _p = new THREE.Matrix4()
const _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color(), _qy = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0)
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)

// parts: [{ geo, color, vary?, colors?(item,i)->hex, pos:[x,y,z], scale?:number|[x,y,z], rot?:[x,y,z], when?(item)->bool }]
// items: [{ x, y, z, ry, s, v }] (v is a 0..1 variant number). One InstancedMesh per part, added to `parent`.
export function instancedProp(parent, parts, items, o) {
  o = o || {}
  const out = []
  for (const part of parts) {
    const mesh = new THREE.InstancedMesh(part.geo, part.colors || part.vary ? mat('#ffffff') : mat(part.color), items.length)
    const base = part.color ? new THREE.Color(part.color) : null
    const pp = part.pos || [0, 0, 0]
    const sc = part.scale === undefined ? [1, 1, 1] : typeof part.scale === 'number' ? [part.scale, part.scale, part.scale] : part.scale
    _e.set(...(part.rot || [0, 0, 0]))
    _q.setFromEuler(_e)
    _l.compose(_pos.set(pp[0], pp[1], pp[2]), _q, _sc.set(sc[0], sc[1], sc[2]))
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (part.when && !part.when(it)) { mesh.setMatrixAt(i, ZERO) } else {
        _qy.setFromAxisAngle(_up, it.ry || 0)
        const s = it.s || 1
        _p.compose(_pos.set(it.x, it.y, it.z), _qy, _sc.set(s, s, s))
        _m.multiplyMatrices(_p, _l)
        mesh.setMatrixAt(i, _m)
      }
      if (part.colors) mesh.setColorAt(i, _c.set(part.colors(it, i)))
      else if (part.vary) mesh.setColorAt(i, _c.copy(base).offsetHSL(0, 0, ((it.v === undefined ? 0.5 : it.v) - 0.5) * part.vary))
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.castShadow = o.shadow !== false
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    parent.add(mesh)
    out.push(mesh)
  }
  return out
}

// ---- Glowing ground ring (conforms to terrain) ----
// hAt(x, z) gives the ground height; with opts.y the ring is flat at that height. Returned group has
// userData.setColor(hex), userData.update(time) (gentle pulse).
export function groundRing(r, hex, hAt, cx, cz, opts) {
  opts = opts || {}
  const y0 = opts.y !== undefined ? opts.y : hAt(cx, cz)
  const lift = 0.1
  function polar(r0, r1, seg, rings) {
    const pos = [], idx = []
    for (let j = 0; j <= rings; j++) {
      const rr = r0 + ((r1 - r0) * j) / rings
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr
        pos.push(x, (opts.y !== undefined ? 0 : hAt(cx + x, cz + z) - y0) + lift, z)
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1
      idx.push(a, b, c, b, d, c)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    return g
  }
  const mk = (geo, op, ro) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    m.renderOrder = ro
    return m
  }
  const g = new THREE.Group()
  const band = mk(polar(r - 0.6, r, 72, 1), 0.95, 2)
  const disc = mk(polar(0.01, r - 0.6, 48, 4), 0.2, 1)
  g.add(disc, band)
  g.position.set(cx, y0, cz)
  g.userData.setColor = h => { band.material.color.set(h); disc.material.color.set(h) }
  g.userData.update = t => {
    band.material.opacity = 0.8 + Math.sin(t * 3 + cx) * 0.15
    disc.material.opacity = 0.17 + Math.sin(t * 3 + cx) * 0.06
  }
  return g
}
