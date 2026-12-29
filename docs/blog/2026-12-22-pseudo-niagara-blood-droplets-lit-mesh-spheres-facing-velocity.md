---
title: "Hit Blood That Doesn't Look Like a Flat Sticker in UE5 Niagara: Lit Opaque Mesh Spheres Stretched Along Their Velocity, Shrunk to Zero Instead of Faded, and the DirectionalBurst Template's Hidden 1 s Loop"
description: "My hit blood was a flat splash sprite that read as paint on a square card and hung for two seconds. I replaced it with a Niagara mesh emitter: engine sphere meshes with an opaque lit material, Facing Mode Velocity so each drop stretches along its flight, Scale Sprite Size by Speed for the stretch, and a shrink to zero at the end of life because opaque meshes can't fade. All airborne blood is gone in 0.27-0.39 s. Also the trap that kept every short burst alive for a full second."
date: 2026-12-22
publishAt: 2026-12-22
workedOn: 2026-11-13
track: "Blood droplets"
category: "Build Logs"
sidebar: "Blood Droplets in Niagara"
image: /blog/pseudo-blood-drops-c.jpg
outline: deep
tags: [UE5, Niagara, VFX, Materials]
---

# Hit Blood That Doesn't Look Like a Flat Sticker in UE5 Niagara: Lit Opaque Mesh Spheres Stretched Along Their Velocity, Shrunk to Zero Instead of Faded, and the DirectionalBurst Template's Hidden 1 s Loop

After I fixed *where* hit blood spawns in PSEUDO, the blood itself still looked wrong. It read as something painted on a flat square card, and it hung in the air for about two seconds. If your hit effects have the same problem, the change that fixed it for me is to stop using a textured sprite for the drops. Each drop is now a small engine sphere mesh with an opaque, lit material, stretched along its velocity and shrunk to nothing at the end of its life. The highlight from the sun makes it read as wet liquid, there are no edges to see from any angle, and every drop is gone within 0.27-0.39 s of the hit.

<figure>
  <img src="/blog/pseudo-blood-drops-c.jpg" alt="A white armoured enemy at the moment of a hit, red drops bursting out of the wound side to the right and out of its back to the left." loading="lazy">
  <figcaption>The hit frame (+0.03 s): drops burst out of the wound on the right and out of the back on the left.</figcaption>
</figure>

