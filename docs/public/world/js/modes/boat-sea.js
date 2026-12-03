// Sea dressing: route buoys (bobbing, instanced), sea rocks (boat collides softly) and circling seagulls.
import * as THREE from '../../vendor/three.module.min.js'

// Same wave field the island's sea shader uses (js/world/island.js), so things ride the visible surface.
export function waveY(x, z, t) {
  return -0.02 + Math.sin(x * 0.27 + t * 0.9) * 0.1 + Math.cos(z * 0.23 - t * 0.7) * 0.1 + Math.sin((x + z) * 0.5 + t * 1.3) * 0.045
}

function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz
  let t = l2 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t))
}

export function installSea(G, routes, keepClear) {
  const K = G.kit, scene = G.scenes.island
  const deep = (x, z, d) => G.heightAt(x, z) < d
  const nearRoute = (x, z) => { let m = 1e9; for (const r of routes) m = Math.min(m, segDist(x, z, r[0], r[1])); return m }

  // ---- buoys: red on the port side, green on the starboard side of every route, alternating along it ----
  const buoys = []
  routes.forEach(r => {
    const dx = r[1][0] - r[0][0], dz = r[1][1] - r[0][1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len
    for (let s = 14, i = 0; s < len - 8; s += 15, i++) {
      const side = i % 2 ? 1 : -1, x = r[0][0] + ux * s - uz * side * 7, z = r[0][1] + uz * s + ux * side * 7
      if (deep(x, z, -1.8)) buoys.push({ x, z, side, ph: buoys.length * 1.7 })
    }
  })
  const N = buoys.length
  const parts = [
    { geo: K.cyl(0.46, 0.56, 0.5, 8), color: '#ffffff', y: 0.0 },
    { geo: K.cyl(0.3, 0.46, 0.62, 8), color: null, y: 0.55 },
    { geo: K.cyl(0.05, 0.05, 0.9, 5), color: '#46587a', y: 1.3 },
    { geo: K.ico(0.13), color: null, y: 1.82, glow: true },
  ]
  const meshes = parts.map((p, pi) => {
    const m = new THREE.InstancedMesh(p.geo, p.glow ? K.glow('#ffffff', 0.9) : K.mat(p.color || '#ffffff'), N)
    buoys.forEach((b, i) => {
      if (pi === 1 || pi === 3) m.setColorAt(i, new THREE.Color(b.side < 0 ? '#e2574c' : '#3fb558'))
      else if (pi === 0 || pi === 2) m.setColorAt(i, new THREE.Color(p.color))
    })
    m.frustumCulled = false; m.castShadow = true
    scene.add(m)
    return m
  })
  const local = parts.map(p => new THREE.Matrix4().makeTranslation(0, p.y, 0))
  const m0 = new THREE.Matrix4(), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)

  // ---- sea rocks ----
  const rocks = []
  const rr = K.rng(808)
  for (let tries = 0; tries < 900 && rocks.length < 15; tries++) {
    const x = 110 + rr() * 240, z = -170 + rr() * 350, s = 1.4 + rr() * 1.3, v2 = rr()
    if (!deep(x, z, -2.6) || Math.hypot(x, z) > 380) continue
    const dr = nearRoute(x, z)
    if (dr < 11 || dr > 45) continue
    if (keepClear.some(k => Math.hypot(x - k.x, z - k.z) < 22)) continue
    if (rocks.some(o => Math.hypot(x - o.x, z - o.z) < 14)) continue
    rocks.push({ x, z, r: s * 1.05, s, v: v2 })
  }
  K.instancedProp(scene, [{ geo: K.dod(1), color: '#b9bcc6', vary: 0.16, pos: [0, -0.1, 0], scale: [1.15, 0.8, 1], rot: [0.3, 0, 0.1] }],
    rocks.map(o => ({ x: o.x, y: 0, z: o.z, ry: o.v * 6, s: o.s, v: o.v })))
  // a few extra rocks around the isles' shallows, no collision needed (they sit where the boat cannot go)

  // ---- seagulls ----
  const gulls = []
  const flocks = [
    { x: 182, z: -24, r: 15, alt: 15, n: 3, sp: 0.32 },
    { x: 226, z: 22, r: 20, alt: 19, n: 4, sp: 0.26 },
    { x: 240, z: 112, r: 17, alt: 24, n: 3, sp: 0.3 },
  ]
  const gm = K.mat('#ffffff', { em: '#ffffff', ei: 0.25 }), tip = K.mat('#46587a'), beak = K.mat('#ffb347')
  flocks.forEach((f, fi) => {
    for (let i = 0; i < f.n; i++) {
      const g = new THREE.Group()
      const body = K.add(g, K.ico(0.2), gm, 0, 0, 0); body.scale.set(1, 0.8, 2.3)
      K.add(g, K.cone(0.05, 0.18, 4), beak, 0, 0.0, 0.52).rotation.x = Math.PI / 2
      const wings = [-1, 1].map(sd => {
        const p = new THREE.Group(); p.position.set(sd * 0.1, 0.05, 0.05)
        const w = K.add(p, K.box(0.95, 0.035, 0.34), gm, sd * 0.47, 0, 0); w.castShadow = false
        K.add(p, K.box(0.22, 0.037, 0.3), tip, sd * 0.93, 0, 0.0).castShadow = false
        g.add(p)
        return p
      })
      g.scale.setScalar(1.9)
      scene.add(g)
      gulls.push({ g, wings, f, a: (i / f.n) * 6.283 + fi, ph: i * 2.1, dr: (i - 1) * 2.5, dy: i * 1.6 - 1.6 })
    }
  })

  G.addUpdater(dt => {
    if (G.player.scene !== 'island') return
    const t = G.time
    for (let i = 0; i < N; i++) {
      const b = buoys[i]
      e.set(Math.sin(t * 1.1 + b.ph) * 0.09, 0, Math.cos(t * 0.9 + b.ph) * 0.09)
      q.setFromEuler(e)
      m0.compose(v.set(b.x, 0.1 + waveY(b.x, b.z, t) * 0.6, b.z), q, one)
      for (let k = 0; k < 4; k++) meshes[k].setMatrixAt(i, mm.multiplyMatrices(m0, local[k]))
    }
    for (let k = 0; k < 4; k++) meshes[k].instanceMatrix.needsUpdate = true
    for (let i = 0; i < gulls.length; i++) {
      const o = gulls[i], f = o.f
      o.a += f.sp * dt
      const rad = f.r + o.dr, c = Math.cos(o.a), s = Math.sin(o.a)
      o.g.position.set(f.x + c * rad, f.alt + o.dy + Math.sin(t * 0.6 + o.ph) * 0.8, f.z + s * rad)
      o.g.rotation.set(0, Math.atan2(-s, c) + Math.PI * 0, 0)
      // bank toward the circle centre; flap now and then, glide in between
      o.g.rotation.z = 0.35
      const flap = Math.max(0, Math.sin(t * 0.7 + o.ph)) * Math.sin(t * 9 + o.ph) * 0.45
      o.wings[0].rotation.z = -0.12 - flap
      o.wings[1].rotation.z = 0.12 + flap
    }
  })

  return { rocks, buoys }
}
