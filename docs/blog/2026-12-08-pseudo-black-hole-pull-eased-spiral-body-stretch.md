---
title: "A Black Hole Pull That Reads as Suction in UE5 Multiplayer: an Eased Spiral on the Server, a Body Stretch on Every Machine, and Custom Primitive Data Driving World Position Offset"
description: "How I made enemies caught by a black hole grenade look sucked in, in a UE5 listen-server game: the server drags each enemy on an eased spiral with SetActorLocation sweeps, every machine stretches and turns the mesh toward the hole on its own, the bend is written through CacheInitialMeshOffset so client movement smoothing does not erase it, and a material function reads the hole position from custom primitive data for a World Position Offset stretch. Also: swapping a Cascade effect in as a data-driven look."
date: 2026-12-08
publishAt: 2026-12-08
track: "Grenade black hole"
category: "Build Logs"
sidebar: "Black Hole Suction"
image: /blog/pseudo-black-hole-c.jpg
outline: deep
tags: [UE5, Multiplayer, VFX, Materials, Character Movement]
---

# A Black Hole Pull That Reads as Suction in UE5 Multiplayer: an Eased Spiral on the Server, a Body Stretch on Every Machine, and Custom Primitive Data Driving World Position Offset

The Gravity grenade in PSEUDO opens a black hole that pulls enemies in. It worked, but caught enemies floated up and flew to the center in a straight line at an even speed, which looked like a tractor beam, not suction. Here is the pass that fixed the feel. If you want a pull effect in a UE5 multiplayer game, the short version is: keep the motion on the server and make it ease in and spiral, then bend the body as a pure cosmetic on every machine, and write that bend into the character's *base* mesh offset, because the movement component's client smoothing rewrites the mesh offset every frame.

<figure>
  <img src="/blog/pseudo-black-hole-c.jpg" alt="The black hole look taken from the Gideon ultimate, open above the area ring with two players in front of it." loading="lazy">
  <figcaption>The shipped look, 1.5 s after the hole opens: a vortex and portal taken from a Paragon hero's ultimate.</figcaption>
</figure>

The grenade itself, the server-spawned projectile and the first version of the pull are in the [grenade build log](./2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst). Here I only cover what changed.

## Trying a new look without touching the old one

Before the motion work, I wanted a stronger visual for the hole. Epic's free Paragon assets include Gideon, a hero whose ultimate is a vortex with a portal and a rune circle on the floor. I copied three of its effects (the looping vortex, the rune circle cast and a short closing version) into the project's own folder with everything they reference, so nothing points back into the pack. Three other effects in the same folder (a tether beam, eye glows, a hand swirl) had no place on a grenade and stayed behind.

The grenade already had a look switch from an earlier comparison: an enum plus a struct of effect assets per look, picked in the data asset, with a console variable to override it while testing. The Gideon version became a third value of that enum, added after the existing two so saved values kept their meaning. The projectile code now asks the data for "the assets of this look" and spawns whatever it gets, so a look is a data entry, not a code branch.

<figure>
  <img src="/blog/pseudo-black-hole-01.jpg" alt="The earlier black hole look: a bright orange ring with a black center floating high above the arena." loading="lazy">
  <figcaption>The look it was compared against: a lensed ring floating high above the area, with the area ring on the ground.</figcaption>
</figure>

Two decisions in that step:

- **I kept the effects in Cascade.** The source systems are Cascade, and converting them needs a converter plugin. The project already plays other Cascade effects from the same packs, and the spawn helper takes both Cascade and Niagara, so a conversion was only worth doing if the look was kept.
- **Two scale fields instead of one.** At scale 1 the portal was about 250 cm wide against an 800 cm area, while the rune circle was about three times the area. A Cascade system has no `Radius` parameter to read, so the hole and the ground effect each got a "scale per cm of radius" (0.005 and 0.001, which is 2.0 and 0.4 at the base radius of 400). The look grows with the radius upgrades without any extra code.

The first copy was 118 MB, mostly because of two 4096 textures and some material layers pulled in through a shared function. When I chose to ship this look, six textures went down to 2048 source size and the folder dropped to 86 MB.

## Why the old pull looked like a tractor beam

The first pull gave each enemy a speed so that everyone arrived by a set share of the pull time. That solved the arrival problem but not the look: an even speed in a straight line has no acceleration, and there is nothing that says "this is being swallowed".

