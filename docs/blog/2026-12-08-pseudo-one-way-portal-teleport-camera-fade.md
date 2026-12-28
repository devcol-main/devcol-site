---
title: "A One-Use Teleport Portal in UE5 Multiplayer: ClientSetCameraFade Instead of a New RPC, TeleportTo Plus ClientSetRotation, Real-Time Phases That Slow Motion Cannot Stretch, and a Replicated Close"
description: "How I built a one-way, one-use portal inside a level for a UE5 listen-server game: the server accepts the first player only, fades that player's screen with the engine's ClientSetCameraFade, moves the pawn with TeleportTo lifted by the capsule half height, sets the facing with ClientSetRotation, times the fade and hold on real time so time dilation cannot stretch the black screen, and closes the portal on every machine through one replicated flag before destroying it."
date: 2026-12-08
publishAt: 2026-12-08
workedOn: 2026-11-11
track: "Level portals"
category: "Build Logs"
sidebar: "One-Way Portal"
image: /blog/pseudo-oneway-portal-c.jpg
outline: deep
tags: [UE5, Multiplayer, Level Design, Camera, Gameplay]
---

# A One-Use Teleport Portal in UE5 Multiplayer: ClientSetCameraFade Instead of a New RPC, TeleportTo Plus ClientSetRotation, Real-Time Phases That Slow Motion Cannot Stretch, and a Replicated Close

The opening level of PSEUDO needed a portal that moves the player to another part of the same map once and then disappears: walk in, the screen goes black, you arrive somewhere else facing the right way, the screen comes back, and the portal shrinks away for good. This is a smaller feature than map travel, but it touches several things that are easy to get wrong in a listen-server game. The useful parts for anyone building one: you do not need your own RPC for the fade, because `APlayerController::ClientSetCameraFade` already is one; `TeleportTo` on the server plus `ClientSetRotation` moves the owning client without a correction fight; and if your game has slow motion, time the phases on real time.

<figure>
  <img src="/blog/pseudo-oneway-portal-c.jpg" alt="The player and the companion drone in teal fog in front of a glassy ring portal standing on the ground." loading="lazy">
  <figcaption>The portal in play: a ring with a space surface inside, standing in the fog of the opening level.</figcaption>
</figure>

The game already had a portal for travelling between maps ([interact and travel build log](./2026-11-19-pseudo-interact-portal-server-travel)). I left that class alone and wrote a separate in-level actor, because the two share almost nothing: one changes the world, the other moves one pawn inside it.

## Who may use it, and when

The rules were short: one player, one time, the server decides. The trigger is a sphere that only the server listens to. The first overlap from a player-controlled pawn is accepted; everything after it is refused and logged:

```cpp
APawn* Pawn = Cast<APawn>(OtherActor);
// One player, one time: everything after the first accepted entry is ignored
if (!HasAuthority() || IsUsed() || !Destination || !Pawn || !Pawn->IsPlayerControlled())
{
	... // logs "[server] ... refused ...: already used"
	return;
}
ServerAccept(Pawn);   // ClientSetCameraFade(0 -> 1, FadeOutTime), StartPhase(FadingOut)
```

The exit is any actor set as `Destination`. In the level I kept the two plain marker actors I had placed by hand for the entrance and the exit: the portal sits on the entrance marker's transform and points at the exit marker. Moving the portal moves the entrance, moving the exit marker moves the arrival point, and its yaw is the facing after arrival.

## The sequence

```mermaid
sequenceDiagram
    participant C as Owning player (host or client)
    participant S as Server (portal)
    participant All as Every machine
    C->>S: capsule overlaps the trigger (server only listens)
    S->>S: already used? yes -> log "refused", stop
    S->>C: ClientSetCameraFade 0 -> 1 (0.4 s)
    Note over S: real time 0.4 s
    S->>S: TeleportTo(exit + half height, yaw)
    S->>C: ClientSetRotation(yaw)
    Note over S: real time 0.2 s (black hold)
    S->>C: ClientSetCameraFade 1 -> 0 (0.6 s)
    S->>All: bClosed = true (OnRep)
    All->>All: trigger off, portal scales to 0 over 0.8 s
    S->>All: Destroy()
```

### The fade is an engine RPC already

`ClientSetCameraFade` is a client RPC on the player controller. On a remote client it travels over the network; for the listen host it runs locally. So the server can call it for whoever walked in, and only that player's screen fades. I did not need a new RPC or a widget for it.

### Moving the pawn

The teleport runs on the server:

```cpp
const FRotator Facing(0.f, Destination->GetActorRotation().Yaw, 0.f);
const FVector Target = Destination->GetActorLocation() + FVector(0.f, 0.f, bDestinationOnFloor ? Pawn->GetSimpleCollisionHalfHeight() + 2.f : 0.f);
const bool bMoved = Pawn->TeleportTo(Target, Facing);
PC->SetControlRotation(Facing);
PC->ClientSetRotation(Facing, true);
```

`TeleportTo` tells the character movement component that this is a teleport, so the owning client is corrected to the new place instead of arguing with it; I saw no corrections in the tests. The control rotation lives on the client for a player, so setting it on the server alone is not enough: `ClientSetRotation` sends it.

