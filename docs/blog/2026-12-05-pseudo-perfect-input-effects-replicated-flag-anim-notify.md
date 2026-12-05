---
title: "Effects Only on a Perfect Combo Input in UE5 Multiplayer: a COND_SkipOwner Flag on the Ability System Component Read by Anim Notifies, Not a Predicted Gameplay Cue, and a Timing Hint From Montage_GetPosition"
description: "How I made the lightning on a UE5 melee combo play only after a perfect-timing input, on every machine and never twice: particle notifies that stay on the montage and read a replicated bool, why the bool lives on the ability system component next to the replicated montage with COND_SkipOwner, a reliable RPC for a refused perfect claim, and a local arm glow that peaks at the perfect window, computed every frame from the montage position so hitstop and play rate cannot throw it off."
date: 2026-12-05
publishAt: 2026-12-05
workedOn: 2026-11-07
track: "Combat"
category: "Build Logs"
sidebar: "Perfect Input Effects"
image: /blog/pseudo-perfect-combo-c.jpg
outline: deep
tags: [UE5, GAS, Multiplayer, Animation Notifies, Combat, Niagara]
---

# Effects Only on a Perfect Combo Input in UE5 Multiplayer: a COND_SkipOwner Flag on the Ability System Component Read by Anim Notifies, Not a Predicted Gameplay Cue, and a Timing Hint From Montage_GetPosition

PSEUDO's melee combo rewards pressing on the beat: each attack has a short perfect window, and a press inside it makes the next attack stronger. Before this change, every swing played the same lightning, so a perfect press looked like any other. I wanted the lightning only on the attack that follows a perfect input, seen by everyone in the session, plus a small hint on the attacker's own screen just before the window opens. The design that worked keeps the particle notifies on the attack montages and has them read one replicated bool. The bool lives on the ability system component, next to the replicated montage data, and skips the owning client. If you need a cosmetic that depends on a predicted gameplay decision and must sit on exact animation frames, this pattern avoids both double-playing on the attacker and arriving late on everyone else.

<figure>
  <img src="/blog/pseudo-perfect-combo-c.jpg" alt="A second greatsword swing after a perfect input: purple lightning arcs around the blade and the arm." loading="lazy">
  <figcaption>The second greatsword swing after a perfect input, close up: purple lightning arcs around the blade.</figcaption>
</figure>

## How a perfect input is judged

The combo is one gameplay ability that walks a combo graph (I wrote up [how the graph and the predicted advance work](./2026-11-14-pseudo-melee-combo-graph-build) and [the light and heavy branches](./2026-11-26-pseudo-light-heavy-combo-one-ability-two-specs) earlier). Each attack's perfect window is a notify state on its montage. The client that pressed the button decides at once whether the press was perfect, plays the next attack, and tells the server. The server checks the claim against its own copy of the montage. A perfect press raises a damage stack and does more, as the [combo wiki page](/wiki/pseudo/systems/combo-and-cancels) describes.

So "was this attack perfect" is known first on the attacker's machine, a little later on the server, and later still on every other client. The effect has to cope with all three.

## Which effects became perfect-only

The greatsword's attacks borrow animations and effects from a character pack. I went through every particle notify on the combo montages and looked at each system on its own. Four became perfect-only: the lightning arcs that start with every attack, the lightning spiral on each swing, and on the third light attack's slam, a burst of bolts and a lightning column. The wind-up embers, sparks and smoke stayed on every attack, and so did the orange burst on the arms. A purple light-shaft effect on the slam's wind-up also stayed at first, because it has no bolts. It still read as a big purple pillar on a non-perfect finisher, so it was made perfect-only shortly after.

<figure>
  <img src="/blog/pseudo-perfect-combo-01.jpg" alt="A second swing after a late press: only the red sword trail, no lightning." loading="lazy">
  <figcaption>A second swing after a late press: the sword trail only.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-perfect-combo-02.jpg" alt="The same swing after a perfect press, from the same camera: purple arcs around the player and the blade." loading="lazy">
  <figcaption>The same swing after a perfect press: purple arcs around the blade and the player.</figcaption>
