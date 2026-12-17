---
title: "Directional Blocking in UE5: Pick a Left or Right Guard React From the Weapon's Swing Chord on the Server, Send It as a Gameplay Tag, and Give Parries Their Own Execute Gameplay Cue"
description: "How I made a guard react left or right to match the enemy's swing in a UE5 multiplayer action game: the server reads the side from the swing chord already stored in the hit (with an authored override and a position fallback), sends it as one gameplay tag in the existing damage effect, and the hit cue picks a montage section. Parries got an execute Gameplay Cue, the right-side pose is a script-baked mirror, and a guard now only covers the front half."
date: 2026-12-19
publishAt: 2026-12-19
workedOn: 2026-11-13
track: "Directional guard"
category: "Build Logs"
sidebar: "Directional Guard"
image: /blog/pseudo-guard-side-c.jpg
outline: deep
tags: [UE5, GAS, Gameplay Cues, Animation, Montages, Multiplayer, Combat]
---

# Directional Blocking in UE5: Pick a Left or Right Guard React From the Weapon's Swing Chord on the Server, Send It as a Gameplay Tag, and Give Parries Their Own Execute Gameplay Cue

If you want a block animation that goes left or right to match where the enemy's weapon came from, you need three pieces: a direction for each hit, a decision that the hit was blocked, and a way to turn the direction into a pose. In a multiplayer game the short answer is to let the server pick the side once, when it already decides the block, and send that side as a gameplay tag inside the effect it was going to apply anyway. Every machine then plays the same montage section. This post covers how I built that for PSEUDO's greatsword guard, including a right-side guard made by mirroring the existing clips, a separate cue for parries, and a gameplay change where a guard no longer covers your back.

<figure>
  <img src="/blog/pseudo-guard-side-c.jpg" alt="The character in the new right-side guard: the greatsword held across the body with the blade up on the right, both gauntleted hands on the grip." loading="lazy">
  <figcaption>The right guard, built as a mirror of the existing left guard, for hits that arrive from the player's right.</figcaption>
</figure>

## Where a block direction can come from

The question started from Stellar Blade, where the block and parry poses go to the side the enemy swings from. I don't have that game's code or data, so everything I say about it is a guess from footage. The techniques themselves are the general ones action games use for the direction:

| Source | How | Good at | Bad at |
|---|---|---|---|
| Authored per attack | A `Left` / `Right` / `High` field on each enemy attack (or each hit window) | Exact, known before contact | One field per attack; wrong if the enemy turns mid-swing |
| Computed from the swing | The weapon's motion at hit time, expressed in the defender's frame | Zero authoring | Thrusts, slams and area hits have no clear side; noisy on short swings |
| Impact point | Where the contact sits left or right of the defender's spine | Simple, works for projectiles | Says where, not where from: a sweeping swing can connect at the centre |
| Attacker position | The attacker's location against the defender's facing | Trivial | Every frontal attack reads as "front" |

My guess is that a game with poses that match each attack that closely uses authored data at least for its signature attacks. For the pose there's also a list of options: discrete clips per direction, a blend space over the angle, an additive lean on one clip, procedural IK that moves the blade to the contact point, or root warping for synced clashes.

I picked a hybrid for the direction and discrete montage sections for the pose. The guard was already a montage with `Start`, `Hold` and `React` sections, and a blocked hit already jumped it to `React` from the hit's Gameplay Cue ([the guard montage build log](./2026-12-15-pseudo-guard-montage-sections-react-gameplay-cue)). A directional react only changes which section name that jump uses, through [`Montage_JumpToSection`](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UAnimInstance/Montage_JumpToSection?lang=en-US). A blend space can't be sampled from a montage section, so it would have needed a second animation path next to the montage. Blade IK to the contact point stays on the list as later polish.

I also limited it to left and right. Overheads, thrusts with no clear side, projectiles and area attacks use the original centre react.

## A right guard that is a baked mirror

The project had one two-handed block set: a hold loop and a hit react from a marketplace melee pack. That existing pose reads as the left guard. There was no left / right set on disk, so I made the right side by mirroring the clips with an editor script instead of adding a Mirror Data Table and a Mirror node to the Animation Blueprint. The script mirrors in component space across the skeleton's X axis, pairs bones by their `_l` / `_r` suffix (and `L_` / `R_` prefix for the face), and fixes each bone's axes from the reference pose. Costume bones with no partner and no symmetric axes, like hair and some gear, keep their own pose, so the outfit isn't flipped. Checked against the mirror of the source bones, the worst difference was 0.000 cm and 0.00 degrees, and the original clips were untouched.

