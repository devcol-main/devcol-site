---
title: "Doors, Valves and Buttons in UE5 Multiplayer: a Predicted Interact Ability With Motion Warping, a Server That Finds the Object From the Sent Move, and Notifies That Fire the Object on the Server Only"
description: "How I built push and kick doors, a turnable valve, buttons and a touch panel for a UE5 listen-server game. The interaction reuses a client-predicted traversal ability: the object builds the move, Motion Warping lines the hand or foot up with it, the server finds the object that fits the sent move instead of trusting an object reference, and an anim notify triggers the object on the server. Includes the trap where in-place clips put the hands 10-20 cm away from where the raw clip says."
date: 2026-12-22
publishAt: 2026-12-22
workedOn: 2026-11-13
track: "Doors and interactions"
category: "Build Logs"
sidebar: "Doors, Valves and Buttons"
image: /blog/pseudo-doors-c.jpg
outline: deep
tags: [UE5, Motion Warping, GAS, Multiplayer, Animation, Interaction]
---

# Doors, Valves and Buttons in UE5 Multiplayer: a Predicted Interact Ability With Motion Warping, a Server That Finds the Object From the Sent Move, and Notifies That Fire the Object on the Server Only

PSEUDO needed doors the player can push or kick open, plus a few generic switches: a valve you grab and turn, a button you press, a touch panel. All of them had to look right on a listen server and a client, with the hand or foot landing on the object instead of in the air next to it. If you are building the same thing, the short version is this: treat "use an object" as a predicted one-shot move, let the object describe the move, line the body up with Motion Warping, have the server find the object that matches the move the client sent, and change the object's state from an anim notify on the server only. In the final test run, all 10 cases (five objects, host and client) changed the object on both machines, with 0 server rejections.

<figure>
  <img src="/blog/pseudo-doors-c.jpg" alt="The character stepping through a door that has just been kicked open, the door panel seen edge-on to the right." loading="lazy">
  <figcaption>The kick just past contact: the door (right, seen edge-on) has already swung open and the character steps through, weapon on the back.</figcaption>
</figure>

The interaction key and its server check existed before this pass; how focus and range are checked is in [server-checked interaction and listen-server travel](./2026-11-19-pseudo-interact-portal-server-travel). The parkour moves this builds on are covered in the [Parkour series](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check).

## Using an object is a parkour move with a different source

The parkour moves (mantle, vault, ladder) already run as one client-predicted gameplay ability. The owning client scans the world, builds a move (a gameplay tag naming the clip, an end point, a facing), starts the montage at once and sends the move to the server as target data. The server re-scans, accepts or cancels, and the client rolls back on a cancel. Prediction, rollback, the warp targets for other players' copies and the montage task were all there.

A door push has the same shape. The only difference is where the move comes from: a vault comes from a wall scan, and a door push comes from the door. So the interact ability is a subclass of the traversal ability, and each usable object has a `BuildUseMove` function that returns the clip tag, the end point, the facing and the point the hand or foot should touch.

```mermaid
sequenceDiagram
  participant C as Owning client
  participant S as Server
  participant O as Object (door / valve / button)
  C->>C: F tap (door: on release) / F held 0.35 s (door: kick)
  C->>O: BuildUseMove(user, alt): tag, end point, facing, use point
  C->>C: start the interact ability (local predicted)
  C->>S: target data: tag + end point
  C->>C: face the object, warp target, play montage (walking)
  S->>S: find a usable within 5 m whose own move matches (40 cm) + interact rules
  S->>S: same start (or cancel -> client rolls back)
  Note over C,S: montage notify Event.Interact.Use (valve: .Turn first)
  S->>O: handle the use (door swings away from the user, valve flips, button toggles)
  O-->>C: active flag + change time replicate, the gate follows
```

