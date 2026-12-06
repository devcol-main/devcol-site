// Wingtip vapour trails: one preallocated triangle-strip ribbon per wing, rewritten in place every frame (no allocation).
// Each ribbon is a camera-facing strip through the last ~1.7 s of wingtip positions; vertex alpha fades to 0 along its length.
// Strength depends on speed, bank, pull-up and height above the ground, so it is faint at cruise and gone when slow or landed.
import * as THREE from '../../vendor/three.module.min.js'

const N = 56 // samples per ribbon
const STEP = 0.03 // seconds between history samples
const TIP = { x: 4.5, y: 0.1, z: -0.05 } // wingtip in plane-local space (wingspan 9 m, trailing edge)

export function buildTrails(scene, root) {
  const sides = [-1, 1].map(sx => {
    const pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 4), idx = new Uint16Array((N - 1) * 6)
    for (let i = 0; i < N * 2 * 4; i += 4) { col[i] = col[i + 1] = col[i + 2] = 1 }
    for (let j = 0; j < N - 1; j++) { const a = j * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], j * 6) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }))
    m.frustumCulled = false
    m.visible = false
    m.renderOrder = 3
    scene.add(m)
    return { sx, m, pos, col, hist: new Float32Array(N * 3), al: new Float32Array(N) } // hist: older samples; al: strength per sample
  })
  const v = new THREE.Vector3()
  let acc = 0, filled = 0, active = false, strength = 0

  function hide() { sides.forEach(s => { s.m.visible = false }); filled = 0; active = false; strength = 0 }
  // k: target strength 0..1 this frame. cam: camera position (for the ribbon facing).
  function update(dt, k, cam) {
    if (k <= 0.002 && filled === 0) { if (active) hide(); return }
    active = true
    strength += (k - strength) * (1 - Math.exp(-6 * dt))
    acc += dt
    const push = acc >= STEP
    if (push) acc = 0
    if (push && filled < N - 1) filled++
    let any = false
    for (let s = 0; s < 2; s++) {
      const sd = sides[s], pos = sd.pos, col = sd.col, hist = sd.hist, al = sd.al
      v.set(sd.sx * TIP.x, TIP.y, TIP.z).applyQuaternion(root.quaternion).add(root.position)
      if (push) { hist.copyWithin(3, 0, (N - 1) * 3); al.copyWithin(1, 0, N - 1); hist[0] = v.x; hist[1] = v.y; hist[2] = v.z; al[0] = strength }
      // sample 0 is the live wingtip, sample j >= 1 is hist[j - 1]
      let maxA = 0
      for (let j = 0; j < N; j++) {
        let x, y, z, a
        if (j === 0) { x = v.x; y = v.y; z = v.z; a = strength } else if (j <= filled) { const h = (j - 1) * 3; x = hist[h]; y = hist[h + 1]; z = hist[h + 2]; a = al[j - 1] } else { x = pos[(j - 1) * 6]; y = pos[(j - 1) * 6 + 1]; z = pos[(j - 1) * 6 + 2]; a = 0 }
        // tangent from the next-newer sample
        let tx, ty, tz
        if (j === 0) { tx = x - hist[0]; ty = y - hist[1]; tz = z - hist[2] } else if (j === 1) { tx = hist[0] - x; ty = hist[1] - y; tz = hist[2] - z } else { const h = (j - 2) * 3; tx = hist[h] - x; ty = hist[h + 1] - y; tz = hist[h + 2] - z }
        // width direction = tangent x (camera - point)
        const cx = cam.x - x, cy = cam.y - y, cz = cam.z - z
        let wx = ty * cz - tz * cy, wy = tz * cx - tx * cz, wz = tx * cy - ty * cx
        const wl = Math.hypot(wx, wy, wz) || 1
        const f = j / (N - 1)
        const hw = 0.07 + 0.3 * f
        const q = hw / wl
        wx *= q; wy *= q; wz *= q
        const o = j * 6
        pos[o] = x + wx; pos[o + 1] = y + wy; pos[o + 2] = z + wz
        pos[o + 3] = x - wx; pos[o + 4] = y - wy; pos[o + 5] = z - wz
        const fade = (1 - f) * (1 - f) * (j === 0 ? 0.5 : 1) * a // newest vertex starts a little thinner
        const c = j * 8
        col[c + 3] = col[c + 7] = fade
        if (fade > maxA) maxA = fade
      }
      sd.m.visible = maxA > 0.004
      if (sd.m.visible) any = true
      sd.m.geometry.attributes.position.needsUpdate = true
      sd.m.geometry.attributes.color.needsUpdate = true
    }
    if (!any && k <= 0.002) hide()
  }
  return { update, hide }
}
