---
title: "Melon Merge Update: A Shake That Actually Loosens the Pile, Special Fruit and a Paused Game-Over Timer"
description: "The first SHAKE powerup in Melon Merge jolted the crate for half a second and rarely changed anything. Notes on the update that made it a two-second rock with an invisible ceiling and a paused game-over countdown, added SHAKE, RIPEN and BOMB special fruit every 600 points, and gave the crate five backgrounds."
date: 2026-12-03
workedOn: 2026-11-25
track: "Melon Merge powerup update"
category: "Melon Merge"
sidebar: "Shake, Special Fruit, Backgrounds"
outline: deep
tags: [TypeScript, Game Design, Physics]
image: /projects/melon-merge-gameplay.jpg
---

# Melon Merge Update: A Shake That Actually Loosens the Pile, Special Fruit and a Paused Game-Over Timer

[Melon Merge](/projects/melon-merge) is a fruit merging puzzle: drop fruit into a wooden crate, two of a kind merge into the next bigger one, and you try to grow a watermelon before the pile crosses the line at the top. It runs on a small rigid-body simulation written for the game, in TypeScript and Canvas 2D, with no physics engine. It went up on November 13. The update from November 25 is mostly about one powerup that didn't do its job, and about what happened to the game-over rule once it did.

You can [play it in the browser](/arcade/melon-merge).

## The shake that didn't shake

Melon Merge has two powerups. **RIPEN** grows one fruit by a level in place. **SHAKE** is the answer to the most common way a game goes wrong: two fruit of the same kind stuck apart, with a bigger one wedged between them.

In the first build SHAKE moved the crate left, right, left for about half a second. Small fruit bounced a little and the big ones barely moved. A pile that was jammed before the shake was usually jammed after it, so the button was easy to forget.

The new SHAKE rocks the crate for two seconds: ten pulses left and right, and each pulse also bumps the pile upward, which is what actually lets fruit slide past each other. Small fruit still moves more than big fruit, but a watermelon shifts too. Anything of the same kind that bumps together on the way merges and scores as usual.

## Two problems a stronger shake causes

### Fruit leaving the crate

A pile pushed upward ten times can throw a small fruit over the wall. While the crate shakes there's an invisible ceiling over it, so everything stays inside.

### The game-over line during a shake

The game ends when a fruit that has landed stays above the dotted line over the rim for three seconds in a row. A two-second shake lifts fruit above that line on purpose, so without a change the powerup could end your game. Now the game-over countdown pauses while the ceiling is up and carries on from where it stopped once it's gone.

## Special fruit

Powerups used to arrive only by score: a new SHAKE every 800 points and a new RIPEN every 1200, up to three of each. That stays, and on top of it, every 600 points the next fruit in the queue is a **special fruit**. It has a small badge and a soft glowing outline, and it merges with any fruit of the same level, like a normal one.

- **SHAKE** (sky-blue badge) and **RIPEN** (gold badge) give you one more of that powerup when they merge, up to the usual three.
- **BOMB** (navy badge with a lit fuse) explodes where it merges and throws nearby fruit outward and up, hardest close to the blast. The blast scores nothing itself, but fruit it knocks together can merge.

The kinds take turns, so the same one never comes twice in a row. The bomb uses the same tricks as the shake: the invisible ceiling keeps the fruit in the crate, and the game-over countdown pauses for a moment after the blast.

All of this goes through the same seeded core as the rest of the rules. The core takes the elapsed time and returns a list of events (drop, merge, impact, powerup, game over), and shakes and blasts are inputs to it like a drop is. The same seed and the same inputs still replay the same game, shakes included, which is what the tests are built on.

## Softer fruit and five backgrounds

Two changes are only visual, and the physics underneath is the same:

- Fruit squash against the side they touched, wobble two or three times and settle in about 0.7 seconds, and the fruit at the bottom of a pile sags a little under the weight on top. A hard landing flicks a few drops of juice. Two merging fruit stretch toward each other and get pulled into the merge point before the new one pops in.
- The single mint-to-sky background became five: a fruit stand with a striped awning, a gingham picnic cloth, an orchard, patterned wallpaper and a watercolor wash, most of them gently moving. A new one is picked every game, or you can pin one in Options.

Reduced motion, from the OS setting or the Options panel, still cuts the wobble and the crate shake down and turns off the screen shake.

The build grew from about 172 KB to 208 KB, font and logo included, still with no audio files: every note is synthesized with WebAudio. The full rules and scoring table are on the [Melon Merge project page](/projects/melon-merge).
