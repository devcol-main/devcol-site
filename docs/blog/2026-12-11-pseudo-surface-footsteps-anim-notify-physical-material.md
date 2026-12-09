---
title: "Surface Footsteps in UE5 Multiplayer Without Replication: Anim Notifies, a Line Trace for the Physical Material, Surface Names Instead of EPhysicalSurface, and Blood Decals That Carry No Physical Material"
description: "How I built per-surface footstep sounds and effects that play for every character on every machine with no networking: a notify on the locomotion clips forwards to a world subsystem that dedupes blended clips, traces the ground, checks liquid actors first because decals and fluid sims have no physical material, then picks a walk or run row from one data asset."
date: 2026-12-11
publishAt: 2026-12-11
workedOn: 2026-11-12
track: "Footsteps"
category: "Build Logs"
sidebar: "Surface Footsteps"
image: /blog/pseudo-footsteps-c.jpg
outline: deep
tags: [UE5, Audio, Animation, Niagara, Multiplayer]
---

# Surface Footsteps in UE5 Multiplayer Without Replication: Anim Notifies, a Line Trace for the Physical Material, Surface Names Instead of EPhysicalSurface, and Blood Decals That Carry No Physical Material

This post is about footsteps that sound and look different on dirt, stone, rock and blood, for the local player and for every other player's pawn, with no networking code at all. The short version: put a notify on the locomotion clips at the foot plants. Have it call a world subsystem that ignores duplicate steps from blended clips and traces down for the physical material. The subsystem checks liquid actors first, because decals and fluid simulations carry no physical material. Then it plays the walk or run row of one data asset. Animation already runs on every machine, so the steps do too.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-footsteps-c.jpg" alt="Each step traces the ground for its physical material, but blood decals have none, so liquid actors are checked first." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-footsteps-c-dark.jpg" alt="Each step traces the ground for its physical material, but blood decals have none, so liquid actors are checked first." loading="lazy">
</figure>

## Why the steps come from animation

PSEUDO is a listen-server co-op game. If footsteps were driven by movement events on the server, they would need replicating. Anim notifies avoid that. Each machine animates every character it can see, so each machine fires the notifies of the other players' pawns by itself. A footstep is local and cosmetic, so there is nothing to agree on.

I put the notify on our 12 locomotion clips: stowed walk and jog, pistol and sword jog forward, back, left and right, and the sprint. I did not place them by eye. A script reads each clip and marks the frame where each foot comes within 3 cm of its lowest height relative to the root, and drops bounces shorter than 0.3 s. A few short jog-start clips live in a read-only asset pack and stay silent.

Here is the flow from notify to sound:

```mermaid
flowchart LR
  N[Footstep notify<br/>on 12 locomotion clips] --> S[Footstep subsystem]
  S -->|on ground, speed >= 40,<br/>same foot >= 0.2 s| T[line trace under the foot bone<br/>Visibility, returns physical material]
  T --> L{liquid actor at the foot?<br/>liquid volume / fluid puddle / blood floor}
  L -->|yes| B[Blood or Water]
  L -->|no| P[physical material surface type -> name]
  B --> R[data asset row<br/>Default row if missing]
  P --> R
  R -->|speed >= 380 = Run, else Walk| O[sound at the foot<br/>+ Niagara effect]
```

## The notify only forwards

The notify itself does nothing but pass the character, the foot bone and the data asset to a world subsystem. The subsystem holds the rules:

- **Dedupe.** In a blend space two clips play at once, and both have notifies. The subsystem plays the same foot of one character at most every 0.2 s.
- **Gates.** The character must be on the ground and moving at 40 cm/s or more.
- **Gait by speed.** 380 cm/s or more is a run, anything slower is a walk. A walk is 300 cm/s at partial stick tilt, and a full run is 500 cm/s armed or 750 stowed.
- **Counters** for tests, and a console variable that logs every step with the surface, its source and the sound.

Animation preview windows in the editor have no world subsystem of this kind, so previewing a clip stays silent.

