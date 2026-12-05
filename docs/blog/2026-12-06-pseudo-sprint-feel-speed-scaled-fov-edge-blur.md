---
title: "A Sprint That Feels Fast in UE5 Without Motion Blur Settings: Speed-Scaled FOV, Edge Blur and Speed Lines in One Post Process Material, Local to the Player and Eased on Real Time"
description: "How I replaced a fixed +20 degree sprint FOV in a UE5 third-person game with a sprint feel scaled by actual speed: a wider FOV, a radial blur only at the screen edges and faint speed lines, all from one post process material instance shared with the hit effect, driven by the sprint gameplay tag and horizontal speed, eased in real time, never shown on other players' screens, and costing about 0.05 ms."
date: 2026-12-06
publishAt: 2026-12-06
workedOn: 2026-11-07
track: "Camera"
category: "Build Logs"
sidebar: "Speed-Scaled Sprint Feel"
image: /blog/pseudo-sprint-feel-c.jpg
outline: deep
tags: [UE5, Camera, Post Process, Game Feel, Materials, Multiplayer]
---

# A Sprint That Feels Fast in UE5 Without Motion Blur Settings: Speed-Scaled FOV, Edge Blur and Speed Lines in One Post Process Material, Local to the Player and Eased on Real Time

PSEUDO's sprint used to widen the field of view by a fixed 20 degrees the moment the sprint state turned on, even when the player held the sprint key while standing still. I wanted a sprint that feels fast because of how fast you are actually going: a slightly wider view, blur only at the edges of the screen, and light speed lines, all growing with speed and all only on the sprinting player's own screen. The engine's motion blur and every global blur setting stay untouched. The approach: compute one 0-to-1 "sprint feel" value from the sprint tag and the horizontal speed, ease it in real time, and feed it into the FOV and into the same post process material the combat camera already uses. If you want speed feedback without touching `r.MotionBlur` or project-wide settings, this is a small, measurable way to do it.

<figure>
  <img src="/blog/pseudo-sprint-feel-c.jpg" alt="The host at full sprint toward a row of enemies: a wider view, the floor near the corners softened, faint streaks in the upper corners." loading="lazy">
  <figcaption>The host at full sprint: the FOV is 73 instead of 65, the floor near the corners is softened and the centre stays sharp.</figcaption>
</figure>

## From a sprint tag and a speed to one number

The sprint is a gameplay ability that sets a sprint gameplay tag, predicted on the owning client. The camera component reads two things each frame on the locally controlled pawn: whether that tag is present, and the pawn's horizontal speed. The speed maps linearly to a target between 0 and 1: 0 at 500 cm/s, which is the armed run speed, and 1 at 690 cm/s, just under the armed sprint speed of 700. If the active camera mode does not allow combat effects, the target is 0.

```cpp
if (ASC && AreCombatEffectsAllowed() && ASC->HasMatchingGameplayTag(PseudoGameplayTags::State_Sprinting))
{
	const float Speed = GetOwner()->GetVelocity().Size2D();
	Target = FMath::GetRangePct(CombatData->SprintFeelStartSpeed, FMath::Max(CombatData->SprintFeelFullSpeed, CombatData->SprintFeelStartSpeed + 1.f), Speed);
	Target = FMath::Clamp(Target, 0.f, 1.f);
}
const float Seconds = Target > SprintFeelAlpha ? CombatData->SprintFeelRiseTime : CombatData->SprintFeelFallTime;
SprintFeelAlpha = FMath::FInterpConstantTo(SprintFeelAlpha, Target, RealDeltaTime, 1.f / FMath::Max(Seconds, KINDA_SMALL_NUMBER));
```

The value then moves toward the target at a capped rate: up over 0.35 s, down over 0.3 s, in real time so a slow-motion moment does not stretch it. `FInterpConstantTo` lands exactly on the target, so the value reaches exactly 0 after a sprint and never stays at 0.001.

The tag alone was the old problem: holding sprint while standing gave a full effect. In the test, holding the sprint key while standing still gave FOV 65.00 and a value of 0, and walking with the stick at 0.45 (472 cm/s) gave 0 as well. From there it graded smoothly: 0.36 at 577 cm/s, 0.76 at 630, and 1.0 at 682.

The weapon-stowed sprint (1050 cm/s, with a stowed run of 750) is above the full-speed point, so a stowed sprint is always at full. That was a choice I left open: moving the full-speed point up to about 1000 would make an armed sprint sit around 0.4 and give stowed sprints a stronger feel.

## Three outputs from one value

| Part | What it does at full speed | Off switch |
|---|---|---|
| FOV | +8 deg (65 to 73) | one bool in the camera data asset |
| Edge blur | Radial blur with its own mask: 0 inside a third of the way to the edge, full at 0.7 | one bool |
| Speed lines | Thin wedges in 72 slots around the screen, about half filled, running outward in real time, starting 0.45 screen heights from the centre | one bool |

