---
title: "Fading Every Small Prop Between the UE5 Camera and the Player Automatically: Sorting Placed Meshes by Size at Level Load, Object-Type Traces That Still Find Camera-Ignored Props, and NanitePixelProgrammableDistance for Masked Fades"
description: "How I stopped a UE5 third-person camera from snapping in front of the player next to railings and rubble: every placed static mesh is sorted once at level load by its oriented size (small props and pillars fade, floors, ramps and big rocks keep blocking), fade props ignore the Camera channel on the local machine, three object-type queries per frame find the ones in the way, and a per-mesh Nanite pixel programmable distance keeps the Masked dither material from costing frame time."
date: 2027-01-01
publishAt: 2027-01-01
workedOn: 2026-11-18
track: "Camera auto fade"
category: "Build Logs"
sidebar: "Auto Fade Props by Size"
image: /blog/pseudo-auto-fade-c.jpg
outline: deep
tags: [UE5, Camera, Rendering, Nanite, Materials, C++]
---

# Fading Every Small Prop Between the UE5 Camera and the Player Automatically: Sorting Placed Meshes by Size at Level Load, Object-Type Traces That Still Find Camera-Ignored Props, and NanitePixelProgrammableDistance for Masked Fades

If your third-person camera jumps in front of the character every time the player backs against a railing or a crate, you can make those props fade instead, without marking each one by hand. Sort the placed static meshes once when the level loads: small props and thin pillars become fade objects that ignore the camera channel on the local machine, and everything else keeps blocking. Then find the fade objects in the way with object-type traces, which still hit meshes that ignore the camera channel. If the fade material is Masked and the meshes are Nanite, also set a short pixel programmable distance, or the fade costs frame time even when nothing is fading. This is how I built it for PSEUDO, my UE5 action game.

<figure>
  <img src="/blog/pseudo-auto-fade-c.jpg" alt="Back against a railing in the first map: the camera stays at full distance, the railing between it and the player is dithered and the player stays visible." loading="lazy">
  <figcaption>Back against a railing in the first map: the camera stays at full distance, the railing between it and the player is dithered and the player stays visible.</figcaption>
</figure>

## The camera kept pulling in at railings

The camera already had two tools. Props a designer marked by hand could fade out when they got between the camera and the player ([the fade objects build log](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data)), and when the spring arm was pushed very close to the character, the character itself dithered for its owner ([shoulder shift and character fade](./2026-12-03-pseudo-spring-arm-shoulder-swap-dither-fade)).

The first map has a long corridor edged with rubble, railings and short pillars, 1 to 2.4 m tall, and almost none of them were marked. With the back against one of them, the spring arm collided with it, the camera snapped in to about 72 cm and the character faded almost completely (0.92). You saw a blur of coat and nothing of the fight. In the earlier post I wrote that fading should be a per-object level design call, not something decided from size. This map changed my mind: the per-object marking never happened for hundreds of small props, and every unmarked one fell back to the worst behaviour. So I flipped the default. Small props fade on their own, and the hand-placed component is now the exception.

<figure>
  <img src="/blog/pseudo-auto-fade-01.jpg" alt="The old behaviour at the same railing: the camera has pulled in close and the player has faded out, so the screen shows only the scene." loading="lazy">
  <figcaption>The old behaviour at the same railing: the camera has pulled in close and the player has faded out, so the screen shows only the scene.</figcaption>
</figure>

## Sorting the level once, by oriented size

A world subsystem looks at every placed `UStaticMeshComponent` when the level begins play and again when a streamed level is added. It never runs per frame. On the first map that is 660 meshes and takes 1.3 to 1.9 ms, once.

A mesh is a candidate only if it is visible, not hidden in game, has query collision, blocks the `Camera` channel, and does not belong to a pawn. Instanced and hierarchical instanced meshes and foliage are skipped. Landscape, BSP and volumes are other component types, so they keep blocking without any rule. I also skip meshes that are hidden in game, because those are invisible walls: fading one would open a way that looks closed.

