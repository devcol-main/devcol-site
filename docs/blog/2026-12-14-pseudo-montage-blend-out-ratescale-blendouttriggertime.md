---
title: "UE5 Montage Blends Out at Half the Clip: How `RateScale` Stretches the Default 0.25 s Blend-Out, Why `OnBlendOut` Raced an Anim Notify, and the `BlendOutTriggerTime` 0 Fix"
description: "A sheathe montage at RateScale 3.2 started blending out at 52 % of the clip, and a draw montage sometimes ended its GAS ability before its anim notify fired. Both come from one rule: a montage's auto blend-out starts BlendOut real seconds before the end. How to find the blend-out start in montage time, why PlayMontageAndWait's OnBlendOut is a bad 'finished' signal, and how BlendOutTriggerTime 0 and bAllowInterruptAfterBlendOut fixed it in UE 5.8."
date: 2026-12-14
publishAt: 2026-12-14
workedOn: 2026-12-13
track: "Montage blend-out on fast clips"
category: "Debugging / Animation & Cloth"
sidebar: "Blend-Out on Fast Montages"
image: /blog/pseudo-sheathe-c.jpg
outline: deep
tags: [UE5, Animation, GAS, Anim Montage, Debugging]
---

# UE5 Montage Blends Out at Half the Clip: How `RateScale` Stretches the Default 0.25 s Blend-Out, Why `OnBlendOut` Raced an Anim Notify, and the `BlendOutTriggerTime` 0 Fix

If a fast [Animation Montage](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-montage-in-unreal-engine) in your UE5 project looks cut short, or an anim notify near its end fires only most of the time, check where the automatic blend-out starts in montage time. The engine starts it when the remaining play time reaches the blend-out time, and that time is in real seconds. At a `RateScale` of 3.2, the default 0.25 s blend-out covers 0.8 s of montage time, which in my sheathe montage was 48 % of the clip. Setting `BlendOutTriggerTime` to 0 made the clip play to its end before blending. The second half of this post is about a related trap: treating `PlayMontageAndWait`'s `OnBlendOut` as "the montage is done" races any notify that sits inside that window.

<figure>
  <img src="/blog/pseudo-sheathe-c.jpg" alt="The auto stow test in PSEUDO: the player with the greatsword drawn, the auto-stow radius drawn as a debug sphere, enemies frozen in the distance." loading="lazy">
  <figcaption>The test setup: the debug sphere shows the radius in which a nearby enemy blocks the auto stow.</figcaption>
</figure>

## Two reports from the same weapon swap

PSEUDO is my third-person action game in UE 5.8.3. The player carries a greatsword and two pistols, and swapping between them is a Gameplay Ability System ability that plays a sheathe montage, then a draw montage. A gameplay event from an anim notify, `Event.Weapon.Swap`, marks the frame where the weapons change hands. If the player stops fighting for a few seconds, the same ability stows the sword on its own ("auto stow"). The [weapon swap build log](./2026-11-15-pseudo-weapon-swap-auto-stow) covers how that was built.

Two things looked wrong:

- **The draw warning.** About once per test session, after drawing the sword from the stowed state, the log said `AM_TB_Greatsword_Draw has no Event.Weapon.Swap notify, swapped at the end`, and the sword appeared at the end of the draw instead of halfway through it.
- **The short sheathe.** During the auto stow, the sheathe montage faded out early. The measured blend-out came at about 0.65 of 1.667 s at rate 4.0, and about 0.84 at rate 3.2. That was only 0.13 to 0.17 s after the swap notify, long before the clip's end.

Both turned out to have the same cause.

## Where the auto blend-out actually starts

In `FAnimMontageInstance::Advance`, a montage starts its automatic blend-out when `GetRemainingPlayTimeToSectionEnd` drops to `BlendOutTriggerTime` or below. When `BlendOutTriggerTime` is -1 (the default), the montage's `BlendOut` time is used. Both values are real seconds, while notify times are in montage time, so you have to convert:

```
blend-out start (montage time) = length - trigger seconds × RateScale
```

My sheathe montage, `AM_TB_Greatsword_Sheath`, never had its blend settings saved to the asset, so it used the defaults: `BlendOut` 0.25 s and `BlendOutTriggerTime` -1. It is 1.667 s long and plays at `RateScale` 3.2 during the auto stow:

- 1.667 - 0.25 × 3.2 = **0.867** montage s, or 52 % of the clip.
- At rate 4.0: 1.667 - 0.25 × 4.0 = **0.667**, or 40 %.

The measured 0.84 and 0.65 match these within one frame. Nothing in my code was stopping the montage. I had checked that first by searching every `Montage_Stop`, `StopAllMontages` and `CurrentMontageStop` call, and none of them run during a stow. An interrupt would also have logged `cancelled=1`, and the stow logged `cancelled=0`. The engine was simply starting a normal blend-out, sized for real time, on a clip that plays more than three times faster than authored.

<figure class="clip">
  <video src="/blog/pseudo-sheathe-v01.mp4" poster="/blog/pseudo-sheathe-v01-poster.jpg" autoplay muted loop playsinline preload="metadata" aria-label="An auto stow after the fix: the sheathe montage plays to its last frame before it blends out."></video>
  <figcaption>An auto stow after the fix: the sheathe plays to its last frame, then blends out.</figcaption>
