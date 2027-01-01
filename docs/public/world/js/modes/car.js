// Car: a small open roadster parked in front of the Garage. Car-relative controls: W/S throttle and brake/reverse along its
// facing, A/D steer, Space drift, Shift boost; chase camera. Road/off-road speed difference. Soft: nothing can be damaged.
// In walk mode, C (or the touch Car button) summons the parked car to a free spot beside the walker.
// The car stays on dry land, slides along G.colliders and the train platforms, and is nudged off the rail strip.
import * as THREE from '../../vendor/three.module.min.js'
import { trackLayout, railSdf, PLAT } from './train-layout.js'

const ROAD_MAX = 18.5, OFF_MAX = 10.5, BOOST_K = 1.4 // m/s: about 3x the walker's 6.2 on a road
const REV_MAX = 6.5, COAST = 9
const ACC = 13, BRAKE = 22, TURN = 2.4, CAR_R = 1.4, WHEEL_R = 0.46, SCALE = 0.92

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const angDiff = (a, b) => ((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI

// { driver: false } leaves the visitor's own figure out (js/online draws other players in this car).
export function buildCar(K, o) {
  const root = new THREE.Group()
  const body = K.grp(root, 0, 0, 0)
  const add = (geo, c, x, y, z, o) => K.add(body, geo, c, x, y, z, o)
  const orange = '#ff9440', red = '#e2574c', trim = '#f6f3ea', dark = '#2f3a52'
  add(K.box(1.9, 0.55, 4.0), orange, 0, 0.74, 0)
  add(K.box(1.7, 0.2, 3.8), dark, 0, 0.42, 0)
  add(K.box(1.74, 0.16, 1.35), orange, 0, 1.08, 1.4)
  add(K.box(1.74, 0.16, 1.0), orange, 0, 1.08, -1.55)
  add(K.box(0.34, 0.02, 1.36), red, 0, 1.17, 1.4).castShadow = false
  add(K.box(0.34, 0.02, 1.0), red, 0, 1.17, -1.55).castShadow = false
  ;[-1, 1].forEach(sx => {
    add(K.box(0.1, 0.34, 1.7), orange, sx * 0.92, 1.18, -0.25)
    add(K.box(0.62, 0.2, 0.55), dark, sx * 0.45, 1.12, -0.2)
    add(K.box(0.62, 0.6, 0.16), dark, sx * 0.45, 1.4, -0.58)
    // windshield frame post, leaning back
    const post = add(K.box(0.08, 0.8, 0.08), trim, sx * 0.84, 1.55, 0.66); post.rotation.x = -0.52
    add(K.box(0.12, 0.8, 0.12), trim, sx * 0.78, 1.42, -1.0)
    add(K.cyl(0.2, 0.2, 0.1, 10), K.glow('#ffe9a8', 1), sx * 0.62, 0.93, 2.02).rotation.x = Math.PI / 2
    add(K.box(0.34, 0.2, 0.08), K.glow('#ff5a4a', 0.9), sx * 0.62, 0.95, -2.02)
  })
  const glass = add(K.box(1.6, 0.72, 0.04), K.mat('#8fd3ff', { opacity: 0.5, rough: 0.2 }), 0, 1.5, 0.66)
  glass.rotation.x = -0.52; glass.castShadow = false
  add(K.box(1.74, 0.08, 0.1), trim, 0, 1.86, 0.43)
  add(K.box(1.7, 0.12, 0.12), trim, 0, 1.84, -1.0)
  add(K.box(0.9, 0.22, 0.06), dark, 0, 0.86, 2.03)
  add(K.box(1.98, 0.2, 0.28), trim, 0, 0.6, 2.08)
  add(K.box(1.98, 0.2, 0.28), trim, 0, 0.6, -2.08)
  const sw = add(K.torus(0.2, 0.04, 6, 12), dark, 0.45, 1.42, 0.24); sw.rotation.x = -0.9
  // wheels: steer group > spin group > tyre + hub + a bar so the spin is visible
  const wheels = []
  ;[[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]].forEach((q, i) => {
    const steer = K.grp(root, q[0] * 0.95, WHEEL_R, q[1]), spin = K.grp(steer, 0, 0, 0)
    K.add(spin, K.cyl(WHEEL_R, WHEEL_R, 0.32, 14), dark, 0, 0, 0).rotation.z = Math.PI / 2
    K.add(spin, K.cyl(0.24, 0.24, 0.35, 8), '#ffd166', 0, 0, 0).rotation.z = Math.PI / 2
    K.add(spin, K.box(0.36, 0.1, 0.62), '#cfd3de', 0, 0, 0)
    wheels.push({ steer, spin, front: i < 2 })
  })
  let driver = null
  if (!o || o.driver !== false) {
    driver = K.character({ player: true })
    driver.group.scale.setScalar(K.CHAR_SCALE * 0.95)
    driver.group.position.set(0.45, 0.8, -0.24); driver.seated = true
    driver.group.visible = false
    body.add(driver.group)
  }
  // first-person eye: under root (not body) so the roll and the bounce are not followed; local +z = forward
  const eye = new THREE.Object3D()
  eye.position.set(0.38, 2.2, -0.4)
  root.add(eye)
  root.scale.setScalar(SCALE)
  root.rotation.order = 'YXZ'
  return { root, body, wheels, driver, eye }
}

export function install(G) {
  const K = G.kit, L = G.L, p = G.player
  const T = trackLayout()

  // ---- roads, for the on-road speed bonus ----
  const segs = [] // x0, z0, x1, z1, half width
  const addPoly = (pts, hw) => { for (let i = 0; i < pts.length - 1; i++) segs.push(pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z, hw) }
  L.ROAD_SPURS.forEach(s => {
    const c = new THREE.CatmullRomCurve3(s.pts.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal')
    addPoly(c.getPoints(Math.max(6, Math.ceil(c.getLength() / 2.5))), s.width / 2)
  })
  const RR = L.RING_ROAD, AS = L.AIRSTRIP, RL = L.RAIL
  const ellD = (x, z, e) => { // approximate distance to an ellipse outline
    const px = x - e.x, pz = z - e.z, k0 = Math.hypot(px / e.rx, pz / e.rz)
    if (k0 < 1e-6) return Math.min(e.rx, e.rz)
    const k1 = Math.hypot(px / (e.rx * e.rx), pz / (e.rz * e.rz))
    return Math.abs((k0 * (k0 - 1)) / k1)
  }
  const roadDist = (x, z) => {
    let m = ellD(x, z, RR) - RR.width / 2
    const pd = Math.hypot(x - L.PLAZA.x, z - L.PLAZA.z) - L.PLAZA.r
    if (pd < m) m = pd
    for (let i = 0; i < segs.length; i += 5) {
      const x0 = segs[i], z0 = segs[i + 1], ex = segs[i + 2] - x0, ez = segs[i + 3] - z0
      let t = ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez)
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const d = Math.hypot(x - x0 - ex * t, z - z0 - ez * t) - segs[i + 4]
      if (d < m) m = d
    }
    const s = Math.sin(AS.h), c = Math.cos(AS.h), dx = x - AS.x, dz = z - AS.z
    const al = Math.abs(dx * s + dz * c) - AS.len / 2, ac = Math.abs(dx * c - dz * s) - AS.width / 2
    const rd = Math.hypot(Math.max(al, 0), Math.max(ac, 0)) + Math.min(Math.max(al, ac), 0)
    return rd < m ? rd : m
  }

  // ---- terrain test: dry land for the whole footprint ----
  const dry = (x, z) => { const h = G.heightAt(x, z); return h >= (G.waterAt(x, z) > 0 ? 0.65 : 0.3) }
  const okAt = (x, z, h) => {
    const sx = Math.sin(h), cx = Math.cos(h)
    return dry(x, z) && dry(x + sx * 1.9, z + cx * 1.9) && dry(x - sx * 1.9, z - cx * 1.9) && dry(x + cx * 1.0, z - sx * 1.0) && dry(x - cx * 1.0, z + sx * 1.0)
  }

  // ---- solid things: colliders and train platforms (circle vs oriented box) ----
  const out = [0, 0]
  function slide(x, z) {
    for (let pass = 0; pass < 2; pass++) {
      const cs = G.colliders
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i], dx = x - c.x, dz = z - c.z, m = c.r + CAR_R
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue
        const d2 = dx * dx + dz * dz
        if (d2 < m * m) { const d = Math.sqrt(d2) || 1e-4; x = c.x + (dx / d) * m; z = c.z + (dz / d) * m }
      }
      for (let i = 0; i < T.stations.length; i++) {
        const st = T.stations[i], dx = x - st.x, dz = z - st.z
        if (Math.abs(dx) > 12 || Math.abs(dz) > 12) continue
        const al = dx * st.tx + dz * st.tz, ac = dx * st.ox + dz * st.oz
        const hl = PLAT.half + CAR_R, hw = PLAT.hw + CAR_R
        if (Math.abs(al) < hl && Math.abs(ac) < hw) {
          // push out through the nearest face
          const pl = hl - Math.abs(al), pw = hw - Math.abs(ac)
          if (pl < pw) { const k = (al < 0 ? -pl : pl); x += st.tx * k; z += st.tz * k } else { const k = (ac < 0 ? -pw : pw); x += st.ox * k; z += st.oz * k }
        }
      }
    }
    out[0] = x; out[1] = z
  }

  const car = buildCar(K)
  G.scenes.island.add(car.root)
  const S = { x: 0, z: 0, y: 0, h: 0, vh: 0, v: 0, drift: 0, steer: 0, roll: 0, pitch: 0, spin: 0, bounce: 0, road: 0 }
  let driving = false, exiting = false, ring = null

  function sync() {
    car.root.position.set(S.x, S.y, S.z)
    car.root.rotation.set(S.pitch, S.h, 0)
    car.body.rotation.z = S.roll
    car.body.position.y = S.bounce
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i]
      w.spin.rotation.x = S.spin
      if (w.front) w.steer.rotation.y = S.steer
    }
  }
  function place(x, z, h) {
    S.x = x; S.z = z; S.h = h; S.vh = h; S.v = 0; S.drift = 0; S.y = G.heightAt(x, z); S.steer = S.roll = S.pitch = S.bounce = 0
    sync()
  }

  // Physics common to driving and to a car that is just settling after the driver left.
  // tv: target speed along the car (negative = reverse), sx: steering input (+ = right), wantDrift: Space held, dec: braking rate.
  // The car has a heading (S.h) and a travel direction (S.vh). Grip pulls the travel direction toward the heading; a drift
  // drops that grip so the heading swings ahead of the path and the path catches up when Space is released.
  function step(dt, tv, sx, wantDrift, dec) {
    const av = Math.abs(S.v)
    S.drift += ((wantDrift && av > 5 ? 1 : 0) - S.drift) * (1 - Math.exp(-(wantDrift ? 7 : 4) * dt))
    const dir = S.v >= 0 ? 1 : -1
    // turn rate: none when stopped, full by 3 m/s, falling off a little toward top speed, quicker in a drift
    const slip0 = Math.abs(angDiff(S.h, S.vh))
    const rate = TURN * clamp(av / 3, 0, 1) * (1 - 0.4 * clamp(av / ROAD_MAX, 0, 1)) * (1 + 0.35 * S.drift) * clamp(1.9 - slip0 * 1.6, 0.25, 1)
    const dh = -sx * rate * dir * dt
    S.h += dh
    if (tv > S.v) S.v = Math.min(tv, S.v + ACC * dt)
    else S.v = Math.max(tv, S.v - (S.v > 0 ? dec : ACC * 0.7) * dt)
    const slip = slip0
    if (S.drift > 0.02) S.v -= S.v * (0.1 + 0.3 * Math.min(1, slip)) * S.drift * dt
    S.vh += angDiff(S.h, S.vh) * (1 - Math.exp(-(13 - 11.6 * S.drift) * dt))
    const px = S.x, pz = S.z
    let nx = S.x + Math.sin(S.vh) * S.v * dt, nz = S.z + Math.cos(S.vh) * S.v * dt
    if (Math.abs(S.v) > 0.01) {
      if (!okAt(nx, nz, S.h)) {
        if (okAt(nx, S.z, S.h)) nz = S.z
        else if (okAt(S.x, nz, S.h)) nx = S.x
        else { nx = S.x; nz = S.z }
      }
      slide(nx, nz)
      if (driving && S.v > 20 && G.crash) { // head-on: the push-out from a collider points back against the travel direction
        const ox = out[0] - nx, oz = out[1] - nz, ol = Math.hypot(ox, oz)
        if (ol > 0.02 && -(ox * Math.sin(S.vh) + oz * Math.cos(S.vh)) / ol > 0.5) G.crash('car')
      }
      if (okAt(out[0], out[1], S.h)) { nx = out[0]; nz = out[1] } else { nx = px; nz = pz }
      const moved = Math.hypot(nx - px, nz - pz), want = Math.abs(S.v) * dt
      if (want > 1e-4 && moved < want * 0.6) S.v *= 1 - Math.min(1, (1 - moved / want) * 6 * dt)
      S.x = nx; S.z = nz
    }
    // rails: a stopped car is eased off the track strip
    if (Math.abs(S.v) < 1.5) {
      const d = railSdf(S.x, S.z)
      if (Math.abs(d) < 2.7) {
        const sg = d >= 0 ? 1 : -1, ex = (S.x - RL.x) / (RL.rx * RL.rx), ez = (S.z - RL.z) / (RL.rz * RL.rz), l = Math.hypot(ex, ez) || 1
        const push = Math.min(2.2 * dt, 2.7 - Math.abs(d))
        const qx = S.x + (ex / l) * sg * push, qz = S.z + (ez / l) * sg * push
        if (okAt(qx, qz, S.h)) { S.x = qx; S.z = qz }
      }
    }
    const k = 1 - Math.exp(-14 * dt)
    const gy = G.heightAt(S.x, S.z)
    S.y += (gy - S.y) * k
    const fx = Math.sin(S.h), fz = Math.cos(S.h)
    const yf = G.heightAt(S.x + fx * 1.6, S.z + fz * 1.6), yb = G.heightAt(S.x - fx * 1.6, S.z - fz * 1.6)
    S.pitch += (Math.atan2(yb - yf, 3.2) + clamp((tv - S.v) * -0.004, -0.05, 0.05) - S.pitch) * k
    const turn = dt > 0 ? dh / dt : 0, lim = 0.1 + 0.14 * S.drift
    S.roll += (clamp(turn * S.v * 0.0055 * (1 + 1.3 * S.drift), -lim, lim) - S.roll) * k
    // front wheels follow the input; in a drift they also point toward the path (counter-steer)
    const wheel = clamp(-sx * 0.42 + clamp(angDiff(S.vh, S.h), -0.5, 0.5) * S.drift, -0.55, 0.55)
    S.steer += (wheel - S.steer) * (1 - Math.exp(-12 * dt))
    S.spin += (S.v * dt) / WHEEL_R
    S.bounce = Math.sin(G.time * 22) * 0.012 * clamp(av / ROAD_MAX, 0, 1)
    sync()
  }

  // ---- tyre marks: a small pool of flat quads, reused round-robin ----
  const MARKS = 48
  const markGeo = new THREE.PlaneGeometry(0.34, 0.9)
  markGeo.rotateX(-Math.PI / 2)
  const marks = []
  for (let i = 0; i < MARKS; i++) {
    const m = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: '#3a3027', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    m.visible = false; m.rotation.order = 'YXZ'; m.renderOrder = 2
    G.scenes.island.add(m)
    marks.push({ m, life: 0 })
  }
  let markI = 0, markT = 0
  function dropMarks(dt) {
    markT -= dt
    if (markT > 0) return
    markT = 0.07
    const sn = Math.sin(S.h), cs = Math.cos(S.h)
    for (let side = -1; side <= 1; side += 2) {
      const lx = side * 0.95 * SCALE, lz = -1.3 * SCALE
      const x = S.x + lx * cs + lz * sn, z = S.z - lx * sn + lz * cs
      const mk = marks[markI]; markI = (markI + 1) % MARKS
      mk.m.position.set(x, G.heightAt(x, z) + 0.07, z)
      mk.m.rotation.y = S.vh
      mk.m.visible = true; mk.life = 1
    }
  }
  G.addUpdater(dt => {
    for (let i = 0; i < MARKS; i++) {
      const mk = marks[i]
      if (mk.life <= 0) continue
      mk.life -= dt / 4
      if (mk.life <= 0) { mk.m.visible = false; continue }
      mk.m.material.opacity = 0.5 * Math.min(1, mk.life * 2)
    }
  })

  // ---- parking: save the spot and put a Drive ring there ----
  function setRing() {
    if (ring) { ring.remove(); ring = null }
    ring = G.interact.add({
      id: 'car-drive', x: S.x, z: S.z, r: 3.6, label: 'Drive the car', hint: 'Steer with WASD, Q to get out',
      enabled: () => G.has('car') && !driving, onUse: () => G.setMode('car'),
    })
  }
  function park() {
    G.save.vehicle('car', { x: S.x, z: S.z, h: S.h })
    setRing()
  }

  const gar = G.world.parts && G.world.parts.garage
  const front = gar ? gar.front : { x: L.GARAGE.x + 3, z: L.GARAGE.z - 6.3, h: 2.7 }
  const saved = G.save.vehicle('car')
  if (saved && G.isLand(saved.x, saved.z) && okAt(saved.x, saved.z, saved.h || 0)) place(saved.x, saved.z, saved.h || 0)
  else place(front.x, front.z, front.h)
  setRing()
  car.root.visible = true

  // The garage ring: reaching it hands over the car.
  if (gar) {
    const side = { x: Math.cos(front.h), z: -Math.sin(front.h) }
    G.interact.add({
      id: 'garage', x: front.x - side.x * 6.5, z: front.z - side.z * 6.5, r: 3, label: 'Garage', hint: 'Your car is parked here',
      enabled: () => !G.has('car'), onEnter: () => { G.unlock('car') }, onUse: () => { G.unlock('car') },
    })
  }


  // ---- summon: in walk mode, C (or the touch Car button) brings the parked car to a free spot beside the walker ----
  const OFFS = [90, -90, 60, -60, 120, -120, 30, -30, 150, -150, 0, 180].map(d => d * Math.PI / 180)
  const RADII = [4.5, 5.5, 4, 6, 7, 8, 9.5]
  const nearPier = (x, z, m) => {
    for (let i = 0; i < L.DOCKS.length; i++) {
      const d = L.DOCKS[i], ux = Math.sin(d.h), uz = Math.cos(d.h), dx = x - d.x, dz = z - d.z
      const al = dx * ux + dz * uz, la = dx * uz - dz * ux
      if (al > -m && al < d.len + m && Math.abs(la) < 2.4 + m) return true
    }
    return false
  }
  const nearPlat = (x, z, m) => {
    for (let i = 0; i < T.stations.length; i++) {
      const st = T.stations[i], dx = x - st.x, dz = z - st.z
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue
      if (Math.abs(dx * st.tx + dz * st.tz) < PLAT.half + m && Math.abs(dx * st.ox + dz * st.oz) < PLAT.hw + m) return true
    }
    return false
  }
  const clearOf = (x, z, r) => {
    const cs = G.colliders
    for (let i = 0; i < cs.length; i++) { const c = cs[i]; if (Math.hypot(x - c.x, z - c.z) < c.r + r) return false }
    return true
  }
  const spotOk = (x, z, h) => {
    if (!okAt(x, z, h) || Math.abs(railSdf(x, z)) < 3.4 || nearPier(x, z, 3.5) || nearPlat(x, z, 3.5)) return false
    const sx = Math.sin(h) * 1.6, sz = Math.cos(h) * 1.6
    return clearOf(x, z, CAR_R + 0.4) && clearOf(x + sx, z + sz, 1.3) && clearOf(x - sx, z - sz, 1.3)
  }
  function findSpot(px, pz, ph) {
    for (let r = 0; r < RADII.length; r++) for (let a = 0; a < OFFS.length; a++) {
      const ang = ph + OFFS[a], x = px + Math.sin(ang) * RADII[r], z = pz + Math.cos(ang) * RADII[r]
      for (let k = 0; k < 2; k++) {
        const h = ph + k * Math.PI / 2
        if (spotOk(x, z, h)) { found.x = x; found.z = z; found.h = h; return found }
      }
    }
    return null
  }
  const found = { x: 0, z: 0, h: 0 }
  let popT = 0, btn = false
  function summon() {
    if (!G.has('car') || driving || p.mode !== 'walk' || p.scene !== 'island') return
    if (p.y > 3 || nearPier(p.x, p.z, 0.5) || nearPlat(p.x, p.z, 0.5)) { G.ui.toast('No room for the car here'); return }
    const f = findSpot(p.x, p.z, p.h)
    if (!f) { G.ui.toast('No room for the car here'); return }
    place(f.x, f.z, f.h)
    popT = 0.4; car.root.scale.setScalar(SCALE * 0.15)
    unsettled = false
    park()
    G.ui.toast('Car is here')
  }
  function summonTick(dt) {
    const want = G.input.touch && G.has('car') && !driving && p.mode === 'walk' && p.scene === 'island'
    if (want !== btn) { btn = want; document.body.classList.toggle('show-summon', want) }
    if (popT > 0) {
      popT = Math.max(0, popT - dt)
      const k = 1 - popT / 0.4, e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)
      car.root.scale.setScalar(SCALE * clamp(e, 0.15, 1.1))
    }
    if (G.input.summon) summon()
  }

  // a parked car that is not being driven may still be rolling or sitting on the rails: let it settle
  let unsettled = false
  G.addUpdater(dt => {
    summonTick(dt)
    if (driving || G.player.scene !== 'island') return
    if (Math.abs(S.v) > 0.05 || Math.abs(railSdf(S.x, S.z)) < 2.69) { step(dt, 0, 0, false, BRAKE); unsettled = true } else if (unsettled) { unsettled = false; park() }
  })

  const BASE = { dist: 9.5, height: 4.3 }
  const ctrl = {
    camera: { kind: 'chase', dist: BASE.dist, height: BASE.height, lookAhead: 5 },
    eye: { obj: car.eye, rollK: 0, hide: [car.driver.group], top: { dist: 24, ahead: 5, k: 10 } },
    enter() {
      driving = true; exiting = false
      if (ring) { ring.remove(); ring = null }
      car.driver.group.visible = true
      p.x = S.x; p.z = S.z; p.y = S.y; p.h = S.h
      S.vh = S.h
      G.camRig.resetOrbit()
      G.ui.setHud({ mode: 'car', hint: 'W/S drive · A/D steer · Space drift · Shift boost · Q get out · 1 2 3 view', exit: 'Get out', boost: 'Boost', jump: 'Drift', updown: false, view: true })
    },
    exit() {
      driving = false
      car.driver.group.visible = false
    },
    update(dt) {
      const inp = G.input
      if (inp.exit && !exiting) exiting = true
      let tv = 0, sx = 0, dec = COAST
      if (!exiting) {
        // keyboard diagonals arrive normalised (0.71), so scale up a little to keep W+D at full throttle
        const thr = clamp(inp.move.y * 1.39, -1, 1)
        sx = clamp(inp.move.x * 1.39, -1, 1)
        if (Math.abs(sx) < 0.06) sx = 0
        const cap = (OFF_MAX + (ROAD_MAX - OFF_MAX) * S.road) * (inp.boost ? BOOST_K : 1) * (1 - 0.08 * S.drift)
        if (thr > 0.08) tv = cap * thr
        else if (thr < -0.08) { tv = -REV_MAX * -thr; dec = BRAKE }
      } else dec = BRAKE
      // surface: smooth between road and grass so the speed change is not a jolt
      const onRoad = roadDist(S.x, S.z) < 0.5 ? 1 : 0
      S.road += (onRoad - S.road) * (1 - Math.exp(-3 * dt))
      step(dt, tv, sx, !exiting && inp.space, dec)
      if (S.drift > 0.5 && Math.abs(S.v) > 4 && !G.fx) dropMarks(dt) // js/world/vfx.js draws the skid marks when present
      p.x = S.x; p.z = S.z; p.y = S.y; p.h = S.h
      // camera: a little further back when fast, and on portrait phones where the width is tight
      const cam = ctrl.camera, port = G.camera.aspect < 1 ? 1 : 0
      const wd = BASE.dist * (1 + 0.28 * port) + clamp(Math.abs(S.v), 0, 26) * 0.12
      const wh = BASE.height * (1 + 0.2 * port)
      const ck = 1 - Math.exp(-2 * dt)
      cam.dist += (wd - cam.dist) * ck; cam.height += (wh - cam.height) * ck
      if (exiting && Math.abs(S.v) < 0.8) {
        S.v = 0
        const s = Math.sin(S.h), c = Math.cos(S.h)
        // get out on the left (+x of the car), else the right, else behind
        const tries = [[c, -s], [-c, s], [-s, -c], [s, c]]
        let gx = S.x + c * 2.8, gz = S.z - s * 2.8
        for (let i = 0; i < tries.length; i++) {
          const x = S.x + tries[i][0] * 2.8, z = S.z + tries[i][1] * 2.8
          if (G.isLand(x, z)) { gx = x; gz = z; break }
        }
        park(); unsettled = true
        G.setMode('walk', { x: gx, z: gz, h: S.h })
      }
    },
  }
  G.modes.register('car', ctrl)
  G.car = { ctrl, state: S, park, place }
}
