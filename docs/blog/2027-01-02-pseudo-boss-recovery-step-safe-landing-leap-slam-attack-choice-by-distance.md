---
title: "Making a UE5 Boss Fair to Fight: a Recovery Montage Inside the Attack Ability, a Leap Slam Whose Landing Spot Is Pulled Back Toward the Boss Until It Fits, and Attack Choice by Distance in a StateTree Task"
description: "Build log of a feel pass on PSEUDO's Stage 1 boss in UE5: a data-driven recovery step played by the GAS attack ability after an uncut attack (play rate from the recovery time, facing held to the end), a leap slam that locks its landing spot and floor ring at the attack start and checks floor, capsule room, nav mesh and a free path, pulling a bad spot back toward the boss in 50 cm steps, and an opt-in rule in the StateTree attack selection that swaps an out-of-range pick for one that fits now. With the test numbers and the one criterion two runs could not prove."
date: 2027-01-02
publishAt: 2027-01-02
workedOn: 2026-12-23
track: "Boss feel pass"
category: "Build Logs"
sidebar: "Boss Recovery and Leap Slam"
image: /blog/pseudo-rampage-feel-c.jpg
outline: deep
tags: [UE5, AI, StateTree, GAS, Animation, Boss, C++]
---

# Making a UE5 Boss Fair to Fight: a Recovery Montage Inside the Attack Ability, a Leap Slam Whose Landing Spot Is Pulled Back Toward the Boss Until It Fits, and Attack Choice by Distance in a StateTree Task

A boss that never pauses, never closes distance in a hurry and always walks up before it swings is hard to fight and dull to watch. This post covers three changes that fix that without a new movement plugin or a rewrite of the AI tree: a recovery step that the attack ability plays from data after an attack, a leap slam whose landing spot is checked and pulled back toward the boss until it is safe, and a rule that lets the boss pick an attack that fits the current distance instead of walking in for the one it rolled. The short answer for the leap: lock the landing spot when the attack starts, and search for a valid spot only along the line from the boss to the target, never around the target. The example is Rampage, the Stage 1 boss of PSEUDO, my UE5 action game.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-rampage-feel-c.jpg" alt="The boss now pauses after its big attacks, leaps at a player who keeps distance, and picks attacks that fit the range it is at." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-rampage-feel-c-dark.jpg" alt="The boss now pauses after its big attacks, leaps at a player who keeps distance, and picks attacks that fit the range it is at." loading="lazy">
</figure>

## What the first playtest of the boss asked for

The first playable Rampage chained one move into the next with no gap to answer, had no leap even though the design brief said it leaps at the player, and walked up to the player from far away before swinging. The [Rampage wiki page](/wiki/pseudo/systems/rampage) lists those findings and the boss's patterns; the phases and the pattern layer are in [the earlier build log](./2026-11-18-pseudo-boss-phases-statetree). This pass built the three remaining patterns:

1. A recovery step after attacks, with its length as data per attack.
2. A leap slam onto the player with an area impact and a telegraph.
3. Attack choice by distance: use what fits now instead of walking in from far.

Walk speed, scale and the rock throw were left for later.

## A recovery step that belongs to the attack

The attack data struct got two optional fields, `RecoveryMontage` and `RecoveryTime`. Both default to none, so every other enemy is unchanged. When an attack montage ends without being cut, the attack ability plays the recovery montage before it ends itself:

- attack armor is off, so player hits land;
- the boss's facing is held to the very end of the recovery;
- the play rate is montage length divided by `RecoveryTime`, so the designer sets seconds, not a rate (0 means the clip's own length);
- a hit that staggers the boss cuts it like any other attack.

I put the recovery inside the attack ability rather than making it a separate state in the State Tree. The ability stays "running" until the recovery is over, so patterns, the cooldown end and the short opening that follows an attack all keep their order with no change to the tree, and any enemy can get a recovery step from data alone.

These are the numbers for Rampage. The "opening" is the idle gap the AI leaves after an attack:

| Attack | Recovery | Opening after it | Before |
|---|---|---|---|
| Ground Smash | 1.4 s | 0.2-0.4 s | 0.5-1.0 s |
| Stump Slam | 1.2 s | 0.2-0.4 s | 0.5-1.0 s |
| Leap Slam | 1.6 s | 0.2-0.4 s | new |
| Melee C, both rock throws | none | 1.0-1.3 s | 0.5-1.0 s |

Melee and throws get no recovery step because they are steps inside patterns. The big hits got a long recovery and a shorter opening after it, so the punish window moved to where it reads best: right after the slam.

### Holding the facing until the recovery ends

The first test run failed 8 of 8 recovery checks: the boss ended each recovery turned 90 degrees, straight at the player who had moved to its side. The AI controller held the facing only while the montage counted as playing, and the engine stops counting a montage as playing when its blend-out starts, 0.25 s before the recovery ends. At a turn rate of 540 degrees per second, that was enough for the boss to swing round at the end of the punish window. I wrote up the engine side of this in [the update to an older post about the same blend-out window](./2026-11-04-pseudo-fire-blend-out-false-stuck). The fix is a flag: the recovery calls `HoldFacingUntilAttackEnds()` on the AI controller when it starts, and the flag is cleared when the attack ability ends. It also wins over a recovery turn rate, for other enemies that get a recovery step later.

### Ending the recovery cleanly

A review of the change found that starting the recovery could leave an attack's hit window open: the window's end event is ignored once the recovery montage is the active one. The trace window, the reflect bubble and the telegraph are now all closed when the recovery begins. Rampage was not affected, because its three attacks with a recovery are area attacks that never open the trace window, but the next enemy with a recovery on a swing would have been.

## The leap slam, and where it is allowed to land

The game already had a leap for other bosses: a flag on the attack and an anim notify state that times the flight. I described how it solves the arc in [the leap slam build log for another boss](./2026-12-20-pseudo-boss-leap-slam-launchcharacter-arc-data-driven-patterns-arena-entrance). Reusing it meant no Motion Warping. The new part was the landing.

The landing spot is locked when the attack starts, which is also when the warning ring appears there. Because the spot is fixed early, the ring shows where the boss will come down, and a player who walks or dashes out of it is safe. The boss lands 240 cm short of a standing player, and the impact area hits the player.

A new opt-in flag, `bLeapSafeLanding`, checks the spot before the boss commits to it:

- there is floor under it;
- the capsule has room to stand there;
- it is on the nav mesh;
- the way from the boss to it is free.

A spot that fails is pulled back toward the boss in 50 cm steps. If none fits, the boss slams in place.

I pull back along the line instead of searching around the player because every spot on that line lies between the boss and its target, and both of them are inside the arena. A search in a circle around the player can find a "valid" spot on the far side of a wall, and the boss would fly through it. Along the line it cannot.

The montage is built from the Ground Smash clips with the raised-arms frame held during the flight, because my copy of the character has no jump clips. All timing lives in the montage, so the game's slow motion slows the wind-up and the slam. The flight is physics in world time and slows with it.

Leap Slam data: 500-1500 cm range, 11 s cooldown, weight 1, a 500 cm ring, a 1.44 s warning (1.25 s in phase 2), damage and reaction as the Ground Smash. It is off while an arm is broken.

### The landing check that missed low boxes

The review also found that the landing check missed obstacles up to about 82 cm high, not the 40 cm I intended. The test capsule had been raised by 40 cm and its half height cut by 40, so its foot rose by 80 cm. Now each change takes half of the foot clearance: the foot sits 42 cm above the floor and the top of the capsule is unchanged. The test got a new case with a 60 cm high box that the old check could not see.

The same pass fixed a leap that started inside an overlap. The path sweep used to skip the check in that case; it now starts again 50 and 100 cm further along, which is less than one body radius, so it can never end up behind a wall the boss leans on. Still overlapping there means blocked.

A known limit remains: the test capsule is round at the foot, so it finds a 60 cm box only up to about 55 cm beside the landing spot. A low box 55-100 cm beside it is not found, and the body should then slide off its edge by a few tens of centimetres.

## Picking an attack that fits the distance

The third change is a new opt-in setting on the enemy data, `bPreferAttacksInRange`, applied in the Select Attack task of the State Tree. If the normal weighted pick is out of range and other attacks fit now, one of those is used instead, again by weight. Pending punishes and boss patterns are not changed.

I did not just raise the weight of the far attacks. Weights do not know the distance: the same roll would also favour them up close, and a melee pick from far away would still walk in.

## What the tests showed

All runs were in a combat test map, single player. The final numbers:

- **Recovery:** 9 of 9 passed after the facing fix (it had passed 1 of 9). Length matched the data within 0.1 s, the largest turn during a recovery was 0.0 degrees, and at 0.3x slow motion the recovery took over 2.5 times as long in real seconds with the facing still held.
- **Leap:** 9 of 9. Five leaps landed 8-17 cm off the ring centre with one hit each. With a low box behind the spot the leap was pulled in from 780 to 730 cm, at a wall from 1055 to 955, in a corner from 1481 to 1381. From the far corner it flew the full 1522 cm and was not pulled in.
- **Choice:** 3 of 3. Fresh bosses at 100, 350 and 1000 cm each opened with an attack that fit the distance and walked less than 80 cm.
- **Punish:** light attacks landed in the recovery, 3 hits each, 0 armored.

One failure was a bug in the test. The first corner case put the boss 2035 cm from the player, but the leap ends at 1500 cm, so the boss flew its full range and landed on free floor; the corner was never tested. Now the boss starts 1481 cm away so the spot really is in the corner, and the old setup stays as the full-range case.

One criterion is **not proven**: that the time the boss spends attacking stays within 0.75 to 1.25 times what it was before. One pair of runs gave 0.71 (a fail), a fresh pair gave 0.97 (24.0 s against 24.8 s), and the number of attacks per 55 s run scatters between 15 and 25. Two pairs show neither that it holds nor that it is broken, so it has to be judged in play. If the boss feels too passive or too busy, the knobs are the recovery time and the opening per attack.

The leap has not been played yet in the real Stage 1 arena with its pillars.

## Doing the same for your own boss

- Put a recovery step inside the attack ability, not in the AI tree, if your patterns and cooldowns are driven by the ability being active. Play it only when the attack montage ends uncut, turn attack armor off, and set its play rate from a time in seconds.
- Do not hold facing with `Montage_IsPlaying`. It turns false at the start of the blend-out. Use your own flag, set when the recovery starts and cleared when the ability ends.
- Close hit windows when you switch montages inside one ability. End events of the first montage may be ignored once the second is active.
- Lock a leap's landing spot when the attack starts, and show the telegraph there at the same moment.
- Validate the spot along the line from attacker to target (floor, capsule room, nav mesh, free path) and step back toward the attacker. Searching around the target can find spots behind walls.
- Check your test capsule's foot height when you shrink and raise it to ignore the floor. Both changes move the foot.
- For distance-aware attack choice, filter the candidate list by range at selection time. Weight tweaks cannot fix it because weights do not know the distance.
