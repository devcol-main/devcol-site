---
title: "Crates and Pillars That Fade Instead of Pulling the Camera In: One Role per Object, LineTraceComponent on Camera-Ignored Props, and the Aim Trace That Hit a Faded Pillar in UE5"
description: "How I made marked props dither-fade when they get between a UE5 third-person camera and the player: why an object cannot both block the camera and fade, a marker component that sets the Camera channel to Ignore and still finds itself with per-component traces, a fade written to custom primitive data so it stays local, the measured cost of masked materials, and a crosshair trace that hit a faded pillar behind the player."
date: 2026-12-03
publishAt: 2026-12-03
workedOn: 2026-11-06
track: "Camera"
category: "Build Logs"
sidebar: "Fade Objects for the Camera"
image: /blog/pseudo-fade-objects-c.jpg
outline: deep
tags: [UE5, Camera, Materials, Level Design, Performance]
---

# Crates and Pillars That Fade Instead of Pulling the Camera In: One Role per Object, LineTraceComponent on Camera-Ignored Props, and the Aim Trace That Hit a Faded Pillar in UE5

After the camera learned to move to the open shoulder at walls, crates and pillars were still a problem: each one either yanked the camera in or stood between the camera and the player. This post is about props that fade out when they are in the way. The rule that makes it work: an object either blocks the camera or fades, never both, because a blocking object pulls the camera in before it can ever be in the way. If you build this, also check your aim: in my test an aim trace from the camera hit a faded prop behind the player.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-fade-objects-c.jpg" alt="A prop that blocks the camera is never in the way, so each object gets one role." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-fade-objects-c-dark.jpg" alt="A prop that blocks the camera is never in the way, so each object gets one role." loading="lazy">
</figure>

This is the second step after [the shoulder swap and character fade](./2026-12-03-pseudo-spring-arm-shoulder-swap-dither-fade). It reuses that post's dither material function and the same custom primitive data slot.

## One role per object

| Role | Examples | Camera channel | Behaviour |
|---|---|---|---|
| Structure | Outer walls, room bounds, walls that hide something | Block | Camera shifts to the open side, then the character fades |
| Fade object | Crates, pillars, low cover, small walls with play space on both sides | Ignore | Dither fades when in the way |
| Ignored | Foliage, tiny props | Ignore | Nothing |

The important line is about small walls: **a small wall is judged by what is behind it, not by its size.** If the edge of the map, a hidden enemy, a reward or a spoiler is behind it, it is a structure and stays solid. That rule is what keeps fading from becoming a way to see through walls. Fading is a level design decision per object, not something the engine decides from size.

## A marker component, and finding an object the camera ignores

A level designer marks a placed actor by adding a fade object component to it. On BeginPlay the component:

- collects the actor's primitives,
- sets the `Camera` trace channel to Ignore on them (on by default, so the spring arm passes through),
- registers itself in a static list that is read per world, so the two worlds of a multiplayer test in the editor do not see each other's objects.

The component has no tick of its own. The local player's camera code drives it once per frame, after the character fade, in real time.

Because the object ignores the `Camera` channel, the camera code finds it with per-component queries instead. `UPrimitiveComponent::LineTraceComponent` and `OverlapComponent` test against one component's collision directly and do not go through channel responses, so an object set to Ignore is still hit.

```cpp
const FBox Box = Primitive->Bounds.GetBox();
// Camera inside (or touching) the object: a line starting inside a shape may report nothing
if (Box.ExpandBy(CameraRadius).IsInside(CameraLocation)
	&& Primitive->OverlapComponent(CameraLocation, FQuat::Identity, FCollisionShape::MakeSphere(CameraRadius)))
{
	return true;
}
for (const FVector& Target : Targets)
{
	if (FMath::LineBoxIntersection(Box, CameraLocation, Target, Target - CameraLocation)
		&& Primitive->LineTraceComponent(Hit, CameraLocation, Target, Params))
	{
		return true;
	}
}
```

Each primitive gets a cheap bounds test first, then the real test. Two cases count as "in the way":

- The camera is inside the object. A line that starts inside a shape may report no hit, so this is a separate check: a 12 cm sphere overlap at the camera position.
- A line from the camera to a target point on the player hits it. The targets are the capsule centre and a head point (centre + 0.8 × half height).

