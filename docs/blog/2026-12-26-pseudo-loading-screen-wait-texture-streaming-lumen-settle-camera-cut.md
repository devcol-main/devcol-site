---
title: "UE5 Loading Screen Hides Too Early: Low Mips, Foliage Pop-In and Grey Lumen Frames, and Waiting for Streaming, Asset Compilation and 30 Rendered Frames"
description: "My UE5 loading screen faded 0.35 s after the pawn existed, which was only 4 to 8 rendered frames, so players saw flat low-mip rocks, grass popping in and a grey, unconverged Lumen picture. The fix: after the pawn is ready, wait for level and World Partition streaming, FAssetCompilingManager, and texture streaming to stay quiet for 10 frames, then cut the camera (SetGameCameraCutThisFrame) and count 30 rendered frames with GFrameCounter before fading, all with caps."
date: 2026-12-26
publishAt: 2026-12-26
workedOn: 2026-11-13
track: "Loading screen readiness"
category: "Build Logs"
sidebar: "Loading Screen Readiness"
image: /blog/pseudo-loading-ready-c.jpg
outline: deep
tags: [UE5, Loading Screen, Texture Streaming, Lumen, Seamless Travel]
---

# UE5 Loading Screen Hides Too Early: Low Mips, Foliage Pop-In and Grey Lumen Frames, and Waiting for Streaming, Asset Compilation and 30 Rendered Frames

A loading screen that hides "once the player pawn exists, plus a short delay" can still drop the player into a broken first view: flat low-resolution textures, grass appearing a second later, and a grey picture while Lumen and exposure catch up. The short answer is to stop measuring the wait in seconds. After the pawn is ready, wait until level streaming, asset compilation and texture streaming are actually done, cut the camera so the new map doesn't inherit the old one's exposure and history, then let a fixed number of frames render before the fade. This is how I did that for the loading screen in PSEUDO, my UE5 action game, and what it cost in load time.

<figure>
  <img src="/blog/pseudo-loading-ready-c.jpg" alt="Top row before the fix: flat rock textures, missing grass and a grey first frame after the loading screen. Bottom row after: the final picture from the first frame." loading="lazy">
  <figcaption>Top row before the fix: flat rock textures, missing grass and a grey first frame after the loading screen. Bottom row after: the final picture from the first frame.</figcaption>
</figure>

## What the first second looked like

The loading screen in PSEUDO is a game instance subsystem that covers map travel. It stayed up long enough on paper, but going from the opening map to the first stage still showed a broken view after the fade. I wrote a small driver that runs the game standalone at High scalability, 1920x1080, and grabs the game window at about 15 frames per second from the moment the loading screen goes up until 3 seconds after it goes down. The capture sheet above has one column per moment: just before the screen is gone, then about +0.1, +0.4, +0.7 and +1.0 s.

On that path the rocks were flat low mips for about 0.9 s after the fade, grass and foliage popped in at +1.2 to +1.5 s, and the first frames were grey because Lumen hadn't converged. The loading screen itself still showed the engine's `Preparing Shaders (100)` and `Preparing Textures` status, which is asset compilation in an uncooked run. A hard load into the opening map, which is the New Game path, had a different symptom: exposure and lighting ramped up during the first half second.

## Why 0.35 seconds was only a handful of frames

The old rule was: fade once the local pawn exists, plus a settle time of 0.35 s. The problem is that the first frames of a freshly loaded map are long. One of them took 371 ms. So 0.35 s turned out to be 4 to 8 rendered frames, and nothing that needs frames to settle had a chance: texture streaming, Lumen, TSR (the temporal upscaler) and eye adaptation all accumulate over frames, not over wall-clock time.

There was a second, quieter problem. The renderer's view state still carried the previous map's exposure and temporal history, so the new map started from the old map's brightness.

## Five conditions instead of a timer

The pawn check stayed as it was. After it, the loading screen now goes through this:

```mermaid
flowchart LR
    P[pawn ready<br/>camera cut] --> C{content ready?<br/>levels + WP streaming<br/>asset compilation<br/>textures quiet 10 frames}
    C -- yes --> K[camera cut<br/>exposure snaps]
    C -- 4 s cap --> W[Warning: which condition] --> K
    K --> S{30 rendered frames<br/>or 1 s cap}
    S --> M{minimum 0.75 s shown} --> F[fade 0.25 s]
```

1. **Level streaming.** Count streamed sublevels that should be visible but aren't, and any pending visibility request. If the map uses World Partition, also require `IsStreamingCompleted()`.
2. **Asset compilation.** `FAssetCompilingManager::Get().GetNumRemainingAssets()` must reach zero. This only matters in uncooked runs (standalone from the editor, PIE). In a cooked game it is always 0, so the condition costs nothing there.
3. **Texture and mesh streaming.** Count render assets whose requested mips aren't resident yet. Textures count as done only after 10 frames in a row with nothing in flight.
4. **Settle.** Count 30 rendered frames with `GFrameCounter` instead of waiting a fixed time, so Lumen and TSR get the same number of frames to accumulate however slow those frames are.
5. **Eye adaptation.** Call `SetGameCameraCutThisFrame()` on the local camera when the pawn is ready, which drops the old map's exposure and history, and again when the content is ready, so exposure snaps to the final picture. Lumen and TSR then rebuild during the 30 settle frames.

Epic's [texture streaming overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/texture-streaming-overview-for-unreal-engine) explains why the mips arrive late in the first place: the streamer decides which resolution to load from where the camera is, and a new map gives it a new camera position to work out.