</figure>

## The design I did not use: a predicted gameplay cue

The standard GAS answer for "a cosmetic that follows a predicted action" is a gameplay cue fired with the ability's prediction key. The predicting client plays it at once, and the server's copy is not played again on that client.

It did not fit for two reasons. First, the lightning belongs on specific frames of each swing, and those frames are already authored as notifies on the montages. A cue would need a cue actor per attack that re-derives the swing timing from the montage, which duplicates data that is already in the right place. Second, an executed cue cannot be taken back. If the server refuses the perfect claim, the client has already played the effect, and a cue gives no handle to stop it.

## The design I used: notifies that read one flag

The particle notifies stay on the montages. I replaced the engine's particle notify classes on those 12 notifies (and one on the draw attack) with two small subclasses, a timed one and a one-shot one, that play their effect only if the owner's last attack was perfect. Each machine runs its own montage and therefore its own notifies, so there is nothing to deduplicate: double-play cannot happen by construction. [Animation notifies](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) also keep the timing on the animation, which is the project's rule for anything tied to a swing.

The flag the notifies read is a bool, `bPerfectAttack`, on my ability system component subclass, and the combo ability writes it right before it plays the next attack:

```cpp
PseudoASC->SetPerfectAttack(bPerfect);
// ...
PlayNode(Next);
```

Where the flag lives and how it replicates were the real decisions.

**On the ability system component, not the character.** The montage that other clients see is replicated through the ability system component's `RepAnimMontageInfo`. A flag on the same component, written in the same call, goes out in the same property update. A watching client receives the flag and the new montage together, before the swing's notify fires. A flag on the character is a different actor with its own replication timing, so its update could arrive after the montage and the notify would read the previous attack's value.

