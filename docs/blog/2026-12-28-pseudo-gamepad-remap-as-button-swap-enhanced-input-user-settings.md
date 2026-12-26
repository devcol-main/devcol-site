---
title: "Gamepad Remapping as a Button Swap in UE5: A Controls Page on Enhanced Input User Settings, Duplicate-Key Warnings and Chord Lead Keys"
description: "How I extended a UE5 key remapping screen into a full controls page: keyboard rows that capture the next key and allow duplicates with a warning, gamepad remapping done as a swap of every mapping on two buttons so no button is left empty, one shared action table that drives labels for melee, ranged and stowed weapon states, explicit D-pad navigation over 47 painted controls, and modifier lead keys that add a loose gameplay tag on the local ASC. Saved through Enhanced Input user settings with MapPlayerKey."
date: 2026-12-28
publishAt: 2026-12-28
workedOn: 2026-11-13
track: "Controls page"
category: "Build Logs"
sidebar: "Controls Page and Pad Swap"
image: /blog/pseudo-key-page-c.jpg
outline: deep
tags: [UE5, Enhanced Input, UI, UMG, Settings, C++]
---

# Gamepad Remapping as a Button Swap in UE5: A Controls Page on Enhanced Input User Settings, Duplicate-Key Warnings and Chord Lead Keys

If you let players remap a gamepad the same way as a keyboard ("pick an action, press a new button"), you end up with buttons that do nothing and buttons that do three things. The pad drawing on my page has 17 buttons, and almost every one of them already has a job. What worked better for me: on the keyboard, an action captures the next key and duplicates are allowed with a visible warning; on the gamepad, the player picks two buttons and every mapping on them trades places. Both paths write to the same Enhanced Input user settings, and the game reads the keys from there either way. This post is how I built that controls page for PSEUDO, my UE5 action game, on top of the remapping I had already added to the settings menu.

<figure>
  <img src="/blog/pseudo-key-page-c.jpg" alt="The gamepad view of the controls page: each button's label sits left or right of the pad drawing with a leader line to the button." loading="lazy">
  <figcaption>The gamepad view of the controls page: each button's label sits left or right of the pad drawing with a leader line to the button.</figcaption>
</figure>

The first version of remapping was a plain list of keys inside the settings screen; [that post](./2026-11-22-pseudo-settings-menu-key-remapping-commonui) covers the settings storage and how Enhanced Input user settings save a player's keys. This one replaces the list with a page that shows the actual devices.

## Two views over one action table

The page has two views. The gamepad view paints a pad and puts 17 button labels on its left and right, each with a leader line to its button. The keyboard and mouse view paints the left half of a keyboard and a mouse, writes the action name on each key cap, and lists every action in two columns (Movement and Combat, Dice & items and System). A switch at the top changes the texts between MELEE, RANGED and STOWED, because the same button does different things depending on the weapon in hand. Labels that differ from the melee set are drawn in a second colour, so the player sees at a glance what the weapon state changes.

Everything on the page comes from one table, `BindDefs`. Each row holds the mapping name, its group, a text for each weapon state, a short text for the key cap, a flag for chord keys and whether the binding is fixed. The label of a pad button is not stored anywhere: it is built from every row whose mapping currently sits on that button. That matters for the swap below, because after a swap the labels follow the keys automatically.

Some inputs stay fixed: looking around (mouse or right stick), the move stick and the menu button (Esc, M, Options). The rest became remappable, including a few actions that had no entry before: heavy attack, two skill chord lead keys, quick slots 2 to 4, scan, and the mouse-wheel ammo switch. An action shows up on the page when its input action (or its mapping in the input mapping context) has player mappable key settings and it has a row in `BindDefs`.

<figure>
  <img src="/blog/pseudo-key-page-01.jpg" alt="Keyboard view with Heavy moved to E: the Heavy and Guard rows both show their E key cap in amber, and the E key on the drawing is amber too." loading="lazy">
  <figcaption>Keyboard view with Heavy moved to E: the Heavy and Guard rows both show their E key cap in amber, and the E key on the drawing is amber too.</figcaption>
</figure>

## Keyboard: capture the next key, warn about duplicates

On the keyboard a row is activated with Enter, a click or Cross, and the next key or mouse button becomes its key. Esc cancels. I allow duplicates on purpose. A keyboard has plenty of free keys, and a player who puts two actions on one key may mean it. But they should know, so both rows get amber key caps and the status line says so. When I moved Heavy to E, the status read `Heavy attack -> E - E is also used by Guard (not applied yet).`

One exception: chord A's lead key sits on E and L1 by default, the same keys as Guard, and that is intended. It is a separate mapping so keyboard players can split it from Guard, and the duplicate check never counts it.

The ammo row works differently from the rest. It captures the whole mouse wheel axis, while every other row takes wheel up or wheel down as a single key. If a player puts a keyboard key on the ammo row, that key cycles forward. Getting back to the wheel means spinning the wheel on that row or pressing Defaults, which I left as is for now.

## Gamepad: pick two buttons and trade everything on them

On the gamepad the flow is: select a button, press it again, then pick the button to swap with, either by navigating to it and pressing Cross or by pressing the target button itself. Circle, Esc or Options cancels. The swap moves every mapping on button A to B and every mapping on B to A:

```cpp
// Read both sides first, then write: every mapping on A goes to B and the other way round
const TArray<FName> OnA = GetNamesOnPadKey(PadA.Key);
const TArray<FName> OnB = GetNamesOnPadKey(PadB.Key);
for (const FName Name : OnA) { Pending.GamepadKeys.Add(Name, PadB.Key); }
for (const FName Name : OnB) { Pending.GamepadKeys.Add(Name, PadA.Key); }
```

