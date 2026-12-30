---
title: "Switchable Lighting Presets for One UE5 Map: Snapshotting the Map's Own Values for Preset 0, RecaptureSky After Every Switch, and an Editor Preview That Steps Aside Around Save, PIE and Undo"
description: "How I compared four lighting looks for a dark UE5 level in game with one console command: a switcher actor with explicit references to the post process volume, sun, sky lights, fog and atmosphere, presets in a data asset, preset 0 as a BeginPlay snapshot of the map so it can never drift, sky light intensity as a scale of each light's own value, RecaptureSky so captured sky lights drop the old sky, and an editor-only preview that is removed before every save, before PIE and around undo so the saved base values never change."
date: 2027-01-01
publishAt: 2027-01-01
workedOn: 2026-11-19
track: "Lighting presets"
category: "Build Logs"
sidebar: "Lighting Presets per Map"
image: /blog/pseudo-light-presets-c.jpg
outline: deep
tags: [UE5, Lighting, Post Process, Tools, Editor, C++]
---

# Switchable Lighting Presets for One UE5 Map: Snapshotting the Map's Own Values for Preset 0, RecaptureSky After Every Switch, and an Editor Preview That Steps Aside Around Save, PIE and Undo

When you are unsure which look a level should have, it helps to flip between candidates in the running game, at the same spot, instead of editing lights back and forth. This post shows a small actor that does that for one map: presets in a data asset, the map's own lighting kept as preset 0, captured sky lights recaptured after each switch, and an editor preview that shows the chosen preset in the viewport without ever saving it into the lights. The one-line answer for the editor part: apply the preview after the map opens, and remove it before every save, before PIE and around undo and redo. The example is the first map of PSEUDO, my UE5 action game.

<figure>
  <img src="/blog/pseudo-light-presets-c.jpg" alt="Four lighting presets in rows (current red, cold blue-grey, olive haze, bleached dust storm), each shot at the same three spots of the map." loading="lazy">
  <figcaption>Four lighting presets in rows (current red, cold blue-grey, olive haze, bleached dust storm), each shot at the same three spots of the map.</figcaption>
</figure>

## The map was too red to see blood

The first map is meant to be dark and hopeless, and that stays. But over time it had drifted very red, and blood on red is hard to see. I wanted to compare a few other looks in game before picking one:

| # | Preset | Idea |
|---|---|---|
| 0 | Current | the map exactly as saved |
| 1 | Cold blue-grey | cool, desaturated sky light, fog and sun, still dark |
| 2 | Olive toxic haze | sickly yellow-green fog and light |
| 3 | Bleached dust storm | grey-white haze, low contrast, a little brighter |

Before building anything I listed where the red came from. It was spread over five actors: the post process volume (saturation and gain pulled toward red), the height fog's volumetric albedo and sky atmosphere contribution, the sky atmosphere's Rayleigh scattering and ground albedo, two sky lights capturing the scene (so they captured the red sky), and an orange sun. A preset had to touch all of them. The point lights near the end of the route and the flares are fire and story colours, so I left them alone.

## One switcher actor, presets in a data asset

The switcher is one actor placed in the map with explicit references to its targets: the grading volume, the sun, the sky lights, the fog and the atmosphere. I did not find them by actor label, because labels do not exist in a cooked game. There is also an optional list of extra lights to tint, empty for now.

The presets live in a data asset, one struct per preset with sun, sky light, fog, atmosphere, grade and exposure values, and a slot for an ambient Niagara effect that follows the player. The asset is read at every switch, so an edit shows the next time you run the command. Switching is a local console command, `pseudo.Opening.LightPreset 0..3` (no number lists them). The map is single player and the change is only visual, so nothing replicates.

### Preset 0 is never stored

Preset 0 is not in the data asset at all. At BeginPlay the switcher takes a snapshot of every target: the whole `FPostProcessSettings` of the volume, override flags included, and each sky light's colour and intensity. Switching to 0 writes the snapshot back. Preset 0 is therefore "exactly what the map has" by construction and cannot drift if someone edits the map later. With the default preset set to 0, the switcher applies nothing at all at BeginPlay.

