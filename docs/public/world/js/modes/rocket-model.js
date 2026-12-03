// Rocket, launch gantry and fuel gauge models. Local frame: +y up, base at y = 0, nose toward +y, front (+z) faces the visitor.
import * as THREE from '../../vendor/three.module.min.js'
import * as K from '../engine/kit.js'

export const ROCKET_HEIGHT = 12.6 // metres at scale 1 (a house is about 7)

export function buildRocket() {
  const g = K.grp(null, 0, 0, 0)
  const body = '#fff6e6', red = '#e2574c', dark = '#46587a'
  K.add(g, K.cyl(0.85, 1.15, 0.9, 12), dark, 0, 1.0, 0)
  K.add(g, K.cyl(1.7, 1.75, 6.4, 16), body, 0, 4.7, 0)
  K.add(g, K.cyl(1.77, 1.77, 0.5, 16), red, 0, 2.7, 0)
  K.add(g, K.cyl(1.77, 1.77, 0.34, 16), '#5aa9e6', 0, 7.2, 0)
  K.add(g, K.cone(1.7, 3.6, 16), red, 0, 9.7, 0)
  K.add(g, K.cyl(0.05, 0.05, 1.1, 5), dark, 0, 11.95, 0)
  K.add(g, K.ico(0.2), K.glow('#ff8a7a', 1), 0, 12.5, 0).castShadow = false
  // portholes on the front and sides
  for (const [y, r, a] of [[5.9, 0.62, 0], [4.1, 0.42, 0], [5.9, 0.42, 1.15], [5.9, 0.42, -1.15]]) {
    const pg = K.grp(g, Math.sin(a) * 1.7, y, Math.cos(a) * 1.7, a)
    K.add(pg, K.cyl(r + 0.14, r + 0.14, 0.22, 14), dark, 0, 0, 0).rotation.x = Math.PI / 2
    K.add(pg, K.cyl(r, r, 0.26, 14), K.mat('#8fd3ff', { em: '#6fc4f5', ei: 0.35, rough: 0.2 }), 0, 0, 0.02).rotation.x = Math.PI / 2
  }
  // fins and legs, offset from each other
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6
    const lg = K.grp(g, Math.sin(a) * 1.7, 0, Math.cos(a) * 1.7, a)
    K.add(lg, K.cyl(0.1, 0.14, 3.36, 6), dark, 0, 1.35, 1.2).rotation.x = -0.73
    K.add(lg, K.cyl(0.42, 0.5, 0.14, 8), dark, 0, 0.07, 2.35)
    const b = a + Math.PI / 3
    const fg = K.grp(g, Math.sin(b) * 1.7, 0, Math.cos(b) * 1.7, b)
    K.add(fg, K.box(0.22, 2.8, 2.0), red, 0, 2.4, 0.8).rotation.x = -0.3
  }
  // flame, hidden until the launch code shows it
  const flame = K.grp(g, 0, 0.55, 0)
  const outer = K.add(flame, K.cone(0.95, 3.6, 10), K.mat('#ffb347', { em: '#ff9a2e', ei: 1.4 }), 0, -1.7, 0)
  outer.rotation.x = Math.PI; outer.castShadow = false
  const inner = K.add(flame, K.cone(0.5, 2.4, 8), K.mat('#fff1a8', { em: '#fff1a8', ei: 1.6 }), 0, -1.1, 0)
  inner.rotation.x = Math.PI; inner.castShadow = false
  flame.visible = false
  return { group: g, flame }
}

// Launch tower with a swing arm reaching +x. Stands at local origin; the rocket sits ~5 m to its +x side.
export function buildGantry() {
  const g = K.grp(null, 0, 0, 0)
  const steel = '#cfd3de', dark = '#46587a', red = '#e2574c'
  const H = 15.5, W = 1.0
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(g, K.box(0.26, H, 0.26), steel, sx * W, H / 2, sz * W)
  for (let y = 1.4; y < H; y += 2.5) {
    K.add(g, K.box(W * 2 + 0.26, 0.18, 0.18), dark, 0, y, W)
    K.add(g, K.box(W * 2 + 0.26, 0.18, 0.18), dark, 0, y, -W)
    K.add(g, K.box(0.18, 0.18, W * 2 + 0.26), dark, W, y, 0)
    K.add(g, K.box(0.18, 0.18, W * 2 + 0.26), dark, -W, y, 0)
    const d = K.add(g, K.box(0.12, 2.9, 0.12), steel, 0, y + 1.2, W)
    d.rotation.z = 0.68
  }
  K.add(g, K.box(2.9, 0.4, 2.9), dark, 0, 0.2, 0)
  K.add(g, K.box(2.4, 0.3, 2.4), red, 0, H + 0.1, 0)
  K.add(g, K.cyl(0.05, 0.05, 1.4, 5), dark, 0, H + 1, 0)
  K.add(g, K.ico(0.25), K.glow('#ff8a7a', 1), 0, H + 1.8, 0).castShadow = false
  const arm = K.add(g, K.box(3.6, 0.36, 0.7), red, 2.6, 9, 0)
  arm.castShadow = true
  K.add(g, K.box(0.5, 0.9, 1.1), dark, 4.35, 9, 0)
  return g
}

// Free-standing fuel gauge: three canister slots, lit as cells are collected. setFuel(n) lights the first n.
export function buildGauge() {
  const g = K.grp(null, 0, 0, 0)
  K.add(g, K.cyl(0.1, 0.13, 1.5, 6), '#46587a', 0, 0.75, 0)
  K.add(g, K.box(2.9, 1.35, 0.22), '#2f3a52', 0, 2.0, 0)
  K.add(g, K.box(2.9, 0.26, 0.26), '#e2574c', 0, 2.78, 0.02)
  const on = K.mat('#7ff3d6', { em: '#5ff5d2', ei: 1.1 }), off = K.mat('#55607a', { em: '#2b3448', ei: 0.2 })
  const cells = []
  for (let i = 0; i < 3; i++) {
    const c = K.add(g, K.cyl(0.26, 0.26, 0.82, 10), off, (i - 1) * 0.88, 1.95, 0.2)
    c.castShadow = false
    cells.push(c)
  }
  return { group: g, setFuel(n) { for (let i = 0; i < 3; i++) cells[i].material = i < n ? on : off } }
}

// Fuel canister pickup: a glowing cylinder with caps. Local origin at its centre.
export function buildCanister() {
  const g = K.grp(null, 0, 0, 0)
  const c = K.add(g, K.cyl(0.42, 0.42, 1.1, 10), K.mat('#7ff3d6', { em: '#5ff5d2', ei: 1.0 }), 0, 0, 0)
  c.castShadow = false
  K.add(g, K.cyl(0.5, 0.5, 0.16, 10), '#46587a', 0, 0.62, 0)
  K.add(g, K.cyl(0.5, 0.5, 0.16, 10), '#46587a', 0, -0.62, 0)
  K.add(g, K.cyl(0.46, 0.46, 0.1, 10), '#ffd166', 0, 0.22, 0)
  K.add(g, K.cyl(0.46, 0.46, 0.1, 10), '#ffd166', 0, -0.22, 0)
  K.add(g, K.ico(0.2), K.glow('#ffffff', 1.2), 0, 0.88, 0).castShadow = false
  return g
}