The content part of the update looks like this:

```cpp
const int32 PendingLevels = PseudoLoading::CountPendingLevels(World);
const int32 CompilingAssets = FAssetCompilingManager::Get().GetNumRemainingAssets();
const int32 StreamingTextures = PseudoLoading::CountStreamingRenderAssets();
TexturesQuietFrame = StreamingTextures == 0 ? (TexturesQuietFrame > 0 ? TexturesQuietFrame : GFrameCounter) : 0;
const bool bTexturesQuiet = TexturesQuietFrame > 0 && GFrameCounter - TexturesQuietFrame >= static_cast<uint64>(PseudoLoading::TextureQuietFrames);
...
const bool bTimedOut = Now - ReadyAt >= PseudoLoading::ContentMaxSeconds;   // Warning lists what was still pending
ContentReadyAt = Now;
SettleStartFrame = GFrameCounter;
CutLocalCamera();
```

### Caps, so a stuck condition can't hold the screen forever

Every wait has a ceiling: 4 s for the content conditions after the pawn, 1 s for the settle frames, so the readiness part adds at most 5 s. When the content cap is hit, a warning names which condition was still pending and with what count, and the screen moves on anyway. The old 60 s overall timeout and the 15 s rule for maps without a pawn stayed. The main menu has no pawn and goes through the same wait; it measured 0.40 s.

Each load now logs one line with the breakdown, which made tuning much easier than staring at captures:

- `content ready X s after the pawn: levels +a s, asset compilation +b s (n at pawn), texture streaming +c s (n in flight at pawn)`
- `content wait timed out after 4.0 s: <conditions with counts>` (a warning)
- `settled: N frames in X s; readiness wait Y s after the pawn`

### The texture count that was always zero

My first attempt at the texture condition used `IStreamingManager::GetNumWantingResources()`. It is always 0 for textures, and that attempt ended with the content wait timing out at 4 s. The version that works counts the streaming render assets with one non-blocking pass of `BlockTillAllRequestsFinished` with a tiny time limit, which reports what is still in flight without actually blocking.

## What it costs

All of these ran standalone at High, 1080p, uncooked:

| Path | Before: pawn to fade | After: readiness wait | Breakdown after | Look after the fade |
|---|---|---|---|---|
| Opening map to first stage (hard travel) | 0.67 s (8 frames) | 2.32 s | assets +0.54, textures +1.89, 30 frames in 0.42 s | final mips and grass from the first frame, no ramp |
| Main menu, New Game, opening map | 0.86 s | 3.63 s | assets +2.44 (789 at pawn), textures +3.05, settle 0.58 s | no ramp, no pop-in |
| Opening map, first load from the command line | 0.86 s | 3.14 s | assets +2.55 (187), textures +2.59, settle 0.56 s | same |
| Main menu (no pawn) | - | 0.40 s | textures +0.21, settle 0.20 s | hides normally |

The first stage got 1.65 s longer. The opening map got 2.3 to 2.8 s longer, but about 2.5 s of that is asset compilation, which doesn't exist in a cooked game; I expect about 1 s there. No run hit the 4 s content cap.

<figure>
  <img src="/blog/pseudo-loading-ready-01.jpg" alt="Opening map, before (first load) against two runs after the fix: no lighting ramp after the loading screen." loading="lazy">
  <figcaption>Opening map, before (first load) against two runs after the fix: no lighting ramp after the loading screen.</figcaption>
</figure>

One thing in that sheet is not exposure. In both "after" runs on the opening map, the first lightning strike of the weather system landed within 0.3 s of the fade. The strike comes 8 to 20 s of game time after the map starts, and the longer wait now eats most of that interval, so the bright pink phase is the flash.

I also checked seamless travel in PIE with a listen server and one client, going between two test maps and back. The screen hid on both machines on both trips, with no timeouts. Content was ready 0.16 to 0.36 s after the pawn, and the 30 settle frames took about 0.5 s. Those maps are small, so texture streaming finished quickly.

## Doing the same in your project

You probably have this problem if your loading screen hides on a timer or on "pawn spawned", and the first second after it shows blurry textures, foliage popping in, or a brightness ramp. Two quick checks: log `GFrameCounter` when the screen goes up and when it fades, and see how few frames actually rendered; then capture the window right after the fade and compare it with the same view five seconds later.

The approach, independent of my code:

- Gate the fade on conditions, not seconds: level streaming (and World Partition streaming if you use it), asset compilation for editor runs, and texture streaming quiet for several frames in a row.
- Count rendered frames for the settle phase, so temporal effects get enough samples on slow first frames.
- Call `SetGameCameraCutThisFrame()` when the new view is ready, so exposure and temporal history don't carry over from the previous map.
- Cap every wait and log which condition was still pending when a cap fires.

## Still open

The first lightning strike now lands right at the fade on the opening map. Starting the weather's first strike timer when the loading screen goes down would fix it, but that belongs to the weather system and isn't changed yet.

PSO precaching in a cooked build isn't waited for. The counts for that live in RenderCore and RHI, which the game module doesn't depend on yet. If the packaged game still shows missing materials in its first second, that will be a fifth condition.

Related: the look of the screen itself (an animated widget the movie player keeps painting during the blocking load, without reading UObjects): [animated loading screen on the movie player thread](./2026-12-28-pseudo-animated-loading-screen-movie-player-thread-no-uobject-reads).
