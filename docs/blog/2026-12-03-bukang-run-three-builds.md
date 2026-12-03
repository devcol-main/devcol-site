---
title: "Bukang Run in Three Builds: Oxygen-Free Diving, a Faster Ramp and a See-Through Unity Water Plane"
description: "What changed between the first, second and third web builds of Bukang Run, a Unity 6 three-lane swimming runner: speed going from 11 to 46 m/s, a dive meter that was removed and replaced by underwater obstacles, an opaque water plane that became see-through, a broken inverted-hull outline, and cache-safe build file names."
date: 2026-12-03
workedOn: 2026-12-03
track: "Bukang Run, three builds"
category: "Bukang Run"
sidebar: "Three Builds in Three Weeks"
outline: deep
tags: [Unity, Game Design, WebGL, Shaders]
image: /projects/bukang-run-sections.jpg
---

# Bukang Run in Three Builds: Oxygen-Free Diving, a Faster Ramp and a See-Through Unity Water Plane

[Bukang Run](/projects/bukang-run) is a three-lane runner where a shark swims out of a Busan harbor canal toward the open sea. It's based on a real shark that spent 34 days in the canal of Bukhang Waterfront Park in 2026. The first web build went up on November 13, a second on November 21 and a third on December 3. Each one changed how the game plays, not only how it looks, and this post goes through the numbers before and after.

You can [play it in the browser](/arcade/bukang-run).

![Three sections of the route: the barrier net zone, Busan Port and the open sea](/projects/bukang-run-sections.jpg)
*The barrier net zone, Busan Port and the open sea in the current build.*

## Speed: 11 m/s, then 36, then 46

The first build started at 11 m/s and added 0.55 m/s every 100 m, up to 28 m/s. At that pace the opening canal took a long time to get through, and a run spent most of its life in the easy part. The second build steepened the ramp, and the third raised the starting speed as well.

| Build | Start | Ramp | Cap |
|---|---|---|---|
| Nov 13 | 11 m/s | +0.55 m/s per 100 m | 28 m/s |
| Nov 21 | 11 m/s | +0.95 m/s per 100 m | 36 m/s, reached at about 2.6 km |
| Dec 3 | 17 m/s (61 km/h) | +1.8 m/s per 100 m | 46 m/s (166 km/h), reached at about 1.6 km |

<WikiChart type="line" title="Speed by distance in each build" :series="[{ name: 'Nov 13', points: [[0, 11], [3091, 28], [3500, 28]] }, { name: 'Nov 21', points: [[0, 11], [2632, 36], [3500, 36]] }, { name: 'Dec 3', points: [[0, 17], [1611, 46], [3500, 46]] }]" x-label="Distance (m)" unit=" m/s" :decimals="1" :y-max="50" caption="From the start speed, ramp and cap in the table above. The ramp is drawn as a straight line." />

The section lengths were cut down at the same time. The canal went from 500 m to 400 m, the barrier net zone now starts at 400 m instead of 500 m and Busan Port at 1,000 m instead of 1,200 m, and the open sea begins at 2,000 m instead of 2,500 m. The current speed is shown under the score now, because "it got faster" is easier to feel when you can read the number.

## Diving: from an oxygen meter to obstacles that wait underneath

In the first build diving was a hold. You held Down, the shark went under, and it used up oxygen. That limit was there for one reason: without it, a player could stay under for the whole run and skip every net and buoy.

The third build removes the hold and the meter. A swipe down takes the shark under, and she stays there until you swipe up or press Up. The rule that stops you from living underwater is now in the level instead of in a meter:

- **Lost traps** sit underwater from 150 m, with a red flag floating above them so you can see them coming.
- **Jellyfish** drift under the surface in Busan Port.
- Low **nets** and **buoys** now hang all the way to the seabed, so diving no longer gets you past them. Nets are jumped, buoys are jumped or avoided.
- A **rescue boat's** hull reaches too deep to dive under.

So the choice to dive is about the next obstacle, and staying down has a cost you can see. In practice that's easier to read than a meter in the corner of the screen. Mackerel (Busan's city fish) replaced ice cream as the pickup, and it can only be caught at the surface, which is one more reason to come back up.

The water pump became a **water cannon** that pushes you into the next lane on a hit, and from the barrier net zone on a second obstacle often follows the first about three quarters of a second later, always one you can get around by changing lanes.

## Water: opaque, then see-through

The first build hid the shark's legs with an opaque water plane at waist height. Only her upper body showed, and the arm swing of the walk cycle read as a doggy paddle. It worked for swimming at the surface, but a dive was just the shark disappearing.

Once there were things to avoid underwater, the player had to see them. The water is now semi-transparent over a dark seabed: you can see the shark when she dives, and you can see the traps, jellyfish, chains and boat hulls before you reach them.

## The outline that went through the face

The second build moved to toon shading: three flat lighting bands, a thin rim light, and an outline pass that pushes the mesh out along its normals. The first build had added that outline pass to the shark too, as an extra material slot covering the whole mesh.

The shark model already had its own outline: a slightly larger shell with its normals facing inward, the classic inverted-hull outline from Blender. The outline pass pushed that shell along its normals as well, and since they faced inward, it moved the shell *into* the body. It showed up as black smudges on the face and back. The fix was to skip the pass for the shark and paint the existing shell in the outline color.

## Obstacles made in code

The obstacles started as plain cubes and cylinders. In the third build they're generated meshes with a toy-like look: lathed shapes for buoys, jellyfish and mackerel, rounded boxes bent into hulls, and tubes along a path for ropes, chains, tentacles and the cannon's water arc. Their textures are drawn in code too, including a net with real holes and sign lettering rendered from the game's own font. Since the whole scene is already generated by one editor script, this fit the existing pipeline: nothing is placed by hand.

## Smaller changes that mattered

- **News UI in two languages.** The second build turned the title, section banners and game over screen into a news broadcast, switchable between English and Korean.
- **Options and an obstacle guide.** Music, effects and water volumes, a switch that tones down the camera flash effect, the language, and a guide with a picture and the real story behind each obstacle.
- **Synthesized music.** A 128 BPM loop generated at startup, like every sound effect in the game.
- **Content-hashed build files.** Unity's default WebGL output reuses the same file names on every build. After a deploy, a browser could load a cached old framework file next to a new wasm file, and the game fails to start. The build files now have hashed names, so a new build never mixes with an old one.

The web build is about 9.5 MB. Every rule, obstacle and scoring detail is on the [Bukang Run project page](/projects/bukang-run).
