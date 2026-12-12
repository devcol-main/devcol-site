---
title: "Lock-On Backdash and Side Dashes in UE5: Why Picking the Dash Clip Against the Character's Facing Fails With bOrientRotationToMovement, and Sending the Lock Frame With the GAS Press"
description: "With orient-to-movement on, my UE5 character had already turned toward the stick by the time the dash was pressed, so back + dash played the forward clip and the left/right clips could never be picked. How I read the dash against the direction to the lock-on target instead, why the client sends that frame in the ability's target data rather than the server reading its own lock, and a movement-component flag that holds the facing during the move."
date: 2026-12-14
publishAt: 2026-12-14
workedOn: 2026-11-12
track: "Lock-on dash direction"
category: "Build Logs"
sidebar: "Lock-On Dash Direction"
image: /blog/pseudo-lockon-dash-c.jpg
outline: deep
tags: [UE5, GAS, Lock-On, Movement, Multiplayer]
---

# Lock-On Backdash and Side Dashes in UE5: Why Picking the Dash Clip Against the Character's Facing Fails With bOrientRotationToMovement, and Sending the Lock Frame With the GAS Press

If your UE5 character uses `bOrientRotationToMovement` and you pick a directional dash animation by comparing the input with the actor's forward vector, the backward and side clips will almost never play. The body turns toward the stick before the dash button is pressed, so by then nearly every input points "forward". The answer is a reference direction that doesn't turn with the input. While locked on, PSEUDO now reads the dash against the direction to the target: back is a backdash away from it, left and right are side dashes, forward is forward. This post covers the rule, how it stays identical on the client and the listen server, and the flag that stops the character from turning during the move.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-lockon-dash-c.jpg" alt="Dash clips picked against the direction to the lock target, not the turning body." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-lockon-dash-c-dark.jpg" alt="Dash clips picked against the direction to the lock target, not the turning body." loading="lazy">
</figure>

## Why back + dash played the forward dash

PSEUDO is my third-person action game. The dash is a Gameplay Ability System ability with one montage, `AM_TB_Dash_Evade`, that has five sections: `Fwd`, `Bwd`, `Left`, `Right` and `Roll`. The defense rules (windows, perfect dodge) are on the [defense wiki page](/wiki/pseudo/systems/defense); this post is only about which clip plays and which way the body faces.

The old rule took the angle between the dash direction and the character's facing. That sounds right until you remember the character orients to movement. When the player pulls the stick back in front of an enemy, the body starts turning toward the input at once. By the time the dash button goes down, the input is nearly in front of the body, so back + dash played `Fwd` and turned the character away from the enemy.

Left and right had the same problem in a stronger form. A sideways input turned the body 90 degrees and, by design, played `Roll`. With the facing as the reference, `Left` and `Right` could never be chosen. They need a frame that stays put while the stick moves, and a lock-on target gives you one.

## The rule

While locked on and the target is within 10 m, the dash direction is compared with the flat (2D) direction to the target:

- dot ≥ 0.7: `Fwd`
- dot < -0.7, or no stick input at all: `Bwd`, away from the target
- otherwise the sign of the cross product's Z picks `Right` or `Left`

The 0.7 threshold is the same as in the free dash, so a diagonal press still reads as a clear forward or backward. Beyond 10 m, or without a lock, nothing changed. The range is `LockOnDashRange` (1000 cm) in a project settings class, measured actor to actor in 3D so a target on a ledge above counts by its real distance. Lock-on only exists with the sword or unarmed (drawing the pistols drops the lock), so I needed no extra melee check.

```mermaid
flowchart TD
  P[Dash press, owning client] --> L{Lock target<br/>within range?}
  L -- yes --> F[LockFrameForward = 2D dir to target]
  L -- no --> Z[LockFrameForward = 0]
  F --> S[Target data: direction + time + LockFrameForward]
  Z --> S
  S --> C[Client: pick clip now]
  S --> SV[Server: pick clip when the data arrives]
  C --> R{LockFrameForward set?}
  SV --> R
  R -- yes --> A[Fwd / Bwd / Left / Right against the frame<br/>face the target, hold yaw for Bwd / Left / Right]
  R -- no --> B[old rule against the facing]
```

## Who decides the frame: the client sends it

Letting the server read its own replicated `LockTarget` looks simpler, but it goes wrong near the edges.

The lock-on target reaches the server through a reliable RPC on the lock-on component. The dash press reaches it through the ability system's target data. Nothing orders those two messages, and the server also sees the target's position a little late. If the server computed the frame itself, then right after a lock, or with the target near the 10 m edge, it could pick a different clip than the one the client had already predicted and started playing.

So the client resolves the frame and sends it with the press, in the same target data struct that already carried the dash direction and time:

```cpp
const AActor* Target = LockOn ? LockOn->GetLockTarget() : nullptr;
if (Target)
{
	const FVector ToTarget = Target->GetActorLocation() - Character->GetActorLocation();
	if (ToTarget.Size() <= GetDefault<UPseudoCombatSettings>()->LockOnDashRange)
	{
		Data.LockFrameForward = ToTarget.GetSafeNormal2D();
	}
}
```

Both machines then run the same function on the same data. The owning client runs it immediately and the server runs it when the target data arrives:

```cpp
const FVector Reference = bLockFrame ? LockForward : Character->GetActorForwardVector();
const float FacingDot = FVector::DotProduct(Direction, Reference);
...
if (bLockFrame)
{
	Section = bBackstep ? FName(TEXT("Bwd")) : FacingDot >= 0.7f ? FName(TEXT("Fwd"))
		: FVector::CrossProduct(LockForward, Direction).Z > 0.f ? FName(TEXT("Right")) : FName(TEXT("Left"));
	Character->SetActorRotation(FacingDot >= 0.7f ? Direction.Rotation() : LockForward.Rotation());
	if (FacingDot < 0.7f)
	{
		SetHoldFacing(true);   // cleared when the ability ends
	}
}
```

The server does check the frame against its own lock state, but it only logs a mismatch. The frame picks a clip and a facing and nothing else; the move direction and distance come from the client's press either way and are bounded by the dash distance. Rejecting the frame would desync a predicted animation and gain nothing.

To get the frame into the press, I split the base defense ability's `ComputeDirection()` into `ComputePressData(Data)`, so a subclass can fill more than the direction.

## Holding the facing during the move

The first test run showed one more problem. Even with the right clip, orient-to-movement turned a backdash 36 to 62 degrees toward the held input within 0.25 s.

The obvious fix is to switch `bOrientRotationToMovement` off in the ability and restore it afterwards. I didn't do that. The ranged weapons set their own rotation mode, and a weapon swap in the middle of a dash could be overwritten by the ability restoring the value it saved. Instead, the movement component got one flag, `SetHoldFacing(bool)`. While it is set, `PhysicsRotation` leaves the rotation alone. The dash sets it on both machines for `Bwd`, `Left` and `Right` and clears it when the ability ends. `Fwd` still turns toward its own direction, because the forward pose leans into the move.

## What testing showed

I ran a listen server with one in-process client, enemies frozen and a single dummy left as the lock target. A test script placed the player at 600, 800 or 1300 cm from the dummy, turned the body 90 degrees away from it (so facing and target frame always differed), locked on with the real lock-on input, held a move direction for 0.15 s and tapped dash at 0.08 s. It read the section at 0.25 s and the distance at 0.75 s, in both the client's world and the server's.

| Case | Result |
|---|---|
| Locked within 10 m, back + dash | `Bwd` 10/10 on the host and 10/10 on the client, in both worlds. Distance 600 → 1069-1076 cm. Facing error to the target 0-2° at 0.25 s |
| Locked, left / right / forward | `Left` 2/2, `Right` 2/2, `Fwd` 2/2 per machine |
| Locked, no input | `Bwd` 2/2 per machine |
| Locked at 1300 cm (out of range) | Same as before: back → `Fwd` turning away, left → `Roll` |
| No lock | Unchanged on both worlds |
| Client vs server clip | 32 of 32 client dashes played the same section on the server |
| Corrections | 0 movement corrections inside the 64 dash windows, 0 activation failures, 0 frame mismatches logged |

The lock couldn't be acquired from some angles around that dummy because level geometry blocked the camera, so the test cases avoided those angles.

## Applying this to your own dash

- **Check your reference vector.** If you choose a directional clip with `Dot(Input, GetActorForwardVector())` and the character orients to movement, log the angle at the moment of the press. If it's almost always near 0, your back and side clips are dead.
- **Use a frame that doesn't follow the stick:** the lock target, the camera's yaw, or the facing captured before the input started turning the body.
- **Send the frame with the activation** if anything about it depends on state that replicates separately. The client and the server must pick the same clip from the same data.
- **Hold the facing with a flag your movement component checks**, not by toggling the rotation settings that other systems also own.

## Still open

- Side dashes travel in a straight line along the input and keep their starting yaw, so after a 450 cm side dash at 6 m the body ends about 38° off the target. An arc around the target would need the target's position on both machines.
- A locked-on forward dash turns to its own direction, up to 45° off the target. Facing the target might read better.
- Without a lock, back + dash in combat still turns away and plays `Fwd`.
- The server works with a quantized copy of the direction and frame, so a press exactly on the 0.7 threshold could in theory pick a different clip there. That was already true of the direction before this change.

The lock-on itself is covered in [Lock-On That Only Picks What the Camera Shows](./2026-11-29-pseudo-lock-on-screen-space-targeting), and how the dash ends when its move ends in [Ending a UE5 GAS Dash When the Move Ends](./2026-12-02-pseudo-dash-ends-at-root-motion-finish).
