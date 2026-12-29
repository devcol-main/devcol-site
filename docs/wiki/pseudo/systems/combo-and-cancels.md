---
title: "Combos and Cancels: The Combo Graph"
description: "How PSEUDO's melee and ranged combos work: one combo graph per weapon walked by a single runner ability, tag-gated transitions, a multi-branch input buffer, cancel windows set on the animation timeline, skill chords, and combos that continue across a weapon swap."
publishAt: 2026-10-21
outline: deep
---

# Combos and Cancels: The Combo Graph

Every attack in PSEUDO, from the first light swing to a skill, is a node in a graph. This page covers how that graph is built, how an input decides which node plays next, how inputs pressed too early are remembered, and how an attack can be cut short by a dodge, a parry or a dice roll.

The design goal behind all of it is the first combat pillar: **timing is the core skill**. Pressing on the beat (a *perfect input*) is worth more damage, more element buildup and faster dice charge, so the combo system has to be precise about when an input counts.

## One graph per weapon

Each weapon has a combo graph asset, for example `DA_ComboGraph_Greatsword` or `DA_ComboGraph_DualPistols`. A graph has two parts:

- **Entry transitions**: where a combo can start (a light press from idle, a heavy press, an attack while dashing).
- **Nodes**: one per attack.

A node holds:

| Field | What it is |
|---|---|
| `NodeId` | An internal name such as `Light_3` or `Light_5_Finisher`. Only the graph uses it. |
| `NodeTags` | What other systems ask about: `Attack.Type.Light`, `Attack.Type.Finisher`, and so on. |
| Montage and section | The animation to play. |
| Attack spec | Damage multiplier, perfect-input bonus, play rate, element override and the rest. |
| Transitions | Where you can go from here. |

A transition is `{InputTag, RequiredTags, BlockedTags} → NextNode`. Transitions are checked in order and the first match wins, so specific transitions sit above general ones.

One gameplay ability, the combo runner, walks the graph. It doesn't know what a greatsword is. Adding a new attack means adding a node and a transition in data, not writing a new ability.

### Why a graph and not a list

A fixed list (A → B → C → D → E) is fine until the first branch. Light and heavy branches, an attack out of a dash, a counter after a perfect parry, a swap attack mid-combo: each of those is just another transition in a graph, and each would be a special case in a list.

## Transition tags: one mechanism, three uses

`RequiredTags` and `BlockedTags` are checked against the tags the character currently has. That single check covers three different systems with no extra code:

| Use | Example tag | Comes from |
|---|---|---|
| Situational attacks | `State.Dashing`, `State.InAir`, `State.Perfect.Parry` | Movement and defense abilities |
| Skill tree unlocks | `Unlock.Combo.Greatsword.HeavyBranch` | An Unlock node on the skill tree |
| Directional moves | `Input.Dir.Forward`, `Input.Dir.Back` | Lock-on input |

So "the heavy branch only exists after you learn it" and "this attack only comes out of a dash" are the same kind of rule. A transition can also be blocked by a resource cost, which is how a pistol attack stops when the ammo runs out.

### What the server checks

Combos are predicted on the client so they feel instant. The client sends which node it chose, and the server only checks that the transition exists. It doesn't re-check the tags, because tags arrive at slightly different times on each machine and a strict check would reject legitimate attacks.

## The attack catalogue

| Attack | Input | Condition |
|---|---|---|
| Basic combo, light and heavy branches | Light / Heavy | Inside the combo window |
| Charge attack | Hold Heavy | — |
| Dash attack | Light | Dashing or just finished a dash |
| Counter | Light | Right after a perfect parry or perfect dodge |
| Swap attack | Weapon swap | Inside the swap window mid-combo |
| Jump / air slam | Light / Heavy | In the air |
| Guard counter | Light | While guarding |
| Directional moves | Heavy | Forward = lunge, back = launcher, while locked on |
| Pause combo | Light | After a deliberate pause inside the window |

The first five are in the vertical slice. The rest come after it.

### The greatsword layout