The FOV is added after the combat camera pulses have been clamped to their maximum, so a dash during a sprint still kicks its full 5 degrees on top: in testing the FOV went 73 to 78 and back to 73.

I also turned the sprint camera mode's own FOV from 85 back to 65, the same as idle. The old sprint view was that fixed +20; it is now replaced by the speed-scaled +8. Raising the sprint FOV in the data asset gives more, and it still scales with speed. Raising the mode's FOV again would not.

## Sharing one material and one pass

The combat camera already had a post process material for big hits (blur and colour split from a sharp centre), applied as a blendable on the local view only when needed. I wrote about that system in [the combat camera pulses post](./2026-12-06-pseudo-combat-camera-pulses-local-no-stuck-values). Instead of a second material, I added the edge blur and speed lines as parameters to the same material, with the edge blur added to the big hit's blur offset using the same six samples. Sprint and big hit share one dynamic material instance, so there is one post process pass when either runs and none when neither runs:

```cpp
if (Blur <= 0.f && Chroma <= 0.f && EdgeBlur <= 0.f && Lines <= 0.f)
{
	return; // no blendable, no pass
}
BigHitPostMID->SetScalarParameterValue(EdgeBlurName, EdgeBlur);
BigHitPostMID->SetScalarParameterValue(LinesName, Lines);
```

My first values (blur 0.02, mask from 0.28 to 0.6) left visible six-sample ghosts on enemies at the side edges in screenshots. Moving the mask out to 0.33 to 0.7 and lowering the blur to 0.018 removed them, and I raised the lines from 0.1 to 0.12. The lines add a little light toward white; nothing else adds light, so the centre of the screen keeps its contrast.

<figure>
  <img src="/blog/pseudo-sprint-feel-01.jpg" alt="The host standing still in the same spot: FOV 65, no blur, every edge sharp." loading="lazy">
  <figcaption>The same spot standing still, for comparison: no blur and the normal field of view.</figcaption>
</figure>

## Only on the sprinting player's screen

Nothing here is replicated. The camera mode component ticks only for the locally controlled pawn, and the camera manager adds the effect only for its own local controller and its own pawn's view. Another player sprinting past you changes nothing on your screen. Across about 14,000 frames of sprint, dash and overlap runs on both a listen-server host and a client, the machine that was not sprinting kept FOV 65.00 and every effect value at 0 on every frame.

<figure>
  <img src="/blog/pseudo-sprint-feel-02.jpg" alt="The host's screen while the client is at full sprint: normal field of view and no blur." loading="lazy">
  <figcaption>The host's screen at the moment the client is at full sprint: base view, nothing applied.</figcaption>
</figure>

## How it ends, and why nothing sticks

I started and stopped the sprint 48 times, half on the host and half on the client, ending it by releasing the key, attacking, dashing and jumping. Every one returned to FOV 65.000 with all effect values at 0. A plain release reached base in 0.30 to 0.33 s: the 0.3 s fall plus the frame in which the tag leaves.

The other endings take longer because the game rules end the sprint later. An attack or a dash ends the sprint, and the effect falls after that. A jump does not end a sprint at all; the feel stays in the air at the air speed and goes when the key is released. If the sprint key is still held when a dash ends, the sprint starts again and the effect rises back to its value.

## What it costs

At 1920x1080 on High with VSync off, I ran a fixed route (sprint forward 2.5 s, back 2.5 s) for 30 s with the three sprint switches on and then off, twice each, and also held the effect at full while standing.

| Run | Avg ms | p95 | p99 | GPU avg |
|---|---|---|---|---|
| Route, off | 7.09 | 8.41 | 9.28 | 6.17 |
| Route, on | 7.15 | 8.44 | 9.31 | 6.22 |
| Standing, held off | 6.93 | 8.13 | 8.62 | 6.01 |
| Standing, held at full | 6.99 | 8.23 | 8.85 | 6.07 |

The sprint feel costs about 0.05 to 0.09 ms on average and 0.05 ms on the GPU. One "on" route run had two frames over 16.6 ms; its repeat and every other run had none, so I treat it as a one-off hitch.

## Open questions

The speed lines are thin wedges and read faintly against the bright sky of the test map. On a darker level they will likely stand out more, and they need to be judged there in motion. The material still carries the name of the hit effect even though it now holds the sprint parameters too; a rename to something like a combat camera material is due.

## A speed-scaled sprint effect for your own game

- Drive the effect from the sprint state *and* the actual horizontal speed, mapped to 0-1 between your run and sprint speeds. The state alone fires while standing still.
- Ease the value at a capped rate with `FInterpConstantTo` on real delta time, so it ends exactly at 0 and is not stretched by time dilation.
- Apply the FOV in your player camera manager and the blur and lines as a post process blendable on the local view only. Skip the blendable when every value is 0 so there is no pass.
- Mask the blur by distance from the screen centre so the player and the target stay sharp, and check screenshots for ghosting from a low sample count at the edges.
- Measure with a fixed route and the effect on and off, and with the effect held at full while standing, so you see its cost without movement noise.
