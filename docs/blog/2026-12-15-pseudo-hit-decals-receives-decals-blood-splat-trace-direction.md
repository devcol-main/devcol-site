---
title: "Why My UE5 Hit Decals Stopped Drawing on Characters: `SetReceivesDecals(false)` for Ground Markers, Turning It Back On Per Mesh, and Blood Splats Aimed With the Hit's `TraceStart` / `TraceEnd`"
description: "A deferred decal slash mark on hit enemies kept spawning and logging but drew nothing, because an earlier change had called SetReceivesDecals(false) on every character mesh to keep ground decals off bodies. How I turned decals on only for the marked mesh while the mark lives, and how directional blood splats and hit streaks get the same attack direction on every machine from FHitResult TraceStart and TraceEnd."
date: 2026-12-15
publishAt: 2026-12-15
workedOn: 2026-11-12
track: "Blood splats and body marks"
category: "Build Logs"
sidebar: "Body Decals and Blood Splats"
image: /blog/pseudo-blood-splat-c.jpg
outline: deep
tags: [UE5, VFX, Decals, Niagara, GAS, Multiplayer]
---

# Why My UE5 Hit Decals Stopped Drawing on Characters: `SetReceivesDecals(false)` for Ground Markers, Turning It Back On Per Mesh, and Blood Splats Aimed With the Hit's `TraceStart` / `TraceEnd`

If a decal you spawn on a character is created, attached and logged but never shows up, check `bReceivesDecals` on the mesh it should project onto. In PSEUDO a sword hit leaves a short slash mark on the enemy's body, drawn as a deferred decal. It silently stopped drawing after an unrelated change turned decals off on every character so a grenade's ground marker wouldn't tint bodies. The fix keeps that rule and turns decals on for one mesh only while a mark is projected onto it. The same pass added directional blood splats and lined up the hit streak with the swing. Both needed an attack direction that every machine agrees on, and the hit result already carries one.

<figure>
  <img src="/blog/pseudo-blood-splat-c.jpg" alt="The slash mark is back: a red decal line across the training dummy's chest after a sword hit." loading="lazy">
  <figcaption>The slash mark is back: a red decal line across the training dummy's chest after a sword hit.</figcaption>
</figure>

## A mark that logged but never drew

