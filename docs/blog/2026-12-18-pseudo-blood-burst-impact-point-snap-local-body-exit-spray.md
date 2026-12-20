---
title: "Hit Blood That Spawns Off the Body in UE5 Multiplayer: the Replicated ImpactPoint Is the Attacker's, So Snap It to Your Own Mesh With LineTraceComponent, and a Short Niagara Burst With an Exit Spray"
description: "Blood on hits floated beside the enemy and hung in the air for two seconds. Two causes: a floor-splat Niagara sprite pivoted in its centre with no motion, and a gameplay cue ImpactPoint that came from the attacker's machine and missed the body on the other machine by up to 92 cm. The fix is a 0.5 s droplet burst, a 10 cm on-body check with a trace onto the hit bone, and an optional exit spray traced from the far side."
date: 2026-12-18
publishAt: 2026-12-18
workedOn: 2026-11-12
track: "Blood at the hit point"
category: "Build Logs"
sidebar: "Blood at the Hit Point"
image: /blog/pseudo-blood-burst-c.jpg
outline: deep
tags: [UE5, Niagara, VFX, Gameplay Cues, GAS, Multiplayer]
---

# Hit Blood That Spawns Off the Body in UE5 Multiplayer: the Replicated ImpactPoint Is the Attacker's, So Snap It to Your Own Mesh With LineTraceComponent, and a Short Niagara Burst With an Exit Spray

If you spawn hit effects from a gameplay cue at the hit result's `ImpactPoint`, check where that point came from. In a listen-server game it was computed on the attacker's machine, against the attacker's copy of the target. On every other machine the target can stand somewhere else, and the effect appears in the air beside it. The fix is cheap and needs no extra replication: on each machine, trace the impact against that machine's own mesh, and if it is more than about 10 cm off, move it onto the hit bone. This post covers that check, the short droplet burst that replaced a floor-splat effect, and an optional spray out of the back of the body.

<figure>
  <img src="/blog/pseudo-blood-burst-c.jpg" alt="A greatsword hit on a white armoured enemy: a small red burst at the front where the blade landed, and a longer red spray leaving the far side of the body." loading="lazy">
  <figcaption>The hit frame with the new burst at the impact point and the exit spray on (host view).</figcaption>
</figure>

## Two reasons the blood looked wrong

In PSEUDO, my third-person action RPG, blood is spawned by the hit gameplay cue that runs on every machine for each hit. The complaint was simple: the blood started away from where the enemy was hit, and it floated in the air too long. I wanted a sharp, short burst right at the hit point, for melee and shots, and I wanted a spray out of the back of the body that I could switch on and off to compare. I measured both problems in a listen server with one client before changing anything.

The first cause was the effect itself. The blood came from a pack of *floor* splat systems: one flat sprite per system, the pivot in the middle of the sprite (`PivotInUVSpace 0.5, 0.5`), a texture that sprays from one edge, no velocity and no gravity. Its lifetime came out at 2.1 s in the measurement (the component was active for 2.09-2.12 s). So the visible blood sat half a sprite to one side of the impact and hung still in the air for two seconds. Re-pivoting the sprite would have fixed the first half only, because it would still hang there.

The second cause was the impact point. The cue's location was already the hit's `ImpactPoint`, not the actor's location or a socket, and the client does not recompute it. That point comes from the attacker's machine: the client's report when a client attacks, the server's trace when the host attacks. On the machine that does the attacking it was always on the body (0-1 cm, finishers up to 5.5 cm). On the other machine the body could be elsewhere: a client's hit seen on the server, interpolation, or a knockback that had already started. Before the fix, the attacker's impact was **more than 10 cm off the other machine's body on 13 of 46 bursts, up to 92 cm**. The first run without the fix showed up to 132 cm.

The point was right for the attacker's machine and wrong for the others, so nothing upstream of the cue had to change.

## Checking the impact against this machine's mesh

