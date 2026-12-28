// F only: crops, machines, belts and robots. Rules and numbers, no drawing. Runs in fixed steps, so the same code plays live and catches up on time away.
import { rectSd } from './build.js'
const T = (name, price, days, seed, made, tint, again) => ({ name, price, days, seed, made, tint, again })
export const CROPS = { // prices and days as in js/home/data.js; again = keeps growing after a harvest
  carrot: T('당근', 22, 2, 14, '당근 주스', '#ef8a35'), potato: T('감자', 24, 2, 16, '감자칩', '#cfa463'), tomato: T('토마토', 36, 3, 24, '토마토 소스', '#d94a3c', 1),
  corn: T('옥수수', 40, 3, 28, '팝콘', '#f4cb45'), strawberry: T('딸기', 46, 3, 34, '딸기잼', '#dc3a50', 1), pumpkin: T('호박', 75, 4, 48, '호박죽', '#e98a30'),
}
export const YIELD = 3, HANDS = 3, BLOCKS = 6, RANGE = 9, AWAY = 3600
export const SPEED = { cook: 12, pack: 8, belt: 0.9, bot: 2.4 } // seconds per piece, metres per second. Short so the sample can be watched.
export const isCrop = id => Object.hasOwn(CROPS, id), isMade = id => id.startsWith('made-') && isCrop(id.slice(5)), isBox = id => /^box-\d{1,4}$/.test(id)
export const priceOf = id => (isCrop(id) ? CROPS[id].price : isMade(id) ? Math.round(CROPS[id.slice(5)].price * 2.2) : isBox(id) ? +id.slice(4) : 0)
export const nameOf = id => (isCrop(id) ? CROPS[id].name : isMade(id) ? CROPS[id.slice(5)].made : isBox(id) ? '선물 상자' : id)
const boxOf = (a, b) => 'box-' + Math.round((priceOf(a) + priceOf(b)) * 1.3)
export const KEEP = { cook: 6, pack: 6, chest: 24, belt: 3 }
export const DO = { pick: '작물 따기', put: '넣기', take: '꺼내기', water: '물 주기', sow: '씨 심기' }
export const ARG = { pick: ['any', ...Object.keys(CROPS)], put: ['cook', 'pack', 'belt', 'chest', 'ship'], take: ['chest', 'cook', 'pack'], water: [''], sow: Object.keys(CROPS) }
export const IF = { '': '언제나', noripe: '딸 작물이 없으면', many: '상자에 6개 이상이면', none: '상자가 비었으면' }
export const ripe = p => !!p && p.g >= CROPS[p.c].days
const takes = { cook: isCrop, pack: isMade, chest: () => true, ship: () => true, belt: () => true }

export const fresh = { garden: () => ({ p: Array(6).fill(null) }), cook: () => ({ i: [], o: [], c: '', t: 0 }), pack: () => ({ i: [], o: [], c: '', t: 0 }), chest: () => ({ i: [] }), belt: () => ({ i: [] }), bot: () => ({ b: [['pick', 'any', ''], ['put', 'chest', '']], h: [] }) }
const good = id => typeof id === 'string' && (isCrop(id) || isMade(id) || isBox(id)), int = (v, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : a), bagOf = (l, n) => (Array.isArray(l) ? l.filter(good).slice(0, n) : [])
export function check(k, d) { // a clean copy of whatever storage gave back
  if (!fresh[k]) return undefined; const n = fresh[k](); if (!d || typeof d !== 'object') return n
  if (k === 'garden') n.p = n.p.map((_, i) => { const p = Array.isArray(d.p) && d.p[i]; return p && isCrop(p.c) ? { c: p.c, g: int(p.g, 0, 9), w: p.w ? 1 : 0 } : null })
  else if (k === 'belt') n.i = (Array.isArray(d.i) ? d.i : []).filter(q => Array.isArray(q) && good(q[0]) && q[1] >= 0 && q[1] <= 1).slice(0, 3).map(q => [q[0], q[1]])
  else if (k === 'bot') { n.h = bagOf(d.h, HANDS); if (Array.isArray(d.b)) n.b = d.b.filter(b => Array.isArray(b) && Object.hasOwn(DO, b[0]) && ARG[b[0]].includes(b[1]) && Object.hasOwn(IF, b[2])).slice(0, BLOCKS).map(b => b.slice(0, 3)) }
  else { n.i = bagOf(d.i, KEEP[k]); if (k !== 'chest') { n.o = bagOf(d.o, 6); n.c = good(d.c) ? d.c : ''; n.t = Number.isFinite(d.t) ? Math.max(0, Math.min(60, d.t)) : 0 } }
  return n
}

