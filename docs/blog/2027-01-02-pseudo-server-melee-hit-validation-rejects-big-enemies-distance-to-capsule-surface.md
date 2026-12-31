---
title: "UE5 Server-Side Melee Hit Validation Rejects Hits on Big Enemies: Measure the Impact Point to the Capsule Surface, Not the Actor Location"
description: "Why a server check that compares a client-reported melee impact with the target's actor location rejects legitimate hits on large or scaled-up enemies in UE5 (a leg hit on a 1.5x boss was 218-232 cm from a centre 243 cm above the floor), and the fix: distance from the impact to the capsule surface, computed from the server's own UCapsuleComponent with FMath::PointDistToSegment minus the radius. Why not the Physics Asset body or the bounds box, what the change does to the accept region, and the test results including the one legitimate hit still refused by 1 cm."
date: 2027-01-02
publishAt: 2027-01-02
workedOn: 2026-11-18
track: "Melee hit validation"
category: "Build Logs"
sidebar: "Impact to Capsule Surface"
image: /blog/pseudo-capsule-surface-c.jpg
outline: deep
tags: [UE5, GAS, Networking, Melee, Anti-Cheat, C++]
---

# UE5 Server-Side Melee Hit Validation Rejects Hits on Big Enemies: Measure the Impact Point to the Capsule Surface, Not the Actor Location

If your server validates melee hits that a client reports, and one of its checks is "the impact point must be within N cm of the target", measure that distance to the target's collision capsule, not to its actor location. On a normal-sized enemy the two are close enough that nobody notices. On a big or scaled-up enemy the actor location is metres away from the parts a sword actually touches, and the server throws away real hits. This post shows the failure on a 1.5x boss, the fix in a few lines of C++, and why I chose the capsule over the Physics Asset and the bounds box. The example is PSEUDO, my UE5 action game with listen-server multiplayer.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-capsule-surface-c.jpg" alt="A leg hit on a big boss was measured from a centre 243 cm above the floor and refused; measuring to the capsule surface accepts it." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-capsule-surface-c-dark.jpg" alt="A leg hit on a big boss was measured from a centre 243 cm above the floor and refused; measuring to the capsule surface accepts it." loading="lazy">
</figure>

## How the hit gets to the server

In PSEUDO the client finds melee hits itself: a sweep against the target's capsule first, then against its Physics Asset bodies for the exact point. It sends the hits to the server as target data from the melee combo ability, and the server runs a list of checks before it applies damage. How that pipeline was built is in [the melee hit detection build log](./2026-11-14-pseudo-melee-hit-detection-build).

Two of the checks bound the hit from the attacker's side: the target must be within 350 cm of where the server has the attacker, and inside a 120 degree cone in front of it. The eighth check bounds it from the target's side: the reported impact point must be within `MaxImpactToTargetDistance` (150 cm) of the target. Without it, a client could report a hit on one enemy with an impact point somewhere else entirely.

## A sword hit at leg height, 230 cm from the target

The boss Sevarog plays at 1.5x scale (how that scale is replicated is in [the post on enemy body scale](./2026-12-30-pseudo-enemy-body-scale-replicated-actor-scale-feet-on-floor-attack-reach)). On it, the server refused most player hits with "impact not on the target". The check measured from the actor's location, which for a character is the centre of its capsule. On this boss that point is about 243 cm above the floor. A sword reaches its legs, and a hit at leg height was 218-232 cm away from that centre: well over 150, so refused.

The obvious fix, raising the limit, would make the check weaker everywhere. I kept 150 cm as the slack and moved the reference instead: from one point at the centre to the surface of the body.

## Distance to the capsule surface

A capsule is a line segment with a radius. The distance from a point to its surface is the distance to that segment minus the radius, clamped at 0 for points inside:

```cpp
float DistanceToCapsuleSurface(const UCapsuleComponent& Capsule, const FVector& Point)
{
	const float Radius = Capsule.GetScaledCapsuleRadius();
	const float HalfSegment = FMath::Max(Capsule.GetScaledCapsuleHalfHeight() - Radius, 0.f);
	const FVector Center = Capsule.GetComponentLocation();
	const FVector Up = Capsule.GetUpVector();
	return FMath::Max(FMath::PointDistToSegment(Point, Center - Up * HalfSegment, Center + Up * HalfSegment) - Radius, 0.f);
}
```

