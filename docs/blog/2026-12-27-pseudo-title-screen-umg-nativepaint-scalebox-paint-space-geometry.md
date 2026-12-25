---
title: "A UE5 Title Screen That Mixes UMG Buttons and NativePaint: One ScaleBox Fit, Selection Brackets from GetPaintSpaceGeometry, and Hover That Takes Focus"
description: "Building an animated title screen in UE5 C++: keep the focusable menu in UMG for keyboard, gamepad and mouse navigation, paint the dial, dice and particles in NativePaint, and put both in the same 1920 x 1080 ScaleBox fit. Selection brackets drawn from the focused button's paint-space geometry (the cached tick geometry put them off by DPI and window offset), mouse hover that moves keyboard focus, a die that never rolls the same face twice, a reduced-motion switch, and a unity build error from a file-scope using-directive."
date: 2026-12-27
publishAt: 2026-12-27
workedOn: 2026-11-13
track: "Title screen"
category: "Build Logs"
sidebar: "Title Screen: UMG + Paint"
image: /blog/pseudo-title-screen-c.jpg
outline: deep
tags: [UE5, UI, UMG, Slate, C++]
---

# A UE5 Title Screen That Mixes UMG Buttons and NativePaint: One ScaleBox Fit, Selection Brackets from GetPaintSpaceGeometry, and Hover That Takes Focus

If you want a title screen with a lot of moving decoration but still need real keyboard, gamepad and mouse navigation, you can split it: keep everything focusable in UMG, paint everything decorative in `NativePaint`, and put both inside the same `ScaleBox` fit so they line up at any window size. Two details decide whether it holds together. Draw anything that follows focus from the focused widget's paint-space geometry (`GetPaintSpaceGeometry`), not the geometry cached at tick. And let mouse hover move keyboard focus, so there is only one selection. This is how I built the title screen of PSEUDO, my UE5 action game, from a 1920 x 1080 mockup.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-title-screen-c.jpg" alt="Focusable menu items in UMG, the dial and dice painted, both in one 1920 x 1080 fit." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-title-screen-c-dark.jpg" alt="Focusable menu items in UMG, the dial and dice painted, both in one 1920 x 1080 fit." loading="lazy">
</figure>

## What the screen has to do

The mockup has a block on the left with a butterfly mark, the logo in large letter-spaced type and a subtitle, and the menu below it: CONTINUE (with a summary of the save), NEW GAME, MULTIPLAY, SYSTEM and QUIT. The selected item is marked by four white corner brackets. On the right is an 820 px dial: a panel disc, a ring that turns once every 300 seconds with dice faces 1 to 6 around it, dotted ticks, dashed rings, a sweep hand that turns every 16 seconds, and a die in the middle that spins slowly and rolls to a new face every 1.6 seconds. Around all of that drift 26 dots and two butterflies with flapping wings. The logo glitches now and then, and its text changes as the story moves on.

None of that decoration needs to be a widget. The menu does: it has to take focus, respond to the D-pad and arrow keys, accept clicks and fire `OnClicked`.

## The widget tree and the painted layers share one frame

I kept the existing menu column (the buttons, their navigation and focus handling) and moved it into `ScaleBox (ScaleToFit) > SizeBox 1920 x 1080 > CanvasPanel`. Inside that canvas the column sits at (140, 600), the mockup's pixel position. The painted part uses the same uniform fit, computed from the same 1920 x 1080 frame, so a point in mockup pixels lands on the same spot whether it is a widget slot or a painted shape.

```mermaid
flowchart TD
  Root[CanvasPanel Root] --> Backdrop[Border, background token]
  Root --> Fit[ScaleBox ScaleToFit]
  Fit --> Box[SizeBox 1920x1080]
  Box --> Frame[CanvasPanel]
  Frame --> Column[VerticalBox at 140,600]
  Column --> Items[5 menu buttons: label + small line]
  Root -. NativePaint, same 1920x1080 fit .-> P1[dots] --> P2[dial + die] --> P3[butterflies] --> P4[mark + logo + subtitle] --> P5[version, prompts] --> P6[brackets on the focused item]
```

The painting is done the same way as the radial skill tree from an earlier pass ([a radial skill tree in NativePaint](./2026-12-23-pseudo-skill-tree-radial-dial-nativepaint-gamepad-navigation)): layers in order, each a function of time. All colours are palette tokens and all text goes through the font slots from the [font setting](./2026-12-27-pseudo-runtime-composite-font-tabular-figures-bforcemonospaced-font-setting), so switching to the sans font repaints the logo, menu and prompts at once.

I tested at 1280 x 720 (frame scale 0.667) and at 2400 x 1350. The logo box and the dial box are in the same places relative to the frame in both, with a 392 px gap between them in mockup pixels and no overlap.

### The mockup's sizes are view-box units

One number tripped me up. The mockup gives the centre die as 156, but the dial is drawn in a 1000-unit view box inside an 820 px box, so on screen the die is about 128 px. I followed the picture, not the raw number.

