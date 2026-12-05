---
title: "Pet Drone, Part 4: Companion Voice Chirps in UE5 Multiplayer Without New Replication, Mood Lists in a Data Asset, Replicated Tags and Health Read Locally, and One Gameplay Cue for the Server-Only Kill Event"
description: "How I gave a UE5 companion drone short synthesized chirps for idle, combat start, getting hurt, kills and acknowledged commands: each machine derives the mood from state that already replicates (a combat gameplay tag and the Health attribute), the one server-only event (a kill) becomes an executed gameplay cue, a gap rule lets event chirps cut idle chatter, and the idle timer runs on real time so slow motion does not stretch it."
date: 2026-12-07
publishAt: 2026-12-07
workedOn: 2026-11-07
track: "Pet drone voice"
category: "Pet Drone"
sidebar: "Part 4: Voice Chirps"
image: /blog/pseudo-drone-voice-c.jpg
outline: deep
tags: [UE5, Audio, GAS, Gameplay Cues, Multiplayer, Companion AI]
---

# Pet Drone, Part 4: Companion Voice Chirps in UE5 Multiplayer Without New Replication, Mood Lists in a Data Asset, Replicated Tags and Health Read Locally, and One Gameplay Cue for the Server-Only Kill Event

The companion drone in PSEUDO follows the player, shoots and scans (parts [1](./2026-11-24-pseudo-pet-drone-follow-statetree), [2](./2026-11-25-pseudo-pet-drone-attack-target-kill-credit) and [3](./2026-11-25-pseudo-pet-drone-scan-custom-stencil-post-process)). It was silent. This part gives it a voice: short beeps, warbles and pitch sweeps that change with the situation. If you want barks for a companion or a pet in a multiplayer UE5 game, the main point is this: let every machine work out the mood from state that already replicates, and send something over the network only for the event that exists only on the server. In my case that left exactly one event, the kill, and it rides on a gameplay cue the drone was already using.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-drone-voice-c.jpg" alt="Moods come from replicated state; only a kill travels as a gameplay cue." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-drone-voice-c-dark.jpg" alt="Moods come from replicated state; only a kill travels as a gameplay cue." loading="lazy">
</figure>

## Five moods and what sets each one off

The sounds are grouped by mood, and each mood picks one of its files at random:

| Mood | When it plays |
|---|---|
| Idle | Every 8 to 20 s while neither the owner nor the drone is in combat |
| Alert | The owner enters combat |
| Hurt | The owner loses at least 3 health (with a 4 s cooldown) |
| Happy | The owner or the drone kills something |
| Acknowledge | A drone command: the scan, a manual flashlight on or off, the warp out of a stuck spot |

All of it is cosmetic. Nothing about the voice affects gameplay, so I wanted each machine to play its own copy and add replication only where there was no other way.

## Reading state that is already on every machine

The drone body already ticks every frame for its hovering bob, so the voice logic sits there too, in an `UpdateVoice` function. It looks at two things on the owner:

- **Combat state.** The owner carries a loose gameplay tag `State.InCombat` while they are dealing or taking damage, or while an enemy targets them. That tag already replicates. When it goes from 0 to 1, the drone plays Alert.
- **Health.** The Health attribute replicates to everyone. When it drops by `HurtMinDamage` or more since the last frame, the drone plays Hurt.

Neither needed a new property or RPC. A client sees the same tag change and the same health drop as the server once they replicate, and plays the same mood on its own copy of the drone.

The Acknowledge mood also comes from things each machine already gets. The scan is a local gameplay cue, so only the player who scanned hears the drone answer, which is the behaviour I wanted. The flashlight override is a replicated property with an `OnRep`, so a manual switch answers on every machine. The automatic answer (no override) stays silent. The warp is an existing gameplay cue.

## The kill is the only event that needs the network

A kill in this project is a gameplay event, `Event.Combat.Kill`, sent to the killer's ability system component on the server. Clients never see it. I could have added a multicast RPC, but the drone already had a working path for cosmetic events that start on the server: the warp cue. So on the server the drone binds to the kill event on its owner's ability system component (and on its own, as a fallback for kills credited to the drone) and answers by executing a new cue, `GameplayCue.Pet.Chirp`, with the mood stored in `RawMagnitude`:

```cpp
void APseudoPetCharacter::OnKillEvent(const FGameplayEventData* Payload)
{
	FGameplayCueParameters Cue;
	Cue.RawMagnitude = static_cast<float>(EPseudoPetMood::Happy);
	Cue.Location = GetActorLocation();
	AbilitySystemComponent->ExecuteGameplayCue(PseudoGameplayTags::GameplayCue_Pet_Chirp, Cue);
}
```

The cue reaches every machine through the ability system's normal cue replication ([Epic's GAS overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system) covers cues under cosmetic effects), and the drone's `HandleGameplayCue` turns it into a chirp. In testing, the Happy chirp arrived on the client within 3 ms of the server.

