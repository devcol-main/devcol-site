---
title: "Hiding a Stowed Sword and Dissolving It In on Draw in UE5 Multiplayer: Triggering the Effect From the Replicated Equipped Weapon, a Ghost Copy for the Fade-Out, and Custom Primitive Data Instead of a Material Swap"
description: "How I removed the sword from the player's back in a UE5 listen server game and replaced draw and stow with a 0.3 s digital dissolve: every machine starts the effect when the replicated equipped weapon changes, so no new RPC is needed, a transient ghost mesh plays the fade-out while the hand mesh is free for the next weapon, the material reads the dissolve amount from custom primitive data so the shader never changes, the fade runs in real time so slow motion can't stretch it, and an attack press while stowed can draw the blade on the predicting client."
date: 2026-12-31
publishAt: 2026-12-31
workedOn: 2026-11-18
track: "Weapon dissolve"
category: "Build Logs"
sidebar: "Stowed Weapon Dissolve"
image: /blog/pseudo-weapon-dissolve-c.jpg
outline: deep
tags: [UE5, Multiplayer, Replication, Materials, GAS, VFX, C++]
---

# Hiding a Stowed Sword and Dissolving It In on Draw in UE5 Multiplayer: Triggering the Effect From the Replicated Equipped Weapon, a Ghost Copy for the Fade-Out, and Custom Primitive Data Instead of a Material Swap

In PSEUDO, my UE5 action game with a listen server, the greatsword used to hang on the player's back when it was put away. This pass removed it from the back and made it appear and vanish in the hand with a short green "digital" dissolve. In multiplayer the simplest approach was to send nothing new over the network. Every machine already sees the equipped weapon change, so each one starts the dissolve when it sees that change. For the look, write the dissolve amount into custom primitive data on the mesh instead of swapping materials, and run the fade on real time so slow motion can't stretch it.

<figure>
  <img src="/blog/pseudo-weapon-dissolve-c.jpg" alt="The greatsword halfway through the dissolve-in, slowed down 20 times: green pixel blocks and glyph bits where the blade will be." loading="lazy">
  <figcaption>The greatsword halfway through the dissolve-in, slowed down 20 times: green pixel blocks and glyph bits where the blade will be.</figcaption>
</figure>

How weapons are carried, swapped and put away in general is on the [Weapons](/wiki/pseudo/systems/weapons) wiki page; the swap ability and auto-stow themselves are in [Predicted Weapon Swap and Auto-Stow in UE5 GAS](./2026-11-15-pseudo-weapon-swap-auto-stow).

## What changed for the player

- Melee weapons are hidden while stowed. The pistols are unchanged, because they don't have a separate mesh yet.
- Drawing and stowing play a dissolve over 0.3 s: pixel blocks, flickering glyph bits, scanlines and a glowing edge, seen the same on every machine.
- Tab draw and auto-stow keep their montages. The dissolve rides on the notify that already switches the weapon in those montages.

I also tried removing the draw attack: an attack press while stowed would start the first combo swing at once and the blade would dissolve in during it. That worked, but after playing it I decided that pressing attack with the sword put away should simply draw the sword. So in the end an attack press while stowed only draws the weapon (with the dissolve), and the next press starts the combo. The attack-from-stowed path is still in the code behind a setting, and I describe it below because the prediction part is useful.

## One trigger: the equipped weapon changed

The equipped weapon is a replicated property. The host applies it directly and every client runs `OnRep_EquippedWeapon`, and both end in `UpdateWeaponMesh`, which decides what the hand shows. That function now remembers which weapon the hand showed last time. If the weapon in the hand changes, it dissolves out the old one and dissolves in the new one:

```cpp
// UpdateWeaponMesh: the hand shows EquippedWeapon (or the owner's predicted draw)
const UPseudoWeaponDefinition* InHand = EquippedWeapon ? EquippedWeapon.Get() : PredictedDrawWeapon.Get();
const bool bHandChanged = InHand != HandShownWeapon.Get();
if (bHandChanged && HandShownWeapon.IsValid() && WeaponDissolveComponent)
{
	WeaponDissolveComponent->DissolveOut(WeaponMesh, HandShownWeapon->DissolveTime);
}
ShowOn(WeaponMesh, InHand, ...);
if (bHandChanged && InHand && WeaponDissolveComponent)
{
	WeaponDissolveComponent->DissolveIn(WeaponMesh, InHand->DissolveTime);
}
```

There is no new RPC and no new replicated property. The moment still comes from gameplay, from the montage notify that switches the weapon in the draw and sheath animations. A client that joins late sees the weapon dissolve in once when the pawn becomes relevant.

Hiding the weapon on the back is a flag on the weapon definition, `bHideWhenStowed` (on by default), next to `DissolveTime` (0.3 s; 0 makes it pop). The stow socket data is kept, so putting a weapon back on the back is one tick box, and new melee weapons get the behaviour without code.

## The fade-out plays on a copy

The awkward case is overlap. If you stow and quickly draw again, or swap from the greatsword to the pistols, the hand mesh needs to show the next weapon while the old one is still fading. So the fade-out doesn't run on the hand mesh. A transient static mesh component takes over the leaving mesh: its materials (including the glow material instances), its socket and offset, and its custom data. The copy dissolves out and hides itself when it's done, and the hand mesh is free at once.

