---
title: "A Niagara Fluids Shallow Water Puddle the Player Can Walk Through in UE5: SetSourceActors for the Rigid Mesh Collision Query, a Distance Switch with Hysteresis, and a Round Opacity Mask"
description: "How I added two small Niagara Fluids Shallow Water puddles to a UE5 multiplayer level for about 0.3 to 0.46 ms each: the pool template's own actor search missed the player, so the pawns are handed to the collision query with SetSourceActors; the sim runs only within 15 m of a local player and stops at 18 m; a decal stays underneath so nothing vanishes; and a noisy round mask stops the grid from showing as a square slab."
date: 2026-12-10
publishAt: 2026-12-10
workedOn: 2026-11-11
track: "Fluid puddles"
category: "Build Logs"
sidebar: "Niagara Fluids Puddle"
image: /blog/pseudo-fluid-puddle-c.jpg
outline: deep
tags: [UE5, Niagara, VFX, Multiplayer, Performance]
---

# A Niagara Fluids Shallow Water Puddle the Player Can Walk Through in UE5: SetSourceActors for the Rigid Mesh Collision Query, a Distance Switch with Hysteresis, and a Round Opacity Mask

The opening route of PSEUDO already had [blood pools as decals](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace). For two spots, one just in front of the player start and one in front of the exit portal, I wanted actual liquid that ripples when you walk through it. Unreal's [Niagara Fluids](https://dev.epicgames.com/documentation/unreal-engine/niagara-fluids-in-unreal-engine) plugin ships a Shallow Water pool template that does most of this. Making it work in a game level took four changes, and they apply to any Shallow Water effect: hand the pawns to the collision query yourself, run the sim only near a player, keep a static stand-in underneath, and mask the grid into a round shape. Each puddle costs 0.30 to 0.46 ms of GPU time while it runs, and nothing when it is off.

<figure>
  <img src="/blog/pseudo-fluid-puddle-c.jpg" alt="The player running through a dark red-brown puddle, leaving a wake and ripples on the far half." loading="lazy">
  <figcaption>Walking through the start puddle: the wake and ripples follow the player's path.</figcaption>
</figure>

## Starting from the pool template

I copied the plugin's `Grid2D_SW_Pool` system and left its emitter alone. It is the simplest Shallow Water setup: one 2D grid emitter, collision through a Rigid Mesh Collision Query, and the landscape as the bottom. In my setup I could not edit the emitter's module stack from scripts, so all tuning went into the system's user parameters, the renderer and the material.

The puddle is a small C++ actor, `APseudoFluidPuddle`, with a Niagara component that does not auto-activate and a decal. A plain `NiagaraActor` was not enough, because the puddle needs to switch itself on and off and has to tell the sim which actors to collide with.

I prototyped on a test map with a flat floor and a 12 degree ramp before placing anything in the real level.

## The water ignored the player

In the first prototype I walked straight through the pool and the water stayed flat. The template finds its colliders with its own overlap search, and that search did not pick up the player character.

The fix was to stop relying on the search and give the collision data interface its actors directly:

```cpp
void APseudoFluidPuddle::StartSim(const TArray<AActor*>& Colliders)
{
	ApplyUserParameters();   // User.WorldGridSize, User.ResolutionMaxAxis
	UNiagaraDIRigidMeshCollisionFunctionLibrary::SetSourceActors(Fluid, CollisionParameter, Colliders);
	bSimulating ? Fluid->ReinitializeSystem() : Fluid->Activate(true);
	bSimulating = true;
}
```

`CollisionParameter` is the user parameter that holds the collision query (`User.Collide_Meshes` in the template). With the pawn as a source actor, its physics asset pushes the water, and a wake and ripples appear where it passed.

The colliders are every player pawn from the GameState's `PlayerArray`, not only the local one. Each machine runs its own sim, and a remote player's replicated pose disturbs the water there too. In a listen-server test the client's own pawn crossing the puddle made ripples on the client's screen, and both machines simulated the puddle independently.

One detail: the collision query reads its source actors when the system initialises. When the set of pawns changes, for example when a player joins or respawns, the actor calls `SetSourceActors` again and then `ReinitializeSystem`. That resets the water, which is a visible but acceptable cost.

<figure>
  <img src="/blog/pseudo-fluid-puddle-04.jpg" alt="The client's view of its own pawn crossing the puddle, with ripples behind it." loading="lazy">
  <figcaption>Listen server plus one client: the client's own pawn disturbs the water on the client's machine.</figcaption>
</figure>

## Simulate only near a player

A fluid grid costs GPU time every frame it runs, whether anyone is looking or not. The actor ticks every 0.2 s and measures the distance to the nearest locally controlled pawn:

```cpp
void APseudoFluidPuddle::Tick(float DeltaSeconds)
{
	TArray<AActor*> Colliders;
	NearestLocalDistance = FindPawns(Colliders);   // local controllers only for the distance, every player pawn as a collider
	const bool bNear = NearestLocalDistance >= 0.f && NearestLocalDistance <= SimRadius;
	const bool bFar = NearestLocalDistance < 0.f || NearestLocalDistance > SimRadius + StopMargin;
	if (bSimulating && bFar) { StopSim(); return; }
	if (!bSimulating && bNear) { StartSim(Colliders); return; }
	...
}
```

