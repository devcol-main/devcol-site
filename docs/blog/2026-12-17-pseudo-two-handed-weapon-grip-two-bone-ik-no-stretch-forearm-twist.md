---
title: "Both Hands on a Two-Handed Sword in UE5 Without Stretched Arms or Candy-Wrapped Wrists: Grip Sockets on the Weapon Mesh, Two Bone IK With Stretching Off, a Turn About the Grip Axis and RotationMultiplier Twist Bones"
description: "Retargeted greatsword clips left the off hand 10-18 cm from the grip. Grip sockets on the sword mesh plus a Two Bone IK in the Animation Blueprint put both hands on it in every clip, but the first version stretched the arm up to 20% and twisted the wrist skin 83-112 degrees. The final version turns off IK stretching, turns the hand target about the grip axis each frame for the least wrist bend, and spreads the remaining twist over three forearm twist bones with RotationMultiplier nodes."
date: 2026-12-17
publishAt: 2026-12-17
workedOn: 2026-11-13
track: "Two-handed grip IK"
category: "Build Logs"
sidebar: "Two-Handed Grip IK"
image: /blog/pseudo-grip-ik-c.jpg
outline: deep
tags: [UE5, Animation, IK, Animation Blueprint, Retargeting, Multiplayer]
---

# Both Hands on a Two-Handed Sword in UE5 Without Stretched Arms or Candy-Wrapped Wrists: Grip Sockets on the Weapon Mesh, Two Bone IK With Stretching Off, a Turn About the Grip Axis and RotationMultiplier Twist Bones

If your character holds a two-handed weapon with animations retargeted from somewhere else, the off hand will usually miss the grip. The fix that ended up working for me has four parts: put grip sockets on the weapon mesh so every clip shares one target, move the off hand there with a Two Bone IK **with stretching turned off**, turn that target about the grip's own axis each frame so the wrist bends as little as possible, and spread the leftover twist over the forearm's twist bones. The first version skipped the last three, and while the hands did land on the grip, the arm stretched up to 20% and the wrist skin twisted like a candy wrapper.

<figure>
  <img src="/blog/pseudo-grip-ik-c.jpg" alt="Close-up of a gauntleted hand closed around the wrapped grip of a large sword, below the crossguard." loading="lazy">
  <figcaption>The grip after the change: the hand sits on the wrap, closed around it.</figcaption>
</figure>

## Why retargeted clips don't hold the weapon

In PSEUDO, my third-person action RPG, the player character uses Paragon animations retargeted from other heroes: the greatsword clips come from one character, the guard from another, a block from Mixamo. In the source character the sword is animated on a weapon bone inside the hand, and its two hands meet on that sword. The retarget drops the weapon bone, and nothing kept the left hand on the grip any more.

I measured where each palm sat relative to the grip axis (it should be about 5 cm: the grip radius plus the palm):

| Clip | Right palm from axis | Left palm from axis |
|---|---|---|
| Idle | 6.8 cm | 10.4 cm, at the same height as the right hand |
| Jog | 6.8 cm | 12.5 cm |
| Light attack | 6.8 cm | 13.5 cm |
| Guard hold | 6.8 cm | 17.7 cm |
| Guard loop (other source) | 6.8 cm | 2.9 cm, inside the grip |

