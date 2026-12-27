---
title: "Rain and Blood Drops on the Camera Lens in UE5: A CPU Drop Simulation, a Render Target Height Map, and Why `BeginDrawCanvasToRenderTarget` Cost 4 ms Until I Swapped In a Deferred `FCanvas`"
description: "How I built screen-space lens droplets in UE5 for rain and for leaving water or blood pools: a few hundred drops simulated on the CPU, drawn as additive height bumps into a render target, turned into refraction and blur by a post-process material added by the camera manager. Includes the fix that took the canvas draw from 3-5 ms to about 0.15 ms."
date: 2026-12-13
publishAt: 2026-12-13
workedOn: 2026-11-12
track: "Lens Droplets"
category: "Build Logs"
sidebar: "Lens Droplets"
image: /blog/pseudo-lens-drops-c.jpg
outline: deep
tags: [UE5, Rendering, Post Process, Performance, Camera]
---

# Rain and Blood Drops on the Camera Lens in UE5: A CPU Drop Simulation, a Render Target Height Map, and Why `BeginDrawCanvasToRenderTarget` Cost 4 ms Until I Swapped In a Deferred `FCanvas`

This post shows one way to put water and blood drops on the camera lens in UE5, the kind you see in action games when it rains or when the camera comes out of water. The drops are simulated on the CPU and drawn into a small render target as height bumps. A post-process material then turns that into refraction and blur. If you draw many small items into a render target from C++ or Blueprint, the most useful part is the performance section: the Kismet canvas draws each item in its own render pass, and swapping in a deferred canvas took the effect from 3-5 ms to about 0.15 ms.

<figure>
  <img src="/blog/pseudo-lens-drops-c.jpg" alt="Test map with water and blood pools, the screen covered in clear water drops after the camera came out of the deep water pool." loading="lazy">
  <figcaption>A water burst on the test map, held on screen: the drops refract the sky and the pools behind them.</figcaption>
</figure>

## What the lens has to do

The rain comes from the [weather actor in the previous post](./2026-12-13-pseudo-rain-lightning-weather-actor-wet-decals-multicast). The lens reads its rain intensity, and its shelter check for the camera position, every 0.25 s:

- At intensity 1, about 14 drops per second land on the lens. Looking straight down scales that by 0.15 and looking straight up by 3. Under cover the rate fades to 0 over 0.6 s. While the camera is in a liquid, no rain lands on the lens.
- Small drops stick and dry. Drops above a size threshold stick for 0.15-1 s and then run down. Bigger drops run faster, with a slight wobble and some stretch, and leave smaller trail drops behind as they shrink.
- Leaving water or blood gives a burst. Blood drops are red, dry 1.7 times slower and run at 0.45 times the speed.
- Only the local player's camera has a lens. A listen server does nothing for a remote client's camera.

