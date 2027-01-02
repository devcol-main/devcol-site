---
title: "A Sniper Aim Line That Tells the Truth Under Lag in UE5: Locking the Shot When the AI Stops Turning, Replicating the Lock Point, a Stretched-Cylinder GameplayCue Cut at Cover, and Impact Effects at the Swept Touch Point"
description: "How I built a telegraphed sniper shot for UE5 enemies: an aim line drawn on every machine by a replicated GameplayCue, locked at the moment the AI controller stops turning the body (TurnUntil), with the lock point replicated on the enemy so a lagging client's red line shows exactly where the shot goes; the line as a stretched engine cylinder cut at the first WorldStatic hit; the projectile fired at the locked point; a bOnlyWhenInRange flag so a close-defense attack is never walked toward; and why a 12000 cm/s UProjectileMovementComponent needed no extra sweep code, only SweepResult.Location for the impact."
date: 2027-01-03
publishAt: 2027-01-03
workedOn: 2026-11-18
track: "Enemy aim line"
category: "Build Logs"
sidebar: "Sniper Aim Line"
image: /blog/pseudo-aim-line-c.jpg
outline: deep
tags: [UE5, GAS, AI, Networking, Projectiles, VFX, C++]
---

# A Sniper Aim Line That Tells the Truth Under Lag in UE5: Locking the Shot When the AI Stops Turning, Replicating the Lock Point, a Stretched-Cylinder GameplayCue Cut at Cover, and Impact Effects at the Swept Touch Point

A telegraphed sniper shot is fair only if the line on the player's screen matches where the bullet will go. In a networked UE5 game that means one thing more than it seems: replicate the point the shot is locked on, and don't let each machine freeze its own line from its own copy of the target. This post shows how I built an aim line for any enemy projectile in PSEUDO, my UE5 action game with listen-server multiplayer, using the first enemy that needed it: Wraith, a long-range sniper. The line follows the player, freezes red at a set moment, and the shot flies at the frozen point, so a dash across the line or cover in front of it beats the shot.

<figure>
  <img src="/blog/pseudo-aim-line-c.jpg" alt="The Wraith's aim line locked: red and thicker, running from the rifle to the player, with the orange Special attack hint streak above it." loading="lazy">
  <figcaption>The line after the lock: red, twice as thick, and no longer following. The orange streak is the separate Special attack hint.</figcaption>
</figure>

## The lock is the moment the enemy stops turning

PSEUDO's enemy attacks already had a field called `TurnUntil`: a montage time after which the AI controller stops rotating the body toward its target. It exists so that a swing wound up toward you can still be sidestepped. For a sniper shot, "stop turning" and "lock the aim" are the same moment, so I reused it instead of adding a second timer.

The AI controller watches the montage position every tick in `UpdateControlRotation` to apply `TurnUntil`. That is where the lock happens: the first tick the facing freezes, the controller stores the target's current location on the enemy.

```cpp
// APseudoAIController::UpdateControlRotation (server): the moment the body stops following is the lock
if (bAttackAimLockPending)
{
	bAttackAimLockPending = false;
	AimingEnemy->SetAimLock(AimTarget->GetActorLocation());   // replicated, ForceNetUpdate
}
```

Because it reads the montage position instead of running a timer, the lock follows world time dilation and phase play-rate changes for free.

When the projectile-release notify fires later, the attack ability aims at that stored point, not at where the target stands now:

```cpp
// UPseudoGameplayAbility_EnemyAttack::SpawnProjectile: at the locked point, not at the target now
const bool bLocked = Attack.bAimLine && AimingEnemy && AimingEnemy->GetAimLock(LockedPoint);
if (bLocked)
{
	Direction = (LockedPoint - Start).GetSafeNormal();
}
```

## Why the lock point is replicated

The first design replicated nothing new: each machine would draw the line and freeze it when its own copy of the montage reached the lock time. Under lag the player can see the error: the client freezes the line where its copy of the target stands, and that copy can be up to two times the latency times the player's speed away from where the server locked. At 100 ms round trip and 500 cm/s that is about 50 cm. The red line would point at one place and the bullet would go to another.

So `SetAimLock` writes a replicated vector and a bool on the enemy and calls `ForceNetUpdate`. The client's line still freezes on its own the moment its montage passes the lock time, so there is never a frame where a client line keeps following after the lock. When the server's point arrives, the line snaps to it. On the client the snap measured 0.12 to 0.36 degrees.

## Drawing the line as a GameplayCue

The line is a GameplayCue, added when the attack starts and removed when it ends, the same path the game already uses for area-attack rings. Cues replicate to every machine without a new RPC. The cue gets everything it needs from the standard parameters: the enemy as instigator, the target as effect causer, the montage as source object, and the lock time as raw magnitude. The muzzle socket and line width are read from the enemy data through the montage.

