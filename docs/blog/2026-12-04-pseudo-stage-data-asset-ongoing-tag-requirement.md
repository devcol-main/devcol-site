---
title: "Per-Map Rules in UE5 With One Data Asset: Stage Data Found by the Game Mode, an Attribute Block as a Gameplay Effect With an Ongoing Tag Requirement, and One Save Switch"
description: "How I gave one level of a UE5 GAS game its own rules without branching the code per map: a stage data asset listed in developer settings and picked by the game mode in InitGame, a fixed player level and a stat scale as a Multiply gameplay effect, a dice block through ActivationBlockedTags, a Luck block as an Override effect with an ongoing tag requirement, a single IsSavingAllowed function, and a death rule that changes once the boss fight starts."
date: 2026-12-04
publishAt: 2026-12-04
workedOn: 2026-11-06
track: "Game Flow"
category: "Build Logs"
sidebar: "Per-Map Stage Data"
image: /blog/pseudo-stage-data-c.jpg
outline: deep
tags: [UE5, GAS, Game Mode, Data Assets, Save System]
---

# Per-Map Rules in UE5 With One Data Asset: Stage Data Found by the Game Mode, an Attribute Block as a Gameplay Effect With an Ongoing Tag Requirement, and One Save Switch

PSEUDO's prologue plays differently from every other level. The player starts at a fixed high level instead of their saved one, some systems can be switched off, the run is not saved, and death means something else once the boss fight starts. I didn't want `if (map == Opening)` checks spread through the game mode, the save code and the abilities, so all of it comes from one data asset per map, and a map without one behaves exactly as before. This post shows the pieces that made that work in a Gameplay Ability System (GAS) project. Two ideas carry over to other games. To switch an attribute off, apply an Override effect that only works while a tag is present, instead of adding a check to every place that reads the attribute. And when saving needs a new exception, put every "may we save?" question behind one function before adding it.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-stage-data-c.jpg" alt="Each map's rules come from one data asset; a map without one behaves exactly as before." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-stage-data-c-dark.jpg" alt="Each map's rules come from one data asset; a map without one behaves exactly as before." loading="lazy">
</figure>

## One asset per map, found by the game mode

The stage data is a plain `UDataAsset` with a soft reference to the map it belongs to, plus the rules:

- `PlayerLevelOverride`: above 0, every player starts at this level.
- `StatScale`: multiplies the four primary stats.
- `GrantedTags`: loose gameplay tags every player carries in this stage, such as `Stage.Block.Dice` and `Stage.Block.Luck`.
- `RestartRule`: what a death does (the normal checkpoint retry, or the prologue's rule below).
- `NextMap` and a few flow settings.

The assets are listed in an array on my combat developer settings, next to the skill trees that are registered the same way. In `InitGame`, the game mode walks the list and keeps the entry whose map is the current one:

```cpp
for (const TSoftObjectPtr<UPseudoStageData>& Entry : GetDefault<UPseudoCombatSettings>()->StageDataAssets)
{
	const UPseudoStageData* Data = Entry.LoadSynchronous();
	if (Data && !Data->Map.IsNull() && UWorld::RemovePIEPrefix(Data->Map.GetLongPackageName()) == Map)
	{
		StageData = Data;
		break;
	}
}
```

`RemovePIEPrefix` matters in the editor, where the map's package name carries a Play In Editor prefix and would not match the asset's reference. A list in settings also means an asset can be tried on any map by adding it to the list in memory, without saving anything. That is how I tested it: a test asset for my combat test map, registered only on the settings object in memory during the test.

Every rule reads `StageData` and treats `nullptr` as "no special rules". With nothing in the list, the old code paths run untouched.

## A fixed level, and stats scaled with a Multiply effect

With a level override, the player state restores progress at that level with no skill points, and skips the editor convenience that unlocks everything in PIE. The rest of the kit is what a fresh player has: the default weapons and dice unlocks, special ammo still locked. The player state is recreated on every travel, so none of this leaks into the next map.

The stat scale is an infinite gameplay effect with one Multiply modifier per primary stat (strength, dexterity, vitality, spirit), each reading the scale from a SetByCaller tag:

```cpp
for (const FGameplayAttribute& Attribute : { UPseudoPrimarySet::GetStrengthAttribute(), UPseudoPrimarySet::GetDexterityAttribute(),
	UPseudoPrimarySet::GetVitalityAttribute(), UPseudoPrimarySet::GetSpiritAttribute() })
{
	FSetByCallerFloat Scale;
	Scale.DataTag = PseudoGameplayTags::SetByCaller_Stage_StatScale;
	FGameplayModifierInfo Modifier;
	Modifier.Attribute = Attribute;
	Modifier.ModifierOp = EGameplayModOp::Multiplicitive;
	Modifier.ModifierMagnitude = FGameplayEffectModifierMagnitude(Scale);
	Modifiers.Add(Modifier);
}
```

GAS applies Multiply after the additive modifiers, so the scale covers base plus level growth plus anything skills add. Derived stats such as max health, crit and damage bonus are not scaled directly. They follow through the existing curves, so they do not scale exactly by the same factor. In the test at level 30, a scale of 0.6 gave primaries of 23.4 against 39.0 at 1.0 (exactly 0.6), but max health of 217 against 295. I left it that way for now: scaling health and defense directly is a separate decision, and the prologue currently runs at 1.0 anyway.

## Blocking an ability with a tag

Blocking the dice roll took one line of setup: `Stage.Block.Dice` is in the dice roll ability's `ActivationBlockedTags`. The stage grants the tag, and the ability system refuses the activation. A second ability built on the dice roll inherits the block with no extra code. In the test, activating the dice roll returned false with the tag present, and with the tag removed it rolled and played its result cue.

## Blocking an attribute with an ongoing tag requirement

Luck was harder, because nothing activates it. Three different systems read it: a modifier calculation for crit damage, the perfect-dodge trail, and status resistance. Adding "if the stage blocks luck" to each one would mean three checks now and one more for every future reader.

Instead, the block is a gameplay effect. It overrides Luck to 0 and has an ongoing tag requirement of `Stage.Block.Luck`:

```cpp
UPseudoGameplayEffect_StageLuckBlock::UPseudoGameplayEffect_StageLuckBlock()
{
	DurationPolicy = EGameplayEffectDurationType::Infinite;

	// Every Luck reader (crit damage MMC, perfect trail, status resist) sees 0 while the block tag is on
	FGameplayModifierInfo Modifier;
	Modifier.Attribute = UPseudoLuckSet::GetLuckAttribute();
	Modifier.ModifierOp = EGameplayModOp::Override;
	Modifier.ModifierMagnitude = FGameplayEffectModifierMagnitude(FScalableFloat(0.f));
	Modifiers.Add(Modifier);

	// Components as default subobjects (FindOrAddComponent is not allowed in a constructor)
	UTargetTagRequirementsGameplayEffectComponent* Requirements = CreateDefaultSubobject<UTargetTagRequirementsGameplayEffectComponent>(TEXT("TagRequirements"));
	Requirements->OngoingTagRequirements.RequireTags.AddTag(PseudoGameplayTags::Stage_Block_Luck);
	GEComponents.Add(Requirements);
}
```

The effect is applied on every stage spawn. Every reader asks the attribute for its current value, so all three see 0 without knowing the stage exists. The ongoing requirement means the override only counts while the tag is present: remove the tag and Luck comes back, add it and Luck is 0 again, with no reapplication. The test showed `LUK 0.0` with the block on.

One detail in the constructor: the tag requirement lives in a gameplay effect component, and the helper that adds one (`FindOrAddComponent`) is not allowed in a constructor. So the C++ effect class creates the component with `CreateDefaultSubobject` and adds it to `GEComponents` itself.

## One function decides whether the game saves

The save code asked `bAllowSaving` in several places: the save subsystem's "can this world save" check, game state setup, the hub autosave, the checkpoint lookup and the retry. A stage with a level override must not save, or the borrowed high level would be written into the real story save and carried into the first real stage.

Before adding that rule, I replaced every read of the flag with one function:

```cpp
bool APseudoGameModeBase::IsSavingAllowed() const
{
	return bAllowSaving && !(StageData && (StageData->bDoNotSaveStoryRun || StageData->PlayerLevelOverride > 0));
}
```

A new exception now goes into one place. If I had added the stage check next to each flag read, the next exception would have needed every one of those places again.

One piece of state had to survive the restart without being saved: whether the intro was already seen, so a restart skips it. It lives on the save subsystem, which belongs to the game instance, so it lasts for the session and is cleared by New Game. It is not in the save file.

## Death means different things before and during the boss fight

The prologue's restart rule:

- **Death before the boss fight:** the session travels to the same map again, and the intro is marked as seen.
- **Death after the boss fight starts:** the stage goes to its defeat ending. No "You died" notice, no retry.
- **The boss killed:** a persistent flag is written to the meta save (which survives new games), and the stage goes to its victory ending.

The boss arena's trigger calls `StartStageBossFight` on the game mode, which is the point where the rule switches. Two cheat commands (start the boss fight, kill the boss) let me test each branch directly.

All three passed in the test, and the flag was still there in the next editor session. With no stage data, the map used the old 4-second retry and the old ending as before.

## Since then

The asset kept growing in the same way: a switch that learns every non-exclusive skill node at max rank, unlock tags to withhold or grant, a clear reward, and a delay before the end branch travels on. Each one is a field on the asset and a read in the game mode, and maps without stage data still ignore all of it.

## Doing this in your own project

1. Make one data asset per special map with a soft reference to the map, list the assets in a developer settings class, and pick the match in the game mode's `InitGame`. Strip the PIE prefix before comparing package names.
2. Treat "no asset" as "no rules" everywhere, and test a map without the asset after every change.
3. To scale stats, use an infinite effect with Multiply modifiers and a SetByCaller magnitude. Check what that does to derived stats; they will not scale by the same factor.
4. To block an ability, add a tag to its `ActivationBlockedTags` and grant the tag.
5. To switch an attribute off for every reader, apply an infinite Override effect with an ongoing tag requirement, and toggle the tag. In a C++ effect, create the tag requirements component with `CreateDefaultSubobject` in the constructor.
6. Before adding a new reason not to save, route every save decision through one function.
