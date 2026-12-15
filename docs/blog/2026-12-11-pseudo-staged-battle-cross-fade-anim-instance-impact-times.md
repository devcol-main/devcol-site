---
title: "Cross-Fading Animation Clips Without an Animation Blueprint in UE5: a Native UAnimInstance for Eleven Skeletons, Hit Times Sampled From Clips With No Notifies, and Culled Background Fight FX"
description: "Single-node playback cannot blend, and an Animation Blueprint needs one asset per skeleton. How I gave background fighters on 11 different skeletons smooth clip switches with one native anim instance and BlendTwoPosesTogether, found the impact frame of 37 attack clips that had no notifies by reading the pose, and timed blood, sparks and shots to those frames for well under a millisecond."
date: 2026-12-11
publishAt: 2026-12-11
workedOn: 2026-11-12
track: "Staged battle FX"
category: "Build Logs"
sidebar: "Background Battle FX and Blends"
image: /blog/pseudo-staged-fx-c.jpg
outline: deep
tags: [UE5, Animation, Niagara, VFX, Performance]
---

# Cross-Fading Animation Clips Without an Animation Blueprint in UE5: a Native UAnimInstance for Eleven Skeletons, Hit Times Sampled From Clips With No Notifies, and Culled Background Fight FX

This is the second part of the background battle in PSEUDO's opening level. The [first part](./2026-12-10-pseudo-staged-battle-single-node-additive-clips-frozen-corpses) built fighters that are only skeletal mesh components playing clips with `PlayAnimation`, scheduled in turns. Two problems were left. Every clip switch popped, because single-node playback cannot blend. And the fights had no effects at all, so a sword swing that "hit" showed nothing. Here is what fixed both. One small C++ anim instance blends two clips for any skeleton, with no Animation Blueprint. When clips have no notifies, the hit frame can be found by reading the pose and stored in a data asset. Every effect is skipped unless that fighter was drawn recently and is near the camera.

<figure>
  <img src="/blog/pseudo-staged-fx-c.jpg" alt="A background fight in red rain: sparks and blood bursts over three monsters while an ally falls backwards in the foreground." loading="lazy">
  <figcaption>One fight group after the change: spark bursts and blood over the monsters on the left, an ally falling as he dies.</figcaption>
</figure>

## Why not montages or an Animation Blueprint

The usual answer to "blend between clips" is an Animation Blueprint with a slot and montages. These fighters use 11 different skeletons from the Paragon asset packs. That would mean 11 Animation Blueprints, or at least 11 slot setups, all for props that never take input. I wanted one class that works on any skeleton.

So the living fighters now run a native `UAnimInstance` subclass with its own `FAnimInstanceProxy`, the part of an anim instance whose pose evaluation can run on a worker thread. The instance keeps two layers, the current clip and the previous one, and cross-fades between them when the fight asks for a new clip. Corpses keep the frozen single-node pose from the first part. They never switch clips, so they do not need any of this.

The proxy has three parts:

```cpp
// PreUpdate (game thread): a request that waited is too old to blend from
const bool bBlend = Request.BlendTime > 0.f && Current.Clip != nullptr && Late < Request.BlendTime;
if (bBlend) { if (CurrentWeight() >= 0.5f || !Previous.Clip) { Previous = Current; } BlendAlpha = 0.f; BlendDuration = Request.BlendTime; }

// UpdateAnimationNode: tick records advance both layers' time and queue their notifies by weight
FAnimTickRecord TickRecord(Layer.Clip, Layer.bLoop, Layer.PlayRate, false, LayerWeight, Layer.Time, Layer.MarkerTickRecord);
SyncScope.AddTickRecord(TickRecord);

// Evaluate (worker thread)
FAnimationRuntime::BlendTwoPosesTogether(CurrentData, PreviousData, FMath::SmoothStep(0.f, 1.f, BlendAlpha), OutputData);
```