The exit marker sits on the floor (a trace found it 0 cm above the floor mesh). An actor location is the capsule's center, so teleporting to the marker itself would start the capsule half inside the floor, and `TeleportTo` would then push it to some free spot nearby. The target is lifted by the capsule half height plus 2 cm. A flag turns the lift off for an exit placed in the air.

### Timing on real time

PSEUDO has a slow-motion state after a perfect dodge that dilates world time. A fade timed with a world timer or a gameplay wait would stretch with it and leave the player on a black screen. The portal ticks only while it is being used, and each phase compares `GetRealTimeSeconds()` against the time the phase started:

```cpp
const double Elapsed = PhaseElapsed();   // GetRealTimeSeconds() - PhaseStartRealTime
switch (Phase)
{
case EPhase::FadingOut: if (Elapsed >= FadeOutTime) ServerTeleportTraveler(); break;   // TeleportTo + ClientSetRotation
case EPhase::BlackHold: if (Elapsed >= BlackHoldTime) { /* fade in */ bClosed = true; BeginClose(); } break;
case EPhase::Closing:   /* LookRoot scale 1 - a^2, then hide; server Destroy() */ break;
}
```

There is one catch I left as a note: the camera fade itself is engine code that runs on the camera's tick, which is dilated. Under slow motion the fade would look slower than the hand-off around it. Nobody can be in slow motion at this portal, so it does not matter here.

### Closing on every machine

When the hold ends, the server sets a replicated `bClosed`. Its OnRep runs on every machine: the trigger's collision goes off and the visual root scales from 1 to 0 with an ease-in over 0.8 s. At the end the server destroys the actor. Players who join later never see it, because it no longer exists on the server. The actor is always relevant, so a client at the other end of the map still receives the close and the destroy.

<figure>
  <img src="/blog/pseudo-oneway-portal-01.jpg" alt="The portal in the editor viewport with the red wireframe of its trigger sphere around the ring." loading="lazy">
  <figcaption>In the editor: the red wireframe is the trigger sphere (radius 120) that only the server listens to.</figcaption>
</figure>

The look reuses meshes and a material already in the project from the black hole effect copy, set as constructor defaults so any newly placed portal looks the same.

## What the tests showed

The test ran in the editor with a listen server and one client in the same process. A script put the tested player 400 cm in front of the portal and fed real movement input until the server reported the portal used. 0.15 s after that, it pushed the other player straight into the portal to try a second entry.

| Case | Result |
|---|---|
| Host walks in | Accepted 0.53 s after walking started. The pawn landed 0.0 cm from the exit in 2D and 90.0 cm above it (the capsule half height), the same in both worlds. Portal count 0 on server and client; the client's close ran 1 ms after the server's, the actor was gone 1.4 s after acceptance. |
| Second entry during the fade | Refused, with the "already used" log; that player stayed at the portal spot. After the close, a player put on the old spot stayed there. |
| Client walks in | Accepted on the server as a remote client; same arrival numbers and portal count in both worlds. |
| Errors | None from the portal; both game and editor targets built. |

I also sampled the brightness of each player's window during the run. The host's viewport went black and came back (the editor frame around it stays lit); the client's window went from 171 to 0.9 for about 0.2 s and back to 171 in about 0.6 s, which matches the hold and fade-in times.

## Known gaps

- **Real network delay was not tested.** The fade-out and the teleport are both timed on the server. With a slow client the fade RPC arrives late, so the teleport can happen while that screen is still 70 to 80 % dark, and the player may glimpse the move. If that shows up, a longer fade-out or a hold before the teleport fixes it.
- **Co-op.** Only the first player travels, and the portal then closes. If a stage needs both players at the exit, the portal will have to take everyone inside the trigger, or move the second player with the first.
- No sound on enter or close yet, and the ring reads pale in the green fog; both are polish.
- A separate-process client and a packaged build were not tested.

## Checklist for an in-level teleporter

1. Decide on the server, from an overlap only the server listens to, and refuse anything after the first use there.
2. Use `ClientSetCameraFade` on the traveller's controller for the fade; it already works for both host and clients.
3. Teleport with `TeleportTo` on the server, lift the target by the capsule half height if the marker is on the floor, and send the facing with `ClientSetRotation`.
4. If your game dilates time, time the sequence with real time, and remember the engine's fade itself still runs on dilated time.
5. Close with a replicated flag so every machine plays the same disappearance, and destroy on the server so late joiners never see a dead portal. Make it always relevant if players can be far away when it closes.

Related: an optional look for this portal shows the arrival point inside the ring, using [a scene capture that renders only every 0.25 s and only while the portal is visible](./2026-12-17-pseudo-portal-destination-preview-scene-capture-on-demand).

The portal entry later got a dolly zoom on the traveller's screen before the fade, built as a camera modifier: [a dolly zoom in UE5 with a camera modifier](./2026-12-19-pseudo-dolly-zoom-camera-modifier-fov-distance-portal-entry).

The portal is also hidden beyond 50 m and fades in over the last 10 m, the same at every View Distance setting: [fading an actor out by camera distance](./2026-12-30-pseudo-fade-actor-by-camera-distance-custom-primitive-data-cascade-view-distance-scale).
