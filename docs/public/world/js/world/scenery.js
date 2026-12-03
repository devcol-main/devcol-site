// Scattered scenery: trees, pines, palms, rocks, flowers (all instanced) and houses. Everything avoids roads,
// plaza, lake, rail strip, entrances and buildings through terrain.clearance().
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'
import * as K from '../engine/kit.js'

const GREEN_TREE = ['#3fb558', '#2c9c58', '#62cc5c', '#35a868']
const FLOWER = ['#ff8a7a', '#ffd166', '#ffffff', '#c59bff']

export function buildScenery(G, scene, T) {
  const BW = L.BEACH_WIDTH
  const SC = K.WORLD_SCALE, NS = K.NATURE_SCALE
  const inland = (x, z) => T.landSdf(x, z) < -(BW + 2)
  const scatterOk = (x, z, m) => inland(x, z) && T.clearance(x, z, true) > (m || 0)

  // Uniform random point in an ellipse region, rejection-tested by `ok`.
  function scatter(n, seed, region, ok) {
    const r = K.rng(seed), out = []
    let guard = 0
    while (out.length < n && guard++ < n * 60) {
      const a = r() * 6.2832, d = Math.sqrt(r()), x = region.x + Math.cos(a) * d * region.rx, z = region.z + Math.sin(a) * d * region.rz
      const v = r(), v2 = r()
      if (ok(x, z)) out.push({ x, y: G.heightAt(x, z), z, ry: v * 6.28, s: 0.8 + v2 * 0.7, v })
    }
    return out
  }
  const main = L.LAND[0]
  const regionOf = e => ({ x: e.x, z: e.z, rx: e.rx, rz: e.rz })
  const taken = [] // houses and other big things, so scatter keeps its distance

  // ---- trees ----
  const trees = []
  trees.push(...scatter(130, 11, regionOf(main), (x, z) => scatterOk(x, z, 2.5)))
  const cr = K.rng(21)
  for (let k = 0; k < 11; k++) {
    const c = { x: main.x + (cr() - 0.5) * 2 * main.rx * 0.8, z: main.z + (cr() - 0.5) * 2 * main.rz * 0.8 }
    if (!scatterOk(c.x, c.z, 6)) continue
    trees.push(...scatter(16, 30 + k, { x: c.x, z: c.z, rx: 11, rz: 11 }, (x, z) => scatterOk(x, z, 2.5)))
  }
  L.LAND.slice(1).forEach((e, i) => trees.push(...scatter(Math.round(e.rx * e.rz / 170), 40 + i, regionOf(e), (x, z) => scatterOk(x, z, 3))))
  trees.forEach(t => { t.s *= NS; G.addCollider(t.x, t.z, 0.5 * t.s) })
  K.instancedProp(scene, [
    { geo: K.cyl(0.16, 0.24, 1.3, 6), color: '#9a6a45', pos: [0, 0.65, 0] },
    { geo: K.ico(1.15), colors: t => GREEN_TREE[(t.v * 4) | 0], pos: [0, 2.1, 0] },
    { geo: K.ico(0.75), colors: t => GREEN_TREE[((t.v * 9) | 0) % 4], pos: [0.75, 1.6, 0.3], when: t => t.v > 0.35 },
    { geo: K.ico(0.6), colors: t => GREEN_TREE[((t.v * 13) | 0) % 4], pos: [-0.6, 2.6, -0.3], when: t => t.v > 0.7 },
  ], trees)

  // ---- pines: the woods plus a few strays ----
  const W = L.PINE_WOODS
  const pines = scatter(170, 7, { x: W.x, z: W.z, rx: W.r, rz: W.r }, (x, z) => scatterOk(x, z, 1.8))
  pines.push(...scatter(30, 8, regionOf(main), (x, z) => scatterOk(x, z, 4)))
  pines.forEach(t => { t.s = (0.85 + (t.s - 0.8) * 0.6) * NS * 1.1; G.addCollider(t.x, t.z, 0.45 * t.s) })
  K.instancedProp(scene, [
    { geo: K.cyl(0.14, 0.2, 1, 6), color: '#8a5a3c', pos: [0, 0.5, 0] },
    { geo: K.cone(1.2, 1.7, 7), color: '#3a9d6b', vary: 0.12, pos: [0, 1.7, 0] },
    { geo: K.cone(0.92, 1.5, 7), color: '#43ab74', vary: 0.12, pos: [0, 2.6, 0] },
    { geo: K.cone(0.6, 1.2, 7), color: '#52ba80', vary: 0.12, pos: [0, 3.4, 0] },
  ], pines)

  // ---- palms along beaches ----
  const palms = []
  L.LAND.forEach((e, i) => {
    palms.push(...scatter(Math.round((e.rx + e.rz) / 6), 60 + i, regionOf(e), (x, z) => {
      const s = T.landSdf(x, z)
      return s < -3.4 && s > -6.4 && T.clearance(x, z, true) > 1.5
    }))
  })
  palms.forEach(t => { t.s = (0.7 + t.s * 0.4) * NS; G.addCollider(t.x, t.z, 0.4 * t.s) })
  const palmParts = []
  let px = 0, py = 0
  for (let i = 0; i < 5; i++) { palmParts.push({ geo: K.cyl(0.16, 0.2, 0.8, 6), color: '#b98a5a', pos: [px, py + 0.4, 0], rot: [0, 0, -i * 0.07] }); px += i * 0.055; py += 0.76 }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283
    palmParts.push({ geo: K.cone(0.42, 2, 4), color: i % 2 ? '#57c06a' : '#3fae6a', pos: [px + Math.cos(a) * 0.85, py - 0.1, Math.sin(a) * 0.85], rot: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25], scale: [1, 1, 0.45] })
  }
  K.instancedProp(scene, palmParts, palms)

  // ---- rocks ----
  const rocks = scatter(70, 9, regionOf(main), (x, z) => scatterOk(x, z, 1.5))
  L.LAND.slice(1).forEach((e, i) => rocks.push(...scatter(8, 90 + i, regionOf(e), (x, z) => scatterOk(x, z, 2))))
  rocks.push(...scatter(30, 99, regionOf(main), (x, z) => { const s = T.landSdf(x, z); return s < -2.5 && s > -9 && T.clearance(x, z, true) > 1.5 }))
  rocks.forEach(r => { r.s = (0.4 + r.s * 0.4) * NS; r.y += 0.05 * r.s; G.addCollider(r.x, r.z, 0.85 * r.s) })
  K.instancedProp(scene, [{ geo: K.dod(1), color: '#b9bcc6', vary: 0.14, pos: [0, 0.35, 0], scale: [1.15, 0.7, 0.95] }], rocks)

  // ---- houses (few, plain meshes) ----
  const roofs = ['#ff7a5c', '#5aa9e6', '#ffb347', '#3fb5a0', '#9b8cff', '#e2574c']
  const houseSpots = []
  const hr = K.rng(5)
  const zones = [{ x: 0, z: 62, rx: 70, rz: 28, n: 7 }, { x: 0, z: 18, rx: 60, rz: 22, n: 3 }, { x: 95, z: 40, rx: 25, rz: 40, n: 2 }, { x: -95, z: 45, rx: 25, rz: 35, n: 2 }, { x: 255, z: 105, rx: 22, rz: 20, n: 1 }]
  zones.forEach((zn, zi) => {
    scatter(zn.n * 6, 100 + zi, zn, (x, z) => scatterOk(x, z, 6) && houseSpots.every(h => Math.hypot(h.x - x, h.z - z) > 15)).slice(0, zn.n).forEach(p => houseSpots.push(p))
  })
  houseSpots.forEach((p, i) => {
    const face = Math.atan2(L.PLAZA.x - p.x, L.PLAZA.z - p.z)
    const ry = p.z > 30 ? face : Math.round(p.v * 4) * (Math.PI / 2) + (hr() - 0.5) * 0.4
    K.house(scene, p.x, p.y, p.z, ry, SC, roofs[i % roofs.length])
    G.addCollider(p.x, p.z, 3.1)
    taken.push(p)
  })

  // ---- flowers in clumps (instanced); they may sit inside entrance rings ----
  const flowers = []
  const fr = K.rng(17)
  let tries = 0
  while (flowers.length < 750 && tries++ < 400) {
    const a = fr() * 6.2832, d = Math.sqrt(fr()), cx = main.x + Math.cos(a) * d * main.rx * 0.95, cz = main.z + Math.sin(a) * d * main.rz * 0.95
    if (!inland(cx, cz)) continue
    const n = 6 + ((fr() * 8) | 0), tint = fr()
    for (let i = 0; i < n; i++) {
      const aa = fr() * 6.28, dd = fr() * 3.4, x = cx + Math.cos(aa) * dd, z = cz + Math.sin(aa) * dd
      if (!inland(x, z) || T.clearance(x, z, false) < 0.7) continue
      flowers.push({ x, y: G.heightAt(x, z), z, ry: 0, s: NS * (0.8 + fr() * 0.5), v: fr() < 0.6 ? tint : fr() })
    }
  }
  K.instancedProp(scene, [
    { geo: K.cyl(0.03, 0.03, 0.35, 4), color: '#4aa35a', pos: [0, 0.17, 0] },
    { geo: K.ico(0.13), colors: f => FLOWER[(f.v * 4) | 0], pos: [0, 0.4, 0] },
  ], flowers, { shadow: false })

  return { scatterOk, houses: houseSpots }
}
