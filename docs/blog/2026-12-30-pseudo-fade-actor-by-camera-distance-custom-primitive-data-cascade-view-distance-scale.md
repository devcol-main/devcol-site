---
title: "Fading an Actor Out by Camera Distance in UE5 at Every View Distance Setting: Why Cull Distance Was Not Enough, Light Max Draw Distance, and a Custom Primitive Data Fade for Cascade Effects"
description: "A portal in a UE5 level was visible from anywhere on the route because its translucent materials skip fog. I hid it beyond 50 m with a fade over the last 10 m. Primitive cull distances are scaled by r.ViewDistanceScale (the View Distance quality), so I used my own distance check with SetHiddenInGame, the light's own MaxDrawDistance fade, and a per-pixel camera distance fade in the materials, fed through custom primitive data so shared materials stay unchanged. Includes the opacity clamp that a plain multiply needed."
date: 2026-12-30
publishAt: 2026-12-30
workedOn: 2026-11-19
track: "Portal distance fade"
category: "Build Logs"
sidebar: "Distance Fade for a Portal"
image: /blog/pseudo-portal-fade-c.jpg
outline: deep
tags: [UE5, Rendering, Materials, VFX, Cascade, C++]
---

# Fading an Actor Out by Camera Distance in UE5 at Every View Distance Setting: Why Cull Distance Was Not Enough, Light Max Draw Distance, and a Custom Primitive Data Fade for Cascade Effects

If an effect should appear only when the player is close, the engine's cull distance looks like the obvious setting. It has a catch: primitive cull distances are multiplied by the View Distance quality, so the cutoff moves when a player changes graphics settings. To get the same distance at every quality, I check the camera distance myself, hide the components with `SetHiddenInGame`, let lights use their own fade, and fade the materials per pixel. Materials that other effects share get the fade values through custom primitive data, so only this actor's components fade. The example is the one-way portal in the first map of PSEUDO, my UE5 action game.

<figure>
  <img src="/blog/pseudo-portal-fade-c.jpg" alt="The one-way portal at about 6 m in the foggy first map: a black disc with a purple rim." loading="lazy">
  <figcaption>The one-way portal at about 6 m in the foggy first map: a black disc with a purple rim.</figcaption>
</figure>

## A portal you could see from the whole route

The portal (its teleport and camera fade are in [the portal build log](./2026-12-08-pseudo-one-way-portal-teleport-camera-fade)) is built from several parts: Cascade particle effects for the ring, runes and dark disc, a halo billboard, a preview disc, and a point light. The map is thick with fog, but the portal's translucent materials skip fog so it reads well up close, and the halo was meant as a far marker. No component had a draw distance. Together that made it visible from anywhere on the route.

The goal: nothing on screen beyond a set distance, a fade over the last stretch so it does not pop, and both numbers editable on the actor. The first version used 60 m with a 10 m fade; the final one uses 50 m (full at 40 m or closer).

## Why cull distances did not fit

Primitive components have a maximum draw distance, but it is scaled by `r.ViewDistanceScale`, which the View Distance quality setting changes. At High that scale is 0.8, so a 60 m cutoff would have become 48 m, and a different value at each quality. The engine's [scalability reference](https://dev.epicgames.com/documentation/en-us/unreal-engine/scalability-reference-for-unreal-engine) describes `r.ViewDistanceScale` as a global multiplier.

Lights are different. A light's `MaxDrawDistance` is not scaled by the view distance (only by `r.LightMaxDrawDistanceScale`), and it comes with `MaxDistanceFadeRange`, the engine's own fade. So the light uses the engine path and the rest uses my own.

## A distance check on a timer

The portal actor runs a 0.1 s timer that measures from the local camera to the portal's centre. Beyond the visible distance it calls `SetHiddenInGame(true)` on the effects, halo, preview disc and light; inside, it shows them again. The log notes each switch.

I used `SetHiddenInGame` rather than `SetVisibility` because the portal's look logic already toggles visibility on some of the same components (for example to hide the core in one look). Two systems writing the same flag would fight; with two separate flags they never do.

This runs on each machine for its own camera, with no replication. Each player sees the portal at their own distance, and a dedicated server skips the timer.

## Fading in the material, per pixel

Hiding alone pops. The fade happens in the materials, from the camera position to the actor position:

```
Fade = 1 - saturate((distance(CameraPositionWS, ActorPositionWS) - FarStart) * InvFarRange)
```

In the first version only the halo faded this way, through a material instance with its own `FarStart` and `FarRange`. The Cascade effects had no fade and switched off at 60 m, after the halo and light were gone. In the fog they were only a few dozen pixels by then, but you could still catch the switch.

### Feeding the fade through custom primitive data

The final version fades the Cascade effects too, and that needed a different way to pass the numbers. Cascade has no component-level opacity, and a per-emitter material override replaces every section of a mesh emitter. Several of the portal's materials are also shared with other effects in the project, and those must not fade.

[Custom primitive data](https://dev.epicgames.com/documentation/unreal-engine/storing-custom-data-in-unreal-engine-materials-per-primitive?lang=en-US) solves both: floats stored on a primitive component that its materials read, without a material instance. Slot 0 holds `PortalFarStart` and slot 1 `PortalInvFarRange`. The portal sets them on its effect and preview components at `BeginPlay`:

```cpp
const float FarStart = bLimited ? VisibleDistance - FadeRange : 0.f;
const float InvFarRange = bLimited ? 1.f / FMath::Max(FadeRange, 1.f) : 0.f;
Primitive->SetCustomPrimitiveDataFloat(EffectFarStartIndex, FarStart);
Primitive->SetCustomPrimitiveDataFloat(EffectInvFarRangeIndex, InvFarRange);
```

Unset custom data reads as 0. With an inverse range of 0 the fade is always 1, so every other user of those shared materials, and the editor viewport, look exactly as before. Storing the inverse range instead of the range is what makes 0 mean "no fade" instead of a divide by zero. I added the fade nodes to eight materials. I used the same custom-data trick earlier for objects fading in front of the camera ([that build log](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data)).

### A plain multiply was not enough

For additive materials the fade multiplies emissive. For translucent ones my first try multiplied opacity, and at 45 m, halfway through the fade, the core disc was still fully black (measured pixel 8, 4, 2). Its opacity was above 1, so half of it was still above 1. The fix clamps first:

- translucent: `Opacity = min(Opacity x Fade, Fade)`, which equals `saturate(Opacity) x Fade`
- refraction: `lerp(1, Refraction, Fade)`, so the distortion fades to none
- additive: `Emissive x Fade`

At the same 45 m the disc then read 39, 31, 29 against fog of 94, 77, 71, which is halfway.

<figure>
  <img src="/blog/pseudo-portal-fade-01.jpg" alt="The portal at 60 m, 45 m and 40 m, left to right: hidden, half faded into the fog, and fully drawn." loading="lazy">
  <figcaption>The portal at 60 m, 45 m and 40 m, left to right: hidden, half faded into the fog, and fully drawn.</figcaption>
</figure>

## What the tests showed

In a single-player session at High I placed the player at set distances on the line to the portal and read the fade value back from a function with the same curve as the material:

| Camera distance | Fade | On screen |
|---|---|---|
| 59.98 m | 0.00 | hidden |
| 50.02 m | 0.00 | hidden |
| 49.87 m | 0.01 | shown, nothing visible |
| 44.97 m | 0.50 | half way |
| 39.98 m | 1.00 | full |
| about 6 m | 1.00 | full look unchanged |

With the first version I also switched View Distance quality between the lowest and highest settings: the hide and show switch was the same at both settings, while a primitive cull distance would have moved with them. Walking back out hid it again.

The steps were teleports, not a continuous walk, so the smoothness of the fade in motion is still something to check by eye. The material fade adds a few instructions on the portal's translucent pixels only.

## Doing this for your own effects

1. **Do not rely on primitive cull distance** if the distance must not change with View Distance quality; it is scaled by `r.ViewDistanceScale`.
2. **Check the distance yourself** on a short timer, per local camera, and hide with `SetHiddenInGame` if other code already uses `SetVisibility`.
3. **Use the light's own fade**: `MaxDrawDistance` and `MaxDistanceFadeRange`.
4. **Fade per pixel in the material** from camera position to actor position, so there are no timer steps.
5. **Pass the fade numbers as custom primitive data** when materials are shared or a particle system has no component opacity. Store the inverse range so unset data means no fade.
6. **Clamp opacity before multiplying** by the fade if any material pushes opacity above 1.
