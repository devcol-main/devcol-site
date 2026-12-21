---
title: "Turning a Cascade Drip Effect Into Camera-Following Rain in UE5, and the Crash From Changing a Component's Type Under the Same UPROPERTY Name"
description: "How I replaced my Niagara rain with a VFX pack's Cascade drip systems in UE5: spreading each drop emitter over a 30 x 30 m square that follows the camera, one RainAmount parameter for the spawn rate, splashes from an invisible collision drop's event, and soft blurred lens blobs. Also two crashes worth knowing about: a Custom material node that sent the editor into a compile loop until the GPU ran out of memory, and a placed actor that loaded its old Niagara component into a new UParticleSystemComponent property with the same name and got null."
date: 2026-12-23
publishAt: 2026-12-23
workedOn: 2026-11-13
track: "Rain rework"
category: "Build Logs"
sidebar: "Cascade Rain Rework"
image: /blog/pseudo-rain-cascade-c.jpg
outline: deep
tags: [UE5, Cascade, VFX, Weather, Materials, Post Process]
---

# Turning a Cascade Drip Effect Into Camera-Following Rain in UE5, and the Crash From Changing a Component's Type Under the Same UPROPERTY Name

If you change a component property from one class to another and keep the property's name, actors already placed in your levels can load the old saved component into the new pointer and give you null. Rename the property. That was the crash in the middle of this rework, and it is the part most UE5 projects can run into. The rest of the post is how I turned a Cascade "drip" effect from a VFX pack into rain that follows the camera, with splashes, a single amount field per preset, and soft blobs on the lens instead of sharp drops.

<figure>
  <img src="/blog/pseudo-rain-cascade-c.jpg" alt="Heavy rain at 2.5 times the base amount: long streaks over the red-graded opening map and a soft blurred lens blob near the bottom." loading="lazy">
  <figcaption>Heavy rain at 2.5 times the base amount: more streaks, and the lens blob near the bottom is a soft blurred patch with no dark centre.</figcaption>
</figure>

## Why the rain changed again

PSEUDO's opening map has a storm run by a weather actor: rain around the camera, a rain sound, wet materials and drops on the camera lens. The previous version ([Niagara GPU rain with depth-buffer collision](./2026-12-19-pseudo-niagara-gpu-rain-depth-collision-splash-no-rain-volumes-mpc)) borrowed only the textures from two Cascade systems in a VFX pack, `P_Water_Dripping_B` for light rain and `P_Water_Dripping_A` for heavy rain, and kept my own Niagara emitter. The drops and ground splashes still looked wrong next to the reference I was aiming for. Light rain still had too many drops, and there was no single field to tune it. The lens water also needed a different look: a few large, soft, out-of-focus round blobs that fade in and out, with no rim, no highlight and no streaks.

So this time the rain uses the pack's systems themselves.

## From a point dripper to an area that follows the camera

The two Cascade systems are point drippers. They spawn drops from a small sphere and rely on CPU collision for their splashes, which is the wrong shape for rain around a moving camera. I copied both systems and every asset they depend on into the project's own VFX folder with a Python script (14 assets, 4 MB, references remapped, nothing left pointing into the pack folder), and the same script changes the copies:

- **Each drop emitter's start location spreads over a 30 x 30 m square** around the component (1500 cm each way) instead of the original point.
- **Spawn rates run on a component parameter, `RainAmount`**, so the game sets one number and every drop emitter follows it.
- **Fixed bounds cover the whole area**, so the system isn't culled when its origin is off screen.

The weather actor's rain component is now a `UParticleSystemComponent` called `RainCascade` (it was a Niagara component). Every frame it is placed a set height above the local camera. When a preset is applied, the actor sets the preset's Cascade system and `RainAmount` from that preset's Rain Intensity, and logs the switch:

```
rain preset Light (component RainCascade, system .../P_Water_Dripping_B, amount 0.50)
```

Light rain plays the `_B` copy at 0.5, heavy rain the `_A` copy at 1.0. The old Niagara systems stay on disk for A/B comparisons, unused.

<figure>
  <img src="/blog/pseudo-rain-cascade-01.jpg" alt="Light rain on the opening map: thin faint drops and one soft dark lens blob at the top left." loading="lazy">
  <figcaption>Light rain at 0.5: thin drops, and one soft lens blob at the top left (the black sphere with the white spot is the pet drone, not a drop).</figcaption>
</figure>

### Splashes from an invisible drop

