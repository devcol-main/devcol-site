---
title: "Accessibility Settings That Actually Change the Game in UE5: HUD Scale Without Moving Anchors, a Dynamic HUD, High Contrast, Slate Colour Vision Correction and Per-Machine Prefs"
description: "How I rebuilt a UE5 settings screen in C++ UMG with an Accessibility tab where every option does something: HUD size by laying each HUD widget out on a viewport/scale canvas and render-scaling it from the top-left (a plain render scale pushes anchored corners off screen), a HUD that shows in combat and on value changes then fades, background plates behind HUD elements without editing the widgets, a high-contrast palette with text outlines, Slate's colour vision correction, simplified QTEs, a pointer-acceleration curve for 'raw input off', and a game-instance prefs copy so HUD options stay local to each machine in co-op."
date: 2026-12-27
publishAt: 2026-12-27
workedOn: 2026-11-13
track: "Settings and accessibility"
category: "Build Logs"
sidebar: "Accessibility Settings"
image: /blog/pseudo-settings-access-c.jpg
outline: deep
tags: [UE5, UI, UMG, Accessibility, Settings, C++]
---

# Accessibility Settings That Actually Change the Game in UE5: HUD Scale Without Moving Anchors, a Dynamic HUD, High Contrast, Slate Colour Vision Correction and Per-Machine Prefs

An accessibility tab is easy to draw and easy to leave half-wired. When I rebuilt the settings screen of PSEUDO, my UE5 action game, I set one rule: every row must change real behaviour, and I measured each one. The parts worth copying are the HUD size option (lay each HUD widget out on a canvas of `viewport / scale` and render-scale it from the top-left, so anchored corners stay put), a HUD that appears in combat and when a value changes and then fades, plates behind HUD elements added without touching the HUD widgets, and a small game-instance copy of the settings so a co-op player's HUD options never leak into the other window. This post walks through those and the measurements.

<figure>
  <img src="/blog/pseudo-settings-access-c.jpg" alt="The Accessibility tab: HUD display, size, background and high contrast, subtitles, simplified QTE and a colour-blind preset, with a HUD preview on the right." loading="lazy">
  <figcaption>The Accessibility tab: HUD display, size, background and high contrast, subtitles, simplified QTE and a colour-blind preset, with a HUD preview on the right.</figcaption>
</figure>

The screen already existed as a C++ UMG widget with key remapping ([the first settings menu](./2026-11-22-pseudo-settings-menu-key-remapping-commonui)). This pass restyled it to a new mockup and added a fifth tab. The colours and fonts come from the [style source](./2026-12-26-pseudo-ui-style-tokens-udevelopersettings-repaint-open-menus) and the [font setting](./2026-12-27-pseudo-runtime-composite-font-tabular-figures-bforcemonospaced-font-setting).

## Layout: focusable rows in UMG, the rest painted

I used the same split as the [title screen](./2026-12-27-pseudo-title-screen-umg-nativepaint-scalebox-paint-space-geometry): tabs, rows, key slots and footer buttons stay UMG widgets inside a `ScaleBox > SizeBox 1920 x 1080 > CanvasPanel`, with explicit navigation, so keyboard, gamepad and mouse all work. The top bar, page title, option chips, sliders with a diamond handle, the side panel with its HUD preview, keycaps and the corner brackets are painted in `NativePaint`. The buttons carry no brush; a panel-coloured tint at opacity 0 or 1 is the focus fill.

Rows come in four kinds: pick, slider, action and key. A pick row shows every option on one line with the current one filled. When the options do not fit the 520 px column (resolutions, frame rates, UI colours), it shows a window around the current option with `<` and `>`. Left and right step through values, pressing the row steps forward, and a click on a chip or a slider track picks that value directly.

Everything waits for Apply, and the footer shows `UNSAVED CHANGES` in amber until then. The two exceptions are the UI colour and the font, which apply and save immediately.

## Keeping options per machine with a game-instance copy

PSEUDO runs as a listen server even in single player, and co-op means two players on two machines. HUD size, sensitivity or high contrast on one machine must not change the other. In a packaged game that comes for free, since each machine has its own `GameUserSettings.ini`. In PIE, though, both windows run in one process and share one ini, so reading `UGameUserSettings` directly from game code would make one window's change show up in the other.

So game code never reads the settings object. A game instance subsystem holds a plain struct copied from it, and only reloads when this machine's settings screen applies. Everything downstream reads that copy:

```mermaid
flowchart LR
  S[Settings widget<br/>pending rows] -- Apply --> G[GameUserSettings<br/>GameUserSettings.ini]
  S -- Apply --> P[Player prefs subsystem<br/>this game instance]
  G -- MakePlayerPrefs --> P
  P --> CH[Character look / ammo wheel]
  P --> PC[PlayerController<br/>HUD display, size, rumble]
  P --> PL[HUD plate widget]
  P --> Q[QTE component + widget]
  P --> D[Dialogue line size]
  P --> ST[UI style subsystem<br/>high-contrast palette + outline]
  P --> CVD[Slate colour vision correction]
```

In the test with a listen server and one client, the host's HUD went to opacity 0 with HUD display Off while the client stayed at 1.00, and the same held for HUD size, plates, high contrast and look sensitivity.

## HUD size without pushing corners off screen

The obvious way to scale a HUD is a render transform with scale 1.35 on each HUD widget. It breaks anything anchored to the bottom or the centre: a render transform scales around a pivot after layout, so a health bar anchored at bottom-left grows past the bottom of the screen and a centred element drifts.

What works is to change the space the widget is laid out in. Each HUD widget's viewport slot becomes a canvas of `viewport / scale`, anchored at the top-left, and the widget is then rendered scaled by `scale` from the top-left pivot. The widget lays out its anchored children in the smaller canvas, and scaling that canvas back up puts every corner where it was, with the content bigger.

```cpp
// Laid out on a canvas of viewport / Scale and drawn scaled from the top-left
Slot.Anchors = FAnchors(0.f, 0.f);
Slot.Offsets = FMargin(0.f, 0.f, ViewportSize.X / Scale, ViewportSize.Y / Scale);
Viewport->SetWidgetSlot(Widget, Slot);
Widget->SetRenderTransformPivot(FVector2D::ZeroVector);
Widget->SetRenderScale(FVector2D(Scale));
```

The three sizes are 0.8, 1 and 1.35. The log on the host read `HUD size 1.00 -> 1.35 (viewport 1915 x 1080)`, and the client stayed at 1.00.

## A HUD that only shows when it matters

HUD display has three values: Off, Dynamic and Always. Off hides every HUD widget except the interact prompt. Dynamic shows the HUD while the player is in combat (a gameplay tag), while a ranged weapon is drawn, or for 4 seconds after health, max health, barrier, shield, stamina, dice pips or ammo changed by a whole number, then fades it over 0.6 seconds. It runs locally on the player controller, in real time, so slow motion does not stretch the fade.

```cpp
if (bCombat || bRanged || bChanged)
{
	HUDShowUntil = Now + PseudoPrefs::DynamicHoldSeconds;
}
Target = Now < HUDShowUntil ? 1.f : 0.f;
// Shows at once, fades out (real time)
HUDOpacity = Target >= HUDOpacity ? Target : FMath::Max(Target, HUDOpacity - RealDelta / PseudoPrefs::DynamicFadeSeconds);
```

Setting health by console command, the opacity jumped to 1.0, held until 4.09 seconds and reached 0.01 at 4.66 seconds. With pistols drawn it stayed at 1.0 for the whole six-second window. The combat-tag trigger goes through the same branch and was not tested on its own. The default stays Always, so existing players see no change, even though the mockup shows Dynamic selected.

## Plates behind the HUD without editing the HUD

HUD background puts a dark plate (the background token at 0.72) behind HUD elements, which helps against a bright sky. I did not want to edit nine HUD widgets for this. Instead a separate widget sits at Z order -1 and, for each HUD widget, draws a plate behind every visible direct child of its root canvas, padded by 12 / 10 px. Plates that touch are merged. The plate widget follows the HUD scale and the Dynamic opacity, so it fades with the HUD. On the host 5 to 7 plates were painted; on the client, with the option off, none.

## High contrast, subtitles and simplified QTEs

High contrast is a variant of the style source: dim, mute, line and edge colours move towards the foreground colour, the ground colours move towards black, and every text bound through the font helper gets a 2 px outline in the background colour, menus and HUD alike. With the default palette the dim text went from `#93A1AD` to `#C1CBD4` and the background from `#070B12` to `#040609`. The health bars switch to amber, ember, foreground and ice tokens so they keep their meaning in the contrast palette.

Subtitles On / Off is the engine switch (`GEngine->bSubtitlesEnabled`, for sound waves with subtitles). Subtitle size S / M / L / XL sets the dialogue line to 15, 18, 22 or 26 points. The dialogue box keeps its text with subtitles off, since it is the interactive conversation and there is no voice acting yet.