Each machine now asks one question before spawning blood: is this impact on *my* copy of the body? It traces the target's skeletal mesh component (not the world) through the impact along the wound normal. If the surface it finds is within `BloodSnapDistance` (10 cm), the impact stays as it is. If not, the wound is moved onto the hit bone on this machine, by a line from the attacker's side to that bone:

```cpp
const float Tolerance = Settings->BloodSnapDistance;
FHitResult Surface;
const bool bOnBody = Mesh->LineTraceComponent(Surface, Impact + Normal * Tolerance * 2.f, Impact - Normal * Tolerance * 2.f, Query)
	&& FVector::Dist(Surface.ImpactPoint, Impact) <= Tolerance;
if (!bOnBody)
{
	FVector Anchor = Target->GetActorLocation();
	const float HalfHeight = Character->GetSimpleCollisionHalfHeight();
	Anchor.Z = FMath::Clamp(Impact.Z, Anchor.Z - HalfHeight, Anchor.Z + HalfHeight);
	if (Hit.BoneName != NAME_None && Mesh->GetBoneIndex(Hit.BoneName) != INDEX_NONE)
	{
		Anchor = Mesh->GetBoneLocation(Hit.BoneName);
	}
	if (Mesh->LineTraceComponent(Surface, Anchor - Through * Reach, Anchor, Query))
	{
		Impact = Surface.ImpactPoint;
		Normal = FVector(Surface.ImpactNormal).GetSafeNormal();
	}
}
```

The hit result already carries `BoneName`, so the bone is free. When there is no bone, the anchor falls back to the actor location with the impact's height clamped to the capsule. `Through` is the direction from the attacker to the impact, explained below.

I only snap when the point is more than 10 cm off. On the attacker's machine the impact is exact, and I didn't want to move a good point to a bone centre. Because the blood is purely cosmetic, every machine can place it on its own copy of the body without any extra data on the wire. Each machine may show the wound at a slightly different spot, but on every machine it is on the body.

The wound normal comes from the hit's `ImpactNormal`, replaced by "away from the body axis" when it points inward.

## A burst that falls in half a second

For the effect I decided against fixing the pack sprite, since even pivoted at the edge it would hang still. I built a new Niagara system from the engine's `DirectionalBurst` template:

- **Droplets**: 24 in a 40° cone along local +X, 260-620 cm/s, gravity -2600, drag 1.5-3, life 0.2-0.4 s, stretched by speed, 2.6×6 to 5×12 cm.
- **Puff**: 3 soft blobs of 9-18 cm for 0.1-0.18 s. This is the "pop" that reads at a distance.
- System loops once, 0.5 s. An unlit dark red material with a soft round mask.
- Sprite size follows the component scale, so the existing size setting and the larger heavy-hit scale still work.

The burst spawns 1 cm out of the wound. Its axis is the wound normal leaned toward the attack direction by `BloodBurstAlongAttack` (0.7). A slash sprays along the swing; a shot sprays partly back toward the shooter. That also fixed an older complaint that the blood from a shot was hidden behind the body.

<figure>
  <img src="/blog/pseudo-blood-burst-01.jpg" alt="The same greatsword hit with the exit spray switched off: only the small burst at the front of the body." loading="lazy">
  <figcaption>The same kind of hit with the exit spray off: only the burst at the wound.</figcaption>
</figure>

## The exit spray

The spray out of the back uses a separate, faster system: 30 droplets in a 24° cone, 450-1050 cm/s, life 0.25-0.48 s, and 2 puffs.

The difficult part is finding the back of the body. "Back" has to mean away from the attacker. For a sideways slash, the swing direction would leave the body at the side. So the through direction is attacker to impact (for shots that is along the shot), and area hits keep their attack direction. To find the far side, I trace the mesh component from *outside* the body back toward the impact, so the first surface hit is the exit:

```cpp
// Reach = 2 x the mesh bounds radius + 50 cm: the trace always starts outside the body
const bool bFound = Mesh->LineTraceComponent(Exit, Impact + Through * Reach, Impact + Through * 5.f, Query);
const float Depth = bFound ? FVector::Dist(Impact, Exit.ImpactPoint) : 0.f;
if (bFound && Depth <= Settings->BloodExitMaxDepth)
{
	PseudoBlood::Spawn(World, ExitEffect, FVector(Exit.ImpactPoint) + Through, Through, Scale);
}
```

The depth limit started at 200 cm and hid every exit on the big Rampage brute, whose torso is about 300 cm deep along a shot. It is 400 cm now. In the tests the exit was found 9-322 cm through the body: 22-78 cm on the minion, 35-114 cm on a mid-size enemy and 13-322 cm on the brute.

The spray is a project setting (`bBloodExitSpray` and the effect to use). The console variable `pseudo.Blood.Exit` overrides it on one machine (-1 = setting, 0 = off, 1 = on), which made live A/B comparisons easy. It is on by default for now.

<figure>
  <img src="/blog/pseudo-blood-burst-02.jpg" alt="A pistol shot hitting a large lava-cracked brute from behind: a small burst at the entry and a red spray leaving the far side of its body." loading="lazy">
  <figcaption>A shot on the large brute: the exit trace found the far side of a body about three metres deep.</figcaption>
</figure>

## Test numbers

I ran 12 PIE sessions on a listen server with one client: host and client as attacker, melee (the light combo including the knockback finisher) and dual-pistol shots, against three enemy types. That came to 178 bursts with 0 errors and 0 rejected hits. A watcher measured each blood system against the hit body's physics asset on its own machine every tick.

- **Spawn point**: every burst spawned 1.0 cm from its impact point (the outward offset). One frame later, the distance from the burst to the body surface was 0.0-1.0 cm for single hits on the attacker's machine (finishers 0.6-5.5 cm). On the other machine the median was 1.0 cm, 33 of 34 single hits were within 6.1 cm, and one was 25.3 cm.
- **Length**: the burst system lives 0.48-0.53 s and the exit spray 0.58-0.64 s, against 2.09-2.12 s for the old splat. At 1.0 s after a hit nothing is left.

One exception remains. On the other machine, knockback finishers measured 0-121 cm from the body one frame after the spawn (8 of 12 over 10 cm). The blood was placed on the body, but the finisher launches the body within the same frame, and the blood stays where the blow landed. Attaching the burst to the bone would fix the start position, though the droplets would still be in world space.

## Finding the same problem in your project

1. **Log the distance from your effect's spawn point to the target's mesh** on every machine, not only the one that attacked. One `LineTraceComponent` on the target's skeletal mesh is enough. If the non-attacking machines show tens of centimetres, your cue is using the attacker's point.
2. **Don't fix it by replicating more.** The effect is cosmetic, so each machine can correct the point against its own copy of the body: keep it within a small tolerance, otherwise trace from the attacker's side onto the hit bone.
3. **Check what your pack effect actually does** before tuning it: pivot, velocity, gravity and lifetime. A floor splat used as a hit spray will never look like it leaves the wound.
4. **Define "behind" as away from the attacker**, not along the swing, and find the exit by tracing back from outside the body.

## What's left

- The body marks from the [directional blood and hit decals build log](./2026-12-15-pseudo-hit-decals-receives-decals-blood-splat-trace-direction) (slash decal and shot wound) still use the attacker's impact on every machine, so on the other machine they can be off the same way the blood was. I haven't measured that yet.
- The minion's physics asset includes its weapon bodies, so a blade hit on the minion's sword bleeds. Hit detection wasn't changed here.
- I haven't decided whether to keep the exit spray on by default.

Related: [the blood puddles and foot splashes on the ground](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace), [how hit feedback is confirmed by the server](./2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker), and the later pass that [replaced the splash sprites with lit mesh droplets](./2026-12-22-pseudo-niagara-blood-droplets-lit-mesh-spheres-facing-velocity).
