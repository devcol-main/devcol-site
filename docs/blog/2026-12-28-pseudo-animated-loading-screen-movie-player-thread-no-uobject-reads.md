---
title: "An Animated Loading Screen That Keeps Moving During a Blocking Load in UE5: Painting on the Movie Player Thread Without Reading UObjects"
description: "How I built a custom UE5 loading screen as a plain Slate SLeafWidget that the movie player keeps painting while the game thread is blocked by a map load: copy colours, fonts, tip text and settings into a plain struct on the game thread, read no UObject in OnPaint, and drive the animation as a pure function of FPlatformTime since a shared start time so the movie player copy and the viewport overlay show the same frame at the hand-off. Also: a random tip that never repeats, letter spacing Slate ignores in painted text, and a rolling die that replaced the first spinner."
date: 2026-12-28
publishAt: 2026-12-28
workedOn: 2026-11-14
track: "Loading screen look"
category: "Build Logs"
sidebar: "Animated Loading Screen"
image: /blog/pseudo-loading-look-c.jpg
outline: deep
tags: [UE5, Loading Screen, Slate, UI, C++]
---

# An Animated Loading Screen That Keeps Moving During a Blocking Load in UE5: Painting on the Movie Player Thread Without Reading UObjects

A loading screen widget handed to Unreal's movie player is painted on the Slate loading thread while the game thread is stuck in the map load. That gives you smooth animation during the load, as long as the widget never touches a UObject. The pattern I used: build a plain struct with everything the screen needs (colours, fonts, text, settings) on the game thread, give the widget a copy, and compute every animated value from `FPlatformTime::Seconds()` minus a start time instead of keeping state. Then the copy shown by the movie player and the copy on the game viewport draw the same pose, and nothing jumps when one replaces the other. This is the look pass on the loading screen of PSEUDO, my UE5 action game.

<figure>
  <img src="/blog/pseudo-loading-look-c.jpg" alt="The loading screen during a blocking load: a dark backdrop with a soft centre glow, a TIP heading with one tip line at the bottom left, and the first spinner at the bottom right." loading="lazy">
  <figcaption>The loading screen during a blocking load: a dark backdrop with a soft centre glow, a TIP heading with one tip line at the bottom left, and the first spinner at the bottom right.</figcaption>
</figure>

When the screen goes up and when it comes down (waiting for streaming, asset compilation and settled frames) was the subject of [the previous loading screen post](./2026-12-26-pseudo-loading-screen-wait-texture-streaming-lumen-settle-camera-cut). None of that changed here. Only the widget the loading screen subsystem builds is new.

## Two copies of the screen, two threads

My loading screen subsystem shows the screen in two places. During a blocking load the movie player takes over and paints its widget on the loading thread. Before and after that, while the game thread runs, an overlay on the game viewport shows the screen and fades it out once the new map is ready. Both are built by one function, `MakeLoadingWidget`.

```mermaid
flowchart LR
  Show[ShowLoadingScreen: PickTip] --> Make[MakeLoadingWidget: look struct by value]
  Make --> Overlay[Game viewport overlay: fades with the subsystem's alpha]
  Make --> Movie[Movie player copy: blocking load, loading thread]
  Overlay --> Paint[OnPaint]
  Movie --> Paint
  Paint --> Angle[animation = now - start time]
```

The widget is a volatile `SLeafWidget`. It paints everything into the 1920 x 1080 mockup frame, scaled with a uniform fit like my title screen. Volatile means Slate repaints it every frame instead of caching it, which an animated widget needs.

## What the widget is allowed to read

While the movie player paints, the game thread is blocked in the load, so `OnPaint` reads nothing but its own data. On the game thread, `MakeLoadingWidget` copies into a struct (`FPseudoLoadingLook`):

- the current palette colours,
- the three fonts (number font for the seed text, title font for the "TIP" heading, body font for the tip),
- the tip text,
- whether reduced motion is on,
- the animation speed from the project's UI settings,
- the start time.

Only the overlay copy has one more thing: a fade attribute that reads the subsystem's alpha. That attribute is evaluated on the game thread, where the overlay lives, so it is safe there and absent in the movie player copy.

Fonts need one more step. A plain Slate widget keeps no UObject reference to the font it draws with, so something else has to keep the `UFont` alive; in my game the UI style subsystem holds the fonts. I wrote about that in [the font post](./2026-12-27-pseudo-runtime-composite-font-tabular-figures-bforcemonospaced-font-setting).

