---
title: "One Style Source for Every Menu Colour in a UE5 C++ UI: Tokens in UDeveloperSettings, a Game Instance Subsystem, and Repainting Open Widgets"
description: "My UE5 menus were built in C++ UMG with colour constants scattered across a dozen files. I moved every menu colour into named tokens: palettes stored as sRGB FColor in a UDeveloperSettings class (Project Settings, Config=Game), a game instance subsystem that picks the palette and fires OnStyleChanged, and a small binding helper per widget that remembers which token each text, border and button uses, so open menus repaint without being rebuilt. Checked on a listen server and a client by reading the painted colours back as hex."
date: 2026-12-26
publishAt: 2026-12-26
workedOn: 2026-11-13
track: "UI style source"
category: "Build Logs"
sidebar: "UI Style Tokens"
image: /blog/pseudo-ui-style-c.jpg
outline: deep
tags: [UE5, UI, UMG, Developer Settings, C++]
---

# One Style Source for Every Menu Colour in a UE5 C++ UI: Tokens in UDeveloperSettings, a Game Instance Subsystem, and Repainting Open Widgets

If your menus are built in C++ and their colours are constants spread over many files, a redesign means hunting literals, and a palette that changes at runtime is nearly impossible. In PSEUDO, my UE5 action game, I moved every menu colour into named tokens (`Bg`, `Fg`, `Amber`, `Ice` and so on) that live in a `UDeveloperSettings` class, so they show up in Project Settings and the ini. A game instance subsystem decides which palette applies, and each widget keeps a small list of which token every text and border uses, so an open menu repaints when the palette changes, without losing focus or scroll position. This is how that is put together, and how I checked it.

<figure>
  <img src="/blog/pseudo-ui-style-c.jpg" alt="The inventory painted from the default palette: amber title and active tab, light body text, a dark backdrop at 90 percent." loading="lazy">
  <figcaption>The inventory painted from the default palette: amber title and active tab, light body text, a dark backdrop at 90 percent.</figcaption>
</figure>

## Where the colours were

PSEUDO's menus (main menu, settings, inventory, skill tree, dialogue, quest log, a test zone menu and the loading screen) are UMG widgets built in C++. Each file had its own namespace of colour constants: an amber here, a button colour and focus colour there, a few `FLinearColor` literals inline. A UI redesign was coming with a new mockup, and I wanted the menus to change palette as the story moves on, and to let the player pick an accent colour after finishing the game. Neither is practical with colours baked into each file.

So this pass only moved colours. The widget trees stayed the same; every colour became a token lookup. The font set got its slots in the same structure (empty until the font pass), so text styling can follow the same path later.

## Settings hold data, a subsystem decides

I split the job in two:

- **`UPseudoUIStyleSettings`** is a `UDeveloperSettings` class with `Config=Game`. It holds data only: the palettes, the accent presets, opacity values and the font-set slots. It appears under Project Settings > Game > PSEUDO UI and saves to `DefaultGame.ini`.
- **`UPseudoUIStyleSubsystem`** is a game instance subsystem. It works out which palette applies right now, keeps the player's accent and font set, resolves the palette and broadcasts `OnStyleChanged`.

Widgets only ever ask the subsystem for a token. None of them read the settings object directly, so the rule for which palette applies lives in one place.

### Store sRGB, convert for Slate

The palette values are `FColor`, which is sRGB, rather than `FLinearColor`. That way Project Settings and the ini show exactly the hex values from the mockup, and I can paste them across without converting. The lookup (`FPseudoUIPalette::Get`) converts to linear for Slate. In PIE I read the painted colours back off the widgets and converted them to hex again, and they matched the mockup values exactly.

### Choosing the palette

Which palette applies follows a fixed order: a console override first, then "has this machine's meta save recorded any ending" (the after-ending palette), then a world flag for the later story stage, then the default. In a game map the flag comes from the replicated world flags on the game state. In the main menu it comes from the live run or the saved slot. A client without a game state yet falls back to the default and repaints when the game state arrives.

The after-ending palette is generated from one accent colour, the same way the mockup's script does it: take the accent's hue, then build each token as `hsl(hue, S, L)` with a saturation and lightness per token. Those percentages are editable in the settings as accent tones. A few tokens (the amber, the warning red, the corner bracket colour) are copied from the default palette, so warnings keep their meaning whatever accent the player picks. For the violet preset that gives a background of `#0B0911` and a body text colour of `#ECEAF0`; I worked those out by hand from the CSS formula and got the same values in PIE.

The accent and font set are saved per machine in `GameUserSettings.ini` through the game user settings class. The console commands that switch them for testing don't save.

## Repainting without rebuilding