One detail: the owner can change, so the binding is checked in `UpdateVoice`. When the owner's ability system component is a different one from the one the drone bound to, it unbinds and binds again. `EndPlay` unbinds as well.

## One voice at a time, and idle chatter gives way

A drone that talks over itself sounds broken, so a new chirp stops the previous one, and a chirp asked for within `ChirpMinGap` (1.5 s) of the last one is dropped and logged.

The first version of that rule had a flaw that showed up in testing. An idle chirp played, and a second later the player hit an enemy. The Alert came 1.0 s after the idle chirp, fell inside the gap, and was dropped, so the fight started without its Alert. The fix is one exception: an event mood may cut an idle chirp, but never another event chirp.

```cpp
// Event moods win over idle chatter: they may cut an idle chirp, never another event chirp
const bool bCutsIdle = Mood != EPseudoPetMood::Idle && bLastChirpIdle;
if (Now - LastChirpTime < PetData->ChirpMinGap && !bCutsIdle)
{
	return; // dropped, with a log line
}
```

After the change, Alert played 0.5 s after an idle chirp and cut it off. A real enemy slash on the host still showed the other side of the rule: Hurt played on both machines, and the Alert from the same frame was dropped by the gap.

The idle interval is measured with `GetRealTimeSeconds`, from the last chirp of any mood, with a new random value each time. The game has a slow-motion state, and game time would have stretched the idle gaps during it. Real time keeps them at 8 to 20 s.

## Playing the sound

Each chirp is spawned with `UGameplayStatics::SpawnSoundAttached` on the drone's mesh, so it moves with the drone. The volume depends on the mood (0.4 for idle, 0.7 for the rest) and the pitch varies at random between 0.95 and 1.06. An attenuation asset makes it spatialized with a natural falloff: full volume inside 300 cm, fading over 2500 cm. Every sound uses the game's SFX sound class, so the player's SFX volume slider covers it.

## Sounds made from a script

I did not want samples. The 18 sounds (4 idle, 4 happy, 3 alert, 3 hurt, 4 acknowledge, each 0.5 to 1.0 s) come from a small Python synthesizer that uses only the standard library and fixed random seeds, so running it again gives the same files. Happy is rising arpeggio trills, Alert is fast bright beeps with a rising whoop, Hurt is a yelp followed by a long falling moan with vibrato, and Acknowledge is a clean two or three note "bee-boop".

A second script, run in the editor, reimports the WAV files and fills the mood lists by file name. Dropping a new `S_PetChirp_Happy_05.wav` into the folder and running it adds the sound to Happy without touching the data asset by hand.

## Everything tunable lives in the drone's data asset

The drone already had a data asset for its behaviour, so the voice got a section there: one sound list per mood (any sound wave or sound cue; an empty list silences that mood), the attenuation, both volumes, the pitch range, the idle interval, the gap, and the Hurt cooldown and minimum damage. Changing how chatty the drone is never needs code.

## What testing showed, and what it could not

I tested in PIE with a listen server and one client. Every chirp writes one log line tagged with the machine, so each trigger should give one `[server]` and one `[client]` line for the same drone.

- **Idle:** 92 idle-to-idle intervals over four drone views (two drones on two machines). Minimum 8.0 s, maximum 20.0 s, average 13.5 s. No idle chirp between a combat start and the owner leaving combat.
- **Alert:** on both machines, for the host's hit and for the client's hit.
- **Happy:** on both machines for kills by the host and by the client.
- **Hurt:** on both machines, both from setting health with a debug command and from a real 8-damage slash.
- **Acknowledge:** the scan answered only on the scanning machine; flashlight and warp answered on both.

The logs prove which file plays on which machine and when. They say nothing about how it sounds. Loudness, whether the moods read as different, and whether every 8 to 20 s is too chatty are listening questions that are still open. I also did not test a client in a separate process, a kill credited to the drone's own component, or Alert when the owner enters combat only because an enemy targets them.

## Adding barks to your own companion

1. List the moods and, for each, the state it reacts to. If that state already replicates (a gameplay tag, an attribute, a replicated property with `OnRep`), detect the change locally on every machine and do not add replication.
2. For an event that exists only on the server, reuse a cosmetic channel you already have. An executed gameplay cue with the mood in `RawMagnitude` costs no new RPC.
3. Allow one voice per companion. Use a minimum gap, but let event barks interrupt idle ones, or the idle chatter will eat the bark the player was meant to hear.
4. Count idle timers in real time if your game changes time dilation.
5. Keep the sound lists, volumes and timings in data, and route the sounds through the SFX sound class so the volume setting applies.
6. Log every bark with the machine's role, so a two-player test can show that each event played once on each machine.
