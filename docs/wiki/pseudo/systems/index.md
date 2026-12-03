---
title: "Systems"
description: "Design notes on PSEUDO's mechanics: the 2d6 dice system, combat, elements, damage and progression."
publishAt: 2026-10-20
---

# Systems

How PSEUDO plays, one system per page. Each page covers the rules first, then the reasoning behind them.

## The core idea

> **Skill earns you the chance to roll. Luck decides the result.**

Good play (perfect dodges, parries, clean combos) charges dice. Spending a die rolls 2d6, and the result decides how strong the effect is. Every other system either feeds the dice or is changed by them.

## How the systems connect

<WikiLoop
  title="The core loop"
  :top="[
    { title: 'Perfect inputs', text: 'A combo input on the beat, a perfect parry or a perfect dodge.', link: '/wiki/pseudo/systems/defense' },
    { title: 'Pips', text: 'Each one is a stored die. You hold up to three.' },
    { title: 'Roll 2d6', text: 'The sum is judged as one of five grades.', link: '/wiki/pseudo/systems/dice', accent: true },
    { title: 'Effect', text: 'Attack buffs you, Curse debuffs an enemy, Guard protects you.' },
  ]"
  :back="[
    { title: 'Bad-luck stack', text: 'A bad roll adds a stack you can see.' },
    { title: 'Luck goes up', text: 'Each stack raises Luck.', link: '/wiki/pseudo/systems/stats-and-level' },
    { title: 'Wider perfect windows', text: 'Higher Luck widens the perfect-input windows, so pips come back faster.', link: '/wiki/pseudo/systems/combo-and-cancels' },
  ]"
  back-label="On a bad roll"
  caption="You don't get better rolls by playing well. You get more rolls, and bad luck feeds back into your next chance."
/>

Try the roll itself. Press Roll a few times, then Roll 100 times and watch your results settle onto the exact odds.

<DiceRoller />

## Pages

<WikiCards :cards="[
  { title: 'Dice: 2d6, Grades and Reversal', link: '/wiki/pseudo/systems/dice', text: 'The main combat resource and how a roll is judged.', img: '/blog/pseudo-dice-hud-01.jpg', alt: 'The dice panel in the lower right of the screen' },
  { title: 'Combos and Cancels', link: '/wiki/pseudo/systems/combo-and-cancels', text: 'How attacks chain: the combo graph, the input buffer, cancel windows, skill chords and combos across a weapon swap.', stat: '~80 ms', statLabel: 'shortest perfect window in real time' },
  { title: 'Defense: Guard, Parry, Dodge', link: '/wiki/pseudo/systems/defense', text: 'The resolve chain for an incoming hit and what a perfect parry or dodge earns.', img: '/blog/pseudo-glitch-time-01.jpg', alt: 'Green-tinted slow motion after a perfect dodge' },
  { title: 'Weapons: Two Slots, One Swap Key', link: '/wiki/pseudo/systems/weapons', text: 'The roster, ranged resources, weapons as data, and stowing weapons out of combat.', stat: '2', statLabel: 'slots: one melee, one ranged' },
  { title: 'Damage Formula', link: '/wiki/pseudo/systems/damage-formula', text: 'Every term of the formula, with worked examples checked against training dummies.', img: '/blog/pseudo-training-map-01.jpg', alt: 'Top-down view of the combat test map' },
  { title: 'Elements and Reactions', link: '/wiki/pseudo/systems/elements', text: 'Resistances, status buildup, element shields and the reaction table.', stat: '10', statLabel: 'elements' },
  { title: 'Stats and Level', link: '/wiki/pseudo/systems/stats-and-level', text: 'The primary stats, how they become combat values, and XP and levels.', stat: '5', statLabel: 'primary stats, soft cap at 100' },
  { title: 'Skill Tree', link: '/wiki/pseudo/systems/skill-tree', text: 'Weapon trees and a common tree, and how nodes unlock features through tags.', stat: '4', statLabel: 'node types' },
  { title: 'Camera', link: '/wiki/pseudo/systems/camera', text: 'Per-state camera values, tag-driven modes, staying off walls, and the side-view override.', stat: '65–85°', statLabel: 'field of view, idle to sprint' },
  { title: 'Enemies: One AI Framework', link: '/wiki/pseudo/systems/enemy-ai', text: 'The shared State Tree, data-driven attack selection, the roster, and how bosses add phases.', img: '/blog/pseudo-swingreach-01.jpg', alt: 'A boss bringing its hammer down on the player' },
  { title: 'Movement and Level Metrics', link: '/wiki/pseudo/systems/level-metrics', text: 'Measured jump, sprint, dash and slope limits, and the rules every level follows.', img: '/blog/pseudo-level-metrics-1.png', alt: 'The gym map with gap lanes, height blocks and ramps' },
  { title: 'Boss Sheets and Rampage', link: '/wiki/pseudo/systems/rampage', text: 'Planning a boss on one sheet, and the first boss: phases, patterns and the part-break shield.', img: '/blog/pseudo-training-map-02.jpg', alt: 'Rampage in its arena with the boss bar' },
  { title: 'Controls', link: '/wiki/pseudo/systems/controls', text: 'Keyboard and gamepad layouts per weapon state, tap-versus-hold rules, and remapping.', stat: '3', statLabel: 'weapon states: melee, pistols, stowed' },
]" />
