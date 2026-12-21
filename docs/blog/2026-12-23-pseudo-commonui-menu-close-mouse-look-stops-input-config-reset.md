---
title: "Mouse Stops Turning the Camera After Closing a CommonUI Menu in UE5: the Input Config Reset to NoCapture, and Restoring Game Input Yourself"
description: "After closing a CommonUI activatable menu in my UE5 game, moving the mouse no longer turned the camera. When the last activatable widget deactivates, CommonUI resets the input config to All with no mouse capture (CommonUI.ResetUIInputConfigOnActivatableTreeDeactivation), so the viewport stops capturing the mouse. The fix: on close, if none of the player's other CommonUI menus is still active, set a Game config with permanent capture and call SetInputMode(FInputModeGameOnly), now and again on the next tick. Plus a home-area leash that let me pack enemy test rooms 4 m apart."
date: 2026-12-23
publishAt: 2026-12-23
workedOn: 2026-11-13
track: "CommonUI input restore"
category: "Build Logs"
sidebar: "CommonUI Mouse Capture"
image: /blog/pseudo-commonui-mouse-c.jpg
outline: deep
tags: [UE5, CommonUI, UI, Input, AI]
---

# Mouse Stops Turning the Camera After Closing a CommonUI Menu in UE5: the Input Config Reset to NoCapture, and Restoring Game Input Yourself

If your game uses CommonUI activatable widgets for menus and the mouse stops turning the camera after a menu closes, the cause is probably CommonUI itself: when the last activatable widget deactivates, it resets the input config to `All` with no mouse capture. Closing the menu has to put the game input back explicitly: a `Game` input config with permanent capture, plus `SetInputMode(FInputModeGameOnly())`. Below is how I found that in PSEUDO, my UE5 action game, why my first fix still failed, and the helper all my menus now share. The second half is about the test map the menu belonged to, and a leash on enemies that let the test rooms sit 4 m apart.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-commonui-mouse-c.jpg" alt="Closing the last CommonUI menu resets input to All with no capture, so mouse look stops until game input is set again." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-commonui-mouse-c-dark.jpg" alt="Closing the last CommonUI menu resets input to All with no capture, so mouse look stops until game input is set again." loading="lazy">
</figure>

## How it showed up

PSEUDO's combat test map has a test zone menu on F7: spawn enemies in a room, reset it, teleport there. After opening and closing it, moving the mouse no longer turned the camera. The same was true for the inventory, the dialogue screen and the settings screen. All of them are CommonUI activatable widgets.

## What CommonUI does when the last menu closes

An activatable widget tells CommonUI what input it wants through `GetDesiredInputConfig`, an input config with an input mode (`Menu`, `Game` or `All`) and a mouse capture mode. The test zone menu asks for `Menu` while it is open. Epic's [CommonUI input fundamentals page](https://dev.epicgames.com/documentation/en-us/unreal-engine/input-fundamentals-for-commonui-in-unreal-engine) explains where that config comes from.

The part that bit me happens on close. When the last active CommonUI widget deactivates, the action router (`UCommonUIActionRouterBase`) calls `SetActiveRoot(nullptr)`, and that resets the input config to `ECommonInputMode::All` with `EMouseCaptureMode::NoCapture`. The console variable `CommonUI.ResetUIInputConfigOnActivatableTreeDeactivation` controls this, and it is on by default.

With no capture, the game viewport stops capturing the mouse, so mouse movement never reaches the look input. My `CloseMenu` restored only the cursor flag and the Slate focus that was there before the menu opened. It never restored the game's input mode.

## The first fix read the router too early

My first fix restored game input on close, but skipped the restore when the router still reported `Menu` mode, to avoid stealing input from another menu that was still open. In the test it logged `restored: no`, the camera yaw stayed at 0 after opening and closing F7, and even a click didn't bring the mouse back.

Right after `DeactivateWidget()` the router still reported `Menu`, even though no other menu was open. Reading the router's mode in the close handler doesn't tell you whether another menu is really open.

## The helper all menus share now

The working version stops asking the router. It looks at the player's own CommonUI widgets instead:

1. After the menu deactivates, check whether any other activatable CommonUI widget of this player is still active. If one is, do nothing: that menu owns input.
2. If the cursor was already visible before this menu opened (the settings screen opened from the pause menu or the main menu, for example), do nothing either: the screen underneath wants the cursor.
3. Otherwise set the router's input config to `Game` with `CapturePermanently_IncludingInitialMouseDown` (cursor hidden during capture), and call `PlayerController::SetInputMode(FInputModeGameOnly())`, which focuses the game viewport and captures the mouse in one call.
4. Apply step 3 now and again on the next tick, so it also lands after CommonUI's own reset.

The menu logs `Test zone menu closed (game input restored: yes|no)`. The code lives in one small header-only helper that the test zone menu, the inventory, the dialogue screen and the settings screen all call from their close path.

### Doing the same in your project

You likely have this problem if mouse look dies after closing a CommonUI menu, and a click into the game window doesn't bring it back. One way to confirm it is to set the console variable `CommonUI.ResetUIInputConfigOnActivatableTreeDeactivation` to 0 and try again. If mouse look survives, the reset is what was releasing the mouse.

The fix in a form that doesn't depend on my code:

- On close, decide whether your game should get input back by looking at your own open menus, not at the router's mode during deactivation.
- Set a `Game` input config with a capture mode that keeps the mouse, and call `SetInputMode(FInputModeGameOnly())`.
- Apply it once more on the next tick.
- Leave the cursor alone when a menu underneath was already showing it.

### What the runs showed

I tested in a standalone play session with one player, real OS mouse input, the camera yaw reset to 0 before each test, then two moves of 8 steps, and no click after closing:

| Case | Yaw after the moves | Log |
|---|---|---|
| F7 open, close | 0 to 70.0 | `restored: yes` |
| F7 open, click RESET in the menu, close | 0 to 70.0 | `restored: yes` |
| Inventory open, close | 0 to 70.0 | `Inventory closed (game input restored: yes)` |
| Four F7 cycles in one session | 0 to 70.0 each time | |

There were no CommonUI warnings or ensures in the log. I didn't run the dialogue and settings screens (there was no quick way to open them on that map) or closing with Esc, which stops the play session in the editor.

## Packing test rooms 4 m apart with a leash

The menu belongs to a strip of test rooms: one room per enemy type, each with its own spawns. The only thing keeping them apart used to be distance, so the strip was about 560 m long. With rooms close together, an enemy in one room would hear or see a player in the next one and chase them.

I gave the AI controller a home area instead. Enemies that a test room spawns get `SetHomeArea(ZoneBounds)`, the room's box. A player outside that box is never targeted, seen, heard or chased, and their hits and the "an ally was hit" alerts are ignored. Enemies without a home area, like the story enemies, behave as before. Walls don't stop hearing or radius checks anyway, so the leash was the only thing that would really keep rooms apart.

With it, the rooms are 20 x 20 m for regular enemies and 30 x 30 m for bosses, 4 m apart in one row, with a 12 m deep corridor in front of their doors. The whole strip is now about 184 m.

<figure>
  <img src="/blog/pseudo-commonui-mouse-01.jpg" alt="Top-down editor view: a column of small walled test rooms next to the older open test floor." loading="lazy">
  <figcaption>The new strip of test rooms (the column on the left) next to the older test floor.</figcaption>
</figure>

Each door also has world panels you use with the Interact key: SPAWN and RESET beside the door, outside the room, so spawning doesn't start a fight. A GO panel per room and a RESET ALL panel sit in the middle of the corridor. The server runs the panel's action directly, without a cheat command, so they also work in a packaged build, and they can be used next to enemies.

In the test, I stood 8 s at room 1's door in the corridor and fired 4 shots: no enemy moved and I took no damage. Inside room 1, I was attacked within about 8 s (HP 325 to 231), and room 2, 4 m away, never moved. The boss behaved the same way: 7 s at the door and it stayed at its spawn; inside, it engaged and hit me, and the hit pushed me back out through the door.

One build error from this part is worth a line. I first wrote `SetHomeArea` inline in the header, assigning to a weak pointer of a type that was only forward-declared there, and it didn't compile. Moving the function body to the `.cpp`, where the full type is included, fixed it.

Related: [the settings menu and key remapping with CommonUI](./2026-11-22-pseudo-settings-menu-key-remapping-commonui), and [training dummies on the combat test map](./2026-11-26-pseudo-training-dummies-combat-test-map).