I split the fix in two parts that run in different places:

| Part | Runs on | What it does |
|---|---|---|
| Motion | Server only | Ease-in drag, spiral around the hole's vertical axis, orbit after arrival |
| Body bend | Every machine | Mesh stretched along the pull, thinned, turned head first, spinning; plus a vertex stretch in the material |
| Trail | Every machine | A small attached effect on each caught enemy |

The server already owned the drag, so the motion stayed there. Clients decide "this enemy is caught" with the same area check the server uses and only change visuals, so the bend needed no new replication.

## The eased spiral on the server

Each caught enemy now stores its catch time, its arrive time and its start offset from the hole. Every tick the server computes where it should be:

```cpp
const float Alpha = FMath::Clamp(Elapsed / Pulled->ArriveTime, 0.f, 1.f);
const float Eased = FMath::Pow(Alpha, Data->PullEaseExponent);
const float EndScale = StartDistance > Data->PullStopDistance ? Data->PullStopDistance / StartDistance : 1.f;
const float Turn = Data->PullSpiralTurns * 360.f * Eased + Data->PullOrbitSpeed * FMath::Max(Elapsed - Pulled->ArriveTime, 0.f);
const FVector Offset = (Pulled->StartOffset * FMath::Lerp(1.f, EndScale, Eased)).RotateAngleAxis(Turn, FVector::UpVector);
Enemy->SetActorLocation(Center + Offset, true);   // sweep: a wall stops the drag
```

`Alpha` raised to a power is the whole ease-in: with an exponent of 1 the speed is even, above 1 the enemy starts slow and ends fast. The same eased value drives the spiral angle, so the turning speeds up as the enemy gets closer, and after arrival a constant orbit speed keeps it circling. Because the position is computed from the start offset every tick instead of being stepped from the last position, there is no drift, and the sweep still lets a wall stop the drag. I also raised the arrival share from 0.3 to 0.55 of the pull time so the slow start has room to be seen.

Actor location replicates as before. In the test, three melee minions about 200 cm from the hole were at 202, 191, 120 and 90 cm at 0, 0.18, 0.34 and 0.51 s, orbited at about 240 degrees per second after arrival, and the client's positions were within 0 to 4 cm of the server's.

## Bending the body without fighting movement smoothing

The bend is computed on every machine from how close the enemy is to the hole (0 to 1): the mesh is turned so its up axis points at the hole, scaled thinner on X and Y and longer on Z, and spun around its own axis.

```cpp
const FQuat Align = FQuat::Slerp(FQuat::Identity, FQuat::FindBetweenNormals(FVector::UpVector, ToHole), Data->PulledAlign * Strength);
Bend = FQuat(Align.GetUpVector(), FMath::DegreesToRadians(Look->Spin)) * Align;
Stretched.SetScale3D(Stretched.GetScale3D() * FVector(Thin, Thin, 1.f + Data->PulledStretch * Strength));
const FTransform Bent = Stretched * FTransform(Bend);          // turned around the capsule center
Enemy->CacheInitialMeshOffset(Bent.GetLocation(), Bent.Rotator());  // client smoothing adds its offset on top
Body->SetRelativeTransform(Bent);
```

The line that matters is `CacheInitialMeshOffset`. On a client, an enemy is a simulated proxy, and its character movement component smooths network corrections by moving the mesh relative to the capsule. It does that every tick, starting from a cached "base" mesh offset. If I only set the mesh transform, one of two things happens: the smoothing overwrites my bend on the next tick, or my bend overwrites the smoothing and the enemy jitters. Writing the bent transform as the new base lets the smoothing add its offset on top of it.

Two more things were needed for that to work:

- **Tick order.** The grenade is set as a tick prerequisite of each caught enemy's movement component, so the base is updated before the smoothing reads it.
- **The real base.** Enemies apply a mesh offset from their data asset. The cached base used to be taken before that, so the restore point would have been wrong. I moved the cache call after the data offset is applied.

On release, every machine puts back the base offset, the transform, the bounds and the custom primitive data, and turns the trail off. Released enemies snap back at once; the hole closes in one beat, so I did not add a spring-back. One more trap here: if a hitstop was running at the moment of release, it would restore the mesh to the bent position it had saved when it started. Ending the hitstop first fixed it.

