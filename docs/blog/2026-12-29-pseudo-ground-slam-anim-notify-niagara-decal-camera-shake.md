---
title: "One C++ Anim Notify for Every Boss Ground Slam in UE5: Niagara Dust and Rocks, a Fading Crack Decal, a Distance Camera Shake for Local Players, and Client Montage Copies That Fire the Notify Twice"
description: "How I gave every boss slam in a UE5 multiplayer game the same impact: a single C++ UAnimNotify that traces the weapon socket onto the floor, spawns a Niagara system with dust, bouncing mesh rocks and a shockwave ring, places a fading crack decal, plays a sound and starts a camera shake only on local player controllers, scaled by distance and by the boss's actor scale. No gameplay cue and no network data, because the montage already plays on every machine. Includes the repeat filter for client montage copies that fired the same notify again 0.1 to 3 s later."
date: 2026-12-29
publishAt: 2026-12-29
workedOn: 2026-11-14
track: "Boss ground slam"
category: "Build Logs"
sidebar: "Ground Slam Anim Notify"
image: /blog/pseudo-ground-slam-c.jpg
outline: deep
tags: [UE5, VFX, Niagara, Animation, Camera, Multiplayer, C++]
---

# One C++ Anim Notify for Every Boss Ground Slam in UE5: Niagara Dust and Rocks, a Fading Crack Decal, a Distance Camera Shake for Local Players, and Client Montage Copies That Fire the Notify Twice

When a cosmetic effect belongs to a moment in an attack animation, an anim notify on the montage is often the simplest place for it: the montage already plays on every machine, so the effect needs no RPC and no replicated state. I used one C++ notify for every boss ground slam in PSEUDO, my UE5 action game. It finds the floor under the weapon, spawns dust, rocks and a shockwave, leaves a crack decal, plays a sound and shakes the camera of nearby local players. Two things are worth knowing if you copy the approach: start camera shakes only on local player controllers, because the server has a camera manager for every player, and filter repeats, because a client's copy of a montage can fire the same notify again.

<figure>
  <img src="/blog/pseudo-ground-slam-c.jpg" alt="The boss landing from his leap: a dust cloud, rock chunks thrown into the air and a crack decal on the floor around the impact." loading="lazy">
  <figcaption>The boss landing from his leap: a dust cloud, rock chunks thrown into the air and a crack decal on the floor around the impact.</figcaption>
</figure>

The game has two bosses built from Paragon characters: Rampage, a rock giant, and Sevarog, who swings a hammer (his attack patterns and the leap are in [the boss build log](./2026-12-20-pseudo-boss-leap-slam-launchcharacter-arc-data-driven-patterns-arena-entrance)). Their slams had no impact effect at all, and Rampage's clips carried no effects of any kind.

## What a slam needed

The list was:

- a shared Niagara system: a dust ring, rock chunks thrown up that fall and bounce, small debris and a shockwave ring, with size and dirt colour as parameters
- a crack decal on the floor that fades out
- a camera shake for nearby players, separate from the shake for being hit
- an impact sound
- swing or impact effects on every other boss attack
- everything spawned from montage notifies, on host and client, with no network traffic

## One notify instead of five

All of a slam's parts sit in one C++ notify class, so each slam is one entry on the montage with every setting in one details panel: socket, offset, size, dirt colour, crack radius and timing, sound, shake strength and radii.

I did not use a gameplay cue. Montages started by abilities are already replicated and play on every machine, and a notify fires wherever its montage plays. A cue would add network traffic for something each machine can work out by itself. On a dedicated server the notify returns early.

```mermaid
sequenceDiagram
  participant S as Server boss montage
  participant C as Client boss copy montage
  participant N as GroundSlam notify (each machine)
  S->>N: notify at the slam time
  C->>N: same notify (montage replicated by GAS)
  N->>N: repeat filter, socket -> floor trace
  N->>N: Niagara system (Size, DirtColor), crack decal, sound
  N->>N: camera shake on local controllers by distance
```

[Animation notifies](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) are made for this kind of event (sounds, particles at a point in a clip).

### Where the slam happens

The slam point starts at a socket: the hammer's centre, a hand, a dedicated smash socket, or the root plus an offset. From there a line trace against world-static geometry drops it onto the floor, starting 80 cm above and reaching 600 cm below, scaled by the body size. The effect then sits where the weapon meets the ground on that machine's copy of the boss. If there is no floor, the effect plays at the socket and no decal is placed.