Both lists are read before anything is written. If you write A's mappings to B first and then look up "what is on B", you get A's actions back and the swap undoes itself.

Since the swap works on whole buttons, a button never ends up empty and two actions that share a button stay together. Chord A rides along with Guard when L1 moves, because both are on L1.

<figure>
  <img src="/blog/pseudo-key-page-02.jpg" alt="Ranged mode during a pad swap: L1 is picked in amber, the possible targets are outlined, and the labels that differ from melee are drawn in ice blue." loading="lazy">
  <figcaption>Ranged mode during a pad swap: L1 is picked in amber, the possible targets are outlined, and the labels that differ from melee are drawn in ice blue.</figcaption>
</figure>

Drawing the pad showed a gap in the input data. The default mapping context had no gamepad key at all for light attack, dice roll or dice type. On a keyboard list you don't notice that; on a drawing of a pad you see buttons with nothing on them. I added Square for light attack, R2 for dice roll and D-pad right for dice type. D-pad left is still free, because the earlier remapping rule allows one key slot per action per column.

Nothing is written until Apply. Pending keyboard keys, pending gamepad keys and a "reset" flag from the Defaults button all go to the Enhanced Input user settings in one step (`MapPlayerKey`, `ResetAllPlayerKeysInRow`, then `SaveSettings`). Defaults loads the keys from the input mapping context; Apply keeps them.

```mermaid
flowchart LR
  R[Row / pad button activated] -->|KB&M| C[Capture next key<br/>Esc cancels]
  C --> PK[Pending keyboard keys]
  R -->|Pad| PP[Pick target<br/>Circle cancels]
  PP --> SW[Swap: all names on A <-> B]
  SW --> PG[Pending gamepad keys]
  D[Defaults] --> RS[Reset flag]
  PK & PG & RS -->|Apply| EI[Enhanced Input user settings<br/>MapPlayerKey / ResetAllPlayerKeysInRow<br/>SaveSettings]
  EI --> G[Game: remapped key fires the action]
```

The [Enhanced Input overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine) covers input actions, mapping contexts and player mappable settings in general.

## 47 painted controls and explicit navigation

The page lives inside the existing settings widget as its own full-frame canvas. Only what must take focus is a widget: 5 switches, 17 pad labels and 25 keyboard rows, 47 flat buttons placed at the mockup's pixel positions. The drawings, key caps, leader lines and brackets are painted in `NativePaint`.

With buttons scattered around a drawing, Slate's default navigation picks odd neighbours, so I set it explicitly. For each direction the code picks the nearest shown control in a lane: up and down only consider controls within 300 px horizontally, left and right within 60 px vertically. Leaving the top goes to the CONTROLS tab and leaving the bottom goes to Apply. If focus is lost (a view switch, a click on the backdrop), it returns to the first control of the view. The page opens on the view of the device the player is using, gamepad or keyboard and mouse.

To check for dead ends I walked the D-pad from the mode switch in all four directions from every control. The pad view reached 22 of 22 controls in 88 presses and the keyboard view 30 of 30 in 120 presses, and the only exits were the tab above and Apply below.

## Chord lead keys as a modifier tag

The new skill chord keys (chord A on E / L1, chord B on Left Ctrl / R1) are meant for later moves where you hold a lead key and press an attack. No chord moves exist yet, so for now holding the lead key adds a loose gameplay tag on the player's ability system component, and an attack pressed meanwhile writes a log line:

```cpp
void APseudoPlayerCharacter::Input_SkillChordPressed(int32 Chord)
{
	// Local only for now: the chord entries of the combo graph read the tag
	ASC->AddLooseGameplayTag(Chord == 0 ? PseudoGameplayTags::Input_Modifier_SkillA : PseudoGameplayTags::Input_Modifier_SkillB);
}
// Input_AbilityPressed: an attack while a lead is held logs "skill chord A + InputTag.Attack.Light"
```

That tag exists only on the local client. When chord moves go into the combo graph, the server has to know about the modifier too, either sent with the attack press or as a replicated tag. Loose tags don't replicate on their own, so keep that in mind if you copy this.

## What testing showed

I tested in PIE with a listen server and one client, using real key presses for the keyboard and Slate key events for the pad:

- A keyboard remap fires the new key in game: with chord B moved from Ctrl to C, holding C and clicking logged the chord on the server, and Ctrl plus click afterwards gave a plain light attack.
- A pad swap reaches the game: after swapping L2 with R1 and Triangle with Square, the mapped-key query returned the swapped keys and a Triangle press started the light attack.
- Keys persisted through an editor restart.
- A remap on the client stayed local: the client's chord A moved to K while the host kept E.
- Defaults followed by Apply brought every key back.

I didn't test a real gamepad (the swap goes through the same user settings as the keyboard path) or a packaged build.

## If you are building a controls page

- Keep one action table and derive every label from the current keys. After a swap or a reset you then never have stale text.
- On the pad, trade whole buttons. Read both buttons' mappings before writing either.
- Draw the pad and look for buttons with no action; the input data had gaps I had not noticed in a list.
- Decide which inputs are fixed and show them as fixed, so players don't wonder why they can't select them.
- Set navigation yourself when buttons sit around a picture, and walk every control in every direction once.

Still open: whether scan should share the touchpad with the ammo switch or take D-pad left, whether the potion moves to Q as in the mockup, and some visual polish (strokes on the pad drawing, long chord rows that touch their key caps at large font sizes).