The liquid pools are a simple box actor (`APseudoLiquidVolume`) with a liquid type, Water or Blood. I didn't use a water physics volume, because that makes the character swim, and the boss arena's blood pool is meant to be waded through. The box only tells the lens how deep the camera and the pawn are. If the camera goes under, the lens clears, and when it comes out there is a full-strength burst. If the pawn walks out without the camera going under, there is a burst only when it was at least 35 % immersed (from the feet to the surface, over the pawn's height), with strength up to 0.6 by depth:

```cpp
if (bCameraUnder) { if (!bCameraWasUnder) ClearDrops(); bCameraWasUnder = true; MaxImmersion = 1.f; return; }
if (bCameraWasUnder) { bCameraWasUnder = false; AddLensBurst(LastLiquid, 1.f); MaxImmersion = -1.f; }  // surfacing
if (Immersion > 0.f) { if (MaxImmersion >= 0.f) MaxImmersion = FMath::Max(MaxImmersion, Immersion); return; }
if (MaxImmersion >= Data->MinImmersionForBurst)                                                    // walked out
	AddLensBurst(LastLiquid, FMath::Max(0.15f, Depth) * Data->WalkOutMaxStrength);
MaxImmersion = 0.f;
```

Other code can call `AddLensBurst` on the component, or the static `AddLensBurstFor(Pawn, Liquid, Strength)`, which does nothing for remote pawns and AI. Both are Blueprint-callable. Blood from close kills could use the same call later. It isn't wired to hits yet.

## Why the drops are simulated on the CPU

Niagara can write to render targets, so a GPU simulation was the obvious first idea. But there are at most 320 drops, and each one is a small state machine: sticking, running, leaving trails, drying. On the CPU that costs almost nothing, and every number is easy to tune from a data asset. A Niagara version would also have needed render-target authoring in emitters, which had been fragile for me with the rain emitter edits. The look itself, refraction and blur, is still done on the GPU in the post-process material.

Time uses the real frame delta (`FApp::GetDeltaTime`) and not world time. The lens belongs to the player's camera, and the player isn't slowed when the game slows time, so the drops aren't either. When the game is paused the component doesn't tick, so the drops freeze in place.

## The drop map: heights, not normals

Every frame the component draws each drop into a 960x540 RGBA16f render target as an additive dome, a soft "height bump". Water goes into the red channel and blood into the green channel. Two reasons for storing heights:

- Additive heights merge overlapping drops into one blob, which is what water does on glass.
- The canvas blend writes RGB only, no alpha.

Two channels let water and blood be on screen at the same time. The map has a fixed 16:9 size. On other aspect ratios drops come out slightly elliptical, which isn't noticeable at 1080p.

## From height map to refraction

The post-process material, `M_PP_LensDrops`, runs after tonemapping. A Custom node samples the drop map at four neighbours to get the slope and the height:

```hlsl
// FIELD: slope of the summed height from 4 neighbours, height, blood share
float h = c.r + c.g;
return float4(r - l, d - u, h, c.g / max(h, 0.0001));
// TAP (x5): refract along the slope, spread inside drops only
return UV + F.xy * Refraction + float2(dx, dy) * Blur * saturate(F.z * 3.0);
```

The scene is sampled five times along the slope. That refracts the image, so it flips inside a drop, and it blurs only where there is water. A darker rim, a small highlight and red absorption for blood finish the look. A Custom node can sample a texture object input directly in a post-process material, and a texture object parameter takes the runtime render target through the dynamic material instance.

Running after tonemapping has a few effects. Exposure adaptation doesn't react to the drops, and bloom doesn't catch the highlight. The material reads only the scene colour (`PostProcessInput0`) and no depth, so it can't hit TSR jitter problems with depth. The HUD draws after it, so drops never distort the HUD.

The camera manager adds the material to its own view only while drops exist. The view is rebuilt every frame, so a dry lens adds no pass at all. The lens doesn't need a post-process volume in the level. That follows the rule from the [house look post](./2026-12-08-pseudo-post-process-house-look-camera-owns): the camera owns the look.

<figure>
  <img src="/blog/pseudo-lens-drops-01.jpg" alt="Test map in rain: small drops scattered on the lens and a few running down in lines." loading="lazy">
  <figcaption>Rain on the lens: small drops stick, bigger ones run down and leave a line of trail drops.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-lens-drops-02.jpg" alt="The same view after leaving the blood pool: dark red drops all over the screen." loading="lazy">
  <figcaption>A blood burst: the same drops in the green channel, drawn dark red with red absorption.</figcaption>
</figure>

## The 4 ms canvas, and the swap that fixed it

The first version drew the drops with `UKismetRenderingLibrary::BeginDrawCanvasToRenderTarget` and one `FCanvasTileItem` per drop. In the opening level that cost +3.3 to +4.6 ms on average, with the 95th percentile up to 28 ms.

The reason is the canvas the Kismet library creates. It's an immediate-mode `FCanvas`, so every `DrawItem` runs as its own render pass. A few hundred small tiles per frame turned into a few hundred passes. The [render target reference](https://dev.epicgames.com/documentation/unreal-engine/blueprint-and-render-targets-reference?application_version=4.27) shows the begin / draw / end flow this starts from.

The fix keeps the Kismet begin and end calls, but replaces the canvas in between with one in deferred mode on the same render target. Items with the same texture and blend mode are batched, so all the drops go out as one batch:

```cpp
UKismetRenderingLibrary::BeginDrawCanvasToRenderTarget(this, DropMap, Canvas, Size, Context);
// Kismet's canvas is immediate (one render pass per item): swap in a deferred one, End still flushes + resolves
delete Canvas->Canvas;
Canvas->Canvas = new FCanvas(DropMap->GameThread_GetRenderTargetResource(), nullptr, World, World->GetFeatureLevel(), FCanvas::CDM_DeferDrawing);
Canvas->Canvas->Clear(FLinearColor::Black);
for (const FDrop& Drop : Drops)
{
	FCanvasTileItem Item(Center - TileSize * 0.5f, Texture, TileSize, Color);   // Color = (Wet,0,0) water / (0,Wet,0) blood
	Item.BlendMode = SE_BLEND_Additive;
	Canvas->Canvas->DrawItem(Item);
}
UKismetRenderingLibrary::EndDrawCanvasToRenderTarget(this, Context);
```

`EndDrawCanvasToRenderTarget` still flushes, deletes and resolves the canvas, so I don't need render commands of my own. That matters: `ENQUEUE_RENDER_COMMAND` and a texture copy in game code link in the game build but not in the editor build, unless you add `RenderCore` and `RHI` to the module dependencies.

Measured at 1080p High, lens off vs on, average ms per camera view:

| View | Off | On (deferred canvas) | Cost | First version (immediate canvas) |
|---|---|---|---|---|
| start | 15.32 | 15.49 | +0.17 | 19.36 |
| mid1 | 13.26 | 13.39 | +0.13 | 15.97 |
| battle | 14.04 | 14.15 | +0.11 | 17.95 |
| mid2 | 14.11 | 14.25 | +0.14 | 16.94 |
| portal | 14.72 | 14.68 | -0.04 | 19.52 |
| walk | 14.63 | 14.77 | +0.14 | 19.22 |

The noise between identical runs is about ±0.3 ms, so the portal view's -0.04 is just noise. The GPU post-processing time in the profiler CSV went up by 0.04-0.07 ms.

## What the tests showed, and what's left

On a test map with water pools of 450, 110 and 30 cm and blood pools of 450 and 110 cm, a roof, and the storm preset:

- Drops alive 4 s after starting from a clear lens: 113 looking level, 43 at 45° down, 161 at 40° up, and 17 under the roof (the 0.6 s fade plus drops that were already running).
- Under the deep water and out: `Lens burst water strength 1.00`. Walking out of the 110 cm pool gave strength 0.25. The 30 cm pool gave no burst.
- The deep blood pool gave a blood burst at strength 1.00.
- With a listen server and one client, two lenses were created, for the host and for the client, and none for the client's camera manager on the server. A blood burst on the client world gave the client 80 drops and the host 0.

In the opening level the drops are subtle. That scene is foggy and red, so there is little contrast for the refraction to show. The refraction, highlight, rim and drop rate can all be raised from the material instance and the data asset. Trail drops still look a bit like beads on a string at times; a stretched, fading smear would be closer to what I want. The pools were only tested by teleporting the camera, not by walking in with input.

<figure>
  <img src="/blog/pseudo-lens-drops-03.jpg" alt="The opening level in rain with small drops and running trails on the lens against the dark red fog." loading="lazy">
  <figcaption>The opening level: the drops are there, but the red fog gives the refraction little to show.</figcaption>
</figure>

## If you build lens drops yourself

- Simulate a few hundred drops on the CPU if each one needs rules. Keep the GPU for the look.
- Store additive heights in the render target and derive the slope in the material. Overlapping drops merge for free.
- When drawing many items with `BeginDrawCanvasToRenderTarget`, replace its `FCanvas` with a `CDM_DeferDrawing` one on the same target. Same texture and blend means one batch.
- Add the post-process material from the camera manager, for local controllers only, and only while drops exist.
- Use real time for anything that belongs to the player's camera, if your game slows world time.

Related: [the look pass that made these drops read as water](./2026-12-29-pseudo-lens-drops-look-like-water-inverted-refraction-fresnel-rim-fade) (inverted refraction, fresnel rim, fade at constant size).