// o: items() -> placed pieces { n: id, k, x, z, q, d }, rectOf(i), blocked(x, z), step(x, z, u, v) -> can walk between two points, sold(price)
export function farm(o) {
  const run = new Map(); let links = new Map(), list = [], grid = null, busy = false, stamp = 0
  const N = 80, cell = 0.5, ix = v => Math.round(v / cell) + N / 2, at = (i, j) => j * (N + 1) + i, xy = k => [((k % (N + 1)) - N / 2) * cell, (((k / (N + 1)) | 0) - N / 2) * cell]
  const of = k => list.filter(i => i.k === k)
  function layout() { // after anything moved: who feeds whom, and where a robot can walk
    list = o.items(); links = new Map(); stamp++
    for (const i of list) if (i.k === 'belt' || i.k === 'cook' || i.k === 'pack') { const R = o.rectOf(i), a = R[4], x = R[0] + Math.sin(a) * (R[3] / 2 + 0.3), z = R[1] + Math.cos(a) * (R[3] / 2 + 0.3); let best = null, m = 0.22; for (const j of list) if (j !== i && takes[j.k]) { const s = rectSd(x, z, o.rectOf(j)); if (s < m) { m = s; best = j } } if (best) links.set(i, best) }
    grid = new Uint8Array((N + 1) ** 2); const solid = list.filter(i => !['belt', 'bot', 'flower'].includes(i.k)).map(o.rectOf)
    for (let k = 0; k < grid.length; k++) { const [x, z] = xy(k); grid[k] = o.blocked(x, z) || solid.some(R => Math.abs(R[0] - x) < 5 && Math.abs(R[1] - z) < 5 && rectSd(x, z, R) < 0.28) ? 1 : 0 }
    for (const b of of('bot')) if (!run.has(b.n)) run.set(b.n, { x: b.x, z: b.z, h: b.q * Math.PI / 12, path: null, job: null, wait: 0, say: '' })
    for (const n of run.keys()) if (!list.some(i => i.n === n)) run.delete(n); else { const s = run.get(n); s.path = s.job = null; const b = list.find(i => i.n === n); if (Math.hypot(s.x - b.x, s.z - b.z) > RANGE + 4 || grid[at(ix(s.x), ix(s.z))]) { s.x = b.x; s.z = b.z } }
  }
  const enter = i => i.d.i.every(q => q[1] >= 0.33) && i.d.i.length < KEEP.belt
  const accept = (i, id) => takes[i.k] && takes[i.k](id) && (i.k === 'ship' || (i.k === 'belt' ? enter(i) : i.d.i.length < KEEP[i.k]))
  function give(i, id) { if (!accept(i, id)) return false; busy = true; if (i.k === 'ship') o.sold(priceOf(id), id); else if (i.k === 'belt') i.d.i.push([id, 0]); else i.d.i.push(id); return true }
  const stand = (i, D) => { const R = o.rectOf(i); let best = -1, m = 1e9; for (let u = ix(R[0] - 2.2); u <= ix(R[0] + 2.2); u++) for (let v = ix(R[1] - 2.2); v <= ix(R[1] + 2.2); v++) { if (u < 0 || v < 0 || u > N || v > N) continue; const k = at(u, v); if (D[k] < 0) continue; const [x, z] = xy(k), s = rectSd(x, z, R); if (s < 0.75 && s > 0.1 && D[k] < m) { m = D[k]; best = k } } return [best, m] }
  const from = new Int32Array((N + 1) ** 2), dist = new Int32Array((N + 1) ** 2), queue = new Int32Array((N + 1) ** 2)
  function flood(b, s) { // steps from the robot to everywhere within its range
    dist.fill(-1); const k0 = at(ix(s.x), ix(s.z)); dist[k0] = 0; from[k0] = -1; queue[0] = k0; let n = 1
    for (let q = 0; q < n; q++) { const k = queue[q], [x, z] = xy(k); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + u * cell, c = z + v * cell; if (Math.hypot(a - b.x, c - b.z) > RANGE || Math.abs(a) > 20 || Math.abs(c) > 20) continue; const m = at(ix(a), ix(c)); if (dist[m] >= 0 || grid[m] || !o.step(x, z, a, c)) continue; dist[m] = dist[k] + 1; from[m] = k; queue[n++] = m } }
  }
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2); let p = a; for (let i = 1; i <= n; i++) { const q = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; if (grid[at(ix(q[0]), ix(q[1]))] || !o.step(p[0], p[1], q[0], q[1])) return false; p = q } return true }
  function route(s, k) { const l = []; while (k >= 0) { l.unshift(xy(k)); k = from[k] } l[0] = [s.x, s.z]; const out = []; let i = 0; while (i < l.length - 1) { let j = l.length - 1; while (j > i + 1 && !clear(l[i], l[j])) j--; out.push(l[j]); i = j } return out }
  const stock = () => of('chest').reduce((n, c) => n + c.d.i.length, 0), anyRipe = () => of('garden').some(g => g.d.p.some(ripe))
  const cond = { '': () => true, noripe: () => !anyRipe(), many: () => stock() >= 6, none: () => !stock() }
  // pieces where this block could do something right now
  function places(b, [what, arg]) {
    const h = b.d.h
    if (what === 'pick') return h.length ? [] : of('garden').filter(g => g.d.p.some(p => ripe(p) && (arg === 'any' || p.c === arg)))
    if (what === 'water') return of('garden').filter(g => g.d.p.some(p => p && !p.w && !ripe(p)))
    if (what === 'sow') return of('garden').filter(g => g.d.p.some(p => !p))
    if (what === 'take') return h.length ? [] : of(arg).filter(i => (arg === 'chest' ? i.d.i : i.d.o).length)
    return h.length ? of(arg).filter(i => h.some(id => accept(i, id))) : []
  }
  function act(b, s) { // the work at the end of the walk
    const [what, arg] = s.job.b, i = s.job.i, d = i.d, h = b.d.h; busy = true
    if (what === 'pick') { const k = d.p.findIndex(p => ripe(p) && (arg === 'any' || p.c === arg)); if (k >= 0) h.push(...harvest(i, k)) } else if (what === 'water') d.p.forEach(p => { if (p && !ripe(p)) p.w = 1 })
    else if (what === 'sow') d.p.forEach((p, k) => { if (!p) d.p[k] = { c: arg, g: 0, w: 0 } }); else if (what === 'take') { const l = arg === 'chest' ? d.i : d.o; h.push(...l.splice(0, HANDS)) }
    else for (let k = 0; k < h.length; k++) if (give(i, h[k])) h.splice(k--, 1)
  }
  function harvest(i, k) { const p = i.d.p[k], c = CROPS[p.c], out = Array(YIELD).fill(p.c); if (c.again) { p.g = c.days - 2; p.w = 0 } else i.d.p[k] = null; return out }
  function robot(b, s, dt) {
    if (s.wait > 0) { s.wait -= dt; return }
    if (s.path) {
      busy = true; let go = SPEED.bot * dt
      while (go > 0 && s.path.length) { const [x, z] = s.path[0], l = Math.hypot(x - s.x, z - s.z); if (l > 0.01) s.h = Math.atan2(x - s.x, z - s.z); if (l <= go) { s.x = x; s.z = z; go -= l; s.path.shift() } else { s.x += (x - s.x) / l * go; s.z += (z - s.z) / l * go; go = 0 } }
      if (s.path.length) return; s.path = null; if (!s.job) return; const R = o.rectOf(s.job.i); s.h = Math.atan2(R[0] - s.x, R[1] - s.z); s.act = 0.7; return
    }
    if (s.act > 0) { busy = true; s.act -= dt; if (s.act <= 0) { act(b, s); s.job = null } return }
    let far = false
    for (const [n, c] of b.d.b.entries()) {
      if (!cond[c[2]]()) continue; const l = places(b, c); if (!l.length) continue
      flood(b, s); let best = null, m = 1e9; for (const i of l) { const [k, q] = stand(i, dist); if (k >= 0 && q < m) { m = q; best = [i, k] } }
      if (!best) { far = true; continue }
      s.job = { b: c, i: best[0] }; s.line = n; s.path = route(s, best[1]); s.say = ''; return
    }
    s.line = -1; s.wait = 1; s.say = far ? '갈 수 있는 길이 없거나 너무 멉니다' : b.d.h.length ? '들고 있는 물건을 넣을 곳이 없습니다' : b.d.b.length ? '지금은 할 일이 없습니다' : '명령이 없습니다'
    if (Math.hypot(s.x - b.x, s.z - b.z) > 0.6) { flood(b, s); const k = at(ix(b.x), ix(b.z)); if (dist[k] > 0) { s.path = route(s, k); s.wait = 0 } }
  }
  function step(dt) {
    busy = false
    for (const i of list) {
      const d = i.d
      if (i.k === 'cook' || i.k === 'pack') {
        const need = i.k === 'cook' ? 1 : 2; if (!d.c && d.i.length >= need && d.o.length < 6) { d.c = i.k === 'cook' ? 'made-' + d.i.shift() : boxOf(d.i.shift(), d.i.shift()); d.t = SPEED[i.k] }
        if (d.c) { busy = true; d.t -= dt; if (d.t <= 0) { d.o.push(d.c); d.c = ''; d.t = 0 } } const to = links.get(i); if (to && d.o.length && give(to, d.o[0])) d.o.shift()
      } else if (i.k === 'belt') {
        const l = d.i, to = links.get(i); for (let k = 0; k < l.length; k++) { const top = k ? l[k - 1][1] - 0.33 : 1, v = Math.min(top, l[k][1] + SPEED.belt * dt); if (v > l[k][1] + 1e-6) { l[k][1] = v; busy = true } } if (l.length && l[0][1] >= 1 && to && give(to, l[0][0])) l.shift()
      }
    }
    for (const b of list) if (b.k === 'bot') robot(b, run.get(b.n), dt)
    return busy
  }
  function skip(sec) { let quiet = 0, t = 0; while (t < sec && quiet < 6) { t += 0.25; quiet = step(0.25) ? 0 : quiet + 0.25 } return t } // time away: until nothing moves, or the limit
  function morning() { // crops that had water grow by a day, then sprinklers water the beds in reach
    let r = 0; for (const g of of('garden')) g.d.p.forEach(p => { if (p && !ripe(p) && p.w) { p.g++; if (ripe(p)) r++ } if (p) p.w = 0 }); spray(); return r
  }
  function spray() { let n = 0; for (const s of of('sprinkler')) for (const g of of('garden')) if (rectSd(s.x, s.z, o.rectOf(g)) < 2) g.d.p.forEach(p => { if (p && !p.w && !ripe(p)) { p.w = 1; n++ } }); return n }
  return { layout, step, skip, morning, spray, harvest, accept, give, run, link: i => links.get(i), get list() { return list }, get stamp() { return stamp } }
}
