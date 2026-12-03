---
title: "Parkour, Part 2: A Predicted Ladder in UE5 Multiplayer With a MOVE_Custom Rail Mode, Exits Sent as Target Data, a Simulated-Proxy Fix in PhysCustom and Walk-In Grabs"
description: "How I built ladder climbing for a UE5 listen-server game: a custom movement mode (PhysRail) so climbing is ordinary predicted client moves with no RPC per frame, entries and exits sent once as GAS target data, a simulated proxy that fell through the ladder because MoveSmooth calls PhysCustom, hand IK on the rungs, and grabbing a ladder by walking into it."
date: 2026-12-02
publishAt: 2026-12-02
workedOn: 2026-11-07
track: "Traversal"
category: "Parkour"
sidebar: "Part 2: Ladder"
image: /blog/pseudo-ladder-rail-c.jpg
outline: deep
tags: [UE5, Parkour, Character Movement, GAS, Multiplayer, Animation]
---

# Parkour, Part 2: A Predicted Ladder in UE5 Multiplayer With a MOVE_Custom Rail Mode, Exits Sent as Target Data, a Simulated-Proxy Fix in PhysCustom and Walk-In Grabs

This part of PSEUDO's parkour is the ladder: get on at the bottom or the top, climb, slide down fast, jump off sideways, and get off at either end. It has to run on a listen server with the client predicting its own moves. The short answer for anyone building the same thing in Unreal Engine 5: put the climbing itself in a custom movement mode on the Character Movement Component, so every frame on the ladder is a normal predicted client move with no RPC, and only send a message at the two moments where both machines have to agree, getting on and getting off. The rest of this post covers how that split works, one bug that only the other player could see (the climber's copy sinking through the ladder), and the changes that made ladders grab when you walk into them.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-ladder-rail-c.jpg" alt="Climbing runs as predicted moves in a custom mode; only getting on and off is sent once." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-ladder-rail-c-dark.jpg" alt="Climbing runs as predicted moves in a custom mode; only getting on and off is sent once." loading="lazy">
</figure>

[Part 1](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check) built the base this sits on: a traversal component that scans the level, and a GAS traversal ability that the client predicts and the server re-checks with its own trace.

## What the ladder has to do

- Get on from the bottom with Jump, by falling past it while moving toward it, or from the top (a short turn, then a clip that lowers the character onto the ladder).
- Pushing toward the wall climbs up and pushing away climbs down, whatever way the camera faces.
- Hold the dodge key (also sprint, which already means "go fast") to slide down.
- Jump off in the stick direction; into the wall or with no input, away from the wall.
- A hit reaction or death knocks the player off. The weapon is put away while climbing.

## Why the climb is a movement mode and not an ability tick

The first decision was where the per-frame movement lives. One option is to put the character in flying mode and shape its input. The other is a custom mode, `MOVE_Custom` with my own `PhysRail` function on the movement component. I picked the custom mode.

With a custom mode, being on the ladder is just a run of client moves. The client runs `PhysRail`, saves the move, sends it with the normal `ServerMove`, the server replays the same move and compares positions. Prediction, replay and correction all come from the engine's movement code. Nothing is sent per frame on top of that. The one thing that has to be added is the input that changes the physics: the "slide fast" flag goes into the saved move, so a replayed move slides at the same speed it did on the client. Without it, the server would replay the slide at climbing speed and correct the client every frame.

The held state is not a "ladder" either. It is a rail: a line in the world, a yaw to face, which input direction means up, and the climb and slide speeds. A ledge you hang from and a pole you climb are the same thing with other numbers, so the next parkour moves reuse it.

The rail is never sent over the network. Each machine builds it from the ladder actor in its own level. Ladders are placed in the map, so every machine has them, and the server never takes the line from the client.

## The two moments that need a message

Getting on and getting off are different. If each machine decided on its own when the climber reached the top, they would disagree by a move or two, and for one of those moves the server would be in walking mode while the client is still on the rail. A movement mode mismatch is a correction, and here a visible one.

