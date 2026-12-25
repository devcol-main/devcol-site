---
title: "Camera and Body Shake When Walking on Uneven Ground in UE5: a Vertical-Only Spring Arm Lag, and Foot Placement Tracing Simple Collision"
description: "Walking over rubble and a tiled causeway in my UE5 game shook the camera and made the pelvis jump up to 45 cm. Measuring a scripted walk split it into two problems: capsule step-ups going straight into a spring arm with one lag speed for all axes, and the Foot Placement node tracing complex collision that sat 0 to 80 cm below the flat box the capsule walks on. The fixes: a vertical-only lag on the spring arm (only while walking, capped at 60 cm, reset on teleports) and bDisableComplexTrace with a 15 cm sweep plus softer pelvis springs."
date: 2026-12-26
publishAt: 2026-12-26
track: "Walking shake"
category: "Build Logs"
sidebar: "Walking Shake Fix"
image: /blog/pseudo-walk-shake-c.jpg
outline: deep
tags: [UE5, Camera, Spring Arm, Foot Placement, Animation]
---

# Camera and Body Shake When Walking on Uneven Ground in UE5: a Vertical-Only Spring Arm Lag, and Foot Placement Tracing Simple Collision

If walking over uneven ground in your UE5 game makes the view shake, measure before you tune, because "shake" can be two unrelated problems. In PSEUDO, my UE5 action game, the camera shook on a rubble climb because every capsule step-up went straight into the spring arm, and the body bobbed on a flat causeway because the Foot Placement node traced a different surface than the one the capsule walked on. The fixes were a lag on the spring arm that applies only to height and only while walking, and making Foot Placement trace simple collision. Below is how I measured it, the decisions behind the numbers, and what didn't change.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-walk-shake-c.jpg" alt="Capsule step-ups hit the camera, and the feet traced complex collision below the floor the capsule walked on." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-walk-shake-c-dark.jpg" alt="Capsule step-ups hit the camera, and the feet traced complex collision below the floor the capsule walked on." loading="lazy">
</figure>

## One complaint, two causes

The worst stretch was in the opening map: a rubble climb of about 500 cm right after a teleport point, then a flat basalt causeway of about 85 m, then a ramp. I scripted a walk over it in PIE (full stick along the floor centres, 17.6 s at 743 cm/s, every frame walking) and logged the camera height and the pelvis height each frame. The log split the stretch cleanly:

| Part of the walk | What moved | Why |
|---|---|---|
| Rubble climb and the end ramp | Camera and body | The capsule climbed in step-ups of 4 to 20 cm per frame. The camera boom sits on the capsule, so every step went into the camera; a lag speed of 15 smoothed it only a little. |
| Flat causeway | Body only | The capsule height stayed constant and the camera didn't move, but the pelvis jumped between 0 and -45 cm. |

The causeway was the more interesting one. I traced straight down at several spots, once against simple collision and once against complex:

| Spot (x, y) | Simple collision z | Complex z |
|---|---|---|
| (-1100, -10500) | 64.5 | 15.1 |
| (-1391, -13213) | 64.5 | 10.9 |
| (-831, -8360) | 64.5 | -17.2 |
| (-1000, -9600) | 64.5 | 3.0 |
| (-700, -7500) | 64.5 | 1.4 |

The floor tiles' simple collision is one flat box at z 64.5, and that is what the capsule walks on. The visible slabs, which is what complex collision sees, sit 0 to 80 cm lower in places, with gaps between them. Foot Placement traced complex collision with a 5 cm sphere, so the feet dropped into the gaps and onto the low slabs, and the pelvis followed them down (its max offset was 50 cm). The capsule was effectively walking on air, and the legs were reaching for the ground underneath it.

## A lag that only applies to height

For the camera, the obvious move is to lower the spring arm's lag speed. That would also make the horizontal follow sluggish, which matters in combat, so I wanted a separate lag for height only. The player's camera uses my own subclass of the spring arm component, so the lag lives there:

- `VerticalLagSpeed` 7, while horizontal follow keeps the camera mode's lag speed of 15.
- It works by lifting the arm's origin by the height the camera still has to catch up. I borrow `TargetOffset.Z` for the engine's update call and restore it afterwards. That way the engine's own lag, its substepping, the probe trace and my collision code all run unchanged, and the camera modes never see the extra offset.
- Real time (`DeltaRealTimeSeconds`), like the existing lag, so the game's slow-motion effects don't slow the camera.
- A console variable to switch it off for A/B tests without rebuilding. Every before/after number below comes from flipping it.

The rules for when it applies took more thought than the smoothing itself:

| Rule | Why |
|---|---|
| Only while walking on the ground, and not in special camera modes, on a ladder or while mantling | Jumps, falls, ladders, parkour and the side-scrolling section must follow exactly as before. |
| A capsule step counts only between two grounded frames; in the air the leftover offset eases away faster (`VerticalLagReleaseSpeed` 20) | The last bit of a fall is never added, so landing isn't late, and a mode change doesn't snap because the offset stays continuous. |
| Capped at 60 cm (`MaxVerticalLag`) | At 35 cm the rubble climb (about 260 cm/s upward) hit the cap and the step-ups came through again. Beyond the cap the camera follows the height 1:1. |
| A move of 100 cm or more in one frame resets the offset | A portal, respawn or cheat teleport should cut, not ease 60 cm. |

```cpp
const FVector Origin = GetComponentLocation();
const FVector Move = bHasLastOrigin ? Origin - LastOrigin : FVector::ZeroVector;
...
const bool bActive = bDoLocationLag && bVerticalLagAllowed && VerticalLagSpeed > 0.f
	&& PseudoSpringArm::CVarVerticalLag.GetValueOnGameThread() != 0 && IsOwnerWalkingOnGround();
if (Move.SizeSquared() >= FMath::Square(PseudoSpringArm::VerticalLagSnapDistance))
	VerticalLagOffset = 0.f;                       // teleport: cut
else if (bActive && bWasVerticalLagActive)
	VerticalLagOffset -= Step;                     // camera keeps its height for now
bWasVerticalLagActive = bActive;
VerticalLagOffset = FMath::FInterpTo(VerticalLagOffset, 0.f, RealDeltaTime, bActive ? VerticalLagSpeed : VerticalLagReleaseSpeed);
VerticalLagOffset = FMath::Clamp(VerticalLagOffset, -MaxVerticalLag, MaxVerticalLag);
```

The camera mode component turns the lag off for the special modes, the traversal state and the mantling state, so the spring arm doesn't need to know about any of them.

## Feet on the surface the capsule uses

On the animation side the change was mostly settings on the Foot Placement node in the character's Animation Blueprint:

- **Disable Complex Trace** on, and **Sweep Radius** from 5 to 15. The feet now plant on what the capsule walks on, so they can't drop into slab gaps.
- Pelvis **Linear Stiffness** 350 to 200 and **Linear Damping** 1 to 1.5; floor **Floor Linear Stiffness** 1000 to 500 and **Floor Linear Damping** 1 to 1.5. Real height changes, like actual steps, now blend more softly.
- **Actor Movement Compensation Mode** stays on Sudden Motion Only. World Space would hold the pelvis in world space on moving platforms, and the first stage has an elevator.

I checked the field names against the 5.8.3 engine source (`FFootPlacementPelvisSettings`, `FFootPlacementInterpolationSettings`, `FFootPlacementTraceSettings` in `AnimNode_FootPlacement.h`) before setting them from a script.

The order I tried things in shows which change did the work. Values are the 95th percentile of pelvis jitter on the flat causeway and the worst camera jerk on the climb:

