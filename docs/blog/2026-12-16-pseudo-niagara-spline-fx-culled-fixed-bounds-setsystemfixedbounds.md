---
title: "Niagara Effect Disappears When the Camera Turns in UE5: Fixed Bounds Smaller Than the Spline, and Fitting Them at Runtime With `SetSystemFixedBounds` Only Near the Player"
description: "A spline-driven Niagara effect (floating rocks along a 4-157 m spline) vanished whenever the camera turned slightly away, though most of it was still on screen. The system used fixed bounds of ±15 m around the actor origin, and the renderer culls the whole component when that box leaves the view. A small C++ parent class fits the bounds to the spline with SetSystemFixedBounds while the camera is within 60 m and falls back to the pack's bounds farther away, so the frame time stays the same."
date: 2026-12-16
publishAt: 2026-12-16
workedOn: 2026-11-12
track: "Spline FX bounds"
category: "Build Logs"
sidebar: "Spline FX Fixed Bounds"
image: /blog/pseudo-spline-fx-c.jpg
outline: deep
tags: [UE5, Niagara, VFX, Rendering, Culling, Performance]
---

# Niagara Effect Disappears When the Camera Turns in UE5: Fixed Bounds Smaller Than the Spline, and Fitting Them at Runtime With `SetSystemFixedBounds` Only Near the Player

When a Niagara effect pops out of view while most of its particles are still on screen, check the system's bounds before anything else. A Niagara component is culled as one piece, by its bounds box, and a system set to fixed bounds keeps that box no matter where the particles actually are. My floating rocks were laid out along splines up to 157 m long, but their system's fixed box was ±15 m around the actor's origin. Turn the camera a little so the box leaves the frustum, and every rock disappears at once. The fix that kept the frame time unchanged: compute a box from the spline at runtime and apply it with [`SetSystemFixedBounds`](https://dev.epicgames.com/documentation/en-us/unreal-engine/BlueprintAPI/Niagara/SetSystemFixedBounds), but only while the player's camera is near that box.

<figure>
  <img src="/blog/pseudo-spline-fx-c.jpg" alt="The character on dark red rocks in rain; dark floating rocks and bright falling streaks fill the upper left of the frame." loading="lazy">
  <figcaption>With bounds fitted to the spline, the floating rocks in the upper left are drawn.</figcaption>
</figure>

## Rocks that vanished at the edge of the screen

The opening level of PSEUDO, my third-person action RPG, has nine of these effects: rocks floating or falling along splines, dressed into the sky above the route. They came from an environment pack as a Blueprint actor with a spline component and a Niagara component. The Blueprint hands its spline to the Niagara system, and the system spreads the rocks along it. Eight use a floating version of the system and one a falling version.

The splines run from 3.8 m to 157 m long, most at actor scale 0.70. The two systems use fixed bounds: ±1500 cm for the floating one and ±100 cm for the falling one, around the actor's origin.

With the pack's bounds, the same view loses them:

<figure>
  <img src="/blog/pseudo-spline-fx-01.jpg" alt="The same view as the cover, but the upper left of the sky is empty: no floating rocks." loading="lazy">
  <figcaption>Same camera, pack bounds: the rocks in the upper left are gone, because their system's small box is out of the frustum.</figcaption>
</figure>

### Why fixed bounds cull the whole effect

