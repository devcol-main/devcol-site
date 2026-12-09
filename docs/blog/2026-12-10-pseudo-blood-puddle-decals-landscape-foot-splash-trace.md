---
title: "Blood Puddles on a Sloped Landscape in UE5: Deferred Decals Sized to the Slope, a Procedural Outline from World-Space Noise, and Foot Splashes from a Line Trace"
description: "How I put blood pools on an uneven UE5 landscape without meshes: deferred decals whose projection depth comes from 16 height traces, a puddle shape made from radial distance plus a world-XY Perlin wobble, low specular and a small emissive so the stains survive heavy fog, and foot splashes that use circles for 'is it wet' and a line trace for 'where is the ground'."
date: 2026-12-10
publishAt: 2026-12-10
workedOn: 2026-11-11
track: "Blood puddles"
category: "Build Logs"
sidebar: "Blood Puddle Decals"
image: /blog/pseudo-blood-decal-c.jpg
outline: deep
tags: [UE5, Materials, Decals, Level Design, VFX]
---

# Blood Puddles on a Sloped Landscape in UE5: Deferred Decals Sized to the Slope, a Procedural Outline from World-Space Noise, and Foot Splashes from a Line Trace

After placing a [background battle and corpses](./2026-12-10-pseudo-staged-battle-single-node-additive-clips-frozen-corpses) along the opening route of PSEUDO, the ground under them looked too clean. I wanted blood pools under the bodies, at the fight spots and a few on the walking line, plus a small splash when the player steps through one. The ground is a sculpted landscape, up to 17 degrees steep where the pools go. This post covers the approach that worked: [deferred decals](https://dev.epicgames.com/documentation/en-us/unreal-engine/decal-actors-in-unreal-engine) sized to the slope under each one, a material that draws its own puddle outline, and splashes that check two separate things, whether the foot is in a puddle and where the ground is. The whole set cost 0.12 to 0.21 ms.

<figure>
  <img src="/blog/pseudo-blood-decal-c.jpg" alt="A dark red pool around a brute corpse next to a stone ruin, seen through teal fog." loading="lazy">
  <figcaption>A pool under a corpse cluster at a ruin. The decal also lands on the body lying in it.</figcaption>
</figure>

## Why decals and not puddle meshes

The game already had a liquid floor actor from an earlier, flat blockout of this level. It used a translucent surface material on a flat sheet, with splashes looked up from a height grid. That does not work on a landscape. A flat mesh floats above the dips and sinks into the bumps, and every sculpt change would mean rebuilding it.

A deferred decal projects onto whatever is under its box, so it follows the landscape exactly. If the terrain changes, it still lands on the new surface. The old liquid-sheet material could not be used as a decal, so I made a decal sibling of it, with a fresh and a dried instance.

## Sizing the projection box to the slope

A decal's box has a depth. Too shallow, and part of the pool on a slope falls outside the box and gets cut off. Too deep, and the decal also projects onto rocks and roots far above or below the ground.

The placement script measures each spot first. It traces the landscape at the centre and at 16 points on the rim and half-rim, takes the largest height difference, and adds 40 cm:

```python
z, span = _slope_span(x, y, r)     # centre height + max |dz| over 16 rim / half-rim traces (landscape only)
depth = span + 40.0                # decal X = projection half-depth, pitch -90 = straight down
a = spawn_actor_from_class(unreal.DecalActor, Vector(x, y, z), Rotator(pitch=-90, yaw=random))
dc.set_editor_property("decal_size", Vector(depth, r * stretch, r / stretch))
```

The steepest pool had an 85 cm span. On the 17 degree spot I saw no cut edges.

<figure>
  <img src="/blog/pseudo-blood-decal-01.jpg" alt="Two dark pools on a slope, one under hanging roots and one larger on the right, with the player standing between them." loading="lazy">
  <figcaption>The steepest spot (17 degrees): the corpse pool and a route puddle both lie flush with the slope.</figcaption>
</figure>

## A puddle outline without a texture

The splat textures I had were spiky splashes, not pools. Instead of painting new ones, the material builds the shape itself: the radial distance from the centre of the decal's UV, pushed in and out by a Perlin noise sampled at the pixel's world XY position. Every puddle gets its own outline from where it sits in the world, with one texture sample and no new texture.

The colour and roughness blend from a drying rim to a wet centre. Two values took some tuning against this map's look, which is a dense, bright teal fog:

- **Specular.** A glossy pool (specular 0.7, roughness 0.05) reflected the bright sky and read lighter than the ground around it. At 0.15 to 0.2 it stays a dark stain.
- **A small red emissive.** Without it, the fog turned the stains grey-brown. At 1.5 they read orange from a distance, at 0.6 still orange where two pools overlapped. 0.35 for fresh and 0.4 for dried kept them red-brown. The emissive made no measurable difference to frame time.

## One pool per cluster read better than one per body

The first layout put a decal under every body plus a pool for each cluster: 59 decals. They overlapped into orange smears where they stacked. The final layout uses one pool per corpse cluster (centred on the bodies, radius = the farthest body plus 110 cm, capped at 320 cm), one decal per monster in the kill groups where it falls, one pool per fight, and 10 on or next to the walking line. 29 decals in total. Measured, 59 decals and 29 decals cost the same. The choice was only about the look.

Skeletal meshes receive decals, so bodies lying in a pool get blood on them too. That reads right. Player characters were already set to receive no decals.

<figure>
  <img src="/blog/pseudo-blood-decal-02.jpg" alt="A route puddle on the walking line with allies fighting to the right and a corpse to the left." loading="lazy">
  <figcaption>A puddle on the walking line, so the player crosses one on the way.</figcaption>
</figure>

## Splashes: the circle says wet, the trace says where

The liquid floor actor plays a small Niagara splash when a foot steps into liquid. On a flat floor it read the height from its grid. For the landscape I added a puddle mode to the same actor: a list of circles (centre and radius), each 0.75 times its decal radius, because the decal's rim fades out.

The check is split in two:

```cpp
// Flat liquid floor: height from the grid, no trace
float SurfaceZ = 0.f;
if (GetSurfaceHeight(Foot.X, Foot.Y, SurfaceZ))
{
	...
}
// Puddle on uneven ground: the circle says "wet", the trace says where the ground is
return IsInPuddle(Foot.X, Foot.Y) && TraceGroundUnderFoot(Character, Foot, OutSplash, OutNormal);
```

`TraceGroundUnderFoot` traces from 50 cm above the lower foot to 100 cm below it, ignoring the character. If nothing is hit, or the foot is clearly above the hit point (in the air), there is no splash. Otherwise the splash spawns at the hit point, rotated to the ground normal and lifted 2 cm along it, so it lies along the slope and does not start inside it.

Keeping "is it wet" (a cheap 2D circle test) apart from "where is the ground" (one trace, only when the circle test passes) means the actor never needs a height map of the landscape. It is still one cosmetic actor per map, polling pawn positions on every machine at 20 Hz, with nothing replicated.

In a listen-server test with one client and injected movement input, the host and the client pawn each walked through the 17 degree pool and a 9.5 degree route puddle. Both machines spawned splashes for both pawns, and the last splash sat 2.0 to 2.5 cm above the traced ground on every machine, which is the lift value.

## Cost

Measured at 1080p on High in a standalone game window, with an A/B toggle in the same build that hid all puddle decals and the splash actor:

| Run | start view avg (ms) | mid view avg (ms) |
|---|---|---|
| Puddles hidden (3 runs) | 15.38, 15.42, 15.39 | 14.64, 14.68, 14.67 |
| Final, 29 decals with emissive (2 runs) | 15.51, 15.52 | 14.91, 14.83 |
| First layout, 59 decals (2 runs) | 15.44, 15.52 | 14.81, 14.81 |

That is +0.12 ms at the start and +0.21 ms mid route, under the 0.3 ms budget I set.

<figure>
  <img src="/blog/pseudo-blood-decal-03.jpg" alt="A fight group standing on a faint pool, with a larger pool under corpses on the right." loading="lazy">
  <figcaption>A fight pool under the fighters (faint, the dried variant) and a corpse pool on the right.</figcaption>
</figure>

## What I would change

- The map's fog and colour grading turn everything teal, so the pools read dark red-brown, never bright red. A stronger red would need a change to the map's look, not to the decal.
- Fight pools using the dried variant are faint beyond about 7 m.
- The kill groups' blood is already on the ground while those monsters are still fighting. Spawning the decal on the kill would fix that, at the cost of a decal per group.
- While the script wires up the material, every property change recompiles a half-built graph and logs `Missing Clamp input` warnings. The finished material compiles clean, so it is only noise during the build.

## The same approach in your project

- Use deferred decals for anything that has to sit on sculpted terrain.
- Set each decal's projection depth from the height range under its footprint, plus a margin, instead of one depth for all.
- Build organic outlines in the material from radial distance plus world-space noise; one noise texture gives every instance a different shape.
- Under heavy fog, check specular first. A reflective dark liquid can end up lighter than the ground around it.
- For footstep effects on uneven ground, test "inside the area" in 2D and only then trace for the surface.

Two of the puddles later became real liquid that the player can disturb: [a Niagara Fluids puddle that only simulates near a player](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors).

Related: the player's [surface footsteps](./2026-12-11-pseudo-surface-footsteps-anim-notify-physical-material) treat these pools as Blood by building circles from the pool decals at `BeginPlay`, since decals carry no physical material, and take over the walking splashes for characters that step.