<figure>
  <img src="/blog/pseudo-black-hole-02.jpg" alt="Host view one second into the pull: enemies stretched and turned toward the hole inside the vortex, with the area rings on the ground." loading="lazy">
  <figcaption>One second into the pull on the host: the caught enemies are thinned, stretched and turned head first into the vortex.</figcaption>
</figure>

In the test the mesh scale went from 1.0 to 0.65 on X/Y and 1.80 on Z, identical on host and client. Survivors came back to exactly their pre-throw relative location, rotation and scale (0.00 cm, 0.00 degrees, scale 1) and walked again. Enemies killed during the pull got their scale back at once and went to ragdoll after their death montage as usual.

## A vertex stretch from custom primitive data

Scaling a mesh stretches it evenly. Suction should pull the near side first. That part lives in a material function added to the World Position Offset of the enemy master materials:

```
Offset = (Hole - P) * Strength * saturate(1 - dist / GravRange)
```

`P` is the vertex position, `GravRange` is a material parameter (400 cm by default), and the hole position and strength come from custom primitive data slots 4 to 7. The material has scalar parameters with "use custom primitive data" turned on; the code writes them per mesh with `SetCustomPrimitiveDataVector3` and `SetCustomPrimitiveDataFloat`, so no dynamic material instances are created and every enemy sharing a material can be pulled toward a different point.

```cpp
Body->SetCustomPrimitiveDataVector3(Data->PulledStretchDataIndex, Hole);
Body->SetCustomPrimitiveDataFloat(Data->PulledStretchDataIndex + 3, Data->PulledVertexStretch * Strength);
```

The function went into the master materials I own, added to whatever WPO they already had. The boss is immune to the pull, so its material was skipped, and the training dummy uses an engine mannequin material I do not edit; it still gets the code bend. I split it this way on purpose: the code bend works on any new enemy with no material work, and the WPO adds the "near parts first" shape where a master has it.

I could not read custom primitive data back from editor scripting to test it in play, so I checked the material on its own: a frozen minion with the hole set 100 cm beside it, strength 0 and then 1.

<figure>
  <img src="/blog/pseudo-black-hole-03.jpg" alt="A white armored minion with two curved blades standing normally in the test arena." loading="lazy">
  <figcaption>Vertex stretch off: the minion as it is drawn normally.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-black-hole-04.jpg" alt="The same minion with its body and blades drawn into streaks toward a point beside it." loading="lazy">
  <figcaption>Strength 1 with the hole 100 cm to the side: body and blades are drawn into streaks toward the point.</figcaption>
</figure>

The WPO also survived the material's chain of functions and layer blends, which was the part I was least sure of. One open case: one of those functions blends toward a second set of attributes that has no WPO during an emissive transition, so the stretch would be weaker while that effect runs. I have not seen it in play.

## Sound and the trail

The Gideon pack only has voice lines, so the suction sound came from a wind pack: a wind-on one-shot when the hole opens, a wind loop on an attached audio component during the pull, and a wind-off one-shot when it closes. A small attached particle effect on each caught enemy adds a trail. Both were checked on host and client, and both are data fields, so they can be swapped or cleared without code.

## Still open

- The Gideon hole is large. At the shipped vertex stretch value, the material stretch is hard to tell apart from the scale bend at normal play distance; that needs a look in play, not a screenshot.
- The bend amounts, the trail and the sound picks are taste calls I have not settled.

## Building a pull like this in your own project

1. Keep the motion on the server and compute the position from the start offset every tick: `offset * lerp(1, stop, alpha^n)`, rotated by an angle that also uses the eased alpha. One exponent gives you the ease-in, and the spiral speeds up with it.
2. Keep the sweep on `SetActorLocation` so walls still stop the drag.
3. Do the body bend on every machine from replicated position alone. Do not replicate it.
4. On a `ACharacter`, write cosmetic mesh offsets through `CacheInitialMeshOffset`, and make the effect tick before the movement component, or client smoothing will erase or fight it. Cache the base after any offset your data applies.
5. For a per-instance target point in a shared material, use custom primitive data instead of dynamic material instances.
6. Restore everything on release, and end any effect (like a hitstop) that saved the mesh transform while it was bent.
