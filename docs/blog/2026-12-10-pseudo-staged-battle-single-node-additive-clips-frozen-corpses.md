---
title: "A Background Battle Without AI in UE5: PlayAnimation on Skeletal Mesh Components, Full-Body Copies of Additive Clips, a Replicated Kill Time and Frozen Corpses with bNoSkeletonUpdate"
description: "How I filled a level route with fighting characters and corpses that cost under 1 ms: one actor per group with a skeletal mesh component per fighter, turn-based clip scheduling on single-node playback, non-additive copies of the additive hit reacts that AnimSingleNodeInstance cannot play, a server-decided kill replicated as a timestamp with a late-join snap, and dead poses frozen after two forced LOD 0 frames."
date: 2026-12-10
publishAt: 2026-12-10
workedOn: 2026-11-11
track: "Staged battle"
category: "Build Logs"
sidebar: "Staged Background Battle"
image: /blog/pseudo-staged-battle-c.jpg
outline: deep
tags: [UE5, Animation, Multiplayer, Level Design, Performance]
---

# A Background Battle Without AI in UE5: PlayAnimation on Skeletal Mesh Components, Full-Body Copies of Additive Clips, a Replicated Kill Time and Frozen Corpses with bNoSkeletonUpdate

The opening level of PSEUDO is a walk through a foggy forest toward a portal, and the story says a battle is going on there. I wanted the player to pass allies trading blows with monsters, a few fights that end as the player walks by, and bodies lying along the way. None of it is meant to be fought. This post is about building that set dressing cheaply: no pawns, no AI, no collision, just skeletal mesh components playing clips. If you need background fighters in your own level, the short version is this. One actor per group with one mesh component per fighter is enough. Additive clips will not play on a single-node mesh, so make full-body copies. A server-decided event can be replicated as a single timestamp. And a dead body can stop costing bone updates once its pose is frozen.

<figure>
  <img src="/blog/pseudo-staged-battle-c.jpg" alt="The player in teal fog watching two allies fight two minions near the start of the route, with a corpse cluster to the right." loading="lazy">
  <figcaption>The first fight group near the start of the route: two allies against a melee minion and a buff creature, with a corpse cluster on the right.</figcaption>
</figure>

## What the route needed

The route runs about 121 m from the player start to a portal. Along it I placed three kinds of things:

- **Staged fights**: allies (several soldier and gunner skins) trading blows with monsters (a big brute, a few heroes from the same asset packs, lane and buff minions). They loop for as long as the player watches.
- **Scripted kills**: four groups with a trigger box. When a player walks into it, the allies finish their enemies and the monsters die and stay down, on every machine.
- **Corpses**: 9 clusters, 26 bodies, already lying there.

In total that is 17 actors, 34 fighters and 26 corpses, so 60 skeletal meshes. The game is a listen-server co-op game, so the kills had to look the same for every player.

## One actor per group, not one pawn per fighter

The obvious way to make a fighter is a pawn or a `SkeletalMeshActor` per character. I made a single actor class instead, `APseudoStagedFight`, which holds N skeletal mesh components, one per fighter. Each fighter entry has its side (ally or enemy), its mesh, its relative transform and its clips: idle, a list of attacks, a hit react, a death and a finisher.

The reason is that a group shares everything that matters. It has one piece of replicated state (when it was killed), one trigger, and one set of timing values to tune. There is no AI controller, no ability system and no movement component. The fighters are props.

## Turns instead of an animation graph

Each clip is played with `PlayAnimation` on the mesh component, which runs the mesh in single-node mode. The actor's `Tick` schedules the clips on world time. I did not use montages here. They need a slot in an Animation Blueprint per skeleton, and these meshes come from many different skeletons. My usual rule of timing actions with montages and anim notifies is about player and AI actions, not background props.

Single-node playback has no blending, so a clip switch in the middle of a motion pops. To hide that, the fight runs in turns and only switches clips when they end:

- One side attacks with a random attack clip, each fighter starting up to 0.25 s late so they do not move in sync.
- The other side plays its hit react 0.35 to 0.55 s later.
- 20 % of turns are an idle beat.
- The next turn starts only after every clip of the current turn has ended.

