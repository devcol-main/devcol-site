---
title: "Melee Hit Feedback in UE5 GAS: Hitstop That Reopens the Hit Window and Plays the Hit Cue Twice, Swing Sounds on the Montage, and Telling Blade Hits From Bullets in One Gameplay Cue"
description: "How I added hit sparks, a sword impact sound, a whoosh and a voiced effort to every greatsword swing in a UE5 listen server game with GAS: one shared hit gameplay cue that recognises a blade hit by its source object, sounds on the montage at each weapon trail, attack-type tags passed to the cue for a random blood spread, and the bug where a hitstop pause ended and restarted the hit window notify state so the attacker saw one hit twice."
date: 2026-12-31
publishAt: 2026-12-31
workedOn: 2026-11-17
track: "Melee hit feedback"
category: "Build Logs"
sidebar: "Melee Hit Feedback"
image: /blog/pseudo-melee-feedback-c.jpg
outline: deep
tags: [UE5, GAS, Gameplay Cues, Audio, VFX, Niagara, Animation, Multiplayer, C++]
---

# Melee Hit Feedback in UE5 GAS: Hitstop That Reopens the Hit Window and Plays the Hit Cue Twice, Swing Sounds on the Montage, and Telling Blade Hits From Bullets in One Gameplay Cue

This build log covers the pass that made the greatsword in PSEUDO, my UE5 action game built on the Gameplay Ability System (GAS) with a listen server, sound and look like it connects: sparks at the impact point, a sword impact sound, a whoosh and a voiced effort on every swing, and blood that varies from hit to hit. One part applies to any melee system. If your melee uses a hitstop (a short pause of the animation on impact) and an anim notify state for the hit window, the pause can end and restart that notify state, and a trace task that clears its "already hit" list in its begin callback will report the same target a second time. Keep the list of reported targets on the ability, per attack, instead of on the trace.

<figure>
  <img src="/blog/pseudo-melee-feedback-c.jpg" alt="A light greatsword hit on a training dummy: sparks around the blade and a burst of blood at the impact point." loading="lazy">
  <figcaption>A light greatsword hit on a training dummy: sparks around the blade and a burst of blood at the impact point.</figcaption>
</figure>

## There was no swing sound at all

The request was "a better sword swing sound". When I went looking for it, there wasn't one. No melee montage or animation sequence had a sound notify, the weapon data had no sound field, and the weapon trail notify played no audio. What sounded like the swing was the generic hit sound that plays on every impact, melee or ranged.

So this became three jobs instead of one: add a real swing sound, give melee its own impact sound, and keep the pistols on the old one.

## One hit cue, two kinds of hit

Every damaging hit in the game, from a blade, a bullet or an AoE attack, ends in the same hit gameplay cue. That cue already spawned guard-block effects from a list in the project's combat settings. I gave it a second list of the same type for player melee hits, and moved the spawning into one shared `SpawnEffects()` function, so both lists use the same scale rules (each entry has a light and a heavy scale).

The question was how the cue tells a blade hit from a bullet. The cue gets the effect context, and the context carries a source object. Blade sweeps put the weapon definition there, AoE combo attacks put nothing there, and bullets put their ammo type there. So a melee hit, for this purpose, is:

- the causer is a player,
- the target is an enemy,
- the hit was not guarded or blocked by a shield,
- and the source object is not an ammo type.

That covers the regular swings and the AoE finisher, and leaves out every pistol shot without adding a new tag or parameter. The hit sound got the same treatment: `PlayHitSound` takes an optional sound and falls back to the general hit sound when none is given, and melee passes its own.

The melee impact sound is a Sound Cue that picks one of two sword hit waves at random. The swing sound is another cue that picks one of three slash waves at random with no immediate repeat, at a pitch between 0.95 and 1.08. The finisher and the draw attack get a heavier cue built from two darker slash waves.

## Whoosh and effort on the montage, at each trail

Sounds that belong to a swing are timed by the swing, so they go on the montage. Each combo section got a whoosh and an effort voice line on an `SFX` notify track, placed at the moment the weapon trail begins. The voice lines are random cues copied from the Paragon character the player is built on, set to not repeat the same line twice in a row.

| Section | Time (s) | Whoosh | Effort (volume) |
|---|---|---|---|
| Heavy_1 | 0.037 | Swing | `Effort_Swing` (0.8) |
| Heavy_2 | 1.936 | Swing | `Effort_Attack` (0.8) |
| Light_1 | 3.803 | Swing | `Effort_Ability_Primary` (0.8) |
| Light_2 | 5.837 | Swing | `Effort_Swing` (0.8) |
| Light_3 (finisher) | 7.624 | Swing_Heavy | `Effort_Ability_Q` (1.0) |
| Draw attack | 0.437 | Swing_Heavy | `Effort_Attack` (0.8) |

The draw attack has no weapon trail, so its sound sits 0.03 s before its hit window opens at 0.467 s.

I built the cues with an editor Python script. One trap: Sound Cues whose Random nodes were created from Python crashed when played until I restarted the editor. After a restart they were fine, so the script's instructions now end with "restart the editor".

### What the two-machine test showed

I tested with a listen server and one client in my combat test map. Blade hits (Light_1, Light_2, Heavy_1), the AoE finisher and the draw attack spawned the melee effects on both machines, and every combo step played its whoosh and effort on both. Eight pistol hits spawned no melee effects and played the old impact sound. Melee hits, the finisher included, played the new sword hit sound.

