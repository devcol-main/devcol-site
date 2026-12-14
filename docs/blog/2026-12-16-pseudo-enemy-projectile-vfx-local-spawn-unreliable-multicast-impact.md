---
title: "Enemy Projectile VFX in UE5 Multiplayer: Muzzle and Trail Spawned Locally in BeginPlay, One Unreliable Multicast for the Impact, and a Cascade Emitter Toggle That `PreSave` Kept Undoing"
description: "How I gave every ranged enemy in my UE5 listen-server game a muzzle flash, a flight trail and an impact without replicating any effect state: the flight effects start in BeginPlay on every machine, the server sends one unreliable multicast at the end of the flight, and the projectile stays hidden for half a second so the trail fades. Plus why turning off a Cascade emitter from editor code never reached the disk (UParticleSystem::PreSave and SoloTracking)."
date: 2026-12-16
publishAt: 2026-12-16
workedOn: 2026-11-12
track: "Enemy projectile VFX"
category: "Build Logs"
sidebar: "Enemy Projectile VFX"
image: /blog/pseudo-enemy-shot-c.jpg
outline: deep
tags: [UE5, VFX, Niagara, Cascade, Networking, Multiplayer, AI]
---

# Enemy Projectile VFX in UE5 Multiplayer: Muzzle and Trail Spawned Locally in BeginPlay, One Unreliable Multicast for the Impact, and a Cascade Emitter Toggle That `PreSave` Kept Undoing

If your server already decides what a projectile hits, the clients only need to see it. In my game every enemy shot now gets a muzzle flash, a flight trail and an impact, and none of it is replicated state. The muzzle and trail start in `BeginPlay` on every machine. When the flight ends, the server sends one unreliable multicast with the end point and the kind of impact. The actor then stays alive, hidden and without collision, for 0.5 s so the trail can fade. The second half of this post covers an editor gotcha: an emitter I switched off in a copied Cascade effect came back on every time the asset was saved.

<figure>
  <img src="/blog/pseudo-enemy-shot-c.jpg" alt="Client window: a flying enemy's pink bolt bursts on the client player, with sparks flying toward the camera." loading="lazy">
  <figcaption>The client's own window: a flyer's bolt hitting the client player. The impact plays from the server's multicast.</figcaption>
</figure>

## What needed a look

PSEUDO is my third-person action RPG, played as a listen server (single player is a one-player listen server). Its ranged enemies fire projectile actors that the server moves and judges. Until this change they flew as plain engine spheres. Three attacks needed a look:

| Enemy | Projectile | Kind |
|---|---|---|
| Ranged minion | straight bolt, 1800 cm/s | straight shot |
| Flyer | straight bolt, 1600 cm/s | straight shot from above |
| Siege minion | lobbed shell with a 250 cm burst | artillery |

The boss's thrown rocks use the same projectile class and had to stay exactly as they were. I took the effects from Epic's Paragon GRIM.exe pack: the primary fire for the minion, its "Deployed" fireball variant for the flyer (it reads better from below), and the BFG for the shell. A shot and an artillery shell should not read the same.

## One set of fields on the projectile class

All enemy shots share one C++ base class, so the look lives there as six Blueprint fields: `MuzzleVFX`, `FlightVFX`, `ImpactVFX`, `ImpactCharacterVFX`, a scale for each part, and `ImpactLingerTime`. Each projectile Blueprint fills them in. The fields take any FX asset, Niagara or Cascade, because the pack is Cascade. The boss rocks leave every field empty, and an empty field spawns nothing, so they go down the same code path as before with no change.

The placeholder sphere mesh is hidden on the three Blueprints. The flight effect is the projectile's body now.

## Spawning the muzzle and trail on every machine

The projectile actor already replicates, so every machine runs its `BeginPlay`. That is where the muzzle flash and the attached flight effect spawn, on the server and on each client. A dedicated server skips them, since it has no screen to draw them on.

There was one catch with the muzzle. A client receives the actor a frame or so after the server spawned it, and by then the projectile may have moved. A muzzle flash placed at the actor's current location would then hang in the air ahead of the gun. So the server stores the spawn point in a replicated `StartLocation`, sent once, and every machine plays the muzzle there, facing along the shot.

## Ending the flight with one multicast

The server is the only machine that knows how a shot ended. I gave it a small enum with three values: hit a character, hit the world, or no impact effect at all. Every way a flight can end goes through one function, `EndFlight`, which calls an unreliable multicast:

```mermaid
flowchart LR
  S[Server: spawn projectile] --> B[BeginPlay on every machine]
  B --> M[Muzzle at StartLocation]
  B --> F[Flight effect attached]
  S --> O{Server: overlap / stop / burst}
  O -->|pawn hit, not blocked| C[EndFlight: Character]
  O -->|guarded / parried| N[EndFlight: None]
  O -->|world| W[EndFlight: World]
  C & N & W --> R[Multicast: stop, hide, trail fades, impact effect]
```

On each machine the multicast stops the projectile where the server ended it, deactivates the flight effect so its trail fades on its own, and spawns the impact effect that matches the enum:

```cpp
void APseudoProjectile::MulticastImpact_Implementation(FVector_NetQuantize Location, FVector_NetQuantizeNormal Normal, EPseudoProjectileImpact Impact)
{
	// ... stop where the server ended it, hide the body, let the trail fade
	if (UFXSystemComponent* Flight = FlightComponent.Get())
	{
		Flight->Deactivate();
	}
	UFXSystemAsset* Asset = Impact == EPseudoProjectileImpact::Character && ImpactCharacterVFX ? ImpactCharacterVFX.Get()
		: Impact != EPseudoProjectileImpact::None ? ImpactVFX.Get() : nullptr;
	SpawnVFX(Asset, Location, Normal.Rotation(), ImpactVFXScale, false);
}
```

Why unreliable: the hit itself (damage, reactions) is already handled by the server and its own replication. If one impact effect gets lost on a bad connection, the player misses a puff of sparks and nothing else.

### Why the actor lingers for half a second

If the server destroyed the projectile right after calling the multicast, two things could go wrong. The trail component would vanish with its actor in the middle of the fade, and the multicast could arrive after the actor was already gone on the client. So after `EndFlight` the actor stays hidden, with collision off, for `ImpactLingerTime` (0.5 s) and only then is destroyed. The lobbed shell's burst already worked this way, so straight shots now follow the same rule.

<figure>
  <img src="/blog/pseudo-enemy-shot-01.jpg" alt="A ranged minion's bolt flying low across the floor toward a group of players, a pink ribbon with sparks." loading="lazy">
  <figcaption>The minion bolt in flight. Look for the pink ribbon close to the floor, which is now the projectile's only body.</figcaption>
</figure>

### Blocked shots get no body impact

A shot the player guards or parries already plays a block effect at the block point, from the block feedback I built earlier ([the blocked-hit build log](./2026-12-15-pseudo-guard-block-feedback-hitstop-camera-kick-gameplay-cue)). Putting a character impact on top of that made two effects fight on the same spot. So the ability's hit handler got an optional out parameter that returns the defense result, and a guarded or parried shot ends with `None`:

```cpp
EPseudoDefenseResult Defended = EPseudoDefenseResult::None;
if (Ability->HandleProjectileHit(AttackTag, Hit, &Defended))
{
	// A guard / parry plays its own block effect at the block point: no body impact on top of it
	const bool bBlocked = Defended == EPseudoDefenseResult::Guarded || Defended == EPseudoDefenseResult::Parried || Defended == EPseudoDefenseResult::PerfectParry;
	EndFlight(GetActorLocation(), -GetActorForwardVector(), bBlocked ? EPseudoProjectileImpact::None : EPseudoProjectileImpact::Character);
}
```

The lobbed shell uses the same rule in its own form. If its burst caught at least one target it plays the character explosion, otherwise the ground one, facing up, at 0.6 scale to match the 250 cm burst radius.

<figure>
  <img src="/blog/pseudo-enemy-shot-02.jpg" alt="A siege shell exploding on the player in an orange ring of fire next to a crate." loading="lazy">
  <figcaption>The siege shell's character burst at 0.6 scale, sized to the 250 cm damage radius.</figcaption>
</figure>

## The beams that wouldn't stay off

The first version of the minion bolt had a problem you can see right away. GRIM's primary trail includes two Cascade beam emitters (`Lightning_NoTravel` and `_B`). They are drawn from the start point forward in big waves, and they are tuned for GRIM's own shot, which is much faster than an 1800 cm/s bolt. On my bolt they reached metres past the target and rose above it.

