// Terrain: land mask from the L.LAND ellipses (smooth union), beach profile, lake bowl, flat zones under roads/rail/
// plaza/airstrip/pads, a baked height grid (so heightAt matches the mesh and is cheap), and the clearance test
// that scenery uses to stay off roads and buildings.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'

const GRID = 2 // metres per cell
const X0 = -208, X1 = 308, Z0 = -152, Z1 = 144
const NX = Math.round((X1 - X0) / GRID), NZ = Math.round((Z1 - Z0) / GRID)
export const DEEP = '#2aa6d6' // seabed colour at depth; the island scene puts a plane of this colour under the sea
const LAKE_WATER = 0.55
const LAKE_FLOOR = -0.9
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t)

// Approximate signed distance (metres, negative inside) to an axis-aligned ellipse.
export function ellSdf(x, z, e) {
  const px = x - e.x, pz = z - e.z
  const k0 = Math.hypot(px / e.rx, pz / e.rz)
  if (k0 < 1e-6) return -Math.min(e.rx, e.rz)
  const k1 = Math.hypot(px / (e.rx * e.rx), pz / (e.rz * e.rz))
  return (k0 * (k0 - 1)) / k1
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }

function landSdf(x, z) {
  let d = 1e9, hp = 1.6, best = 1e9
  for (let i = 0; i < L.LAND.length; i++) {
    const e = L.LAND[i], s = ellSdf(x, z, e)
    d = d === 1e9 ? s : smin(d, s, 10)
    if (s < best) { best = s; hp = e.h }
  }
  return { d, hp }
}
let _hp = 1.6
function sdfOnly(x, z) { const r = landSdf(x, z); _hp = r.hp; return r.d }

function samplePoly(pts, step) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal')
  const n = Math.max(6, Math.ceil(c.getLength() / step))
  return c.getPoints(n).map(v => [v.x, v.z])
}
function ellipsePts(e, n) {
  const out = []
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; out.push([e.x + e.rx * Math.cos(a), e.z + e.rz * Math.sin(a)]) }
  return out
}

