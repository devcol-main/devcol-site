---
title: "A Healing Potion on a Quick Slot in UE5 GAS Multiplayer: One Use-Blocker Function for Full Health and Empty Stacks, a Server Re-Check Against Double Presses, and Starting Items That a Loaded Save Does Not Refill"
description: "How I moved a healing potion to quick slot key 1 in a UE5 listen-server game with the Gameplay Ability System: a single CanActivate rule that refuses at full health or with no potions on the client and again on the server, why a double press under 150 ms lag spends only one potion, how starting potions are granted once without topping up a restored save, a heal gameplay cue with a pre-warmed particle, and the HUD slot row."
date: 2026-12-06
publishAt: 2026-12-06
workedOn: 2026-11-07
track: "Items"
category: "Build Logs"
sidebar: "Quick Slot Potion"
image: /blog/pseudo-quick-slot-c.jpg
outline: deep
tags: [UE5, GAS, Multiplayer, Inventory, UI, Gameplay Cues]
---

# A Healing Potion on a Quick Slot in UE5 GAS Multiplayer: One Use-Blocker Function for Full Health and Empty Stacks, a Server Re-Check Against Double Presses, and Starting Items That a Loaded Save Does Not Refill

A healing potion sounds like the smallest feature in an action game, and most of it was already in PSEUDO: an item asset, replicated stacks on the player state, a consumable ability and saving (the [inventory build log](./2026-11-24-pseudo-inventory-playerstate-replicated-saved) covers those). What was missing were the rules that make it safe to press in a fight: refuse at full health, refuse with nothing left, never spend two potions on one press, and show the count. The short answer to all four is one function that says why an item cannot be used, read by every path that can use one, and judged again on the server with the server's own values. This post is about that function and the few traps around it.

<figure>
  <img src="/blog/pseudo-quick-slot-c.jpg" alt="The player just after drinking: a green glow on the character and the quick slot row at the bottom left showing slots 1 to 4." loading="lazy">
  <figcaption>A quarter second after pressing 1 on the host: the green heal glow on the character, and the slot row at the bottom left.</figcaption>
</figure>

## What I wanted from the key

Key 1 uses the healing potion. Keys 2 to 4 are empty slots for later. Q, which used to use an item, no longer does. The heal is instant, with a visible effect and no animation montage, so it can be pressed in the middle of a fight without locking the player. The server decides the count, the heal and any refusal. The HUD shows a row of slots with the local player's own count. With no potions or full health, nothing is spent and nothing heals.

Before moving the key I checked what else Q did. In play it was only the use-item action, but Q also switches tabs inside the inventory and settings screens. That is a direct key check inside those two widgets, not an input mapping, so removing Q from the gameplay mapping does not touch it. The mappable action kept its id, so a player's saved remap still applies; only its display name changed to "Quick Slot 1 (Potion)". Keys 1 to 4 were not mapped to anything, so the slots were free.

I also found two lines in the design docs that described a hold-for-menu and a D-pad binding that had never been built. D-pad down actually opens the inventory. The keymap now lists only what is mapped.

## One function that says no

The inventory component already had a function that returns the reason an item cannot be used, or nothing if it can. I added full health to it:

```cpp
// UPseudoInventoryComponent::GetUseBlocker
if (Item->IsHeal() && ASC && ASC->GetNumericAttribute(UPseudoHealthSet::GetHealthAttribute()) >= ASC->GetNumericAttribute(UPseudoHealthSet::GetMaxHealthAttribute()))
{
	return TEXT("health full");
}
```

Every way of using an item reads this one function: the key press, the server's re-check, the Use button in the inventory screen and the debug command. A new rule ("not while stunned", for example) goes in this one place and every path follows it. The debug command prints the reason, so a refusal at full health shows up in the log as `refused: health full`.

## A press goes through two checks

The consumable is a gameplay ability with local prediction. Pressing 1 runs it like this:

```mermaid
sequenceDiagram
    participant K as Key 1 (owning client)
    participant C as Consumable ability, client copy
    participant S as Consumable ability, server
    participant I as Inventory (player state)
    K->>C: Use item input
    Note over C: CanActivate: 0 potions or full health stops here, no RPC
    C->>S: ServerTryActivateAbility
    Note over S: CanActivate again with the server's own values
    S->>I: GetUseBlocker, then consume one
    S->>S: Apply the heal effect (clamped to missing health)
    S-->>K: Items and Health replicate, HUD follows
    S-->>K: Heal gameplay cue on every machine
```