```cpp
FPostProcessSettings S = MapGrade;            // the volume exactly as saved (BeginPlay snapshot)
if (!bMapValues)
{
	PSEUDO_SET_PP(WhiteTemp, P.WhiteTemp);    // bOverride_WhiteTemp = true; WhiteTemp = ...
	PSEUDO_SET_PP(ColorSaturation, P.Saturation);
	// ... gain / contrast / shadows / highlights, exposure bias and Min / Max EV100
}
GradeVolume->Settings = S;                    // preset 0 puts the whole struct back
...
Sky->GetLightComponent()->RecaptureSky();    // captured-scene sky lights: drop the red sky from the cubemap
```

The other presets start from the snapshot and set only their own grade fields with the override flag on. The map volume keeps owning grading and exposure, which is the rule this project uses for map volumes (the rest of the post process look lives on the camera, see [the house look build log](./2026-12-08-pseudo-post-process-house-look-camera-owns)).

### Sky light intensity as a scale

The two sky lights differ 4.5× in intensity (400 and 1800). A preset with one neutral colour at those intensities came out six times brighter than the red look. So a preset sets one colour for both sky lights and an intensity **scale** of each light's own value (0.15 to 0.25).

### Recapturing the sky

Both sky lights capture the scene. A stationary or movable [sky light](https://dev.epicgames.com/documentation/unreal-engine/sky-lights-in-unreal-engine) only updates its capture when `RecaptureSky` is called (unless real-time capture is on), so after a switch they kept lighting the level with the red sky they had captured before. The switcher calls `RecaptureSky()` on every switch. That is one capture per switch and no cost per frame.

### Keeping blood red

I kept the grade saturation at 0.7 to 0.8 (the map had 0.4 to 0.6) and made the cold, olive or grey feel come from the light and fog colours. A low global saturation is what had turned blood black-brown in an earlier look pass. With neutral light, red blood stays red.

<figure>
  <img src="/blog/pseudo-light-presets-01.jpg" alt="Preset 0: a sword hit on a minion against the red map. The blood droplets read as black dots on red." loading="lazy">
  <figcaption>Preset 0: a sword hit on a minion against the red map. The blood droplets read as black dots on red.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-light-presets-02.jpg" alt="Preset 3 at the same spot: the scene is grey and the blood on the floor reads as dark red." loading="lazy">
  <figcaption>Preset 3 at the same spot: the scene is grey and the blood on the floor reads as dark red.</figcaption>
</figure>

On presets 1 to 3 the droplets read as dark red and the floor blood reads as blood. The droplet material itself is dark and lit, so it never becomes bright red; that is a separate fix on the effect.

## Checking that preset 0 really is the old map

To make sure the switcher changed nothing by being there, I compared the original map without the switcher against the new map on preset 0, in the same standalone game run, at three spots. Mean brightness (luma) was 21.87 / 21.78 at the start, 25.74 / 25.95 in the combat area and 15.20 / 15.20 at the portal. The mean pixel difference was 1.3 to 1.7, from rain, fights and embers moving, and 1.3 to 1.7 % of pixels differed by more than 30.

Those shots only became comparable once I turned the lightning off. The weather system throws random flashes, and one flash made a "before" shot 70 % brighter. The comparison setup now switches lightning off in memory, so after the first strike there are no more flashes.

Frame time did not move. At 1080p on High every preset averaged under 16.67 ms at all three spots, within run noise of the map without the switcher. The presets change colours and intensities only, with no new lights, shadows or fog passes.

## Showing a preset in the editor without saving it

After comparing, preset 3 became the map's default. The game applied it at BeginPlay, but the editor world never runs BeginPlay, so the viewport still showed the red base while every play session looked grey. Designing a level in a look the player never sees is confusing.

Baking preset 3 into the lights was not an option. The base values on the actors are what I tune, and a preset cannot hold the whole base anyway (two different sky light colours, the full grade volume). So the switcher shows the preset as an editor-only preview, and the preview has to stay out of everything that would write it down.

```
map opens -> PostRegisterAllComponents -> next tick ApplyEditorPreview: CaptureMapValues, ApplyValues(preset 3), clear RF_Transactional
save      -> PreSaveWorld: RemoveEditorPreview (map values, flags back) -> save -> PostSaveWorld: ApplyEditorPreview
PIE       -> PreBeginPIE: Remove -> PIE world duplicates map values, BeginPlay applies preset 3 -> EndPIE -> next tick Apply
undo/redo -> OnBeforeRedoUndo: Remove -> undo -> OnUndo/OnRedo: Apply (captures the undone values)
edit a target (Modify) -> Remove + suspended (warning in the log) until a switcher property changes or the map reopens
switcher deleted -> Destroyed: Remove
```

Each line exists because of a specific way the preview could leak:

- **Save.** `FEditorDelegates::PreSaveWorldWithContext` removes the preview and the post-save delegate puts it back, so the file always gets the base values.
- **PIE.** PIE duplicates the editor world. If the preview were still on, PIE would copy the preset values as if they were the map's, and BeginPlay would apply the preset on top. The sky light scale would be applied twice (400 × 0.18 × 0.18). The preview is removed in `PreBeginPIE` and reapplied on the tick after `EndPIE`.
- **Undo and redo.** An undo snapshot taken while the preview was on would bring preview values back later. The preview is removed in `UTransBuffer::OnBeforeRedoUndo` and reapplied in `OnUndo` / `OnRedo`, which also captures the undone values as the new base.
- **Transactions.** While the preview is on, the target actors and their components have `RF_Transactional` cleared, so nothing records the preview into the undo buffer. If someone edits a target, `FCoreUObjectDelegates::OnObjectModified` fires first and turns the preview off, so the edit lands on the base values. The cost: the first edit of a light, the fog or the grade volume after opening the map has no undo entry.

There is an editor-only checkbox on the switcher to turn the preview off and see or edit the base. Everything is inside `WITH_EDITOR`, so the game build is unchanged.

<figure>
  <img src="/blog/pseudo-light-presets-03.jpg" alt="The editor viewport with the preview off: the map's red base values." loading="lazy">
  <figcaption>The editor viewport with the preview off: the map's red base values.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-light-presets-04.jpg" alt="The same viewport with the preview on: the grey dust storm preset, matching what play sessions show." loading="lazy">
  <figcaption>The same viewport with the preview on: the grey dust storm preset, matching what play sessions show.</figcaption>
</figure>

The tests: on map open the log reported the preview and the sun read the preset's values. I saved the map with the preview on and restarted the editor; with the preview off, every actor still had its base values (sun colour, sky light intensities and colours, fog density and albedo, grade white temperature and exposure). I reverted that test save afterwards, and opening the map leaves no dirty package. In PIE the sky lights read 72 and 324, which is 400 and 1800 × 0.18, scaled once. Calling `Modify()` on the sun brought the base values back. The undo and redo path is in the code but I have not exercised it in a test.

## Trying this on your own map

1. List every actor that contributes to the look you want to change. The colour is rarely in one place: fog albedo, atmosphere scattering and captured sky lights all carry it.
2. Reference targets explicitly from the switcher. Actor labels are editor data.
3. Keep the original look as a runtime snapshot, not as a stored preset.
4. Scale intensities relative to each light's own value when lights differ a lot.
5. Call `RecaptureSky()` after changing anything a captured sky light sees.
6. For A/B screenshots, turn off anything random in the lighting (lightning, flicker) first.
7. For an editor preview, remove it before save, before PIE and around undo / redo, and clear `RF_Transactional` on the targets while it is on. Expect the first edit after opening the map to have no undo entry, or keep the preview off by default.
