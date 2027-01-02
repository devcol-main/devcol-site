---
title: "Tumble Teams DevLog #5: HUD Widgets Gone After Seamless Travel in UE5, Rebuilding Them in ClientSetHUD, and Menus Built in C++ UMG"
description: "In my UE5 party game the health bar, action tiles and result text vanished on every minigame map reached by seamless travel. The PlayerController survives the travel, but its widgets are taken off the screen with the old world, and an IsValid guard kept them from ever being created again. The fix creates them once per world from ClientSetHUD. Also: a HUD that collapsed itself and was never ticked again, keyboard focus that SetInputMode took back, modal dialogs, a settings screen with a 10 s display revert, and hiding a Steam session while a match runs."
date: 2026-12-26
publishAt: 2026-12-26
workedOn: 2026-12-24
track: "Menus and match HUD"
category: "DevLogs"
sidebar: "DevLog #5: Menus and HUD"
image: /blog/tt-hud-travel-c.jpg
outline: deep
tags: [UE5, UMG, Seamless Travel, UI, Multiplayer]
---

# Tumble Teams DevLog #5: HUD Widgets Gone After Seamless Travel in UE5, Rebuilding Them in ClientSetHUD, and Menus Built in C++ UMG

After [DevLog #4](./2026-12-23-tumble-teams-devlog-04-bot-playtest-enhanced-input-injection) the game loop worked end to end with two bots, but the screens around it were placeholders. This round replaced them: a main menu, a settings screen, an in-match pause menu and a new in-match HUD, all built in C++ UMG. Building the HUD exposed a bug worth knowing about if you use seamless travel: the player controller survives the travel, its widgets don't, and code that only creates widgets "if they don't exist yet" will never bring them back. The short fix is to create the HUD widgets once per world, from `ClientSetHUD`, which runs on every map, including after a seamless travel.

<figure class="theme-img">
  <img class="img-light" src="/blog/tt-hud-travel-c.jpg" alt="The controller survives seamless travel, its widgets leave the screen with the old world, so the HUD is rebuilt per world." loading="lazy">
  <img class="img-dark" src="/blog/tt-hud-travel-c-dark.jpg" alt="The controller survives seamless travel, its widgets leave the screen with the old world, so the HUD is rebuilt per world." loading="lazy">
</figure>

## Menus in code, in the style of the genre

Before building anything I looked at how party games lay out their menus and wrote the result into a short spec: bold shapes, big buttons, and everything reachable with a gamepad. The screens are UMG widgets built in C++ rather than in the widget designer:

- **Main menu**: logo, HOME / CUSTOMIZE / SETTINGS tabs (Q and E switch them), a PLAY button that starts QuickPlay with a "finding players" overlay, and a quit dialog.
- **Settings**: Video, Audio, Controls and Accessibility pages. A new display mode shows a "Keep display?" dialog with a 10 s countdown and reverts if you don't confirm. The values are saved in my own `UGameUserSettings` subclass, set through `GameUserSettingsClassName` in `DefaultEngine.ini`.
- **In-match menu**: Esc, F10 or the gamepad's Start opens resume / settings / leave match. Camera sensitivity and invert Y from the settings now apply in the controller's look input, and the Snowball Fight blur is scaled by an accessibility option.

The project keeps logic in C++ and Blueprints as thin shells, because a Blueprint graph can't be checked in a diff. The cost is that you only see the result by running the game, so I added a script that captures the menus off-screen with scripted key presses and lays the shots side by side. Looking at those captures found most of the bugs below.

## Focus, and other things only a screenshot shows

- **PLAY and RESUME didn't really have focus.** I set the default focus on them when a menu opened, but the `SetInputMode` call that followed took the focus back. Keyboard and gamepad users had nothing selected. Both buttons now really hold the focus when their menu opens.
- **OPEN WARDROBE couldn't be reached without a mouse.** It is now the focused button on its tab.
- **Render Scale showed 0 %.** It now reads AUTO, with 50 to 100 % as the other stops.
- **The wardrobe avatar was black.** The menu that hosts it now lights it.
- **A held Esc acted many times.** Key repeats are now ignored for Esc and the other single-press keys in menus.

The wardrobe itself was an older level with no way back: nothing opened another map and its back button wasn't bound. Rather than rework that level, the main menu now hosts the wardrobe widget inside itself with a BACK button, Esc and the gamepad's B.

Dialogs are modal now: one at a time, every key is consumed, and navigation can't leave the dialog. The in-match menu closes on map travel, survives a respawn or round reset, and cancels a snowball throw that is still charging instead of releasing it.

## The HUD that disappeared on every minigame map

The new in-match HUD has a score bar with the clock, health and stamina, action tiles that match the current minigame (with cooldowns and costs that turn red when stamina is short), and one status display per minigame. On the lobby map it was all there. On every minigame map reached from the lobby, the health bar, the action tiles and the WIN / LOSE text were missing.

The lobby moves everyone to the minigame maps with seamless travel. During seamless travel the [player controller persists](https://dev.epicgames.com/documentation/unreal-engine/travelling-in-multiplayer-in-unreal-engine?lang=en-US), but widgets belong to the old world's viewport and the engine takes them off the screen when that world goes away. My controller created its widgets with a guard like `if (IsValid(PlayerHUDClass) && !IsValid(PlayerHUDInstance))`. After the travel the widget object was still valid, just no longer on screen, so the guard said "already created" and nothing was added to the new map. `BeginPlay` doesn't run again on a persisted controller either, so there was no second chance.

The fix creates the HUD widgets once per world:

- The controller remembers which world its widgets were made for. If it is asked again for the same world, it does nothing; for a new world it removes the old widgets and creates new ones.
- It calls this from `BeginPlay` and from an override of `ClientSetHUD`. The server sets the HUD class on every map, also after seamless travel, so `ClientSetHUD` is the hook that reliably arrives on each new map.
- `EndPlay` removes them.

```cpp
void ATumblePlayerController::ClientSetHUD_Implementation(TSubclassOf<AHUD> NewHUDClass)
{
	Super::ClientSetHUD_Implementation(NewHUDClass);
	CreateHudWidgets();
}

void ATumblePlayerController::CreateHudWidgets()
{
	if (!IsLocalController() || HudWidgetsWorld == GetWorld())
	{
		return;
	}
	RemoveHudWidgets();
	HudWidgetsWorld = GetWorld();
	// create the notification, match result and player HUD widgets
}
```

The two-bot playtest now checks this too: each bot reports whether the player HUD and the match result widget are in the viewport, and the run passes only if that holds on both players on all five minigame maps.

### A widget that hid itself and never came back

A second missing-HUD bug only hit the host. If the HUD widget was created before the pawn existed, it collapsed itself because there was no pawn to show. A collapsed widget isn't ticked, and the check that would have shown it again ran in its tick. The host's health bar and action tiles never appeared. The widget now hides its content instead of itself, so it keeps ticking and shows the bars once the pawn arrives.

## QuickPlay sessions that stay out of the way

Two session problems came up around PLAY:

- A failed or abandoned attempt could leave an old session behind. QuickPlay now destroys a leftover session before searching, when the main menu appears and on shutdown, and a failure shows "Could not find or create a game." with a way back to the menu.
- A match in progress could be found by QuickPlay. The lobby now marks the session as not joinable while a series runs and opens it again afterwards. Steam applies session settings later than the call returns, so the code compares with the last value it requested, not with what the session reports right away.

The known limit is that a player who drops out mid-series can't find the series again with QuickPlay, because it is hidden. Offering a rejoin would be a separate feature.

## Teams you can tell apart

The maps also got a shared look: the same sky, light and backdrop everywhere, a checker floor, and teams in blue and orange on every screen, including name plates above heads and the HUD badge. The enemy under your crosshair gets an outline that only you see, and tagged players in Tag get an ice coat with a marker.

## Where it stands

The game builds with the new screens and the bots' series passes with the HUD present on every map. None of this has been looked at by human players yet: whether the score bar reads at a glance with four or more players, whether nothing overlaps at 1440p, 4K and ultrawide, and how gamepad navigation feels in menus and dialogs are all on the list for the first real playtest. A minigame title card and round and series result screens come next.

Next: [DevLog #6](./2027-01-03-tumble-teams-devlog-06-batched-unreliable-multicast-feedback-snow-grid-item-boxes) adds sound and effects, and found the chat box had the same seamless travel problem as this HUD.