Advancing time through tick records instead of a plain float keeps the clips' own notifies firing, weighted by layer. `FAnimationRuntime::BlendTwoPosesTogether` does the pose blend, eased with a smoothstep.

Two details mattered more than the blend itself.

**A request that waited is not blended.** Off-screen fighters do not tick (`OnlyTickPoseWhenRendered`). When the camera turns back to them, a clip they were asked to play a second ago is already half over. If I blended from the old pose, the fighter would slide from a stale pose into the middle of a motion. A late request starts where it would be now and cuts in, which nobody sees because it happens as the fighter comes into view.

**Short blend times.** The blend times live on the fight actor: `ClipBlendTime` 0.18 s, `IdleBlendTime` 0.3 s (the idle fades in over the last 0.3 s of a clip), and `DeathBlendTime` 0.1 s. Anything longer made hits and deaths look soft, and they need to read as blows.

### Measuring "no pops"

I did not want to judge pops by eye, so I read the pose back. For every living fighter I recorded the pelvis, `spine_03` and head positions every frame. I measured the kink, the change in per-frame motion, which a hard cut shows as a spike. A console variable scales all blend times, so `0` gives back the old cuts for comparison.

For the first fight group over 30 s, the 99th percentile kink was 25.8 cm with cuts (max 34.5, 462 frames over 5 cm). With blends it was 3.7 cm (max 6.8, 25 frames). For the group with the big monster the drop was smaller (17.8 to 6.3 cm at p99), because the monster's own swings are fast enough to register. Turning off update rate optimization changed nothing.

## Hit timing from clips that have no notifies

The first version had a fixed `HitReactDelay`: the defender flinched 0.35 to 0.55 s after the attacker started. Once there were sparks and blood, that was clearly wrong. The effect showed up while the sword was still raised.

The natural fix is an anim notify at the impact frame of each attack clip. But I checked all 37 attack clips in our copies of the packs, and none had a single notify. Placing 37 by hand on 11 skeletons was not worth it for props, so I sampled the impact time from the motion itself:

- **Melee**: read the pose over the clip and find the frame where the fastest hand or weapon bone is moving fastest relative to the root, searching only the first 75 % of the clip.
- **Ranged**: find the recoil kick in the first 60 %.
- **No hand bones** (one buff creature): fall back to 40 % of the clip.

A Python editor script does the sampling and writes the results (34 impact times) into one data asset, `UPseudoStagedFightFX`, together with everything else the effects need. Every fight actor references that one asset.

The turn scheduler then uses those times. Each defender is assigned one attacker, spread over the attackers, and reacts or dies when that attacker's blow lands, plus the flight time for a shot:

```cpp
// Attackers first: each swings / fires its own clip, and its blow lands at that clip's impact time.
Strikers.Add(Index);
FireTimes.Add(Start + (FX ? FX->GetImpactTime(Clip) : HitReactDelay));
...
// Defenders: each one is struck by one attacker (spread over them) and reacts / dies when that blow lands.
const int32 Pick = Slot++ % Strikers.Num();
const double HitTime = GetHitTime(Strikers[Pick], Index, FireTimes[Pick]) + FMath::FRandRange(0.f, 0.04f);
QueueBlow(Strikers[Pick], Index, FireTimes[Pick], HitTime, bDies);   // shot event at FireTime, hit event at HitTime
Start = HitTime;                                                       // the hit react / death starts on the blow
```

The old fixed delay stays as the fallback for a group with no FX asset.

The heuristic is not perfect. One creature's three attacks all came out at 0.20 s, and the creature without hand bones only gets the 40 % guess. For background fighters seen through fog, that is close enough.

## The effects, all reused

Every blow queues two events: a shot event at the fire time and a hit event at the hit time. The fight's update spawns effects from them. I did not copy any new packs for this. Everything already existed for the player:

- melee hits: a spark burst plus the directional blood splats the player's hits use, with the flat spray turned toward the local camera;
- heavy monsters: a bigger impact flash;
- shots: muzzle flash, a tracer drawn by the same subsystem that draws the player's projectile trails, and an impact;
- deaths: extra blood sprays.

