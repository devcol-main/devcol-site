---
title: "Swaying Trees Cost 2 ms of Virtual Shadow Maps in UE5: Shadow Cache Invalidation Behavior Rigid vs Auto, and World Position Offset Disable Distance for Near-Only Sway"
description: "How I found that wind-swaying foliage was re-rendering its Virtual Shadow Map pages every frame, why Rigid saved about 2 ms but froze the shadows, and how going back to Auto with a short World Position Offset Disable Distance kept moving shadows on near trees for almost no cost."
date: 2026-12-11
publishAt: 2026-12-11
workedOn: 2026-11-12
track: "Foliage shadows"
category: "Build Logs"
sidebar: "Foliage Sway and VSM Cost"
image: /blog/pseudo-foliage-vsm-c.jpg
outline: deep
tags: [UE5, Performance, Virtual Shadow Maps, Foliage, Rendering]
---

# Swaying Trees Cost 2 ms of Virtual Shadow Maps in UE5: Shadow Cache Invalidation Behavior Rigid vs Auto, and World Position Offset Disable Distance for Near-Only Sway

If your UE5 level has foliage that sways in the wind and the GPU time under `ShadowDepths` is higher than you expect, check the foliage before anything else. Any mesh whose material uses World Position Offset throws away its cached Virtual Shadow Map pages every frame. In my opening level that was about 2.5 ms of a 14.7 ms GPU frame. The cheapest fix that still looks right was not the one I tried first. Setting the trees to `Rigid` saved the time but froze their shadows. What I kept is `Auto` plus a `World Position Offset Disable Distance` of 18 m. Trees near the camera sway and their shadows move with them. Trees farther away stop moving, so their shadow pages stay cached.

<figure>
  <img src="/blog/pseudo-foliage-vsm-c.jpg" alt="The player standing under a spike tree in the opening level, the tree's roots and branches filling the frame." loading="lazy">
  <figcaption>The spot I used for the near-tree checks: one spike tree about 10 m from the camera, its shadow on the ground around the player.</figcaption>
</figure>

## The level and the budget

The opening level of PSEUDO is a walk of about 121 m through a forest of black spike trees toward a portal. By the time I measured it, it also held a background battle with 60 skeletal meshes, blood decals, Niagara fluid puddles and a portal effect. The target was 1080p at the High scalability level with at least 60 fps, so an average of 16.67 ms or less on every view along the route. I also reported the 95th percentile.

I measured in `-game` with the editor binaries, windowed 1920x1080, `Scalability 2`, VSync off and the editor closed. A Python driver teleported the pawn to five views along the route, warmed up for a few seconds, and wrapped 8 s of each view in `CsvProfile Start` / `CsvProfile Stop`. It then moved the pawn along the whole route at run speed (750 cm/s) for a walk segment. Each configuration got two full runs, and the spread between runs was at most 0.17 ms on the average. All numbers below come from a laptop with an RTX 5060 Laptop GPU. They are not from a cooked build.

<figure>
  <img src="/blog/pseudo-foliage-vsm-03.jpg" alt="The battle view of the route: two stone pillars in fog, a pet drone on the left and two gunners fighting on the right." loading="lazy">
  <figcaption>One of the five measured views, the densest part of the background battle. The fog hides most of the forest beyond about 30 m.</figcaption>
</figure>

## Where the time went

Before any change, every view passed on the average (14.95 to 15.88 ms), but the margin was thin. The 95th percentile was over 16.67 ms at the start, at the first mid-route view and on the walk. The frame was GPU bound everywhere. The game thread was about 4.3 ms, and the render thread time equalled the frame time because it was waiting on the GPU.

The per-pass GPU columns in the CSV showed the start view like this:

| Pass | ms |
|---|---|
| ShadowDepths (Virtual Shadow Maps) | **3.52** |
| NaniteVisBuffer | 2.29 |
| TemporalSuperResolution | 1.21 |
| LumenReflections | 1.11 |
| NaniteBasePass | 0.84 |
| RayTracingDynamicGeometry + RayTracingScene | 0.67 |
| ShadowProjection | 0.57 |
| **GPU total** | **14.67** |