<figure>
  <img src="/blog/pseudo-enemy-shot-03.jpg" alt="Two wavy yellow lightning beams leave the minion's gun and curve far past the player, well ahead of the pink bolt." loading="lazy">
  <figcaption>Before the fix: the two beam emitters run far past the player while the actual bolt (pink) is still near the gun.</figcaption>
</figure>

Cascade emitters and their LOD levels are not exposed to editor Python, so I added two small editor functions in C++: one lists a particle system's emitters with their on/off state, and one sets an emitter's `bEnabled` on every LOD level. I turned emitters 4 and 5 off in my copy of the trail, saved, and the beams were gone in that session.

After an editor restart they were back. The list function showed both emitters "on" again. The cause is in `UParticleSystem::PreSave`: on every save it copies each LOD's `bEnabled` back from `SoloTracking`, a transient array that holds Cascade's "solo" preview state. My code changed `bEnabled` and left `SoloTracking` alone, so the save wrote the old values back over mine, silently.

The fix is to keep the solo tracking entry in step with the change:

```cpp
// UParticleSystem::PreSave restores every LOD's bEnabled from the transient solo tracking: without this the save undoes the toggle
FLODSoloTrack* SoloTrack = System->SoloTracking.IsValidIndex(EmitterIndex) ? &System->SoloTracking[EmitterIndex] : nullptr;
for (int32 LODIndex = 0; LODIndex < Emitter->LODLevels.Num(); ++LODIndex)
{
	// ... LOD->bEnabled / RequiredModule->bEnabled as before
	if (SoloTrack && SoloTrack->SoloEnableSetting.IsValidIndex(LODIndex))
	{
		SoloTrack->SoloEnableSetting[LODIndex] = bEnabled;
	}
}
```

I also made a separate copy of the trail without the beams instead of editing the one copy in place. The original trail is used elsewhere, by the staged background fights in my opening level, and I wanted those left as they were. After a restart the emitters read "off", and on both the host and the client the frame 0.05 s after a shot shows the muzzle flash with no beams.

## What the tests showed

All tests ran in the combat test map, listen server plus one client in the editor:

- **Every effect on both machines.** Two ranged minions, a flyer and a siege minion shot at the host and the client for 24 s (39 shots). The counts matched on both machines. For example, the minion bolt's muzzle / trail / character impact was 18 / 18 / 18 and the shell's was 6 / 6 / 5. A second run, with the players stepping aside after each shot, produced world impacts for all three projectile types on both sides.
- **Guarded shots.** Two guarded bolts played the block effect on host and client and 0 character impacts.
- **Frame time.** In a `-game` run at 1920x1080, High scalability, with seven shooters firing at the player for 20 s, the average frame went from 7.09 / 7.08 ms with the VFX fields cleared to 7.26 / 7.32 ms with them set (about +0.2 ms). Each primary shot carries one Cascade light.
- **No change for rocks.** The boss rocks weren't exercised in this test. Their Blueprints were not touched and their fields are empty.

The copied effects came to 170 packages. I shrank textures over 1024 px, which took them from 203 MB of source to 55 MB on disk.

## Doing this in your own project

- **Your server judges hits and your projectile actor replicates?** Spawn the cosmetic parts in `BeginPlay` and keep them out of replication. Replicate the spawn point once if a muzzle flash should start at the gun, because a late client sees the actor after it has moved.
- **Route every end of flight through one function** that picks the impact type on the server and sends one unreliable multicast. Deactivate the flight effect there instead of destroying the actor, and keep the actor hidden for a short linger so the trail fades and the RPC has an actor to land on.
- **Your defense already plays feedback?** Return the defense result to the projectile and skip its impact on a block.
- **Turning off a Cascade emitter from code?** Write `SoloTracking[Emitter].SoloEnableSetting[LOD]` together with the LOD's `bEnabled`, then check the state after an editor restart. A check in the same session passes even when the save reverted the change.

## Still open

- The muzzle flash plays at the spawn point instead of following the gun socket, so a fast flyer leaves it behind for a few frames. I'll attach it if it shows in play.
- A shot that runs out of its 4 s life in the air ends with no effect. The pack has a "no hit" fizzle I didn't copy.
- I judged every effect in the editor at default scale and didn't check how bright they look in the dark opening level.

Related: [the enemy roles build log](./2026-12-01-pseudo-enemy-roles-ranged-artillery-flying) covers the ranged, artillery and flying enemies that fire these shots, and the [enemy AI page](/wiki/pseudo/systems/enemy-ai) describes how they pick attacks.
