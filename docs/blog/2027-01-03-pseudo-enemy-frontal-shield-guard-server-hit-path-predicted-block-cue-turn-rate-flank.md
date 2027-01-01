---
title: "A Frontal Shield Guard for UE5 Enemies: Blocking Inside the Server Hit Path, the Same Front Test on the Predicting Client, a Guard Gauge That Breaks Into Groggy, and a Turn-Rate Cap That Lets Players Flank"
description: "How I added a data-driven frontal guard to every enemy in a UE5 GAS action game: the block is decided on the server in the one function every player hit passes through, by changing the hit parameters instead of the damage execution; the attacking client runs the same front test on replicated state so its predicted hit cue shows the block; a guard gauge drains by poise and breaks into the existing groggy state; and capping RotationRate.Yaw at 75 deg/s is what lets a circling player reach the back. With test numbers, including the one client/server mismatch at the cone edge."
date: 2027-01-03
publishAt: 2027-01-03
workedOn: 2026-11-18
track: "Enemy shield guard"
category: "Build Logs"
sidebar: "Enemy Frontal Guard"
image: /blog/pseudo-enemy-guard-c.jpg
outline: deep
tags: [UE5, GAS, AI, Networking, Combat, C++]
---

# A Frontal Shield Guard for UE5 Enemies: Blocking Inside the Server Hit Path, the Same Front Test on the Predicting Client, a Guard Gauge That Breaks Into Groggy, and a Turn-Rate Cap That Lets Players Flank

If you want an enemy that blocks hits from the front in a networked UE5 game, decide the block where every player hit already goes through on the server, and do it by rewriting that hit's parameters (damage multiplier, reaction, poise) rather than adding a branch to the damage math. Then run the same front test on the attacking client so its predicted hit effect shows sparks, not blood. This post covers how I built that as a shared guard for every enemy in PSEUDO, my UE5 action game with listen-server multiplayer, and the first enemy that uses it: Steel, a shield elite. It also covers the number that decided whether the guard was fun at all: how fast the enemy is allowed to turn.

<figure>
  <img src="/blog/pseudo-enemy-guard-c.jpg" alt="A greatsword hit from the front lands on Steel's shield: blue sparks at the shield, and a thin guard bar under the enemy's health bar." loading="lazy">
  <figcaption>A front hit blocked: sparks at the shield, and the guard gauge under the health bar.</figcaption>
</figure>

## What the guard is supposed to do

While the guard is up, a hit whose attacker stands inside the enemy's front cone is blocked: body damage is multiplied by a small factor, there is no hit reaction, no groggy gain and no status buildup. The hit drains a guard gauge instead, by the hit's poise value, doubled for the enemy's weakness element and doubled again for heavy attacks. At zero the guard breaks: a break effect plays, the enemy goes groggy for a set time, and hits land in full plus the groggy bonus. When the groggy state ends the guard comes back full. Between hits the gauge refills after a delay.

All of that lives in one struct on the enemy data asset, and a guard component sits on every enemy, idle unless the struct's `bEnabled` is set. A new shield enemy needs `bEnabled` and a socket on its shield where the block effect should appear. Everything else (cone half angle, multiplier, gauge size, weakness, break time, regen delay and rate, turn rate) has a default and can be tuned per enemy.

For Steel the cone is 70 degrees each side of his facing, the multiplier is 0.1, and the gauge is 150.

## Where the block is decided

In PSEUDO every hit a player or ally lands on an enemy ends up in one server function that applies the hit: melee sweeps, area attacks, pistol shots, grenades and the pet drone all call it. The guard component gets the hit there, before the gameplay effect spec is built, and rewrites a copy of the hit parameters:

```cpp
// ApplyMeleeHit (server), Params is a copy of the caller's
if (UPseudoEnemyGuardComponent* Guard = UPseudoEnemyGuardComponent::Find(Hit.GetActor()))
{
	Guard->HandleIncomingHit(Avatar, Params);   // blocked: Multiplier x0.1, ReactionTier None, Poise 0, bGuarded, gauge drain
}
```

A blocked hit becomes an ordinary hit with a 0.1 multiplier, no reaction tier, zero poise and a "guarded" flag. The damage execution, the reaction component and the hit cue all run unchanged. The cue already knew how to show a guarded hit, because players can block too: it gets a `Feedback.Guarded` source tag and plays the block sparks at the guard's socket instead of a slash mark on the body.

The alternative was to teach the damage execution about enemy guards. That would have put a second copy of the "is this a block" question in a place that only sees attributes, and it would not have stopped the reaction or the groggy gain, which are applied elsewhere. Rewriting the input kept the decision in one place.

For shots, area attacks and grenades the front test uses the attacker's location, not the blast centre or the bullet's impact point. Both machines know where the attacker is, so the client can repeat the test without any extra data in the predicted cue.

## Showing the same block on the attacking client

PSEUDO predicts hit effects: the attacking client plays the hit cue the moment its own sweep finds the target, before the server answers. If the client shows blood and the server decides the hit was blocked, the player sees the wrong thing for every front hit. So the front test is a static function, `IsBlocking(Target, AttackerLocation)`, and the client calls it on the target while it builds the predicted cue:

```cpp
// PlayPredictedHitCue (attacking machine): the same front test on replicated state
if (UPseudoEnemyGuardComponent::IsBlocking(Target, Attacker->GetActorLocation(), &Bearing))
{
	Parameters.AggregatedSourceTags.AddTag(PseudoGameplayTags::Feedback_Guarded);
}
```

