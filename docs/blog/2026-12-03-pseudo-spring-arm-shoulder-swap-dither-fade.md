---
title: "UE5 Over-the-Shoulder Camera Next to a Wall: Why the Spring Arm Collapses the Shoulder Offset, a Shift to the Open Side, and a Dither Fade With Custom Primitive Data"
description: "In a UE5 third-person game the spring arm slid straight to the boom origin when blocked, because SocketOffset is part of the arm, so a wall on the camera's shoulder collapsed the view even with open space on the other side. How I probe the mirror shoulder and the middle, switch only for a clear gain so the camera never flips, and fade the local character with a masked Bayer dither driven by custom primitive data instead of a hard hide."
date: 2026-12-03
publishAt: 2026-12-03
workedOn: 2026-11-05
track: "Camera"
category: "Build Logs"
sidebar: "Camera Shoulder Swap at Walls"
image: /blog/pseudo-shoulder-swap-c.jpg
outline: deep
tags: [UE5, Camera, Spring Arm, Materials, Multiplayer]
---

# UE5 Over-the-Shoulder Camera Next to a Wall: Why the Spring Arm Collapses the Shoulder Offset, a Shift to the Open Side, and a Dither Fade With Custom Primitive Data

PSEUDO's camera sits over the right shoulder. Walk along a wall on your right and the camera used to collapse into the back of the character's head, even with open space on the left, and once it got within 50 cm of the capsule the character vanished in one frame. If your over-the-shoulder camera does this, the short answer is: a blocked spring arm pulls in along the whole arm, shoulder offset included, so the offset shrinks with it. Here I test the mirror shoulder and the middle when the arm is blocked, move the camera there only when it gains clearly more room, and fade the local character with a dither pattern instead of hiding it. The fade value lives in custom primitive data, so it is local to one machine and no material is swapped.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-shoulder-swap-c.jpg" alt="A wall on the camera's shoulder collapsed the view; the camera now moves to the open side." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-shoulder-swap-c-dark.jpg" alt="A wall on the camera's shoulder collapsed the view; the camera now moves to the open side." loading="lazy">
</figure>

The camera's states, offsets and the older collision layers are on the [Camera wiki page](/wiki/pseudo/systems/camera). The second half of this work, objects that fade instead of blocking the camera, is in [Crates and Pillars That Fade Instead of Pulling the Camera In](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data).

## Where the shoulder offset goes when the arm is blocked

The camera is on a spring arm subclass. Its `BlendLocations` returned `Origin + Arm * CurrentFraction`: the boom origin plus the arm vector scaled by how much of it is free. The socket offset (Y +80, Z +90 here) is part of that arm vector. So when a wall blocks the line, the camera does not slide along the wall to stay behind the shoulder. It slides along a straight line toward the boom origin, and the sideways offset shrinks in proportion. A wall right next to the right shoulder blocks the arm almost at once, and the camera ends up in the middle of the character.

This is not a bug in the spring arm. It is what "shorten the arm until it is free" means when the offset is in the arm. But it is not what a shoulder camera should do when the other side is open.

Walls stay opaque in this design. The camera only exists on the client; the server has no idea where it is, so it cannot check whether a wall the camera looks through hides something.

## Trying the other shoulder

When the normal arm is blocked (free fraction under 0.97), the arm sweeps two fixed candidate positions from the boom origin:

- the mirror shoulder (Y = −SocketOffset.Y),
- the middle (Y = 0),

both raised 30 cm. If the offset is already centred (|Y| under 10 cm), it tries ±80 cm instead.

```mermaid
flowchart TD
  B[Arm blocked] --> S[Sweep the mirror shoulder and the middle, both raised 30 cm]
  S -->|"one gives > 0.2 more arm"| M[Shift that way, smoothed]
  S -->|no clear gain| C[Keep the current choice]
  M --> F{Camera under the fade distance from the capsule?}
  C --> F
  F -->|yes| D[Dither fade the local character]
  F -->|no| V[Character fully visible]
  M -->|"normal arm free again"| E[Ease back slowly]
```

