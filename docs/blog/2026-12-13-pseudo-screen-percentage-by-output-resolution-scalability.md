---
title: "UE5 Screen Percentage by Output Resolution: Why `Scalability 2` Quietly Set `r.ScreenPercentage` to 87, and How I Set 100 / 67 % Defaults That Presets Can't Override"
description: "My UE5 frame-time numbers were all measured at 87 % resolution because the High scalability preset sets sg.ResolutionQuality. How I replaced it with an automatic screen percentage and frame-rate cap picked from the output height (native at 1080p, TSR at 66.67 % for 1440p and 4K), applied at game-setting priority so presets can't move it, while a player's own choice still wins."
date: 2026-12-13
publishAt: 2026-12-13
workedOn: 2026-11-12
track: "Display Targets"
category: "Build Logs"
sidebar: "Resolution And Frame Rate"
image: /blog/pseudo-screen-percent-c.jpg
outline: deep
tags: [UE5, Rendering, Performance, Settings]
---

# UE5 Screen Percentage by Output Resolution: Why `Scalability 2` Quietly Set `r.ScreenPercentage` to 87, and How I Set 100 / 67 % Defaults That Presets Can't Override

If you profile a UE5 game in `-game` mode after running `Scalability 2` (or picking the High preset), check your screen percentage first. The High preset sets `sg.ResolutionQuality=87`, which sets `r.ScreenPercentage 87`. Every frame time I had measured for PSEUDO, my third-person action game, was rendered at 87 % and not at native 1080p. This post covers how I found that and the rule I put in its place: a screen percentage and frame-rate limit picked from the output resolution, applied above the scalability presets, and always replaced by the player's own choice when there is one.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-screen-percent-c.jpg" alt="The High scalability preset set r.ScreenPercentage to 87, so every frame time was measured below native resolution." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-screen-percent-c-dark.jpg" alt="The High scalability preset set r.ScreenPercentage to 87, so every frame time was measured below native resolution." loading="lazy">
</figure>

## The log line that gave it away

My targets were 1080p at native resolution and 60 fps, 1440p and up with TSR upscaling at about 67-75 % and 60 fps, and 4K at 30 fps. Before measuring the other resolutions I looked at what the 1080p runs actually rendered. My perf script starts the game and runs `Scalability 2` so every run uses the same quality. The log said:

```
r.ScreenPercentage = "87" LastSetBy: Scalability
```

Each scalability level carries a resolution quality (`sg.ResolutionQuality`), and on High that is 87. So my "1080p" numbers were 87 % numbers. A fresh install without any setting would not have been native either: the engine's default screen percentage mode, "based on display resolution", gives 75 % at 1080p.

The difference matters. On the heaviest view of the opening level, 87 % measured 16.04 ms. Native 100 % measured 18.28 ms. That is the gap between passing a 60 fps budget (16.67 ms) and missing it. Earlier numbers in my notes were 1.5-2.4 ms lower than the same scene at native.

## Choosing the percentage from the output height

I wanted the right default for each screen without the player touching anything. The rule reads the game viewport size in pixels and looks only at its height:

| Output height | Screen percentage | Frame-rate limit (Auto) |
|---|---|---|
| up to 1200 | 100 % (native) | 60 |
| 1201-2159 | 66.67 % (TSR "Quality") | 60 |
| 2160 and up | 66.67 % (1440p rendered for 4K) | 30 |

The height is the input because width alone gets ultrawide and 16:10 wrong. A 1920x1200 or 2560x1080 screen stays native. The size is read again every time the viewport is created or resized, so window mode, a different monitor or `-ResX` on the command line all go through the same rule.

The 1440p band was a trade. 75 % measured 18.55 ms on the heaviest view, as heavy as native 1080p. 66.67 % missed that view by 0.58 ms. 58.33 % (TSR "Balanced") passed everywhere. I kept 66.67 % because native 1080p misses on the same view for the same reason, which is the scene's GPU cost. One scene fix would cover both, and 58.33 % is one settings field away if it doesn't come.

For 4K I measured 50 % first: 20.74 ms. 66.67 % measured 28.52 ms on the same view, still 4.4 ms under the 33.3 ms of 30 fps, with a sharper image. So 4K got 66.67 % too.

