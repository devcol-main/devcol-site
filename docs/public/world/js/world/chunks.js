// A small pool of flying chunks (crate splinters, crash debris, dust). Round-robin: the oldest chunk is recycled when the
// pool is full. One shared box geometry, one material per slot so each burst can pick its own colours. No per-frame allocation.
import * as THREE from '../../vendor/three.module.min.js'

const GRAV = 20
const geo = new THREE.BoxGeometry(1, 1, 1)

export function makeChunks(G, count) {
  const pool = []
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true }))
    m.visible = false; m.castShadow = true
    G.scenes.island.add(m)
    pool.push({ m, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, life: 0, max: 1, size: 1, bounces: 0 })
  }
  let next = 0, active = 0

  // burst(x, y, z, n, { colors: ['#hex'], speed, up, size, life, bx, bz (velocity bias), spread })
  function burst(x, y, z, n, o) {
    o = o || {}
    const cols = o.colors || ['#d9a05b'], sp = o.speed === undefined ? 4 : o.speed, up = o.up === undefined ? 5 : o.up
    const sz = o.size || 0.2, life = o.life || 2.4, bx = o.bx || 0, bz = o.bz || 0, spread = o.spread || 0.4
    for (let i = 0; i < n; i++) {
      const c = pool[next]; next = (next + 1) % pool.length
      if (c.life <= 0) active++
      const a = Math.random() * Math.PI * 2, s = sp * (0.4 + Math.random() * 0.8)
      c.x = x + (Math.random() - 0.5) * spread; c.y = y + Math.random() * spread; c.z = z + (Math.random() - 0.5) * spread
      c.vx = Math.cos(a) * s + bx; c.vz = Math.sin(a) * s + bz; c.vy = up * (0.5 + Math.random() * 0.7)
      c.sx = (Math.random() - 0.5) * 14; c.sy = (Math.random() - 0.5) * 14; c.sz = (Math.random() - 0.5) * 14
      c.size = sz * (0.6 + Math.random() * 0.9); c.life = c.max = life * (0.7 + Math.random() * 0.5); c.bounces = 0
      c.m.material.color.set(cols[(Math.random() * cols.length) | 0])
      c.m.position.set(c.x, c.y, c.z)
      c.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      c.m.scale.set(c.size, c.size * (0.5 + Math.random() * 0.8), c.size * (0.6 + Math.random() * 0.8))
      c.m.visible = true
    }
  }

  function update(dt) {
    if (!active) return
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i]
      if (c.life <= 0) continue
      c.life -= dt
      if (c.life <= 0) { c.m.visible = false; active--; continue }
      c.vy -= GRAV * dt
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt
      const g = Math.max(G.heightAt(c.x, c.z), G.waterAt(c.x, c.z)) + c.size * 0.3
      if (c.y < g) {
        c.y = g
        if (c.bounces < 2 && c.vy < -2) { c.vy *= -0.35; c.bounces++ } else c.vy = 0
        const f = Math.exp(-6 * dt); c.vx *= f; c.vz *= f; c.sx *= f; c.sy *= f; c.sz *= f
      }
      const m = c.m
      m.position.set(c.x, c.y, c.z)
      m.rotation.x += c.sx * dt; m.rotation.y += c.sy * dt; m.rotation.z += c.sz * dt
      if (c.life < 0.6) { const k = Math.max(0.01, c.life / 0.6); m.scale.setScalar(c.size * k) }
    }
  }
  G.addUpdater(update)
  return { burst }
}
