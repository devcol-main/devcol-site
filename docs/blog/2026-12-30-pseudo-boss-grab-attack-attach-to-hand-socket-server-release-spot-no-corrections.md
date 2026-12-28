---
title: "A Boss Grab Attack in UE5 Multiplayer: Attaching the Player to a Hand Socket, a Server-Chosen Release Spot With No Movement Corrections, Mash or Teammate Escape, and Super Armor While Holding"
description: "How I built a grab for a UE5 listen server boss with GAS: the catch replaces damage in the shared hit resolve so only a dodge avoids it, a server-initiated ability on the player attaches the character to the boss's hand socket on server and owning client, the hold is timed by montage loops instead of timers, and the release teleports both machines to the same literal point before the throw knockback, which left zero corrections in 20 tries. Escape by a mash QTE in single player or by teammate damage in multiplayer, which needed super armor on the boss."
date: 2026-12-30
publishAt: 2026-12-30
workedOn: 2026-11-13
track: "Boss grab attack"
category: "Build Logs"
sidebar: "Boss Grab Attack"
image: /blog/pseudo-boss-grab-c.jpg
outline: deep
tags: [UE5, GAS, Multiplayer, Animation, AI, Combat, C++]
---

# A Boss Grab Attack in UE5 Multiplayer: Attaching the Player to a Hand Socket, a Server-Chosen Release Spot With No Movement Corrections, Mash or Teammate Escape, and Super Armor While Holding

A grab is the attack where a networked game shows its seams: the player's character stops moving under its own input, rides on another actor's hand, and is then put back into normal movement somewhere else. If server and client disagree about where that "somewhere else" is, the player snaps. The approach that worked for me: let the server decide everything, send the owning client the same event data the server used so it attaches and releases at once, and teleport both machines to one literal point at the release before any knockback starts. This post walks through the grab I built for Sevarog, a hammer boss in PSEUDO, my UE5 action game with the Gameplay Ability System (GAS) and a listen server.

<figure>
  <img src="/blog/pseudo-boss-grab-c.jpg" alt="The grab's wind-up: green swirls on the boss's hands while the player stands in front of him." loading="lazy">
  <figcaption>The grab's wind-up: green swirls on the boss's hands while the player stands in front of him.</figcaption>
</figure>

## What the grab had to do

The rules: guard and parry do not help, only a dodge avoids it. The server decides the catch. A caught player hangs from Sevarog's hand in a bound pose with input locked, then gets thrown for big damage and knockback. In single player you escape by mashing a button; in multiplayer another player frees you by dealing enough damage to the boss. An escape cuts the damage. The attack sits in the AI's normal selection with a cooldown, has a clear warning, and works at the boss's body scale of 1.5 (the resize is in [the enemy scale build log](./2026-12-30-pseudo-enemy-body-scale-replicated-actor-scale-feet-on-floor-attack-reach)).

I made it a separate attack. The boss already had a two-handed slam built on the same Paragon wind-up clip, and it hit reliably, so I kept it and gave the grab its own montage, cooldown and defense type. The grab's settings live in a generic struct on the attack data (hand socket, hold offset, hold time, escape QTE, escape damage share and push, free damage), so any enemy can get a grab from data.

## Only a dodge avoids it

Enemy attacks in my game carry a defense type that decides which defenses work (the kinds are described on the [defense wiki page](/wiki/pseudo/systems/defense)). The top one, Ultra, already allowed only a dodge: no parry branch, no guard, and a red warning flash that tells the player to dodge. So the grab uses Ultra, and the catch window is the attack's normal hit window with a small AoE in front of the boss. That reuses the AoE hit path, the dodge, perfect dodge and graze rules, and the warning ring on the floor.

The catch itself sits in the shared function that resolves a hit against a target. Where a normal attack would apply damage, a grab catches:

```cpp
if (Defended != EPseudoDefenseResult::None && Defended != EPseudoDefenseResult::Guarded)
{
	return Defended;   // dodged (Evaded / PerfectDodge), lying (Invulnerable)
}
// Grab: not dodged = caught (a guard does not stop it); one player per attack, the others are passed over
if (Attack.Grab.bEnabled)
{
	if (!GrabbedActor.IsValid() && !bGrabUsed)
	{
		CatchTarget(Attack, Target);
	}
	return Defended;
}
```