<figure>
  <img src="/blog/pseudo-weapon-dissolve-02.jpg" alt="The dissolve-out, slowed down: the blade breaks up from the tip toward the grip." loading="lazy">
  <figcaption>The dissolve-out, slowed down: the blade breaks up from the tip toward the grip.</figcaption>
</figure>

## Custom primitive data, not a material swap

The obvious way to do a dissolve is to swap to a dissolve material, or create a dynamic material instance and animate a parameter. I didn't want either. A swap means a shader that may compile its pipeline state the first time a player draws, which is a hitch at exactly the wrong moment, and a material instance per fade is per-frame churn for 0.3 s of effect.

Instead the dissolve function is always part of the sword's material, and the component drives it through custom primitive data on the mesh:

| Slot | Meaning |
|---|---|
| 0 | camera dither fade (already used before) |
| 8 | dissolve amount: 0 shown, 1 gone |
| 12-14 | blade base, mesh local |
| 16-18 | blade tip, mesh local |

The blade base and tip come from `Blade_Base` and `Blade_Tip` sockets if the mesh has them, otherwise from the long axis of the mesh bounds. That gives the material a direction along the blade, so the dissolve-in can build up from the grip and the dissolve-out can break up from the tip. The same compiled shader runs before, during and after the effect.

In the material, a material function takes the opacity mask and the emissive colour, and a Custom node adds the blocks, glyph bits, cell borders and scanlines. The sword material already passed its opacity through a dither fade for the camera; the dissolve sits after it, and the material stays Masked. Slot 0 is untouched, so the camera dither still works on the weapon. I use the same data channel for objects that fade in front of the camera, described in [Crates and Pillars That Fade Instead of Pulling the Camera In](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data).

<figure>
  <img src="/blog/pseudo-weapon-dissolve-03.jpg" alt="The camera dither fade still works on the sword: with slot 0 at 0.6 the blade is dithered." loading="lazy">
  <figcaption>The camera dither fade still works on the sword: with slot 0 at 0.6 the blade is dithered.</figcaption>
</figure>

### Real time for the fade, gameplay time for the trigger

My game has a witch-time slow motion that dilates world time. A fade driven by world time would stretch 0.3 s into seconds during a perfect dodge. So the dissolve component advances the amount with `UWorld::GetRealTimeSeconds`, and it only ticks while a fade is running. The glyph flicker in the material uses the `Time` node with Ignore Pause. The trigger is still montage and replication driven; only the 0.3 s look runs on its own clock.

For testing, a console variable slows the fade (20 means 20 times slower), which is how these captures were taken.

<figure>
  <img src="/blog/pseudo-weapon-dissolve-01.jpg" alt="Late in the dissolve-in: most of the blade is solid, the last part near the tip is still green blocks." loading="lazy">
  <figcaption>Late in the dissolve-in: most of the blade is solid, the last part near the tip is still green blocks.</figcaption>
</figure>

## Attacking straight from stowed, with a predicted draw

With the attack-from-stowed setting on, light and heavy presses while stowed go to the combo ability instead of the swap ability, and the combo ability draws the weapon when it activates. The server sets the equipped weapon. The owning client can't wait for that, because its predicted swing needs the blade's sockets for the hit trace right away, so it calls `PredictDrawWeapon`, which shows the blade locally. When the server's replicated weapon arrives, it is the same weapon the hand already shows, so there is no second dissolve. If the server never confirms it, `EndAbility` clears the predicted draw.

The combo graph needed one change for this: the entry transitions for a light or heavy press no longer require the stowed tag. The client still has the stowed tag until replication arrives, while the server has already drawn, and both must pick the same first node.

## What the listen server test covered

With a host and one client in my combat test map:

- After every stow, both worlds reported no weapon equipped, nothing in the hand, nothing on the back, and the ghost copy hidden, for both players.
- Tab draw dissolved in on both machines; auto-stow after a second of idling away from enemies dissolved out on both.
- With attack-from-stowed on, the light press started the first light swing and the heavy press the first heavy swing on client and server, with the dissolve on both, server-confirmed hits on the dummy, and zero rejections. The draw attack never played.
- With the final setting (a press only draws), the press drew and dissolved in on both machines without starting the combo, and the second press started the first swing on client and server. Zero rejections.
- One engine ensure fired while the editor saved the new material function from Python, outside of gameplay.

Not tested: network lag (the predicted draw exists for lag, but at PIE latency the replication arrives the next frame) and real mouse buttons. Still open: the green colour, 1.6 cm blocks and 0.3 s were first guesses, the glowing band also lights the coat through bloom, the stow montage still spawns a recall burst at the back socket where there is no sword anymore, and the draw and sheath clips still reach over the shoulder for a sword that isn't there. A hand-only summon clip would fit the dissolve better.

## Using this pattern for your own equipment

- Trigger cosmetic transitions from state you already replicate. If an equip or unequip already replicates, compare "what is shown" with "what should be shown" in the function that applies it, and play the effect on a change. Every machine gets it, late joiners included, with no extra RPC.
- Fade out on a copy if the same component has to show the next item immediately.
- Drive the effect with custom primitive data on a material that always contains it, so the first use doesn't compile anything and nothing allocates per fade.
- Run short cosmetic fades on real time if your game dilates world time.
- **If a predicted ability needs the item before replication arrives**, show it locally on the owning client, let the replicated value take over without replaying the effect, and clear the local state if the server never confirms.