The pack's own sniper targeting effect couldn't be stretched between two points, so the line is the engine's basic cylinder mesh (`/Engine/BasicShapes/Cylinder`), scaled along its length every frame, with an unlit translucent material that has a colour and an emissive strength. While tracking it is thin and orange; after the lock it is red and twice as thick.

The line is cut at the first **WorldStatic** hit between the muzzle and the target. The projectile is blocked by WorldStatic only, so the line ends exactly where the shot would stop. If the player steps behind a wall, the line visibly breaks on it.

<figure>
  <img src="/blog/pseudo-aim-line-01.jpg" alt="The aim line while tracking: a thin orange line from the distant Wraith to the player's feet." loading="lazy">
  <figcaption>Before the lock the line is thin and orange and follows the player.</figcaption>
</figure>

I also tried the pack's stabilizer effect at the muzzle. It added nothing readable, so the muzzle effect slot stays empty.

## The projectile needed less work than I expected

The sniper round flies at 12000 cm/s, and I expected tunnelling, but there was none. `UProjectileMovementComponent` moves the collision sphere with a sweep, and overlaps found during the sweep still fire `OnOverlap` (with `bFromSweep` set). At 2000 and 3800 cm it hit a standing player 5 times out of 5, and a block placed in front stopped it 4 times out of 4; the overlap that comes after the blocking hit is dropped.

What was wrong was where the impact showed. The hit cue and impact effect used the projectile's own location, and at that speed the impact could show up to 2 m behind the body. Switching them to the swept touch point, `SweepResult.Location`, put the effect on the body. That change applies to every projectile in the game.

## The rest of the sniper

Wraith has three attacks:

| Attack | Range (cm) | Timing | Notes |
|---|---|---|---|
| Scoped shot | 1200-4000, needs line of sight | line follows 1.2 s, locked 0.4 s, shot at 1.6 s | aim line, x3.0 damage, knockback |
| Quick shot | 300-1500, needs line of sight | release at 0.37 s | about 0.4 s of wind-up as its telegraph |
| Cannon blast | 0-400 | hit at 0.79 s | area blast, only when the player is already close |

Wraith keeps 1000 cm from the player and walks to a firing spot when it has no clear line.

The cannon blast exposed a selection rule. In PSEUDO an attack's range is not a selection filter: the AI picks an attack, then walks into range. In the first runs Wraith walked 700 cm back toward the player to use its close-defense blast, which is the opposite of a sniper. I added `bOnlyWhenInRange` to the attack data: such an attack is a candidate only while the target is already inside its maximum range. Now Wraith backs away first, and the blast is its answer when it is cornered.

## What the tests showed

- The line appeared on host and client at the start of all 6 client-side attacks. It followed a player walking sideways (6.4 degrees), locked at 1.20 to 1.22 s, turned less than 0.2 degrees after the lock on the server, and was gone at the shot.
- Standing still: 5 of 5 hits. A side dash 0.1 s after the lock: 2 of 2 misses, the shot 417 to 447 cm off the player. Cover moved in before the lock and after the lock: 2 of 2 stopped each time, 0 damage. A walking player: the shot flew at the locked point, 75 cm beside him.
- With a wall moved between them (once, then every 8 s, then every 4 s): 25 shot starts, none with a blocked line, and more than 16 walks to a firing spot.
- With the player placed at 300 cm every 6 s for 30 s: Wraith backed away to 1220 to 1360 cm every time, and never stood still longer than 0.8 s.
- A held guard didn't stop the scoped shot (full damage, knockback). A perfect parry timed about 0.06 s before the shot arrived stopped it 3 times out of 3.

Not tested yet: a moving client during the wind-up under real lag, and the line at high settings on a dark map.

## Building an aim line in your own game

- **Lock on the same moment the AI stops rotating.** If your attacks have a "track until" time, the lock belongs there. Reading the montage position makes it respect time dilation.
- **Replicate the locked point**, one vector and a bool on the shooter, and call `ForceNetUpdate`. Let clients freeze locally on time and snap when the point arrives.
- **Use a replicated GameplayCue** for the line, and pass the target and the lock time through the standard cue parameters.
- **Trace the line against the same channel that blocks the projectile** and cut it there, so cover reads correctly.
- **For fast projectiles, check the impact location** before adding sweep code. `UProjectileMovementComponent` already sweeps; `SweepResult.Location` is the point you want for effects.
- **Give close-range answers a filter**, or a ranged enemy will walk toward you to use them.

Wraith fills the sniper slot in the [enemy roster](/wiki/pseudo/systems/enemy-ai). How enemy projectiles show their effects on every machine is in [the enemy projectile VFX build log](./2026-12-16-pseudo-enemy-projectile-vfx-local-spawn-unreliable-multicast-impact), and the ranged enemies it builds on are in [the enemy roles build log](./2026-12-01-pseudo-enemy-roles-ranged-artillery-flying). The perfect parry that stops the shot is described in [the parry and dodge build log](./2026-11-17-pseudo-server-judged-parry-dodge).
