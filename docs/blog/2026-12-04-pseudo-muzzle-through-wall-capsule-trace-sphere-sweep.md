---
title: "Shots That Pass Through Walls When the Gun Pokes Through Them in UE5: a Capsule-to-Muzzle Line Trace for Bullets and a Sphere Sweep Start for Projectiles"
description: "In a third-person UE5 shooter, a character pressed against a wall holds the gun on the far side, so a shot traced from the muzzle socket starts behind the wall. How I check the line from a safe point on the capsule axis to the muzzle, what the server checks with the reported muzzle, and why grenades and enemy projectiles needed a sphere sweep with their own radius instead of a fixed margin."
date: 2026-12-04
publishAt: 2026-12-04
workedOn: 2026-11-06
track: "Combat"
category: "Build Logs"
sidebar: "Muzzle Through a Wall"
image: /blog/pseudo-muzzle-wall-c.jpg
outline: deep
tags: [UE5, Combat, Projectiles, Collision, GAS, Multiplayer]
---

# Shots That Pass Through Walls When the Gun Pokes Through Them in UE5: a Capsule-to-Muzzle Line Trace for Bullets and a Sphere Sweep Start for Projectiles

In PSEUDO, shots are traced from the gun's muzzle socket. That looks right in the open, but a character pressed against a wall or standing at a corner holds the hand on the far side of it. The trace then starts behind the wall: an enemy around the corner gets hit, and a thin wall shot at point blank is passed. A game that traces from a socket on the weapon likely has the same hole. The fix that worked for me is one rule shared by every shooter: trace a line from a safe point inside the character's capsule to the muzzle, and if world geometry is in the way, the muzzle is behind a wall. For things with a size (grenades, enemy projectiles) a line is not enough. They need a sphere sweep with their own radius to find a start where they fit, and my first version, which used a fixed margin, made them burst at the shooter's hand.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-muzzle-wall-c.jpg" alt="Pressed against a wall, the muzzle sits behind it; a trace from the capsule axis to the muzzle catches that." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-muzzle-wall-c-dark.jpg" alt="Pressed against a wall, the muzzle sits behind it; a trace from the capsule axis to the muzzle catches that." loading="lazy">
</figure>

How the server already checks a shot (cadence, range, aim, and the eye-to-impact wall check) is in [Server-Validated Hitscan in UE5 GAS](./2026-11-19-pseudo-hitscan-pistols-server-validated). This post adds the muzzle to that pipeline.

## A safe point on the capsule axis

The question to answer is "is there a wall between the character's body and its muzzle?" The body side of that line has to be a point that is never inside or behind a wall itself. I use a point on the capsule's axis at the muzzle's height, clamped between the centers of the two hemispheres:

```cpp
const FVector Center = Capsule->GetComponentLocation();
const float AxisReach = Capsule->GetScaledCapsuleHalfHeight_WithoutHemisphere();
const FVector SafePoint(Center.X, Center.Y, FMath::Clamp(Muzzle.Z, Center.Z - AxisReach, Center.Z + AxisReach));

FHitResult Hit;
const FCollisionQueryParams Params(SCENE_QUERY_STAT(PseudoMuzzleBlock), false, Shooter);
if (!World->LineTraceSingleByObjectType(Hit, SafePoint, Muzzle, FCollisionObjectQueryParams(ECC_WorldStatic), Params) || Hit.bStartPenetrating)
{
    return false;
}
OutBlock = Hit;
```

Every point on that segment of the axis is at least one capsule radius away from anything the capsule collides with. So the trace does not report a false block from the floor, the ceiling, or the wall the character is leaning on. Only geometry between the body and the hand counts.

Two more choices are in that snippet:

- **World static only.** The shot's own trace already lets movable objects through rather than treating them as cover, so the muzzle check does the same.
- **A start inside geometry means "not blocked".** If something pushed the capsule into geometry (a warp, for example), `bStartPenetrating` is true. I treat that as no information, so a stuck character can still fire, and the shot's normal rules still apply.

