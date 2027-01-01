---
title: "Building an Endless-Looking Training Room in UE5: Boundary Walls That Fade In by Camera Distance, a Spawn Panel That Borrows the Arrow Keys With a High-Priority Input Mapping Context, and an Attacks-Off Switch for the AI"
description: "How I built a combat training room for a UE5 action game: a square room whose invisible BlockAll walls stop both the player and the spring arm, an unlit wall material that only appears near the camera so the room looks endless from the middle, a grid floor that fades into height fog, a spawn panel opened with a polled key that works in Shipping, arrow keys taken away from movement only while it is open with a runtime Enhanced Input mapping context at priority 10000, and an attacks-off tag that keeps enemies moving."
date: 2027-01-01
publishAt: 2027-01-01
workedOn: 2026-11-18
track: "Training room"
category: "Build Logs"
sidebar: "Training Room"
image: /blog/pseudo-training-room-c.jpg
outline: deep
tags: [UE5, Level Design, Materials, Enhanced Input, AI, UI, C++]
---

# Building an Endless-Looking Training Room in UE5: Boundary Walls That Fade In by Camera Distance, a Spawn Panel That Borrows the Arrow Keys With a High-Priority Input Mapping Context, and an Attacks-Off Switch for the AI

A training room needs walls, but walls you can see from the middle make it feel like a box. This post shows how to keep the walls out of sight until the player is near them while they still stop the player and the camera, and how to add an in-game spawn panel that takes over the arrow keys only while it is open. The short version: split each wall into an invisible blocking box and a separate visual plane whose opacity depends on the camera distance, poll the panel's open key instead of binding it, and steal keys from the movement input with a temporary Enhanced Input mapping context at a very high priority. The example is the training room in PSEUDO, my UE5 action game.

<figure>
  <img src="/blog/pseudo-training-room-c.jpg" alt="At the boundary the wall is fully visible: columns of green digital rain over a panel grid, with the floor grid glowing up to it." loading="lazy">
  <figcaption>At the boundary the wall is fully visible: columns of green digital rain over a panel grid, with the floor grid glowing up to it.</figcaption>
</figure>

## What the room is for

I already had a combat test map with [training dummies](./2026-11-26-pseudo-training-dummies-combat-test-map), but it is a developer map full of test props. The training room is meant to ship: a dark simulation space where a player can spawn any basic enemy type, turn their attacks or their AI off, make them unkillable, and refill their own health. The reference was the simulation rooms in action games: a dark floor with a glowing grid that disappears into fog, and a digital wall that only shows up when you walk to the edge.

The lighting had to stay neutral, because red blood and the green weapon dissolve both need to read against it, and the room had to hold 60 fps at High.

One actor owns the whole room: walls, the monster list, the default spawns and the switches. Everything a designer would tune lives in its Details panel, and the walls rebuild from a `WallHalfSize` value in `OnConstruction`.

## Walls you only see when you are close

The room is square, with inner wall faces 45 m from the centre (90 × 90 m). A square keeps the blocking simple: four boxes.

Each side has two parts:

- an invisible box with `BlockAll` collision, 60 m high, which blocks pawns, shots and the `Camera` channel;
- a plane with an unlit additive material that draws the look.

Keeping collision and looks apart meant the look could be anything, including fully transparent, without ever letting a player or the spring arm through. The camera test confirmed it: with the player's back to a wall 2 m away, the spring arm probe hit the box and pulled in, and the camera stayed inside the face.

The wall material draws columns of digital rain, a faint panel grid, a moving scan band and a line where the wall meets the floor. Its opacity depends on the distance from the camera to the pixel: zero beyond 25 m, full inside 3 m, and squared in between, so it rises late and fast. From the middle of the room the walls are invisible; at 18 m a faint shimmer shows where the edge is; at the face it is a full green wall at eye height. I did not want an invisible wall that looks open, because running into nothing feels like a bug. The fade gives the player a warning before contact.

<figure>
  <img src="/blog/pseudo-training-room-01.jpg" alt="From the middle of the room no wall is visible: the grid floor runs off into dark fog in every direction." loading="lazy">
  <figcaption>From the middle of the room no wall is visible: the grid floor runs off into dark fog in every direction.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-training-room-02.jpg" alt="About 18 m from the wall, a faint column of green rain appears ahead." loading="lazy">
  <figcaption>About 18 m from the wall, a faint column of green rain appears ahead.</figcaption>
</figure>

In a test I injected move input into each wall for 3 s. The pawn stopped at 4466 cm on all four sides: the inner face is at 4500 and the capsule radius is about 34.

<figure>
  <img src="/blog/pseudo-training-room-03.jpg" alt="Back to the wall: the camera has pulled in close behind the character instead of passing through the boundary." loading="lazy">
  <figcaption>Back to the wall: the camera has pulled in close behind the character instead of passing through the boundary.</figcaption>
</figure>

## A floor with no edge

The floor is a single 2 × 2 km slab with a grid material: thin lines every metre and brighter lines every 5 m, drawn a pixel wide and fading with distance. Dark height fog starts at 20 m and swallows the far edge of the slab, so there is no horizon line and no sky to build.

