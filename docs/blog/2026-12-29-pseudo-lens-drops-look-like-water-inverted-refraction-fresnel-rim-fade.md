---
title: "Lens Drops That Read as Water, Not a Smudge, in a UE5 Post-Process Material: an Inverted Mini-Lens Refraction, a Fresnel Rim, and a Fade That Keeps the Size"
description: "Screen-space camera lens drops in UE5 looked like grey foggy ellipses. What made them read as water: a refraction offset larger than the drop radius so every drop shows the scene upside down and smaller, a sphere normal rebuilt from a height map for a dark fresnel rim and a small highlight, irregular and sagging shapes from a 16-bit atlas, and drying done as a cross-fade to the plain image through a strength value in the blue channel. With the frame time and the data asset that holds every number, editable while PIE runs."
date: 2026-12-29
publishAt: 2026-12-29
workedOn: 2026-11-14
track: "Lens drops look"
category: "Build Logs"
sidebar: "Lens Drops That Read as Water"
image: /blog/pseudo-lens-water-c.jpg
outline: deep
tags: [UE5, Post Process, Materials, Rendering, Weather, C++]
---

# Lens Drops That Read as Water, Not a Smudge, in a UE5 Post-Process Material: an Inverted Mini-Lens Refraction, a Fresnel Rim, and a Fade That Keeps the Size

A water drop on a camera lens is a tiny lens of its own. It shows the scene behind it upside down and smaller, it has a dark edge, and it catches a small highlight. If your screen-space drops only blur and magnify, they look like a rendering error. The change that fixed it in my game: make the refraction offset larger than the drop radius, so every drop flips the image, and rebuild a sphere normal from the drop's height to draw a fresnel rim and a highlight. Drying is a cross-fade back to the plain image at constant size, not a shrink. This is a look pass on the lens drops of PSEUDO, my UE5 action game, and none of it costs extra frame time.

<figure>
  <img src="/blog/pseudo-lens-water-c.jpg" alt="The same burst of lens drops before (left) and after (right): grey blurred ellipses become small lenses with a dark rim, a highlight and a flipped image of the ground and sky." loading="lazy">
  <figcaption>The same burst of lens drops before (left) and after (right): grey blurred ellipses become small lenses with a dark rim, a highlight and a flipped image of the ground and sky.</figcaption>
</figure>

How the drops are simulated on the CPU and drawn into a render target was the subject of [the first lens drops post](./2026-12-13-pseudo-lens-droplets-render-target-post-process-canvas). After that, [the Cascade rain rework](./2026-12-23-pseudo-cascade-rain-camera-area-collision-splashes-component-property-rename) had swapped rain on the lens for a few soft blurred blobs. Both are background here; this post is only about how a drop looks.

## Two reasons the drops looked like fog

The complaint was simple: the drops looked like a blurred spot, not water. There were two separate causes.

Rain on the lens made only blobs. Since the rain rework, rain produced a few large soft blurred patches with no rim and no highlight. On my darkest map, with its heavy red grade, they were barely visible smudges.

The drop look itself, used by bursts (walking out of a pool, a blood splash), was a 9-tap blur with a blur radius of 0.009 plus a slope refraction whose strength depended on 1 / radius². Small drops flipped the image; big ones only magnified it. Most drops ended up as grey ellipses with a soft edge, which is what the left half of the cover shows.

I chose the look of a real drop: the background inverted and smaller, a sharp edge with a dark fresnel rim, a small highlight near the top, slightly irregular shapes, big drops sagging toward the bottom, and the inner blur down from 0.009 to 0.002. The drop count, life and "rain drops do not run" rules stayed, and so did the cost.

## The drop map holds height, so the material can rebuild a sphere

Each drop is drawn additively into a drop map as `q = 1 - d²`, where `d` is the distance from the drop's centre over its radius. That is the height of a hemisphere, squared, and it is enough to reconstruct everything the material needs:

