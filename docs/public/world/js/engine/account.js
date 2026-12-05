// Optional Discord sign-in with cloud save. PREPARED, NOT SWITCHED ON.
//
// With ACCOUNT_ENABLED = false this module returns from install() before touching the DOM, storage or network.
// Sign-in is never required to play: progress always lives in localStorage (engine/save.js) and the continue code.
//
// Flow (server side: automation/world-auth/worker-routes.js):
//   Sign in   -> full-page redirect to API/auth/start?return=<this page>; the server runs Discord OAuth (state + PKCE),
//                then redirects back to /world/#dcw=<one-time code>. We swap that code at API/auth/session for a session
//                token (kept in localStorage), and remove the fragment from the address bar.
//   Sync      -> GET API/save on load, merged into the local save with importCode (progress is only ever added), then
//                PUT API/save { code } (debounced, >= 10 s) after progress changes. The server also merges, so a stale
//                device can never lower the stored progress.
// Every failure is silent to gameplay and shows as one small line in the Menu section.

const ACCOUNT_ENABLED = false
const API = 'https://a.devcol.net/world'

const TOKEN_KEY = 'devcol-world-session'
const PUSH_DELAY = 10000 // ms, never less than 10 s between PUTs
const TIMEOUT = 8000
const RETRY_MAX = 600000
const FRAG = /^#dcw=([A-Za-z0-9_-]{16,128})$/
const FRAG_ERR = /^#dcw-error=([a-z_]{1,32})$/
const SYNC_EVENTS = ['unlock', 'waypoint', 'entrance', 'fuel', 'import']

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag)
  if (attrs) for (const k in attrs) {
    if (k === 'class') e.className = attrs[k]
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k])
    else if (attrs[k] !== false && attrs[k] !== undefined) e.setAttribute(k, attrs[k])
  }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c))
  return e
}

