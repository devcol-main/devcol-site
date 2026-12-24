// The home save: coins, bag, book, field, furniture. Its own localStorage key, apart from exploration progress and the
// continue code. Several tabs share it: another tab's write is taken over, so coins cannot be doubled.
import * as D from './data.js'

const KEY = 'devcol-world-home-v1'
const MIGRATE = {} // from version n to n + 1: { 1: s => ({ ...s, v: 2, ... }) }

export function createStore(G) {
  const demo = G.save.demo
  let now = () => Date.now()
  const fresh = () => D.blank(crypto.getRandomValues(new Uint32Array(1))[0], Date.now())
  let locked = false // a save from a newer version of the World: leave it alone
  function read(text) {
    let s = JSON.parse(text)
    if (s && s.v > D.VERSION) { locked = true; return null }
    while (s && MIGRATE[s.v]) s = MIGRATE[s.v](s)
    return D.check(s)
  }
  let d = null
  if (!demo) try {
    const text = localStorage.getItem(KEY)
    if (text) {
      d = read(text)
      if (!d && !locked) localStorage.setItem(KEY + '-broken', text) // keep what we could not read
    }
  } catch (e) { try { localStorage.setItem(KEY + '-broken', localStorage.getItem(KEY)) } catch (e2) { /* ignore */ } }
  if (!d) { d = fresh(); if (demo) d.coins = 5000 }

  let timer = 0
  function write() {
    clearTimeout(timer); timer = 0
    if (demo || locked) return
    try { localStorage.setItem(KEY, JSON.stringify(d)) } catch (e) { /* storage blocked: memory only */ }
  }
  function changed() { d.at = Date.now(); if (!timer) timer = setTimeout(write, 250); G.emit('home') }
  addEventListener('pagehide', () => { if (timer) write() })
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) write() })
  addEventListener('storage', e => {
    if (e.key !== KEY || demo) return
    if (e.newValue === null) d = fresh()
    else { let s = null; try { s = read(e.newValue) } catch (err) { /* ignore */ } if (!s) return; d = s }
    clearTimeout(timer); timer = 0
    G.emit('home'); G.emit('home-replaced')
  })

  const store = {
    get d() { return d },
    get demo() { return demo },
    get locked() { return locked },
    get day() { return D.dayOf(now()) },
    now: () => now(),
    setClock(fn) { now = fn || (() => Date.now()) },
    changed, write,
    count: id => d.bag[id] || 0,
    // Returns how many fitted (a stack holds 999).
    add(id, n = 1) {
      const can = Math.min(n, D.LIMIT.stack - (d.bag[id] || 0))
      if (can <= 0) return 0
      d.bag[id] = (d.bag[id] || 0) + can
      changed()
      return can
    },
    take(id, n = 1) {
      if ((d.bag[id] || 0) < n) return false
      d.bag[id] -= n; if (!d.bag[id]) delete d.bag[id]
      changed(); return true
    },
    pay(n) { if (d.coins < n) return false; d.coins -= n; changed(); return true },
    earn(n) { d.coins = Math.min(D.LIMIT.coins, d.coins + n); changed() },
    // First time in the book? Also hands out the prize of a finished page: returns { first, page }.
    record(id) {
      if (d.book[id]) return { first: false }
      const page = D.BOOK.find(b => b.items.some(i => i.id === id))
      if (!page) return { first: false }
      d.book[id] = 1
      let done = null
      if (!d.prizes[page.id] && page.items.every(i => d.book[i.id])) { d.prizes[page.id] = 1; d.bag[page.prize] = Math.min(D.LIMIT.stack, (d.bag[page.prize] || 0) + 1); d.coins = Math.min(D.LIMIT.coins, d.coins + page.coins); done = page }
      changed()
      return { first: true, page: done }
    },
    // A new day clears what was picked up, the request and the minigame cap.
    today() {
      const day = store.day
      // `at` stays: a new day is not a change by the player, and must not look like one to the sync (js/account).
      if (d.day !== day) { d.day = day; d.taken = []; d.mini = 0; if (!timer) timer = setTimeout(write, 250); G.emit('home') }
      return day
    },
    // The copy that is given up stays in this browser under '-before', in case the wrong one was picked.
    replace(s) { const c = D.check(s); if (!c) return false; if (!demo) try { localStorage.setItem(KEY + '-before', JSON.stringify(d)) } catch (e) { /* ignore */ } d = c; d.at = s.at; write(); G.emit('home'); G.emit('home-replaced'); return true },
    erase() { d = fresh(); clearTimeout(timer); timer = 0; if (!demo) try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-broken'); localStorage.removeItem(KEY + '-before') } catch (e) { /* ignore */ } G.emit('home'); G.emit('home-replaced') },
  }
  return store
}