The greatsword started as a straight five-hit light chain. Testing it showed that the first two swings barely reach anything, which is wrong for a light attack. They're now a two-hit **heavy chain** on the heavy button (RMB, △ / Y), and the light chain is the last three swings, ending in the finisher. The graph change was data only: renamed nodes, different transitions and a heavy entry. The heavy swings still use the light numbers; making them hit harder is a tuning pass. A later rework made the chains longer by reusing the same swings as new graph nodes: four light hits in a row, or two lights, then a heavy and the finisher. The heavy chain on its own is unchanged. How it was built: [Light and Heavy Attacks From One GAS Combo Ability](/blog/2026-11-26-pseudo-light-heavy-combo-one-ability-two-specs).

## Perfect inputs

Each attack animation has a short *perfect window* marked on its timeline. A press inside it:

- adds +0.1 to a damage bonus that stacks up to +0.5 and resets when you take a hit,
- doubles the element buildup of the hit,
- charges dice pips.

Luck widens the window, by up to a set number of seconds before and after it. Attack speed shrinks it, because a faster montage covers the same window in less real time, so there is a real-time minimum of about 80 ms. A buffered press (see below) never counts as perfect: perfect means you pressed on the beat, not early.

The sword's lightning plays only on the attack that follows a perfect press, and the attacker's arm glows just before each window opens. How both are built for multiplayer is in [the perfect input effects build log](/blog/2026-12-05-pseudo-perfect-input-effects-replicated-flag-anim-notify).

## The input buffer

If you press attack slightly before the next window opens, the game shouldn't drop it. PSEUDO keeps a short buffer of blocked inputs and retries them when they become valid.

Three ideas get mixed up a lot, so here's how I separate them:

| Term | Behavior | Used? |
|---|---|---|
| Input buffer | A short memory, the latest press wins | Yes |
| Input queue | First in, first out | No: it drifts behind the player |
| Multi-branch buffer | Keep one early press per input, resolve against the branches that exist when the window opens | Yes, for combos |

The combo buffer holds up to three early inputs, one per input type, for 0.2 seconds. When the window opens, the newest press that has a valid transition wins. Inputs the current node can't use go straight to their own abilities, so pressing dodge mid-swing isn't swallowed by the combo.

When several inputs land on the same frame, priority is:

**perfect defense > dodge > parry > dice > jump > next combo hit**

Defense comes first because missing a dodge costs more than missing a hit.

## Cancel windows

An attack can be cancelled only inside a cancel window, which is a marker on the montage timeline. The marker carries the cancel types it allows: `Cancel.Dodge`, `Cancel.Jump`, `Cancel.Parry`, `Cancel.Dice`, `Cancel.Skill`, `Cancel.Move`. A heavy swing might allow a dodge cancel early and everything only at the end.

For defense, the build ended up simpler than that. Dash and guard cancel an attack at any moment **except the hit frames**, the part of the swing where the weapon is actually dealing damage. The hit window sets a `State.Attack.Committed` tag, and dash and guard are blocked while it's there. A dash pressed during the hit frames isn't dropped; it waits in the input buffer and comes out the moment they end. That's the feel I wanted: you commit to the hit itself, not to the whole animation. The marker-based cancel types stay in the design for later cases, like dice or skills cancelling only late in a swing.

All of this is timed with animation markers, never with timers. PSEUDO has a slow-motion effect on perfect dodges, and a timer would run at the wrong speed during it. An animation marker slows down with the animation, so the rules stay the same in slow motion.

### Moving during a swing

Melee attack clips have no root motion and play on the full body, so pushing the stick mid-swing makes the legs slide. The rule as built: movement input is ignored during the swing, and once the combo window opens (`State.Attack.CanMoveCancel`) a real stick push cancels the combo and you walk away. A small push below a threshold doesn't count, so a twitch of the stick doesn't throw away a combo. Every greatsword attack now takes a short forward step with the swing (a root motion force, so the clips stay unchanged), and an enemy it staggers is pushed back about as far; how that works is in [Longer Melee Combos From the Same Montage Sections and a Forward Step on Every Swing](/blog/2026-12-31-pseudo-combo-repeat-nodes-forward-step-root-motion-constant-force-victim-push). The greatsword doesn't use an upper/lower body split. Ranged weapons do, so you can walk while shooting.

## Skill chords

The keys around WASD are taken (guard, interact, potion, dice), so skills don't get their own buttons. Instead they're **chords**: hold a modifier and press an attack.

| | Gamepad | PC |
|---|---|---|
| Skill chord A | L1 + attack | Hold E + mouse button |
| Skill chord B | R1 + attack | Hold Left Ctrl + mouse button |

