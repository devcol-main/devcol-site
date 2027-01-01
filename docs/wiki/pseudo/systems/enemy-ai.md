---
title: "Enemies: One AI Framework, Data for Everything Else"
description: "How PSEUDO builds its enemies: a shared State Tree driven by a per-enemy data asset, attack selection by range, cooldown, tags and weighted random, attacks as one shared Gameplay Ability with socket-based hit traces, server-only AI, a roster of grunts, elites and bosses per stage, and the two-layer boss setup of data phases plus a boss tree."
publishAt: 2026-11-01
outline: deep
---

# Enemies: One AI Framework, Data for Everything Else

PSEUDO is a solo project with three stages, and every stage needs enemies that feel different from each other. If each enemy got its own AI and its own attack code, the roster would be the most expensive thing in the game and the same bug would get fixed a dozen times. So the rule from the start was: **one AI framework, and everything that makes an enemy different lives in data.** Adding a grunt or an elite should mean a mesh, its animations, and one data asset. No code, no new behavior tree.

This page covers that framework, how an enemy picks an attack, how bosses extend it, and the roster it has to serve.

## Rules that shaped it

- **Not tied to one skeleton.** Most enemies will be non-Paragon monster assets, with some Paragon characters mixed in. Nothing in the AI or attack code may assume Paragon bone names, sockets or montage conventions. Sockets, montages and ranges all come from data.
- **Bosses are not tied to a stage.** The story may move a boss somewhere else or give it a different skin. Everything boss-specific is in its data asset and its boss tree, never in a level script.
- **Each stage needs at least a grunt, an elite and a boss.** Everything beyond that is a nice-to-have.
- **Stages restrict weapons.** Stage 1 is melee only, Stage 2 is ranged only, Stage 3 allows both. Enemies are chosen to suit what the player can do there.

## The structure

```
APseudoAIController (server only)
 ├─ StateTreeAIComponent ── ST_Enemy_Base (shared by every enemy)
 │                           └─ bosses: own tree that links the shared combat logic
 └─ AIPerceptionComponent ── senses configured from the enemy data
APseudoEnemyCharacter
 ├─ Ability System Component + attribute sets (health, combat, resistances, status)
 ├─ attacks = Gameplay Abilities (montage + hit-window notify + server hit detection)
 └─ UPseudoEnemyData ── everything that makes this enemy different
```

One Blueprint serves every enemy. The enemy's body (skeletal mesh, animation class, mesh offset, capsule size, walk speed) is part of `UPseudoEnemyData`, applied when the enemy spawns.

### The base tree

AI behavior uses State Tree rather than a Behavior Tree. The shared tree, `ST_Enemy_Base`, has five states:

| State | Does | Leaves when |
|---|---|---|
| Idle / Patrol | Waits or follows a patrol path | Hears or feels something → Suspicious; clear sight → Combat |
| Suspicious | Walks to the noise or the last place it saw you | Target confirmed → Combat; nothing there → Return |
| **Combat** | The attack selection loop (below) | Target lost → Lost |
| Lost | Searches around your last known position | Found → Combat; timeout → Return |
| Return | Walks back home | Arrived → Idle |

The first enemy only needed Idle and Combat (target = the nearest living player within a radius), but the tree was laid out for all five from the start, so perception and searching slot into the same asset instead of replacing it. Enemies flagged `bAlwaysInCombat` in their data (bosses) skip the idle family entirely.

The tree's tasks are thin wrappers that call functions on `APseudoAIController`. The logic lives in C++, where it can be debugged and diffed; the tree only decides which function runs when. The tree asset itself is built by an editor script, so it can be regenerated rather than hand-edited.

## How an enemy picks an attack

Inside Combat, every enemy runs the same four-step loop over the attack list in its data:

1. **Filter.** Keep attacks where the target's distance is inside `[MinRange, MaxRange]`, the cooldown is over, any `RequiredTags` are met (for example, a boss phase tag, or "target is behind me"), and the enemy can afford the attack's ticket cost.
2. **Weighted random.** Pick one of the survivors by `Weight`, using a seeded random stream on the server so a fight can be reproduced while debugging.
3. **Execute.** Move until in range, activate the attack ability, wait for it to end.
4. **Nothing left?** If every attack is on cooldown or no ticket is available, keep distance, strafe or wait.

An attack entry looks like this:

```
FPseudoEnemyAttack {
  AbilityTag        Ability.Enemy.Attack.<Name>
  Montage           the attack montage (soft reference)
  MinRange/MaxRange 0 / 250 cm
  Cooldown          4 s
  Weight            1.0
  TokenCost         2
  RequiredTags      (optional)
  HitSockets        hand_r, ...   (trace points on the enemy's mesh)
  DamageMultiplier, DamageElement, ElementGauge
}
```

**Tickets** are how a group of enemies avoids attacking all at once. Only so many attack tickets are available against a player at a time; a grunt's swing costs 1, an elite's heavy hit costs 2, and bosses and mid-bosses are exempt. Enemies without a ticket circle and wait their turn, which is what makes a crowd readable instead of a blender. In the build the tickets are called attack tokens: each player holds 3, the field is `TokenCost`, and waiting enemies strafe on spots picked by an EQS query. How the pool avoids leaking tokens is in [Attack Tokens in UE5](/blog/2026-12-01-pseudo-attack-tokens-strafe-eqs). Each walk-in to an attack also has a time limit in the enemy data (`MaxApproachTime`); when it runs out, the enemy picks an attack again. Bosses hold no token, so for them this limit is the only way out of a walk that stalls: Rampage once stood next to the player for 83 seconds without one ([the debugging note](/blog/2026-12-10-pseudo-statetree-moveto-stuck-max-approach-time)).

Cooldowns are stored as world-time timestamps on the controller. World time is deliberate: when the player triggers slow motion, enemy cooldowns slow down with the world, so slow motion is a real advantage rather than a cosmetic one.

### Why weighted random

| Option | Pros | Cons |
|---|---|---|
| **Shared tree + data (chosen)** | New enemies are cheap, one place to fix bugs, balance lives in data | Very unusual behavior is hard to express in data, so only bosses get their own trees |
| A tree per enemy | Most freedom | Trees grow with the roster; the same bug gets fixed many times |
| Behavior Tree | Lots of references and tutorials | I wanted State Tree as the default, with BT only as an exception |
| Utility AI | The most natural-looking choices | More code and more tuning; filtering plus weighted random is the light version of the same idea |

## Attacks are one shared ability

There is no Gameplay Ability class per enemy. A single class, `UPseudoGameplayAbility_EnemyAttack`, reads the montage, hit sockets, damage multiplier and element from the attack entry it was activated for.

- **Timing comes from the montage**, through an Anim Notify State that opens and closes the hit window. Never timers, because timers don't respect time dilation and the animation does.
- **Hit detection traces between the sockets listed in the data**, on whatever mesh the enemy has. The trace task was generalized from the player's melee trace to "a mesh plus a list of sockets", so any skeleton works.
- **Damage goes straight down the server path.** AI only runs on the server, so an enemy hit goes through the same validation, damage effect, element and resistance code as a player hit (see [Damage Formula](/wiki/pseudo/systems/damage-formula)) without a client prediction step.

One implementation detail: because every attack shares one ability class, the attack's identity is a dynamic tag on the granted ability spec, and activating by tag doesn't match dynamic spec tags. The controller keeps a map from attack tag to spec handle and activates by handle instead.

Attack wind-ups also fire a telegraph cue: a short flash just before the hit, blue for Strong attacks, orange for attacks only a dodge or a perfect parry answers, red for attacks you can only dodge ([build log](/blog/2026-12-05-pseudo-enemy-attack-telegraph-gameplay-cue-montage-flash)). That ties into the player's [Defense](/wiki/pseudo/systems/defense) options.

## Network

Everything that decides anything runs **only on the server**: the State Tree, perception, attack choice, hit detection and damage. Clients receive the results through systems that replicate anyway: character movement, montages through the ability system, and health and tags through attribute and tag replication. No AI code runs on a client, so a client can't disagree with the server about what an enemy is doing.

## The roster

Per stage, the plan is one required grunt, elite and boss, with optional extras.

| Stage | Tier | Role | Behavior |
|---|---|---|---|
| Tutorial | Grunt | Practice target | One slow attack with a long telegraph, no ticket needed |
| Stage 1 (melee) | Grunt | Basic melee (Paragon lane melee minion) | Approach, then a one- or two-hit chain |
| | Elite | Brute | Slow heavy hits; its big smash is the parry practice |
| | Elite | Shield (optional) | Guards its front; flank it or break the guard |
| | Mid-boss | Fast beast (optional) | Leap attacks and fast chains |
| | Boss | Rampage | Phases, ground slams, a thrown rock, a part shield |
| Stage 2 (ranged) | Grunt | Ranged | Keeps distance, shoots, strafes |
| | Grunt | Monster swarm | Sound-sensitive, short sight, comes in numbers, has breakable parts |
| | Elite | Sniper (optional) | Long range with a visible aim line; take cover |
| | Boss | Artillery | Area bombardment; shoot its weak parts |
| Stage 3 (both) | Mixed | Squads | Melee front line, ranged back line, reusing earlier enemies |
| | Boss | Heavy melee | Big swings and phases |

