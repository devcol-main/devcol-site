---
title: "Parkour, Part 4: Vaulting Thin Walls in UE5 Multiplayer: a Vault That Runs Only When the Mantle Finds No Floor, a Landing Search Behind the Wall and a Server Re-Scan"
description: "How I added a vault over thin walls to a predicted UE5 multiplayer mantle: the vault is tried only when the mantle scan fails with 'no floor at the end', it reuses the mantle's ability under a different tag, a landing search steps back from 200 cm in 25 cm steps, the hands' warp target is never sent over the network, and the server rejects a forged landing point."
date: 2026-12-04
publishAt: 2026-12-04
workedOn: 2026-11-07
track: "Traversal"
category: "Parkour"
sidebar: "Part 4: Vault"
image: /blog/pseudo-vault-c.jpg
outline: deep
tags: [UE5, Parkour, Motion Warping, GAS, Multiplayer, Animation]
---

# Parkour, Part 4: Vaulting Thin Walls in UE5 Multiplayer: a Vault That Runs Only When the Mantle Finds No Floor, a Landing Search Behind the Wall and a Server Re-Scan

Before this change, pressing Jump at a wall too thin to stand on did nothing special in PSEUDO. The [mantle](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check) refused it with the reason `no floor at the end`, and the character did a plain jump into the wall. Now the character vaults: hands on the top, body over, feet on the far side. If you already have a mantle and want a vault, you don't need a second traversal system. Run the vault only when the mantle fails because there is nothing to stand on behind the edge, reuse the mantle's ability and network path, and give the vault its own scan for the far face and the landing. With that order the vault never takes a wall the mantle should have, and the new code stayed small.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-vault-c.jpg" alt="The vault runs only when the mantle finds no floor behind the edge, so it never takes a wall a mantle fits." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-vault-c-dark.jpg" alt="The vault runs only when the mantle finds no floor behind the edge, so it never takes a wall a mantle fits." loading="lazy">
</figure>

The height limits that decide when Jump becomes a mantle are on the [Level Metrics wiki page](/wiki/pseudo/systems/level-metrics). Part 1 covers the motion warping, the server re-check and grab assist that this post builds on.

## The mantle already knew when to vault

The mantle scan runs in steps: find the wall, find its top, then check that a capsule can stand on the top behind the edge. When the last step fails, the scan returns `NoFloorAtEnd`. That reason describes the vault's case: a wall in reach, with its top at a height the hands can use and no room to stand on it.

So the vault is a fall-through in the function that picks the move:

```cpp
const TCHAR* Reason = ScanLedge(Direction, GetMantleLimits(bInAir), OutMove);
...
// A wall with nothing to stand on behind its edge: over it instead, when there is a floor to land on
if (Reason == PseudoTraversal::NoFloorAtEnd)
{
	Reason = ScanVault(Direction, GetVaultLimits(bInAir), 0.f, OutMove);
	if (!Reason)
	{
		OutMove.MoveTag = PseudoGameplayTags::Traversal_Vault;
		OutMove.AbilityTag = PseudoGameplayTags::Ability_Movement_Mantle;
		return true;
	}
}
```

I split the first two steps of the ledge scan (wall and top) into a shared `ScanWallTop`, so the mantle and the vault find the wall the same way. `ScanVault` then looks for the far face, checks the room, and searches for a landing.

Because the mantle runs first, a wall a capsule can stand on always mantles. With my capsule radius of 34 cm and an end inset of 15 cm, the deepest wall that vaults is 49 cm. A 50 cm deep wall mantles, and the test for "deep wall still vaults" had to drop to 40 cm because of that. There is also a `VaultMaxDepth` of 60 cm, but it only matters if the radius or the inset change. Running the vault first would let it take walls the player expects to climb onto.

## One ability, a different tag

