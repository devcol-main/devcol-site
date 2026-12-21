---
title: "Niagara GPU Rain in UE5 That Stays Out of Buildings: Depth-Buffer Collision With Visible Splashes, Kill Occluded Off, and No-Rain Boxes Passed to the Material Through a Material Parameter Collection"
description: "A rebuild of camera-following Niagara GPU rain in UE5: droplet sprites instead of hairlines, splashes that live 0.22 s after depth-buffer collision (collision aging had killed them in 0.03 s), Kill Occluded turned off because it thinned the rain behind every tree, and indoor areas masked in the material from 8 boxes written to a Material Parameter Collection. Light and Heavy presets, counts and frame times included."
date: 2026-12-19
publishAt: 2026-12-19
workedOn: 2026-11-13
track: "Rain presets and indoor rain"
category: "Build Logs"
sidebar: "Rain Presets and Indoor Rain"
image: /blog/pseudo-rain-c.jpg
outline: deep
tags: [UE5, Niagara, VFX, Materials, Rendering, Performance]
---

# Niagara GPU Rain in UE5 That Stays Out of Buildings: Depth-Buffer Collision With Visible Splashes, Kill Occluded Off, and No-Rain Boxes Passed to the Material Through a Material Parameter Collection

Camera-following rain in Niagara is easy to start and hard to make look right. My first version drew thin lines, killed its splashes before anyone could see them, thinned out behind every tree, and fell straight through the roof of the one interior on the map. This post goes through the rebuild: what each of those problems came from, and the fix for each. The short version: give the drop a real texture, turn off collision aging so a landed drop can live as a splash, turn off Kill Occluded, and hide rain indoors in the material with a few boxes passed through a Material Parameter Collection instead of trying to kill particles in Niagara.

<figure>
  <img src="/blog/pseudo-rain-c.jpg" alt="Heavy rain over a dark red forest floor: short bright drops fall around the player, with lit streaks against the black background." loading="lazy">
  <figcaption>The Heavy preset in the opening map: short droplet sprites with a bright rim instead of long thin lines.</figcaption>
</figure>

## What the first rain got wrong

The opening map of PSEUDO, my third-person action RPG, has a storm: a weather actor that runs a Niagara rain system around the camera, plus drops on the camera lens. The first rain drew 1 to 1.6 cm wide sprites about 50 cm long. In a dark, heavily graded scene they read as scratches on the screen, not as rain. It spawned about 40 000 drops a second, about 50 000 alive, from a band 6 to 26 m above the camera, so most of them died in mid air before anyone saw them. And it cast shadows.

<figure>
  <img src="/blog/pseudo-rain-01.jpg" alt="The old rain in the same spot: a few long, thin vertical white lines over the dark scene." loading="lazy">
  <figcaption>Before: the old rain as long hairlines that read as scratches.</figcaption>
</figure>

I wanted two presets, Light (the default) and Heavy, that look like drops, cost no more than the old rain, and stay out of the interior.

## Drops that look like drops

I studied two Cascade rain systems from a VFX pack in the project. They turned out to be point drippers (sphere spawners with CPU collision events for the splashes), which is the wrong shape for rain that follows the camera. Their look lived in the textures, so I copied only those and kept my own camera-following GPU emitter, now as two copies, `NS_Rain_Light` and `NS_Rain_Heavy`.

The new drop material draws a droplet atlas on short sprites aligned to the velocity: 2.6 × 24 cm for Light and 2.8 × 32 cm for Heavy. The atlas holds six droplet shapes in a 3 × 2 grid, with the rim in the red channel, body shading in green and the mask in blue, plus a normal map. The material picks a cell per particle from its random value, draws a bright rim over a darker body, and adds a 2D-offset refraction from the droplet normal. It also brightens with the lightning flash and fades out anything closer than 60 cm, so no drop fills the screen.

It's unlit, with a brightness of 4. The map is dark, and lit translucency would pay per-pixel lighting for thousands of sprites and still come out black. Below about 3 the drops disappeared: the first test runs looked like there was no rain at all.

## Splashes that never had time to exist

Drops collide with the depth buffer, so they stop on whatever surface the camera can see. A drop that comes to rest there should turn into a splash. The old stack had splashes, but nobody had ever seen one. The cause was the collision module's Age Colliding Particles option: it aged a drop 25 times faster after its first hit, so it died about 0.03 s after landing.

I turned collision aging off and gave the splash its own clock. In the emitter, one update expression starts a splash age once the drop has slowed down on a surface, another grows an upright crown sprite and kills the particle after 0.22 s by writing its age past its lifetime:

```python
# update 1: the splash age starts once the drop has slowed down on a surface
'float4((age > 0 || length(Particles.Velocity) < 400) ? age + Engine.DeltaTime : 0, cell, 0, 0)'
# update 2: crown size grows, sprite upright, pivot low, killed after SPLASH_TIME
'age > 0 ? float2(32, 26) * (0.55 + 0.45 * saturate(age / 0.22)) : float2(2.8, 32) * lerp(0.7, 1.3, Particles.MaterialRandom)'
'age > 0.22 ? 1000.0 : Particles.Age'
# update 3 (last): Particles.NormalizedAge = age  -> material ParticleRelativeTime
```

Getting the splash age into the material took a detour. A dynamic material parameter written to the emitter from a script never reached the material; it read its default of 1, which drew nothing. What did work: the last update module overwrites `Particles.NormalizedAge` with the splash age, which the material reads as `ParticleRelativeTime`. Niagara recomputes the real normalized age at the start of the next update, and the color scale module already used it before my overwrite. The droplet cell comes through `ParticleRandom`.

In the material, the same sprite is a drop when the age is 0 and a splash after that:

```hlsl
float age = RT;                                   // splash age (Niagara writes it into NormalizedAge)
float splash = age > 0.0001 ? 1.0 : 0.0;
float cell = floor(Rnd * 5.99);                   // one of the 6 droplet shapes
float2 cuv = (UV + float2(fmod(cell, 3.0), floor(cell / 3.0))) / float2(3.0, 2.0);
float3 d = Texture2DSample(Drop, DropSampler, cuv).rgb;   // r rim, g body, b mask
float t = saturate(age / SplashTime);
float sa = Texture2DSample(Splash, SplashSampler, UV).a * (1.0 - t * t);
float near = saturate((Depth - NearFade) / max(NearFadeLength, 1.0));
float a = lerp(d.b * DropOpacity, sa * SplashOpacity, splash) * Alpha * Mask * near;   // Mask = 0 inside a NoRain box
```

<figure>
  <img src="/blog/pseudo-rain-04.jpg" alt="Debug view: white crown-shaped splashes scaled up to 100 cm scattered across the forest floor where drops landed." loading="lazy">
  <figcaption>Splash debug view with the crowns scaled to 100 cm to show where drops land; in game they're 24 to 32 cm.</figcaption>
</figure>

### Kill Occluded thinned the rain

The old emitter also had Kill Occluded on, which kills a particle the moment the depth buffer says it's behind something. In a forest that's almost every drop at some point: each one that passed behind a trunk or a branch died, and the rain thinned to a few streaks. I turned it off and kept the depth collision. That brings back one case Kill Occluded was covering, rain seen falling under a roof from below, and the no-rain boxes below handle that.

## Keeping rain out of the interior

The map has one real interior: a tall tower around the boss room, with rock walls 22 to 35 m out and a cap without collision. Rain fell all the way down inside it, because neither the depth buffer nor the shelter trace that stops lens drops can see that cap. To find other roofed areas I ran a 500 cm grid of up and down traces over the route; the only roofs were tree canopies, ledges over the void and tall arches, so the tower was the only place that needed covering.

I didn't try to kill drops inside volumes in Niagara. Box tests in a Niagara expression ran into a large-world-coordinates position problem I had hit before on this emitter, and each box would need several user parameters. A pixel shader can test a handful of boxes cheaply, and it hides the splashes on indoor floors at the same time. So the mask lives in the material.

There's a new no-rain volume actor: a box that can only rotate by yaw, with an editor-only outline. Every 0.2 s the weather actor sorts these volumes by distance to the camera and writes the nearest 8 into a [Material Parameter Collection](https://dev.epicgames.com/documentation/unreal-engine/using-material-parameter-collections-in-unreal-engine), two vectors per box. The yaw rides in the fourth component as its cosine and sine:

```cpp
Sorted.Sort(...by DistanceTo(camera)...);
for (int32 Slot = 0; Slot < PseudoWeather::NoRainSlots; ++Slot)
{
	FLinearColor Center(0.f, 0.f, 0.f, 1.f), Extent(0.f, 0.f, 0.f, 0.f);   // empty slot: extent 0 = never inside
	if (Sorted.IsValidIndex(Slot))
	{
		Sorted[Slot].Value->GetWorldBox(BoxCenter, Yaw, BoxExtent);
		FMath::SinCos(&Sin, &Cos, FMath::DegreesToRadians(Yaw));
		Center = FLinearColor(BoxCenter.X, BoxCenter.Y, BoxCenter.Z, Cos);
		Extent = FLinearColor(BoxExtent.X, BoxExtent.Y, BoxExtent.Z, Sin);
	}
	Instance->SetVectorParameterValue(*FString::Printf(TEXT("Box%dC"), Slot), Center);
	Instance->SetVectorParameterValue(*FString::Printf(TEXT("Box%dE"), Slot), Extent);
}
```

