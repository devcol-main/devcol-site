// Another scene can lend its own ground: G.place = { scene, heightAt, waterAt, groundAt, colliders, slide?(x, z) -> [x, z], camera? }
// (js/home sets it while the visitor is on the personal island or in the house; null on the main island).
// On-foot controller: screen-relative movement, slides along G.colliders, stays out of deep water, follows with a fixed-yaw camera.
import * as THREE from '../../vendor/three.module.min.js'

const WALK = 6.2, RUN = 10, ANKLE = 0.25, BODY_R = 0.45
const JUMP_V = 7.2, GRAVITY = 22 // about a 1.2 m hop, 0.65 s in the air

export function install(G) {
  const K = G.kit, p = G.player
  const ch = K.character({ player: true })
  const root = ch.group
  root.scale.setScalar(K.CHAR_SCALE)
  root.visible = false
  G.scenes.island.add(root)
  let vx = 0, vz = 0, phase = 0, amt = 0
  // The hop is drawn as an offset above the feet; G.player.y stays on the ground so rings, platforms and the camera
  // keep working unchanged.
  let jy = 0, vy = 0

  const at = () => G.place || G
  const blocked = (x, z) => at().heightAt(x, z) < at().waterAt(x, z) - ANKLE
  const onPlatform = () => !G.place && p.y > 6

  function slide(x, z) {
    for (let pass = 0; pass < 2; pass++) {
      const cs = at().colliders
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i], dx = x - c.x, dz = z - c.z, m = c.r + BODY_R
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue
        const d2 = dx * dx + dz * dz
        if (d2 < m * m) {
          const d = Math.sqrt(d2) || 1e-4
          x = c.x + (dx / d) * m; z = c.z + (dz / d) * m
        }
      }
    }
    return G.place && G.place.slide ? G.place.slide(x, z) : [x, z]
  }
  const out = [0, 0]
  function clampPlatform(x, z) {
    const pf = G.world.platformFor && G.world.platformFor(p.y)
    if (!pf) return
    const dx = x - pf.x, dz = z - pf.z, d = Math.hypot(dx, dz), lim = pf.r - 0.9
    if (d > lim) { x = pf.x + (dx / d) * lim; z = pf.z + (dz / d) * lim }
    out[0] = x; out[1] = z
  }

  // Nearest standing spot to (x, z): not in water, not inside a collider.
  function findFree(x, z) {
    if (onPlatform()) return [x, z]
    const ok = (a, b) => !blocked(a, b) && at().colliders.every(c => Math.hypot(a - c.x, b - c.z) > c.r + BODY_R)
    if (ok(x, z)) return [x, z]
    for (let r = 1; r <= 14; r += 1) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r
      if (ok(nx, nz)) return [nx, nz]
    }
    return [x, z]
  }

  function place(x, z, h, y) {
    if (y !== undefined) p.y = y
    else if (p.y > 6 && !G.world.platformFor(p.y)) p.y = 0
    if (y === undefined && p.y <= 6) { const f = findFree(x, z); x = f[0]; z = f[1] }
    p.x = x; p.z = z
    if (h !== undefined) p.h = h
    p.y = at().groundAt(x, z, p.y)
    vx = vz = 0; jy = vy = 0
    root.position.set(p.x, p.y, p.z)
    root.rotation.y = p.h
  }

  const CAM = { kind: 'follow', yaw: 0, pitch: 0.6, dist: 18, lookY: 2.4 }
  const ctrl = {
    get camera() { return (G.place && G.place.camera) || CAM },
    enter(o) {
      const home = G.place ? G.place.scene : G.scenes.island
      if (root.parent !== home) home.add(root)
      root.visible = true
      if (o && o.x !== undefined) place(o.x, o.z, o.h, o.y)
      else place(p.x, p.z, p.h)
      G.ui.setHud({ mode: 'walk', hint: G.has('car') && !G.place ? 'WASD / arrows move · Shift sprint · Space jump · E use · C call car · M map' : 'WASD / arrows move · Shift sprint · Space jump · E use · M map', exit: false, boost: 'Sprint', jump: 'Jump', updown: false })
    },
    exit() { root.visible = false },
    update(dt) {
      const inp = G.input, cy = G.camRig.viewYaw()
      const ix = inp.move.x, iy = inp.move.y
      const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy)
      let dx = fx * iy + rx * ix, dz = fz * iy + rz * ix
      const mag = Math.min(1, Math.hypot(ix, iy))
      const l = Math.hypot(dx, dz)
      if (l > 1e-4) { dx /= l; dz /= l }
      const sp = mag * (WALK + (RUN - WALK) * inp.sprint)
      const k = 1 - Math.exp(-12 * dt)
      vx += (dx * sp - vx) * k; vz += (dz * sp - vz) * k
      const speed = Math.hypot(vx, vz)
      if (mag > 0.05) {
        const a = Math.atan2(dx, dz)
        let d = ((a - p.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
        p.h += d * (1 - Math.exp(-14 * dt))
      }
      if (speed > 0.02) {
        let nx = p.x + vx * dt, nz = p.z + vz * dt
        if (!onPlatform() && blocked(nx, nz)) {
          if (!blocked(nx, p.z)) nz = p.z
          else if (!blocked(p.x, nz)) nx = p.x
          else { nx = p.x; nz = p.z; vx = vz = 0 }
        }
        if (!onPlatform()) {
          const s = slide(nx, nz)
          if (blocked(s[0], s[1])) { s[0] = p.x; s[1] = p.z }
          nx = s[0]; nz = s[1]
        } else { clampPlatform(nx, nz); nx = out[0]; nz = out[1] }
        p.x = nx; p.z = nz
      }
      p.y += (at().groundAt(p.x, p.z, p.y) - p.y) * (1 - Math.exp(-20 * dt))
      if (inp.jump && jy === 0) { vy = JUMP_V; G.emit('jump') }
      if (vy !== 0 || jy > 0) {
        vy -= GRAVITY * dt; jy += vy * dt
        if (jy <= 0) { jy = 0; vy = 0; G.emit('land') }
      }
      const air = jy > 0
      if (!air) phase += speed * dt * 1.7
      amt += ((air ? 0.35 : Math.min(1, speed / 5)) - amt) * (1 - Math.exp(-10 * dt))
      ch.pose(phase, amt)
      root.position.set(p.x, p.y + jy, p.z)
      root.rotation.y = p.h
    },
  }
  G.modes.register('walk', ctrl)
  G.walker = { group: root, place, character: ch }
}
