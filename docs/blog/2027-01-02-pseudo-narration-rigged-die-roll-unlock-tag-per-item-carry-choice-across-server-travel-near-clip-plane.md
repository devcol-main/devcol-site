---
title: "An End-of-Level Narration With a Rigged 3D Die in UE5: Rolling Inside the Answer's Range, One Unlock Gameplay Tag Per Item, Carrying the Pick Across ServerTravel on the Save Object, and a 1.8 cm Die Hidden by the Near Clip Plane"
description: "Build log of PSEUDO's opening narration in UE5: a UMG narration screen driven by a data asset, a die that rolls only inside the range of the chosen answer and lands with the rolled face to the camera on a turntable preview stage, per-item unlock gameplay tags so one pick opens one ammo type, the pick kept on the in-memory save object so it survives a ServerTravel that resets the run and is applied on the first spawn, and why the die was invisible: a 1.8 cm mesh with the scene capture camera inside the 10 cm near clip plane, while a widget-only test kept passing."
date: 2027-01-02
publishAt: 2027-01-02
workedOn: 2026-12-24
track: "Opening narration"
category: "Build Logs"
sidebar: "Narration and Rigged Die"
image: /blog/pseudo-narration-die-c.jpg
outline: deep
tags: [UE5, UMG, GAS, Save Game, Scene Capture, Narration, C++]
---

# An End-of-Level Narration With a Rigged 3D Die in UE5: Rolling Inside the Answer's Range, One Unlock Gameplay Tag Per Item, Carrying the Pick Across ServerTravel on the Save Object, and a 1.8 cm Die Hidden by the Near Clip Plane

This post is about a short narration screen that plays at the end of a level, asks the player a question, rolls a die and lets the result decide what the next level starts with. Three parts of it are useful outside this game: a die that looks random but rolls only inside a range the answer allows, unlock tags that open exactly one item, and a way to carry a choice into the next map when the travel throws the player's progress away on purpose and the current map is not allowed to save. The fourth part is a warning: a small mesh in a scene capture can sit inside the camera's near clip plane and simply not draw, while a test that only asks the widget keeps passing. The example is the opening of PSEUDO, my UE5 action game built around dice.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-narration-die-c.jpg" alt="The answer picks the range, the die rolls inside it, and the pick opens one ammo type for the next stage." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-narration-die-c-dark.jpg" alt="The answer picks the range, the die rolls inside it, and the pick opens one ammo type for the next stage." loading="lazy">
</figure>

## Where the narration sits in the level ending

The opening level already had two branches, a victory and a defeat, each with its ending cutscenes, and both lead to Stage 1. After the cutscenes the screen is held black, and a game mode function was meant to play the narration before the travel. Until this pass it only logged "no narration yet". The rules I had to meet:

- the player's answer decides the die range: answer A rolls 1-3, answer B rolls 4-6;
- faces 1-3 make one special ammo type available in Stage 1, and the pick survives save and load;
- faces 4-6 give no special ammo, without errors;
- all text comes from the String Table, in English and Korean;
- Stage 1 still starts at level 1 from both branches.

The flow after the change:

```mermaid
flowchart LR
  A[Ending cutscenes, screen held black] --> B[Play narration, then travel]
  B -- stage has a narration --> C[Narration widget: lines, question, die, choice, glow]
  B -- none --> F[Finish the stage ending]
  C --> D[Store the pick on the run in memory]
  D --> F
  F --> G[Travel to Stage 1]
  G --> H[First spawn with no player record: apply the stored unlock tags]
```

Whether a stage has a narration is a field on its stage data asset. Clearing it gives the old behaviour, and a stage without one travels right after its cutscenes.

## A data asset and an opaque widget

The content lives in a narration data asset: the lines, the answers with their face range, six choices (one per face) and the die. The widget is opaque black, runs on Menu input and in real time. Enter, Space, gamepad A or a click goes to the next line; the question and the choice wait for an answer. Escape and gamepad B do nothing.

Some defaults I took and wrote down as open: the narration cannot be skipped as a whole, only line by line. It shows even with subtitles off, because here the text is the content, and it uses the subtitle size. There is no voice, music or die sound yet, only the menu's confirm and hover sounds.

## A die that only looks random

The roll is not free. `RollFace` on the data asset rolls inside the range of the chosen answer, so answer A can never give a 5. Over 200 forced rolls per answer, A gave only 1-3 and B only 4-6.

The die on screen is a copy of the game's dice model, placed on the turntable stage that the in-game codex uses to show 3D models, and spawned only for the narration. It lands with the rolled face toward the camera, and the number is written under it. After the roll the player may pick any of the three choices in the range, not only the one the die landed on.

The game mode does not depend on the die. Narration data that cannot play logs a warning and travels as before; a missing die mesh plays the narration with the number only.

## One tag per item, not one per group

