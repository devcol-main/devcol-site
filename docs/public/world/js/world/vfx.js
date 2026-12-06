// Mini VFX on the island: walker dust, car dust + tyre smoke + skid marks, boat spray + wind streaks, butterflies and leaves
// around the Plaza, a calm lake (ripples, fish, lily pads, glints) and gold motes over the entrance rings. Every effect is one
// pooled draw call that only exists while something is alive, and only runs near the player or camera.
// The train smoke is not touched (modes/train.js). Hooks used: G.on('jump'|'land') from modes/walk.js, G.car.state (S.drift, S.vh).
import * as THREE from '../../vendor/three.module.min.js'
import { createFx, rgb } from '../engine/fx.js'

export function install(G) {
  if (location.search.indexOf('novfx') >= 0) return // debug: compare against the world without these effects
  const scene = G.scenes.island, p = G.player, L = G.L, K = G.kit
  const fx = createFx(G)
  const rnd = Math.random
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
  const cam = G.camera.position
  const camDist = (x, z) => Math.hypot(cam.x - x, cam.z - z)
  const WHITE = rgb('#ffffff'), SOFT = rgb('#f2f5f8'), SMOKE = rgb('#eceef2'), TAN = rgb('#f0e2b4'), SKID = rgb('#2a2b33'), GOLD = rgb('#ffe9a0'), WATERW = rgb('#f4fbff')
  const all = [] // every pool, for the measurements
  const track = pl => { all.push(pl); return pl }

  // ---------------------------------------------------------------- walker (white, light)
  const wDust = track(fx.points(scene, 36, { maxPx: 70 }))
  const wRing = track(fx.decals(scene, 4, { fadeIn: 0.05, fadeOut: 0.8 }))
  let wLx = p.x, wLz = p.z, wT = 0
  G.on('jump', () => {
    if (p.scene !== 'island') return
    for (let k = 0; k < 3; k++) {
      const a = rnd() * 6.283
      wDust.emit(p.x + Math.cos(a) * 0.25, p.y + 0.1, p.z + Math.sin(a) * 0.25, Math.cos(a) * 0.9, 0.5, Math.sin(a) * 0.9, 0.5, 0.3, 0.7, 0.6, WHITE, 0, 2.5)
    }
  })
  G.on('land', () => {
    if (p.scene !== 'island') return
    wRing.spawn(p.x, p.y + 0.2, p.z, 0, 0.6, 0.6, 2.6, 2.6, 0.55, 0.9, 0, WHITE)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * 6.283 + rnd()
      wDust.emit(p.x + Math.cos(a) * 0.3, p.y + 0.1, p.z + Math.sin(a) * 0.3, Math.cos(a) * 1.6, 0.35, Math.sin(a) * 1.6, 0.5, 0.3, 0.7, 0.5, SOFT, 0, 3)
    }
  })
  function walkerStep(dt) {
    const sp = Math.hypot(p.x - wLx, p.z - wLz) / Math.max(dt, 1e-3)
    wLx = p.x; wLz = p.z
    wT -= dt
    // sprinting on the ground only (the walker runs at 10 m/s, walks at 6.2); a puff now and then, not a stream
    if (p.mode === 'walk' && sp > 8.2 && wT <= 0 && G.walker.group.position.y - p.y < 0.05) {
      wT = 0.13
      const fx_ = Math.sin(p.h), fz_ = Math.cos(p.h)
      wDust.emit(p.x - fx_ * 0.4 + (rnd() - 0.5) * 0.3, p.y + 0.1, p.z - fz_ * 0.4 + (rnd() - 0.5) * 0.3, -fx_ * 0.5 + (rnd() - 0.5) * 0.5, 0.35 + rnd() * 0.3, -fz_ * 0.5 + (rnd() - 0.5) * 0.5, 0.55 + rnd() * 0.2, 0.3, 0.85, 0.7, SOFT, 0, 2)
    }
    wDust.update(dt); wRing.update(dt)
  }

  // ---------------------------------------------------------------- car: wheel dust off-road, tyre smoke + skid marks in a drift
  const cDust = track(fx.points(scene, 70, { maxPx: 110 }))
  const cMarks = track(fx.decals(scene, 170, { fadeIn: 0.02, fadeOut: 0.5, order: 2 }))
  const wx = [0, 0], wz = [0, 0], lastX = [0, 0], lastZ = [0, 0], lastOn = [false, false]
  let cT = 0
  function carStep(dt) {
    const S = G.car && G.car.state
    if (S && p.mode === 'car' && Math.abs(S.v) > 4) {
      const drifting = S.drift > 0.4
      const sy = Math.sin(S.h), cy = Math.cos(S.h), svx = Math.sin(S.vh), svz = Math.cos(S.vh)
      cT -= dt
      const emit = cT <= 0
      if (emit) cT = 0.04
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1, lx = side * 0.874, lz = -1.196
        const x = S.x + lx * cy + lz * sy, z = S.z - lx * sy + lz * cy, gy = G.heightAt(x, z)
        if (drifting) {
          if (lastOn[s]) {
            const dx = x - lastX[s], dz = z - lastZ[s], d = Math.hypot(dx, dz)
            if (d > 3) lastOn[s] = false
            else if (d > 0.7) {
              cMarks.spawn((x + lastX[s]) / 2, gy + 0.1, (z + lastZ[s]) / 2, Math.atan2(dx, dz), 0.36, d * 1.02, 0.36, d * 1.02, 9, 0.5, 2, SKID)
              lastX[s] = x; lastZ[s] = z
            }
          } else { lastOn[s] = true; lastX[s] = x; lastZ[s] = z }
        } else lastOn[s] = false
        if (!emit) continue
        if (drifting && rnd() < 0.55) {
          cDust.emit(x, gy + 0.2, z, -svx * S.v * 0.08 + (rnd() - 0.5) * 0.8, 0.5 + rnd() * 0.5, -svz * S.v * 0.08 + (rnd() - 0.5) * 0.8, 0.9 + rnd() * 0.4, 0.4, 1.7, 0.5, SMOKE, 0.15, 1.2)
        } else if (S.road < 0.5 && rnd() < 0.6) {
          cDust.emit(x, gy + 0.2, z, -svx * S.v * 0.1 + (rnd() - 0.5) * 1.1, 0.8 + rnd() * 0.6, -svz * S.v * 0.1 + (rnd() - 0.5) * 1.1, 0.7 + rnd() * 0.5, 0.4, 1.7, 0.75, TAN, 0.2, 1.4)
        }
      }
    } else { lastOn[0] = lastOn[1] = false }
    cDust.update(dt); cMarks.update(dt)
  }

  // ---------------------------------------------------------------- boat: light spray + foam, wind streaks off the sail
  const bFx = track(fx.points(scene, 520, { maxPx: 90 }))
  let bLx = p.x, bLz = p.z, bT = 0, bS = 0, bW = 0
  // wind heads: each flows down-wind from the trailing edge of the mainsail, leaving a short trail of tiny soft points
  const NH = 7
  const hx = new Float32Array(NH), hy = new Float32Array(NH), hz = new Float32Array(NH), hdx = new Float32Array(NH), hdz = new Float32Array(NH)
  const hph = new Float32Array(NH), hage = new Float32Array(NH).fill(9), hlife = new Float32Array(NH), hside = new Float32Array(NH), hacc = new Float32Array(NH), hk = new Float32Array(NH)
  const HEAD_LIFE = 0.9
  function boatStep(dt) {
    const boating = p.mode === 'boat'
    const sp = Math.hypot(p.x - bLx, p.z - bLz) / Math.max(dt, 1e-3)
    bLx = p.x; bLz = p.z
    if (boating) {
      const f0 = Math.sin(p.h), f1 = Math.cos(p.h), r0 = f1, r1 = -f0
      bT -= dt; bS -= dt; bW -= dt
      const k = clamp((sp - 2) / 10, 0, 1)
      if (sp > 3 && bT <= 0) {
        bT = 0.085
        for (let s = -1; s <= 1; s += 2) {
          if (rnd() < 0.7) bFx.emit(p.x + f0 * 3.1 + r0 * s * 0.3, 0.35, p.z + f1 * 3.1 + r1 * s * 0.3, r0 * s * (1 + rnd()) + f0 * sp * 0.15, 1.4 + rnd() * 1.2 * k, r1 * s * (1 + rnd()) + f1 * sp * 0.15, 0.5 + rnd() * 0.2, 0.16, 0.3, 0.7, WATERW, -9, 0)
          bFx.emit(p.x + f0 * 1.7 + r0 * s * 0.65, 0.17, p.z + f1 * 1.7 + r1 * s * 0.65, r0 * s * 0.9 - f0 * 0.3, 0, r1 * s * 0.9 - f1 * 0.3, 1.1, 0.35, 0.85, 0.28 * (0.4 + k), WHITE, 0, 1.2)
        }
      }
      if (sp > 1.5 && bS <= 0) {
        bS = 0.12
        bFx.emit(p.x - f0 * 2.5 + (rnd() - 0.5) * 0.6, 0.17, p.z - f1 * 2.5 + (rnd() - 0.5) * 0.6, -f0 * 0.5, 0, -f1 * 0.5, 2.0, 0.5, 1.5, 0.25, WHITE, 0, 0.8)
      }
      // wind streaks: only once the boat has some way on, more and stronger with speed
      const wk = clamp((sp - 2.5) / 9, 0, 1)
      for (let i = 0; i < NH; i++) {
        if (hage[i] >= hlife[i]) {
          if (wk > 0 && rnd() < dt * (0.8 + wk * 4.5) / NH * 2) {
            // a point on the mainsail leech (boat local z -2.3..-0.1, y 1.5..7.3 at boat scale), a little to leeward
            const t = 0.15 + rnd() * 0.8, zb = -2.5 + 2.4 * t, yb = 1.6 + 5.6 * t
            hx[i] = p.x + f0 * zb + r0 * 0.1; hz[i] = p.z + f1 * zb + r1 * 0.1; hy[i] = 0.1 + yb
            const c = 2.5 + sp * 0.55
            hdx[i] = -f0 * c; hdz[i] = -f1 * c
            hside[i] = rnd() < 0.5 ? -1 : 1; hph[i] = rnd() * 6.283; hage[i] = 0; hlife[i] = HEAD_LIFE * (0.8 + rnd() * 0.4); hacc[i] = 0; hk[i] = wk
          }
          continue
        }
        hage[i] += dt
        hacc[i] += dt
        while (hacc[i] >= 0.011 && hage[i] < hlife[i]) {
          hacc[i] -= 0.011
          const a = Math.max(0, hage[i] - hacc[i]), u = a / hlife[i], wig = Math.sin(a * 5 + hph[i]) * 0.5 * a
          const px = hx[i] + hdx[i] * a + r0 * (hside[i] * 1.1 * a + wig), pz = hz[i] + hdz[i] * a + r1 * (hside[i] * 1.1 * a + wig)
          const py = hy[i] - 0.5 * a - 0.35 * a * a
          bFx.emit(px, py, pz, 0, 0, 0, 0.45, 0.28 * (1 - u * 0.6), 0.06, 0.45 * hk[i] * (1 - u), WHITE, 0, 0)
        }
      }
    }
    bFx.update(dt)
  }

  // ---------------------------------------------------------------- nature: butterflies + leaves at the Plaza
  const PZ = L.PLAZA
  const NB = 12
  const bGeo = new THREE.BufferGeometry()
  // body-forward = +z; wings spread along x in the XZ plane (two quads)
  bGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.1, 0.28, 0, -0.22, 0.3, 0, 0.14, 0, 0, 0.05, 0, 0, -0.1, -0.28, 0, -0.22, -0.3, 0, 0.14, 0, 0, 0.05]), 3))
  bGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6])
  const bf = new THREE.InstancedMesh(bGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NB)
  bf.frustumCulled = false; bf.castShadow = false; bf.receiveShadow = false; bf.visible = false
  scene.add(bf)
  const bcols = ['#ffd24a', '#ff9440', '#7fd0ff', '#ff8fc0', '#ffffff', '#c9a3ff']
  const col = new THREE.Color(), bd = []
  for (let i = 0; i < NB; i++) { bf.setColorAt(i, col.set(bcols[i % bcols.length])); bd.push({ a: rnd() * 6.28, r: 5 + rnd() * 20, w: 0.25 + rnd() * 0.3, h: 1.3 + rnd() * 1.8, ph: rnd() * 6.28, fp: 14 + rnd() * 8 }) }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0)
  const NL = 26
  const leaves = track(fx.points(scene, NL, { maxPx: 14, minPx: 2 }))
  leaves.pts.visible = false
  const ld = []
  const lcols = [rgb('#e2574c'), rgb('#ff9440'), rgb('#ffd24a'), rgb('#9bdc7f')]
  for (let i = 0; i < NL; i++) ld.push({ x: 0, y: -99, z: 0, vy: 0, ph: rnd() * 6.28, c: lcols[0] })
  function natureStep(dt) {
    const near = camDist(PZ.x, PZ.z) < 75
    bf.visible = near
    leaves.pts.visible = near
    if (!near) return
    const t = G.time
    for (let i = 0; i < NB; i++) {
      const b = bd[i], a = b.a + t * b.w, a2 = a + 0.01
      const cx = PZ.x + Math.cos(a) * b.r + Math.sin(t * 0.7 + b.ph) * 3, cz = PZ.z + Math.sin(a * 1.3) * b.r * 0.8 + Math.cos(t * 0.5 + b.ph) * 3
      const nx = PZ.x + Math.cos(a2) * b.r + Math.sin((t + 0.01) * 0.7 + b.ph) * 3, nz = PZ.z + Math.sin(a2 * 1.3) * b.r * 0.8 + Math.cos((t + 0.01) * 0.5 + b.ph) * 3
      const y = G.heightAt(cx, cz) + b.h + Math.sin(t * 1.7 + b.ph) * 0.4
      // nothing within 3 m of the camera (it would fill the screen); full size from 7 m
      const dx = cx - cam.x, dy = y - cam.y, dz = cz - cam.z
      const k = clamp((Math.sqrt(dx * dx + dy * dy + dz * dz) - 3) / 4, 0, 1) * 0.85
      q4.setFromAxisAngle(yAxis, Math.atan2(nx - cx, nz - cz))
      const fl = 0.25 + 0.75 * Math.abs(Math.cos(t * b.fp + b.ph))
      bf.setMatrixAt(i, m4.compose(v3.set(cx, y, cz), q4, s3.set(fl * k, k, k)))
    }
    bf.instanceMatrix.needsUpdate = true
    for (let i = 0; i < NL; i++) {
      const l = ld[i]
      if (l.y < -50 || l.y < G.heightAt(l.x, l.z) + 0.05) {
        const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 30
        l.x = PZ.x + Math.cos(a) * r; l.z = PZ.z + Math.sin(a) * r; l.y = G.heightAt(l.x, l.z) + 3 + rnd() * 5; l.vy = -(0.5 + rnd() * 0.5)
        l.c = lcols[(rnd() * 4) | 0]
      }
      l.y += l.vy * dt; l.x += Math.sin(t * 1.2 + l.ph) * 0.9 * dt; l.z += Math.cos(t * 0.9 + l.ph) * 0.9 * dt
      const dx = l.x - cam.x, dy = l.y - cam.y, dz = l.z - cam.z
      leaves.set(i, l.x, l.y, l.z, 0.2, Math.sqrt(dx * dx + dy * dy + dz * dz) < 3 ? 0 : 0.95, l.c)
    }
    leaves.flush()
  }

  // ---------------------------------------------------------------- lake: ripples, a fish now and then, lily pads, a few glints
  const LK = L.LAKE
  const lakeD = track(fx.decals(scene, 26, { fadeIn: 0.12, fadeOut: 0.7 }))
  const lakeDrops = track(fx.points(scene, 30, { maxPx: 24, minPx: 2 }))
  const spot = { x: 0, z: 0 }
  const pickSpot = maxD => {
    for (let n = 0; n < 8; n++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.74
      spot.x = LK.x + Math.cos(a) * LK.rx * r; spot.z = LK.z + Math.sin(a) * LK.rz * r
      if (camDist(spot.x, spot.z) < maxD) break
    }
    return spot
  }
  const ring = (x, z, big, delay) => lakeD.spawn(x, G.waterAt(x, z) + 0.05, z, 0, 0.25, 0.25, big, big, 2.6 + big * 0.3, 0.55, 0, WHITE, delay)

  // fish: one small orange fish that arcs out of the water
  const fish = new THREE.Group(); fish.scale.setScalar(1.7)
  const fBody = K.add(fish, K.ico(0.22, 0), '#ff8f3a', 0, 0, 0); fBody.scale.set(0.55, 0.62, 1.5); fBody.castShadow = false
  const fTail = K.add(fish, K.cone(0.16, 0.3, 3), '#ff6a3a', 0, 0, -0.38); fTail.rotation.x = Math.PI / 2; fTail.scale.set(0.25, 1, 1); fTail.castShadow = false
  fish.rotation.order = 'YXZ'; fish.visible = false
  scene.add(fish)
  const fs = { t: 9, x: 0, z: 0, dx: 0, dz: 0, yaw: 0, next: 3 }
  function splash(x, z, n) {
    const y = G.waterAt(x, z) + 0.1
    ring(x, z, 2.2, 0); ring(x, z, 3.4, 0.2)
    for (let k = 0; k < n; k++) {
      const a = rnd() * 6.283, s = 0.5 + rnd() * 0.8
      lakeDrops.emit(x + Math.cos(a) * 0.15, y, z + Math.sin(a) * 0.15, Math.cos(a) * s, 2.2 + rnd() * 1.4, Math.sin(a) * s, 0.6 + rnd() * 0.2, 0.13, 0.06, 0.85, WATERW, -9, 0)
    }
  }

  // lily pads along the shore: found by walking in from outside the lake until the bed is under water
  const pads = [], flowers = []
  {
    const r = K.rng(31)
    const clusters = [1.15, 1.45, 1.7, 2.0, 2.3, 0.55, 2.85, 0.1]
    for (let c = 0; c < clusters.length; c++) {
      const a = clusters[c]
      let q = 1.3
      while (q > 0.4 && G.heightAt(LK.x + Math.cos(a) * LK.rx * q, LK.z + Math.sin(a) * LK.rz * q) > 0.2) q -= 0.01
      const n = 2 + ((r() * 2) | 0)
      for (let k = 0; k < n; k++) {
        const aa = a + (r() - 0.5) * 0.2, qq = q - 0.05 - r() * 0.13
        const x = LK.x + Math.cos(aa) * LK.rx * qq, z = LK.z + Math.sin(aa) * LK.rz * qq
        if (G.heightAt(x, z) > 0.1 || G.waterAt(x, z) <= 0) continue
        pads.push({ x, z, s: 0.8 + r() * 0.5, yaw: r() * 6.28, ph: r() * 6.28, c: ['#5fbf5a', '#74cf61', '#4fae58'][k % 3] })
        if (flowers.length < 6 && r() < 0.5) flowers.push({ i: pads.length - 1, c: ['#ff9ec7', '#fff4fb', '#ffd0e6', '#ffe27a'][flowers.length % 4], dx: (r() - 0.5) * 0.2, dz: (r() - 0.5) * 0.2 })
      }
    }
  }
  const padGeo = new THREE.CircleGeometry(0.5, 9, 0.55, Math.PI * 2 - 0.7); padGeo.rotateX(-Math.PI / 2)
  const padMesh = new THREE.InstancedMesh(padGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true, side: THREE.DoubleSide }), Math.max(1, pads.length))
  padMesh.frustumCulled = false; padMesh.castShadow = false; padMesh.receiveShadow = false; padMesh.visible = false
  const flGeo = new THREE.CylinderGeometry(0.24, 0.07, 0.22, 6)
  const flMesh = new THREE.InstancedMesh(flGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true }), Math.max(1, flowers.length))
  flMesh.frustumCulled = false; flMesh.castShadow = false; flMesh.receiveShadow = false; flMesh.visible = false
  pads.forEach((q, i) => padMesh.setColorAt(i, col.set(q.c)))
  flowers.forEach((f, i) => flMesh.setColorAt(i, col.set(f.c)))
  if (pads.length) scene.add(padMesh)
  if (flowers.length) scene.add(flMesh)
  const padY = (x, z) => G.waterAt(x, z) + 0.04

  let rT = 0.5, gT = 0.3
  function lakeStep(dt) {
    const near = p.scene === 'island' && camDist(LK.x, LK.z) < 105
    padMesh.visible = near && pads.length > 0
    flMesh.visible = near && flowers.length > 0
    if (near) {
      const t = G.time
      rT -= dt; gT -= dt; fs.next -= dt
      if (rT <= 0) {
        rT = 1.3 + rnd() * 1.6
        const s = pickSpot(42); const big = 3.4 + rnd() * 2
        ring(s.x, s.z, big, 0); ring(s.x, s.z, big * 0.65, 0.35)
      }
      if (gT <= 0) {
        gT = 1.6 + rnd() * 1.8
        const s = pickSpot(40)
        lakeD.spawn(s.x, G.waterAt(s.x, s.z) + 0.05, s.z, (rnd() - 0.5) * 0.4, 2.4, 0.2, 3.2, 0.14, 3.6, 0.55, 1, WHITE)
      }
      if (fs.next <= 0 && fs.t >= 1) {
        fs.next = 5 + rnd() * 5
        const s = pickSpot(36); fs.x = s.x; fs.z = s.z
        fs.yaw = rnd() * 6.283; fs.dx = Math.sin(fs.yaw) * 1.7; fs.dz = Math.cos(fs.yaw) * 1.7
        fs.t = 0
        splash(fs.x, fs.z, 5)
      }
      if (fs.t < 1) {
        fs.t = Math.min(1, fs.t + dt / 0.8)
        const u = fs.t, w = G.waterAt(fs.x, fs.z)
        fish.visible = u < 1
        fish.position.set(fs.x + fs.dx * u, w - 0.05 + 1.0 * 4 * u * (1 - u), fs.z + fs.dz * u)
        fish.rotation.set(-Math.atan2(4 * (1 - 2 * u), 1.7), fs.yaw, 0)
        if (u >= 1) splash(fs.x + fs.dx, fs.z + fs.dz, 7)
      }
      for (let i = 0; i < pads.length; i++) {
        const q = pads[i]
        q4.setFromAxisAngle(yAxis, q.yaw + Math.sin(t * 0.3 + q.ph) * 0.15)
        padMesh.setMatrixAt(i, m4.compose(v3.set(q.x, padY(q.x, q.z) + Math.sin(t * 1.1 + q.ph) * 0.012, q.z), q4, s3.set(q.s, 1, q.s)))
      }
      padMesh.instanceMatrix.needsUpdate = true
      for (let i = 0; i < flowers.length; i++) {
        const f = flowers[i], q = pads[f.i]
        flMesh.setMatrixAt(i, m4.compose(v3.set(q.x + f.dx, padY(q.x, q.z) + 0.13 + Math.sin(t * 1.1 + q.ph) * 0.012, q.z + f.dz), q4.identity(), s3.set(1, 1, 1)))
      }
      flMesh.instanceMatrix.needsUpdate = true
    } else fish.visible = false
    lakeD.update(dt); lakeDrops.update(dt)
  }

  // ---------------------------------------------------------------- entrance rings: gold motes, denser as you approach
  const gate = track(fx.points(scene, 120, { additive: true, maxPx: 30, minPx: 1.5 }))
  const R0 = L.ENTRANCE_RADIUS
  function gateStep(dt) {
    for (let i = 0; i < L.ENTRANCES.length; i++) {
      const e = L.ENTRANCES[i]
      if (e.y !== undefined) continue
      const d = Math.hypot(p.x - e.x, p.z - e.z)
      if (d > 26) continue
      const k = d < R0 + 3 ? 1 : 1 - (d - (R0 + 3)) / (26 - R0 - 3)
      let n = dt * 26 * k
      while (n > 0) {
        if (n >= 1 || rnd() < n) {
          const a = rnd() * 6.28, r = R0 * (0.8 + rnd() * 0.2), x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r
          gate.emit(x, G.heightAt(x, z) + 0.15, z, -Math.sin(a) * 0.35, 1.0 + rnd() * 0.9, Math.cos(a) * 0.35, 1.9 + rnd() * 0.7, 0.4, 0.1, 0.9, GOLD, 0, 0)
        }
        n -= 1
      }
    }
    gate.update(dt)
  }

  // ---------------------------------------------------------------- driver
  const steps = { walker: walkerStep, car: carStep, boat: boatStep, nature: natureStep, lake: lakeStep, gate: gateStep }
  const order = [walkerStep, carStep, boatStep, natureStep, lakeStep, gateStep]
  G.addUpdater(dt => {
    if (p.scene !== 'island') return
    fx.tick()
    for (let i = 0; i < order.length; i++) order[i](dt)
  })
  G.fx = { light: fx.light, pools: all, steps, extra: { bf, padMesh, flMesh, fish, fs } }
}
