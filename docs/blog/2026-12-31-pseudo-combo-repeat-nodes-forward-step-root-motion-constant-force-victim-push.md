---
title: "Longer Melee Combos From the Same Montage Sections and a Forward Step on Every Swing in UE5 GAS: Repeat Nodes in a Combo Graph, ApplyRootMotionConstantForce, and a Matching Push on the Enemy"
description: "How I reworked a greatsword combo in a UE5 listen server game with GAS: four- and five-hit chains that reuse montage sections through new graph nodes instead of copied animations, a predicted forward step on every attack with UAbilityTask_ApplyRootMotionConstantForce that stops short of a pawn in the way, a server-decided push on the hit enemy carried as SetByCaller data into the stagger reaction, and a per-attack camera shake for the finisher."
date: 2026-12-31
publishAt: 2026-12-31
workedOn: 2026-11-18
track: "Combo rework"
category: "Build Logs"
sidebar: "Combo Rework and Attack Step"
image: /blog/pseudo-combo-step-c.jpg
outline: deep
tags: [UE5, GAS, Combat, Animation, Root Motion, Multiplayer, C++]
---

# Longer Melee Combos From the Same Montage Sections and a Forward Step on Every Swing in UE5 GAS: Repeat Nodes in a Combo Graph, ApplyRootMotionConstantForce, and a Matching Push on the Enemy

This build log is about two things that make a melee combo feel like it travels: chains longer than the animations you have, and a small step forward on every swing with the enemy pushed back about as far. If you run combos through a data graph, a repeated hit is just a new node that points at an existing montage section, so you need no animation copies. If your attack clips have no root motion, a short root motion force from the ability gives you a predicted step without editing a single clip, and the same kind of force on the victim, decided by the server, keeps the gap between the two fighters constant. The example is the greatsword in PSEUDO, my UE5 action game with the Gameplay Ability System (GAS) and a listen server.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-combo-step-c.jpg" alt="Every swing steps the attacker forward with a root motion force, and the hit enemy is pushed back about as far." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-combo-step-c-dark.jpg" alt="Every swing steps the attacker forward with a root motion force, and the hit enemy is pushed back about as far." loading="lazy">
</figure>

How the combo graph works for the player (one graph per weapon, perfect inputs, cancels) is on the [Combos and Cancels](/wiki/pseudo/systems/combo-and-cancels) wiki page, and how the graph runner was first built is in [Building a UE5 Melee Combo With One Gameplay Ability](./2026-11-14-pseudo-melee-combo-graph-build). Here I'm only covering this rework.

## What the new chains look like

Before this pass the greatsword had a two-hit heavy chain on the right mouse button and a three-hit light chain on the left that ended in an AoE finisher ([how that split was built](./2026-11-26-pseudo-light-heavy-combo-one-ability-two-specs)). The goal was:

- `LLLL`: four light hits, alternating the first and second light swing.
- `LLLRR`: three lights, then a heavy, then the old finisher as the fifth hit.
- `RR`: the heavy chain, unchanged.
- A short, strong camera shake on the finisher, felt only by the attacker, and no camera angle change.
- Every attack steps the player forward with the swing, and a hit enemy is pushed back about as far. Server authority, predicted, values per attack.

```
Entry  L -> Light_1          Entry  R -> Heavy_1

Light_1 --L--> Light_2 --L--> Light_1b --L--> Light_2b            (LLLL, end)
                                  |
                                  +--R--> Heavy_1b --R--> Light_3  (LLLRR, finisher)

Heavy_1 --R--> Heavy_2                                             (unchanged)
```

## A repeat is a new node, not a new animation

In my combo graph a node owns its transitions. `Light_1` has to lead to `Light_2`, but the third hit of the chain, which plays the same swing, has to offer both a light and a heavy follow-up. The same node can't do both.

So the repeats are new node ids that point at the same montage section: `Light_1b` and `Light_2b` play the `Light_1` and `Light_2` sections, `Heavy_1b` plays `Heavy_1`. Each one is a copy of its source node with the same attack data (damage, perfect-input timing, reaction, poise damage, hitstop); only the id and the transitions differ. The montage, its sections and its notifies were not touched. A repeated section replays the same combo window, perfect window and hit window, because those come from the section's notifies.

`Light_1b` is the first node with two outgoing transitions on this weapon. The combo's multi-branch input buffer already handled that: it keeps one early press per input and, when the window opens, takes the newest press that has a transition. No transition used required tags before this change; the mechanism (skill tree unlock tags and so on) works on the new rows the same way. The asset validator reported the graph as valid with no unreachable nodes.

## A step forward without root motion in the clips

None of the greatsword clips have root motion; root motion is turned off on all of them. Using montage root motion for the step would have meant editing the clips. Instead, when the ability plays a node, it starts a `UAbilityTask_ApplyRootMotionConstantForce` from the section start, with a distance and a time stored on the node's attack data. The ability runs both on the attacking client, predicted, and on the server's copy, and the Character Movement Component reconciles the two root motion sources the same way it does for my dash ([the dash and its root motion](./2026-12-02-pseudo-dash-ends-at-root-motion-finish)).

Two details mattered:

- **The step stops 10 cm short of a pawn in its path.** Before starting the force, the ability sweeps the character's capsule forward against pawns and shortens the distance if something is in the way. The player never shoves through a target or slides around it. Client and server each sweep their own world; a difference of a few centimetres is corrected by the movement component. The step only runs on the ground.
- **The step is timed in montage time.** The force time is the node's advance time divided by its play rate, and it starts with the section, not from a timer. A hitstop that slows the swing slows the step with it.