To find the notify times I read the clips' poses back and took the frame where the hammer or hand is lowest, or the hit window. On Sevarog's third swing, for example, the hammer reaches the floor at 0.55 s, 19 cm above the ground.

<figure>
  <img src="/blog/pseudo-ground-slam-01.jpg" alt="A two-handed hammer slam: dust spreads from where the hammer meets the floor in front of the player." loading="lazy">
  <figcaption>A two-handed hammer slam: dust spreads from where the hammer meets the floor in front of the player.</figcaption>
</figure>

### Sizes follow the boss's scale

Enemies in my game can be resized through a scale value in their data ([how the resize works](./2026-12-30-pseudo-enemy-body-scale-replicated-actor-scale-feet-on-floor-attack-reach)); Sevarog runs at 1.5. Slam sizes are authored for a body scale of 1 and multiplied by the owner's actor scale, so his effects, crack and shake radii grow by 1.5 without separate numbers. Three slam kinds cover every attack (all multiplied by the body scale):

| Kind | Effect size | Sound | Shake scale | Crack radius |
|---|---|---|---|---|
| big | 1.3 | heavy | 1.25 | 190 |
| heavy | 1.0 | heavy | 1.0 | 170 |
| light | 0.55 | light | 0.45 | 120 |

Sevarog's leap landing and Rampage's ground smash use the big slam; the two-handed hammer slam uses heavy; Sevarog's third swing, two of Rampage's melee attacks and his rip-and-toss use light. Sevarog's logged sizes came out at 0.83, 1.5 and 1.95.

<figure>
  <img src="/blog/pseudo-ground-slam-02.jpg" alt="A light slam at the end of the third swing: the hammer hits the floor next to the player." loading="lazy">
  <figcaption>A light slam at the end of the third swing: the hammer hits the floor next to the player.</figcaption>
</figure>

## A shake that only local players feel

The shake is its own camera shake class: 0.6 s, 13 Hz, mostly vertical, with a small field-of-view punch. It is separate from the shake for taking a hit, which has its own channel ([the hit shake post](./2026-12-03-pseudo-hit-taken-camera-shake-kick-direction) explains that one), so a slam and a hit can both be felt.

The notify loops over player controllers and starts the shake on each one in range. On a listen server that loop sees every player's controller, and each has a camera manager. Without a check, the host would start shakes on the remote players' camera managers too. So the loop skips any controller that is not local:

```cpp
const float BodyScale = (bScaleWithBody && Owner) ? FMath::Max(0.05f, static_cast<float>(Owner->GetActorScale3D().Z)) : 1.f;
const float FxSize = Size * BodyScale;
FVector Location, Normal;
const bool bOnFloor = FindSlamPoint(MeshComp, BodyScale, Location, Normal);   // socket + offset, traced onto WorldStatic
...
// Camera managers exist for every player on the server: only local players get a shake
if (!PC || !PC->IsLocalController() || !PC->PlayerCameraManager) continue;
const float Alpha = Distance <= Inner ? 1.f : 1.f - (Distance - Inner) / (Outer - Inner);
PC->PlayerCameraManager->StartCameraShake(Shake, ShakeScale * FMath::Pow(Alpha, ShakeFalloff));
```

Each client gets its shake from its own copy of the notify. Strength is full within 500 cm of the player's pawn and falls to 0 at 2200 cm (both times the body scale), with an exponent of 1.5. Distance is measured from the pawn, not the camera, as in the hit shake. The shake runs on a [camera shake pattern](https://dev.epicgames.com/documentation/en-us/unreal-engine/camera-shakes-in-unreal-engine) in real time, so slow motion does not stretch it.

## Building the dust, rocks and shockwave

The Niagara system has four CPU emitters that burst once, and the system lives 3.2 s:

- **Rocks**: 9 mesh particles from six Paragon rock meshes, launched up at 450 to 800 cm/s, bouncing off the floor, coming to rest and shrinking out
- **Debris**: 24 small mesh chips
- **Dust**: 22 sprites in a ring that grow 2.2 times and fade, using an 8 x 8 smoke flipbook from Rampage's own effects
- **Shockwave**: one ring growing from 0.8 to 5.7 m in 0.45 s

The emitters run on the CPU because the rocks and chips collide with the floor, and at those counts the cost is small. Size and dirt colour are user parameters set per notify.

