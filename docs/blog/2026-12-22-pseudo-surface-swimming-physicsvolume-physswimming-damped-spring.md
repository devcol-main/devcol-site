---
title: "Surface Swimming in UE5 Without the Water Plugin: a Water PhysicsVolume, PhysSwimming Replaced by a Critically Damped Spring to a Fixed Float Height, and Swim Clips Picked From Velocity So Remote Players Match"
description: "How I added surface swimming to a UE5 listen-server game using the Character Movement Component's own MOVE_Swimming and a PhysicsVolume with Water Volume ticked. The engine's buoyancy bobbed and sank, so PhysSwimming pulls the capsule to a fixed depth with a critically damped spring. Also: separate start and stand-up depths so shallow water doesn't flicker, climbing out with an existing mantle, blocking combat while swimming, and cross-fading montage sections chosen from velocity."
date: 2026-12-22
publishAt: 2026-12-22
workedOn: 2026-11-13
track: "Swimming"
category: "Build Logs"
sidebar: "Surface Swimming"
image: /blog/pseudo-swim-c.jpg
outline: deep
tags: [UE5, Character Movement, Swimming, Multiplayer, Animation, GAS]
---

# Surface Swimming in UE5 Without the Water Plugin: a Water PhysicsVolume, PhysSwimming Replaced by a Critically Damped Spring to a Fixed Float Height, and Swim Clips Picked From Velocity So Remote Players Match

This is how I added swimming to PSEUDO: the player swims on the surface, can't fight in the water, and gets out over a ledge or up a ramp, on the host and on a client. If you want the same thing, you probably don't need the Water plugin. A plain `PhysicsVolume` with **Water Volume** ticked is enough, because the Character Movement Component already switches to `MOVE_Swimming` inside one, and does it inside the predicted move. What I replaced was the engine's buoyancy: in `PhysSwimming` the capsule is pulled to a fixed depth under the surface by a critically damped spring, so the head height is a setting instead of a result. In the tests the head stayed 10.8-22.0 cm above the surface on both machines, with 0 frames under water.

<figure>
  <img src="/blog/pseudo-swim-c.jpg" alt="The character swimming forward in a test pool, head above a translucent blue surface, body under it." loading="lazy">
  <figcaption>The host swimming forward, frozen: head above the translucent surface, body under it.</figcaption>
</figure>

## Why the engine's mode, and why not its physics