The objects themselves are senders in the game's existing switch-and-receiver system. Each one has a replicated, saved "active" flag, and "fires a target" just means a receiver (a gate, a moving platform, a logic node) lists the object as one of its inputs. A Blueprint event is there for one-off reactions. None of the new objects needed to know what they open.

## The server never receives the object

The client does not send "I used this door". It sends only the move: tag and end point. The server overlaps usable objects within 5 m of the character, asks each one to build the move it would produce for this character from the server's own copy of the world, and accepts the first one whose move matches the sent one within 40 cm and passes the normal interaction rules (reach, the object's own state, no enemy nearby):

```cpp
for (const FOverlapResult& Overlap : Overlaps)
{
	const APseudoGimmickUsable* Usable = Cast<APseudoGimmickUsable>(Overlap.GetActor());
	...
	if (!Interaction->GetBlocker(Usable).IsEmpty())
	{
		Reason = TEXT("interact rules (reach, state or enemy near)");
		continue;
	}
	FPseudoTraversalMove ServerMove;
	if (Usable->MatchUseMove(Character, InOutMove, Tolerance, ServerMove))
	{
		InOutMove = ServerMove;   // the server plays its own move: its end point, its object, its pass-through panel
		return nullptr;
	}
}
```

Then the server plays its own version of the move. It is the same rule the parkour moves use: each machine finds its own target, and the server only checks that the two agree. A client can't name an object across the map, and a small difference in position between the two machines doesn't break anything.

## The object reacts at the notify

The door should open when the hand touches it, not when the input arrives and not on a timer. The project rule is that actions are timed by montages and anim notifies, so each clip has an anim notify that sends `Event.Interact.Use` to the owner's ability system component (the valve also sends `Event.Interact.Turn` earlier, when the hands start turning). The ability listens for the event, and only the server's copy passes it on to the object:

```cpp
APseudoGimmickUsable* Usable = Cast<APseudoGimmickUsable>(ActiveMove.Target.Get());
if (!HasAuthority(&CurrentActivationInfo) || !Usable || (ActiveMontage.IsValid() && Payload.OptionalObject && Payload.OptionalObject != ActiveMontage.Get()))
{
	return;
}
...
Usable->HandleUseEvent(Cast<APawn>(GetAvatarActorFromActorInfo()), ActiveMove.MoveTag, Payload.EventTag);
```

If a clip ends without its notify (cut short, for example), the server still uses the object and logs a warning, so a missed notify can't leave a door shut forever. In the test runs there were no such warnings.

## Swinging the door without a movement stream

The door, the valve wheel and the gates don't replicate their movement. The server stores when the state changed and how far open the door was at that moment, and every machine computes the angle from the replicated server time. The door always swings away from the side the user is standing on, and a kick uses a sharper curve than a push:

```cpp
// ApplyUse (server, Event.Interact.Use)
OpenSign = GetUserSide(User) > 0.f ? 1 : -1;     // panel along +Y from the hinge: +yaw swings it toward -X
bKicked = MoveTag == PseudoGameplayTags::Traversal_Interact_Door_Kick;
AlphaAtChange = GetAlphaAt(Now);
ChangeTime = Now;
SetGimmickActive(true);

// GetOpenAngle (every machine)
const float Shaped = bKicked && bActive ? 1.f - FMath::Square(1.f - Alpha) : FMath::SmoothStep(0.f, 1.f, Alpha);
return OpenSign * OpenAngle * Shaped;
```

A push swings over 1.2 s and a kick over 0.25 s. Doors stay open unless an auto-close delay is set on the actor.

## Push or kick on one key

F (L2 on a gamepad) is already the interact key, and right mouse is heavy attack when a weapon is drawn, so I didn't want a new binding for the kick. A tap pushes and a hold of 0.35 s kicks, the same tap-or-hold idea as the dash and sprint key. Because a tap has to wait to see whether it becomes a hold, the push fires on release. Only objects that have a second use wait like that; a valve or a button fires on press.

