// Online play on the shared island: who is here, what we send, and the small UI (pill, picker, panel).
// Loaded by main.js only when online play is on. Losing the server never stops the game: it carries on as solo play.
import { createNet } from './net.js'
import { createRemote } from './remote.js'
import { gesture, rest, GESTURE_S } from './figure.js'
import { createNickname } from './nickname.js'
import { EMOTES, PHRASES, KO, PATTERNS, isName, newName, isNick, nameText } from './words.js'
import { addWords } from '../engine/i18n.js'
import { DEFAULT_LOOK } from '../engine/kit.js'

const SEND_EVERY = 200 // ms, so at most 5 position updates a second
const HIDDEN_LEAVE = 180000 // a tab in the background this long gives its place in the room back
const MODES = { walk: 0, car: 1, train: 2, boat: 3, plane: 4 }
const INSIDE = 6 // in the house of a personal island
const AWAY = 5 // on the planet or in the rocket: others do not see us
const LEAP = 4 // metres in one frame: no vehicle does that, so it was a teleport

function serverUrl() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return 'wss://w.devcol.net'
  const port = new URLSearchParams(location.search).get('wsport') // local tests only
  return 'ws://localhost:' + (/^\d{4,5}$/.test(port || '') ? port : 8787)
}

export function install(G) {
  addWords(KO, PATTERNS)
  const t = G.t, P = G.player, params = new URLSearchParams(location.search)
  const css = document.createElement('link')
  css.rel = 'stylesheet'; css.href = new URL('./online.css', import.meta.url).href
  document.head.append(css)

  let name = G.save.setting('online_name')
  if (!isName(name)) { name = newName(); G.save.setting('online_name', name) }
  let nick = '', askedAt = -1e9, sentAuth = '' // our nickname as the room shows it, when we last asked for it, and with which session
  const labels = new Map() // id -> name of everyone met on this connection, also after they left (results of a game)
  const auth = () => (G.account && G.account.token()) || ''
  const solo = () => !!G.save.setting('online_solo')
  // The personal island we are connected to instead of a public room: { id, key } when it is ours, { id } when visiting.
  // js/online/visit.js decides that. on(m) gets the island messages, ended(why) is told when the server ends it.
  let isle = null
  const sections = [] // more content for the panel: () => nodes
  const canSee = () => (isle ? P.scene === 'home' || P.scene === 'house' : P.scene === 'island')
  const remotes = new Map()
  const hiddenNames = new Set() // by name: ids change on every reconnect
  let skew = 0 // server clock - performance.now()
  let sentAt = 0
  let invited = /^p\d{1,2}$/.test(params.get('room') || '') ? params.get('room') : ''
  let told = false // the "cannot reach" notice was shown for this outage
  let holding = params.has('isle') || (() => { try { return !!sessionStorage.getItem('devcol-world-gate') } catch (e) { return false } })() // visit.js decides
  let most = 16
  let asleep = false // left because the tab was in the background

  // ---- what we send ----
  const last = { x: 0, y: 0, z: 0, h: 0, m: -1 } // as the server knows it
  const frame = { x: P.x, z: P.z }
  const stay = { x: P.x, y: P.y, z: P.z, h: P.h } // the last spot on the island, sent while away
  let nextSend = 0, leapt = false, jumped = false, force = false, resend = 0
  const r2 = v => Math.round(v * 100) / 100
  function spot() {
    const m = !canSee() || MODES[P.mode] === undefined ? AWAY : P.scene === 'house' ? INSIDE : MODES[P.mode]
    if (m !== AWAY) { stay.x = P.x; stay.y = P.y; stay.z = P.z; stay.h = P.h }
    return m
  }
  const packed = () => [r2(stay.x), r2(stay.y), r2(stay.z), r2(stay.h % (Math.PI * 2))]
  const remember = m => { last.x = stay.x; last.y = stay.y; last.z = stay.z; last.h = stay.h; last.m = m }
  function sendMove(now) {
    const m = spot()
    if (Math.hypot(P.x - frame.x, P.z - frame.z) > LEAP) leapt = true
    frame.x = P.x; frame.z = P.z
    if (net.state !== 'on') return
    // Alone in the room: nobody to tell, and it saves most of the server's quota. The next arrival gets a fresh position.
    if (!remotes.size && !G.online.always) { jumped = false; return }
    if (now < nextSend || now < resend) return
    const moved = Math.hypot(stay.x - last.x, stay.y - last.y, stay.z - last.z)
    if (!force && !jumped && m === last.m && moved < 0.04 && Math.abs(stay.h - last.h) < 0.04) return
    const msg = { t: 'move', m, p: packed(), k: Math.round(now) }
    if (jumped) msg.j = 1
    if (moved > LEAP && (leapt || force)) msg.tp = 1
    if (!net.send(msg)) return
    nextSend = now + SEND_EVERY
    remember(m); leapt = jumped = force = false
  }
  G.on('jump', () => { jumped = true })
  const outfit = () => ({ look: G.look ? G.look.get() : DEFAULT_LOOK, pet: (G.pet && G.pet.kind) || 'none' })
  let lookT = 0
  const lookChanged = () => { clearTimeout(lookT); lookT = setTimeout(() => net.send({ t: 'look', ...outfit() }), 600) }
  G.on('look', lookChanged); G.on('pet', lookChanged)

  // ---- what we receive ----
  function add(p) {
    if (remotes.has(p.id) || !isName(p.name)) return
    const r = createRemote(G, p, !!isle)
    r.hidden = hiddenNames.has(r.label)
    remotes.set(p.id, r); labels.set(p.id, r.label)
  }
  function clearRemotes() { for (const r of remotes.values()) r.dispose(); remotes.clear() }
  const net = createNet(serverUrl(), {
    hello() {
      clearTimeout(lookT)
      const m = spot()
      remember(m); sentAt = performance.now(); leapt = jumped = force = false; resend = 0; sentAuth = auth()
      return { t: 'join', name, ...outfit(), m, p: packed(), ...(isle && isle.join), ...(sentAuth && { auth: sentAuth }) }
    },
    message(m) {
      if (m.t === 'welcome') {
        const now = performance.now()
        skew = m.now + (now - sentAt) / 2 - now
        clearRemotes(); labels.clear()
        m.players.forEach(add)
        name = m.name; nick = isNick(m.nick) ? m.nick : ''
        if (auth() !== sentAuth) setTimeout(renick) // signed in or out while we were connecting
        if (invited && invited !== m.room) G.ui.toast('That room is full or empty now, so you joined another one.')
        invited = ''; most = m.max
        G.online.id = m.id
        if (isle) isle.on(m)
        G.emit('online-game', m)
        listChanged(); return
      }
      if (m.t === 'join') { add(m.p); force = true; listChanged(); return }
      if (m.t === 'isle' || m.t === 'owner' || m.t === 'water') { if (isle) isle.on(m); listChanged(); return }
      if (m.t === 'game') { G.emit('online-game', m); return }
      if (m.t === 'nick' && m.id === G.online.id) {
        const had = nick
        nick = isNick(m.nick) ? m.nick : ''
        if (had && !nick && performance.now() - askedAt > 5000) nickname.lost() // not our doing
        listChanged(); return
      }
      if (m.t === 'far') { force = true; resend = performance.now() + 1000; last.x = 1e6; return } // tp on the next try
      const r = remotes.get(m.id)
      if (!r) return
      if (m.t === 'leave') { r.dispose(); remotes.delete(m.id); listChanged() }
      else if (m.t === 'move') r.move(m)
      else if (m.t === 'nick') {
        r.rename(m.nick); labels.set(m.id, r.label)
        if (r.hidden) hiddenNames.add(r.label)
        listChanged()
      } else if (m.t === 'reported') {
        r.reported = !!m.ok
        note.textContent = t(m.ok ? 'Thank you. Names with several reports are hidden and reviewed.' : 'Could not send the report. Try again in a minute.')
        listChanged()
      } else if (m.t === 'look') r.dress(m.look, m.pet)
      else if (m.t === 'emote') r.emote(m.i)
      else if (m.t === 'say') r.say(m.i)
    },
    state(s, why) {
      G.emit('online-state', s)
      if (s === 'on') {
        G.clock && (G.clock.source = hour)
        if (told) { told = false; G.ui.toast('Connected again.') }
      } else {
        if (G.clock) G.clock.source = null
        clearRemotes()
        if (isle && s === 'off' && why && why !== 'version') { const was = isle; isle = null; setTimeout(() => was.ended(why)); return }
        if (why === 'version') G.ui.toast('The World was updated. Reload the page to play online.')
        else if (why && !told) { told = true; G.ui.toast(why === 'full' ? 'Every room is full. You can keep playing solo.' : 'Cannot reach other players. You can keep playing solo.') }
      }
      listChanged()
    },
  })
  const serverNow = () => performance.now() + skew
  const hour = () => { const day = G.clock.DAY_SECONDS * 1000; return (serverNow() % day) / day * 24 }

  // ---- our own emotes and phrases ----
  let act = -1, actT = 0, bubble = null, bubbleT = 0, actAt = -9999
  function express(kind, i) {
    const now = performance.now()
    if (now - actAt < 900) return // the server allows one a second
    actAt = now
    net.send({ t: kind, i })
    G.emit('sfx', kind)
    if (!canSee()) return
    if (kind === 'emote') { act = i; actT = 0 }
    const o = { scene: P.scene, x: P.x, y: P.y + 2.4, z: P.z, max: 60, text: '', sub: kind === 'emote' ? EMOTES[i][0] : PHRASES[i], cls: 'player me ' + kind }
    if (bubble) bubble.set(o); else bubble = G.ui.label3d('player-me', o)
    bubbleT = 4.5
  }
  const above = { x: 0, y: 0, z: 0 }
  function ownFigure(dt) {
    const pv = G.walker && G.walker.character.pivots
    if (act >= 0) {
      actT += dt
      const stop = actT > GESTURE_S || P.mode !== 'walk'
      rest(pv)
      if (stop) act = -1; else gesture(pv, act, actT)
    }
    if (!bubble) return
    bubbleT -= dt
    if (bubbleT <= 0 || !canSee()) { bubble.remove(); bubble = null; return }
    above.x = P.x; above.y = P.y + (P.mode === 'walk' ? 2.3 : 3.6); above.z = P.z
    bubble.set(above)
  }

  // Name tags are HTML and cost more than the figures (measured in stage 1), so only the nearest players carry one.
  const NAMED = G.input.touch || innerWidth < 760 ? 4 : 8
  let sortAt = 0
  function nameNearest(now) {
    if (now < sortAt) return
    sortAt = now + 300
    const far = r => (r.cur.x - P.x) ** 2 + (r.cur.z - P.z) ** 2 - (r.named ? 9 : 0) // a small bonus, so tags do not flicker
    ;[...remotes.values()].sort((a, b) => far(a) - far(b)).forEach((r, i) => { r.named = i < NAMED })
  }

  G.addUpdater(dt => {
    const now = performance.now()
    sendMove(now)
    nameNearest(now)
    for (const r of remotes.values()) r.update(dt, now)
    ownFigure(dt)
  })

  // ---- joining, leaving, background tabs ----
  function join() { if (!solo() && !holding && net.state === 'off') net.start(invited, isle && isle.id) }
  let hideT = 0
  document.addEventListener('visibilitychange', () => {
    clearTimeout(hideT)
    if (document.hidden) hideT = setTimeout(() => { if (net.state !== 'off' && !(isle && isle.key)) { asleep = true; net.stop() } }, HIDDEN_LEAVE)
    else if (asleep) { asleep = false; join() } else net.retryNow()
  })
  addEventListener('online', () => net.retryNow())
  addEventListener('pagehide', () => net.stop())
  addEventListener('pageshow', e => { if (e.persisted) join() })

  // ---- UI: pill (count + emote button), picker, panel ----
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag)
    for (const k in attrs || {}) { if (k.startsWith('on')) el[k] = attrs[k]; else el.setAttribute(k, attrs[k]) }
    el.append(...kids.flat())
    return el
  }
  const dot = h('i', { 'aria-hidden': 'true' }), count = h('span')
  const pill = h('button', { type: 'button', class: 'on-count', onclick: () => { pill.blur(); panel.open() } }, dot, count)
  const talk = h('button', { type: 'button', class: 'on-talk', 'aria-label': t('Emotes and phrases'), title: t('Emotes and phrases') + ' (T)', 'aria-expanded': 'false', onclick: () => { talk.blur(); toggle() } }, '💬')
  const pick = (kind, i) => () => { express(kind, i); toggle(false) }
  const picker = h('div', { class: 'on-picker', role: 'group', 'aria-label': t('Emotes and phrases') },
    h('div', { class: 'on-emotes' }, EMOTES.map((e, i) => h('button', { type: 'button', 'aria-label': t(e[1]), title: t(e[1]), onclick: pick('emote', i) }, e[0]))),
    h('div', { class: 'on-phrases' }, PHRASES.map((p, i) => h('button', { type: 'button', onclick: pick('say', i) }, t(p)))))
  picker.hidden = true
  const bar = h('div', { id: 'online' }, h('div', { class: 'on-bar' }, pill, talk), picker)
  document.getElementById('ui').append(bar)
  function toggle(v) {
    picker.hidden = v === undefined ? !picker.hidden : !v
    talk.setAttribute('aria-expanded', String(!picker.hidden))
    if (picker.hidden && picker.contains(document.activeElement)) document.activeElement.blur() // Space must jump again
  }
  addEventListener('keydown', e => {
    const f = e.target
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || G.ui.modalOpen || (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) return
    if (e.code === 'KeyT') toggle()
    else if (e.code === 'Escape') toggle(false)
  })
  document.getElementById('c').addEventListener('pointerdown', () => toggle(false))

  const inviteUrl = () => {
    const u = new URL(location.href)
    u.hash = ''; u.searchParams.delete('code'); u.searchParams.delete('lang')
    u.searchParams.delete('isle'); u.searchParams.delete('room')
    if (isle) u.searchParams.set('isle', isle.id); else u.searchParams.set('room', net.room)
    return u.toString()
  }
  function rename() { // the server gives names out at the door, so come in again
    name = newName(); G.save.setting('online_name', name)
    net.stop(); join(); render()
  }
  // The nickname lives on the server: after a change there, signing in or signing out, the room asks for it again.
  const renick = () => { const k = auth(); if (net.send({ t: 'nick', auth: k })) { sentAuth = k; askedAt = performance.now() } } // not connected yet: the welcome asks
  const nickname = createNickname(G, h, renick)
  G.on('account', renick)
  const panel = G.ui.createPanel('online', 'Online')
  const note = h('p', { class: 'msg', role: 'status' })
  function render() {
    const on = net.state === 'on', kids = []
    if (solo()) kids.push(h('p', null, t('Solo play is on. Nobody sees you and nothing is sent.')))
    else if (!on) kids.push(h('p', null, t(net.state === 'connecting' ? 'Connecting...' : 'You are on your own right now. Trying to reconnect.')))
    else {
      const link = h('code', { class: 'on-link' }, inviteUrl())
      const copy = h('button', { type: 'button', onclick: () => {
        const say = s => { note.textContent = t(s) }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link.textContent).then(() => say('Invite link copied.'), () => say('Select the link and copy it.'))
        else say('Select the link and copy it.')
      } }, t('Copy invite link'))
      const list = [...remotes.values()]
      kids.push(
        h('p', null, t('You appear as'), ' ', h('b', null, nick || nameText(name, G.lang)), ' ', nickname.button(), ' ', !nick && !isle && !(G.online.games && G.online.games.mine()) ? h('button', { type: 'button', class: 'ghost', id: 'on-rename', onclick: rename }, t('Another name')) : ''), nickname.note(),
        h('div', { class: 'row' }, link, copy), h('p', { class: 'small' }, t(isle ? 'Friends who open the link visit this island while its gate is open.' : 'Friends who open the link join this room while it has space.')), note,
        h('h3', null, t('Players here ' + (list.length + 1) + '/' + most)),
        list.length ? h('ul', { class: 'on-list' }, list.map(r => h('li', null, h('span', null, r.label),
          h('button', { type: 'button', class: 'ghost', 'aria-label': t(r.hidden ? 'Show' : 'Hide') + ' ' + r.label, onclick: () => {
            r.hidden = !r.hidden
            if (r.hidden) hiddenNames.add(r.label); else hiddenNames.delete(r.label)
            render()
          } }, t(r.hidden ? 'Show' : 'Hide')), r.nick ? h('button', { type: 'button', class: 'ghost on-report', 'aria-label': t(r.reported ? 'Reported' : 'Report name') + ' ' + r.label, ...(r.reported && { disabled: '' }), onclick: () => net.send({ t: 'report', id: r.id }) }, t(r.reported ? 'Reported' : 'Report name')) : '', isle && isle.key ? h('button', { type: 'button', class: 'ghost on-kick', 'aria-label': t('Send home') + ' ' + r.label, onclick: () => net.send({ t: 'kick', id: r.id }) }, t('Send home')) : ''))) : h('p', { class: 'small' }, t('Nobody else is here yet. Send a friend the invite link.')))
      if (list.length) kids.push(h('p', { class: 'small' }, t('Hidden players disappear only for you, until you reload the page.')))
    }
    for (const s of sections) kids.push(...s(h, render))
    const sw = h('button', { type: 'button', class: 'toggle' + (solo() ? ' on' : ''), role: 'switch', 'aria-checked': String(solo()), 'aria-label': t('Solo play'), onclick: () => { setSolo(!solo()); render() } }, t(solo() ? 'On' : 'Off'))
    kids.push(h('div', { class: 'row setting' }, h('span', null, t('Solo play')), sw))
    panel.body.replaceChildren(...kids)
  }
  panel.onOpen = () => { note.textContent = ''; render() }
  function setSolo(v) {
    G.save.setting('online_solo', v ? 1 : 0)
    if (v) { told = false; toggle(false); net.stop() } else join()
  }
  G.ui.addMenuButton({ id: 'online', label: 'Online', onClick: () => panel.open() })
  function listChanged() {
    const s = net.state
    bar.dataset.state = s
    count.textContent = s === 'on' ? String(remotes.size + 1) : t(s === 'connecting' ? 'Connecting...' : 'Solo')
    pill.setAttribute('aria-label', t('Online') + ': ' + count.textContent)
    if (panel.isOpen()) render()
  }

  G.online = {
    get state() { return net.state },
    get room() { return net.room },
    get count() { return net.state === 'on' ? remotes.size + 1 : 1 },
    get players() { return [...remotes.values()] },
    dots: () => (isle ? [] : [...remotes.values()].filter(r => !r.hidden && r.kind !== 'away').map(r => r.cur)),
    id: '', always: false, // always = send our position even when nobody else is here (a game is on)
    sections, refresh: listChanged, send: o => net.send(o), get isle() { return isle }, get name() { return name }, get nick() { return nick },
    nameOf: (id, generated) => labels.get(id) || nameText(generated, G.lang), // for lists that only have the generated name
    // Go to an opened personal island { id, key?, join, on, ended }, or back to a public room (null).
    enter(to) { holding = false; net.stop(); isle = to; most = 16; told = false; join(); listChanged() },
    openPanel: () => panel.open(),
    get held() { return holding }, // waiting for visit.js to say where to go
    now: serverNow, express, join, leave: () => net.stop(),
  }
  listChanged()
  if (holding) return
  if (solo()) { if (invited) G.ui.toast('Solo play is on. Turn it off under Online to join your friend.') } else join()
}