The part that makes runtime palettes cheap is a small helper, `FPseudoUIStyleBindings`, one per widget. When a widget paints a text, a text shadow, a border or a button from a token, it registers the pair with the helper: which widget, which kind of property, which token, and an opacity. On `OnStyleChanged` the helper walks its list and sets the new colours on the existing widgets.

Binding the same widget again just swaps its token, which is how focus and the active tab work: a focused button rebinds from `Panel` to `Ice2`, and the old binding is replaced instead of stacking. The helper subscribes to the subsystem on its first bind and unsubscribes in its destructor, so a closed menu leaves nothing behind. Because nothing is rebuilt, focus, the current page and scroll positions survive a palette change.

<figure>
  <img src="/blog/pseudo-ui-style-01.jpg" alt="The same inventory with the violet accent applied while it stayed open: the selected row takes the accent, the title keeps its amber." loading="lazy">
  <figcaption>The same inventory with the violet accent applied while it stayed open: the selected row takes the accent, the title keeps its amber.</figcaption>
</figure>

## Mapping old literals to tokens

The tedious part was deciding what each old colour meant. The mapping I ended up with:

- titles and active tabs → `Amber`
- white labels and light grey body text → `Fg`; mid grey status text → `Dim`; faint hints and "empty" text → `Mute`
- dark button fills → `Panel`; focused or selected fills → `Ice2`
- black backdrops → `Bg` at 0.9 opacity for full-screen menus, 0.8 for overlay panels
- link bars in the skill tree → `Edge`; a glitch red in dialogue → `Ember`

Opacity is a token-level setting too (screen backdrop, overlay panel and text shadow), so "make the backdrop a bit lighter" is one field in Project Settings.

The gameplay HUD stays out of the style source on purpose. Dice grades, QTE results, ammo colours, health, stamina and barrier bars, ally and enemy markers and damage numbers keep their own colours, because those colours carry meaning a palette swap shouldn't change. Colour-blind presets may move some of them in later.

## Checking it on two machines

I tested in PIE with a listen server and one client on a combat test map. The inventory was opened on both by injecting the input action, then the palette was switched by console command in both worlds while the menu stayed open. After each switch I read the colours back from the painted widgets:

| State | Machine | Ice | Title (Amber) | Item label (Fg) | Backdrop (Bg) |
|---|---|---|---|---|---|
| Default | host / client | 8FDCF5 / 8FDCF5 | F2B544 / F2B544 | E6EEF3 / E6EEF3 | 070B12 a0.90 / same |
| Later story stage | host / client | 3DDC84 / 3DDC84 | FFB020 / FFB020 | F2F5F3 / F2F5F3 | 0B100D a0.90 / same |
| After ending, violet | host / client | B79CFF / B79CFF | F2B544 / F2B544 | ECEAF0 / ECEAF0 | 0B0911 a0.90 / same |

The open inventory repainted on every switch without being reopened, and the skill tree showed the same values. A grep of the menu widget files for `FLinearColor(`, `FColor(` and the named colour constants found no colours left; the only hit is the loading screen's white fade multiplier, which is an alpha ramp, not a colour. The settings object loaded with every field when read through Python from its default object. I didn't open the Project Settings window itself, so that part is checked by data, not by eye.

One surprise came from my own machine: the local meta save already had an ending recorded from testing, so PIE picked the after-ending palette by default. With the default accent it looks almost like the normal palette, which made it easy to miss. Deleting the meta save or forcing the palette by command shows the normal one.

## Setting this up in your project

A few things that carry over to any C++ UMG project:

- Put the palette in a `UDeveloperSettings` subclass with `Config=Game`. You get a Project Settings page and ini storage for free.
- Store designer-facing colours as `FColor` so the hex matches your mockup, and convert to linear only where Slate needs it.
- Keep the "which palette now" rule in one subsystem that broadcasts a change event. Widgets ask it for tokens and never read the settings directly.
- Give each widget a binding list (widget, property kind, token, opacity) that subscribes on first use and unsubscribes in its destructor. Repaint by walking the list; don't rebuild the widget.
- Leave colours that carry gameplay meaning out of the palette.

## Still open

The after-ending palette currently applies once any ending is recorded on this machine, and endings are written on the host only, so a client in co-op keeps its own palette after a shared ending. That is fine for single-player story maps and may change later. The flag for the later story stage exists but nothing in the game sets it yet; the story beat that reveals it will. Fonts, the title screen and the settings screen were the next steps of the same UI pass: [switchable UI fonts](./2026-12-27-pseudo-runtime-composite-font-tabular-figures-bforcemonospaced-font-setting), [the title screen](./2026-12-27-pseudo-title-screen-umg-nativepaint-scalebox-paint-space-geometry) and [the settings and accessibility screen](./2026-12-27-pseudo-settings-accessibility-hud-scale-dynamic-hud-colour-vision-deficiency).