The placement logic (snapping the hit point onto this machine's copy of the body, the burst direction, and the trace for an exit spray on the far side) is in the [earlier post about hit blood spawning off the body](./2026-12-18-pseudo-blood-burst-impact-point-snap-local-body-exit-spray). None of that changed here. This post is only about the look and the lifetime.

## Why a splash sprite reads as a sticker

The old effect used a pack's splash systems: a single flat plane with a splash texture on it. Whether the plane faces the camera or not, it is still a picture of blood, and from the wrong angle you see its square shape. Tweaking the sprite would not have changed that.

Spheres have real shading. With a lit material each drop gets a highlight on one side and a dark side on the other from every camera angle, and a sphere has no edges. I made the material opaque on purpose: opaque meshes need no translucency sorting and cost no overdraw, which matters when one hit with an exit spray spawns 46 small meshes.

The material is minimal: base colour from the particle colour, roughness 0.12 and specular 0.6, both exposed as parameters. The colour is a dark red, and the sun's highlight is what makes it look wet.

## Two emitters, sizes in centimetres

The hit burst is built from the engine's DirectionalBurst emitter template, changed into two mesh emitters that both render `/Engine/BasicShapes/Sphere`:

| Emitter | Drops | Size | Speed | Cone | Lifetime |
|---|---|---|---|---|---|
| Blobs | 10 | 2.4-6.5 cm | 240-560 cm/s | 38° | 0.24-0.36 s |
| Spray | 18 | 0.9-2.8 cm | 450-950 cm/s | 30° | 0.18-0.30 s |

The exit spray on the far side of the body is the same build, narrower and faster (8 blobs in a 26° cone at 380-800 cm/s, 20 spray drops in 20° at 650-1250 cm/s, lifetime up to 0.38 s). Gravity is −2600 and drag 1.5-3, so the drops fall quickly.

The engine sphere is 100 cm across, so the mesh renderer scales it by 0.01. That makes `Particles.Scale` read directly in centimetres, which kept the numbers above easy to reason about.

## Stretching each drop along its flight

The mesh renderer's **Facing Mode** is set to **Velocity**, so each sphere's X axis points along its flight direction. Then X is the drop's length and Y and Z are its thickness. The length comes from `Particles.SpriteSize`, which the template already writes in two places: the random size at spawn, and [Scale Sprite Size by Speed](https://dev.epicgames.com/documentation/en-us/unreal-engine/particle-update-group-reference-for-niagara-effects-in-unreal-engine), which lengthens it with speed. I only had to copy those values into the mesh scale:

```python
# Drop size in cm -> Particles.Scale (the renderer's mesh entry scales the 100 cm sphere by 0.01, so 1 = 1 cm):
# X = length along the velocity (mesh renderer Facing Mode Velocity), Y / Z = thickness; shrinking to 0 after SHRINK_FROM of its life
add_set_parameters(path, e, UPDATE, [
    ('Particles.Scale', VEC3, 'float3(Particles.SpriteSize.y, Particles.SpriteSize.x, Particles.SpriteSize.x) * '
                              'saturate((1.0 - Particles.NormalizedAge) / %.2f)' % (1.0 - SHRINK_FROM)),
])
```

A side benefit of reusing `SpriteSize`: the per-hit scale (heavy hits are 1.3× larger) comes along for free, because the spawn module already multiplies the size by the owner's scale.

The template's stretch only reached full length at 1500 cm/s, which left the slow blobs perfectly round, like beads. At full stretch from 600 cm/s, up to 2.2× for blobs and 4× for spray, they read as liquid flying out.

<figure>
  <img src="/blog/pseudo-blood-drops-01.jpg" alt="The same enemy 0.15 s after the hit, elongated red drops falling toward the ground and getting smaller." loading="lazy">
  <figcaption>+0.15 s: the drops are falling, stretched along their flight and already shrinking.</figcaption>
</figure>

## Opaque meshes can't fade, so they shrink

A translucent sprite can fade out with alpha. An opaque mesh can't, and popping out at full size looks like a glitch. So every drop shrinks to zero over the last 45 % of its life. That is the `saturate((1 - NormalizedAge) / 0.45)` factor in the scale expression above. At normal speed the eye reads it as the drop thinning out and disappearing.

<figure>
  <img src="/blog/pseudo-blood-drops-02.jpg" alt="The enemy 0.3 s after the hit with almost no blood left in the air, a small orange hit mark on its chest." loading="lazy">
  <figcaption>+0.3 s: only a few specks are left. The orange dot is the separate hit mark, not blood.</figcaption>
</figure>

## The template kept every burst alive for one second

In the first measurement, every blood component stayed active for 1.00-1.02 s, even though its last drop was gone long before. The reason was the DirectionalBurst template itself: its emitter state uses a self-managed life cycle that loops for 1 s, so a burst system stays active for the full loop no matter how short its particles live.

I set the loop of the emitters and the system to 0.05 s. Now the component finishes when its last drop does, and the active time is the real airborne time. If you build short one-shot effects from that template, check the emitter's loop duration. A pool of hit effects that each live 1 s instead of 0.3 s adds up in a fight.

## Measured

On a listen server with one player, dual-pistol shots at a frozen dummy from 6 m:

- The burst left the wound along the same axis as before (the existing placement code), and the exit spray left the far side 11-60 cm through the body.
- Component active time, which equals the longest-living drop: 0.27-0.39 s over 20 hits, hit and exit together. The old splash systems lasted 2.1 s.
- In the frames: most drops gone at +0.15 s, two or three specks at +0.3 s, nothing at +0.5 s.

Runs that took high-resolution screenshots during the burst showed 0.71-0.94 s for the captured bursts. The watcher sums real frame time, and screenshot frames are slow, so those numbers measure the capture, not the effect.

Not covered: the client's view (the cue path is the same as before), melee hits, the heavy-hit scale in practice, and frame time at High settings in a standalone game.

## Trying this on your own hit effects

1. Make an opaque lit material with base colour from the particle colour and a low roughness.
2. In Niagara, use a mesh renderer with `/Engine/BasicShapes/Sphere` at scale 0.01 and Facing Mode Velocity.
3. Write `Particles.Scale` from the sprite size (length on X, thickness on Y and Z) and add Scale Sprite Size by Speed with a threshold your slow drops actually reach.
4. Shrink to zero at the end of life instead of fading.
5. If you started from DirectionalBurst, shorten the emitter and system loop, then measure how long the component really stays active.

## Still open

- Whether the exit spray should go back to the old splash look while the hit keeps the drops.
- The dark red may read darker still under the colour grade of the game's opening level; it needs a check there.
- No floor decal or splash where the drops land yet.

Related: the greatsword later switched its exit spray to this short exit burst (the old one hung in the air when the enemy was pushed), raised the drop counts, and added a random spread per attack type: [Melee Hit Feedback in UE5 GAS](./2026-12-31-pseudo-melee-hit-feedback-hitstop-reopens-notify-window-duplicate-hit-cue).