The vault uses the same triggers, the same blocking and cancel tags, and the same "mantling" state as the mantle. Only the scan and the server check differ. So I did not make a new ability class. The move carries a tag, `Traversal.Vault` instead of a mantle tag, and the mantle ability plays whatever montage the pawn data lists for that tag. On the server, the ability's `ValidateMove` routes by tag: a vault goes to `ValidateVault`, a mantle to the mantle check, and any other tag is now refused. Nothing new had to be granted to the character.

The network flow is the same as the mantle's:

```mermaid
sequenceDiagram
  participant C as Owning client
  participant S as Server
  participant P as Other players
  C->>C: Jump: ScanLedge -> no floor at the end -> ScanVault ok
  C->>S: Activate the mantle ability + target data (vault tag, landing, yaw)
  C->>C: predict: face the wall, set warp targets, flying mode, play the vault montage
  S->>S: ValidateVault: own scan, tolerance, landing within 40 cm?
  alt accepted
    S->>S: same clip to the client's landing
    S-->>P: replicated move (landing, yaw, wall, near edge)
  else refused
    S-->>C: cancel, movement correction back
  end
```

## Heights, depth and room

The heights are the mantle's: the wall top must be 45 to 130 cm above the feet on the ground. In the air the lower bound drops to 10 cm. My first version used 45 cm in the air too, and a jump at a thin wall cleared it without vaulting: by the time the wall was in reach, the feet had already risen past the band.

Room checks use two capsules. A crouched capsule (half height 48) must fit up, over the top and down to the landing, with the wall itself ignored. A standing capsule must fit at the landing, and other players count there. A low roof over the wall, or a player standing where the vault would land, refuses the vault, and Jump stays a plain jump.

## Searching for a landing

The clip's own landing is about 200 cm past the near face, so that is the first spot tried. If it does not fit, the search steps closer in 25 cm steps, down to the far face plus the capsule radius plus 10 cm:

```cpp
const float NearestLand = Depth + Radius + Settings->VaultLandClearance;
for (float Distance = FMath::Max(Settings->VaultLandDistance, NearestLand); Distance >= NearestLand - KINDA_SMALL_NUMBER; Distance -= VaultLandStep)
{
	// floor within VaultMaxLandDrop / VaultMaxLandRise (+ Tolerance on the server), walkable,
	// standing capsule fits (players count), crouched capsule sweeps down to it (the wall ignored)
	...
	OutMove.EndLocation = Land;
	OutMove.EdgeLocation = FVector(Wall.WallPoint.X, Wall.WallPoint.Y, Wall.TopZ);   // the hands' warp target, not sent
	return nullptr;
}
```

Searching from far to near means a wall with a crate behind it still vaults when a closer spot fits. The floor may be up to 100 cm below or above the start feet. Deeper than that, the vault is refused.

All of these numbers live in a developer settings class (Project Settings > Game > PSEUDO Traversal, category Vault), so they can be tuned without code.

## Why the hands' target is not sent

The montage has two skew-warp windows, as the mantle does. The first, from 0 to 0.139 s, moves the root so the hands meet the near edge of the wall. The second, from 0.139 to 0.658 s, moves it to the landing.

Only the landing goes into the target data. The near edge, where the hands go, is not sent. The server fills it from its own scan, and the other players get it in the replicated move from the server. The client never chooses where its hands touch, and the edge has to match real geometry on the server anyway.

The landing is sent, and the server checks it. `ValidateVault` runs its own scan toward the client's facing, widens the heights, gap, depth and landing heights by a server tolerance, and then requires the client's landing to be within 40 cm of one the server would accept. If the server picked a different landing step, the 40 cm check catches it.

## The clip

The animation is a two-handed standing vault from the Game Animation Sample (GASP), retargeted to my character. Its start pose is 85 cm in front of the wall, which matches the reach of a ground press (40 cm gap plus the 34 cm radius), the same reason I picked the standing mantle clip. The sample also has a running vault that plants only the right hand and looks faster from a run. It is the alternative if one hand reads better.