## The second round: taking things back out

Playing with it changed a few decisions the same day:

- **No camera shake on your own melee hits, for now.** The camera data asset has an attack punch with a light and a heavy shake. I set both to scale 0 and left the punch enabled, because turning it off makes the weapon's own hit shakes play instead. A separate "big hit on dealt" option, a camera roll and a post-process pulse on your own heavy hits, went off too.
- **No camera turn on the finisher.** The third light hit slid the camera 110 cm to the side and turned it back. That option went off.
- **One spark effect instead of two.** I had paired the spark burst with a refraction-only copy of a distortion effect. The refraction came out of this attack; the asset stays for a later one.
- **Sparks that fall.** The spark emitter already had a gravity force; it now uses (0, 0, -980).
- **Blood that hung in the air.** The exit spray on the far side of the body was a world-space effect with long-lived particles, so when the enemy was pushed away, the blood stayed floating where the hit had been. I swapped it for the short exit burst I had built earlier, which is gone in about 0.4 s ([how that burst works](./2026-12-22-pseudo-niagara-blood-droplets-lit-mesh-spheres-facing-velocity)). Both bursts also got more particles: the impact burst went from 10 to 20 blobs and from 18 to 36 spray drops, the exit burst from 8 to 14 and from 20 to 34.
- **Short minions slipping under the second light hit.** As a stopgap, the blade sweep radius went from 10 to 20 cm. The proper fix, one default hit volume per weapon, is its own piece of work.

## Why one heavy hit showed up twice

The second heavy hit on the training dummy sometimes looked like it landed twice. Damage was applied once. What doubled was the attacker's predicted hit cue: blood, sound and sparks played twice, and the server log showed it rejected a second hit report as "already hit by this attack".

The cause was the hitstop. On impact the montage pauses for a moment. That pause ended the hit window notify state and began it again when the montage resumed. My melee trace task resets its list of targets in `BeginWindow`, so after the restart the target counted as new. If the blade was still inside the body, the trace reported it again, the client played the predicted cue for it, and only the server's own check stopped the second damage. Heavy_2 has the longest hit window, 0.43 s, which is why it showed up there: about one or two out of ten tries at close range.

The fix moves the memory up a level. The combo ability now keeps a per-node set, `ReportedHitActors`, that its `OnTraceHit` checks before it reports a target, and it resets that set together with the server-side set of hit actors when the next combo node starts. A restarted hit window can still find the target, but the ability skips it and logs "skipped: already reported".

Enemy attacks use the same trace task and were not changed. In the retest, 12 heavy tries from the host plus a light chain gave one cue per node, zero server rejections, and eight "skipped: already reported" lines, so the duplicate case had come up and was filtered. From the client side, only one try landed in that run.

## Random blood spread, chosen by attack type

The last request was blood that keeps the current wound position and direction but varies. To let the cue decide per attack, the combo nodes now pass their `Attack.Type.*` tags (Light, Heavy, Finisher) into the melee hit parameters, which put them on the damage spec as source tags, and the predicted cue on the attacking client gets the same tags.

Two settings read those tags. `BloodRandomSpreadAttackTypes` lists the attack types that get a random spread: the burst axis tilts by up to 30 degrees, a hit plays one to three bursts, each scaled between 0.6 and 1.3, and the exit spray gets the same tilt and scale. I first turned it on for heavy hits only, so I could compare them against light hits, then for every greatsword attack type.

<figure>
  <img src="/blog/pseudo-melee-feedback-01.jpg" alt="A heavy hit with the random spread: the blood leaves the dummy as a larger, tilted burst." loading="lazy">
  <figcaption>A heavy hit with the random spread: the blood leaves the dummy as a larger, tilted burst.</figcaption>
</figure>

The second setting, `NoSlashMarkAttackTypes`, turns off the red slash decal and streak for listed attack types. It came from a request to remove "the red effect" on heavy hits, which turned out to mean the red weapon trail, not the slash mark. So the setting is empty and kept for later, and the red trail notify on the two heavy sections now has no effect assigned. The two distortion trails on those sections stay.

## Applying this to your own melee

- Check whether you have a swing sound at all. If the only audio on a swing comes from the impact, missed swings are silent and every hit sounds the same. Put the whoosh on the montage at the moment the trail or the hit window starts.
- Classify hits by data you already send. If your hit cue gets an effect context, the source object is often enough to tell a weapon swing from a projectile. Passing the attack's own tags into the cue gives you per-attack effects without a new cue class.
- Look for duplicate cues around hitstop. Pause your montage on impact, keep the blade inside the target, and log every hit report. If the trace's target list lives in the notify state's begin callback, a pause that restarts the notify state will report the target again. Keep the "already reported" set on the ability, keyed to the attack, and reset it when the next attack starts.
- Watch world-space blood on things that move. Long-lived world-space particles stay where the hit happened. If the target gets pushed, use short bursts or local space.

Still open from this pass: in two runs the second heavy hit played its whoosh and effort but missed the dummy, so its hit effect was not seen in the test, and grenade hits were not tested (the ammo-type rule should keep them out of the melee effects). The earlier work on hit signals, the body flash and the server-confirmed hit marker, is in [Hit Feedback in UE5 Multiplayer](./2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker).
