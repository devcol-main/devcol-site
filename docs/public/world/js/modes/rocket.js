// Fuel cells on the island, the rocket on the launch pad, and the launch cinematic ('rocket' mode).
// The planet side of the trip (landing, flying back) lives in scenes/planet-walk.js; both share rocket-model.js and rocket-fx.js.
import * as THREE from '../../vendor/three.module.min.js'
import { buildRocket, buildGantry, buildGauge, buildCanister, ROCKET_HEIGHT } from './rocket-model.js'
import { createSmoke, white, reducedMotion } from './rocket-fx.js'

const PLACE = { study: 'Study Isle', lighthouse: 'Lighthouse Isle', sky: 'Sky Isle' }
const CELL_COLOR = '#7ff3d6'

export function install(G) {
  const L = G.L, K = G.kit, scene = G.scenes.island
  const pad = G.world && G.world.parts && G.world.parts.launchPad
  if (!pad) return
  const total = L.FUEL_CELLS.length

  // ---------------------------------------------------------------- fuel cells
  const beamMat = K.mat(CELL_COLOR, { em: CELL_COLOR, ei: 0.6, opacity: 0.2 })
  const cells = L.FUEL_CELLS.map(f => {
    const gy = f.y !== undefined ? f.y : G.heightAt(f.x, f.z)
    const root = K.grp(scene, f.x, gy, f.z)
    const can = buildCanister()
    can.position.y = 1.7
    can.scale.setScalar(1.35)
    root.add(can)
    K.add(root, K.cyl(0.55, 0.8, 0.22, 10), '#46587a', 0, 0.11, 0)
    const beam = K.add(root, K.cyl(0.55, 0.55, 8, 8), beamMat, 0, 4.2, 0)
    beam.castShadow = false; beam.receiveShadow = false
    const c = { id: f.id, root, can, gy, pop: -1, gone: G.save.fuel(f.id), ring: null }
    c.ring = G.interact.add({ id: 'fuel-' + f.id, x: f.x, z: f.z, y: f.y, r: 2.5, ring: CELL_COLOR, enabled: () => !c.gone && c.pop < 0, onEnter: () => collect(c) })
    root.visible = !c.gone
    return c
  })

  function collect(c) {
    if (c.gone || !G.save.collectFuel(c.id)) return
    c.pop = 0
    const n = G.save.fuelCount()
    G.ui.toast('Fuel cell ' + n + ' / ' + total)
    G.emit('fuel', { id: c.id, count: n })
    refresh()
  }

  // ---------------------------------------------------------------- the rocket on the pad
  const rocket = buildRocket()
  const rocketG = K.grp(scene, pad.x, pad.topY, pad.z)
  rocketG.add(rocket.group)
  const gantry = buildGantry()
  gantry.position.set(pad.x - 5.4, pad.topY, pad.z)
  scene.add(gantry)
  const gauge = buildGauge()
  gauge.group.position.set(pad.x + 3.8, pad.topY, pad.z + 3.6)
  scene.add(gauge.group)
  G.addCollider(pad.x, pad.z, 2.3)
  G.addCollider(pad.x - 5.4, pad.z, 1.7)
  G.addCollider(pad.x + 3.8, pad.z + 3.6, 0.5)

  const tag = G.ui.label3d('rocket-tag', { x: pad.x, y: pad.topY + ROCKET_HEIGHT + 2.4, z: pad.z, text: 'Rocket', sub: '', scene: 'island', max: 80 })
  const missing = () => L.FUEL_CELLS.filter(f => !G.save.fuel(f.id)).map(f => PLACE[f.id] || f.id)

  const ring = G.interact.add({
    id: 'rocket-launch', x: pad.x, z: pad.z, y: pad.topY + 0.05, r: 6.2, ring: '#b9a8ff',
    label: () => (G.has('rocket') ? 'Launch to Arcade Planet' : 'Rocket needs ' + total + ' fuel cells (' + G.save.fuelCount() + ' / ' + total + ')'),
    hint: () => (G.has('rocket') ? 'Blast off to the arcade' : 'Missing: ' + (missing().join(', ') || 'none')),
    onUse() { if (G.has('rocket')) launch(); else G.ui.toast('Find the other fuel cells first: ' + missing().join(', ')) },
  })

  function refresh() {
    const n = G.save.fuelCount()
    gauge.setFuel(n)
    if (n >= total && !G.has('rocket')) G.unlock('rocket')
    const ready = G.has('rocket')
    ring.setColor(ready ? '#ffcf4a' : '#b9a8ff')
    tag.set({ sub: ready ? 'Ready for launch' : 'Fuel cells ' + n + ' / ' + total })
    for (const c of cells) if (G.save.fuel(c.id) && !c.gone && c.pop < 0) { c.gone = true; c.root.visible = false }
  }
  refresh()
  G.on('import', refresh)

  // cells spin and bob; a collected one shrinks away. Nothing runs off the island or for hidden cells.
  G.addUpdater(dt => {
    if (G.player.scene !== 'island') return
    const t = G.time
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]
      if (c.gone) continue
      if (c.pop >= 0) {
        c.pop += dt
        const k = 1 - c.pop / 0.4
        if (k <= 0) { c.gone = true; c.pop = -1; c.root.visible = false; continue }
        c.can.scale.setScalar(1.35 * k); c.can.position.y = 1.7 + (1 - k) * 2.4; c.can.rotation.y += dt * 14
        continue
      }
      c.can.rotation.y = t * 1.6 + i
      c.can.position.y = 1.7 + Math.sin(t * 2 + i * 2) * 0.16
    }
  })

  // ---------------------------------------------------------------- launch cinematic
  const smoke = createSmoke(scene, 30)
  const camPos = new THREE.Vector3(pad.x + 6, pad.topY + 3.4, pad.z + 27)
  const look = new THREE.Vector3()
  const ret = { x: pad.x + 1.2, z: pad.z + 6.4, h: Math.atan2(-1.2, -6.4) }
  let t = 0, running = false, finishing = false, emitAcc = 0, reduce = false, ts = 1

  function reset() {
    rocketG.position.y = pad.topY
    rocketG.rotation.z = 0
    rocket.flame.visible = false
    smoke.clear()
    tag.set({ scene: 'island' })
  }

  const ctrl = {
    camera: {
      kind: 'custom',
      update(cam) {
        const tt = t / ts, lift = rocketG.position.y - pad.topY
        look.set(pad.x, pad.topY + 5.5 + lift * 0.9, pad.z)
        const thrust = Math.min(1, Math.max(0, (tt - 0.1) / 1.0))
        const amp = reduce ? 0 : thrust * (tt < 3.6 ? 0.22 : 0.08)
        cam.up.set(0, 1, 0)
        cam.position.set(camPos.x + (Math.sin(t * 47) + Math.sin(t * 31.7) * 0.6) * amp, camPos.y + Math.sin(t * 39) * amp + Math.min(lift, 60) * 0.05, camPos.z)
        cam.lookAt(look)
      },
    },
    enter() {
      t = 0; running = true; finishing = false; emitAcc = 0
      reduce = reducedMotion(); ts = reduce ? 0.5 : 1
      tag.set({ scene: 'none' })
      G.ui.clearPrompt()
      G.ui.setHud({ mode: 'rocket', hint: 'Liftoff!', exit: false, boost: false, updown: false })
    },
    exit() { running = false; reset() },
    update(dt) {
      if (!running) return
      t += dt
      const tt = t / ts
      const thrust = Math.min(1, Math.max(0, (tt - 0.1) / 0.9))
      rocket.flame.visible = tt > 0.1
      if (rocket.flame.visible) {
        const f = 0.7 + thrust * 0.5 + Math.sin(t * 38) * 0.08
        rocket.flame.scale.set(0.8 + thrust * 0.3, f, 0.8 + thrust * 0.3)
      }
      const lt = Math.max(0, tt - 0.9)
      const lift = 0.5 * 13 * lt * lt
      rocketG.position.y = pad.topY + lift
      rocketG.rotation.z = reduce ? 0 : Math.sin(t * 9) * 0.012 * thrust
      // smoke: a ground burst while the rocket is on the pad, then a thinner trail
      if (tt > 0.15 && tt < 3.4) {
        emitAcc += dt * (lift < 6 ? 46 : 18)
        while (emitAcc >= 1) {
          emitAcc -= 1
          const a = Math.random() * 6.283, sp = lift < 6 ? 3 + Math.random() * 5 : 0.6 + Math.random() * 1.5
          const gy = lift < 6 ? pad.topY + 0.9 : rocketG.position.y + 0.4
          smoke.emit(pad.x + Math.cos(a) * 1.2, gy, pad.z + Math.sin(a) * 1.2, Math.cos(a) * sp, lift < 6 ? 0.8 + Math.random() : -1, Math.sin(a) * sp, 1.6 + Math.random() * 0.9, 1.2 + Math.random() * 1.1)
        }
      }
      smoke.update(dt)
      if (tt > 3.4) white.level(Math.min(1, (tt - 3.4) / 1.2))
      if (tt >= 4.8 && !finishing) finish()
    },
  }
  G.modes.register('rocket', ctrl)

  async function finish() {
    finishing = true
    white.level(1)
    const ok = await G.switchScene('planet', { landing: true })
    if (ok) { await white.fadeTo(0, 650); return }
    // the planet is not available: come back down on the pad
    G.setMode('walk', { x: ret.x, z: ret.z, h: ret.h })
    white.fadeTo(0, 400)
  }

  function launch() {
    if (G.player.mode !== 'walk' || running) return
    G.save.flush()
    G.setMode('rocket', {})
  }

  G.rocket = { launch, returnSpot: ret, reset, time: () => t }
}
