---
title: "Hit Feedback in UE5 Multiplayer: Which Machine Plays the Flash, Rumble, Sound and Hit Marker, a Marker Confirmed From PostGameplayEffectExecute, and a Recoil Kick That Leaves Aim Alone"
description: "How I added a body flash, controller rumble, hit and kill sounds, a server-confirmed hit marker and a visual fire kick to a UE5 GAS listen-server action game: deciding which machine plays each signal, keeping a status overlay under the flash, rumble that never stacks and ignores time dilation through a ForceFeedback tag, a marker sent from the health attribute set only when damage really landed, a recoil that punches FOV instead of pitch, and a host that saw none of it for its own shots."
date: 2026-11-30
workedOn: 2026-11-05
publishAt: 2026-11-30
track: "Combat"
category: "Build Logs"
sidebar: "Hit Feedback Signals"
image: /blog/pseudo-hit-feedback-c.jpg
outline: deep
tags: [UE5, GAS, Multiplayer, Game Feel, Force Feedback, UI]
---

# Hit Feedback in UE5 Multiplayer: Which Machine Plays the Flash, Rumble, Sound and Hit Marker, a Marker Confirmed From PostGameplayEffectExecute, and a Recoil Kick That Leaves Aim Alone

PSEUDO already had hitstop, a predicted hit cue, camera shakes, hit reactions and damage numbers. This pass filled the gaps: a white flash on the body that was hit, controller rumble, hit and kill sounds, a hit marker on the crosshair, and a small visual kick when you fire. Each of these is simple on its own. In a networked game the work is deciding where each one runs: on the attacker's machine at once, on every machine, or only after the server agrees the hit happened. In short: things that make your own attack feel solid play on the predicted hit; the marker that tells you the hit counted waits for the server; recoil must not touch the camera rotation if you aim from the camera. Along the way I found that the listen host had no hit feedback at all for its own shots.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-hit-feedback-c.jpg" alt="Flash, sound and rumble play on the predicted hit; the hit marker waits for the server's confirm." loading="lazy">
  <img class="img-dark" src="/blog/pseudo-hit-feedback-c-dark.jpg" alt="Flash, sound and rumble play on the predicted hit; the hit marker waits for the server's confirm." loading="lazy">
</figure>

The predicted hit cue and hitstop this builds on are explained in [Witch Time in UE5 Without Slowing the Player](./2026-11-16-pseudo-time-dilation-lock-on-hitstop), and the hit detection itself in [Melee Hit Detection in UE5 With GAS Target Data](./2026-11-14-pseudo-melee-hit-detection-build).

## A map of who plays what

| Signal | Plays on | Triggered by |
|---|---|---|
| Body flash (overlay material, 65 ms) | every machine | the hit cue, melee and ranged, not on a shielded hit |
| Rumble, light or heavy | the attacker's machine | the hit cue when the attacker is the local player; the tier follows the hit's hitstop tier |
| Rumble, hit taken | the hit player's machine | the hit cue on a locally controlled victim |
| Kill rumble and kill sound (2D) | the attacker's machine | the server's confirm, when it was a kill |
| Hit sound (3D, at most 4 at once) | every machine | the hit cue, not on a shielded hit |
| Hit marker and kill marker | the attacker's crosshair | the server's confirm only |
| Fire kick (crosshair jump and FOV punch) | the shooter's machine | each of your own bullets, not grenades |

```mermaid
flowchart LR
    A[Attacker detects a hit] -->|predicted cue| B[Own machine: flash, hit sound, rumble]
    A --> S[Server validates, applies damage]
    S -->|cue to others| C[Other machines: flash, hit sound, hit-taken rumble on a player]
    S -->|health set: damage landed| D[Client RPC to the attacker: hit, kill?]
    D --> E[Attacker HUD: marker or kill marker]
    D -->|kill| F[Kill sound + kill rumble]
```

All of it lives in one world subsystem. That gives one place for the console variables that scale each signal (`pseudo.Feedback.FlashScale`, `RumbleScale`, `SoundScale`, `MarkerScale`, `FireKickScale`, 0 turns one off) and for the transient objects the signals share: the sound concurrency, the attenuation, the rumble effects. Being per world also means the host and client windows in a PIE session each keep their own marker and kick state.