```cpp
EPseudoStagedSide Attacker = (TurnIndex++ % 2 == 0) ? EPseudoStagedSide::Ally : EPseudoStagedSide::Enemy;
if (!CanAttack(Attacker)) { Attacker = Other(Attacker); }   // e.g. a creature with no attack clip
for (each living fighter)
{
	if (Fighter.Side == Attacker) { Clip = random Attacks[]; Start = Now + FRandRange(0, AttackJitter); }
	else                          { Clip = Hit;              Start = Now + HitReactDelay + FRandRange(0, HitReactJitter); }
	State.PendingClip = Clip; State.PendingTime = Start;
	TurnEnd = Max(TurnEnd, Start + ClipLength(Clip));       // next turn only after every clip ended
}
NextTurnTime = TurnEnd + FRandRange(0.05, 0.3);
```

From a distance, pairs read as trading blows, and most transitions land at a clip end where the pose is close to idle.

## Why 22 hit reacts played the wrong pose

The first run logged 22 warnings like `Setting an additive animation ... on an AnimSingleNodeInstance`, and the fighters snapped into broken poses when they got hit. Every hit react in the Paragon packs I use is additive, and so are a few idles and fire clips. An additive clip stores an offset from a base pose. In an Animation Blueprint you apply it on top of something; a single-node instance has nothing to add it to.

The fix was to duplicate those 22 clips with `AdditiveAnimType` set to None, into a separate folder with a `_Full` suffix. With the setting off, the copy plays the raw full-body data as it was authored. The originals stay untouched for the characters that use them in a real graph, and I did not need an Animation Blueprint for the props. After the copies, the warning count dropped to 0.

If you see that warning, check the clip's **Additive Anim Type** in its asset details first.

## A kill decided by the server, sent as a timestamp

A scripted kill has to happen once and look the same for everyone, including a player who joins later. The trigger overlap is only bound on the server. The first player inside sets one replicated value, the server time of the kill, and turns the trigger off:

```cpp
bool APseudoStagedFight::ServerKill(AActor* Killer)
{
	if (!HasAuthority() || IsKilled()) return false;
	KillServerTime = FMath::Max(PseudoStagedFight::ServerTime(GetWorld()), 0.f);   // GameState server clock
	Trigger->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	ForceNetUpdate();
	ApplyKill(false);
	return true;
}

void APseudoStagedFight::OnRep_KillServerTime()
{
	const float Age = PseudoStagedFight::ServerTime(GetWorld()) - KillServerTime;
	ApplyKill(Age > LateJoinSnapTime);   // late: jump to corpses, no replay
}
```

Clients play the kill in `OnRep`. If the kill is older than `LateJoinSnapTime` (3 s), they skip the animation and go straight to the dead state, so a late joiner, or a client that only gets the actor once it becomes relevant, sees corpses instead of a replay of a fight that ended a minute ago.

A timestamp also tells each client how long ago the kill happened, which a plain bool would not.

<figure>
  <img src="/blog/pseudo-staged-battle-01.jpg" alt="Three allies fighting a large minion ahead of the player, before the kill trigger." loading="lazy">
  <figcaption>A kill group before the player reaches its trigger: three allies against a large minion.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-staged-battle-02.jpg" alt="The same spot after the trigger: the minion lies dead behind the allies." loading="lazy">
  <figcaption>The same group after the trigger fired: the minion is down behind the allies and stays there.</figcaption>
</figure>

In a listen-server test with one client, one group was killed by the host's pawn and another by the client's pawn. Each produced exactly one server log line, and the client logged the kill arriving 0.02 s old. On both machines the dying monsters ended on the last frame of their death clips.

## Freezing a dead pose

A corpse does not move, so evaluating its animation every frame is wasted work. Once the death clip reaches its last frame (or a set pose time), the body is frozen. But I had to take one step first:

```cpp
void APseudoStagedFight::BeginFreeze(int32 Index)
{
	Mesh->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
	Mesh->SetForcedLOD(1);            // LOD 0: every bone valid, also when frozen off screen
	States[Index].FreezeFrames = 2;   // Tick counts down, then FinishFreeze
}

void APseudoStagedFight::FinishFreeze(int32 Index)
{
	Mesh->bNoSkeletonUpdate = true;   // no pose evaluation, no bone refresh from now on
	Mesh->SetForcedLOD(0);
	Mesh->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered;
}
```

