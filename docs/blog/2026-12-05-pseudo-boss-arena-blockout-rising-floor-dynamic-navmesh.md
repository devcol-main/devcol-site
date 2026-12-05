---
title: "Turning a Marketplace Environment Into a Playable Boss Level in UE5: Collision Per Instance, Flood-Fill Boundary Walls, a Sphere Trigger and Dynamic NavMesh for a Rising Arena Floor"
description: "How I made a playable first level out of a UE5 environment pack: collision on the rock instances without touching the pack meshes, invisible walls placed by a flood fill from the spawn, ramps over stairs too steep to walk, a sphere trigger that raises the arena floor and starts the boss fight on the server, Dynamic navmesh runtime generation so the boss stays on the raised floor, and enemies that do not all wake at once."
date: 2026-12-05
publishAt: 2026-12-05
workedOn: 2026-11-06
track: "Level Design"
category: "Build Logs"
sidebar: "Boss Arena Blockout"
image: /blog/pseudo-opening-arena-c.jpg
outline: deep
tags: [UE5, Level Design, Navigation, AI, Multiplayer]
---

# Turning a Marketplace Environment Into a Playable Boss Level in UE5: Collision Per Instance, Flood-Fill Boundary Walls, a Sphere Trigger and Dynamic NavMesh for a Rising Arena Floor

PSEUDO's prologue is a short walk through three groups of enemies to a round arena, where the floor rises and the first boss fight starts. I built it on a copy of a level from an environment pack instead of modelling a new one. A level made for screenshots is not ready to be played. The rocks had no collision, the edges dropped into a void, the stairs were too steep to climb, and the enemies saw the player on the first frame. This post covers each of those fixes and the arena trigger. If you are turning a showcase map into a game level, the short list is: add collision on the placed instances (not the pack meshes), generate boundary walls from a flood fill instead of placing them by hand, and switch the navmesh to Dynamic generation in that map if any floor moves at runtime.

<figure>
  <img src="/blog/pseudo-opening-arena-c.jpg" alt="The arena after the floor has risen: the boss bar is up at the top and the black orb hangs behind the boss." loading="lazy">
  <figcaption>The arena after the floor has risen: the boss bar is up at the top and the black orb hangs behind the boss.</figcaption>
</figure>

## The route through the level

The map is laid out along one axis. The player spawns at the south end, passes three combat pockets, climbs a set of ruined stairs and reaches the arena, which sits in front of the pack's landmark, a large floating orb:

```
                    y
   -258   ( ORB  r 300, z 920 )  landmark; keeps its own collision
                 |
   -400   .------+------.
         /  ARENA  r 850 \     floor top ~z 300 -> 600 (+300 cm, 3.5 s, once)
  -1250 |   boss  (0,-1250)    invisible ring r 900 from z 550 up: nobody leaves
         \  trigger r 680 /    boss engage radius 700: bar and fight start together
  -2100   '------+------'
                 ^
  -2200   Pocket C  2 melee, 1 siege
  -2500   Pocket B  2 melee, 1 ranged
                 ^
  -2700   ruined stairs: two invisible ramps (up + down), the only way up
                 ^
  -3100   Pocket A  2 melee
                 ^
  -3650   PlayerStart
```

I put the arena in front of the orb rather than under it. The pack's centre is a mound of rocks with no collision, and the orb hangs above it at 620 to 1220 cm. On the flat ground in front of it, the orb hangs right behind the boss. The arena floor is a round basalt mesh from the same pack, referenced and not copied. It matches the level, but its top is bumpy by about ±70 cm. That is fine for walking and for navigation, and a flat mesh would be a one-field swap.

<figure>
  <img src="/blog/pseudo-opening-arena-01.jpg" alt="The spawn point: the player in a dark plain of rocks, with the red rim of the orb in the distance." loading="lazy">
  <figcaption>The spawn: at this stage the plain was nearly black, and only the player and the orb read clearly.</figcaption>
</figure>

## Collision on the placed rocks, not on the pack meshes

Without collision the player walked straight through every rock, and the camera went black whenever it ended up inside one. The obvious fix is to add collision to the three cliff meshes, but that edits the pack, and I keep pack content read-only.

Collision can be set per placed instance instead. I set the profile to `BlockAll` on the 54 cliff actors in my copy of the level whose bottom is at or below 450 cm. The cutoff matters: rocks that start higher up float over the path, and with collision they became a ceiling the player bumped into. Those stayed `NoCollision`.

## Walls where the ground runs out

A showcase level has no reason to stop the camera at its edges, so walkable ground often ends in a drop into nothing. Placing blockers by hand along an irregular coastline is slow and easy to get wrong, so a script does it with a flood fill:

1. Start from the spawn and walk a grid outward over every cell that has walkable ground under it.
2. Every edge between a reached cell and a cell with no ground is a boundary.
3. Put an invisible blocking wall on each boundary edge.

That produced 105 walls. Two more pieces were needed by hand. The ruined stairs are slabs too steep to walk up (the player stopped at the first one), so two invisible ramps sit over them, one up and one down, and they are the only way to the arena level. And the map still had the engine's default Kill Z, so a fall off the edge lasted forever. I set it to -1500.

All of this, the collision change, the walls, the ramps and the navmesh rebuild, is in one editor Python script that rebuilds the placed actors in the open level. It runs as separate steps, so if I move the route I can rebuild only the boundary.

## The arena trigger

