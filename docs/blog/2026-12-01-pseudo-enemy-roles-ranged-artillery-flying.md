---
title: "Ranged, Artillery and Flying Enemies in UE5: Backing Away on the Nav Mesh, a Lobbed Shell With SuggestProjectileVelocity_CustomArc, and a Flyer That Uses RequestDirectMove Instead of Navigation"
description: "How I added four enemy roles to a UE5 multiplayer game without changing the shared State Tree: a ranged enemy that backs away on the nav mesh while facing the player, an artillery enemy that lobs shells with SuggestProjectileVelocity_CustomArc and shows a landing ring on every machine, a flying enemy steered by RequestDirectMove every tick, and a line-of-sight check on attacks."
date: 2026-12-01
publishAt: 2026-12-01
workedOn: 2026-11-05
track: "Enemy AI"
category: "Build Logs"
sidebar: "Ranged, Artillery, Flying"
image: /blog/pseudo-enemy-roles-c.jpg
outline: deep
tags: [UE5, AI, State Tree, Navigation, Projectiles, Multiplayer]
---

# Ranged, Artillery and Flying Enemies in UE5: Backing Away on the Nav Mesh, a Lobbed Shell With SuggestProjectileVelocity_CustomArc, and a Flyer That Uses RequestDirectMove Instead of Navigation

Until this build every enemy in PSEUDO walked up to the player and swung. This post covers four new roles: a ranged enemy that keeps its distance, an artillery enemy that lobs shells onto where you stand, a flying enemy, and a heavier melee elite. All four reuse one shared State Tree and one attack ability. The short version: keeping distance is a nav-mesh point picked straight away from the target, with a few fallback angles for walls behind it. The artillery shot is one `SuggestProjectileVelocity_CustomArc` call on the server plus a landing point replicated once. The flyer skips navigation and is steered by setting its velocity every tick. If you are adding ranged or flying enemies to an existing melee AI, the parts below can be copied without this game's code.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-enemy-roles-c.jpg" alt="Ranged enemies back away on the nav mesh, artillery lobs on a server arc, and the flyer steers its own velocity." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-enemy-roles-c-dark.jpg" alt="Ranged enemies back away on the nav mesh, artillery lobs on a server arc, and the flyer steers its own velocity." loading="lazy">
</figure>

The enemy AI rules (the State Tree, how an attack is picked, bosses) are on the [Enemy AI wiki page](/wiki/pseudo/systems/enemy-ai). The base this builds on is in [A UE5 Enemy AI on State Tree and GAS](./2026-11-15-pseudo-enemy-ai-statetree-core).

## Four roles, one tree

The enemies are Paragon assets: a lane ranged minion, a lane siege minion, and two buff monsters (Buff_Blue as the flyer, Buff_Red as the brute).

| Role | What it does |
|---|---|
| Ranged | Keeps its distance by backing away on the nav mesh, fires a telegraphed bolt, needs a clear line to the target |
| Artillery | Keeps a longer distance, lobs a shell onto the target's spot, shows a ring on the ground until it lands, area burst |
| Flying | Flies without the nav mesh: holds its height, circles the target, stops to shoot, needs line of sight |
| Brute elite | Data only: punches, a combo, an unblockable uppercut and a big area smash |

<figure>
  <img src="/blog/pseudo-enemy-roles-01.jpg" alt="The brute elite in front of the player, with the flyer circling high above the arena." loading="lazy">
  <figcaption>The brute elite in front of the player, with the flyer circling high above the arena.</figcaption>
</figure>

Attack tokens, strafing and EQS positions were kept out of this step on purpose. They came next and are in [Attack Tokens in UE5](./2026-12-01-pseudo-attack-tokens-strafe-eqs). Perception was also left out: the new enemies use the simpler radius rule (engage within 1500 to 2400 cm), which the bosses already use and which is well tested.

The constraint I set myself was that the base State Tree is shared by every enemy, and bosses link part of it into their own trees. So none of the four roles adds a state. Each new behavior is a function on the AI controller, called from a task that already exists, and switched on by a field in the enemy's data asset. The brute is the proof of that rule: it needed no code at all, only a data asset with its attack list.

## Backing away while still facing the player

The ranged and artillery enemies get a `KeepDistance` value in their data (500 cm and 700 cm). The shared Select Attack task now calls `KeepDistanceFromTarget()` on the controller before it picks an attack. If the target is closer than `KeepDistance`, the enemy moves to a nav point away from the target and only attacks once it gets there.

Picking the point is the part worth copying. Straight away from the target is the obvious choice, but an enemy with a wall behind it has nowhere to go. So it tries straight away first, then 35 and 70 degrees to either side, and takes the first point that projects onto the nav mesh and actually ends up further from the target:

```cpp
// Straight away from the target first, then up to 70 degrees to either side (a wall behind it)
for (const float Angle : { 0.f, 35.f, -35.f, 70.f, -70.f })
{
	FNavLocation Point;
	const FVector Wanted = From + Away.RotateAngleAxis(Angle, FVector::UpVector) * Step;
	if (!NavSys || !NavSys->ProjectPointToNavigation(Wanted, Point, FVector(50.f, 50.f, 250.f))
		|| FVector::Dist2D(Point.Location, Target->GetActorLocation()) < CurrentDist2D + 100.f)
	{
		continue;
	}
	// Strafe: the pawn keeps facing its focus (the target) while it walks backward
	if (MoveToLocation(Point.Location, 30.f, false, true, false, true) == EPathFollowingRequestResult::RequestSuccessful)
	{
		bBackingAway = true;
		...
```

The last argument of `MoveToLocation` allows strafing, so the pawn keeps its focus on the target and walks backward instead of turning its back. The move stops at `KeepDistance + 150` cm, at the point, or after 3 seconds. If no angle works, the enemy is cornered: it attacks from where it stands and does not try again for 2 seconds, so a cornered enemy does not loop between "back away" and "fail".

In the test I put the target 250 cm from the ranged minion six times. Three seconds later it stood 537 to 655 cm away each time (with `KeepDistance` 500), and it never reported being cornered.

## A telegraphed bolt that reuses an existing tell

The ranged bolt needed a warning the player can read. The game already had a red indicator cue for unblockable attacks, played at the wind-up. I marked the ranged shot as unblockable in its attack entry and released the bolt 0.45 s into the fire clip. No new cue asset, and the answer to it is the same as for any unblockable attack: dodge, or a perfect parry.

## The artillery shell: one arc on the server, one landing point for everyone

The siege minion's shell is the most interesting of the four. The attack entry got three fields: `bLobbed`, `LobArc` (0.6) and `LobImpactRadius` (250 cm). At the release, the server computes an arc onto the ground where the target stands right now, with no lead:

```cpp
// GA: an arc onto the ground where the target stands now (no lead), under the world's gravity
Landing = Target->GetActorLocation() - FVector(0.f, 0.f, Target->GetSimpleCollisionHalfHeight());
UGameplayStatics::SuggestProjectileVelocity_CustomArc(Character, LobVelocity, Start, Landing, 0.f, Attack.LobArc);
Projectile->InitLob(LobVelocity, Landing, Attack.LobImpactRadius);

// Projectile (server): landing = burst, everyone in the radius once through the attack's hit path
Ability->HandleProjectileBurst(AttackTag, Center, LobImpactRadius);
MulticastBurst(Center);
```

[`SuggestProjectileVelocity_CustomArc`](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UGameplayStatics/SuggestProjectileVelocity_Custom-) takes an arc parameter between 0 and 1 instead of a speed, so you choose the shape of the lob and it gives you the launch velocity. The shell then flies under gravity and bursts on contact with the ground or a pawn. The burst judges every player inside the radius once, through the same defense chain as a melee swing, so dodging it works the same way.

Because the shell lands where the target stood at the release, a player who moves away is not hit, and the ring shows where to move away from.

### A landing ring that lives exactly as long as the shell

The ground warning is two decals on the projectile itself, an outline and a disc that fills over the flight time. They use an absolute transform, so they sit at the landing point and do not travel with the shell. The landing point is replicated with the projectile, so every machine places the ring from the same value, with no extra replicated cue to spawn or clean up. When the shell is destroyed, the ring goes with it. On the client I sampled the disc growing from 4 to 66 cm in radius during a flight.

One trap: the decal materials were set on the shell's Blueprint defaults from an editor Python script, and the ring did not show until the editor was restarted. Class default values set from Python were not picked up in the same editor session.

## A flyer steered by its velocity, not by a path

There is no nav mesh in the air, so the flying enemy cannot use `MoveTo` and path following. I had already built a pet drone that flies by steering its velocity directly, and that worked, so the flyer uses the same idea. Its data says `Locomotion = Flying` and holds the flight numbers: hover height 400 cm above the ground below, orbit radius 800 cm, orbit speed 250, max speed 600, acceleration 1500.

Every tick the controller works out where the flyer should be and hands the movement component a direct move:

```cpp
// Where to be: on a circle around the target, moving along it; hover in place while attacking, frozen or without a target
OrbitAngle = FMath::UnwindRadians(OrbitAngle + OrbitDirection * Flight.OrbitSpeed / Radius * DeltaSeconds);
Goal = Center + FVector(FMath::Cos(OrbitAngle), FMath::Sin(OrbitAngle), 0.f) * Radius;
// Something in the way ahead: climb over it (fades out once the way is clear)
bBlocked = World->SweepSingleByObjectType(Block, Location, Ahead, FQuat::Identity, Level, Capsule->GetCollisionShape(), Params) && !Block.bStartPenetrating;
FlightClimb = FMath::Clamp(FlightClimb + (bBlocked ? PseudoAI::FlightClimbSpeed : -PseudoAI::FlightClimbSpeed * 0.5f) * DeltaSeconds, 0.f, PseudoAI::FlightMaxClimb);
// Steer the velocity (flying movement only turns it through friction) and hand it over as a direct move
const float GoalZ = GroundZ + Flight.HoverHeight + FlightClimb;
FVector Wanted = Horizontal.GetSafeNormal() * FMath::Min(Flight.MaxFlySpeed, GoalDistance * 2.f);
Wanted.Z = FMath::Clamp((GoalZ - Location.Z) * 2.f, -Flight.MaxFlySpeed * 0.6f, Flight.MaxFlySpeed * 0.6f);
Movement->RequestDirectMove(FMath::VInterpConstantTo(Movement->Velocity, Wanted, DeltaSeconds, Flight.Acceleration), false);
```

The rules on top of that are small:

- It circles the target, and hovers in place while it attacks, reacts to a hit or is frozen.
- A capsule sweep 250 cm ahead detects level geometry. While it is blocked, the flyer climbs; once the way is clear the climb fades out.
- If it moved less than 40 cm in 1.5 s, it counts as stalled: it flips its circling direction and drops the climb.
- Knocked out of the air by a hit, it flies again after the reaction.
- Its "approach" has no path at all: the circle brings it into range.

The flyer has no EQS either. In a 60-second test, half in the open and half in a corner where its circle crossed two walls, its height over the floor stayed between 398 and 586 cm (the high end is climbing over walls), its circle radius had a median of 795 cm, it never moved less than 304 cm in any 3-second window, and it never logged a stall.

## Line of sight as an attack flag

A ranged enemy that fires into a wall looks broken. I added `bRequiresLineOfSight` to the attack entry. When it is set, "in range" also needs a clear line on the WorldStatic channel from the enemy's projectile socket to the target, which is the channel the projectile collides with. Without a clear line, a ground enemy walks closer (its acceptance radius becomes the distance minus 300 cm) and a flyer keeps circling. The flag is on for the ranged and flying enemies and off for artillery, which lobs over cover by design.

## Spawning test enemies on a client

To test the roles without placing them in a level, I added a cheat that spawns an enemy with a given data asset in front of the player. That exposed a replication gap: the enemy's data asset decides its mesh and animation Blueprint, and it was not replicated. An enemy spawned at runtime did not look right on clients. The fix was to replicate the data asset once, with `COND_InitialOnly`, and re-apply the body in its `OnRep`. Initial-only is enough because the data never changes after spawn.

## What the tests showed

All tests ran in PIE with a listen server and one client, against a host target and a client target.

| Check | Result |
|---|---|
| Each role fights a host and a client target | All four damaged both; the client's view of HP matched the server's |
| Hits go through the server | Every hit is a server log line (62 on the host, 34 on the client, 6 shell bursts) |
| Animations and movement replicate | Every attack montage plays on the client, server / client position gap 0 to 19 cm, the flyer is in flying mode on the client, the ring shows on the client |
| Existing melee minion and boss | No regression |

Still open, all visual or tuning: the bolt and shell meshes are placeholders, the burst has no effect assigned, the two release times are estimates, the two buffs have no Physics Asset (the death clip holds instead of a ragdoll), and the ranged minion has no backward jog clip, so its feet may slide while it backs away. Flyers also ignore slows on the walk speed attribute, because their speed comes from the flight data.

## Adding these roles to your own melee AI

- **Keep distance:** before choosing an attack, if the target is too close, project a point straight away onto the nav mesh, then try angled fallbacks. Reject points that do not increase the distance. Move with strafing on so the pawn faces the target. Give up after a few seconds and attack from where you are, with a short cooldown on retrying.
- **Lobbed shots:** compute the arc on the server with `SuggestProjectileVelocity_CustomArc`, fix the landing point at the release, and replicate it. Put the ground warning on the projectile so it cannot outlive it. Resolve the burst on the server with the same hit path as your other attacks.
- **Flyers:** if you already have a ground AI, a flyer does not need a 3D navigation system to be usable. Steer the velocity toward a goal on a circle, sweep ahead and climb, and detect stalls by distance moved over time.
- **Line of sight:** make it an attack property, tested on the same channel the projectile collides with, so "in range" and "can hit" mean the same thing.
- **Runtime spawns:** if a data asset decides how an enemy looks, replicate it (initial-only is enough) or clients will see the default body.

Related: [the enemy projectile VFX build log](./2026-12-16-pseudo-enemy-projectile-vfx-local-spawn-unreliable-multicast-impact) gives these shots their muzzle flashes, trails and impacts.
