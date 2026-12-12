---
title: "A Predicted Hold-Jump Glide in UE5: a Custom Saved-Move Flag (`FLAG_Custom_1`), a Fall Cap in `NewFallVelocity`, GAS Stamina Drain, and the 0.5 s Server Grace That Removed 18 Corrections"
description: "How I built a hold-to-glide in UE5 that the client predicts and the listen server re-simulates with zero corrections: the glide state rides in each CharacterMovement saved move instead of an RPC, the fall speed is capped in NewFallVelocity, stamina drain and regen are server-applied periodic Gameplay Effects with tag inhibition, and a short server grace fixes the corrections when stamina runs out under lag."
date: 2026-12-14
publishAt: 2026-12-14
workedOn: 2026-11-12
track: "Glide and stamina"
category: "Build Logs"
sidebar: "Hold-Jump Glide and Stamina"
image: /blog/pseudo-glide-c.jpg
outline: deep
tags: [UE5, Character Movement, GAS, Multiplayer, Movement]
---

# A Predicted Hold-Jump Glide in UE5: a Custom Saved-Move Flag (`FLAG_Custom_1`), a Fall Cap in `NewFallVelocity`, GAS Stamina Drain, and the 0.5 s Server Grace That Removed 18 Corrections

If you want a held button to change how a character falls in a networked UE5 game, put the "held" state into CharacterMovement's saved moves, not into an RPC. Each move then carries its own copy of the input, and the server re-simulates exactly what the client predicted. That is how the glide in PSEUDO works: hold Jump while falling and the fall speed is capped at 300 cm/s while stamina drains. The one remaining correction source was stamina running out, because the server and the client learn about an empty bar at different times. A 0.5 s server grace took that from 18 corrections per glide to 0.

<figure>
  <img src="/blog/pseudo-glide-c.jpg" alt="The host gliding in a test map, arms raised, with the yellow stamina bar under the health bar at about three quarters." loading="lazy">
  <figcaption>The host mid-glide. The new yellow stamina bar under the health bar is at about 75 %.</figcaption>
</figure>

## What the glide does

PSEUDO is my third-person action game, built in UE 5.8 for a listen server. The glide rules:

- Hold Jump while falling and the fall speed is capped at 300 cm/s.
- Gliding drains stamina at 35 per second. At 0 stamina, or on release, the character falls normally.
- Stamina regenerates at 20 per second, starting 1 s after the last use, and never while any stamina use is active.
- The arm boosters from the jump start keep firing while gliding.
- The rise of a jump is never slowed and costs nothing. The glide only applies on the way down.

Stamina already existed as an attribute in the game's resource attribute set, but nothing used it before this. A temporary yellow bar under the health bar shows it.

## Why the glide input is a saved-move flag

A first idea is a Server RPC, "start gliding" and "stop gliding". That breaks on prediction. The client simulates every move locally and keeps it in a buffer; the server simulates the same moves when they arrive. An RPC travels separately from those moves, so the server can apply it a move too early or too late, and the client's replay after a correction can't know where in the move stream it belonged. Both lead to corrections. The engine's [networked movement](https://dev.epicgames.com/documentation/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine?lang=en-US) model is built around saved moves for this reason.

The engine's own jump flag didn't fit either. `bPressedJump` is cleared by `ClearJumpInput` after `JumpMaxHoldTime`, which is 0 in my project, so it doesn't represent a hold.

So the glide gets its own compressed flag. My saved move class stores `bWantsGlide` in `FLAG_Custom_1`, and `UpdateFromCompressedFlags` restores it on the server. The flag is set in `ControlledCharacterMove`:

```cpp
void UPseudoCharacterMovementComponent::ControlledCharacterMove(const FVector& InputVector, float DeltaSeconds)
{
	if (CharacterOwner && CharacterOwner->IsLocallyControlled())
	{
		bWantsGlide = bGlideInputHeld && PseudoStamina::GetStamina(GetOwnerASC()) > 0.f;
	}
	Super::ControlledCharacterMove(InputVector, DeltaSeconds);
}
```

