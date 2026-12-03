// 'planet-walk' mode: the island walker's twin for the Arcade Planet, plus the rocket landing and the flight back.
// The position is a unit vector P on the sphere. Movement follows the tangent plane (a rotation of P about P x T), and the
// camera frame F (a tangent vector, "away from the camera") is carried along by the same rotation, so there is no pole,
// no latitude/longitude, and the frame can never flip. Input is relative to F exactly like the island's fixed-yaw camera.
import * as THREE from '../../vendor/three.module.min.js'
import { R, heightOf, walkable, along, anyTangent } from './planet-terrain.js'
import { white, reducedMotion } from '../modes/rocket-fx.js'

const WALK = 6.2, RUN = 10, BODY = 0.45
const CAM_H = 6.0, CAM_D = 11.5, LOOK_Y = 2.0, LOOK_AHEAD = 3.4
const SLIDE = [0, 0.6, -0.6, 1.2, -1.2]
const r4 = v => Math.round(v * 10000) / 10000

export function createPlanetWalk(G, env) {
  const K = G.kit, V = THREE.Vector3
  const ch = K.character()
  const root = ch.group
  root.scale.setScalar(K.CHAR_SCALE)
  root.visible = false
  env.scene.add(root)

  const P = new V(), F = new V(), Rt = new V(), Hd = new V(), W = new V()
  const T = new V(), C = new V(), pos = new V(), Pold = new V(), ax = new V(), tmp = new V(), cx = new V()
  const mat = new THREE.Matrix4()
  const frame = { P, F, Rt, W } // read by the scene updater (sun, sky)
  let hAng = 0, vf = 0, vr = 0, phase = 0, amt = 0, rp = R, state = 'idle'
  let shown = null, saveT = 0, flushT = 0
  const p = G.player

  // ---------------------------------------------------------------- frame maths
  function orthoF() {
    F.addScaledVector(P, -F.dot(P))
    if (F.lengthSq() < 1e-8) anyTangent(P, F)
    F.normalize()
    Rt.crossVectors(F, P).normalize()
  }
  // carry F along the rotation that takes `a` to `b`
  function transport(a, b) {
    ax.crossVectors(a, b)
    const s = ax.length(), c = a.dot(b)
    if (s < 1e-9) return
    ax.divideScalar(s)
    cx.crossVectors(ax, F)
    const d = ax.dot(F) * (1 - c)
    F.set(F.x * c + cx.x * s + ax.x * d, F.y * c + cx.y * s + ax.y * d, F.z * c + cx.z * s + ax.z * d)
    orthoF()
  }
  function pushOut(v) {
    const cs = env.cols
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i], m = c.r + BODY, dx = v.x - c.x, dy = v.y - c.y, dz = v.z - c.z
        if (dx > m || dx < -m || dy > m || dy < -m || dz > m || dz < -m) continue
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 >= m * m) continue
        if (d2 < 1e-8) { v.addScaledVector(F, m); continue }
        const k = (m - Math.sqrt(d2)) / Math.sqrt(d2)
        v.x += dx * k; v.y += dy * k; v.z += dz * k
      }
    }
  }
  // candidate position after moving theta radians along tangent (tx,ty,tz); leaves it in C. Returns true if standable.
  function tryMove(tx, ty, tz, theta) {
    const cs = Math.cos(theta), sn = Math.sin(theta)
    C.set(P.x * cs + tx * sn, P.y * cs + ty * sn, P.z * cs + tz * sn).normalize()
    pos.copy(C).multiplyScalar(R + heightOf(C.x, C.y, C.z))
    pushOut(pos)
    C.copy(pos).normalize()
    return walkable(C.x, C.y, C.z)
  }
  function commit() {
    Pold.copy(P)
    P.copy(C)
    transport(Pold, P)
  }
  // Put the walker on the nearest standable, collider-free spot to the current P (spawn, restore, or a rare stuck case).
  function rescue() {
    if (walkable(P.x, P.y, P.z)) { pos.copy(P).multiplyScalar(R + heightOf(P.x, P.y, P.z)); pushOut(pos); if (walkable(pos.x / pos.length(), pos.y / pos.length(), pos.z / pos.length())) { P.copy(pos).normalize(); return } }
    for (let d = 1.5; d < 40; d += 1.5) for (let k = 0; k < 16; k++) {
      T.copy(F).applyAxisAngle(P, (k / 16) * Math.PI * 2)
      along(P, T, d, C)
      if (walkable(C.x, C.y, C.z)) { pos.copy(C).multiplyScalar(R + heightOf(C.x, C.y, C.z)); pushOut(pos); C.copy(pos).normalize(); if (walkable(C.x, C.y, C.z)) { P.copy(C); return } }
    }
  }
  function place(P0, F0, h) {
    P.copy(P0).normalize()
    F.copy(F0)
    orthoF()
    rescue()
    orthoF()
    hAng = h || 0
    vf = vr = 0
    rp = R + heightOf(P.x, P.y, P.z)
    syncRoot(0)
  }

  const Xv = new V()
  function syncRoot(dt) {
    const target = R + heightOf(P.x, P.y, P.z)
    rp += (target - rp) * (dt > 0 ? 1 - Math.exp(-20 * dt) : 1)
    W.copy(P).multiplyScalar(rp)
    Hd.set(F.x * Math.cos(hAng) + Rt.x * Math.sin(hAng), F.y * Math.cos(hAng) + Rt.y * Math.sin(hAng), F.z * Math.cos(hAng) + Rt.z * Math.sin(hAng))
    Xv.crossVectors(P, Hd)
    root.quaternion.setFromRotationMatrix(mat.makeBasis(Xv, P, Hd))
    root.position.copy(W)
    p.x = W.x; p.y = W.y; p.z = W.z
    p.h = Math.atan2(Hd.x, Hd.z)
  }

  // ---------------------------------------------------------------- save / resume
  function savePos(flush) {
    try {
      const d = G.save.data
      if (!d) return
      d.planet = { p: [r4(P.x), r4(P.y), r4(P.z)], f: [r4(F.x), r4(F.y), r4(F.z)], a: r4(hAng) }
      if (flush) G.save.flush()
    } catch (e) { /* storage is optional */ }
  }
  function restore() {
    try {
      const s = G.save.data && G.save.data.planet
      if (!s || !Array.isArray(s.p) || !Array.isArray(s.f)) return false
      const a = new V(s.p[0], s.p[1], s.p[2]), f = new V(s.f[0], s.f[1], s.f[2])
      if (![a.x, a.y, a.z, f.x, f.y, f.z].every(Number.isFinite) || Math.abs(a.length() - 1) > 0.05) return false
      place(a, f, Number.isFinite(s.a) ? s.a : 0)
      return true
    } catch (e) { return false }
  }

  // ---------------------------------------------------------------- prompts
  function prompts(allow) {
    let best = null, bd = 1e9
    if (allow) for (let i = 0; i < env.spots.length; i++) {
      const s = env.spots[i], dx = W.x - s.x, dy = W.y - s.y, dz = W.z - s.z, d2 = dx * dx + dy * dy + dz * dz
      if (d2 < s.r * s.r && d2 < bd) { bd = d2; best = s }
    }
    if (best) {
      if (best !== shown || !document.body.classList.contains('has-prompt')) { G.ui.prompt(best.label, best.hint); shown = best }
      if (G.input.action && best.onUse) best.onUse()
    } else if (shown) { G.ui.clearPrompt(); shown = null }
  }

  // ---------------------------------------------------------------- rocket cinematics (landing, flight back)
  const rk = env.rocket
  const rkPos = new V()
  let ct = 0, reduce = false, emitAcc = 0, burst = false, departing = false
  function setLift(lift) {
    rkPos.copy(rk.p).multiplyScalar(rk.baseR + lift)
    rk.group.position.copy(rkPos)
  }
  function rocketIdle() { setLift(0); rk.group.visible = true; rk.model.flame.visible = false; env.smoke.clear() }
  function flicker(thrust) {
    const f = 0.7 + thrust * 0.5 + Math.sin(G.time * 38) * 0.08
    rk.model.flame.visible = thrust > 0
    rk.model.flame.scale.set(0.8 + thrust * 0.3, f, 0.8 + thrust * 0.3)
  }
  function puff(burstMode) {
    const a = Math.random() * 6.283, sp = burstMode ? 2.5 + Math.random() * 4 : 0.5 + Math.random()
    tmp.copy(rk.p).multiplyScalar(rk.baseR + rk.lift + 0.5)
    // horizontal spread in the tangent plane of the rocket site
    T.copy(rk.t0).applyAxisAngle(rk.p, a)
    smokeEmit(tmp, T, sp, burstMode ? 0.9 : -0.8)
  }
  function smokeEmit(at, dir, sp, up) {
    env.smoke.emit(at.x + dir.x * 0.9, at.y + dir.y * 0.9, at.z + dir.z * 0.9, dir.x * sp + rk.p.x * up, dir.y * sp + rk.p.y * up, dir.z * sp + rk.p.z * up, 1.5 + Math.random() * 0.9, 0.9 + Math.random() * 0.9)
  }

  function beginLanding() {
    reduce = reducedMotion()
    ct = reduce ? 0 : -0.9
    emitAcc = 0; burst = false
    rk.lift = 60
    root.visible = false
    state = 'landing'
    if (reduce) { rocketIdle(); root.visible = true; state = 'walk' }
    else { setLift(60); rk.group.visible = false }
  }
  function beginDepart() {
    if (state !== 'walk') return
    G.save.flush()
    reduce = reducedMotion()
    ct = 0; emitAcc = 0
    state = 'depart'
    departing = false
    root.visible = false
    G.ui.clearPrompt(); shown = null
    G.ui.setHud({ mode: 'planet-walk', hint: '', exit: false, boost: false, updown: false })
  }

  function cinematic(dt) {
    ct += dt
    const k = reduce ? 2 : 1 // reduced motion plays the same beats twice as fast
    if (state === 'landing') {
      const t = ct * k
      if (t < 0) return
      rk.group.visible = true
      const D = 3.0
      if (t < D) {
        rk.lift = 60 * (1 - t / D) * (1 - t / D)
        setLift(rk.lift)
        flicker(Math.min(1, 0.4 + (1 - t / D)))
        emitAcc += dt * 16 * k
        while (emitAcc >= 1) { emitAcc -= 1; if (rk.lift < 24) puff(false) }
      } else {
        rk.lift = 0; setLift(0)
        if (!burst) { burst = true; for (let i = 0; i < 14; i++) puff(true); rk.model.flame.visible = false }
        if (t > D + 0.8) { state = 'walk'; root.visible = true; camK = 3; camBlend = 1.2; amt = 0 }
      }
    } else if (state === 'depart') {
      const t = ct * k, lt = Math.max(0, t - 0.7)
      flicker(Math.min(1, t / 0.7))
      rk.lift = 0.5 * 15 * lt * lt
      setLift(rk.lift)
      emitAcc += dt * (rk.lift < 6 ? 40 : 14) * k
      while (emitAcc >= 1) { emitAcc -= 1; puff(rk.lift < 6) }
      if (t > 1.6) white.level(Math.min(1, (t - 1.6) / 0.9))
      if (t >= 2.6 && !departing) { departing = true; flyHome() }
    }
    env.smoke.update(dt)
  }
  async function flyHome() {
    const ret = (G.rocket && G.rocket.returnSpot) || { x: G.L.LAUNCH_PAD.x + 1.2, z: G.L.LAUNCH_PAD.z + 6.4, h: Math.PI }
    white.level(1)
    const ok = await G.switchScene('island', { x: ret.x, z: ret.z, h: ret.h, mode: 'walk' })
    if (ok) { await white.fadeTo(0, 600); return }
    state = 'walk'; root.visible = true; rocketIdle(); white.fadeTo(0, 300)
  }

  // ---------------------------------------------------------------- camera
  const camSm = new V(), lookSm = new V(), upSm = new V(), want = new V(), lookW = new V()
  let camSnap = true, camK = 9, camBlend = 0, zoom = 1
  addEventListener('wheel', e => {
    if (G.player.scene !== 'planet' || (G.ui && G.ui.modalOpen)) return
    zoom = Math.min(1.8, Math.max(0.6, zoom * (e.deltaY > 0 ? 1.08 : 0.93)))
  }, { passive: true })

  // Pull the camera in when a building (a tall collider) stands between it and the walker's head.
  function clip(from, to) {
    const cs = env.cols
    for (let i = 1; i <= 10; i++) {
      const t = i / 10
      const sx = from.x + (to.x - from.x) * t, sy = from.y + (to.y - from.y) * t, sz = from.z + (to.z - from.z) * t
      for (let j = 0; j < cs.length; j++) {
        const c = cs[j]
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
  const head = new V()

  function camera(cam, dt) {
    if (state === 'landing' || state === 'depart') {
      // stand a little ahead of the spawn point, looking back at the rocket
      tmp.copy(env.S0).multiplyScalar(R + heightOf(env.S0.x, env.S0.y, env.S0.z))
      T.copy(env.F0)
      want.copy(tmp).addScaledVector(env.S0, 3.0).addScaledVector(T, 9.5)
      lookW.copy(rk.group.position).addScaledVector(rk.p, 3.0)
      if (state === 'landing' && ct < 0) lookW.copy(tmp).addScaledVector(rk.p, 6)
      upSm.lerp(env.S0, 0.2)
      camK = 5
    } else {
      want.copy(W).addScaledVector(P, CAM_H * zoom).addScaledVector(F, -CAM_D * zoom)
      head.copy(W).addScaledVector(P, 1.6)
      clip(head, want)
      lookW.copy(W).addScaledVector(P, LOOK_Y).addScaledVector(F, LOOK_AHEAD)
      upSm.lerp(P, camSnap ? 1 : Math.min(1, dt * 6))
      if (camBlend > 0) { camBlend -= dt; if (camBlend <= 0) camK = 9 }
    }
    const k = camSnap ? 1 : 1 - Math.exp(-camK * dt)
    camSm.lerp(want, k)
    lookSm.lerp(lookW, k)
    if (camSnap) upSm.copy(state === 'walk' ? P : env.S0)
    upSm.normalize()
    cam.position.copy(camSm)
    cam.up.copy(upSm)
    cam.lookAt(lookSm)
    camSnap = false
  }

  // ---------------------------------------------------------------- the mode
  const ctrl = {
    camera: { kind: 'custom', update: camera },
    frame,
    enter(o) {
      o = o || {}
      G.ui.setHud({ mode: 'planet-walk', hint: 'WASD / arrows move · Shift run · E use · M map', exit: false, boost: false, updown: false })
      G.save.flag('onPlanet', 1)
      shown = null
      saveT = flushT = 0
      zoom = 1
      camK = 9; camBlend = 0
      if (o.landing) { place(env.S0, env.F0, 0); beginLanding() } else {
        if (!(o.resume && restore())) place(env.S0, env.F0, 0)
        rocketIdle()
        root.visible = true
        state = 'walk'
      }
      camSnap = true
      try { if (G.waypoints) G.waypoints.unlock('planet') } catch (e) { /* ignore */ }
    },
    exit() {
      state = 'idle'
      root.visible = false
      G.ui.clearPrompt()
      shown = null
      env.smoke.clear()
    },
    update(dt) {
      if (state === 'idle') return
      if (state !== 'walk') { cinematic(dt); if (state !== 'walk') { prompts(false); syncRoot(dt); return } }
      const inp = G.input
      const ix = inp.move.x, iy = inp.move.y
      const mag = Math.min(1, Math.hypot(ix, iy))
      const sp = mag * (inp.boost ? RUN : WALK)
      const l = Math.hypot(ix, iy)
      const tx = l > 1e-4 ? ix / l : 0, ty = l > 1e-4 ? iy / l : 0
      const k = 1 - Math.exp(-12 * dt)
      vr += (tx * sp - vr) * k
      vf += (ty * sp - vf) * k
      let moved = 0
      if (mag > 0.05) {
        const a = Math.atan2(ix, iy)
        const d = ((a - hAng + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
        hAng += d * (1 - Math.exp(-14 * dt))
      }
      const speed = Math.hypot(vf, vr)
      if (speed > 0.02) {
        T.set(F.x * vf + Rt.x * vr, F.y * vf + Rt.y * vr, F.z * vf + Rt.z * vr).divideScalar(speed)
        const theta = (speed * dt) / rp
        let ok = false
        for (let i = 0; i < SLIDE.length && !ok; i++) {
          if (i === 0) ok = tryMove(T.x, T.y, T.z, theta)
          else {
            tmp.copy(T).applyAxisAngle(P, SLIDE[i])
            ok = tryMove(tmp.x, tmp.y, tmp.z, theta * Math.max(0.35, Math.cos(SLIDE[i])))
          }
        }
        if (ok) { moved = Math.acos(Math.min(1, P.dot(C))) * R; commit() } else { vf = vr = 0 }
      } else {
        // standing still: still get pushed out of anything that grew around us, and off water
        pos.copy(P).multiplyScalar(rp)
        pushOut(pos)
        C.copy(pos).normalize()
        if (C.distanceToSquared(P) > 1e-10 && walkable(C.x, C.y, C.z)) commit()
        else if (!walkable(P.x, P.y, P.z)) rescue()
      }
      Rt.crossVectors(F, P).normalize()
      syncRoot(dt)
      const sEff = moved / Math.max(dt, 1e-4)
      phase += sEff * dt * 1.7
      amt += ((Math.min(1, sEff / 5)) - amt) * (1 - Math.exp(-10 * dt))
      ch.pose(phase, amt)
      prompts(true)
      saveT += dt; flushT += dt
      if (saveT > 0.5) { saveT = 0; savePos(false) }
      if (flushT > 4) { flushT = 0; savePos(true) }
    },
  }
  G.modes.register('planet-walk', ctrl)

  return { ctrl, frame, clip, savePos, beginDepart, get state() { return state }, character: ch, rocketIdle }
}
