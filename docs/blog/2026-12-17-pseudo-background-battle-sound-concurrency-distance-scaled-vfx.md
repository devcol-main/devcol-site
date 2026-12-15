---
title: "Background Fights You Can Hear and See in UE5: Sound Concurrency With Platform Scaling Off, Sounds Not Tied to the VFX Cull, and Hit Flashes That Grow With Distance"
description: "Background fighters along a level route had hit effects nobody could see and no sound at all. Measuring from the route showed small, lit sparks vanishing at 15 m in fog, so every hit got an emissive flash that scales with distance and also shows for fighters hidden behind barriers. Sounds come from the same clip-timed events but ignore the VFX cull, use a quiet attenuation, and are capped at the 6 nearest by a Sound Concurrency asset whose platform scaling had silently raised the cap to 16."
date: 2026-12-17
publishAt: 2026-12-17
workedOn: 2026-11-12
track: "Staged battle sound"
category: "Build Logs"
sidebar: "Background Battle Sound and Flashes"
image: /blog/pseudo-staged-sound-c.jpg
outline: deep
tags: [UE5, Audio, Niagara, VFX, Performance, Level Design]
---

# Background Fights You Can Hear and See in UE5: Sound Concurrency With Platform Scaling Off, Sounds Not Tied to the VFX Cull, and Hit Flashes That Grow With Distance

If your level has dozens of background characters fighting, two things decide whether the player notices them: the effects have to be readable at the distance the player actually sees them from, and the sounds have to be capped so 95 fighters don't turn into noise. The short version of what worked for me: an emissive flash on every hit that grows with distance, a view-cone rule so fighters hidden behind cover still flash above it, sounds driven by the same timed events but never culled with the visuals, and a Sound Concurrency asset with Max Count 6 and platform scaling turned off. That last setting is the trap: with scaling on, my "cap" let 16 sounds through.

<figure>
  <img src="/blog/pseudo-staged-sound-c.jpg" alt="A red, foggy battlefield seen from the route; a bright hit flash rises over a low barrier about 13 m away." loading="lazy">
  <figcaption>From the route, a hit flash about 13 m away now rises over the barrier through the fog.</figcaption>
</figure>

## The fights were running, they just didn't read

The opening level of PSEUDO, my third-person action RPG, has background groups of monsters and allies fighting along the route. They are not AI: each group is one actor that plays clips on skeletal mesh components ([how that was built](./2026-12-10-pseudo-staged-battle-single-node-additive-clips-frozen-corpses)), and an earlier pass added hit sparks and blood timed to each clip's impact frame ([cross-fades and fight FX](./2026-12-11-pseudo-staged-battle-cross-fade-anim-instance-impact-times)). Playing the level, though, the fights were silent and I couldn't see any of those effects.

Before changing anything, I stood at a route spot beside one fight and checked the likely reasons, using the fight actor's own counters and screenshots:

| Suspect | What I found |
|---|---|
| Events not firing | No. The group in view logged 9 of 9 hits, 8 shots and a death spray within a few seconds. |
| Culled by distance | No. The fights sit 9-14 m off the route (13-18 m from the camera), inside the 35 m cull. |
| Hidden by the route barriers | Partly. Traces from the camera hit the debris barriers at about 8.5 m for every fighter's legs; chests were mostly clear. Fighters whose mesh was occlusion-culled behind a barrier spawned **no effects at all**, because effects were gated on "mesh rendered recently". |
| Too small or too dark | **The main cause.** The spark burst was a few pixels at 15 m, even scaled up 5x. The blood uses a lit material and stayed invisible in the red fog even at 6x. |
| Fog | It halves contrast at 15 m, but with the fog off the fighters were still mostly behind barriers. I left the fog alone. |

<figure>
  <img src="/blog/pseudo-staged-sound-01.jpg" alt="The player on the route in red fog; the fight behind the barrier shows only a single tiny white dot." loading="lazy">
  <figcaption>Before: the old sparks at route distance are one white dot.</figcaption>
</figure>

The only thing that read through the fog and over the barriers in my tests was an emissive flash, an unlit hit effect I already had in the project from the enemy projectile work.

<figure>
  <img src="/blog/pseudo-staged-sound-02.jpg" alt="The same view with three large glowing hit flashes above the barrier." loading="lazy">
  <figcaption>Test: emissive hit flashes read plainly above the barrier; the sparks, scaled 5x in the same test, still don't show.</figcaption>
</figure>

## Making a hit readable at 15 m

Three changes, all data on the fight's FX data asset:

- **A flash on every hit.** The emissive hit flash spawns at 0.75 scale on each hit; heavy hits keep their bigger impact effect (now at 1.1).
- **Effects grow with distance.** Every staged effect (impact, flash, blood, muzzle, tracer) is scaled by `distance / ScaleStartDistance` with `ScaleStartDistance` = 700 cm, capped at 2.2. A fight at 15 m reads roughly like one at 7 m, and close fights keep the look they had.
- **A view cone for hidden fighters.** If the fighter's mesh wasn't drawn recently, the effect can still spawn when its spot is within about 53° of the camera's view axis. A fighter hidden behind a barrier still flashes above it; groups behind the player still spawn nothing.

```cpp
if (FX->RenderedWithin > 0.f && !Meshes[Index]->WasRecentlyRendered(FX->RenderedWithin))
{
	return bView && FX->ViewConeCos < 1.f
		&& FVector::DotProduct((Location - View).GetSafeNormal(), Forward) >= FX->ViewConeCos;
}
```

