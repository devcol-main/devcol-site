// Boat mode: the sailboat moored at the docks, sailing, docking/calling, sea life and the two outer isles.
// Helpers live next to this file: boat-model.js (mesh, wake), boat-sea.js (buoys, rocks, gulls), boat-isles.js
// (Study Isle library, Lighthouse Isle, paths).
//
// The island's piers are planks over sea floor, so heightAt/groundAt/isLand are wrapped here to report the pier deck
// (that is what lets the walker stand on a pier and keeps the boat off it).
import { createBoat, createWake } from './boat-model.js'
import { installSea, waveY } from './boat-sea.js'
import { installIsles } from './boat-isles.js'

const WALK = 6.2, CRUISE = WALK * 2.3, BOOST = 21
const NAV = -0.6          // heightAt below this is open water for the boat
const TURN = 1.5          // max turn rate, rad/s
const GLIDE = 1.6         // seconds to glide into a berth
const PIER_HALF = 1.7

const wrap = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

export function install(G) {
  const L = G.L, K = G.kit, scene = G.scenes.island
  const p = G.player

  // ---- docks: pier geometry, where the boat berths, where the walker stands ----
  const docks = L.DOCKS.map(d => {
    const ux = Math.sin(d.h), uz = Math.cos(d.h)
    const side = ux < 0 ? -1 : 1 // berth on the north side so the fixed camera (south of the player) sees the pier
    const nx = uz * side, nz = -ux * side
    const deck = G.world.parts.docks[d.id].deckY
    return {
      id: d.id, name: d.name, d, ux, uz, deck,
      spot: { x: d.x + ux * (d.len - 4.2) + nx * 4.2, z: d.z + uz * (d.len - 4.2) + nz * 4.2, h: d.h },
      ring: { x: d.x + ux * (d.len - 3), z: d.z + uz * (d.len - 3) },
      dockRing: { x: d.x + ux * (d.len - 4.2) + nx * 7.8, z: d.z + uz * (d.len - 4.2) + nz * 7.8 },
      walk: { x: d.x + ux * (d.len - 3.6), z: d.z + uz * (d.len - 3.6), h: d.h + Math.PI },
    }
  })
  const dockById = {}
  docks.forEach(d => { dockById[d.id] = d })

  // ---- pier decks are ground for walkers and not water for the boat ----
  const pierDeck = (x, z) => {
    for (let i = 0; i < docks.length; i++) {
      const k = docks[i], dx = x - k.d.x, dz = z - k.d.z
      const along = dx * k.ux + dz * k.uz
      if (along < -0.3 || along > k.d.len + 0.2) continue
      const lat = dx * k.uz - dz * k.ux
      if (lat > -PIER_HALF && lat < PIER_HALF) return k.deck
    }
    return -99
  }
  const baseHeight = G.heightAt, baseGround = G.groundAt
  G.heightAt = (x, z) => { const t = baseHeight(x, z), d = pierDeck(x, z); return d > t ? d : t }
  G.groundAt = (x, z, fromY) => {
    const g = baseGround(x, z, fromY)
    if (fromY === undefined || fromY <= 6) { const d = pierDeck(x, z); if (d > g) return d }
    return g
  }
  G.isLand = (x, z) => G.heightAt(x, z) > 0.15

  // ---- the boat ----
  const B = createBoat(K)
  scene.add(B.root)
  const wake = createWake(scene, 26)
  const boat = { x: 0, z: 0, h: 0, dock: dockById.harbor }

  function moorAt(dock) {
    boat.dock = dock; boat.x = dock.spot.x; boat.z = dock.spot.z; boat.h = dock.spot.h
    G.save.vehicle('boat', { x: boat.x, z: boat.z, h: boat.h })
  }
  const saved = G.save.vehicle('boat')
  moorAt(dockById.harbor)
  if (saved) { const d = docks.find(k => Math.hypot(k.spot.x - saved.x, k.spot.z - saved.z) < 8); if (d) moorAt(d) }

  // ---- sailing state ----
  let spd = 0, vx = 0, vz = 0, w = 0, roll = 0, edge = false, edgeToast = -99, shoalToast = -99, exitToast = -99
  let gl = null, calling = false

  const R = L.WORLD_RADIUS
  const clearAt = (x, z, h) => {
    const fx = Math.sin(h), fz = Math.cos(h)
    let m = -99
    for (let i = 0; i < 5; i++) {
      const a = i === 0 ? 2.7 : i === 1 ? 0 : i === 2 ? -2.3 : 0, s = i === 3 ? 1.1 : i === 4 ? -1.1 : 0
      const sx = x + fx * a + fz * s, sz = z + fz * a - fx * s
      let hh = G.heightAt(sx, sz)
      if (G.waterAt(sx, sz) > 0) hh = 5
      if (hh > m) m = hh
    }
    return m
  }

  // Sea rocks and everything else the sea module reports.
  const sea = installSea(G, [
    [[dockById.harbor.spot.x, dockById.harbor.spot.z], [dockById.study.spot.x, dockById.study.spot.z]],
    [[dockById.harbor.spot.x, dockById.harbor.spot.z], [dockById.lighthouse.spot.x, dockById.lighthouse.spot.z]],
    [[dockById.study.spot.x, dockById.study.spot.z], [dockById.lighthouse.spot.x, dockById.lighthouse.spot.z]],
  ], docks.map(d => d.spot))
  const rocks = sea.rocks

  function poseBoat(dt, t) {
    const y = waveY(boat.x, boat.z, t) * 0.7 + 0.1
    B.root.position.set(boat.x, y, boat.z)
    const bob = Math.sin(t * 1.4 + boat.x * 0.1) * 0.018
    const lift = clamp(spd * 0.0045, 0, 0.09)
    B.root.rotation.set(-lift + bob, boat.h, roll + 0.04 + Math.cos(t * 1.1 + boat.z * 0.1) * 0.02, 'YXZ')
    B.rig.rotation.y = 0.05 - roll * 1.2 + Math.sin(t * 0.8) * 0.03
    B.flag.rotation.y = Math.sin(t * 7) * 0.2
  }

  // ---- interactions at the piers (walking) and the berths (sailing) ----
  const callText = {}
  docks.forEach(a => { callText[a.id] = {}; docks.forEach(b => { callText[a.id][b.id] = 'Your boat is at ' + b.name + '. Call it here?' }) })

  function callBoat(dock) {
    if (calling || gl) return
    calling = true
    G.ui.fade(true, 300).then(() => {
      moorAt(dock)
      G.ui.toast('Your boat is here.')
      return G.ui.fade(false, 300)
    }).then(() => { calling = false })
  }

  docks.forEach(dk => {
    G.interact.add({
      id: 'pier-' + dk.id, x: dk.ring.x, z: dk.ring.z, y: dk.deck + 0.04, r: 3.4,
      enabled: () => G.player.mode !== 'boat' && (dk.id === 'harbor' || G.has('boat')),
      label: () => (!G.has('boat') ? dk.name : boat.dock === dk ? 'Set sail' : callText[dk.id][boat.dock ? boat.dock.id : 'harbor']),
      hint: () => (G.has('boat') && boat.dock === dk ? 'Take the boat out to sea' : ''),
      onEnter() { if (dk.id === 'harbor') G.unlock('boat') },
      onUse() {
        if (!G.has('boat') || calling) return
        if (boat.dock === dk) G.setMode('boat', {})
        else callBoat(dk)
      },
    })
    G.interact.add({
      id: 'berth-' + dk.id, x: dk.dockRing.x, z: dk.dockRing.z, y: 0.3, r: 6.0, modes: ['boat'],
      enabled: () => G.player.mode === 'boat' && !gl,
      label: 'Dock at ' + dk.name, hint: 'Tie up and step onto the pier',
      onUse() { startGlide(dk) },
    })
    G.ui.label3d('dock-' + dk.id, { x: dk.d.x + dk.ux * dk.d.len, y: 5, z: dk.d.z + dk.uz * dk.d.len, text: dk.name, sub: '', scene: 'island', max: 140 })
  })

  function startGlide(dk) {
    gl = { dk, t: 0, x0: p.x, z0: p.z, h0: p.h, dh: wrap(dk.spot.h - p.h) }
    spd = 0; vx = vz = 0; w = 0
    G.ui.clearPrompt()
  }
  function finishGlide() {
    const dk = gl.dk
    gl = null
    moorAt(dk)
    G.setMode('walk', { x: dk.walk.x, z: dk.walk.z, h: dk.walk.h, y: dk.deck })
  }

  // ---- the controller ----
  const ctrl = {
    camera: { kind: 'follow', yaw: 0, pitch: 0.6, dist: 27, lookY: 3 },
    eye: { obj: B.eye, pitchK: 0.6, rollK: 0.6, hide: [B.helm, B.jib], top: { dist: 50, ahead: 8, k: 9 } },
    enter() {
      B.root.visible = true
      B.helm.visible = true
      p.x = boat.x; p.z = boat.z; p.h = boat.h; p.y = 0.1
      boat.dock = null
      spd = 2.5; w = 0; roll = 0; edge = false; gl = null
      vx = Math.sin(p.h) * spd; vz = Math.cos(p.h) * spd
      wake.clear()
      G.ui.setHud({ mode: 'boat', hint: 'WASD / arrows sail · Shift boost · E dock when near a pier · 1 2 3 view', exit: false, boost: 'Boost', updown: false, view: true })
    },
    exit() {
      B.helm.visible = false
      wake.clear()
      if (!boat.dock) {
        // left the boat by some other route: tie it up at the nearest berth so it is never lost at sea
        let best = docks[0], bd = 1e9
        docks.forEach(d => { const q = Math.hypot(d.spot.x - boat.x, d.spot.z - boat.z); if (q < bd) { bd = q; best = d } })
        moorAt(best)
      }
      spd = 0; vx = vz = 0; roll = 0
    },
    update(dt) {
      const inp = G.input, t = G.time
      if (gl) {
        gl.t += dt / GLIDE
        const k = clamp(gl.t, 0, 1), e = k * k * (3 - 2 * k)
        p.x = gl.x0 + (gl.dk.spot.x - gl.x0) * e; p.z = gl.z0 + (gl.dk.spot.z - gl.z0) * e
        p.h = gl.h0 + gl.dh * e
        boat.x = p.x; boat.z = p.z; boat.h = p.h
        roll += (0 - roll) * (1 - Math.exp(-4 * dt))
        poseBoat(dt, t)
        if (gl.t >= 1) finishGlide()
        return
      }
      if (inp.exit && t - exitToast > 4) { exitToast = t; G.ui.toast('Sail to a pier and press E to dock.') }

      // desired heading from the screen-relative stick
      const cy = G.camRig.viewYaw()
      const ix = inp.move.x, iy = inp.move.y
      let dx = -Math.sin(cy) * iy + Math.cos(cy) * ix, dz = -Math.cos(cy) * iy - Math.sin(cy) * ix
      let mag = Math.min(1, Math.hypot(ix, iy))
      let want = mag > 0.08

      // the edge of the world: ignore the stick and swing back toward the island
      const dist = Math.hypot(p.x, p.z)
      if (!edge && dist > R - 38 && (p.x * vx + p.z * vz) > 0) {
        edge = true
        if (t - edgeToast > 20) { edgeToast = t; G.ui.toast('Open sea ahead. Heading back.') }
      }
      if (edge && dist < R - 80) edge = false
      if (edge) { dx = -p.x; dz = -p.z; mag = Math.max(mag, 0.6); want = true }

      let err = 0
      if (want) err = wrap(Math.atan2(dx, dz) - p.h)
      const fast = clamp(0.35 + spd / 6, 0.35, 1)
      const wt = want ? clamp(err * 2.2, -TURN, TURN) * fast : 0
      w += (wt - w) * (1 - Math.exp(-3.5 * dt))
      p.h += w * dt

      // speed with momentum; slower while the hull points away from where you want to go and in shallows
      const fx = Math.sin(p.h), fz = Math.cos(p.h)
      let target = 0
      if (want) target = mag * ((inp.boost && !edge) ? BOOST : CRUISE) * (0.55 + 0.45 * Math.max(0, Math.cos(err)))
      const ahead = G.heightAt(p.x + fx * 7, p.z + fz * 7)
      if (ahead > -1.6) target *= clamp(-NAV - ahead, 0.3, 1)
      spd += (target - spd) * (1 - Math.exp(-(target > spd ? 0.95 : 0.6) * dt))
      const k = 1 - Math.exp(-2.4 * dt)
      vx += (fx * spd - vx) * k; vz += (fz * spd - vz) * k

      // move, staying on water
      let nx = p.x + vx * dt, nz = p.z + vz * dt
      const cur = clearAt(p.x, p.z, p.h), nxt = clearAt(nx, nz, p.h)
      if (nxt >= NAV && nxt > cur) {
        if (clearAt(nx, p.z, p.h) < NAV || clearAt(nx, p.z, p.h) <= cur) { nz = p.z; vz *= 0.5 }
        else if (clearAt(p.x, nz, p.h) < NAV || clearAt(p.x, nz, p.h) <= cur) { nx = p.x; vx *= 0.5 }
        else { nx = p.x; nz = p.z; vx *= -0.2; vz *= -0.2; spd *= 0.4 }
        if (t - shoalToast > 6) { shoalToast = t; G.ui.toast('Shallow water. Steer away.') }
      }
      // sea rocks push the hull away
      for (let i = 0; i < rocks.length; i++) {
        const r = rocks[i], rx = nx - r.x, rz = nz - r.z, m = r.r + 1.5, d2 = rx * rx + rz * rz
        if (d2 < m * m) {
          const d = Math.sqrt(d2) || 1e-3, ox = rx / d, oz = rz / d
          nx = r.x + ox * m; nz = r.z + oz * m
          const vn = vx * ox + vz * oz
          if (vn < 0) { vx -= ox * vn * 1.3; vz -= oz * vn * 1.3; spd *= 0.96 }
        }
      }
      const dd = Math.hypot(nx, nz)
      if (dd > R - 2) { nx *= (R - 2) / dd; nz *= (R - 2) / dd }
      p.x = nx; p.z = nz
      boat.x = p.x; boat.z = p.z; boat.h = p.h

      roll += (-w * 0.1 - roll) * (1 - Math.exp(-5 * dt))
      poseBoat(dt, t)
      p.y = 0.1

      // wake: a pair of foam discs from the stern, more often the faster we go
      const sp = Math.hypot(vx, vz)
      if (wake.tick(dt, sp > 1.5 ? 2 + sp * 0.45 : 0)) {
        const sx = p.x - fx * 2.4, sz = p.z - fz * 2.4, lx = fz, lz = -fx
        wake.spawn(sx + lx * 0.7, sz + lz * 0.7, lx * 0.9 - fx * 0.3, lz * 0.9 - fz * 0.3, 0.9)
        wake.spawn(sx - lx * 0.7, sz - lz * 0.7, -lx * 0.9 - fx * 0.3, -lz * 0.9 - fz * 0.3, 0.9)
      }
    },
  }
  G.modes.register('boat', ctrl)
  // Portrait phones see a narrow slice of the sea: pull the camera back so the boat does not fill the screen.
  const fitCamera = () => { const a = innerWidth / innerHeight; ctrl.camera.dist = a < 1 ? 27 * (1 + (1 - a) * 1.1) : 27 }
  fitCamera()
  G.on('resize', fitCamera)

  // The moored boat rides the swell when nobody is sailing it (only while the player is nearby).
  G.addUpdater(dt => {
    if (G.player.scene !== 'island' || G.player.mode === 'boat') return
    if (Math.abs(G.camera.position.x - boat.x) + Math.abs(G.camera.position.z - boat.z) > 400) { B.root.visible = false; return }
    B.root.visible = true
    spd = 0; roll = 0
    poseBoat(dt, G.time)
    wake.tick(dt, 0)
  })

  installIsles(G, docks)
}