For light I used a white sun at 5 lux and 6200 K, a sky light captured from the scene, and an exposure volume with a histogram band of 1 to 4 EV100. A real-time sky light would have needed a sky atmosphere, which would have added a blue sky I did not want. The exposure band is a first guess I have not measured yet.

At 1920 × 1080 on High, the start view averaged 7.2 ms (9.5 ms worst) over 800 frames, GPU 6.4 ms.

## A panel key that works in Shipping

The panel opens with F7. The project already had an F7 binding for a debug zone menu, but that one is an exec binding, which only exists outside Shipping. The training panel is a game feature, so the room actor polls the key itself in its tick with `WasInputKeyJustPressed` for the local player. The debug menu command now returns at once on a training room map, so both do not fire.

The panel is display-only (`HitTestInvisible`) and does not switch the input mode. The player can keep moving and fighting with it open, which matters when you are spawning enemies next to you.

<figure>
  <img src="/blog/pseudo-training-room-04.jpg" alt="The training panel at the top right with rows for monster type, count, spawn, monster attacks, monster AI, unkillable, clear all and reset player HP, while three spawned minions attack the player." loading="lazy">
  <figcaption>The training panel at the top right with rows for monster type, count, spawn, monster attacks, monster AI, unkillable, clear all and reset player HP, while three spawned minions attack the player.</figcaption>
</figure>

## Borrowing the arrow keys from movement

The panel is driven with the arrow keys or the D-pad. Both were already in use: the arrows move the character, and the D-pad has the potion, the inventory and the dice switch. I did not want to touch the remapping system or add input assets, so while the panel is open it builds a mapping context at runtime:

```cpp
CaptureAction = NewObject<UInputAction>(this, TEXT("IA_TrainingPanelCapture"));
CaptureAction->bConsumeInput = true;
CaptureContext = NewObject<UInputMappingContext>(this, TEXT("IMC_TrainingPanelCapture"));
for (const FKey& Key : Keys) { CaptureContext->MapKey(CaptureAction, Key); }
Subsystem->AddMappingContext(CaptureContext, PseudoTrainingUI::CapturePriority);   // 10000, removed on close
```

One action that consumes input is mapped to the eight keys, and the context is added at priority 10000. [Enhanced Input](https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine) resolves keys that several contexts map by priority, so the movement context never sees those keys while the capture context is active. The room actor reads the keys itself (it polls them, the same as F7) and passes them to the panel. Closing the panel removes the context and movement gets the keys back.

The test: four Right presses with the panel open moved the player 0 cm and changed the monster type; with the panel closed the same presses moved the player 28 cm. The D-pad goes through the same context, but I had no gamepad on the test machine, so that path is untested by hand.

## Where new enemies appear

I did not use the character's facing for this, because the body turns with every step and every attack. What the player means is "over there, where I am looking", so the panel spawns enemies 9 m along the camera's yaw, facing the player and clamped inside the walls. A second spawn at the same spot fills the next cells of a small grid instead of stacking bodies.

Spawning runs on the server. On a client the panel would send a reliable server RPC on the player controller. The room is single player for now, so the client path exists but has not been tested.

## Turning enemy attacks off without freezing them

"AI off" was easy: the project already had a freeze for enemy brains that stops the state tree, movement and abilities. "Attacks off" was harder, because I wanted enemies to keep moving, circling and reacting, just never attack. No existing block tag covered every attack path.

I added a loose gameplay tag that the room puts on each enemy's ability system component (server only, replicated as a tag). The AI controller checks it in three places. When it is present, the attack search returns no candidates, which the state tree treats the same as every attack being on cooldown, so the enemy keeps its movement and spacing. The two direct attack entry points refuse as well, and the training dummy's own attack component skips its turn.

```cpp
// Attacks off: no candidates, so the tree treats it like every attack on cooldown (keeps moving)
if (!Data || !ASC || !TargetPawn.IsValid() || ASC->HasMatchingGameplayTag(PseudoGameplayTags::State_AI_AttacksDisabled))
{
	return;
}
```

With attacks off and the enemies 3 to 4 m from the player for 20 s, there were 0 attack starts and the player's health stayed at 200. The first 20 s window had counted 2 attacks that were already running when the switch flipped, without damage. With attacks back on, 15 s gave 20 attack starts and health went from 325 to 216.

"Unkillable" reuses the health floor tag from the training dummies. The room counts how often it added the tag and only removes it from enemies it marked, so a dummy that is unkillable by its own data stays that way when the switch goes off.

## If you want a room like this

- Separate blocking from looks: an invisible `BlockAll` box (including your camera channel) plus a visual plane. Then the look can fade to nothing without opening a hole.
- Fade the wall by camera distance in the material, with a curve that rises late, so the room looks open from the middle and the player still gets a warning before contact.
- Hide the edge of a large floor with height fog instead of building a horizon.
- If a key must work in Shipping and exec bindings are your debug path, poll it.
- To take keys away from gameplay input temporarily, add a runtime mapping context with one consuming action at a priority above everything else, and remove it on close. No input assets, and the remapping system stays untouched.
- For an "attacks off" switch, make the AI's attack search come back empty instead of stopping the AI. The enemy then behaves as if every attack were on cooldown.

Still open: the wall may be too bright at the face, the panel offers basic enemies only (no bosses), and there is no way into the room from the game's menus yet; for now it is opened directly. Multiplayer is not tested.