While the modifier is held, the character carries `Input.Modifier.SkillA` (or `SkillB`), and the skill's entry transition requires that tag. The modifier only matters for the first press; follow-ups are normal transitions, so you can let go. A skill is a combo branch like any other, which is why the skill tree can unlock and modify skills with tags (see [Dice](/wiki/pseudo/systems/dice) for how the same tree holds the dice upgrades).

L1 is also guard. Pressing it starts guarding and the parry timing check immediately, and an attack pressed while it's held cancels the guard into the chord. A chord press that lands on an enemy attack still parries.

## Combos across a weapon swap

PSEUDO carries one melee and one ranged weapon. Swapping mid-combo doesn't restart the combo, it continues it:

> greatsword A → B → **swap** → pistol link attack → **swap** → greatsword C

How it works:

- **One runner for the whole combo.** The combo ability doesn't end on a swap. It handles the swap input itself, so the perfect stack and combo state carry over.
- **Swap-in transitions.** Each weapon's graph has entries for being swapped into mid-combo, optionally filtered by where you came from. Pressing swap at the right time plays the other weapon's link attack instead of a plain draw.
- **Resume on return.** The runner remembers the last node per weapon. Swapping back continues from the next node (C after B). A graph can define a dedicated return attack, which wins over resuming.
- **No draw animation mid-combo.** The link attack's animation carries the swap event that moves the weapons between hand and holster. The same server function does the swap whether it comes from a combo or from the plain swap key.

If the current node has no swap transition, the swap key just swaps weapons and ends the combo.

The same trick handles drawing a weapon. Out of combat nothing is drawn, and an attack press from that state is a **draw attack**: the draw and the first hit are one move.

## Area attacks

Any node can be an area attack. Its attack data has an `AoERadius` and a forward offset; a radius above 0 replaces the blade sweep for that node with one sphere in front of you, checked at the start of the node's hit window. The greatsword finisher is the first one: radius 300 cm, centered 100 cm ahead.

- **Data decides, not lock-on.** An attack is an area attack because its node says so. Lock-on only turns you to face the target, as it does for every attack.
- **No falloff.** Everyone inside the sphere takes the full hit; nobody outside does. Walls block it: a target needs a clear line from the sphere's center.
- **Once per target per node.** The finisher has two hit windows, and in the first test the sphere ran twice. The second pass was refused as "already hit", so nothing doubled, but the node now runs its sphere only once.
- **The server rebuilds the sphere.** The attacking client sends every target it found in one message. The server never takes the client's center: it rebuilds the sphere from its own copy of the attacker and checks each target against it, with 100 cm of tolerance for lag. A cheated hit on a dummy 30 m away was refused with a log line and no damage.

Each target then goes through its own defense chain, so one swing can be parried by one player and land on the enemy next to them. Enemies use the same query for their own area attacks, with a warning ring on the floor (see [Defense](/wiki/pseudo/systems/defense)). How the query, the server check and the ring are built is in the [area attacks build log](/blog/2026-11-18-pseudo-aoe-attacks-server-validated).

## Targeting

Attacks turn the character a little toward an enemy so swings don't whiff on a target slightly to the side.

- **Without a lock**, an attack start gently turns you toward the nearest enemy in front, within a small radius and angle.
- **With a lock**, it turns you toward the locked target. Locking on is soft: the character and camera turn toward the target, then you keep free camera control with a gentle assist that keeps the target on screen. The enemy is never pulled toward you.

On PC the mouse wheel click locks on (and switches to the enemy closest to where you're looking if you're already locked); holding it releases. R3 does the same on a gamepad.

## Status

The combo graph, the runner, transition tags, perfect inputs and the buffer are in the build and tested on a listen server with a second client. The greatsword's light chain (three hits) and heavy chain (two hits) work, including the draw attack into either; the swap attacks and the ranged graphs come with the ranged weapon work. Dash, guard and movement cancels arrived with the defense work and were tested the same way.

Updated 2026-10-21: added the cancel rules as built (dash and guard cancel anything but the hit frames, movement cancels after the swing).

Updated 2026-10-21: the greatsword finisher is now an area attack; added how area nodes work and how the server checks them. The finisher's recovery can now be cancelled by movement like the other swings.

Updated 2026-11-26: the greatsword combo is split into a three-hit light chain and a two-hit heavy chain on separate buttons.