The function is `FindMuzzleBlock` in a static helper library, and everything that fires uses it: the player's bullets, the aim preview, the shot's visual cue, the pet drone and enemy projectiles. If each of these had its own check, they would disagree about whether a shot is blocked.

## What a blocked shot does

On the client, a blocked bullet ends on the wall with no hits. The round is still paid, because the player did fire, and the impact shows on the wall. The shot's cue (flash, trail, decal) runs the same rule on each machine and moves the effect's start 15 cm in front of the wall, so nothing draws on the far side. The existing cue code did not change, because the direction from the new start still points into the wall.

## What the server checks

The server cannot use its own copy of the muzzle socket. The socket position depends on the animation pose, and the server's pose is not the client's. In my logs the two machines placed the same shot's muzzle about 10 cm apart at a thin wall and about 24 cm apart at a corner. A server that traced from its own socket would reject honest shots fired next to walls.

So the client reports its muzzle (`Hit.TraceStart`), and the server checks it in three steps:

```cpp
const FVector Muzzle = Hit.TraceStart;
const float MuzzleDistance = FVector::Dist(Muzzle, Shooter->GetActorLocation());
if (MuzzleDistance > PseudoShot::MaxMuzzleToShooter) { /* "muzzle N cm from the shooter" */ }
FHitResult MuzzleBlock;
if (FindMuzzleBlock(Shooter, Muzzle, MuzzleBlock)) { /* "muzzle through a wall (actor)" */ }
if (World->LineTraceTestByObjectType(Muzzle, Hit.ImpactPoint, FCollisionObjectQueryParams(ECC_WorldStatic), Params)) { /* "wall between the muzzle and the impact" */ }
```

The reported muzzle must be within 300 cm of the server's shooter, the line from the server's capsule axis to it must be clear, and the line from it to the impact must be clear. A cheating client gains nothing from a false muzzle, because both legs have to be free of walls on the server's geometry. The existing check from the eye to the impact stays too.

```mermaid
flowchart TD
  F[Fire: muzzle socket] --> B{Capsule axis -> muzzle clear?}
  B -- blocked, bullet --> W[End on the wall, 0 hits]
  B -- free --> T[Trace muzzle -> aim point]
  W --> S[Server]
  T --> S
  S --> E[Eye -> impact clear]
  E --> R[Reported muzzle within 300 cm]
  R --> A[Server capsule -> muzzle clear]
  A --> C[Muzzle -> impact clear]
  C --> D[Apply damage]
```

I tested this on a listen server with a client, using temporary walls (10 cm and 100 cm thick, plus a wall end for the corner case) and a frozen training dummy behind them:

| Case | Host | Client |
|---|---|---|
| Corner, muzzle past the wall | 0 hits, impact on the wall | 0 hits, impact on the wall |
| Point blank at a 10 cm and a 100 cm wall | 0 hits through | 0 hits through |
| Open field at about 5 m and 1.5 m, Basic, Shotgun, Laser and HMG ammo | hits unchanged, 0 rejections | hits unchanged, 0 rejections |
| A debug command that makes the client report hits anyway | n/a | rejected as `behind a wall`, or `muzzle through a wall` with a slab that clears the eye line |

The two other server reasons (`wall between the muzzle and the impact`, `muzzle N cm from the shooter`) did not come up in any test.

## A fixed margin is wrong for a sphere

My first version treated grenades and enemy projectiles like bullets: when the start was blocked, move it a fixed distance in front of the wall. Then I tested every projectile against walls, and two problems showed up.

The enemy bolts and siege shells have a 35 cm collision sphere, and the margin was 20 cm. The sphere spawned inside the wall and stopped in its first frame, even when fired parallel to the wall or away from it. A ranged enemy pressed against a wall on its right, with its target straight ahead, fired 15 shots and all 15 stopped at the spawn. Without the wall, 17 of 17 hit.

Grenades have a 12 cm radius, and the margin was the radius plus 1 cm. But it was measured along the line from the capsule axis to the socket. At an angle to the wall that left the grenade's center 4.6 to 8.0 cm from the wall, closer than its radius, so it burst at the hand even when thrown along the wall. This also happened when the socket was not past the wall at all, so the point check could never catch it.