The chosen shift is smoothed: in at speed 5, back out at speed 1.5, both in real time so slow motion does not stretch it. The shifted arm then gets its own sweep and feeler traces, and the old rule still applies on top: pull in at once, ease out slowly. The camera never ends past a hit on the path it actually uses.

```cpp
const float TargetSide = bShift ? SelectSideShift(Origin, DesiredArmLocation, TargetFraction) : 0.f;
const float TargetRaise = FMath::IsNearlyZero(TargetSide) ? 0.f : ShiftRaise;
const float ShiftSpeed = FMath::IsNearlyZero(TargetSide) ? ShiftOutSpeed : ShiftInSpeed;
CurrentShift.X = FMath::FInterpTo(CurrentShift.X, TargetSide, DeltaTime, ShiftSpeed);
CurrentShift.Y = FMath::FInterpTo(CurrentShift.Y, TargetRaise, DeltaTime, ShiftSpeed);
// ...
ShiftedArmLocation += ArmRotation.GetUnitAxis(EAxis::Y) * CurrentShift.X + ArmRotation.GetUnitAxis(EAxis::Z) * CurrentShift.Y;
TargetFraction = FMath::Min(SweepFraction(Origin, ShiftedArmLocation), TraceFeelers(Origin, ShiftedArmLocation));
CurrentFraction = TargetFraction < CurrentFraction ? TargetFraction : FMath::FInterpConstantTo(CurrentFraction, TargetFraction, DeltaTime, EaseOutSpeed);
return Origin + (ShiftedArmLocation - Origin) * CurrentFraction;
```

### Keeping it from flipping in a corner

A side switch that can flip back and forth is worse than no switch. Two rules stop that:

1. Candidates are judged at their own fixed spots, not at the current smoothed camera position. Standing still always gives the same answer.
2. A new candidate is taken only if it gives at least 0.2 more free arm than the current choice. The choice is stored by index, so a camera mode blend keeps it.

```cpp
if (BestCandidate != SelectedCandidate && BestFraction > SelectedFraction + ShiftSwitchMargin)
{
	SelectedCandidate = BestCandidate;
}
return SelectedCandidate == INDEX_NONE ? 0.f : Candidates[SelectedCandidate];
```

In three corners with no room on either side, held for 3 to 4 seconds each, the shift and the camera position stayed constant to the centimetre with zero side flips.

Special camera modes (the 2D side-scroll section and the QTE camera) switch the shift off: while any override mode is active, the shift eases back to zero and stays there.

<figure>
  <img src="/blog/pseudo-shoulder-swap-01.jpg" alt="A wall on the right blocks the normal shoulder, so the camera has moved over the left shoulder into open space." loading="lazy">
  <figcaption>A wall on the right blocks the normal shoulder, so the camera has moved over the left shoulder into open space.</figcaption>
</figure>

## A dither fade instead of a hard hide

The other half was the character pop. Instead of hiding the mesh when the camera is close, the local character now fades:

- target fade = 1 − SmoothStep(40 cm, 110 cm, camera-to-capsule distance),
- the value changes at most 4 per real second, so a full fade takes 0.25 s.

A later fix narrowed that band to 70 / 30 cm, after aiming up started fading the body; that story is in [A Raised Arm Tears the Coat, Aiming Up Fades the Body](./2026-11-15-pseudo-grenade-aim-coat-shoulder).

<figure>
  <img src="/blog/pseudo-shoulder-swap-02.jpg" alt="Back to the wall with the camera pushed in: the local character is drawn with a dither pattern instead of popping out." loading="lazy">
  <figcaption>Back to the wall with the camera pushed in: the local character is drawn with a dither pattern instead of popping out.</figcaption>
</figure>

### The material side

