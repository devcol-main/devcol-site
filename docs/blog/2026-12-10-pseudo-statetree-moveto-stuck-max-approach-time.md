---
title: "UE5 Boss Stands Still Next to the Player: a State Tree Approach Task Waiting on a MoveTo That Reports Moving at Speed 0, and Why Every Walking Enemy Needs an Approach Time Limit"
description: "A boss in my UE5 game stood still for up to 83 seconds with the player 165 to 394 cm away. Its State Tree sat in an Approach task whose MoveTo stayed in the Moving status with zero velocity, and the task had no time limit. How I narrowed it down from five hypotheses, the 4-second give-up that fixed it, and how to check your own AI for the same trap."
date: 2026-12-10
publishAt: 2026-12-10
workedOn: 2026-12-07
track: "Boss idles next to the player"
category: "Debugging / Movement & Combat"
sidebar: "Boss Stuck in Approach"
image: /blog/pseudo-approach-timeout-c.jpg
outline: deep
tags: [UE5, AI, State Tree, Navigation, Debugging]
---

# UE5 Boss Stands Still Next to the Player: a State Tree Approach Task Waiting on a MoveTo That Reports Moving at Speed 0, and Why Every Walking Enemy Needs an Approach Time Limit

If an enemy in your game sometimes stands next to the player and does nothing for a minute, look at its approach step before anything else. In my case the boss's [State Tree](https://dev.epicgames.com/documentation/unreal-engine/overview-of-state-tree-in-unreal-engine) had entered its Approach task, the path following said the move was still "Moving", the boss's speed was 0, and nothing in the task could end it, because the boss had no approach time limit. A 4-second limit fixed it. I still do not know why the move stalled. The lesson holds anyway: an approach that can only end when the move ends will hang whenever the move does.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-approach-timeout-c.jpg" alt="A MoveTo stuck on Moving at speed 0 kept the boss's approach task running for 83 s." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-approach-timeout-c-dark.jpg" alt="A MoveTo stuck on Moving at speed 0 kept the boss's approach task running for 83 s." loading="lazy">
</figure>

## What the stall looked like

Rampage is a big melee boss in PSEUDO with breakable arms and back parts (the [Rampage page](/wiki/pseudo/systems/rampage) has the design). In a listen-server test after several break and repair cycles, it stopped attacking for about 70 seconds while the players stood 165 cm away. A hit from the player got it going again.

A boss with a target in reach should pick an attack within a few seconds. I built a one-player repro: god mode, spawn the boss 300 cm away, let the player stand still in front of it, and step through the part states with console commands (nothing broken, right arm broken, both arms, everything broken plus the back, then everything repaired). A script logged every attack and re-placed the player whenever a roar pushed them beyond 400 cm.

In the last segment, after 147 attacks, the boss stopped for **82.9 seconds**. It happened once in about 450 seconds of fighting.

## Five things it was not, and one it was

The enemy brain works like this (the [State Tree build log](./2026-11-15-pseudo-enemy-ai-statetree-core) has the details): Find Target, Select Attack, Approach Target until the attack is in range, then Run Attack, and back to Select Attack.

| # | Hypothesis | How I checked | Result |
|---|---|---|---|
| 1 | The boss dropped its target (left its home area or the lose radius) | Bosses use no perception; a valid target means inside the home area and within the lose radius. No "lost target" line during the stall | Ruled out |
| 2 | An attack ability never ended | During the stall the boss owned no tags (no attacking state) and no montage was playing | Ruled out |
| 3 | A leaked attack token kept Select Attack waiting | The log showed the selection had already happened (`selected ...MeleeC (1 candidates, target 255 cm)`), and bosses do not use tokens | Ruled out |
| 4 | A leftover tag from the break / repair cycles filtered out every attack | After the full repair, the filter log listed the full attack set as usable; no broken-part tags left | Ruled out |
| 5 | Teleporting the boss (I had moved it back after a fall in the original test) broke its move | 3 rounds with the boss and player teleported right after a push, 1 round with the boss teleported mid-walk, 60 s each: 50 to 53 attacks per round, longest gap 2.6 s | Ruled out |
| 6 | The Approach task's MoveTo never finished and nothing ended the task | See below | **Confirmed** |

