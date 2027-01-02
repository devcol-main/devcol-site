---
title: "An Enemy Attack Telegraph in UE5 GAS That Tells the Player Which Defense Works: a Gameplay Cue That Follows the Attack Montage, a Flash That Ends on the Hit Frame, and an Enum Rename With EnumRedirects"
description: "How I built colour-coded attack warnings for a UE5 Gameplay Ability System action game: the defense type as an enum on each attack, an executed gameplay cue that carries the attack montage so a client never reads the previous attack's montage, a Niagara flash timed from Montage_GetPosition and the effective play rate that is cut with DeactivateImmediate at the hit, the auto-destroy crash that came with it, and renaming enum values in saved assets with CoreRedirects."
date: 2026-12-05
publishAt: 2026-12-05
workedOn: 2026-11-07
track: "Combat"
category: "Build Logs"
sidebar: "Attack Type Telegraph"
image: /blog/pseudo-attack-hint-c.jpg
outline: deep
tags: [UE5, GAS, Gameplay Cues, Niagara, Animation Montage, Combat]
---

# An Enemy Attack Telegraph in UE5 GAS That Tells the Player Which Defense Works: a Gameplay Cue That Follows the Attack Montage, a Flash That Ends on the Hit Frame, and an Enum Rename With EnumRedirects

In PSEUDO, guarding, parrying and dodging do not all work on every enemy attack, so the player needs to see which answer an attack takes before it lands. This post shows how that warning is built: one enum value per attack, one gameplay cue that each machine times against its own copy of the attack animation, and a short coloured flash that ends on the hit frame. The part that carries over to any game with timed warnings is the timing. Compute the warning from the montage position and its effective play rate, pass the montage in the cue instead of looking up "the current montage", and remove the effect with `DeactivateImmediate` at the hit. A fading effect stays visible past the moment it is supposed to mark.

<figure>
  <img src="/blog/pseudo-attack-hint-c.jpg" alt="A minion winding up its slam with an orange flare across it: a Special attack, so only a dodge or a perfect parry works." loading="lazy">
  <figcaption>An orange flare on a minion's slam: a Special attack, so only a dodge or a perfect parry works.</figcaption>
</figure>

## Four attack types, four answers

Every enemy attack has one of four types. The colour tells the player which defenses still work:

| Type | Colour | Guard | Parry | Perfect parry | Dodge |
|---|---|---|---|---|---|
| Basic | none | yes | yes | yes | yes |
| Strong | blue | yes | yes | yes | yes |
| Special | orange | no | no | yes | yes |
| Ultra | red | no | no | no | yes |

Strong answers exactly like Basic. It exists to say "this one hits harder", for attacks such as the boss's third swing or a minion's third slash. The rules themselves are on the [Defense](/wiki/pseudo/systems/defense) wiki page. This post is about the warning.

## The type as data on each attack

Before this work, "Strong" was not stored anywhere. It was a rule at runtime: a basic attack whose hit reaction tier was Knockback or higher counted as strong. I checked that rule against all 35 attacks in the game, and it gave the right colour for every one, so it was not broken on the data.

I replaced it with a real enum value anyway. The type is now a field on each attack entry in the enemy's data asset, so it can be read and edited where the attack is defined. A tuning change to a reaction tier can no longer change a warning colour by accident. And a hard-coded magic value in the cue code went away. The cost was setting nine attack entries across six assets.

The defense code needed one changed line, because Strong answers like Basic:

```cpp
else if (AttackType == EPseudoAttackDefenseType::Basic || AttackType == EPseudoAttackDefenseType::Strong)
```

## A cue that carries its own montage

Enemies run on the server. When an attack of any type other than Basic starts, the attack ability executes a gameplay cue with the type in `RawMagnitude` and the attack montage in `SourceObject`:

```cpp
if (Attack->DefenseType != EPseudoAttackDefenseType::Basic)
{
	Parameters.RawMagnitude = static_cast<float>(Attack->DefenseType);
	Parameters.SourceObject = Attack->Montage;
	ASC->ExecuteGameplayCue(PseudoGameplayTags::GameplayCue_Telegraph_Defense, Parameters);
}
```

A gameplay cue is a good fit here because the warning is cosmetic. Cues are not sent reliably, so the GAS docs recommend keeping gameplay-relevant work out of them ([Understanding the Gameplay Ability System](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system)). Losing a warning on one client now and then is acceptable; the hit itself is judged on the server either way.

