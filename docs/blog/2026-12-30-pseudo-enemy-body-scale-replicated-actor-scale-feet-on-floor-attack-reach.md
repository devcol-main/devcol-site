---
title: "Resizing an Enemy at Runtime in UE5 Multiplayer: One Replicated Actor Scale, Feet Kept on the Floor, Attack Reach That Grows With the Body, and a Copied Paragon Material That Rendered Grey"
description: "How I made a boss 1.5 times bigger in a UE5 listen server game with a single Scale value in its data asset: SetActorScale3D driven by a replicated float with OnRep, a lift by the extra half height so the capsule's feet stay on the floor, melee hit radius, AoE and range scaled from the 1.0 numbers while projectile and leap ranges stay fixed, walk speed times scale so the feet do not slide, and a boss camera pull-back that follows. Plus why a copied Paragon hammer drew the default grey material: re-pointed MaterialFunctionCall nodes lost their input links."
date: 2026-12-30
publishAt: 2026-12-30
workedOn: 2026-11-13
track: "Enemy body scale"
category: "Build Logs"
sidebar: "Enemy Body Scale at Runtime"
image: /blog/pseudo-enemy-scale-c.jpg
outline: deep
tags: [UE5, Multiplayer, Replication, AI, Materials, Paragon, C++]
---

# Resizing an Enemy at Runtime in UE5 Multiplayer: One Replicated Actor Scale, Feet Kept on the Floor, Attack Reach That Grows With the Body, and a Copied Paragon Material That Rendered Grey

If you want a bigger version of an enemy, scaling the whole actor is the cheapest way to get there: the capsule, the mesh, its physics asset and anything attached grow together, and most engine code already reads the scaled capsule. Three things do not follow by themselves, and this post covers each: the feet sink or float unless you lift the actor, attack numbers stay at their old size unless you scale them on purpose, and a runtime change needs its own replicated value. I did this for Sevarog, a hammer boss in PSEUDO, my UE5 action game, and set him to 1.5. At the end there is also the reason his hammer was drawn plain grey, which is a trap for anyone copying materials out of a marketplace pack.

<figure>
  <img src="/blog/pseudo-enemy-scale-c.jpg" alt="The hammer boss at scale 1.5 in the test arena, standing on the floor next to the player character." loading="lazy">
  <figcaption>The hammer boss at scale 1.5 in the test arena, standing on the floor next to the player character.</figcaption>
</figure>

## One number in the enemy data

Every enemy in the game has a data asset with its body, movement and attack values. I added a generic `Scale` field to it (default 1.0, clamped to 0.5 to 3) and a `bScaleWalkSpeed` switch. Sevarog's data asset sets 1.5. No other enemy changed, and that was a requirement: at 1.0 every enemy has to run exactly the code it ran before.

I chose actor scale over sizing each component separately. One number moves the capsule (and with it the movement component, AI distances, the lock-on point and the leap height, which already read the scaled capsule), the mesh with its physics asset and the cloth simulation node, the status bar and the breakable parts. Sizing components one by one would have meant finding every place that reads a size and keeping them in step.

## Replicating a size that can change mid-game

The actor's scale already travels in the initial spawn data, so a client sees the right size when the enemy appears. But I also wanted to change it live while testing, with a cheat command, and a change after spawn needs its own replicated value.

So the enemy character has a replicated float, `BodyScale`. The server sets it at `BeginPlay` to the data value multiplied by the placed actor's own scale (a level designer can still scale a placed enemy; none in my test map were). Clients apply it in the `OnRep` function, using the [RepNotify pattern](https://dev.epicgames.com/documentation/en-us/unreal-engine/replicate-actor-properties-in-unreal-engine). Both sides run the same `ApplyBodyScale`, which calls `SetActorScale3D` and sets the walk speed.

```mermaid
sequenceDiagram
  participant S as Server enemy
  participant C as Client copy
  participant A as Attack ability / AI
  S->>S: BeginPlay: SetBodyScale(data Scale x placed scale)
  S->>S: SetActorScale3D, lift feet, walk speed x scale
  S-->>C: BodyScale (replicated) + actor scale in the spawn data
  C->>C: OnRep_BodyScale -> ApplyBodyScale
  A->>S: FindAttack -> ScaledForBody(BodyScale) when != 1
  Note over A: hit radius, AoE, melee ranges, pattern ranges, camera pull back follow
```

The cheat, `PseudoEnemyScale [scale] [name]`, runs on the server and resizes the nearest enemy, one by data name, or all of them; 0 sets it back to the data value.

