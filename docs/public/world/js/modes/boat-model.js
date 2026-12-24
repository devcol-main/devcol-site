// The sailboat mesh (original low-poly design) and its wake pool. Built once; the controller moves `root`.
import * as THREE from '../../vendor/three.module.min.js'

export const BOAT_SCALE = 1.35
export const BOAT_LENGTH = 5.4 // bow to stern, metres, for berth and collision sizing

// Triangle sail in the boat's YZ plane with a slight billow (three faces meeting at a pushed-out centre).
function sailGeo(pts, bulge) {
  const [a, b, c] = pts
  const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3
  const v = [], push = p => v.push(p[0], p[1], p[2])
  ;[[a, b], [b, c], [c, a]].forEach(e => { push(e[0]); push(e[1]); v.push(cx + bulge, cy, cz) })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return g
}

// { helm: false } leaves the visitor's own figure out (js/online draws other players in this boat).
export function createBoat(K, o) {
  const root = new THREE.Group()
  const boat = K.grp(root, 0, 0, 0, 0, BOAT_SCALE)
  const add = (geo, c, x, y, z, o) => K.add(boat, geo, c, x, y, z, o)

  add(K.box(1.5, 0.7, 3.2), '#fff6e6', 0, 0.3, 0)
  const bow = add(K.cone(0.75, 1.5, 4), '#fff6e6', 0, 0.3, 2.3)
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.66)
  add(K.box(1.55, 0.16, 3.25), '#e2574c', 0, 0.05, 0)
  add(K.box(1.2, 0.1, 2.8), '#d9a066', 0, 0.68, 0)
  add(K.box(0.8, 0.5, 1), '#ffd166', 0, 0.95, -0.9)
  add(K.box(0.84, 0.08, 1.06), '#46587a', 0, 1.22, -0.9)
  ;[[-0.41, 0.2], [0.41, 0.2]].forEach(w => add(K.box(0.04, 0.26, 0.4), '#8fd3ff', w[0], 0.98, -0.9 + w[1] - 0.2))
  // bow rail
  ;[-0.55, 0.55].forEach(x => add(K.cyl(0.03, 0.03, 0.4, 5), '#cfd3de', x, 0.9, 0.9))
  add(K.cyl(0.07, 0.09, 5, 6), '#9a6a45', 0, 3.1, 0.3)

  // Rig pivots at the mast so the sails can swing a little with the helm.
  const rig = K.grp(boat, 0, 0, 0.3)
  const sailMat = K.mat('#ffffff', { side: THREE.DoubleSide, em: '#ffffff', ei: 0.28 })
  const jibMat = K.mat('#ffe9c2', { side: THREE.DoubleSide, em: '#ffe9c2', ei: 0.22 })
  const main = new THREE.Mesh(sailGeo([[0.04, 1.1, -0.4], [0.04, 5.4, -0.4], [0.04, 1.1, -2.6]], 0.16), sailMat)
  const jib = new THREE.Mesh(sailGeo([[0.04, 1.0, 0.2], [0.04, 4.6, 0.2], [0.04, 1.0, 2.0]], -0.14), jibMat)
  ;[main, jib].forEach(m => { m.castShadow = true; m.receiveShadow = true; rig.add(m) })
  main.rotation.y = -0.2; jib.rotation.y = -0.1
  const flag = K.add(rig, K.box(0.05, 0.35, 0.6), '#e2574c', 0, 5.45, -0.3)

  // Helmsman, shown only while sailing. Boat units are scaled, so undo most of it.
  let ch = null
  if (!o || o.helm !== false) {
    ch = K.character({ player: true })
    ch.group.scale.setScalar(K.CHAR_SCALE / BOAT_SCALE)
    ch.group.position.set(0.3, 0.73, -1.38)
    ch.group.visible = false
    ch.pose(0, 0)
    boat.add(ch.group)
  }

  // first-person eye: up at the bow, ahead of the mast, so the sails are behind you (the jib is hidden in 1P); +z = forward
  const eye = new THREE.Object3D()
  eye.position.set(0.32, 1.45, 1.05)
  boat.add(eye)

  root.visible = true
  return { root, boat, rig, main, jib, flag, helm: ch && ch.group, eye }
}

// Pool of flat foam discs recycled behind the boat. No allocation after creation.
export function createWake(scene, n) {
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 7)
  const items = []
  for (let i = 0; i < n; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })
    const m = new THREE.Mesh(geo, mat)
    m.visible = false
    m.renderOrder = 3
    scene.add(m)
    items.push({ m, age: 99, vx: 0, vz: 0 })
  }
  let next = 0, acc = 0
  const LIFE = 2.6
  return {
    spawn(x, z, vx, vz, s) {
      const it = items[next]; next = (next + 1) % n
      it.age = 0; it.vx = vx; it.vz = vz
      it.m.position.set(x, 0.2, z)
      it.m.rotation.y = x * 7.3 + z
      it.s = s
      it.m.visible = true
    },
    // Call every frame; returns true when it is time to emit another pair.
    tick(dt, rate) {
      for (let i = 0; i < n; i++) {
        const it = items[i]
        if (!it.m.visible) continue
        it.age += dt
        if (it.age >= LIFE) { it.m.visible = false; continue }
        const k = it.age / LIFE
        it.m.position.x += it.vx * dt; it.m.position.z += it.vz * dt
        it.m.scale.setScalar(it.s * (0.5 + k * 1.3))
        it.m.material.opacity = 0.72 * (1 - k) * (1 - k)
      }
      acc += dt * rate
      if (acc >= 1) { acc = 0; return true }
      return false
    },
    clear() { for (let i = 0; i < n; i++) items[i].m.visible = false },
  }
}