The shield elite and the sniper are built. The shield's frontal guard is shared by every enemy (a data switch) and is described in [the frontal guard build log](/blog/2027-01-03-pseudo-enemy-frontal-shield-guard-server-hit-path-predicted-block-cue-turn-rate-flank). The sniper's aim line locks when the enemy stops turning and works on any enemy shot: [the aim line build log](/blog/2027-01-03-pseudo-sniper-aim-line-replicated-lock-point-gameplay-cue-projectile-sweep-impact). Cone attacks, summons and enemies that never move (such as placed turrets) came with a Stage 2 area-denial elite: [the cone and turret build log](/blog/2027-01-03-pseudo-cone-aoe-summoned-turret-single-bone-skeletal-mesh-stationary-enemy).

<figure>
  <img src="/blog/pseudo-training-map-02.jpg" alt="Inside the boss arena: the boss close to the camera with motion blur, its health bar at the top of the screen." loading="lazy">
  <figcaption>Rampage in the test map: the fight starts inside the engage radius and the boss bar appears at the top.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-swingreach-01.jpg" alt="Swing 2 at Scale 1.5: the boss faces about 60 degrees to the left of the player and the hammer comes down on him" loading="lazy">
  <figcaption>Swing 2 after the fix: the boss faces about 60 degrees left of the player because this clip brings the hammer down beside the body, and it lands on the player.</figcaption>
</figure>

The first grunt is Paragon's lane melee minion, which has two sets of attacks in its animation pack. Most Paragon heroes ship with 90 to 250 animations but no Physics Asset, so one has to be created when a hero is brought in as an enemy.

## Bosses: data phases plus a boss tree

Bosses are where data alone runs out, so they get two layers.

**Data phases** apply to every enemy, and mid-bosses use only this layer. The enemy data lists phases: an HP threshold, the phase tag it grants (`State.Phase.N`), a buff effect, a montage play rate, and a shield mode (none, once, or regenerating). A phase component judges the thresholds once, on the server. Attacks with a matching `RequiredTags` entry unlock automatically, so "phase 2 adds a ground slam" is a data change. The build of this layer and of Rampage's tree is written up in [A UE5 Boss With Data Phases and a State Tree](/blog/2026-11-18-pseudo-boss-phases-statetree).

**The boss tree** (`ST_Boss_<Name>`) is for authored behavior: fixed attack sequences with their own cooldowns and ranges, waiting for a part shield to break, regenerating the shield. The ordinary attack loop is linked into it as an asset (`ST_Enemy_CombatLoop`), one round per entry, so a boss gets the shared behavior for free between its set pieces.

One rule keeps the two layers from fighting: **HP is never judged in a tree.** The tree reads the phase tag; only the phase component decides when the phase changes.

Projectiles (the boss's thrown rock, the ranged enemies' bolts and the artillery shell) are their own server-judged actor and go through the same defense chain as a melee swing, so a perfect dodge works the same against both. How the ranged, artillery and flying roles were built is in [Ranged, Artillery and Flying Enemies in UE5](/blog/2026-12-01-pseudo-enemy-roles-ranged-artillery-flying). Their muzzle flashes, trails and impacts are cosmetic and play on every machine; see [the enemy projectile VFX build log](/blog/2026-12-16-pseudo-enemy-projectile-vfx-local-spawn-unreliable-multicast-impact).

## What's still open

- The monster assets for Stage 2's swarm enemies.
- Per-enemy numbers (senses, ranges, cooldowns, damage), which only playtesting can settle.
- Perception (sight, hearing, damage, seeing an ally get hit), searching and returning home are in the build for enemies whose data turns perception on; bosses keep the radius rule. Teams, ally calls and alert icons are not built yet. How it was built: [UE5 AI Perception With Awareness States](/blog/2026-11-20-pseudo-ai-perception-awareness-states).

For how the first enemy's bugs went, see [Two Bugs from the First Enemy](/blog/2026-10-20-pseudo-first-enemy-camera-and-facing) and [Hits That Only Landed When the Host Was Watching: Bones That Don't Refresh on a UE5 Listen Server](/blog/2026-10-20-pseudo-offscreen-enemy-hits).
