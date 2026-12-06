---
title: "Seamless Travel With a Loading Screen in UE 5.8: Why the PlayerState Is New Anyway, a Slate Overlay That Survives the World Change, and Server-Decided Level Streaming Volumes for a Listen Server"
description: "How I added stage-to-stage travel to a UE5 listen-server game: seamless travel with a transition map switched on only for stage travel, why UE 5.8 still creates a new player controller and PlayerState (and an empty ability system component) so the run comes back from the save system instead of CopyProperties, a Slate viewport overlay plus the movie player for blocking loads, a hide rule based on the local pawn being in the new world, sublevels loaded by the server with LoadStreamLevelBySoftObjectPtr, and measured hitches."
date: 2026-12-07
publishAt: 2026-12-07
workedOn: 2026-11-07
track: "Map travel"
category: "Build Logs"
sidebar: "Seamless Travel and Streaming"
image: /blog/pseudo-map-travel-c.jpg
outline: deep
tags: [UE5, Multiplayer, Level Streaming, Seamless Travel, UI, Performance]
---

# Seamless Travel With a Loading Screen in UE 5.8: Why the PlayerState Is New Anyway, a Slate Overlay That Survives the World Change, and Server-Decided Level Streaming Volumes for a Listen Server

PSEUDO moves between stages through portals, and until now every move was a hard travel with a blocking load. This post covers the replacement: seamless travel between stages with a loading screen that covers the whole wait on host and client, plus sublevels inside a stage that stream in and out by volume. If you are adding seamless travel to a UE5 game that keeps player data on the PlayerState, the part to read first is the one about what seamless travel does not keep. In UE 5.8 every player still gets a new PlayerState, so an ability system component on it starts empty after a seamless travel too.

<figure>
  <img src="/blog/pseudo-map-travel-c.jpg" alt="The player standing in the destination test map right after a seamless travel, with the HUD, drone and greatsword back." loading="lazy">
  <figcaption>Arrived in the second test map after a seamless travel, with the HUD, the drone and the greatsword back.</figcaption>
</figure>

## Seamless for stage travel, hard for everything else

The engine reads one flag per game mode, `bUseSeamlessTravel`. I did not want every travel to change at once, so the game mode got its own switch, `bSeamlessStageTravel` (on by default), and copies it into the engine flag right before each `ServerTravel`, and only for stage travel, the case where the run is carried to the next map:

```cpp
const bool bSeamless = bCarryRun && PseudoGameMode && PseudoGameMode->bSeamlessStageTravel;
if (GameMode)
{
	GameMode->bUseSeamlessTravel = bSeamless;   // read by ProcessServerTravel
}
```

Retries, loads (Continue) and the way back to the main menu stay hard travels. A retry or a load replaces the run from the save file anyway, so a kept connection gains it nothing, and I wanted the change to touch as few paths as possible. The console `servertravel` command also stays hard.

