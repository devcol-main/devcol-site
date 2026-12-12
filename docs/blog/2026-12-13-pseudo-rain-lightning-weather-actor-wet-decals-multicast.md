---
title: "Rain and Lightning in UE5 Without Touching the Map's Lights: GPU Niagara Rain With Depth Collision, Wet DBuffer Decals Over Pack Materials, and a Multicast Strike With Thunder Delayed by Distance"
description: "How I built a reusable storm for a UE5 level: GPU Niagara rain that follows the camera and dies under cover, two map-wide DBuffer decals that make marketplace materials look wet without copying them, a lightning flash from the weather actor's own hidden directional light, a bolt card that draws through fog, and a server-picked strike that each machine hears after distance / 343 m/s."
date: 2026-12-13
publishAt: 2026-12-13
workedOn: 2026-11-12
track: "Weather"
category: "Build Logs"
sidebar: "Rain And Lightning"
image: /blog/pseudo-storm-c.jpg
outline: deep
tags: [UE5, Niagara, Rendering, Lighting, Multiplayer, Audio]
---

# Rain and Lightning in UE5 Without Touching the Map's Lights: GPU Niagara Rain With Depth Collision, Wet DBuffer Decals Over Pack Materials, and a Multicast Strike With Thunder Delayed by Distance

This is the build log of the storm in PSEUDO's opening level. For rain, wet surfaces and lightning on a level whose materials you can't edit: keep the rain on the GPU and let it collide with the depth buffer. Make the ground look wet with decals instead of material changes. Give the lightning its own directional light, so a flash never has to restore the level's lighting. Everything lives on one actor that reads a data asset, so the next map only places the actor and picks a preset.

<figure>
  <img src="/blog/pseudo-storm-c.jpg" alt="A lightning flash held on screen: the fog lights up pink-white, the wet rocks and ground catch the light, and the bolt tip shows above the arch." loading="lazy">
  <figcaption>A flash held on screen with a test command: the fog lights up, the wet rocks and ground catch it, and the bolt tip shows above the arch.</figcaption>
</figure>

## One actor, one preset

The level is a single-player route through a red, fogged battlefield, and the boss map after it should get the same weather. So the system is one replicated actor, `APseudoWeather`, with a `Data` property that points at a preset data asset. The storm preset holds everything: rain intensity, wetness and the decal materials, the lightning interval and distance range, the flash, the bolt and the thunder sounds. A new map places the actor, sets `Data`, and sets the wet decal extent to half the map size.

The actor also answers questions for other systems: is it raining here, how hard, and is this location sheltered (an upward trace against static geometry). The camera lens effect from the [next post](./2026-12-13-pseudo-lens-droplets-render-target-post-process-canvas) uses those.

## Rain that rides above the camera

The rain is a GPU Niagara system copied out of a marketplace sample into my own folders, so nothing references the read-only pack. It spawns sprites in a 15 m cylinder that sits above the local camera. A user parameter, `User.Intensity`, scales the spawn rate of 40,000 drops per second.

The system follows the camera in the `TG_PostUpdateWork` tick group, after the camera has moved for the frame, so it doesn't lag behind at sprint or dash speed. The particles are in world space, so drops that are already falling stay where they are while the emitter moves.

