---
title: "Parkour, Part 3: A Slope Slide in UE5 Multiplayer With No Ability and No RPC: a Custom Movement Mode Started Inside PhysWalking, IsMovingOnGround and a Floor Check That Caused Corrections"
description: "How I built a slope slide for a UE5 listen-server game as a custom movement mode on the Character Movement Component: the start is decided inside the walking move so client and server agree without a message, the slide reuses PhysWalking with a different velocity, IsMovingOnGround stays true so Jump and coyote time keep working, and a line trace under the capsule replaced CurrentFloor to stop small server corrections."
date: 2026-12-02
publishAt: 2026-12-02
workedOn: 2026-11-08
track: "Traversal"
category: "Parkour"
sidebar: "Part 3: Slope Slide"
image: /blog/pseudo-slope-slide-c.jpg
outline: deep
tags: [UE5, Parkour, Character Movement, Multiplayer, Animation]
---

# Parkour, Part 3: A Slope Slide in UE5 Multiplayer With No Ability and No RPC: a Custom Movement Mode Started Inside PhysWalking, IsMovingOnGround and a Floor Check That Caused Corrections

Walking down a slope the level has marked starts a slide in PSEUDO: the slope pulls, the stick steers a little, Jump leaves the slide at any point, and it ends by itself at the bottom, off an edge, or on a marked flat once it has slowed down. Unlike the [mantle](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check) and the [ladder](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail), the slide has no gameplay ability and sends no message of its own. If you want a slide in a multiplayer Unreal Engine 5 game, the idea worth copying is this: decide the start and the stop inside the character's own movement step, from the floor and the velocity that step produced. The server replays the same step and reaches the same answer, so the engine's movement prediction does all the networking. The one trap I hit was which floor check to trust, and it is described below.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-slope-slide-c.jpg" alt="The slide starts inside the walking move, so client and server switch on the same move with no message." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-slope-slide-c-dark.jpg" alt="The slide starts inside the walking move, so client and server switch on the same move with no message." loading="lazy">
</figure>

The walkable slope limit and the slope test ramps are on the [Level Metrics wiki page](/wiki/pseudo/systems/level-metrics).

## How a level marks a slide

A slope slides only if it carries the tag `SlideSurface`, either on the actor (Actor > Tags) or on one mesh component (Component Tags). That was the simplest thing to set on any mesh in any map, with no new asset. A physical material would also work, and would suit landscapes better, because a tag on a landscape component would make the whole landscape one slide. I left that for later.

The slide starts on its own: walking down a marked slope at least 8 degrees steep, with at least 150 cm/s of the velocity pointing down it. Walking up or across a marked slope does nothing. A button to start the slide would have meant a new input, and on a slide ramp the player would walk down it by default.

It ends in one of three ways:

- Off the marked surface: back to walking, and the walking brakes take the extra speed down. A slope's bottom is usually unmarked floor, so this is the common end.
- On a marked floor flatter than 8 degrees, once slower than 250 cm/s. A marked run-out keeps the slide going on the flat.
- Off an edge: falling, through the engine's normal walking fall check.

## A movement mode instead of an ability

In the ladder post, getting on and off went through a GAS ability with target data, because the client chose a ladder and the server had to check that choice. A slide has nothing to choose. Start, slide and stop all follow from the floor and the speed, and those change every frame. An ability would need a server re-scan for a state that changes every frame.

So the slide is a custom mode on my movement component, `MOVE_Custom` with a `PMOVE_Slide` sub-mode. The start check sits at the end of my `PhysWalking` override:

```cpp
void UPseudoCharacterMovementComponent::PhysWalking(float DeltaTime, int32 Iterations)
{
	Super::PhysWalking(DeltaTime, Iterations);

	// Decided inside the move, from the floor and the velocity this move produced: the owning client and the server replaying the
	// same move reach the same answer, so the switch needs no message. A simulated proxy takes the replicated mode instead.
	if (MovementMode == MOVE_Walking && CharacterOwner && CharacterOwner->GetLocalRole() != ROLE_SimulatedProxy && ShouldStartSlide())
	{
		SetMovementMode(MOVE_Custom, PMOVE_Slide);
	}
}
```