A primitive component is frustum-culled by its bounds. For Niagara, the bounds come either from the particles (dynamic bounds, computed as the system runs) or from a box you set on the system ([Fixed Bounds in the system settings](https://dev.epicgames.com/documentation/en-us/unreal-engine/system-settings-reference-for-niagara-effects-in-unreal-engine)). Fixed bounds only work while the box really encloses the particles. A system that places particles along a spline can't know how long that spline is, so one fixed box fits some instances and is far too small for others.

The pack's Blueprint even had a disabled path that estimated bounds from the spline, labelled for GPU particles. And because runtime fixed bounds aren't saved with the actor, no value set in the map could fix it.

## Choosing the fix

One bigger fixed box on the system would have been the quickest change. But the same system serves a 4 m spline and a 157 m one, so a box big enough for the longest would be oversized for every other instance. A per-instance box fitted to each spline is tight for each and follows spline edits.

The first version fitted every instance, everywhere. That cost about **+0.4 ms** at the level's start view, where rocks 130-300 m away (behind the level's fog wall) were now drawn. So I added a radius. Inside it the bounds are fitted. Outside it the override is cleared and the pack's own bounds apply again, which means the culling far from the player is the same as before the change.

| Decision | Why |
|---|---|
| Box fitted to the spline, per instance | one system serves splines from 4 m to 157 m |
| `VisibleRadius` 60 m | fitted bounds everywhere cost ~0.4 ms for rocks nobody can see |
| Outside the radius: the pack's bounds, not hidden | keeps far-away behavior identical to before |
| Distance measured camera to the fitted box, not to the actor | a long spline's actor origin can be 100 m from its far end |
| `BoundsPadding` 2000 cm (local, so 14 m at scale 0.70) | rocks rotate, drift and fall around the spline; none was seen to clip at the box edge |

## A small C++ parent for the pack's Blueprint

Runtime fixed bounds aren't saved with the actor, so they have to be set at `BeginPlay` (and in the construction script for the editor), and the camera distance check needs a tick. A native parent class does both and leaves the Blueprint's own graph in place, still handing the spline to the system. I copied the pack's Blueprint and its two systems into my own folders, reparented the copy to the new class, and swapped the nine map actors for the copy with the same labels, transforms, spline points and systems.

At `BeginPlay` the class samples the spline in the Niagara component's local space and pads the result into a box. Every 0.25 s (`CheckInterval`), on machines with a local player, it measures the distance from the nearest local player's camera to that box and decides whether the fitted box should be on:

```cpp
void APseudoSplineFX::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	const float Distance = NearestLocalCameraDistance();
	ApplyFitted(bFitBoundsToSpline && Distance >= 0.f && Distance <= VisibleRadius);
}

void APseudoSplineFX::ApplyFitted(bool bFitted)
{
	...
	const FBox Wanted = (bFitted && FittedBounds.IsValid) ? FittedBounds : FBox(ForceInit);
	if (Wanted.IsValid == AppliedBounds.IsValid && (!Wanted.IsValid || Wanted.Equals(AppliedBounds))) return;
	if (Wanted.IsValid) Niagara->SetSystemFixedBounds(Wanted); else Niagara->ClearSystemFixedBounds();
	Niagara->UpdateBounds();               // cull with the new box this frame
	Niagara->MarkRenderTransformDirty();
	...
}
```

Two details in that code matter:

- **Only touch the component when the wanted box changes.** The early return keeps each check cheap: usually just a distance and a comparison.
- **`UpdateBounds` plus `MarkRenderTransformDirty` after the change**, so culling uses the new box in the same frame.

`ClearSystemFixedBounds` hands control back to the system asset, so outside the radius the pack's ±15 m box is back.

## Testing it with a sweep instead of by eye

A pop that happens only at certain camera angles is easy to miss by looking around. So the test script stood the player at three stations next to each spline, 5 m away, and turned the camera a full circle in 20° steps. At each step it projected the spline points into the viewport. If any point landed on screen while the Niagara component reported that it wasn't rendered, that step counted as a pop.

- **Pack bounds:** 24 pops in 513 steps, all on two of the nine effects (8 and 16).
- **Fitted bounds:** 0 pops, both before and after the radius was added.
- **From 50 m:** 0 pops with occlusion queries off. With them on, there were 3 steps where level geometry hid the spline. The fitted bounds were active in those steps, so those were real occlusion, not a bounds pop.
- **Outside the radius:** at the start view all nine actors reported the pack bounds (they are 130-301 m away), the same as before.

Frame times in a `-game` run at 1080p native High, with runs alternated back to back, changed by between -0.35 and +0.09 ms per view against the pack bounds. That's inside the ±0.3 ms run noise. The slowest view stayed at 16.28 ms, under the 16.67 ms budget.

## Checking your own effects

- **Is it a bounds problem?** In the Niagara system's properties, look for **Fixed Bounds**. Then turn on the Bounds show flag in the viewport and turn the camera slowly. If the effect vanishes exactly when its box leaves the screen while particles are still visible, that's it.
- **Effects driven by user data** (splines, meshes, positions passed in from Blueprint) are the usual suspects, because the system's author couldn't know the size.
- **One instance size:** setting a bigger fixed box on the system, or switching to dynamic bounds, may be enough.
- **Many sizes:** compute a box per instance and set it with `SetSystemFixedBounds`. Remember it isn't saved with the actor, so set it at runtime.
- **Large or many effects:** apply the fitted box only near the camera and measure the frame time with and without it. In my level, fitting everything everywhere cost 0.4 ms for rocks behind fog.

## Still open

- **The radius in high places.** At 60 m from a box the rocks switch back to the pack's culling. Past about 40 m the fog hides them at ground level, but from the raised causeway a far rock could still pop when turning. If it shows, `VisibleRadius` goes up, which costs up to about 0.4 ms when far splines draw.
- **The editor viewport.** After the editor loads the map, the viewport shows the pack bounds until an actor is moved, because construction scripts don't rerun on load. PIE and the game are always right.

Related: [the GPU pass on the same level](./2026-12-16-pseudo-lumen-final-gather-quality-foliage-cull-gpu-pass) used the same `-game` frame-time views, and [the Niagara puddles build log](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors) covers another Niagara setup in this level.
