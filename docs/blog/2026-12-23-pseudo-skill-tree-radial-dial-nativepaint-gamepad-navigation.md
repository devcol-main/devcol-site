---
title: "A Radial Skill Tree Screen in UE5 Drawn in One UUserWidget's NativePaint: Nodes Placed by Branch and Depth, D-pad Navigation That Reaches Every Node, and a Hold-to-Learn That Still Goes Through the Server"
description: "How I built a radial skill tree dial for a UE5 action RPG as one C++ UUserWidget that paints everything in NativePaint into a 1920 x 1080 frame: no materials, textures or timers. Nodes are placed from three data fields (branch, depth, lateral), gamepad navigation picks the nearest node within 70 degrees with a distance-times-angle score and is checked offline to reach every node, colours and fonts are read from the style settings every frame, and learning still runs through the existing server-validated skill tree component."
date: 2026-12-23
publishAt: 2026-12-23
workedOn: 2026-11-13
track: "Skill tree UI"
category: "Build Logs"
sidebar: "Radial Skill Tree Dial"
image: /blog/pseudo-skill-dial-c.jpg
outline: deep
tags: [UE5, UMG, Slate, UI, Gamepad, GAS, Multiplayer]
---

# A Radial Skill Tree Screen in UE5 Drawn in One UUserWidget's NativePaint: Nodes Placed by Branch and Depth, D-pad Navigation That Reaches Every Node, and a Hold-to-Learn That Still Goes Through the Server

In PSEUDO, my UE5 action RPG, the skill tree screen is a radial dial full of lines, rings and moving decoration, and I drew all of it in one `UUserWidget`'s `NativePaint`: Slate lines and custom-vertex fills in a fixed 1920 x 1080 frame, with no materials, no textures and no timers. This post covers that choice, how nodes get their place from three small data fields, how D-pad navigation on a circle was made to reach every node, and why none of it touched the server code that actually learns skills. If you are building a non-rectangular menu that has to work with a pad, the navigation scoring and the "test that every node is reachable" check are the parts to take.

<figure>
  <img src="/blog/pseudo-skill-dial-c.jpg" alt="The Dual Pistols skill dial: hub in the middle, four branches, the selected Gravity node locked because Overload was chosen, and the info panel on the left." loading="lazy">
  <figcaption>The Dual Pistols tree with a mouse and keyboard: Gravity is locked because its exclusive partner Overload is learned, and the panel says so.</figcaption>
</figure>

## The screen, and what stayed the same

The menu's skills tab used to be a placeholder. Now it is a dial: a hub with the tree's name in the middle, branches spread around it, nodes and links on each branch, a lit wedge behind the selected branch, the neighbouring trees peeking in from the sides, an info panel, button prompts that follow the device, and background motion (drifting dots, a spinning ring, a sweep, a rare glitch frame and butterflies).

Everything about the rules stayed where it was. Learning calls `UPseudoSkillTreeComponent::RequestLearn` and respec calls `RequestRespec`, both validated on the server, and every number on screen is read from the replicated components. The rules themselves are on the [skill tree wiki page](/wiki/pseudo/systems/skill-tree), and the server side is in [the skill tree build log](./2026-11-16-pseudo-skill-tree-progression-gas). This screen is a view plus input on top of them.

## Why one widget paints everything

| Choice | What I did |
|---|---|
| Drawing | One `UUserWidget` paints everything in `NativePaint` into a 1920 x 1080 frame, scaled evenly and centred in the viewport, so the numbers from the mockup are used as they are. Only the backdrop is a UMG `UBorder`. Shapes are Slate lines plus custom-vertex fills through a small painter class. |
| Colours | Every colour is a token of the current UI palette, or a mix of two tokens, read every frame. When the palette changes (one act of the game uses its own), the dial follows at once. |
| Fonts | The UI font is read from the style subsystem every frame, so switching the font setting changes every text on the dial. Weights come from the font's typefaces; mockup CSS pixels become Slate sizes times 0.75. |
| Pad glyphs | The UI fonts have no PlayStation symbols, so ✕ ◯ ▢ △ are drawn as shapes inside keycaps. L1 / R1 / L2 / R2 are text. |
| Motion | Driven by the widget's tick time (real time, not world time). The glitch shows for 0.2 s every 17 s. |

<figure>
  <img src="/blog/pseudo-skill-dial-02.jpg" alt="The Dual Pistols dial in the green palette with the sans-serif font and reduced motion: no drifting dots or butterflies." loading="lazy">
  <figcaption>The same tree with another act's palette, the sans-serif font setting and Reduced motion on: the colours and every text switch at once, and the background is still.</figcaption>
</figure>

### A reduced motion setting

All that background motion needed an off switch. Settings > Gameplay has a new Reduced motion option (saved with Apply), and a console variable can force it. With it on there are no dots, no spin, no sweep, no glitch and no butterflies, and the ring stands still.

## Placing nodes from branch, depth and lateral

Each node in the skill tree data asset got three layout fields: `UIBranch` (which branch), `UIDepth` (how far out from the hub) and `UILateral` (how far to the side of the branch line). Each tree got a list of branch names and an icon. The offset of a node from the hub is:

