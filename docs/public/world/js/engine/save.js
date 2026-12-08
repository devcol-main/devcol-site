// Progress storage. One localStorage key, every access in try/catch, works in memory when storage is blocked.
import * as L from '../layout.js'

const KEY = 'devcol-world-v1'
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford base32
const POS_EVERY = 5 // seconds between position writes
// Demo code: typed into "Use code" or passed as ?code=DevCol. Everything is unlocked for this page load only and
// nothing is written to storage, so a visitor's real progress is untouched and the demo never carries over.
export const DEMO_CODE = 'devcol'
// Quest ids (world/quests.js). They fill the last 8 payload bits of the continue code, so append only and never exceed 8.
export const QUEST_IDS = ['neighbours', 'fuel', 'places', 'rides', 'waypoints', 'striker', 'crates', 'night']
export const isDemoCode = str => String(str || '').trim().toLowerCase() === DEMO_CODE
export function demoUrl(on) {
  const u = new URL(location.href)
  if (on) u.searchParams.set('code', 'DevCol'); else u.searchParams.delete('code')
  u.hash = ''
  return u.toString()
}

export function createSave(G) {
  const blank = () => ({ v: 1, wp: {}, un: {}, ent: {}, fuel: {}, q: {}, qc: {}, rings: 0, pos: null, veh: {}, flags: {} })
  let fresh = true
  let d = blank()
  const PREFS_KEY = 'devcol-world-prefs'
  let prefs = {}
  try { prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {} } catch (e) { prefs = {} }
  let demo = false
  try { demo = isDemoCode(new URLSearchParams(location.search).get('code')) } catch (e) { /* ignore */ }
  if (demo) {
    L.WAYPOINTS.forEach(w => { d.wp[w.id] = 1 })
    L.UNLOCKS.forEach(u => { d.un[u.id] = 1 })
    L.ENTRANCES.forEach(e => { d.ent[e.id] = 1 })
    L.FUEL_CELLS.forEach(f => { d.fuel[f.id] = 1 })
    QUEST_IDS.forEach(q => { d.q[q] = 1 })
  } else try {
    const s = localStorage.getItem(KEY)
    if (s) {
      const o = JSON.parse(s)
      if (o && o.v === 1) { d = Object.assign(blank(), o); fresh = false }
    }
  } catch (e) { /* storage unavailable: stay in memory */ }

  let posDirty = false
  let lastWrite = -99
  function write() {
    lastWrite = G.time || 0
    posDirty = false
    if (demo) return
    try { localStorage.setItem(KEY, JSON.stringify(d)) } catch (e) { /* ignore */ }
  }

  // Bit order of the continue code. Changing it invalidates old codes, so only append.
  const order = []
  L.WAYPOINTS.forEach(w => order.push(['wp', w.id]))
  L.UNLOCKS.forEach(u => order.push(['un', u.id]))
  L.ENTRANCES.forEach(e => order.push(['ent', e.id]))
  L.FUEL_CELLS.forEach(f => order.push(['fuel', f.id]))
  QUEST_IDS.forEach(q => order.push(['q', q]))
  const PAYLOAD_BITS = 32

  function checksum(bits) {
    let c = 0xa5
    for (let i = 0; i < PAYLOAD_BITS; i += 8) {
      let b = 0
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
      c = (c * 31 + b + i) & 255
    }
    return c
  }

  const save = {
    get data() { return d },
    get demo() { return demo },
    get firstVisit() { return fresh },
    waypoint: id => !!d.wp[id],
    setWaypoint(id) { if (d.wp[id]) return false; d.wp[id] = 1; write(); return true },
    unlocked: id => !!d.un[id],
    setUnlock(id) { if (d.un[id]) return false; d.un[id] = 1; write(); return true },
    visited: id => !!d.ent[id],
    visit(id) { if (d.ent[id]) return false; d.ent[id] = 1; write(); return true },
    fuel: id => !!d.fuel[id],
    collectFuel(id) { if (d.fuel[id]) return false; d.fuel[id] = 1; write(); return true },
    fuelCount: () => L.FUEL_CELLS.filter(f => d.fuel[f.id]).length,
    get rings() { return d.rings },
    addRing() { d.rings++; posDirty = true; return d.rings },
    // get: vehicle(id) -> {x,z,h,y?} or null. set: vehicle(id, {x,z,h,y?}); pass null to forget it.
    vehicle(id, val) {
      if (val === undefined) return d.veh[id] || null
      if (val === null) delete d.veh[id]
      else d.veh[id] = { x: val.x, z: val.z, h: val.h || 0, y: val.y }
      posDirty = true
      return d.veh[id] || null
    },
    position(val) {
      if (val === undefined) return d.pos
      d.pos = { x: +val.x.toFixed(2), z: +val.z.toFixed(2), h: +(val.h || 0).toFixed(3) }
      posDirty = true
      return d.pos
    },
    // The personal map marker. marker() -> {x,z} or null; marker({x,z}) sets it; marker(null) clears it. Writes immediately (never in demo).
    marker(val) {
      if (val === undefined) return d.marker || null
      if (val === null) delete d.marker
      else d.marker = { x: +val.x, z: +val.z }
      write()
      return d.marker || null
    },
    // Preferences (minimap on/off, character look, ...): kept apart from progress under their own key, not in the continue
    // code, survive "Reset progress". setting(name) -> value or undefined; setting(name, v) stores it (memory only in demo).
    setting(name, val) {
      if (val === undefined) return prefs[name]
      prefs[name] = val
      if (!demo) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch (e) { /* ignore */ } }
      return val
    },
    // Cosmetic quests: quest(id) done?, setQuest(id) marks it done (writes now). counter(name) / counter(name, value) keeps quest
    // progress (any JSON value) in progress data, so it is reset with the rest.
    quest: id => !!d.q[id],
    setQuest(id) { if (d.q[id]) return false; d.q[id] = 1; write(); return true },
    counter(name, val) {
      if (val === undefined) return d.qc[name]
      d.qc[name] = val; posDirty = true
      return val
    },
    flag(name, val) {
      if (val === undefined) return !!d.flags[name]
      d.flags[name] = val ? 1 : 0
      write()
      return !!val
    },
    // Called every frame by main; writes the throttled state (position, vehicles) at most every POS_EVERY seconds.
    tick(time) { if (posDirty && time - lastWrite >= POS_EVERY) write() },
    flush() { write() },
    reset() {
      if (demo) return
      d = blank()
      try { localStorage.removeItem(KEY) } catch (e) { /* ignore */ }
    },
    exportCode() {
      const bits = new Array(PAYLOAD_BITS).fill(0)
      order.forEach((o, i) => { if (i < PAYLOAD_BITS && d[o[0]][o[1]]) bits[i] = 1 })
      const cs = checksum(bits)
      for (let j = 7; j >= 0; j--) bits.push((cs >> j) & 1)
      let s = ''
      for (let i = 0; i < bits.length; i += 5) {
        let v = 0
        for (let j = 0; j < 5; j++) v = (v << 1) | bits[i + j]
        s += ALPHA[v]
      }
      return 'DC-' + s.slice(0, 4) + '-' + s.slice(4)
    },
    // Merges the code's progress into the current one (never removes anything). Returns false on a bad code.
    importCode(str) {
      try {
        let s = String(str).toUpperCase().replace(/[^0-9A-Z]/g, '')
        if (s.length === 10 && s.startsWith('DC')) s = s.slice(2)
        if (s.length !== 8) return false
        const bits = []
        for (const ch of s) {
          const c = ch === 'O' ? '0' : (ch === 'I' || ch === 'L') ? '1' : ch
          const v = ALPHA.indexOf(c)
          if (v < 0) return false
          for (let j = 4; j >= 0; j--) bits.push((v >> j) & 1)
        }
        let cs = 0
        for (let j = 0; j < 8; j++) cs = (cs << 1) | bits[PAYLOAD_BITS + j]
        if (cs !== checksum(bits)) return false
        order.forEach((o, i) => { if (i < PAYLOAD_BITS && bits[i]) d[o[0]][o[1]] = 1 })
        write()
        G.emit('import')
        return true
      } catch (e) { return false }
    },
  }

  addEventListener('pagehide', write)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') write() })
  return save
}