The sim starts at 15 m and stops at 18 m. The 3 m gap is hysteresis, so a player standing near the edge does not toggle it on and off. Only local controllers count for the distance, so each machine decides for itself, and a dedicated server would never run it. In the tests, both puddles were off on server and client with both pawns 24 m away, and at the spawn the start puddle (6.5 m away) was on while the portal puddle (119 m away) was off.

## A decal so the puddle never disappears

When the sim stops, the water surface goes away. To keep something there, a stain decal (the fresh variant from the decal puddles) is always on under the water. Beyond 18 m the puddle simply turns into the same kind of stain as the other pools on the route. The fog hides the switch at that range, though if you watch closely you can see the reflections go.

<figure>
  <img src="/blog/pseudo-fluid-puddle-01.jpg" alt="View from the player start with the liquid puddle simulating a few metres ahead." loading="lazy">
  <figcaption>From the spawn with the sim on: the puddle is liquid, with reflections.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-fluid-puddle-02.jpg" alt="The same view with the sim off, showing only the stain decal." loading="lazy">
  <figcaption>The same view with the sim off: only the decal stain is left.</figcaption>
</figure>

## The grid is square, the puddle should not be

The Shallow Water sim fills its whole grid up to the actor's height. On the flat start spot, that showed as a square dark slab. I copied the plugin's simple water material (a Single Layer Water material) and added a round, noisy outline to its opacity mask:

```hlsl
// Custom node, inputs: Depth (the plugin's "a > 1e-5"), UV (grid UV), Noise (Perlin at world XY * NoiseScale)
float r = length(UV - 0.5) * 2.0;
float edge = EdgeRadius + (Noise - 0.5) * Wobble;     // 0.72 +- 0.225
return Depth * step(r, edge);
```

The noise is sampled at world XY, like the decal puddles, so the two kinds of puddle get the same kind of ragged edge.

<figure>
  <img src="/blog/pseudo-fluid-puddle-05.jpg" alt="An early prototype on a flat test floor: a square-edged water surface with a wake behind the player." loading="lazy">
  <figcaption>The prototype on a flat test floor, before the round mask: the wake works, but the edges are square.</figcaption>
</figure>

## Sizes and spots

- **Grid**: 350 x 350 cm at 64 cells. That was the smallest size that still read as a pool around the player, and its cost was well inside the budget, so I did not cut it further. Cost grows with the square of the resolution.
- **Depth**: the liquid level sits 10 cm above the lowest ground in the footprint. At 6 cm the waves were hard to see.
- **Look**: dark water with a red tint and high absorption in green and blue, roughness 0.18. Under this map's teal fog a true blood red does not survive, so the puddle reads as dark red-brown liquid, and the decal rim around it is the stain.
- **Flat ground**: on a slope, the liquid gathers against the low edge of the grid and shows as a straight wall. The placement script tries 17 spots within 2.5 m of the wanted position and picks the one with the smallest height span. The start spot has 0 cm, the portal spot 8.4 cm.

<figure>
  <img src="/blog/pseudo-fluid-puddle-03.jpg" alt="The start puddle seen from behind the player before walking in, with corpses in the background." loading="lazy">
  <figcaption>The start puddle before the player steps in.</figcaption>
</figure>

## Measured cost

Measured at 1080p on High in a standalone game window. The frame at these views is GPU bound, so the frame-time difference is the puddle's GPU cost. Four runs each, alternating the order of on and off:

| View | on (ms, 4 runs) | off (ms, 4 runs) | mean delta |
|---|---|---|---|
| Spawn, start puddle 6.5 m ahead | 13.98, 14.06, 13.81, 14.14 | 13.71, 13.65, 13.75, 13.70 | +0.30 |
| Standing in the start puddle | 14.45, 14.36, 14.44, 14.45 | 14.14, 14.07, 14.14, 14.15 | +0.30 |
| Standing in the portal puddle | 13.99, 13.92, 13.98, 13.99 | 13.46, 13.50, 13.52, 13.55 | +0.46 |

My budget was 1 ms per puddle, with the plain decal puddle as the fallback. No fallback was needed.

## Not tested yet

- Medium and Low settings. Single Layer Water and the sim were only checked on High.
- A packaged build. The system and the material's parent come from the NiagaraFluids plugin, so that plugin's content has to be cooked.
- Enemies wading through. Only player pawns are colliders.
- A late joiner while the sim runs, which is the reinitialise path.

## Checklist for a Shallow Water puddle in a game level

1. Hand the colliders to the Rigid Mesh Collision Query with `SetSourceActors`; do not rely on the template's own search. Reinitialise when the set changes.
2. Pass every player pawn as a collider, but measure distance only to local players, so each machine decides on its own.
3. Start and stop the sim on distance with a gap between the two radii.
4. Keep a static stand-in (a decal) under the water for when the sim is off.
5. Mask the grid into the shape you want in the water material; the sim fills the whole grid.
6. Place it on the flattest spot you can find near where you want it.

Related: the same shallow-water simulation later covered a whole arena floor as small patches dropped ahead of each wading character: [A Wadeable Liquid Floor in UE5 Without Simulating the Whole Floor](./2026-12-20-pseudo-blood-river-floor-local-niagara-fluid-patches-flow-map).
