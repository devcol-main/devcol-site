// Shared camera rig. The active mode controller exposes `camera`:
//   { kind: 'follow', yaw, pitch, dist, lookY }   fixed-yaw follow (yaw = azimuth of the camera around the player)
//   { kind: 'chase', dist, height, lookAhead }    stays behind G.player.h
//   { kind: 'custom', update(cam, dt) }
import * as THREE from '../../vendor/three.module.min.js'
import { createViews } from './views.js'

export function createCamera(G) {
  const cam = new THREE.PerspectiveCamera(42, 1, 0.4, 1800)
  const focus = new THREE.Vector3()
  const want = new THREE.Vector3()
  const look = new THREE.Vector3()
  let chaseYaw = 0
  let snapNext = true
  let zoom = 1
  // User orbit on top of the mode's camera. Follow cameras keep it (the controls are screen-relative, so walking
  // stays intuitive from any angle); chase cameras swing back behind the vehicle once the drag stops.
  const orbit = { yaw: 0, pitch: 0, idle: 99 }
  const LOOK_YAW = 0.006, LOOK_PITCH = 0.004

  addEventListener('wheel', e => {
    if (G.ui && G.ui.modalOpen) return
    zoom = Math.min(2.4, Math.max(0.55, zoom * (e.deltaY > 0 ? 1.08 : 0.93)))
  }, { passive: true })

  const views = createViews(G, cam) // vehicle views 1/2/3 (engine/views.js)

  const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t }

  const rig = {
    cam,
    views,
    snap() { snapNext = true },
    orbit,
    // Azimuth of the follow camera around the player, including the user's orbit. Screen-relative controls use it.
    viewYaw() { if (views.active && G.modes.current && G.modes.current.eye) return G.player.h + Math.PI; const c = G.modes.current && G.modes.current.camera; return (c && c.kind === 'follow' ? c.yaw : 0) + orbit.yaw },
    resetOrbit() { orbit.yaw = 0; orbit.pitch = 0 },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix() },
    update(dt) {
      const p = G.player
      const ctrl = G.modes.current
      const c = (ctrl && ctrl.camera) || { kind: 'follow', yaw: 0, pitch: 0.5, dist: 10, lookY: 1.4 }
      const lk = G.input.look
      if (views.update(ctrl, dt)) { snapNext = false; return }
      if (lk.x || lk.y) { orbit.yaw -= lk.x * LOOK_YAW; orbit.pitch += lk.y * LOOK_PITCH; orbit.idle = 0 } else if (!lk.active) orbit.idle += dt
      if (c.kind === 'custom') { c.update(cam, dt); snapNext = false; return }
      const k = snapNext ? 1 : 1 - Math.exp(-9 * dt)
      focus.x += (p.x - focus.x) * k
      focus.y += (p.y - focus.y) * k
      focus.z += (p.z - focus.z) * k
      if (c.kind === 'chase') {
        chaseYaw = snapNext ? p.h : lerpAngle(chaseYaw, p.h, 1 - Math.exp(-3 * dt))
        if (orbit.idle > 1.5) { const k = 1 - Math.exp(-2.5 * dt); orbit.yaw = lerpAngle(orbit.yaw, 0, k); orbit.pitch += (0 - orbit.pitch) * k }
        orbit.pitch = Math.max(-0.5, Math.min(0.9, orbit.pitch))
        const yaw = chaseYaw + orbit.yaw, ht = c.height * (1 + orbit.pitch * 1.6)
        const sx = Math.sin(yaw), sz = Math.cos(yaw)
        want.set(focus.x - sx * c.dist * zoom, focus.y + Math.max(0.8, ht), focus.z - sz * c.dist * zoom)
        look.set(focus.x + sx * c.lookAhead, focus.y + 1, focus.z + sz * c.lookAhead)
      } else {
        const d = c.dist * zoom * (cam.aspect < 1 ? 1.45 : 1) // portrait phones see too little width otherwise
        // pitch limits: never under the ground plane, never straight down
        orbit.pitch = Math.max(0.12 - c.pitch, Math.min(1.35 - c.pitch, orbit.pitch))
        const pitch = c.pitch + orbit.pitch, yaw = c.yaw + orbit.yaw
        const cp = Math.cos(pitch), sp = Math.sin(pitch)
        want.set(focus.x + Math.sin(yaw) * d * cp, focus.y + c.lookY + sp * d, focus.z + Math.cos(yaw) * d * cp)
        look.set(focus.x, focus.y + c.lookY, focus.z)
      }
      if (G.player.scene === 'island') {
        const g = Math.max(G.groundAt(want.x, want.z, p.y), 0) + 0.9
        if (want.y < g) want.y = g
      }
      cam.position.copy(want)
      cam.lookAt(look)
      snapNext = false
    },
  }
  return rig
}
