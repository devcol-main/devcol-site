---
title: "Getting a UE5 Lumen Level Back Under 16.67 ms Without Changing the Look: Lumen Final Gather Quality 2 to 1, a 40 m Foliage Cull Behind the Fog, and Measuring One Setting at a Time"
description: "My UE5 opening level missed 60 fps at 1080p High on a laptop RTX 5060. Testing one change per run showed that, of five Lumen post process values, only Final Gather Quality moved the frame (-0.9 ms), and that the spike trees were the largest single cost. Lowering Final Gather Quality to the engine default and ending the tree cull at 40 m behind an existing fog wall brought every view under 16.67 ms with no visible change. The method, the numbers, and the options I measured and turned down."
date: 2026-12-16
publishAt: 2026-12-16
workedOn: 2026-11-12
track: "Opening GPU pass"
category: "Build Logs"
sidebar: "Lumen Final Gather GPU Pass"
image: /blog/pseudo-gpu-pass-c.jpg
outline: deep
tags: [UE5, Rendering, Lumen, Performance, Foliage, Optimization]
---

# Getting a UE5 Lumen Level Back Under 16.67 ms Without Changing the Look: Lumen Final Gather Quality 2 to 1, a 40 m Foliage Cull Behind the Fog, and Measuring One Setting at a Time

If a Lumen level is a millisecond or two over budget and the look is already signed off, test the expensive settings one per run before giving up on any of them. On my opening level, two changes did it: Lumen **Final Gather Quality** went from 2 to 1 in the level's post process volume (1 is the engine default; about -0.9 ms), and the spike-tree foliage now ends at 40 m instead of 60 m, behind a fog wall that already hid everything past about 40 m (about -1.0 to -1.3 ms). Every test view went from up to 18.6 ms down to at most 16.17 ms at 1080p native High, and before / after stills with the weather turned off differ by about as much as two identical runs do.

<figure>
  <img src="/blog/pseudo-gpu-pass-c.jpg" alt="The opening level's start view after the change: the character on a red-lit path between twisted spike trees, corpses ahead and a pink lantern in the distance." loading="lazy">
  <figcaption>The start view after the change, weather off. This was the slowest view, now at 16.16-16.17 ms.</figcaption>
</figure>

## The budget and what I wasn't allowed to touch

The level is the opening of PSEUDO, my third-person action RPG. A previous pass had set the shipped screen percentage at 1080p High to native 100 % ([the screen percentage build log](./2026-12-13-pseudo-screen-percentage-by-output-resolution-scalability)). At that setting the start, portal and walk views missed 60 fps on my laptop (RTX 5060 Laptop), and 1440p at 66.67 % missed on the start view.

The constraints were strict. The grade, fog and exposure were approved and couldn't change. Route lights, the portal, rain and blood all had to read the same. Lowering the screen percentage was off the table, since that was the decision I had just made.

## Measuring on a laptop that drifts

The measurement is a script that runs the game with `-game` with the editor closed, flies the camera through six fixed views (start, mid1, battle, mid2, portal, and a walking segment) and reports the average frame time for each. Two details turned out to matter:

- **The engine's periodic garbage collection.** A separate investigation had shown that a 47-70 ms spike in the portal view was the engine's GC timer (every 61.1 s), not the portal ([the GC hitch post](./2026-11-12-pseudo-gc-hitch-at-61-seconds)). The script now freezes its own Python heap before measuring, so the test harness doesn't inflate the GC frame.
- **Thermal drift.** The same unchanged build read anywhere from **17.2 to 18.6 ms** on the start view across one session, depending on the laptop's power and heat. A single "before" number from an hour earlier was useless. Every A/B below was run back to back, alternating, and I only compared runs made next to each other.

Run-to-run noise was about ±0.3 ms, so I ignored anything smaller.

## Where the time went

I hid or changed one thing per run and watched the start view (and the walk segment where it mattered). The full list, in milliseconds:

| Run | start | walk | Note |
|---|---|---|---|
| base | 18.24 | 18.11 | same session |
| all spike trees hidden | 16.09 | | the largest single cost (~2.4 ms GPU: shadows 1.0, Nanite 0.8, Lumen 0.5) |
| pebbles / plants / rocks / cliffs hidden | 18.36 / 18.76 / 18.74 / 18.19 | | ~0 each |
| tree cull 45 m | 16.97 | | |
| tree shadows off | 16.60 | | visible, not used |
| tree shadows Rigid | 18.08 | 17.90 | undoes the shadow sway, not used |
| Lumen Final Gather 1 | 17.68 | | used |
| Reflection Quality 1 / Scene Detail 1 / Scene Lighting 1 / Max Roughness 0.4 | 18.62 / 18.58 / 18.56 / 18.54 | | no gain |
| all five Lumen values at engine default | 17.23 | | only Final Gather matters |
| `r.Lumen.HardwareRayTracing 0` | 17.93 | 17.81 | not used |
| `r.Shadow.Virtual.ResolutionLodBiasDirectional 0.5` | 18.76 | 18.12 | ~0 |
| wet decals hidden | 17.97 | 17.48 | visible, not used |
| staged fights hidden | 17.79 | 17.04 | visible, not used |
| rain / blood decals / Niagara puddles hidden | 18.24 / 18.11 / 18.10 | 17.80 / 17.76 / 18.10 | ~0 |

Two findings came out of that table.

### Only one of the Lumen values cost anything

