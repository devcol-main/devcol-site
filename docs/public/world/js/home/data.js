// Items, prices, limits and the check of a home save. Pure data and functions, no DOM and no three.js:
// devcol-world-server keeps a copy (src/rules.js, `npm run rules`) and applies the same check to what it stores.
export const VERSION = 1
const table = (kind, rows) => rows.map(([id, name, ko, icon, price, more]) => ({ id, kind, name, ko, icon, price, ...more }))
const F = (where, time, weight, size) => ({ where, time, weight, size })

export const FISH = table('fish', [ // price = what the shop pays; size = shadow and model length in metres
  ['sardine', 'Sardine', '정어리', '🐟', 12, F('sea', 'any', 10, 0.35)],
  ['mackerel', 'Mackerel', '고등어', '🐟', 20, F('sea', 'day', 8, 0.5)],
  ['seabream', 'Sea bream', '도미', '🐠', 55, F('sea', 'day', 4, 0.6)],
  ['squid', 'Squid', '오징어', '🦑', 35, F('sea', 'night', 7, 0.5)],
  ['eel', 'Conger eel', '붕장어', '🐍', 70, F('sea', 'night', 4, 0.9)],
  ['puffer', 'Pufferfish', '복어', '🐡', 60, F('sea', 'any', 4, 0.4)],
  ['tuna', 'Tuna', '참치', '🐟', 220, F('sea', 'any', 1, 1.3)],
  ['minnow', 'Minnow', '피라미', '🐟', 10, F('lake', 'any', 10, 0.25)],
  ['carp', 'Carp', '잉어', '🐟', 30, F('lake', 'day', 7, 0.6)],
  ['perch', 'Perch', '퍼치', '🐠', 35, F('lake', 'day', 5, 0.45)],
  ['catfish', 'Catfish', '메기', '🐟', 50, F('lake', 'night', 6, 0.8)],
  ['goldcarp', 'Golden carp', '황금 잉어', '🐠', 180, F('lake', 'any', 1, 0.7)],
])
export const SHELLS = table('shell', [
  ['cockle', 'Cockle', '새조개', '🐚', 8, { weight: 10 }], ['clam', 'Clam', '백합', '🐚', 10, { weight: 9 }], ['scallop', 'Scallop', '가리비', '🐚', 16, { weight: 6 }],
  ['conch', 'Conch', '소라', '🐚', 24, { weight: 4 }], ['starfish', 'Starfish', '불가사리', '⭐', 20, { weight: 5 }], ['pearl', 'Pearl oyster', '진주조개', '🦪', 90, { weight: 1 }],
])
export const FRUITS = table('fruit', [
  ['apple', 'Apple', '사과', '🍎', 12, { color: '#e2473f' }], ['orange', 'Orange', '오렌지', '🍊', 14, { color: '#ff9a2e' }],
  ['cherry', 'Cherry', '체리', '🍒', 16, { color: '#c42548' }], ['peach', 'Peach', '복숭아', '🍑', 20, { color: '#ffb199' }],
])
export const FLOWERS = table('flower', [
  ['daisy', 'Daisy', '데이지', '🌼', 8, { color: '#ffffff' }], ['tulip', 'Tulip', '튤립', '🌷', 12, { color: '#ff6f91' }], ['sunflower', 'Sunflower', '해바라기', '🌻', 14, { color: '#ffc42e' }],
  ['lavender', 'Lavender', '라벤더', '🪻', 14, { color: '#a184e8' }], ['rose', 'Rose', '장미', '🌹', 22, { color: '#d92b45' }],
])
// Crops grow one stage per watered day; `days` waterings make them ripe the day after the last one. `seed` = price of a seed.
export const CROPS = table('crop', [
  ['carrot', 'Carrot', '당근', '🥕', 22, { days: 2, seed: 14, color: '#ff8a2b' }], ['potato', 'Potato', '감자', '🥔', 24, { days: 2, seed: 16, color: '#c99a5b' }],
  ['tomato', 'Tomato', '토마토', '🍅', 36, { days: 3, seed: 24, color: '#e2473f' }], ['corn', 'Corn', '옥수수', '🌽', 40, { days: 3, seed: 28, color: '#ffd23e' }],
  ['strawberry', 'Strawberry', '딸기', '🍓', 46, { days: 3, seed: 34, color: '#e8304f' }], ['pumpkin', 'Pumpkin', '호박', '🎃', 75, { days: 4, seed: 48, color: '#ff8c1a' }],
])
export const SEEDS = CROPS.map(c => ({ id: c.id + '-seed', kind: 'seed', name: c.name + ' seeds', ko: c.ko + ' 씨앗', icon: '🌱', price: Math.floor(c.seed / 2), buy: c.seed, crop: c.id }))
// Furniture. buy = shop price, sells for a quarter. w x d = footprint in metres. at: 'both' | 'out' | 'in'. sale: always | daily | reward
const S = (buy, w, d, at, sale, more) => ({ buy, w, d, at, sale, ...more })
export const FURNITURE = table('furniture', [
  ['chair', 'Chair', '의자', '🪑', 0, S(60, 1, 1, 'both', 'always')], ['table', 'Table', '탁자', '🪵', 0, S(110, 2, 1, 'both', 'always')],
  ['bed', 'Bed', '침대', '🛏️', 0, S(240, 2, 2, 'in', 'always')], ['lamp', 'Floor lamp', '스탠드', '💡', 0, S(90, 1, 1, 'both', 'always')],
  ['rug', 'Rug', '러그', '🟥', 0, S(80, 2, 2, 'both', 'always', { flat: 1 })], ['shelf', 'Shelf', '선반', '🗄️', 0, S(130, 2, 1, 'in', 'always')],
  ['fence', 'Fence', '울타리', '🚧', 0, S(20, 1, 1, 'out', 'always')], ['pot', 'Flower pot', '화분', '🪴', 0, S(45, 1, 1, 'both', 'always')],
  ['bench', 'Garden bench', '정원 벤치', '🪑', 0, S(120, 2, 1, 'both', 'always')], ['mailbox', 'Mailbox', '우체통', '📮', 0, S(70, 1, 1, 'out', 'always')],
  ['sofa', 'Sofa', '소파', '🛋️', 0, S(320, 2, 1, 'in', 'daily')], ['tv', 'Television', '텔레비전', '📺', 0, S(420, 2, 1, 'in', 'daily')],
  ['piano', 'Piano', '피아노', '🎹', 0, S(900, 2, 1, 'in', 'daily')], ['fireplace', 'Fireplace', '벽난로', '🔥', 0, S(560, 2, 1, 'in', 'daily')],
  ['clock', 'Tall clock', '괘종시계', '🕰️', 0, S(280, 1, 1, 'in', 'daily')], ['aquarium', 'Aquarium', '수조', '🐠', 0, S(480, 2, 1, 'in', 'daily')],
  ['desk', 'Desk', '책상', '🖥️', 0, S(260, 2, 1, 'in', 'daily')], ['fridge', 'Fridge', '냉장고', '🧊', 0, S(340, 1, 1, 'in', 'daily')],
  ['stove', 'Stove', '가스레인지', '🍳', 0, S(310, 1, 1, 'in', 'daily')], ['parasol', 'Parasol', '파라솔', '⛱️', 0, S(220, 2, 2, 'out', 'daily')],
  ['lantern', 'Stone lantern', '석등', '🏮', 0, S(180, 1, 1, 'out', 'daily')], ['well', 'Well', '우물', '🪣', 0, S(460, 2, 2, 'out', 'daily')],
  ['windmill', 'Windmill', '풍차', '🌀', 0, S(800, 3, 3, 'out', 'daily')], ['fountain', 'Fountain', '분수', '⛲', 0, S(700, 3, 3, 'out', 'daily')],
  ['tent', 'Tent', '텐트', '⛺', 0, S(380, 3, 3, 'out', 'daily')], ['swing', 'Swing', '그네', '🌳', 0, S(360, 3, 1, 'out', 'daily')],
  ['trophy', 'Golden fish', '황금 물고기상', '🏆', 0, S(1200, 1, 1, 'both', 'reward')], ['shellarch', 'Shell arch', '조개 아치', '🐚', 0, S(800, 3, 1, 'both', 'reward')],
  ['fruitcart', 'Fruit cart', '과일 수레', '🛒', 0, S(700, 2, 1, 'both', 'reward')], ['rosearch', 'Rose arch', '장미 아치', '🌹', 0, S(800, 3, 1, 'both', 'reward')],
])
for (const f of FURNITURE) f.price = Math.floor(f.buy / 4)

