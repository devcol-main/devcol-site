// Shared camera rig. The active mode controller exposes `camera`:
//   { kind: 'follow', yaw, pitch, dist, lookY }   fixed-yaw follow (yaw = azimuth of the camera around the player)
//   { kind: 'chase', dist, height, lookAhead }    stays behind G.player.h
//   { kind: 'custom', update(cam, dt) }
import * as THREE from '../../vendor/three.module.min.js'

export function createCamera(G) {
  const cam = new THREE.PerspectiveCamera(42, 1, 0.4, 1800)
  const focus = new THREE.Vector3()
  const want = new THREE.Vector3()
  const look = new THREE.Vector3()
  let chaseYaw = 0
  let snapNext = true
  let zoom = 1

  addEventListener('wheel', e => {
    if (G.ui && G.ui.modalOpen) return
    zoom = Math.min(2.4, Math.max(0.55, zoom * (e.deltaY > 0 ? 1.08 : 0.93)))
  }, { passive: true })

  const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t }

  const rig = {
    cam,
    snap() { snapNext = true },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix() },
    update(dt) {
      const p = G.player
      const ctrl = G.modes.current
      const c = (ctrl && ctrl.camera) || { kind: 'follow', yaw: 0, pitch: 0.5, dist: 10, lookY: 1.4 }
      if (c.kind === 'custom') { c.update(cam, dt); snapNext = false; return }
      const k = snapNext ? 1 : 1 - Math.exp(-9 * dt)
      focus.x += (p.x - focus.x) * k
      focus.y += (p.y - focus.y) * k
      focus.z += (p.z - focus.z) * k
      if (c.kind === 'chase') {
        chaseYaw = snapNext ? p.h : lerpAngle(chaseYaw, p.h, 1 - Math.exp(-3 * dt))
        const sx = Math.sin(chaseYaw), sz = Math.cos(chaseYaw)
        want.set(focus.x - sx * c.dist * zoom, focus.y + c.height, focus.z - sz * c.dist * zoom)
        look.set(focus.x + sx * c.lookAhead, focus.y + 1, focus.z + sz * c.lookAhead)
      } else {
        const d = c.dist * zoom * (cam.aspect < 1 ? 1.45 : 1) // portrait phones see too little width otherwise
        const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch)
        want.set(focus.x + Math.sin(c.yaw) * d * cp, focus.y + c.lookY + sp * d, focus.z + Math.cos(c.yaw) * d * cp)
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
