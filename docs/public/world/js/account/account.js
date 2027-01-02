// Optional sign-in (a code by email, or Google): exploration progress and the personal island follow the player to other devices.
// Loaded by main.js only while switched on, after js/home. Server: src/signin.ts and src/account.ts in devcol-world-server.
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
    store('localStorage', TOKEN_KEY, ''); store('localStorage', SYNC_KEY, ''); me = null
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
  // The panel: an address, then the six digits sent to it. Closing it keeps the step, the code stays good for 10 minutes.
  const door = G.ui.createPanel('signin', 'Sign in')
  let step = null // { txn, email, at } once a code was sent
  let note = '', noteBad = false
  const form = { email: '', age: false, news: false }
  const WHY = { email: 'Check the email address.', wait: 'Wait a minute before asking for another code.', busy: 'Too many tries. Please come back in an hour.', full: 'We cannot send more emails today. Please use Google or come back tomorrow.', mail: 'The email could not be sent. Please try again.', code: 'That code is not right.', expired: 'That code no longer works. Ask for a new one.' }
  const why = r => (r.data && WHY[r.data.error]) || (r.status ? 'Sign-in did not work. Please try again.' : 'Could not reach the save server. Everything is still saved on this device.')
  function tell(s, isBad) { note = s; noteBad = !!isBad; const n = door.body.querySelector('.acct-line'); if (n) { n.textContent = t(s); n.classList.toggle('err', noteBad) } }
  function lock(on) { busy = on; for (const b of door.body.querySelectorAll('button,input')) b.disabled = on; draw() }
  function paint(focus) {
    const tick = (id, key, label) => el('label', { class: 'acct-tick' }, el('input', { type: 'checkbox', id, checked: form[key] ? '' : false, onchange: e => { form[key] = e.target.checked } }), el('span', null, t(label)))
    const line = el('p', { class: 'acct-line' + (noteBad ? ' err' : ''), role: 'status' }, t(note))
    const kids = step
      ? [el('form', { onsubmit: e => { e.preventDefault(); check() } },
          el('label', { for: 'acct-code' }, t('We sent six digits to') + ' ', el('b', null, step.email)),
          el('input', { id: 'acct-code', class: 'acct-in acct-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '7', placeholder: '000000' }),
          el('button', { type: 'submit', id: 'acct-check', class: 'acct-main' }, t('Sign in'))),
        line, el('p', { class: 'small' }, t('Nothing there? Look in the spam folder.')),
        el('div', { class: 'row' }, el('button', { type: 'button', id: 'acct-again', class: 'ghost', onclick: send }, t('Send a new code')), el('button', { type: 'button', id: 'acct-other', class: 'ghost', onclick: () => { step = null; note = ''; paint(true) } }, t('Use another address')))]
      : [el('p', null, t('One step for new and returning players. There is no password.')),
        el('form', { novalidate: '', onsubmit: e => { e.preventDefault(); send() } },
          el('label', { for: 'acct-mail' }, t('Email')),
          el('input', { id: 'acct-mail', class: 'acct-in', type: 'email', autocomplete: 'email', maxlength: '254', placeholder: 'you@example.com', oninput: e => { form.email = e.target.value } }),
          tick('acct-age', 'age', 'I am 14 or older. (Needed)'), tick('acct-news', 'news', 'Send me news about DevCol games by email. (Optional)'),
          el('button', { type: 'submit', id: 'acct-send', class: 'acct-main' }, t('Email me a code'))),
        el('button', { type: 'button', id: 'acct-google', class: 'acct-main acct-alt', onclick: google }, t('Continue with Google')),
        line, el('p', { class: 'small' }, t('Younger than 14? You can play everything as a guest.'), ' ', el('a', { href: '/privacy-policy', target: '_blank', rel: 'noopener' }, t('Privacy policy')))]
    door.body.replaceChildren(el('div', { class: 'acct' }, ...kids))
    const first = door.body.querySelector('.acct-in')
    if (!step) first.value = form.email
    if (focus) first.focus({ preventScroll: true })
  }
  door.onOpen = () => { if (step && Date.now() - step.at > 600000) step = null; note = ''; noteBad = false; paint() }
  function signIn() { if (!busy && !token()) door.open() }
  function may() {
    if (busy) return false
    if (!form.age) { tell('Please confirm that you are 14 or older.', true); return false }
    if (navigator.onLine === false) { tell('You are offline. Try again when you are connected.', true); return false }
    return true
  }
  async function send() {
    if (!may()) return
    const email = form.email.trim()
    if (!/^\S+@\S+\.\S+$/.test(email)) { tell(WHY.email, true); return }
    lock(true); tell('Sending...')
    const r = await call('POST', '/auth/email', { email, age: true, news: form.news, lang: G.lang })
    lock(false)
    if (r.ok && r.data && r.data.txn) { step = { txn: r.data.txn, email, at: Date.now() }; note = ''; noteBad = false; paint(true) } else tell(why(r), true)
  }
  async function check() {
    const code = door.body.querySelector('#acct-code').value.replace(/\s/g, '')
    if (busy) return
    if (!/^\d{6}$/.test(code)) { tell(WHY.code, true); return }
    lock(true); tell('Signing in...')
    const r = await call('POST', '/auth/email/verify', { txn: step.txn, code })
    lock(false)
    if (r.ok && r.data && r.data.token) { step = null; door.close(); entered(r.data.token) } else tell(why(r), true)
  }
  async function google() {
    if (!may()) return
    lock(true); tell('Opening Google...')
    const key = b64u(crypto.getRandomValues(new Uint8Array(32)))
    store('sessionStorage', TX_KEY, key)
    const bind = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
    G.save.flush(); if (home()) home().write()
    location.assign(API + '/auth/google?bind=' + bind + '&age=1' + (form.news ? '&news=1' : '') + '&return=' + encodeURIComponent(location.origin + location.pathname + location.search))
  }
  addEventListener('pageshow', e => { if (e.persisted) { lock(false); tell('') } }) // back from Google without choosing
  async function finish(code) {
    const key = store('sessionStorage', TX_KEY); store('sessionStorage', TX_KEY, '')
    busy = true; say('Signing in...')
    const r = await call('POST', '/auth/session', { code, key })
    busy = false
    if (!r.ok || !r.data || !r.data.token) { if (r.status) say('Sign-in did not work. Please try again.', true); else trouble(r); return }
    entered(r.data.token)
  }
  function entered(tk) {
    store('localStorage', SYNC_KEY, ''); store('localStorage', TOKEN_KEY, tk); me = null
    G.ui.toast('Signed in. Your progress now follows you to other devices.'); G.emit('account')
    queue(pull); draw()
  }
  // The address and the choice about news, for the menu.
  let me = null
  async function who() { const tk = token(), r = await call('GET', '/account'); if (r.ok && r.data && tk === token()) { me = r.data; draw() } }
  async function setNews(on) { const r = await call('PUT', '/account', { news: on }); if (r.ok && me) me.news = on; else trouble(r); draw() }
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
    if (!token()) kids.push(el('p', { class: 'small' }, t('Optional. Sign in to keep your progress and island on every device. Everything works without it.')), el('div', { class: 'row' }, b('acct-in', 'Sign in or sign up', signIn)))
    else {
      kids.push(el('p', { class: 'acct-state' }, t(choice ? 'Two islands are waiting for your choice.' : 'Signed in. Syncs automatically.')))
      if (me) {
        kids.push(el('p', { class: 'small acct-who' }, me.email || t('Google account')))
        if (me.email) kids.push(el('label', { class: 'acct-tick' }, el('input', { type: 'checkbox', id: 'acct-mynews', checked: me.news ? '' : false, onchange: e => setNews(e.target.checked) }), el('span', null, t('News about DevCol games by email'))))
      }
      if (choice) kids.push(el('div', { class: 'row' }, b('acct-which', 'Choose an island', () => ask.open())))
      kids.push(sure ? el('div', { class: 'confirm' }, el('span', null, t('Delete your progress and island from our server and sign out everywhere?')), b('acct-yes', 'Yes, delete', erase, { class: 'danger' }), b('acct-no', 'Cancel', () => { sure = false; draw() }))
        : el('div', { class: 'row' }, b('acct-out', 'Sign out', signOut), b('acct-del', 'Delete my data', () => { sure = true; draw() }, { class: 'ghost' })))
    }
    kids.push(el('p', { class: 'acct-line' + (bad ? ' err' : ''), role: 'status' }, t(line)), el('p', { class: 'small' }, t('We store your email address or Google account number, your World progress and your island. No password, no real name.'), ' ', el('a', { href: '/privacy-policy', target: '_blank', rel: 'noopener' }, t('Privacy policy'))))
    box.replaceChildren(...kids)
  }
  G.ui.addMenuControl({ id: 'account', label: 'Account', render(c) { c.className = 'acct'; box = c; draw(); if (token() && !me) who() } })

  G.account = { call, token, api: API, signIn, get signedIn() { return !!token() }, get choosing() { return !!choice }, sync: () => queue(pull), flush: () => queue(push) }
  const m = /^#dcw(-error)?=([A-Za-z0-9_-]{1,128})$/.exec(location.hash)
  if (m) history.replaceState(null, '', location.pathname + location.search)
  if (m && !m[1]) finish(m[2])
  else if (m) { const s = m[2] === 'denied' ? 'Sign-in was cancelled.' : m[2] === 'busy' ? WHY.busy : 'Sign-in did not work. Please try again.'; say(s, true); G.ui.toast(s) } else if (token()) queue(pull)
}
