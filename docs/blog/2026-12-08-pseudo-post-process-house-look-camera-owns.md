---
title: "One Post Process Look for Every Map in UE5: Camera PostProcessSettings Win Over Volumes, Map Volumes Keep Only Exposure and Grading, and Histogram Exposure Bands of Target ± 1.5 EV"
description: "How I gave a UE5 game one consistent image across 15 maps: bloom, lens flare, vignette, chromatic aberration, grain, motion blur, local exposure and sharpen moved onto the player camera (its PostProcessSettings blend after every volume), map post process volumes stripped to exposure, color grading and rendering switches by a re-runnable editor script, Auto Exposure Histogram bands measured with VisualizeHDR, and temporary camera effects that restore the camera's archetype value instead of clearing the override."
date: 2026-12-08
publishAt: 2026-12-08
workedOn: 2026-11-11
track: "Post process standard"
category: "Build Logs"
sidebar: "House Look on the Camera"
image: /blog/pseudo-house-look-c.jpg
outline: deep
tags: [UE5, Post Process, Rendering, Exposure, Tools]
---

# One Post Process Look for Every Map in UE5: Camera PostProcessSettings Win Over Volumes, Map Volumes Keep Only Exposure and Grading, and Histogram Exposure Bands of Target ± 1.5 EV

PSEUDO's maps were built on top of different marketplace packs, and each pack brought its own post process volume: its own bloom, grain, vignette, lens flare and sharpen material. Walking from one map to the next changed the look of the game. Below is the rule I set to fix that and how it is enforced. In one line: put the "look" settings on the player camera's `PostProcessSettings`, because the camera blends after every post process volume and therefore wins on every map; leave the map volumes only exposure, color grading and rendering switches.

<figure>
  <img src="/blog/pseudo-house-look-c.jpg" alt="The opening map after the change: the player and the drone in pale teal fog in front of a stone arch, clean edges and no grain." loading="lazy">
  <figcaption>The opening map with the camera-owned look: no grain, no dark fog at the edges, highlights held back.</figcaption>
</figure>

## Who owns which setting

| Owner | Settings |
|---|---|
| Player camera | Bloom, lens flare, vignette, chromatic aberration (scene fringe), film grain, motion blur, local exposure, sharpen |
| The map's unbound post process volume | Exposure (method, Min / Max EV100, compensation) and color grading (LUT, saturation, contrast, white balance, film curve) |
| The same volume, but not "look" | Rendering switches: GI and reflection method, Lumen quality, ray tracing, AO, translucency |
| Nobody | Depth of field and blendable materials from packs (sharpen and grain materials) |

The reason this works is the blend order. Unreal blends the project defaults, then unbound volumes, then bound volumes, and the camera component's own post process settings last. Any field the camera overrides beats every volume in every map. The look also becomes identical in multiplayer without any replication: each machine renders its own local camera.

```mermaid
flowchart LR
  A[Project defaults] --> B[Map unbound volume<br/>exposure + grading + rendering]
  B --> C[Bound volumes<br/>same groups only]
  C --> D[Player camera<br/>house look]
  D --> E[Temporary camera effects<br/>dice vignette, fall warning, sprint]
  E --> F[Final image]
```

I kept the Lumen and AO overrides in the map volumes. They change how a map renders, not how it is graded, and some maps need them off.

## The values on the camera

The settings are written in C++ in one function, called from the player character's constructor on the follow camera, so a Blueprint child inherits them as its defaults:

```cpp
Settings.bOverride_BloomMethod = true;
Settings.BloomMethod = BM_SOG;
Settings.bOverride_BloomIntensity = true;
Settings.BloomIntensity = 1.0f;
Settings.bOverride_BloomThreshold = true;
Settings.BloomThreshold = 1.0f;
// ... lens flare 0, vignette 0.4, fringe 0, grain 0
// ... motion blur 0.5 / max 2 / target fps 30
// ... local exposure 0.9 / 1.0 / 1.0, sharpen 0.5
```

| Setting | Value | Why |
|---|---|---|
| Bloom method | Standard (Gaussian) | The packs used FFT convolution bloom at 2.0, which cost GPU time and smeared the fog |
| Bloom intensity / threshold | 1.0 / 1.0 | Only values above white glow, so emissives and VFX glow while lit surfaces and fog stay clean |
| Lens flare | 0 | No ghost sprites |
| Vignette | 0.4 | The engine default strength, for framing only |
| Chromatic aberration, grain | 0 | Clean edges and a clean image |
| Motion blur amount / max / target fps | 0.5 / 2 % / 30 | Capped so fast camera turns stay readable |
| Local exposure highlight / shadow contrast | 0.9 / 1.0 | Emissives keep detail, shadows stay deep |
| Sharpen | 0.5 | Replaces the packs' sharpen material |

The mood target was a clean image with controlled highlights and no pack lens dirt. The cost went down slightly: on the opening map at 1080p High over 1100 frames, the frame went from 16.52 ms (GPU 15.23) to 15.98 ms (GPU 14.80); on a second map from 12.12 (10.96) to 11.93 (10.91).

