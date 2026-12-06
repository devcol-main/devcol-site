// Crashes and God mode.
//   G.crash(reason, opts) -> bool   reason 'car' | 'plane' | 'fall'. Shake + flash + debris, toast, fade to black, the vehicle goes
//                                   back to where it was parked, the walker reappears at the Plaza spawn. Ignored in God mode.
//   G.god (bool)                    no crashes while true. Turned on by the code GOD (menu "Use code") or, when unlocked or in demo,
//                                   by the "God mode" toggle in Settings. Stored with G.save.setting('god').
//   G.unlockGod()                   what the code GOD calls: unlocks the toggle and switches God mode on.
// Detection that does not live in a vehicle file: the car's hill check and every plane crash (the plane clamps its height to a
// floor above the terrain, so it cannot "touch" anything; a hard dive into that floor, a tower or a sky isle's rock counts).
import { makeChunks } from './chunks.js'

const SKY_PUSH = 3, TAU = Math.PI * 2

export function install(G) {
  const L = G.L, p = G.player
  const chunks = makeChunks(G, 36)
  let crashing = false, grace = 0, godOn = false, toggleAdded = false

  // ---- God mode ----
  const unlocked = () => !!G.save.setting('godUnlocked')
  const badge = document.createElement('span')
  badge.className = 'god-badge'; badge.textContent = 'GOD'
  const brand = document.getElementById('brand')
  if (brand) brand.append(badge)
  Object.defineProperty(G, 'god', {
    get: () => godOn,
    set: v => { godOn = !!v; document.body.classList.toggle('god', godOn); G.save.setting('god', godOn) },
    enumerable: true,
  })
  function ensureToggle() {
    if (toggleAdded || !(G.save.demo || unlocked())) return
    toggleAdded = true
    G.ui.addSetting({ id: 'god', label: 'God mode', get: () => G.god, set: v => { G.god = v } })
  }
  G.unlockGod = () => { G.save.setting('godUnlocked', true); ensureToggle(); G.god = true }
  godOn = !!G.save.setting('god') && (G.save.demo || unlocked())
  document.body.classList.toggle('god', godOn)
  ensureToggle()

  // ---- the crash sequence ----
  const flash = document.createElement('div')
  flash.id = 'crash-flash'
  const ui = document.getElementById('ui')
  if (ui) ui.append(flash)
  const canvas = document.getElementById('c')
  const wait = ms => new Promise(r => setTimeout(r, ms))

  // A mode of its own for the moment between the hit and the Plaza: the vehicle is frozen where it hit, the camera stays put.
  G.modes.register('crashed', {
    camera: { kind: 'custom', update() {} },
    enter() { G.ui.setHud({ mode: '', hint: '', exit: false, boost: false, jump: false, slow: false, updown: false }) },
    exit() {},
    update() {},
  })

  const COLORS = { car: ['#ff9440', '#e2574c', '#2f3a52', '#cfd3de'], plane: ['#f6f3ea', '#e2574c', '#5aa9e6', '#2f3a52'], fall: ['#f6f3ea', '#d2463f'] }

  function carHome() {
    const L2 = G.L, gar = G.world.parts && G.world.parts.garage
    const sv = G.save.vehicle('car')
    if (sv && G.isLand(sv.x, sv.z)) return { x: sv.x, z: sv.z, h: sv.h || 0 }
    return gar ? gar.front : { x: L2.GARAGE.x + 3, z: L2.GARAGE.z - 6.3, h: 2.7 }
  }

  G.crash = (reason, opts) => {
    if (G.god || crashing || grace > 0 || p.scene !== 'island') return false
    crashing = true
    const o = opts || {}
    const car = G.car && G.car.state
    if (reason === 'car' && car) car.v = 0
    const x = o.x !== undefined ? o.x : p.x, y = o.y !== undefined ? o.y : p.y + 1, z = o.z !== undefined ? o.z : p.z
    chunks.burst(x, y, z, 26, { colors: COLORS[reason] || COLORS.car, speed: 8, up: 9, size: 0.38, life: 3, spread: 1.2 })
    G.setMode('crashed')
    G.ui.toast('Crashed! Back to the Plaza.')
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go')
    if (canvas) { canvas.classList.remove('crash-shake'); void canvas.offsetWidth; canvas.classList.add('crash-shake') }
    ;(async () => {
      try {
        await wait(1000)
        await G.ui.fade(true, 450)
        if (reason === 'car' && G.car && G.car.place) {
          const hm = carHome()
          G.car.place(hm.x, hm.z, hm.h)
          G.car.park()
        }
        G.setMode('walk', { x: L.SPAWN.x, z: L.SPAWN.z, h: L.SPAWN.h })
        G.camRig.resetOrbit()
        await wait(250)
        await G.ui.fade(false, 450)
      } finally {
        if (canvas) canvas.classList.remove('crash-shake')
        grace = 2
        crashing = false
      }
    })()
    return true
  }

  // ---- detection ----
  const BUMPS = [
    { x: L.AIRSTRIP.hangar.x, z: L.AIRSTRIP.hangar.z, r: 14, top: 18 },
    { x: L.LAUNCH_PAD.x, z: L.LAUNCH_PAD.z, r: 16, top: 36 },
  ]
  L.ENTRANCES.forEach(e => {
    if (e.kind === 'lighthouse') BUMPS.push({ x: e.x, z: e.z, r: 14, top: 36 })
    else if (e.kind === 'library') BUMPS.push({ x: e.x, z: e.z, r: 12, top: 22 })
  })
  let modeT = 0, lastMode = '', prevY = 0

  G.addUpdater(dt => {
    if (grace > 0) grace -= dt
    if (p.mode !== lastMode) { lastMode = p.mode; modeT = 0 }
    modeT += dt
    if (crashing || G.god || p.scene !== 'island') { prevY = p.y; return }

    if (p.mode === 'car' && G.car) {
      // a hill head-on: the ground rises steeply just ahead of a fast car
      const S = G.car.state
      if (S.v > 20 && modeT > 1) {
        const fx = Math.sin(S.h), fz = Math.cos(S.h)
        if (G.heightAt(S.x + fx * 3.2, S.z + fz * 3.2) - G.heightAt(S.x, S.z) > 2.3) G.crash('car')
      }
    } else if (p.mode === 'plane' && G.plane && G.plane.state === 'fly' && modeT > 4) {
      const vy = dt > 0 ? (p.y - prevY) / dt : 0
      const gnd = Math.max(G.heightAt(p.x, p.z), G.waterAt(p.x, p.z))
      let hit = p.y - gnd < 6.2 && vy < -4 // diving into the floor the plane keeps above the terrain and the sea
      for (let i = 0; !hit && i < BUMPS.length; i++) {
        const b = BUMPS[i]
        if (p.y < b.top - 5 && Math.hypot(p.x - b.x, p.z - b.z) < b.r * 0.5) hit = true // tower or hangar
      }
      for (let i = 0; !hit && i < L.SKY_ISLES.length; i++) {
        const s = L.SKY_ISLES[i], depth = s.y - p.y, d = Math.hypot(p.x - s.x, p.z - s.z)
        if (depth > 2 && depth < s.r * 1.5 + 6) {
          const w = (depth < 1.6 ? s.r : Math.max(0, s.r * 0.8 * (1 - (depth - 1.6) / (s.r * 1.5)))) + SKY_PUSH
          if (d < w + 0.4) hit = true // the rock underside the plane is pushed away from
        }
      }
      if (hit) G.crash('plane')
    } else if (p.mode === 'walk' && p.y < -3) G.crash('fall')
    prevY = p.y
  })
}