`WasRecentlyRendered` is a good cheap gate for cosmetic effects, but on its own it throws away exactly the case here: the effect is above the cover, the body that triggers it is behind it. The dot product against the view direction (`ViewConeCos` 0.6) brings those back without spawning effects for groups the player isn't facing.

## Sounds from the same events, but never culled with the visuals

The fights already produce timed events for the effects: a swing, a shot at the muzzle time, a hit at the impact frame, a kill. The sounds hang off the same events, so they stay in sync with the clips without any new timing data:

- a swing sound 0.12 s before the blow (`SwingLead`),
- a shot sound at the muzzle time,
- a body hit at the impact, followed by a pain grunt or, on a kill, a death cry.

One rule I set early: **sounds ignore the effect cull**. They are only limited by distance from the camera (35 m). A fight behind you or behind a barrier is still heard, which is how you'd notice it in the first place. In the code the sound is played first and the visual check comes after:

```cpp
// Sounds of the hit: body impact, then a pain grunt or the death cry. Not tied to the FX cull.
PlayStagedSound(FX->HitSounds, Target, FX->HitVolume, Striker.bHeavy ? FX->HeavyPitch : 1.f);
Event.bKills ? PlayVoice(Event.Victim, 2, 1.f) : PlayVoice(Event.Victim, 1, FX->PainVoiceChance);
if (!CanShowFx(Event.Victim, Target)) { ++StatHitsCulled; continue; }
const float Grow = GetFxScale(Target);   // distance / ScaleStartDistance, capped
```

A volley can contain several hits from the same attacker, so swing and shot sounds are limited to one per attacker per 0.1 s.

The sources are copies of sounds I already owned: slash and hit sets from a sword trail pack, energy zaps for monster shots, and Paragon effort lines for voices (attack, pain and death, three each from seven characters). There are 22 fighter types but only 7 voice sources, so several monsters share one at a different pitch: the brute uses Rampage at 0.8, minions use Grux at 1.15. None of my packs had a gunshot, so the allies' guns use two synthesized placeholder shots for now.

## Keeping them under the player's own combat

Background fights should sit under the player's own fight in the mix:

- **Volumes** of 0.3-0.5, against 0.5-1.0 for the player's own hits.
- **Attenuation**: full volume within 5 m, linear falloff to silence at 40 m, a low-pass filter from 10 m, spatialized.
- **Measured** with `au.DumpActiveSounds`: staged hits ended up at a final volume of 0.12-0.23 from the route at 13-18 m.

## The concurrency cap that wasn't a cap

Thirteen groups, about 95 fighters, start roughly 25 sounds per second. Without a cap that's a wall of noise and a lot of voices for the mixer. I gave every staged sound one [Sound Concurrency](https://dev.epicgames.com/documentation/en-us/unreal-engine/sound-concurrency-reference-guide) asset: Max Count 6, resolution rule "Stop Farthest Then Oldest", so the six nearest fights are the ones you hear.

The first version still had 16 staged sounds active at once. The concurrency asset had platform scaling enabled, and with it the effective limit was not the Max Count I had typed. Turning platform scaling off made the cap real: after the change `au.DumpActiveSounds` showed 8 active sounds, the 6 staged ones plus rain and thunder. While looking I found the same setup on the player's own voice concurrency (Max Count 1, real cap 16); I left that one for a separate change.

If you use concurrency to thin out crowds, check the active count in game rather than trusting the number in the asset.

## What testing showed

I walked the pawn along the whole route at 750 cm/s in PIE and read the counters:

- **Sound:** every one of the 13 fight and kill groups started sounds (13-29 each); the active-sound dump listed slashes, hits, placeholder gunshots and zaps playing, and the four kill groups fired their death events.
- **Effects:** every group showed hit effects and flashes (5-11 each). At the first route spot, 22 of 22 hits were shown with 22 flashes.
- **Frame time:** in `-game` at 1080p native High, alternating runs against the old effects, the flashes cost 0.25-0.4 ms on views where fights are visible. The slowest view was 16.32 ms, under the 16.67 ms budget. These runs had sound off, so the audio cost isn't in those numbers.
- No warnings from audio, particles or Niagara.

Honest gap: the mix was judged by numbers only. Nobody had listened to it yet when it went in.

## Doing this for your own background crowds

1. **Measure readability from where the player stands**, not in a close-up. Screenshot the effect at the real distance and through the real fog before tuning anything.
2. **Prefer emissive effects for anything far away.** Lit effects (blood, smoke) disappear in dark or foggy scenes long before unlit ones do.
3. **Scale cosmetic effects with distance** from the camera, with a start distance and a cap, so close-ups keep their look.
4. **Don't gate everything on `WasRecentlyRendered`.** Add a view-cone check for effects that appear above the thing that's hidden.
5. **Drive sounds from the same timed events as the effects, but cull them separately**, by distance only. Hearing an off-screen fight is the point.
6. **Cap crowds with Sound Concurrency** (Max Count plus "Stop Farthest Then Oldest"), turn platform scaling off if you want an exact number, and verify the active count with `au.DumpActiveSounds`.

## Still open

- **Listening.** Volumes, mix and the placeholder gunshots need a real listen on the route.
- **Long hit tails.** The hit sounds are 2 s long and hold concurrency slots for their whole tail; if hits blur together, they get trimmed or swapped.
- **Blood at distance** is still invisible under the red fog (lit material).
- **Flash on every hit or only heavy hits?** Limiting it to heavy hits and shots would save about 0.2-0.3 ms.