Any `PhysicsVolume` with `bWaterVolume` counts as water, and its top is the surface. When the capsule's centre enters it, `PhysicsVolumeChanged` switches the character to swimming. That call happens inside the move, so it is predicted on the owning client, replayed on corrections, and the mode replicates to everyone else. I didn't have to build any of the networking described in [networked movement in the Character Movement Component](https://dev.epicgames.com/documentation/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine) for this.

The default `PhysSwimming` was the problem. Its buoyancy depends on how deep the capsule is, so a character sinks or bobs depending on the setup, and a jump into the water could bounce back out. I wanted the head at the same height every time, because the swim clips were set up for one float height.

The replacement is a spring on the vertical velocity toward a target height (the surface minus `SwimFloatDepth`, 52 cm for the capsule centre):

```cpp
const float W = Settings->SwimFloatStiffness;
const float Error = SurfaceZ - Settings->SwimFloatDepth - static_cast<float>(UpdatedComponent->GetComponentLocation().Z);
const float VelZ = static_cast<float>(Velocity.Z) + (W * W * Error - 2.f * W * static_cast<float>(Velocity.Z)) * DeltaTime;
```

With the damping term at exactly 2W the spring is critically damped: it settles at the target as fast as it can without overshooting. A dive in comes back up to the float height and stops there. There is no diving: the clips are surface clips, so the vertical position is always pulled to that height.

## Getting in and out without flickering

Shallow water needs two thresholds. A walker keeps walking until the water at its feet is deeper than `SwimStartDepth` (135 cm). A swimmer over a walkable floor stands up once the water there is at most `SwimStandDepth` (120 cm). The 15 cm between them stops a character on a ramp from switching back and forth every frame. Walking down the test ramp, the character stands up in 119 cm of water and walks out.

Two more engine behaviours needed a rule:

- The engine starts swimming after every landing inside a water volume. A landing in shallow water now stands instead.
- A climbing move that passes through water (a mantle, a ladder) keeps its own movement mode. Only walking and falling characters may start swimming:

```cpp
if (NewVolume && NewVolume->bWaterVolume && !IsSwimming())
{
    const bool bCanStart = MovementMode == MOVE_Walking || MovementMode == MOVE_NavWalking || MovementMode == MOVE_Falling;
    if (!bCanStart || (IsMovingOnGround() && GetWaterDepthAtFeet() <= GetDefault<UPseudoTraversalSettings>()->SwimStartDepth))
    {
        return;   // a mantle / held move passes through, a walker in shallow water keeps walking
    }
}
Super::PhysicsVolumeChanged(NewVolume);
```

The same engine path catches characters that were never meant to swim. A flying pet drone using the stock movement component turned into a cork at the surface, which is in [a flying ACharacter bobs at the water surface](./2026-11-23-pseudo-flying-character-bcanswim-water-bob).

```mermaid
stateDiagram-v2
  [*] --> Walking
  Walking --> Swimming: water at the feet > SwimStartDepth (end of PhysWalking)
  Falling --> Swimming: center enters deep water (engine PhysicsVolumeChanged)
  Falling --> Walking: lands in shallow water (SetPostLandedPhysics)
  Swimming --> Walking: floor under the capsule, water <= SwimStandDepth
  Swimming --> Falling: Jump / center leaves the water
  Swimming --> Mantle: Jump with an edge in reach (Mantle.High)
  Mantle --> Walking
```

Climbing out over a pool edge reuses a move I already had. The 2 m [mantle](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check) from an air grab starts with the hands on the edge and the root 160 cm below it, which is exactly where a swimmer's feet are under a deck 20 cm above the water. So jumping in the water with an edge in reach runs that mantle and nothing else. With no edge in reach, jump is a normal jump that clears the surface for about 0.9 s.

## No fighting in the water

While swimming, the owning client and the server each add a loose `State.Swimming` gameplay tag, each from its own movement mode (the tag isn't replicated). The tag blocks and cancels the melee, ranged, dash, guard, sprint, weapon swap, ladder, ledge and interact abilities, and the server stows the weapon at once. The mantle stays allowed, because it is the way out. The inputs are refused with a log line before they reach an ability, so the stowed-weapon "press attack to draw" path can't fire either. After climbing out, an attack press draws the sword again as usual.

## Picking the clip from velocity

The body faces the camera while swimming, so WASD maps onto the four clips: W forward, A and D side strokes. There is no backstroke clip, so S treads water while drifting back at half speed.

The clip is chosen from the velocity, not the input. Other players' copies have no input, only a replicated velocity, so this way every machine picks the same clip. Under 40 cm/s is idle; within 55 degrees of the facing is forward; 55-125 degrees is left or right; beyond that is idle. A 10 degree and 10 cm/s margin keeps it from flickering at the borders.

All four clips are sections of one looping montage. Changing section plays a new instance of the same montage at the new section, and the old instance blends out while the new one blends in over 0.25 s. That gave me a cross-fade without touching the AnimGraph:

```cpp
// A new instance of the same montage: the running one blends out over the montage's blend-in while this one blends in
if (Montage_Play(Montage, 1.f, EMontagePlayReturnType::MontageLength, Montage->GetAnimCompositeSection(Index).GetTime()) > 0.f)
{
    Montage_SetNextSection(Wanted, Wanted, Montage);
}
```

The clips were shifted vertically (−17.6 cm for idle, about +10 to +11 cm for the strokes) so each one's average head height sits at the same point above the root for the 52 cm float depth. If the float depth changes, the clips have to be shifted again.

## What the test runs showed

Five swim cases per machine on a listen server with one client, followed by the 100-case parkour regression:

| Case | Result |
|---|---|
| Walk off the deck with the sword drawn, press attack, dash, guard | swims; head 10.9-16.4 cm over the surface; 3 `blocked` log lines per machine; server weapon stowed; forward clip |
| A, D, S, still | left, right and idle clips on both machines; head 10.8-22.0 cm over |
| Climb out at the edge | the 2 m mantle (ledge 160.0 cm above the feet), walking on the deck, attack draws the sword |
| Walk up the ramp | stands up in 119 cm of water, walks out |
| Jump in open water | 0.9 s out of the water, back to swimming |
| Regression | all parkour checks pass; 0 server rejections in the whole run |

Server and client ended within 0.1 cm of each other in every swim case.

## Adding swimming to your own character

- Use a `PhysicsVolume` with Water Volume ticked for each body of water. You get the mode switch, prediction and replication for free.
- If the engine's buoyancy doesn't give you a stable head height, override `PhysSwimming` and drive the vertical velocity with a critically damped spring to a fixed depth.
- Use two depths, a deeper one to start swimming and a shallower one to stand up, so ramps and pool edges don't flicker.
- Decide which movement modes may enter swimming in `PhysicsVolumeChanged`, so custom climbing modes pass through water untouched.
- Pick swim animations from velocity, not input, if remote players should match.

## Still open

- No backstroke or turn-around on S.
- The 2 m mantle ends its ability about 53 cm short of its end point (the same on land), so a swimmer who climbs out stands right at the pool edge.
- No splashes, ripples, wet look, underwater fog or swim sounds yet.
- The capsule stays upright while the body lies forward in the strokes, so a thin wall under the water can stop the legs before the clip shows it.
- A hit reaction while swimming wasn't tested; there were no enemies in the test pool.