(`SetForcedLOD` takes the LOD index plus one, so 1 means LOD 0 and 0 means automatic.)

The two frames at forced LOD 0 with `AlwaysTickPoseAndRefreshBones` cover two traps. A body that dies off screen would otherwise never evaluate its pose and freeze in the reference pose. And a pose frozen at a lower LOD leaves the bones of LOD 0 unset, so the body breaks when the camera walks up and the LOD switches. After those two frames, `bNoSkeletonUpdate` stops pose evaluation and bone refresh for good, and the LOD goes back to automatic.

<figure>
  <img src="/blog/pseudo-staged-battle-03.jpg" alt="A large brute corpse lying next to a stone ruin pillar in the fog." loading="lazy">
  <figcaption>A frozen corpse cluster at a ruin. Corpses also cast no shadow.</figcaption>
</figure>

I did not use ragdolls. One creature had no attack clip, no death clip and no physics asset. Generating a physics asset for a 239 cm creature just for one prop seemed like a risk, so it stands in a looping fight and only takes hits.

## Keeping the props cheap

Every staged mesh has collision off on all channels, so it blocks nothing: camera, attacks, pawns or the navigation mesh. Ray tracing is off for them, `OnlyTickPoseWhenRendered` and update-rate optimisation are on, and they cull at 40 m. I measured frame time at 1080p on High in a standalone game window, at the spawn view and at a mid-route view, with an A/B toggle that hid all staged actors and stopped their tick in the same build:

| Setup | start view avg (ms) | mid view avg (ms) |
|---|---|---|
| Without the actors (mean of 4 runs) | 16.43 | 15.55 |
| Shown, cull 40 m (mean of 4 runs) | 16.91 | 16.27 |
| Shown, cull 60 m (2 runs) | 17.07 / 17.28 | 16.63 / 16.56 |

The final cost was +0.48 ms at the start and +0.72 ms mid route, inside my 1 ms budget. The 60 m cull cost +0.7 to +1.1 ms, so I cut it to 40 m; the fog hides bodies well before that.

## Placing them around trees that have no collision

Placement is a script that lays groups out in a route frame: a fraction along the line from start to portal, and a side offset. Allies stand on the route side with monsters behind them, at least 380 cm from the line. The first layout put whole groups inside the forest's hanging roots, because those roots have no collision and my traces went straight through them. The script now reads the foliage instance positions (4137 trees, cliffs and rocks) and keeps every fighter clear of each instance by a fraction of its mesh radius plus the fighter's body radius. Props with collision, like ruins and arches, are still checked with traces and overlaps.

<figure>
  <img src="/blog/pseudo-staged-battle-04.jpg" alt="A fight group with a siege minion seen from the side of the route, partly behind hanging roots." loading="lazy">
  <figcaption>A later fight group seen from the route. Some fighters still stand partly behind the hanging roots.</figcaption>
</figure>

## Still open

- Single-node playback has no blend, so an attack whose first frame is far from idle still pops when it starts. An Animation Blueprint with a slot would blend; for props it was not worth it yet.
- The gunners fire muzzle-flash notifies at monsters 3 to 5 m away, but no projectile or hit effect reaches the monster.
- The late-join snap did not run in testing: in PIE the client is connected before any kill.
- 60 skeletal meshes stay loaded for the whole map; I did not measure the memory.

## If you build background fighters

1. Use one actor per group with mesh components, not a pawn per fighter.
2. Play clips with `PlayAnimation` and schedule them in turns, so switches happen at clip ends.
3. If you see the additive-on-single-node warning, make copies with Additive Anim Type set to None.
4. Replicate a one-time event as a server timestamp, and snap to the end state when the event is old.
5. Freeze dead poses with `bNoSkeletonUpdate`, after a couple of frames of forced LOD 0 so every bone is valid.
6. Turn off collision, ray tracing and shadows on the props, cull them, and measure with an A/B toggle in the same build.

The ground under these bodies got blood pools next: [decal puddles that follow the landscape](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace).

Next: the clip switches still popped and the fights had no hit effects. The follow-up adds [cross-fades with one native anim instance for every skeleton, and blood and sparks timed to each clip's impact frame](./2026-12-11-pseudo-staged-battle-cross-fade-anim-instance-impact-times).
