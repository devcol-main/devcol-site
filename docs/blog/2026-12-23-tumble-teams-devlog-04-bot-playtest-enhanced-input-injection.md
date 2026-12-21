---
title: "Tumble Teams DevLog #4: Two Bots Playing the Whole Series in UE5 Through Enhanced Input Injection, Fall Respawn, and a Jump Pad That Braked Mid-Air"
description: "A two-player playtest of my UE5 party game with no humans: a listen server and a client, each driven by a GameInstance subsystem that presses the same Enhanced Input actions a player would, so RPCs, prediction and replication are real. What the bots found (a tie on every round, an aim that ignored the throw's bias, missed jumps), the falling-braking bug that made a jump pad drop walking players short, plus new map layouts, fall zones and checkpoints."
date: 2026-12-23
publishAt: 2026-12-23
workedOn: 2026-12-21
track: "Bot playtest, map layouts"
category: "DevLogs"
sidebar: "DevLog #4: Bot Playtest"
image: /blog/tt-bot-playtest-c.jpg
outline: deep
tags: [UE5, Enhanced Input, Multiplayer, Testing, Character Movement]
---

# Tumble Teams DevLog #4: Two Bots Playing the Whole Series in UE5 Through Enhanced Input Injection, Fall Respawn, and a Jump Pad That Braked Mid-Air