To find which content owned that time, I hid one group of actors at a time in the game world and compared against the base:

| Hidden | Saving (avg ms) |
|---|---|
| the whole foliage actor (spike trees, vines, rocks, 96k pebbles, plants) | **3.4 to 3.7** |
| the background battle (60 skeletal meshes) | 0.3 to 0.6 |
| fluid puddles, decals and Niagara actors | 0.4 to 0.8 |

With the foliage hidden, GPU time at the start dropped from 14.7 to 9.9 ms. Most of that came out of `ShadowDepths` (2.4 ms) and `NaniteVisBuffer` (1.9 ms).

## Why swaying meshes re-render their shadows

The [Virtual Shadow Maps documentation](https://dev.epicgames.com/documentation/en-us/unreal-engine/virtual-shadow-maps-in-unreal-engine) explains it directly. VSM stays fast by reusing shadow pages from earlier frames. Geometry whose material can move vertices, through World Position Offset or Pixel Depth Offset, invalidates its cached pages every frame, because the engine does not know where the vertices end up until it renders them. A forest of trees with a wind sway in the material is close to the worst case: thousands of instances, all invalidating their pages on every frame.

Each primitive has a per-component override for this, `Shadow Cache Invalidation Behavior` ([`EShadowCacheInvalidationBehavior`](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/EShadowCacheInvalidationBehavior)):

- **Auto** (the default) invalidates on WPO and on transform changes.
- **Rigid** ignores invalidation from WPO. The mesh still sways, but its shadow is whatever was cached.
- **Static** also ignores transform changes.

## First attempt: Rigid trees

I tried each idea at runtime on the foliage components in the `-game` world first, so I could compare without saving assets. These are averages for three views:

| Change | start | mid1 | battle | kept |
|---|---|---|---|---|
| none | 15.80 | 15.88 | 14.95 | |
| pebbles: no shadow and culled at 40 m | 15.79 | 15.83 | 14.94 | no |
| pebbles hidden | 15.75 | 15.83 | 14.83 | no |
| spike trees `Rigid` | 14.46 | 14.35 | 13.30 | yes |
| `Rigid` + tree WPO disable distance 40 m | 13.89 | 14.21 | 12.96 | yes |
| `Rigid` on every foliage type, plant WPO 20 m | 14.40 | 14.32 | 13.35 | no |

The pebbles surprised me. I expected 96,000 instances to matter, but they are Nanite instances of a 3 cm mesh, and hiding them changed nothing. All of the cost was in the trees.

I applied `Rigid` and a 40 m WPO disable distance to the nine spike-tree foliage types. I changed our own copies of the foliage type assets and the matching instanced foliage components in the map, so repainting would keep the values. Every view got 1.9 to 2.3 ms faster, ending at 12.7 to 13.9 ms. `ShadowDepths` at the start went from 3.52 to 1.07 ms. `ShadowProjection` rose from 0.57 to 1.11 ms once the cached pages were reused, but shadows overall still came out about 1.9 ms cheaper.

The catch was visible. The trees still swayed, but their shadows stayed put. Near the camera you can see a branch move while its shadow on the ground does not.

## What I kept: Auto, and no sway beyond 18 m

`World Position Offset Disable Distance` is checked per instance against the camera every frame. An instance beyond that distance renders without WPO. Under `Auto`, an instance that is not moving has nothing to invalidate, so its shadow pages stay cached. That gives exactly what I wanted, with one setting on the existing foliage types. Near trees sway with correct shadows, far trees are still and cached, and the split follows the camera along the whole route. I did not need separate near and far foliage types, and I did not need to repaint anything.

I set the nine foliage types back to `Auto` with a disable distance of 1800 cm. I picked 18 m because the nearest trees along the route are 3 to 9 m to the side, so every tree the player walks past still sways. I also tried 12 m. Standing directly under a tree it was only 0.2 ms cheaper (17.57 vs 17.77 ms), and the edge where trees stop moving was closer.

Compared with the `Rigid` + 40 m setup, the cost on the measured views was between -0.04 and +0.40 ms. Every view stayed at or under 16.20 ms on average. The start view had the smallest margin, 0.47 ms.

To check that the near shadows really moved, I used the VSM shadow mask view (`ShowFlag.VisualizeVirtualShadowMap 1` with `r.Shadow.Virtual.Visualize mask`). The map's dark grade hides the sun shadow on the ground in the normal view. I hid the rain, the battle and the Niagara actors so only the trees moved, then took shots 1 s apart.

<figure>
  <img src="/blog/pseudo-foliage-vsm-01.jpg" alt="Two shadow mask frames of the same near-tree view 2 seconds apart, with lit ground patches in yellow." loading="lazy">
  <figcaption>The VSM shadow mask of the near-tree view at t = 0 s and t = 2 s with Auto: the lit patches on the ground shift as the tree sways.</figcaption>
</figure>

Counting lit ground pixels in the bottom 40 % of the frame that changed between the two shots, 22.7 % changed with `Rigid`, and those were only the moving roots themselves. With `Auto` it was 42.1 %.

For the far trees, I turned the fog off so the 25 to 40 m trees were visible and took the per-pixel difference between two frames, amplified six times:

<figure>
  <img src="/blog/pseudo-foliage-vsm-02.jpg" alt="Two amplified frame-difference images side by side; on the left a distant tree at the top left lights up, on the right it is dark, while the near tree on the right moves in both." loading="lazy">
  <figcaption>Frame difference with the fog off. Left, sway up to 40 m: the distant tree at the top left moves. Right, sway up to 18 m: it is still, and only the near tree moves.</figcaption>
</figure>

In the far-tree region, 7.5 % of the pixels changed before and 3.0 % after. The 3.0 % is noise from the lens drops and TSR.

## Still open

- Standing directly under a spike tree, so the tree fills the screen, averages 17.8 ms. That spot was already over budget with `Rigid` (16.9 ms). It is not on the route views, but it is a real place the player can stand.
- The sway stops at 18 m and the fog wall closes in around 30 m, so a player who stares at a tree between those distances may see it stop moving. If that shows, I raise the distance and measure again.
- One 47 to 60 ms frame appears about 5 s into the portal view in every run, before and after the change, and also with all puddles, decals and Niagara hidden. The game thread and GPU are normal on that frame. It needs an Insights trace.
- Untested: a cooked build, the other scalability levels, fullscreen, and a walk with real input.
- I also wrote down the next levers without applying them: a lower Lumen reflection quality (up to about 0.5 to 1 ms), turning off `r.RayTracing` if nothing uses hardware ray tracing at High (about 0.6 ms), and a lower TSR screen percentage, which is the main lever for 1440p. At 1440p the route ran at 51 to 56 fps.

## Checking your own foliage

1. Profile with per-pass GPU stats (`-csvGpuStats` plus `CsvProfile Start/Stop`, or `stat gpu`) and look at `ShadowDepths`. If it is one of your largest passes in a forest, suspect WPO.
2. Hide the foliage actor in a running game and measure again. If `ShadowDepths` drops sharply, your swaying meshes are invalidating their VSM pages.
3. Do not start with tiny instanced meshes like pebbles. Nanite handles those well. Test the meshes whose materials sway.
4. On the foliage type (and the matching foliage components already in the map), set `World Position Offset Disable Distance` to the distance where the sway still matters to the player. Keep `Shadow Cache Invalidation Behavior` at `Auto`, so near shadows still move.
5. Only use `Rigid` if the moving shadows are not worth the remaining cost. It saves a little more, but near the camera the shadows visibly stop following the branches.
6. Check the result in the VSM shadow mask view, not in the final image, if your grading hides the ground shadows.

Related: the [background battle](./2026-12-10-pseudo-staged-battle-single-node-additive-clips-frozen-corpses) and the [Niagara Fluids puddles](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors) in the same level, both with their own cost measurements.

Later on the same level: [a GPU pass that cut the spike-tree cull distance to the fog line and lowered Lumen Final Gather Quality](./2026-12-16-pseudo-lumen-final-gather-quality-foliage-cull-gpu-pass), keeping the shadow sway from this post.
