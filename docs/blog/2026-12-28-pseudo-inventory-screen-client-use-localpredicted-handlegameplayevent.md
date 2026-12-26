---
title: "Using an Item From the Inventory Did Nothing on the Client in UE5: Firing HandleGameplayEvent on the Owning Client for a LocalPredicted Ability, Plus a Gamepad-Friendly Inventory Screen"
description: "A UE5 inventory screen worked on the host, but Use from the menu on a client logged that the consumable ability did not activate: the server called HandleGameplayEvent for a remote player's LocalPredicted ability. The fix was to send the gameplay event on the owning client so the ability predicts and the server activates it with the same payload. Also: a tile grid with explicit navigation and pages, click-to-select so the mouse can't change the item on the way to a button, stat compare arrows against the item it would replace, and a New marker stored per machine in GameUserSettings."
date: 2026-12-28
publishAt: 2026-12-28
workedOn: 2026-11-13
track: "Inventory screen"
category: "Build Logs"
sidebar: "Inventory Screen and Client Use"
image: /blog/pseudo-inv-screen-c.jpg
outline: deep
tags: [UE5, Inventory, GAS, Multiplayer, UI, UMG, C++]
---

# Using an Item From the Inventory Did Nothing on the Client in UE5: Firing HandleGameplayEvent on the Owning Client for a LocalPredicted Ability, Plus a Gamepad-Friendly Inventory Screen

If your consumables are Gameplay Ability System abilities triggered by a gameplay event, and their net execution policy is `LocalPredicted`, don't fire that event on the server for a remote player. The server's `HandleGameplayEvent` won't start the ability for that client. Fire it on the owning client instead: the ability predicts there, and the server activates its own copy with the same payload and does the real work. I found this while rebuilding the inventory screen of PSEUDO, my UE5 listen-server action game, and the rest of this post covers the screen itself: tiles, navigation, stat compare and a New marker.

<figure>
  <img src="/blog/pseudo-inv-screen-c.jpg" alt="The inventory on a client window: categories on the left, the health potion tile in the grid, and its detail panel on the right." loading="lazy">
  <figcaption>The inventory on a client window: categories on the left, the health potion tile in the grid, and its detail panel on the right.</figcaption>
</figure>

The inventory data itself (item data assets, the component on the player state, one consumable ability for every item) is from an earlier build; [that post](./2026-11-24-pseudo-inventory-playerstate-replicated-saved) explains it. This round only changed the screen, plus the one bug below.

## Use worked on the host and silently failed on the client

The screen calls `Request*` functions on the inventory component, and those go to the server: the host runs them directly, a client goes through server RPCs. Equip and Drop worked that way on both machines. Use did not. On the host, the potion count dropped from 10 to 9 and health went from 50 to 110. On the client, nothing happened, and the server logged `the consumable ability did not activate`.

The path was: the client asks the server to use an item, the server sends `Event.Item.Use` to the player's ability system component with the item in the payload, and the consumable ability is triggered by that event. The ability's policy is `LocalPredicted`, which means it is supposed to start on the owning client and be confirmed by the server ([net execution policy](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/GameplayAbilities/EGameplayAbilityNetExecutionPoli-?lang=en-US)). On the host the server is the owning client, so it worked. For a remote player, the server's `HandleGameplayEvent` call did not activate the ability.

The fix moves the event to the place a predicted ability expects to start from. On a client, `RequestUse` now sends the event on the owning client's own ability system component:

```cpp
FGameplayEventData Payload;
Payload.EventTag = PseudoGameplayTags::Event_Item_Use;
Payload.OptionalObject = Item;
const int32 Activated = ASC->HandleGameplayEvent(PseudoGameplayTags::Event_Item_Use, &Payload);
```

The ability activates as a prediction on the client, the server activates it with the same payload, and the item is consumed on the server. The host path didn't change. After the fix the client test logged `[server] PseudoPlayerState_1: -1 HealthPotion -> 9`, health went from 50 to 110, and the client's tile showed x9.

### How to tell if you have the same problem

- The action works in single player and on the listen-server host but does nothing for clients.
- The ability is triggered by a gameplay event, and the event is sent from server code (a server RPC, a server-side component).
- The ability's net execution policy is `LocalPredicted`.

If all three match, either send the event on the owning client and let prediction carry it to the server, or make the ability server-initiated.

## Tiles, categories and pages