- the outward direction, against the slope of `q`
- `d` itself, since `d = sqrt(1 - q)`
- a sphere normal `(outward * d, sqrt(q))`

The material runs after tonemapping. Water goes into the red channel and blood into green; their sum is `q`, and green over the sum is the blood share.

```hlsl
// FIELD: the map holds q = 1 - d^2 per drop
float q = c.r + c.g;
float2 g = float2(r - l, d - u);                 // slope of q (per two texels)
float2 o = -g / max(length(g), 0.00001);         // outward from the drop centre
return float4(o * sqrt(saturate(1.0 - q)), q, c.g / max(q, 0.0001));
```

### Why the refraction offset has to be bigger than the drop

The new tap samples the scene at `UV - outward * d * Refraction`, corrected for the screen's aspect ratio. A pixel near the drop's top edge samples a point below the centre, a pixel near the bottom samples above it. If `Refraction` is larger than the drop's radius on screen, the sample point always crosses the centre, so the whole drop shows the scene around it upside down. I set it to 0.08 of the screen height, which is larger than any drop. Big drops come out less minified than small ones.

```hlsl
// TAP: tiny lens; Refraction > drop radius = inverted, smaller image
float m = saturate(F.z * Edge);
float2 a = float2(Texel.x / Texel.y, 1.0);
float2 d = float2(dx, dy) * a;
return UV - F.xy * a * Refraction * m * (1.0 - BM) + d * Blur * m + d * BlobBlur * BM;
```

With the old 1 / radius² strength, the offset passed the radius only for small drops. That is why small drops flipped and large ones did not.

On a bright test map the effect is easiest to see against the sky: each drop shows a piece of the ground at its bottom.

<figure>
  <img src="/blog/pseudo-lens-water-01.jpg" alt="Drops against the sky before (left) and after (right): after the change the ground shows inverted in the lower part of each drop, with a thin dark rim." loading="lazy">
  <figcaption>Drops against the sky before (left) and after (right): after the change the ground shows inverted in the lower part of each drop, with a thin dark rim.</figcaption>
</figure>

### Rim, highlight and edge

With the normal in hand, the rest is three short terms:

- highlight: `pow(N.L, SpecPower)` with the light placed above and a little to the left
- rim: `pow(1 - sqrt(q), RimPower) * RimDark`, dark where the surface turns away
- edge: `saturate(q * Edge)` with `Edge` at 25, so the drop ends in about one screen pixel instead of a soft falloff

The pass still takes the same 9 scene taps and 5 drop map samples as before.

```mermaid
flowchart LR
  A[Rain / burst / pool exit] --> B[CPU drops: pos, radius, seed, life]
  B --> C[Canvas: atlas cell per drop, additive q into drop map R / G]
  C --> D[Post process material after tonemapping]
  D --> E[field: outward x d, q]
  E --> F[9 taps: inverted sample + 0.002 blur]
  E --> G[normal: highlight + fresnel rim]
  F --> H[final colour]
  G --> H
```

## Irregular and sagging shapes from a 2 x 2 atlas

The old drops were plain ellipses. The drop texture became a 2 x 2 atlas with 64 px cells, each holding `q` for one shape. The radius wobbles with a second and third harmonic of 2.5 to 3.5 %. Two cells are round; the other two sag, with the radius up to 14 or 20 % larger in the lower half and the thickest point a little below the middle.

```cpp
const float CentreY = S.Sag * 0.35f;	// thickest point a little below the middle
const float Theta = FMath::Atan2(DY, DX);	// y down: sin > 0 = lower half
const float Radius = 0.86f * (1.f + S.A2 * FMath::Cos(2.f * Theta + S.P2) + S.A3 * FMath::Cos(3.f * Theta + S.P3)
	+ S.Sag * FMath::Max(0.f, FMath::Sin(Theta))) / (1.f + S.Sag);
const float Q = FMath::Max(0.f, 1.f - (DX * DX + DY * DY) / FMath::Square(Radius));
```

