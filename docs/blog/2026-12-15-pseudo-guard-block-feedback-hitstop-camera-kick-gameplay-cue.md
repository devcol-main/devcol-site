---
title: "Making a Blocked Hit Feel Heavy in UE5 Multiplayer: Tiered Hitstop, a Guarding-Player-Only Camera Kick and Block-Point VFX, All From One GAS Gameplay Cue (and Why Not Slow Motion)"
description: "How I gave blocked hits in a UE5 listen-server action game a short hitstop on both fighters, a camera kick only on the guarding player's screen and a spark effect at the block point, sized light or heavy by a server-decided tag on the damage effect and played from the hit's Gameplay Cue on every machine, without timers or slow motion."
date: 2026-12-15
publishAt: 2026-12-15
workedOn: 2026-11-12
track: "Guard block feedback"
category: "Build Logs"
sidebar: "Blocked Hit Feedback"
image: /blog/pseudo-guard-block-c.jpg
outline: deep
tags: [UE5, GAS, Combat, VFX, Multiplayer]
---

# Making a Blocked Hit Feel Heavy in UE5 Multiplayer: Tiered Hitstop, a Guarding-Player-Only Camera Kick and Block-Point VFX, All From One GAS Gameplay Cue (and Why Not Slow Motion)

A block that only lowers a health number feels like nothing happened. In PSEUDO a blocked hit now does four things at once: both fighters freeze for a few hundredths of a second, the guarding player's camera kicks, sparks burst at the point where the blade met the guard, and the guard pose flinches. The server decides one thing, whether the block was light or heavy, and puts it on the damage effect as a tag. Everything else is played by the hit's Gameplay Cue on each machine. If you already have a hit cue that runs everywhere, this is mostly a matter of reading one more tag in it.

<figure>
  <img src="/blog/pseudo-guard-block-c.jpg" alt="A light block on the host: the blue-white spark burst sits where the enemy's blade meets the greatsword." loading="lazy">
  <figcaption>A light block on the host: the blue-white spark burst sits where the enemy's blade meets the greatsword.</figcaption>
</figure>

## Where the block feedback hooks in

PSEUDO is my third-person action game on a listen server, built with the Gameplay Ability System (GAS). The guard rules are on the [defense wiki page](/wiki/pseudo/systems/defense). The previous build log covered the guard animation and why its react section is played from the hit cue: [the guard montage sections](./2026-12-15-pseudo-guard-montage-sections-react-gameplay-cue). This work uses the same spot.

A blocked hit still applies the enemy's damage effect, at reduced strength. The server's hit code adds the source tag `Feedback.Guarded` to it. The effect triggers a Gameplay Cue, and that cue runs on the server, on the owning client and on every simulated proxy. The cue already played hit sounds, the hit-taken camera shake and the guard react, so it was the natural place for the rest.

## Light or heavy, decided once on the server

The only gameplay decision is the tier. When the enemy attack ability resolves a guarded hit on the server, it marks the block heavy if the attack is a Strong type, if its reaction tier is Knockback or above, or if the enemy is a boss:

```cpp
if (Params.bGuarded)
{
	const APseudoEnemyCharacter* Enemy = Cast<APseudoEnemyCharacter>(GetAvatarActorFromActorInfo());
	const UPseudoEnemyData* EnemyData = Enemy ? Enemy->GetEnemyData() : nullptr;
	Params.bGuardHeavy = Attack.DefenseType == EPseudoAttackDefenseType::Strong || Attack.ReactionTier >= EPseudoReaction::Knockback
		|| (EnemyData && EnemyData->Tier == EPseudoEnemyTier::Boss);
}
```

A heavy block gets a second source tag, `Feedback.Guarded.Heavy`. Every machine reads the same two tags from the cue, so they all size the feedback the same way without any extra replicated value.

## What a blocked hit does

| Part | Light block | Heavy block |
|---|---|---|
| Hitstop on the guarding player | 0.05 s (was 0.015) | 0.09 s |
| Enemy's swing holds | same length | same length |
| Camera kick | light hit-taken shake x 0.6 | heavy hit-taken shake x 0.6 |
| Block effects | shield-hit sparks x 1.2, spark burst x 1.0 | x 2.0 and x 1.6 |

The hitstop freezes the first frame of the guard react and adds a half-strength mesh jitter. In the cue it looks like this:

```cpp
const bool bGuardHeavy = bGuarded && Parameters.AggregatedSourceTags.HasTagExact(PseudoGameplayTags::Feedback_Guarded_Heavy);
...
const float HitstopTime = bGuarded ? (bGuardHeavy ? Settings->GuardBlockHitstopHeavy : Settings->GuardBlockHitstopLight)
	: UPseudoCombatStatics::GetHitstopDurationFromTags(Parameters.AggregatedSourceTags) * FeedbackScale;
Victim->StartHitstop(HitstopTime, true, bGuarded ? Settings->GuardBlockMeshShakeScale : FeedbackScale);
// The enemy's swing holds too, on every machine from this cue. Never a player's: its montage is predicted
if (bGuarded && AttackerCharacter && AttackerCharacter != MyTarget && !AttackerCharacter->IsPlayerControlled())
{
	AttackerCharacter->StartHitstop(HitstopTime * Settings->GuardBlockAttackerHitstopScale, false);
}
```

