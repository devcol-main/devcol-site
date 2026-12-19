---
title: "Parkour, Part 5: Random Vault Animations in a Predicted UE5 Move Without Desync: a Server-Owned Roll Replicated to the Owner, Sent Back in the Target Data, and Weighted Montage Variants in a Data Asset"
description: "How I added a second vault animation to a client-predicted UE5 multiplayer traversal move so that every machine plays the same clip: the server keeps a random byte replicated only to the owning client, the client stamps it into the move and sends it in the GAS target data, both sides map the roll to a weighted montage, and the server rolls again after each move. Plus replacing placeholder mantle and ladder clips with a free animation library: cutting a standing jump-and-reach clip to start at the grab, and taking the climb out of the ladder clip's pelvis track. 20 of 20 vaults matched on host and client."
date: 2026-12-21
publishAt: 2026-12-21
workedOn: 2026-11-13
track: "Traversal"
category: "Parkour"
sidebar: "Part 5: Vault Variants"
image: /blog/pseudo-parkour-clips-c.jpg
outline: deep
tags: [UE5, Parkour, Motion Warping, GAS, Multiplayer, Animation]
---

# Parkour, Part 5: Random Vault Animations in a Predicted UE5 Move Without Desync: a Server-Owned Roll Replicated to the Owner, Sent Back in the Target Data, and Weighted Montage Variants in a Data Asset

PSEUDO's parkour moves started out on placeholder clips. In this pass I swapped in clips from a free animation library for the mantle and the ladder, and gave the vault a second animation so it doesn't look the same every time. Picking a random clip is the part that needs care in multiplayer. The owning client predicts the vault and starts its montage before the server has heard about it, so the server can't pick the clip afterwards, and a client-side `FRand()` would let the owner and the server play different clips. My answer: the server keeps a random byte, replicates it only to the owning client, the client sends that byte back with the move, and both sides turn it into a clip the same way. In the test, 20 of 20 vaults played the same clip on host and client.

<figure>
  <img src="/blog/pseudo-parkour-clips-c.jpg" alt="The character in the middle of a 2 m air-grab mantle, knee on top of the block, using the new library climb-up." loading="lazy">
  <figcaption>The air grab on the 200 cm lane, frozen 1.15 s into the montage: the library climb-up, knee on the top.</figcaption>
</figure>

This builds on the earlier parts: the [mantle with two warp windows](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check), the [ladder rail](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail) and the [vault](./2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback). No new moves were added here.

## Who picks the clip in a predicted move

The vault runs as a gameplay ability. The owning client finds the wall, builds a move (tag, end point, yaw), starts the montage at once and sends the move to the server as target data. The server re-scans, checks the move and plays the montage, and that montage replicates to everyone else.

With one clip there is nothing to agree on. With two, I considered three places to make the choice:

- **The client rolls.** It is simple, but the server has no way to reproduce the roll, and a client could pick whatever it likes.
- **The server rolls when the move arrives.** By then the owner has already started a clip without knowing the answer, and the two choices can differ.
- **The server rolls ahead of time and gives the owner the result.** The owner uses a value the server chose and already knows. This is what I built.

The traversal component on the character holds a replicated `VariantRoll` byte, replicated to the owner only. The server sets it at `BeginPlay` and again after every move it starts:

```mermaid
sequenceDiagram
  participant C as Owning client
  participant S as Server
  participant P as Other machines
  S-->>C: VariantRoll = 185 (owner only)
  C->>C: vault found, Move.VariantRoll = 185, pick clip -> Vault B
  C->>S: target data (tag, end, yaw, roll 185)
  S->>S: validate move, pick clip (roll 185) -> Vault B, roll again
  S-->>P: montage replicates (Vault B)
  S-->>C: VariantRoll = 102 (next vault)
```

In code, the roll goes in on the client and comes out of the move on both sides:

```cpp
// ActivateAbility, locally controlled
Move.VariantRoll = Traversal->GetVariantRoll();
SendMoveToServer(Move);   // Data->VariantRoll = Move.VariantRoll
StartMove(Move);

// StartMove
UAnimMontage* Montage = PawnData->FindTraversalMontage(Move.MoveTag, Move.VariantRoll);
if (bServer)
{
    Traversal->SetProxyMove(Move);
    Traversal->RollVariant();   // the next move with variants gets a new pick
}
```

One case looked risky at first: the player vaults twice in quick succession, before the new roll has reached the client. That still agrees, because the client sends whatever roll it used. The server picks from the roll in the message, not from its own current value. The cost is that two quick vaults can get the same clip, and for a cosmetic choice that's fine.

## Weights in the pawn data

The choice from a roll is a weighted pick that every machine computes identically:

```cpp
// Roll 0-255 -> a point in [0, Total): the same roll gives the same clip on every machine
float Pick = (static_cast<float>(Roll) + 0.5f) / 256.f * Total;
for (const FPseudoTraversalVariant& Variant : Found->Variants)
{
    const float Weight = Variant.Montage ? FMath::Max(Variant.Weight, 0.f) : 0.f;
    if (Weight <= 0.f) { continue; }
    Last = Variant.Montage;
    if (Pick < Weight) { return Variant.Montage; }
    Pick -= Weight;
}
```

The variants live in the pawn data asset as a map from move tag to a list of (montage, weight). Right now the vault has two entries at 1 : 1. A weight of 0 turns a clip off, and a move with no entry in the map plays its single montage as before, so the mantle and the ladder didn't change.