A guarded result counts as caught, in case data gives the grab another defense type. The first undefended player is caught and any others in the AoE are passed over.

<figure>
  <img src="/blog/pseudo-boss-grab-01.jpg" alt="The catch, 0.93 s into the attack: a burst at the boss's hand as the player is caught." loading="lazy">
  <figcaption>The catch, 0.93 s into the attack: a burst at the boss's hand as the player is caught.</figcaption>
</figure>

## Attaching the player to the hand

On the player side the grab is its own ability, triggered by a gameplay event the server sends, the same way my hit reactions start ([hit reactions build log](./2026-11-17-pseudo-hit-reactions-groggy-break-fall)). The event data carries the socket name and the relative transform. The owning client runs the same activation with the same data, so it attaches at once instead of waiting for the server's position. Other machines get the attachment through the engine's attachment replication.

While held, the player:

- is attached to the boss's left hand socket and plays a one-frame bound pose from the Paragon pack, looped as a 1 s montage section
- has movement mode set to none and collision off
- is invulnerable

I worked out the hold pose offline: the player's capsule centre sits 62 cm under the hand, 18 cm out, upright and facing the boss, measured at the pose of the boss's lifting loop. The offset is stored in centimetres with the socket's scale divided out, so it is the same at any boss size.

The hand moves the body, not the player's own moves, so the server would see large movement errors from the client. It ignores the client's move errors while the player is held, plus a one second grace after the release.

<figure>
  <img src="/blog/pseudo-boss-grab-02.jpg" alt="The hold: the player hangs from the boss's hand while the lift loop plays." loading="lazy">
  <figcaption>The hold: the player hangs from the boss's hand while the lift loop plays.</figcaption>
</figure>

### Timing the hold with the montage

Every timed player or enemy action in my game runs on montages and anim notifies, not timers, so slow motion and boss phase play rates apply to it. The grab montage has sections: Reach (the wind-up), Miss (the rest of the slam if nobody was caught), Lift, Hold (a loop) and Throw. A notify state on the Hold section counts loops; the hold time in the data is rounded to whole loops of 1.53 s each. When the count is reached, the montage jumps to Throw, and the throw's hit window does the release.

```mermaid
sequenceDiagram
  participant AI as Boss attack ability (server)
  participant P as Player grabbed ability (server + owning client)
  participant Q as Mash QTE (single player)
  AI->>AI: hit window 0.90 s: AoE, defense chain (dash = Evaded / PerfectDodge)
  AI->>P: catch event (hand socket + relative transform)
  P->>P: attach, bound loop, no movement, no collision, invulnerable
  AI->>AI: jump to Lift -> Hold (loops), super armor on
  AI->>Q: start QTE (skipped in multiplayer)
  alt hold loops done / mash failed
    AI->>AI: jump to Throw, hit window: release
    AI->>P: release (spot) -> detach + teleport on both
    AI->>P: melee hit x1.0, knockback 650
  else mash success / 60 damage from others
    AI->>P: release (spot)
    AI->>P: melee hit x0.25, knockback 250; montage stops
  end
```

## The release: one point on both machines

The part I was most careful with is letting go. The release is sent by triggering the player's grab ability again, with the release spot in the event's target data. The server picks the spot; both server and owning client detach and teleport to it:

```cpp
// The server's spot, literally: the client lands on the same point whatever its own hand pose was
const FTransform Spot = Data->GetOrigin();
if (Character->GetRootComponent()->GetAttachParent())
{
	Character->DetachFromActor(FDetachmentTransformRules::KeepWorldTransform);
}
Character->SetActorLocationAndRotation(Spot.GetLocation(), FRotator(0.f, Spot.Rotator().Yaw, 0.f), false, nullptr, ETeleportType::TeleportPhysics);
```

Then the throw, or the reduced escape hit, is applied as a normal hit reaction with knockback. Both messages go through the same ability system channel, so the client lets go before its knockback starts. If the client detached from its own copy of the hand instead, it would start from wherever its animation had the hand that frame, and the knockback would begin from a different point than the server's.

