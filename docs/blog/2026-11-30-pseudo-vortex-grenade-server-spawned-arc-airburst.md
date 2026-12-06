---
title: "A Thrown Grenade in UE5 GAS Multiplayer: a Server-Spawned Projectile, One Throw Function for Preview and Server, an Airburst by Lifting the Arc, and Exclusive Skill Upgrades"
description: "How I built a grenade for a UE5 GAS listen-server game: cost, montage and cue predicted while only the server spawns the projectile, one throw calculation shared by the arc preview and the server so the explosion lands within a few centimeters of the preview, a sky-throw fallback at sqrt(g x range), an airburst made by raising only the vertical launch speed, a pull that disables enemy movement, a time-dilation field set on every machine, and mutually exclusive skill nodes."
date: 2026-11-30
publishAt: 2026-11-30
track: "Combat"
category: "Build Logs"
sidebar: "Vortex Grenade"
image: /blog/pseudo-vortex-grenade-c.jpg
outline: deep
tags: [UE5, GAS, Multiplayer, Projectiles, Skill Tree, Ranged Combat]
---

# A Thrown Grenade in UE5 GAS Multiplayer: a Server-Spawned Projectile, One Throw Function for Preview and Server, an Airburst by Lifting the Arc, and Exclusive Skill Upgrades

This is how the grenade in PSEUDO was built: a special ammo for the dual pistols that throws an arcing grenade at the crosshair, with an area preview, and five mutually exclusive upgrades that turn it into a self-damaging nuke, a buff field, a black hole, a cluster bomb or a slow field. If you are adding a thrown weapon to a multiplayer Unreal Engine 5 game, the parts worth taking are these. Predict the cost, the montage and the fire cue, but let only the server spawn the projectile. Put the throw math in one function that the preview and the server both call, so the preview is honest. Build an airburst by raising only the vertical launch speed, so the burst stays over the aimed point. And when you pull enemies around, switch their movement off instead of fighting it.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-vortex-grenade-c.jpg" alt="The preview and the server share one throw calculation, so the grenade explodes where the ring showed." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-vortex-grenade-c-dark.jpg" alt="The preview and the server share one throw calculation, so the grenade explodes where the ring showed." loading="lazy">
</figure>

The shot validation the grenade reuses (an ammo id in every shot, cadence and aim checks) is in [Server-Validated Hitscan in UE5 GAS](./2026-11-19-pseudo-hitscan-pistols-server-validated), and the stances every ammo type plays are in [Weapon Stances and Shots Fired by Anim Notifies](./2026-11-29-pseudo-ranged-stances-anim-notify-shots). The ranged controls are on the [Weapons wiki page](/wiki/pseudo/systems/weapons).

## Why the grenade became an ammo type

The pistols already had special ammo: a stock per type, an unlock, a selection wheel, a stance per type. A grenade that is just another ammo entry gets all of that for free, so that is what I made it: one grenade per press, its own data asset, its own unlock tag.

The target is where the crosshair points, clamped to a maximum range. I picked that over a fixed throw speed plus camera pitch because it is easier to read, and it worked unchanged in the game's 2D side-scrolling section. While the grenade is selected, the arc and a ground ring show only on the thrower's screen, and the crosshair is hidden.

## Predicting the throw, spawning the grenade on the server

An earlier plan had a "predicted player projectile": the client spawns its own copy right away and reconciles it with the server's later. I dropped that. The cost, the fire montage and the fire cue are predicted on the client, and the grenade actor is spawned by the server only.

```mermaid
sequenceDiagram
    participant C as Throwing client
    participant S as Server
    participant O as Other machines
    C->>C: Press: fire montage, throw notify, predicted stock + cue
    C->>S: Target data: ammo id, aim view, throw start
    S->>S: Check ammo, stance, cadence, aim view, start distance
    S->>S: Pay stock, recompute the throw, spawn the grenade
    S-->>O: Montage + cue, replicated grenade (launch velocity sent once)
    S-->>C: Replicated grenade
    S->>S: Stops on a blocker or an enemy: area query, damage per target
    S-->>C: Replicated stage: explosion / pull / field shown everywhere
```