## Using library clips as they are

The second half of this pass was the clips themselves. The library is made for the UE5 Mannequin, so the clips were retargeted to my Paragon-based skeleton, and the new assets reference only that skeleton, not the library folder.

**Mantles are whole clips, cut and sped up.** I first thought about splicing the old start of the move onto the library's climb-up, but montage segments don't blend, so the joint would pop. The library's hand plant is close to the old one, so I used each clip whole and trimmed it to fit the existing triggers:

- The low mantle (a ground press for ledges 50 to 130 cm high) is the library's 1 m clip from 0.10 s, at 1.25x.
- The high mantle (an air grab) is the library's 2 m clip **from 0.80 s**, at 1.3x. That clip is a standing jump-and-reach. At 0.80 s both hands are already on the top and the root is 160 cm below it, which is where the air grab finds a ledge, 135 to 175 cm above the feet. So the jump and the reach are skipped, and the pull and climb-up play.

I rebuilt both montages in place under the same names, so the pawn data, the tests and the ladder's top clips didn't need changes. The two [motion warping](https://dev.epicgames.com/documentation/unreal-engine/motion-warping-in-unreal-engine?lang=en-US) windows from Part 1 stayed: start to hand contact toward the ledge, then contact to the end point. I measured the new warp points from each clip (the edge is 5 cm in front of the wrist, the top is where the root ends).

**The ladder clips climb with the pelvis.** The library's ladder clips stand in place and move the pelvis instead of the root: in the climb-up clip the pelvis rises from 136 to 409 cm over 7.2 s. On my ladder the capsule does the rising, on a rail, so the clip must not rise as well. I took the straight-line rise out of the pelvis track and kept the bob within each stroke. The library has a real climb-down clip (the old pack only had the climb played backward), and I moved it to the climb-up clip's height. The play rate is 4.75x, which is the ladder speed (180 cm/s) divided by the clip's own 37.9 cm/s. The grip curves that drive the hand IK come from the clip: a hand slower than 20 cm/s is on a rung.

<figure>
  <img src="/blog/pseudo-parkour-clips-01.jpg" alt="The character climbing a 400 cm greybox ladder, arms and shoulders from the library clip, hands on the rungs." loading="lazy">
  <figcaption>Climbing the 400 cm ladder, frozen mid-stroke: library arms and shoulders, with the hands held on the rungs by IK.</figcaption>
</figure>

I also added an optional `Idle` section to the ladder montage. Standing still on the rail now plays the library's rest pose at rate 1. Before, it froze the running stroke. A montage without that section keeps the old behavior:

```cpp
else if (Along < -HeldMovingSpeed) { Section = SectionBack; }
else if (Montage->IsValidSectionName(SectionIdle))
{
    Section = SectionIdle;
    Rate = 1.f;
}
```

The second vault clip is the library's one-handed vault (right hand on the top), from 0.07 s at 1.25x, with its own two warp windows.

## Testing on a listen server with a client

All of it ran in one scripted queue on the parkour gym map, on a listen server with one client, because the harness needs both worlds:

| Set | Cases | Pass | Numbers |
|---|---|---|---|
| Low mantle (50 / 100 / 130 cm, run-in) | 8 | 8 | feet 1.3 to 1.7 cm above the top; left hand at contact 4.6 to 4.8 cm behind the edge |
| High mantle (air, 150 / 200 / 230 cm) | 6 | 6 | feet 1.8 to 1.9 cm above the top; hands 3.9 to 6.5 cm behind the edge |
| Vault (several heights and depths, air, run-in, lower landing; host and client) | 20 | 20 | first clip 9 times, second clip 11 times; same clip on both machines 20 of 20; end point server vs. client 0.0 cm |
| Ladder (every way on and off, host and client) | 20 | 20 | planted-hand slip at most 22.7 cm (top, going down) |

There were no server rejections. Each vault start logs the clip and the roll on the server, for example `start Traversal.Vault (AM_TB_Vault_B, roll 185)`, which made the 20 of 20 count easy to check.

## Adding random variants to your own predicted move

1. Don't call a random function on the client or roll on the server after the fact. Keep a server-owned random value on a component, replicated with `COND_OwnerOnly`.
2. The client copies that value into the move and sends it with the activation (target data, or whatever your move RPC is).
3. Map the value to a clip with a pure function of (tag, roll, weights) that both sides run. Keep the weights in data.
4. The server picks from the roll it received, then rolls a new one.
5. Log the chosen clip and the roll on both sides and count mismatches over a few dozen runs.
6. If you replace a montage, rebuild it under the same name so references don't move, and re-measure the warp points from the new clip.

## Still open

- The ladder clips play at 4.75x to match 180 cm/s, so one stroke takes 0.25 s. If that looks hurried, the ladder speed will come down.
- Stopping mid-stroke jumps to the rest pose because montage sections don't blend. The hand IK keeps the hands on the rungs, but the body pops slightly.
- The ladder's top exit and top entry still use the old high-mantle clip, so getting off at the top looks different from the new climb-up.
- The second vault at a 60 cm wall still needs a visual check: the clip's wall is 88 cm high, so the warp lowers the body 28 cm.

Previous: [Part 4, the vault](./2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback). Next: [Part 6, ledge hang and pole climb](./2026-12-21-pseudo-parkour-ledge-hang-pole-climb-scanned-rail).