```cpp
// StartAdvance (called from PlayNode after turning to the target)
if (GetWorld()->SweepSingleByObjectType(Blocker, Start, Start + Direction * Wanted, FQuat::Identity, FCollisionObjectQueryParams(ECC_Pawn),
	FCollisionShape::MakeCapsule(Capsule->GetScaledCapsuleRadius(), Capsule->GetScaledCapsuleHalfHeight()), QueryParams))
{
	Distance = FMath::Max(Blocker.Distance - AdvanceStopGap, 0.f);
}
const float Time = Node.AttackSpec.AdvanceTime / FMath::Max(Node.AttackSpec.PlayRate, 0.1f);
AdvanceTask = UAbilityTask_ApplyRootMotionConstantForce::ApplyRootMotionConstantForce(this, TEXT("ComboAdvance"), Direction, Distance / Time, Time, false, nullptr,
	ERootMotionFinishVelocityMode::SetVelocity, FVector::ZeroVector, 0.f, true);
```

The first values: light attacks step 50 cm over 0.2 s, heavies 70 cm over 0.25 s, the finisher 80 cm over 0.4 s, which runs until its late swing. The regular hit windows open 0.02 to 0.09 s after the section starts, so the step finishes during the swing.

## Pushing the enemy back by the same amount

If only the attacker moves, four hits walk the player into the enemy. So each node also has a push distance for the victim, and the push reuses the knockback path I already had. The server decides it: the push distance travels in the melee hit parameters, becomes a SetByCaller magnitude on the damage effect, and the reaction component reads it when it handles the damage. If the hit causes a stagger, the reaction is triggered with that distance, and the hit reaction ability plays the stagger clip plus a short root motion push of 0.2 s along the literal push vector in the event's target data.

```cpp
// Reaction component, HandleDamage: a stagger with its own push
const float PushDistance = Tier == EPseudoReaction::Stagger ? Spec.GetSetByCallerMagnitude(PseudoGameplayTags::SetByCaller_Reaction_PushDistance, false, 0.f) : 0.f;
TriggerReaction(Tier, Attacker, PushDistance);
```

Because the event carries the vector itself, a player victim's own client could predict the same move; enemies move on the server and replicate. Walls stop the push through normal collision.

Some targets don't get pushed. If the target only flinches (it resists stagger, is groggy, stopped or immune), nothing moves it; super armor enemies and bosses keep their designed behaviour while the player still steps in and stops 10 cm short. The finisher keeps its own 600 cm knockback instead of a short shove.

### A part break in the same frame cut the push off

The first test lost one push on `Light_1b`. The training dummy has breakable parts, and a part break from the same hit triggered a second stagger in the same frame, this time without a push, which replaced the first reaction and cancelled its push. The reaction component now remembers the frame, origin and distance of the last push and carries it into a second stagger in the same frame. After the fix the log showed two "stagger push 50 cm" lines in one frame and the dummy still moved 54 cm.

## A shake for one attack only

The finisher's shake is data on its node: an attacker hit shake (a new 0.13 s, 28 Hz sine shake with small location, rotation and FOV amplitudes) that the camera manager plays on the attack punch channel when the node's hits land. When a node sets one, it replaces the shared punch and weapon shake for that node. The shared punch stays at scale 0, so no other attack shakes the camera. Using the punch channel means the finisher shake follows its rules: it gives way to a hit-taken shake, plays only for the local attacker, and respects the player's camera effects option. The finisher angle and the camera roll on dealt heavy hits stayed off, so the finisher turns nothing.

## What the listen server test measured

I drove the chains with injected input in a listen server session with one client, with the dummy frozen and the player placed 170 cm in front of it, once as the client player and once as the host.

- All three chains ran in the same order on client and server, with hits on every node and zero rejections.
- Client and server started each step from the same point (for example, `Light_2` from (-519.73, 800) on both).
- In `LLLL` from the client, the player moved 207 cm (four steps of about 52) and the dummy 217 cm (four pushes of about 54). In `RR`, both moved 150 cm (two of 75). The gap stayed at 170 to 180 cm.
- In one host run, after a lost push had closed the gap, the log showed `Heavy_1b` shortened to 47 cm because the dummy was in front.
- The finisher shake played once per finisher, and no other node logged a shake.

Not covered: real mouse buttons, a player as the pushed victim (no enemy attack carries a push distance yet), network lag for the size of the step correction, and minions. The feel was left for me to judge in play, and the distances were first guesses to tune in the graph. One of those choices changed soon after: a later pass moved the heavy branch one hit earlier, to `LLRR`.

## Doing the same in your project

- Need a longer chain than your animations? If your combo is data, add nodes that point at existing sections. Keep the transitions on the node, not on the section, and a repeated swing can lead somewhere different the second time.
- Clips without root motion can still step. A root motion constant force started by the ability, in montage time, gives a predicted forward step that the movement component reconciles. Sweep the capsule first and stop short of pawns.
- **Push the victim by about the step distance**, decided on the server and sent as data with the damage, and skip it for targets that should hold their ground. Then check what happens when one hit triggers two reactions in the same frame: the second one must not cancel the first one's movement.
- **Put special camera feedback on the attack, not on the weapon**, so a finisher can shake while the regular hits stay calm.
