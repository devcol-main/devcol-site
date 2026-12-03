// Pure geometry shared by the train and the car: arc-length table of the rail ellipse, where each station platform sits
// (shifted along the track so it never lands on a road), level crossings, and the tunnel-mouth wall planes.
// No scene access here, only layout.js numbers and three's curve sampler (same sampling the island uses for roads).
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'

const R = L.RAIL
const TAU = Math.PI * 2
export const PLAT = { half: 6, off: 3.7, hw: 1.7, h: 0.45 } // platform half length, lateral centre offset (outward), half width, height

let cache = null

export function railSdf(x, z) { // approximate signed distance to the rail centre line, negative inside the loop
  const px = x - R.x, pz = z - R.z
  const k0 = Math.hypot(px / R.rx, pz / R.rz)
  if (k0 < 1e-6) return -Math.min(R.rx, R.rz)
  const k1 = Math.hypot(px / (R.rx * R.rx), pz / (R.rz * R.rz))
  return (k0 * (k0 - 1)) / k1
}

export function trackLayout() {
  if (cache) return cache
  // ---- arc-length table ----
  const N = 2400
  const cum = new Float32Array(N + 1)
  let px = R.x + R.rx, pz = R.z
  for (let i = 1; i <= N; i++) {
    const a = (i / N) * TAU, x = R.x + R.rx * Math.cos(a), z = R.z + R.rz * Math.sin(a)
    cum[i] = cum[i - 1] + Math.hypot(x - px, z - pz)
    px = x; pz = z
  }
  const total = cum[N]
  const M = Math.round(total)
  const ds = total / M
  const tx = new Float32Array(M + 1), tz = new Float32Array(M + 1), tux = new Float32Array(M + 1), tuz = new Float32Array(M + 1)
  let j = 0
  for (let k = 0; k <= M; k++) {
    const s = k * ds
    while (j < N - 1 && cum[j + 1] < s) j++
    const f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]), a = ((j + f) / N) * TAU
    tx[k] = R.x + R.rx * Math.cos(a); tz[k] = R.z + R.rz * Math.sin(a)
    const dx = -R.rx * Math.sin(a), dz = R.rz * Math.cos(a), l = Math.hypot(dx, dz)
    tux[k] = dx / l; tuz[k] = dz / l
  }
  const wrap = s => ((s % total) + total) % total
  // point on the track at arc s (clockwise from the east end). out: {x, z, tx, tz, h}; h = heading of travel
  function at(s, out) {
    s = wrap(s)
    const f = s / ds, k = Math.min(M - 1, Math.floor(f)), u = f - k
    out.x = tx[k] + (tx[k + 1] - tx[k]) * u
    out.z = tz[k] + (tz[k + 1] - tz[k]) * u
    let ux = tux[k] + (tux[k + 1] - tux[k]) * u, uz = tuz[k] + (tuz[k + 1] - tuz[k]) * u
    const l = Math.hypot(ux, uz) || 1
    ux /= l; uz /= l
    out.tx = ux; out.tz = uz; out.h = Math.atan2(ux, uz)
    return out
  }
  const arcOfAngle = a => {
    a = ((a % TAU) + TAU) % TAU
    const f = (a / TAU) * N, i = Math.min(N - 1, Math.floor(f))
    return cum[i] + (cum[i + 1] - cum[i]) * (f - i)
  }
  const arcOfPoint = (x, z) => arcOfAngle(Math.atan2((z - R.z) / R.rz, (x - R.x) / R.rx))
  const delta = (a, b) => { let d = wrap(a - b); return d > total / 2 ? d - total : d } // signed arc a - b in (-total/2, total/2]

  // ---- level crossings: where a road crosses the rail ----
  const f = (x, z) => ((x - R.x) / R.rx) ** 2 + ((z - R.z) / R.rz) ** 2 - 1
  const crossings = []
  L.ROAD_SPURS.forEach(sp => {
    const c = new THREE.CatmullRomCurve3(sp.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal')
    const pts = c.getPoints(Math.max(6, Math.ceil(c.getLength() / 2.5)))
    let hit = false
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], f0 = f(a.x, a.z), f1 = f(b.x, b.z)
      if ((f0 < 0) === (f1 < 0)) continue
      const t = f0 / (f0 - f1), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
      const dx = b.x - a.x, dz = b.z - a.z
      crossings.push({ id: sp.id, x, z, hr: Math.atan2(dx, dz), width: sp.width, s: arcOfPoint(x, z), ext: 0 })
      hit = true
    }
    if (!hit) {
      // A spur that stops just short of the track (the station road): the platform is across the rails, so the
      // road is carried over them.
      const e = pts[pts.length - 1], q = pts[pts.length - 2]
      if (f(e.x, e.z) < 0 && -railSdf(e.x, e.z) < 12) {
        const dx = e.x - q.x, dz = e.z - q.z, hr = Math.atan2(dx, dz), sx = Math.sin(hr), sz = Math.cos(hr)
        // walk along the road direction until the rail is reached
        let x = e.x, z = e.z
        for (let k = 0; k < 400 && f(x, z) < 0; k++) { x += sx * 0.05; z += sz * 0.05 }
        crossings.push({ id: sp.id, x, z, hr, width: sp.width, s: arcOfPoint(x, z), ext: Math.hypot(x - e.x, z - e.z) })
      }
    }
  })
  crossings.forEach(c => { // angle between road and track tangent decides how long the planked strip must be
    const o = at(c.s, { x: 0, z: 0, tx: 0, tz: 0, h: 0 })
    c.sinPhi = Math.max(0.35, Math.abs(Math.sin(c.hr) * o.tz - Math.cos(c.hr) * o.tx))
  })

  // ---- stations ----
  const tmp = { x: 0, z: 0, tx: 0, tz: 0, h: 0 }
  const stations = L.STATIONS.map(st => {
    const s0 = arcOfAngle(st.a)
    let shift = 0
    const clear = sh => crossings.every(c => c.ext > 0 || Math.abs(delta(s0 + sh, c.s)) >= c.width / 2 / c.sinPhi + PLAT.half + 1)
    if (!clear(0)) for (let m = 0.5; m <= 20; m += 0.5) { if (clear(m)) { shift = m; break } if (clear(-m)) { shift = -m; break } }
    const s = wrap(s0 + shift)
    at(s, tmp)
    const ox = Math.cos(tmp.h), oz = -Math.sin(tmp.h) // outward (local +x of the platform), see the platform frame below
    return {
      id: st.id, name: st.name, s, shift, h: tmp.h, tx: tmp.tx, tz: tmp.tz, ox, oz,
      x: tmp.x + ox * PLAT.off, z: tmp.z + oz * PLAT.off, // platform centre
      rx: tmp.x, rz: tmp.z, // track point
    }
  })

  // ---- tunnel mouths: same construction as world/areas.js buildHill (wall front face 2.4 m inside the stub) ----
  const H = L.TUNNEL_HILL, mouths = []
  let prev = null
  for (let i = 0; i <= 3600; i++) {
    const a = (i / 3600) * TAU, x = R.x + R.rx * Math.cos(a), z = R.z + R.rz * Math.sin(a), d = Math.hypot(x - H.x, z - H.z) - (H.r + 3)
    if (prev !== null && (prev < 0) !== (d < 0)) {
      const dx = -R.rx * Math.sin(a), dz = R.rz * Math.cos(a)
      const out = dx * (x - H.x) + dz * (z - H.z) >= 0 ? 1 : -1
      const l = Math.hypot(dx, dz), ux = (dx * out) / l, uz = (dz * out) / l // unit vector pointing out of the hill
      mouths.push({ x, z, ux, uz, wx: x - ux * 2.4, wz: z - uz * 2.4 })
    }
    prev = d
  }

  cache = { total, at, wrap, delta, arcOfPoint, crossings, stations, mouths, hill: H }
  return cache
}