## Brackets that follow focus: paint space, not tick space

The selection brackets are four corners, 14 px arms and 2 px thick, drawn around whichever button has focus. My first try took the button's cached geometry during tick and drew from that. The brackets landed off the button, shifted by the DPI scale and the window offset, because the geometry cached at tick is in a different space from the one `NativePaint` draws in.

Taking the focused button's `GetPaintSpaceGeometry()` inside the paint call fixed it. If you paint anything that has to sit on a child widget, ask for that widget's paint-space geometry at paint time.

The buttons themselves have no brush at all: all four states are `NoDrawType`, with zero padding and 22 / 12 content padding. The only selection display is the painted brackets plus the label colour (the foreground token for the focused item, the dim token for the rest), so no colour is hard-coded in a button style.

## One selection for mouse and gamepad

On many PC menus the mouse highlights one item while the keyboard focus sits on another. I made hover take focus (`HandleHovered` on the menu button sets keyboard focus), so mouse and pad share a single selection and the brackets follow the mouse. The ending screen's buttons got the same behaviour.

The side effect: if the mouse pointer happens to rest over an item when the screen opens, that item takes focus. I left that as is.

CONTINUE is disabled when there is no save: not focusable, skipped by navigation, drawn in the mute colour at 60 %. Focus starts on CONTINUE when there is a save and on NEW GAME when there is not. The summary next to it reads `Run N - <map> - MM/DD HH:MM` from the save slot. The mockup shows a stage name and play time, but the save does not record those yet.

The flat menu replaced an older STORY sub-menu (STORY > CONTINUE / NEW GAME / BACK), and that code was removed.

## A die that never shows the same face twice

The centre die rolls every 1.6 seconds. A plain `RandRange(1, 6)` repeats the face about one time in six, and a "roll" that lands on the same face looks like nothing happened. So the next face is drawn uniformly from the other five:

```cpp
int32 NextFace(int32 Previous)
{
	// 1..5 skipping Previous: uniform over the five other faces, never the same twice
	int32 Face = FMath::RandRange(1, Previous >= 1 && Previous <= 6 ? 5 : 6);
	if (Previous >= 1 && Previous <= 6 && Face >= Previous)
	{
		++Face;
	}
	return Face;
}
```

A console report counts rolls and repeats. After 164.6 seconds it showed 102 rolls (164.6 / 1.6 = 102.9 expected), 0 repeats, and all six faces seen: 15, 14, 14, 17, 17 and 25 times.

## Logo glitch and a slashed zero

The glitch follows the mockup's CSS keyframes: a jitter of -4 / +3 px near the end of each cycle, plus two horizontal slices of the logo drawn as clipped copies of the text, shifted sideways and tinted with the ice and ember colours. Its cycle length depends on the story stage.

At some point the logo contains a zero, and in some fonts a zero and a capital O look the same. Instead of relying on the font, I draw a slash through it: a filled quad 0.64 times the glyph width (plus tracking) long, 9 px thick, at -56 degrees, centred on the digit. It reads as a zero in either font.

## Reduced motion

All motion runs on widget tick time, and a reduced-motion setting (or a console variable) stops it: the dots stay still, the ring, sweep, die spin, glitch and butterflies stop, and the die sits upright. The face still changes every 1.6 seconds, without the roll animation, as in the mockup. The butterflies are hidden in this mode; in the mockup they park in the top-left corner, which looked like a mistake.

## A unity build error from a using-directive

Adding the new `.cpp` changed how Unreal grouped files into unity build units. Another menu file had a file-scope `using namespace` for the skill dial helpers, and once it shared a unit with other files, its `Center` function clashed with locals of the same name there. Warning C4459 (a declaration hides a global one) is treated as an error, so the build failed. I renamed the helper to `DialCenter`, and the new title screen code qualifies its own namespace instead of using a directive. Under unity builds a file-scope `using namespace` in a `.cpp` reaches every other file in the same unit.

## Checks and leftovers

I ran the title in a standalone game window. Keyboard navigation starts on NEW GAME without a save, goes down through MULTIPLAY, SYSTEM and QUIT and stops there, and going up skips the locked CONTINUE. A mouse hover over QUIT moves the brackets; clicking SYSTEM opens the settings, Esc returns to the title with SYSTEM focused, and QUIT exits. NEW GAME loads the opening map as a listen server. After saving in the hub, CONTINUE became enabled and focused with "Run 6 - Hub - 11/13 21:51" and loaded the hub. A real gamepad was not tested, but the D-pad goes through the same Slate navigation as the arrow keys.

Some gaps remain:

- Slate's own keyboard focus rectangle (a thin blue outline) still shows next to the brackets after keyboard navigation. It is the engine's focus brush and UMG has no per-widget switch for it; it needs a style override or a custom button.
- The menu rows are a little taller than in the mockup, because Slate's line height for the font differs from the CSS line height.
- The version text shows `v1.0.0.0` because the project version in Project Settings is not set.