The placement matters. When the client receives a correction, it replays its saved moves, and the replay sets `bWantsGlide` from each saved move. If I set the flag in `TickComponent` before `Super`, the replay would overwrite it in between. `ControlledCharacterMove` runs after the replay, so the new move gets the current input.

The input side is small. The player character's ability press and release handlers call `SetGlideInput` for the jump input tag before doing anything else. Whatever the press turned into (a jump, a double jump, a break-fall, a jump off a ladder), holding the key glides. The jump ability itself didn't change.

## The gliding test and the cap

Each move, on both machines, decides whether the character is gliding:

```cpp
bool UPseudoCharacterMovementComponent::ShouldGlide(float DeltaSeconds)
{
	if (!bWantsGlide || !IsFalling() || Velocity.Z >= 0.f || HasAnimRootMotion() || CurrentRootMotion.HasOverrideVelocity())
	{
		return false;
	}
	return !CharacterOwner->HasAuthority() || ServerAllowsGlide(DeltaSeconds);
}
```

Root motion and root motion sources are excluded, so a mantle, a dash or a hit reaction keeps its own velocity. On the client the flag alone decides, because a replay has to give the same answer as the first run, and stamina may have changed in between. The server adds its own stamina check, which the next section is about.

The cap lives in `NewFallVelocity`:

```cpp
FVector Result = Super::NewFallVelocity(InitialVelocity, Gravity, DeltaTime);
const float MaxFall = GetDefault<UPseudoTraversalSettings>()->GlideMaxFallSpeed;
if (bGliding && DeltaTime > 0.f && Result.Z < -MaxFall)
{
	const float Brake = GetDefault<UPseudoTraversalSettings>()->GlideBrakeDecel;
	Result.Z = Brake > 0.f && InitialVelocity.Z < -MaxFall ? FMath::Min(-MaxFall, InitialVelocity.Z + Brake * DeltaTime) : -MaxFall;
}
```

If the character is already falling faster than the cap (holding Jump late in a long fall), it brakes at 4000 cm/s² instead of stopping in one frame. The same code runs on both machines, so the brake is as deterministic as the clamp.

## Stamina as three Gameplay Effects

Stamina changes only on the server, through the Gameplay Ability System:

- **Regen**: an infinite periodic effect, +2 every 0.1 s. It has ongoing tag requirements that ignore `State.Stamina.InUse` and `State.Stamina.RegenDelay`, so it is inhibited while either tag is present. `PeriodicInhibitionPolicy = ResetPeriod` restarts the period when the inhibition lifts.
- **Glide drain**: an infinite periodic effect, -3.5 every 0.1 s. It grants `State.Gliding` and `State.Stamina.InUse`.
- **Regen delay**: a 1 s duration effect, one stack refreshed per use, that grants `State.Stamina.RegenDelay`.

Periodic effects are not predicted, but nothing here needs to be. The movement prediction only reads the replicated stamina value. Making "in use" a generic tag means any later stamina cost, such as a dash, can block regen the same way and apply the same delay.

The server starts and ends the drain from its movement simulation, in `UpdateCharacterStateAfterMovement`, whenever its own gliding state changes. Because the server's gliding state follows the client's moves in order, the stamina paid matches the glide time the server accepted. The drain also ends correctly on landing, release, root motion or an empty bar without any extra message. `EndPlay` removes a running drain, because the ability system component lives on the player state and outlives the pawn.

One fix came out of this. Periodic effects change the attribute's base value. Without a clamp, regen at full stamina kept raising the base above the maximum while the displayed value stayed clamped, and a later drain showed no change for seconds while it ate through the hidden surplus. Clamping Stamina and Mana in `PreAttributeBaseChange` fixed it.

The boosters use the replicated `State.Gliding` tag. Simulated proxies don't run the glide movement, but every machine has the tag. Each one spawns the arm booster effect on two sockets and starts the next burst from `OnSystemFinished` while the tag is on, so no timer is involved.

## The corrections when stamina runs out