A line trace cannot tell where a sphere fits. So spheres now get their start from a sweep with their own radius, from the capsule axis to the socket:

```cpp
const FVector SafePoint = PseudoShot::GetCapsuleSafePoint(*Capsule, Muzzle);
if (!World->SweepSingleByObjectType(Hit, SafePoint, Muzzle, FQuat::Identity, FCollisionObjectQueryParams(ECC_WorldStatic), FCollisionShape::MakeSphere(Radius), Params))
{
	return Muzzle;
}
if (Hit.bStartPenetrating)
{
	FHitResult LineBlock;
	return FindMuzzleBlock(Shooter, Muzzle, LineBlock) ? SafePoint : Muzzle;
}
constexpr float ContactGap = 2.f;
const FVector ToContact = Hit.Location - SafePoint;
return SafePoint + ToContact.GetSafeNormal() * FMath::Max(ToContact.Size() - ContactGap, 0.f) + Hit.Normal * ContactGap;
```

Three details came from testing:

- **Back off along the sweep and along the surface normal.** Backing off 2 cm along the sweep alone left 0.15 cm on a glancing hit, and 2 of 3 siege shells still stopped at the start. Adding 2 cm along the hit normal fixed it.
- **No room even at the axis.** If the sphere already overlaps something at the axis, the function returns the axis when the line to the muzzle is blocked, and the muzzle otherwise. Always returning the muzzle let a grenade start behind a plate and hit a target through it. This case only happens with geometry inside the capsule.
- **The radius comes from data.** Grenades read it from their data asset, and enemy projectiles from the collision sphere on their class default object. A Blueprint had changed it: the real value is 35 while the C++ default is 30.

Bullets and the drone keep the line rule, because they have no size.

## Results after the sweep

| Case | Before | After |
|---|---|---|
| Ranged enemy, wall at its side, target ahead | 15 of 15 stopped at the spawn | 35 shots, 35 hits |
| Siege enemy, wall at its side | not run | 20 shells, 20 hits |
| Grenade thrown along a wall | burst at the hand | 16 cm from the wall one tick later, lands about 3000 cm away |
| Siege enemy facing a wall | burst 18-19 cm before the wall | stopped 35.9 cm from the face (radius 35), 0 targets hit |
| Grenade against a plate inside the capsule | start 4.6-8.0 cm before the plate | starts at the axis, bursts there, 0 targets hit |
| Open field | | grenade starts within 2 cm of before, enemy hit rates unchanged |

## Limits I left in

- **Peeking with the gun.** If the eye is behind a corner and the gun is past it, the client predicts a hit and the server rejects it as `behind a wall`. I kept the eye check on purpose.
- **Lag at corners.** The server's capsule trails a moving client, so a shot right after rounding a corner can be rejected. The eye check already had this.
- **Untested.** Corners for projectiles, the grenade preview with the hand through a wall, and grenade self-damage when one bursts at the hand.
- **Look.** The gun is not lowered or pulled in when it is blocked.

## Checking your own game for this

To see if you have the problem, stand pressed against a thin wall with an enemy or dummy right behind it and fire at point blank. Then stand at a wall's end with the gun past the corner and fire at something around it. If either hits, your trace starts behind the wall.

The fix, independent of my code:

1. Pick a body point that is never in a wall: the capsule axis at the muzzle height, clamped to the cylinder part of the capsule.
2. Line trace from that point to the muzzle against static world geometry. A hit means the muzzle is behind a wall. Ignore a start-penetrating result.
3. Use the same function for the shot, the aim preview, the visual effect and AI shooters.
4. On the server, take the muzzle the client reports, check that it is near the shooter, and check both legs on the server's geometry: body to muzzle and muzzle to impact.
5. For anything with a collision radius, sweep a sphere of that radius from the body point to the socket and start just short of the contact, pushed off the surface along its normal. Read the radius from the asset that actually spawns.
6. Test a projectile fired along a wall, not only into it. That is the case a fixed margin gets wrong.