The confirmation came from the log and a probe of the boss during the stall. The last tree lines were the transition into Approach and the task's `EnterState()`, and then there was no State Tree or AI log line for 83 seconds. The probe showed:

- movement mode walking, max speed 315, velocity 0, acceleration 0
- move input not ignored, time dilation 1
- the path following (a crowd following component) status: **Moving**
- the next path point about 200 cm away
- a fresh synchronous path query to the target: valid, not partial, 3 points

So the navigation was fine and the movement component was free to move. The path follower kept saying it was moving while the boss stood still.

When I nudged the player into range with one light attack, the approach state completed, the tree went from Approach to Attack, and a melee attack started 0.4 s later.

## Why nothing ended the task

The Approach task's `Tick` ends in exactly three cases:

1. the selected attack is in range,
2. the path following goes Idle and a new move request fails,
3. the AI controller's "is this approach still allowed?" check says no.

The third check ends a walk after the enemy's `MaxApproachTime`, or, for an enemy holding an attack token, after the token approach limit. `MaxApproachTime` is a field in the enemy's data asset, and 0 means "no limit". Rampage had 0. As a boss, it holds no token. So for Rampage, a move that stays "Moving" without moving the pawn kept the task running forever. The player's hit only ended it by chance, by moving the player into range.

Why the crowd path following reported Moving at speed 0, I do not know. Two ideas I did not check: the move was requested in the same frame the Ground Smash attack ended, while its root motion was still blending out; or crowd avoidance against the player capsule standing on the end of the path. Both would need an engine-level trace with crowd debugging and verbose path following logs.

## The fix: give up after 4 seconds

The give-up path already existed. Another boss, Sevarog, used it with 2.5 s. I set `MaxApproachTime` to 4 s on both Rampage data assets and changed no code. A stuck approach now logs `approach for <attack> gave up after 4.x s`, and the tree goes back to Select Attack, which issues a fresh move or picks a different attack.

Checked in a one-player session after the data change:

- With the player stepping 150 cm away every 1.5 s, the give-up fired: `approach for ...GroundSmash gave up after 4.0 s (target 542 cm)`, and in the same millisecond `selected ...MeleeA (4 candidates, target 542 cm)`. Before the change this exit did not exist for Rampage.
- A replay of all five segments, with the player put back at a fixed spot after every push: the last segment ran 240 s with 220 attacks and a longest gap of 2.6 s. No stalls, no give-ups needed, no lost targets.

There is a side effect I accept: Rampage no longer chases a player who backs off for more than 4 s with one attack in mind. It picks again, and at range a rock throw is the natural answer.

What I could not show is the original stuck move happening again and ending after 4 s. The stall happened once, with the boss west of the arena wall where my re-placement script had walked the fight, and did not come back in 400 s near the arena centre. It may depend on the spot, near a wall or a navmesh edge. The time limit covers it wherever it happens.

One more trap from the harness itself: my first replay re-placed the player "in front of the boss" after every roar. That walked the fight west until the boss left the floor and lost its target. Re-placing the player at a fixed home spot fixed the test.

## Checking your own enemies

- **Find every approach or chase step that only ends when the move ends.** If it has no time limit, it will hang the day the move stalls. Give it one, even a generous one.
- **Treat "0 = no limit" as a warning.** I now want the enemy data validation to warn when an enemy with a State Tree has `MaxApproachTime` 0 and no token.
- **For a "does nothing" report, log the active State Tree state first** (`log LogStateTree Verbose`). Here the stall showed at once as a task that entered and never logged again.
- **Probe the path following status next to the velocity.** "Moving" with speed 0 and acceleration 0 means the follower is waiting on something; a valid path query rules out the navmesh.
- **Leave a stall detector in your test harness.** No attack for more than 12 s with the target in reach, then dump the last tree lines, tags, montage, velocity and move status. It would have found this much faster.

Related: the same give-up is part of the [attack token system](./2026-12-01-pseudo-attack-tokens-strafe-eqs), where enemies holding a token also have an approach limit.
