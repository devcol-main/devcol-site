---
title: "A Guard Montage With Start, Hold and React Sections in UE5: Seamless Joins Cut From Clip Frames, and Why a Server `Montage_JumpToSection` Never Reaches the Owning Client"
description: "How I built a UE5 guard animation as one montage with Start, looping Hold and blocked-hit React sections, picked segment ranges by reading bone positions so no join pops, and played the react from the hit's Gameplay Cue because a server-only Montage_JumpToSection does not reach a client whose montage is locally predicted."
date: 2026-12-15
publishAt: 2026-12-15
workedOn: 2026-11-12
track: "Guard animation"
category: "Build Logs"
sidebar: "Guard Montage Sections"
image: /blog/pseudo-guard-anim-c.jpg
outline: deep
tags: [UE5, Animation, Montage, GAS, Multiplayer]
---

# A Guard Montage With Start, Hold and React Sections in UE5: Seamless Joins Cut From Clip Frames, and Why a Server `Montage_JumpToSection` Never Reaches the Owning Client

A guard in a third-person action game needs three animation states: raise the weapon, hold it, and flinch when a hit lands on the block. You can do all three in one Animation Montage with three sections, and the joins don't have to pop if you pick the segment ranges by measuring bone positions instead of by eye. The multiplayer part has one trap. If the guard montage is locally predicted (it is when a Gameplay Ability plays it), the owning client won't follow a section jump that only happens on the server. In PSEUDO the react is played from the blocked hit's Gameplay Cue instead, because that cue runs on every machine.

<figure>
  <img src="/blog/pseudo-guard-anim-c.jpg" alt="The new guard hold: the greatsword gripped with both hands in front of the body in a low, wide stance." loading="lazy">
  <figcaption>The new guard hold: the greatsword gripped with both hands in front of the body in a low, wide stance.</figcaption>
</figure>

## What the old guard was missing

PSEUDO is my third-person action game, built on a listen server. Holding the guard button reduces incoming damage. The rules for guard, parry and perfect parry are on the [defense wiki page](/wiki/pseudo/systems/defense); this post is only about the animation.

The old guard was a single held pose. Nothing happened on screen when an enemy hit landed on it. I wanted a raise, a hold that breathes, and a visible react when the block takes a hit, without changing any guard logic.

I had two candidate source clips. One was a Mixamo clip, `Standing_Block_React_Large`. The other was a pair from a melee animation pack: a two-handed parry hit and a two-handed parry loop. I retargeted both to the character's skeleton with an IK Rig and an IK Retargeter, built each one into a full montage with the same section names, and wired one of them. Swapping is a single field on the weapon's data asset.

<figure>
  <img src="/blog/pseudo-guard-anim-01.jpg" alt="Left to right: the old guard, the two-handed hold and react, the Mixamo hold and react, all from the same front camera." loading="lazy">
  <figcaption>Left to right: the old guard, the two-handed hold and react, the Mixamo hold and react, all from the same front camera.</figcaption>
</figure>

The two-handed pair won. It is a two-handed weapon parry, so the greatsword ends up in both hands in front of the body. The Mixamo clip is an unarmed block, a forearm raised over the face with the body turned sideways, so the blade stuck out over the shoulder from one hand.

<figure>
  <img src="/blog/pseudo-guard-anim-03.jpg" alt="The Mixamo variant: an unarmed block pose leaves the greatsword sticking out over the shoulder." loading="lazy">
  <figcaption>The Mixamo variant: an unarmed block pose leaves the greatsword sticking out over the shoulder.</figcaption>
</figure>

## Reading the clips before cutting them

I picked frame ranges by reading bone positions back after the retarget, in component space, and comparing frames.

The two-handed loop is 40 frames at 30 fps. Its first and last frames are the same pose, and over the whole loop no bone moves more than 3.4 cm; that's the breathing. The hit clip is 26 frames at 30 fps, and it starts and ends exactly on the loop's first frame (0.0002 cm apart). Its impact peaks at frame 6.

The Mixamo clip is 80 frames at 60 fps. Frame 0 and frame 80 are both the settled block, already raised, so there is no raise in the clip. Frames 8 to 28 push the arms down and back (the left hand drops from 139 cm to 103 cm), and 28 to 80 is the recovery. I had guessed that frames 55 to 80 could serve as the hold, but frame 55 was still 12.4 cm away from frame 80 at the right hand. Narrowing the hold to frames 68 to 80 brought that down to 3.7 cm.

## Three sections, joined on shared frames

Both montages use the same layout: `Start` plays once and goes to `Hold`, `Hold` loops on itself, and `React` goes back to `Hold`. Blend in is 0.2 s and blend out 0.25 s, copied from the old guard montage.

| Section | Two-handed pair (segments) | Mixamo (segments) | Next |
|---|---|---|---|
| `Start` | Loop 0-6 | 76-80 | `Hold` |
| `Hold` | Loop 6-40, then Loop 0-6 | 80 -> 68 at rate -0.5, then 68 -> 80 at rate 0.5 | `Hold` |
| `React` | Hit 0-26, then Loop 0-6 | 0-80 (whole clip) | `Hold` |