The spot is chosen to never put the player inside something: first under the hand but clear of the boss capsule, then the catch spot, then seven spots around the boss. Each candidate gets a floor line trace and a capsule overlap test against static and dynamic geometry and pawns.

<figure>
  <img src="/blog/pseudo-boss-grab-03.jpg" alt="The throw: the boss swings his arm forward and the player is released in front of him." loading="lazy">
  <figcaption>The throw: the boss swings his arm forward and the player is released in front of him.</figcaption>
</figure>

## Two ways out, and why the boss needed super armor

In single player the escape is the mash QTE I already had ([the QTE build log](./2026-11-24-pseudo-qte-real-time-judge-enhanced-input)): 10 presses in 2.2 s of real time, prompt "Break free!", no slow motion. Failing the mash throws the player at once. The QTE component is single-player only and reports itself skipped in multiplayer, so nothing special was needed there.

In multiplayer the boss listens for its own "hit taken" event while holding, and adds up damage from anyone except the caught player. At 60 the player is freed.

The first time I tested that, the boss let go after 1.4 s and 3 damage. Any light hit played his hit reaction, which cancelled the attack montage and with it the hold, so the damage threshold never mattered. The fix was a loose gameplay tag on the boss while holding that blocks his hit reaction: super armor for the length of the hold. If you build a hold that others can break with damage, check that ordinary hit reactions do not break it first.

An escape does a quarter of the throw damage (65 instead of 260 in my test) and pushes the player 250 cm instead of 650.

## What testing showed

Tests ran in a listen server with one client, the boss at 1.5, the client as the target unless noted. Corrections were counted with `p.NetShowCorrections 1`, excluding the test script's own teleports.

| Check | Result |
|---|---|
| Still player caught | 10 / 10, held 3.32 to 3.36 s, client sees itself on the hand in the bound pose every time |
| Dodge just before the catch | host 10 / 10, client 5 / 5 avoided, all perfect dodges, 0 damage |
| Guard or parry | caught 10 / 10 holding guard, 5 / 5 with a guard tap |
| Mash escape (one player) | 5 / 5, freed after 0.83 s, 65 damage |
| Teammate frees (two players) | 5 / 5, freed after about 2.3 s, 65 damage (run with the threshold lowered to 30, see below) |
| Server vs client position while held | 1 to 6 cm |
| Corrections after release | 0 below 300 cm in 20 multiplayer catches (15 throws, 5 frees) |
| Release next to a wall | 4 / 4 released 92 cm from the wall, walked away |

Two things are still open. At the jumps from Reach to Lift and from Hold to Throw, the boss's pose pops: the hand moves about 1.6 to 2 m in one frame, and the caught player with it. On the client this shows as one frame of the boss's previous pose, up to 196 cm off. A blend needs a separate throw montage or a transition clip.

The other is a damage problem outside the grab: the server's check on player melee hits rejected most hits on the enlarged boss, because it measured from the target's actor centre with a fixed limit (the scale post explains it). That is why the teammate-free test ran with a lower threshold; the shipped value of 60 is a guess until that check is fixed.

One test pitfall: starting a release from a cheat command run by an editor Python script ran the client's RPC on the server and left the real client hanging. That was a test artifact, the same one described in [the editor Python post](./2026-11-23-pseudo-editor-python-rpcs-run-locally).

## Building a grab in your own project

1. **Decide the catch in the server's hit resolve**, after the defense checks, so dodges and invulnerability work as for any attack.
2. **Start the victim's held state as a server-initiated ability** and send the owning client the same socket and relative transform, so it attaches without waiting.
3. **Turn off the victim's movement and collision, and ignore its move errors** on the server while held, with a short grace after.
4. **Time the hold with montage loops and a notify state**, not a timer, if your game slows time.
5. **Release to a server-chosen point on both machines** before the knockback, and test the point with a floor trace and a capsule overlap.
6. **Give the grabber super armor** if damage from others is meant to break the hold.
7. **Count corrections** with `p.NetShowCorrections 1` over many releases on a client, not one.