The [Temporal Super Resolution](https://dev.epicgames.com/documentation/unreal-engine/temporal-super-resolution-in-unreal-engine?lang=en-US) page explains the quality modes these percentages come from. TSR was already the active anti-aliasing method, so no anti-aliasing config changed.

## A cap at 4K, not only a target

At 4K the scene runs at 25-29 ms. Uncapped, that would wobble between about 34 and 40 fps, and uneven frame pacing feels worse than a steady 30. So Auto means a real limit: 60 below 4K and 30 at 4K. Below 4K, 60 is both the target and the limit. The player can still pick Unlimited or any other value.

## Making the presets lose

The setting has to survive a quality preset change. Console variables in Unreal have a priority that records who set them last, and a higher priority wins. Scalability writes at scalability priority, so I set `r.ScreenPercentage` at game-setting priority (`ECVF_SetByGameSetting`), which is higher. Now `Scalability N` and the Low / Medium / High / Epic presets can't move it. The console still can, which my tests rely on. Outside the editor I also force `sg.ResolutionQuality` to 0, which means "project default" and does nothing, so the preset and my value never fight.

This lives in an override of `UGameUserSettings::ApplyNonResolutionSettings` in my settings subclass:

```cpp
void UPseudoGameUserSettings::ApplyOutputTargets()
{
	if (GIsEditor) { return; }
	const FIntPoint Output = GetOutputResolution();          // game viewport, else window settings
	const float Percentage = GetEffectiveScreenPercentage(); // user value or PSEUDO Display auto
	if (IConsoleVariable* CVar = IConsoleManager::Get().FindConsoleVariable(TEXT("r.ScreenPercentage")))
	{
		CVar->Set(Percentage, ECVF_SetByGameSetting);        // above scalability presets
	}
	const float Limit = GetEffectiveFrameRateLimit();
	if (!FMath::IsNearlyEqual(Limit, LastFrameRateLimit))  // only on a 4K crossing: keeps a console t.MaxFPS
	{
		SetFrameRateLimitCVar(Limit);
		LastFrameRateLimit = Limit;
	}
	...
}
```

Two details in there. The frame-rate cvar is only rewritten when the computed limit changes, which in practice means crossing the 4K line. Otherwise a `t.MaxFPS` typed into the console would be overwritten on every resize. And the editor is left alone. The PIE window isn't the player's screen, and PIE frame times stay readable with no cap and no percentage change.

The band edges, the two percentages and the two Auto limits sit in a developer settings class, Project Settings > Game > PSEUDO Display, saved in `DefaultGame.ini`. Changing 1440p to TSR Balanced is one field.

## The player's choice wins

Two new fields went into the game user settings: `ScreenPercentage` (0 means Auto) and `bAutoFrameRateLimit`. The Graphics menu got two rows. "Resolution scale" offers Auto (with the current value in brackets), 50, 58, 67, 75, 87 and 100 %. "Frame rate limit" offers Auto, Unlimited and 30 up to 240. Auto is only used while the player hasn't picked a value. With `ScreenPercentage=75` and the Auto limit off in the ini, the log read `Output 2560x1440: screen percentage 75.00 (user), frame-rate limit 0 (user)`.

That log line runs on every apply, so it shows what was applied and why:

```
LogPseudoSettings: Output WxH: screen percentage P (auto|user), frame-rate limit F (auto|user)
```

## What the numbers showed

All runs: the opening level, `-game`, High, average ms per camera view, on an RTX 5060 Laptop GPU.

| View | 1080p 87 % (old runs) | 1080p 100 % Auto | 1440p 66.67 % Auto | 1440p 58.33 % | 4K 66.67 % Auto |
|---|---|---|---|---|---|
| start | 16.04 | 18.28 | 17.25 | 15.67 | 28.52 |
| mid1 | - | 15.20 | 14.80 | 13.35 | 25.11 |
| battle | - | 16.02 | 15.54 | 14.22 | 26.56 |
| mid2 | - | 16.03 | 15.42 | 13.87 | 26.61 |
| portal | - | 17.40 | 16.02 | 14.75 | 28.91 |
| walk | - | 17.73 | 16.35 | 15.05 | 28.48 |

4K holds 30 fps on every view (worst 28.91 ms). 1440p at 66.67 % holds 60 on five of six views. Native 1080p misses 60 on three views, by up to 1.61 ms. The 87 % runs had been hiding that. To fix it I can win back about 1.6 ms of GPU time on those views, or accept 87 % at 1080p and 58.33 % at 1440p. That decision is still open, and nothing in this change touches the scene.

My laptop can't output 4K. I ran it as a 3840x2160 window with `-ForceRes`, which stops the engine from clamping the window to the desktop size. The log confirmed `Output 3840x2160: screen percentage 66.67 (auto), frame-rate limit 30 (auto)`.

The menu shows the Auto labels in PIE too, even though the editor applies neither value. That's by design, but it can confuse whoever is testing.

## Checking your own project

- Run your build with `-game`, open the console and type `r.ScreenPercentage`. If it says `LastSetBy: Scalability`, your quality preset picks your render resolution, and any profiling you did ran at that percentage.
- If you want a fixed rule, set `r.ScreenPercentage` from your `UGameUserSettings` subclass with `ECVF_SetByGameSetting`, and neutralize `sg.ResolutionQuality` so presets don't fight it.
- Pick the band from the output height, and read it again on viewport resize, not only at startup.
- Keep an explicit player value that replaces the automatic one, and log which of the two was applied.
- Skip all of it when `GIsEditor` is true, so editor frame times stay comparable.

Related: [the settings menu and key remapping build log](./2026-11-22-pseudo-settings-menu-key-remapping-commonui), where the Graphics rows live, and [the foliage shadow cost post](./2026-12-11-pseudo-swaying-foliage-virtual-shadow-maps-wpo-disable-distance), whose 1080p numbers were measured at 87 %.