Everything it reads is already replicated: the enemy's position and rotation, and a loose tag, `State.Enemy.Guarding`, that the server raises while the guard is up.

The server drops that tag whenever the enemy is attacking, reacting, groggy, dead, asleep, stopped, in a phase transition or grabbing. Each of those states already had a tag owned by some ability, so the guard needed no change to the AI tree or the attack abilities. It lowers itself while Steel swings and raises itself when the swing ends. That also gave the fight its punish window: each of Steel's five attacks leaves his front open for the length of the montage.

## The guard gauge, and breaking into groggy

The gauge drain is poise-based so that the same weapon values work against it. In the test, four hits of equal poise drained 10 (Physical, light), 20 (Physical, heavy), 20 (Lightning, light) and 40 (Lightning, heavy). Lightning is Steel's weakness element.

For the break I reused the groggy state instead of building a stun. The reaction component already had "add groggy until the gauge is full": a stun montage, +50 % damage taken, and the enemy bar turning red. I added an optional duration to that call, so a guard break is `AddGroggy(MaxGroggy, Instigator, BreakGroggyTime)`, and the guard gauge refills when `State.Groggy` is removed. In the test, 15 front light hits broke the guard, Steel was groggy for 4 seconds, a hit during it landed at full damage plus the bonus, and the guard came back at 150 / 150.

The enemy status widget got a thin steel-blue guard bar under the groggy gauge, dim while the guard is down.

## The turn rate decides whether you can flank

A frontal guard only works as a mechanic if the player can get around it. Steel's back is a damage zone worth 1.5x (a part on the spine that never breaks), so flanking pays off, but only if Steel can't just turn to face you.

The guard caps turning by swapping the movement component's `RotationRate.Yaw` while the guard is up. The AI turns the body with `bUseControllerDesiredRotation`, so changing the rate needed no controller code.

The design said 120 degrees per second, which turned out to be too fast. The player walks at 500 cm/s; circling at 250 cm that is about 115 degrees per second around the enemy, so an enemy that turns at 120 keeps its front on you forever. At 75 the player gains 40 degrees per second. In the test a player circling at 250 cm reached 110 degrees off Steel's facing 2.5 seconds after the guard came back up.

<figure>
  <img src="/blog/pseudo-enemy-guard-01.jpg" alt="Steel crouched behind his shield in the guard pose, seen from behind the player." loading="lazy">
  <figcaption>The guard pose is the locomotion itself: every attack, reaction and stun is a montage on top of it.</figcaption>
</figure>

Steel's guard pose needed no animation logic either. Attacks, reactions and stuns are all montages, so whenever the locomotion blend space plays, the guard is up. I built that blend space from a shield idle and four shield walks. A side note: blend spaces created from Python stored their samples but never built the grid, so the enemy played the reference pose. An editor helper that rebuilds the blend space fixed it, and an earlier enemy with the same problem got the same fix.

## What the tests showed

On a listen server with one client:

- A greatsword light hit from the front did 1.56 against 15.57 from the side, exactly 10 %, with no reaction and 10 drained from the gauge. Pistol shots from the front were blocked too.
- From behind (134 degrees) the same hit did 23.36, the 1.5x back zone, with a stagger. At 105 degrees, outside the front cone and outside the back cone, it did the plain 15.57.
- During FistA and GuardBreaker a front hit did full damage; the guard was back up 1.23 and 1.70 seconds later, because the attack ability ends at the montage blend-out.
- Client against server: 21 of 22 client hits showed the same block or open result as the server, with bearings within 2 degrees. The run put most hits at 60 to 78 degrees on purpose, and the one mismatch was the edge itself: 71 degrees open on the client, 69 degrees blocked on the server. Earlier runs matched 18 of 18 and 5 of 5.

That edge case is still open. A hit right on the cone edge can show sparks for a hit that did full damage, or the other way round. Widening the client's "block" look by a few degrees would hide it; I haven't decided.

Two other things are open: blocked hits don't build up statuses such as Burn or Poison (the shield takes the hit), and Steel's walk speed is 230 instead of the design's 300, because his shield walk clips only move 195 to 270 cm/s and anything faster slides the feet. His guard breaker is a front shockwave rather than a hand sweep, because the clip throws both arms up behind his head and hand traces found nothing in front.

## Adding a guard to your own enemies

- **Find the one hit function.** If every damage source reaches the server through a single "apply hit" call, put the block there and change the hit's inputs. If you have several paths, that is worth fixing first; a guard is one of many features that wants a single choke point.
- **Drive the guard from tags you already have.** "Guard is down while attacking or reacting" is free if those states are tags owned by abilities. Raise one replicated tag for "guarding" on the server.
- **Repeat the test on the predicting client** with the same function and replicated inputs only (attacker position, target transform, the guarding tag). Expect disagreement only within a degree or two of the cone edge.
- **Reuse your stun.** A guard break that calls your existing groggy state with a fixed duration gets the montage, the damage bonus and the UI for free.
- **Do the flanking maths.** Compare your player's angular speed around the enemy (speed / radius, in degrees) with the enemy's guarded turn rate. If the enemy turns faster, nobody will ever see its back.

The rules for reading enemy attacks and the other enemy roles are on the [enemy AI wiki page](/wiki/pseudo/systems/enemy-ai). The player's own guard, which this feature borrowed its cue from, is in [the guard feedback build log](./2026-12-15-pseudo-guard-block-feedback-hitstop-camera-kick-gameplay-cue), and the groggy state it breaks into comes from [the hit reactions build log](./2026-11-17-pseudo-hit-reactions-groggy-break-fall).
