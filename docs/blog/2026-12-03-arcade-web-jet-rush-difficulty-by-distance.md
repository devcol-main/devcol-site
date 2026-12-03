---
title: "Jet Rush: Making an Endless Runner Faster Without Making It Impossible"
description: "Jet Rush speeds up from 24 to 68 m/s, and the world generator still has to promise a way through. Design notes on tying sideways speed to forward speed, measuring the safe-path transition window in time instead of rows, why the slalom steps every three rows and not two, keeping boost out of the world, and sub-stepping collisions."
date: 2026-12-03
workedOn: 2026-11-13
track: "Jet Rush difficulty"
category: "Jet Rush"
sidebar: "Faster, Not Impossible"
outline: deep
tags: [TypeScript, Game Design, Procedural Generation]
image: /projects/jet-rush-1.jpg
---

# Jet Rush: Making an Endless Runner Faster Without Making It Impossible

[Jet Rush](/projects/jet-rush) is an endless flying runner through a city of sand-coloured boxes, written in TypeScript with a hand-written 3D projection on Canvas 2D. The jet flies forward on its own, and you steer, climb, dive and boost through the gaps. Nothing about the layout is hand-made: the world is generated row by row, 140 m ahead of the jet.

An endless runner has to get harder, and the usual lever is speed. Jet Rush starts at 24 m/s and gains 1 m/s every 45 m, up to 68 m/s at about 2 km. The problem is that the generator promises there is always a way through, and that promise is easy to break by accident once the speed changes. These are the rules that keep it, and the reasoning behind each one. The code for all of them is on the [project page](/projects/jet-rush#how-the-world-is-generated).

You can [play it in the browser](/arcade/jet-rush).

## The promise: a safe column in every row

The track is a grid: 10 columns of 2.5 m, and one row of boxes every 2.5 m of track. Every row has a **safe column** where no ground box is ever placed, and every ring sits in the middle of it. If the safe column never moved, the game would be a straight line. So it moves, one column at a time, and every move is a place where the run could become impossible.

## Harder with distance, never with time

Everything that gets harder (speed, box density, the share of towers, how narrow the corridor gaps are, how many rows have floating boxes) is a function of distance flown. None of it depends on how long you've been playing. That keeps two runs comparable: at 1,000 m every player faces the same rules, whether they got there carefully or fast.

## Sideways speed scales with forward speed

If the jet's sideways speed were fixed, every speed-up would shrink how far it can move sideways per row of track. At some speed, a safe column that moves one column over would no longer be reachable in time.

Jet Rush ties the two together: sideways speed tops out at 0.55 times the forward speed. Because of that, the jet can always move about 1.4 m sideways (0.55 of a column) per row of track, whatever the speed. The shape of a path you can fly stays the same for the whole run. What shrinks is the time you have to see it and react. That's the kind of difficulty the game is meant to have.

Climbing and diving are the exception. They top out at 6 m/s at any speed, and the generator accounts for that by always keeping the low path open (below).

## The transition window is measured in time

When the safe column moves, there's a **transition window**: for a number of rows, both the old and the new column are kept clear, the new column is cleared in advance so you can see the opening coming, and the column can't move again until the window is over.

The simple choice is a fixed number of rows. But a fixed number of rows is less and less time as the jet speeds up. So the window is defined as the number of rows the jet crosses in **0.5 seconds** at that point's speed, with a minimum of 2. That's 5 rows at 24 m/s and 14 rows at 68 m/s. The player always gets the same half second to react, which is the thing that actually matters.

A move is also skipped on a ring's row and the row before it, and cancelled if its early-cleared rows would cross a ring or a gate wall.

## Why the slalom steps every three rows

Slalom sections are a diagonal channel three columns wide that steps one column sideways on a fixed rhythm. A step every 2 rows would make a tighter channel, but worked out against the sideways speed above it needs 91% of the jet's top sideways speed, which is too much to ask of a person. So the slalom steps every 3 rows and turns around at the edge of the track.

## A low path and a high path

The safe column guarantees a path along the ground, at 0.9 m. Two kinds of obstacles could break it:

- **Floating boxes** always have their bottom at 2.2 m or higher. The jet flying the low path has its top at 1.25 m, so it passes under all of them, and they're free to hang over the safe column.
- **Moving obstacles** may never enter the low part of a cell that has to stay clear, at any moment of their movement. A slider's whole sweep has to avoid those cells, a dropper is never placed in one, and a charger's column has to be free in every row it will travel back through. If an obstacle can't satisfy the rule, it simply isn't placed.

Rings get their own space too: for the 10 rows before a ring and the row after it, no floating box may overlap the ring's column within 1.8 m of its height, so there is always a clear climb or dive to it. The generator plans rows ahead of where it fills them, so it already knows where the next ring will be.

## Boost doesn't touch the world

Boost multiplies the current speed by up to 1.35 (about 92 m/s at the top) and doubles distance points while held. It doesn't change anything the generator does. That makes it a straight trade: the same track, less time to react, twice the points. If boost also changed density or gaps, holding it would mean playing a different game, and scores would stop being comparable.

## Sub-steps for collisions

At 92 m/s, a slow frame (capped at 0.05 s) is 4.6 m of travel. A box is 2.5 m deep and the jet is 1.8 m long, so a single step could jump straight past a box without ever overlapping it. Each frame is cut into sub-steps of at most 1.25 m, half a cell, and while boost is ramping up the step is sized for the speed the jet will have reached by its end.

## Same seed, same world

All of this is deterministic. Randomness comes from a seeded generator and time comes in as a step length, so a seed plus a list of inputs replays the exact same world and run. On the site the seed is the current time. In development, `?seed=7` pins it, which makes a bug report reproducible and lets the tests replay exact runs.

The full rules, scoring, the Open map and the code for each rule are on the [Jet Rush project page](/projects/jet-rush).
