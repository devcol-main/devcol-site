---
title: "Attack Tokens in UE5: Limiting How Many Enemies Attack at Once, With One Return Point, EQS Strafe Spots and Detour Crowd"
description: "How I limited a UE5 multiplayer game to three attacking enemies per player with an attack token pool on the player pawn: when to take tokens so none leak, the single function that gives them back, a retry delay and an approach time limit, EQS queries for strafe and firing spots, and the chord filter that keeps strafers inside their distance band."
date: 2026-12-01
publishAt: 2026-12-01
workedOn: 2026-11-05
track: "Enemy AI"
category: "Build Logs"
sidebar: "Attack Tokens and Strafe"
image: /blog/pseudo-attack-tokens-c.jpg
outline: deep
tags: [UE5, AI, State Tree, EQS, Detour Crowd, Multiplayer]
---

# Attack Tokens in UE5: Limiting How Many Enemies Attack at Once, With One Return Point, EQS Strafe Spots and Detour Crowd

When six enemies swing at one player at the same time, the player cannot read or answer any of them. The usual answer is an attack token system: each player has a small pool, an enemy must hold tokens to attack, and the rest wait. This post is about building that in PSEUDO so it cannot leak. The answer in one line: take the tokens when the enemy starts walking in to attack, and give them back from exactly one function, called when the attack ability ends, plus one fallback for an approach that never reached a swing. The second half covers what waiting enemies do, using EQS to pick strafe and firing spots, and a small geometry filter that keeps them inside their distance band.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-attack-tokens-c.jpg" alt="Tokens are taken when the approach starts and returned by one function when the attack ability ends." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-attack-tokens-c-dark.jpg" alt="Tokens are taken when the approach starts and returned by one function when the attack ability ends." loading="lazy">
</figure>

This builds on the enemy roles from [Ranged, Artillery and Flying Enemies in UE5](./2026-12-01-pseudo-enemy-roles-ranged-artillery-flying). How an enemy picks its attack is on the [Enemy AI wiki page](/wiki/pseudo/systems/enemy-ai).

## The rules

- Each player holds 3 tokens. The pool is server only.
- An attack's cost comes from its data: 1 for a light attack, 2 for a heavy one.
- Bosses and mid-bosses are exempt through a flag in their data.
- Fights between enemies (a confused enemy hitting another) do not use tokens.
- Waiting enemies strafe at a set distance, on spots chosen by EQS, with Detour Crowd avoidance.
- Ranged enemies pick a firing spot with a clear line, also by EQS.
- Flying enemies use tokens but keep their own air movement, with no nav-mesh query.

<figure>
  <img src="/blog/pseudo-attack-tokens-03.jpg" alt="Six melee minions around one player in the test map; the token pool decides which of them may attack." loading="lazy">
  <figcaption>Six melee minions around one player in the test map; the token pool decides which of them may attack.</figcaption>
</figure>

## Where the pool lives

The pool is a component on the player pawn. It only counts. The rules about when to take and when to give back live in the AI controller, next to the enemy's other decisions, and the State Tree only says when each step runs.

I put it on the player because "who may attack this player" belongs to the player. It also means enemies have no pool, so an enemy attacking another enemy finds nothing to take and needs no special case. A new pawn gets a fresh pool, and enemies keep a weak pointer to the pool they took from. I considered a world subsystem with a map of players, which is a global holding per-player data, and the player state, which survives pawn swaps, but nothing here needs that.

The pool's check has one detail worth copying:

```cpp
bool UPseudoAttackTokenComponent::CanAfford(int32 Cost, const UObject* Holder) const
{
	const int32 Limit = GetTokenLimit();
	// An attack that costs more than the whole pool would wait forever: it costs the whole pool instead. A limit of 0 still blocks all.
	const int32 Needed = FMath::Min(Cost, FMath::Max(Limit, 1));
	return GetTokensInUse() - GetHeldCost(Holder) + Needed <= Limit;
}
```

If someone lowers the limit to 1, a heavy attack with cost 2 would otherwise never be affordable.

## When to take the tokens

This decision is what makes the system work or leak. There are three places you could take them:

- **At the swing.** Every waiting enemy sees a free token, rushes in, and all but one get sent back when they arrive.
- **When the attack is selected.** In the State Tree there is a gap between the Select Attack state and the Approach state. If the brain stops in that gap, the token is gone for good.
- **When the approach starts.** This is what I chose. The enemy that walks in already holds the right to attack.