The first plan was to grant the tag that the skill tree already uses for special ammo, but all three elemental ammo types (ice, fire, poison) share one unlock tag, so granting it would have opened three types instead of one.

I added one tag per type, `Unlock.Ammo.Belief.Ice`, `.Fire` and `.Poison`, and a `BeliefUnlockTag` field on the ammo type data. That tag opens one type, without the special ammo skill node. Because it is not part of the skill tree, a respec cannot take it away. The skill tree route is unchanged: with its node, all three elements open as before.

The check in the ranged weapon component:

```cpp
const bool bSpecialNode = ASC->HasMatchingGameplayTag(PseudoGameplayTags::Unlock_Ammo_Special);
for (const UPseudoAmmoType* AmmoType : Weapon->SpecialAmmo)
{
	if (AmmoType && (bSpecialNode ? AmmoType->IsUnlockedFor(ASC) : AmmoType->IsBeliefUnlockedFor(ASC)))
```

The cheat manager's unlock check now goes through the same helper, and the codex and arsenal pages were updated to match.

## Carrying the pick across the travel

The travel to Stage 1 drops the player's run on purpose, so Stage 1 starts at level 1. The opening is not allowed to save. So the pick could not live on the player, and it could not be written to disk in the opening.

What does survive the travel is the run held in memory by the save subsystem. I added `StartUnlockTags` to the save game object. The narration writes the pick there, and on the first spawn without a player record the game mode puts those tags on the player's ability system component. After the arrival save in Stage 1 they are part of the record's normal unlock tags, so they survive save and load like everything else. A retry before the first save still finds the pick, because the retry point is a copy of the same run.

No save version bump was needed: an older save file reads the new field as empty.

## The die that was never drawn

The first test runs passed the check "the die is on screen" while the die was not drawn at all. The mesh is 1.8 cm across, so the preview camera that framed it stood inside the 10 cm near clip plane, and everything was clipped away. The check passed because it only asked the widget whether it was showing the die, not what the camera rendered.

Two changes: the builder script now builds the die at 92 cm, and the test reads the render target instead of the widget. The test pictures are also compared by eye: the pips on the front face must match the number under the die.

With the die finally visible, its side faces showed black patches. They were false shadows of the stage's key light on the die itself. Turning off the die's shadow fixed it. Cases 1 and 4 ran again on that last build (39 and 30 checks, 0 failed). Cases 2 and 3 had run before the shadow change and were not repeated, since they use the same code path.

## Test results

Single-player PIE, both build targets:

| Case | What it plays | Checks passed / failed |
|---|---|---|
| 1 | Victory, answer A, first choice: only basic and ice ammo, ice fires, same after save and load, all three with the skill tree tags | 38 / 0 |
| 2 | Victory, answer A, second choice, lines confirmed with Enter: fire only | 33 / 0 |
| 3 | Defeat, answer A, third choice: poison only | 33 / 0 |
| 4 | Defeat, answer B: face 4-6, basic ammo only, no errors | 29 / 0 |
| 5 | 200 rolls per answer, all 16 texts in English and Korean | 5 / 0 (first run 4 / 1) |
| 6 | Stage ending switched off: travels after the hold, no narration | 9 / 0 |
| 7 | An older opening level without a narration | 9 / 0 |

The first failure in case 5 was the test, not the game: it set the language only through the ini and now reloads the settings. A link error on the first build came from three widget getters without a definition.

Not verified yet: a packaged build, a real gamepad, a pick with the real mouse, and whether the timing feels right. One known problem: the world keeps running behind the black screen. After a victory with enemies left, hidden enemies can still attack and even kill the player under the narration. It cannot get stuck, because the death handler returns once the stage end has started, but the enemies should be held and the player made invulnerable until the travel. That is on the polish list.

The [dice wiki page](/wiki/pseudo/systems/dice) covers the dice rules of the game; the [save and load build log](./2026-11-22-pseudo-save-load-checkpoints-listen-server) explains the save subsystem this relies on.

## Applying this in your own project

- For a scripted roll that still feels like a roll, pick the result inside the allowed range first, then animate the die to land on that face. Keep the result in data, not in physics.
- Give every unlockable item its own tag if any feature may grant items one at a time. A group tag that the skill tree uses cannot be split later without touching every item.
- To carry a choice across a travel that resets the player, store it on an object that outlives the map (a game instance subsystem or the in-memory save) and apply it on the first spawn in the new map. Then let the normal save take it over.
- If a small mesh in a scene capture does not show, check its size against the capture camera's near clip plane before anything else. A camera framed close enough to fill the view with a 1.8 cm object can easily be inside a 10 cm near plane.
- Test what the camera renders, by reading the render target, not the widget's own state. A widget can report that it shows something the GPU never drew.
- A world that keeps ticking behind a full-screen UI can still hurt the player. Freeze enemies or make the player invulnerable while it is up.
