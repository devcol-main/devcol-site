// Arc-length parameterised chain of cubic Hermite segments in 3D, used for the scripted parts of a flight
// (take-off roll, landing glide). Built once per manoeuvre; `at()` allocates nothing.
const N = 24 // samples per segment for the length table

// keys: [{ x, y, z, tx, ty, tz }] position and (scaled) tangent. Past either end the path continues straight.
export function makePath(keys) {
  const segs = keys.length - 1
  const cum = new Float32Array(segs * N + 1)
  const p = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1 }
  const seg = (i, u, out) => {
    const a = keys[i], b = keys[i + 1]
    const u2 = u * u, u3 = u2 * u
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2
    const d00 = 6 * u2 - 6 * u, d10 = 3 * u2 - 4 * u + 1, d01 = -6 * u2 + 6 * u, d11 = 3 * u2 - 2 * u
    out.x = h00 * a.x + h10 * a.tx + h01 * b.x + h11 * b.tx
    out.y = h00 * a.y + h10 * a.ty + h01 * b.y + h11 * b.ty
    out.z = h00 * a.z + h10 * a.tz + h01 * b.z + h11 * b.tz
    let tx = d00 * a.x + d10 * a.tx + d01 * b.x + d11 * b.tx
    let ty = d00 * a.y + d10 * a.ty + d01 * b.y + d11 * b.ty
    let tz = d00 * a.z + d10 * a.tz + d01 * b.z + d11 * b.tz
    const l = Math.hypot(tx, ty, tz) || 1
    out.tx = tx / l; out.ty = ty / l; out.tz = tz / l
  }
  let px = keys[0].x, py = keys[0].y, pz = keys[0].z, c = 0
  for (let i = 0; i < segs; i++) {
    for (let k = 1; k <= N; k++) {
      seg(i, k / N, p)
      c += Math.hypot(p.x - px, p.y - py, p.z - pz)
      px = p.x; py = p.y; pz = p.z
      cum[i * N + k] = c
    }
  }
  const length = c
  const f = keys[0], e = keys[segs]
  const lf = Math.hypot(f.tx, f.ty, f.tz) || 1, le = Math.hypot(e.tx, e.ty, e.tz) || 1
  return {
    length,
    // Writes position (x, y, z) and unit tangent (tx, ty, tz) at distance `d` along the path into `out`.
    at(d, out) {
      if (d <= 0) {
        out.x = f.x + (f.tx / lf) * d; out.y = f.y + (f.ty / lf) * d; out.z = f.z + (f.tz / lf) * d
        out.tx = f.tx / lf; out.ty = f.ty / lf; out.tz = f.tz / lf
        return out
      }
      if (d >= length) {
        const r = d - length
        out.x = e.x + (e.tx / le) * r; out.y = e.y + (e.ty / le) * r; out.z = e.z + (e.tz / le) * r
        out.tx = e.tx / le; out.ty = e.ty / le; out.tz = e.tz / le
        return out
      }
      let i = 0
      while (i < segs - 1 && d > cum[(i + 1) * N]) i++
      let k = 1
      while (k < N && d > cum[i * N + k]) k++
      const a = cum[i * N + k - 1], b = cum[i * N + k]
      const u = (k - 1 + (b > a ? (d - a) / (b - a) : 0)) / N
      seg(i, u, out)
      return out
    },
  }
}
