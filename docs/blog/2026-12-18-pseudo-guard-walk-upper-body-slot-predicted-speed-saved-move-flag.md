---
title: "Walking While Guarding in UE5: the Guard Montage on an Upper Body Slot So the Legs Keep Walking, and a Predicted Guard Speed From a Saved Move Flag With Upgrade Levels in a GAS Attribute"
description: "A full-body guard montage froze the feet while the character slid around. Moving both guard montages to an UpperBody slot let the locomotion legs walk under the guard. Guard speed is 1/4 of normal, with levels 1/3, 1/2, 3/4 and 1 stored in a replicated attribute, and it travels in the saved move as a custom flag so client prediction and the server agree: 0 corrections at 100 ms lag."
date: 2026-12-18
publishAt: 2026-12-18
workedOn: 2026-11-12
track: "Guard walk and speed"
category: "Build Logs"
sidebar: "Guard Walk and Speed"
image: /blog/pseudo-guard-walk-c.jpg
outline: deep
tags: [UE5, Animation, Montages, Character Movement, GAS, Multiplayer]
---

# Walking While Guarding in UE5: the Guard Montage on an Upper Body Slot So the Legs Keep Walking, and a Predicted Guard Speed From a Saved Move Flag With Upgrade Levels in a GAS Attribute

A guard you can hold while moving needs two things: legs that actually walk under the guard pose, and a slower move speed that a client can predict without being corrected. The first is an Animation Blueprint question: play the guard montage on an upper-body slot instead of the full-body one. The second is a movement component question: put "I am guarding" into the saved move as a custom flag, the same way sprint usually is, and let the speed come from it. This post walks through both as I built them for PSEUDO, including speed upgrade levels kept in a Gameplay Ability System attribute.

<figure>
  <img src="/blog/pseudo-guard-walk-c.jpg" alt="Side view of the character walking with the greatsword raised in the guard pose: the blade is angled up and the legs are mid-stride." loading="lazy">
  <figcaption>Guard walk from the side: the arms and torso hold the guard while the legs play the walk cycle.</figcaption>
</figure>

## Planted feet and a sliding body

In PSEUDO, my third-person action RPG, guarding plays a guard montage built in an earlier pass (the sections and the hit react are in [the guard montage build log](./2026-12-15-pseudo-guard-montage-sections-react-gameplay-cue)). Holding guard and pushing the stick moved the character, but the montage was on the default full-body slot. The feet stayed planted in the guard stance while the capsule moved, so the body stretched and slid across the floor.

At the same time I wanted guarding to slow you down: a quarter of normal speed, with upgrades to 1/3, 1/2, 3/4 and full speed that the skill tree can hand out later. The speed has to be prediction-safe, because the player is a client on a listen server as often as the host.

## Moving the guard to the upper body

The Animation Blueprint already had what was needed. It has an `UpperBody` slot that is blended over locomotion from `spine_01` up, with mesh-space rotation. Both guard montages (the active one and a Mixamo alternative I keep one field away) now play on that slot instead of `DefaultSlot`. Below the spine the legs play the normal walk and run cycle, and above it the arms and torso keep the guard.

No other change was needed for the walking. Measured over 8 stick directions for host and client, each foot moved 52-55 cm horizontally and 9-13 cm up while guard-walking (the unguarded run is 113 cm and 40 cm). The montage reported on the `UpperBody` slot on both copies of the character.

<figure>
  <img src="/blog/pseudo-guard-walk-01.jpg" alt="Front view of the character walking toward the camera with the greatsword held up across the body in the guard pose, one leg stepping forward." loading="lazy">
  <figcaption>The same guard walk from the front.</figcaption>
</figure>

The upper-body slot changes the standing pose: standing still, the legs now come from the idle, so the guard clip's low, wide stance is gone. The torso lean and the arms are kept. If I want the stance back, the Animation Blueprint could blend the full-body slot back in below a speed threshold. Setting the montage slot back to `DefaultSlot` restores the full-body guard, and the frozen feet with it.

## Guard speed the client can predict

The obvious way to slow a guarding character is to change `MaxWalkSpeed` when the guard ability starts. On a client that goes wrong. When the server replays a move, it has to know whether that particular move was made while guarding, and a variable changed by an ability doesn't travel with the move. The result is corrections.

I had already solved the same problem for the glide, by putting a flag into the saved move ([the glide build log](./2026-12-14-pseudo-glide-saved-move-flag-stamina-gas)). The guard uses the same pattern:

```mermaid
flowchart LR
  A[Guard ability activates, predicted] -->|State.Guarding on the owner| B[ControlledCharacterMove: bWantsGuardSlow = tag]
  B --> C[Saved move FLAG_Custom_2]
  C -->|ServerMove| D[Server UpdateFromCompressedFlags]
  B --> E[UpdateCharacterStateBeforeMovement: bGuardSlowed]
  D --> E
  E --> F[GetMaxSpeed x speed for the current level]
```

