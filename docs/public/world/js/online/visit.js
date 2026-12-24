// Opening the personal island to friends, and visiting one (server: src/island.ts in devcol-world-server).
// The gate is open only while its owner is on the island. The owner's own save stays the only real copy: the server shows
// visitors what we send, and tells us when somebody watered a crop.
import { addWords } from '../engine/i18n.js'
import { KO, PATTERNS } from './visit-words.js'
import { ITEM, help, helpable } from '../home/data.js'
import { nameText } from './words.js'

const GATE_KEY = 'devcol-world-gate' // sessionStorage: { id, key } so that a reload does not close the gate
const WHO_KEY = 'devcol-world-visitor'
const ID = /^[A-Za-z0-9_-]{22}$/
const SEND_AFTER = 1500

const read = (s, k) => { try { return window[s].getItem(k) || '' } catch (e) { return '' } }
const keep = (s, k, v) => { try { if (v) window[s].setItem(k, v); else window[s].removeItem(k) } catch (e) { /* this page only */ } }

export function install(G) {
  const N = G.online, H = G.home, P = G.player, t = G.t
  const params = new URLSearchParams(location.search), link = params.get('isle') || ''
  if (link) { const u = new URL(location.href); u.searchParams.delete('isle'); history.replaceState(null, '', u) } // a reload is not another visit
  if (!H) { if (N.held) N.enter(null); return }
  addWords(KO, PATTERNS)
  const S = H.store, atHome = () => P.scene === 'home' || P.scene === 'house'
  const solo = () => !!G.save.setting('online_solo')
  let ownerHere = false, busy = false, note = '', timer = 0, last = '', helped = 0

  // ---- our own gate ----
  const opened = () => !!(N.isle && N.isle.key)
  const shown = () => ({ plots: S.d.plots, out: S.d.out, room: S.d.room, paint: S.d.paint })
  function tell() { // visitors see changes about a second later
    clearTimeout(timer); timer = 0
    if (!opened()) return
    const s = JSON.stringify(shown())
    if (s !== last && N.send({ t: 'isle', isle: shown() })) last = s
  }
  const changed = () => { if (opened() && !timer) timer = setTimeout(tell, SEND_AFTER) }
  G.on('home', changed); G.on('home-replaced', changed)
  const nameOf = id => { const r = N.players.find(q => q.id === id); return r ? nameText(r.name, G.lang) : t('A friend') }

  function host(gate) {
    keep('sessionStorage', GATE_KEY, JSON.stringify(gate))
    last = ''
    N.enter({
      ...gate, join: { key: gate.key },
      on(m) {
        if (m.t === 'welcome') tell()
        if (m.t !== 'water') return
        const p = S.d.plots[m.i], day = S.today()
        if (!helpable(p, day)) return
        help(p, day); S.changed()
        G.ui.toast(nameOf(m.id) + ' watered your ' + ITEM[p.c].name + ': one more to harvest!'); G.emit('sfx', 'water')
      },
      ended(why) { keep('sessionStorage', GATE_KEY, ''); G.ui.toast(why === 'replaced' ? 'Your gate is open in another tab.' : 'Your island gate is closed.'); N.enter(null) },
    })
  }
  async function open() {
    if (busy) return
    busy = true; note = ''; N.refresh()
    const r = await G.account.call('POST', '/island', { isle: shown() })
    busy = false
    if (r.ok && atHome() && H.isle.mine()) host(r.data)
    else if (r.ok) note = '' // left the island meanwhile: the server closes a gate nobody came to
    else note = r.status === 401 ? 'Sign in again to open your island.' : 'Could not open the gate. Please try again.'
    N.refresh()
  }
  function shut() {
    N.send({ t: 'shut' })
    keep('sessionStorage', GATE_KEY, '')
    N.enter(null)
  }

  // ---- visiting ----
  const visiting = () => !!N.isle && !N.isle.key
  function visitor() { // tells a removed visitor apart from a new one; means nothing anywhere else
    let w = read('localStorage', WHO_KEY)
    if (!ID.test(w)) { w = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22); keep('localStorage', WHO_KEY, w) }
    return w
  }
  async function goHome() { // back to the main island, then forget the other island
    if (atHome()) for (let i = 0; i < 40 && !await H.isle.leave(); i++) await new Promise(r => setTimeout(r, 100)) // another scene change may be running
    H.isle.show(null)
  }
  function visit(id) {
    let arrived = false
    N.enter({
      id, join: { who: visitor() },
      on(m) {
        if (m.t === 'welcome' || m.t === 'isle') H.isle.show(m.isle)
        if (m.t === 'welcome') {
          ownerHere = !!m.owner
          if (!arrived) { arrived = true; H.isle.go().then(() => G.ui.hint('You are visiting a friend\'s island. Look around, and water their crops: each one you water gives them one more to harvest.')) }
        } else if (m.t === 'owner') {
          ownerHere = !!m.id
          G.ui.toast(ownerHere ? 'The owner is back.' : 'The owner lost the connection. The island closes in a minute unless they return.')
        }
      },
      ended(why) {
        G.ui.toast({ full: 'That island is full right now.', kicked: 'The owner sent you home. You can visit again when they open a new gate.' }[why] || (arrived ? 'The island gate was closed.' : 'That island is closed. Ask your friend for a new link.'))
        if (arrived) goHome()
        N.enter(null)
      },
    })
  }
  H.canHelp = i => visiting() && ownerHere && N.state === 'on' && helpable(H.isle.view && H.isle.view.plots[i], S.day)
  H.help = i => {
    const now = performance.now()
    if (now - helped < 700 || !H.canHelp(i) || !N.send({ t: 'water', i })) return
    helped = now
    G.emit('sfx', 'water')
  }
  H.leaveVisit = () => { N.enter(null); goHome() }

  // Leaving by any way (boat, map, menu) ends the visit, or closes our gate.
  G.on('scene', () => {
    if (atHome()) { N.refresh(); return }
    if (opened()) { shut(); G.ui.toast('You left, so your island gate is closed.') } else if (visiting() && H.isle.view) { N.enter(null); H.isle.show(null) }
  })

  // ---- panel and signpost ----
  N.sections.push((h, render) => {
    if (visiting()) return [h('div', { class: 'row' }, h('button', { type: 'button', id: 'visit-leave', onclick: H.leaveVisit }, t('Leave this island')))]
    if (!atHome() || !H.isle.mine()) return []
    const kids = [h('h3', null, t('Your island'))]
    if (opened()) kids.push(h('p', null, t('Your gate is open. It closes when you leave the island.')), h('div', { class: 'row' }, h('button', { type: 'button', id: 'gate-shut', onclick: () => { shut(); G.ui.toast('Your island gate is closed.') } }, t('Close the gate'))))
    else if (solo()) kids.push(h('p', null, t('Turn solo play off to invite friends.')))
    else if (!G.account) kids.push(h('p', null, t('Opening your island is not available here.')))
    else if (!G.account.signedIn) kids.push(h('p', null, t('Sign in to open your island to friends. They do not need an account.')), h('div', { class: 'row' }, h('button', { type: 'button', id: 'gate-in', onclick: G.account.signIn }, t('Sign in with Discord'))))
    else kids.push(h('p', null, t('Open the gate and share the link. Up to 7 friends can look around and water your crops. They cannot move or take anything.')), h('div', { class: 'row' }, h('button', { type: 'button', id: 'gate-open', ...(busy && { disabled: '' }), onclick: () => { open().then(render) } }, t(busy ? 'Opening...' : 'Open the gate'))))
    if (note) kids.push(h('p', { class: 'msg', role: 'status' }, t(note)))
    return kids
  })
  {
    const K = G.kit, B = G.L.ISLE.boat, x = B.x - 3, z = B.z - 1.5, y = H.isle.ground.home.heightAt(x, z), g = K.grp(G.scenes.home, x, y, z, 0.5)
    K.add(g, K.cyl(0.07, 0.09, 1.7, 6), '#8a6038', 0, 0.85, 0)
    K.add(g, K.box(1.3, 0.55, 0.1), '#fff3dc', 0, 1.45, 0.05); K.add(g, K.box(1.4, 0.12, 0.16), '#e2574c', 0, 1.78, 0.05)
    H.isle.ground.home.colliders.push({ x, z, r: 0.35 })
    G.interact.add({ id: 'gate', scene: 'home', x, z, y, r: 1.6, enabled: () => H.isle.mine() && !(H.deco && H.deco.on), label: () => (opened() ? 'Friends on your island' : 'Invite friends'), onUse: () => N.openPanel() })
  }

  // ---- arriving by link, or after a reload with the gate open ----
  let gate = null
  try { gate = JSON.parse(read('sessionStorage', GATE_KEY)) } catch (e) { /* none */ }
  if (link) {
    if (!ID.test(link)) { G.ui.toast('That island is closed. Ask your friend for a new link.'); N.enter(null) } else if (solo()) { G.ui.toast('Solo play is on. Turn it off under Online and open the link again.'); N.enter(null) } else visit(link)
  } else if (gate && ID.test(gate.id) && gate.key && !solo()) H.isle.go().then(() => host(gate))
  else if (N.held) N.enter(null)
}