When an object is in the way its fade moves toward 0.8 at 4 per second; otherwise toward 0. It writes [custom primitive data](https://dev.epicgames.com/documentation/unreal-engine/storing-custom-data-in-unreal-engine-materials-per-primitive?lang=en-US) index 0 only when the value changed. If nothing in the world is marked, the driver returns at once, so levels without fade objects pay nothing.

```cpp
UPseudoFadeObjectComponent::GetFadeObjects(GetWorld(), Objects);
if (Objects.IsEmpty() || !Capsule) { return; }   // nothing marked: no work
// ...
const bool bInTheWay = bEnabled && Object->IsInTheWay(CameraLocation, Targets, ObjectFadeCameraRadius);
Object->UpdateFade(bInTheWay ? ObjectFadeAmount : 0.f, RealDeltaTime, ObjectFadeSpeed);
```

For props there is a new master material: Masked, a base colour and roughness parameter, and the dither function on Opacity Mask. Colours are material instances of it. A console switch turns object fading off, for an arena where it would get in the way.

## Always masked, never swapped

I kept the prop materials Masked all the time instead of swapping to a masked version when fading starts. With an always-assigned masked material the fade only changes a value, so no new pipeline state has to be compiled in the middle of play. The fade is local only, never replicated, and changes nothing on the server or in hit detection.

### What masked costs

I measured it in the editor with the same camera view, a pillar covering about 40 % of the host's view, switching only the material blend mode in memory between captures:

| Case | GPU total | Base pass | Frame | Draws | Primitives |
|---|---|---|---|---|---|
| Opaque, not faded | 5.48 ms | 0.14 ms | 18.20 ms | 606 | 218.1 K |
| Masked, not faded | 5.49 ms | 0.12 ms | 19.11 ms | 591 | 216.9 K |
| Masked, faded 0.8 | 5.95 ms | 0.16 ms | 18.87 ms | 687 | 346.0 K |

Opaque against masked showed no measurable difference; it was within the frame-to-frame noise of about 0.15 ms. The faded case costs more for a different reason: the scene behind the pillar is now drawn (96 more draws, 129 K more primitives). That is the price of seeing through, not of the mask. This was editor play at low scalability with two windows rendering; a heavier test with many large masked props in a packaged build has not been run.

## Test map results, and an aim trace that hit the pillar

I placed a 150 cm crate and a 4 m pillar (both marked) and an unmarked wall in the test map, and ran a listen server with one client:

- Crossing behind the crate: fade 0 to 0.8 in 0.19 s with 7 in-between frames, held, and back to exactly 0 in 0.19 s. The pillar next to it stayed at 0.
- The unmarked wall did not fade and still pulled the camera in (221 cm from the player instead of 520).
- With the camera inside the pillar, the arm was not pulled in, the pillar faded to 0.8, and the character did not fade at all.
- One machine's fade never changed the other machine's view: 0.000 in every sample.
- No material was changed during play; only the custom data value.

One check failed. The game aims from the camera: a trace on the Visibility channel from the camera along the view finds the aim point. With the player standing in front of the pillar and the camera behind it, that trace hit the pillar 70 cm from the camera, while the player was 520 cm along the view. A shot would have aimed at a point *behind* the player. The low crate did not catch the level crosshair ray because it passes over the crate.

Fading the pillar for the eyes does nothing for traces. My proposed fix, not built yet because it changes gameplay: start the aim trace at the point of the view ray closest to the shooter,

`ViewStart + Dir × max(0, dot(PawnLocation − ViewStart, Dir))`

so nothing between the camera and the character can become the aim point. Server and client use the same function, so prediction stays consistent. It would also fix the same case for unmarked props and for the shifted shoulder camera.

Other open points: an object covering only the legs (a low crate close to the camera) stays opaque, because the targets are the centre and head only; shadows of faded props have not been checked.

## Before you add fade objects to your game

1. Decide per object: block or fade. An object set to block the camera can never fade, because the camera will always stop in front of it.
2. Decide by what is behind the object, not by its size, if seeing through could reveal anything.
3. Set fade objects to ignore your camera channel, and find them with per-component traces (`LineTraceComponent`, `OverlapComponent`), plus a separate "camera inside" overlap.
4. Keep the materials Masked all the time and change only a custom primitive data value, so nothing is compiled or swapped during play and the fade stays local.
5. Check your aim trace. If it starts at the camera, start it at the shooter's depth along the view ray instead, or a prop behind the player can become the aim point.

Update: on a map with hundreds of small unmarked props, marking each one by hand did not happen, so the default later flipped: small props and pillars are now sorted out by size when the level loads and fade on their own, and this marker component became the exception. See [fading props automatically by size](./2027-01-01-pseudo-camera-fade-props-by-size-object-type-trace-nanite-pixel-programmable-distance).