<figure>
  <img src="/blog/pseudo-staged-fx-01.jpg" alt="The player watching a fight group in the rain, blood spraying off two monsters on the left." loading="lazy">
  <figcaption>Blood sprays leaving the monsters as the allies' blows land.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-staged-fx-02.jpg" alt="A gunner firing at a monster on the left, which glows with a bright impact flash, next to a pile of bodies." loading="lazy">
  <figcaption>A ranged fighter's shot: the impact flash on the target arrives after the flight time, not when the gun starts its animation.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-staged-fx-03.jpg" alt="The same gunner with a wide spray of white sparks between him and the monsters." loading="lazy">
  <figcaption>The spark burst from a heavy hit in the same group.</figcaption>
</figure>

Who shoots, which shot look they use, who counts as heavy and which bone gets hit are all keyed by fighter name in the data asset, so the 13 fight and kill actors need no per-actor setup beyond pointing at it.

## Paying only for what the player sees

The fog hides the fights beyond about 30 m. Off-screen groups keep running their turns so they are in sync when the player looks, but they spawn nothing. An effect is skipped when its fighter was not drawn in the last 0.25 s or is more than 35 m from the local camera. Niagara and Cascade systems use the auto-release pool, so effects are not created and destroyed on every blow.

A stats command counts blows, hits shown and culled, shots, death sprays and clip switches per group. With a group in view, every blow showed its effect (48 of 48 in one group, 54 of 54 in another). In a longer run with the camera moving around, one group had 638 blows and 438 were shown, with 200 culled while the camera looked elsewhere.

The cost, measured with the effects on and off by console variable, in the same route views as the [foliage shadow work](./2026-12-11-pseudo-swaying-foliage-virtual-shadow-maps-wpo-disable-distance) (1080p High, two runs each):

| View | FX cost (avg ms) |
|---|---|
| start | +0.15 |
| mid1 | +0.01 |
| battle | +0.25 |
| mid2 | +0.07 |
| portal | +0.10 |
| walk along the route | **+0.57** |

The walk costs the most because it passes most groups inside 35 m. The highest average anywhere was 15.93 ms, still under the 16.67 ms budget.

## Still open

- The shared blood is a lit material and reads pale pink against the level's red grade. Its material instances are shared with the player's blood, so I did not change them. Staged-only copies would need copied Niagara systems with swapped materials.
- No sounds. The clips carry no sound notifies, and I have not decided whether background fights should have positional hit and gun sounds.
- The effects are local and cosmetic, with no new replication, so I tested them with one player only. The level is single player.

## Blending clips on many skeletons without an Animation Blueprint

If you have background or prop characters on many skeletons and single-node playback pops on every clip change:

1. Write one native `UAnimInstance` with a custom proxy that holds a current and a previous clip. Advance both through tick records so the clips' notifies still fire, and blend the two evaluated poses with `FAnimationRuntime::BlendTwoPosesTogether`. It works on any skeleton, so you do not need one Animation Blueprint each.
2. Do not blend from a pose that is older than the blend time. If the mesh was not ticking because it was off screen, start the new clip at its current time and cut.
3. Keep blends short (0.1 to 0.3 s) for hits and deaths, or they stop reading as blows.
4. Measure pops by reading bone positions each frame and looking at the change in motion, with a switch that turns the blends off for comparison.
5. If your attack clips have no notifies, find the impact frame from the fastest hand or weapon bone relative to the root, store it in a data asset, and time your hit effects from it instead of a fixed delay.
6. Cull cosmetic effects by "rendered recently" and distance to the local camera, and pool them.

Next: the fights were still silent and their sparks didn't read from the route, so the follow-up adds [clip-timed sounds with a concurrency cap and hit flashes that grow with distance](./2026-12-17-pseudo-background-battle-sound-concurrency-distance-scaled-vfx).
