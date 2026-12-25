---
title: "Switchable UI Fonts in UE5 C++ UMG: Runtime Composite Fonts, Tabular Digits with bForceMonospaced, and Staging OFL Licences"
description: "How I added a player font setting to a UE5 game whose menus and HUD are built in C++ UMG: one runtime composite UFont per family with typefaces by weight, a size threshold that picks the title or body slot, fixed-width digits through FSlateFontInfo::bForceMonospaced because Slate cannot turn on the OpenType tnum feature, filling FCompositeFont from editor Python through a small C++ helper, and staging the font licence files next to the pak."
date: 2026-12-27
publishAt: 2026-12-27
workedOn: 2026-11-13
track: "UI fonts"
category: "Build Logs"
sidebar: "Switchable UI Fonts"
image: /blog/pseudo-ui-fonts-c.jpg
outline: deep
tags: [UE5, UI, UMG, Slate, Fonts, C++]
---

# Switchable UI Fonts in UE5 C++ UMG: Runtime Composite Fonts, Tabular Digits with bForceMonospaced, and Staging OFL Licences

This post covers the parts of a player-selectable UI font in UE5 that took more than an import: how to lay out composite font assets so a weight change is a settings edit, how to get fixed-width digits when Slate's text shaper cannot switch on OpenType features (use `FSlateFontInfo::bForceMonospaced` on the number texts only), how to fill a composite font from editor Python, and how to ship the licence files with a packaged build. The example is PSEUDO, my UE5 action game. Its menus and HUD are UMG widgets built in C++, and it now ships with two fonts: Hahmlet, a serif, as the default, and Paperlogy, a sans, as an option. Both cover Korean as well as Latin.

<figure>
  <img src="/blog/pseudo-ui-fonts-c.jpg" alt="The settings screen in Hahmlet, with a Korean test line and the digits 0123456789 written into two of the labels." loading="lazy">
  <figcaption>The settings screen in Hahmlet, with a Korean test line and the digits 0123456789 written into two of the labels.</figcaption>
</figure>

This builds on the previous step, where every menu colour moved into named tokens with a repaint path ([one style source for every menu colour](./2026-12-26-pseudo-ui-style-tokens-udevelopersettings-repaint-open-menus)). That pass left empty font slots in the same settings class. This pass filled them.

## One composite font per family, typefaces named by weight

For each family I imported the static TTFs as Font Face assets (Light, Regular, SemiBold, Bold, ExtraBold) and made one runtime composite `UFont` that lists them as typefaces under those five names. A slot in the style settings is then a pair: a font asset and a typeface name. The title slot is family / `Bold`, the body slot is family / `Regular`.

I chose this over one font asset per weight because it keeps later changes cheap. If the mockup decides titles should be SemiBold, that is one field in Project Settings, with no new asset and no code change. The font cache type is Runtime, and the Font Faces keep the default Lazy Load policy.

A font set is an entry in the settings: an id, a display name, the title and body fonts and typefaces, and a number width (more on that below). The Font row in the settings menu lists whatever sets exist, so adding a third family is an import plus one settings entry.

### Filling FCompositeFont from editor Python

`FFontData`, `FTypeface` and `FCompositeFont` are not exposed to Python, so a script cannot fill a composite font's default typeface directly. I added a small editor library function in C++, `SetFontTypefaces(Font, Names, Faces)`, that takes the typeface names and Font Face assets and writes them into the font's default typeface. The import script then runs in two calls per family: one that creates the Font Faces from the TTFs, one that builds the composite font from them.

## Which text gets the title slot

The menus have a lot of text helpers, and I did not want to touch every call site. So the font binding takes a size and decides: text at or above `TitleMinSize` (22) gets the title slot, anything smaller gets the body slot. Every `MakeText` / `AddText` helper calls it.

```cpp
UTextBlock* UPseudoSettingsWidget::MakeText(int32 Size, EPseudoUIColor Color, const FString& Text)
{
	UTextBlock* Block = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass());
	UIStyle.Font(Block, Size);          // title slot at >= TitleMinSize, body slot below
	UIStyle.Text(Block, Color);
	...
}
```

That one rule put headings in Bold without editing them one by one: the settings and inventory titles at 26, the test zone title at 22, the ending at 34, the main menu title at 56, notices, the dice banner, QTE keys and results, and the perfect-input pop-up. Everything else became Regular. For the odd exception there is an overload that takes an explicit role.

The HUD widgets (dice, QTE, quick slot, ranged, health, boss bar, enemy status, player overhead, the perfect pop-up) got the same binding member, but for fonts only. Their colours stay outside the style source because they carry gameplay meaning.

## Fixed-width digits without OpenType features

Numbers that change every frame, like an HP readout, jitter if each digit has a different width. In print you would turn on tabular figures (the OpenType `tnum` feature). Hahmlet has a `tnum` feature, but its default digits are proportional, with advances from 496 to 681 units. Slate's text shaper has no switch for OpenType features, so `tnum` is out of reach. Paperlogy's digits happen to be fixed already.

The way around it is a third font role, `Number`: the body slot with `FSlateFontInfo::bForceMonospaced` set and `MonospacedWidth` taken from the font set.

```cpp
const FPseudoUIFontSet* Set = UPseudoUIStyleSettings::Get()->FindFontSet(Style ? Style->FontSetId : NAME_None);
if (UFont* Font = Set ? (bTitle ? Set->TitleFont : Set->BodyFont).LoadSynchronous() : nullptr)
{
	Info = FSlateFontInfo(Font, static_cast<float>(Size), bTitle ? Set->TitleTypeface : Set->BodyTypeface);
	NumberWidth = Set->NumberWidth;
}
...
if (Role == EPseudoUIFontRole::Number)
{
	// Tabular figures: every glyph gets the same advance, centred in its cell
	Info.bForceMonospaced = true;
	Info.MonospacedWidth = NumberWidth;
}
```

