---
title: "Simulating a Paragon Character's Cloth Bones in UE5 Without Touching Its Anim Blueprint: a Cloth-Only Physics Asset and a RigidBody Node in a Post Process Anim Blueprint"
description: "A UE5 boss had 62 cloth bones that only its animation clips moved, so the robe looked stiff. I added physics with a separate cloth-only physics asset and a RigidBody node in a Post Process Anim Blueprint on the skeletal mesh, leaving the main Anim Blueprint and the ragdoll physics asset alone. Covers joint frames for bones that point along -Y, kinematic anchors, component-space simulation with half the world motion, the collision pairs to skip, a per-frame stretch test on server and client, and the 0.33 ms cost."
date: 2026-12-29
publishAt: 2026-12-29
workedOn: 2026-11-13
track: "Boss cloth physics"
category: "Build Logs"
sidebar: "Cloth Bones via Post Process ABP"
image: /blog/pseudo-boss-cloth-c.jpg
outline: deep
tags: [UE5, Animation, Physics, Cloth, Anim Blueprint, Paragon]
---

# Simulating a Paragon Character's Cloth Bones in UE5 Without Touching Its Anim Blueprint: a Cloth-Only Physics Asset and a RigidBody Node in a Post Process Anim Blueprint

If a skeletal mesh has dangling cloth bones that only its animations move, you can make them swing with physics without editing the character's Anim Blueprint or its ragdoll physics asset. Build a second physics asset that contains only the cloth chains plus a few kinematic anchors and collision capsules, run it with a RigidBody node in a Post Process Anim Blueprint, and assign that blueprint on the mesh. This post is how I did that for the robe of Sevarog, a Paragon character I use as a boss in PSEUDO, my UE5 action game: what the physics asset needs, which settings stopped it from tearing apart, how I measured it on a listen server, and what it costs.

<figure>
  <img src="/blog/pseudo-boss-cloth-c.jpg" alt="The boss paused in the middle of a hammer swing with the simulated cloth on: the long robe strips flare out instead of hanging straight." loading="lazy">
  <figcaption>The boss paused in the middle of a hammer swing with the simulated cloth on: the long robe strips flare out instead of hanging straight.</figcaption>
</figure>

The boss's attacks and arena were covered in [the boss build log](./2026-12-20-pseudo-boss-leap-slam-launchcharacter-arc-data-driven-patterns-arena-entrance). Chaos Cloth, the engine's mesh-based cloth, is a different system; I used it for my player's coat ([the Max Distance post](./2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth)). The boss's robe is not a cloth mesh section. It is skinned to bones.

## Why the robe was stiff

Sevarog's skeleton has 62 bones with `_cloth_` in their names: a back cape, a chest drape, side strips, hip and loin strips, arm strips and hood pieces. Nothing simulates them. Only the authored animation clips move them, so the robe kept the same shape from swing to swing and did nothing when the boss walked or leapt.

There were two constraints. The boss's main Anim Blueprint drives locomotion and the attack montages, and I did not want cloth logic in it. The mesh's own physics asset is used for hit detection and the death ragdoll, and changing it could change combat. The cloth also had to stay cosmetic: it runs on every machine for itself and nothing is replicated.

## A second physics asset and a post process blueprint

A skeletal mesh has a **Post Process Anim Blueprint** slot. That blueprint runs after the main Anim Blueprint, on its output pose, on every instance of the mesh. Its graph here is short:

```mermaid
flowchart LR
  A[Main Anim Blueprint<br/>locomotion + montages] --> P[Post process Anim Blueprint]
  P --> R[RigidBody node<br/>cloth-only physics asset<br/>component space]
  R --> O[Final pose]
  K[kinematic anchors + leg / spine capsules<br/>follow the animation] --- R
```

Input Pose, Local To Component, the RigidBody node, Component To Local, Output. The [RigidBody node](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-blueprint-rigid-body-in-unreal-engine) has an Override Physics Asset property. Left empty, it uses the mesh's own physics asset. I pointed it at a new asset that contains only the cloth:

- **60 simulated bodies**, one capsule per cloth bone, radius 15 % of the bone's length (2 to 7 cm)
- **14 kinematic bodies** that follow the animation: the chain anchors (pelvis, upper spine, hood, arm twist bones) and the collision capsules (pelvis, three spine bones, thighs, calves)
- **60 joints** with linear motion locked and angular limits set per chain

The simulated bones ignore their authored keys. Physics replaces the clip's cloth motion for those 60 bones, which is what makes them swing. The node's Alpha can blend back toward the clip if some authored flourish is missed.

