// F only: flower breeding. Plain Mendel: every plant has two copies of each gene and hands one of each to a seedling.
// A gene is stored as 0, 1 or 2 (how many copies). The game never shows genes or odds, only the colour that comes out.
export const COLORS = {
  white: ['하양', '#fffdf6'], yellow: ['노랑', '#f7cf4f'], red: ['빨강', '#d2463f'], pink: ['분홍', '#f3a3b5'], orange: ['주황', '#f08f43'],
  lilac: ['연보라', '#cdb6ec'], green: ['연두', '#b4d56c'], purple: ['보라', '#8b5fc0'], blue: ['파랑', '#4c7fe0'], black: ['검정', '#3a2b38'],
}
// swap: which colours a species cannot make, and what shows instead. best: the colour of the one rarest set of genes.
export const SPECIES = [
  { id: 'rose', name: '장미', best: 'blue', swap: { green: 'yellow' }, four: 1 },
  { id: 'tulip', name: '튤립', best: 'black', swap: { lilac: 'white' } },
  { id: 'daisy', name: '데이지', best: 'blue', swap: { green: 'yellow', lilac: 'white' } },
  { id: 'sunflower', name: '해바라기', best: 'black', swap: { pink: 'orange', lilac: 'white', purple: 'red' } },
  { id: 'lavender', name: '라벤더', best: 'blue', swap: { red: 'pink', orange: 'yellow' }, },
  { id: 'pansy', name: '팬지', best: 'blue', swap: { green: 'yellow' } },
  { id: 'cosmos', name: '코스모스', best: 'black', swap: { green: 'yellow', lilac: 'white' } },
  { id: 'hydrangea', name: '수국', best: 'blue', swap: { yellow: 'green', orange: 'pink' } },
]
// genes: a red, b yellow, c cool (shows only with two copies), d deep (roses only)
export function colorOf(s, [a, b, c, d = 0]) {
  const S = SPECIES[s]; let k
  if (a === 2 && b === 2 && c === 2) k = d ? 'purple' : S.best
  else { k = !a ? (b ? 'yellow' : 'white') : a === 1 ? (b ? 'orange' : 'pink') : b === 2 ? 'orange' : 'red'; if (c === 2) k = { white: 'lilac', yellow: 'green', pink: 'purple' }[k] || (k === 'red' && !b ? 'purple' : k); if (d === 2 && k === 'red') k = 'black' }
  return S.swap[k] || k
}
const three = [0, 1, 2]
export const colorsOf = SPECIES.map((S, s) => { const set = new Set(); for (const a of three) for (const b of three) for (const c of three) for (const d of S.four ? three : [0]) set.add(colorOf(s, [a, b, c, d])); return Object.keys(COLORS).filter(k => set.has(k)) })
// Shop seeds. White quietly carries one cool gene and the red rose one deep gene, so the rare colours start hidden in ordinary plants.
export const seedGenes = s => { const l = SPECIES[s].four ? [[0, 0, 1, 0], [0, 2, 0, 0], [2, 0, 0, 1]] : [[0, 0, 1], [0, 2, 0], [2, 0, 0]]; return l }
export const gamete = (g, r) => (g === 1 ? (r() < 0.5 ? 1 : 0) : g / 2)
export const cross = (x, y, r) => x.map((g, i) => gamete(g, r) + gamete(y[i], r))
// chance that a watered plant makes a seedling tonight: friends who watered help most, and every empty night helps a little
export const chance = (friends, dry) => Math.min(0.9, [0.2, 0.35, 0.5, 0.6, 0.7, 0.8][Math.min(5, friends)] + 0.05 * dry)
export const REACH = 1.36 // metres between two plants that count as neighbours

// One night. list: [{ x, z, d }] with d = { s, g, a: 0 sprout 1 bud 2 bloom, w: watered, f: friends, u: empty nights }; place(x, z) -> [x, z] or null.
export function night(list, place, r) {
  const born = [], used = new Set(), order = list.filter(i => i.d.a === 2 && i.d.w).sort(() => r() - 0.5)
  for (const i of order) {
    if (used.has(i)) continue
    const all = list.filter(j => j !== i && j.d.s === i.d.s && j.d.a === 2 && Math.hypot(j.x - i.x, j.z - i.z) < REACH), mates = all.filter(j => !used.has(j)), mate = mates.length ? mates[(r() * mates.length) | 0] : null
    const ok = r() < chance(i.d.f, i.d.u), at = ok && place(i.x, i.z); if (!at) { i.d.u = Math.min(9, i.d.u + 1); continue }
    used.add(i); i.d.u = 0; if (mate) { used.add(mate); mate.d.u = 0 }
    const c = colorOf(i.d.s, i.d.g), g = mate ? cross(i.d.g, mate.d.g, r) : i.d.g.slice()
    born.push({ x: at[0], z: at[1], d: { s: i.d.s, g, a: 0, w: 0, f: 0, u: 0, p: mate ? [c, colorOf(i.d.s, mate.d.g)] : [c] } })
  }
  for (const i of list) { if (i.d.a < 2) i.d.a++; i.d.w = 0; i.d.f = 0 }
  return born
}
export const forSale = day => [0, 1, 2].map(i => (day * 3 + i) % SPECIES.length) // three species a day, all eight within three days
