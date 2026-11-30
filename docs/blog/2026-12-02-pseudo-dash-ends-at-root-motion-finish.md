---
title: "Ending a UE5 GAS Dash When the Move Ends, Not When the Montage Does: bStopWhenAbilityEnds, a Stop That Came Back as OnInterrupted, and FlushServerMoves"
description: "How I made the next action start right after a dash in a UE5 GAS listen-server game: end the ability on the root motion task's OnFinish, keep the montage tail with bStopWhenAbilityEnds = false, blend out early only when the player steers, unbind PlayMontageAndWait before stopping the montage so the end is not turned into a cancel, and flush pending moves on the owning client."
date: 2026-12-02
publishAt: 2026-12-02
workedOn: 2026-11-05
track: "Combat"
category: "Build Logs"
sidebar: "Dash Ends With the Move"
image: /blog/pseudo-dash-recovery-c.jpg
outline: deep
tags: [UE5, GAS, Animation, Root Motion, Multiplayer]
---

# Ending a UE5 GAS Dash When the Move Ends, Not When the Montage Does: bStopWhenAbilityEnds, a Stop That Came Back as OnInterrupted, and FlushServerMoves

The dash in PSEUDO moves the character for 0.35 s, but after it the game felt slow: attacks, guards and shots pressed right after the dash were dropped. The dash ability was waiting for its montage to blend out, at 0.40 s for the forward dash and 0.60 s for the others, and while it was active its state tag blocked everything else. If your GAS ability plays a montage and moves the character with a separate root motion task, the fix here applies directly: end the ability when the movement ends, let the montage tail keep playing on its own, and cut it short only when the player is already steering. There is one trap on the way. Stopping your own montage from inside `EndAbility` can come back through `UAbilityTask_PlayMontageAndWait` as an interruption and turn a normal end into a cancel, so unbind the task first.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-dash-recovery-c.jpg" alt="The dash ability waited for the montage blend-out, so attacks and guards after a dash were blocked." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-dash-recovery-c-dark.jpg" alt="The dash ability waited for the montage blend-out, so attacks and guards after a dash were blocked." loading="lazy">
</figure>

The dash rules (distance, invulnerability, cooldown) are on the [Defense wiki page](/wiki/pseudo/systems/defense). This post follows [Bringing Back the Dash Pose](./2026-11-05-pseudo-dash-pose-blend-out-cuts-dash), where a longer blend-out had the opposite effect and ended the dash too early.

## Two clocks in one ability

The dash ability starts two things: a root motion task that moves the character a fixed distance over `DashDuration` (0.35 s), and a montage that plays the dash clip. The ability used to end when the montage blended out. The movement was long finished by then, but the ability was still active for 0.05 to 0.25 s more, and the `State.Dashing` tag it grants blocks attack, guard, fire and another dash.

The montage and the movement have different jobs. The root motion task is the gameplay: distance, timing, invulnerability. The montage is the look, and the tail of the clip after the move is a recovery pose. Tying the ability's life to the look meant the look decided when the player could act.

## Ending on the move, keeping the clip

The ability now ends on the root motion task's `OnFinish`. The montage task is created with `bStopWhenAbilityEnds = false`, so ending the ability does not stop the clip. Only `OnInterrupted` and `OnCancelled` stay bound on the montage task, so another montage starting during the move still cancels the dash as before.

At the end, what happens to the clip depends on the player:

- No movement input: the rest of the clip plays out on its own, so a dash with nothing after it still looks finished.
- Movement input held: the clip blends out in 0.15 s into locomotion (`DashRecoveryBlendOut`, a project setting).
- Cancelled (hit, another montage): the clip stops as before.

```mermaid
flowchart LR
  A["press: pick the section, turn, start root motion and the clip"] --> B["0.35 s: move ends, ability ends, State.Dashing removed"]
  B -->|movement input held| C["clip blends out in 0.15 s"]
  B -->|no input| D["clip tail plays to its own blend-out"]
  B --> E["attack, guard or fire can start the next frame"]
```

"The player is steering" is read from the movement component's current acceleration, on each machine. The owning client reads its own input. The server has the same input from the client's moves (`GetCurrentAcceleration`), so no extra message is needed. The server's montage stop replicates to the other players' copies, and the owner ignores the replicated montage because it is locally controlled. Owner and server agreed in every test run.

## A stop that came back as a cancel