The drop material tests its position against the 8 boxes and sets `Mask` to 0 inside any of them, for drops and splashes alike. Drops still simulate inside a volume; they just aren't drawn. The tower is round, so three boxes rotated 0, 30 and 60 degrees overlap into a 12-sided prism, 30 m half size and 0 to 60 m high.

<figure>
  <img src="/blog/pseudo-rain-02.jpg" alt="Inside the rock tower with the no-rain volumes moved away: rain streaks fall in front of the rock walls around the player." loading="lazy">
  <figcaption>Inside the tower with the volumes moved away: rain falls through the cap.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-rain-03.jpg" alt="The same view inside the tower with the no-rain volumes in place: no drops in the air." loading="lazy">
  <figcaption>The same view with the volumes in place, Heavy preset: no drops inside.</figcaption>
</figure>

When the camera is inside a volume, the weather also treats it as sheltered: no new drops on the lens, and the rain loop sound drops to 35 %.

## Presets, counts and cost

The preset is a replicated enum on the weather actor, default Light, switchable from code or with a console command. A weather data asset holds each preset's system, intensity and loop volume: Light uses intensity 0.55 and loop 0.32, Heavy 1.0 and 0.5.

The emitter is one GPU sprite emitter with no lights and no shadow casting, an unlit translucent material with 5 texture samples and 8 box tests, and fixed bounds. It spawns in a cylinder 2.5 to 11.5 m above the camera, 12 m wide for Light and 15 m for Heavy, with lifetimes of 1.2 to 1.7 s. Offscreen drops die after 1 s.

- Light: 16 000 drops/s × 0.55 = 8 800 drops/s, about 9 000 alive.
- Heavy: 24 000 drops/s, about 25 000 alive.
- Old rain: about 40 000/s, about 50 000 alive.

Frame times at 1080p High, average / 95th percentile in ms, editor closed:

| View | No rain | Old rain | Light | Heavy |
|---|---|---|---|---|
| start | 15.93 / 17.91 | 15.82 / 17.82 | 15.75 / 18.67 | 16.44 / 18.51 |
| mid1 | 13.26 / 15.74 | 13.32 / 15.61 | 13.17 / 15.63 | 13.93 / 16.24 |
| battle | 15.04 / 17.43 | 14.92 / 17.29 | 14.90 / 17.23 | 15.54 / 18.12 |
| mid2 | 14.79 / 17.25 | 15.17 / 18.06 | 15.01 / 17.41 | 15.33 / 17.55 |
| portal | 14.32 / 16.62 | 14.72 / 17.04 | 14.64 / 17.00 | 14.89 / 16.74 |

Light costs the same as the old rain and is within run noise (about ±0.3 ms) of no rain. Heavy adds 0.2 to 0.7 ms over Light. Every view averages under 16.67 ms, Heavy at the start included.

The lens drops changed too: rain drops on the lens no longer run down (drops from walking out of a pool still do), there are fewer of them (6 a second instead of 14), they're bigger, and the blur inside each one uses 9 taps instead of 5.

## Checklist for your own camera-following rain

- **Aged collisions kill splashes.** If your rain has splashes nobody sees, check Age Colliding Particles on the collision module.
- **Kill Occluded is wrong for rain in a forest.** Every trunk and branch the drop passes behind kills it.
- **Lift the spawn band.** Drops that spawn far above the camera and die in mid air cost simulation and show nothing.
- **Interiors can be a material problem.** A few oriented boxes in a Material Parameter Collection, nearest to the camera, hide drops and splashes with no particle work and no per-box Niagara parameters.
- **Don't cast shadows from rain sprites**, and consider unlit drops in dark scenes.
- **Use the free per-particle channels.** If a dynamic material parameter won't arrive, `NormalizedAge` and the particle random value both reach the material.

## Not settled

The brightness and the drop and splash sizes are first guesses taken from a docked editor viewport and need a look at High in a full window. Only the tower has volumes; spots under the big arches and the stairways could get some later. Ripples on puddles need a second emitter, and an earlier attempt at that hit a compile error. Nothing was checked in a packaged build, at Medium or Low settings, or on a client, although the preset replicates the same way the rain amount already did.

Next: [the rain moved to the VFX pack's own Cascade systems, spread over the camera area, with soft lens blobs](./2026-12-23-pseudo-cascade-rain-camera-area-collision-splashes-component-property-rename).
