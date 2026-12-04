---
title: "Burn, Slow and Poison Status Effects in UE5 GAS: a Stack Limit That Refreshes the Timer, a Stronger Slow That Has to Replace the Running One, and Looks Driven by Replicated Tags"
description: "How I added Burn, Slow and capped Poison to a UE5 GAS multiplayer game through one status buildup path: why a stack limit of 1 refreshes a debuff's duration but keeps the old magnitude, so a stronger slow is lost unless you remove the running effect first, and why the status looks live in a component that only follows replicated gameplay tags."
date: 2026-11-30
publishAt: 2026-11-30
track: "Combat"
category: "Build Logs"
sidebar: "Burn, Slow and Poison"
image: /blog/pseudo-status-stack-c.jpg
outline: deep
tags: [UE5, GAS, Gameplay Effects, Status Effects, Multiplayer, Niagara]
---

# Burn, Slow and Poison Status Effects in UE5 GAS: a Stack Limit That Refreshes the Timer, a Stronger Slow That Has to Replace the Running One, and Looks Driven by Replicated Tags

PSEUDO's elemental ammo applies three statuses: Burn from fire, Slow from ice, and Poison. This post covers how they were added on top of the existing status buildup, and one Gameplay Ability System behavior that matters for any debuff that refreshes instead of stacking. With a stack limit of 1, applying the effect again refreshes its duration but keeps the running effect's numbers. That suits a damage over time effect with a fixed rate. For a slow, where a stronger hit should win, the stronger value is silently dropped. The fix is to remove the running effect first, and only when the new one is stronger. The second half of the post is about the looks, which follow replicated tags from a component that holds no gameplay state.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-status-stack-c.jpg" alt="At the stack limit GAS refreshes the timer but keeps the old magnitude, so a stronger slow must replace it." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-status-stack-c-dark.jpg" alt="At the stack limit GAS refreshes the timer but keeps the old magnitude, so a stronger slow must replace it." loading="lazy">
</figure>

What the statuses do in play, and how elements and resistances work, is on the [Elements wiki page](/wiki/pseudo/systems/elements). The buildup system they run through was built earlier and is described in [Elemental Damage, Resistances and Status Buildup in UE5 GAS](./2026-11-16-pseudo-elements-resistances-gas).

## Three statuses on one buildup path

Before this, Poison was the only status. Hits with an element add buildup to a gauge in the damage calculation, and when the gauge reaches the status threshold, an attribute set applies the status effect. Resistance, Luck and decay all act on that gauge.

I put Burn and Slow through the same path. The only new pieces are attributes, effect classes and data; the rules for resistance, Luck and decay come along without any new code. A third status costs an attribute in the status attribute set, an effect class, and an entry in the element's data asset.

The numbers live in each element's data asset:

| Status | Effect | Hit while it runs | Numbers |
|---|---|---|---|
| Burn (fire) | Damage over time | Timer refreshes, no stack | 3 per second, 4 s |
| Slow (ice) | Movement speed down | Timer refreshes. A stronger slow replaces the running one, a weaker one changes nothing | -30 %, 3 s |
| Poison | Damage over time | Adds a stack up to 5 and refreshes the timer | 3 per stack per second, 6 s |

Poison went back and forth. In this build it lost its stacks and became a plain refresh like Burn. Feedback after playing it brought the stacks back with a cap of 5, which is where it is now.

The threshold also changed. Ammo gauges are 10 and the threshold is now 1, so every elemental hit applies or refreshes its status. Before, Poison needed ten hits to show up.

```mermaid
flowchart LR
    A[Hit with an element] --> B[Damage calc adds buildup] --> C[Status attribute set: threshold reached]
    C --> D{Slow stronger than the running one?}
    D -->|Yes| E[Remove the running slow]
    D -->|No| F[Apply: stack limit refreshes the timer]
    E --> F --> G[Status tag replicates] --> H[Look component on every machine: overlay + particles]
```

## Why a stronger slow was lost at the stack limit

Burn and Slow both use a stack limit of 1 with a duration refresh. Hit a burning enemy again, and the effect does not stack: GAS refreshes the timer on the running effect. For Burn that is exactly right, because every Burn ticks at the same rate.

For Slow it is wrong. When the effect is already at its stack limit, GAS refreshes the running effect's duration and keeps its magnitude. The new application's numbers are not used. So if an enemy carries a weak slow and you hit it with a stronger one, the timer resets and the enemy stays at the weak value.

The rule I wanted was "the strongest slow wins, a weaker one changes nothing". To get it, the status set looks at the running slow's magnitude (passed in by SetByCaller) and removes the running effect before applying when the new one is stronger:

```cpp
if (Active && -Active->Spec.GetSetByCallerMagnitude(PseudoGameplayTags::SetByCaller_Status_Slow, false) < Element->StatusSlow)
{
	ASC->RemoveActiveGameplayEffect(Running);
}
```

A weaker or equal slow falls through to the normal application, which hits the stack limit and only refreshes the timer. I tested the rule with temporary values: a 50 % slow put the enemy at 0.5× speed, and a weaker 20 % slow after it left the enemy at 0.5× with the timer refreshed. With the shipped data, a Slow hit put an enemy at 0.7× speed on both machines, repeated hits did not push it lower, and it ended 3.0 s after the last hit.

Burn ticked once a second, kept its size over repeated hits, and ended 4.00 s after the last hit. On the training dummy it ticked for 4.5, because the dummy has a fire resistance of -0.5.

## Poison's stacks and a GAS stack count

Poison is the one status that stacks: up to 5, 3 damage per stack per second, and it ends 6 s after the last hit. The cap is the `StackLimitCount` on the Poison effect. In the test, stacks went from 1 to 5 and never to 6, every tick did 3× the stack count, and it ended 6.01 s after the last hit, with both the host and the client shooting.

There is a GAS detail behind the per-stack damage that is covered in the [elements post](./2026-11-16-pseudo-elements-resistances-gas): the engine multiplies a periodic effect's output by its stack count by default, so a formula that already multiplies by stacks counts them twice.

## Looks that only follow replicated tags

Each status shows on the enemy's body. The look lives in its own component, present on every machine that renders, and it does nothing but react to the replicated status tags: a tag appears, it shows the look; the tag goes away, it hides it. It holds no gameplay state.

I chose that because the tags already replicate, and the look then needs no RPC and no replicated property of its own. A client that joins late, or an enemy that comes into relevance while poisoned, gets the tags and therefore the look. (That last case had its own bug: the tags arrived before the component registered its listener, so it never heard a change. The fix and the general lesson are in [a status look missing on the client](./2026-11-07-pseudo-status-look-missing-on-client). An earlier crash in the same component, from re-activating a Niagara system inside its own callback, is in [a Burn effect with no flames](./2026-11-05-pseudo-burn-status-recursion-crash).)

The main look is a material overlay on the whole body, one shared overlay material tinted per element. I made my own instead of using the debuff effect that came with an asset pack, because that effect has its color baked in with no color parameter, so it could not show three elements. When an enemy has two statuses, the overlay shows the newest one, and when that one ends it goes back to the other.

<figure>
  <img src="/blog/pseudo-status-stack-01.jpg" alt="Burn at gameplay distance: the whole enemy body takes the orange overlay." loading="lazy">
  <figcaption>Burn at gameplay distance: the whole enemy body takes the orange overlay.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-status-stack-02.jpg" alt="Slow: the same overlay material tinted blue." loading="lazy">
  <figcaption>Slow: the same overlay material tinted blue.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-status-stack-03.jpg" alt="Poison: the same overlay material tinted green." loading="lazy">
  <figcaption>Poison: the same overlay material tinted green.</figcaption>
</figure>

The particle part took longer. The first version ran an aura effect at the pelvis for the whole status, and it could not be seen in any screenshot, tinted or not; for a while only the overlay showed the status. The next round replaced it with per-status Niagara systems that spawn from the bones and take the element color through a user parameter. Burn read well after that. Poison and Slow needed one more pass to be readable on a bright floor.

In the test, the look showed and hid on both machines, and on death the component hid it once with nothing left behind. Hits still dealt normal damage and a dead enemy got no status.

## Open questions

- A dice curse also slows, through the same movement speed attribute, and it adds to an ice slow. The "strongest wins" rule only covers element slows. Should a curse plus ice follow it too?
- A threshold of 1 also applies when an enemy with an element hits the player, so players get a status on every hit as well.

## Doing this in your own GAS project

- **Decide per status whether a repeat hit stacks, refreshes, or replaces.** They need different setups.
- **Refresh-only debuffs with a fixed rate** (a burn, a bleed) can use a stack limit of 1 with a duration refresh.
- **Debuffs whose strength varies** (slows, armor breaks) cannot rely on that alone. At the stack limit, GAS keeps the running effect's magnitude. Read the running magnitude, and remove the running effect before applying when the new one is stronger.
- **Check stacking DoTs for double counting** if your execution or formula already multiplies by the stack count.
- **Put status looks in a component that only reacts to replicated tags,** and read the current tags right after you register the listener, so late arrivals see the look.
- **Use a tinted overlay material per element** if your pack effects have their colors baked in.
