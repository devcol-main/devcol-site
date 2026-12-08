// Villagers: a few friendly walkers on the roads, plaza, station and harbour. They stop and face you when you come close;
// walk up and press E / tap Use to hear a hint. Routes come from layout.js. Frozen when far away; optionally go home at night.
const NEAR = 6.5      // stop and turn toward the player
const TALK_R = 3.2    // interaction radius
const FREEZE = 120    // no updates beyond this distance
const BUBBLE_R = 8    // bubble closes when the player is farther than this
const BODY_R = 0.45
const AWAY = 1e5

export function install(G) {
  const L = G.L, K = G.kit, P = G.player
  const PL = L.PLAZA

  const ring = (cx, cz, r, n, a0) => {
    const o = []
    for (let i = 0; i < n; i++) { const a = (a0 || 0) + (i / n) * Math.PI * 2; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]) }
    return o
  }
  const spur = id => L.ROAD_SPURS.find(s => s.id === id).pts
  const stretch = pts => pts
  const harborRoad = spur('harbor'), st = L.STATIONS.find(s => s.id === 'harbor')
  const harborStation = [L.RAIL.x + L.RAIL.rx * Math.cos(st.a), L.RAIL.z + L.RAIL.rz * Math.sin(st.a)]
  const dock = L.DOCKS[0]

  // loop: walk the points in a circle; otherwise ping-pong along them.
  const DEFS = [
    { name: 'Mira', look: { hairStyle: 'long', pants: '#6b4a8a' }, loop: true, pts: ring(PL.x, PL.z, PL.r - 3, 8, 0.4), shirt: '#e8a13a', hair: '#7a4a2a', skin: '#f6cfa6',
      lines: ['Welcome to devcol World! The golden rings are doors to the site. Stand in one and press E.', 'Press M for the map. Click anywhere on it to drop your own marker, then follow the arrow.', 'You can jump with Space. It does nothing, but it is fun.'] },
    { name: 'Tobi', look: { backpack: 'small', hat: 'cap', hatColor: '#e2574c' }, pts: stretch(spur('garage')), shirt: '#4a8fd8', hair: '#2b2320', skin: '#e0ac80',
      lines: ['That building to the west is the Garage. Step into its ring and a car is yours.', 'Press C anywhere on foot and your car drives over to you.', 'Hold Shift to sprint. Handy on the long roads.'] },
    { name: 'Hana', look: { hairStyle: 'bun', pants: '#2f3d5a' }, pts: stretch(spur('discord')), shirt: '#e2574c', hair: '#1f1a1a', skin: '#f2c9a0',
      lines: ['The cabinet east of the plaza is a portal to Arcade Planet. Gravity is different up there.', 'Seven games live on the planet. Every building is a game you can really play.', 'The glowing portal on the planet brings you straight back to the plaza.'] },
    { name: 'Ben', look: { pants: '#5a4a38', hat: 'beanie', hatColor: '#d8503f' }, pts: [[0, 66], [0, 86]], shirt: '#57b36a', hair: '#c9a13a', skin: '#f6cfa6',
      lines: ['The train circles the whole island. Reach any station and the pass is yours.', 'The Village station is just south of here. Stand on the platform ring to get on.', 'The tunnels under the hill hide the train. It comes out the other side, promise.'] },
    { name: 'Captain Oli', look: { hat: 'cap', hatColor: '#1f3a5a', pants: '#e8e8e8' }, pts: [harborRoad[1], harborRoad[2], [dock.x + 2, dock.z]], shirt: '#2f6f9f', hair: '#d8d8d8', skin: '#d9a47a',
      lines: ['Boats leave from the end of this pier. Reach the Harbor Dock and a boat is waiting.', 'Two small isles lie out east. Someone left a fuel cell on each, I hear.', 'Three fuel cells power the rocket on the Launch Pad. Study Isle, Lighthouse Isle and Sky Isle.'] },
    { name: 'Juno', look: { hairStyle: 'long', hat: 'straw' }, pts: harborStation ? [[harborStation[0] - 18, harborStation[1] + 8], [harborStation[0] - 4, harborStation[1] + 8]] : harborRoad, shirt: '#8a63d2', hair: '#3a2a22', skin: '#f6cfa6',
      lines: ['Pilots need a licence. Visit all five village signs, then go to the Airstrip in the west.', 'Fuel cells glow green. Find three and the rocket is yours.', 'The Sky Isle is high up in the north-west. Land on the pad to find a cell and the observatory.'] },
    { name: 'Pip', look: { hairStyle: 'bun', pants: '#c9a13a' }, pts: [[-44, 46], [-30, 48], [-12, 50]], shirt: '#f08aa8', hair: '#5a3a22', skin: '#f2c9a0',
      lines: ['Nice pet! Pets follow you around, and sit when you stop.', 'Say hi on Discord. The beacon is south-east of the plaza. Feedback is very welcome.', 'The PSEUDO obelisk is to the west. It opens the wiki for my favourite game.'] },
    { name: 'Sage', look: { hairStyle: 'none', hat: 'beanie', hatColor: '#3fb5a0', backpack: 'big' }, pts: [[-24, 18], [-12, 36], [0, 44], [12, 36], [24, 18]], shirt: '#3fb5a0', hair: '#e8e0d0', skin: '#e0ac80',
      lines: ['DevLog and Projects are the two buildings up north. Worth a visit.', 'Purple crystals are waypoints. Touch one and it joins your map for fast travel.', 'The lake in the middle has a few ducks. Okay, no ducks yet.'] },
  ]

  const group = new G.THREE.Group()
  group.name = 'villagers'
  G.scenes.island.add(group)

  // Optional day/night from the clock module: NPCs with a "night" flag go home (hidden). Shapes tolerated: G.clock.isNight(),
  // G.clock.isNight, G.clock.night (bool).
  const isNight = () => {
    const c = G.clock
    if (!c) return false
    if (typeof c.isNight === 'function') return !!c.isNight()
    return !!(c.isNight || c.night === true)
  }

  // The wave arm: the character's right-hand arm group (x about +0.63, y about 1.72). Missing -> bounce instead.
  const findArm = root => {
    let arm = null
    root.traverse(o => { if (!arm && o.isGroup && o.parent && Math.abs(o.position.x - 0.63) < 0.05 && Math.abs(o.position.y - 1.72) < 0.1) arm = o })
    return arm
  }

  const npcs = DEFS.map((d, i) => {
    const ch = K.character(Object.assign({ shirt: d.shirt, hair: d.hair, skin: d.skin, backpack: 'none', hairStyle: 'short' }, d.look))
    const g = ch.group
    g.scale.setScalar(K.CHAR_SCALE)
    group.add(g)
    const start = d.loop ? d.pts[0] : d.pts[Math.floor(d.pts.length / 2)]
    const n = {
      def: d, ch, g, arm: findArm(g), x: start[0], z: start[1], h: i * 1.3, idx: d.loop ? 0 : Math.min(1, d.pts.length - 1), dir: 1,
      state: 'walk', timer: 0, idleKind: 0, phase: i * 2, amt: 0, speed: 1.35 + (i % 3) * 0.12, stuck: 0, lineI: 0,
      collider: G.addCollider(start[0], start[1], BODY_R), night: i % 2 === 1, hidden: false, active: true,
      look: 0, wave: 0, y: 0, rnd: K.rng(77 + i * 31),
    }
    n.collider.npc = true
    n.h = Math.atan2(d.pts[n.idx][0] - n.x, d.pts[n.idx][1] - n.z)
    n.handle = G.interact.add({
      id: 'npc-' + d.name, x: n.x, z: n.z, r: TALK_R, ring: false,
      label: () => 'Talk to ' + d.name,
      enabled: () => !n.hidden && P.scene === 'island',
      onUse: () => talk(n),
    })
    return n
  })

  // ---- speech bubble (one shared label) ----
  const bubblePos = { x: 0, y: 0, z: 0 }
  let bubble = null, talking = null, bubbleT = 0
  function talk(n) {
    const lines = n.def.lines
    n.lineI = talking === n ? (n.lineI + 1) % lines.length : n.lineI % lines.length
    talking = n; bubbleT = 0
    n.state = 'talk'
    G.emit('talk', n.def.name) // quests (world/quests.js)
    bubblePos.x = n.x; bubblePos.z = n.z; bubblePos.y = n.y + 2.55
    const o = { x: n.x, y: n.y + 2.55, z: n.z, text: n.def.name, sub: lines[n.lineI], cls: 'bubble', scene: 'island', max: 40 }
    if (!bubble) bubble = G.ui.label3d('npc-bubble', o)
    else bubble.set(o)
  }
  function closeBubble() {
    if (bubble) { bubble.remove(); bubble = null }
    if (talking) { talking.state = 'walk'; talking.timer = 0; talking = null }
  }

  // ---- movement ----
  const blockedAt = (x, z) => G.heightAt(x, z) < G.waterAt(x, z) - 0.25
  const out = [0, 0]
  function slide(x, z) {
    const cs = G.colliders
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i]
        if (c.npc) continue
        const dx = x - c.x, dz = z - c.z, m = c.r + BODY_R
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue
        const d2 = dx * dx + dz * dz
        if (d2 < m * m) { const d = Math.sqrt(d2) || 1e-4; x = c.x + (dx / d) * m; z = c.z + (dz / d) * m }
      }
    }
    out[0] = x; out[1] = z
  }
  const turn = (h, to, k) => {
    const d = ((to - h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
    return h + d * k
  }
  function nextPoint(n) {
    const pts = n.def.pts
    if (n.def.loop) n.idx = (n.idx + 1) % pts.length
    else {
      let j = n.idx + n.dir
      if (j >= pts.length || j < 0) { n.dir = -n.dir; j = n.idx + n.dir }
      n.idx = j
    }
  }

  function update(dt) {
    if (P.scene !== 'island') { if (talking) closeBubble(); return }
    const night = isNight()
    const t = G.time
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i]
      const hide = night && n.night
      if (hide !== n.hidden) {
        n.hidden = hide; n.g.visible = !hide
        n.collider.x = hide ? AWAY : n.x; n.collider.z = hide ? AWAY : n.z
        if (hide && talking === n) closeBubble()
      }
      if (n.hidden) continue
      const pdx = P.x - n.x, pdz = P.z - n.z, pd2 = pdx * pdx + pdz * pdz
      if (pd2 > FREEZE * FREEZE) continue
      const near = pd2 < NEAR * NEAR && Math.abs(P.y - n.y) < 6 && P.mode === 'walk'

      if (n.state === 'talk' || (near && n.state !== 'talk')) {
        // stop and face the player
        n.h = turn(n.h, Math.atan2(pdx, pdz), 1 - Math.exp(-6 * dt))
        n.amt += (0 - n.amt) * (1 - Math.exp(-10 * dt))
        n.state = n.state === 'talk' ? 'talk' : 'greet'
        n.wave = n.state === 'greet' && pd2 > 9 ? 1 : 0
        if (!near && n.state === 'greet') { n.state = 'walk'; n.wave = 0 }
      } else if (n.state === 'idle') {
        n.timer -= dt
        n.amt += (0 - n.amt) * (1 - Math.exp(-10 * dt))
        n.look = n.idleKind === 0 ? Math.sin(t * 1.3 + i) * 0.8 : 0
        n.wave = n.idleKind === 1 ? 1 : 0
        if (n.timer <= 0) { n.state = 'walk'; n.look = 0; n.wave = 0; nextPoint(n) }
      } else {
        n.wave = 0
        if (n.state === 'greet') n.state = 'walk'
        const tp = n.def.pts[n.idx]
        const dx = tp[0] - n.x, dz = tp[1] - n.z, d = Math.hypot(dx, dz)
        if (d < 0.9) {
          if (n.rnd() < 0.5) { n.state = 'idle'; n.timer = 2 + n.rnd() * 3; n.idleKind = n.rnd() < 0.5 ? 0 : 1 }
          else nextPoint(n)
        } else {
          n.h = turn(n.h, Math.atan2(dx, dz), 1 - Math.exp(-5 * dt))
          const sp = n.speed
          const nx = n.x + Math.sin(n.h) * sp * dt, nz = n.z + Math.cos(n.h) * sp * dt
          slide(nx, nz)
          let ax = out[0], az = out[1]
          if (blockedAt(ax, az)) { ax = n.x; az = n.z }
          const moved = Math.hypot(ax - n.x, az - n.z)
          n.x = ax; n.z = az
          n.stuck = moved < sp * dt * 0.3 ? n.stuck + dt : 0
          if (n.stuck > 1.5) { n.stuck = 0; nextPoint(n) }
          n.phase += moved * 1.7 * 1.6
          n.amt += (Math.min(1, moved / dt / 3) - n.amt) * (1 - Math.exp(-8 * dt))
        }
      }

      n.y += (G.groundAt(n.x, n.z, n.y) - n.y) * (1 - Math.exp(-15 * dt))
      n.ch.pose(n.phase, n.amt)
      if (n.arm && n.wave) n.arm.rotation.x = -2.7 + Math.sin(t * 9) * 0.35
      n.g.position.set(n.x, n.y + (n.arm || !n.wave ? 0 : Math.abs(Math.sin(t * 7)) * 0.08), n.z)
      n.g.rotation.y = n.h + n.look
      n.collider.x = n.x; n.collider.z = n.z
      n.handle.def.x = n.x; n.handle.def.z = n.z
    }

    if (talking) {
      bubbleT += dt
      const n = talking
      const dx = P.x - n.x, dz = P.z - n.z
      if (dx * dx + dz * dz > BUBBLE_R * BUBBLE_R || P.mode !== 'walk' || bubbleT > 9 + n.def.lines[n.lineI].length * 0.05) closeBubble()
      else { bubblePos.x = n.x; bubblePos.z = n.z; bubblePos.y = n.y + 2.55; bubble.set(bubblePos) }
    }
  }
  G.addUpdater(update)
  G.on('scene', () => { if (talking) closeBubble() })
  G.villagers = { list: npcs, talk, close: closeBubble }
}
