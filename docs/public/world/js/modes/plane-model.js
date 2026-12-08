// The propeller plane: red fuselage, white wings with red tips, in the reference style. Origin = centre of the fuselage,
// +z forward, +x to the pilot's left. Wheels touch the ground at y = -CG.
import * as THREE from '../../vendor/three.module.min.js'

export const SCALE = 1.5 // authored for a 6-unit wingspan; 9 m on screen, a light two-seater
export const CG = 1.08 * SCALE // height of the centre above the ground when parked

export function buildPlane(K) {
  const root = new THREE.Group()
  const b = new THREE.Group()
  b.scale.setScalar(SCALE)
  root.add(b)
  const red = '#e2574c', cream = '#fff6e6', slate = '#46587a'
  K.add(b, K.cyl(0.5, 0.34, 3.2, 8), red, 0, 0, 0).rotation.x = Math.PI / 2
  K.add(b, K.cone(0.5, 0.7, 8), cream, 0, 0, 1.95).rotation.x = Math.PI / 2
  K.add(b, K.cone(0.34, 1.1, 8), red, 0, 0, -2.1).rotation.x = -Math.PI / 2
  K.add(b, K.box(6, 0.13, 1.15), cream, 0, 0.05, 0.45)
  K.add(b, K.box(0.9, 0.14, 1.17), red, -2.6, 0.05, 0.45)
  K.add(b, K.box(0.9, 0.14, 1.17), red, 2.6, 0.05, 0.45)
  K.add(b, K.box(2.2, 0.1, 0.7), cream, 0, 0.1, -1.7)
  K.add(b, K.box(0.1, 0.95, 0.8), red, 0, 0.55, -1.75)
  const canopy = K.add(b, K.ico(0.48), K.mat('#8fd3ff', { rough: 0.2 }), 0, 0.42, 0.35)
  canopy.scale.set(0.9, 0.8, 1.3)
  const topWing = [K.add(b, K.box(0.08, 0.5, 0.08), slate, -1.3, 0.35, 0.45), K.add(b, K.box(0.08, 0.5, 0.08), slate, 1.3, 0.35, 0.45), K.add(b, K.box(5.2, 0.1, 0.9), cream, 0, 0.62, 0.45)] // hidden in first person: it would fill the view
  // landing gear
  ;[-0.7, 0.7].forEach(x => {
    K.add(b, K.box(0.08, 0.6, 0.08), slate, x, -0.5, 0.5)
    K.add(b, K.cyl(0.26, 0.26, 0.16, 10), '#2f3a52', x, -0.82, 0.5).rotation.z = Math.PI / 2
  })
  K.add(b, K.cyl(0.1, 0.1, 0.12, 8), '#2f3a52', 0, -0.62, -1.9).rotation.z = Math.PI / 2
  // propeller: hub + two blades + a faint disc, spinning about z
  const prop = new THREE.Group()
  prop.position.set(0, 0, 2.38)
  b.add(prop)
  K.add(prop, K.cyl(0.12, 0.12, 0.3, 6), slate, 0, 0, -0.08).rotation.x = Math.PI / 2
  K.add(prop, K.box(2.3, 0.16, 0.06), slate, 0, 0, 0.05)
  const disc = K.add(b, K.cyl(1.15, 1.15, 0.02, 20), K.mat('#ffffff', { opacity: 0.2 }), 0, 0, 2.47)
  disc.rotation.x = Math.PI / 2
  disc.castShadow = false
  // first-person eye: pilot's head just behind the upper wing; local +z = forward (in b units, b is scaled by SCALE)
  const eye = new THREE.Object3D()
  eye.position.set(0, 0.8, -0.5)
  b.add(eye)
  return { root, prop, disc, eye, canopy, topWing }
}