The right hand was about 2 cm off (the sword hung on it with a fixed offset from the source character's reference pose). The left hand went wherever each clip left it.

## One target per weapon, stored on the mesh

I didn't want to fix about twenty clips by hand. Instead the sword mesh carries the data, in its Socket Manager:

- `Grip_R` and `Grip_L`: where the right and left hand bones sit in sword space.
- `Grip_R_Idle` and `Grip_L_Idle`: the same for the standing idle, where I wanted the hands a little further apart.

On the game thread the anim instance checks whether the drawn weapon has a `Grip_R` socket, and if so publishes two transforms for the Animation Blueprint: the weapon relative to the right hand (the inverse of `Grip_R`), and the left-hand target (`Grip_L`). Both ease toward the idle sockets when the character stands still on the ground with no montage playing.

```cpp
// Grip_R = where hand_r sits in weapon space, so the mesh root (ik_hand_gun) relative to the hand is its inverse
const FTransform HandR = Blend(SocketTransform(SocketR), SocketRIdle, ...);
const FTransform WeaponInHand = HandR.Inverse();
```

At the end of the AnimGraph:

1. The IK bone that carries the sword is copied to the right hand and offset by that inverse transform, every frame. The sword is attached to that bone, so it always follows the hand.
2. The left-hand IK bone, a child of it, is set to `Grip_L`.
3. A Two Bone IK moves the left hand onto that bone, rotation included.

The right hand itself is never moved by IK. Its rotation from the source clips is kept, so the blade angle in every attack stays as it was. Another two-handed weapon only needs the same sockets and the same attach bone.

Two details from the first version are worth keeping:

- **Attach the weapon to a bone that is always driven.** When the sword sat on a bone that some clips didn't animate, the server, which attaches it from a montage notify after that frame's pose was built, showed one frame with the sword 134 cm from the hand at the draw. Driving the IK bone every frame brought that to 0.
- **Let the hand go with a curve.** A float curve `WeaponGripOffL` on a clip (draw and sheath, for example) switches the left hand off, and it blends back in 0.15 s. Ladders, slides and flying switch it off in code.

## Hands on the grip, arms that looked wrong

That version put both hands on the grip in idle, walk, sprint and both guards (0.0 cm) and within 2.7 cm in heavy attacks, on the host and on the client. It used a Two Bone IK stretch of up to 1.2 because without it the light combo missed the grip by 14-20 cm in some frames.

Then the arms looked wrong in almost every clip. I measured every frame again, this time the arm's length against the reference pose and the wrist angle split into bend and twist:

| Suspect | What I measured | Verdict |
|---|---|---|
| IK stretch up to 1.2 | Left arm longer than reference in every state: 4.2% idle, 9-10% walk and run, 20% (the cap) in combos and dash. Only the hand bones move; twist bones and armour stay put, so the elbow and wrist skin is pulled out. | cause |
| Hand rotation forced to the socket | Hand twisted 83-112° on average against the forearm. Nothing drives the forearm twist bones in my rig, so the whole twist lands on the wrist skin. Bend: 27° idle, 42-53° median in combos. | cause |
| Finger override from the idle clip | That idle is a dual-pistol idle, so its index finger is a trigger finger, 42-56° off on the sword. Cosmetic. | changed for the right hand |
| Right-hand offset | 0.0% stretch; the right hand is never moved by IK. | not a cause |

<figure>
  <img src="/blog/pseudo-grip-ik-01.jpg" alt="Mid-swing with the sword to the left; the glowing left arm is pulled long to reach the grip." loading="lazy">
  <figcaption>Before, light combo: the left arm is stretched to reach the grip.</figcaption>
</figure>

## The version that kept its shape

Three changes, plus one for the fingers.

**Stretching off.** On the [Two Bone IK node](https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-two-bone-ik-in-unreal-engine?lang=en-US), Allow Stretching is now false. The arm keeps exactly its reference length. Idle, walk and run still reached the grip (0.1-0.3 cm average) after the next change.

**A turn about the grip axis.** A palm can hold a round grip at any angle around it, so the hand target is free to rotate about the grip's axis. Each frame I turn it so the hand points along the forearm as closely as possible, which means the least wrist bend. As a side effect it also brought the wrist closer to the shoulder, which is why idle reaches without stretch.

```cpp
const FVector Forearm = Body->GetBoneQuaternion(ForearmBoneL, EBoneSpaces::WorldSpace).GetAxisX();
const FQuat WeaponRotation = WeaponMesh->GetComponentQuat();
const FVector GripAxis = WeaponRotation.RotateVector(FVector::YAxisVector);
const FVector Hand = (WeaponRotation * HandL.GetRotation()).GetAxisX();
// Both directions seen down the grip axis: the turn that lays the hand onto the forearm's direction
const FVector HandFlat = FVector::VectorPlaneProject(Hand, GripAxis);
const FVector ForearmFlat = FVector::VectorPlaneProject(Forearm, GripAxis);
const float Turn = FMath::RadiansToDegrees(FMath::Atan2(FVector::DotProduct(GripAxis, FVector::CrossProduct(HandFlat, ForearmFlat)), FVector::DotProduct(HandFlat, ForearmFlat)));
TurnTarget = FMath::Clamp(Turn * WeaponGripTurnFollowL * (1.f - GuardWeight), -WeaponGripMaxTurnL, WeaponGripMaxTurnL);
...
WeaponGripTurnL = FMath::FInterpTo(WeaponGripTurnL, TurnTarget, DeltaSeconds, WeaponGripTurnSpeedL);
// Grip axis = weapon local Y through the origin: turning the socket about it keeps the palm on the grip
const FQuat TurnAboutGrip(FVector::YAxisVector, FMath::DegreesToRadians(WeaponGripTurnL));
HandL = FTransform(TurnAboutGrip * HandL.GetRotation(), TurnAboutGrip.RotateVector(HandL.GetLocation()));
```

The turn is eased (interp speed 12). It reads last frame's forearm, which the IK itself moves, and without the ease the idle turn jittered up to 10° per frame. With it the change is under 0.6° per frame.

My first attempt at this matched the forearm's *twist* instead. It did nothing useful: the grip axis runs roughly across the forearm, so a turn about it is a bend, not a twist.

**Forearm twist bones.** Whatever twist is left between hand and forearm is spread over the three forearm twist bones with three `RotationMultiplier` nodes, taking 0.9, 0.7 and 0.5 of the hand's twist. The Paragon characters did this in a post-process Animation Blueprint that my rig didn't use, so the twist bones had been sitting at their reference pose in every clip. No C++ node or plugin was needed.

**Fingers.** The right hand keeps the sword clips' own fingers, which already wrap the hilt. The closed-hand override now only applies in the guard, whose source hand was open. The left hand keeps the override, because IK places it in every clip and some source frames have it open.

The guard has its own left-hand socket, which I didn't touch. The turn and twist scale with the guard's weight, so the guard looks exactly as before.

<figure>
  <img src="/blog/pseudo-grip-ik-02.jpg" alt="The same swing after the change: the left arm keeps its length and the hand is slightly short of the grip." loading="lazy">
  <figcaption>After, same frame: the arm keeps its length and the hand sits a little short of the grip instead.</figcaption>
</figure>

## What the numbers showed

Same test harness and input sequence in PIE (listen server), every frame of the host's pawn:

| State | Arm stretch max | Wrist bend median | Wrist skin twist avg | Left hand to grip, avg / max |
|---|---|---|---|---|
| Idle | 4.2% → **0%** | 27° → **21°** | 95° → **10°** | 0.1 / 0.5 cm |
| Walk | 9.3% → **0%** | 36° → **23°** | 83° → **10°** | 0.3 / 2.4 cm |
| Light combo | 20% → **0%** | 42° → **20°** | 86° → **9°** | 1.0 / 15.2 cm |
| Heavy | 20% → **0%** | 53° → **19°** | 66° → **7°** | 2.1 / 14.1 cm |
| Dash | 20% → **0%** | 27° → **20°** | 112° → **12°** | 3.7 / 18.1 cm |

The guard's hand placement and bend were unchanged. Server and client copies of the host's pawn gave identical numbers per state.

<figure>
  <img src="/blog/pseudo-grip-ik-03.jpg" alt="Idle stance, before: the sword held across the body, the wrists bent sharply." loading="lazy">
  <figcaption>Idle before the second pass.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-grip-ik-04.jpg" alt="Idle stance, after: the same pose with straighter wrists and a normal-length arm." loading="lazy">
  <figcaption>Idle after: same grip, less bend and no stretch.</figcaption>
</figure>

The trade-off is in the fastest swings. Without stretch, a few frames per swing leave the left hand 9-15 cm short, and the wrist still bends past 40° in those frames (up to about 113° at the extreme). That reads as a brief reach, which I prefer to a rubbery arm.

## Checklist for two-handed weapons on retargeted animation

1. **Measure before fixing**: palm distance from the grip axis per clip, arm length against the reference pose, and wrist bend and twist separately.
2. **Put grip sockets on the weapon mesh**, one per hand, and drive the off hand to its socket with Two Bone IK at the end of the AnimGraph. Leave the main hand to the clips.
3. **Attach the weapon to a bone you drive every frame**, so no clip and no server attach timing can leave it at a stale bone.
4. **Turn stretching off** unless your armour and twist bones can follow it.
5. **Use the grip's free axis**: rotate the hand target about it toward the forearm, eased, for the least wrist bend.
6. **Drive the forearm twist bones** (`RotationMultiplier` on each, a fraction of the hand's twist) if your source rig relied on a post-process graph for them.
7. **Add a per-clip curve to release the hand** for draws, sheaths or any pose the arm can't reach.

## Still open

- **The fastest swing frames**: options are a soft wrist limit that lets the fingers leave the grip past about 45°, a release curve on those windows, or a tiny stretch (1.01-1.02).
- **The dash pose** is out of reach by up to 18 cm, but the body is mostly hidden by the dash effect at that moment.
- **The right forearm** twists 130-160° in some retargeted attacks and its twist bones aren't driven either. The same three nodes would fix it, but they'd change the right forearm in every clip.
- **Reach**: moving the right palm up the grip brought the blade tip about 8 cm closer to the hand, so melee traces along the blade are about 8 cm shorter. Not re-tuned yet.

Related: [the day the greatsword first went in](./2026-10-19-pseudo-greatsword-grip-and-hits), when it attached 125 cm from the hand because of a bone name, and [the guard montage build log](./2026-12-15-pseudo-guard-montage-sections-react-gameplay-cue).