The pack's splashes are a neat Cascade pattern, and I kept them as they were. Each system has an invisible CPU "dummy" drop that collides with the world. Its collision fires an event, and two other emitters listen for that event with an Event Receiver Spawn module: one spawns the crown splash, the other the flat splat on the ground. Epic's page on [Cascade event modules](https://dev.epicgames.com/documentation/en-us/unreal-engine/event-modules?application_version=4.27) covers the Event Generator and EventRcvr Spawn pair.

The downside is that splashes only appear where that dummy drop actually lands. In light rain that is about 30 a second spread over the whole 30 x 30 m square, so few land near the player. Raising the dummy's spawn rate gives more.

### Keeping it out of buildings

Inside no-rain volumes the previous rain was masked in its material through a Material Parameter Collection. I did the same here: the five copied materials (the drops, the crown, the splat and a dirt sprite) are masked by the same collection, so no drops or splashes are drawn indoors. The camera inside a volume still counts as indoors, and the rain loop is muffled as before.

<figure>
  <img src="/blog/pseudo-rain-cascade-02.jpg" alt="Heavy rain on the same view: more vertical streaks across the scene." loading="lazy">
  <figcaption>Heavy rain at 1.0 on the same view. In stills the drops are faint; they read better in motion.</figcaption>
</figure>

## Soft blobs on the lens

The lens effect is a post process material driven by a component that paints drops into a render target ([how the lens drops were built](./2026-12-13-pseudo-lens-droplets-render-target-post-process-canvas)). For rain, I removed the small drops, the big drops and the running drops, and spawn only a few large blobs instead: about one every two seconds, at most 4 at a time, 5 to 9.5 % of the screen height across, living 4 to 7 s with a 0.8 s fade in and a 2 s fade out. Drops from walking out of a pool, and blood, are unchanged.

In the material, the blob mask comes from the B channel of the drop map. Inside a blob, the nine scene taps the material already had for refraction are spread out by a `BlobBlur` parameter (kept round on a 16:9 screen), refraction is off, and the result can be darkened by `BlobDarken`.

I first set `BlobDarken` to 0.3, then turned it to 0 a little later. On the red-graded map the darkening read as a black drop. Worse, a blob shrinks from its edge while it fades, so the dark centre was the last thing left on screen. Blur only looks like water out of focus.

### The material that took the editor down

My first version of the blob blur added 16 extra scene texture taps and a Custom node with 38 inputs. It failed to compile with `Custom material Custom missing input 9 (S8)`. The editor then retried the compile in a loop for about five minutes, the process climbed to 22 GB, and the editor died with a D3D12 "Out of video memory" error (and took the IDE with it). The broken material was never saved.

The fix was to add no taps at all. The nine existing taps also do the blob blur, which brought the Custom node down to 22 inputs. I rebuilt the material headless (a commandlet run with `-nullrhi`), and it compiles cleanly in the editor.

## The crash on Play: same property name, new component class

After the C++ change, the game crashed on Play inside the weather actor's `ApplyRain`, on a null rain component.

The property had kept its old name, `RainFX`, while its type changed from a Niagara component to `UParticleSystemComponent*`. The weather actor placed in the opening map had saved its old Niagara component under that property name. On load, the saved Niagara component couldn't go into a `UParticleSystemComponent` pointer, so the pointer came out null.

Renaming the property to `RainCascade` fixed it: there is no saved data under the new name, so the placed actor gets the default subobject from the constructor.

### Checking your own project

You probably have this problem if:

- you changed the class of a `UPROPERTY` component pointer (or of the subobject it was created with) and kept the name, and
- the crash or the null only happens on actors that were already placed in a level or saved in a Blueprint, while freshly spawned actors work.

The fix that doesn't depend on any game code is to give the property a new name when its type changes. Also check for null wherever you use the component, so a stale level shows up as a log line instead of a crash.

## Sound, and rain above 1

The same day the rain sound turned out too loud. Rain Loop Volume went from 0.32 to 0.128 for light rain and from 0.5 to 0.2 for heavy rain, 40 % of the old values. A follow-up replaced the loop itself with a softer one: no bright 4 to 7 kHz hiss, a low-mid patter (band 1.4 kHz, low-pass 2.6 kHz) and a few dull droplets, at -18 dBFS RMS where the old loop was -10 dBFS.

Rain Intensity now goes from 0 to 4. It multiplies the Cascade spawn rates directly, without a clamp. Above 1 only the drops and splashes grow: the sound volume, the wetness value in the weather parameter collection and the lens blob rate all use the value capped at 1. At 2.5 the heavy rain has clearly more streaks (the cover image above), and I set it back to 1.0.

## What the runs showed

Tests ran with a listen server and one player on the opening map:

| Check | Result |
|---|---|
| Light rain uses the copy | log names the `_B` copy, amount 0.50 |
| Heavy rain uses the copy | the console switch to heavy names the `_A` copy, amount 1.00 |
| Indoors | camera inside a no-rain volume reports indoors |
| Lens material | no compile errors in the editor log |
| References into the pack folder | 0 |

Frame time in a `-game` run at 1080p High, average / 95th percentile in ms:

| View | Light | Heavy | Old Niagara rain, Light |
|---|---|---|---|
| start | 15.60 / 18.01 | 15.62 / 18.03 | 15.75 / 18.67 |
| mid1 | 12.87 / 15.19 | 12.99 / 15.27 | |
| battle | 15.00 / 17.36 | 14.61 / 16.83 | |
| mid2 | 14.86 / 17.48 | 14.90 / 17.32 | |
| portal | 14.47 / 16.77 | 14.49 / 16.78 | |
| walk | 15.56 / 18.70 | 15.82 / 19.18 | |

Every view averages under 16.67 ms. I didn't measure intensities above 1; 2.5 times the drops will cost more.

## Still open

- The drops are thin and faint against the red grade. If they read too little in motion, the options are a higher Light intensity or a smaller area (denser near the camera for the same cost).
- Few splashes land near the player in light rain.
- The no-rain check is a state flag plus a material mask only. My indoor screenshot ended up inside a wall, so I have no clean picture of it.

Related: [the first weather actor with rain, lightning and wet decals](./2026-12-13-pseudo-rain-lightning-weather-actor-wet-decals-multicast).
