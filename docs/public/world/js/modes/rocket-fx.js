// Effects shared by the launch (island) and the landing / return (planet): a smoke puff pool and a white screen fade.
import * as THREE from '../../vendor/three.module.min.js'
import * as K from '../engine/kit.js'

export const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return false } }

// Fixed pool of puffs; emit() reuses the oldest slot, update() grows then shrinks each one. No allocation per frame.
export function createSmoke(parent, count) {
  count = count || 28
  const geo = K.ico(1, 1)
  const mat = K.mat('#ffffff', { em: '#ffffff', ei: 0.3, flat: false })
  const puffs = []
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat)
    m.visible = false
    m.frustumCulled = false
    parent.add(m)
    puffs.push({ m, age: 0, life: 1, size: 1, vx: 0, vy: 0, vz: 0, alive: false })
  }
  let next = 0
  return {
    emit(x, y, z, vx, vy, vz, life, size) {
      const p = puffs[next]
      next = (next + 1) % count
      p.alive = true; p.age = 0; p.life = life; p.size = size; p.vx = vx; p.vy = vy; p.vz = vz
      p.m.position.set(x, y, z)
      p.m.visible = true
    },
    update(dt) {
      for (let i = 0; i < count; i++) {
        const p = puffs[i]
        if (!p.alive) continue
        p.age += dt
        const u = p.age / p.life
        if (u >= 1) { p.alive = false; p.m.visible = false; continue }
        p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt
        const s = p.size * (u < 0.25 ? 0.3 + 2.8 * u : 1 - (u - 0.25) / 0.75)
        p.m.scale.setScalar(Math.max(0.001, s))
      }
    },
    clear() { for (const p of puffs) { p.alive = false; p.m.visible = false } },
  }
}

// Full-screen white veil above the black fade element. level(v) sets it directly, fadeTo(v, ms) transitions.
let veil = null
function getVeil() {
  if (veil) return veil
  veil = document.createElement('div')
  veil.setAttribute('aria-hidden', 'true')
  veil.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:10;transition:none'
  const ui = document.getElementById('ui')
  if (ui) ui.appendChild(veil)
  return veil
}
export const white = {
  level(v) { const e = getVeil(); e.style.transition = 'none'; e.style.opacity = String(v) },
  fadeTo(v, ms) {
    const e = getVeil()
    const t = reducedMotion() ? 0 : ms
    e.style.transition = 'opacity ' + t + 'ms ease'
    e.style.opacity = String(v)
    return new Promise(r => setTimeout(r, t + 20))
  },
}