The cost: a remote client sees its grenade one round trip late (the listen host has no delay). For a lobbed weapon I found that acceptable, and there are never two copies disagreeing about where they landed.

The server does not trust the client's velocity. It receives the aim view and the throw start, checks them, and recomputes the throw itself. In tests on a listen server with one client, normal throws had zero rejections, and both worlds showed the same stock. A cheat that sends duplicate shots had its copies rejected and the client's stock corrected.

All looks and numbers live in a data asset; the grenade is a native class with no Blueprint child, and clients read the data through the replicated ammo. The explosion staggers instead of knocking back: with knockback the boss was thrown about 580 cm.

### A grenade that sank into the floor on the client

When the grenade stops, it switches to a replicated "stage" (explosion, pull or field). A grenade that stops on a blocking hit ends its movement simulation, but a client that gets the stage while its copy is in the air has no such hit. Zero velocity was not enough: the projectile movement component kept applying gravity, and the field decal attached to the actor sank. Stopping the component by hand fixed it:

```cpp
// Zero velocity is not enough: without a blocking hit the component keeps applying gravity
Movement->StopMovementImmediately();
Movement->SetComponentTickEnabled(false);
```

## One throw calculation for the preview and the server

The arc preview and the server call the same function to turn an aim view into a launch velocity. The preview runs the same code with the same inputs as the server's throw, which is why it can be trusted. In the first test, the explosion landed 1 cm from the preview on the client and 3 cm on the host.

The first version had one bad case. Thrown straight up, the grenade fell at the thrower's feet. The view ray hit nothing, so the target became the ground under the end of the ray, which is right below the player. The fix: if the ray hit nothing (or the target had to be clamped to max range) and the view points higher than the computed arc would, throw along the view direction instead, at a fixed speed.

```cpp
const FVector ViewNormal = ViewDirection.GetSafeNormal();
if ((bClamped || !bHit) && ViewNormal.Z > OutThrow.Velocity.GetSafeNormal().Z)
{
	OutThrow.Velocity = ViewNormal * FMath::Sqrt(FMath::Abs(GravityZ) * MaxRange);
}
```

`sqrt(g × MaxRange)` is the speed that reaches `MaxRange` at a 45 degree launch. It is close to the arc's own speed at the point where the two cases meet, so raising the aim changes the throw smoothly instead of jumping. Aimed at 89 degrees, the grenade now rose from z 254 to z 1670 and came down near the thrower. Because the preview calls the same function, it shows this case correctly too.

## Playing half the throw backwards

The throw animation is a short clip. The montage plays it forward for frames 0 to 13, then plays the same frames backward in a second segment with `AnimPlayRate` set to -1. That keeps the replication and timing of an ordinary montage, and no reversed clip had to be authored. It worked in UE 5.8.3 (the negative rate is read in `ConvertTrackPosToAnimPos`). For a later stance clip I baked the reverse into one sequence instead; that post explains why.

The hand also dipped during the hold at first: the montages were on the full-body slot, and the hold pose steps aside for full-body montages (right hand z 171, 155, 176). Moving them to the upper-body slot fixed it.

## Five upgrades, and only one of them at a time

The skill tree got seven grenade nodes: three ranks of damage (+20 % each), two of stock (+2 each) and three of radius (+75 cm each), plus the specializations. The per-rank values live in the grenade's data asset and are read through the skill tree component's rank lookup, so the shared attribute set got no grenade-only attributes.

The specializations are mutually exclusive. I added an `ExclusiveGroup` field to the skill node struct and check it in the same function that already decides whether a node can be learned. The UI and the server share that check, so the menu greys the node out and shows "Cannot learn: Overload is learned ...", and the server rejects the second node if a client asks anyway. A full respec frees the choice. The debug "unlock everything" command skips exclusive nodes, because having all of them at once is not a valid state.

