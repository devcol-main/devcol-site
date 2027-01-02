---
title: "Cone Attacks, Summoned Turrets and Stationary Enemies in UE5: Filtering a Sphere Query to a Sector, a Sector Decal Telegraph, Summons That Die With Their Owner, and a Static Prop Turned Into a One-Bone Skeletal Mesh"
description: "How I added three shared enemy features to a UE5 GAS action game while building a flame-breathing elite that places turrets: cone area attacks (a sphere overlap filtered by angle, with a dash-start rule so a dash beside the cone is not a free perfect dodge), a sector telegraph made from the existing decal materials and a Custom node, summons spawned toward the target on the nav mesh with a MaxAlive cap and death with the owner, and a Stationary locomotion. The turret body is a static mesh converted into a single-bone skeletal mesh so it runs on the normal enemy pipeline (montages, notifies, hit bodies, death ragdoll) with no second code path."
date: 2027-01-03
publishAt: 2027-01-03
workedOn: 2026-11-18
track: "Cone attacks and summons"
category: "Build Logs"
sidebar: "Cone Attacks and Turrets"
image: /blog/pseudo-cone-summon-c.jpg
outline: deep
tags: [UE5, GAS, AI, Animation, Materials, C++]
---

# Cone Attacks, Summoned Turrets and Stationary Enemies in UE5: Filtering a Sphere Query to a Sector, a Sector Decal Telegraph, Summons That Die With Their Owner, and a Static Prop Turned Into a One-Bone Skeletal Mesh

If your enemy system is built around skeletal meshes, montages and anim notifies, and you need an enemy that is just a prop (a turret, a totem), don't write a second attack and hit path for a static mesh. Turn the prop into a skeletal mesh with one bone, key a few clips on that bone, and it runs on everything you already have. This post covers that trick and the three shared features I built alongside it for IggyScorch, an area-denial elite in PSEUDO, my UE5 action game with listen-server multiplayer: cone area attacks with a sector telegraph, summons, and a locomotion mode for enemies that never move.

<figure>
  <img src="/blog/pseudo-cone-summon-c.jpg" alt="A red sector decal on the floor in front of IggyScorch during the flame breath wind-up, with the player standing inside it." loading="lazy">
  <figcaption>The cone telegraph under the flame breath wind-up: the sector on the floor is the real hit area.</figcaption>
</figure>

## The enemy that needed all of this

IggyScorch places up to two turrets toward the player, breathes a cone of fire up close and lobs a molotov at range. The turret is an 80 HP orb that never moves, turns toward its target and fires sentry bolts. It can be destroyed, gives no XP and dies with Iggy. None of that existed as shared code: area attacks were spheres, no enemy could spawn another, and every enemy could walk.

## A cone is a sphere query with an angle filter

Area attacks in PSEUDO already ran a sphere overlap on the server at the hit window. A cone needed one more field on the attack data, `AoEHalfAngle`, and a filter after the query:

```cpp
// UPseudoGameplayAbility_EnemyAttack::RunAoEHit: the sphere query, then only the sector in front
Hits.RemoveAll([this, &Attack, &AoECenter](const FHitResult& Hit)
	{ return !Hit.GetActor() || !IsInAoECone(Attack, AoECenter, Hit.GetActor()->GetActorLocation()); });
```

Iggy's breath is 500 cm long and 30 degrees each side, with five hit windows 0.55 s apart. The attack data can hit the same target again in each window, so standing in the fire costs more than brushing it.

One thing the sphere test got wrong on its own was the perfect dodge. PSEUDO grants a perfect dodge (a graze) when a player dashes through an attack. With only the sphere, a player standing beside the cone who happened to dash would get a free perfect dodge from a breath that could never have hit them. The fix: a dash grazes a cone only when it started inside the cone. The defense component already recorded where the dash began, so the check reads `GetDashStartLocation()`.

## A sector telegraph from the existing decals

Area attacks already showed a ring decal and a fill decal on the floor. For cones I copied both materials and cut them to a sector with a Custom node, with two edge lines along the sides. The half angle travels in the cue's normalized magnitude (half angle divided by 180), so the cone needed no new cue tag: the same cue picks the cone materials when the value is set. The decals follow the attacker's facing until the first hit window, then stay put.

The flame effect itself is thinner than the 30-degree cone. I cut a copy of the pack's flamethrower effect down to about 5 m rather than use the 10 m fireball from the hero's ultimate, and the sector on the floor is what shows the real area.

<figure>
  <img src="/blog/pseudo-cone-summon-01.jpg" alt="IggyScorch breathing a jet of fire along the floor, seen from the side with the player in the foreground." loading="lazy">
  <figcaption>The breath from the side: the jet is narrower than the hit cone, so the telegraph carries the area.</figcaption>
</figure>

## Summons: spawned toward the target, counted, and dying with the owner

A summon is an attack with a `Summon` struct enabled. When its hit window fires, the ability places an enemy instead of hitting anyone:

```cpp
// OnHitWindowEvent: a summon attack places its enemy instead of hitting anyone
if (Attack && Attack->Summon.bEnabled)
{
	SpawnSummon(*Attack);   // toward the target, nav-projected, MaxAlive checked, SpawnCue on the owner
	return;
}
```

