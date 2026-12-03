---
title: Toy Claw
description: "A 3D claw-machine game you can play in the browser. Real physics, free four-way claw control, five modes, daily missions, unlockable machines and a 15-toy collection. Built with Unity 6 (URP) for the web and Android."
outline: deep
---

# Toy Claw

*Unity 6 · URP · WebGL and Android* · [Play in the browser](/arcade/toy-claw)

Toy Claw is a claw machine with real physics. The toys pile up, lean on each other and slide off the claw on the way to the chute, the same way they do in an arcade. Move the claw over a toy as long as you like, press **GRAB**, and the claw goes all the way down, closes, and carries whatever it caught to the chute.

<figure class="clip">
  <video src="/projects/toy-claw-1.mp4" poster="/projects/toy-claw-1-poster.jpg" autoplay muted loop playsinline preload="metadata" aria-label="Toy Claw, recorded in the web build on this site."></video>
  <figcaption>Toy Claw, recorded in the web build on this site.</figcaption>
</figure>

## How to play

| Input | Action |
|---|---|
| **INSERT COIN** / `Space` | Start a play |
| Hold the arrow pad / arrow keys / `WASD` | Move the claw, in any direction, as often as you like |
| **GRAB** / `Space` / `G` | Drop the claw where it is |
| **POWER GRIP** / `L` | Use a Power Grip charge on this play (before GRAB) |
| **NUDGE** / `N` | Shake the machine once per play (before GRAB) |
| `Esc` | Menu |

![A play in progress: the claw over the toy pile, the move pad and GRAB at the bottom, NUDGE and POWER GRIP above them](/projects/toy-claw-1.jpg)

You have 30 seconds to aim; after that the claw grabs on the spot. Each play shows its grip strength on a gauge as the claw goes down. A weak grip can still pick a toy up, but it is more likely to lose it on the way to the chute. Your very first play, and the play after eight misses in a row, almost always comes up with a toy.

**Power Grip** is a limited skill. It locks the grip at full strength and lets the claw hold a toy that only one finger caught. You start with three charges and get one back every five misses. **Nudge** is free once per play: it rocks the cabinet to loosen a pile that has settled badly.

## Modes

![The main menu: Classic, Challenge, Daily, Time Attack, Zen, Collection and Missions](/projects/toy-claw-2.jpg)

- **Classic** uses coins. You start with 10, and one comes back every three minutes up to 10. New toys pay coins.
- **Challenge** has ten goals, such as "Win 2 toys, no Power Grip" or "Win the Unicorn". Each attempt costs one coin, and the tries inside it are free. Clearing one unlocks the next and pays coins or Power Grip charges the first time. Replays of a cleared challenge are for fun and don't count toward the collection.
- **Daily** is today's machine: five free plays a day, with three featured toys picked from the date, the same for everyone. Catching a featured toy pays three extra coins.
- **Time Attack** costs one coin and gives you 90 seconds of free plays. Your score is the number of toys you win, and your best score is kept.
- **Zen** is free play with no records, for when you just want to work the claw.

## Collection, missions and machines

There are 15 toys in four rarities: six Common, six Rare, two Epic and one Legendary (the Unicorn). Rarer toys are scarcer in the machine. The first catch of each toy pays coins, and the third copy turns it gold.

Every day brings three **missions** (play a few rounds, win a Rare toy, nudge the machine and so on) that pay coins, and a daily bonus that adds a Power Grip charge on the seventh day in a row. Filling the collection unlocks three more **machines** with their own colours and music: Ocean at 25%, Berry at 50% and Mint when you catch the Unicorn. Pick one in Settings.

The game is in English and Korean, and has four UI themes. Your coins, collection and progress are saved in this browser only. Like the other games on this site, it sends anonymous play counts (challenge cleared or failed, Time Attack scores, prizes won), described in the [Privacy Policy](/privacy-policy).

## Credits

3D models, textures, music and sound effects: ithappy, *Claw Machine Free – Low Poly 3D Models Pack*. Game code, balance and UI: devcol.