</figure>

## How `OnBlendOut` lost a notify

The draw warning came from the ability side. `UPseudoGameplayAbility_WeaponSwap` bound the montage task's `OnBlendOut` delegate to `OnMontageFinished`. That handler swapped the weapons immediately if the notify had not fired yet, logged the warning, and ended the ability.

The old draw montage had its swap notify at 1.270 and its blend-out start at 1.667 - 0.1 × 4.0 = 1.267, only 0.003 montage s apart. I tested three ideas before I found the race.

Notifies are not dropped during a blend-out. In `FAnimMontageInstance::HandleEvents` they are still queued while the montage is not interrupted, and an automatic blend-out is a `Stop` with `bInterrupt = false`. That ruled out a lost notify.

The order within one frame is also safe. `UAnimInstance::DispatchQueuedAnimEvents` calls `TriggerAnimNotifies` before `TriggerQueuedMontageEvents`, so when both happen in the same frame, the notify comes first.

The problem is adjacent frames. If the montage position lands in [1.267, 1.270) at the end of frame N, the blend-out event fires in frame N and the ability ends. The notify at 1.270 is crossed in frame N+1, and nobody is listening for it anymore. At 60 fps one frame covers 0.067 montage s at rate 4.0, so about 5 % of draws split the two events. That fits "once in a test".

I had already moved the draw montage's notify to 0.500 for an unrelated reason, which removed this particular race. The code was still wrong for any montage with a late notify, and the fix turned up a real one: the pistols' holster montage, `AM_TB_Pistols_Holster`, has its swap notify at 1.840 and its blend-out start at 1.372 of 1.950. Before the fix, every swap from pistols to sword put the pistols away at the blend-out with the warning.

## The two fixes

**Asset.** On `AM_TB_Greatsword_Sheath` I set `BlendOutTriggerTime` from -1 to 0. With 0, the engine starts the blend-out at the clip's end and blends over the montage's `BlendOut` time (still 0.25 s), holding the last frame. A Tab swap is not affected, because the draw montage cuts the sheathe at its notify. Only the auto stow, which plays the whole clip, sees the change.

**Code.** `OnBlendOut` now calls a new `OnMontageBlendOut()`. It logs the position and, when this step's swap notify is still ahead (notify time ≥ current position), it returns and waits. The notify fires during the blend-out, and `OnCompleted` at the montage's end stays the fallback for a montage that really has no notify.

The independent review of that change found a hole: while the ability waits after the blend-out, a dash or a hit could interrupt the montage, and the task would end without any callback. The ability would then stay active with its swapping tag. `UAbilityTask_PlayMontageAndWait` only sends `OnInterrupted` after a blend-out when it was created with `bAllowInterruptAfterBlendOut = true`. I now create the task with that flag set, and `EndAbility` returns early when `IsEndAbilityValid` is false, because the cancel arrives once from inside the task's own cancel broadcast.

The new log line made the numbers easy to check:

```
[server] AM_TB_Greatsword_Sheath blend-out at 0.908 / 1.667 (swap notify 0.400, done)   <- before
[server] AM_TB_Greatsword_Sheath blend-out at 1.667 / 1.667 (swap notify 0.400, done)   <- after
```

In a one-player PIE test with real input, 18 or more auto stows after the fix all logged `blend-out at 1.667 / 1.667` and ended with `cancelled=0, swapped=1`. In 17 draws the warning did not appear once, with the draw blend-out at 1.269 to 1.299 and the notify at 0.500. The pistol holster logged `waiting for it`, and the swap completed at its notify.

## Checking your own montages

You can do this without my code:

1. For each montage you play with a `RateScale` other than 1, compute `length - trigger × RateScale`, where trigger is `BlendOutTriggerTime`, or `BlendOut` when the trigger is -1. If that is well before the clip's end, the montage is fading out early.
2. List the notifies that drive gameplay (weapon swaps, hit windows, spawn points). Any notify later than that blend-out start can race your "finished" handler. I added a small editor script that prints each montage's blend-out start and flags a notify inside the window. It is worth running whenever clips are retimed.
3. For a fast clip that should play to the end, set `BlendOutTriggerTime` to 0, or use a small `BlendOut`.
4. In your ability, do not treat `OnBlendOut` as "done" if a notify may still be ahead. Wait for the notify, keep `OnCompleted` as the fallback, and create `PlayMontageAndWait` with `bAllowInterruptAfterBlendOut = true`, so an interrupt during the wait still cancels the ability.

One habit came out of this: a warning that shows up "once in a test" right next to a blend-out is almost always a frame-boundary race. Compare the notify time with the blend-out start, both in montage time, before suspecting anything else.

I hit a related problem earlier, when a longer blend-out ended the dash ability before its move was done: [A Longer Montage Blend-Out That Ended the UE5 Dash Ability Early](./2026-11-05-pseudo-dash-pose-blend-out-cuts-dash). The fire ability had a third version of it in [Montage_IsPlaying and the Blend-Out](./2026-11-04-pseudo-fire-blend-out-false-stuck).
