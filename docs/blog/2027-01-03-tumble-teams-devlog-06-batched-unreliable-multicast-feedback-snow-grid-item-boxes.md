---
title: "Tumble Teams DevLog #6: Game Sounds and Effects Over the Network in UE5 Without Losing Events to net.MaxRPCPerNetUpdate, a Replicated Snow Grid at 2 Bytes per Cell, and Item Boxes"
description: "Sound and visual feedback for a UE5 listen-server party game: one data asset maps every feedback gameplay tag to a sound and a Niagara effect; match-flow sounds come from replicated state; server-decided world events are batched per frame into one unreliable multicast on the GameState, because the engine drops more than net.MaxRPCPerNetUpdate (2) unreliable multicasts of one function per update; the thrower's own throw plays at once and is skipped when the batch arrives. Also: a snow field that runs out, replicated as changed cells packed into a uint16, footprints drawn locally with instanced meshes, Snowball Fight item boxes, and a chat box lost after seamless travel."
date: 2027-01-03
publishAt: 2027-01-03
workedOn: 2027-01-02
track: "Sound, effects and snow"
category: "DevLogs"
sidebar: "DevLog #6: Sound, Snow, Items"
image: /blog/tt-feedback-batch-c.jpg
outline: deep
tags: [UE5, Networking, Audio, Niagara, Multiplayer, Seamless Travel]
---

# Tumble Teams DevLog #6: Game Sounds and Effects Over the Network in UE5 Without Losing Events to net.MaxRPCPerNetUpdate, a Replicated Snow Grid at 2 Bytes per Cell, and Item Boxes