The montage in `SourceObject` is there because of ordering. My first version had the cue follow whatever montage was active on the enemy. On a client, the cue can arrive before the replicated montage for the new attack does. The montage still playing at that moment is the previous attack, which is already past its hit window, so the warning would switch itself off at once. I found this by reading the code and did not reproduce it on the old version. With the montage passed in, a natural 60-second boss fight lost none of its warnings on either machine.

Each machine (server and clients) then watches that montage on its own animation instance. Nothing else is sent.

## First look: particles for the whole wind-up

The first version put coloured particles on the enemy's body from the start of the attack until its first hit window opened (or until a projectile was released). It also had a strong point light, which in screenshots tinted the enemy, the floor and the players, so I set its intensity to 0.

<figure>
  <img src="/blog/pseudo-attack-hint-05.jpg" alt="Top-down view of a minion winding up with blue particles on its body, next to two players and an orange area warning ring." loading="lazy">
  <figcaption>The first version: blue particles on a minion for the whole wind-up. The orange rings are a separate area-attack warning.</figcaption>
</figure>

The timing was right, within 0.1 s of the hit window on both machines for every attack type, and it stopped early when the enemy was staggered or killed in the wind-up. But "stop" meant `Deactivate()`: emission stops and the existing particles fade out over 1 to 1.5 s. So colour was still visible after the hit. At about 16 m the blue dots on a minion were also hard to see.

## Second look: a flash that ends on the hit

The version in the game now shows nothing during most of the wind-up. A bright flare and light appear 0.25 s before the hit and are gone at the hit.

<figure>
  <img src="/blog/pseudo-attack-hint-01.jpg" alt="A minion mid-swing with a thin blue ray through it: a Strong attack, 0.06 s into the flash." loading="lazy">
  <figcaption>Strong: a thin blue ray through the attacking minion, 0.06 s into the flash.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-attack-hint-02.jpg" alt="A siege minion with a tall red ray and a red glow on its body: an Ultra attack." loading="lazy">
  <figcaption>Ultra: a red ray and red light on a siege minion firing its shell. Only a dodge works.</figcaption>
</figure>

### When to start and when to stop

The hit moment is the same point the first version used: the start of the first hit window notify, or the projectile release. Each update, the cue works out how much real time is left before it, from this machine's montage:

```cpp
const float Position = AnimInstance->Montage_GetPosition(Montage);
if (!bPlaying || Position >= Hint->TriggerTime)
{
	EndHint(*Hint, Position);
	return;
}

const float Rate = AnimInstance->Montage_GetEffectivePlayRate(Montage);
const float Remaining = (Hint->TriggerTime - Position) / FMath::Max(Rate, UE_KINDA_SMALL_NUMBER);
```

Dividing by the effective play rate keeps slowed clips right: the minion's slam plays at 0.7, so its 0.23 s of montage time is longer in real time. When `Remaining` drops to the flash length (0.25 s), the effect spawns. An attack whose whole wind-up is shorter than that gets a shorter flash.

The check runs every 0.01 s of world time. The first version checked every 0.05 s, which was fine for a warning lasting a second but could be later than the entire 0.25 s here. It uses world time so a game-wide slow motion slows the check together with the montage (I did not measure that case).

[Animation montages](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-montage-in-unreal-engine) are already where the project times attacks, so the montage position is the obvious clock. A timer started when the cue arrives would drift from the animation as soon as the play rate or a hitstop changed it.

### Ending on the hit frame

Two things make the flash end on time. The cue passes the time left to the Niagara system as a user parameter, so the particles' own lifetime runs out at the hit. And when the montage reaches the hit moment, or stops playing because of a cancel or death, the cue calls `DeactivateImmediate()`, which removes everything at once with no fade.

That call caused the one crash of this work. The first version called `DestroyComponent()` right after `DeactivateImmediate()`. The system was spawned with auto-destroy on, so deactivating it already destroyed the component, and the second call went through a pointer that was now null. The fix was to delete the second call. If you spawn Niagara with auto-destroy, treat the component as gone after you deactivate it.

<figure>
  <img src="/blog/pseudo-attack-hint-03.jpg" alt="The siege minion one frame after the hit: no ray and no red light left, only the separate orange ground ring." loading="lazy">
  <figcaption>The first frame after the hit: the ray and the light are gone. The orange ring on the floor is a separate area warning.</figcaption>
</figure>

### Light, colour and where it sits

The flash has a point light again, at half the old strength (30000, radius 700) and only for the length of the flash, fading in and out with it. One small catch: a light colour is clamped to 0–1, while the particle colours are HDR values above 1 so they bloom. Passing the same colour to the light turned orange into yellow, so the colour is normalized before it goes to the light.

The effect sits halfway between the centre and the top of the capsule. The mesh origin is at the feet and a scaled mesh would move any fixed offset, so this one rule works on every enemy without a socket on each skeleton.