Drops above a size threshold (0.0095, the same value that decides which burst drops can run) use a sagging cell. Each drop's seed picks the cell and mirrors it half the time, so four cells give eight shapes.

Two precision details mattered. The atlas is 16-bit float (`PF_FloatRGBA`): at 8 bits the refracted image in the drop's centre came out in visible steps, because the refraction reads the slope of `q` and the steps in `q` become steps in the image. And the drop map went from 540 to 1080 lines (1920 x 1080 RGBA16f, 16 MB of video memory instead of 4 MB) so the edge and rim are one screen pixel sharp at 1080p. The post-process cost does not depend on the map size; only the memory does.

Rain also makes real drops again, from their own spawn rate. The blob path from the rain rework is still in the code with its rate set to 0, so it can come back next to the drops if I want it.

<figure>
  <img src="/blog/pseudo-lens-water-02.jpg" alt="Rain on the lens on the dark red map, before (left) and after (right): before, the blobs are too faint to see; after, a drop shows its rim and highlight." loading="lazy">
  <figcaption>Rain on the lens on the dark red map, before (left) and after (right): before, the blobs are too faint to see; after, a drop shows its rim and highlight.</figcaption>
</figure>

## Fewer drops, a little bigger, and drying without shrinking

In the first version a drying drop shrank to 30 % of its size over the last 35 % of its life. The second pass changed the amount and the drying:

- rain from 6 to 3 drops per second, bursts from 14-80 to 7-40 drops
- radii about 1.25 times larger (rain 0.009-0.017, big drops 0.020-0.034)
- a drop keeps its size and fades out over the last `FadeOutSeconds` (0.7 s) of its life, with refraction, rim and highlight reaching 0 together

<figure>
  <img src="/blog/pseudo-lens-water-03.jpg" alt="A water burst on the bright test map with the first pass (left) and the second (right): half as many drops, slightly larger." loading="lazy">
  <figcaption>A water burst on the bright test map with the first pass (left) and the second (right): half as many drops, slightly larger.</figcaption>
</figure>

### Where the fade strength goes when alpha is not available

The fade needs one more number per pixel. The canvas additive blend I draw drops with writes RGB only, so alpha was not an option. The red and green channels have to keep the full shape, because the material rebuilds the sphere and the refraction from `R + G`; scaling them down would make the drop smaller, which is what I was trying to avoid.

So the strength goes into blue as `shape x strength`, and the material divides it back out: `strength = B / (R + G)`. Where two drops overlap, their strengths average. The old blobs, which were off, moved to negative blue, so the option survives without a second render target (the 16-bit float map keeps the sign).

```cpp
float UPseudoLensDropsComponent::FadeFor(const FDrop& Drop) const
{
	const float FadeTime = FMath::Max(FMath::Min(Data->FadeOutSeconds, Drop.Life), KINDA_SMALL_NUMBER);
	return FMath::SmoothStep(0.f, 1.f, FMath::Clamp((Drop.Life - Drop.Age) / FadeTime, 0.f, 1.f));
}
...
const float Strength = FadeFor(Drop);
const float Diameter = 2.f * Drop.Radius * Size.Y;	// was x Lerp(0.3, 1, sqrt(Wet))
const FLinearColor Color = Drop.Liquid == EPseudoLensLiquid::Blood ? FLinearColor(0.f, 1.f, Strength, 1.f) : FLinearColor(1.f, 0.f, Strength, 1.f);
```

### Cross-fade the whole drop, not just the refraction

The obvious way to fade would be to scale the refraction offset by the strength. That goes wrong here: once the offset drops below the drop's radius, a half-faded drop stops flipping and starts magnifying, which is the foggy look I had just removed. Instead the material takes one extra scene sample at the pixel itself and blends the finished drop (refraction, tint, rim, highlight) toward that plain sample by the strength:

```hlsl
// COMBINE: the whole drop (refraction, rim, highlight) cross-fades to the plain image P
float3 drops = lerp(P.rgb, lerp(water, bloodCol, blood) + spec * (1.0 - 0.6 * blood), BM.y);
```

