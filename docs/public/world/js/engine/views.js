// Vehicle camera views, used by camera.js. A vehicle controller opts in with `ctrl.eye`:
//   { obj: Object3D anchor (local +z = the vehicle's forward) at the driver's eyes, parented to the vehicle model,
//     pitchK, rollK: how much of the vehicle's pitch / roll the eye follows (default 1),
//     hide: [Object3D] meshes hidden in first person (the driver figure, propeller blades),
//     top: { dist, ahead, k }  third-person top view: distance from the focus, look-ahead in m, follow rate,
//     fallback(): optional, true while the first/top view cannot be used (train inside the tunnel hill) }
//   ctrl.onView(n) (optional) is called when the view changes, so a custom mode camera can re-snap.
// Views: 1 first person (default), 2 top view (heading-up, fixed), 3 free camera (the mode's own camera, unchanged).
import * as THREE from '../../vendor/three.module.min.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const lerpAngle = (a, b, t) => { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t }
const NAMES = { 1: 'First person view', 2: 'Top view', 3: 'Free camera' }
const FP_YAW = 1.75, FP_PITCH = 1.05, LOOK_PX = 0.0055, IDLE = 1.5
const TOP_EL = 1.13 // ~65 degrees down

export function createViews(G, cam) {
  const v = { current: 0, active: false } // current: 1|2|3 inside a vehicle that has `eye`, else 0; active: 1 or 2 is in use now
  const look = { yaw: 0, pitch: 0, idle: 99 }
  const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3()
  const eul = new THREE.Euler(0, 0, 0, 'YXZ'), qb = new THREE.Quaternion(), qf = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), ql = new THREE.Quaternion()
  const top = { x: 0, y: 0, z: 0, yaw: 0, init: false }
  const lk = new THREE.Vector3()
  let ctrl = null, button = null

  const keyOf = c => 'view_' + c.id
  const saved = c => { const s = G.save.setting(keyOf(c)); return s === 1 || s === 2 || s === 3 ? s : 1 }

  function proj(f, n) {
    if (cam.fov === f && cam.near === n) return
    cam.fov = f; cam.near = n; cam.updateProjectionMatrix()
  }
  function label() {
    if (!button) button = document.getElementById('t-view')
    if (button) button.textContent = G.t('View') + ' ' + v.current
  }
  function setHidden(list, hide) { for (let i = 0; i < list.length; i++) list[i].visible = !hide }

  v.set = (n, quiet) => {
    if (!ctrl || !ctrl.eye || (n !== 1 && n !== 2 && n !== 3) || n === v.current) return
    v.current = n
    G.save.setting(keyOf(ctrl), n)
    top.init = false; look.yaw = look.pitch = 0; look.idle = 99
    G.camRig.resetOrbit(); G.camRig.orbit.idle = 99; G.camRig.snap()
    if (ctrl.onView) ctrl.onView(n)
    label()
    if (!quiet) G.ui.toast(NAMES[n])
  }
  v.cycle = () => v.set(v.current % 3 + 1)

  // Called every frame by the camera rig before it positions the camera. Returns true when it placed the camera.
  v.update = (c, dt) => {
    if (c !== ctrl) { // mode changed
      ctrl = c // (a mode puts back what it hid in its own exit(): the driver figure stays hidden, the plane's propeller is shown again)
      look.yaw = look.pitch = 0; look.idle = 99; top.init = false
      v.current = c && c.eye ? saved(c) : 0
      if (v.current) { G.camRig.resetOrbit(); label() }
    }
    const e = ctrl && ctrl.eye
    if (!e) { v.active = false; if (!(ctrl && ctrl.id === 'crash')) proj(42, 0.4); return false }
    const inp = G.input
    if (inp.view) v.set(inp.view)
    if (inp.viewCycle) v.cycle()
    const n = v.current
    if (e.hide) setHidden(e.hide, n === 1)
    if (n === 3 || (e.fallback && e.fallback(n))) { v.active = false; proj(42, 0.4); return false }
    v.active = true
    const port = cam.aspect < 1
    const p = G.player
    if (n === 1) {
      proj(port ? 78 : 66, 0.06)
      const lo = inp.look
      if (lo.x || lo.y) { look.yaw = clamp(look.yaw - lo.x * LOOK_PX, -FP_YAW, FP_YAW); look.pitch = clamp(look.pitch - lo.y * LOOK_PX, -FP_PITCH, FP_PITCH); look.idle = 0 } else if (!lo.active) look.idle += dt
      if (look.idle > IDLE) { const k = 1 - Math.exp(-3 * dt); look.yaw -= look.yaw * k; look.pitch -= look.pitch * k }
      e.obj.updateWorldMatrix(true, false)
      e.obj.matrixWorld.decompose(pos, q, sc)
      eul.setFromQuaternion(q)
      eul.x *= e.pitchK === undefined ? 1 : e.pitchK
      eul.z *= e.rollK === undefined ? 1 : e.rollK
      qb.setFromEuler(eul).multiply(qf)
      ql.setFromEuler(eul.set(look.pitch, look.yaw, 0))
      cam.quaternion.copy(qb).multiply(ql)
      cam.position.copy(pos)
      return true
    }
    // top view: high above and behind, heading-up, no user orbit
    proj(port ? 56 : 46, 0.4)
    const t = e.top || { dist: 30, ahead: 0, k: 9 }
    if (!top.init) { top.x = p.x; top.y = p.y; top.z = p.z; top.yaw = p.h; top.init = true }
    const k = 1 - Math.exp(-(t.k || 9) * dt)
    top.x += (p.x - top.x) * k; top.y += (p.y - top.y) * k; top.z += (p.z - top.z) * k
    top.yaw = lerpAngle(top.yaw, p.h, 1 - Math.exp(-3 * dt))
    const d = t.dist * (port ? 1.35 : 1), sx = Math.sin(top.yaw), sz = Math.cos(top.yaw), ce = Math.cos(TOP_EL), se = Math.sin(TOP_EL)
    cam.position.set(top.x - sx * d * ce, top.y + 1 + d * se, top.z - sz * d * ce)
    if (p.scene === 'island') { const g = Math.max(G.groundAt(cam.position.x, cam.position.z, p.y), 0) + 0.9; if (cam.position.y < g) cam.position.y = g }
    lk.set(top.x + sx * (t.ahead || 0), top.y + 1, top.z + sz * (t.ahead || 0))
    cam.lookAt(lk)
    return true
  }
  return v
}