The fight starts when the player walks into the arena. Entering it does three things: the floor rises 300 cm over 3.5 s and carries everyone standing on it, an invisible ring closes around the raised floor, and the game mode switches the stage into its boss-fight state (a death after that point ends the stage instead of restarting it).

The level already had a gimmick system where sender actors (pressure plates and similar) drive receiver actors such as moving platforms. The pressure plate was the wrong shape for a round arena, and its signal delegate is native only, so a Blueprint trigger would have needed its own overlap anyway. I wrote a small C++ sender with a sphere instead:

```cpp
void APseudoGimmickBossTrigger::OnTriggerBeginOverlap(...)
{
	if (bActive || !OtherActor || !OtherActor->IsA<APseudoPlayerCharacter>())
	{
		return;
	}
	SetGimmickActive(true);  // the floor lists this actor in its Inputs
	if (APseudoGameModeBase* GameMode = GetWorld()->GetAuthGameMode<APseudoGameModeBase>())
	{
		GameMode->StartStageBossFight(Boss.Get());
	}
}
```

The game mode only exists on the server, so the fight starts there and only once (`bActive` guards against a second overlap). The floor is an existing receiver set to move once and stay up.

The sphere has a radius of 680 and the boss's engage radius is 700. The trigger fires when the player's capsule is about 715 cm from the centre, just inside the engage radius, so the boss bar and the fight start together. Keeping the radius that small also means the boss never engages through the rocks, because an engage radius ignores walls. The boss has no perception of its own, only the radius. That means a player could shoot it from outside the arena without waking it, and a kill that way still counts as a victory. I left that open.

## A navmesh that follows the floor up

The navmesh in a level is built in the editor and is static by default. After the floor rises 300 cm, a static navmesh still has the arena polygons at the old height, and the boss would path along ground that is no longer there.

I set the map's `RecastNavMesh` instance to Dynamic runtime generation, which rebuilds the affected tiles when navigation-relevant geometry changes ([how runtime generation works](https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-how-to-modify-the-navigation-mesh-in-unreal-engine)). I changed it on the instance in this map only, not in the project settings, so other levels keep their static navmesh. The rebuilt mesh on the raised floor is not connected to the ground below, which does two jobs at once: the boss cannot walk off the platform, and the pocket enemies cannot follow the player up.

## Enemies that do not all wake up at once

The first test woke all three pockets at once. The enemies were placed facing the spawn, saw the player on the first frame from up to 1455 cm away, and everything came at once. I turned the pocket enemies to face away from the approach. After that they stayed put while the player waited at the spawn for 13 seconds, and in the log they moved from Idle to Suspicious when they heard the player's footsteps walking in, then fought.

The two shooter types had the same problem in another form. They had no perception, only an engage radius that ignores walls, and at 1800 and 2400 cm they shot the player at the spawn. I gave this level its own copies of their data with 1000 and 1200 cm and left the originals alone. Their radius still ignores walls, so this is a tuning fix for this map, not a general one.

<figure>
  <img src="/blog/pseudo-opening-arena-02.jpg" alt="A combat pocket: minions around the player in the dark, a minion health bar on the right." loading="lazy">
  <figcaption>A combat pocket, walked into with the enemies frozen for the test.</figcaption>
</figure>

## What I cleared out of the copy

The pack level came with a render-reel sequence actor and its cine camera, five tutorial text actors, two demo characters and 26 rocks and saplings on the spot where the arena floor now sits. I deleted all of them from my copy. None of them took over the view or input; they had no job in a gameplay map.

## Testing it

I tested on a listen server with one player, walking with injected move input over waypoints (no teleports) from the spawn, over the ramps, to the arena. On entry the log showed the boss fight start, the floor mesh moved from z -89 to 211, and the player rose from z 382 to 606 standing on it. Walking off the raised floor stopped at the ring. A death in a pocket restarted the stage after 3.0 s with the intro skipped, a death to the boss went to the defeat ending with no retry, and killing the boss went to the victory ending.

The walk could not fight. With enemies active, the scripted walker was knocked down and stopped in the first pocket (the enemies noticed, chased and hit it, as the log shows), so the run through to the arena used a cheat that freezes enemies. A full fight by hand, balance, co-op and a packaged build were not part of this pass. The boss's first numbers (6000 health, about four or five hits to kill a 295-health player) are guesses for a fight that is hard from the start.

## Still open after the blockout

- Large parts of the plain were nearly black in play. The player reads well, but the ground barely does, so the path was hard to follow until the look pass that came next.
- Pockets B and C are only about 400 cm apart with no wall between them, so they will probably merge into one fight.
- A second path on the east side now dead-ends because the rocks have collision.

## Checklist for your own showcase-to-game conversion

1. Add collision on the placed instances in your copy of the level, and skip the high pieces that would become a ceiling. Leave the pack's meshes alone.
2. Find the edges of the walkable area with a flood fill from the spawn and put a blocker on every edge that borders a drop.
3. Walk every slope and stair yourself; put an invisible ramp over any that are too steep for the character movement settings.
4. Set Kill Z in World Settings. The default lets a fall last forever.
5. If any floor moves at runtime, set the navmesh instance in that level to Dynamic generation, and check that a disconnected raised floor is what you want.
6. Start a boss fight from a server-side trigger, and keep the trigger a little inside the boss's engage radius so the fight and its UI start together.
7. Place enemies facing away from the approach, and check radius-based attackers for lines of fire through walls.
