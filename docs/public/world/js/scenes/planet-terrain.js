// Arcade Planet ground: a closed-form height field on the unit sphere (no lat/lon integration anywhere),
// flattened discs around every building/portal ("sites"), the displaced icosphere mesh, and small
// sphere-surface helpers shared by the other planet-*.js files.
// Heights are metres above the sea sphere (radius R). Everything takes unit direction components.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'

export const R = L.PLANET.radius
const AMP = 1.7 // metres of height per unit of noise above sea level
const SEA_N = 0.1 // noise value at the shoreline
const MIN_H = -1.15
export const SITE_H = 0.5 // flattened ground stands this far above the sea
export const WADE = -0.08 // below this height the ground counts as water (not walkable)
const PH = [1.0513, 3.7177, 3.3682, 4.367, 5.5887]
const S = 9

function noiseN(x, y, z) {
  x *= S; y *= S; z *= S
  return (Math.sin(x * 0.52 + PH[0]) * Math.cos(y * 0.47 + PH[1]) + Math.sin(z * 0.6 + x * 0.3 + PH[2]) * 0.6 + Math.sin(y * 0.9 + z * 0.4 + PH[3]) * 0.4) * 0.42 + 0.28
    + 0.07 * Math.sin(x * 1.7 + PH[4]) * Math.sin(z * 1.9 + y)
}

// flattened discs: { x, y, z (unit), r (flat metres), b (blend metres) }
const sites = []
export function addSite(p, r, b) { sites.push({ x: p.x, y: p.y, z: p.z, r, b: b === undefined ? 5 : b }) }
export function clearSites() { sites.length = 0 }

const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

export function rawHeight(x, y, z) {
  const h = (noiseN(x, y, z) - SEA_N) * AMP
  return h < MIN_H ? MIN_H : h
}
export function heightOf(x, y, z) {
  let h = rawHeight(x, y, z)
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i], dx = x - s.x, dy = y - s.y, dz = z - s.z
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * R
    if (d >= s.r + s.b) continue
    const w = 1 - smooth((d - s.r) / s.b)
    h += (SITE_H - h) * w
  }
  return h
}
export const radiusAt = (x, y, z) => R + heightOf(x, y, z)
export const walkable = (x, y, z) => heightOf(x, y, z) >= WADE

// ---- small vector helpers (init-time use allocates freely; the per-frame code keeps its own scratch vectors) ----
export function dirFromLatLon(lat, lon, out) {
  const c = Math.cos(lat)
  return (out || new THREE.Vector3()).set(c * Math.sin(lon), Math.sin(lat), c * Math.cos(lon))
}
// Unit tangent at p that points toward q (zero-length safe: falls back to any tangent).
export function tangentToward(p, q, out) {
  out = out || new THREE.Vector3()
  out.copy(q).addScaledVector(p, -q.dot(p))
  if (out.lengthSq() < 1e-10) anyTangent(p, out)
  return out.normalize()
}
export function anyTangent(p, out) {
  out = out || new THREE.Vector3()
  out.set(0, 1, 0)
  if (Math.abs(p.y) > 0.98) out.set(1, 0, 0)
  out.addScaledVector(p, -out.dot(p))
  return out.normalize()
}
// Move from unit point p along unit tangent t by `dist` metres on the sphere.
export function along(p, t, dist, out) {
  const a = dist / R, c = Math.cos(a), s = Math.sin(a)
  out = out || new THREE.Vector3()
  return out.set(p.x * c + t.x * s, p.y * c + t.y * s, p.z * c + t.z * s).normalize()
}
// Orthonormal frame at p: x right, y up (= p), z forward, forward rotated `ry` about up from a stable tangent.
const _fm = new THREE.Matrix4(), _fx = new THREE.Vector3(), _fz = new THREE.Vector3()
export function frameAt(p, ry, q) {
  anyTangent(p, _fz).applyAxisAngle(p, ry || 0)
  _fx.crossVectors(p, _fz)
  return q.setFromRotationMatrix(_fm.makeBasis(_fx, p, _fz))
}
// Angle about p that turns the stable tangent (anyTangent) into tangent t; frameAt/surfaceGroup(ry) then faces t.
const _h0 = new THREE.Vector3(), _hc = new THREE.Vector3()
export function headingTo(p, t) {
  anyTangent(p, _h0)
  return Math.atan2(p.dot(_hc.crossVectors(_h0, t)), _h0.dot(t))
}
export function worldPos(p, lift, out) {
  return (out || new THREE.Vector3()).copy(p).multiplyScalar(radiusAt(p.x, p.y, p.z) + (lift || 0))
}

// ---- mesh ----
const GRASS = new THREE.Color('#7fd45a'), HILL = new THREE.Color('#58bd52'), SAND = new THREE.Color('#f2d58a'), DEEP = new THREE.Color('#2a78b8'), SHALLOW = new THREE.Color('#d9d79a')
const tmpC = new THREE.Color()

export function buildTerrain(detail) {
  const geo = new THREE.IcosahedronGeometry(1, detail)
  const pa = geo.attributes.position, n = pa.count
  const col = new Float32Array(n * 3)
  const rr = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), l = Math.hypot(x, y, z)
    const nx = x / l, ny = y / l, nz = z / l
    const h = heightOf(nx, ny, nz)
    rr[i] = h
    pa.setXYZ(i, nx * (R + h), ny * (R + h), nz * (R + h))
  }
  // one colour per triangle (flat shading), from the mean height and a stable hash for variety
  for (let i = 0; i < n; i += 3) {
    const h = (rr[i] + rr[i + 1] + rr[i + 2]) / 3
    const k = Math.sin(i * 12.9898 + 78.233) * 43758.5453, j = (k - Math.floor(k)) - 0.5
    if (h < 0.22) {
      if (h < WADE) tmpC.copy(SHALLOW).lerp(DEEP, Math.min(1, (WADE - h) / 0.9))
      else tmpC.copy(SAND)
    } else if (h > 1.15) tmpC.copy(HILL)
    else tmpC.copy(GRASS).lerp(HILL, Math.max(0, (h - 0.55) / 1.1))
    tmpC.offsetHSL(0, 0, j * 0.05)
    for (let q = 0; q < 3; q++) { col[(i + q) * 3] = tmpC.r; col[(i + q) * 3 + 1] = tmpC.g; col[(i + q) * 3 + 2] = tmpC.b }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }))
  mesh.receiveShadow = true
  mesh.castShadow = true
  return mesh
}

export function buildSea() {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 10), new THREE.MeshStandardMaterial({ color: '#33b6ec', flatShading: true, roughness: 0.3, transparent: true, opacity: 0.78 }))
  m.receiveShadow = false
  return m
}
