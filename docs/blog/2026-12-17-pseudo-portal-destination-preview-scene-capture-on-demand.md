---
title: "A Portal That Shows Its Destination in UE5 for Almost No Cost: a Scene Capture 2D Into a 256 px Render Target, Captured Every 0.25 s Only When Visible, and a Heat-Haze Wobble Material"
description: "How I added an optional destination preview to a one-way portal: a SceneCaptureComponent2D at the arrival point renders into a small runtime render target, CaptureSceneDeferred runs only every 0.25 s and only while the camera is within 30 m and the disc was rendered, the capture's expensive show flags are off, and a translucent material warps and doubles the image so it reads as haze instead of a window. Capturing every 0.1 s cost about 0.4 ms; at 0.25 s the cost was within run noise."
date: 2026-12-17
publishAt: 2026-12-17
workedOn: 2026-11-12
track: "Portal destination preview"
category: "Build Logs"
sidebar: "Portal Destination Preview"
image: /blog/pseudo-portal-preview-c.jpg
outline: deep
tags: [UE5, Rendering, Materials, Performance, Level Design]
---

# A Portal That Shows Its Destination in UE5 for Almost No Cost: a Scene Capture 2D Into a 256 px Render Target, Captured Every 0.25 s Only When Visible, and a Heat-Haze Wobble Material

