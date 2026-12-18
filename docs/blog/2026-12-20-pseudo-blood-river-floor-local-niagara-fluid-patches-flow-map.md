---
title: "A Wadeable Liquid Floor in UE5 Without Simulating the Whole Floor: a Flow-Map Material for the Surface and Small Niagara Fluids Shallow-Water Patches Dropped Ahead of Each Pawn"
description: "How I built a 36 x 36 m boss arena floor of thick blood in UE5: an opaque flow-map material with world position offset for the whole floor, and an actor that drops 800 x 800 cm Niagara Fluids shallow-water patches ahead of each wading pawn, with every tracked pawn as a collider. Cosmetic and per machine, never replicated. Measured cost: +0.44 ms for the fluid, 11.70 ms per frame in total at 1080p High."
date: 2026-12-20
publishAt: 2026-12-20
workedOn: 2026-11-13
track: "Blood river floor"
category: "Build Logs"
sidebar: "Blood River Floor"
image: /blog/pseudo-blood-river-c.jpg
outline: deep
tags: [UE5, Niagara, Niagara Fluids, Materials, VFX, Performance, Multiplayer]
---

# A Wadeable Liquid Floor in UE5 Without Simulating the Whole Floor: a Flow-Map Material for the Surface and Small Niagara Fluids Shallow-Water Patches Dropped Ahead of Each Pawn

A 36 x 36 m floor of liquid that reacts to whoever walks through it can be built without one big fluid simulation. In PSEUDO's first boss arena the whole floor is a cheap material that only looks like slow, thick blood, and the real simulation runs in small square patches that follow the characters standing in it: at most two 800 x 800 cm patches per character, at most three characters. The fluid part cost 0.44 ms in my measurement. This post covers how the patches are placed, the material under them, and the two looks I threw away on the way.

<figure>
  <img src="/blog/pseudo-blood-river-c.jpg" alt="The finished arena at 1080p High: the blood floor, pillar reflections, and the player wading in his own deeper red fluid patch." loading="lazy">
  <figcaption>The finished arena at 1080p High: the blood floor, pillar reflections, and the player wading in his own deeper red fluid patch.</figcaption>
</figure>

## A floating arena with a basin floor

PSEUDO is my third-person action RPG in Unreal Engine 5. The arena sits 103 m above the opening map, straight over a glowing orb the player sees from the ground. I had placed a plain engine plane there, scaled to 3600 x 3600 cm, as the floor the player stands on. Around it I built a stone ring from copies of a sci-fi environment pack: a 10 m basalt rim whose top is 22 cm above the floor, so the floor reads as a basin, then 12 pillars, 4 arches (one gate per side), 76 railings on the outer edge, and some broken columns and debris. Upside-down cliffs under the platform make it read as a floating island from the arena edge. The 36 x 36 m floor itself stays empty for the fight.

<figure>
  <img src="/blog/pseudo-blood-river-03.jpg" alt="The arena from outside in the editor: the basalt rim, the colonnade, the gates, the cliffs underneath and the floating effects above." loading="lazy">
  <figcaption>The arena from outside in the editor: the basalt rim, the colonnade, the gates, the cliffs underneath and the floating effects above.</figcaption>
</figure>

To read the pack's colosseum map I didn't open it in the editor. Loading another map with `load_level` had crashed my editor before, so I loaded the map's World as an asset from editor Python and iterated its actors read-only. That gave me all 528 actors and their transforms, and the boss room reuses the colosseum's composition. All the meshes are copies in my own folders; an audit at the end found 44 packages and 0 references into the original pack.

## The plane stays, the visible floor is a grid on top

The engine plane has four vertices, so it can't undulate. I kept it as the walkable floor (same mesh, same collision) but hid it, and attached a new grid mesh to it: 100 cm, 95 x 95 quads, scaled to the same size, with no collision and no shadow. Because the grid is attached, moving the plane moves the visible floor with it. The player still stands on the hidden plane.

## A flow-map material for "thick and slow"

The floor material is opaque Default Lit. The thickness comes from three choices:

- **A two-phase flow map** for the normal. A soft Perlin normal is panned along a flow direction, two copies run half a cycle apart and cross-fade, and a low-frequency noise warps the direction so the flow doesn't look like a conveyor belt.
- **Large, slow, flat features.** `FlowScale` 0.00045 gives tiles of about 22 m, `FlowSpeed` 0.03 keeps the phase slow, and a `NormalStrength` of 0.3 flattens the normal. Lower strength reads thicker.
- **World position offset** with a constant lift of 8 cm plus a slow three-wave swell of 3 cm. The 8 cm lift puts the visible surface at the height of the fluid patches, so feet sink into it.

The normal is a custom node in the material:

```hlsl
float2 p = WP.xy * FlowScale;
float n = Texture2DSample(NoiseTex, NoiseTexSampler, WP.xy * 0.00012 + T * 0.0015).r;
float n2 = Texture2DSample(NoiseTex, NoiseTexSampler, WP.yx * 0.00031 - T * 0.001).r;
float2 dir = normalize(FlowDir.xy + 1e-4) + (float2(n, n2) - 0.5) * Warp;   // warped flow direction
float ph0 = frac(T * FlowSpeed), ph1 = frac(T * FlowSpeed + 0.5);          // two flow-map phases
float w = abs(ph0 - 0.5) * 2.0;
float2 a = Texture2DSample(NTex, NTexSampler, p - dir * ph0 * 0.35).xy * 2.0 - 1.0;
float2 b = Texture2DSample(NTex, NTexSampler, p - dir * ph1 * 0.35 + 0.5).xy * 2.0 - 1.0;
float2 c = Texture2DSample(NTex, NTexSampler, p * 0.31 + dir * T * FlowSpeed * 0.04).xy * 2.0 - 1.0;
float2 xy = (lerp(a, b, w) * 0.6 + c * 0.6) * NormalStrength;              // flattened = thick
return float3(xy, sqrt(saturate(1.0 - dot(xy, xy))));
```

### Why the first version looked like pink paint

The first floor was glossy, and at 103 m up it mirrored the pink fog and the sky capture. From the player's view the whole floor read as pink paint. Turning the fog off showed that the colour came from the reflection plus the fog.

<figure>
  <img src="/blog/pseudo-blood-river-01.jpg" alt="The rejected first try: a glossy floor mirroring the pink fog and sky, so the blood reads as pink paint." loading="lazy">
  <figcaption>The rejected first try: a glossy floor mirroring the pink fog and sky, so the blood reads as pink paint.</figcaption>
</figure>

Two values fixed most of it. Specular went down to 0.1, which kills the sky mirror, and a red emissive of 0.28 keeps the red through the fog and the colour grade. The pillars still reflect at grazing angles, which I wanted. The far floor still reads orange-pink at grazing angles; a darker skylight in the arena would help, but that's a lighting change I didn't make in this pass.

### Why it isn't Single Layer Water

I also tried the floor as a Single Layer Water material, and it matched the fluid patches better. During that test the editor hit a GPU hang (`DXGI_ERROR_DEVICE_HUNG`, with `LumenReflections` as the active breadcrumb) in the play session right after I had flipped `r.Lumen.Reflections.Allow` and `r.ReflectionMethod` at runtime. I didn't isolate the cause; the console variable flip is the likely trigger. The opaque floor is cheaper anyway, and it hasn't hung since.

## Fluid patches that follow the pawns

The interaction uses the same Niagara Fluids shallow-water setup as the [puddles on the opening map](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors): a grid simulation that reads characters as rigid-mesh colliders and renders a wake around them. Epic's [Niagara Fluids page](https://dev.epicgames.com/documentation/unreal-engine/niagara-fluids-in-unreal-engine?lang=en-US) covers the plugin and its templates.