I stepped a single test drop with the lens time frozen and read its strength from the log: 1.00, 0.88, 0.61, 0.29 and 0.06 at 1.00, 1.45, 1.60, 1.75 and 1.90 s of a 2 s life. The outline stays the same size and the drop is gone at 2.0 s.

<figure>
  <img src="/blog/pseudo-lens-water-04.jpg" alt="One drop fading over its last second: the outline keeps its size while the flipped image, rim and highlight fade to the plain background." loading="lazy">
  <figcaption>One drop fading over its last second: the outline keeps its size while the flipped image, rim and highlight fade to the plain background.</figcaption>
</figure>

A physically drying drop would also flatten, so its image would flip less. I left that out for now; the drop just turns transparent.

## Every number in one data asset, live in PIE

Before this pass, the amounts lived in a data asset and the look in a material instance. Now the look values (refraction, inner blur, edge sharpness, rim darkness and power, highlight strength and tightness, water tint, blood colour and density, and the blob settings) are fields on the same data asset as the rain rate, sizes, life and fade. The lens component pushes them into its material instance dynamic.

For live editing, the component hashes the 18 look floats every tick and re-applies them when the hash changes. The data asset in PIE is the same object as in the editor, so editing a field in the details panel reaches the next frame: when I set the highlight strength to 2.0 while playing, the "look re-applied" log line came 9 ms later. Simulation values were already read from the asset every tick. Only the map height still needs a new play, since it decides the render target size.

I kept every property name and changed only categories, display names, tooltips (with unit and default) and clamp and slider ranges. Renaming would have needed redirects; this way existing values load as before. The catch is that editing the parent material instance no longer changes the game, because the data asset overrides it at runtime. The tooltip says so.

## Frame time and the multiplayer check

On the dark map, 1080p at High, the lens post process cost 0.38 ms on the GPU before and after the first pass (0.29 ms with the lens off). Average frame times over three views:

| Run | start | battle | mid2 |
|---|---|---|---|
| before (blobs) | 15.79 ms | 14.66 ms | 14.92 ms |
| first pass | 16.04 ms | 15.18 ms | 15.07 ms |
| first pass, 2nd run | 16.20 ms | 15.10 ms | 14.98 ms |
| lens off | 15.67 ms | 15.20 ms | 14.91 ms |
| second pass (fade) | 15.80 ms | 15.26 ms | 15.00 ms |

The "before" battle view was faster than the lens-off run, so the noise on that view is about ±0.5 ms. The extra scene sample of the fade is inside it.

Lens drops are local to each camera. In a listen server session with one client on a test map, both cameras created their own drop map and collected rain on their own (12 and 11 drops after about 10 s in the first pass). In the second pass a burst on the client gave the client 30 drops while the host stayed at 6. After 6 s of rain the new rate left 12 and 11 drops on screen against 24 and 22 with the old values, half as many, as intended.

## Making your own lens drops read as water

If your screen-space drops look like smudges, check these in order:

1. **Does every drop flip the image?** Compare your refraction offset with the drop's on-screen radius. An offset that scales with 1 / radius² flips only small drops. A constant offset larger than the biggest drop flips all of them.
2. **Store height, not a blurred mask.** With `q = 1 - d²` per drop you can rebuild the outward direction and a sphere normal in the material, which gives you a rim (`1 - N.z`) and a highlight for a few instructions.
3. **Keep the edge sharp.** A steep `saturate(q * k)` edge and a drop map at screen resolution separate the drop from the scene. Use a 16-bit float map if the refraction reads the slope of the height; 8 bits shows as steps in the image.
4. **Fade by cross-fading to the plain scene, not by shrinking or weakening the refraction.** If your blend only writes RGB, pack the strength as `shape x strength` into a spare channel and divide it back out.
5. **Put look values next to the simulation values** in one data asset and re-apply them when a hash of them changes, so you can tune them while the game runs.