export function createTerrain() {
  // ---- layout geometry shared by flattening, scattering and the road meshes ----
  const roads = [{ id: 'ring', width: L.RING_ROAD.width, pts: ellipsePts(L.RING_ROAD, 200) }]
  L.ROAD_SPURS.forEach(s => roads.push({ id: s.id, width: s.width, pts: samplePoly(s.pts, 2.5) }))
  const railPts = ellipsePts(L.RAIL, 220)

  const segs = [] // { x0, z0, x1, z1, hw (keepout half width), fw (flat half width) }
  const addSegs = (pts, hw, fw) => { for (let i = 0; i < pts.length - 1; i++) segs.push({ x0: pts[i][0], z0: pts[i][1], x1: pts[i + 1][0], z1: pts[i + 1][1], hw, fw }) }
  roads.forEach(r => addSegs(r.pts, r.width / 2 + 0.3, r.width / 2 + 1.5))
  addSegs(railPts, 3, 5)
  L.DOCKS.forEach(d => addSegs([[d.x, d.z], [d.x + Math.sin(d.h) * d.len, d.z + Math.cos(d.h) * d.len]], 2.6, 0))

  const circles = [] // { x, z, r (keepout), fr (flat radius), soft }
  const reserve = (x, z, r, soft, fr) => circles.push({ x, z, r, fr: fr === undefined ? r + 2 : fr, soft: !!soft })
  reserve(L.PLAZA.x, L.PLAZA.z, L.PLAZA.r + 2, false, L.PLAZA.r + 3)
  L.ENTRANCES.forEach(e => reserve(e.x, e.z, L.ENTRANCE_RADIUS + 1.5, true, L.ENTRANCE_RADIUS + 1))
  L.WAYPOINTS.forEach(w => { if (w.x !== undefined) reserve(w.x, w.z, 2.5, true, 3) })
  L.FUEL_CELLS.forEach(f => reserve(f.x, f.z, 3, true, 3))
  reserve(L.GARAGE.x, L.GARAGE.z, 9, false, 11)
  reserve(L.GARAGE.x + Math.sin(L.GARAGE.h) * 7, L.GARAGE.z + Math.cos(L.GARAGE.h) * 7, 6, false, 7) // car parking spot in front of the garage
  reserve(L.LAUNCH_PAD.x, L.LAUNCH_PAD.z, L.LAUNCH_PAD.r + 4, false, L.LAUNCH_PAD.r + 5)
  reserve(L.AIRSTRIP.hangar.x, L.AIRSTRIP.hangar.z, 11, false, 12)
  reserve(L.AIRSTRIP.parking.x, L.AIRSTRIP.parking.z, 8, false, 9)
  L.STATIONS.forEach(s => reserve(L.RAIL.x + L.RAIL.rx * Math.cos(s.a), L.RAIL.z + L.RAIL.rz * Math.sin(s.a), 10, false, 10))
  L.DOCKS.forEach(d => reserve(d.x, d.z, 7, false, 0))
  L.SKY_ISLES.forEach(s => reserve(s.x, s.z, 0.1, true, 0))
  const hill = L.TUNNEL_HILL
  reserve(hill.x, hill.z, 27, false, 29)

  const A = L.AIRSTRIP // runway rectangle; heading is along the length
  const rectDist = (x, z, pad) => {
    const dx = x - A.x, dz = z - A.z, s = Math.sin(A.h), c = Math.cos(A.h)
    const along = Math.abs(dx * s + dz * c) - (A.len / 2 + pad), across = Math.abs(dx * c - dz * s) - (A.width / 2 + pad)
    return Math.hypot(Math.max(along, 0), Math.max(across, 0)) + Math.min(Math.max(along, across), 0)
  }

  function segClear(x, z, useFlat) {
    let m = 1e9
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i]
      const ex = s.x1 - s.x0, ez = s.z1 - s.z0
      let t = ((x - s.x0) * ex + (z - s.z0) * ez) / (ex * ex + ez * ez)
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const d = Math.hypot(x - (s.x0 + ex * t), z - (s.z0 + ez * t)) - (useFlat ? s.fw : s.hw)
      if (d < m) m = d
    }
    return m
  }

  // Clearance (metres) from everything scenery must avoid; positive = free. `soft` rings only matter when includeSoft.
  function clearance(x, z, includeSoft) {
    let m = segClear(x, z, false)
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i]
      if (c.soft && !includeSoft) continue
      const d = Math.hypot(x - c.x, z - c.z) - c.r
      if (d < m) m = d
    }
    const rd = rectDist(x, z, 4)
    if (rd < m) m = rd
    const lk = ellSdf(x, z, { x: L.LAKE.x, z: L.LAKE.z, rx: L.LAKE.rx + 7, rz: L.LAKE.rz + 7 })
    if (lk < m) m = lk
    return m
  }

  function flatMask(x, z) {
    let m = segClear(x, z, true)
    for (let i = 0; i < circles.length; i++) { const c = circles[i], d = Math.hypot(x - c.x, z - c.z) - c.fr; if (c.fr > 0 && d < m) m = d }
    const rd = rectDist(x, z, 7)
    if (rd < m) m = rd
    return smooth(m / 6)
  }

  // ---- height ----
  const bump = (x, z) => 0.3 * Math.sin(x * 0.045 + 1.7) * Math.cos(z * 0.05 + 0.4) + 0.2 * Math.sin(x * 0.13 + z * 0.09) * Math.cos(z * 0.11 - x * 0.05) + 0.09 * Math.sin(x * 0.31) * Math.sin(z * 0.27)
  const LK = L.LAKE

  function rawHeight(x, z, withBumps) {
    const s = sdfOnly(x, z), hp = _hp, BW = L.BEACH_WIDTH
    let h
    if (s <= -BW) h = hp
    else if (s <= 0) h = hp * smooth(-s / BW)
    else h = -Math.min(s * 0.45, 4.5)
    let lakeQ = 9
    if (h > -1) {
      lakeQ = Math.hypot((x - LK.x) / LK.rx, (z - LK.z) / LK.rz)
      if (lakeQ < 1.3) { const t = smooth((lakeQ - 0.8) / 0.45); h = LAKE_FLOOR + (h - LAKE_FLOOR) * t }
    }
    if (withBumps) {
      const inl = smooth((-s - BW) / 10)
      if (inl > 0 && lakeQ > 1.3) h += bump(x, z) * inl * flatMask(x, z) * (hp > 1.7 ? 0.5 : 1)
    }
    return h
  }

  // ---- bake grid + mesh ----
  const W = NX + 1
  const hs = new Float32Array(W * (NZ + 1))
  const pos = new Float32Array(W * (NZ + 1) * 3), col = new Float32Array(W * (NZ + 1) * 3)
  const sdfs = new Float32Array(W * (NZ + 1))
  const cGrass1 = new THREE.Color('#6dd04a'), cGrass2 = new THREE.Color('#84da58'), cGrass3 = new THREE.Color('#5cc245')
  const cSand = new THREE.Color('#f4dc96'), cWet = new THREE.Color('#e3c985'), cDeep = new THREE.Color(DEEP), cTmp = new THREE.Color()
  for (let iz = 0; iz <= NZ; iz++) for (let ix = 0; ix <= NX; ix++) {
    const x = X0 + ix * GRID, z = Z0 + iz * GRID, i = iz * W + ix
    const h = rawHeight(x, z, true)
    hs[i] = h
    sdfs[i] = sdfOnly(x, z)
    pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z
    const n = Math.sin(x * 0.11) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.37 + z * 0.23) + 0.3 * Math.sin(z * 0.61)
    cTmp.copy(cGrass1)
    if (n > 0) cTmp.lerp(cGrass2, Math.min(1, n * 0.8)); else cTmp.lerp(cGrass3, Math.min(1, -n * 0.8))
    const sandT = smooth((0.8 - h) / 0.45)
    if (sandT > 0) cTmp.lerp(h > 0 ? cSand : cWet, sandT)
    if (h < 0) cTmp.lerp(cDeep, smooth(-h / 2.2))
    col[i * 3] = cTmp.r; col[i * 3 + 1] = cTmp.g; col[i * 3 + 2] = cTmp.b
  }
  const idx = []
  for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
    const a = iz * W + ix, b = a + 1, c = a + W, d = c + 1
    if (Math.min(sdfs[a], sdfs[b], sdfs[c], sdfs[d]) > 16) continue // open sea: nothing to draw
    idx.push(a, c, b, b, c, d)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }))
  mesh.receiveShadow = true

  // Exact on the mesh: same triangle split as the index buffer above.
  function heightAt(x, z) {
    const fx = (x - X0) / GRID, fz = (z - Z0) / GRID
    if (fx < 0 || fz < 0 || fx >= NX || fz >= NZ) return rawHeight(x, z, false)
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * W + ix
    const a = hs[i], b = hs[i + 1], c = hs[i + W], d = hs[i + W + 1]
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (b - d) * (1 - v) + (c - d) * (1 - u)
  }
  function waterAt(x, z) {
    return Math.hypot((x - LK.x) / (LK.rx * 1.3), (z - LK.z) / (LK.rz * 1.3)) < 1 ? LAKE_WATER : 0
  }

  return { mesh, heightAt, waterAt, clearance, reserve, roads, railPts, rectDist, ellSdf, LAKE_WATER, landSdf: sdfOnly }
}

// Flat ribbon along a polyline, draped on the terrain. Width in metres.
export function ribbon(pts, width, heightAt, lift) {
  const pos = [], idx = []
  const hw = width / 2
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    let tx = b[0] - a[0], tz = b[1] - a[1]
    const l = Math.hypot(tx, tz) || 1
    tx /= l; tz /= l
    const nx = -tz, nz = tx
    const lx = pts[i][0] + nx * hw, lz = pts[i][1] + nz * hw, rx = pts[i][0] - nx * hw, rz = pts[i][1] - nz * hw
    pos.push(lx, heightAt(lx, lz) + lift, lz, rx, heightAt(rx, rz) + lift, rz)
    if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