```mermaid
flowchart TD
    Select["SelectAttack<br/>candidates = cooldown + tags + affordable"]
    Strafe["Strafe<br/>EQS strafe query, walk, face target"]
    Approach["Approach<br/>takes the tokens, then walks<br/>(ranged: EQS firing spot)"]
    Attack["Attack<br/>GAS ability, montage + notifies"]
    Return["ReleaseAttackToken<br/>the one function that gives tokens back"]
    Select -- "an attack fits" --> Approach
    Select -- "nothing fits, ground enemy" --> Strafe
    Select -- "nothing fits, flyer / exempt" --> Select
    Strafe -- "an attack could start" --> Select
    Approach -- "in range + clear line" --> Attack
    Approach -- "failed: too long, target switched" --> Select
    Attack -- "ability ended" --> Select
    Attack -- "EndAbility: finished, cut, owner dead, target gone" --> Return
    Approach -. "never reached a swing: controller Tick" .-> Return
```

## One function gives them back

Whatever ends an attack (it finished, a hit cut it, the enemy died, the target vanished), the attack ability's `EndAbility` runs. That is the natural single return point, and the release function is safe to call when nothing is held.

Taking tokens before the walk adds one case `EndAbility` never sees: an approach that ends without any attack. So the controller's tick has a second caller with one clear condition: holding tokens, not approaching, and no attack running.

```cpp
// UPseudoGameplayAbility_EnemyAttack::EndAbility: whatever ended the attack
if (APseudoAIController* Controller = Cast<APseudoAIController>(Pawn->GetController()))
{
	Controller->ReleaseAttackToken();
}

// APseudoAIController::Tick: tokens taken for an attack that never started
if (HeldTokenPool.IsValid() && !bApproachActive && !IsAttackRunning())
{
	ReleaseAttackToken();
}
```

Could that tick catch the moment between Approach and Attack and release too early? No: a state's exit and the next state's enter happen in the same tree update, so the tick never sees a gap. At worst it releases one frame late, which only keeps a token busy longer; the limit still holds.

The option I rejected was releasing in the Approach task's `ExitState` based on its run status. `ExitState` also runs on the way into Attack, and a brain stop or a tag transition makes the status unreliable.

On top of that, the pool holds weak pointers to the holders, not a counter. A destroyed enemy can never keep a token, even if no callback ran. A plain counter with one missed return means every other enemy waits forever.

## Two timers that keep the fight moving

- **Retry delay, 1 s.** Without it, the enemy that just gave its token back often won it again, because of tick order. A fair queue would do the same job with more code.
- **Approach limit, 6 s.** A target that keeps running would otherwise let one enemy hold a token forever while the others wait.

## What waiting enemies do

Standing still in a ring looks bad, so waiting is a real State Tree state: Select Attack fails into Strafe when nothing is affordable. I made it a state rather than hiding it inside the Select Attack task because it then shows in the State Tree debugger. The bosses' own trees are not touched.