The mesh's physics asset stays as it was, so hit traces and the death ragdoll work as before. I checked both in the test run.

### Per-chain limits

The chains are not equally stiff. A table in the build script sets them:

| Chain | Swing / twist limit (deg) | Angular damping | Mass (kg) |
|---|---|---|---|
| head pieces (small / big) | 15 / 4, 20 / 5 | 3 | 2 |
| back cape (4 bones) | 25 / 5 | 3 | 3 |
| chest drape (4 bones) | 18 / 4 | 3 | 3 |
| side strips | 18 / 4 | 3 | 2 |
| pelvis and hip strips | 30 / 5 | 2 | 2 |
| upper / lower arm strips | 18 / 4, 25 / 5 | 3, 2 | 2 |

All chains use linear damping 0.5 and hard limits. The same script builds the physics asset, duplicates the post process blueprint for a new character, and assigns it to the mesh, so the next Paragon character is one call. It can also remove it again.

## The joint frame that turned twist into swing

On the first run the limits did not act the way the numbers said. The cause was the joint frames. By default a constraint's twist axis is the child bone's X axis. Paragon's cloth bones point along -Y, so the 5 degree twist limit was applied around an axis across the bone and acted as a swing limit.

The fix was to build each joint frame from the bone's actual direction:

```cpp
CI.SnapTransformsToDefault(EConstraintTransformComponentFlags::All, Asset);
// Twist axis (X) along the bone's own direction: Paragon cloth bones point along -Y, so the identity frame would
// turn the twist limit into a swing limit. Frame 2 = the same axes seen from the parent bone (reference pose).
const FVector Pri = BodyDir[Body];
const FVector Helper = FMath::Abs(Pri | FVector::ZAxisVector) < 0.9f ? FVector::ZAxisVector : FVector::XAxisVector;
const FVector Sec = (Helper ^ Pri).GetSafeNormal();
const FTransform ChildInParent = Ref.GetRefBonePose()[Bone];
CI.SetRefOrientation(EConstraintFrame::Frame1, Pri, Sec);
CI.SetRefOrientation(EConstraintFrame::Frame2, ChildInParent.TransformVectorNoScale(Pri), ChildInParent.TransformVectorNoScale(Sec));
```

If you build cloth chains on a skeleton from another pipeline, check which axis the bones point along before you trust the twist and swing numbers. The physics asset editor shows the constraint frames.

## Keeping fast swings from tearing the robe

The boss spins with his hammer, and the first versions stretched badly. Three changes brought the worst segment stretch from 55-80 % down to 8-15 % on single frames:

- **Kinematic hood.** The two hood bones were light simulated shells with three long chains hanging from them. On fast swings they tore apart, with segments up to 80 % longer than at rest. Making the hood kinematic gave the chains a solid anchor.
- **More solver iterations.** 12 / 2 / 4 instead of the defaults, on the physics asset.
- **Clamp Linear Translation Limit To Ref Pose** on the RigidBody node, so a body cannot drift further from its parent than the reference pose allows.

The stretch that remains is on the 54 cm segments of the chest drape during the third swing. More iterations or more angular damping on that chain would reduce it further.

<figure>
  <img src="/blog/pseudo-boss-cloth-02.jpg" alt="The third swing, 0.30 s into the montage, with the cloth simulated." loading="lazy">
  <figcaption>The third swing, 0.30 s into the montage, with the cloth simulated.</figcaption>
</figure>

### Component space with half of the world motion

The node simulates in component space, so moving the character does not by itself drag the cloth around. To let walks and the leap still move the cloth, the Sim Space Settings feed back 50 % of the world motion (World Alpha 0.5, Velocity Scale Z 0.5), with clamps: 1200 cm/s linear velocity, 20 rad/s angular velocity, and maximum accelerations of 5000 and 200. A teleport or a sudden jump in world position therefore cannot fling the cloth, because the velocity it sees is capped. Evaluation Reset Time is 0.5 s.

LOD Threshold is 1: the simulation runs on LOD 0 and 1 only.

<figure>
  <img src="/blog/pseudo-boss-cloth-03.jpg" alt="The leap, 0.60 s into the montage: the boss comes down over the player with the cloth simulated." loading="lazy">
  <figcaption>The leap, 0.60 s into the montage: the boss comes down over the player with the cloth simulated.</figcaption>
</figure>

### Collision pairs that overlap at rest are skipped