The GASP clip keeps falling after the wall, because the sample's motion matching picks a landing animation at that point. I cut it at 0.10 to 1.00 s, play it at 1.2x, and end it one blend-out (0.08 s) after the root is back at the start height. The ability ends when the blend-out starts. During the clip the capsule ignores the wall, because the root passes through its top corner.

## Testing it on a listen server

The tests ran on a listen server with one client in one process, in my parkour gym map. "Host" means the listen host vaults and the client sees it as a simulated proxy. "Client" means the remote client vaults, predicted and checked by the server.

- **Three wall heights, 10 per machine.** At 60, 100 and 130 cm, every vault on both machines ended walking on the floor behind the wall, 0.0 cm apart between the machines, with no fall through and no snag. I ran the set on two builds, 60 of 60 both times.
- **Edge cases.** A 40 cm deep wall, a vault from the air, a run-in from 400 cm, and a landing 60 cm lower than the start all vaulted, once per machine.
- **Thick wall.** A 300 cm deep wall still mantled, 3 of 3 per machine.
- **No floor behind.** A thin wall 40 cm before the end of the floor refused cleanly: no clip, the character stayed in front of it.
- **Forged landing.** A debug command moved the client's landing 200 cm. The server rejected it with `end point differs`, 3 of 3. The client showed the clip for 0.02 s and was back at its start, and the server never played it.
- **Regressions.** The mantle, jump, double jump, dash and combo tests still passed. The ladder tests failed twice on a frame-step limit in the other player's view: one is a known miss from before this change, and the other passed five reruns in a row. Neither involves the vault.

Frozen mid-vault, the host's own camera showed the body crouched over the wall top from behind, and the client's copy of the host had its hands on the top and its legs tucked over the wall.

<figure>
  <img src="/blog/pseudo-vault-01.jpg" alt="Frozen mid-vault from the vaulting player's own camera: the body crouched over the wall top." loading="lazy">
  <figcaption>Frozen mid-vault from the vaulting player's own camera: the body crouched over the wall top.</figcaption>
</figure>

<figure>
  <img src="/blog/pseudo-vault-02.jpg" alt="The other player's view of the same vault: hands on the top, legs tucked over the wall." loading="lazy">
  <figcaption>The other player's view of the same vault: hands on the top, legs tucked over the wall.</figcaption>
</figure>

## What is still open

- Walls thinner than about 12 cm, such as fences and rails, do not vault. The top probe sits 10 cm behind the face and misses them.
- A landing higher than the start, a sloped landing, a low roof and a player standing at the landing have code paths but were not run.
- No vault was tested under simulated packet lag.
- The landing reads as "dropped into walking": the second window aims the root at the landing, and the feet are about 30 cm above the root in the clip's fall pose there.
- The character drifts about 13 cm sideways during the vault because the end point keeps the wall probe's side offset, as the mantle's does.

## Adding a vault to your own mantle

1. Make your ledge scan return a reason when it fails, and keep "nothing to stand on behind the edge" as its own reason.
2. Try the vault only on that reason. Then a wall that fits a standing capsule always mantles, and the two moves never compete.
3. Share the wall and top detection between the two scans, so they agree on what the wall is.
4. Search for the landing from the clip's natural distance toward the wall, in fixed steps, and check a standing capsule at the landing and a crouched capsule over the top.
5. Send only the landing in the target data. Let the server compute the hand target from its own scan and replicate it.
6. On the server, re-scan with a tolerance and compare the client's landing with a fixed distance. Test it with a forged landing, not only with honest ones.
7. Check the air case separately. A jump lifts the feet while the wall comes into reach, so the lower height limit needs to be lower in the air.

Previous parts: [Part 1, the mantle](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check), [Part 2, the ladder](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail) and [Part 3, the slope slide](./2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc). Next: [Part 5, a second vault clip picked by a server roll](./2026-12-21-pseudo-parkour-random-vault-variant-predicted-server-roll).