The level's post process volume came from the environment pack it was built on, and the pack's "HIGH_QUALITY" volume raises five [Lumen settings](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-global-illumination-and-reflections-in-unreal-engine) above the engine defaults: Final Gather Quality 2, Reflection Quality 2, Max Roughness 0.55, Scene Detail 3, Scene Lighting Quality 2. Measured one at a time, three of the five cost nothing measurable and Max Roughness about 0.1 ms. Final Gather Quality alone moved the frame, by about 0.9 ms. Setting all five to defaults gave about the same as Final Gather alone, so the other four could stay at the pack's values.

Max Roughness 0.4 saved about 0.1 ms, but it changes which surfaces get Lumen reflections, and the wet ground relies on those. I kept 0.55.

On the GPU timings (CSV `GPUTime`), the Lumen pass that also holds the final gather here dropped from 2.89 to 2.25 ms at the start view.

### The trees were expensive, and the fog was already hiding most of them

Hiding all the spike trees saved more than anything else, about 2.4 ms of GPU time split across shadows, Nanite and Lumen. Hiding them obviously wasn't an option, and turning their shadows off was visible. Rigid tree shadows saved 0.3 ms but undid the near-tree shadow sway I had added earlier ([the swaying foliage build log](./2026-12-11-pseudo-swaying-foliage-virtual-shadow-maps-wpo-disable-distance)).

What I could use was the fog. An earlier pass had put a fog wall on the level, and at ground level it hides everything past about 40 m. The rocks and plants already ended at 40 m. The trees still ended at 60 m, which means 20 m of trees were drawn, shadowed and lit behind fog the player can't see through.

## The two changes

1. **Final Gather Quality 2 to 1** in the level's post process volume. The other four Lumen values stayed.
2. **Spike-tree end cull 60 m to 40 m**, on the nine foliage types and on the foliage components already in the map. Writing it on the foliage types too means a repaint doesn't bring 60 m back.

I compared 45 m and 40 m in alternating runs: 45 m left 0.2-0.3 ms of margin at the start view (16.39-16.60 ms over two runs), 40 m left about 0.5 ms (16.14-16.18). I chose 40.

One script writes both values and can revert them, and I changed the older fog-pass script so that re-running it doesn't put the trees back to 60 m.

## Results

Average frame time per view at 1920x1080 native 100 %, High, `-game`:

| View | before (first run) | before (later run) | after, run 1 | after, run 2 |
|---|---|---|---|---|
| start | 18.56 | 17.42 | **16.17** | **16.16** |
| mid1 | 15.77 | 14.83 | 13.17 | 13.54 |
| battle | 16.81 | 16.12 | 15.17 | 15.18 |
| mid2 | 16.72 | 15.87 | 14.76 | 14.70 |
| portal | 17.54 | 16.84 | 15.18 | 15.27 |
| walk | 17.77 | 17.16 | 15.50 | 15.54 |
| 1440p 66.67 %, start | 17.25 | 16.54 | **15.68** | |

GPU time at the start view went from 16.07 to 14.81 ms. Besides Lumen, shadow depths dropped from 2.08 to 1.71 ms and the Nanite visibility buffer from 0.79 to 0.63 ms.

The 95th percentile is still over 16.67 ms on the start, battle, portal and walk views. My criterion was the average.

### Checking that nothing changed visibly

Rain and lightning make two shots of the same view differ: one lightning flash brightened a view by 8 luma levels. So the fair comparison is with the weather actor hidden. Two unchanged runs differed by a mean of 0.5-1.2 out of 255 per pixel. Before versus after differed by 1.1-1.7 (start 1.34), and the difference images showed no missing tree outlines. The parts that changed were the floating debris, the lens drops and the near trees' sway.

<figure>
  <img src="/blog/pseudo-gpu-pass-01.jpg" alt="The start view before the change, weather off: the same red path and trees as the cover image." loading="lazy">
  <figcaption>The start view before the change, weather off. Next to the cover image (after), no tree outline is missing.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-gpu-pass-02.jpg" alt="The portal view after the change in rain: a black portal ringed with pink light over a blood-red clearing." loading="lazy">
  <figcaption>The portal view after the change, rain on. It now averages 15.18-15.27 ms.</figcaption>
</figure>

## Trying this on your own level

- **Fix your measurement first.** Use fixed camera views in a `-game` run with the editor closed, compare only runs made back to back, and know your noise floor. On a laptop, a "before" from an hour ago can be a full millisecond off.
- **Check your post process volumes for pack values.** Lumen settings above the engine default often come from a sample or marketplace map. Change one at a time. In my case only one of five cost a meaningful amount.
- **Hide whole categories before tuning any of them.** A per-category hide pass (trees, rocks, decals, Niagara, weather) finds the one that matters in a dozen runs.
- **Line up cull distances with your fog.** If fog hides everything past some distance, anything that draws past that distance costs GPU time for nothing.
- **Take only the changes you can't see** if the look is approved, and keep the measured but rejected options in a list. They're your next steps if the budget tightens.

## Still open

- **Margin.** The start view keeps about 0.5 ms of margin on this laptop, and a hot machine can still dip. The next options, in order of how much they change the look: Max Roughness 0.55 to 0.4 (-0.1 ms), staged-corpse cull 30 to 25 m, Rigid tree shadows (-0.3 ms).
- **GI noise in motion.** I only compared stills. The pack paid 0.9 ms for less GI noise at Final Gather 2. If indirect light looks noisier while walking, I'll set it back and take the margin from elsewhere.
- **Tree pop-in.** Up on the causeway after the portal the fog is thinner, so trees ending at 40 m might be visible appearing there. 45 m is the fallback.
- I haven't measured a packaged build, or the Medium, Low and Epic presets.
