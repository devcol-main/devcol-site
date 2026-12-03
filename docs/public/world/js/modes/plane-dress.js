// Scenery that belongs to flying: airstrip dressing, painted landing circles, light beacons, the cloud layer, ring gates.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'

// ---- Airstrip: edge lights, an animated windsock, the plane's parking marking ----
export function dressAirstrip(G, scene) {
  const K = G.kit, A = L.AIRSTRIP, y0 = G.heightAt(A.x, A.z) + 0.14
  const s = Math.sin(A.h), c = Math.cos(A.h)
  const toWorld = (lx, lz) => ({ x: A.x + lx * c + lz * s, z: A.z - lx * s + lz * c })
  const lights = []
  for (let lz = -A.len / 2 + 2; lz <= A.len / 2 - 1.9; lz += 6) {
    ;[-1, 1].forEach(sd => {
      const p = toWorld(sd * (A.width / 2 + 0.7), lz)
      const end = lz < -A.len / 2 + 3 ? 2 : lz > A.len / 2 - 3 ? 1 : 0
      lights.push({ x: p.x, y: y0, z: p.z, s: 1, v: 0, end })
    })
  }
  const lm = K.instancedProp(scene, [
    { geo: K.cyl(0.05, 0.07, 0.35, 5), color: '#46587a', pos: [0, 0.17, 0] },
    { geo: K.ico(0.2), colors: l => (l.end === 2 ? '#ff6a5c' : l.end === 1 ? '#6dffb0' : '#fff0b8'), pos: [0, 0.45, 0] },
  ], lights, { shadow: false })
  lm[1].material = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })

  // windsock beside the parking pad
  const pk = L.AIRSTRIP.parking, py = G.heightAt(pk.x, pk.z)
  const g = K.grp(scene, pk.x + 8.5, py, pk.z + 4)
  K.add(g, K.cyl(0.08, 0.11, 4.2, 6), '#46587a', 0, 2.1, 0)
  K.add(g, K.ico(0.2), K.glow('#ffd166', 0.8), 0, 4.3, 0)
  const piv = K.grp(g, 0, 3.9, 0)
  K.add(piv, K.cone(0.5, 2.0, 8), '#ff7a3c', 0, 0, 1.0).rotation.x = Math.PI / 2
  K.add(piv, K.cyl(0.5, 0.5, 0.35, 8), '#ffffff', 0, 0, 0.9).rotation.x = Math.PI / 2

  // parking marking: corner brackets around the plane's footprint (nose toward the runway heading), wheel chocks
  const ph = Math.PI // parked heading, parallel to the runway
  const mark = K.grp(scene, pk.x, py + 0.15, pk.z, ph)
  const w = '#fffbe8'
  ;[-1, 1].forEach(sx => [-1, 1].forEach(sz => {
    const x = sx * 5.2, z = sz * 4.6
    K.add(mark, K.box(1.6, 0.02, 0.22), w, x - sx * 0.7, 0, z).castShadow = false
    K.add(mark, K.box(0.22, 0.02, 1.6), w, x, 0, z - sz * 0.7).castShadow = false
  }))
  ;[-1.05, 1.05].forEach(x => K.add(mark, K.box(0.3, 0.3, 0.7), '#ff7a3c', x, 0.12, 2.0))
  K.add(mark, K.box(0.3, 0.02, 3.2), '#ffd166', 0, 0, -6.3).castShadow = false
  return { update(t) { piv.rotation.y = 0.5 + Math.sin(t * 0.4) * 0.3 + Math.sin(t * 1.4) * 0.07; piv.rotation.x = 0.08 + Math.sin(t * 2.3) * 0.07 } }
}

// ---- Painted landing circle: ring, "H" and a direction arrow along the take-off lane ----
export function paintPad(K, scene, x, y, z, r, h) {
  const g = K.grp(scene, x, y + 0.06, z, h)
  const flat = (geo, col, a, b, d, o) => { const m = K.add(g, geo, col, a, b, d, o); m.castShadow = false; m.material = m.material.clone(); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2; return m }
  flat(K.cyl(r, r, 0.05, 40), '#4a5468', 0, 0, 0)
  flat(K.cyl(r - 0.35, r - 0.35, 0.06, 40), '#ffd166', 0, 0.004, 0)
  flat(K.cyl(r - 0.95, r - 0.95, 0.07, 40), '#4a5468', 0, 0.008, 0)
  const wh = '#fffbe8'
  flat(K.box(0.7, 0.08, r * 0.9), wh, -r * 0.2, 0.012, 0)
  flat(K.box(0.7, 0.08, r * 0.9), wh, r * 0.2, 0.012, 0)
  flat(K.box(r * 0.4 + 0.7, 0.08, 0.7), wh, 0, 0.012, 0)
  const ar = flat(K.cone(1.1, 1.8, 3), '#ffd166', 0, 0.012, r * 0.62)
  ar.rotation.x = Math.PI / 2; ar.scale.z = 0.04
  return g
}