The idea is that every join except one meets on the same clip frame on both sides, so it can't pop. `Start` ends on loop frame 6 and `Hold` begins there. `Hold` ends on loop frame 6 and starts again on it. `React` ends on loop frame 6 too, because the hit clip ends on the loop's first frame and then plays loop 0-6.

The Mixamo clip has no separate loop, so its hold is a ping-pong. It plays frames 80 back to 68 at rate -0.5, then 68 forward to 80 at rate 0.5. Each segment starts where the previous one ended.

The one join that can't be continuous is Hold to React, because the hit can land anywhere in the hold. That's a plain section jump with no blend (the Animation Blueprint has no inertialization node), so its size is however far the current hold pose is from the react's first frame. For the two-handed pair that's at most 3.4 cm, the breathing range. For Mixamo it's 3.7 cm, and only because the hold was narrowed. A wider breathing range would make that entry pop more.

Epic's [Animation Montage page](https://dev.epicgames.com/documentation/unreal-engine/animation-montage-in-unreal-engine) covers how sections and their next-section links are set up in the editor.

## Playing the react on every machine

The blocked hit is only known on the server. The enemy attack ability resolves the hit, sees that the defender was guarding, and sends a guard event to the defender, server only.

The obvious move is to call `Montage_JumpToSection("React")` on the server. It doesn't reach the player who is guarding. The guard montage is played by a Gameplay Ability, and on the owning client that montage is locally predicted: the client plays its own copy and does not follow section jumps made on the server.

What does reach everyone is the damage effect's hit cue. A blocked hit still applies the damage effect (reduced), and its [Gameplay Cue](https://dev.epicgames.com/documentation/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system) runs on the server, on the owning client and on every simulated proxy. The cue's source tags carry `Feedback.Guarded` when the hit was blocked. So the react is played from the cue, on each machine's own anim instance:

```cpp
static bool PlayGuardReact(AActor* Target)
{
	const APseudoPlayerCharacter* Character = Cast<APseudoPlayerCharacter>(Target);
	const UPseudoWeaponDefinition* Weapon = Character ? Character->GetEquippedWeapon() : nullptr;
	UAnimMontage* Montage = Weapon ? Weapon->GuardMontage.Get() : nullptr;
	UAnimInstance* AnimInstance = Character && Character->GetMesh() ? Character->GetMesh()->GetAnimInstance() : nullptr;
	if (!Montage || !AnimInstance || !AnimInstance->Montage_IsActive(Montage) || Montage->GetSectionIndex(GuardReactSection) == INDEX_NONE)
	{
		return false;
	}
	AnimInstance->Montage_JumpToSection(GuardReactSection, Montage);
	return true;
}
```

It only jumps if the guard montage is actually active on that machine and has a `React` section. If the player released the guard in the meantime, nothing happens.

One thing I chose not to do: play the montage a second time to get a crossfade into the react. A second `Montage_Play` of the same asset blends the old instance out. That fires the guard ability's montage task blend-out, which clears the ability's animating montage, so releasing the guard would no longer stop the new instance.

## What the tests showed

I ran a listen server with one client, a greatsword, and a training dummy throwing normal attacks from 110 cm.

- Client guarding, 3 blocked hits: the `React` section played 3 out of 3 times on the server's copy and 3 out of 3 on the owning client.
- Host guarding, 3 blocked hits: 3 out of 3 on the server and 3 out of 3 on the client's view of the host (a simulated proxy).
- Per-frame step of the right hand around the joins: Hold to React 0.2 to 1.9 cm, React to Hold 0.2 to 0.4 cm. Offline, the whole-body maximum at the react entry was 3.4 cm.
- Raise and release: the 0.2 s blend in, `Hold` reached at 0.18 s, the montage gone on release.
- The Mixamo variant swapped in: 2 out of 2 reacts on server and client, joins 0.2 to 2.6 cm.

I didn't test a blocked hit during the 0.2 s raise (the jump is allowed there, and the pop would be the blend's distance), and only the greatsword has a guard montage so far. Parry and perfect parry don't play the react, because their hits don't carry `Feedback.Guarded`.

## Doing this in your own project

- Read bone positions frame by frame before you cut segments. A hold range that looks settled can still be 10 cm away from the end pose.
- Make every section end on a frame where the next section begins. Then the only join that can pop is the one triggered from gameplay, and you can measure how big it is.
- If your montage is played by a locally predicted Gameplay Ability, don't drive section jumps from server-only code. Use something that runs everywhere, such as the hit's Gameplay Cue, and jump on each machine's own anim instance.
- Don't replay the same montage to fake a crossfade if a montage task is watching it.

What a blocked hit looks like beyond the animation (hitstop, camera kick and a block effect at the contact point) is in the next build log: [making a blocked hit feel heavy](./2026-12-15-pseudo-guard-block-feedback-hitstop-camera-kick-gameplay-cue).

The single `React` section later became a left and a right guard with crossing reacts, picked from the enemy's swing on the server: [directional blocking in UE5](./2026-12-19-pseudo-directional-guard-swing-chord-left-right-parry-cue).