So the owning client decides, and tells the server once. Getting on is the activation of the ladder ability, with the ladder it found as target data, the same as the mantle in Part 1. The server re-scans the level with its own trace and refuses an entry beside the ladder. Every exit (top, foot, jump off) goes as one more target data message on the same activation. Both machines then switch state at one agreed point.

Two smaller rules keep that safe:

- Exits depend only on the level. Another player standing in the way never refuses one, because then one machine could exit while the other did not.
- For the jump off, the server takes the direction from the client but computes the speed itself. The direction is the player's free choice; the speed is the part worth protecting.

A test cheat that sends a wrong top exit point was rejected by the server every time; normal runs had zero rejections.

## The climber's copy that fell through the ladder

The first test runs looked fine from the climber's own screen. On the other player's screen the climber sank up to 103 cm below where it really was, then snapped back up. The copy on that machine was in `MOVE_FALLING`.

The cause was in the engine's simulated proxy path. A simulated proxy (the other machine's copy of a character it does not control) moves between network updates with `UCharacterMovementComponent::MoveSmooth`, and `MoveSmooth` calls `PhysCustom` for any custom mode. So `PhysRail` ran on the proxy too. A proxy has no rail, because the rail is built when the ability starts, and the ability only runs on the owner and the server. `PhysRail`'s "no rail" branch did what it should on the owner and dropped the character into falling.

The fix is a branch at the top of `PhysRail`: on a simulated proxy, carry on with the replicated velocity and return. The owner never had the problem because it always has its rail. After the fix the sink did not come back in any run.

If you add a custom movement mode, check this first. Anything in your `PhysCustom` that depends on state only the owner and server have will also run on proxies.

## Hands on the rungs, and the top of the ladder

The clips are placeholders from a free animation pack, and they do not know where the rungs are. Two problems showed up.

**Hands at the top.** The climb clip's hands reach about 182 cm above the feet. With the rail ending 100 cm below the ledge, the last pull-up grabbed at the air above the ladder. I moved the end of the rail down so the feet stop 180 cm below the ledge. The visible ladder and the final standing point did not change. Extending the ladder rails above the ledge would have solved it too, but I thought that would look odd.

The top exit got its own montage built from the high mantle clip. Played as it was, the high mantle would have lifted the body 180 cm in 0.17 s. Slowing the bend put the head into the wall, so the exit now goes 0.25 s straight up the rail, 0.3 s toward the edge in a nearly upright pose, and then plays the bend at its own speed. Both hands hold the edge by IK during that, using a `HandLedge` curve on the mantle clip, so the air mantle got the same fix.

The top entry is the same clip played backward after a 0.3 s turn. At its end the owning client sends the "hold" as a follow-up, using the same agreed-point rule as the exits.

**Hands on the rungs while climbing.** I added two Two Bone IK nodes for the hands at the end of the anim graph, switched off during mantle clips and the slide. Curves `HandGripL` and `HandGripR` on the climb clip, generated from the measured hand speed, say when each hand is gripping. At the start of a grip the anim instance picks the nearest rung and holds it until the grip ends.

This is look only. Each machine works it out from the ladder in its own level and nothing is sent. A proxy has no rail data, so it finds the nearest rung from the ladder actor directly. The server does not judge hands, so there is nothing to agree on.

The measured result was mixed. Hands at the top end within 6.4 cm above the ladder top, under the 15 cm I wanted. During grips the hand-to-rung distance was 0 most of the time, with a worst case of 7.7 cm against a 5 cm target, which looks like the moment one grip hands over to the next, but I did not prove that frame by frame. The planted hand slid up to 25.7 cm at the start of a slide and 5 to 11 cm elsewhere.

**The camera.** On the top exit the camera collapsed onto the character in one frame. The spring arm's probe at the start of the arm overlapped the ledge the capsule was passing through, and a probe that starts inside geometry reports 0 whatever way the arm points. My spring arm now keeps its length while its start is inside something. That only happens while the capsule passes through a ledge.

## Grabbing a ladder by walking into it

After the first version, ladders grabbed far too rarely, and only on a Jump press. I made walking into a ladder grab it, from the bottom and from the top, and widened every reach.

