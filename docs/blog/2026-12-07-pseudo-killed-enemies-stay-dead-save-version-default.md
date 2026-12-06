---
title: "Killed Enemies That Stay Dead in a UE5 Save: Stable Enemy IDs Without ActorGuid, Kill XP Carried Over a Checkpoint Retry, and the SaveGame Version Field That Was Never Written Because It Equalled Its Default"
description: "How I extended a UE5 USaveGame so every killed enemy stays dead across save, quit, Continue and checkpoint retries in a listen-server game: deterministic ids from the level actor name or a spawner prefix (ActorGuid is stripped from cooked builds), kills written at the moment of death, only kill XP carried over a retry so nothing can be farmed, and the tagged-serialization trap where a SaveVersion equal to its class default is never saved, so old files read as new and skip migration."
date: 2026-12-07
publishAt: 2026-12-07
workedOn: 2026-11-07
track: "Save system"
category: "Build Logs"
sidebar: "Killed Enemies Stay Dead"
image: /blog/pseudo-save-version-c.jpg
outline: deep
tags: [UE5, Save Game, Serialization, Multiplayer, Enemy AI]
---

# Killed Enemies That Stay Dead in a UE5 Save: Stable Enemy IDs Without ActorGuid, Kill XP Carried Over a Checkpoint Retry, and the SaveGame Version Field That Was Never Written Because It Equalled Its Default

PSEUDO already had saving, loading and checkpoint retries ([the save system build log](./2026-11-22-pseudo-save-load-checkpoints-listen-server) covers the base). Enemies came back every time. For the game I want, a killed enemy stays dead: after a save and Continue, and also after dying and retrying from a checkpoint. This post covers the three parts of that: an id for every enemy that is the same in every load, a retry rule that keeps enemies dead without letting players farm XP, and a save version bug that is worth checking for in any UE project that uses `USaveGame`. The short version of the bug: if your version field defaults to the current version, it is never written to disk, and an old file will claim to be new.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-save-version-c.jpg" alt="A version field equal to its default is never written, so old saves read as the new version." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-save-version-c-dark.jpg" alt="A version field equal to its default is never written, so old saves read as the new version." loading="lazy">
</figure>

## The rules I set before writing code

- The save holds progress, broken objects, bosses killed and every killed normal enemy.
- Normal enemies do not respawn, also not after a checkpoint retry. Because of that, the total XP in the game is fixed, and I need no level cap per area.
- Saving stays checkpoint based. No exact world positions.
- Old save files must load without a crash.
- No plugin. I looked at a couple of persistence plugins for ideas, but the existing save subsystem (a game instance subsystem that owns the run) was a better place to extend.
- The server decides everything, as with the rest of the game.

The opening level keeps its own restart rules and does not save the story run, so none of this code runs there.

## An id that is the same in every load

To say "this enemy is dead" in a file, each enemy needs an id that comes out the same in every load, in PIE and in a packaged build. My first thought was the actor GUID, but `ActorGuid` is editor-only data and is stripped from cooked builds. I used two sources instead:

- **Placed enemies** use their actor name in the level (`GetFName`). It is the same in every load and in PIE. `IsNetStartupActor()` tells a placed actor apart from one spawned at runtime.
- **Spawner-made enemies** use `<SpawnerId>#<index>`. The project had no enemy spawner yet, so I wrote a minimal one: a row of enemies from one data asset. `SpawnerId` defaults to the spawner's actor name and can be set by hand.

```cpp
FName APseudoEnemyCharacter::GetSaveId() const
{
	if (!SaveId.IsNone()) return SaveId;                 // set by a spawner before FinishSpawning
	return IsNetStartupActor() ? GetFName() : NAME_None; // placed in the level
}
```

An enemy with no id (a cheat spawn, an arena wave) is never kept dead. That is also how I make enemies that should come back: spawn them without an id.

The rule this puts on level design is simple: once players have saves, do not rename placed enemies or spawners, or set `SpawnerId` by hand.

## Writing the kill when it happens

Saveable actors in the earlier system are captured from the world at save time. Kills work differently. When an enemy gets the `State.Dead` tag on the server, its id goes straight into the live run's list for that map. I did it this way because a retry, a travel or a save all read the live run, and each of them should see a kill no matter when it happened relative to the last capture.

Bosses use the same list with a `bBoss` flag. The kill is recorded before the stage-clear event fires, so the stage-clear autosave already holds it.

On load, the save subsystem's start-of-play step destroys placed enemies whose ids are in the list before they begin play, and the spawner skips ids that are listed. As a safety net, an enemy that appears later (from a streamed level or other spawn code) checks the list in its own `BeginPlay` on the server and removes itself. Clients needed nothing new: placed enemies the server destroyed are removed on clients through the normal replication of startup actors. In the test, the client's world had the same 20 enemies as the server's, with no ghosts.

## A retry keeps the kills and only the kill XP

When everyone dies, the run is reset to the retry point (the state at the last checkpoint). If that copy were used as it is, enemies killed since the checkpoint would come back. So before the reset, every kill since the retry point is merged into it.