export function install(G) {
  if (!ACCOUNT_ENABLED || G.save.demo) return // a demo session must never sync its all-unlocked state

  // ---- token (localStorage, memory fallback) ----
  let token = ''
  try { token = localStorage.getItem(TOKEN_KEY) || '' } catch (e) { /* storage unavailable: memory only */ }
  const setToken = t => {
    token = t || ''
    try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY) } catch (e) { /* ignore */ }
  }

  // ---- state shown in the menu ----
  let busy = false // a request or redirect is in flight
  let line = '' // the one small status line
  let lineKind = '' // '' | 'err' | 'ok'
  let confirmDelete = false
  let section = null
  const say = (text, kind) => { line = text || ''; lineKind = kind || ''; render() }

  // ---- network ----
  async function call(path, opts) {
    const o = opts || {}
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), TIMEOUT)
    try {
      const headers = {}
      if (o.token) headers.Authorization = 'Bearer ' + o.token
      if (o.body !== undefined) headers['Content-Type'] = 'application/json'
      const res = await fetch(API + path, {
        method: o.method || 'GET',
        headers,
        body: o.body === undefined ? undefined : JSON.stringify(o.body),
        credentials: 'omit', // the token travels in a header; never send cookies
        cache: 'no-store',
        signal: ctl.signal,
      })
      let data = null
      if (res.status !== 204) { try { data = await res.json() } catch (e) { /* no body */ } }
      return { ok: res.ok, status: res.status, data }
    } catch (e) {
      return { ok: false, status: 0, data: null } // offline, blocked or timed out
    } finally { clearTimeout(timer) }
  }

  function failText(r) {
    if (r.status === 0) return 'Could not reach the save server. Your progress is still saved on this device.'
    if (r.status === 429) return 'Too many requests. Trying again later.'
    return 'The save server had a problem. Your progress is still saved on this device.'
  }

  // ---- sync ----
  let pulled = false // no PUT before the first GET, so a fresh device cannot be mistaken for the truth
  let sentCode = '' // last code the server is known to hold
  let pushTimer = 0
  let retryDelay = 60000
  let importing = false // our own importCode emits 'import'; do not treat it as a user change

  function signedOut(text) {
    setToken('')
    pulled = false; sentCode = ''
    clearTimeout(pushTimer); pushTimer = 0
    confirmDelete = false
    say(text || '', text ? 'err' : '')
  }

  function schedulePush(delay) {
    if (!token || !pulled || pushTimer) return
    pushTimer = setTimeout(push, Math.max(delay === undefined ? PUSH_DELAY : delay, 0))
  }

  async function push() {
    pushTimer = 0
    if (!token || !pulled) return
    const code = G.save.exportCode()
    if (code === sentCode) return
    const r = await call('/save', { method: 'PUT', token, body: { code } })
    if (!token) return // signed out while the request was in flight
    if (r.ok) { sentCode = code; retryDelay = 60000; if (lineKind === 'err') say('') } else if (r.status === 401) signedOut('Signed out. Sign in again to keep syncing.')
    else {
      say(failText(r), 'err')
      schedulePush(retryDelay)
      retryDelay = Math.min(retryDelay * 2, RETRY_MAX)
    }
  }

  async function pull() {
    if (!token) return
    busy = true; render()
    const r = await call('/save', { token })
    busy = false
    if (!token) { render(); return }
    if (r.status === 401) { signedOut('Signed out. Sign in again to keep syncing.'); return }
    if (!r.ok && r.status !== 404) { say(failText(r), 'err'); pulled = true; schedulePush(retryDelay); return }
    const remote = r.ok && r.data && typeof r.data.code === 'string' ? r.data.code : ''
    if (remote) {
      importing = true
      const merged = G.save.importCode(remote) // adds progress only, never removes
      importing = false
      if (merged) sentCode = remote
      else say('The saved progress could not be read.', 'err')
    }
    pulled = true
    if (G.save.exportCode() !== sentCode) schedulePush(0) // the server is behind this device (or empty)
    if (lineKind === 'err' && !remote) say('')
    else render()
  }

  function onProgress() {
    if (importing || !token) return
    schedulePush()
  }
  for (const ev of SYNC_EVENTS) G.on(ev, onProgress)
  addEventListener('online', () => { if (token && pulled) schedulePush(0); else if (token) pull() })

  // ---- actions ----
  function signIn() {
    if (busy) return
    // A full-page redirect while offline would replace the game with a browser error page.
    if (navigator.onLine === false) { say('You are offline. Try again when you are connected.', 'err'); return }
    busy = true
    say('Opening Discord…')
    try { G.save.flush() } catch (e) { /* ignore */ }
    const back = location.origin + location.pathname + location.search
    location.assign(API + '/auth/start?return=' + encodeURIComponent(back))
  }
  function signOut() {
    signedOut('')
  }
  async function deleteSaved() {
    const t = token
    confirmDelete = false
    busy = true; render()
    const r = await call('/save', { method: 'DELETE', token: t })
    busy = false
    if (r.ok || r.status === 404 || r.status === 204) { signedOut(''); say('Saved copy deleted. Progress on this device is unchanged.', 'ok') } else if (r.status === 401) signedOut('Signed out. Sign in again to delete your saved copy.')
    else say(failText(r), 'err')
  }

  // Exchange the one-time code from the redirect back for a session token.
  async function finishSignIn(code) {
    busy = true; say('Signing in…')
    const r = await call('/auth/session', { method: 'POST', body: { code } })
    busy = false
    const t = r.ok && r.data && typeof r.data.token === 'string' && r.data.token.length <= 600 ? r.data.token : ''
    if (!t) { say(r.status === 0 ? failText(r) : 'Sign-in did not work. Please try again.', 'err'); return }
    setToken(t)
    say('')
    pull()
  }

  // ---- menu section ----
  function render() {
    if (!section) return
    const signedIn = !!token
    const status = el('p', { class: 'acct-line' + (lineKind ? ' ' + lineKind : ''), role: 'status' }, line)
    const privacy = el('p', { class: 'small' }, 'We store your Discord user ID and your World progress. No email, no username. ',
      el('a', { href: '/privacy-policy', target: '_blank', rel: 'noopener' }, 'Privacy policy'))
    const kids = [el('h3', null, 'Save progress to your Discord account')]
    if (!signedIn) {
      kids.push(el('p', { class: 'small' }, 'Optional. The game works the same without it.'))
      kids.push(el('div', { class: 'row' }, el('button', { type: 'button', id: 'acct-signin', disabled: busy ? '' : false, onclick: signIn }, 'Sign in with Discord')))
    } else {
      kids.push(el('p', { class: 'acct-state' }, 'Signed in. Progress syncs automatically.'))
      kids.push(el('div', { class: 'row' },
        el('button', { type: 'button', id: 'acct-signout', onclick: signOut }, 'Sign out'),
        el('button', { type: 'button', id: 'acct-delete', class: 'ghost', hidden: confirmDelete, disabled: busy ? '' : false, onclick: () => { confirmDelete = true; render() } }, 'Delete my saved progress')))
      if (confirmDelete) {
        kids.push(el('div', { class: 'confirm' }, el('span', null, 'Delete the copy on our server?'),
          el('button', { type: 'button', class: 'danger', id: 'acct-delete-yes', onclick: deleteSaved }, 'Yes, delete'),
          el('button', { type: 'button', onclick: () => { confirmDelete = false; render() } }, 'Cancel')))
      }
    }
    kids.push(status, privacy)
    const hadFocus = section.contains(document.activeElement) && document.activeElement.id
    section.replaceChildren(...kids)
    if (hadFocus) { const f = section.querySelector('#' + hadFocus); if (f) f.focus({ preventScroll: true }) }
  }

  // The menu re-renders its whole body on open and after "Use code", so watch it and re-attach our section.
  function mount() {
    const menu = G.ui && G.ui.panels && G.ui.panels.menu
    if (!menu) return
    section = el('section', { class: 'acct', 'aria-label': 'Account' })
    const attach = () => {
      if (menu.body.contains(section)) return
      render()
      const before = menu.body.querySelector('.reset') || menu.body.querySelector('.copy')
      if (before) menu.body.insertBefore(section, before)
      else if (menu.body.children.length) menu.body.append(section)
    }
    new MutationObserver(attach).observe(menu.body, { childList: true })
    attach()
  }

  // ---- boot ----
  mount()
  const hash = location.hash
  const m = FRAG.exec(hash)
  const bad = FRAG_ERR.exec(hash)
  if (m || bad) { try { history.replaceState(null, '', location.pathname + location.search) } catch (e) { /* ignore */ } }
  if (m) finishSignIn(m[1])
  else if (bad) say(bad[1] === 'access_denied' || bad[1] === 'denied' ? 'Sign-in was cancelled.' : 'Sign-in did not work. Please try again.', 'err')
  else if (token) pull()

  G.account = { signedIn: () => !!token, syncNow: () => (token && pulled ? push() : pull()) }
}