What each one does at the moment of impact:

| Specialization | What happens |
|---|---|
| Overload | Explodes at 2.5× damage, and the thrower takes 25 % of max HP if caught in it. A dash's invulnerability avoids it. It can kill the thrower. Allies are not hurt |
| Aegis Field | Explodes and leaves a 3 s field. Anyone entering, allies included, gets a barrier of 20 % max HP and +20 % speed for 5 s. Re-entering only refreshes the duration |
| Gravity | A black hole rises 300 cm in 0.6 s, holds for 3 s and drags enemies in, dealing six damage steps that add up to one grenade's damage. No blast |
| Cluster | Bursts in the air into 4 bomblets, each a smaller grenade with 40 % of the damage and radius |
| Glitch Field | A 5 s field that slows everything inside to 90 % (bosses to 95 %) |

Gravity started out as "Singularity" in the first build: a 1.5 s pull at 450 cm/s, then a normal explosion. Cluster and Glitch Field came in the next round of changes, and a rework then renamed Singularity, gave it the rising black hole and changed the Glitch numbers. The table shows where they ended up.

<figure>
  <img src="/blog/pseudo-vortex-grenade-01.jpg" alt="Gravity: the black hole risen above the aimed point, with enemies under it." loading="lazy">
  <figcaption>Gravity: the black hole risen above the aimed point, with enemies under it.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-vortex-grenade-02.jpg" alt="Aegis Field: a blue dome left where the grenade exploded; anyone who walks in gets the barrier and the speed boost." loading="lazy">
  <figcaption>Aegis Field: a blue dome left where the grenade exploded; anyone who walks in gets the barrier and the speed boost.</figcaption>
</figure>

## Pulling enemies without fighting their movement

The first pull moved enemies toward the center at a fixed 450 cm/s. Two things went wrong: the speed fought the AI's own movement, and enemies blocked each other. Now the pull catches each enemy once: it stops its movement, disables the movement component, and turns off pawn collision on its capsule. The speed is chosen so everyone arrives by a set share of the pull time, however far away they started:

```cpp
Enemy->GetCharacterMovement()->StopMovementImmediately();
Enemy->GetCharacterMovement()->DisableMovement();
Enemy->GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Pawn, ECR_Ignore);
const float ArriveTime = FMath::Max(Data->PullDuration * Data->PullArriveShare, 0.01f);
PullSpeed = &PullSpeeds.Add(Enemy, FMath::Max(Data->PullSpeed, Distance / ArriveTime));
```

Walls still stop the sweep, and bosses are immune to the pull (they still take the damage). The damage steps skip the hit reaction, because a reaction would fight the hold. On release the enemy falls and walks again; a walking minion went from falling to walking in about 0.7 s and walked back to a player with its pawn collision restored.

An enemy killed inside the hole keeps what its death set (ragdoll, capsule collision off); turning falling movement back on for it had sent the collisionless capsule through the floor.

## An airburst made by lifting the arc

Cluster (and later Gravity) should go off in the air over the aimed point. My first attempt burst the grenade when it was falling, within 250 cm of the ground and within 200 cm of the predicted landing. The landing condition was there because without it a low arc, which spends most of its flight under 250 cm, burst far short of the aim. Even with it, the grenade burst only about 150 cm up.

Bursting higher on the same arc does not work either. The arc is low near the aim, so a burst 600 cm up happened 745 to 900 cm short of the target. What worked was changing the arc. The server predicts the flight against the world and living enemies, and if it ends on the floor, it adds `Height / FlightTime` to the vertical launch speed only:

```cpp
// Only the vertical speed changes: after the same flight time the grenade is over the aimed point, Height above it
const float Height = FMath::Min(Data.ClusterAirburstHeight, FVector::DistXY(GetActorLocation(), PredictedLanding) * PseudoGrenade::AirburstHeightPerDistance);
LaunchVelocity.Z += Height / FlightTime;
```