With all of that in place, the glide was correction-free until stamina reached 0 under lag. The server applies the drain, so it reaches 0 first. The client learns about it one network trip later, and the server reads the client's moves another half trip after that. In that gap the client keeps sending moves with `bWantsGlide` set, because its own stamina still shows a little left. If the server refuses to glide those moves, the positions differ and the server corrects the client.

The fix is a short grace on the server:

```cpp
bool UPseudoCharacterMovementComponent::ServerAllowsGlide(float DeltaSeconds)
{
	if (PseudoStamina::GetStamina(GetOwnerASC()) > 0.f)
	{
		GlideOverdraftTime = 0.f;
		return true;
	}
	GlideOverdraftTime += DeltaSeconds;
	return GlideOverdraftTime <= GetDefault<UPseudoTraversalSettings>()->GlideServerGrace;
}
```

With 100 ms of emulated lag each way, one glide that ran stamina to 0 produced **18 corrections with the grace at 0, and 0 with 0.5 s**. The cost in cheating terms is bounded: a modified client can glide at most 0.5 s past an empty bar. The opposite case can't mismatch. If the server has regenerated stamina but the client still sees 0, the client doesn't set the flag, so neither side glides.

## Test results

The tests ran on a listen server with one in-process client, enemies frozen and fall damage raised for the run. A test script dropped the character from 1500 to 3000 cm, held Jump, and recorded vertical speed, stamina, the gliding tag and the booster components every frame on both worlds. Corrections were counted from the movement log between per-case markers.

| Case | Fastest glide fall (own / server) | After release or at 0 | Corrections |
|---|---|---|---|
| Host, 1.5 s hold | -300 / -300 cm/s | -1113 cm/s after release | 0 |
| Client, 1.5 s hold | -300 / -300 | -1099 | 0 |
| Host, hold until empty | -300 / -300 | empty at 3.79 s, then normal fall while still held | 0 |
| Client, hold until empty | -300 / -300 | empty at 3.88 s | 0 |
| Jump from the floor, held | -300 / -300, rise of 463 cm/s untouched | - | 0 |
| Double jump, then hold | -300 / -300 | - | 0 |
| Client, 100 ms lag | -300 / -300 | -1110 | 0 |
| Client, 100 ms lag, until empty | -300 / -300 | server glide ended 4.86 s, inside the grace | **0** |
| Same with grace 0 | -300 / -300 | empty at 4.57 s | **18** |

The clean rates were the empty runs: about 2.9 s from 100 to 0, so 34 to 35 per second, and regen at 20.0 to 20.2 per second starting a little over 1 s after the glide ended. With 100 ms lag the client's stamina bar trailed the server by at most 7 points. An air mantle with Jump held still grabbed the ledge and ended on top, on both machines.

## Doing the same in your project

1. Give the held input its own saved-move flag (`FLAG_Custom_0` to `_3`), set it in `ControlledCharacterMove`, and read it back in `UpdateFromCompressedFlags`.
2. Decide the state per move in `UpdateCharacterStateBeforeMovement`, from the flag and movement state only, so a replay gets the same answer.
3. Apply the effect inside a physics function both sides run, such as `NewFallVelocity`.
4. Keep any server-only resource check tolerant for one round trip, or simulate the resource inside the moves.
5. Run the resource on the server with periodic effects and inhibition tags, and clamp base values in `PreAttributeBaseChange`.

## Still open

- The booster is the jump-start burst chained, so it flickers about every 0.5 s per arm. A looping effect would look calmer.
- There is no glide pose yet; the body plays the normal fall.
- A press right after walking off a ledge is still a coyote-time jump, then the hold glides.
- A glide lands at 300 cm/s, so while stamina lasts a held Jump avoids fall damage and the break-fall completely. I haven't decided whether that's intended. The current fall damage rules are in [coyote time and fall damage](./2026-11-19-pseudo-coyote-time-fall-damage-break-fall).
- Not tested yet: a client in a separate process, and gliding during the perfect-dodge slow motion, where the cap is in world-time cm/s.
