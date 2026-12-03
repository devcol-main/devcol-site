// Shared PSEUDO wiki data: 2d6 grades and the butterfly signal for each grade.
// Source: wiki/pseudo/systems/dice.md and wiki/pseudo/world/butterfly-signals.md.
// The design names counts in words ("a few", "many", "a swarm"); the numbers here only illustrate them.

export type Signal = 'ice' | 'amber' | 'ember'

export const GRADES = [
  { name: 'Critical failure', short: 'Crit fail', sums: '2', signal: 'ember' as Signal, count: 1, countWord: 'One', glow: 0.55, speed: 7, motion: 'Slow' },
  { name: 'Failure', short: 'Failure', sums: '3–5', signal: 'ice' as Signal, count: 3, countWord: 'A few', glow: 0.45, speed: 4.5, motion: 'Dim' },
  { name: 'Normal', short: 'Normal', sums: '6–8', signal: 'ice' as Signal, count: 6, countWord: 'Some', glow: 0.8, speed: 3.6, motion: 'Normal brightness' },
  { name: 'Success', short: 'Success', sums: '9–11', signal: 'amber' as Signal, count: 12, countWord: 'Many', glow: 1, speed: 2.8, motion: 'Bright' },
  { name: 'Critical success', short: 'Crit success', sums: '12', signal: 'amber' as Signal, count: 22, countWord: 'A swarm', glow: 1.25, speed: 2.2, motion: 'Brightest' },
]

// Exact odds per grade, in percent
export const ODDS_2D6 = [100 / 36, 900 / 36, 1600 / 36, 900 / 36, 100 / 36]
export const ODDS_ADV = [1 / 2.16, 22 / 2.16, 80 / 2.16, 97 / 2.16, 16 / 2.16]

export function gradeOf(sum: number) {
  if (sum <= 2) return 0
  if (sum <= 5) return 1
  if (sum <= 8) return 2
  if (sum <= 11) return 3
  return 4
}
