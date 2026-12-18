---
title: "Backpedalling While Blocking in UE5 Instead of Turning Your Back: Face the Lock-On Target From PhysicsRotation in a Custom CharacterMovementComponent, Keyed on the Saved Move's Guard Flag"
description: "With bOrientRotationToMovement on, a guarding character who walks backward turns 180 degrees and shows its back to the enemy. The fix in PSEUDO: override UCharacterMovementComponent::PhysicsRotation so that a guard move with a lock-on target in range turns toward the target at the normal rotation rate. It runs in the owner's predicted move and the server's copy without toggling bOrientRotationToMovement. Test: 0 degrees facing error while strafing and backpedalling."
date: 2026-12-20
publishAt: 2026-12-20
workedOn: 2026-11-13
track: "Guard lock-on movement"
category: "Build Logs"
sidebar: "Guard Lock-On Movement"
image: /blog/pseudo-guard-lockon-c.jpg
outline: deep
tags: [UE5, Character Movement, Multiplayer, Animation, Combat, C++]
---

# Backpedalling While Blocking in UE5 Instead of Turning Your Back: Face the Lock-On Target From PhysicsRotation in a Custom CharacterMovementComponent, Keyed on the Saved Move's Guard Flag

If your third-person character uses orient-to-movement, pressing back while blocking turns it around, and it walks away from the enemy with its back exposed while "guarding". The clean fix in a networked game is to decide the facing inside the movement component's `PhysicsRotation`, using the guard flag that's already part of the predicted move. Then the owning client and the server compute the same rotation every move, and you never have to switch `bOrientRotationToMovement` on and off. This post shows the rule I added to PSEUDO and how I tested it.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-guard-lockon-c.jpg" alt="PhysicsRotation turns a locked-on guard toward the target, so back input backpedals." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-guard-lockon-c-dark.jpg" alt="PhysicsRotation turns a locked-on guard toward the target, so back input backpedals." loading="lazy">
</figure>

## Where the guard was before this

In PSEUDO, my third-person action RPG, holding guard already let the character walk: the guard pose plays on the upper body and the legs keep their locomotion, and the guard's slower speed is predicted through a flag in the saved move ([that build log](./2026-12-18-pseudo-guard-walk-upper-body-slot-predicted-speed-saved-move-flag)). The melee stance uses `bOrientRotationToMovement`, so the body always turned toward where it walked. Walking back while guarding therefore meant a 180-degree turn, and the guard then faced away from the enemy it was meant to block.

The dash had solved the same problem earlier. A [lock-on dash](./2026-12-14-pseudo-lock-on-dash-direction-target-frame) within the lock-on range keeps facing the locked target, so back input becomes a backdash. I wanted the guard to follow the same rule, with the same distance threshold:

- **Locked on, guarding, target within range:** keep facing the target whatever the input says. Sideways input strafes, back input backpedals.
- **Beyond the range, or not locked on:** guard movement unchanged, the body turns to its movement.

## One helper for "the lock frame"

The dash already computed "the direction to my lock target, if it's within range". I pulled that into a small helper on the lock-on component so the dash and the guard ask the same question:

```cpp
bool UPseudoLockOnComponent::GetLockFrameForward(float Range, FVector& OutForward) const
{
	OutForward = FVector::ZeroVector;
	const AActor* Owner = GetOwner();
	if (!LockTarget || !Owner)
	{
		return false;
	}
	const FVector ToTarget = LockTarget->GetActorLocation() - Owner->GetActorLocation();
	if (ToTarget.Size() > Range)
	{
		return false;
	}
	OutForward = ToTarget.GetSafeNormal2D();
	return !OutForward.IsNearlyZero();
}
```

The distance is measured actor to actor in 3D, and the result is flattened to a 2D direction. The dash's press logic now calls the helper and gets the same result as before.

The range is a project setting. I added a guard range next to the dash range, and a value of 0 means "use the dash range", which is 1000 cm. So by default there's one threshold for both, with a separate knob in case the guard ever needs its own.

## Why the rotation lives in PhysicsRotation

`UCharacterMovementComponent::PhysicsRotation` is where the movement component turns the character each move, and it's where `bOrientRotationToMovement` is applied. In my movement component it already had overrides: the dash holds its facing, and slides and rails set their own. The guard rule went into the same place:

```cpp
FVector LockForward;
if (GetGuardLockFrame(LockForward))
{
	const FRotator Current = UpdatedComponent->GetComponentRotation();
	const FRotator Wanted(0.f, LockForward.Rotation().Yaw, 0.f);
	if (!Current.Equals(Wanted, 0.01f))
	{
		MoveUpdatedComponent(FVector::ZeroVector, FMath::RInterpConstantTo(Current, Wanted, DeltaTime, RotationRate.Yaw), false);
	}
	return;
}
Super::PhysicsRotation(DeltaTime);
```

`GetGuardLockFrame` is true when all of these hold:

1. The move is a guard move. On the owning client that's its predicted guarding state; on the server it's the guard bit the client sent with the move (a custom compressed flag, the same one that already slows the guard walk).
2. The character is walking or falling.
3. It's in the melee rotation mode (`bOrientRotationToMovement` is on).
4. The lock target is within the guard range.

The order of checks in `PhysicsRotation` ends up like this:

```mermaid
flowchart TD
  M[Each move: PhysicsRotation, owner + server] --> H{dash holding its facing?}
  H -- yes --> X[leave rotation]
  H -- no --> S{slide / rail?}
  S -- yes --> SR[their own facing]
  S -- no --> G{guard move + walking/falling<br/>+ melee + lock target within<br/>guard range?}
  G -- yes --> T[turn to target yaw at RotationRate.Yaw]
  G -- no --> O[engine: orient to movement]
```

A few reasons for doing it here rather than elsewhere:

- **It runs inside the predicted move.** The owner runs it when it simulates the move, and the server runs it on its copy of the same move. Epic's page on [networked movement in the Character Movement Component](https://dev.epicgames.com/documentation/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine?lang=en-US) explains that pipeline of saved and replayed moves.
- **No toggling of `bOrientRotationToMovement`.** Flipping that flag when guard starts and stops would have fought the ranged weapons' rotation mode, which already manages it.
- **The turn speed is the existing Rotation Rate**, 720 degrees per second, the same rate orient-to-movement and the rails use. No new number.

### Each machine uses its own lock target

The dash carries its facing in the press, so the server uses exactly what the client saw. The guard has no press to carry a frame, so each machine reads its own lock target: the owner its choice, the server its validated copy. Right after a lock change the two can briefly disagree. Rotation isn't part of the position correction and doesn't change where the move ends up, so that disagreement can only show on other players' screens, and only for a moment.

### The legs needed nothing

No animation asset changed. The sword locomotion blend space was already 2D, direction by speed, with jog-left, jog-right and jog-backward samples. Since the guard plays on the upper body, the legs pick the strafe or backpedal sample from the anim instance's direction as soon as the body faces the target.

I also chose to face the target while **standing** in guard, not only while moving. Raising a guard while locked on turns you toward the threat, the same way the lock's soft turn does.

## How I tested it

Listen server, one player, on a combat test map with a single frozen dummy. For each case the player was placed at a distance with the camera toward the dummy and the body turned 90 degrees away. Then the script locked on or off, held guard for 0.4 s standing, and held guard plus move input for 1.5 s, sampling from 0.3 s into the move. One run, every case passed:

| Case | Facing error to the target | Movement vs facing |
|---|---|---|
| Locked, 600 cm, back | 0.0 degrees | 180 degrees (backpedal), 600 → 783 cm |
| Locked, 600 cm, left / right | 0.0 degrees | 93–107 degrees (strafe) |
| Locked, 600 cm, forward | 0.0 degrees | 0 degrees, 600 → 417 cm |
| Locked, 800 cm, back | 0.0 degrees | 180 degrees, 800 → 983 cm |
| Standing guard, locked | turned from 90 to 0 degrees in 0.35 s | – |
| Locked, 1300 cm (beyond 1000), back / left | faces its movement (180 / 95 degrees from the target) | 0 degrees |
| Not locked, 600 cm, back / left | faces its movement (180 / 100 degrees) | 0 degrees |
| Lock-on backdash at 600 cm, no guard | unchanged: back section, 600 → 1079 cm | – |

The guarding state was present in every guard sample. A straight strafe slowly opens the distance (600 to 627 cm in 1.5 s), because the input moves along a line, not a circle around the target.

Not tested: an actual blocked hit (the block code wasn't touched, and frozen dummies don't attack), a remote client, and guarding while falling. The server runs the same `PhysicsRotation` from the guard flag and its own lock target, but I only measured the host.

## Adding this to your own character

- **Check your guard with back input.** If the character turns around, your guard faces away from the enemy while backing off.
- **Put the facing rule in `PhysicsRotation`** of your `UCharacterMovementComponent` subclass. Return early with your own rotation when the rule applies, otherwise call `Super`.
- **Key it on something that's in the move**, such as a compressed flag the client already sends for the guard, so owner and server agree on when it applies.
- **Use `RInterpConstantTo` with the component's `RotationRate.Yaw`** so the turn speed matches the rest of your movement.
- **Reuse one "direction to my lock target within range" helper** for every rule that needs it (dash, guard, aiming), so the threshold can't drift between them.
- **Let the lower body do the rest.** A 2D direction-by-speed blend space with strafe and backward samples gives the backpedal for free once the body faces the target.

## Questions left open

Past 10 m the free rule takes over, so walking back while guarding turns the body around at the threshold, the same as the dash. I haven't decided whether a guard should keep facing the target at any lock distance. The same goes for the standing turn: it turns to the target even when you're not moving, and that may be better only while moving.