Cover comes from the GPU collision module in depth buffer mode, with **Kill Occluded Particles** on: a drop that ends up behind a roof or wall the camera sees is removed. The [particle update module reference](https://dev.epicgames.com/documentation/en-us/unreal-engine/particle-update-group-reference-for-niagara-effects-in-unreal-engine) describes how the GPU collision module uses scene depth. The catch with depth collision is that it only knows what the camera sees. It worked against walls on the route, but the level has no roof on the path, so I haven't tested it under a real one.

Splashes were meant to be a second emitter. The one I added from the copied emitter compiled with a large-world-coordinates error (a `Dot` on a position type) and spawned nothing, so I dropped it. A drop that comes to rest on a surface now turns into a short flat speck, sized by its speed. Drops also spawn already falling at 900 cm/s, so a new drop reads as a streak and not a round dot.

<figure>
  <img src="/blog/pseudo-storm-03.jpg" alt="Close view in rain: streaks across the frame, wet ground reflecting the red light around the player." loading="lazy">
  <figcaption>Rain close to the camera: streaks in the air and the darker, glossy ground from the wet decals.</figcaption>
</figure>

## Wet surfaces with two decals instead of new materials

The usual way to make a level wet is a wetness parameter in the materials. Every big surface on this level uses a material from a marketplace pack: the ground, the rocks, and the trees with about 100,000 foliage instances. I don't edit pack content. Copying those master materials and their textures into my own folders would add hundreds of megabytes of Git LFS data for one parameter.

So the wet look is two map-wide DBuffer decals with my own materials. Both read `Wetness` from a material parameter collection, `MPC_Weather`:

- `M_Decal_WetGloss` pushes roughness toward 0.12.
- `M_Decal_WetDarken` pushes base colour toward a near-black tint.

Their opacity is `Wetness` times a per-material scale (0.85 and 0.35). They sort under the blood decals on the same ground. The cost is one full-screen DBuffer pass, and characters stay dry because they don't receive decals. The collection also holds `RainIntensity` and `LightningFlash`. The actor writes it in the editor world too, so the level viewport shows the wet look while editing.

<figure>
  <img src="/blog/pseudo-storm-01.jpg" alt="Game view of the arch on a hill before the weather: dry ground, fog, no rain." loading="lazy">
  <figcaption>Before: the same camera view with the weather hidden.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-storm-02.jpg" alt="Same view with the weather on: rain streaks everywhere and the ground darker and glossy." loading="lazy">
  <figcaption>After: rain, and the ground and rocks darker and glossier from the two wet decals.</figcaption>
</figure>

The limit of this approach: the decals change the whole surface evenly. Puddle masks, ripples or wetness only on upward faces would need the material-level route after all.

## A flash that never writes the level's lights

A flash brightens the scene for a moment, then has to put everything back exactly. If it raises the level's sun, sky light, fog or exposure, it has to remember and restore those values, and any bug there leaves the level a little brighter after each strike.

I avoided that by giving the weather actor its own directional light. Between strikes it is hidden at 0 lux. During a strike it peaks at 40 lux in 3 pulses over 0.6 s. When the flash ends, the light goes back to 0 and hidden, the bolt hides, and the collection's `LightningFlash` returns to 0. The level's own lights are never written, so there is nothing to restore:

```cpp
if (FlashTime > Data->FlashDuration + 0.3f)
{
	// End: light hidden at 0, bolt hidden, collection flash 0 (the map's own lights were never changed)
	FlashLight->SetIntensity(0.f);
	FlashLight->SetVisibility(false);
	Bolt->SetVisibility(false);
	SetCollectionScalar(PseudoWeather::LightningFlash, 0.f);
	return;
}
FlashLight->SetIntensity(Data->FlashIntensity * Envelope);
```

The light has `ForwardShadingPriority = 1`, so during the flash it is the directional light that lights the volumetric fog. That's what makes the fog glow pink-white in the cover shot. While it's hidden, the sun keeps that role, and the engine's warning about several directional lights competing went away. The flash light casts no shadows and draws no sun disc in the sky.

## A bolt that shows through the fog

The level has a fog wall that limits the view to about 30 m, and strikes land 40-1000 m away. With a normal depth test the bolt card was always behind fogged trees. I tried it at 90 m and 150 m and it never showed. The bolt material now has the depth test off and no fog. To stop it drawing over the player and the trees right in front, it multiplies its emissive by a `NearMask` from scene depth:

```python
mat.set_editor_property("disable_depth_test", True)
depth = MEL.create_material_expression(mat, unreal.MaterialExpressionSceneDepth, -450, 650)
near = _scalar(mat, "NearMask", 2500.0, -450, 800)          # emissive x saturate((SceneDepth - NearMask) / NearMaskFade)
```

Anything nearer than 25 m hides the bolt, and anything farther doesn't. Only strikes within 200 m draw a bolt at all, about 1 in 6. The rest are a flash and thunder. The bolt texture is a generated placeholder with two variants in the red and green channels.

## One strike, heard at each player's own distance

The level is single-player, but the actor is a normal replicated actor and always relevant, so co-op works the same way. The server picks a strike every 8-20 s, within ±70° of the host's view direction and 40-1000 m away. It sends the point and a random seed in one unreliable multicast. Everything else runs locally on each machine:

```cpp
void APseudoWeather::MulticastStrike_Implementation(FVector_NetQuantize Location, int32 Seed)
{
	const float Distance = FVector::Dist2D(ViewLoc, Location);          // this machine's own camera
	// flash pulses from Seed -> UpdateFlash drives FlashLight (own light, hidden at 0 lux afterwards)
	// bolt card if Distance <= BoltMaxDistance
	Thunder.TimeLeft = Distance / Data->SpeedOfSound;                 // sound arrives later
}
```

Every player sees the same flash pattern, because it comes from the seed. Each one hears the thunder after `distance / 343 m/s` measured from their own camera. There are three thunder files: a near crack, a mid rumble and a far rumble, picked by distance, with the pitch between 0.85 and 1.0. The rain loop and thunder are synthesized placeholders, so nothing is taken from a pack. Timing uses the world delta. When the game slows time, the Niagara rain slows anyway, so the flash and thunder slow with it.

## What testing showed

- Strikes every 8-20 s with log lines like `Strike N at ...: 65 m away, flash 0.99, bolt yes, thunder in 0.19 s`. The thunder was logged 0.19-1.88 s after each strike, which is distance / 343.
- With a listen server and one client: 5 strikes, each logged on both machines at the same point (within network quantization) with the same thunder delay.
- Cost at 1080p High, weather off vs on, average over six camera views: +0.25 to +1.07 ms. Two views off the main route went past the 16.67 ms budget with rain, and one of them was already over without it.

Not covered yet: a real roof, a packaged build, Medium and Low quality, and slowed time during a strike. I checked the thunder and rain audio from the log only, without listening.

## A storm setup you can reuse

- Keep the lightning on a light you own. A hidden directional light at 0 intensity costs nothing, and a flash then has nothing to restore. Give it the higher forward shading priority if you want it to light volumetric fog.
- For a wet look on materials you can't edit, use a DBuffer decal per property (roughness, base colour) driven by one collection parameter. Keep characters out with `bReceivesDecals`.
- GPU rain with depth-buffer collision and kill-occluded needs no collision setup, but it only knows what the camera sees.
- Replicate the event, not the effect: a point and a seed in one multicast, with distance-based timing worked out locally.
- If a sky effect has to show through heavy fog, turn off its depth test and mask it by scene depth near the camera.

Related: [the house look post](./2026-12-08-pseudo-post-process-house-look-camera-owns), which explains why the weather doesn't edit the level's post process, and [the blood puddle decals](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace) that sit on top of the wet decals.
