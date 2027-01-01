---
title: "A Boss Leap Slam in UE5 Without Root Motion or Motion Warping: a Ballistic LaunchCharacter Arc Timed by an AnimNotifyState, Pattern Cooldowns Read From a Data Asset by StateTree Tasks, and a Fade-and-Teleport Arena Entrance"
description: "Build log of PSEUDO's Sevarog boss in UE5: six attack patterns whose cooldowns and ranges live in a data asset and are read at runtime by StateTree tasks, a leap slam computed as a ballistic LaunchCharacter arc whose air time is the length of a notify window, and a server-authoritative arena entrance (fade out, teleport, spawn the boss on the black screen, fade in). With the test counts and frame time."
date: 2026-12-20
publishAt: 2026-12-20
workedOn: 2026-11-13
track: "Sevarog boss"
category: "Build Logs"
sidebar: "Sevarog Boss"
image: /blog/pseudo-sevarog-c.jpg
outline: deep
tags: [UE5, AI, StateTree, GAS, Animation, Character Movement, Multiplayer, Boss]
---

# A Boss Leap Slam in UE5 Without Root Motion or Motion Warping: a Ballistic LaunchCharacter Arc Timed by an AnimNotifyState, Pattern Cooldowns Read From a Data Asset by StateTree Tasks, and a Fade-and-Teleport Arena Entrance

If you want an enemy to jump onto the player and your clips have no root motion, you can solve for the jump instead. Fix the landing spot when the attack starts, take the air time from the length of an anim notify window, and launch the character with the velocity that covers that distance in exactly that time under gravity. That's how the leap slam of PSEUDO's second boss, Sevarog, works. This build log also covers moving the boss's attack patterns into data so tuning doesn't need a tree rebuild, and the fade-to-black entrance that takes the player into a sky arena and spawns the boss while the screen is dark.

<figure>
  <img src="/blog/pseudo-sevarog-c.jpg" alt="Sevarog in the blood arena right after the fade in, with the player wading in the foreground." loading="lazy">
  <figcaption>Sevarog in the blood arena right after the fade in, with the player wading in the foreground.</figcaption>
</figure>

## The kit, and what it reuses

PSEUDO is my third-person action RPG. Its first boss, Rampage, already had the boss template: [phases in a StateTree](./2026-11-18-pseudo-boss-phases-statetree) with a weighted-random choice of patterns, a melee trace, ground AoEs with a warning ring, and projectiles. Sevarog replaces Rampage on the opening map and fights in the [blood-floor arena](./2026-12-20-pseudo-blood-river-floor-local-niagara-fluid-patches-flow-map) built in the same pass. His kit comes from Paragon's Sevarog, whose assets I copied into my own folders:

| Attack | What it does | Range / cooldown | Defence it calls for |
|---|---|---|---|
| Swing 1, 2 | Hammer swings | 0–280 cm, 3 s | Basic, staggers |
| Swing 3 | Heavier swing | 0–280 cm, 5 s | Strong, knocks back, x1.3 |
| Subjugate | Slam AoE, 380 cm radius, 250 cm ahead | 0–450 cm, 9 s | Special, knocks down, x1.6 |
| Soul Siphon | Ghost-hand projectile, needs line of sight | 500–2200 cm, 7 s | Ultra, knocks back, x1.2 |
| Reaper Leap (phase 2) | Leap slam, 420 cm AoE, max 1600 cm | 600–1600 cm, 12 s | Ultra, knocks down, x2.0 |

Everything except the leap reuses an existing mechanism. The patterns chain them:

| Pattern | Steps | Phase |
|---|---|---|
| Hammer Combo | Swing 1 → Swing 2 → Swing 3 | 1 and 2 |
| Harvest | Swing 1 → Swing 2 → Subjugate | 2 |
| Reaper Leap | Reaper Leap | 2 |
| Attack loop | any single attack that's ready | 1 and 2 |

Phase 2 starts at 50 % HP: a short power-up montage, an enrage effect, and a montage play rate of 1.15. The defence types and reactions follow the game's [defense rules](/wiki/pseudo/systems/defense); the general enemy setup is on the [enemy AI page](/wiki/pseudo/systems/enemy-ai).

<figure>
  <img src="/blog/pseudo-sevarog-01.jpg" alt="Subjugate: the hammer slams into the floor and the blast throws up the blood." loading="lazy">
  <figcaption>Subjugate: the hammer slams into the floor and the blast throws up the blood.</figcaption>
</figure>

## Pattern numbers in the data asset, structure in the tree