Two Paragon materials did not work and were replaced. The sprite rock materials did not suit Niagara here: one glows, because it is the hot-rock look from an explosion, and another drew square sprites. Mesh particles with Paragon's rock-pile material fixed both. The Paragon shockwave material expects its own ring mesh UVs and fades with depth into the floor, so on a flat ring lying on the floor it was invisible. I made a small additive band material that reuses its noise texture.

Niagara also needs a usage flag on every material it renders. I set and saved those flags on the four materials the system uses, since a cooked game needs them.

<figure>
  <img src="/blog/pseudo-ground-slam-03.jpg" alt="The rock giant's ground smash, the big slam: rock chunks fly up through a dust cloud with the ring spreading on the floor." loading="lazy">
  <figcaption>The rock giant's ground smash, the big slam: rock chunks fly up through a dust cloud with the ring spreading on the floor.</figcaption>
</figure>

### The crack and the sound

The crack is a deferred decal built from Sevarog's radial crack normal map. It holds 4 s, fades over 2 s (`SetFadeOut` driving the material's lifetime opacity), and gets a random roll. Characters in my game do not receive decals, so it only marks the floor.

None of my asset packs had a slam or explosion recording. The Paragon heroes ship voice lines, and the slash and VFX packs have slashes and zaps. I searched every pack on disk. The two slam sounds, heavy and light, are synthesized placeholders: a low boom, a blast, a crack and a gravel rattle. Their attenuation is full volume within 12 m, silent at 60 m, with a low-pass over distance. The sound plays from every slam notify, but I have not judged it by ear yet.

## Client copies that fire the notify again

In the first two-player run the client's copy of the boss fired the same slam notify again 0.1 to 3 s after the first one, at the copy's moved position. The rock giant's rip-and-toss fired three times on the client and once on the server. Those were new montage instances on the client.

I did not trace why that happens in montage replication; it was outside this work. The notify filters it instead: one slam per mesh per play of the montage, where a repeat means the same montage instance, or the same montage again within 0.9 times its length. After the filter there were no repeats. The older Paragon notifies on the same montages (their own sounds and particles) are not filtered, so they may still play twice on clients.

A related effect: on a frozen boss turned by a cheat, the client's slam for the third swing landed about 5 m from the server's, because the client's copy had not turned yet. In a normal fight the rotation replicates continuously. The effect follows what each machine shows; that is the point of spawning it locally.

## Effects on the other attacks

The other attacks got engine notifies with Paragon effect systems on a separate notify track: hit impacts on Sevarog's first two swings, a dust kick at the leap's take-off, cast trails on the hand for his projectile attack, swing trails and hit impacts on Rampage's three melee attacks, and rip effects on both hands for the rip-and-toss.

## What the run showed

I forced every boss attack on a frozen boss in a listen server session with one client, the host 650 cm in front of the boss and the client 1550 cm away:

- 7 slam attacks on 2 machines gave 14 slam log lines, 7 from the server and 7 from the client, all on the floor, with no repeats after the filter (3 extra client fires before it)
- 14 shakes, one per machine per slam: the host at 320 to 680 cm got 1.00 to 1.25 for big and heavy slams and 0.40 to 0.45 for light ones; the client at 1130 to 1770 cm got 0.12 to 0.98
- dust, rocks, crack and ring visible in stills taken 0.2 s after each notify
- the notify sends no RPC and adds no replicated property

Rampage's swing trails did not show clearly in the stills, and I still have to judge them in motion.

The frame time target for the boss fight on the first map was 60 fps at High, and it failed, but not because of the slams. The boss view cost 21.6 to 23.0 ms without any slam, with 8.5 to 8.7 ms of that in translucency. The same view had measured 11.8 ms when the boss was first built, so something added later made it heavy. With a slam every second (alternating the two biggest sizes, crack included) the average was 22.43 ms, and translucency rose by 0.2 to 0.8 ms over the runs without slams. Finding the earlier regression is separate work.

## Using one slam notify in your own project

1. **Put every part of the impact in one C++ notify class** with its settings as properties, and place it on the montage at the frame where the weapon meets the floor.
2. **Skip the gameplay cue** if the montage already plays on every machine; spawn everything locally and return early on a dedicated server.
3. **Trace the socket onto the floor** so the effect sits on the ground on every machine's copy, and skip the decal when there is no floor.
4. **Start camera shakes only on local controllers** (`IsLocalController()`), scaled by distance from the pawn.
5. **Multiply sizes by the owner's actor scale** if your enemies can be resized.
6. **Filter repeats per mesh and montage play.** Log every fire with the machine it ran on in a two-player session; if the client logs more fires than the server, you have the same duplicate notifies.