PSEUDO is my third-person action game on a listen server. Hit marks are short-lived marks on whatever was hit: a slash line on the body part a sword struck, a mark per ammo type for shots. The slash became a [deferred decal](https://dev.epicgames.com/documentation/en-us/unreal-engine/decal-actors-in-unreal-engine) attached to the hit bone, projected onto the visible surface inside its box. The full story of that choice is in [the hit marks build log](./2026-11-27-pseudo-hit-marks-gameplay-cue-decals).

At some point the body mark stopped showing, while the code kept running: `hit mark slash ... (n on target)` kept logging on both machines for every hit, the decal component was created and attached, and the hit mark code itself hadn't changed since the slash was introduced.

The cause was a change made a week earlier for the grenade's area preview. That preview is a decal on the floor, and it was tinting any character standing in it. The fix at the time was to call `SetReceivesDecals(false)` on every character primitive in the character base class's `BeginPlay`. The reasoning was that no decal in the project targeted bodies, which was wrong: the slash mark does. From then on it was spawned onto meshes that refused all decals.

## Turning decals on for one mesh, for a few seconds

I didn't want to undo the ground-marker rule. Instead, a body mark now turns decals on for the one mesh it projects onto, and only while it lives:

```cpp
// PushMark: the body mesh receives decals while a mark projects onto it
if (UPrimitiveComponent* Receiver = Mark.Receiver.Get(); Receiver && !Receiver->bReceivesDecals)
{
	Receiver->SetReceivesDecals(true);
	DecalReceivers.Add(Receiver);
}
```

The hit mark subsystem's tick checks those meshes, and once no live mark uses one, it turns decals off on it again. A body that wasn't just hit still ignores ground decals.

There is a trade-off. While a mark is alive (3 s), that body receives every decal, so a grenade's area preview can tint an enemy that was just hit. I accepted that as a smaller problem than invisible marks.

The test checked the flag directly. On both server and client, the hit dummy's mesh reported `receives_decals` true 0.9 s and 2.0 s after a hit, and false at 6 s.

I also added a lasting mark for shots that had none. An ammo type without its own enemy impact mark now leaves a small dark red decal on the hit bone (7 cm; size 0 turns it off). An earlier version had a glowing dot there that I removed because it looked wrong. A dark wound is a different look.

## One attack direction for every machine

The other two features both needed a direction: a blood splat that sprays along the attack, and the hit streak (a thin line effect across the target) laid along the swing. The streak had been pointing in random directions.

The direction can't be guessed separately on each machine, because the remote copies of the attacker and target sit a little differently on every screen. But the hit result that travels with the damage effect already has two points in it. `FHitResult::NetSerialize` sends `TraceStart` and `TraceEnd`, so the cue on a remote machine and the attacker's own predicted cue read the same two points. The cue turns them into a direction:

```cpp
static bool GetAttackDirection(const FGameplayCueParameters& Parameters, const FHitResult& Hit, FVector& OutDirection)
{
	const FVector Start = Hit.TraceStart;
	const FVector End = Hit.TraceEnd;
	const FVector Impact = Hit.ImpactPoint;
	const bool bArea = Parameters.AggregatedSourceTags.HasTagExact(PseudoGameplayTags::Feedback_Area) || End.IsZero();
	OutDirection = bArea ? (Start.IsZero() ? FVector::ZeroVector : Impact - Start) : End - Start;
	if (OutDirection.SizeSquared() < 1.f)
	{
		const AActor* Causer = Parameters.GetEffectCauser();
		OutDirection = Causer ? Impact - Causer->GetActorLocation() : FVector::ZeroVector;
	}
	OutDirection = OutDirection.GetSafeNormal();
	return !OutDirection.IsNearlyZero();
}
```

For a shot, start and end are the muzzle (or view) and the impact. For an area hit, the start is the blast center, so the direction points from the center to the impact. If neither works, it falls back to the direction from the effect causer.

## Why one frame of the blade wasn't a swing

For melee, what goes into `TraceStart` and `TraceEnd` matters. The sword trace used to record the blade tip's movement over one frame. That can be a few centimeters when the attacker is in hitstop or the camera shakes, and a few centimeters in a random direction is a random streak.

The melee trace task now keeps the last positions of the tip during the hit window (only moves of at least 1 cm, 12 at most). A hit's `TraceStart` is the newest earlier tip position at least 25 cm away from the current tip, and `TraceEnd` is the tip now:

```cpp
for (int32 Index = TipHistory.Num() - 1; Index >= 0; --Index)
{
	if (FVector::DistSquared(TipHistory[Index], Tip) >= FMath::Square(PseudoMeleeTrace::MinSwingChord))
	{
		return TipHistory[Index];
	}
}
```

So the direction is a 25 cm chord of the real swing. In editor play the tip moved 70 to 160 cm per frame, so the chord only changes anything on slow frames such as hitstop. I still need to judge it in a packaged build at 60 fps or more.

<figure>
  <img src="/blog/pseudo-blood-splat-02.jpg" alt="A horizontal swing: the red streak lies horizontally through the dummy, along the blade's path." loading="lazy">
  <figcaption>A horizontal swing: the red streak lies horizontally through the dummy, along the blade's path.</figcaption>
</figure>

## Blood that sprays along the attack

The blood comes from a directional splat effect pack: four red one-shot Niagara variants, their materials and seven textures, 15 files and 2.8 MB, copied into the project. I left out the variant with random rotation, since the point was direction.

The splats are flat sprites made for floors, and seen edge-on they disappear. So the splat's X axis is the attack direction, which is the same everywhere, and its plane is then turned around that axis to face the local camera. Only the facing is per machine, and that's cosmetic. Which of the four variants plays is also picked per machine. Sharing it would need another replicated value for no gameplay reason.

<figure>
  <img src="/blog/pseudo-blood-splat-01.jpg" alt="The second hit of the combo sweeps toward the left of the frame, and the blood sprays off the dummy's chest the same way." loading="lazy">
  <figcaption>The second hit of the combo sweeps toward the left of the frame, and the blood sprays off the dummy's chest the same way.</figcaption>
</figure>

Splats are pooled, limited to one per target every 0.06 s, scaled 1.3 for heavy hits, and only play on non-player characters that weren't shielded or guarding. Enemies hitting players never draw blood.

## What the tests showed

Listen server and one client, hitting training dummies.

- Every melee hit, from host and client, logged a blood splat on both machines (final run: 5 hits, 10 lines). Ranged: 4 of 4 shots each from host and client.
- The attack direction matched between server and client on every hit, to within 0.01 per axis.
- The streak's start and end points were identical on both machines.
- The slash mark showed again on host and client hits, and shot wounds logged on both machines.
- Cost with 5 dummies hit together by a finisher, blood and marks on versus off, 2 runs each: frame time up by 0.11 to 0.16 ms, GPU by 0.10 ms. In-editor play simulates and draws both worlds in one process, so one real machine pays about half.

## Checking your own project

- A decal that logs but doesn't draw: look at `bReceivesDecals` on the target mesh at runtime, not just in the Blueprint defaults. Search for `SetReceivesDecals(false)` in base classes.
- If you need ground decals off bodies and body decals on them, turn receiving on per mesh while a body decal exists, and off again afterwards.
- For any directional hit effect in multiplayer, take the direction from `TraceStart` and `TraceEnd` of the hit result you already replicate.
- For melee, store a short history of the weapon tip and measure the direction over a minimum distance, not over one frame.

Still open: a shot's splat sprays out of the back of the target, so the shooter mostly doesn't see it behind the body. The blood reads dark brown in bright light at size 1.5. And there's no per-enemy switch yet to keep mechanical enemies from bleeding. Blood puddles on the ground are a separate system, covered in [the blood puddle build log](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace).

Related: the splat was later replaced by a short droplet burst placed on each machine's own copy of the body, with an optional spray out of the back: [the blood at the hit point build log](./2026-12-18-pseudo-blood-burst-impact-point-snap-local-body-exit-spray).