The owning client runs move n, finds itself over a marked slope moving down, and switches. It sends move n to the server as usual. The server replays move n with the same input, gets the same floor and the same velocity, and switches on the same move. If the two ever disagree, the server's position check corrects the client, as it would for any other movement difference. The other players' machines just receive the replicated movement mode.

```mermaid
sequenceDiagram
  participant C as Owning client
  participant S as Server
  participant P as Other player's machine
  C->>C: walking move n ends over a marked slope, moving down: switch to the slide mode
  C->>S: ServerMove n (normal move data)
  S->>S: replays move n, same floor and velocity, same switch
  loop sliding
    C->>S: ServerMove
    S->>S: same slide step, compares positions
  end
  S-->>P: replicated movement mode, position, velocity
  P->>P: anim instance sees the mode and plays the slide clip
```

## The slide is walking with a different velocity

I did not write new physics for the slide. `PhysSlide` calls the engine's `PhysWalking`, and my `CalcVelocity` override switches to a slide velocity while the mode is the slide. Steps, walls, floor height, ledges and falling off all work exactly as they do when walking. After the walking step, `PhysSlide` only checks whether the slide should stop.

```cpp
void UPseudoCharacterMovementComponent::PhysSlide(float DeltaTime, int32 Iterations)
{
	...	// simulated proxy: MoveAlongFloor with the replicated velocity, return
	Super::PhysWalking(DeltaTime, Iterations);   // CalcVelocity -> CalcSlideVelocity while the mode is the slide
	if (!IsInSlideMode())
	{
		return;   // CheckFall took it off an edge
	}
	if (!FindSlideSurface(Normal, Angle) || (Angle < Settings->SlideMinAngle && Velocity.Size2D() < Settings->SlideStopSpeed))
	{
		SetMovementMode(MOVE_Walking);
	}
}
```

The slide velocity is a pull down the slope of `g sin a cos a`, minus a friction of 200 cm/s per second, capped at 1500 cm/s. On the 20 degree test slope a 750 cm/s run-in reaches 865 cm/s at the bottom. On 12 degrees the pull and the friction cancel and the character keeps its run-in speed.

Steering only turns the velocity. Sideways stick adds up to 500 cm/s per second sideways while the speed stays the same, and the body turns to face the slide. My first value, 700, took a 1.4 s push off the side of a 5 m wide slope. With 500, 0.3 s of full stick moves the end of the slide about 90 cm sideways.

A simulated proxy needs the same care as in the ladder post: `PhysSlide` starts with a branch that moves the proxy along the floor with its replicated velocity and returns.

## Why the slide still counts as ground

`IsMovingOnGround()` returns true during the slide:

```cpp
bool UPseudoCharacterMovementComponent::IsMovingOnGround() const
{
	// The slide is ground movement: Jump works from it (CanAttemptJump), proxies keep their floor, the engine's walking code runs it
	return Super::IsMovingOnGround() || (IsInSlideMode() && UpdatedComponent);
}
```

That one line gave me a lot for free. The engine's jump checks pass, so Jump works from the slide with no change and keeps the slide's horizontal speed. Coyote time, the ladder walk-in from Part 2 and the mantle's ground press all work from the slide. If it returned false, Jump would do nothing while sliding, and every system that asks "is the character on the ground?" would need a second check for the slide.

Two more small changes were needed. The engine clears the current floor when it enters a custom mode, so `OnMovementModeChanged` finds the floor again. And my character arms coyote time when the slide ends by going off an edge, the same as when walking off one.

## The floor check that made client and server disagree

The first version used the capsule's floor (`CurrentFloor`, from the engine's floor sweep) to decide whether the character stood on a marked slope. It worked on screen, but the server corrected the client on about 5 of 40 slides: one correction of about 1.8 cm, 0.25 s after the slide started. Four more times only the movement mode differed, by less than 0.02 cm of position.

The start is at the crest, where the flat deck meets the slope. The capsule's floor sweep there touched either the deck's edge or the slope, and a sub-millimeter difference between the client's and the server's positions decided which. So the two machines sometimes switched to the slide on different moves. Their velocities then drifted 7 to 8 cm/s apart until the server corrected.

