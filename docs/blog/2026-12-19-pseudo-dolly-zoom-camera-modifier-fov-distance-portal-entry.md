---
title: "A Dolly Zoom in UE5 With a Camera Modifier: Widen the FOV and Move the Camera So D × tan(FOV/2) Stays Constant, Played Only on the Local Player's Screen"
description: "How I added a dolly zoom (the Vertigo effect) to a portal entry in a UE5 listen-server game: a UCameraModifier that each frame widens the field of view and moves the camera along the view so the player keeps the same size on screen while the background stretches. Measured D × tan(FOV/2) stayed within about 1 % through the ramp. Also how the portal flow gives it time before the fade, and how it follows a camera-shake setting."
date: 2026-12-19
publishAt: 2026-12-19
workedOn: 2026-11-13
track: "Portal dolly zoom"
category: "Build Logs"
sidebar: "Portal Dolly Zoom"
image: /blog/pseudo-dolly-zoom-c.jpg
outline: deep
tags: [UE5, Camera, Multiplayer, C++]
---

# A Dolly Zoom in UE5 With a Camera Modifier: Widen the FOV and Move the Camera So D × tan(FOV/2) Stays Constant, Played Only on the Local Player's Screen

A dolly zoom keeps the subject the same size on screen while the field of view changes, so the background seems to fall away or rush in. The whole trick is one line of trigonometry: if the camera is at distance D from the subject with field of view F, the subject's width on screen depends on D × tan(F/2). Change F, then move the camera to the distance that keeps that product constant. In Unreal this fits in a camera modifier that runs after the normal camera update. This post shows how I added one to the moment a player steps into a portal in PSEUDO, and how I checked that the player really stayed the same size.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-dolly-zoom-c.jpg" alt="The FOV widens while the camera moves in, so the player keeps the same size and the background stretches." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-dolly-zoom-c-dark.jpg" alt="The FOV widens while the camera moves in, so the player keeps the same size and the background stretches." loading="lazy">
</figure>

## Where it plays

The portal is a one-way ring on the opening map of PSEUDO, my third-person action RPG. Stepping in teleports you, with a fade to black and back ([how the teleport and fade work](./2026-12-08-pseudo-one-way-portal-teleport-camera-fade)). The ring also shows a live view of the destination in its centre ([the destination preview build log](./2026-12-17-pseudo-portal-destination-preview-scene-capture-on-demand)). The entry itself was just the fade, and I wanted the moment of stepping through to feel like being pulled somewhere. A dolly zoom is a good fit: the player stays put on screen while the world around them warps.

The same pass also made the destination preview disc follow the portal's **Core Scale** setting, the size of the ring's dark centre. The disc is a plain mesh, so its component scale is simply set to 1.25 × Core Scale, and a Core Scale of 0 hides it.

## The math in the camera modifier

The effect is a new camera modifier class. A camera modifier gets the finished camera view each frame and can change its location, rotation and FOV before it's used. Mine runs on real time. Each frame it:

1. Measures D, the distance from the camera to the view target along the view direction.
2. Eases the FOV from the start value F toward F + Delta: F' = F + Delta × ease.
3. Moves the camera along the view direction to the new distance D' = D × tan(F/2) / tan(F'/2).

Step 3 is what holds the player's size. A wider FOV makes everything smaller on screen, so the camera moves closer by exactly the amount that cancels it for something at distance D. Anything farther than the player shrinks more than the camera's move can make up for, so the background appears to recede. A negative Delta does the opposite: the view narrows, the camera backs off, and the background rushes in.

When the modifier reaches its end time it snaps back. That's fine here because the end falls inside the black hold of the fade, so nobody sees the snap.

The first Game build failed on warning C4458: I had named a local variable `Alpha`, which hid the `Alpha` member that `UCameraModifier` already has. Renaming it `RampAlpha` fixed it. If you write your own modifier, avoid that name.

## Giving it time before the fade

Originally the portal went from "accepted" straight into a 0.4 s fade out. A dolly zoom needs to be visible for a moment, so the portal flow got a new phase:

1. Accept: move input is turned off for the traveller, and a multicast tells every machine the travel started.
2. Dolly lead: 0.35 s with the dolly zoom running and the screen still clear.
3. Fade out: 0.4 s, the dolly keeps going.
4. Teleport, then a 0.2 s black hold. The dolly ends halfway through it.
5. Fade in, and move input comes back.
6. The portal closes.

Entry to black is now 0.75 s instead of 0.4 s. Turning move input off from entry to the fade in also stops the player from walking back out through the ring while the shot plays.

### Only on the traveller's screen

The multicast carries the pawn that's travelling. Each machine checks whether that pawn is locally controlled there, and only that machine starts the modifier. Other players see the traveller step in and vanish, with their own camera untouched.

## Checking that the player keeps its size

The test was the entry on the host's pawn, with the FOV and the distance logged every frame. The FOV went from 65 to 94.9 degrees before the black and snapped back to 65 during the black hold. The product D × tan(FOV/2) stayed between 331.3 and 331.5 through the ramp, within about 1 %:

| t (s) | FOV | D (cm) | D × tan(FOV/2) |
|---|---|---|---|
| 0.67 | 76.9 | 417.7 | 331.5 |
| 1.00 | 88.4 | 341.0 | 331.3 |
| 1.42 | 94.9 | 304.2 | 331.3 |
| 1.50 | 65.0 | (black hold) | |

Teleport, close and destroy all still worked, and move input came back at the fade in (t = 1.92 s). The opening map is single player, so I only ran it with one player on a listen server. A client entry triggered from editor Python never got the multicast, because RPCs called from inside an editor Python call run locally ([the editor Python post](./2026-11-23-pseudo-editor-python-rpcs-run-locally) explains why); I didn't follow that up for a single-player map.

## It follows the camera shake setting

A big FOV swing is the kind of thing some players want to turn off, together with camera shake. The FOV delta is multiplied by the game's Camera Shake setting (0 to 1) when the dolly starts, so at 0 there's no dolly zoom at all and the rest of the entry is the same. With the option at 0, the FOV stayed flat at 65 for all 241 logged samples. One leftover from that: the portal's "accepted" log line prints the actor's delta, before the setting scales it.

## Doing this in your own project

- **Use a camera modifier** so the effect sits on top of whatever your camera already does (spring arm, camera modes, lag) without changing it.
- **Hold D × tan(F/2)** for the subject's distance D. Measure D along the view direction each frame, because the player and the arm can move during the effect.
- **Log it.** Print the FOV, D and the product per frame; if the product drifts, the subject is visibly changing size.
- **Play it only where the pawn is locally controlled**, and end it where nobody can see the snap back (a fade, a cut).
- **Tie it to your motion-comfort setting.** Scaling the FOV delta by the camera-shake option is one multiply.
- Positive delta: background falls away. Negative: background rushes in. On my portal it's +30 degrees before the setting is applied.
