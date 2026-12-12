---
title: "Why UE5 Play In Editor Looks Different From Standalone: Hor+ Framing in the Docked Viewport, the Editor's Own Engine Scalability, and a First Run That Started at Epic"
description: "My UE5 level looked darker and redder in PIE than in Standalone. Measured at the same spot, the renderer gave the same image in every mode once framing and scalability matched. The differences came from the docked viewport's wide aspect (Hor+), PIE rendering at the editor's global Engine Scalability instead of the game's, and a fresh install defaulting to Epic. How I measured it and the DefaultGameUserSettings.ini fix."
date: 2026-12-14
publishAt: 2026-12-14
workedOn: 2026-11-12
track: "PIE vs Standalone look"
category: "Build Logs"
sidebar: "PIE vs Standalone Look"
image: /blog/pseudo-pie-look-c.jpg
outline: deep
tags: [UE5, Rendering, Scalability, Lighting, Tools]
---

# Why UE5 Play In Editor Looks Different From Standalone: Hor+ Framing in the Docked Viewport, the Editor's Own Engine Scalability, and a First Run That Started at Epic

If your UE5 level looks different in Play In Editor than in a Standalone or packaged game, don't touch the grade yet. Compare the two at the same aspect ratio and the same scalability level first. In my game the renderer produced the same image in every mode once those two matched (within 0.3 % mean brightness). The visible differences came from three places: the wide docked viewport shows more of the scene, PIE renders at the editor's own [scalability](https://dev.epicgames.com/documentation/en-us/unreal-engine/scalability-in-unreal-engine) setting rather than the game's, and a fresh install with no saved settings started at Epic, which on my opening level is 21 % darker than High. A three-line config file fixed the last one.

<figure>
  <img src="/blog/pseudo-pie-look-c.jpg" alt="The opening level of PSEUDO in a 1920x1080 PIE window: the character on a dark red forest path with corpses and a pink lantern ahead." loading="lazy">
  <figcaption>PIE in a new 1920x1080 window. At the same quality level, `-game` matched this within 0.2 % mean luma.</figcaption>
</figure>

## The setup that made the comparison fair

PSEUDO is my third-person action game, and its opening level has a heavy red grade. Judging that grade in the editor and then seeing a different image in Standalone is a good way to waste a week of tweaking. So before changing anything I built a capture that is identical across modes:

- The character at the PlayerStart, camera pitched -8°, enemies frozen, and the weather stopped so no rain or lightning lands in the shot.
- `HighResShot` at fixed world times (5, 12 and 25 s after start). The three times differed by less than 1.5 % in every mode, so time after start was not a factor.
- One run each in the docked PIE viewport, a PIE new window, and `-game` (which is what Standalone runs). The `-game` runs were done with the editor closed.
- A small script that reads each screenshot and reports mean sRGB luma (Rec.709 weights), mean linear luminance and R / G / B means, optionally on a grid and cropped to a common aspect.

The numbers below are from that setup on a laptop RTX 5060.

## What I could rule out with numbers

Several usual suspects turned out to be identical in every mode:

- **Exposure and eye adaptation.** The HDR visualization showed the same EV100 band (2.0 to 2.2), the same exposure compensation and the same pre-exposure in the PIE viewport, the PIE window and `-game`.
- **Screen percentage.** PIE ran at 87 %, `-game` at 100 %, and the luma was 23.66 vs 23.61. (Why the High preset set 87 % is its own story, in [the screen percentage build log](./2026-12-13-pseudo-screen-percentage-by-output-resolution-scalability).)
- **Map volumes.** The same three post process volumes with the same values in both.
- **How the editor displays the viewport.** A screen grab of the editor looked like the viewport's own shot, with no gamma shift.

## Cause 1: the docked viewport sees more of the level

UE keeps the vertical field of view fixed and widens the horizontal one as the window gets wider (Hor+). My docked level viewport was 1614x563, an aspect of 2.87. At that shape the camera sees far more of the dark trees at the sides, and the character is smaller in the frame. On the same horizontal band, the docked viewport measured 18.3 mean luma against 27.1 for `-game`.

<figure>
  <img src="/blog/pseudo-pie-look-01.jpg" alt="The same view in the wide docked PIE viewport: more dark trees on both sides and a smaller character." loading="lazy">
  <figcaption>The docked PIE viewport at 1614x563. The extra width is mostly dark trees, so the frame reads darker.</figcaption>
</figure>

Rendering that same PIE viewport at 1920x1080 with `HighResShot 1920x1080` brought it within 4 % of `-game` (22.7 vs 23.6). The colors were the same; the composition was not. That is still enough to make the docked viewport "look different" to the eye.

## Cause 2: PIE renders at the editor's scalability, not the game's

This was the one I didn't know about. The two modes read their quality levels from different files:

| Mode | Where the scalability levels come from |
|---|---|
| PIE (docked viewport and new window) | The editor's Engine Scalability, in the global `EditorSettings.ini` under the user's local app data, shared by **every UE 5.8 project** on the machine |
| Standalone, `-game`, Shipping | The game's `GameUserSettings.ini` in the project's `Saved/Config/<Platform>/` (what the Graphics quality menu writes) |

On my opening level the quality level changes the look a lot:

| `-game` at 1920x1080 | Luma |
|---|---|
| High | 23.61 |
| Epic (`Scalability 3`) | 18.86 |
| Medium (`Scalability 1`) | 5.92 |

Epic is 21 % darker and less red than High, and Medium is nearly black because it has no volumetric fog.

<figure>
  <img src="/blog/pseudo-pie-look-03.jpg" alt="The same view at Epic: the scene is darker and the red is less saturated than at High." loading="lazy">
  <figcaption>Epic quality. Most of the difference from High comes from the global illumination group.</figcaption>
</figure>

To find which group moves the look, I ran High with one group at a time raised to 3:

| Group at Epic, rest at High | Luma | vs High |
|---|---|---|
| GlobalIllumination | 17.93 | -25 % |
| Shadow | 25.07 | +5 % |
| Effects | 24.39 | +2 % |
| Reflection | 23.33 | -2 % |
| PostProcess | 23.83 | 0 |
| Shading | 23.82 | 0 |

`sg.GlobalIlluminationQuality 3` alone accounts for the whole shift.

<figure>
  <img src="/blog/pseudo-pie-look-04.jpg" alt="High with only global illumination raised to Epic: almost the same darker image as full Epic." loading="lazy">
  <figcaption>High with only `sg.GlobalIlluminationQuality 3`. It comes out close to full Epic.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-pie-look-05.jpg" alt="The same view at Medium: the background is almost black and only the near ground and the character are lit." loading="lazy">
  <figcaption>Medium. Without volumetric fog the red haze is gone and the background turns nearly black.</figcaption>
</figure>

On my machine both the editor and the game happened to be at High, so the PIE new window and `-game` matched within 0.3 % (23.66 vs 23.61). The danger is that the editor setting is global. Changing scalability in another project's editor changes how this project looks in PIE, and nothing in the project can prevent that.

## Cause 3: no saved settings meant Epic

With no saved `GameUserSettings.ini`, the engine's default is Epic (3) for every group. My Standalone runs used the High settings I had saved earlier, but a player's first Shipping run would have shown the darker Epic image, which is not the look I graded.

The fix is a new `Config/DefaultGameUserSettings.ini`. `Scalability::LoadState` reads `[ScalabilityGroups]` from the GameUserSettings ini hierarchy, which includes this file, and a saved file in `Saved/Config/<Platform>/` still overrides it:

```ini
[ScalabilityGroups]
sg.ResolutionQuality=100
sg.ViewDistanceQuality=2
sg.AntiAliasingQuality=2
sg.ShadowQuality=2
sg.GlobalIlluminationQuality=2
sg.ReflectionQuality=2
sg.PostProcessQuality=2
sg.TextureQuality=2
sg.EffectsQuality=2
sg.FoliageQuality=2
sg.ShadingQuality=2
sg.LandscapeQuality=2
```

Only a first run uses it. A player's choice in the Graphics menu still wins. After the change, a fresh `-game` run measured 23.81, against 23.83 for a saved High run.

## A checklist before you judge a grade

1. **Look in a 16:9 window, not the docked viewport.** Use PIE in a new window at your target resolution, or `HighResShot 1920x1080` from the viewport. The docked viewport is fine for editing but not for judging.
2. **Check the editor's scalability before you look.** Type `sg.GlobalIlluminationQuality` (or any `sg.` variable) in the editor console; with no value it prints the current one. Set it with `Scalability 2` if needed. Remember it is shared by every project of that engine version.
3. **Ship a `DefaultGameUserSettings.ini`** with the quality you graded at, so a first run doesn't land on Epic. Delete your own saved `GameUserSettings.ini` to test what a new player sees.
4. **If something looks different, measure it.** Fixed spot, fixed time, frozen gameplay, and mean luma per screenshot. "Darker" turned into "-25 % from one scalability group" once I had numbers.

## Still open

- **Epic doesn't match the graded look.** A player who picks Epic sees the opening level 21 % darker. I can accept that, grade per quality level with a Lumen setting in the map's volume, or hide Epic GI in the menu. I haven't decided; the look is judged at High for now.
- **A flat slab in front of the camera.** `-game` runs started while the editor was open drew a large flat surface right in front of the camera at the start view (at Epic and at High without saved settings, not at Medium). With the editor closed it never appeared, so all numbers above come from editor-closed runs. It is worth one check in a packaged build.
- **The graphics menu's reset.** I haven't checked whether a reset to defaults in the menu matches the new first-run default.