Holding the enemy's swing for the same time is what makes it read as a clash: both weapons stop together. The cue only does that when the attacker is an enemy. A player's attack montage is locally predicted on that player's machine, and freezing it from a cue would push it out of step with the server.

The camera kick goes only to the guarding player's own screen, through the same channel the hit-taken camera shake already used ([how that kick is pushed away from the attacker](./2026-12-03-pseudo-hit-taken-camera-shake-kick-direction)). Other players see the sparks and the freeze but their cameras stay still. Sound and controller rumble keep the reduced guarded scale (x0.25) they had before, and players never get the white body flash that enemies get.

## Where the sparks go

The block point is 55 cm in front of the guarding player, toward the attacker, at the height of the hit, clamped between the hips and the head. The effects are a list in the project settings, each with a light and a heavy scale, so any Niagara or Cascade system can be added.

<figure>
  <img src="/blog/pseudo-guard-block-01.jpg" alt="A heavy block: the same effects at larger scale, with the electric arcs spreading wider around the contact point." loading="lazy">
  <figcaption>A heavy block: the same effects at larger scale, with the electric arcs spreading wider around the contact point.</figcaption>
</figure>

I chose a shield-hit effect from the Paragon Steel pack, copied into the project's own folders. It has a refraction flare (a distortion ring), electric sparks and a bright core flash in one system. On top of it plays a small metal spark burst that was already in the project for bullet impacts. The color mattered more than the shape. Enemy and player hit effects are orange and red, and parries have no effect at all, so a blue-white flash reads as "the guard took it" and can't be confused with damage. I compared a few others side by side and rejected them: an orange fire hit looked like damage, a red slash hit looked like a wound, and a tall cyan bar effect lingered too long.

The copied effect came with 20 packages. Two 2048 textures were shrunk to 1024, and the spawn modules were set to ignore the global spawn-rate scale.

## Why I didn't use slow motion

Slow motion was on the list and I left it out. In a listen-server game a world time dilation slows every player and the server's enemy timing, not just the person who blocked. A local slow on only the guarding player's montage would run their attack and defense windows away from the server's. The longer hitstop plus the enemy's held swing gave the same beat without either problem. [The combat camera build log](./2026-12-06-pseudo-combat-camera-pulses-local-no-stuck-values) explains the same reasoning for other camera effects, and the [Gameplay Ability System overview](https://dev.epicgames.com/documentation/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system) notes that cues are meant for cosmetic feedback only, which is what all of this is.

## What testing showed

Listen server plus one client, a greatsword, and a training dummy attacking from 110 cm.

- Client guarding, 3 blocked hits: each logged a light block on both the server and the client, with 0.050 s hitstop, 0.050 s enemy hold, and 2 effects at the same point on both machines. The camera kick played on the client's screen at scale 0.6 and not on the server's copy.
- Host guarding, 3 blocked hits: the same on the server and on the client's view of the host. The kick played only on the host's screen.
- Heavy block, forced by setting the dummy attack's reaction tier to Knockback in memory: 0.090 s hitstop and hold, the heavy shake, effects at x2.0 and x1.6.
- Parry and perfect parry, guard pressed 0.20 to 0.36 s after the attack started: 2 parries and 2 perfect parries, with no block feedback at all, so they stay distinct.
- After an editor restart, loading the settings and the copied effect from disk: 3 of 3 blocks with both effects and no errors.

<figure>
  <img src="/blog/pseudo-guard-block-02.jpg" alt="The host's view of the client blocking: the same block effect plays on a simulated proxy." loading="lazy">
  <figcaption>The host's view of the client blocking: the same block effect plays on a simulated proxy.</figcaption>
</figure>

Not tested yet: a real Strong, Knockback or boss attack on a guard (the heavy path was forced by data), blocked projectiles and area hits (same cue path, so the block point faces the thrower or the blast center), and frame time on the large opening level. One blocked hit adds one Cascade and one Niagara burst.

## Still open

The blue-white could move toward white and yellow metal sparks; that's one Color Over Life change in the copied effect. Holding the enemy's swing delays the rest of that enemy's attack by 0.05 or 0.09 s, and setting the attacker hitstop scale to 0 would turn that off. There is no block clang sound yet; the normal hit sound plays at a quarter of its volume.

## A recipe for your own block feedback

1. Decide the tier once, on the server, where you resolve the hit, and put it on the damage effect as a source tag. Don't let each machine work it out again.
2. Play everything else from the hit's Gameplay Cue, which runs everywhere. Read the tags there.
3. Freeze the attacker too, but only enemy attackers. A predicted player montage shouldn't be paused from a cue.
4. Send the camera kick to the blocking player's own screen only.
5. Give blocks their own color so players can tell a block from a hit at a glance.
6. Prefer a longer hitstop over time dilation in multiplayer.