<figure>
  <img src="/blog/pseudo-settings-access-01.jpg" alt="Subtitle size XL: the dialogue box in the hub shows the speaker's line at 26 points." loading="lazy">
  <figcaption>Subtitle size XL: the dialogue box in the hub shows the speaker's line at 26 points.</figcaption>
</figure>

Simplified QTE changes the rules: mash prompts need one press, and timing rings get a Good window twice as wide (capped at 0.9 times the target time) and a Perfect window 1.5 times as wide. It is read once when a QTE starts. With it off, one press on the mash prompt failed at 1 of 8 presses; with it on, one press scored Perfect. A ring press 0.391 seconds off target scored Good, where the normal 0.25 second window would have failed it. The QTE system itself is described in [the QTE build log](./2026-11-24-pseudo-qte-real-time-judge-enhanced-input).

## Colour vision correction is process-wide

For the colour-blind preset (Protan, Deutan, Tritan) I used the colour vision correction that Slate already has, at full severity with correction on. It recolours the whole picture, which worked: in the Deutan test the red attack label turned beige-yellow and the sky shifted. The catch is that it is set on the Slate renderer, and in PIE there is one renderer for the editor and every game window. So the preset is the one setting that is not per window in PIE, and it also recolours the editor while PIE runs. I reset it when PIE ends.

## Controls: sensitivity per device, and what "raw input off" means

The Controls tab has separate keyboard-and-mouse and gamepad sections. Sensitivities are multipliers where 1.0 is the old feel, shown as 5.0 on screen to match the mockup's scale. The device comes from CommonInput's current input type, and the aim values replace the base values while a ranged weapon is drawn. The old look sensitivity and invert fields became the mouse values, so existing config files keep working.

I measured each one by injecting the look input action at (1, 1) for 10 frames. The base gave yaw +25.0 and pitch -25.0. Mouse sensitivity 2.0 with invert gave +50.0 and +50.0, while the client, at the same moment, still read +25.0 / -25.0. Mouse aim sensitivity 0.5 with pistols drawn gave +12.5. Gamepad stick 1.5 with invert gave +37.5 / +37.5.

Raw input was the odd one. UE already reads raw, high-precision mouse input in game, so there was nothing for "on" to add. I made "off" add a pointer-acceleration curve to mouse look, with a gain from 0.6 for slow movement up to 1.8 at 400 look units per second. An input of (1, 0) gave +36.2 instead of +50 (gain 0.72) and (0.2, 0) gave +6.26 instead of +10 (0.63). I am not yet sure this row should stay.

The rest of the Controls tab, measured the same way:

| Row | What it does | Measured |
|---|---|---|
| Mouse wheel | Off ignores the ammo-cycle action from mouse and keyboard; the gamepad touchpad still cycles | On: basic -> shotgun; Off: shotgun stayed |
| Vibration | `ForceFeedbackScale` on this machine's local controllers, at BeginPlay and on Apply | 0.3 saved; after a restart the log read `rumble scale 0.30 (on)` |
| Button icons | Auto (last pad seen: Xbox letters, otherwise PlayStation shapes), PlayStation, Xbox | top bar showed LT / RT, sub tabs LB / RB |
| Dodge tap threshold | read by the existing dash input | 0.26 s saved and read |
| Key bindings | opens the key list (19 actions, keyboard and gamepad columns) | both columns reachable with the D-pad |

## How to check that your options are real

The method carries over to any settings screen:

- Read each option back from the system it changes, not from the settings object: widget opacity and render scale for HUD options, the rotation delta after injected look input for sensitivity, the QTE result for assists, the font size on the dialogue line for subtitles.
- Run two PIE windows and change one, to catch options that leak through a shared ini or a process-wide renderer.
- Restart and read the values again from `GameUserSettings.ini`. Here every new key was in the file, and after an editor restart the prefs log listed all of them with the test values.
- Navigate every row of every tab with the D-pad alone. Here the counts per tab (17, 4, 12, 6, 8) matched the rows the widget reported, and the footer and tab wrap worked.

## Left for later

Some smaller items stayed on the polish list. Rows are a little taller and labels a size larger than in the mockup. A weight set directly on a UMG label (the SemiBold footer) falls back to Regular after a font switch until the screen is reopened. A few mockup rows that were not in the brief (film grain, menu sounds, difficulty, auto pick-up) were not added. The window mode and resolution rows only work in a packaged game, so they were not exercised in PIE.
