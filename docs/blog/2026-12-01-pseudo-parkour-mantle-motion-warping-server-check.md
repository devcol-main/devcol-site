---
title: "Parkour, Part 1: A Predicted Mantle in UE5 Multiplayer With Motion Warping, a Server Re-Check, Grab Assist and Two Warp Windows to Put the Hands on the Ledge"
description: "How I built a mantle (1 m and 2 m ledges) for a UE5 listen-server game: a ledge check on Jump, grab assist with a 40 cm margin and a 30 cm steer, a GAS ability the client predicts and the server re-checks with its own trace, Motion Warping to the end point, DisableFootIK curves, and a second warp window that puts the hands on the edge."
date: 2026-12-01
publishAt: 2026-12-01
workedOn: 2026-11-05
track: "Traversal"
category: "Parkour"
sidebar: "Part 1: Mantle"
image: /blog/pseudo-mantle-warp-c.jpg
outline: deep
tags: [UE5, Parkour, Motion Warping, GAS, Multiplayer, Animation]
---

# Parkour, Part 1: A Predicted Mantle in UE5 Multiplayer With Motion Warping, a Server Re-Check, Grab Assist and Two Warp Windows to Put the Hands on the Ledge

This is the first part of PSEUDO's parkour: climbing onto a ledge, from about 50 cm up to about 2 m. It has to work in multiplayer, so the client predicts the move and the server repeats the check with its own trace. If you are building a mantle in UE5, the useful parts are how the move is validated and rolled back, and one animation detail. A single Motion Warping window to the end point gets the body to the right place but leaves the hands in the air. Splitting the warp into two windows, one to the ledge edge at the frame the hand touches and one from there to the end, put both hands within 5 cm of the edge on every height I tested.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-mantle-warp-c.jpg" alt="One warp window reached the end point with the hands in the air; a second window to the ledge edge fixed it." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-mantle-warp-c-dark.jpg" alt="One warp window reached the end point with the hands in the air; a second window to the ledge edge fixed it." loading="lazy">
</figure>

The jump heights and ledge limits the level design works from are on the [Level Metrics wiki page](/wiki/pseudo/systems/level-metrics).

## What the player does

- On the ground, pressing Jump with a ledge about 50 to 130 cm ahead mantles right away (the low mantle).
- In the air, moving forward with a ledge in reach up to about 2 m mantles on its own (the high mantle).
- Otherwise Jump does what it always did.
- Mantling is blocked during an attack, a dash and a hit reaction.
- A mantle cancels ranged fire; a melee attack blocks the mantle. The weapon stays out during it.

## The pieces

A traversal component on the character runs the ledge check. When the character presses Jump, the input handler asks it first; only if it finds nothing does the normal jump run. In the air, the component checks for a catch while the player moves forward.

The move itself is a GAS ability. A base traversal ability handles prediction, the server check, the montage and the end; the mantle ability adds its tags and its own validation. The montage plays with notifies, not timers, and its end point comes from [Motion Warping](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine). The montages carry `DisableFootIK` curves so foot IK does not fight the move.

```mermaid
flowchart LR
  J[Jump press / airborne forward] --> C[Traversal component<br/>ledge check + grab assist]
  C -->|ledge found| A[Mantle ability, client predicts]
  A --> S[Server: own trace + tolerance]
  S -->|accepted| W[Motion Warping: ledge edge, then end point<br/>replicated end point for other machines]
  S -->|rejected| R[Roll back on the client]
  C -->|no ledge| P[Plain jump]
```

## Grab assist: 40 cm up, 30 cm sideways

A player jumping at a ledge that is just out of reach feels cheated. Grab assist adds a check margin of about 40 cm above what the jump actually reaches, and can steer the character at most about 30 cm toward the ledge.

To prove the margin was what made the difference, I ran the same 230 cm jump with the margin set to 0. Without it, the character did not grab, on host or client. With it, 230 grabbed and 250 did not. Measured reach with the assist: a single jump grabs 240 cm and misses 245; a double jump grabs 360 and misses 370. The steer limit was exact: gaps of 25, 28 and 30 cm grabbed; 33, 36 and 45 did not.

## The client predicts, the server checks with its own trace

The owning client starts the mantle at once, so it feels instant. It sends the end point to the server. The server runs its own ledge trace, compares, and accepts within a tolerance. If the end point differs, it rejects the move and the client rolls back.

To test the rejection path on purpose, I added a cheat that makes the client send an end point 200 cm off. The server logged the rejection, the client cancelled, and the character ended where it started, with 0.0 cm between server and client. It had been in the air for 0.02 s (low mantle) and 0.03 s (high mantle); the largest single-frame step was 0.9 and 11.8 cm. With 100 ms of emulated lag in both directions, the client predicted for 0.26 s before the rejection arrived, its largest step was 8.1 cm, and it still ended back at the start.

