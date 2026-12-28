// The one layout every page shares, so only the style differs. Metres; ground is y = 0, the sea is y = SEA.
export const SEA = -1.2
export const LAND = { rx: 13.2, rz: 10.8, p: 2.6 }
export const PLAZA_R = 4.8
export const HOUSE = { x: -6.4, z: -5.3, ry: 0.55 }
export const DECK = { x: 7.5, z: -5, w: 6, d: 5, y: 0.14 }
// id, x, z (on the deck, from its centre), quarter turns, footprint w x d as in js/home/data.js
export const FURN = [
  ['rug', 0, 0.1, 0, 2, 2], ['sofa', 0, -1.6, 0, 2, 1], ['table', 0, 0.1, 0, 2, 1], ['chair', 1.9, 0.1, 3, 1, 1], ['lamp', -1.9, -1.6, 0, 1, 1],
]
export const TREES = [
  ['round', -10.8, 0.6, 1.15, 0.2], ['bloom', -0.9, -8.6, 1.2, 0.75], ['round', -9.3, 5.4, 0.95, 0.5], ['pine', -11.2, -4.2, 0.95, 0.4], ['pine', 2.9, -9.2, 0.85, 0.9], ['palm', 11, 4.4, 1, 0.3],
]
export const CLUMPS = [[-6, 2.6, 9], [5.9, 1.2, 8], [-2.6, -5.5, 7], [3.2, 6.6, 9], [-4.2, 7.2, 7], [9.6, 0.4, 6]]
export const ROCKS = [[8.2, 6.2, 0.75, 0.2], [9.3, 6, 0.42, 0.8], [-12, 3.4, 0.6, 0.5]]
export const LAMPS = [[4.55, 2.6], [-4.7, 1.6]]
export const BENCH = { x: -2.75, z: 3.55, ry: 2.48 }
export const STEPS = [[-4.3, -2.9], [-4.85, -3.3], [-3.75, -2.45]]
export const WALK_R = 3.75, IDLE_A = 0.27
// flower spots, the same in every style: [x, z, size 0..1, colour 0..1]
export function flowers(rng) {
  const r = rng(17), out = []
  for (const [cx, cz, n] of CLUMPS) { const t = r(); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 0.25 + r() * 1.05; out.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, r(), r() < 0.6 ? t : r()]) } }
  return out
}
export const GROW = { v: 0 } // F: metres the player has added all round
export const landR = a => { const c = Math.abs(Math.cos(a)) / LAND.rx, s = Math.abs(Math.sin(a)) / LAND.rz; return Math.pow(Math.pow(c, LAND.p) + Math.pow(s, LAND.p), -1 / LAND.p) + GROW.v }
// free grass spot: not on the plaza, deck, house or beach
export function free(x, z, m = 0.4) {
  if (Math.hypot(x, z) < PLAZA_R + m || Math.hypot(x, z) > landR(Math.atan2(z, x)) - 0.6) return false
  if (Math.abs(x - DECK.x) < DECK.w / 2 + m && Math.abs(z - DECK.z) < DECK.d / 2 + m) return false
  if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < 3.4 + m) return false
  return TREES.every(t => Math.hypot(x - t[1], z - t[2]) > 0.6)
}