## A flash that gives the status overlay back

The flash is a dynamic material instance placed in the skeletal mesh's overlay material slot for 65 ms. This slot is already in use: enemies show their Burn, Slow or Poison look as an overlay in the same slot (described in [the status effects post](./2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh)).

So the flash remembers what was there and puts it back, with two details. It takes the previous overlay off only if the slot still holds its own flash. If the status look changed the overlay during those 65 ms, the new status overlay wins and nothing is restored over it. And it keeps the previous overlay with a strong reference, because while the flash covers it, that status material instance has no other owner and the garbage collector could free it.

```cpp
// Start: one instance per body; the overlay under it is kept with a strong reference
Flash.Previous = Mesh->GetOverlayMaterial();
Flash.Flash = UMaterialInstanceDynamic::Create(Material, Mesh);
Mesh->SetOverlayMaterial(Flash.Flash);

// End: only our own flash is taken off; an overlay set meanwhile stays
if (Mesh && Mesh->GetOverlayMaterial() == Flash.Flash)
{
	Mesh->SetOverlayMaterial(Flash.Previous);
}
```

Each flash creates its own instance on the mesh that was hit, and in the tests a second enemy's overlay never changed. The flash is timed on the game's real-time ticker instead of a world timer, the same rule hitstop follows: slow motion must not stretch it.

The timing needed one correction. With the setting at 0.08 s, flashes measured 96 to 111 ms, because a flash ends on the first frame after its time is up. I lowered the setting to 0.065 s, and melee flashes then measured 75 to 92 ms on both machines with either player attacking. Two pistol bullets 65 ms apart chain into one longer flash of 137 to 156 ms, which I kept.

## Rumble that replaces itself and runs on real time

Each tier (light, heavy, hit taken, kill) is a transient `UForceFeedbackEffect` played with `ClientPlayForceFeedback` and two parameters that do the work:

```cpp
FForceFeedbackParameters Params;
Params.Tag = RumbleTag;  // one running hit rumble at a time: a new one replaces it
Params.bIgnoreTimeDilation = true;
PlayerController->ClientPlayForceFeedback(Effect, Params);
```

With a tag set, the engine removes a running effect with the same tag before adding the new one. Fast hits therefore never pile up into one long buzz. In the test, six rapid presses and four direct calls in one tick never left more than one hit rumble running, on host or client. `bIgnoreTimeDilation` keeps the rumble on real time: under `slomo 0.2`, the 0.25 s kill rumble ended after 0.233 s of real time on both worlds instead of about 1.25 s.

The tier follows the hit's hitstop tier, one tier per combo node. That exposed a data gap I left as is for now: the first heavy attack has a light hitstop, so it rumbles light.

## Sounds that stay readable in a crowd

The hit sound is spatialized: full volume within 400 cm, falling off to 3600 cm, so a fight across the room is not heard at full volume. All hit sounds share one concurrency group of 4 that stops the oldest. With area attacks and shotgun volleys hitting several targets at once, that keeps them readable instead of stacking. The kill sound is 2D with its own group of 2. In the test, ten hit sounds at one spot left four playing, and five kill sounds left two. The sounds themselves are synthesized placeholders until real recordings exist.

## A marker only for hits the server applied

The flash, sound and rumble play at detection, on the predicted cue, so the attack feels immediate. But only the server knows whether the hit went through. The marker is the one signal that should mean "that counted", so it waits for the server.

The confirm comes from the health attribute set's `PostGameplayEffectExecute`, which runs on the server when damage was actually applied. It skips periodic effects (status damage over time) and self damage, finds the attacking player from the effect context, and calls an unreliable client RPC on that player's controller:

```cpp
if (Data.EffectSpec.GetPeriod() <= 0.f)
{
	APseudoPlayerController* AttackerPC = PseudoHealth::FindAttackingPlayer(Data.EffectSpec.GetContext());
	if (AttackerPC && AttackerPC->GetPawn() != ASC->GetAvatarActor())
	{
		AttackerPC->ClientConfirmHit(NewHealth <= 0.f, AssetTags.HasTag(PseudoGameplayTags::Damage_Type_Ranged));
	}
}
```