Rampage's numbers live in its StateTree. That's fine until you tune: changing a cooldown meant rebuilding the tree. For Sevarog I added a list of boss patterns to the enemy data asset (tag, steps, phase flags, weight, cooldown, min and max range) plus a weight for the single-attack loop, and an editor function that builds the tree from that data. The tree has the same layout as Rampage's: Idle and Combat, Combat split into phase 2 and phase 1, weighted random choice between patterns, and the shared combat loop linked in. [Epic's StateTree overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-state-tree-in-unreal-engine) explains the tasks and conditions this builds on.

The runtime rule is small. The pattern task and the "pattern ready" condition still have their own cooldown and range fields, but when the boss's data lists the pattern, the data wins:

```cpp
const FPseudoBossPattern* Pattern = PseudoStateTreeTasks::FindBossPattern(Controller, Data.PatternTag);
Controller->StartCooldown(Data.PatternTag, Pattern ? Pattern->Cooldown : Data.Cooldown);
...
if (const FPseudoBossPattern* Pattern = PseudoStateTreeTasks::FindBossPattern(Controller, Data.PatternTag))
{
	return Distance >= Pattern->MinRange && Distance <= Pattern->MaxRange;
}
```

So cooldowns and ranges can be tuned in the data asset with the game running the same tree. Weights, phase flags and steps change the tree's structure, so those still need a rebuild. Rampage has no data patterns and keeps its numbers in its tree; none of its assets changed.

## Solving the leap instead of animating it

The leap clip is Paragon's ultimate swing. It has no root motion, and my enemies have no Motion Warping component, so the clip alone would play the jump in place. The leap is code in the enemy attack ability, driven by a gameplay event from an anim notify state:

1. **At the attack start** the landing spot is fixed: the target's position, clamped to `LeapMaxDistance` (1600 cm). The AoE warning ring is drawn there for the whole wind-up, so the player sees where it will land.
2. **The notify state's window is the air time.** It sends `Event.Enemy.Leap` with its length as the magnitude. Since montage time isn't wall time, the window is divided by the montage's rate scale and the phase play rate.
3. **The server launches a ballistic arc.** The horizontal speed covers the distance in the air time, and the vertical speed is whatever rises and falls back to the goal height in that time: v_z = (Δz + ½ g t²) / t.
4. **The slam's AoE is centred on where the body landed**, not on the planned spot.

```cpp
// Air time = the leap window (montage time), scaled by the montage's rate scale and the phase play rate
const float PlayRate = FMath::Max((Phases ? Phases->GetMontagePlayRate() : 1.f) * (ActiveMontage ? ActiveMontage->RateScale : 1.f), 0.1f);
const float AirTime = FMath::Max(Payload.EventMagnitude / PlayRate, 0.15f);
const float Gravity = Movement ? FMath::Abs(Movement->GetGravityZ()) : 980.f;
// Ballistic arc: flat speed covers the distance in AirTime, vertical speed rises and falls back to the goal height
const FVector Delta = LeapTarget - Start;
FVector Velocity = FVector(Delta.X, Delta.Y, 0.f) / AirTime;
Velocity.Z = (Delta.Z + 0.5f * Gravity * AirTime * AirTime) / AirTime;
Character->LaunchCharacter(Velocity, true, true);
```

Clients see the arc through normal replicated movement, because the server moves the character with the movement component.

<figure>
  <img src="/blog/pseudo-sevarog-03.jpg" alt="Reaper Leap in the air: Sevarog at the top of the arc, with the warning ring drawn on the floor around the player." loading="lazy">
  <figcaption>Reaper Leap in the air: Sevarog at the top of the arc, with the warning ring drawn on the floor around the player.</figcaption>
</figure>

The window length decides how the leap feels. With a 0.6 s window the "leap" was a 44 cm-high flat lunge. I play the montage at rate 0.6 with the window from 0.05 to 0.74 clip seconds and the hit at 0.74, which gives 1.00 s in the air in phase 2, an arc of about 1.2 m, and roughly 1.07 s of visible ring before the slam. The test log showed leaps of 1423, 800 and 1378 cm, each in 1.00 s with an apex of 122 cm.

<figure>
  <img src="/blog/pseudo-sevarog-04.jpg" alt="Reaper Leap landing on the player: the hammer comes down where the ring was." loading="lazy">
  <figcaption>Reaper Leap landing on the player: the hammer comes down where the ring was.</figcaption>
</figure>

## Getting the player into a sky arena