<figure>
  <img src="/blog/pseudo-guard-side-01.jpg" alt="The original left guard from the front: the greatsword held up on the player's left side, blade angled over the head." loading="lazy">
  <figcaption>The original left guard, taken from the same camera as the right guard above.</figcaption>
</figure>

A section jump in a montage has no blend, and switching from the left guard to the right guard is a whole-body change. So I added two crossing reacts, `React_LtoR` and `React_RtoL`: the hit react whose pose fades from one side to the other over its first 8 frames, with the impact peak on frame 6. Every join ends up continuous (0.0002 cm at the ends). All of it stays in one montage with new sections (`Hold_R`, `React_R`, `React_LtoR`, `React_RtoL`), so the guard ability still plays exactly one montage.

The hands were the fiddly part. The sword stays attached to the right hand in both guards, and the left hand is placed by IK on a socket on the sword ([the grip IK build log](./2026-12-17-pseudo-two-handed-weapon-grip-two-bone-ik-no-stretch-forearm-twist) covers that system). For the right guard I added two mirrored sockets on the sword mesh and a second curve, `WeaponGripGuardR`, on the mirrored clips. The plain mirrored socket bent the left wrist 54 to 60 degrees. I swept the turn of the socket about the grip axis from -90 to +90 degrees and -30 gave the least bend: 29.4 degrees at most, against 24.5 in the left guard, with the hand 0.0 cm from its target.

## Choosing the side on the server

The block was already decided on the server, in the enemy attack's hit resolve. A blocked hit still applies the damage effect (at 0.3x), and that effect's hit cue runs on the server, the owning client and every simulated proxy. The effect context already carried the hit result, and the hit already held the swing chord: the melee trace stores where the weapon point was a few frames ago as `TraceStart` and where it is now as `TraceEnd`. I had added that for directional blood ([the hit decal build log](./2026-12-15-pseudo-hit-decals-receives-decals-blood-splat-trace-direction)). So a computed side needed no new network data.

The server reads the chord in the defender's frame: sideways `r`, toward the defender `f`, and up `u`. A weapon moving to the defender's left came from the defender's right. The side only comes from the chord when the sideways part is big enough on three counts:

```cpp
const float Lateral = FVector::DotProduct(SwingChord, Right);
const float Along = FVector::DotProduct(SwingChord, Forward);
const bool bChordSide = bSwing && FMath::Abs(Lateral) >= Settings->GuardSwingMinLateral
	&& FMath::Abs(Lateral) >= Settings->GuardSwingLateralRatio * FMath::Abs(SwingChord.Z)
	&& FMath::Abs(Lateral) >= Settings->GuardSwingThrustRatio * FMath::Abs(Along);
if (Authored != EPseudoGuardSide::Auto)	{ bGuardRight = Authored == EPseudoGuardSide::Right; }
else if (bChordSide)					{ bGuardRight = Lateral < 0.f; }	// moving to the defender's left = came from the right
else if (bSwing)						{ /* attacker-position rule, dead zone keeps the side */ }
else									{ bGuardRight = false; }			// projectile / area: centre React
```

The minimum is 8 cm sideways. Against the vertical part the ratio is 0.5, which keeps overhead chops out. Against the part toward the defender I first used the same 0.5, and one hook in 20 blocks fell back, along with 8 in 20 parries, because a parry meets the hit a little earlier in the swing. Hooks mostly come in toward the defender: at contact they measured 0.28 to 0.65 sideways-to-forward. A separate thrust ratio of 0.2 fixed it.

When the chord isn't clear, the earlier rule takes over: the dot product of the direction to the attacker with the defender's right vector, with a 0.2 dead zone (about ±11.5 degrees straight ahead) that keeps the current side. An optional `GuardSide` field (`Auto` / `Left` / `Right`) on each enemy attack overrides everything, for the cases where the computed side is wrong. No enemy uses it yet.

### The wrong socket's swing

One bug came out of the side check itself. Some enemies trace several sockets that are really separate weapons, like a minion's two swords or both hands of a brute. The trace kept one swing history and always took the chord of the last socket. For the minion that was the left sword, 160 cm away, while the right sword had done the hitting, and the side was wrong in 4 of 5 swings. The trace now keeps a history per trace point and uses the chord of the socket that hit. Player weapons trace along the blade and still use the tip, so the blood direction didn't change.

## Sending the side to every machine

The server adds the side as a source tag, `Feedback.Guarded.Right`, in the damage effect spec, next to the existing guarded tags. On every machine the hit cue reads it and picks the section. Which react plays, straight or crossing, comes from that machine's current section, so a crossing always starts from the pose actually on screen:

