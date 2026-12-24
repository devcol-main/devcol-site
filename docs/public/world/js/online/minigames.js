// Car race on the ring road and tag around the plaza: signs, on-screen bar, gates, results and coins.
// The rules are in games.js. The server referees a game with others; a race alone runs here and needs no connection.
import { addWords } from '../engine/i18n.js'
import { KO, PATTERNS } from './minigame-words.js'
import * as R from './games.js'
import { nameText } from './words.js'
import { LIMIT } from '../home/data.js'

const BEST = 'race_best' // a preference on this device, milliseconds
const time = ms => { const s = Math.floor(ms / 100) / 10; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0') }

export function install(G) {
  addWords(KO, PATTERNS)
  const N = G.online, P = G.player, K = G.kit, L = G.L, t = G.t, island = G.scenes.island
  const h = (tag, attrs, ...kids) => { const n = document.createElement(tag); for (const k in attrs || {}) { if (k.startsWith('on')) n[k] = attrs[k]; else n.setAttribute(k, attrs[k]) } n.append(...kids.flat()); return n }
  const games = { race: null, tag: null }
  let alone = null // our own race without the server
  let was = {}, spot = null, shownN = -1, counted = 0, result = null, hidden = 0
  const now = () => N.now(), me = s => (s === alone ? 'me' : N.id)
  const all = () => [alone, games.race, games.tag]
  const mine = () => all().find(s => R.playing(s, me(s))) || null
  const entry = s => s.who.find(w => w.id === me(s))
  const canPlay = g => P.scene === 'island' && (P.mode === 'walk' || P.mode === 'car') && (g === 'tag' || G.has('car'))
  const nameOf = w => (w.id === N.id || w.id === 'me' ? t('You') : nameText(w.name, G.lang))

  // ---- joining and leaving ----
  function play(g) {
    if (mine()) return
    if (N.state !== 'on') { G.ui.toast('Cannot reach other players. You can keep playing solo.'); return }
    N.send({ t: 'play', g })
  }
  function playAlone() {
    if (mine()) return
    was.race = null
    alone = R.lobby('race', 'me', N.name, now(), 0)
    alone = R.tick(alone, now(), 0)
    change(alone)
  }
  function quit() {
    const s = mine()
    if (!s) return
    if (s === alone) { alone = null; was.race = null; clear() } else N.send({ t: 'quit' })
  }

  // ---- what changes ----
  function change(s) { // called with every new state of a game we may be in
    const g = s.g, my = entry(s), before = was[g] || {}
    was[g] = { phase: s.phase, it: s.it, in: !!my, n: my ? my.n : 0 }
    if (!my) { if (before.in && g === 'tag') clear(); return }
    if (s.phase === 'run' && before.phase !== 'run') begin(s)
    if (s.phase === 'run' && g === 'race') {
      if (my.n > (before.n || 0)) G.emit('sfx', my.ms ? 'finish' : 'waypoint')
      if (my.ms && !before.ended) { was[g].ended = true; dressGates(null) } else if (before.ended) was[g].ended = true
      if (my.out) { clear(); G.ui.toast('You left the race.') }
    }
    if (s.phase === 'run' && g === 'tag' && before.phase === 'run' && s.it !== before.it) {
      G.emit('sfx', 'tag')
      G.ui.toast(s.it === N.id ? 'You are it! Tag someone.' : before.it === N.id ? 'Tagged! Now run.' : nameText((s.who.find(w => w.id === s.it) || my).name, G.lang) + ' is it!')
    }
    if (s.phase === 'done' && before.phase !== 'done') end(s, my)
  }
  function begin(s) {
    if (!canPlay(s.g)) { quit(); G.ui.toast('The game started without you.'); return }
    result = null; counted = 0
    const i = s.who.indexOf(entry(s))
    N.always = true
    for (const id of ['race', 'tag']) if (panels[id].isOpen()) panels[id].close()
    if (s.g === 'race') {
      spot = R.grid(i)
      G.car.place(spot.x, spot.z, spot.h)
      if (P.mode !== 'car') G.setMode('car')
      dressGates(s)
    } else {
      spot = R.circle(i, s.who.length)
      G.setMode('walk', { x: spot.x, z: spot.z, h: spot.h })
      if (!arena) { arena = K.groundRing(R.ARENA.r, '#ff6b5c', G.heightAt, R.ARENA.x, R.ARENA.z, {}); island.add(arena) }
      arena.visible = true
    }
  }
  function clear() { spot = null; N.always = false; dressGates(null); if (arena) arena.visible = false; crown.visible = false; count.hidden = true }
  function end(s, my) {
    clear()
    if (s.few) { G.ui.toast('Tag needs at least 3 players.'); return }
    if (my.out) return
    const list = R.ranking(s), place = list.indexOf(my) + 1
    let line = ''
    if (s.g === 'race') {
      const best = +G.save.setting(BEST) || 0, first = !best || my.ms < best
      if (my.ms && first) G.save.setting(BEST, my.ms)
      line = my.ms ? (first ? 'New best time!' : 'Your best: ' + time(best)) : ''
      pay(R.prize(s, my.id, first))
    } else pay(R.prize(s, my.id))
    if (place === 1) G.emit('sfx', 'finish')
    result = { until: now() + 12000, title: s.g === 'race' && list.length === 1 ? 'Finished: ' + time(my.ms) : list.length === 1 ? 'Everyone else left.' : 'You came ' + place + '/' + list.length, line,
      rows: list.length > 1 ? list.map((w, i) => [i + 1 + '. ' + nameOf(w), s.g === 'tag' ? time(w.ms) : w.ms ? time(w.ms) : '–']) : [], note: s.g === 'tag' && list.length > 1 ? 'Least time being it wins.' : '' }
  }
  function pay(n) {
    const S = G.home && G.home.store
    if (!S || !n) return
    S.today()
    const got = Math.min(n, LIMIT.mini - S.d.mini)
    if (got <= 0) { G.ui.toast('You earned all game coins for today. You can keep playing.'); return }
    S.d.mini += got; S.earn(got)
    G.ui.toast('+' + got + ' coins'); G.emit('sfx', 'coin')
  }
  G.on('online-game', m => {
    if (m.t === 'welcome') { // a new connection is a new player: whatever we were in goes on without us
      for (const g of ['race', 'tag']) { games[g] = (m.games && m.games[g]) || null; was[g] = null }
      return
    }
    games[m.g] = m.s
    if (m.s) change(m.s); else was[m.g] = null
  })
  G.on('online-state', s => {
    if (s === 'on') return
    const lost = mine() && mine() !== alone
    games.race = games.tag = null; was.tag = null; if (!alone) was.race = null
    if (lost) { clear(); G.ui.toast('The connection was lost, so the game ended for you.') }
  })
  G.on('scene', () => { if (P.scene !== 'island') quit() })
  G.on('mode', m => {
    const s = mine()
    if (!s || s.phase !== 'run') return
    if (m !== (s.g === 'race' ? 'car' : 'walk')) quit()
  })

  // ---- things in the world ----
  let arena = null
  const gates = [0, 1].map(i => {
    const g = new G.THREE.Group(), m = K.add(g, K.torus(5.4, 0.32, 8, 28), K.glow(i ? '#fff3dc' : '#ffcf4a', i ? 0.25 : 0.9), 0, 1.2, 0)
    m.castShadow = false; g.visible = false; island.add(g)
    return g
  })
  function dressGates(s) {
    const my = s && entry(s)
    shownN = my ? my.n : -1
    gates.forEach((g, i) => {
      const n = shownN + 1 + i
      g.visible = !!my && n <= R.TOTAL
      if (!g.visible) return
      const q = R.gate(n); g.position.set(q.x, G.heightAt(q.x, q.z), q.z); g.rotation.y = q.h
    })
  }
  const crown = new G.THREE.Group() // above whoever is it
  { const m = K.add(crown, K.cone(0.42, 0.8, 4), K.glow('#ff4d3d', 0.9), 0, 0, 0); m.rotation.x = Math.PI; m.castShadow = false }
  crown.visible = false; island.add(crown)

  const signpost = (x, z, ry, colour) => {
    const g = K.grp(island, x, G.heightAt(x, z), z, ry)
    for (const s of [-0.75, 0.75]) K.add(g, K.cyl(0.08, 0.1, 2, 6), '#8a6038', s, 1, 0)
    K.add(g, K.box(2.1, 1, 0.12), '#fff3dc', 0, 1.6, 0.04); K.add(g, K.box(2.2, 0.16, 0.2), colour, 0, 2.15, 0.04)
    G.addCollider(x, z, 0.8)
    return g
  }
  const line = R.gate(0), side = { x: Math.cos(line.h), z: -Math.sin(line.h) }
  const out = Math.hypot(line.x + side.x - L.RING_ROAD.x, line.z + side.z - L.RING_ROAD.z) > Math.hypot(line.x - L.RING_ROAD.x, line.z - L.RING_ROAD.z) ? 1 : -1
  { // the arch over the start line
    const g = K.grp(island, line.x, G.heightAt(line.x, line.z), line.z, line.h)
    for (const s of [-1, 1]) { K.add(g, K.cyl(0.2, 0.24, 5.4, 8), '#e2574c', s * 5, 2.7, 0); G.addCollider(line.x + side.x * s * 5, line.z + side.z * s * 5, 0.4) }
    K.add(g, K.box(10.4, 1, 0.3), '#fff9ee', 0, 5.1, 0)
    for (let i = 0; i < 10; i++) for (const y of [4.85, 5.35]) if ((i + (y > 5 ? 1 : 0)) % 2) K.add(g, K.box(1, 0.5, 0.34), '#2b3348', i - 4.5, y, 0).castShadow = false
  }
  const raceAt = { x: line.x + side.x * out * 8.5, z: line.z + side.z * out * 8.5 }, tagAt = { x: 12.5, z: 60 }
  { const g = signpost(raceAt.x, raceAt.z, line.h - out * Math.PI / 2, '#e2574c'); for (let i = 0; i < 6; i++) K.add(g, K.box(0.24, 0.24, 0.04), i % 2 ? '#2b3348' : '#ffffff', -0.6 + i * 0.24, 1.6 + (i % 2 ? 0.12 : -0.12), 0.12) }
  { const g = signpost(tagAt.x, tagAt.z, -2.2, '#5aa9e6'); K.add(g, K.cyl(0.26, 0.26, 0.05, 16), '#ff4d3d', -0.35, 1.6, 0.12).rotation.x = Math.PI / 2; K.add(g, K.cyl(0.26, 0.26, 0.05, 16), '#5aa9e6', 0.35, 1.6, 0.12).rotation.x = Math.PI / 2 }
  const free = () => !mine()
  const sx = raceAt.x - side.x * out * 1.8, sz = raceAt.z - side.z * out * 1.8
  G.interact.add({ id: 'race', x: sx, z: sz, r: 2.6, modes: ['walk', 'car'], ring: '#ffcf4a', enabled: free, label: 'Car race', onUse: () => panels.race.open() })
  G.interact.add({ id: 'tag', x: tagAt.x - 1.4, z: tagAt.z - 1.1, r: 2, ring: '#ffcf4a', enabled: free, label: 'Game of tag', onUse: () => panels.tag.open() })

  // ---- panels at the signs ----
  const panels = { race: G.ui.createPanel('race', 'Car race'), tag: G.ui.createPanel('tag', 'Game of tag') }
  const button = (id, label, fn) => h('button', { type: 'button', id, onclick: fn }, t(label))
  const together = g => {
    const s = games[g]
    if (N.state !== 'on') return h('p', { class: 'small' }, t('You are not connected to other players right now.'))
    if (s && s.phase === 'run') return h('p', { class: 'small' }, t('A game is on right now. Wait for the next one.'))
    return h('div', { class: 'row' }, button(g + '-with', s && s.phase === 'lobby' ? 'Join the game' : g === 'race' ? 'Race with others' : 'Start a game', () => { play(g); panels[g].close() }))
  }
  panels.race.onOpen = () => {
    const best = +G.save.setting(BEST) || 0, kids = [h('p', null, t('Two laps of the ring road, through the yellow rings. Up to 6 drivers.'))]
    if (best) kids.push(h('p', null, h('b', null, t('Your best: ' + time(best)))))
    if (!G.has('car')) kids.push(h('p', null, t('You need the car first. Walk to the Garage nearby to get it.')))
    else kids.push(h('div', { class: 'row' }, button('race-alone', 'Race alone', () => { panels.race.close(); playAlone() })), together('race'))
    panels.race.body.replaceChildren(...kids, h('p', { class: 'small' }, t('Games give a few coins, up to 200 a day.')))
  }
  panels.tag.onOpen = () => panels.tag.body.replaceChildren(
    h('p', null, t('One player is it and tags the others by touching them. After 3 minutes, whoever was it for the shortest time wins.')),
    h('p', null, t('3 to 8 players. Stay inside the red ring: leaving it makes you it.')), together('tag'), h('p', { class: 'small' }, t('Games give a few coins, up to 200 a day.')))

  // ---- the bar at the top, and the countdown ----
  const title = h('b'), sub = h('small'), rows = h('ol'), btn = h('button', { type: 'button' })
  const bar = h('div', { id: 'game-bar', role: 'status', 'aria-live': 'off' }, h('div', null, title, sub, rows), btn)
  const count = h('div', { id: 'game-count', 'aria-hidden': 'true' })
  bar.hidden = count.hidden = true
  document.getElementById('ui').append(bar, count)
  let act = null
  btn.onclick = () => { btn.blur(); if (act) act() }
  const seen = {}
  let tall = ''
  function show(key, a, b, label, fn, list) {
    act = fn
    if (seen.a === a && seen.b === b && seen.key === key) return
    if (seen.key !== key) { btn.hidden = !label; if (label) btn.textContent = t(label); rows.replaceChildren(...(list || []).map(r => h('li', null, h('span', null, r[0]), h('span', null, r[1])))); bar.className = key.split(':')[0] }
    Object.assign(seen, { a, b, key }); title.textContent = t(a); sub.textContent = b ? t(b) : ''; bar.hidden = false
    if (tall !== key) { tall = key; document.body.classList.add('has-game'); document.body.style.setProperty('--game-h', bar.offsetHeight + 'px') } // messages move below it
  }
  function draw() {
    const T = now(), s = mine()
    if (s && s.phase === 'lobby') { show('lobby:' + s.g, (s.g === 'race' ? 'Race starts in ' : 'Tag starts in ') + Math.max(0, Math.ceil((s.at - T) / 1000)), s.who.length + (s.who.length === 1 ? ' player' : ' players') + (s.g === 'tag' && s.who.length < 3 ? ', 3 needed' : ''), 'Leave', quit); return }
    if (s && s.phase === 'run') {
      const my = entry(s), run = Math.max(0, T - s.at)
      if (s.g === 'race') {
        const pos = R.ranking(s).indexOf(my) + 1
        show('run:race', time(run), 'Lap ' + Math.min(R.COURSE.laps, Math.floor(my.n / R.COURSE.gates) + 1) + '/' + R.COURSE.laps + (s.who.length > 1 ? ' · ' + pos + '/' + s.who.length : ''), 'Leave', quit)
      } else {
        const far = Math.hypot(P.x - R.ARENA.x, P.z - R.ARENA.z) > R.ARENA.r - 4, it = s.who.find(w => w.id === s.it)
        show('run:tag' + (s.it === N.id ? 'it' : ''), s.it === N.id ? 'You are it!' : it ? nameText(it.name, G.lang) + ' is it' : 'Tag', time(Math.max(0, s.due - T)).slice(0, -2) + (far ? ' · ' + t('Stay inside the ring') : ''), 'Leave', quit)
      }
      return
    }
    const mineRun = games.race && games.race.phase === 'run' && entry(games.race)
    if (mineRun && mineRun.ms) { show('wait', 'Finished: ' + time(mineRun.ms), 'Waiting for the others'); return }
    if (result && T < result.until) { show('result:' + result.until, result.title, [result.line, result.note].filter(Boolean).map(t).join(' '), 'Close', () => { result = null }, result.rows); return }
    const open = ['race', 'tag'].map(g => games[g]).find(q => q && q.phase === 'lobby' && q.at !== hidden)
    if (open && canPlay(open.g)) { show('ask:' + open.at, (open.g === 'race' ? 'Race starts in ' : 'Tag starts in ') + Math.max(0, Math.ceil((open.at - T) / 1000)), nameText(open.who[0].name, G.lang) + (open.who.length > 1 ? ' +' + (open.who.length - 1) : ''), 'Join', () => play(open.g)); return }
    if (!bar.hidden) { bar.hidden = true; seen.key = tall = ''; document.body.classList.remove('has-game') }
  }

  let drawT = 0
  G.addUpdater(dt => {
    if (alone) {
      const T = now(), before = JSON.stringify(alone)
      R.moved(alone, 'me', P.x, P.z, P.mode === 'car' ? 1 : 0, T, () => null, 0)
      alone = R.tick(alone, T, 0)
      if (!alone || alone.phase === 'done') { if (alone) change(alone); alone = null; was.race = null } // the result needs to know which one was ours else if (JSON.stringify(alone) !== before) change(alone)
    }
    const s = mine()
    if (s && s.phase === 'run') {
      const T = now(), left = Math.ceil((s.at - T) / 1000)
      if (T < s.at && spot) { // held at the start
        if (s.g === 'race') G.car.place(spot.x, spot.z, spot.h); else G.walker.place(spot.x, spot.z, spot.h)
        if (left <= 3 && left !== counted) { counted = left; count.textContent = left; count.hidden = false; G.emit('sfx', 'count') }
      } else if (spot) { spot = null; count.textContent = t('Go!'); G.emit('sfx', 'go'); setTimeout(() => { count.hidden = true }, 800) }
      if (s.g === 'race') { if (entry(s).n !== shownN) dressGates(s); gates[0].children[0].rotation.z = G.time } else {
        const r = s.it === N.id ? null : N.players.find(q => q.id === s.it), at = s.it === N.id ? P : r && r.cur
        crown.visible = !!at
        if (at) { crown.position.set(at.x, at.y + 3.1 + Math.sin(G.time * 5) * 0.12, at.z); crown.rotation.y = G.time * 3 }
      }
    }
    if ((drawT -= dt) <= 0) { drawT = 0.1; draw() }
  })
  N.games = { get race() { return alone || games.race }, get tag() { return games.tag }, play, playAlone, quit, mine }
}