The first test run broke in a way I did not expect. In `EndAbility` I called `CurrentMontageStop` to blend the clip out. The montage task was still listening, saw its montage stop, and fired `OnInterrupted`. My handler for that calls `CancelAbility`. So a normal end became a cancel, the cancel replicated to the server, and the server cancelled its own dash and did not blend the clip out on the other players' screens.

The fix is to remove the task's delegates before stopping the montage. The ability keeps a weak pointer to its montage task for this:

```cpp
// EndAbility of the dash ability
if (UAbilityTask_PlayMontageAndWait* Task = MontageTask.Get())
{
	Task->OnInterrupted.RemoveAll(this);
	Task->OnCancelled.RemoveAll(this);
}
...
if (IsActive() && ASC && Character && GetCurrentMontage() && ASC->IsAnimatingAbility(this) && ASC->GetCurrentMontage() == GetCurrentMontage())
{
	if (bWasCancelled)
		ASC->CurrentMontageStop();
	else if (!Character->GetCharacterMovement()->GetCurrentAcceleration().IsNearlyZero())
		ASC->CurrentMontageStop(GetDefault<UPseudoCombatSettings>()->DashRecoveryBlendOut);
}
```

Any ability that both listens to its own montage task and stops that montage itself has this loop. It is easy to miss because the local result looks right; the damage shows on the server.

## Letting the server finish the move first

Ending the ability on the owning client also ends the root motion source there. The server runs the client's moves a little later. If the end reaches the server before the last move frames do, the server can remove the root motion early and the two machines end the dash in different places.

So the owning client calls `FlushServerMoves` on its movement component before it ends the ability. The pending moves go out first, then the end. In the final runs the distance on the owner and on the server matched to within 0.1 cm.

## Side input gets a roll again

While this was open I also fixed which clip plays. An earlier change had made the forward dash hold a single pose, and left or right input turned the character and played that same pose. The section is now picked from the angle between the dash direction and the facing before the turn:

```cpp
const float FacingDot = FVector::DotProduct(Direction, Character->GetActorForwardVector());
const bool bBackstep = FacingDot < -0.7f;
...
const FName Section = bBackstep ? FName(TEXT("Bwd")) : FacingDot >= 0.7f ? FName(TEXT("Fwd")) : FName(TEXT("Roll"));
```

I used 0.7 instead of cos 45° (0.7071) so a diagonal key press, exactly 45 degrees, is clearly forward. It also matches the existing -0.7 for the back step. The new `Roll` section was appended after the existing sections, so none of the old section start times moved.

## What the tests showed

44 runs on a listen server with one client, with frozen enemies and injected input: host and client, unarmed with no input, forward, both diagonals, left, right and back, as a tap and as a hold, plus a run into the dash and several greatsword cases. A probe recorded the state tags, the montage section and weight, the position and the feet every frame on both machines.

- The ability now ends 0.333 to 0.353 s after the press on the server and 0.333 to 0.351 s on the client. Before, it ended at 0.38 to 0.40 s (forward) and 0.58 to 0.60 s (the others).
- With input held, the blend-out starts one frame after the end and takes 0.13 to 0.145 s, on the owner and on the other machine.
- With no input, the tail plays to the clip's own blend-out.
- An attack pressed 0.02 s after the end starts one frame after the press. A guard pressed right after the end starts one frame later too; before this change it was dropped.
- A second dash is still limited by the 0.6 s cooldown from the press. I did not change that.
- Distance is unchanged at 468 to 473 cm. The worst foot position during the blend-out stayed within what the earlier dash pose work measured.
- The section matched on both machines in all 44 runs.

Still open: a guard held through the dash does not start when the dash ends, because guard has no input buffer by design. The roll's look after a 90 degree turn has only had functional checks.

## Checking your own abilities for this

1. List what your ability's tags block, and when the ability ends. If it ends on a montage event while the gameplay part is finished earlier, the player is blocked for the difference.
2. End on the gameplay task (root motion `OnFinish`, a timer, a notify), and create the montage task with `bStopWhenAbilityEnds = false` if the clip should keep playing.
3. Before stopping your own montage in `EndAbility`, remove your handlers from the montage task's `OnInterrupted` and `OnCancelled`.
4. If the ability ends a root motion move on the owning client, flush the pending moves first.
5. Decide the early blend-out from the movement acceleration, which both the owner and the server already have.
