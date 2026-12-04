---
title: "Combat Camera Effects in UE5 Multiplayer Without Stuck Values: Attack Punch, Perfect-Moment Zoom, Heavy-Hit Roll, Finisher Angle and Boss Pull-Back as Local Pulses Rebuilt Every Frame in the Player Camera Manager"
description: "How I added seven combat camera techniques to a UE5 third-person action game (attack-direction punch, hit stop, a short zoom on perfect moments, a roll on heavy hits, a side angle on finishers, a pull-back for large boss attacks, a dash FOV kick and a blur plus chromatic aberration post process) so that they run only on the local machine, never leave the FOV or arm length drifting, switch off per camera mode, and cost about 0.04 ms."
date: 2026-12-06
publishAt: 2026-12-06
workedOn: 2026-11-07
track: "Camera"
category: "Build Logs"
sidebar: "Combat Camera Pulses"
image: /blog/pseudo-combat-cam-c.jpg
outline: deep
tags: [UE5, Camera, Game Feel, Post Process, Multiplayer, GAS]
---

# Combat Camera Effects in UE5 Multiplayer Without Stuck Values: Attack Punch, Perfect-Moment Zoom, Heavy-Hit Roll, Finisher Angle and Boss Pull-Back as Local Pulses Rebuilt Every Frame in the Player Camera Manager

PSEUDO's camera already had modes (idle, combat, lock-on, sprint, aim) and a kick when the player gets hit. What it lacked was the small camera moves that make your own attacks land: a push on a hit, a short zoom on a perfect dodge, a lean on a heavy blow. I added seven of them in one pass. One rule holds them together: every effect is a short pulse that lives only on the local machine, and the camera is rebuilt every frame from the mode's base values plus whatever the pulses say. Nothing is ever added to a stored value, so nothing can get stuck. If your FOV sometimes ends up two degrees off after a busy fight, or a zoom fires on the other player's screen too, this is the structure that avoids both.

<figure>
  <img src="/blog/pseudo-combat-cam-c.jpg" alt="A finisher swing with the camera moved to the side and turned back toward the player, lightning around the blade." loading="lazy">
  <figcaption>The finisher angle, held for the shot: the camera slides about 110 cm to the side and turns back so the blow is seen from an angle.</figcaption>
</figure>

## Seven pulses and what fires them

All seven read their values and on/off switches from one data asset. Each has a rise, hold and fall time in real seconds.

| Technique | Fired by | What it moves | Starting value |
|---|---|---|---|
| Attack punch | Own melee hit | A one-push camera shake from the player toward the hit point | 3 cm light, 7 cm heavy |
| Hit stop | Own melee hit (existing) | Montages hold | 0.06 s light, 0.12 s heavy |
| Perfect zoom | Perfect dodge, perfect parry, perfect combo input | FOV | -4 deg |
| Heavy roll | Heavy hit dealt or taken (not guarded) | View roll | 1.5 deg |
| Finisher angle | An attack tagged as a finisher starts | Socket offset sideways and the camera turned back | 110 cm, about 12 deg |
| Boss pull-back | A boss starts a Special or Ultra attack within 3000 cm | Spring arm length | +120 cm |
| Dash FOV kick | Own dash | FOV | +5 deg |
| Big hit post process | Same as heavy roll | A radial blur and chromatic aberration material | blur 0.015, chroma 0.004 |

The triggers are places that already existed: the melee combo ability when it reports hits or starts a node, the dash ability, the gameplay cue that plays a melee hit on the victim, the perfect dodge cue, and the cue that telegraphs an enemy attack. Each one finds the locally controlled player's camera component and asks it for a pulse. None of them creates a new gameplay event.

## Why everything stays on one machine

A camera effect is cosmetic, so it should never travel over the network. Every trigger goes through one lookup that returns the camera component of the *locally controlled* player, and returns nothing on any other machine. A melee hit cue plays on every machine, but only the victim's own machine has a matching local player, so only the victim's camera moves.

The one exception was the perfect parry. The parry is judged on the server, and the attacker's client does not know the result in time. So the server sends one unreliable client RPC to the owning player when a parry is perfect. That is the only new RPC in the change, and losing it costs only a missing zoom.

In testing on a listen server with one client, I read the FOV, roll, arm length, socket offset and camera yaw from both machines every tick. For every technique, the machine that did not trigger it stayed exactly at base the whole time.

## Rebuilding the view every frame

The usual way a pulse gets stuck is arithmetic on a stored value: add 5 to the FOV when the dash starts, subtract 5 when it ends, and if the end is skipped (a mode change, an interrupted ability, two pulses overlapping), the 5 stays. I avoided that by never writing the pulses into anything persistent.

The camera component asks the active mode for its base values (arm length, socket offset, FOV) and adds the sum of all running pulses on top, every frame:

```cpp
const FPseudoCombatCameraState Pulses = GetCombatCameraState();
SpringArm->TargetArmLength = Current.ArmLength + Pulses.ArmDelta;
SpringArm->SocketOffset = Current.SocketOffset + FVector(0.f, Pulses.SideOffset, 0.f);
if (Pulses.SideOffset != 0.f || bCameraTurned)
{
	bCameraTurned = Pulses.SideOffset != 0.f;
	const float Turn = FMath::RadiansToDegrees(FMath::Atan2(Pulses.SideOffset, FMath::Max(SpringArm->TargetArmLength, 1.f)));
	Camera->SetRelativeRotation(BaseCameraRotation + FRotator(0.f, -Turn, 0.f));
}
```

The FOV, roll and post process go through the player camera manager's `UpdateViewTarget`, on the final view:

```cpp
OutVT.POV.FOV += State.FOVDelta * UserScale;
OutVT.POV.Rotation.Roll += State.RollDegrees * UserScale;
// The view's settings are rebuilt from the camera each frame: no pulse, no blendable, no pass
OutVT.POV.PostProcessSettings.AddBlendable(BigHitPostMID, 1.f);
```

Because the view's post process settings are rebuilt from the camera each frame, the blendable is only there on frames when a pulse runs. When no pulse runs there is no blendable and no extra pass at all. Each pulse ends at exactly 0, so the sum returns to exactly the base.

Pulses advance on `DeltaRealTimeSeconds`, not game time. A perfect dodge can slow the world to 0.2, and a zoom that ran on game time would stretch five times longer. Measured during that slow motion, the zoom lasted 0.40 s of real time against 0.43 s authored.

After six rounds of mixed play (dashes during perfect moments, heavy hits during a finisher angle, a dash, a perfect dodge, a heavy hit and a boss attack in the same frames), the readout on both machines was FOV 65.000, roll 0.000, arm 520.00, socket 80.00 and camera yaw 0.000 every time.

## Sharing the screen with the hit-taken kick

The player already had a camera shake for hits taken, which I wrote about in [the hit-taken camera kick post](./2026-12-03-pseudo-hit-taken-camera-shake-kick-direction). That shake has its own channel where only the stronger shake plays. The attack punch does not use that channel. Instead, it is skipped while a hit-taken shake runs, and a new hit-taken shake stops the punch and releases the finisher angle. The log showed `attack punch skipped: victim shake running` on three of four tries in the overlap test.

The heavy roll on a hit taken leans to the same side as the kick's own roll, so the two add up instead of fighting. On melee, the punch replaces the weapon's old hit shake; ranged shots keep the old shake and get no punch, so the aim stays put.

## Where an effect is not allowed

Some views must hold their picture. I added two flags on each camera mode asset: one for effects (FOV, roll, post process, punch) and one for framing (side angle, pull-back).

| Mode | Effects | Framing | Why |
|---|---|---|---|
| 2D side view, QTE, dice view | off | off | These views are staged; the hit-taken kick still plays |
| Aim | on | off | Shots follow the camera, so the short aim arm should not move |
| Idle, combat, lock-on, sprint | on | on | |

A pulse that is already running when such a mode starts eases out instead of cutting. The finisher angle is also skipped when the spring arm is already pulled in below 90 % by a wall, and since the spring arm's own collision probes cover the moved end position, a wall met during the pulse still wins.

The game's Camera Shake setting scales the FOV, roll and post process pulses and the punch, with 0 turning them off. The framing moves are not scaled.

## Slow motion, and why most perfect moments do not get it

I wanted the perfect moments to feel slowed, but a slow motion is gameplay, not camera. A perfect dodge already had one: a world time dilation owned by the server with the player exempt, which I described in [the Glitch Time post](./2026-11-25-pseudo-glitch-time-perfect-dodge-slow-motion). That subsystem refuses with more than one player, since one player's slow motion would slow everyone else. So in multiplayer a perfect dodge gets the zoom and no slow, on purpose.

For a perfect combo input or parry I added nothing that touches time. A world slow there would change enemy and cooldown timing. A local montage slow would run the client's combo and hit windows away from the server's, which is the desync the whole combo system is built to avoid. I also rejected slowing enemy meshes locally with `GlobalAnimRateScale`: on a listen host those meshes are the server's, and their notifies drive the hit windows. So those moments get only the zoom.

## The post process pass

The big hit material blurs and splits colour outward from a sharp centre and adds no light, so a heavy hit never flashes the screen. In the comparison below, the outer blocks and the dummy on the left are split while the middle of the screen stays readable.

<figure>
  <img src="/blog/pseudo-combat-cam-01.jpg" alt="The training area from behind the player with no effect applied." loading="lazy">
  <figcaption>Base view, no pulse running.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-combat-cam-02.jpg" alt="The same view during a big hit: the edges are blurred and split into colour fringes while the centre stays sharp." loading="lazy">
  <figcaption>Big hit post process held for the shot (in play it lasts 0.25 s): blur and colour split grow toward the edges.</figcaption>
</figure>

Its cost, measured with the effect held on for a whole run, was +0.04 ms on the post processing pass and no change in total GPU time. In the game it runs for a quarter second per big hit. Across 2,100 frames at 1920x1080 on High, the average frame time was 7.27 ms with the techniques on and 7.26 ms with every one switched off.

## Still open

The perfect dodge ends up at -7.3 deg of FOV, because the dodge cue already had its own shake and the new zoom adds to it; one of the two may need lowering. Only one combo node is tagged as heavy right now, so the heavy roll and the post process fire on the player's side only on that finisher. And a slow on a perfect combo input in single player would be safe for prediction with one player, but it still changes timing, so I left it as a design question.

## Adding pulses like these to your own camera

- Keep a base (from the camera mode or the spring arm's defaults) and a list of running pulses. Each frame, set the camera from base plus the sum of the pulses. Never `+=` a pulse into a stored FOV or arm length.
- Make every pulse a rise / hold / fall curve on real time that ends at exactly 0.
- Find the camera through the locally controlled player only. A cue that plays on every machine is fine as a trigger as long as the lookup returns nothing on the wrong machine.
- Apply FOV, roll and post process in the player camera manager's `UpdateViewTarget`, and add the post process blendable only when a pulse needs it so there is no pass when nothing runs.
- Give each camera mode switches for effects and framing, and ease out running pulses when a mode that forbids them starts.
- To test, log FOV, roll, arm length, socket offset and camera rotation on every machine every tick, then run overlapping triggers and check that all of them return exactly to base.