At the end of [DevLog #3](./2026-10-24-tumble-teams-devlog-03-minigame-playlist) all five minigames were code-complete but nobody had played them. Before the first human playtest I built one that needs no people: two game instances, a listen server and a client on one PC, each with a bot that plays through the lobby, all five minigames and back to the lobby. The bots press the same Enhanced Input actions a player does, so the client's RPCs, movement prediction and replication all run for real. If you want the short version: drive your bot through `UEnhancedInputLocalPlayerSubsystem`'s input injection from a `UGameInstanceSubsystem`, log what it sees, and check the logs from a script.

Before that, the maps got their real layouts and players got a way back from a fall. The bots then found three problems, and one of them was a real movement bug.

<figure class="theme-img">
  <img class="img-light" src="/blog/tt-bot-playtest-c.jpg" alt="Two bots play the whole lobby to five minigames series through the same input actions as a player." loading="lazy">
  <img class="img-dark" src="/blog/tt-bot-playtest-c-dark.jpg" alt="Two bots play the whole lobby to five minigames series through the same input actions as a player." loading="lazy">
</figure>

## Map layouts and getting back from a fall

From a draft of layout options I picked one per map:

| Map | Layout |
|---|---|
| Obstacle Course | A straight gauntlet: hurdles, stepping stones, beams, spinners, a jump pad onto a deck |
| Take The Ground | A compact arena, with the main platform on an island in a moat |
| Snowball Fight | Fortress against fortress |
| Tag | A pinwheel playground of walls to run around |
| Dodgeball | The court with U-shaped bench zones along each team's own side |
| Lobby | A practice playground with a jump pad, hurdles, a jump platform and a dummy to kick |

Each map is built by a Python script in the editor, so a layout change is a script change plus a rerun, and each map keeps one floor colour.

Pits needed a way back. A **fall zone** is a box under a pit. When a pawn enters it, the game mode keeps the pawn, cancels its abilities and teleports it to a respawn point, which the current minigame's rules choose. In the Obstacle Course that is the furthest **checkpoint** the player has reached this round, with respawn slots spread across the lane so players don't land on each other; before the first checkpoint, it is a team start. In the other minigames with fall zones (Take The Ground's moat, for example) it is a team start. Falls are debounced to one every 0.25 s per pawn.

The Obstacle Course also got two gimmicks. A **spinner** takes its rotation from the replicated server time, so every screen shows the same angle without replicating a transform, and it knocks characters sideways. A **jump pad** launches the character on both the server and the owning client. That second part matters later.

## A bot that uses the player's inputs

The bot lives in a `UGameInstanceSubsystem`. It is only created in non-shipping builds started with `-TumbleAutoplay`:

```cpp
bool UTumbleAutoplaySubsystem::ShouldCreateSubsystem(UObject* Outer) const
{
#if UE_BUILD_SHIPPING
	return false;
#else
	return Super::ShouldCreateSubsystem(Outer) && TumbleAutoplay::ParseArgs(FCommandLine::Get()).bEnabled;
#endif
}
```

A GameInstance subsystem survives seamless travel, so one bot plays the whole lobby to minigames to lobby loop without being recreated per map. It ticks from the core ticker, reads the current map name, and switches to one behaviour per map.

Everything the bot does goes through the local player's Enhanced Input subsystem. Held inputs (move, sprint, a charged throw) use continuous injection; taps use a single injection:

```cpp
// Hold: start once, then only update the value while held
Input->StartContinuousInputInjectionForAction(Action, Value, {}, {});
Input->UpdateValueOfContinuousInputInjectionForAction(Action, Value);
Input->StopContinuousInputInjectionForAction(Action);

// Tap: one press through the same modifiers and triggers as a real key
Input->InjectInputForAction(Action, FInputActionValue(true), {}, {});
```

Injected input runs through the action's modifiers and triggers as if it came from a device, as described for [Inject Input for Action](https://dev.epicgames.com/documentation/unreal-engine/BlueprintAPI/Input/InjectInputforAction?lang=en-US) and on the [Enhanced Input overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine). So on the client, a bot's attack goes through the same ability activation and server RPC as a human's. The one shortcut is looking: the bot sets the control rotation directly to face its target.

What each bot does:

- **Lobby:** kicks the practice dummy.
- **Obstacle Course:** runs at the goal, checks the floor ahead with traces, and jumps at ledges.
- **Take The Ground:** heads for a platform and jumps onto it.
- **Snowball Fight:** gathers snow, aims, charges and throws, shatters enemy snowmen, and mashes to thaw when it is a snowman itself.
- **Tag:** the chaser chases and swings, the runner flees.
- **Dodgeball:** faces the nearest enemy and throws once a second.

### Logs as the test result

The bot logs lines like `[Autoplay] map ...`, `phase ...` and `seen <player> +<state>`: the last one appears when a replicated gameplay tag such as Tagged, Chaser, Out or Snowman shows up on another player, which proves the state reached that machine. It keys this by PlayerState, not by name, because two players started on one PC without Steam can share a name. The start line logs the random seed, so a run can be repeated. Once back in the lobby after the series, the bot quits the game.

A PowerShell script starts both instances (`-game`, null RHI by default, or two small windows with `-Render`), with dev-only overrides: 2 players are enough to start, rounds are capped at 20 s, overtime at 10 s, and single-round minigames at 60 s. When both have quit, it reads both logs and prints `PLAYTEST_OK`, `PLAYTEST_FAILED` or `BLOCKED`. It stops both processes in a `finally` block, so a Ctrl+C doesn't leave a server holding the port, and reports `BLOCKED` if the UDP port is already taken or there is less than about 6 GB of free RAM for two game instances.

Checks are hard or soft. **Hard** checks fail the run: both players reach the lobby, the countdown starts with 2 players, every minigame map loads and its round reaches Playing on the client, there are 5 minigame results, travel returns to the lobby, both bots quit cleanly, and neither log has a crash, assert or ensure. **Soft** checks are things bots only usually manage, like a hit or a tag, and print a warning.

The first full run took 356 s and passed every hard check. The soft side showed the loop working: 3 dummy kicks, 8 fall respawns at the first checkpoint, tags in both Tag rounds with the role swap, outs in both Dodgeball rounds, each seen on the client. It also showed three things that didn't happen.

## What the bots couldn't do, and why

I added a once-a-second position log and a way to start the series on one map for diagnosis. Then:

**Take The Ground ended 0 : 0 every round.** It wasn't the map. Both bots reached the main platform and stood on it, so each round was a 1 : 1 tie. I split them up: each bot goes for the main platform or the nearest sub-platform, swapped each round, along a route that only walks over floor.

**No snowball hit in 14 throws.** The bot's aim ignored how the throw ability actually launches: a +10° pitch bias, a 2200 cm/s launch speed, an origin offset from the body. Every throw overshot. The bot now solves the launch pitch from the real arc with the same numbers the ability uses (launch speed, origin offsets, gravity scale, pitch clamp), leads a moving target by the flight time, and subtracts the bias:

```cpp
TumbleAutoplay::SolveLaunchPitch(Speed, Gravity, Dist2D(Origin, Aim), Aim.Z - Origin.Z, LaunchPitch);
// The ability clamps the biased pitch to this range, so aim inside it.
LaunchPitch = FMath::Clamp(LaunchPitch, Config->MinThrowPitch, Config->MaxThrowPitch);
Face(Pawn, Aim, LaunchPitch - Config->ThrowPitchBiasDegrees);
```

Throw timing gets a little random jitter.

**Nobody finished the Obstacle Course.** The bots jumped at the edge of each stepping stone instead of its centre and fell into the first pit every time. Now they aim at the centre of each stone (measured with floor traces), keep their take-off target while in the air, and wait at a ledge until stamina is back. Past the stones they reached the jump pad, and landed short of the deck. That one wasn't the bot.

## The jump pad that braked mid-air

A player walking onto the pad (out of stamina, so not sprinting) was launched at 550 cm/s forward and, within about 0.2 s in the air, slowed down to 250, the walk speed. They fell short of the deck.

While falling, the Character Movement Component still has a max speed and a falling braking deceleration. `LaunchCharacter` sets the velocity once; it doesn't change those limits on the frames that follow. So a launch faster than the current max speed got braked back down to it.

The fix lives in the movement component. The pad calls `NotifyPadLaunch(HorizontalSpeed)` right after its `LaunchCharacter`, on the server and the owning client. Until the character leaves the falling mode, the max speed is at least the pad's speed and falling braking is 0:

```cpp
float UTumbleCharacterMovementComponent::PadLaunchMaxSpeed(bool bFalling, float PadSpeed, float BaseMaxSpeed)
{
	return bFalling ? FMath::Max(BaseMaxSpeed, PadSpeed) : BaseMaxSpeed;
}

float UTumbleCharacterMovementComponent::PadLaunchBraking(bool bFalling, float PadSpeed, float BaseBraking)
{
	return bFalling && PadSpeed > 0.f ? 0.f : BaseBraking;
}
```

`OnMovementModeChanged` clears the pad speed as soon as the character is no longer falling: a landing, or a fall-zone teleport that puts it back to walking. The two rules are static functions so a unit test can check them without a world. The lobby pad only launches straight up, so it is unchanged.

**If your launch pads, knockbacks or bounce pads come up short,** check whether the launched speed is above the character's walk or sprint speed. If it is, falling braking (`BrakingDecelerationFalling` together with your max speed) is pulling it back. Raise the speed limit and drop the braking for the flight, and clear both on landing.

One thing to check with real players: the pad speed is not part of the saved move, so a client that only grazes the edge of the pad might see a correction in flight.

## Where it stands

After these fixes the hard checks include the bot outcomes too: Take The Ground platform points, a snowball hit and an Obstacle finish. Because those are bot results, a failing one in an otherwise clean run gets one rerun before I treat it as a regression. Three full runs in a row passed, about 6.5 minutes each. Each had 6 or 7 dummy hits, both bots finishing the Obstacle Course, 7 to 15 snowball hits, and all 5 Take The Ground rounds won 4 : 2. The unit tests were at 169 of 169.

What the bots can't tell me is whether any of it is fun. Feel, animation, camera, readability, balance (chaser speed, court size, the pad's arc) and anything with three or more players still need people. The bot run replaces only the "does the loop work at all" part of a playtest. The questions for the human playtest:

- Do the Obstacle Course hurdles need a jump, are the stones and beams crossable with sprint-jumps, and does a full run take about 40 to 90 s?
- Does the moat in Take The Ground feel fair, and do 6 players fit on the main platform?
- Can Tag runners circle every wall, and is the raised centre an escape or a trap?
- Is the Dodgeball court too big for 2 vs 2?
- Does a knockback during a pad flight feel wrong now that nothing brakes it until landing?