The arena is 103 m above the ground, so the fight needs an entrance. I didn't make a new actor for it. The existing boss trigger, which already starts the stage's boss fight, got an optional entry trigger (the level's trigger box in front of the orb), an arena entry point, a spawner, an optional cutscene actor with a duration, and fade times. When the player touches the box, the server runs this on real time (`FPlatformTime`), the same way the one-way portal does:

```mermaid
sequenceDiagram
  participant P as Player (server pawn)
  participant T as Boss entrance
  participant S as Boss spawner
  participant G as GameMode
  P->>T: overlaps the trigger box
  T->>P: ClientSetCameraFade 0->1 (0.8 s), ignore move input
  Note over T: optional cutscene (Level Sequence) for CutsceneDuration
  T->>P: TeleportTo arena entry + ClientSetRotation
  T->>S: SpawnEnemies() -> Sevarog
  Note over T: black hold 0.6 s
  T->>P: ClientSetCameraFade 1->0 (1.0 s), move input back
  T->>G: StartStageBossFight(Sevarog)
```

The fades are the engine's client camera fade RPC; the move is a server `TeleportTo` plus a client rotation. The boss is spawned during the black hold, not at level start, so nothing runs up in the sky before the fight. The spawner got a small getter so the trigger can hand the spawned boss to the stage flow, which then treats the boss's death as the victory branch. The boss's engage radius is 3000 cm, enough to cover the whole 36 m floor.

The cutscene slot plays a Level Sequence Actor by reflection (`GetSequencePlayer`, then `Play`) for a fixed duration, because the game module doesn't depend on the `LevelSequence` module and I didn't want to add that dependency in this pass. The arena also needed navigation: the opening map had none, so I added a nav bounds volume over the floor only and saved a static nav mesh, since the floor never changes.

One bug from outside the boss: a map rename had moved the stage data's map reference to the old prologue map, so the opening map had no stage data at all. A boss death went to the ending instead of the victory branch. Pointing the stage data back at the opening map fixed it.

<figure>
  <img src="/blog/pseudo-sevarog-02.jpg" alt="Soul Siphon: the ghost-hand projectile hits the player at range." loading="lazy">
  <figcaption>Soul Siphon: the ghost-hand projectile hits the player at range.</figcaption>
</figure>

## Three test runs

The tests ran in a listen-server play session with one player, using a script that gives the player a lot of HP, walks them into the trigger box, then places them 230 cm or 700 to 1400 cm from the boss every 6 seconds, forces phase 2 with a big hit, and finally kills the boss. Run 1 placed the player at the arena edge, so no far attacks fired. In run 2 the leap event never fired because the notify's tag was empty. Run 3, after the fix and an editor restart:

| Check | Result |
|---|---|
| Entrance | fade out 0.80 s, teleport at 0.80 s, boss spawned at 0.95 s, fade in at 1.56 s, fight started at 2.58 s |
| Attacks fired | Swing 1: 18, Swing 2: 16, Swing 3: 6, Subjugate: 7, Soul Siphon: 5, Reaper Leap: 3 |
| Patterns | Hammer Combo 3, Harvest 3, Reaper Leap 2 |
| Phase 2 | 4000 damage on 6000 HP entered phase 2 at play rate 1.15; Harvest and the leap only after that |
| Boss death | victory branch |
| Frame time, boss in view | 11.84 ms average, p95 14.05 ms at 1080p High (11.70 ms without the boss) |

Not tested: a fight by hand (the script never attacks the boss, so no stagger on him), the player dying in the fight, a real cutscene in the slot, and co-op, since the opening map is single player.

## Using the leap in your own project

- **Pick the landing spot at the attack start** and draw it on the ground for the whole wind-up.
- **Put the air time on the animation**, as an anim notify state window, and divide by every rate that scales the montage. Then the arc always ends where the clip's slam frame is.
- **Solve the launch**: horizontal = Δxy / t, vertical = (Δz + ½ g t²) / t, with g from the movement component. `LaunchCharacter` with both overrides on replaces the current velocity.
- **Centre the damage on where the body lands**, so a blocked or clamped leap still hits where it visibly hits.
- **Give it a usable window length.** Mine needed about a second; 0.6 s read as a lunge.
- For patterns, **keep the numbers designers tune in data** and let the tree tasks look them up. Only structure needs a rebuild.

## Open after this pass

All three heavy reactions (knockback, knockdown, launch) use the same knockback clip, and the pack has no get-up clip. Soul Siphon doesn't heal yet, phase 2 has no shield or breakable parts, and the leap has no dedicated air pose. Whether the cutscene should go through the `LevelSequence` module properly is still undecided.

Related: [the boss's robe simulated with a RigidBody node](./2026-12-29-pseudo-boss-cloth-rigidbody-node-post-process-anim-blueprint) and [the ground slam effects on the leap and the hammer slams](./2026-12-29-pseudo-ground-slam-anim-notify-niagara-decal-camera-shake), and [the same leap reused for another boss with a landing spot pulled back toward the boss until it is safe](./2027-01-02-pseudo-boss-recovery-step-safe-landing-leap-slam-attack-choice-by-distance).