Horizontal speed and flight time are unchanged, so after that time the grenade is above the aimed point, `Height` higher. The height is capped at 0.75× the throw distance so a short throw does not go straight up. If the predicted flight hits a wall or an enemy first, there is no airburst and it goes off where it hits. Aiming at or under an enemy still bursts above it, since the lifted arc passes over; only a flight that really hits someone goes off on contact. In tests the burst happened 557 to 597 cm over the aim and 33 to 82 cm off it.

The preview's arc line now draws lower than the real flight. Cluster's main blast is measured on the ground under the burst, plus 50 cm: from 600 cm up it hit nothing, and from the floor surface the wall check hit the floor.

The bomblets got the same treatment. They used to launch in random directions. Now the server picks each landing point first (up to 600 cm away) and solves for the velocity that gets there in a chosen flight time:

```cpp
// Height after FlightTime: Start.Z + Vz T + g T^2 / 2 = Landing.Z
const FVector Velocity(Flat.X / FlightTime, Flat.Y / FlightTime, (Landing.Z - Start.Z - 0.5f * GravityZ * FlightTime * FlightTime) / FlightTime);
```

Because the landing points are known in advance, the preview shows an outer ring for the bomblets' range, and a circle marks each landing point while a bomblet is in flight. The grenade's collision object type also had to change from WorldDynamic to PhysicsBody: the bomblets blocked each other at their shared start point, and three exploded at once.

## A slow field that every machine applies itself

The Glitch Field slows movement and attacks of whatever is inside by setting `CustomTimeDilation` on those actors. `CustomTimeDilation` is never replicated, and the game already has a subsystem built around that fact. So the replicated field actor sets it on every machine itself, every tick. Setting it each tick also means a second overlapping field keeps the slow alive when the first one ends. The Stop status still wins over it. The [time dilation post](./2026-11-16-pseudo-time-dilation-lock-on-hitstop) has the background on how the game mixes world and actor time.

A 10 % slow cannot be seen, so slowed enemies got a stuttering overlay and particles.

<figure>
  <img src="/blog/pseudo-vortex-grenade-03.jpg" alt="Glitch Field: the pink dome marks the area where everything inside is slowed." loading="lazy">
  <figcaption>Glitch Field: the pink dome marks the area where everything inside is slowed.</figcaption>
</figure>

## What the tests showed, and what is still open

On a listen server with one client: upgrades raised the radius to 475 and damage to 4.80×; Gravity caught a walking minion in about 0.3 s and held it 90 cm from the hole (client within 13 cm), with six steps totalling 82.2 against 82.4 for a normal blast; Cluster put four bomblets 294 to 577 cm from the aim; Glitch set 0.9 on minions and 0.95 on the boss on both machines. Still open: the explosion has no sound, the only in-game stock sources are the first equip and the perfect dodge, and moving effects were only checked in still frames.

## If you are building a thrown weapon

- **Predict the cost, the animation and the cue, spawn the projectile on the server.** A remote client waits one round trip for the grenade; in exchange there is only ever one grenade.
- **Send the aim, not the velocity,** and let the server recompute the throw.
- **Share one throw function between preview and server.** If the preview is computed by different code, it will drift from where the grenade lands.
- **Handle the "ray hit nothing" case** with `sqrt(g × range)` along the view.
- **Stop the projectile movement component by hand** when a replicated stage freezes the actor without a blocking hit.
- **For an airburst, add `Height / FlightTime` to the vertical speed only.** The burst stays over the target instead of falling short of it.
- **For bomblets, choose the landing point and solve for velocity,** so you can show where they will land.
- **When you pull characters, disable their movement and pawn collision,** and restore both on release.
- **Apply `CustomTimeDilation` from a replicated actor on every machine,** every tick.

Related: the Gravity pull was later reworked so caught enemies ease in on a spiral and stretch toward the hole: [black hole suction build log](./2026-12-08-pseudo-black-hole-pull-eased-spiral-body-stretch).