A grid that size can't cover a 36 m floor at a useful resolution, and the grid can't scroll along with a pawn either (I couldn't edit its module stack from my tooling). So the patches are placed in the world and left there. A new actor class handles it. Every 0.1 s, on each machine:

1. If no local player is inside the arena box (plus 3 m), every patch stops.
2. Otherwise it collects the pawns on foot in the arena, local players first, then the nearest other characters, up to `MaxTrackedPawns` 3. The flying pet drone is excluded; in the first test it was counted.
3. When a pawn is more than `RecenterRadius` 230 cm from its patch centre, a new 800 x 800 cm, 80-cell patch is dropped `LeadDistance` 170 cm ahead along the pawn's velocity.
4. The old patch keeps its wake for `TrailLifetime` 2.5 s, then stops.

```mermaid
flowchart LR
  T[Tick every 0.1 s<br/>each machine] --> L{local player in arena?}
  L -->|no| S[stop every patch]
  L -->|yes| G[pawns on foot in arena<br/>local first, max 3]
  G --> R{pawn > 230 cm from<br/>its patch center?}
  R -->|yes| P[drop patch 170 cm ahead<br/>own oldest trail / free / oldest]
  P --> N[fluid patch<br/>800 cm grid, 80 cells<br/>colliders = all tracked pawns]
  R -->|no| K[keep]
  G --> X[trail patches older than 2.5 s -> stop]
```

My first slot rule took any free slot, and one running pawn ended up holding all six. Now a pawn keeps at most `PatchesPerPawn` 2 simulations (its current patch plus one trail): at the cap it reuses its own oldest trail patch, otherwise a free slot, otherwise the oldest trail patch of anyone. A current patch is never taken away.

```cpp
// A pawn keeps at most PatchesPerPawn sims (current + trail): at the cap it reuses its own oldest trail patch,
// otherwise a free slot, else the oldest trail patch of anyone. A current patch is released, never reused.
int32 Slot = Owned >= PatchesPerPawn ? OwnOldest : (Free != INDEX_NONE ? Free : AnyOldest);
...
// Ahead of the pawn along its movement, kept inside the arena so the patch does not hang over the edge
FVector Center = Pawn->GetActorLocation();
if (Velocity2D.SizeSquared() > FMath::Square(50.f)) { Center += Velocity2D.GetSafeNormal() * LeadDistance; }
...
Center.Z = GetActorLocation().Z + SurfaceOffset + Slot * 0.3f;   // slot lift: overlapping patches never z-fight
UNiagaraDIRigidMeshCollisionFunctionLibrary::SetSourceActors(Comp, CollisionParameter, Actors);
Patch.bActive ? Comp->ReinitializeSystem() : Comp->Activate(true);
```

Two details from that snippet:

- **Each slot is lifted 0.3 cm** above the previous one, so two overlapping patches never z-fight.
- **Every patch takes all tracked pawns as colliders**, so the boss's steps also disturb the player's patch. The collision query reads its source actors when the simulation initialises, so a patch keeps the set it was placed with. That's why a reused patch is reinitialised after `SetSourceActors`.

<figure>
  <img src="/blog/pseudo-blood-river-02.jpg" alt="Walking in the play session: the wake ring around the legs inside the deeper red patch (an earlier floor tuning)." loading="lazy">
  <figcaption>Walking in the play session: the wake ring around the legs inside the deeper red patch (an earlier floor tuning).</figcaption>
</figure>

None of this is replicated. Like the puddles, it's cosmetic: each machine decides from its own local player and the replicated pawn positions, and a dedicated server never ticks it. Footstep sounds in the arena come from an invisible liquid volume over the floor that marks the surface as blood, which the existing [surface footstep system](./2026-12-11-pseudo-surface-footsteps-anim-notify-physical-material) already reads.

## What the tests and the profiler showed

In a listen-server play session with one player teleported into the arena:

| Check | Result |
|---|---|
| Player on the hidden plane | z 11340 (floor + capsule), stable while walking 25 m |
| Patches while walking about 340 cm/s for 7.5 s | 7 placements, at most 2 active |
| Patches when standing | 1 active, the trail stopped after 2.5 s |
| Tracked pawns | 1 (the pet drone excluded) |

A second wading pawn wasn't tested. No enemy existed on the map at that point of the session, so the boss path (sorted second, its own patches, a collider in every patch) is the same code as the player's but unexercised here.

Frame time in a standalone `-game` run with the editor closed, at 1920 x 1080, High scalability, 8 s measured, from a camera 14 m south of the arena centre:

| Setup | Average | p95 |
|---|---|---|
| Bare plane, all new actors hidden | 9.62 ms | 11.75 ms |
| Everything, fluid off | 11.26 ms | 13.49 ms |
| Everything | 11.70 ms | 13.96 ms |

So the dressing, the floor and the effects above the arena cost 1.64 ms, and the standing player's fluid patch 0.44 ms. 11.70 ms is about 85 fps. The worst frames (49 to 66 ms) were the first second after the teleport, in every run. I also re-measured the six views along the route below the arena, since its overhead effects simulate all the time; the averages moved by -0.02 to +0.17 ms, which is run-to-run noise.

## Building the same thing

- **Split the look from the simulation.** Give the whole surface a material that sells the liquid on its own (flow map, low normal strength, small WPO), and only simulate where something touches it.
- **Match heights.** Lift the material surface with WPO to the patch height, or the patches float above or sink below the floor.
- **Watch the reflection at height.** A glossy liquid high in the sky mirrors the fog and the sky capture. Lower specular and a little emissive in the liquid's colour held the colour for me.
- **Cap patches per pawn**, not only in total, or one fast pawn takes every slot.
- **Lead along the velocity** so the pawn walks into a patch that already exists, and keep the old one alive a few seconds for the wake.
- **Set colliders before (re)initialising** a reused fluid system, because it reads its source actors at init.
- **Keep it local.** A cosmetic fluid doesn't need the server.
- If the floor ever casts shadows, remember that WPO on it will invalidate the virtual shadow map cache every frame.

## Still open

A new patch starts flat. When a running pawn leaves its patch, the old wake stays for 2.5 s and the new patch builds its own; at run speed that's a new patch about every second. In a fight with short moves it's fine, but it's visible when sprinting straight across. The patch is also a little deeper red than the opaque floor, and its round masked edge shows from some angles. Rain from the opening map still falls in the arena, which I left as it is for now. The visual checks were only at High.