The scaled radius and half height follow the actor's scale, so the same rule works for a 1.0x, 1.5x or 2.0x body. The segment runs along the capsule's up vector, so a tilted capsule is handled too.

Only check 8 changed, and it now depends on the kind of target:

| Target | Distance used |
|---|---|
| A character (players are excluded earlier, so in practice enemies) | Impact to the capsule surface, from the server's own capsule |
| Anything else (world hit targets, a non-character actor with an ability system) | Impact to `GetComponentsBoundingBox(false)`, the formula world targets already used |

The hit is still refused when that distance is over 150 cm.

## Why not the Physics Asset, the bounds, or a bigger sphere

I looked at three other ways to describe "the body":

- **The Physics Asset body of the hit bone.** The most precise, but it needs a fresh pose on the server, and pose updates can be skipped there when the mesh is not rendered. The bone name also comes from the client, which is the side the check is meant to distrust.
- **The mesh or actor bounds box,** as the ranged shot check does. On the 1.5x boss the axis-aligned box is several metres wide because of the hammer and the cloth, so a fake impact 3 m from the body could pass.
- **`max(150, half height + radius)` measured from the centre.** On the boss that is a 355 cm sphere. It is just a range increase, and I did not want one.

The capsule is server-side geometry only: the check does not read `Hit.Component` or `Hit.BoneName`. Breakable parts and weak points are bones of the same mesh and are resolved later by their own component, so they are unaffected.

## What the change does to the accept region

Before, the accepted impacts formed a 150 cm sphere around the centre. Now they form the capsule inflated by 150 cm. That region is larger: sideways by the capsule radius (about 35-45 cm on normal enemies) and vertically by the half segment. Two things follow:

- **No new rejections.** The old 150 cm sphere at the centre lies inside the inflated capsule, so every hit accepted before is still accepted, on the dummy and the minions too.
- **Still bounded.** A fake impact 3 m from the body is refused at any body size, and the 350 cm distance check and the 120 degree cone still bound everything from the attacker's side.

## Making the refusals readable

The rejection warning now carries the numbers, so a refusal can be judged from the log alone:

```text
impact not on the target (248 cm past its capsule > 150 cm; center 392 cm, capsule r 112 / hh 243)
```

The start of the message is unchanged, so old log searches still find it. Accepted hits log attacker distance, angle and distance past the surface at Verbose level.

To test the rejection path on purpose there is a cheat that sends a fake hit report. Its new mode picks the nearest enemy and puts the impact 50 cm in front of the attacker, which passes the distance and the cone checks and reaches the surface check.

## Test results

Listen server with one client, on a combat test map:

- **Boss at 1.5x, from the client,** front, left, right and back, two light chains and one heavy chain each: 0 "impact not on the target" rejections, 36-40 hits per side. The largest accepted distance past the surface was 135 cm. One hit was refused by the older cone check (159 > 120 degrees), which this change does not touch.
- **Boss at 1.5x, from the host:** front, left and back clean. On the right side one legitimate light attack was refused at **151 cm past the capsule**, 1 cm over the limit, plus one cone rejection (122 > 120).
- **Boss at 1.0x and 2.0x, from the front:** 0 rejections, 40 hits each.
- **Dummy and melee minion, client and host:** 0 rejections.
- **Fake report 400 cm from the boss's surface:** refused, "248 cm past its capsule", boss health unchanged. **Fake report on the dummy from 350 cm:** refused, "162 cm past its capsule". **Fake report on the farthest enemy:** refused as "too far (11910 > 350 cm)".
- **The boss's grab attack, with the player hitting it while free:** 3 of 3 tries caught and hit, 95 server hits accepted, 1 cone rejection.

The one 151 cm hit means a swing can reach a point on the boss that lies more than 150 cm outside its capsule, most likely a limb or the hammer far from the body. I did not raise the limit for it; it is recorded as an open question.

## Checking your own project for this

- Find every server check that compares a reported point with `GetActorLocation()` of the target. For a character that is the capsule centre, which on a tall or scaled character is far above where most hits land.
- Log the distance with every rejection. If big enemies show refusals with distances close to their half height, you have this problem.
- Measure to the capsule surface instead, with `FMath::PointDistToSegment` and the scaled radius and half height. Use the server's own capsule, never geometry the client named.
- Keep your slack value. The change grows the accept region only by the body's own size, and any hit accepted before stays accepted.
- Be careful with bounds boxes as a stand-in for the body on characters with long weapons or cloth: they can be metres wider than what you mean to hit.
