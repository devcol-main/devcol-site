// Helpers for putting things on the Arcade Planet: instanced props oriented to the surface, conforming ground
// rings, orbiting cloud puffs, stars and a text-on-canvas texture. Init-time code may allocate; update closures do not.
import * as THREE from '../../vendor/three.module.min.js'
import * as K from '../engine/kit.js'
import { R, radiusAt, anyTangent } from './planet-terrain.js'

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _b = new THREE.Matrix4(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _pos = new THREE.Vector3()
const _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color()
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)

// items: [{ p: unit Vector3, ry, s, v, lift }]; parts as in K.instancedProp ({ geo, color, vary, colors(item,i), pos, scale, rot, when }).
export function orientedInstances(parent, parts, items, o) {
  o = o || {}
  const out = []
  for (const part of parts) {
    const mesh = new THREE.InstancedMesh(part.geo, part.colors || part.vary ? K.mat('#ffffff') : K.mat(part.color), items.length)
    const base = part.color ? new THREE.Color(part.color) : null
    const pp = part.pos || [0, 0, 0]
    const sc = part.scale === undefined ? [1, 1, 1] : typeof part.scale === 'number' ? [part.scale, part.scale, part.scale] : part.scale
    _e.set(...(part.rot || [0, 0, 0]))
    _l.compose(_pos.set(pp[0], pp[1], pp[2]), _q.setFromEuler(_e), _sc.set(sc[0], sc[1], sc[2]))
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (part.when && !part.when(it)) mesh.setMatrixAt(i, ZERO)
      else {
        const p = it.p
        anyTangent(p, _z).applyAxisAngle(p, it.ry || 0)
        _x.crossVectors(p, _z)
        _b.makeBasis(_x, p, _z)
        const s = it.s || 1, r = radiusAt(p.x, p.y, p.z) + (it.lift || 0)
        _b.scale(_sc.set(s, s, s))
        _b.setPosition(p.x * r, p.y * r, p.z * r)
        mesh.setMatrixAt(i, _m.multiplyMatrices(_b, _l))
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

// Group placed on the surface at unit point p, up = normal, local +z toward tangent heading ry (about up).
export function surfaceGroup(parent, p, ry, s, lift) {
  const g = new THREE.Group()
  anyTangent(p, _z).applyAxisAngle(p, ry || 0)
  _x.crossVectors(p, _z)
  g.quaternion.setFromRotationMatrix(_m.makeBasis(_x, p, _z))
  const r = radiusAt(p.x, p.y, p.z) + (lift || 0)
  g.position.set(p.x * r, p.y * r, p.z * r)
  if (s) g.scale.setScalar(s)
  if (parent) parent.add(g)
  return g
}

// Glowing ring lying on the sphere around unit point p (conforms to the ground like K.groundRing).
// Returns a group at the origin with userData.setColor(hex) and userData.update(time).
export function sphereRing(p, r, hex) {
  const t0 = anyTangent(p, new THREE.Vector3()), t1 = new THREE.Vector3().crossVectors(p, t0)
  const vp = new THREE.Vector3()
  function polar(r0, r1, seg, rings) {
    const pos = [], idx = []
    for (let j = 0; j <= rings; j++) {
      const rr = r0 + ((r1 - r0) * j) / rings
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, ang = rr / R
        const sa = Math.sin(ang), ca = Math.cos(ang), ct = Math.cos(a) * sa, st = Math.sin(a) * sa
        vp.set(p.x * ca + t0.x * ct + t1.x * st, p.y * ca + t0.y * ct + t1.y * st, p.z * ca + t0.z * ct + t1.z * st).normalize()
        const h = radiusAt(vp.x, vp.y, vp.z) + 0.1
        pos.push(vp.x * h, vp.y * h, vp.z * h)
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
    m.frustumCulled = false
    return m
  }
  const g = new THREE.Group()
  const band = mk(polar(r - 0.55, r, 48, 1), 0.95, 2)
  const disc = mk(polar(0.01, r - 0.55, 32, 4), 0.2, 1)
  g.add(disc, band)
  const ph = p.x * 7 + p.z * 3
  g.userData.setColor = h => { band.material.color.set(h); disc.material.color.set(h) }
  g.userData.update = t => {
    band.material.opacity = 0.8 + Math.sin(t * 3 + ph) * 0.15
    disc.material.opacity = 0.17 + Math.sin(t * 3 + ph) * 0.06
  }
  return g
}

// Cloud puffs orbiting the planet. One InstancedMesh; returns { group } (rotate group.rotation to orbit).
export function buildClouds(items) {
  const puffs = [[0, 0, 0, 1.6], [1.8, -0.1, 0.3, 1.2], [-1.7, -0.15, -0.2, 1.1], [0.5, 0.5, -0.4, 1.1]]
  const n = items.length * puffs.length
  const mesh = new THREE.InstancedMesh(K.ico(1, 1), K.mat('#ffffff', { em: '#ffffff', ei: 0.5, flat: false }), n)
  let k = 0
  for (const it of items) {
    const p = it.p
    anyTangent(p, _z).applyAxisAngle(p, it.ry || 0)
    _x.crossVectors(p, _z)
    for (const q of puffs) {
      _b.makeBasis(_x, p, _z)
      _b.scale(_sc.set(q[3] * it.s, q[3] * it.s * 0.62, q[3] * it.s))
      const alt = it.alt + q[1] * it.s
      _b.setPosition(p.x * alt + _x.x * q[0] * it.s + _z.x * q[2] * it.s, p.y * alt + _x.y * q[0] * it.s + _z.y * q[2] * it.s, p.z * alt + _x.z * q[0] * it.s + _z.z * q[2] * it.s)
      mesh.setMatrixAt(k++, _b)
    }
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.frustumCulled = false
  const group = new THREE.Group()
  group.add(mesh)
  return { group }
}

export function buildStars(n, radius, seed) {
  const rnd = K.rng(seed)
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z)
    pos[i * 3] = r * Math.cos(a) * radius; pos[i * 3 + 1] = z * radius; pos[i * 3 + 2] = r * Math.sin(a) * radius
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.6, sizeAttenuation: false, fog: false, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false }))
  pts.frustumCulled = false
  pts.renderOrder = -9
  return pts
}

// Text on a canvas as a texture for signs. Returns a material (unlit, so it reads at any angle).
export function textMaterial(lines, w, h, o) {
  o = o || {}
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d')
  x.fillStyle = o.bg || '#fff6e6'; x.fillRect(0, 0, w, h)
  if (o.stripe) { x.fillStyle = o.stripe; x.fillRect(0, 0, h * 0.16, h) }
  x.fillStyle = '#1d2433'; x.textBaseline = 'middle'; x.textAlign = 'left'
  const pad = h * 0.3
  x.font = `800 ${Math.round(h * 0.42)}px system-ui, sans-serif`
  x.fillText(lines[0], pad, h * (lines[1] ? 0.36 : 0.52), w - pad * 1.6)
  if (lines[1]) { x.fillStyle = '#5a6478'; x.font = `600 ${Math.round(h * 0.26)}px system-ui, sans-serif`; x.fillText(lines[1], pad, h * 0.72, w - pad * 1.6) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false })
}

// Pull `to` toward `from` when a tall collider (cols[i].top > 0: building, house, rocket) stands between them.
// Colliders are { x, y, z, r, top, ux, uy, uz } with (ux, uy, uz) the unit up at the collider.
export function clipSegment(cols, from, to) {
  for (let i = 1; i <= 10; i++) {
    const t = i / 10
    const sx = from.x + (to.x - from.x) * t, sy = from.y + (to.y - from.y) * t, sz = from.z + (to.z - from.z) * t
    for (let j = 0; j < cols.length; j++) {
      const c = cols[j]
      if (!c.top) continue
      const dx = sx - c.x, dy = sy - c.y, dz = sz - c.z, h = dx * c.ux + dy * c.uy + dz * c.uz
      if (h > c.top || h < -2) continue
      const lat2 = dx * dx + dy * dy + dz * dz - h * h, m = c.r + 0.9
      if (lat2 < m * m) {
        const k = Math.max(0.2, (i - 1) / 10 - 0.04)
        to.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k)
        return
      }
    }
  }
}