Cloth never collides with cloth. Cloth bodies collide with the leg and spine capsules only where the pair does not already overlap in the reference pose. Without that rule, overlapping pairs push apart on the first frame and pop or jitter at spawn. The price is that a strip lying on a thigh at rest is not pushed by that thigh. In the frames the strips stay outside the legs most of the time, but the closest hip or loin bone came within 0.2 to 23 cm of a thigh axis (2 to 10 cm on most swings), so leg clipping is not fully clean. Changing the thigh and calf radii so those pairs stop overlapping at rest would make them collide.

<figure>
  <img src="/blog/pseudo-boss-cloth-01.jpg" alt="The boss at rest seen from the side with the cloth on: the strips hang down over the legs." loading="lazy">
  <figcaption>The boss at rest seen from the side with the cloth on: the strips hang down over the legs.</figcaption>
</figure>

## Measuring cloth instead of only looking at it

A test harness forced each attack on a frozen boss and, every frame, read the cloth bones on the server and on the client's copy:

- **stretch**: the worst segment length against its reference length
- **far**: the farthest cloth bone from the actor, as an explosion check
- **swing**: how far each chain tip moved relative to its anchor
- **leg**: the closest hip or loin bone to the thigh-calf axis

For the A/B comparison I toggled `p.RigidBodyNode.EnableSimulation`. That console variable is read only when the node initialises, so toggling it while the game runs changes nothing; it has to be set before the boss spawns.

Results in a listen server session with one client (stretch as a fraction, swing as average and maximum tip angle):

| Segment | Server stretch / far / swing | Client stretch / far / swing |
|---|---|---|
| idle, cloth off | 0.006 / 155 cm / 0, 0 deg | 0.006 / 154 / 0, 0 |
| idle, cloth on | 0.077 / 156 / 26, 60 | 0.078 / 159 / 32, 54 |
| swing 1, cloth off | 0.015 / 266 / 13, 24 | 0.015 / 267 / 13, 24 |
| swing 1 | 0.110 / 239 / 72, 156 | 0.109 / 243 / 66, 126 |
| swing 3 | 0.155 / 233 / 88, 133 | 0.107 / 231 / 87, 147 |
| two-handed slam | 0.145 / 314 / 83, 128 | 0.111 / 312 / 76, 116 |
| boss teleported 1500 cm | 0.074 / 156 / 17, 37 | 0.076 / 160 / 14, 21 |
| walk | 0.080 / 236 / 38, 71 | 0.079 / 234 / 31, 50 |
| phase change | 0.089 / 193 / 48, 65 | 0.108 / 197 / 53, 93 |
| leap | 0.088 / 234 / 69, 100 | 0.100 / 235 / 68, 99 |

There were no NaNs. The farthest cloth bone was 314 cm from the actor; the clip alone already reaches 266 cm, and the boss is about 2.7 m tall. The teleport gave the same numbers as idle on both machines. On the real map, the arena entrance (fade, player teleport, boss spawn) gave stretch 0.111 and no NaN. The client's copy has its own instance of the post process blueprint and simulates on its own, with similar numbers.

Every attack still hit the players, and the death ragdoll still used the mesh's own physics asset.

### What it costs

In the boss room with one player and the boss on screen, the RigidBody node took 0.33 ms per frame on the animation worker threads, and 0.001 ms with the simulation off. Game thread, frame time and GPU time moved by less than the noise (22.1 against 22.6 ms frame time, 14.0 against 14.3 ms GPU). With server and client in one process, it was 0.62 ms for both copies.

The node runs wherever the mesh ticks its pose, so it also runs on a listen host, which renders anyway. A dedicated server would skip it only if the mesh did not tick its pose there; my enemies use `AlwaysTickPoseAndRefreshBones`, but that does not matter for my game, which runs on a listen server.

## Doing it on your own character

1. **Find the cloth bones.** Paragon uses `_cloth_` in most names; another of its heroes uses `loincloth` with no underscore, so match on a pattern you have checked.
2. **Build a separate physics asset** with a capsule per cloth bone, kinematic bodies for the anchors and for a few body capsules, and joints with locked linear motion. Leave the mesh's own physics asset alone.
3. **Set the joint frames from the bone direction** if the skeleton's bones do not point along X, or your twist limit becomes a swing limit.
4. **Make light shells that carry long chains kinematic**, and skip collision between pairs that overlap in the reference pose.
5. **Create a Post Process Anim Blueprint** with a RigidBody node using that physics asset in component space, with some world motion fed back and velocity and acceleration clamped, then assign it on the skeletal mesh.
6. **Measure stretch and distance per frame** on every machine, with the simulation set before the actor spawns.
