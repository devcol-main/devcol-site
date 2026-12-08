// Cosmetic quests: small goals that unlock outfit options and pets (the Character panel shows locks and the quest list).
//   G.quests = { list, done(id), progress(id) -> [n, goal], itemLocked(item), lockText(item), cheat(), onChange(fn) }
//   An item id is 'pet:cat', 'hat:crown', 'backpack:big', 'colours:night'. Items not named by any quest are always free.
// Progress lives in the save (save.quest / save.counter), so it is part of the continue code and "Reset progress".
// Everything is unlocked in demo mode or once the GOD code was used (cheats).
import { QUEST_IDS } from '../engine/save.js'

const KICK_GOAL = 20, CRATE_GOAL = 10
const RIDES = ['car', 'train', 'boat', 'plane']

export function install(G) {
  const S = G.save, L = G.L, P = G.player
  const count = o => (o ? Object.keys(o).length : 0)

  const DEFS = {
    neighbours: { name: 'Good Neighbour', text: 'Talk to every villager', item: 'pet:cat', reward: 'New pet: Cat',
      goal: () => (G.villagers ? G.villagers.list.length : 8), now: () => count(S.counter('talk')) },
    fuel: { name: 'Fuel Finder', text: 'Collect all three fuel cells', item: 'pet:fox', reward: 'New pet: Fox',
      goal: () => L.FUEL_CELLS.length, now: () => S.fuelCount() },
    places: { name: 'Globetrotter', text: 'Visit every place on the island', item: 'hat:crown', reward: 'New hat: Crown',
      goal: () => L.ENTRANCES.length, now: () => L.ENTRANCES.filter(e => S.visited(e.id)).length },
    rides: { name: 'Road Tripper', text: 'Ride the car, train, boat and plane once each', item: 'hat:cap', reward: 'New hat: Cap',
      goal: () => RIDES.length, now: () => RIDES.filter(r => (S.counter('ride') || {})[r]).length },
    waypoints: { name: 'Pathfinder', text: 'Find every waypoint', item: 'hat:straw', reward: 'New hat: Straw hat',
      goal: () => L.WAYPOINTS.length, now: () => L.WAYPOINTS.filter(w => S.waypoint(w.id)).length },
    striker: { name: 'Striker', text: 'Kick the football 20 m from where it started', item: 'hat:beanie', reward: 'New hat: Beanie',
      goal: () => KICK_GOAL, now: () => +S.counter('kick') || 0, unit: ' m' },
    crates: { name: 'Crate Crusher', text: 'Smash 10 crates, barrels or fences with the car', item: 'backpack:big', reward: 'New backpack: Big',
      goal: () => CRATE_GOAL, now: () => +S.counter('smash') || 0 },
    night: { name: 'Night Owl', text: 'Be out on the island after 22:00', item: 'colours:night', reward: 'New colours: Night set',
      goal: () => 1, now: () => (S.counter('night') ? 1 : 0) },
  }
  const list = QUEST_IDS.map(id => Object.assign({ id }, DEFS[id]))
  const byItem = {}
  for (const q of list) byItem[q.item] = q

  const cheat = () => !!(S.demo || S.setting('godUnlocked'))
  const done = id => S.quest(id)
  const listeners = []
  const quests = {
    list, done, cheat,
    progress: id => { const q = DEFS[id], g = q.goal(); return [Math.min(g, done(id) ? g : q.now()), g] },
    questFor: item => byItem[item] || null,
    itemLocked: item => { const q = byItem[item]; return !!q && !cheat() && !done(q.id) },
    lockText: item => { const q = byItem[item]; return q ? q.text + ' to unlock' : '' },
    onChange: fn => { listeners.push(fn) },
  }
  G.quests = quests

  function complete(q) {
    if (!S.setQuest(q.id)) return
    G.ui.toast('Quest complete: ' + q.name, 'unlock')
    setTimeout(() => G.ui.toast(q.reward, 'unlock'), 900)
    for (const fn of listeners) fn(q)
  }

  // ---- event hooks ----
  G.on('talk', name => {
    const m = Object.assign({}, S.counter('talk') || {})
    if (!m[name]) { m[name] = 1; S.counter('talk', m) }
  })
  G.on('mode', id => {
    if (RIDES.indexOf(id) < 0) return
    const m = Object.assign({}, S.counter('ride') || {})
    if (!m[id]) { m[id] = 1; S.counter('ride', m) }
  })
  G.on('import', () => { for (const fn of listeners) fn(null) })

  // ---- polled observations (crates broken, football distance, night) ----
  let acc = 0, alive = null
  const observe = () => {
    const pr = G.props
    if (pr) {
      if (!alive) alive = pr.bodies.map(b => b.alive)
      let n = 0
      for (let i = 0; i < pr.bodies.length; i++) {
        const a = pr.bodies[i].alive
        if (alive[i] && !a) n++
        alive[i] = a
      }
      if (n) S.counter('smash', Math.min(CRATE_GOAL, (+S.counter('smash') || 0) + n))
      let best = +S.counter('kick') || 0
      for (const b of pr.balls) {
        if (b.kind !== 'football') continue
        const d = Math.min(KICK_GOAL, Math.floor(Math.hypot(b.x - b.hx, b.z - b.hz)))
        if (d > best) { best = d; S.counter('kick', d) }
      }
    }
    const c = G.clock
    if (c && P.scene === 'island' && (c.hour >= 22 || c.hour < 4) && !S.counter('night')) S.counter('night', 1)
  }
  G.addUpdater(dt => {
    acc += dt
    if (acc < 0.3) return
    acc = 0
    observe()
    for (const q of list) if (!done(q.id)) { const [n, g] = quests.progress(q.id); if (n >= g) complete(q) }
  })
}