The size rule uses the mesh's own bounding box times its world scale, and it decides which box axis is "up" by picking the most vertical one. The other two axes are length and width as seen from above. That matters for rotated meshes. A fallen pillar is long and low, and with world-aligned bounds it would read as tall.

| Shape | Rule (cm) | Result |
|---|---|---|
| Small prop | height ≤ 300 and length ≤ 400 | fade |
| Pillar | width ≤ 150 and height ≤ 1500 | fade |
| Flat | height < 30, or height < 0.35 × length | block |
| Anything else | | block |

Flat pieces must keep blocking. Floors, steps and ramps are often small enough to pass the size test, and if they stopped blocking the camera it would sink through them when the player looks up. All the thresholds live in a `UDeveloperSettings` class, so they show up under Project Settings and can be tuned without code.

Size alone cannot be right everywhere, so there is a role component with two values: Force Block for a wall that hides something (the edge of the map, a secret), and Force Fade for a big prop that should still fade. An actor spawned at runtime with this component registers itself at BeginPlay. Other runtime spawns are not classified.

<figure>
  <img src="/blog/pseudo-auto-fade-02.jpg" alt="A large rock still blocks: the camera has moved in front of it instead of looking through it." loading="lazy">
  <figcaption>A large rock still blocks: the camera has moved in front of it instead of looking through it.</figcaption>
</figure>

## Ignoring the camera only on the local machine

A fade object gets its `Camera` channel response set to Ignore, so the spring arm passes through it. The `Camera` channel in this project is used only by the camera arm (I checked every user), so gameplay traces do not change.

This is local. The subsystem is not created on a dedicated server. On a listen server it classifies for the host's camera, and each client classifies for its own. In a test with one client standing at a force-fade wall, the wall on the client was faded to 0.80 while the server's copy of the same wall stayed at 0.

There is a switch for arenas where fading would get in the way. Turning it off fades every automatic fade object back in **and** sets its `Camera` response back to Block. My first plan kept them ignoring the camera while the fade was off, which would have let the camera sit inside a crate with no fade to hide it.

## Finding a prop that ignores the camera

Once a prop ignores the `Camera` channel, a normal camera-channel trace cannot see it either. Object-type queries do not use channel responses, so they still return it. Each frame the local camera code runs three queries over all object types:

```cpp
const FCollisionObjectQueryParams Objects(FCollisionObjectQueryParams::AllObjects);
for (const FVector& Target : Targets)
{
	World->LineTraceMultiByObjectType(Hits, CameraLocation, Target, Objects, Params);
	for (const FHitResult& Hit : Hits) { Collect(Hit.GetComponent()); }   // map lookup: is it a fade object?
}
World->OverlapMultiByObjectType(Overlaps, CameraLocation, FQuat::Identity, Objects, FCollisionShape::MakeSphere(CameraRadius), Params);
```

Two line traces go from the camera to the capsule centre and to the head, and a 12 cm sphere at the camera catches a prop the camera is already inside. Each hit is looked up in a map of fade objects. The cost stays at three queries no matter how many props the level has, and only props that are fading or faded get updated.