| Run | Flat pelvis jitter p95 (cm) | Climb camera jerk max (cm/frame²) |
|---|---|---|
| Before | 13.65 | 6.76 |
| Camera lag only, cap 35 | 13.02 | 2.30 |
| + pelvis and floor springs, sweep 15, still complex trace | 9.28 | - |
| + simple trace | 3.89 | 2.25 |
| + cap 60 | 3.84 | 0.63 |
| Complex trace, sweep 25, cap 60 | 9.46 | - |
| Final build | 3.88 | 0.64 |

Softer springs alone took the flat jitter from 13.7 to 9.3. A bigger sphere with complex tracing still left 9.5. Switching to simple collision is what brought it under 4.

## What the measurements showed

The same scripted walk, before and after, over the whole stretch:

| Whole walk | Before | After |
|---|---|---|
| Camera Z change per frame, max / p95 (cm) | 12.84 / 4.53 | 6.81 / 4.53 |
| Camera Z jitter (distance from a 0.5 s moving average), max / p95 | 17.50 / 5.56 | 11.20 / 3.84 |
| Pelvis Z change per frame, max / p95 | 22.78 / 6.16 | 11.69 / 3.99 |
| Pelvis Z jitter, max / p95 | 25.72 / 12.44 | 16.59 / 6.04 |

The camera's p95 change per frame stays at 4.53 cm because on the climb the trend itself is about 4.5 cm per frame (260 cm/s at 58 fps). What changed is the jerk on top of the trend: on the climb it went from 6.76 to 0.64 cm/frame² at worst. On the flat causeway, pelvis jitter p95 went from 13.65 to 3.88.

Then the cases that must not change. In a parkour test map I ran each move with the lag off and on and compared camera height relative to the capsule at equal times. Jump, run-and-jump landing, dash, 1 m and 2 m mantles and a 400 cm ladder climb all had a lag offset of 0, with identical landings and ledge climbs. The small differences at take-off or grab frames (up to 6.2 cm) came from frame timing between the two runs, with the offset still 0. Walking off a 1 m block is the one exception: the capsule rolls over the edge while still walking, so the fall starts with up to 7.2 cm of extra lag that eases away in about 0.2 s. The landing was the same within 1.5 cm.

With a listen server and one client, both players walked over a 40 cm block at the same time. Each local camera's offset peaked at 30.6 cm and ended at 0, and the server and client copies of both pawns were 0.0 cm apart. The lag is local camera only; nothing is replicated and server movement is untouched.

On steps and slopes in my metrics gym, I logged the height of the planted foot's ball bone above the ground. Slopes from 20 to 40 degrees were unchanged. On steps the median foot sits 1.3 cm higher, because the 15 cm sphere meets a step edge earlier, and the old dip of up to -25 cm over an edge is gone.

## Fixing the same thing in your project

To tell which problem you have, log the capsule height, the camera height and the pelvis height per frame over a scripted walk. If the camera moves with the capsule's step-ups, it's the spring arm. If the capsule and camera are steady but the pelvis jumps, compare a simple and a complex line trace at the same spot: if they disagree by more than a few centimetres, your feet and your capsule are standing on different floors.

Then:

- For the camera, add a height-only lag instead of lowering the overall lag. Apply it only between two grounded frames, release it faster in the air, cap it, and reset it on large single-frame moves.
- For the feet, turn on Disable Complex Trace on the Foot Placement node so feet and capsule use the same surface, and use a sweep radius big enough not to fall into gaps.
- If a mesh then looks wrong (feet floating over a staircase with a single ramp collision, for example), fix its collision with per-step boxes rather than going back to complex traces.

## Still open

The camera now trails stairs and ramps by up to 60 cm and catches up in about 0.3 s. Whether that feels floaty is a hand check; lowering the cap or raising the vertical lag speed are the knobs. On the causeway the feet now stand on the collision box, so they float a little over the gaps between slabs, which the capsule already did. The real fix there is a collision box closer to the slab tops. The change is motion, so there are no screenshots for this one; the numbers above are the record.