### Keeping the feet on the floor

A capsule grows around its centre. Scale it from 1.0 to 1.5 and half of the growth goes below the floor. Every spawner in my game places the capsule as if it were at 1.0, so the server lifts the actor by the extra half height when it resizes:

```cpp
NewScale = FMath::Clamp(NewScale, 0.5f, 3.f);
// Keep the feet where they are: the capsule grows around its center, so lift it by the extra half height
const float OldActorScale = static_cast<float>(GetActorScale3D().Z);
const float LiftZ = (NewScale - OldActorScale) * GetCapsuleComponent()->GetUnscaledCapsuleHalfHeight();
BodyScale = NewScale;
ApplyBodyScale();   // SetActorScale3D + walk speed, also run by OnRep_BodyScale on clients
SetActorLocation(GetActorLocation() + FVector(0.f, 0.f, LiftZ), false, nullptr, ETeleportType::TeleportPhysics);
```

Only the server moves the actor; the client gets the new position through normal movement replication. The measured gap between feet and floor was 2.1 to 2.2 cm at 1.0, 1.5 and 2.0, on both machines.

### Walk speed has to grow too

The locomotion clips play at the same rate whatever the size, so a body with a 1.5 times longer stride covers more ground per cycle. If the movement speed stays the same, the feet slide. With `bScaleWalkSpeed` on, walk speed is multiplied by the scale: 420 cm/s becomes 630 at 1.5 and 840 at 2.0. Turning the switch off keeps the typed speed, for a slow giant with a slower play rate instead.

## Which attack numbers follow the body

This part needed the most care. The attack data (hit radius, AoE radius and forward offset, minimum and maximum range) stays in the 1.0 units, so tuning stays in one unit. When an attack is looked up, the ability gets a scaled copy:

```cpp
float FPseudoEnemyAttack::GetRangeScale(float BodyScale) const
{
	return Projectile || bLeapToTarget ? 1.f : BodyScale;
}
// FindAttack(): unchanged pointer at scale 1, a cached scaled copy otherwise
if (!Attack || FMath::IsNearlyEqual(BodyScale, 1.f)) { return Attack; }
if (!ScaledAttack.IsValid() || ScaledAttackTag != Tag || ScaledAttackBodyScale != BodyScale)
{
	ScaledAttack = MakeShared<FPseudoEnemyAttack>(Attack->ScaledForBody(BodyScale));
	...
}
return ScaledAttack.Get();
```

At scale 1 the function returns the original data pointer, so every normal-sized enemy takes the old code path.

Ranges scale only where they describe body reach. A melee swing's range is an arm length, so it grows. A projectile's range and a leap's range are flight distances, so `GetRangeScale` returns 1 for them: Sevarog's projectile keeps 500 to 2200 cm and his leap 600 to 1600 cm. The AI uses the same scale for picking attack candidates, the "in range" check, move acceptance radius and its debug circle. Boss attack patterns scale like their first step, so his hammer combos grow to 0 to 450 cm at 1.5 while the leap pattern stays as it was.

I left some things at their 1.0 size on purpose: projectile speed and lob radius, maximum leap distance, knockback distance, status effects on the body (they use a world scale), and sounds.

### The camera

The lock-on point is 0.4 times the scaled capsule half height, so it already followed. The one boss-specific framing value is a camera pull-back during big attacks; I multiplied it by the body scale (120 cm at 1.0, 180 at 1.5, 240 at 2.0).

Here is how the three sizes look from the player's camera in the first map's boss room, with the player about 4 m in front:

<figure>
  <img src="/blog/pseudo-enemy-scale-03.jpg" alt="The boss at scale 1.0, 1.5 and 2.0 from the player's camera, left to right: at 2.0 the head and hammer leave the frame." loading="lazy">
  <figcaption>The boss at scale 1.0, 1.5 and 2.0 from the player's camera, left to right: at 2.0 the head and hammer leave the frame.</figcaption>
</figure>

At 1.5 the head reaches the top edge, which is fine once the player backs off, tilts the camera up or locks on. At 2.0 the head and hammer are out of frame at that distance, and the camera would need its own boss framing. The room itself (a 36 m floor) has space for all three.

## What the two-machine test showed

I ran a listen server with one client:

- **Same size on both machines.** At spawn with 1.5, server and client both read body scale 1.50, capsule radius 112.5 and half height 243.0, mesh scale 1.80, walk speed 630. Live changes to 2.0, 1.0, 1.5 and back to the data value reached the client within a second. A client copy destroyed and recreated by network relevancy came back at 1.5.
- **Nothing else changed.** 23 other enemies stayed at 1.0 on both machines.
- **Cloth held up.** The robe stretch on a swing was 0.110 / 0.111 (server / client), the same as at 1.0, with no NaN. The cloth setup is in [the cloth build log](./2026-12-29-pseudo-boss-cloth-rigidbody-node-post-process-anim-blueprint).
- **Camera.** The log showed a pull-back of 120, 180 and 240 cm at the three sizes.

I also counted hits on a player standing still in front of the boss, re-placed at 200 cm times the scale every 8 s:

| Attack | 1.0 | 1.5 | 2.0 |
|---|---|---|---|
| First swing | 4 / 2 | 15 / 11 | 14 / 0 |
| Second swing | 3 / 0 | 15 / 0 | 17 / 0 |
| Third swing | 2 / 0 | 8 / 0 | 10 / 0 |
| Two-handed slam (AoE) | 1 / 0 | 6 / 6 | 7 / 6 |

(Attack starts / hits.) The AoE connects at every size. The second and third swings never hit a still player at any size, including 1.0, because those clips swing beside or over a target standing in front; that problem was already there and is the subject of [the whiff post](./2026-11-15-pseudo-boss-swing-whiffs-reach). The first swing passes over a normal-sized player at 2.0, which is one more reason 1.5 is the size I kept.

One regression appeared later, in the work after this: the server's check that a player's melee impact is near its target measured from the target's actor centre with a fixed 150 cm limit. On a boss whose capsule centre is 243 cm up, most player hits were rejected. If you scale enemies, look for fixed distances to the target's centre in your own validation code.

## Why the copied hammer drew the grey default material

The other half of this work: the boss's hammer looked plain grey, while the Paragon original next to it had its green stone.

<figure>
  <img src="/blog/pseudo-enemy-scale-01.jpg" alt="Before the fix: the copied hammer on the left is a grey checker, the pack original on the right is textured." loading="lazy">
  <figcaption>Before the fix: the copied hammer on the left is a grey checker, the pack original on the right is textured.</figcaption>
</figure>

It was not the material slot and not the textures. The copied mesh had the same six slots as the original, the copied material referenced copied textures with the same settings, and the asset dependency lists matched after the path change. The copy **failed to compile**, and the engine drew the default material in its place. The log said so:

```
M_Sevarog_Hammer_01: Failed to compile Material ... Default Material will be used in game
  (Function MF_ObsidionCracked|MF_FuzzyBumpOffset|MF_DitheredBumpOffsetSample) Missing function input 'texture'
M_Sevarog_ArmourRuins: Failed to compile Material ...
  (Function ML_Scratched_metal|MLC_ScratchAndGrime) Missing function input 'In'
```

When the materials were copied out of the pack, their `MaterialFunctionCall` nodes were re-pointed from the pack's material functions to the copied ones. Re-pointing a function call node reset its input links. Across five copied functions and layers, 115 links were gone (64 in one bump-offset function alone). I reconnected them by reading each node's links from the pack originals with an editor Python script, then recompiled and saved the six boss materials. After an editor restart the log had no compile failures for the boss; the shoulder armour had the same problem and was fixed by the same pass.

<figure>
  <img src="/blog/pseudo-enemy-scale-02.jpg" alt="After relinking the function inputs: the copied hammer on the left matches the original." loading="lazy">
  <figcaption>After relinking the function inputs: the copied hammer on the left matches the original.</figcaption>
</figure>

If a copied material renders grey, search the output log for `Failed to compile Material` before you look at slots or textures. "Missing function input" in that line means a function call lost its links.

## Applying this to your own enemies

1. **Use actor scale with one replicated float.** Set it on the server, apply it in `OnRep` on clients, and run the same apply function on both.
2. **Lift by `(new - old) x unscaled half height`** on the server so the feet stay on the floor.
3. **Keep attack data in 1.0 units** and build a scaled copy at lookup. Return the original when the scale is 1 so normal enemies are untouched.
4. **Scale reach, not flight.** Melee ranges, hit radii and AoE follow the body; projectile and leap ranges do not.
5. **Scale walk speed** with the body, or slow the clips, or the feet slide.
6. **Grep your validation code** for fixed distances to an actor's centre; a bigger capsule moves the centre.
7. **Test with a cheat that resizes live** on a listen server, and compare capsule, mesh and walk speed on both machines.