The fade itself is the one from the earlier post: [custom primitive data](https://dev.epicgames.com/documentation/unreal-engine/storing-custom-data-in-unreal-engine-materials-per-primitive?lang=en-US) slot 0 drives a dither in the material, toward 0.8 at 4 per second, in real time. Materials that could not dither (not Masked, or without the dither parameter) were hidden with `SetHiddenInGame` while in the way. That fallback popped instead of fading; a later pass gave all of those props a dither material and removed the hide path.

<figure>
  <img src="/blog/pseudo-auto-fade-03.jpg" alt="A large test wall with Force Fade: it blocks by size, but the role component makes it dither while the camera stays at full distance." loading="lazy">
  <figcaption>A large test wall with Force Fade: it blocks by size, but the role component makes it dither while the camera stays at full distance.</figcaption>
</figure>

## The AI ally that undid the player's fade

One bug turned up while testing the old hand-marked crate: its fade stalled at 0.20 to 0.28 instead of reaching 0.8. The test map has an ally that uses the player character class but is driven by AI. On the server that pawn counts as locally controlled, so its camera component also ran the fade code every frame, with its own view, and faded the props back in. The fix was one more condition in the camera component's tick: `IsPlayerControlled()`. After it, the crate reached 0.80. If your camera logic is gated on `IsLocallyControlled()` and you ever possess the same class with an AI controller, check this.

## Masked Nanite meshes and the pixel programmable distance

To dither, the materials had to become Masked. For the shared rock material I added the dither function on Opacity Mask and kept the material Opaque, so its opaque instances did not change; only the instances that needed to fade got a Masked blend mode override, plus two new Masked children of the arch and cliff materials for the smaller pieces.

Masked Nanite meshes use the slower pixel programmable rasterizer wherever they are drawn, but the fade only ever happens near the camera. The first version showed it: `NaniteVisBuffer` at the start view went from 0.59 ms to 0.70 ms. During classification I now set `NanitePixelProgrammableDistance` to 1000 cm on fade objects with a dither material, and to 1 cm on meshes that use a dither material but never fade. I only set it where nobody had set a distance already. With that, `NaniteVisBuffer` went back to 0.59 ms.

Frame time at 1080p on High, back to back on the same build:

| Run | Start view | Battle view | `NaniteVisBuffer` (start) |
|---|---|---|---|
| Before, no fade objects | 16.39 / 16.43 ms | 15.26 / 15.37 ms | 0.59 ms |
| Masked, no raster distance | 16.52 to 16.61 ms | 15.48 to 15.65 ms | 0.70 ms |
| Final | 16.54 / 16.49 ms | 15.38 / 15.54 ms | 0.59 ms |

The start view ended 0.06 to 0.11 ms above the original, inside the 0.3 ms I allowed. A walking run varied by 0.4 ms between identical runs, partly because the camera now passes the barrier props and sees more of the fights behind them. The very first run of a session also read about 0.4 ms faster than every later one, so I only compared runs taken back to back.

On the first map the classifier found 289 fade objects out of 660 meshes, most of them the corridor barriers and boss-room railings. At the railing from the opening image the camera stayed at its full 534 cm, the railing faded to 0.80 and the character fade stayed at 0. A big rock (545 × 520 × 234 cm) still pulled the camera in to 264 cm, with nothing faded and the camera inside no mesh.

## Doing this in your own project

1. Check whether your camera pulls in at small props: back the character against a railing or a crate and look at the arm length. If it collapses, the prop is blocking a channel the spring arm uses.
2. Classify once at level load (and on streamed levels), never per frame. Use the mesh's local bounding box times its scale, and find "up" as the most vertical axis, so rotated props are judged correctly.
3. Keep floors, steps and ramps blocking with a flatness test. Skip meshes that are hidden in game.
4. Give designers an override both ways (force block, force fade). Size does not know what is behind a wall.
5. Set the camera channel to Ignore on the fade objects locally only, and find them with object-type traces, since channel traces no longer see them. A small overlap at the camera covers the "camera already inside" case.
6. If your switch turns fading off, restore the camera channel to Block at the same time.
7. Gate per-player camera code on `IsPlayerControlled()`, not only on local control, if AI can possess the same class.
8. If fade materials are Masked and the meshes are Nanite, compare `NaniteVisBuffer` before and after, and limit the pixel programmable distance to where the fade can happen.

What is still open: the targets are the capsule centre and the head, so a prop that covers only the legs stays opaque. Props spawned at runtime without the role component are not classified, and I have not tested a packaged build yet.
