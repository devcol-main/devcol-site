// The rules of the two minigames: pure functions on plain states. No DOM, no three.js, no timers. The server runs the same file
// (src/games.js there, `npm run rules`) as the referee of a room; a race alone is refereed right here in the browser.
// Times are milliseconds on one clock (`now`). A state changes only through these functions; `due` is when tick() is next needed.
//   race { g, phase: 'lobby'|'run'|'done', at, due, who: [{ id, name, n, ms, out }] }   n = gates passed, ms = result (0 = still driving)
//   tag  { g, phase, at, due, it, since, safe, who: [{ id, name, ms }] }                ms = time spent being it, before `since`
// `at` = when the lobby ends, when the run starts, or when it ended.

// The ring road (layout.js RING_ROAD) and the start line on it, near the garage. Driving goes with growing angles.
export const COURSE = { x: 0, z: -11, rx: 84, rz: 58, a: 2.3, gates: 8, laps: 2, reach: 13 }
export const ARENA = { x: 0, z: 52, r: 34 } // around the plaza (layout.js PLAZA)
export const SIZE = { race: [1, 6], tag: [3, 8] }
export const LOBBY = { race: 15000, tag: 25000 }
const READY = 4500 // to get to the start and count down
const RACE_MOST = 240000, AFTER_FIRST = 60000
export const TAG_LONG = 180000
const TOUCH = 2.2, SAFE = 3000 // metres; a new "it" waits this long before tagging
const SHOW = 12000 // the result stays this long
export const TOTAL = COURSE.gates * COURSE.laps
const TAU = Math.PI * 2

export const onCourse = a => ({ x: COURSE.x + COURSE.rx * Math.cos(a), z: COURSE.z + COURSE.rz * Math.sin(a), h: Math.atan2(-COURSE.rx * Math.sin(a), COURSE.rz * Math.cos(a)) })
export const gate = n => onCourse(COURSE.a + n / COURSE.gates * TAU) // n = 0 is the start line, n = 8 is the same place a lap later
export function grid(i) { // two by two behind the line
  const q = onCourse(COURSE.a - 0.08 - 0.09 * (i >> 1)), s = i % 2 ? 1.7 : -1.7
  return { x: q.x + Math.cos(q.h) * s, z: q.z - Math.sin(q.h) * s, h: q.h }
}
export function circle(i, n) { // the players of a game of tag, looking at the middle
  const a = i / n * TAU + 0.4
  return { x: ARENA.x + Math.sin(a) * 9, z: ARENA.z + Math.cos(a) * 9, h: a + Math.PI }
}
const find = (s, id) => s.who.find(w => w.id === id)
// Still taking part? A driver who finished is free to go.
export function playing(s, id) { const w = s && s.phase !== 'done' && find(s, id); return !!w && !w.out && !(s.g === 'race' && w.ms) }

export function lobby(g, id, name, now, wait) {
  const at = now + (wait === undefined ? LOBBY[g] : wait)
  return { g, phase: 'lobby', at, due: at, who: [{ id, name, n: 0, ms: 0 }] }
}
export function join(s, id, name) {
  if (s.phase !== 'lobby' || find(s, id) || s.who.length >= SIZE[s.g][1]) return false
  s.who.push({ id, name, n: 0, ms: 0 })
  return true
}
function done(s, now) { s.phase = 'done'; s.at = now; s.due = now + SHOW }
function results(s, now) { // is the race over?
  const left = s.who.filter(w => !w.ms && !w.out)
  if (!left.length) done(s, now)
  else if (s.who.some(w => w.ms)) s.due = Math.min(s.due, now + AFTER_FIRST)
}
function pass(s, id, now) { // `id` becomes it
  const old = find(s, s.it)
  if (old) old.ms += Math.max(0, now - s.since)
  s.it = id; s.since = Math.max(now, s.at); s.safe = Math.max(now, s.at) + SAFE
}
// Returns the next state (null = nothing going on any more), or the same object. `pick` chooses the first "it": 0 <= pick < 1.
export function leave(s, id, now, pick) {
  const w = find(s, id)
  if (!w) return s
  if (s.phase === 'lobby') { s.who = s.who.filter(q => q !== w); return s.who.length ? s : null }
  if (s.phase === 'done') return s
  if (s.g === 'race') { if (!w.ms) { w.out = 1; results(s, now) } return s }
  if (s.it === id) pass(s, null, now)
  s.who = s.who.filter(q => q !== w)
  if (s.who.length < 2) { if (s.it) pass(s, null, now); done(s, now) } else if (!s.it) pass(s, s.who[Math.floor(pick * s.who.length)].id, now)
  return s
}
export function tick(s, now, pick) {
  if (now < s.due) return s
  if (s.phase === 'done') return null
  if (s.phase === 'lobby') {
    if (s.who.length < SIZE[s.g][0]) { done(s, now); s.few = 1; s.due = now + 5000; return s }
    s.phase = 'run'; s.at = now + READY
    s.due = s.at + (s.g === 'race' ? RACE_MOST : TAG_LONG)
    if (s.g === 'tag') { s.it = null; s.since = s.at; pass(s, s.who[Math.floor(pick * s.who.length)].id, now) }
    return s
  }
  if (s.g === 'race') for (const w of s.who) { if (!w.ms) w.out = 1 }
  else pass(s, null, now)
  done(s, now)
  return s
}
// A player is now at x, z. m = 0 walking, 1 driving, anything else away. `at` gives the last known place of another player.
// Returns true when the state changed.
export function moved(s, id, x, z, m, now, at, pick) {
  if (s.phase !== 'run' || now < s.at) return false
  const w = find(s, id)
  if (!w) return false
  if (s.g === 'race') {
    if (w.ms || w.out) return false
    if (m !== 1) { leave(s, id, now, pick); return true }
    const q = gate(w.n + 1)
    if (Math.hypot(x - q.x, z - q.z) > COURSE.reach) return false
    if (++w.n >= TOTAL) { w.ms = Math.max(1, Math.round(now - s.at)); results(s, now) }
    return true
  }
  if (m !== 0) { leave(s, id, now, pick); return true }
  if (s.it !== id && Math.hypot(x - ARENA.x, z - ARENA.z) > ARENA.r + 3) { pass(s, id, now); return true } // running away makes you it
  if (now < s.safe) return false
  const near = (ax, az, o) => { const p = at(o); return !!p && Math.hypot(ax - p[0], az - p[1]) < TOUCH }
  if (s.it !== id) { if (near(x, z, s.it)) { pass(s, id, now); return true } return false }
  const got = s.who.find(o => o.id !== id && near(x, z, o.id))
  if (got) pass(s, got.id, now)
  return !!got
}
// Best first. Race: finished by time, then by gates. Tag: the least time being it.
export const ranking = s => [...s.who].sort((a, b) => (s.g === 'tag' ? a.ms - b.ms : (a.ms || 1e9) - (b.ms || 1e9) || (a.out || 0) - (b.out || 0) || b.n - a.n))
// Small on purpose; the daily cap is LIMIT.mini in js/home/data.js.
export function prize(s, id, best) {
  const list = ranking(s), i = list.findIndex(w => w.id === id), w = list[i]
  if (!w || s.few) return 0
  if (s.g === 'tag') return s.who.length < 2 ? 5 : i === 0 ? 30 : 15
  if (!w.ms) return 0
  return s.who.length < 2 ? (best ? 20 : 10) : i === 0 ? 30 : i === 1 ? 20 : 15
}