The valve is a fixed action: grab, one turn, release. A closed valve plays the opening clip and an open one plays the closing clip. It was the simplest version to predict. Which hand presses a button or turns the valve depends on which side of the object the player is on, or can be fixed per actor.

<figure>
  <img src="/blog/pseudo-doors-01.jpg" alt="The character crouched over a valve with both hands on the wheel, seen from the player camera." loading="lazy">
  <figcaption>Turning the valve with both hands. The wheel itself is hidden under the body from this camera angle.</figcaption>
</figure>

## Lining the hand up with Motion Warping

All the clips come from a free animation library, retargeted to the game's skeleton. Each montage has one [Motion Warping](https://dev.epicgames.com/documentation/unreal-engine/motion-warping-in-unreal-engine) window that slides the character so the hand or foot reaches the object's use point at the contact frame. The warp ignores height: the clips stand on the floor and the hand meets the object horizontally, so the clip's own hand height is used. The body keeps walking during the clips instead of switching to the flying mode the climbing moves use.

The door push clip had the walk through the doorway in the pelvis track with the root standing still. I moved that 82 cm into root motion so the capsule actually walks through.

### The in-place clips' hands were not where the clip said

For the doors I set the warp point from the clip: the position of the fingers or the ball of the foot at contact. That worked to within a few centimetres. For the buttons and the touch panel the same method missed by 22-34 cm. In game, the anim blueprint changes the pose on top of the clip, and the hands of these in-place clips ended up 10-20 cm away from where the raw clip put them.

The fix was to measure the pose in the running game instead of reading it from the asset: play each clip in game, record where the hand really is at the contact frame, and use that as the warp point. One more effect showed up. The hand's sideways position depended on which side the body slid in from during the warp (for the touch panel, +1.7 cm from the right and −21.0 cm from the left), so I set those points to the mean of both sides.

## What the final run measured

Each object was used once by the host and once by the client in a listen-server session, with the parkour regression set after it.

| Case | Object and gate on server and client | Closest contact to the use point (cm) | Server vs client end (cm) |
|---|---|---|---|
| door push | open 100.0 deg, not kicked | 2.2-3.0 | 0.0 |
| door kick | open 100.0 deg, kicked | 0.8-1.0 | 0.0 / 1.4 |
| valve | opened by the host, closed by the client | 0.6-0.7 | 0.0 |
| button | on, then off | 1.9 (left press), 4.8-5.2 (right push) | 0.0 |
| touch panel | on, then off | 7.7-8.0, but 23.4 in the client's view of the host | 0.0 |

There were 0 rejections and 0 missing notifies, and every parkour check from the earlier parts still passed. The one weak number is the client's view of the host touching the panel. That copy is a simulated proxy, and the 23 cm looks like the same side-dependent offset, probably the locomotion's lean reacting to the warp's sideways slide.

## Building the same thing in your project

- If you already have a predicted traversal ability, make "use object" a subclass of it. The object builds the move; the ability, prediction and rollback stay the same.
- Send the move, not the object. On the server, rebuild the move from each nearby candidate and accept the one that matches within a tolerance.
- Change the object's state from an anim notify, on the server only, and add a fallback for a clip that ends without the notify.
- Animate doors and wheels from a replicated change time and the server clock instead of replicating their transforms.
- Measure warp points in game, not from the asset, whenever an anim blueprint layers anything on top of the clip. Check both approach sides.

## Still open

- There is no hand IK. A button placed at a different height from the clip's hand height gets touched in the air.
- The 23 cm offset on remote views of the touch panel. Either switch off the locomotion lean while an interaction montage plays, or add IK onto the use point.
- Doors have no frame, lock or key, can't be closed by the player, and don't push a pawn standing in the swing; auto close shuts through anyone in the way.
- The valve is a fixed turn, not "turn while held", and the wheel turns 90 degrees per use while the hands turn it about 50.
