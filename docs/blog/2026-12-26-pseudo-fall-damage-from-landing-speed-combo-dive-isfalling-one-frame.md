---
title: "Fall Damage on Flat Ground After a Forced Dive in UE5: Landing Speed Read as a 29 m Fall, and an IsFalling Check One Frame Too Early"
description: "A greatsword ground smash in my UE5 game sometimes cost the player 40 % of their health on flat ground. Fall height was derived from the landing speed (v²/2g) whenever no fall reference existed, and the smash's 2400 cm/s dive read as a 2939 cm fall. The reference was only set when CharacterMovement->IsFalling() was true at the combo node's start, and when the smash followed the rise by exactly one frame the character was still walking. The fix sets the reference when an upward rise starts from the ground."
date: 2026-12-26
publishAt: 2026-12-26
workedOn: 2026-12-22
track: "Ground smash fall damage"
category: "Debugging / Movement & Combat"
sidebar: "Smash Fall Damage"
image: /blog/pseudo-smash-fall-c.jpg
outline: deep
tags: [UE5, GAS, Character Movement, Combat, Debugging]
---

# Fall Damage on Flat Ground After a Forced Dive in UE5: Landing Speed Read as a 29 m Fall, and an IsFalling Check One Frame Too Early

If your fall damage works out the height from the landing speed, any move that drives the character down fast will look like a long fall. The usual guard is a "fall reference": a starting height recorded when the character leaves the ground, so the real drop can be measured. In PSEUDO, my UE5 action game, a greatsword combo that launches the player and smashes back down sometimes skipped that reference, and the player took 40 % of their health on flat ground. The cause was a check of `CharacterMovement->IsFalling()` at the start of the combo step, one frame before the character actually left the ground. Setting the reference when the rise starts, instead of when the movement mode says "falling", fixed it.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-smash-fall-c.jpg" alt="With no fall reference, the smash's 2400 cm/s dive was read as a 2939 cm fall and cost 130 HP." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-smash-fall-c-dark.jpg" alt="With no fall reference, the smash's 2400 cm/s dive was read as a 2939 cm fall and cost 130 HP." loading="lazy">
</figure>

## A combo that sometimes hurt its own user

The combo is heavy attack, then a charged launcher (hold the heavy button past 0.9 s to reach charge level 2), then a ground smash. The launcher lifts the player with a root motion force, and the smash drives them back down. Most of the time it did nothing to the player. Then one repetition would cost 130 HP, 40 % of 325, with no enemy anywhere near. It reproduced on a combat test map in PIE with one player: hold the charge, repeat.

The game's fall damage rules are in an earlier post, [Coyote Time, Fall Damage and a Break-Fall Landing](./2026-11-19-pseudo-coyote-time-fall-damage-break-fall): nothing up to 500 cm, rising to the 40 % cap at 1500 cm. When a combo launches the player, the combo records a fall reference so the landing is measured from the highest point of the air move. Without a reference, the landing code falls back to the landing speed.

## Following the numbers in the log

The damage log made the first two hypotheses quick to settle. It read `fall damage 130.0 (2939 cm, 40 % of 325)`, so it was a fall, not a hit from an enemy or from the smash's own area attack.

The 2939 cm came straight from the smash. It moves about 600 cm in 0.25 s, so it lands at around 2400 cm/s, and turning that speed into a height with v² / 2g gives 2939 cm. The landing code was treating the dive as a 29 m drop. That only happens when no fall reference exists.

So the question became why the reference was missing some of the time. A log from one play session with 12 smashes showed it: the line that announces a new fall reference was there in the 7 harmless ones and absent in the 5 that hurt. The pattern was the number of frames between the start of the rise and the start of the smash. With exactly one frame between them, all 5 cases took damage. With two or more frames, none of the 7 did. Running the old code again with injected input gave 8 damaging smashes out of 12, all of them one-frame cases.

## Why the reference depended on a single frame

The combo ability noted an air move, which sets the fall reference, at the start of a combo node, but only if `CharacterMovement->IsFalling()` was true at that moment. The launcher starts its rise just before charge level 2 hands over to the smash. When the smash starts one frame later, the root motion force has been applied but the character has evidently not left the walking mode yet. I infer that from the missing reference line; the movement mode itself isn't logged. With `IsFalling()` false, no reference was set, and the smash's landing went through the speed fallback.

With two or more frames in between, the character was already falling when the smash node started, and everything worked. That made the bug depend on frame timing, which is why it looked random.

## The fix: the reference belongs to the rise

The rise is the moment that matters, so the reference now starts there. When the combo starts an upward rise from the ground, it records the current height as the combo's fall reference. That reference survives the take-off, and the landing component raises it every tick to the highest point reached. After the fix the smash's landings measured 48 to 90 cm, far under the 500 cm threshold.

Real falls still hurt, because the reference is the highest point, not the take-off point. There was no header or asset change; the edit is in one function of the combo ability.

## What the test runs showed

I ran it in PIE on the same map with one player and injected heavy-attack input, with frame caps of 30, 45, 60, 75 and 90, and no god mode after the fix. The before run used god mode so it could keep going after the damage.

| Case | Before | After |
|---|---|---|
| 12 smashes, rise started | 8, all one frame before the smash, all 2939 cm and 130 damage | 9 (7 one-frame, 2 two-frame), 48 to 90 cm, 0 damage |
| 12 smashes, rise skipped (the smash starts first and stays on the ground) | 4, no fall | 3, no fall |
| Smash on an enemy, full rise | not run | 297 cm, 0 damage |
| Launcher only / launcher with air attacks / jump with the smash | not run | 288 / 240 / 289 cm, 0 damage |
| Launcher, then moved 1000 cm higher | not run | 1287 cm, 102.3 damage |
| Plain 1000 cm drop | not run | 1011 cm, 66.4 damage |

The last two rows are the important ones for a fix like this: a real fall after a launch still counts from its highest point, and a plain drop is unchanged.

One caveat about the frame caps. The measured frame rate was about 40 fps (23.6 to 28 ms per frame) for every cap from 45 to 90, and about 32 fps for the 30 cap, so the caps above 40 did nothing. 60 fps and above isn't tested, and at 30 fps both versions skipped the rise. I don't expect a rate-dependent failure now, because the reference is set in the same call that starts the rise and waits up to 0.5 s for the take-off.

## Checking your own fall damage

You may have the same problem if your game derives fall height from landing velocity whenever no take-off height is known, and you have moves that push the character down with root motion or forces: dives, ground pounds, slams, dash attacks off a ledge.

- Log the computed fall height and whether a reference existed for every damaging landing. A height that matches v² / 2g of the move's own speed is the giveaway.
- Look for places where the reference depends on the movement mode at a specific moment (`IsFalling()` at an ability or node start). Root motion forces and launches can take a frame to change the mode.
- Set the reference at the event that starts the air move, before the body leaves the ground, and raise it to the highest point while airborne.
- Repeat charge or combo moves many times when testing, and read the measured frame time, not the frame cap. A one-frame window can hide behind a cap that isn't being reached.

A side note from the same session: god mode in my combo test harness hid the health loss completely, so the landing log's dangerous-landing lines need checking as well as the health bar.