Accepted mantles end 2.2 cm above the ledge on every height and on both machines (that is the capsule's floor offset), with 0.0 cm between server and client. The owning client's largest frame step was 10.7 to 13.0 cm with no lag, and about 12 cm with 100 ms lag, so no correction snap.

One number looked wrong at first. On the client, the copy of the host's character stepped 21 to 26 cm once at the start of a mantle. The same step happened in a plain jump with no mantle (24.3 cm), so it is how a simulated proxy shows a jump starting, not a correction from the mantle.

Other machines need nothing extra to show the move. The end point and the facing are replicated, and both warp targets are computed from those two values.

## Two warp windows put the hands on the ledge

The first version had one warp window per montage: from the start of the move to the end point. The body landed in the right place, but the hands did not meet the wall: at the frame where a hand should touch the ledge, it was in front of the edge or above it, by up to 50 cm on the lowest ledge.

The fix was a second target. From the end point and the facing I compute a ledge point: the end point moved back toward the wall by the capsule radius plus an inset, at the floor height of the top. Each montage now has two skew-warp windows:

1. From the start to the contact frame, warped to the ledge point, with a static warp point at the ledge edge in the clip.
2. From the contact frame to where the root stops, warped to the end point.

Finding the contact frame and the edge in the clip was a small analysis script. It samples the root and both hand bones in clip space with root motion included, so a planted hand stands still. The frame where the hand is slowest is the contact. The ledge edge in the clip is taken 5 cm in front of the planted wrist, at the height where the root ends.

Results at the contact frame, measured on the client's copy of the character. The wall face is at x = 0 and the top is at the lane height; dx is how far behind the edge (over the top) the hand is, dz how far above the top. The low clip plants only the right hand; the high clip plants both.

| Clip, ledge | One window | Two windows |
|---|---|---|
| Low, 50 cm | right dx -16.4, dz +49.8 | right dx +5.1, dz +14.8 |
| Low, 100 cm | right dx -3.4, dz +16.9 | right dx +5.0, dz +3.4 |
| Low, 130 cm | right dx +0.2, dz -3.2 | right dx +5.0, dz +3.5 |
| High, 150 cm | left -8.7 / +5.3, right -7.2 / +0.8 | left +3.5 / +2.6, right +5.0 / -1.9 |
| High, 230 cm | left -8.7 / -18.1, right -7.1 / -22.7 | left +3.5 / +2.6, right +5.0 / -1.9 |

With two windows the high clip's hands land in the same place at every height, including the reach runs at 240 to 360 cm. Since the numbers were within 5 cm, I did not add hand IK. At 50 cm the right hand still stays 15 cm above the top, because the floor stops the root from going lower.

<figure>
  <img src="/blog/pseudo-mantle-warp-01.jpg" alt="The 1 m ledge with one warp window, at the contact frame: the right hand is still short of the top." loading="lazy">
  <figcaption>The 1 m ledge with one warp window, at the contact frame: the right hand is still short of the top.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-mantle-warp-02.jpg" alt="The same frame with two warp windows: the right hand is planted on the ledge." loading="lazy">
  <figcaption>The same frame with two warp windows: the right hand is planted on the ledge.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-mantle-warp-03.jpg" alt="The 2 m ledge with one warp window, at the contact frame: both hands are off the edge." loading="lazy">
  <figcaption>The 2 m ledge with one warp window, at the contact frame: both hands are off the edge.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-mantle-warp-04.jpg" alt="The 2 m ledge with two warp windows: both hands are on the top at the contact frame." loading="lazy">
  <figcaption>The 2 m ledge with two warp windows: both hands are on the top at the contact frame.</figcaption>
</figure>

## Foot IK and the rest of the checks

The `DisableFootIK` curve read 3.00 during every mantle, the feet ended 0.0 to -0.3 cm from the floor, and the largest pelvis-to-foot distance was 107.1 cm in every case, so the legs never stretched. What is not fixed: mid-move, the low clip's foot passes through the top of higher ledges (36 to 39 cm under the top at 130 cm). That is a look problem with the placeholder clip.

Nothing else changed by accident. Open floor, a 40 cm step, a thin wall and a low roof all produced no mantle. The plain jump apex was +127.5 cm and the double jump +255.0 cm, as before, and a dash covered 467 cm. Each blocked state (attack, dash, hit reaction) was checked by reading its tag at the Jump press, and none mantled. Testing used a greybox gym map with lanes at 40, 50, 100, 130, 150, 200, 230, 250 and 300 cm, plus the thin wall and the low roof.

Still open: both clips are placeholders taken from a sample traversal set and retargeted. The low one swings its left hand over the ledge instead of planting it.

## If you are building a mantle

- Let the client start the move, send its end point, and have the server run its own trace with a tolerance. Add a cheat that sends a bad end point so you can test the rollback, including under lag.
- Replicate only the end point and the facing, and compute every warp target from them, so other machines need no extra data.
- Use one warp window per contact, not one per montage. Find the contact frame by looking for the slowest hand in clip space with root motion included, and warp the first part of the move to the ledge edge.
- Test grab assist with the margin set to 0 as a control, so you know the margin is what grabs.
- Put `DisableFootIK` curves in the montage, and measure the pelvis-to-foot distance to be sure IK is not stretching the legs.
- Check that a plain jump, a step, a thin wall and a low roof still do nothing.

Next: [Part 2, the ladder](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail), [Part 3, the slope slide](./2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc) and [Part 4, the vault over thin walls](./2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback).