The client's `CanActivateAbility` stops an obvious refusal before any RPC is sent. The server runs the same check again with its own count and health, and only the server changes either. The client predicts the activation only; it never subtracts a potion or adds health itself.

This split handles the double press. With 10 HP missing, pressing twice quickly spent one potion and healed 10; the second press reached the server after the first heal had landed and was refused there. The harder case was the last potion under simulated lag (`Net PktLag=150`) at 50 HP: the client activated twice, because its copy of the count had not updated yet, but the server activated once. The result was 1 to 0 potions and 50 to 110 health, on both the host and the client.

Two presses with enough health missing for both are a different story: both are allowed and two potions are spent. There is no cooldown, by design, so a player who needs 120 HP can drink twice.

## Starting potions without refilling a save

There was no starting count before; I chose 3 and put it on the item asset as `StartingCount`. The obvious place to grant it is the inventory component's `BeginPlay` on the server:

```cpp
// UPseudoInventoryComponent::BeginPlay
if (!GetOwner()->HasAuthority() || bStartingItemsHandled)
{
	return;
}
bStartingItemsHandled = true;
for (const UPseudoItemDefinition* Item : UPseudoItemDefinition::GetAll())
{
	AddItem(Item->ItemTag, Item->StartingCount);
}
```

On a listen host, the pawn can restart and the save can be restored before the inventory component's `BeginPlay` runs. Without a guard, a player who loaded a save with 0 potions would get 3 free ones. So restoring a save also sets `bStartingItemsHandled`, and a restored inventory is never topped up. An old save that has inventory data but no potions restores 0, on purpose; only new players get the starting count.

A save-and-load test confirmed it: each player used one potion, the load put both back to their saved count, and nothing was added.

## The effect, and a particle that started too late

The heal effect carries a gameplay cue, so every machine sees the glow without any extra replication. The cue attaches a ground glow particle to the drinker's mesh for 1.2 s, and the local HUD slot flashes green when the count drops.

<figure>
  <img src="/blog/pseudo-quick-slot-01.jpg" alt="The client's window just after pressing 1: the first slot flashes green and shows x2, green light on the character." loading="lazy">
  <figcaption>The client's own screen right after pressing 1: slot 1 flashes and reads x2, and the glow shows as green light on the character.</figcaption>
</figure>

The particle came from a character pack, where it was a long healing aura that builds up over a few seconds. At 1.2 s it showed nothing. I copied it into the project and set `WarmupTime` to 4, so it is already bright on the first frame. Because it loops forever, the cue stops it after a set time. That timer only controls the look; no gameplay waits on it.

The slot row is built in C++ and reads the local player's own inventory. When the host and client had different counts, the host showed `x2` and the client `x4`, each following its own changes. With no potions left the slot still shows the potion with `x0` instead of going blank, by falling back to the first consumable item asset.

## Not tested, and open

I did not test the gamepad binding, a packaged build, a real network between two machines (only simulated lag), or carrying the count across a map change, which uses the same capture and restore as the load test. Only death blocks the potion right now. An earlier design said being hit should block it too, but the code never did that, and I left it as a question rather than add a rule nobody had decided on. Slot icons are not set yet, so the slot shows the item name.

## Building a safe consumable key in your own GAS project

- Put every "cannot use" rule in one function that returns a reason, and call it from `CanActivateAbility`, from any UI button and from debug commands.
- Let the client run the check only to avoid a pointless RPC. Change counts and attributes on the server only, after the server has run the same check with its own values.
- Test a double press on the last item under `Net PktLag`: the client may activate twice, the server must activate once.
- Clamp the heal to missing health in the effect, so a full-health edge case cannot overheal.
- Grant starting items on the server once, and set the same "handled" flag when a save is restored, because on a listen host the restore can run before `BeginPlay`.
- A cue particle that needs time to build up should be pre-warmed (`WarmupTime`), or it will be invisible in a short effect.
