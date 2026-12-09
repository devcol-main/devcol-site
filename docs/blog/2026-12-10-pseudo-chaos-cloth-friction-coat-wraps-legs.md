---
title: "Chaos Cloth Coat Wraps Between the Legs When Running in UE5: FrictionCoefficient Lets the Calf Collision Drag the Panel, Not Missing Collision"
description: "A long coat's back panel folded into the gap between the character's legs while running and bunched into a ball while sprinting. Anim Drive, a Backstop idea, stiffer bending and an extra leg-gap capsule did not fix it. A particle dump showed the rear calf carrying the cloth forward, and setting the Chaos Cloth FrictionCoefficient from 0.5 to 0 removed the wrap."
date: 2026-12-10
publishAt: 2026-12-10
workedOn: 2026-12-08
track: "Coat wraps into the leg gap"
category: "Debugging / Animation & Cloth"
sidebar: "Cloth Friction Leg Wrap"
image: /blog/pseudo-cloth-friction-c.jpg
outline: deep
tags: [UE5, Chaos Cloth, Animation, Physics, Debugging]
---

# Chaos Cloth Coat Wraps Between the Legs When Running in UE5: FrictionCoefficient Lets the Calf Collision Drag the Panel, Not Missing Collision

When cloth gets caught between moving limbs, it is tempting to add collision. On my character's long coat, the collision that was already there held on to the cloth. The Chaos Cloth friction setting, `FrictionCoefficient`, was 0.5. When the rear calf swung up during a running stride it touched the back panel, the contact stuck, and the calf carried the cloth forward into the gap between the legs. Setting friction to 0 removed the wrap. If your coat or skirt folds between the legs while running, check friction before you add anything.

<figure>
  <img src="/blog/pseudo-cloth-friction-c.jpg" alt="Two rows of sprint frames from behind: top row with friction 0.5, the coat's back panel bunched between the legs; bottom row with friction 0, the vent hangs open." loading="lazy">
  <figcaption>Sprint frames from behind. Top: friction 0.5, the back panel bunches into a ball between the legs. Bottom: friction 0, the vent stays open.</figcaption>
</figure>

## The coat and the symptom