`MonospacedWidth` is a fraction of the font size; I use 0.70 for Hahmlet and 0.68 for Paperlogy. The shaper centres each glyph in its cell, so the digits line up like tabular figures.

The catch is that forced monospacing applies to every character in the text block, letters included, and words then look like a typewriter font. So I used the `Number` role only on texts that are numbers first: dice faces, the HP line (`HP  295 / 325`), the quick-slot keycap digits and counts, and the spawn count in the test zone menu. Texts that mix words and numbers, like the ammo line with its ammo name, stay proportional. Splitting those into a label block and a number block is a question for the HUD redesign.

## Switching fonts while menus are open

The font bindings live in the same per-widget helper as the colour bindings, as a new kind that remembers the role, size and letter spacing. Changing the font set broadcasts the same `OnStyleChanged` event, and every live binding applies the new font to its existing text block. Nothing is rebuilt, so focus and scroll position survive.

The setting itself is instant. Most rows in the settings screen wait for Apply, but the Font row calls the change directly, saves it, and the status line says "Applied and saved." Defaults and Revert do not touch it. The value is stored per machine in `GameUserSettings.ini`, so in co-op each player picks their own font.

<figure>
  <img src="/blog/pseudo-ui-fonts-01.jpg" alt="The same screen after picking Paperlogy: every label, tab and button switched while the menu stayed open." loading="lazy">
  <figcaption>The same screen after picking Paperlogy: every label, tab and button switched while the menu stayed open.</figcaption>
</figure>

### The loading screen holds no UObject references

The loading screen is plain Slate on the movie thread, between maps, with no world. It reads its font once, on the game thread, when the widget is built; the style subsystem's getter now accepts a game instance directly for that case. Plain Slate widgets keep no UObject reference to the font they draw with, so something else has to keep the `UFont` alive. The subsystem holds every set's fonts in a `UPROPERTY` array for that reason. The loading screen font was not exercised in testing, since that needs a map travel; it uses the same getter as everything else.

## Getting the licence files into the package

Both fonts are under the SIL Open Font License 1.1, and neither download came with a licence file. I took the OFL text from each upstream repository, checked it against the TTF name tables, and put both into a `Licenses/Fonts/` folder at the project root. The fonts ship unmodified (UE stores the TTF bytes inside the Font Face asset), and there is a credit line in the ending credits.

Two lines in `Config/DefaultGame.ini` handle packaging:

```ini
[/Script/UnrealEd.ProjectPackagingSettings]
+DirectoriesToAlwaysStageAsNonUFS=(Path="../Licenses")
+DirectoriesToAlwaysCook=(Path="/Game/UI/Fonts")
```

The first stages the licence folder as loose files. The path is relative to the project's `Content` folder, which is why it starts with `..`. I read UAT's staging code to confirm that the `..` resolves inside the stage root, so the files land in `<Stage>/PSEUDO/Licenses/Fonts/` next to the pak. The second line is needed because the font assets are referenced only by soft paths in the settings default object, which the cook does not follow on its own. I have not run a cook and stage with these lines yet, so this part is checked by reading the code, not by a build.

## What the test run showed

I tested in PIE with a listen server and one client on a combat test map, reading back the font object, typeface and monospace flag of every `UTextBlock` in each game instance through Python:

| Step | Host | Client |
|---|---|---|
| Start, no saved setting | 47 Regular, 6 Bold, 8 Regular mono, all Hahmlet, 0 other fonts | same |
| Host picks Paperlogy | all Paperlogy | still Hahmlet |
| Client picks Paperlogy | Paperlogy | all Paperlogy |
| PIE restarted | Paperlogy | Paperlogy (read back from the ini) |

Korean text rendered in both fonts. A grep of the UI source for direct font assignments found nothing outside the style code, where the engine font remains the fallback for an empty slot.

A few things stay outside the system on purpose. World-space `UTextRenderComponent` labels, like damage numbers and pickup labels, need a bitmap or material font rather than a runtime composite font. The lock-on debug text is canvas text. The ranged crosshair glyph now uses the title slot like any other text, and goes back to the engine font if it sits off-centre in Hahmlet.

## Doing this in another project

- Make one runtime composite font per family with typefaces named by weight, and store "font + typeface name" in your settings. Weight changes then need no new assets.
- Pick the title or body slot from the text size in your text helper, so headings change without editing each call site.
- For digits that must not jitter, set `bForceMonospaced` and `MonospacedWidth` on a number-only text block. Do not use it on mixed text, because it monospaces the letters too.
- If you build composite fonts from editor Python, expect to write a small C++ helper; the typeface structs are not exposed.
- Plain Slate widgets do not keep their fonts loaded. Hold the `UFont` objects in a `UPROPERTY` somewhere long-lived.
- Soft-referenced fonts need `DirectoriesToAlwaysCook`, and loose licence files need `DirectoriesToAlwaysStageAsNonUFS`.

The title screen and the settings screen were rebuilt on top of these fonts next: [the title screen](./2026-12-27-pseudo-title-screen-umg-nativepaint-scalebox-paint-space-geometry) and [the settings and accessibility screen](./2026-12-27-pseudo-settings-accessibility-hud-scale-dynamic-hud-colour-vision-deficiency).
