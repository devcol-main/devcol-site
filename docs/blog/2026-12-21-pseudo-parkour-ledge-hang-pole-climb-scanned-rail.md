---
title: "Parkour, Part 6: Ledge Hang and Pole Climb in UE5 Multiplayer Without Placing Ledge Actors: a Rail Each Machine Scans From the Wall, Ledge Ends Found by Bisection, and a Server That Re-Scans Instead of Trusting the Client"
description: "How I added a ledge hang (grab, shimmy, climb up, drop) and a pole climb to a predicted UE5 multiplayer traversal system: any wall with a walkable top is a ledge, found by the same scan as the mantle; the hang rail and its two ends are rebuilt on every machine from level geometry (25 cm steps, then 8 halvings to 0.1 cm) and never sent; the server validates by scanning again; a 'fresh push' rule stops a jump from climbing straight up. 58 of 58 test cases, 0 server rejections."
date: 2026-12-21
publishAt: 2026-12-21
workedOn: 2026-11-13
track: "Traversal"
category: "Parkour"
sidebar: "Part 6: Ledge Hang and Pole"
image: /blog/pseudo-ledge-hang-c.jpg
outline: deep
tags: [UE5, Parkour, Character Movement, GAS, Multiplayer, Animation]
---

# Parkour, Part 6: Ledge Hang and Pole Climb in UE5 Multiplayer Without Placing Ledge Actors: a Rail Each Machine Scans From the Wall, Ledge Ends Found by Bisection, and a Server That Re-Scans Instead of Trusting the Client

This part adds two held moves to PSEUDO's parkour: hanging from a ledge that is too high to mantle (shimmy left and right, climb up, drop or jump off), and climbing a pole or pipe. The main decision is that ledges need no level markup. Any wall with a walkable top is a ledge, and the rail the character shimmies along is computed from the wall on each machine instead of being sent over the network. That only works if the computed rail is identical on the client and the server, no matter where on the wall the client happened to grab. I got that by finding the ledge's ends with a short bisection to 0.1 cm. The result in testing was 0.0 cm between server and client in every hang, shimmy and climb, and no server rejections.

<figure>
  <img src="/blog/pseudo-ledge-hang-c.jpg" alt="The character hanging from the top of a 350 cm greybox wall after a jump, both hands on the edge." loading="lazy">
  <figcaption>Hanging from the 350 cm ledge after a jump, both hands on the top edge.</figcaption>
</figure>

The pieces this reuses come from earlier parts: the [mantle's ledge scan and server re-check](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check), the [ladder's rail movement mode](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail), and the [library clips from Part 5](./2026-12-21-pseudo-parkour-random-vault-variant-predicted-server-roll). The jump and ledge heights the levels are built from are on the [Level Metrics](/wiki/pseudo/systems/level-metrics) page.

## How a jump becomes a hang

The hang is tried last, in the air only, and only while falling:

```mermaid
stateDiagram-v2
  [*] --> Falling
  Falling --> Hanging: no mantle or vault fits, ledge top 140-260 cm above the feet
  Hanging --> Hanging: A / D shimmy, the ends stop it
  Hanging --> ClimbUp: fresh push toward the wall, floor and room on the top
  Hanging --> Falling: fresh push away (let go) / Jump (jump off) / hit reaction
  ClimbUp --> Walking: clip ends on the top
```

A jump at a 230 cm ledge should still mantle at the top of the jump, so the hang never takes a ledge the mantle or vault can use. Waiting until the character is falling (the air check already ignored ledges while still rising) leaves the mantle its chance first. All 14 mantle cases from the earlier tests still mantled after the hang was added.

The ledge band is 140 to 260 cm above the feet. In the clips, hanging puts the wrists 139 cm above the root and 42 cm in front of it, so the character hangs 150 cm below the top with a 10 cm gap to the wall.

## A rail built from the wall, the same on every machine

