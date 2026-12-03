---
title: "PSEUDO Wiki"
description: "Game design reference for PSEUDO, a solo Unreal Engine 5 action RPG built on 2d6 dice: how the systems work, why they work that way, and the world they sit in."
publishAt: 2026-10-20
---

# PSEUDO Wiki

This is the design reference for [PSEUDO](/blog/pseudo), the action RPG I'm building solo in Unreal Engine 5. The [DevLog](/blog/) records what happened while building it. The wiki records what the game *is*: the rules, the numbers behind them, and the reasoning that got them there.

Every page here is written from the working design documents in the game's repository. When a design changes, the page changes with it, and the page says what changed.

## Sections

<WikiCards wide :cards="[
  { title: 'Systems', link: '/wiki/pseudo/systems/', text: 'How the game plays: dice, combos, defense, weapons, damage, elements, progression, camera, enemies and controls. 13 pages.', img: '/blog/pseudo-dice-hud-02.jpg', alt: 'An All-in roll of 6 and 6: critical success and a double' },
  { title: 'World', link: '/wiki/pseudo/world/', text: 'The world, its symbols and the tone of the story, without the twists. 3 pages.', img: '/blog/pseudo-scan-03.jpg', alt: 'The scene drawn as green columns of zeros and ones' },
]" />

## The game in one loop

PSEUDO is built around one sentence: **skill earns you the chance to roll, luck decides the result.** Every system on this wiki either feeds that loop or is changed by it.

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

<DiceRoller />

## In the build

Screenshots from the current development build. Each one links to the page that explains what it shows.

<div class="shot-grid">
<figure>
  <img src="/blog/pseudo-glitch-time-01.jpg" alt="The game in Glitch Time: green tinted screen with scanlines and an afterimage of the player." loading="lazy">
  <figcaption>Glitch Time, the slow motion after a perfect dodge. <a href="/wiki/pseudo/systems/defense">Defense</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-scan-02.jpg" alt="The scan wave: the floor and walls in a teal halftone, enemies in a pale outlined look." loading="lazy">
  <figcaption>The pet drone's scan wave outlines Rampage and the enemies around it. <a href="/wiki/pseudo/systems/enemy-ai">Enemies</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-level-metrics-2.png" alt="Gap lanes seen from the player camera in the gym map." loading="lazy">
  <figcaption>Gap lanes in the gym map, where every jump distance was measured. <a href="/wiki/pseudo/systems/level-metrics">Level metrics</a></figcaption>
</figure>
</div>


## How to read the numbers

PSEUDO is data-driven. Stats, skill values, dice results and monsters live in spreadsheets that are imported into the engine as DataTables, so a balance change is a row edit, not a code change. That means two things for this wiki:

- **Probabilities are exact.** A 2d6 roll has the same odds in any build, so those numbers won't move.
- **Effect sizes are placeholders.** "+30% attack for 8 seconds" is a starting point that playtesting will change. When a number is a placeholder, the page says so.

## Status

PSEUDO is in active development, aiming for a Steam release. The systems pages describe the design as decided, which can run ahead of what's implemented. Where that matters, the page notes what is already in the build.