<figure>
  <img src="/blog/pseudo-house-look-01.jpg" alt="The same view before the change: darker, grainier, with the fog darkening toward the edges." loading="lazy">
  <figcaption>The same view with the pack's volume look: vignette 0.8, FFT bloom 2.0, grain 1.0, chromatic aberration 0.45 and a sharpen material.</figcaption>
</figure>

The new image is paler and flatter than the pack look. Whether that is too flat was left open. If a map needs more contrast, it gets it through grading in its own volume, which is one of the jobs the volume still has.

## Exposure bands measured per map

Exposure stays a map setting, because a dark forest and a lit arena should not meter the same. The standard is:

- Metering mode **Auto Exposure Histogram**.
- **Min / Max EV100 = target ± 1.5**, with Max never above 12 (a range limit I had hit earlier with Lumen's cached lighting).
- The target is the EV100 the map was shown at before the change: played at High, 1920x1080, `ShowFlag.VisualizeHDR 1`, read at the start view.

A band of three stops lets the eye adapt between rooms without the image pumping, and centering it on the old value means no map jumps in brightness. Where the old min/max range had been clamping the exposure, I recomputed the exposure compensation so the start view stayed exactly as bright: new bias = old bias − (old applied EV − new applied EV). On the opening map the pre-exposure value went from 1.548 to 1.541, so the same brightness. Three maps needed this; the others got no compensation at all.

## A script that strips the volumes

Doing this by hand in 14 maps would drift the next time a pack is imported, so it is an editor Python script run as a commandlet with the editor closed. For each map in its target list it:

1. Removes every look override and every blendable from the map's post process volumes.
2. Sets the histogram band from the measured target.
3. Adds an unbound `PPV_Exposure` volume where a map has none, which ten of them needed.

It is re-runnable. A map with a hand-tuned grade can be skipped so a re-run does not reset it, which happened later with the opening map. A comparison map, a backup map from a pack, a demo map and the transition map were left out on purpose.

For a new map the steps are written down: one unbound volume named `PPV_Exposure`, measure the EV100 with `VisualizeHDR`, set the band, put grading in the same volume if the map needs a mood, and never set bloom, flare, vignette, aberration, grain, motion blur, local exposure, depth of field or blendables in a map volume. The camera overrides them anyway, and they only confuse whoever opens the volume next.

## Temporary camera effects give the value back

Some gameplay effects write to the camera's post process: holding a dice roll darkens the edges with a vignette, and a long fall shows a warning. Before, they ended by clearing the override (`bOverride_VignetteIntensity = false`). With the house look on the camera, that would drop the 0.4 vignette and fall back to whatever the map volume says.

They now copy the field back from the camera's archetype, which is the Blueprint camera carrying the house look:

```cpp
const UCameraComponent* Defaults = Cast<UCameraComponent>(Camera->GetArchetype());
if (!Defaults)
{
	Defaults = GetDefault<UCameraComponent>();
}
const FPostProcessSettings& From = Defaults->PostProcessSettings;
FPostProcessSettings& To = Camera->PostProcessSettings;
To.bOverride_VignetteIntensity = From.bOverride_VignetteIntensity;
To.VignetteIntensity = From.VignetteIntensity;
To.bOverride_SceneFringeIntensity = From.bOverride_SceneFringeIntensity;
To.SceneFringeIntensity = From.SceneFringeIntensity;
```

Reading the archetype means the restore follows any later change to the house values without a second copy of the numbers. The sprint effect, which blends its own post process over the look, was checked in play: a three-second sprint reached 1050 speed with its blur visible on top of the house look.

<figure>
  <img src="/blog/pseudo-house-look-02.jpg" alt="The player sprinting past a stone pillar with radial speed blur at the screen edges, in the teal fog." loading="lazy">
  <figcaption>Sprinting in play: the sprint's own edge blur still blends over the camera's house look.</figcaption>
</figure>

## What was not covered

- The dice vignette and the fall warning after the restore change were checked as code only, not in play.
- After screenshots exist for six of the edited maps; the other nine have only before shots.
- Only High scalability was looked at, not Low, Medium or Epic.
- The opening map's grade used a LUT from a pack folder that is not in the repository, so it would have been lost in a cooked build. A later pass replaced it with the map's own grade in its volume.

## Applying the same split in your project

1. Check what each map's post process volumes override. If different maps set bloom, grain, vignette or sharpen differently, your game does not have one look.
2. Move those settings to the player camera component (in C++ or on the Blueprint camera). The camera's settings blend after every volume.
3. Strip them from the volumes, keep exposure, grading and rendering switches there, and do it with a script so it can be re-run.
4. Measure each map's current EV100 with `ShowFlag.VisualizeHDR 1` and give it a histogram band around that value, so nothing changes brightness on the day you switch.
5. Any effect that temporarily writes a camera post process field should restore the camera's default value, not turn the override off.

Related: two later effects follow the same rule and leave the map's volumes alone: [the rain and lightning weather actor](./2026-12-13-pseudo-rain-lightning-weather-actor-wet-decals-multicast) and [the lens drops post-process material](./2026-12-13-pseudo-lens-droplets-render-target-post-process-canvas).
The [lighting presets for the first map](./2027-01-01-pseudo-runtime-lighting-presets-recapturesky-editor-preview-save-pie-undo) also change only the map volume's grade and exposure fields.