That raised an XP question. If the enemies stay dead but the XP from them rolls back, the player loses XP they can never earn again. If all progress since the checkpoint is kept, a quest finished after the checkpoint could be redone after every retry. I chose a middle path: each player keeps the XP of the kills only. Quest XP, items, skill points spent and world flags still roll back.

Each player record stores how much kill XP it had at the retry point. On a retry, the difference is added to a `CarriedKillXP` value that is granted with `AddXP` when the player is restored:

```cpp
const int32 Gained = Progression->GetKillXP() - Record->KillXP;
if (Gained > 0)
{
	Record->CarriedKillXP += Gained;          // applied with AddXP when the record is restored
	Record->KillXP = Progression->GetKillXP(); // a second death only carries what is new since this one
}
```

The second line matters. Without it, a second death would carry the first death's XP again. In the test, after two retries with kills before each, the host had exactly 4 kills x 40 XP = 160, and the client 2 x 40 = 80.

A retry does not write the save slot. If a player retries and then quits and continues, they go back to the last real save: the enemies killed since then come back, and their XP is gone too. Both sides roll back together, so this route cannot be farmed either.

## The version field that was never saved

Old files had to load, so the save class got a version number and a `Migrate()` function that upgrades old layouts step by step. New fields of a newer layout simply load as their defaults from an older file, thanks to tagged property serialization ([Epic's save game page](https://dev.epicgames.com/documentation/en-us/unreal-engine/saving-and-loading-your-game-in-unreal-engine) covers the basic `USaveGame` workflow).

The first build loaded an old file without crashing, but it read the file as version 2 and skipped the migration. The cause was in the original save class:

```cpp
UPROPERTY()
int32 SaveVersion = CurrentVersion;   // was 1 when version 1 files were written
```

Tagged serialization skips a property whose value equals the class default. In version 1 the default was 1 and every file had version 1, so `SaveVersion` was never written to any file. When I raised `CurrentVersion` to 2, the default became 2, and an old file with no stored version loaded as 2.

The fix is a default that no real file can have:

```cpp
UPROPERTY()
int32 SaveVersion = 0;   // 0 = never written = a version 1 file

bool UPseudoSaveGame::Migrate()
{
	if (SaveVersion > CurrentVersion) return false;
	if (SaveVersion <= 0) SaveVersion = 1;
	if (SaveVersion < 2) { /* empty kill lists, KillXP 0 */ SaveVersion = 2; }
	SaveVersion = CurrentVersion;
	return true;
}
```

The code that creates a new run or saves now sets `SaveVersion = CurrentVersion` explicitly. Because that is no longer the default, it is always written. A missing value reads as 0, which `Migrate()` treats as version 1. With that change the log showed `slot 0 migrated: save version 0 -> 2`. I found the same pattern in a second save class in the project. Its layout has not changed, so it is harmless for now, and it gets the same fix when it does.

## What the tests covered

PIE with a listen server and one client, on a copy of the combat test map with a spawner added. Enemies were frozen and killed with a debug command that goes through the real damage path and the real kill credit. A minion is worth 40 XP.

| Check | Result |
|---|---|
| Kill, save, quit, Continue | 3 killed (two placed, one from the spawner), 23 enemies became 20 on both server and client |
| Kill after the save, both players die, retry | `2 kills since the retry point stay killed (5 in the run)`, 18 enemies on both machines |
| Old file loads | A version 1 file from before the change migrated and loaded with both players restored, and so did an older real save on another map. 0 asserts in the log |
| Client keeps its data | Client XP 40 survived Continue, and after the retry it was 80 / 100 with the carried kill XP |
| No farming by retrying | The enemies killed before the retry could not be found again. XP totals matched the kill count exactly |

The client's record is matched by join order after a load. The retry point had its own copy of that record, which was not renamed at first, so the retry did not find the client's record. The fix renames both.

Not tested yet: Continue from the main menu button (it calls the same load and travel as the debug command), a real checkpoint actor overlap, a boss kill with the stage-clear save, enemies inside a streamed sublevel, and a client in a separate process.

## Still open

- The stage-clear autosave runs inside the boss's `State.Dead` event, before the kill event gives the boss XP. Continue after a stage clear loses the boss's XP. This was there before; it needs a small change of order.
- With several clients, the join-order matching after a load can still swap two clients' records.
- Kill XP earned before upgrading an old file counts as ordinary XP, so a retry right after loading one only carries kills made after the load.

## Checklist for persistent kills in your own project

1. **Pick an id that survives cooking.** Not `ActorGuid`. The level actor name works for placed actors; spawners should build ids from their own stable name plus an index. Freeze those names once saves exist.
2. **Record the kill at the moment of death,** on the server, in the live save data, not at capture time.
3. **Remove dead enemies before they begin play,** and add a check in the enemy's own `BeginPlay` for anything that spawns late.
4. **Decide what a retry keeps** and walk through the farming route for each option. Carry a per-player delta, and reset its baseline each time you carry it.
5. **Check your version field.** If a `UPROPERTY` version number defaults to the current version, it is never written. Default it to 0, set it explicitly when saving, and treat 0 as your first version. Then load a file saved by the old build and confirm that the migration step runs.