The player in PSEUDO wears a long coat from the Paragon asset packs. It is simulated with the legacy clothing asset on the skeletal mesh (the [Clothing Tool](https://dev.epicgames.com/documentation/en-us/unreal-engine/clothing-tool-in-unreal-engine) workflow), with a physics asset for collision. I had worked on this coat before: [capping Max Distance by depth](./2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth) for the flaps, and the [coat going through the thigh in idle](./2026-11-01-pseudo-coat-through-thigh-relaxed-idle).

This time the report was about running and sprinting with the camera behind the player. The centre of the back panel, where the vent is, folded toward the body between the legs, and in a sprint it bunched into a ball. It should hang or open, with the flaps swinging free. It was visible all the time while moving, and every 5 s of sprinting had 19 to 30 frames where the panel was wrapped.

To get numbers instead of screenshots, I used real move and sprint input in a one-player session and counted "wrapped" frames: a particle of the lower back panel that is within 6 cm of a calf, on the calf's front side, while the spot it is skinned to is behind the calf. That means the calf carried it there.

```python
def wrapped_count(rows):
	n = 0
	for r in rows.values():
		if float(r["ref_y"]) >= -12 or float(r["ref_z"]) >= 80:   # lower back panel only
			continue
		for b in CALVES:
			# near the calf, on its front side, while the skinned spot is behind it = carried there by the calf
			if float(r[b + "_sim_d"]) < 6 and float(r[b + "_sim_side"]) > 0 and float(r[b + "_skin_side"]) < 0:
				n += 1
				break
	return n
```

That definition came at the end of the investigation, though. I tried three fixes before I looked at where the cloth actually was.

## Three settings that did not help

**Anim Drive.** My first idea was that nothing held the vent edges back, so they sagged forward. I raised the Anim Drive stiffness (Low 0.05 to 0.5) on the running character. The crease got worse, from 11 cm to 18 cm at the deepest. The reason matters for anyone with a coat skinned to the pelvis: while running, the pelvis tilts, and the panel's skinned position swings about 40 cm back. Anim Drive pulls the cloth toward that skinned position, so it pulls the wrong way.

**Backstop.** A backstop sphere would sit around the same skinned position, so it would push the panel out like a board. I ruled it out without a run. (Backstop and Anim Drive maps also could not be written from Python in my setup.)

**Stiffer bending.** Bending stiffness was already at the maximum, 1.0.

**A capsule in the leg gap.** Next I assumed collision was missing between the legs and added a capsule on the cloth physics asset's pelvis body, in several sizes and places. It reduced creases while running and did nothing in a sprint. I had measured walk and run, not sprint, and the sprint was exactly the case that had been reported.

Making the calf capsule 2 cm thicker or subdividing the cloth more did not change anything either.

## A particle dump found the cause

Instead of another guess, I dumped every cloth particle mid-sprint: its distance to each calf capsule, which side of the calf it was on, and which side its skinned position was on. In that dump, 5 to 12 particles of the back panel were within 6 cm of a calf, on its front side, while their skinned spots were 14 to 28 cm behind it.

So the calf had carried the cloth into the gap. When the rear leg swings up behind the body in a running stride, the calf touches the lower back panel. With friction, the contact sticks, the calf lifts the panel and carries it forward past the thigh, and the panel ends up wrapped round the front of the calf, inside the leg gap, until the leg swings back. More collision cannot help with that, because the problem is the existing calf collision holding on to the cloth.

## Friction sweep

I changed `FrictionCoefficient` in memory on the running character and repeated the sprint and move schedules:

- 0.3 and 0.2: still wrapped (22 to 23 frames).
- 0.1: the wrap was gone, but sprint creases came back.
- 0: wrapped frames 0 to 2, no deep crease frames.

The full comparison between the old and new value:

| Measure | Friction 0.5 | Friction 0 |
|---|---|---|
| Wrapped frames per 5 s, sprint fwd / back / fwd2 / back2 | 21 / 30 / 25 / 19 | 0 / 0 / 0 / 1 |
| Wrapped frames, run fwd / back / strafe R / L | 22 / 31 / 23 / 27 | 2 / 0 / 2 / 1 |
| Crease deep frames (run, strafe, sprint) | 7-62 | 0 |
| Hem avg, run / sprint | 41.5-42.9 / 50.6-51.4 | 46.6-47.1 / 53.4-56.1 |

The cost is in the last row. Without friction, the coat tails fly about 4 to 5 degrees higher while running and sprinting. I accepted that.

The shipped change is `FrictionCoefficient` 0.5 to 0.0 in the Chaos cloth config of the clothing asset, on all four meshes that carry this coat, followed by a rebuild of the customizable character mesh that is generated from one of them. A short editor script applies it:

```python
for path in COAT_MESHES:
	mesh = unreal.load_asset(path)
	for k, cfg in mesh.get_editor_property("mesh_clothing_assets")[0].get_editor_property("cloth_configs").items():
		if cfg.get_class().get_name() == "ChaosClothConfig":
			cfg.set_editor_property("FrictionCoefficient", value)
```

<figure>
  <img src="/blog/pseudo-cloth-friction-01.jpg" alt="Six frames from behind after the fix: idle, walk, two run frames, a strafe and a stop, with the coat hanging free." loading="lazy">
  <figcaption>After the fix, across idle, walk, run, strafe right and stop: the back panel stays behind the legs.</figcaption>
</figure>

## If your cloth gets caught between the legs

1. **Reproduce it at every speed that was reported.** My first fix was measured on walk and run and missed the sprint.
2. **Dump the cloth particles before choosing a fix.** Ask where the folded cloth is and what it is touching. One dump answered what three settings-based guesses had not.
3. **Do not use the skinned position as a rest reference on a pelvis-skinned panel while running.** The pelvis tilt swings it far back, so Anim Drive, Backstop and any "simulated minus skinned" metric all point the wrong way.
4. **Check `FrictionCoefficient` first.** If a limb drags cloth along with it, friction is the likely cause. Lower it before adding collision bodies, and look at how much higher the cloth flies afterwards.
5. **Take screenshots and numbers in separate runs.** A high-resolution screenshot stalls the world for about a second, which skews any measurement around it.