I first stopped the engine from combining moves while on a slide surface. A combined move runs two client frames as one on the server, and with a velocity that keeps growing that can give a different result. It costs a little more upload while sliding. It did not fix this, but I kept it.

The fix was to decide by a line trace straight down under the capsule center, and to use that hit's normal for the pull. A line under the center does not care about the deck's edge. After that, the last full run had no unexpected corrections.

That change broke something else. When the center passed the lip of a slope that ends in the air, the line hit nothing, the slide ended, and walking then stopped the character standing on the lip (2 of 3 runs). Now, over an edge, with nothing under the center, the capsule's floor decides, so the slide carries on and falls off. 3 of 3 after that.

## The slide pose on every machine

The clips come from Epic's Game Animation Sample: a drop into the slide, a loop and a getting-up clip, retargeted to my character with root motion locked and foot IK switched off by a curve. They sit in one montage with Enter, Loop and Exit sections.

Nothing plays them through the network. The anim instance on every machine looks at the replicated movement mode each frame: when the slide starts it plays Enter then Loop, on a ground end it plays Exit, and on an air end it blends out in 0.2 s. It polls each frame instead of reacting to a mode change event, so a correction replay on the owner does not restart the clip. An attack or a hit reaction during the slide takes over the body; the loop comes back after it.

The clips were made for flat ground. On a 20 to 30 degree slope the body sits back on the slope and the legs float slightly above it in places. The sample has a curve to lean the body toward the slope, which I am not using yet.

<figure>
  <img src="/blog/pseudo-slope-slide-01.jpg" alt="Mid-slide on the 20 degree slope, seen from the sliding player's own camera." loading="lazy">
  <figcaption>Mid-slide on the 20 degree slope, seen from the sliding player's own camera.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-slope-slide-02.jpg" alt="The same moment on the other machine: the slide pose is driven locally from the replicated movement mode." loading="lazy">
  <figcaption>The same moment on the other machine: the slide pose is driven locally from the replicated movement mode.</figcaption>
</figure>

## What the tests showed

The test map has six lanes: 20 and 30 degree marked slopes, a 12 degree one, an unmarked 25, a 25 with a marked flat run-out, and a 25 that ends in the air. Tests ran as a listen server with one client, with scripted input, three full runs over the fixes.

- 20 degree slope: 10 of 10 clean slides each on host and client. Every slide started within 40 cm of the top edge, took 1.00 to 1.05 s, ended walking past the bottom, and ended 0.0 cm apart on the two machines.
- The unmarked slope and walking up the marked one: no slides.
- Jump at the start, middle and end of the slide: 18 of 18, each leaving with 450 to 477 cm/s upward on both machines.
- Dash and double jump 0.8 s after a slide: 3 of 3 each per machine, with the double jump reaching the same height as on flat ground.
- Off the edge lane and along the run-out lane: 3 of 3 per machine.
- The other player sees the same slide pose at the same spot (compared from frozen screenshots on both machines).
- Mantle, ladder and vault tests still passed, with no server rejections. The only ladder misses were the same one-frame step limit of the test script described in Part 2, and they passed on a rerun.

Not tested: packet lag (the slide has no message of its own, so lag should only delay corrections, but I did not measure it), a client in a separate process, attacks or dashes during a slide, landing on a marked slope after a jump, slopes steeper than the 44.8 degree walkable limit, and moving slide surfaces.

## If you want a slide in your own UE5 game

1. Make it a custom movement mode, not an ability, if nothing about it is a player choice the server needs to check.
2. Decide the start at the end of your `PhysWalking` override and the stop at the end of the slide step, from that step's own floor and velocity. Skip the check on simulated proxies.
3. Reuse `PhysWalking` for the slide and change only the velocity in `CalcVelocity`.
4. Keep `IsMovingOnGround()` true while sliding, so jumping and everything else that checks the ground keeps working.
5. Do not trust the capsule's floor sweep at the crest of a slope for a decision both machines must agree on. A line trace under the capsule center is stable there. Keep the capsule floor for the case where nothing is under the center.
6. If your slide accelerates, consider not combining moves while sliding.
7. To test whether client and server agree, turn on `p.NetShowCorrections 1` and count the server's correction lines per slide.
