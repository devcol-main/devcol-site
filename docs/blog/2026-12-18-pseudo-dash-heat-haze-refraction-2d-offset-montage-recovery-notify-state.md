---
title: "A Dash Distortion That Can't Cut the Body in UE5: Refraction Method 2D Offset With a Depth-Gap Mask, and a Montage Recovery Window (AnimNotifyState + CurrentMontageStop) That Ends the Dash Tail Sooner"
description: "An earlier IOR-based dash distortion ribbon replaced whole parts of the character when seen edge-on. A heat-haze sprite using the 2D Offset refraction method caps the screen offset at 23 px at 1080p and fades where the scene is close behind the puff. A second change stops the dash montage's idle tail with a notify state window, bringing locomotion back at 0.60 s instead of 0.68-0.88 s."
date: 2026-12-18
publishAt: 2026-12-18
workedOn: 2026-11-12
track: "Dash haze and recovery"
category: "Build Logs"
sidebar: "Dash Haze and Recovery"
image: /blog/pseudo-dash-haze-c.jpg
outline: deep
tags: [UE5, Materials, Niagara, VFX, Animation, Montages, GAS, Multiplayer]
---

# A Dash Distortion That Can't Cut the Body in UE5: Refraction Method 2D Offset With a Depth-Gap Mask, and a Montage Recovery Window (AnimNotifyState + CurrentMontageStop) That Ends the Dash Tail Sooner

If you want a heat-shimmer distortion on a fast move, use a material whose refraction method is **2D Offset**, not an index of refraction. With 2D Offset you set the screen offset directly, so it can never get bigger than you set it, whatever the camera angle. Then mask it by the depth gap to the scene behind it, so the floor bends and the character stays mostly whole. This post builds that effect for a dash. It also covers a second dash change: a notify state window that stops the montage's idle tail early, so locomotion comes back about a quarter of a second sooner after a dash with no input.

<figure>
  <img src="/blog/pseudo-dash-haze-c.jpg" alt="Two copies of the same frozen frame behind a dashing character, labelled haze on and haze off: on the left the gravel floor and the coat edge are bent, on the right they are sharp." loading="lazy">
  <figcaption>The same frozen frame 0.2 s into a forward dash, haze on (left) and hidden (right): the floor and the coat edge bend, the body stays whole.</figcaption>
</figure>

## Why the first dash distortion was removed

PSEUDO, my third-person action RPG, had a dash distortion before. It was a ribbon trail with an IOR-based refraction material, and I removed it after a bug: seen edge-on, a ribbon gets a huge offset and replaces whole parts of the body with whatever is beside them. That story is in [the dash distortion debugging post](./2026-11-05-pseudo-dash-distortion-cuts-body). The goal this time was the same effect, a visible distortion on every dash for host and client, but built so it couldn't break that way.

## How the 2D Offset refraction method limits the damage

With the index-of-refraction methods, the offset comes out of the surface normal and the view angle. It grows without limit as the surface turns edge-on to the camera. **Refraction Method 2D Offset** skips that: the material writes a screen-UV offset into Refraction directly. If the largest value you write is 0.012 of the view, the scene behind can move by at most 23 px at 1080p, from any angle. A body behind a puff can wobble, but it can't be replaced.

The material, `M_DashHaze`, is a translucent unlit sprite. A Custom node computes the offset from two panned layers of a noise normal map, multiplied by a soft round mask, the particle alpha and a strength value, and fades it by two depths:

```hlsl
float2 c = InUV - 0.5;
float mask = pow(saturate(1.0 - length(c) * 2.0), MaskPower);
float2 uv1 = InUV * Tiling + float2(InTime * Pan, InTime * Pan * 0.6);
float2 uv2 = InUV * Tiling * 1.7 - float2(InTime * Pan * 0.8, InTime * Pan * 1.1);
float2 n = (NoiseTex.Sample(NoiseTexSampler, uv1).rg + NoiseTex.Sample(NoiseTexSampler, uv2).rg) - 1.0;
float nearFade = saturate((InDepth - 20.0) / max(NearFade, 1.0));
float gap = saturate((InSceneDepth - InDepth - GapMin) / max(GapRamp, 1.0));
return n * mask * InAlpha * Strength * nearFade * gap;
```

`nearFade` hides puffs that come too close to the camera (`NearFade` 120 cm). The `gap` term matters more. The chase camera looks through the trail at the player's back, so the player is the scene directly behind the newest puffs. The gap term measures how far the scene sits behind the puff: within 60 cm (`GapMin`) nothing bends, and the bend reaches full strength at 340 cm (`GapMin` + `GapRamp` 280). The floor and the world around the path bend; the body, which is close behind the puffs, bends much less.

The Niagara system, `NS_DashHaze`, is a fountain emitter in world space: 42 puffs per second, life 0.26-0.38 s, size 95-145 cm, a slow drift of up to 25 cm/s and no gravity. Alpha is `sin(π × age)`, so each puff fades in and out. Because it is world space, the puffs stay along the path like pushed air. The newest puff sits on the body and starts at alpha 0, so the strong ones are the older puffs behind the player.

It is spawned by a timed Niagara notify on the dash montage, on the `root` bone 95 cm up, for the 0.35 s of the move. I didn't use a gameplay cue or an RPC: the montage already plays on every machine, the other dash effects work the same way, and each machine spawns its own haze. In the tests that was exactly one haze component per world per dash, for host and client dashes alike.

