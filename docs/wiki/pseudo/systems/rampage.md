---
title: "Boss Sheets and the First Boss, Rampage"
description: "How I design a PSEUDO boss on one sheet before building it, separating new mechanisms from tunable numbers, and the first sheet in use: Rampage's identity, two phases, attack patterns, part-break shield and the problems the first playtest found."
publishAt: 2026-11-04
outline: deep
---

# Boss Sheets and the First Boss, Rampage

[Enemies and AI](/wiki/pseudo/systems/enemy-ai) explains the machinery every boss runs on: data phases, a boss State Tree, and the shared attack loop linked inside it. This page is about the step before that machinery: how I plan a boss on paper, and the first boss planned that way, Rampage.

## Why a sheet before the boss

Boss work splits into two very different kinds of cost.

**Mechanisms** cost code and builds. A boss that leaps onto the player needs movement that lands on a target position. A boss that grabs needs a paired animation and a way to hold the player. An arena hazard needs an actor and server logic. Each of these is new code, and finding one halfway through building a boss means stopping, designing it, compiling, and redoing the parts that touched it.

**Numbers** cost nothing to change. Health, damage, cooldowns, ranges and recovery times live in the enemy data asset and are tuned during play without a build.

So a boss sheet is written before the boss exists, and its job is to surface every mechanism up front while letting the numbers stay rough. A "?" is a fine value. A missing mechanism is not. The process is:

1. Fill the template. Rough numbers are fine.
2. Mark every row that needs something the game doesn't have yet in a **New mechanism** column: leap to target, charge, grab, summon, arena hazard.
3. Build all the marked mechanisms in one pass, put the numbers in data, then playtest and tune data only.

Everything boss-specific lives in two assets, `DA_Enemy_<Name>` for data and `ST_Boss_<Name>` for authored behavior. Bosses are never tied to a level, so the same boss can move to another stage without anything in the level changing.

## The template

The sheet has five sections:

- **Identity**: name and assets, role (stage boss or mid-boss), a reference boss from another game and what to copy from it (pace, pressure, readability), size and speed feel, and how long the fight should take ("how many player combos to kill, how many hits to die").
- **Phases**: the HP threshold where each starts, what changes (buffs, speed, shield mode, new patterns), and the transition performance.
- **Patterns**: one row per attack pattern with its phase, start condition (distance, cooldown), the sequence of moves, the telegraph, the defense type (parryable, unblockable, dodge only), the recovery window the player gets to punish, any special movement, and the New mechanism flag.
- **Gimmicks**: breakable parts, shields, weak points, arena interaction.
- **Open questions**: whatever needs a decision before the feel pass.

The recovery column turned out to be the most useful one. Writing "recovery: none" in a row is much harder to ignore than feeling vaguely that a boss is relentless.

## Rampage

Rampage is the Stage 1 boss: a heavy brute built from Paragon's Rampage model. The brief is a big, slow hitter that **leaps at the player** and leaves readable pauses after its combos. It's built and playable. A first feel pass added recovery steps after its big attacks, the leap slam, and attack choice by distance; walk speed, scale and the rock throw are still ahead.

| | |
|---|---|
| Assets | `DA_Enemy_Rampage`, `ST_Boss_Rampage` |
| Role | Stage boss (Stage 1 for now) |
| First numbers | Max health 1500, defense 20, attack power 12 |
| Size | Scale 1 in data; the level instance is at scale 2 for a visual check |

<figure>
  <img src="/blog/pseudo-training-map-02.jpg" alt="Inside the boss arena: Rampage close to the camera with motion blur, its health bar at the top of the screen." loading="lazy">
  <figcaption>Rampage in its arena on the test map, with the boss bar at the top.</figcaption>
</figure>

### Phases

| Phase | Starts at | Change | Transition |
|---|---|---|---|
| 1 | Fight start | Three melee swings, a ground smash, a rock throw | — |
| 2 | 50 % health | Damage x1.2, animations x1.15 speed, a regenerating shield, an enraged throw | An enrage animation with super armor |

The phase change is pure data: the threshold, the damage buff, the play-rate multiplier and the shield mode are fields in the phase list, and the new phase 2 patterns unlock because they require the phase tag.

### Patterns