The screen follows the same build as my other menus: `ScaleBox > SizeBox 1920 x 1080 > CanvasPanel`, with UMG widgets only for what takes focus or clicks, and everything else painted in `NativePaint` from the shared colour and font tokens. There are four categories on the left, a grid of 132 px tiles (5 x 3) in the middle, and a detail panel on the right with the item's icon in a ring, its category and kind, name, description and stats. Categories with more than 15 items get pages.

Each tile is one of 15 fixed buttons. Focus is the selection: a focused tile shows its item in the panel, and a focused category shows its tiles. I set navigation per button with `SetNavigationRuleCustom`, because the default rules don't know about pages or empty slots:

- Moving across tiles skips empty slots.
- Left at column 0 goes to the previous page, or to the category column on the first page.
- Right at the end of a row goes to the next page.
- Down onto a shorter row lands on its last tile.
- Categories wrap up and down; Right or Accept enters the grid. L1 / R1 (Q / E on the keyboard) switch category from anywhere.
- A click on the backdrop gives focus back to a control, so the keyboard can't get stuck with nothing focused.

To test pages without enough items, a console variable (`pseudo.Inventory.TilesPerPage`) shrinks the page. With 2 tiles per page the Equipment category had three pages, and walking right and left went through all of them and back to the category column.

The mouse needed one rule of its own. Hover only highlights a tile's border; a click selects it. If hover selected, moving the pointer from a tile to the action buttons at the bottom would pass over other tiles and change the item you were about to use.

Actions depend on the item: Cross / Enter uses a consumable, equips or unequips an accessory, or equips a weapon that isn't in its slot. Triangle / R puts it in the quick slot, Square / X drops one, Circle / I / Esc closes. The legend at the bottom shows only the actions that apply, and its buttons can be clicked but not focused, so they never steal gamepad focus from the grid.

## Comparing stats against what it would replace

The detail panel compares the selected item with the one it would replace. Better values get an amber up arrow, worse ones an ember down arrow. For a weapon that is damage and strength, dexterity and spirit scaling against the weapon in the same slot (melee or ranged). For an accessory it is strength, dexterity, vitality and spirit against the accessory it would replace, using the same rule the equip code uses: a free slot compares against zero, and with both slots worn it replaces slot 0. Equipped items show no arrows.

To test the arrows I needed two accessories where one stat goes up and one goes down, so I added two placeholder rings that only cheats and PIE unlock give out. With a Vitality Ring and the second ring equipped, the first placeholder showed `Replaces Vitality Ring, Dexterity +1 up, Vitality +2 down`, the same on host and client.

Weapon slots live on the pawn, not in the inventory, so there is no inventory change event when a weapon is equipped. The EQ tags, compare and legend are therefore evaluated every paint and tick.

<figure>
  <img src="/blog/pseudo-inv-screen-01.jpg" alt="The same client after pressing the next-tab key in the inventory: the skill menu opens, with INVENTORY in its top bar as a working tab." loading="lazy">
  <figcaption>The same client after pressing the next-tab key in the inventory: the skill menu opens, with INVENTORY in its top bar as a working tab.</figcaption>
</figure>

The top bar links the screens both ways: the next-tab key (R2 or 3) or a click goes from the inventory to the skill menu, and the previous-tab key or a click on INVENTORY comes back. SYSTEM opens the settings over the inventory and returns focus to the tile when they close.

## A New marker with no seen state to build on

New items get an amber diamond, but the game had no record of which items the player had already looked at. I stored it per machine: a `SeenItems` list in my `UGameUserSettings` subclass, written to GameUserSettings.ini. An owned item that isn't in the list is New. It goes into the list after its tile has had focus for 0.5 seconds, so scrolling quickly past a tile doesn't clear it.

This has consequences worth knowing if you copy it. The marker is not part of the save slot, so a new game doesn't bring New markers back, and Settings > Defaults doesn't reset them. In PIE both windows share one ini file. After an editor restart, the items I had focused stayed seen and the ones I had passed quickly were still New. Whether this should move into the save slot is still undecided.

## What's left

- Empty tile slots are almost invisible over the translucent backdrop.
- Item icons are simple line glyphs per kind until items get icon textures; a set icon is used automatically.
- Weapon compare only appears once a second weapon of the same slot exists, which isn't the case yet.
- A multi-row Down move wasn't exercised with real items, because no category had more than five.