The ladder already moves the capsule along a rail in a custom movement mode. A ladder is a placed actor with a known line. A ledge has no actor, so the rail has to come from the geometry:

- the line runs along the wall face, set back by the capsule radius plus the wall gap, at the hanging height;
- its two ends are where the ledge stops, either the face or the walkable top ending, minus a 30 cm inset.

The ends are where client and server could disagree. The client grabs wherever it touched the wall. The server checks a moment later from where it thinks the character is. If each walked outward in fixed 25 cm steps from its own grab point, the ends would land in different places. So the search steps out 25 cm at a time while the ledge is still there, then halves the last step eight times:

```cpp
float Good = 0.f;
while (Good + LedgeExtentStep <= MaxLength && IsLedge(Good + LedgeExtentStep))
{
    Good += LedgeExtentStep;   // 25 cm steps while the face and the top are still there
}
float Bad = Good + LedgeExtentStep;
for (int32 Halving = 0; Halving < LedgeExtentHalvings; ++Halving)   // 8 halvings: 0.1 cm
{
    const float Mid = (Good + Bad) * 0.5f;
    if (IsLedge(Mid)) { Good = Mid; } else { Bad = Mid; }
}
return Good;
```

That pins each end to within 0.1 cm of the real edge, wherever the probe started. With identical ends, the rail doesn't need to be sent. It is stored on the move struct but excluded from serialization. The client sends what it always sends (move tag, entry point, yaw). The server runs its own hang scan in that direction with a 40 cm tolerance, checks that the entry is within 40 cm, and swaps the client's rail for its own.

```cpp
const FVector OnFace(Wall.WallPoint.X, Wall.WallPoint.Y, Wall.TopZ);
const FVector Line = OnFace - Forward * (Radius + Settings->LedgeWallGap) + FVector(0.f, 0.f, HalfHeight - Settings->LedgeHangFeetBelow);
const float Left = FindLedgeExtent(OnFace, Forward, Wall.TopZ, -Along);
const float Right = FindLedgeExtent(OnFace, Forward, Wall.TopZ, Along);
Rail.Start = Line - Along * (Left - Settings->LedgeEndInset);
Rail.End = Line + Along * (Right - Settings->LedgeEndInset);
Rail.InputDirection = Along;   // A / D shimmy
```

The shared base for held moves needed four hooks for this: build the rail, find an exit at the rail's end, find an exit from input, and validate an input exit on the server. The ladder keeps its point-based defaults for all four, so its code path didn't change.

## The "fresh push" rule

The ladder uses "push toward the wall to go up". On a ledge that rule breaks something. To grab a ledge in the air, you are already holding forward toward the wall, so the moment the hang starts the stick says "climb up", and every jump at a ledge would turn into an instant climb.

So a push only counts once it is new. A push that has been held since the grab is ignored until the stick goes back to neutral or turns:

```cpp
// a push held since the grab does not count until it is let go or turned
if (Toward < MinDot && Toward > -MinDot) { bExitWaitsForNewInput = false; return {}; }
if (Toward >= MinDot) { return Traversal->ScanLedgeClimbUp(Rail, Exit) ? FPseudoTraversalMove() : Exit; }
Exit.MoveTag = PseudoGameplayTags::Traversal_Held_Release;   // away from the wall: let go
```

A fresh push toward the wall climbs up, but only if the top has floor and headroom. Under a roof, the character keeps hanging. A push away lets go, and Jump jumps off. Letting go had one more problem: with the stick still forward, the next air check would grab the same ledge again at once. Letting go now delays the air check by a short regrab delay.

The climb-up is a target-data follow-up like the ladder's exits. The client flushes its pending moves and sends the end point, the server runs its own climb-up scan, and if the end is within 40 cm it plays the same clip to the same end.

## The pole: a ladder without a wall

A pole is a placed actor, and it uses the ladder's rules with one difference: it can be held from any side. The rail's side comes from the yaw of the entry move. The client sends its yaw, the server checks the entry point is within 40 cm, and both build the line from that yaw.