```cpp
const FName Current = AnimInstance->Montage_GetCurrentSection(Montage);
const bool bShowsRight = Current == GuardHoldSectionR || Current == GuardReactSectionR || Current == GuardReactSectionLtoR;
FName Section = bRight ? (bShowsRight ? GuardReactSectionR : GuardReactSectionLtoR) : (bShowsRight ? GuardReactSectionRtoL : GuardReactSection);
if (Montage->GetSectionIndex(Section) == INDEX_NONE)
{
	Section = GuardReactSection;	// a guard montage without the right-side sections keeps the plain react
}
AnimInstance->Montage_JumpToSection(Section, Montage);
```

I could have computed the side in the cue on each machine, since the hit result is replicated. But each machine would use its own copy of the defender's rotation, which can be a few degrees off on a simulated proxy and flip a near-centre swing. Computing once on the server means host, owning client and proxies always agree. The guarding client can't predict the react anyway, because the enemy is server-owned; the react arrives with the cue, as before.

### Parries had no cue at all

A parry and a perfect parry apply no damage effect, so no hit cue ran for them. I added a new execute cue on the defender, `GameplayCue.Defense.Parry`, carrying the same side tag and the perfect flag in `RawMagnitude`:

```cpp
FGameplayCueParameters Cue;
Cue.Location = Hit.ImpactPoint;
Cue.Instigator = Cue.EffectCauser = GetAvatarActorFromActorInfo();
Cue.RawMagnitude = Defended == EPseudoDefenseResult::PerfectParry ? 1.f : 0.f;
if (ChooseGuardSide(Attack, Hit, Target, bSwing))
{
	Cue.AggregatedSourceTags.AddTag(PseudoGameplayTags::Feedback_Guarded_Right);
}
TargetASC->ExecuteGameplayCue(PseudoGameplayTags::GameplayCue_Defense_Parry, Cue);
```

It goes through the ability system's existing cue multicast, so there's no new RPC. It uses the same react sections as the guard.

With 100 ms of emulated lag, a perfect parry showed a race. A perfect parry lands 0.03 to 0.08 s after the guard press, and the multicast cue reached the simulated proxy before the replicated guard montage did: 7 of 10 perfect parries found no guard montage to jump. The parry cue now starts the guard montage on a proxy that isn't playing it yet and then jumps to the react. When the replicated montage arrives, it's already playing and the section stays.

## A guard that covers the front half only

The last part is a gameplay change. Before, a held guard blocked from any side. Now guard, parry and perfect parry only succeed when the attacker is inside the defender's front 180 degrees; from behind, the hit lands at full damage. Dodges and invulnerability are checked first, so they still work from any side. I judge "behind" by the attacker actor's position, not the projectile's origin, so it works the same for melee, shots and bursts. A shell from a thrower standing in front counts as front even if it lands behind you. The angle is a project setting, and 360 restores the old behaviour.

## How it tested

- Left and right hooks from the front, blocked 10 times each: 20 of 20 sides matched the swing. A separate probe that tracked the hitting hand's own motion agreed in 41 of 41 sampled hits.
- An authored side won 5 of 5 times in each direction.
- With 100 ms lag, the host, the owning client and the simulated proxy played the same section for every guarded and parried hit, after the proxy fix above. Zero movement corrections.
- Front 10 of 10 blocked; behind 10 of 10 full hits.
- Projectiles and an area slam played the centre `React`, and a guard montage without the new sections fell back to it too.

The [defense page](/wiki/pseudo/systems/defense) has the rules for guard, parry and dodge as a player sees them.

## If you want directional blocks in your own game

- **Look for data you already send.** If your melee hits carry a trace start and end, you already have the swing. Read it in the defender's frame and don't add a new replicated field.
- **Decide the side where you decide the block.** Put it in whatever already reaches every machine (an effect's source tags, cue parameters) so all copies agree, and treat it as cosmetic.
- **Pick the react from the pose on screen.** Without a blend between sections, a side change needs a crossing clip, and the choice between straight and crossing should read the local current section.
- **Watch multi-weapon enemies.** If one trace covers several sockets, keep the swing per socket.
- **Check your execute cues against replicated montages.** A cue that arrives before the montage it wants to jump needs to start that montage itself.

## Still open

Thrusts and hooks overlap: at a thrust ratio of 0.2 most minion slashes read as swings, and a thrust that should keep the current side would need a higher ratio or an authored side. A perfect parry often meets the weapon at the start of the hit window, where the chord is only 6 to 14 cm, so it falls back to the position rule. The right guard's blade sits about 25 cm off an exact mirror at the tip, more upright, because the mirrored right hand comes from the clip's left hand rather than the IK'd one. Every guard still starts on the left. And the lean toward an authored side during an enemy's wind-up is a later phase, as are real directional clips if the mirrored and crossing ones don't hold up in play.