After [DevLog #5](./2026-12-26-tumble-teams-devlog-05-hud-lost-after-seamless-travel-code-built-menus) the game had menus and a HUD but made no sound and showed no effects. This round added both, and then finished the two Snowball Fight features that had been waiting: item boxes and snow that runs out. The part most worth knowing if you build something similar: if the server sends each sound or effect event as its own unreliable multicast, some of them will never arrive when several happen in the same frame, because the engine sends at most `net.MaxRPCPerNetUpdate` (2 by default) unreliable multicasts of one function per net update and drops the rest. Batch the events of a frame into one call.

<figure class="theme-img">
  <img class="img-light" src="/blog/tt-feedback-batch-c.jpg" alt="Events of one frame leave the server in one unreliable multicast, because the engine drops more than two per update." loading="lazy">
  <img class="img-dark" src="/blog/tt-feedback-batch-c-dark.jpg" alt="Events of one frame leave the server in one unreliable multicast, because the engine drops more than two per update." loading="lazy">
</figure>

## One table for every sound and effect

Every piece of feedback in the game has a gameplay tag under `Feedback.*`: `Feedback.Snow.HitPlayer`, `Feedback.Flow.CountdownTick`, `Feedback.Music.Lobby` and so on. One data asset maps each tag to a sound (with volume, pitch range, attenuation and concurrency) and optionally a Niagara system. Code only ever asks for a tag, so swapping a sound or an effect is a change to the data asset.

The sounds are placeholders. I synthesized eleven of them with a small Python script (countdown beeps, a whistle, a throw whoosh, a snowball hit, an ice shatter, win and lose jingles, a chiptune loop for the music) and imported them as sound waves. Snow crunch, real music and the other organic sounds will have to come from a library later. Sound classes for Master, Music, SFX and UI sit under the settings sliders, which now actually change the volume.

The effects are built from the engine's Niagara emitter templates: a snow splat, a hit burst, freeze, shatter and thaw bursts, confetti and a trail for thrown balls. Each takes a tint parameter, so the confetti can use the winning team's colour.

## Three ways an event reaches a machine

The feedback system has one entry point, a game instance subsystem, and three ways to get an event onto every screen:

1. **From replicated state.** Countdown beeps, timer warnings, the round whistle and the music are decided on each client from state that already replicates: the match phase and the clock. A small tracker reports each whole second of a countdown exactly once, also if the clock jumps back, and ignores a second that was reached more than half a second ago, so a player who joins late doesn't get a burst of old beeps. There is no beeping while the Take The Ground timer is hidden, or the beeps would give the hidden time away.
2. **Played locally.** Menu clicks are local. So is the thrower's own snowball or dodgeball throw, which plays the moment the player releases the button.
3. **Sent by the server.** Hits, freezes, shatters, item pickups and finishes are decided on the server and sent to everyone.

## Events that never arrived

The third path is the one that loses events. The obvious version is one unreliable `NetMulticast` per event. But several events often happen in one frame: a snowball hits a player, the player freezes, a sound plays for the hit and another for the freeze. The engine has a per-function limit on unreliable multicasts in a single net update, `net.MaxRPCPerNetUpdate`, which defaults to 2. Calls beyond it in the same update are dropped, silently.

So the server doesn't send events one by one. It queues them for the rest of the frame and sends the whole list in a single unreliable multicast on the GameState:

```cpp
void ATumbleGameState::QueueFeedback(const FTumbleFeedbackEvent& Event)
{
	if (!HasAuthority())
	{
		return;
	}
	PendingFeedback.Add(Event);
	if (PendingFeedback.Num() == 1)
	{
		GetWorldTimerManager().SetTimerForNextTick(this, &ATumbleGameState::FlushFeedback);
	}
}

void ATumbleGameState::FlushFeedback()
{
	if (PendingFeedback.IsEmpty())
	{
		return;
	}
	MulticastFeedback(PendingFeedback);
	PendingFeedback.Reset();
	// GameState updates slowly; queued unreliable multicasts only leave with an update.
	ForceNetUpdate();
}
```

The `ForceNetUpdate` matters too. The GameState has a low net update frequency, and an unreliable multicast waits for the actor's next update to leave. Without forcing one, a hit sound could arrive noticeably late.

Each event carries the tag, a location, a team index for tinting, the pawn that caused it and a flag saying whether that pawn already played it locally. That flag is how the thrower's own throw is not heard twice:

```cpp
void ATumbleGameState::MulticastFeedback_Implementation(const TArray<FTumbleFeedbackEvent>& Events)
{
	// ...
	for (const FTumbleFeedbackEvent& Event : Events)
	{
		const APawn* Pawn = Event.Instigator.Get();
		if (Event.bInstigatorPredicted && Pawn && Pawn->IsPlayerControlled() && Pawn->IsLocallyControlled())
		{
			continue;
		}
		Feedback->PlayAtLocationLocal(Event.Tag, Event.Location, Event.TeamIndex);
	}
}
```

Effects are spawned locally on each machine with a screen and pooled. Nothing about them is replicated.

In a two-bot playtest (the setup from [DevLog #4](./2026-12-23-tumble-teams-devlog-04-bot-playtest-enhanced-input-injection)), host and client logged the same count for every feedback event while both were connected, and the own throws were not doubled. The bots don't exercise everything, though: snowman shatter, snowballs hitting the world, the drop kick and UI clicks weren't covered, and nobody has listened to any of it in a playtest yet.

## Snow that runs out

Snowball Fight always had a gather action (hold R to scoop a snowball), but the ground never ran out. Now the floor is a grid of 100 cm cells, 60 by 44 on the arena map. Depth is counted in snowballs: 6 per cell on normal ground, 12 in the deep centre, 3 on the thin strips behind each team's fortress. A full load of 10 takes several steps at home and one spot in the middle, which is meant to pull players out into the open. An empty cell stops gathering and the HUD says `NO SNOW HERE`.

The field spawns itself over the floor actor tagged `Snow`, so the map needs no extra actor. The deep and thin zones are found by tags on flat marker meshes with no collision.

Replication sends only the cells that changed, each packed into one `uint16`: 12 bits for the cell index and 4 bits for the depth. Every machine works out the fresh depth of every cell from the markers in its own copy of the level, so the full grid is never sent. Taken snow shows as a dark disc per cell that grows with each ball, drawn with an instanced mesh rather than a render target. Regrowing snow is built but switched off until a playtest says it's needed.

Footprints are drawn by every machine from the replicated movement it already receives: one print every 55 cm on the ground, none on bare cells, 200 at most, each lasting 20 s and shrinking away in the last 5. They are flat instanced discs instead of decals, so they cost one draw call and need no fade material. The limit of 200 means prints vanish after a few seconds when everybody runs, which is a tuning question for the playtest.

Building this turned up an input bug that had been there since the start: holding R while still running did nothing until the key was pressed again. Gathering now starts by itself once the player stands still.

## Item boxes

Item boxes drop into the Snowball Fight arena: the first after 20 s, then one every 20 s, at most 3 at a time, each on a random free spot out of six. The first living player to touch one gets a random item from a weighted data table of 13. Eight are plain buffs or debuffs (Heavy Lifter, Steady, Heal, Team Cleanse, Frozen Feet, Numb Hands, Whiteout, Lost); the rest are rarer: Revive One, Chaos Revive, Invincible, Extra Life and Revive All. About 39 % of the weight is debuffs. The picker sees the item's name and a short line of text, and timed items show as chips with the remaining seconds.

Two of them were interesting to build:

- **Lost** scrambles movement: the server picks one of the 7 non-identity rotations or mirrorings of the move input, and the owning client applies it to its own input before movement. Client and server then move alike, so there is no correction or rubber-banding.
- **The revives** go through the same code as a teammate revive. An eliminated player comes back at a team start with 1 life and 55 HP, and gets their own camera and HUD back.

Testing the revives with three bots found an older bug: an eliminated client's camera followed the watched teammate for about a second and then froze. The client heard "watch this player" before "your pawn is gone", and clearing the pawn afterwards threw the view away. The controller now keeps the watched player when its pawn is cleared.

## The chat box that disappeared after the first map

Chat worked on the first map and then never again. It's the same cause as the HUD bug in DevLog #5: the player controller survives seamless travel, but the engine removes its widgets from the viewport along with the old world. The chat component only added its widget once per controller, so after the first travel the messages were arriving with nothing on screen to show them. The controller now puts the chat widget back on every map, and the bot playtest checks that chat is on screen on every minigame map for host and client. I also moved the chat up 200 units so it no longer covers the health bar.

If you use seamless travel, check every widget that is created "once per controller" after a travel; it has most likely left the screen.

## Where it stands

All five minigames are playable, with placeholder sound and effects on every event, and Snowball Fight now has its items and its snow. What's left before the first human playtest can tell me much: real sounds and music, and the playtest itself, with questions already lined up (can you tell a bare patch from fresh snow in a fight, are the debuffs noticeable without being frustrating, and is the footprint limit too low with six players).