## Animation as a function of time

The first version had a spinner. Its angle was computed directly from time:

```cpp
// OnPaint
const double Elapsed = FPlatformTime::Seconds() - Look.StartTime;
const float Turn = Look.bMotion && Look.SpinSeconds > 0.f ? float(FMath::Fmod(Elapsed, double(Look.SpinSeconds)) / Look.SpinSeconds) : 0.f;
```

Both copies get the same start time, so when the movie player hands the screen back to the overlay, the overlay draws exactly the angle the movie player would have drawn next. If each widget counted its own frames or accumulated delta time, the hand-off would show a jump.

To check that the screen really moves during the load, I added one log line after the map load: how many times the movie player painted the screen during the blocking load. The opening map's first load blocked for 11.01 s and the movie player painted 641 times, about 57 frames per second. Going from the opening map to the next stage blocked for 7.44 s with 416 paints. I also took screenshots 0.25 s apart during a New Game load at 720p, and every pair differed.

<figure>
  <img src="/blog/pseudo-loading-look-01.jpg" alt="Four crops of the first spinner taken 0.25 s apart during the New Game blocking load: the spiral turns while the butterfly in the middle stays still." loading="lazy">
  <figcaption>Four crops of the first spinner taken 0.25 s apart during the New Game blocking load: the spiral turns while the butterfly in the middle stays still.</figcaption>
</figure>

The spiral was the mockup's SVG path (six large-arc circle arcs) turned into a polyline once, with each arc's centre found by the SVG arc rules, and rotated around the view-box centre. The butterfly in the middle is the title screen's mark; I moved its drawing into a shared function so both screens call the same code.

## The die that replaced the spinner

A day later I replaced the spinner with a rolling die: a rounded-square die that tips over its bottom-right edge onto a thin floor line, four times per pass, then fades out and fades in again at the left end of the track. Each step pauses on the floor, then tips 90 degrees with an ease-in (slow over the edge, quick fall). Its centre turns around the floor edge, so it rolls instead of sliding. The face changes when it lands, from a fixed order of 12 faces with no face twice in a row.

The die kept the same rule as the spinner. Its pose is a pure function of `FPlatformTime::Seconds() - StartTime`, with no stored state, so the movie player and the overlay still agree, and the loading thread still reads no UObject. With reduced motion on, the die rests at the start of the track showing 5.

One limit follows from that design. If the game thread hitches while the overlay is up, the die freezes and then jumps ahead to where time says it should be. The movie player copy keeps painting during the blocking load itself, so this only affects the overlay.

## Tips, and letter spacing that Slate ignores

Each time the screen goes up it picks one tip from a list in the project settings (10 by default, short combat rules without key names, since keys can be remapped). In the first test runs two launches in a row showed the same tip. The random stream is now seeded from the clock, and the pick never repeats the previous tip; after that the tip changed between launches.

The "TIP" heading has wide letter spacing in the mockup. Slate ignores `FSlateFontInfo::LetterSpacing` in painted text, so I draw the heading glyph by glyph with 0.3 em between them. The same limit means the title screen's spaced logo doesn't show its spacing yet either.

## Did the new widget slow the loading down?

The readiness waits from the earlier work stayed within run-to-run spread in an uncooked `-game` build. For example, the opening map to the first stage took 2.36, 2.21 and 1.42 s against 2.32 s before. No screen timed out; every one came down when the player had arrived.

In PIE with a listen server and one client, a seamless travel to another map and back hid the screen on both machines both times, about 0.1 to 0.3 s later than before. That difference was in the waits themselves (the pawn arrived later, the settle frames took a little longer), and the worst frame while the screen was up was the map load frame. After the screen came down the worst frame was 23.5 ms.

## Doing this in your own project

- Build the movie player widget from copied data. If `OnPaint` needs a value from a UObject, copy it into the widget when you create it.
- Keep fonts alive from somewhere with a `UPROPERTY` reference; the Slate widget won't.
- Compute animation from a shared start time and the platform clock. Then any number of copies stay in sync and a hitch only skips ahead.
- Mark the widget volatile so Slate repaints it every frame.
- Log how many times the movie player painted during the load. It is the simplest proof that your animation runs.

Left for later: the mockup's stage name block at the top left (it needs the destination's name before the load starts), and the centre glow, which is 64 stacked ellipses and can still show faint banding on some monitors.