Finding the attacker takes a few steps: a grenade's damage is traced back to its instigator, a player state to its pawn. A companion's hit has an AI controller, so it gets no marker. The RPC is unreliable because the marker is cosmetic and a lost one does no harm.

The marker is drawn by the ranged HUD widget, for melee hits too, since that widget is always ticking and a kill confirm is useful in melee. One setting turns melee markers off.

The useful test was a cheat that sends a duplicate bullet, which the server rejects as too fast. The predicted cue still played for it on the client, but the confirm count went up by one, not two, so only the real hit drew a marker. A shotgun volley produced one confirm. On a client shot, the server log line for the confirm and the client's "confirmed by the server" line came 2 ms apart in the same PIE session, and the marker faded out after 0.15 s (kill marker 0.35 s).

## A recoil kick that cannot move the aim

Shots aim from the camera view (`GetPlayerViewPoint`). A recoil that pitches the camera or plays a camera shake would move where the next bullet goes. So the fire kick is purely visual: the crosshair glyph jumps and scales up, and the camera FOV punches out by 1 degree for 0.1 s, all set after the bullet's aim was read. Changing the FOV leaves the center ray where it was.

To check it, I logged the control rotation over 180 ticks of firing: one value the whole time. With the kick on and off, the client's heavy machine gun hits landed within 1 to 2 cm of each other, and host basic shots were identical to the centimeter.

## The listen host had no hit feedback for its own shots

Testing turned up a bug that was already there before this work. When the host shot something, its own machine logged only that the server's hit cue was skipped because the attacker had predicted it. But the host never played a predicted cue for its ranged hits. The predicted-cue path only ran for remote clients; the server's copy of the cue skips the attacker's machine to avoid doubles. So the host got no hit cue at all for its own shots, and with it no flash, sound or rumble (and no ranged hit marks).

The fix was to play the predicted cue in the host branch of the fire code too. After it, the host logged the flash, the hit sound, the light rumble and the predicted cue, the server copy was skipped, and the client got the cue from the server. Damage per basic hit stayed 6.4.

If your game uses "predicted on the attacker, skipped there by the server", check the listen host as an attacker specifically. It is both the attacker's machine and the server, and it is easy for it to fall between the two branches.

## Where the numbers ended up

| Signal | Value |
|---|---|
| Hitstop, light / heavy (unchanged) | 0.06 / 0.12 s |
| Body flash | 65 ms setting, 75 to 92 ms measured |
| Rumble strength, light / heavy / kill / taken | 0.25 / 0.6 / 0.8 / 0.5 |
| Rumble length, light / heavy / kill / taken | 0.08 / 0.15 / 0.25 / 0.15 s |
| Hit sound voices | 4 |
| Marker, hit / kill | 0.15 / 0.35 s |
| Fire kick | 0.1 s, +1 degree FOV, 6 px and 1.25× crosshair |

All of them are in a project settings section, so they can be tuned without code. What could not be judged in a test: the three placeholder sounds, and rumble strength on a real pad.

## Adding the same signals to your game

- **Write down which machine plays each signal** before building any of them. Feedback for your own attack: predicted, on your machine. Feedback for others: from the server's cue. Feedback that means "it counted": after the server applies the damage.
- **Send the hit confirm from where damage is applied** (`PostGameplayEffectExecute` on the health set in GAS), skip periodic and self damage, and use an unreliable client RPC.
- **Share the overlay slot carefully.** Restore the previous overlay only if the slot still holds yours, and keep a strong reference to what you covered.
- **Give hit rumble a `ForceFeedback` tag** so a new hit replaces the running one, and set `bIgnoreTimeDilation` if you have slow motion.
- **Cap hit sounds with one concurrency group** and spatialize them.
- **If you aim from the camera, keep recoil off the camera rotation.** An FOV punch and a crosshair kick read as recoil without moving the aim.
- **Test the listen host as an attacker.** Predicted-cue logic often covers the remote client and the server copy, and misses the host.

Related: the camera kick for the player who gets hit is in [A UE5 Camera Shake for Hits Taken That Feels Like Weight, Not Jitter](./2026-12-03-pseudo-hit-taken-camera-shake-kick-direction).