```cpp
FVector2f NodeOffset(const UPseudoSkillTree& Tree, const FPseudoSkillNode& Node)
{
	const FVector2f Dir = BranchDirection(Node.UIBranch, NumBranches(Tree));
	const FVector2f Perp(-Dir.Y, Dir.X);
	return Dir * (FirstRing + Node.UIDepth * DepthStep) + Perp * (Node.UILateral * LateralStep);
}
```

With n branches, each one gets 360 / n degrees, and the wedge behind the selected branch is that wide. Adding a branch is one more name in the list and pointing nodes at it.

The real trees are small, so I placed their nodes with a rerunnable Python script instead of by hand, and checked the layout offline: no two nodes overlap, and no link crosses another node or the hub. The greatsword tree has one branch, the dual pistols four, the common tree four and the drone two. Data validation on the asset flags a branch index out of range and overlapping nodes, so a hand-edited tree gets the same check.

Exclusive groups (pick one of these nodes) get a dashed ring around their nodes. Once one is learned, the others show as Locked with "✕ Chosen:" and the learned node's name.

## D-pad navigation on a circle

Up, down, left and right don't map cleanly onto a dial. The rule I used: from the selected node, look at every node within 70 degrees of the pressed direction and pick the one with the lowest score:

```cpp
// within 70 degrees of the stick, nearer and straighter wins
const float Score = Distance * (1.f + FMath::Square(AngleDeg / 45.f));
```

A node straight ahead wins over a slightly nearer node off to the side, but a node far away in the exact direction doesn't beat a close one that is only a little off.

The useful part was proving it works. A test function walks the graph from every node using only the four D-pad directions and reports how many nodes it can reach from the worst start node. All four trees came out complete: greatsword 2 of 2, dual pistols 13 of 13, common 11 of 11, drone 6 of 6.

The analog stick uses the same jump: it moves the selection when pushed past 0.6, re-arms below 0.3, and repeats every 0.35 s while held. A mouse hover selects a node directly.

<figure>
  <img src="/blog/pseudo-skill-dial-01.jpg" alt="The Common tree after a pad press: prompts show the cross button hold, triangle and circle, and the selected Glitch Time+ node is locked." loading="lazy">
  <figcaption>After a pad press the prompts switch to pad glyphs (✕ hold, △, ◯, L2 / R2); the selected node is locked because a prerequisite is missing.</figcaption>
</figure>

## Learning still goes through the server

Learning is a hold: Space or ✕ for 0.4 s, with a fill on the prompt, or a click on the Learn prompt. The prompt label comes from the same check the server uses, `GetLearnBlocker`: Learn, Rank up, Locked, Need N SP or Mastered, and the full blocker text is the last line in the info panel. The node's state on the dial uses the same rule, minus the skill point check, so a node you could learn with one more point shows as Available, not Locked:

```cpp
const FString Blocker = Skills->GetLearnBlocker(Node.NodeId);
const bool bOnlySP = Blocker.IsEmpty() || (Progression->GetAvailableSP() < Node.CostPerRank && Blocker.StartsWith(TEXT("needs")) && Blocker.Contains(TEXT(" SP")));
return bOnlySP ? ENodeState::Available : ENodeState::Locked;
```

Respec on the server refunds every tree, so the prompt says "Respec all" and works anywhere for now.

I tested with a listen server and one client. A real Space hold (0.65 s) in the client window logged `[server] PseudoPlayerState_1 learned Skill.Greatsword.Strength rank 1 / 3, 0 SP left`, and the client then showed rank 1 / 3 and "Need 1 SP". A real R in the client window logged a respec with 1 SP refunded, and the client went back to rank 0. Real input produced no server rejections.

## Checked against the mockup

The layout matches the mockup: top bar, info panel position and width, dial centre and radius, labels, peeks and prompts. The differences are deliberate or small: the backdrop is translucent like the other menus, the HUD draws over the bottom-left legend, the device decides the prompts (the mockup had a toggle), and the menu tabs other than Skills and System are dimmed until those screens move into this menu.

## Building a dial like this in your project

- If the screen is mostly shapes and lines, consider one widget that paints in a fixed reference frame, scaled to the viewport, so the mockup's numbers can be used directly.
- Read colours and fonts from your style settings at paint time, not at construction, and a palette or font change applies immediately.
- Store layout as a few semantic fields per node (branch, depth, side offset) and compute positions. Validate overlaps in the data asset.
- For pad navigation, score candidates by distance and angle within a cone, then write a check that walks the graph from every node with only the four directions. Run it whenever a tree changes.
- Keep the screen a view. Learning calls the same server-validated functions as before, and the labels come from the same blocker check the server uses.

## Still open

- No node in the data is an Active skill yet, so the Active info panel path and its bound-key keycap have not been seen in the game.
- A real analog stick wasn't tested (the D-pad and the jump logic were), and neither was a locked tree.
- The rank values print raw numbers with no unit, the HUD covers the legend, and the glow is a simple fade band.
- Respec is "all trees" until the server supports per-tree respec.