The guard ability adds `State.Guarding` as an activation-owned tag, so the owning client has the tag as soon as it predicts the activation. The movement component reads the tag into `bWantsGuardSlow` for each new move, the saved move carries it as `FLAG_Custom_2`, and the server reads it back from the compressed flags. Client, replays and server then all apply the slow on the same move.

`GetMaxSpeed` applies the multiplier only in the modes where it makes sense:

```cpp
float UPseudoCharacterMovementComponent::GetMaxSpeed() const
{
	if (IsInSlideMode())
	{
		return GetDefault<UPseudoTraversalSettings>()->SlideMaxSpeed;
	}
	// Guard walk: ground and air alike (air control uses the walk speed too); rails and other custom modes keep theirs
	const bool bGuardMode = MovementMode == MOVE_Walking || MovementMode == MOVE_NavWalking || MovementMode == MOVE_Falling;
	return Super::GetMaxSpeed() * (bGuardSlowed && bGuardMode ? GetGuardSpeedMultiplier() : 1.f);
}
```

Falling is included because air control uses the walk speed. The slope slide and ladder or rail modes keep their own speeds.

### A server check that a release in flight never hits

A flag sent by the client is a claim, so the server also checks it. If the server sees the guard tag on a client's character but the moves arrive without the flag, it slows the character anyway once that has lasted longer than a grace time (`GuardMoveSpeedServerGrace`, 0.3 s):

```cpp
bool UPseudoCharacterMovementComponent::ShouldGuardSlow(float DeltaSeconds)
{
	// The owner and a replay simulate from the flag alone; the server also slows a client that keeps guarding without the flag
	if (bWantsGuardSlow || !CharacterOwner || !CharacterOwner->HasAuthority() || CharacterOwner->IsLocallyControlled() || !HasGuardTag())
	{
		GuardOverdraftTime = 0.f;
		return bWantsGuardSlow;
	}
	GuardOverdraftTime += DeltaSeconds;
	return GuardOverdraftTime > GetDefault<UPseudoCombatSettings>()->GuardMoveSpeedServerGrace;
}
```

An honest release never triggers it: the flag stops and the guard ends in the same move, so they arrive together.

### Speed levels as data

The speeds are an array in the project settings, `GuardMoveSpeedByLevel = {0.25, 0.3333, 0.5, 0.75, 1}`, indexed by a replicated attribute, `GuardMoveSpeedLevel` (base 0, clamped to the array). A skill node can later raise it with a gameplay effect that adds 1 per rank, the same pattern my other skill bonuses use. No tree node exists yet, so for testing the level is set with a server cheat command.

## Test results

I tested in PIE on a listen server with one client, holding guard and moving with the real input actions, with net corrections shown:

- **Speed**: 125 cm/s on the owning machine and on the server copy in all 16 direction cases. Levels 0-4 gave 125 / 166.6 / 250 / 375 / 500 cm/s for both host and client, exactly 1/4, 1/3, 1/2, 3/4 and 1 of the 500 cm/s run.
- **Stopping**: under 5 cm/s within 0.03-0.06 s of letting go of the stick.
- **Corrections**: 0 in all 26 host and client cases. With 100 ms of emulated packet lag on both worlds, 0 in 13 cases (7 client directions, levels 1-4, unguarded, and the host). One earlier run showed a single 1.9 cm correction, with live enemies, when the client walked into a training dummy.
- **Blocked hits** still read as before: the guard event, the hitstop and the react section on both copies.

One trap came up in the harness. In a fresh session, the first guard press with no weapon drawn only draws the weapon, so the first case of each player ran unguarded. Those cases were left out of the results.

I also checked the blade angle in the hold pose (grip to tip, against the horizontal). The original clip already measured +46.1°, tip up; after a small edit it is +45.0° and stays there while walking.

## If you're adding a moving block or aim

- **Play the pose montage on an upper-body slot** that your Animation Blueprint layers over locomotion from the spine up, and let locomotion keep the legs. If the feet freeze while the capsule moves, a full-body slot is the likely cause.
- **Any speed change the client predicts belongs in the saved move.** Drive it from a predicted ability tag, send it as a custom flag, and apply it in `GetMaxSpeed`, not by setting `MaxWalkSpeed` from the ability.
- **Back the flag with a server rule plus a short grace** so a client can't skip the slow, while a release in flight is never punished.
- **Keep the levels in data**: an array in settings and a replicated attribute index, so upgrades are just gameplay effects.

## Open after this pass

- The melee body still turns toward the stick while guarding, so walking backward turns your back to the enemy. Strafing while guarding (facing the camera or the lock-on target) is the likely next step, and may need strafe walk clips for the legs.
- Guarding while falling is allowed by the code but wasn't tested, and no skill node uses the speed levels yet.

Related: the follow-up that makes a locked-on guard face its target, so walking back is a backpedal: [Backpedalling While Blocking in UE5](./2026-12-20-pseudo-guard-strafe-backpedal-lock-on-physicsrotation). Also [the blocked hit feedback build log](./2026-12-15-pseudo-guard-block-feedback-hitstop-camera-kick-gameplay-cue), and the [Defense wiki page](/wiki/pseudo/systems/defense) for how guard, parry and dodge are judged.
