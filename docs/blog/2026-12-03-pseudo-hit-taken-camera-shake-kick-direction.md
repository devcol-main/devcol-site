---
title: "A UE5 Camera Shake for Hits Taken That Feels Like Weight, Not Jitter: a One-Push Kick Pattern, One Shake Channel, and a Push Measured From the Player, Not the Camera"
description: "How I replaced a jittery hit-taken camera shake in a UE5 third-person action game: a custom shake pattern that pushes once and settles instead of oscillating, strength picked by hit tier instead of damage, one victim channel where only the stronger shake plays so hits and reactions never stack, and a push direction converted into camera space from the player's position, because measured from the camera every attacker looked like it was in front."
date: 2026-12-03
publishAt: 2026-12-03
workedOn: 2026-11-05
track: "Camera"
category: "Build Logs"
sidebar: "Hit-Taken Camera Kick"
image: /blog/pseudo-camera-kick-c.jpg
outline: deep
tags: [UE5, Camera, Camera Shake, Game Feel, Multiplayer]
---

# A UE5 Camera Shake for Hits Taken That Feels Like Weight, Not Jitter: a One-Push Kick Pattern, One Shake Channel, and a Push Measured From the Player, Not the Camera

Getting hit in PSEUDO shook the camera, but it read as jitter: about eight small oscillations in a third of a second, the same for a light jab and a heavy blow, and a second shake from the hit reaction stacked on top. If your hit-taken shake feels like vibration instead of impact, these changes fixed it for me: a shake that pushes once, rebounds a little and settles; a strength chosen by the hit's tier; one channel for all shakes you take, where a weaker shake never interrupts a stronger one; and a push away from the attacker. The one trap: measure the direction from the player to the attacker, not from the camera, or an attacker behind you will push the camera as if it stood in front.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-camera-kick-c.jpg" alt="A fast sine shake read as jitter; one push from the attacker's side reads as weight." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-camera-kick-c-dark.jpg" alt="A fast sine shake read as jitter; one push from the attacker's side reads as weight." loading="lazy">
</figure>

The other hit signals (body flash, rumble, sounds, hit marker) are in [Hit Feedback in UE5 Multiplayer](./2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker). This post is only about the camera of the player who gets hit.

## Why the old shake read as jitter

Every hit taken used one shake class straight from the C++ defaults: 22 Hz for 0.35 s, a few centimetres of location and about a degree of rotation, with a linear fall-off. At 22 Hz that is roughly eight back-and-forth swings before it fades. The eye reads that as the screen trembling, not as being struck.

Three other things made it worse:

- Light and heavy hits used the same shake at the same scale.
- The hit reaction (stagger, knockback, knockdown, launch) played its own shake on top, so a heavy hit with a knockback ran two shakes at once.
- The players' bodies also got the white hit flash meant for enemies. I turned that off for players in the same pass; enemies keep it.

## A kick instead of a sine wave

