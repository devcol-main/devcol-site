// Optional Discord sign-in: exploration progress and the personal island follow the player to other devices.
// Loaded by main.js only while switched on, after js/home. Server: src/account.ts in devcol-world-server.
//
// Exploration progress only ever grows, so both copies are merged without asking. The island cannot be merged: when it was
// changed here and elsewhere since the last sync, the player picks one copy (dates and contents are shown).
// SYNC_KEY remembers which server copy (`rev`) this browser's island (`at`) was last equal to.
import { addWords } from '../engine/i18n.js'
import { KO, PATTERNS } from './words.js'

const TOKEN_KEY = 'devcol-world-session', SYNC_KEY = 'devcol-world-sync', TX_KEY = 'devcol-world-signin'
const PUSH_AFTER = 10000, RETRY = [30000, 60000, 180000, 600000]
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)

function apiUrl() {
  if (!LOCAL) return 'https://w.devcol.net'
  const port = new URLSearchParams(location.search).get('wsport') // local tests only
  return 'http://localhost:' + (/^\d{4,5}$/.test(port || '') ? port : 8787)
}
const mem = {}
const store = (kind, k, v) => { // storage may be blocked: then it lasts until the page closes
  try { const s = window[kind]; if (v === undefined) return s.getItem(k) || ''; if (v) s.setItem(k, v); else s.removeItem(k) } catch (e) { if (v === undefined) return mem[k] || ''; mem[k] = v }
  return v
}
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export function install(G) {
  if (G.save.demo) return // a demo must never overwrite real progress
  addWords(KO, PATTERNS)
  const t = G.t, API = apiUrl(), home = () => G.home && !G.home.store.locked ? G.home.store : null
  const token = () => store('localStorage', TOKEN_KEY)
  const sync = () => { try { const s = JSON.parse(store('localStorage', SYNC_KEY)); return { rev: s.rev | 0, at: +s.at || 0 } } catch (e) { return { rev: 0, at: 0 } } }
  const setSync = (rev, at) => store('localStorage', SYNC_KEY, JSON.stringify({ rev, at }))
  let busy = false, line = '', bad = false, sure = false, box = null
  let ready = false // nothing is sent before the server's copy has been seen once
  let timer = 0, tries = 0, sent = '', seenAt = 0, choice = null, running = null

  async function call(method, path, body, keepalive) {
    const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 10000)
    try {
      const headers = {}, tk = token()
      if (tk) headers.Authorization = 'Bearer ' + tk
      if (body) headers['Content-Type'] = 'application/json'
      const r = await fetch(API + path, { method, headers, body: body && JSON.stringify(body), credentials: 'omit', cache: 'no-store', keepalive: !!keepalive, signal: stop.signal })
      return { status: r.status, ok: r.ok, data: await r.json().catch(() => null) }
    } catch (e) { return { status: 0, ok: false, data: null } } finally { clearTimeout(limit) }
  }
  const say = (s, isBad) => { line = s; bad = !!isBad; draw() }
  const trouble = r => say(r.status === 429 ? 'Too many requests. Trying again later.' : 'Could not reach the save server. Everything is still saved on this device.', true)
  function signedOut(s) {
    clearTimeout(timer); timer = 0; ready = false; sent = ''; choice = null; sure = false
    store('localStorage', TOKEN_KEY, ''); store('localStorage', SYNC_KEY, '')
    say(s || '', !!s); G.emit('account')
  }

  // ---- syncing ----
  // One job at a time, so two answers never cross.
  function queue(job) { running = (running || Promise.resolve()).then(job).catch(e => console.error('sync failed', e)); return running }
  function later(ms) { if (!token() || !ready || choice || (timer && ms === undefined)) return; clearTimeout(timer); timer = setTimeout(() => { timer = 0; queue(push) }, ms === undefined ? PUSH_AFTER : ms) }
  function again(r) { trouble(r); later(RETRY[Math.min(tries++, RETRY.length - 1)]) }
  const untouched = d => d.coins === 100 && !Object.keys(d.bag).length && !Object.keys(d.book).length && !d.out.length && !d.room.length && d.plots.length === 6 && d.plots.every(p => !p)

  function news() { // what the server does not have yet
    const body = {}, h = home(), code = G.save.exportCode()
    if (code !== sent) body.code = code
    if (h && h.d.at !== sync().at && !(untouched(h.d) && !sync().rev)) { body.home = h.d; body.base = sync().rev }
    return body.code || body.home ? body : null
  }
  async function push() {
    const body = token() && ready && !choice ? news() : null
    if (!body) return
    const at = body.home && body.home.at, r = await call('PUT', '/save', body)
    if (!token()) return
    if (r.ok) {
      tries = 0
      if (body.code) sent = body.code
      if (body.home) setSync(r.data.rev, at)
      say('')
      if (news()) later()
    } else if (r.status === 401) signedOut('Signed out. Sign in again to keep syncing.')
    else if (r.status === 409) { if (body.code) sent = body.code; settle(r.data) } else if (r.status === 400) say('The save server did not accept this. Reload the page and try again.', true)
    else again(r)
  }
  async function pull() {
    if (!token() || choice) return
    const r = await call('GET', '/save')
    if (!token()) return
    if (r.status === 401) { signedOut('Signed out. Sign in again to keep syncing.'); return }
    if (!r.ok) { trouble(r); clearTimeout(timer); timer = setTimeout(() => { timer = 0; queue(pull) }, RETRY[Math.min(tries++, RETRY.length - 1)]); return }
    tries = 0; seenAt = Date.now()
    if (r.data.code) { sent = r.data.code; G.save.importCode(sent) }
    ready = true
    say('')
    settle(r.data)
  }
  // Decide between the island here and the one on the server ({ home, rev, at }).
  function settle(o) {
    const h = home(), me = sync()
    if (h && o.home && o.rev !== me.rev) {
      if (o.home.at === h.d.at) setSync(o.rev, o.home.at) // the same copy: our last answer got lost
      else if (h.d.at === me.at || untouched(h.d)) take(o)
      else { choice = o; ask.open(); draw(); return }
    } else if (!o.home && me.rev) setSync(0, 0) // deleted from another device
    if (news()) later(0)
  }
  function take(o) {
    if (home().replace(o.home)) setSync(o.rev, home().d.at)
    else { say('The saved island comes from a newer version. Reload the page.', true); ready = false }
  }
  for (const ev of ['unlock', 'waypoint', 'entrance', 'fuel', 'import', 'home']) G.on(ev, () => later())
  addEventListener('online', () => { if (token()) queue(pull) })
  document.addEventListener('visibilitychange', () => {
    if (!token() || choice) return
    if (!document.hidden) { if (Date.now() - seenAt > 60000) queue(pull); return }
    const body = ready && !timer ? null : ready && news() // leaving: send what is waiting, the answer may never arrive
    if (body) { clearTimeout(timer); timer = 0; queue(push) }
  })
  addEventListener('pagehide', () => { const body = token() && ready && !choice && news(); if (body) call('PUT', '/save', body, true) })

  // ---- which island? ----
  const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); for (const k in attrs || {}) { if (k.startsWith('on')) n[k] = attrs[k]; else if (attrs[k] !== false) n.setAttribute(k, attrs[k]) } n.append(...kids.flat().filter(x => x != null)); return n }
  const ask = G.ui.createPanel('which', 'Which island do you want to keep?')
  ask.onOpen = () => {
    if (!choice) { ask.body.replaceChildren(el('p', null, t('Nothing to choose.'))); return }
    const card = (title, d, fn) => el('li', { class: 'hm-card' }, el('b', null, t(title)), el('small', null, new Date(d.at).toLocaleString(G.lang === 'ko' ? 'ko-KR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })),
      el('small', null, d.coins.toLocaleString('en-US') + ' ' + t('coins')), el('small', null, t(d.out.length + d.room.length + ' pieces placed')), el('small', null, t(Object.keys(d.book).length + ' in the collection')), el('small', null, t(d.plots.filter(Boolean).length + ' crops growing')),
      el('button', { type: 'button', onclick: fn }, t('Keep this one')))
    ask.body.replaceChildren(
      el('p', null, t('Your island was changed on this device and on another one. Only one can stay. Your exploration progress is kept from both.')),
      el('ul', { class: 'hm-grid acct-which' }, card('This device', home().d, () => { setSync(choice.rev, 0); choice = null; ask.close(); draw(); later(0) }), card('Your account', choice.home, () => { const o = choice; choice = null; take(o); ask.close(); draw() })),
      el('p', { class: 'small' }, t('You can close this and decide later. Until then your island is saved on this device only.')))
  }

  // ---- signing in and out ----
  async function signIn() {
    if (busy) return
    if (navigator.onLine === false) { say('You are offline. Try again when you are connected.', true); return }
    busy = true; say('Opening Discord...')
    const key = b64u(crypto.getRandomValues(new Uint8Array(32)))
    store('sessionStorage', TX_KEY, key)
    const bind = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
    G.save.flush(); if (home()) home().write()
    location.assign(API + '/auth/start?bind=' + bind + '&return=' + encodeURIComponent(location.origin + location.pathname + location.search))
  }
  async function finish(code) {
    const key = store('sessionStorage', TX_KEY); store('sessionStorage', TX_KEY, '')
    busy = true; say('Signing in...')
    const r = await call('POST', '/auth/session', { code, key })
    busy = false
    if (!r.ok || !r.data || !r.data.token) { if (r.status) say('Sign-in did not work. Please try again.', true); else trouble(r); return }
    store('localStorage', SYNC_KEY, ''); store('localStorage', TOKEN_KEY, r.data.token)
    G.ui.toast('Signed in. Your progress now follows you to other devices.'); G.emit('account')
    queue(pull)
  }
  async function signOut() {
    busy = true; draw()
    await queue(push)
    await call('DELETE', '/auth/session')
    busy = false; signedOut()
  }
  async function erase() {
    sure = false; busy = true; draw()
    clearTimeout(timer); timer = 0
    await running
    const r = await call('DELETE', '/save')
    busy = false
    if (r.ok) { signedOut(); say('Your data on our server is deleted. This device keeps its own copy.') } else if (r.status === 401) signedOut('Signed out. Sign in again to delete your data.')
    else trouble(r)
  }

  // ---- menu ----
  function draw() {
    if (!box) return
    const b = (id, label, fn, more) => el('button', { type: 'button', id, disabled: busy ? '' : false, onclick: fn, ...more }, t(label)), kids = [el('h3', null, t('Play on other devices'))]
    if (!token()) kids.push(el('p', { class: 'small' }, t('Optional. Sign in to keep your progress and island on every device. Everything works without it.')), el('div', { class: 'row' }, b('acct-in', 'Sign in with Discord', signIn)))
    else {
      kids.push(el('p', { class: 'acct-state' }, t(choice ? 'Two islands are waiting for your choice.' : 'Signed in. Syncs automatically.')))
      if (choice) kids.push(el('div', { class: 'row' }, b('acct-which', 'Choose an island', () => ask.open())))
      kids.push(sure ? el('div', { class: 'confirm' }, el('span', null, t('Delete your progress, island and name from our server and sign out everywhere?')), b('acct-yes', 'Yes, delete', erase, { class: 'danger' }), b('acct-no', 'Cancel', () => { sure = false; draw() }))
        : el('div', { class: 'row' }, b('acct-out', 'Sign out', signOut), b('acct-del', 'Delete my data', () => { sure = true; draw() }, { class: 'ghost' })))
    }
    kids.push(el('p', { class: 'acct-line' + (bad ? ' err' : ''), role: 'status' }, t(line)), el('p', { class: 'small' }, t('We store your Discord user ID, your World progress, your island and the name you choose here. No email, no Discord username.'), ' ', el('a', { href: '/privacy-policy', target: '_blank', rel: 'noopener' }, t('Privacy policy'))))
    box.replaceChildren(...kids)
  }
  G.ui.addMenuControl({ id: 'account', label: 'Account', render(c) { c.className = 'acct'; box = c; draw() } })

  G.account = { call, token, api: API, signIn, get signedIn() { return !!token() }, get choosing() { return !!choice }, sync: () => queue(pull), flush: () => queue(push) }
  const m = /^#dcw(-error)?=([A-Za-z0-9_-]{1,128})$/.exec(location.hash)
  if (m) history.replaceState(null, '', location.pathname + location.search)
  if (m && !m[1]) finish(m[2])
  else if (m) { const s = m[2] === 'denied' ? 'Sign-in was cancelled.' : 'Sign-in did not work. Please try again.'; say(s, true); G.ui.toast(s) } else if (token()) queue(pull)
}