A live view through a portal means a second camera rendering the scene, which can be cheap if the view is allowed to be soft. This post shows how I put the destination of a one-way portal inside its ring with a [Scene Capture 2D](https://dev.epicgames.com/documentation/en-us/unreal-engine/rendering-components-in-unreal-engine) component, and what made it cheap enough to measure as noise: a 256 x 256 render target, a capture only every 0.25 s and only when the player is close and can see the disc, most of the capture's lighting features switched off, and a material that keeps the image moving so the low update rate never shows.

<figure>
  <img src="/blog/pseudo-portal-preview-c.jpg" alt="The player stands in a red, rainy clearing facing a purple portal ring; inside it a warped image of stone stairs is visible." loading="lazy">
  <figcaption>The portal with the preview on: the stairs at the arrival point show through the ring, blurred and warped.</figcaption>
</figure>

## Why the portal needed a second look

The portal itself was already built: a one-use teleporter in the opening level of PSEUDO, my third-person action RPG, with a fade, a server-side teleport and a replicated close ([how the portal works](./2026-12-08-pseudo-one-way-portal-teleport-camera-fade)). Its look was a pack effect with a dark centre, a halo, a light and a hum.

I wanted to try a variant where that dark centre shows where you'll arrive. It should be soft, wobbling like heat haze. And I didn't want to lose the original, so both had to live side by side:

- `LookVariant` on the portal actor picks A (the original) or B (the preview). The default stays A.
- A console variable, `pseudo.Portal.Look 0 / 1 / -1`, overrides it live on every portal (-1 means "use the actor setting"), so the two can be compared in a running game without touching the map.

Behaviour (one use, then close) is the same in both.

<figure>
  <img src="/blog/pseudo-portal-preview-01.jpg" alt="Close crop of the portal in look A: a purple ring around a solid black centre." loading="lazy">
  <figcaption>Look A: the original effect with a dark centre.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-portal-preview-02.jpg" alt="The same crop in look B: inside the ring, a doubled, wobbling image of stairs." loading="lazy">
  <figcaption>Look B, same view: the arrival stairs read through the wobble.</figcaption>
</figure>

## A capture camera at the arrival point

Look B adds two components to the portal:

- **`PreviewCapture`**, a `USceneCaptureComponent2D` with an absolute transform. It sits at the destination marker plus 165 cm eye height, faces the marker's yaw with a 5° downward pitch and an 80° field of view. In other words, it sees roughly what the player will see after the teleport.
- **`PreviewDisc`**, an engine plane in front of the effect's dark centre (6 cm in front, scale 1.25), showing the capture through a material.

The render target is created at runtime, one per portal, and only when B is active on a machine that renders. A dedicated server never makes one. 256 x 256 is low on purpose: the image is meant to be soft.

One small trap: the disc's orientation. The engine plane's UV runs U along local X and V along local Y. My first rotation (pitch -90) showed the image turned 90°. The rotation that maps U to the viewer's right and V down, with the normal facing the same way as the effect, was pitch 0, yaw -90, roll 90. Reading the mesh's UV axes first would have saved a round trip.

## Capturing only when it can be seen

A scene capture left on "capture every frame" renders the scene a second time, every frame, whether or not anyone is looking. I turned that off and request captures myself:

```cpp
if (Now - LastPreviewCaptureRealTime < PreviewCaptureInterval) return;           // 0.25 s, real time
const APlayerController* PC = GEngine->GetFirstLocalPlayerController(GetWorld()); // this machine's own view
if (FVector::DistSquared(CameraLocation, PreviewDisc->GetComponentLocation()) > FMath::Square(PreviewMaxDistance)) return;  // 30 m
if (PreviewCaptureCount > 0 && !PreviewDisc->WasRecentlyRendered(0.25f)) return; // off screen / behind (one-sided)
PreviewCapture->CaptureSceneDeferred();                                           // renders with the next frame
```

Three conditions, cheapest first:

- **Interval, in real time.** At most one capture every 0.25 s. The arrival area is mostly static and the material animates every frame, so four captures a second look the same as ten. Real time matters because my game slows time during some combat moments.
- **Distance.** Only within 30 m of the local camera. Farther away the disc is a few pixels and keeps its last image.
- **Visibility.** Only if the disc was rendered in the last 0.25 s. The plane is one-sided, so this also skips captures from behind the portal. The first capture is always allowed, so the disc never starts empty.

`CaptureSceneDeferred` queues the capture to render with the next frame instead of rendering immediately inside the tick. The portal's tick is off in look A and only runs in B for these checks.

## Making the second view cheap

Even an occasional capture costs a full scene render unless you trim it. On the capture component I turned off the show flags for dynamic shadows, contact shadows, ambient occlusion, distance field AO, screen-space reflections, Lumen global illumination and reflections, volumetric fog, motion blur, anti-aliasing, bloom and lens flares. I also set `LODDistanceFactor` to 2 and a 150 m maximum view distance, and capture `FinalColorLDR` with a persistent rendering state so eye adaptation has a history between captures.

The cost of that trimming is visible: without Lumen GI the level's red ambient light is missing in the capture, and the stairs come out white-grey. The material tints them back toward the level's colour.

## The wobble material

The preview material is translucent and unlit, with no fog. Two panning Perlin noise samples drive a UV offset that gets stronger toward the rim. The render target is sampled twice, warped in opposite directions, and averaged, which gives a ghosted, doubled haze. Then a red-magenta tint and a soft round edge with a bit of noise in it, so the image blends into the portal's ring:

```hlsl
// two noise samples N1, N2 at UV * Scale + T * Speed * dir (two directions)
float d = saturate(length(UV - 0.5) * 2.0);
float2 off = (float2(N1, N2) - 0.5) * 2.0 * Amount * lerp(0.5, 1.5, d);   // stronger at the rim
tapA = Preview(UV + off);
tapB = Preview(UV - off * Ghost + float2(off.y, -off.x) * Ghost * 0.5);   // opposite warp = ghosted haze
colour = lerp(c, luminance(c) * Tint * 1.6, TintAmount) * Brightness;    // c = (tapA + tapB) / 2
opacity = Opacity * (1 - smoothstep(EdgeInner, 1, length(UV - 0.5) * 2 + (N1 - 0.5) * EdgeWobble));
```

Because the warp moves every frame, the image never holds still between captures, so the 0.25 s interval doesn't show.

<figure>
  <img src="/blog/pseudo-portal-preview-03.jpg" alt="Another frame of look B from a separate run; the stairs are warped differently." loading="lazy">
  <figcaption>Another B frame from a separate run: the same stairs, a different phase of the wobble.</figcaption>
</figure>

## What it cost

I measured in a `-game` build at 1080p native High on six fixed views of the level, running A and B back to back and alternating:

| Portal view | Average | 95th percentile |
|---|---|---|
| A (no preview) | 14.55-14.62 ms | 16.37-17.14 ms |
| B, capture every 0.1 s | 14.91-15.03 ms | 18.17-18.27 ms |
| B, capture every 0.25 s | 14.62-14.63 ms | 16.45-16.53 ms |

At 0.1 s the preview cost about 0.3-0.5 ms on average and about 1.3 ms at the 95th percentile. At 0.25 s it was within run noise in two runs. Views beyond 30 m didn't change at all, since they make no captures. Every view stayed under the 16.67 ms budget in both looks. The worst frames on the portal view (48-65 ms) were a known hitch that shows the same in A and B.

Functionally, both looks passed the same PIE test: walk into the portal, get teleported onto the destination marker, the portal closes and is destroyed, and walking back to its spot doesn't teleport again. In B the log showed four captures in the first second at 4 m, which matches the 0.25 s rate. In A it showed zero.

## Building your own cheap preview window

1. **Use a small runtime render target** (here 256 x 256) when the image may be soft. Create it only on machines that render.
2. **Turn off capture every frame** and call `CaptureSceneDeferred` yourself, on a timer.
3. **Gate the capture** on distance to the local camera and on the display mesh's `WasRecentlyRendered`. A one-sided plane gives you "not from behind" for free.
4. **Trim the capture's show flags**: shadows, AO, reflections, Lumen, fog, AA, bloom. Expect the lighting to look flatter and correct the colour in the material.
5. **Hide the low update rate with motion in the material.** A panning distortion that animates every frame makes 4 captures per second read as live.
6. **Measure intervals A/B.** In my level, 0.1 s versus 0.25 s was the difference between a visible cost and noise.

## Still open

- **Which look ships.** The default is still A; B was judged from stills, and the wobble needs a look in motion.
- **Lighting match.** The capture has no Lumen GI and no shadows, so the stairs are lit flat. Matching the arrival exactly would mean turning those show flags back on and measuring again.
- **The pack effect draws over the preview.** Its dark disc and runes still cover part of it; a larger preview disc would make B stronger.
- **Co-op.** Each machine captures its own preview (it's cosmetic and local), and two portals in one map would each cost a capture while the player is near.