The strafe spots come from an [Environment Query System](https://dev.epicgames.com/documentation/en-us/unreal-engine/environment-query-system-in-unreal-engine) query: points on a circle around the target, away from other enemies, with the target visible. The query is an asset, so the rules can be read in the EQS editor, and one query serves every enemy. The numbers come from each enemy's data and go in as query parameters:

```cpp
FEnvQueryRequest Request(Strafe.Query, Self);
Request.SetFloatParam(PseudoEQS::StrafeRadius, Strafe.Distance);
Request.SetFloatParam(PseudoEQS::StrafeMin, Strafe.Distance - Strafe.Tolerance);
Request.SetFloatParam(PseudoEQS::StrafeMax, Strafe.Distance + Strafe.Tolerance);
// Longest straight walk between two circle points that stays inside the band (chord touching the inner edge), with a margin
const float Inner = Strafe.Distance - Strafe.Tolerance;
Request.SetFloatParam(PseudoEQS::StrafeMaxStep, 1.8f * FMath::Sqrt(FMath::Max(FMath::Square(Strafe.Distance) - FMath::Square(Inner), 0.f)));
StrafeQueryId = Request.Execute(EEnvQueryRunMode::RandomBest25Pct, this, &APseudoAIController::OnStrafeQueryFinished);
```

Two things the first version got wrong:

- **Two enemies picked the same free spot.** The "away from other enemies" context only used their current positions. It now also includes where other strafers are walking to.
- **Walking across the circle left the band.** Path following walks in a straight line, so a walk to a far spot on the circle cuts through the middle. In a 300 to 600 cm band I measured enemies getting as close as 209 cm. The last parameter above fixes that. A straight line between two points on a circle of radius R stays outside the inner radius R - T as long as it is no longer than the chord that touches the inner circle, which is 2·√(R² − (R − T)²). The filter uses 1.8 instead of 2 for a margin. With it, 0 of 14,262 samples were outside the band. An enemy too far away finds no spot and walks toward the target until it can.

Strafing enemies walk at 0.6 times their speed and pick a new spot every 2 seconds. Each enemy's band is in its data: melee 450 ± 150 cm, ranged 800 ± 200 cm (outside its keep distance of 500), siege 1100 ± 200 cm. So melee enemies wait out of reach.

<figure>
  <img src="/blog/pseudo-attack-tokens-01.jpg" alt="The strafe query in the EQS editor: points on a circle around the target, scored by distance to the target, to other enemies and to the enemy itself, with a visibility trace." loading="lazy">
  <figcaption>The strafe query in the EQS editor: points on a circle around the target, scored by distance to the target, to other enemies and to the enemy itself, with a visibility trace.</figcaption>
</figure>

### Detour Crowd, set per enemy

Waiting enemies use Detour Crowd avoidance with separation. Flyers are out of the crowd, since they are not on the nav mesh. The boss is an obstacle only: it keeps the plain path following it had before, so it could not regress, and the others steer around it. I had a separate crowd problem with a large enemy earlier, written up in [A Large UE5 Enemy That Twitches While Strafing](./2026-11-20-pseudo-detour-crowd-max-agent-radius-jitter).

## A firing spot the shooter walks all the way to

Ranged enemies run a second query for a spot with a clear line to the target. The first version stopped walking as soon as the line was clear. The shooter ended up 7 cm past the corner of the cover, and the first of 10 bolts hit the cover. Now the walk to the spot is finished, and the query's line test uses a 30 cm sphere instead of a line, so the bolt's own size fits through. After that, 9 of 9 bolts hit, on both a host and a client target.

<figure>
  <img src="/blog/pseudo-attack-tokens-02.jpg" alt="The firing-spot query: a donut around the target, kept away from other enemies, with a 30 cm sphere trace to the target and a path check from the shooter." loading="lazy">
  <figcaption>The firing-spot query: a donut around the target, kept away from other enemies, with a 30 cm sphere trace to the target and a path check from the shooter.</figcaption>
</figure>

## How I tested it

PIE with a listen server and one client, each scenario in a fresh session, with targets held in place and given a lot of HP. Results were read every frame, at about 59 fps.

| Check | Result |
|---|---|
| 6 melee enemies on one player, 60 s | Never over 3 in use, on host and client; the sum of holders matched the pool in every frame; 17 to 22 attacks per enemy |
| Kill or stagger mid-swing | The token came back in the same frame as the hit, 4 of 4 |
| Nobody stuck with tokens free | Longest wait with a free token: 1.0 s, the retry delay |
| Two players | Each pool capped at 3 on its own |
| Waiting enemies move | Limit 0: each walked 2,693 to 4,051 cm in 43 s |
| No overlap | Closest centers 80 to 96 cm (capsules touch at 68) |
| Boss | Attacked with the limit at 0, held no tokens |
| Flyers | Limit 1, two flyers: never over 1, never entered the Strafe state |

Two of my first test runs were invalid. A client run in the same PIE session as the host run kept chasing the host, so the host's pool filled and the run proved nothing. A two-player test had all six enemies on one player. Fresh sessions and enemy groups placed apart fixed both.

Not measured yet: a player moving freely, a cost-2 attack in isolation, and how it feels. Open items: the melee minion has no side-step clips, so its feet may slide while strafing. Heavy attacks only happen when 2 tokens are free, so lights are more common in a full fight; there is no reservation for heavies. Any enemy with its own scripted pattern needs the exempt flag, or its pattern step fails when no token is free.

## Checklist for your own token system

- Put the pool on the thing being attacked, and count holders with weak pointers, not an integer.
- Take tokens when the enemy commits to the approach, not at the swing and not at selection.
- Give them back from one function. Call it from the attack ability's end, plus one fallback for "holding but not approaching and not attacking".
- Add a short retry delay and an approach time limit.
- Clamp the cost to the pool size so a heavy attack cannot wait forever.
- For strafe spots, include where the other enemies are going, not only where they are, and filter out spots further than the chord 2·√(R² − (R − T)²) if you want them to stay in the band while walking straight.
- Make a ranged enemy finish the walk to its firing spot, and test the line with a sphere the size of the projectile.