| Setting | Before | After |
|---|---|---|
| Ground grab distance | 60 cm | 100 cm |
| Air grab distance | 40 cm | 70 cm |
| Grab half width (ladder is 60 cm wide) | 50 cm | 70 cm |
| Top entry distance (press) | 150 cm | 180 cm |
| Top entry distance (walking) | none | 60 cm from the edge |

The walk-in check runs from the move input handler every frame the stick is pushed, on the local player only. It runs the same scan the Jump press uses, in the stick direction, and starts the move through the same `TryStartMove` path. Prediction and the server's entry check did not change at all. The server re-scans with no direction, so the "walking toward it" test lives only on the client. A cheating client could send an entry it was not walking toward, but the server still refuses anything that is not a real ladder within reach.

```mermaid
flowchart LR
  I[Move input, every frame, local] --> W{On ground, stick pushed, not held off?}
  W -- no --> X[walk on]
  W -- yes --> F[Same scan as the Jump press, toward the stick]
  F -- no ladder / top edge farther than 60 cm --> X
  F -- ladder --> T[Start the move: predict, send target data]
  T --> S[Server re-scans, same check as the press]
```

Three details mattered more than the numbers:

- **Walking at the top needs a shorter distance than pressing.** The press reaches 180 cm back from the edge. Walking with that reach would turn the character around 1.3 m before the edge, so walking only grabs within 60 cm.
- **Getting off must not put you straight back on.** After sliding down with W still held, the player is standing at the foot pushing toward the ladder. A plain 0.4 s delay was not enough, because the stick is still held when it runs out. Walk-in now waits for the delay and also for the stick to be let go for 0.15 s or to stop pointing at a ladder. Every way off the ladder sets this.
- **Pressed against the wall in front of a ladder, the press did nothing.** The capsule center stands 12 cm behind the ladder's line, and the scan refused anything behind the line as "too far". The server never saw it because the client refused first. Up to the stand-off plus 5 cm behind the line now counts.

A side effect: at a ladder top, you can no longer walk off the edge within 70 cm of the ladder's center. Walking toward the edge there climbs down instead. You can still jump or step off beside it.

## What the tests showed

All tests ran as a listen server with one client, with scripted input, and each case was run on both machines.

- Every entry and exit, the slide and the air grab: 10 of 10 each on host and client, except one air grab case at 9 of 10 and later 8 of 10, where the other machine's view of the climber moved a few centimeters more in one frame than the script's 45 cm limit. Nobody fell. Rerun five times, it passed.
- The slide moves at 700 cm/s against 180 cm/s climbing.
- Jump offs left, right and back left at about 480 cm/s sideways and about 325 cm/s up, the same on both machines.
- Walk-ins from 10 varied distances and angles: 10 of 10 per machine, from the bottom and the top, run twice. Walking along the wall, walking into the wall beside the ladder and a shallow 70 degree walk: 0 grabs.
- With 100 ms of emulated lag, all 26 walk-in cases passed on both machines.
- The mantle tests from Part 1 still passed.

Not tested: two players on one ladder, the camera pointing into the wall on the way down, and a ladder in a side-scrolling section, where walk-in is off. A jump off with no input still flies backward facing the wall, and the clips are still placeholders.

## If you are building a ladder in UE5 multiplayer

1. Put the per-frame climb in a custom movement mode, so the engine predicts and corrects it. Add any input that changes the physics (a fast slide, a sprint) to your saved move, or the server will replay it differently.
2. Store the held state as a line plus speeds, rebuilt on every machine from the level. Never take the line from the client.
3. Send exactly two kinds of message: the entry (as the ability activation) and the exit (as a follow-up on the same activation), decided by the owning client. Let the server check both against its own scan.
4. In `PhysCustom`, handle the simulated proxy before anything that needs owner-only state. `MoveSmooth` will call it.
5. Keep hand IK local to each machine. It is cosmetic and the server has no reason to agree on it.
6. If you add walk-in grabs, run them through the same start path as the button. After getting off, block a regrab until the delay has passed and the stick has been released.

Next: [Part 3, the slope slide](./2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc), which uses the same custom-mode idea with no ability at all.