## Surface names instead of EPhysicalSurface

The usual way to tag ground is with [physical materials](https://dev.epicgames.com/documentation/en-us/unreal-engine/physical-materials-user-guide-for-unreal-engine), each with a surface type, and a line trace with `bReturnPhysicalMaterial` set. I added 8 surface types in Project Settings > Physics ([Add a Surface Type](https://dev.epicgames.com/documentation/en-us/unreal-engine/add-a-surface-type-in-unreal-engine)): Dirt, Rock, Metal, Wood, Blood, Water, Mud and Concrete, with one physical material asset for each.

For the data asset rows, my first idea was an `EPhysicalSurface` or `UPhysicalMaterial` property. But that needs the `PhysicsCore` module added to the game module's build file, and I did not want to change module dependencies for this. So the rows name the surface as text, with a dropdown filled from the project's surface names through `GetOptions`. The code maps the hit's surface type to that name. A row called "Default" covers any surface without its own row.

Each row has a walk set and a run set: sounds, volume, pitch range, a Niagara effect and an effect scale. A new map only needs physical materials on its ground. It does not need any footstep setup of its own.

## Tagging ground you cannot edit

The opening level's ground, rocks and trees use materials from an asset pack I treat as read-only. I could not put physical materials on those materials. The overrides live in the map instead:

- `Phys Material Override` on the body instance of 511 static mesh components and 8 foliage components, chosen by a script from the mesh name (369 Concrete, 142 Rock, plus a few Wood);
- the landscape's `Default Phys Material` set to Dirt. This landscape has no paint layers, so one surface covers all of it.

## Liquids first, because decals have no physical material

Blood pools in this level are [deferred decals](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace), and some puddles are [Niagara Fluids simulations](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors). Neither has collision or a physical material. The trace goes straight through to the landscape and reports Dirt.

So the subsystem asks the liquid actors before it reads the physical material:

1. a liquid volume box (water or blood),
2. a fluid puddle's decal box, which now has a `Liquid` setting that defaults to Blood,
3. the blood floor actor, which keeps a list of puddle circles.

```cpp
// Liquids first (decals and fluid sims carry no physical material), then the physical material that was hit
FName Surface;
FString Source;
if (!FindLiquidSurface(Foot, Hit.ImpactPoint, Data, Surface, Source))
{
	const UPhysicalMaterial* PhysMat = Hit.PhysMaterial.Get();
	Surface = FName(GetSurfaceName(PhysMat ? PhysMat->SurfaceType.GetValue() : SurfaceType_Default));
	Source = PhysMat ? PhysMat->GetName() : TEXT("no physical material");
}
const FPseudoFootstepSurface* Row = Data.FindSurface(Surface);   // "Default" row if the surface has none
const EPseudoFootstepGait Gait = Speed >= Data.RunSpeed ? EPseudoFootstepGait::Run : EPseudoFootstepGait::Walk;
```

The liquid actors are found with `TActorIterator` on each step. That is about three steps per second per character, which is cheap enough.

### Pools that were not on the list

Testing turned up a gap. 112 of the 232 large pool decals sat outside the blood floor's 199 circles. They came from later dressing passes that added bigger pools, and the circle list had not followed.

Instead of keeping two lists in sync, the blood floor now builds circles from the decals at `BeginPlay`. Every decal that faces down and uses one of the listed pool materials adds a circle. Its radius is the smaller half-size of the decal footprint times 0.75, because the decal's rim fades out:

```cpp
for (TActorIterator<ADecalActor> It(GetWorld()); It; ++It)
{
	const UDecalComponent* Decal = It->GetDecal();
	if (!Decal || !PuddleDecalMaterials.Contains(Decal->GetDecalMaterial()) || Decal->GetForwardVector().Z > -0.7f)
	{
		continue;
	}
	const FVector Scale = Decal->GetComponentTransform().GetScale3D().GetAbs();
	const float HalfSize = FMath::Min(Decal->DecalSize.Y * Scale.Y, Decal->DecalSize.Z * Scale.Z);
	FPseudoBloodPuddle& Puddle = Puddles.AddDefaulted_GetRef();
	Puddle.Center = FVector2D(Decal->GetComponentLocation());
	Puddle.Radius = HalfSize * DecalRadiusScale;
}
```

That added 232 circles, 431 in total, and moving a pool in the editor no longer needs any follow-up. Splatter, dried and smear decals use other materials, so they stay dry.

One more overlap: the blood floor already played a splash when a character moved a certain distance through a pool. With footsteps on, a running player got both. Now a character that has just stepped takes over the splashes for 0.6 s, and the distance splash is skipped. Characters without footstep notifies, such as enemies and the background fighters, keep the distance splashes. Landing splashes stay for everyone.

## Sounds and effects

There were no footstep sounds in our packs. The Game Animation Sample from Epic has real concrete footsteps, so I started from those. A small Python script built 6 walk and 6 run variations per surface by layering on top: darker with crunch grains for dirt, lower with a stone click and gravel for rock, a plate ring for metal, a board knock for wood, squelch and drips for mud and blood, and a hiss with bright drips for water. That came to 96 waves and 3.1 MB. Other players' steps play at 0.8 volume, with a 2 m inner radius and 25 m falloff, so your own steps stay on top.

For the effects I copied the Niagara example footstep systems into our own folders: dust and a footprint decal for dirt, mud and wood, and gravel with a puff for rock and concrete. Blood uses our existing foot splash. Metal and water have no effect yet.

## What the tests showed

In a one-player session, walking (300 cm/s) and running (750 cm/s) over each surface in the level played the matching row every time. Dirt came from the landscape, Concrete and Rock from the mesh overrides, and Blood from both the pool circles and the fluid puddles. The step log showed as many sounds and effects as steps. Running off a rock onto stone showed 2 Rock steps and then 5 Concrete. Running through a pool gave 7 Blood steps and 1 Dirt step at the edge.

In a listen-server test with one client, both pawns ran for 4 s. Each machine played 24 steps, 12 for its own pawn and 12 for the other one, with sounds and effects equal to steps on both.

Frame time on the measured route views at 1080p High did not move beyond noise (the start view read 16.12 ms, against 16.20 before). A walk with real running and 53 steps averaged 16.04 ms. Those perf runs had sound off, so audio voice cost is not in them.

Not covered yet:

- The dust and gravel are faint brown puffs. Under the opening level's red grade they barely show, even after one increase in scale.
- A few steps drop when the character reverses direction. Straight runs step every 0.28 to 0.35 s. If a gap is audible, the minimum interval or the blend-space notify mode is the place to look.
- Metal, water and mud have rows and sounds, but no such surface in this level.
- Enemies use read-only pack clips and have no footsteps. Adding them would mean the same notify on copied clips and the same data asset.
- The sounds are all built from one real concrete set. Real per-surface recordings would sound better, and swapping them is a data asset change.

## A footstep setup you can copy

1. Put a footstep notify on each locomotion clip at the foot plants (find the frames from the foot height relative to the root, not by eye). Remote pawns then step on every machine with no replication.
2. Keep the notify thin and do the work in a world subsystem: dedupe the same foot per character (blend spaces fire both clips' notifies), gate on ground and speed, pick walk or run by speed.
3. Trace down from the foot with `bReturnPhysicalMaterial` and map the surface type to a row in one data asset, with a Default row.
4. If adding `PhysicsCore` to your module is a problem, store the surface as a name and fill the dropdown with `GetOptions`.
5. Put physical materials on map components (`Phys Material Override`, the landscape's `Default Phys Material`) when you cannot edit the source materials.
6. Check liquid actors before the physical material. Decals and fluid simulations have none, so the trace hits whatever is under them.
7. Build "wet" areas from the decals that draw them at `BeginPlay`, so moving a decal does not leave a stale list behind.