Seamless travel needs a transition map, a small map the game waits in while the old one unloads and the new one loads ([Epic's travel page](https://dev.epicgames.com/documentation/en-us/unreal-engine/travelling-in-multiplayer-in-unreal-engine) explains why). Mine is an empty `L_Transition`, set as `TransitionMap` in `DefaultEngine.ini`.

## What seamless travel does not keep

The requirement was that stats, inventory, weapons and XP survive the travel, and the obvious place to keep them across it was the PlayerState. Reading `APlayerController::SeamlessTravelFrom` in UE 5.8 changed that plan. For every player, the engine spawns a new player controller and a **new PlayerState**: the old one is reset, `SeamlessTravelTo` copies a few properties across through `CopyProperties` (the player name and net id), and the old one is destroyed. Everything else that lives on the PlayerState starts empty. In PSEUDO that is a lot: the ability system component, the attribute sets, and the progression, skill, dice and inventory components.

I could have copied all of that in `CopyProperties`, but copying an ability system component across worlds means granted abilities, active effects and attribute values, and moving those between worlds felt like a large risk for no gain. The project already had a path that rebuilds all of it in the right order: the save subsystem ([save system build log](./2026-11-22-pseudo-save-load-checkpoints-listen-server)). Before the travel, `PrepareTravel` captures every player into the run. When each player restarts in the new map, the save subsystem applies their record: level, XP, skill points, skills, unlock tags, dice, inventory, weapons and ammo. Hard travel already used this path, and it was tested.

One thing did get easier. On a hard travel the client reconnects, and its record had to be found again by join order. On a seamless travel the client's net id survives, so its record is found directly.

The side effect is the same as before: running effects (buffs, statuses, cooldowns) do not carry, and Health comes back full. I mention it because "seamless" suggests otherwise.

## A loading screen that lives outside the world

A UMG widget belongs to a world and is removed when that world goes away, which happens twice during a seamless travel. So the loading screen is a Slate widget added straight to the game viewport by a game instance subsystem that exists on every machine. Slate viewport widgets survive the world change.

Hard travels have one more problem: `LoadMap` blocks the game thread, so nothing in the game draws for one or two seconds. For those, the subsystem hands the same widget to the engine's movie player, which keeps drawing during a blocking load. The movie player only exists in `-game` and packaged builds, not in the editor, so in PIE the overlay is all there is. One look covers both kinds of travel, and it needs no Blueprint asset.

<figure>
  <img src="/blog/pseudo-map-travel-01.jpg" alt="A black loading screen with LOADING and a three-dot throbber in the bottom right, 0.2 seconds into a seamless travel." loading="lazy">
  <figcaption>0.2 s into a seamless travel. The "Preparing Shaders" line at the top left is the engine's development message, which draws above viewport widgets and is not in shipping builds.</figcaption>
</figure>

### When it goes up

The screen goes up in the frame the travel starts, before anything unloads. The host raises it in its travel function. A client raises it in an override of `APlayerController::PreClientTravel`. As a backstop, the subsystem also listens to `FWorldDelegates::OnSeamlessTravelStart` and `PreLoadMapWithContext`, which catch any blocking load that leaves a map.

### When it may go away

"The load finished" is the wrong moment. The new map can be loaded while the player's pawn has not spawned or replicated yet, and the player would see an empty world. The rule I used is that the local player has a pawn in a world that is not the one the screen went up in, and that world is not the transition map:

```cpp
if (!World || World == ShownFromWorld.Get() || !World->HasBegunPlay() || World->IsInSeamlessTravel())
	return false;                                   // still the old map, or mid travel
if (Map == PseudoLoading::GetTransitionMapPackage())
	return false;                                   // the transition map is a waiting room
...
const APawn* Pawn = PC->GetPawn();
return Pawn && Pawn->GetWorld() == World;           // our pawn stands in the destination
```

`ShownFromWorld` is the check that is easy to forget. At the very start of a travel the old world still has the old pawn, so without it the screen would decide it is ready and drop at once. After the rule passes, the screen waits another 0.35 s to settle, stays up at least 0.75 s in total and fades out over 0.25 s. The main menu needs no pawn. Fallbacks take it down after 15 s with a controller but no pawn, after 60 s in any case, and on a travel or network failure.

## Sublevels that the server streams

Inside a stage, areas are sublevels loaded and unloaded by box volumes. No World Partition. The engine's own `ALevelStreamingVolume` decides per viewer on each machine, and that worried me for a listen server: if a client loads a floor that the server has not loaded, the client stands on geometry the server's movement code does not know about. So I wrote my own volume that only the server decides for:

- Overlap events are bound only when the net mode is not client.
- When the first player pawn enters, the server calls `UGameplayStatics::LoadStreamLevelBySoftObjectPtr`. The streaming action also tells every client through `ClientUpdateLevelStreamingStatus`, so they load and show the same sublevel.
- When the last player pawn leaves, the server waits `UnloadDelay` (2 s) and unloads, and the clients follow.

This follows the same idea as [Epic's C++ streaming tutorial](https://dev.epicgames.com/documentation/en-us/unreal-engine/loading-and-unloading-levels-using-cplusplus-in-unreal-engine) (a box trigger that streams a sublevel), with the decision kept on the server. Only player characters count, so enemies and the drone do not keep an area loaded. The cost is that a client running fast toward a volume sees the area appear when the server's overlap fires. A margin around the volume (about 1.5 s of running, roughly 1100 cm) hides that.

## Numbers from the tests

I tested in PIE (listen server and one client in one process) and in a `-game` standalone build, which is the closest thing to a packaged build I had. Two small test maps, one with a streamed sublevel holding a floor and 102 props.

**Data survives.** The host had level 30, 27 skill nodes, 14 unlock tags, 6 item stacks and changed stats. The client had level 3, a skill, 6 potions, a ring and the dual pistols. I logged progress, inventory and stats from the server's view of both players and from the client's own view, before and after travelling A to B and back. They were identical except Health (restored to full by design) and the order of the same 14 unlock tags. The host's drawn pistols came back drawn.

**The screen covers the wait.** On every travel it went up in the same frame as the travel start on both machines and came down only after the player was ready in the destination plus the settle time. PIE A to B: host 1.03 s, client 1.12 s. A hard retry in PIE showed about 4.7 s of loading screen, most of it the engine's roughly 4 s wait before a server travel with clients. In `-game`, seamless took 1.01 s and a hard retry 2.38 s.

**Streaming follows the server.** When the host walked in, the server and the client loaded and showed the sublevel in the same frame, and the request finished in 86 ms. With two players inside and one leaving, it stayed loaded. When the last one left, both unloaded 2 s later. A client walking in alone loaded it on both machines and stood on the streamed floor in both worlds, past the end of the permanent floor, without falling.

**Hitches** (worst frame; 33.4 ms is two frames at 60 fps):

| Event | PIE (60 fps cap) | `-game` (uncapped) |
|---|---|---|
| Seamless travel, behind the screen | 187-272 ms | 99-110 ms |
| Seamless travel, 3 s after the screen | 26.9-28.2 ms, 0 frames over | 9.1-16.2 ms, 0 over |
| Hard travel, blocking load | 82.7 ms | 1766-2080 ms in one frame |
| Stream load, cold | 82.5 ms, 3 frames over | 21.9 ms, 0 over |
| Stream load, warm | 30.2-32.4 ms, 0 over | – |
| Stream unload | 50-60 ms, 1-2 frames over | 46.9 ms, 1 over |

The hitch meter is part of the loading subsystem and uses real time (`FPlatformTime`), so every machine writes these numbers to its log without a profiler session. The big seamless hitches all happen while the screen is up; once it is gone, no frame went over two frames. Unloading a sublevel costs one or two long frames.

Two traps from testing. First, the travel debug command now waits one tick before travelling: when it ran from an editor Python call, the seamless `ClientTravel` RPC ran locally on the server and the client never left. Second, the first streaming test teleported the host from Python, the overlap ran inside that call, and the client never loaded. Every later test walked the pawn with injected movement input.

## Open items

- `L_Transition` is referenced only from the ini, so the cooker does not find it. It has to go into the list of maps to package, or a packaged seamless travel fails.
- Development builds draw "Preparing Shaders" over the overlay. Shipping builds do not.
- The movie player picture itself was not captured: no screenshot can be taken inside a blocking load. The log shows the widget was handed over, and the 1.7-2.1 s frame shows the game thread was blocked while it ran.
- Not tested: a real portal interaction (it calls the same travel function as the debug command), a client in a separate process, two clients, and streaming with enemies inside a sublevel.
- PIE needs `net.AllowPIESeamlessTravel 1` to test any of this.

## If you add seamless travel to your own UE5 game

1. Read `APlayerController::SeamlessTravelFrom` for your engine version before you plan. If it creates a new PlayerState, anything on it, including an ability system component, needs a restore path. A save or snapshot system you already trust is often the best one.
2. Switch `bUseSeamlessTravel` per travel instead of per game mode if only some travels should be seamless.
3. Put the loading screen in Slate on the game viewport (it survives world changes) and give the same widget to the movie player for blocking loads.
4. Hide it when the local pawn exists in the new world, not when loading finishes, and remember which world it went up in.
5. On a listen server, let only the server decide which sublevels are loaded, and size the volumes with a margin for client lag.
6. Add the transition map to the cook list.