export const ALL = [...FISH, ...SHELLS, ...FRUITS, ...FLOWERS, ...CROPS, ...SEEDS, ...FURNITURE]
export const ITEM = Object.fromEntries(ALL.map(i => [i.id, i]))
// The collection book: a full page earns the furniture piece and some coins, once.
export const BOOK = [
  { id: 'fish', name: 'Fish', items: FISH, prize: 'trophy', coins: 500 }, { id: 'shell', name: 'Shells', items: SHELLS, prize: 'shellarch', coins: 200 },
  { id: 'fruit', name: 'Fruit', items: FRUITS, prize: 'fruitcart', coins: 100 }, { id: 'flower', name: 'Flowers', items: FLOWERS, prize: 'rosearch', coins: 150 },
]

export const LIMIT = { coins: 9999999, stack: 999, plots: 16, startPlots: 6, out: 200, room: 40, bytes: 32768, isle: 30, roomSize: 8, mini: 200 }
export const YIELD = 3 // pieces per harvested plot, plus one for every day a friend watered it
export const PLOT_PRICE = 150 // times how many extra plots you will have
export const START_COINS = 100

// Days change at 00:00 UTC for everyone (09:00 in Korea).
export const DAY_MS = 86400000
export const dayOf = ms => Math.floor(ms / DAY_MS)
export function rng(seed) { // mulberry32
  let s = seed | 0
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export const daily = (day, seed, what) => rng(Math.imul(day, 7919) ^ Math.imul(seed, 104729) ^ Math.imul(what + 1, 15485863))
export function weighted(list, r) { let n = r() * list.reduce((a, i) => a + (i.weight || 1), 0); for (const i of list) if ((n -= i.weight || 1) < 0) return i; return list[list.length - 1] }
export const shopToday = day => { const r = daily(day, 0, 1), l = FURNITURE.filter(f => f.sale === 'daily'), out = []; while (out.length < 4) out.push(l.splice((r() * l.length) | 0, 1)[0]); return out }
export const todaysFish = day => FISH[(daily(day, 0, 2)() * FISH.length) | 0] // bites three times as often today

// ---- crops ----
// plot: null | { c: crop id, s: days watered so far, w: day of the last watering, b: extra harvest from friends, f: day a friend last watered }
export const grown = (p, day) => p.s - (p.w >= day ? 1 : 0) // today's watering shows tomorrow
export const ripe = (p, day) => grown(p, day) >= ITEM[p.c].days
export const thirsty = (p, day) => p.w < day && !ripe(p, day)
// A visitor helps each crop once a day: one more to harvest, and it counts as today's watering when that was still missing.
export const helpable = (p, day) => !!p && !ripe(p, day) && p.f !== day && p.b < 9
export function help(p, day) { if (thirsty(p, day)) { p.s++; p.w = day } p.b++; p.f = day }

export function blank(seed, now) {
  return { v: VERSION, seed, at: now, coins: START_COINS, bag: {}, book: {}, prizes: {}, day: 0, taken: [], asked: 0, mini: 0, plots: new Array(LIMIT.startPlots).fill(null), out: [], room: [], paint: 0 }
}

// Returns a clean copy, or null when anything is unknown, out of range or too big. Never repairs: callers decide what to do.
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b
const plain = o => !!o && typeof o === 'object' && !Array.isArray(o)
const KEYS = Object.keys(blank(0, 0))
export function check(s) {
  try {
    if (!plain(s) || s.v !== VERSION || JSON.stringify(s).length > LIMIT.bytes || Object.keys(s).some(k => !KEYS.includes(k))) return null
    if (!int(s.seed, 0, 4294967295) || !int(s.at, 0, 4e12) || !int(s.coins, 0, LIMIT.coins) || !int(s.day, 0, 1e6) || !int(s.asked, 0, 1e6) || !int(s.mini, 0, LIMIT.mini) || !int(s.paint, 0, 5)) return null
    if (!plain(s.bag) || !plain(s.book) || !plain(s.prizes) || ![s.taken, s.plots, s.out, s.room].every(Array.isArray)) return null
    const bag = {}, book = {}, prizes = {}
    for (const k in s.bag) { if (!Object.hasOwn(ITEM, k) || !int(s.bag[k], 1, LIMIT.stack)) return null; bag[k] = s.bag[k] }
    for (const k in s.book) { if (!BOOK.some(b => b.items.some(i => i.id === k)) || s.book[k] !== 1) return null; book[k] = 1 }
    for (const k in s.prizes) { if (!BOOK.some(b => b.id === k) || s.prizes[k] !== 1) return null; prizes[k] = 1 }
    if (s.taken.length > 64 || !s.taken.every(n => int(n, 0, 99))) return null
    if (!int(s.plots.length, LIMIT.startPlots, LIMIT.plots)) return null
    const plots = s.plots.map(p => {
      if (p === null) return null
      if (!plain(p) || !CROPS.some(c => c.id === p.c) || !int(p.s, 0, 9) || !int(p.w, 0, 1e6) || !int(p.b, 0, 9) || !int(p.f, 0, 1e6)) throw 0
      return { c: p.c, s: p.s, w: p.w, b: p.b, f: p.f }
    })
    const spots = (list, max, place, half) => {
      if (list.length > max) throw 0
      return list.map(q => {
        const f = Array.isArray(q) && q.length === 4 && typeof q[0] === 'string' && Object.hasOwn(ITEM, q[0]) && ITEM[q[0]]
        if (!f || f.kind !== 'furniture' || (f.at !== 'both' && f.at !== place) || !int(q[3], 0, 3)) throw 0
        // halves of a metre: a piece with an odd side stands on the middle of a cell
        if (![q[1], q[2]].every(v => typeof v === 'number' && Number.isInteger(v * 2) && Math.abs(v) <= half)) throw 0
        return [q[0], q[1], q[2], q[3]]
      })
    }
    return { v: VERSION, seed: s.seed, at: s.at, coins: s.coins, bag, book, prizes, day: s.day, taken: [...s.taken], asked: s.asked, mini: s.mini, plots, out: spots(s.out, LIMIT.out, 'out', LIMIT.isle), room: spots(s.room, LIMIT.room, 'in', LIMIT.roomSize / 2), paint: s.paint }
  } catch { return null }
}