// ---- Light beacon: a tall faint column, fading upward, visible past the fog ----
export function makeBeacon(scene, x, y, z, height, color) {
  const geo = new THREE.CylinderGeometry(1.0, 2.0, height, 18, 1, true)
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 4), c = new THREE.Color(color)
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) / height + 0.5) // 0 bottom .. 1 top
    col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = 0.3 * (1 - t) * (1 - t) + 0.015
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4))
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y + height / 2, z)
  m.renderOrder = 3
  m.frustumCulled = false
  scene.add(m)
  return m
}

// ---- Cloud layer: three drifting altitude bands plus clouds hugging the rest stop. One instanced mesh each. ----
export function buildClouds(G, scene, keepClear) {
  const K = G.kit
  const puffDefs = [[0, 0, 0, 1.6], [1.8, -0.1, 0.3, 1.2], [-1.7, -0.15, -0.2, 1.1], [0.5, 0.5, -0.4, 1.1]]
  const mat = K.mat('#ffffff', { em: '#ffffff', ei: 0.3 })
  const ok = (x, y, z, r) => keepClear.every(k => Math.hypot(x - k.x, y - k.y, z - k.z) > k.r + r)
  function layer(n, seed, yMin, yMax, rMin, rMax, sMin, sMax) {
    const q = K.rng(seed), items = []
    let guard = 0
    for (let i = 0, tries = 0; i < n && tries++ < n * 30;) {
      const a = q() * 6.2832, d = rMin + q() * (rMax - rMin), x = Math.cos(a) * d, z = Math.sin(a) * d, y = yMin + q() * (yMax - yMin), s = sMin + q() * (sMax - sMin)
      if (!ok(x, y, z, s * 3.4)) continue
      const v = q()
      puffDefs.forEach(p => items.push({ x: x + p[0] * s, y: y + p[1] * s, z: z + p[2] * s, ry: 0, s: p[3] * s }))
      i++
    }
    return items
  }
  const mk = (items, parent) => {
    const g = new THREE.Group()
    ;(parent || scene).add(g)
    K.instancedProp(g, [{ geo: K.ico(1, 0), color: '#ffffff', scale: [1, 0.62, 1] }], items, { shadow: false }).forEach(m => { m.material = mat; m.receiveShadow = false })
    return g
  }
  // low band stays off the main island so the view from above and from the walker camera stays clear
  const low = mk(layer(13, 41, 26, 44, 215, 410, 3.5, 6.5))
  const mid = mk(layer(12, 42, 54, 84, 120, 410, 4, 8))
  const high = mk(layer(9, 43, 92, 128, 40, 420, 5, 9))
  // hugging the rest stop: below and around its rim
  const cr = L.SKY_ISLES.find(s => s.id === 'cloud'), sk = L.SKY_ISLES.find(s => s.id === 'sky')
  const hug = []
  const q = K.rng(77)
  ;[[cr, 9], [sk, 6]].forEach(([isl, n]) => {
    if (!isl) return
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + q() * 0.5, d = isl.r * (1.1 + q() * 0.45), s = 2.2 + q() * 1.8, y = isl.y - 6 - q() * 8
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d
      puffDefs.forEach(p => hug.push({ x: x + p[0] * s, y: y + p[1] * s, z: z + p[2] * s, ry: 0, s: p[3] * s }))
    }
  })
  mk(hug)
  return { update(t) { low.position.x = Math.sin(t * 0.021) * 26; mid.position.x = Math.sin(t * 0.016 + 1.3) * 34; mid.position.z = Math.cos(t * 0.011) * 14; high.position.z = Math.sin(t * 0.013 + 2.1) * 30 } }
}

// ---- Ring gates ----
export function buildRingGates(G, scene) {
  const K = G.kit
  const gold = K.glow('#ffb81f', 0.55), done = K.glow('#3fdc92', 0.55)
  const geo = new THREE.TorusGeometry(6, 0.5, 8, 36)
  const rings = L.RINGS.map((r, i) => {
    const m = new THREE.Mesh(geo, gold)
    m.position.set(r.x, r.y, r.z)
    m.rotation.y = r.h
    m.castShadow = false
    const halo = new THREE.Mesh(new THREE.TorusGeometry(6, 0.14, 4, 36), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.5, toneMapped: false, depthWrite: false }))
    halo.scale.setScalar(1.12)
    m.add(halo)
    scene.add(m)
    return { mesh: m, def: r, nx: Math.sin(r.h), nz: Math.cos(r.h), pulse: 0, got: false }
  })
  return {
    rings,
    setDone(i, v) { rings[i].got = v; rings[i].mesh.material = v ? done : gold },
    pulse(i) { rings[i].pulse = 1 },
    update(dt, t) {
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i]
        let s = 1
        if (r.pulse > 0) { r.pulse = Math.max(0, r.pulse - dt * 1.4); s = 1 + Math.sin(r.pulse * Math.PI) * 0.35 }
        r.mesh.scale.setScalar(s)
      }
    },
  }
}