**`COND_SkipOwner`.** The attacker predicted its own value and acted on it. If the server's copy replicated back to the owner, it would overwrite the predicted value while the next attack might already be running. `COND_SkipOwner` sends the property to every connection except the owner's ([replication conditions](https://dev.epicgames.com/documentation/en-us/unreal-engine/replicate-actor-properties-in-unreal-engine)).

**A bool, not a counter.** Every attack writes it, so a non-perfect next attack writes false in the same update as its montage, and a new combo starts at false.

**Not a multicast RPC.** A multicast has no stored value for a client that joins later, and no ordering against the montage's property update.

<figure>
  <img src="/blog/pseudo-perfect-combo-04.jpg" alt="The third attack's slam after a perfect press: a bright flare and a purple lightning column over the attacker." loading="lazy">
  <figcaption>The perfect slam: a flare and a lightning column. Without the perfect press only the wind-up effects play.</figcaption>
</figure>

## When the server says no

Before this change, a refused claim was quietly treated as a normal press on the server, and the client was never told. Its damage stack stayed wrong, which was harmless and only showed up in a log. With the lightning tied to the flag, a wrong client flag would also leave lightning on that client's screen.

So a refused claim now gets an answer, a reliable client RPC:

```cpp
bPerfect = false;
PseudoASC->ClientPerfectClaimRejected(CurrentSpecHandle, NextNode);
```

The client drops the stack and the flag and destroys any timed effects still running. The RPC carries the node it is about. If the answer arrives late, after the client has already moved on to the following attack, the client sees a different current node and ignores it, so a stale answer cannot clear the next attack's effects.

I tested this with a console variable that makes the client claim perfect on late presses. Without lag, the server and the watching client showed no lightning, and the claiming client's arcs lived for one sampled frame. With 250 ms of lag each way, the arcs on the claiming client were cut about 0.5 s after the press. The one-shot column and burst on the slam had already started before the answer came, and ran to their end on that client's own screen. Nobody else saw them, and getting there takes a modified client or a press far outside the window. With genuine perfect presses at 250 ms, no claim was refused, and the watcher played each effect once, about 0.28 s after the attacker.

## The hint: a glow driven by the montage position

The second half is a hint for the attacker: the arm glows from about 0.15 s before the perfect window, peaks as it opens, and a quiet sound lands on the same moment. Only the attacker sees and hears it.

It runs as an ability task that reads the montage position every frame. The glow is a pure function of the time left:

```cpp
const float Rate = AnimInstance->Montage_GetEffectivePlayRate(Montage);
if (Rate <= UE_KINDA_SMALL_NUMBER)
{
	return;	// hitstop: holds
}
const float Remaining = (WindowOpenTime - Position) / Rate;
if (Remaining > Hint.LeadTime)
{
	return;
}
SetGlow(Hint.LeadTime > 0.f ? 1.f - Remaining / Hint.LeadTime : 1.f);
```

A timer started at "window minus 0.15 s" would drift. A hitstop sets the play rate to 0 for a moment and delays the window, and an attack played at 0.7 speed reaches it later in real time. Reading the montage handles both: during hitstop the glow holds, and with a lower rate it rises more slowly. After the peak it fades on its own clock, so it survives the advance to the next attack.

The window time is not stored anywhere by hand. The task finds the first perfect-window notify inside the current attack's montage section, so moving the notify in the montage moves the hint with it. The lead time, fade time, glow strength, material slot and sound are data on the combo graph, per weapon.

The glow reuses a parameter the arm material already had: an emissive value that lights up the tubes along the arm in orange-gold. I compared eight values on screen, and a brightness parameter on the same material only whitened the glove. The task sets the parameter on a material instance on one slot of the local player's mesh. Other machines have their own copy of that mesh and never get the value, so the hint is local without any extra code.

One more rule: an attack with no follow-up in the combo graph gets no hint, even if its montage has a perfect window. Nothing can be pressed there, and a hint would teach a timing that does nothing.

<figure>
  <img src="/blog/pseudo-perfect-combo-05.jpg" alt="The attacker's view at the hint's peak: the arm lit orange mid-swing just as the perfect window opens." loading="lazy">
  <figcaption>The attacker's own view at the hint's peak: the arm lights up orange as the perfect window opens. The watching player's view of the same frame shows no glow.</figcaption>
</figure>

## What the tests showed

All tests ran on a listen server with one client, with presses injected at timed points of the attacker's montage: perfect (window + 0.04 s), late (window + 0.30 s) and early (window − 0.10 s). A per-frame scan counted every effect component on each machine, for both a host attacker and a client attacker.

- **Never more than one of each effect per machine per attack.** No double-play on the attacker.
- Lightning followed the presses exactly: perfect then late gave lightning on the second attack only, late then perfect on the third only, and late presses gave none at all.
- The hint fired on all 16 steps that can continue, and on none of the last attacks. Its measured lead was 0.132 to 0.176 s against a target of 0.15, which is one frame of sampling either way, and its peak landed within about one frame of the window opening. A hit during the rise stretched the lead to about 0.23 s, because the 0.06 s hitstop held the glow and delayed the window by the same amount.
- An early, buffered press cut the hint without a peak, did not count as perfect, and left the glow back at 0.
- The glow reached its peak value on the attacker's machine and stayed at 0 on the watcher's copy every time.
- The server and client stacks matched in every run, with no refusals for genuine presses.

Not tested: motion and sound by ear (the look checks are frozen frames, and the sound is a placeholder), more than two machines, and a separate-process client.

## Applying this to your own game

1. If an effect belongs on exact animation frames, keep it as a notify and gate it on state instead of firing it from code.
2. Put the gating state on the component that replicates the montage (the ability system component in GAS), write it in the same call that plays the montage, and mark it `COND_SkipOwner` when the owner predicts it.
3. When the server refuses a predicted claim, tell the client with a reliable RPC that names what it refers to, so a late answer cannot undo the next action.
4. Accept that one-shot effects already started on the predicting client will finish there. Gate long effects as timed effects you can destroy.
5. Drive timing hints from `Montage_GetPosition` and the effective play rate every frame, not from a timer, and treat a rate of 0 as "hold".
6. For a hint only the local player should see, set a material parameter on the local mesh. It does not replicate, so nothing else is needed.