<figure>
  <img src="/blog/pseudo-dash-haze-01.jpg" alt="The client's view of the host dashing, haze on and haze off side by side: with haze on, the gravel between the start of the dash and the player is visibly bent." loading="lazy">
  <figcaption>The client watching the host dash, haze on (left) and hidden (right). The client world doesn't freeze, so the poses differ.</figcaption>
</figure>

## The dash tail was the other problem

The second complaint was that the blend from the end of a dash into the next animation came late. The dash ability already ends when the root-motion move ends (about 0.34 s), as described in [ending a GAS dash when the move ends](./2026-12-02-pseudo-dash-ends-at-root-motion-finish). If you are holding a direction at that moment, the montage blends out over 0.15 s. If you are not, nothing stopped the clip, and it played its idle tail to the section end minus the 0.3 s montage blend-out. Locomotion was back at full weight after about 0.68 s for the forward dash and 0.88 s for the back, side and roll sections. A steer that started after the move end was ignored until then.

I added a **recovery window**: an `AnimNotifyState` on its own track of the dash montage, from the move end (0.35 s) to 0.38 s after the section start. While it is active, moving the stick stops the montage with a 0.15 s blend. If the window ends with no input, it stops the montage with a 0.2 s blend. The montage's own blend-out went from 0.3 to 0.2 s.

```cpp
// Server and owner decide; a simulated proxy follows the server's replicated stop
if (!Character->HasAuthority() && !Character->IsLocallyControlled()) return false;
...
// The dash ability ends at the move end and decides that end itself; stopping the clip before would cancel it
if (ASC->HasMatchingGameplayTag(PseudoGameplayTags::State_Dashing)) return false;
const FAnimMontageInstance* Instance = AnimInstance->GetActiveInstanceForMontage(Montage);
if (!Instance || Instance->IsStopped()) return false;
if (bNeedSteer && Character->GetCharacterMovement()->GetCurrentAcceleration().IsNearlyZero()) return false;
ASC->CurrentMontageStop(BlendTime);   // NotifyTick: steering blend, NotifyEnd: idle blend
```

There are three decisions in those few lines:

- **A notify state, not a timer.** My actions are timed by montages and notifies so that world time dilation, used for slow motion, scales them correctly. A timer wouldn't.
- **It does nothing while `State.Dashing` is on.** The ability decides the move end itself. If the window stopped the clip first, the ability would see its montage cancelled instead of finished.
- **Only the server and the owning client act.** The owner reads its own input, and the server reads the client's moves through the movement component's acceleration. `CurrentMontageStop` on the server replicates to simulated proxies, so they follow without deciding anything themselves.

### Why the window ends at 0.38 s and not 0.40 s

My first version ended the window at 0.40 s. That is exactly where the 0.7 s forward section started its own 0.3 s blend-out, so the stop found the clip already stopping, and the forward dash stayed at 0.68 s in 5 of 6 runs. Ending the window at 0.38 s and shortening the montage blend-out to 0.2 s (which moves the forward section's own blend point to 0.50 s) made every section take the recovery stop.

## Measured before and after

I tested on a listen server with one client, enemies frozen and net corrections shown. A harness ran 30 dashes per run in five patterns for host and client. Every frame it logged the default slot weight, the active montage and the lowest foot bone above the capsule bottom, on the mover's machine and on the other machine's copy. Times are until locomotion is back at full weight:

| Pattern | Before | After |
|---|---|---|
| No input, forward section | 0.677-0.691 s | 0.590-0.602 s |
| Tap left (roll section) | 0.878-0.891 s | 0.583-0.605 s |
| Roll, then move from 0.45 s | 0.877-0.894 s (steer ignored) | 0.585-0.609 s |
| Direction held through the move end | 0.480-0.511 s | 0.485-0.501 s (unchanged path) |
| Attack pressed at 0.40 s | attack montage at 0.388-0.402 s | 0.381-0.397 s (unchanged) |

The other machine's copy landed within a few hundredths of the mover. The feet didn't pop: the lowest foot stayed within a few centimetres of its rest height (the worst other-machine value was -9.8 cm, against -13.2 and -29.3 cm before). The final run had 0 corrections inside the 60 dash windows, 0 ability failures and 0 dash cancels, with 27 recovery stops logged.

One case keeps the old tail. The first dash after a PIE start can hitch and end the ability late, and that dash still plays the full tail (seen once, at 0.863 s).

## Using this in your own project

- **For a distortion on a moving character**, use the 2D Offset refraction method so you control the offset in screen space, keep the strength small (0.012 of the view was a visible shimmer), and multiply by a depth-gap term so things close behind the sprite bend less than the background.
- **Spawn the distortion from the montage** if the montage already plays on every machine. It costs no network traffic.
- **For a montage that ends too late**, add a notify state window over the part where you'd accept a cut, and call `CurrentMontageStop` from it on the server and the owner only. Make sure it can't fire while the ability that owns the montage is still deciding its own end.
- **Check where each section's own blend-out starts** before you place the window end. If they coincide, your stop does nothing.

## Not settled yet

- At 0.012 the haze reads as a heat shimmer behind the player, and from the chase camera the legs and coat behind the older puffs wobble a little. Stronger or weaker is still open.
- With no input, every section's tail now stops at 0.38 s, so the last 0.3-0.5 s of the back and roll clips is no longer seen. If the roll should finish its motion, only those sections need a later window end.
- The motion was checked with measurements and stills, not judged by eye at High quality yet.

Related: [why the dash pose blend-out once cut the dash short](./2026-11-05-pseudo-dash-pose-blend-out-cuts-dash), and [lock-on backdashes and side dashes](./2026-12-14-pseudo-lock-on-dash-direction-target-frame).