The spot is `SpawnDistance` (400 cm) toward the target, but at least 150 cm short of it, projected onto the nav mesh and dropped to the floor with a trace. The summoned actor uses the owner's actor class and the summoned enemy's data asset, so the turret is "an enemy with turret data", not a new class.

Three rules keep summons under control:

- **A cap.** The owner keeps weak pointers to what it spawned and counts the living ones of that data. The AI skips the summon attack while `CountLiveSummons` has reached `MaxAlive` (2 for Iggy).
- **Death with the owner.** When Iggy dies, each summon takes a huge hit from itself, with Iggy as the instigator so nobody gets XP. Going through the damage path means the turret's death montage, effects and ragdoll play like any kill. The corpses are destroyed 10 s after the normal corpse delay.
- **A spawn effect without an RPC.** The landing burst is a GameplayCue executed on the owner at the spawn point, using a cue class that can play at the cue's location instead of on the owner's body. Every machine sees it, and nothing has to be sent through the brand-new actor.

## Enemies that never move

The turret needed a locomotion mode, `Stationary`. A stationary enemy only picks attacks that are already in range (and have a clear line, if they need one). It never approaches, strafes or backs away, its walk speed is forced to 0, and crowd avoidance treats it as an obstacle. The AI tree didn't change: with no valid attack the select task just waits, and the controller's focus keeps turning the body.

The turret aims by turning its whole body. The movement component's yaw rotation rate is set to `StationaryTurnRate` (120 degrees per second), and clients get the facing from the replicated actor rotation. The gap between server and client yaw measured 0.6 degrees. Its attack is a sentry bolt behind the same aim line the sniper enemy uses (see [the aim line build log](./2027-01-03-pseudo-sniper-aim-line-replicated-lock-point-gameplay-cue-projectile-sweep-impact)), so the player's window is to cross the line after it locks.

## A static prop as a one-bone skeletal mesh

The turret body is a static mesh from a prop pack: a single metal orb with port rings and no separate head. As a static mesh it would have needed its own attack timing, hit detection and death handling, because every enemy system in PSEUDO expects a skeletal mesh: attacks are montages with notifies for hit windows and projectile release, hit bodies come from the Physics Asset, the lock-on target is a socket, and death is a montage followed by ragdoll.

So I converted the prop. The conversion scales the mesh to a 140 cm orb, gives it a new skeleton with one bone, `root`, and generates a Physics Asset with one capsule. Python can't create a skeleton in the editor, so I added a small editor helper, `CreateSingleBoneSkeleton`, and did the rest with Geometry Script. The clips are keyed from Python on that one bone: an idle bob, a fire clip (charge and recoil), a hit clip and a death clip (shake, sink, tip over). A tiny Anim Blueprint plays them.

After that the turret needed nothing special. It plays its shot as a montage, gets hit through its capsule body, has `LockOn` and `Muzzle` sockets on `root`, resists every reaction up to Launch, and dies with a death montage and the usual ragdoll. The same route works for any prop you want to treat as a character: a totem, a spawner, a breakable generator.

## What the tests showed

- Turret placement, forced three times: two turrets 400 cm from Iggy toward the player, and the third press placed none. After one was killed, the next press placed one. In 30 s of free AI with two alive, Iggy never chose the placement again.
- The turret didn't move in 22 s. With the player moved to 0, 90, 180 and 270 degrees at 600 cm, its aim error was 0.0 degrees 2.5 s later each time, and every shot hit. At 1800 cm it didn't shoot.
- Killing Iggy killed both turrets in the same frame on the host; on the client both showed dead 0.9 s later.
- Breath: 5 hits in front at 250 cm; 0 at 40 degrees off ("1 pawn in range, 0 in the cone" five times); 0 at 600 cm; exactly 2 when the player walked out after the second tick. A sideways dash at tick 2 gave one hit, then a perfect dodge, then nothing.
- The molotov landed 56 cm from the player's spot.

Still open: breath ticks use a light flinch on every tick instead of a stagger on the first (the data has one reaction per attack), and the turret has no "smoking below 50 %" look, because enemies have no health-threshold effect hook yet.

## Reusing this in your own enemy system

- **Cones:** keep your sphere query and filter by angle from the attacker's facing. If you have a dodge-through reward, require the dash to start inside the cone.
- **Sector telegraphs:** cut your ring and fill decal materials with an angle mask, and pass the half angle through a cue parameter you already send.
- **Summons:** spawn toward the target on the nav mesh, cap live summons per data asset with weak pointers, and kill them through your normal damage path when the owner dies.
- **Props as enemies:** a one-bone skeletal mesh plus a Physics Asset with one body lets a static prop use montages, notifies, sockets and ragdoll. It is less work than a parallel code path.

The enemy roles and tokens these features plug into are on the [enemy AI wiki page](/wiki/pseudo/systems/enemy-ai) and in [the attack tokens build log](./2026-12-01-pseudo-attack-tokens-strafe-eqs). Area attacks before cones are in [the AoE build log](./2026-11-18-pseudo-aoe-attacks-server-validated).