| Pattern | Phase | Starts when | Sequence | Telegraph | Defense |
|---|---|---|---|---|---|
| Single melee | 1, 2 | Within 2 m | One of three swings | — | Parryable |
| Smash chain | 1 | Within 3 m, 14 s cooldown | Swing, swing, ground smash | Floor ring + red flash | Swings parryable, smash unblockable |
| Rock throw | 1 | 5–20 m | Tears a rock out of the ground and throws it | Purple flash | Dodge only |
| Rampage | 2 | Within 3 m, 12 s cooldown | Swing, swing, ground smash | Floor ring + red flash | As the smash chain |
| Double toss | 2 | 5–20 m, 16 s cooldown | Two enraged throws | Purple flash | Dodge only |
| Leap slam | — | 5–15 m, 11 s cooldown; off with a broken arm | Leaps onto the player's position and slams | Floor ring (500 cm) at the landing spot from the attack start, 1.44 s warning (1.25 s in phase 2) | Get out of the ring |

The distance bands make the fight push and pull. Close in and Rampage chains melee; back off and it throws or leaps. When the attack it rolled is out of range and another one fits the current distance, it uses that one instead of walking in. Running away is never safe, and standing in front of it isn't either.

### The shield and breakable parts

Rampage has three breakable parts: each arm (150 health) and its back (120, which only takes damage from behind, at 1.5x). In phase 2 a shield goes up. Breaking either group, both arms or the back, drops the shield and stuns Rampage for 5 seconds. Twenty seconds after the stun ends, the shield regenerates.

That gives phase 2 a goal beyond draining health. You can work on the arms from the front while parrying, or get behind it for the back, which is faster but means dodging through its swings. Either way the stun is the big punish window of the fight.

## What the first playtest found

The first playable version showed the problems the sheet was meant to catch, and they're all now written into it.

**No recovery after melee.** Every melee row had "none yet" in the recovery column, and it played that way: Rampage chained one sequence into the next with no gap to answer. The feel pass added a recovery step after the big hits: 1.4 s after the Ground Smash, 1.2 s after the Stump Slam and 1.6 s after the leap slam, each followed by a short 0.2–0.4 s opening. Rampage holds its facing and has no attack armor during a recovery, so it is the punish window. Single melee swings and throws are steps inside patterns and get no recovery. Whether hits during recovery should do bonus damage is still an open question.

**The rock throw is hard to read.** The rock leaves the hand too early, and it's too small to see at range. That's a tuning fix (release timing and rock scale) plus a trail effect, not a new mechanism.

**It feels too slow.** The scale-2 visual check needs matching speed. Doubling the scale doubles the stride, so walking speed has to go to around 630 cm/s to keep the feet from sliding. The final scale is still undecided.

## The one new mechanism: a leap slam

The brief said Rampage leaps at the player, and the first build has no leap. It's the only pattern on the sheet marked as a new mechanism:

| Pattern | Phase | Starts when | Sequence | Defense | Recovery | Mechanism |
|---|---|---|---|---|---|---|
| Leap slam | — | Far (5–15 m) | Leap onto the player, impact area attack | Get out of the ring | 1.6 s | Jump to the target position (built) |

The leap is now built. It reuses the leap the game already had for other bosses, so no Motion Warping plugin was added. The landing spot is locked when the attack starts, which is also when the warning ring appears there, and it is checked for floor, room for the body, nav mesh and a free path; a spot that fails is pulled back toward Rampage in 50 cm steps, and if none fits it slams in place. Damage and reaction are the same as the Ground Smash.

Still open on the leap: whether Rampage can be hit in the air, and how it plays in the real Stage 1 arena with its pillars. How it was built: [Making a UE5 boss fair to fight](/blog/2027-01-02-pseudo-boss-recovery-step-safe-landing-leap-slam-attack-choice-by-distance).

## Related pages

- [Enemies and AI](/wiki/pseudo/systems/enemy-ai): the State Tree, attack selection, and how data phases and the boss tree divide the work.
- [Defense](/wiki/pseudo/systems/defense): parryable, unblockable and dodge-only attacks, and the groggy gauge.
- [Breakable parts and the part shield](/blog/2026-11-18-pseudo-breakable-parts-shield) and [boss phases and patterns](/blog/2026-11-18-pseudo-boss-phases-statetree): build logs for how the shield, the parts and the phase layer were made.
- [Recovery steps, the leap slam and attack choice by distance](/blog/2027-01-02-pseudo-boss-recovery-step-safe-landing-leap-slam-attack-choice-by-distance): build log of the first feel pass.
- [Boss stuck in its approach](/blog/2026-12-10-pseudo-statetree-moveto-stuck-max-approach-time): why Rampage has a 4 s approach time limit.