### Two drafts behind one field

I built two looks and put them behind one field on the cue, plus a console variable to switch them without a restart. Draft A is a long thin ray at a random angle with a few sparks. Draft B is a very long line, always horizontal on screen, with a glowing ball on the enemy. B is louder and its ball shows which enemy is attacking, but the line crosses other enemies in a group. A is the one in use.

<figure>
  <img src="/blog/pseudo-attack-hint-04.jpg" alt="Draft B on the same slam: an orange line across the whole screen with a bright ball on the minion." loading="lazy">
  <figcaption>Draft B on the same slam: a screen-wide line with a ball marking the attacker.</figcaption>
</figure>

### What the measurements showed

I ran every typed attack on a listen server with one client, both drafts, and logged when the flash started and ended against each machine's montage.

- The flash never ran more than 0.020 montage seconds past the hit moment, which is one or two frames. It is removed on the first check that sees the montage past the hit, so "nothing after the hit" holds to that precision, not exactly.
- Flashes lasted 0.23 to 0.25 s, except on the shortest wind-ups: a minion's third slash got 0.18 to 0.21 s.
- Both machines logged 25 flashes on and 25 off, at matching positions.
- A stagger in the wind-up ended the flash at once (the slam at 0.13 of a 0.23 hit moment), and so did death.
- Basic attacks showed nothing on either machine.

## Renaming the enum without resaving everything

The enum values started out as `Parryable`, `Unblockable` and `DodgeOnly`. Shortly after, I renamed them to the player-facing names Basic, Special and Ultra (Strong kept its name). Fifteen enemy data assets store these values.

I kept the order and the numbers. The cue sends the type as a number in `RawMagnitude`, so reordering would have risked a wrong colour for no gain. The rename itself is a core redirect ([Core Redirects](https://dev.epicgames.com/documentation/unreal-engine/core-redirects-in-unreal-engine)):

```ini
+EnumRedirects=(OldName="/Script/PSEUDO.EPseudoAttackDefenseType",NewName="/Script/PSEUDO.EPseudoAttackDefenseType",ValueChanges=(("Parryable","Basic"),("Unblockable","Special"),("DodgeOnly","Ultra")))
```

I only resaved the three assets whose data actually changed. The other twelve still store the old names and load through the redirect, so the redirect has to stay until they are all resaved. To check nothing moved, I read every attack in every enemy asset before the change and again after an editor restart. The counts matched (16 Basic, 9 Strong, 4 Special, 6 Ultra) with zero differences. Then I changed the minion's slam from Strong to Special on purpose. One test attack was also named by a gameplay tag ending in `Unblockable`; that tag got a `+GameplayTagRedirects` line in the same way.

## What is still open

- Every look check was a frozen frame. How a 0.25 s flash reads at full speed is not judged yet.
- The warning is now very short. On the fastest slash, about 0.2 s is all the warning there is. If that proves too hard to react to, the flash length is one field, but it can never be longer than the wind-up.
- The client in my tests ran in the same process with no network delay. With real latency, the client's montage starts later, so its flash would end later than the server's hit by about that delay.
- The light is strong on pale enemies, close to a red wash on the siege minion.

## Building a warning like this in your own game

1. Store the defense type on each attack as data. Do not derive it from another tuning value.
2. Fire one cosmetic gameplay cue per attack and pass the attack montage in it. Never look up "the current montage" when the cue arrives.
3. On each machine, compute the time left as `(hitTime - Montage_GetPosition) / Montage_GetEffectivePlayRate`, and check it often enough for the shortest warning you show.
4. Remove the effect with `DeactivateImmediate()` at the hit, cancel or death. If the system auto-destroys, do not touch the component after that.
5. Normalize HDR colours before giving them to a light.
6. Rename enum values with `EnumRedirects` / `ValueChanges`, keep the numeric order if anything sends the value as a number, and keep the redirect until every asset is resaved.

Related: the area attacks that draw the orange floor rings are in [Area Attacks in UE5 GAS](./2026-11-18-pseudo-aoe-attacks-server-validated), and the server-side parry and dodge judgement the colours point to is in [Server-Judged Parry and Dodge](./2026-11-17-pseudo-server-judged-parry-dodge). Two later telegraphs build on the same cue path: the sniper's [aim line that locks on a replicated point](./2027-01-03-pseudo-sniper-aim-line-replicated-lock-point-gameplay-cue-projectile-sweep-impact) and the [sector decal for cone attacks](./2027-01-03-pseudo-cone-aoe-summoned-turret-single-bone-skeletal-mesh-stationary-enemy).