A few choices kept it simple:

- **No walk-in.** A pole is grabbed with a Jump press nearby or in the air. Walking past pipes in a level shouldn't grab them. The ladder keeps its walk-in.
- **The top exit reuses the ladder's top clip** under its own tag, but only when a platform face is within 80 cm past the pole in the facing direction. Without a platform, the top of the pole is an end stop.
- **The pole has no collision**, like the ladder's rungs. The capsule moves on a line beside it and the top exit passes over it. A blocking pole would stop that clip on every machine.

## Clips that stand still while the rail moves

The ledge and pole clips come from the same free animation library as in Part 5. As with the ladder, the rail moves the capsule, so I locked the shimmy and pole loops to their reference root and set each montage section's play rate from the clip's own travel: the shimmy clips move 82 to 87 cm in 1.333 s, the pole climb clips 144 cm in 2.667 s. The play rate then scales with the real speed. Shimmy is 80 cm/s and pole climbing is 120 cm/s. The climb-up keeps its root motion, about 78 cm forward and 165 cm up, with one warp window to the end point. More about how [montage sections](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-montage-in-unreal-engine) loop and switch is in Epic's montage page.

## What the test runs showed

Everything ran on the parkour gym map, listen server plus one client. The first run caught harness bugs only. A case that ended still holding on carried into the next case, because a teleport doesn't end a held move, and one pole case held "down" for so long after the foot exit that the character ran off the map. I fixed the harness with a "let go" step after every held ending. The final run was in a fresh PIE session:

| Set (host and client) | Cases | Pass | Numbers |
|---|---|---|---|
| Hang from a jump; from a fall onto a roofed ledge | 4 | 4 | same hang line on both machines, 0.0 cm apart |
| Shimmy to each end | 4 | 4 | stops 30 cm from each end; 0.0 cm apart |
| Climb up, drop, jump off | 6 | 6 | climb up ends on the top, 0.0 (host) / 0.5 (client) cm apart; drop does not regrab |
| Pole: ground and air grab, up, top exit, down, foot exit, jump off, free pole top | 10 | 10 | 0.0 cm apart; the free pole holds at its top |
| Earlier vault and ladder cases | 34 | 34 | |
| Earlier mantle runs (measured, not in the checked count) | 14 | 14 | land 1.3 to 2.0 cm above the top |

That's 58 of 58 checked cases plus the 14 mantle runs, and no `rejected` line in the log. On the roofed ledge, the mantle refused (no room on top) and the hang took the ledge, which is the order the design asks for.

## Adding a ledge hang to your own traversal

1. Try the hang last, in the air, and only when falling, so it never takes a ledge your mantle can reach.
2. Don't send the rail. Build it on each machine from the wall, and find its ends with a search whose result doesn't depend on the start point: step out, then bisect.
3. Send only the entry point and yaw. On the server, scan again with a tolerance and replace the client's rail with its own.
4. Make input exits edge-triggered when the grab itself needs the same input.
5. After a "let go", hold off the next grab for a moment.
6. In a test harness, end every held move explicitly. A teleport won't do it.

## Still open

- **Level rule change.** Walls 250 to 390 cm high can now be climbed with one jump (hang, then climb up), and up to about 510 cm with a double jump. Those numbers are computed from the hang band and the measured jump heights, not measured. Whether every stage wall should allow that, or the hang should need a minimum depth or a tag, is still undecided.
- No hand IK on the ledge. The clip's wrists end about 11 cm under the top. On the pole, hand IK holds both hands when standing still.
- No ledge corners (a corner is an end stop), no dropping from a top into a hang, no free wall climbing.
- Stopping a shimmy jumps to the idle pose, because montage sections don't blend.
- In the hang screenshot the greatsword is still drawn. Its stow hadn't finished when the hang started, and that goes to the polish pass.

Previous: [Part 5, vault variants and library clips](./2026-12-21-pseudo-parkour-random-vault-variant-predicted-server-roll).
