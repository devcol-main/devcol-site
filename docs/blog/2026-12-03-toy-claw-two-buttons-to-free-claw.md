---
title: "Toy Claw: From a Two-Button Arcade Claw to Free Four-Way Control in Unity"
description: "The first Toy Claw build copied a real arcade machine: hold one button to move sideways, one to move forward, and the claw drops on release. It went offline the same day. Notes on what changed in the relaunch: free four-way control with a GRAB button and a 30-second aim timer, a nudge, a guaranteed first win, and three new modes."
date: 2026-12-03
workedOn: 2026-12-03
track: "Toy Claw relaunch"
category: "Toy Claw"
sidebar: "Two Buttons to Free Control"
outline: deep
tags: [Unity, Game Design, WebGL]
image: /projects/toy-claw-1.jpg
---

# Toy Claw: From a Two-Button Arcade Claw to Free Four-Way Control in Unity

[Toy Claw](/projects/toy-claw) is a claw machine built in Unity 6 with real physics: the toys pile up, lean on each other and slip out of the claw on the way to the chute. It first went up on November 13 and came down again a few hours later. This is what was wrong with that first build and what the version that went back up on December 3 does differently.

You can [play it in the browser](/arcade/toy-claw).

## The first build: faithful to the cabinet

The first version copied the control scheme of a real arcade machine. There were two buttons. You held the first one to move the claw sideways and let go to stop. Then you held the second one to move it forward, and the claw dropped the moment you released it. On a keyboard those were `J` and `K`.

That scheme is authentic, and it's also why real claw machines are hard. You get one pass on each axis. If you stop a little short on the first axis there is no way back, and the whole coin is spent on a drop you already know will miss. On a real cabinet you can at least lean over and look down the side. In a 3D view on a phone, judging depth from a fixed camera is harder, so a miss on the first axis is easy to make and impossible to fix.

The modes were Classic, Challenge and Zen, and the safety net was a full-strength grip after eight misses in a row.

## Taking it offline

Rather than patch the control scheme on a live page, I took the game down the same day while it was reworked: the page, the sidebar entry, the project card and the WebGL build all came out. The removal commit names the commit to restore from, which kept the way back short.

## What changed in the relaunch

### Free claw control and a GRAB button

The claw now moves in any direction while you hold the arrow pad, the arrow keys or `WASD`, as often as you like. Nothing happens until you press **GRAB**, and then the claw goes all the way down where it is, closes and carries what it caught to the chute.

Free movement on its own would remove all pressure, so there is a 30-second aim timer. When it runs out, the claw grabs on the spot. That keeps the decision moment of the arcade version (you still commit to one drop) while letting you correct the position as many times as you need before that.

### Nudge

Each play can rock the cabinet once before GRAB. Physics piles settle into positions where the toy you want is wedged under two others, and in the first build the only answer was to spend coins until the pile changed by itself. A nudge is free, once per play, and loosens it.

### A first win you can count on

The first play, and the play after eight misses in a row, almost always comes up with a toy. The eight-miss rule was in the first build already. The first-play rule is new: a player who opens the game for the first time should see the whole loop (grab, carry, chute, the NEW TOY popup) before deciding whether it's fair.

### Three more modes and something to come back for

- **Daily**: today's machine with five free plays and three featured toys picked from the date, the same for everyone.
- **Time Attack**: one coin for 90 seconds of free plays. The score is the number of toys won.
- Daily **missions**, a daily bonus that adds a Power Grip charge on the seventh day in a row, and three unlockable **machines** with their own colours and music (Ocean at 25% of the collection, Berry at 50%, Mint for the Unicorn).

The game is in English and Korean now, has four UI themes, and opens with the DevCol logo intro the other arcade games use.

## Testing on a phone

The relaunched build was tested on an Android phone before it went live, and that round added three fixes: a fallback for the logo intro when the video can't play, a tutorial written for touch instead of keys, and fixes in the machine shop. The web build is about 14 MB, compressed with a fallback that decompresses in the browser, so it runs on GitHub Pages without server configuration.

## What carries over

The toy collection (15 toys in four rarities), the grip gauge and Power Grip all survived from the first build unchanged. What changed is the part between inserting a coin and pressing GRAB, which is the part a player spends most of their time in.

The full rules, every mode and the credits are on the [Toy Claw project page](/projects/toy-claw).