The project's shakes all use one custom sine pattern class built on the engine's [camera shake system](https://dev.epicgames.com/documentation/en-us/unreal-engine/camera-shakes-in-unreal-engine). I added a Kick mode to it (a `bKick` flag) instead of writing a second class. With the flag on, the offset is

`sin(2π f t) × (1 − t/T)³`

With a low frequency (5 to 9 Hz) and a cubic fall-off, the first half swing is the push, the second is a small rebound, and by then the envelope is nearly zero. Shakes without the flag (landing, dash, dice, and the shakes for attacks you deal) are unchanged.

| Shake | Duration | Frequency | Push / dip (cm) | FOV |
|---|---|---|---|---|
| Light hit taken | 0.30 s | 9 Hz | 3 / 1.5 | 0 |
| Heavy hit taken | 0.50 s | 7 Hz | 6 / 3 | −1.5 |
| Stagger reaction | 0.35 s | 8 Hz | 4 / 2 | 0 |
| Knockback reaction | 0.50 s | 6 Hz | 7 / 3 | −2 |
| Knockdown reaction | 0.60 s | 5 Hz | 6 / 6 | −3 |
| Launch reaction | 0.60 s | 5 Hz | 4 / 6 up | −3 |

These are starting values; feel is tuned by playing. The reaction shakes became kicks too, so the whole set speaks the same language.

The strength comes from the hit's tier (the hitstop tier tag the hit already carries: light or heavy), not from the damage number, so an attack kicks the camera the way it was designed to, whatever damage it ended up doing. Each tier has its own shake asset and scale in the project settings.

## One channel: only the stronger shake plays

The camera manager now has a single "victim" channel. Every shake you take (hit or reaction) goes through it:

1. Strength = scale × (location amplitude + rotation amplitude).
2. If a shake is running, its strength is multiplied by how much of it is left.
3. The new shake plays only if it is stronger than what is left of the running one. Then the old one is stopped and the new one starts.
4. The same shake asset again (rapid hits) restarts only when the running one has dropped below half.

```cpp
const float RunningStrength = Running && Running->IsActive() && !Running->IsFinished()
	? ActiveVictimStrength * RunningPattern->GetRemainingFraction() : 0.f;
const bool bSameShake = Running && Running->GetClass() == ShakeClass;
if (RunningStrength > 0.f && RunningStrength >= NewStrength * (bSameShake ? SameShakeRestart : 1.f))
{
	return; // skip: what is still running is stronger
}
```

So a heavy hit with a knockback plays the knockback kick (strength 10.2), and the heavy hit's own kick (9.3) arriving right after is skipped. Twenty heavy hits 50 ms apart peaked at 5.42 cm of camera offset, the same as a single heavy hit, because the same kick only restarts once half of it is gone. Without rule 4 every hit would snap the camera back to the start of the push, which looks like a stutter.

## Pushing away from the attacker

The kick is pushed away from where the hit came from: an attacker in front pushes the camera back, one on the right pushes it left. The pattern takes a 2D direction in camera space. The location goes along that direction (the X/Y length of the location amplitude) plus a small downward dip, the pitch follows the front/back part, and yaw and roll lean to the side of the push.

The source of the hit is picked in this order:

- An area attack: the blast centre. The hit carries a new source tag for area hits, and only then is the effect context's origin used. The reason is in the engine: `FGameplayEffectContext::AddHitResult` sets the origin from the hit's trace start for every hit, so for a sword hit the "origin" is just where the sweep began.
- Otherwise the attacker's position, if there is one and it is not you.
- Otherwise a plain kick with no direction.

### Measure from the player, not the camera

The first version converted "source minus camera position" into camera space. All four test directions came out with the attacker in front. The camera sits about three metres behind the player, so an enemy one or two metres behind the player is still in front of the camera.

The fix is to take the vector from the player to the source, and only then rotate it into camera space:

```cpp
const FVector ToSource = GetCameraRotation().UnrotateVector(*Source - Pawn->GetActorLocation());
Push = -FVector(ToSource.X, ToSource.Y, 0.f).GetSafeNormal();
```

The Z part is dropped before normalizing, so a height difference does not leak into front and back. Pitch caused a related bug in the damage direction indicator, described in [A Hit From Behind Lights the Top of the Screen](./2026-11-22-pseudo-hit-direction-indicator-camera-pitch); there the cure was a yaw-only rotation.

## Local only, and in real time

The shake is cosmetic. It runs on the camera manager of the machine whose player was hit, driven by the hit cue that already reaches that machine, so nothing new goes over the network. It runs on real (undilated) time like the rest of the camera, so slow motion does not stretch it: at a world time dilation of 0.2, the 0.30 s light kick finished in 0.286 s of real time.

The Camera Shake option in the settings (0 to 100 %) scales these kicks, and it now also scales the small FOV punch when you fire, which had ignored it. At 0 % no victim shake plays at all.

## The checks on a listen server

I tested on a listen server with one client, using a cheat that moves the nearest enemy to a given angle around the player and hits 0.3 s later:

- Light and heavy hits played different kicks on host and client (strength 4.61 and 9.30).
- Pushes in four directions at two camera yaws, 16 hits per machine, all away from the attacker. An area hit pushed away from the blast, not from the thrower.
- A hit with no attacker gave a plain kick and no error.
- With the option at 0 %, the measured camera offset and fire FOV stayed at 0.
- Player hits logged no flash; enemy hits still flashed on both machines.

What the tests cannot say is how it feels; that is a judgment made by playing. There was also no real enemy area attack on a player yet, only the cheat's area hit.

## Checking your own hit shake

1. Count the swings. If your hit shake oscillates more than once or twice, lower the frequency and use a fall-off steeper than linear (a cubic envelope works well for a single push).
2. Pick the strength from what the attack is meant to be (a tier, a tag), not from the damage that landed.
3. Route every shake the player takes through one function that compares strengths and skips the weaker one, and let the same shake restart only when it is mostly spent.
4. For a directional push, take the vector from the player to the source, drop Z, then rotate it into camera space.
5. Check what your "origin" really is. In GAS, an effect context with a hit result has the trace start as its origin.

Related: the camera moves for the player's own attacks (attack punch, perfect-moment zoom, heavy-hit roll), and how they give way to this kick, are in [Combat Camera Effects in UE5 Multiplayer Without Stuck Values](./2026-12-06-pseudo-combat-camera-pulses-local-no-stuck-values).