A new material function, `MF_DitherFade`, takes an opacity mask input (default 1) and a fade value. Inside, a Custom node compares `1 − Fade` with a 4×4 Bayer threshold on the screen position (`SvPosition`) and outputs either the mask or 0. Fade 0 leaves the material untouched; fade 1 draws nothing. The 12 materials on the character and its weapons went from Opaque to Masked, with their attributes routed through Break / Make Material Attributes and the function on Opacity Mask. The hair keeps its own mask by feeding it into the function's input.

### Why custom primitive data

The fade value is written to [custom primitive data](https://dev.epicgames.com/documentation/unreal-engine/storing-custom-data-in-unreal-engine-materials-per-primitive?lang=en-US) index 0 of the mesh and every primitive attached to it. I chose that over a dynamic material instance parameter for three reasons:

- The value lives on this machine's component only. The other players' copies of the character never get it, so the fade is local by construction. The test confirmed it: the other machine's copy stayed at fade 0 in every sample.
- No material is swapped. The status overlay and the hit flash use the overlay material slot and are untouched.
- The pet drone's scan outline keeps working, because custom depth uses the same masked material.

```cpp
const float TargetFade = 1.f - FMath::SmoothStep(FadeFullDistance, FMath::Max(FadeStartDistance, FadeFullDistance + 1.f), Distance);
const float NewFade = FMath::FInterpConstantTo(CurrentFade, TargetFade, RealDeltaTime, FadeSpeed);
if (NewFade != CurrentFade)
{
	CurrentFade = NewFade;
	PseudoDitherFade::SetFadeWithChildren(Mesh, CurrentFade);
}
```

<figure>
  <img src="/blog/pseudo-shoulder-swap-03.jpg" alt="The client's view of the host at the same moment: fully drawn, because the fade value exists only on the host's own machine." loading="lazy">
  <figcaption>The client's view of the host at the same moment: fully drawn, because the fade value exists only on the host's own machine.</figcaption>
</figure>

Three translucent face materials (eyelashes, tear line, eye occlusion) cannot use a masked dither. For those, at fade 0.99 and above the old owner-no-see hide is still set as a safety net, so nothing floats in the air at full fade.

## What I measured in the test map

On a listen server with one client, I spawned a 14 m wall 60 cm from the player on both machines and turned the view in 45 degree steps:

- Wall on the right, view along it: the camera moved to the left shoulder (shift −160, raised 30), 67 cm left of the player, no fade. With the camera's back to the wall and no room, the character faded fully.
- Wall on the left: the same numbers mirrored, also while aiming with the pistols.
- Fade in and out took 0.22 s real time, with 11 to 12 in-between frames and a largest step of 0.10 per frame, ending at exactly 0 or 1.
- In about 2,000 samples the camera was never behind or inside the wall.
- While aiming with the camera shifted, four shots landed on the crosshair point and the server accepted all of them.
- At a time dilation of 0.1 the fade and the shift took the same real time as at normal speed.

The 2D side-scroll section itself was not run; the shift is switched off there in code.

## Costs and leftovers

- The masked dither also applies to the shadow pass, so the character's shadow fades with it.
- The pattern is a fixed 4×4 screen pattern. Temporal upscaling smooths it a little; a jittered version is a possible polish step.
- Characters now draw as Masked, which costs a little (no early depth for the player). I measured masked against opaque on a prop in [the second part](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data) and saw no difference within noise, but not in a packaged build.
- Remote players' copies also run the side shift logic on their spring arms. Their cameras are unused, so it is harmless.

## Applying this to your own shoulder camera

1. Check where your shoulder offset lives. If it is `SocketOffset` on the spring arm, a blocked arm will shrink it; that is expected engine behaviour.
2. When the arm is blocked, sweep a small set of fixed candidate positions (mirror shoulder, middle) from the arm's origin, and switch only when one gives clearly more room (a margin like 0.2 of the arm).
3. Judge candidates at fixed spots, not at the interpolated camera, or the camera will flip in corners.
4. Disable the shift in fixed cameras (side views, cinematic or QTE modes).
5. Replace a hard owner-no-see hide with a masked dither driven by custom primitive data on the local mesh. It needs no material swap and never reaches other players.
