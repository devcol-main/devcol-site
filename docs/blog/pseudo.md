---
title: "PSEUDO"
description: "Overview of PSEUDO, a solo Unreal Engine 5 stylish action RPG built around a 2d6 dice mechanic: the idea, the design rules, how the code is organized, and where every DevLog and debugging note lives."
outline: deep
---

# PSEUDO

PSEUDO is a stylish action RPG with a multiplayer Hyper TPS mode, built solo in Unreal Engine 5.8 with C++. It's the project I'm building right now, and the one I plan to take to a Steam release.

The design philosophy I wrote at the top of the planning doc is "Dopamine Driven Design": the fights should feel good moment to moment, and the dice should make that feeling spike at the right times.

## The name

PSEUDO is *pseudo-random* and *pseudo-reality* at once. The logo is written **PSEUd0**: the `d` is dice notation, and the `0` is a zero, so `d0` reads as a die with no faces. You can roll it all you like and there's nothing to land on.

That's also a plain technical fact. A computer's random number is pseudo-random, and with the same seed it gives the same result every time. The game's question comes out of that:

> *The result was already decided. Did you still roll?*

I'm not trying to answer it. The game asks, and neither choice at the end is marked as the right one.

## The core mechanic: skill and luck

> **Skill earns you the chance to roll. Luck decides the result.**

Every roll is **2d6**. I picked two dice over one because the sum clusters around 7, so luck pushes you around less, and a bonus that shifts the result feels like effort paying off.

| Sum | Result | Chance |
|---|---|---|
| 2 | Critical failure | 2.8% |
| 3–5 | Failure | 25% |
| 6–8 | Normal | 44.4% |
| 9–11 | Success | 25% |
| 12 | Critical success | 2.8% |

- **Doubles** (both dice the same) add a bonus effect. That's a 1 in 6 chance, a small hit of reward that comes often. Double sixes are 1 in 36.
- **Dice are charged, not timed.** You hold up to three stored dice (pips), and only perfect play fills them: a perfect dodge, a perfect parry or an on-beat combo input. That's the link between skill and luck: better play means more rolls.
- **One roll key, three types.** Attack buffs you, Curse debuffs an enemy, Guard protects you. A second key cycles between them, and holding the roll key spends all three pips on an All-in roll that applies to every type at once.
- **The first roll is scripted as a critical success**, so the player sees the best case before anything else.
- **Bad rolls can be turned around.** A failure comes with a short Reversal challenge that flips the penalty into a bonus, and failures build a visible stack that raises Luck and, at a set count, guarantees a critical success.

The full rules, with the odds and the reasoning, are on the wiki's [Dice](/wiki/pseudo/systems/dice) page.

There are two difficulties. *Story* guarantees at least a Normal result. *Real* lowers the odds of good results, strips most of the UI down to the dice faces, and gives enemies dice too.

## The shape of the game

The game splits into two kinds of places, with two characters:

- **The hub** is a small world, not an open one, where you play the main character (MC). It holds decorating, a shop, stage portals, and a portal for re-challenging bosses.
- **The stages** are where you play the sub character (SC), the avatar the MC uses to log in. The tutorial teaches by level design with no text. Stage 1 is melee only, Stage 2 is ranged only, and Stage 3 allows both with weapon switching. Bosses have breakable parts, shields over those parts, and a mechanism you have to disable before you can hurt them.

The multiplayer mode is a **dice arena**, a Hyper TPS match where every round, all players roll to change the rules (low gravity, one-shot kills, infinite magazines).

I'm leaving the story's turns out of this page on purpose.

## In the build so far

Screenshots from the current build, each taken while one of the systems below was being built. Each links to the page that explains it.

<div class="shot-grid">
<figure>
  <img src="/blog/pseudo-dice-hud-02.jpg" alt="An All-in roll of 6 and 6: a centre banner reads ALL-IN 6 + 6, CRITICAL SUCCESS x DOUBLE." loading="lazy">
  <figcaption>An All-in roll: 6 + 6, critical success and a double. <a href="/wiki/pseudo/systems/dice">More</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-glitch-time-01.jpg" alt="The game in Glitch Time: green tinted screen with scanlines and an afterimage of the player." loading="lazy">
  <figcaption>Glitch Time, the slow motion after a perfect dodge. <a href="/wiki/pseudo/systems/defense">More</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-scan-02.jpg" alt="The scan wave: the floor and walls in a teal halftone, enemies in a pale outlined look." loading="lazy">
  <figcaption>The pet drone's scan wave, which outlines enemies. <a href="./2026-11-25-pseudo-pet-drone-scan-custom-stencil-post-process">More</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-training-map-02.jpg" alt="Inside the boss arena: the boss close to the camera, its health bar at the top of the screen." loading="lazy">
  <figcaption>Rampage, the Stage 1 boss, in the combat test map. <a href="/wiki/pseudo/systems/rampage">More</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-level-metrics-1.png" alt="Overview of the gym map in the Unreal editor: gap lanes, a staircase of height blocks, steps and ramps." loading="lazy">
  <figcaption>The gym map used to measure jump and movement numbers. <a href="/wiki/pseudo/systems/level-metrics">More</a></figcaption>
</figure>
<figure>
  <img src="/blog/pseudo-dice-hud-01.jpg" alt="Gameplay view with the dice panel in the lower right: die type ATTACK, next type CURSE, three pips and the ALL-IN gauge." loading="lazy">
  <figcaption>The dice panel: current type, next type, pips and the All-in gauge. <a href="/wiki/pseudo/systems/dice">More</a></figcaption>
</figure>
</div>

## Design rules I'm holding myself to

- **One default camera.** Switching weapons doesn't switch the camera. A special camera can take over for a specific mechanic and then hands back to the default.
- **One SC, with the stage deciding the rules.** There's no second playable character. Each stage allows or blocks a weapon mode, which also fits the theme: the game sets the rules.
- **No real money anywhere near the dice.** Gambling-style mechanics stay in-game only.
- **Don't send color as the only signal.** Wherever a color means something, a count, size, sound, or icon says it too.

## How the code is organized

The full write-up is the framework doc in the repository. The decisions that shape everything else:

- **The Ability System Component and the attribute sets live on the PlayerState**, not the pawn, so they survive pawn swaps. Enemies own their own ASC. Attributes are grouped into sets by the rules they share: primaries, health, combat stats, resistances, status buildup, and Luck on its own so the luck system can grow. The full list is on the wiki's [Stats and Level](/wiki/pseudo/systems/stats-and-level) page.
- **One player character class for both MC and SC.** The differences live in a `UPseudoPawnData` data asset, not in subclasses.
- **Input goes through GameplayTags.** Enhanced Input actions map to `InputTag.*` tags, which feed the ability system.
- **Single player is a listen server with one player.** I'm designing for server authority and replication from the start, so the multiplayer mode isn't a rewrite later.
- **Dice rolls are a seeded random stream**, and their results are applied as SetByCaller Gameplay Effects.
- **Numbers live in spreadsheets.** Stats, skill values, monsters, and drops are written in Excel/CSV and imported as DataTables. DataAssets hold asset references and structure, and the two connect through row IDs.
- **Lyra is an architecture reference only.** I read it to see how responsibilities are split, and I don't use its project, characters, or assets.
- **Animation logic is in C++** (`UPseudoAnimInstance`), with a thin Animation Blueprint per skeleton and Linked Anim Layers per weapon mode. The SC is Paragon Twinblast with a MetaHuman face. Melee animations come from Paragon Kwang, retargeted to Twinblast once, offline.

## Reading order

Each group is folded; open the one you want.

::: details DevLogs

- [Git Setup for a UE5 Project Before the First Push](./2026-10-11-pseudo-git-setup)
- [Planning a First Steam Release Backwards: Fees, Waiting Periods and Fixed Dates](./2026-10-22-pseudo-steam-release-backwards)
:::

::: details Debugging notes

- [Why WASD Did Nothing: A Player Controller with Tick Turned Off](./2026-10-13-pseudo-player-controller-tick-blocks-input)
- [Air Control 0.05: Why My Character Couldn't Change Direction After a Jump](./2026-10-16-pseudo-air-control)
- [A Greatsword at the Hip and Swings That Hit Nothing: Paragon Bone Names and UE5 Hit Detection](./2026-10-19-pseudo-greatsword-grip-and-hits)
- [The Server Never Swapped: Ending a LocalPredicted GAS Ability Too Early in UE5](./2026-10-19-pseudo-predicted-weapon-swap)
- [Two UE5 Bugs from the First Enemy: A Spring Arm That Jerked the Camera and an AI Controller with Tick Off](./2026-10-20-pseudo-first-enemy-camera-and-facing)
- [Hits That Only Landed When the Host Was Watching: Bones That Don't Refresh on a UE5 Listen Server](./2026-10-20-pseudo-offscreen-enemy-hits)
- [A Guard That Never Let Go: WaitInputRelease in UE 5.8](./2026-10-20-pseudo-guard-input-release)
- [The Hit Cue That Was Never Registered: GameplayCueName and a Blueprint Child](./2026-10-20-pseudo-hit-cue-never-plays)
- [Start Pressed, Nothing Moves: FInputModeUIOnly Survives OpenLevel in UE5](./2026-10-22-pseudo-menu-start-no-control)
- [A Red Lumen Warning on an Empty Menu Map: Exposure, Cached Lighting and Why I Turned Lumen Off](./2026-10-22-pseudo-menu-lumen-exposure-warning)
- [A Groggy Gauge That Never Filled: A UE5 Data Asset Where 0 Means Off and the Log Says Nothing](./2026-10-23-pseudo-player-groggy-never-triggers)
- [A Lock-On That Waited for the Release: Moving a UE5 Input Tap Decision to the Press](./2026-11-01-pseudo-lock-on-click-on-press)
- [A Coat That Shattered Only After a Fresh Spawn: Chaos Cloth Anim Drive in UE5, and the Test That Hid It](./2026-11-01-pseudo-coat-shards-anim-drive)
- [The Coat Wasn't Clipping, the Idle Was: Telling Chaos Cloth from Animation in UE5](./2026-11-01-pseudo-coat-through-thigh-relaxed-idle)
- [Three Foot Bugs That Weren't Foot IK: A Sunken Idle Foot, a Dragging Dash Leg and UE5 Foot Placement](./2026-11-02-pseudo-idle-foot-sink-dash-leg-drag)
- [The Pistols That Wouldn't Fire: A Bug I Couldn't Reproduce and the Auto-Stow It Pointed To](./2026-11-03-pseudo-pistols-wont-fire-after-swap)
- [Switch Ammo, Press Fire, Nothing Happens: Three UE5 GAS Bugs Behind One Report](./2026-11-04-pseudo-ammo-switch-lost-presses)
- [The Gun Dipped on Every Ammo Switch: UE5 Montages Blend In From the Slot, Not the Screen](./2026-11-04-pseudo-ammo-switch-gun-dip)
- [My Safety Net Ended Healthy Shots: Montage_IsPlaying and the Blend-Out](./2026-11-04-pseudo-fire-blend-out-false-stuck)
- [Knocked Back With Pistols Out: An Aiming Torso, Foot IK and a UE5 Hit Reaction Fix That Took Two Rounds](./2026-11-04-pseudo-pistol-knockback-broken-legs)
- [Bringing Back the Dash Pose: A Longer Montage Blend-Out That Ended the UE5 Dash Ability Early](./2026-11-05-pseudo-dash-pose-blend-out-cuts-dash)
- [A Beam That Started Off the Gun: Stale Bones on Off-Screen Remote Players in UE5](./2026-11-05-pseudo-remote-shot-stale-muzzle)
- [Distortion Effects That Drew Nothing: r.RefractionQuality and Medium Scalability](./2026-11-05-pseudo-distortion-effects-draw-nothing)
- [A Dash That Cut the Player in Half: A Niagara Refraction Ribbon Edge-On to the Camera](./2026-11-05-pseudo-dash-distortion-cuts-body)
- [A Niagara Burn Effect With No Flames, and a Re-Activate That Crashed the UE5 Editor](./2026-11-05-pseudo-burn-status-recursion-crash)
- [The Same Trap From the Front: A Niagara Refraction Trail That Erased the Attacker's Torso](./2026-11-05-pseudo-sword-distortion-cuts-body-front)
- [Two Enemies Nothing Could Hurt: Meshes With No Physics Asset in UE5](./2026-11-06-pseudo-buff-enemies-no-physics-asset)
- [A Status Look the Client Never Showed: Replicated Gameplay Tags That Arrive Before BeginPlay](./2026-11-07-pseudo-status-look-missing-on-client)
- [A Hitch That Always Hit at 61 Seconds: UE5 Garbage Collection, Not the Content on Screen](./2026-11-12-pseudo-gc-hitch-at-61-seconds)
- [A Raised Arm Tears the Coat, Aiming Up Fades the Body: Two UE5 Causes Behind One Clipping Report](./2026-11-15-pseudo-grenade-aim-coat-shoulder)
- [UE5 Enemy Melee That Whiffs on a Standing Player: AI MaxRange and Facing vs. Where the Clip's Weapon Lands](./2026-11-15-pseudo-boss-swing-whiffs-reach)
- [UE5 Ragdoll Launches Into the Air on Death: Montage Auto Blend-Out, Unlimited Depenetration and Joints That Start Apart](./2026-11-20-pseudo-ragdoll-launch-on-death)
- [A Large UE5 Enemy That Twitches While Strafing: Detour Crowd MaxAgentRadius and the Braking Frame](./2026-11-20-pseudo-detour-crowd-max-agent-radius-jitter)
- [UE5 Ragdoll Corpses That Jump Seconds Later or Climb a Slope: Ragdoll Self-Collision, Joint Limits and a Death Pose Inside the Ground](./2026-11-22-pseudo-ragdoll-corpse-jumps-climbs-slope)
- [UE5 AI That Hitches While Walking: StopMovement Resets Velocity, a Random EQS Pick Reverses the Strafe, and Unsmoothed Blend Space Inputs](./2026-11-22-pseudo-ai-stopmovement-velocity-reset-hitch)
- [A Dead Player Stands Up When the UE5 Death Montage Ends: a Parked Section End and Two Touching Anim Segments](./2026-11-22-pseudo-death-montage-stands-up-touching-segments)
- [A Low-Health Heartbeat That Plays but Can't Be Heard in UE5: 98 % of the Energy Below 150 Hz, and How to Meter the Real Output](./2026-11-22-pseudo-low-health-heartbeat-not-heard)
- [A Hit From Behind Lights the Top of the Screen: Camera Pitch in UnrotateVector and a Yaw-Only Frame for UE5 Damage Direction Indicators](./2026-11-22-pseudo-hit-direction-indicator-camera-pitch)
- [Gameplay Cues Never Reach PIE Clients When Fired From Editor Python: FEditorScriptExecutionGuard Makes Every RPC Local in UE5](./2026-11-23-pseudo-editor-python-rpcs-run-locally)
- [A Dead Player Gets Up After Pressing Attack in UE5 GAS: State.Dead Missing From ActivationBlockedTags, and Two Other Ways a Death Montage Breaks](./2026-11-23-pseudo-dead-player-ability-replaces-death-montage)
- [A Flying ACharacter Bobs at the Water Surface in UE5: bCanSwim Defaults to True and PhysicsVolumeChanged Switches It to MOVE_Swimming](./2026-11-23-pseudo-flying-character-bcanswim-water-bob)
- [UE5 Boss Stands Still Next to the Player: a State Tree Approach Task Waiting on a MoveTo That Reports Moving at Speed 0, and Why Every Walking Enemy Needs an Approach Time Limit](./2026-12-10-pseudo-statetree-moveto-stuck-max-approach-time)
- [Chaos Cloth Coat Wraps Between the Legs When Running in UE5: FrictionCoefficient Lets the Calf Collision Drag the Panel, Not Missing Collision](./2026-12-10-pseudo-chaos-cloth-friction-coat-wraps-legs)
- [UE5 Montage Blends Out at Half the Clip: How `RateScale` Stretches the Default 0.25 s Blend-Out, Why `OnBlendOut` Raced an Anim Notify, and the `BlendOutTriggerTime` 0 Fix](./2026-12-14-pseudo-montage-blend-out-ratescale-blendouttriggertime)
- [GitHub Git LFS "Over Its Data Quota" on a UE5 Project: Keeping Git and Pull Requests on GitHub and Moving Only the LFS Storage to Azure DevOps With .lfsconfig (Plus the HTTP 413 on Files Over 128 MB)](./2026-12-22-pseudo-git-lfs-over-data-quota-github-azure-devops-lfsconfig)
- [Fall Damage on Flat Ground After a Forced Dive in UE5: Landing Speed Read as a 29 m Fall, and an IsFalling Check One Frame Too Early](./2026-12-26-pseudo-fall-damage-from-landing-speed-combo-dive-isfalling-one-frame)
:::

::: details Build logs

- [Building a UE5 Melee Combo With One Gameplay Ability: A Combo Graph, Montage Sections and a Predicted Advance](./2026-11-14-pseudo-melee-combo-graph-build)
- [Melee Hit Detection in UE5 With GAS Target Data: Blade Sweeps, Physics Asset Bones and Server Validation](./2026-11-14-pseudo-melee-hit-detection-build)
- [Data-Driven RPG Stats in UE5 GAS: Curve Tables, Modifier Magnitude Calculations and One Infinite Effect](./2026-11-14-pseudo-data-driven-stats-mmc)
- [Toes Sinking Into the Floor on the First Step and on Jumps in UE5: a Foot Floor Guard After Foot Placement](./2026-11-15-pseudo-foot-floor-guard)
- [A UE5 State Tree Enemy AI With One GAS Attack Ability: Data-Driven Attack Selection for a Melee Grunt](./2026-11-15-pseudo-enemy-ai-statetree-core)
- [Predicted Weapon Swap and Auto-Stow in UE5 GAS: One Ability, One Anim Notify, and a Combat Timer](./2026-11-15-pseudo-weapon-swap-auto-stow)
- [Elemental Damage, Resistances and Status Buildup in UE5 GAS: Data Assets, One Execution, and a Poison DoT That Counted Stacks Twice](./2026-11-16-pseudo-elements-resistances-gas)
- [A Server-Validated Skill Tree in UE5 GAS: XP From Kills, Level Growth Effects, Four Node Types and a Clean Respec](./2026-11-16-pseudo-skill-tree-progression-gas)
- [Witch Time in UE5 Without Slowing the Player: a Time Dilation Stack, CustomTimeDilation, Hitstop and a Predicted Hit Cue](./2026-11-16-pseudo-time-dilation-lock-on-hitstop)
- [Fair Parry and Dodge Windows on a UE5 Listen Server: Press Timestamps, a 0.15 s Grace, and GAS Target Data](./2026-11-17-pseudo-server-judged-parry-dodge)
- [A Server-Rolled 2d6 Dice Ability in UE5 GAS: Pips as an Attribute, a Throw Notify, FRandomStream and a DataTable of Effects](./2026-11-17-pseudo-dice-roll-ability-gas)
- [Hit Reactions, a Groggy Gauge and Break-Fall in UE5 GAS: Reaction Tiers, a Server Hit React Ability, and an Ability Trigger That Fired on Child Tags](./2026-11-17-pseudo-hit-reactions-groggy-break-fall)
- [Area Attacks in UE5 GAS the Server Can Trust: One Sphere Query, Multi-Target Target Data and a Telegraph Ring Timed by the Montage](./2026-11-18-pseudo-aoe-attacks-server-validated)
- [Breakable Body Parts With Their Own HP in UE5 GAS: Bone-to-Part Lookup, a Meta Attribute, and a Shielded Hit That Played No GameplayCue](./2026-11-18-pseudo-breakable-parts-shield)
- [A UE5 Boss With Data Phases and a State Tree: Super-Armor Enrage, Authored Attack Patterns, a Linked Combat Loop and a Server-Judged Thrown Rock](./2026-11-18-pseudo-boss-phases-statetree)
- [Server-Validated Hitscan in UE5 GAS: Predicted Ammo Cost, an Ammo ID in Every Shot, and a Shotgun Spread the Server Can Re-Check](./2026-11-19-pseudo-hitscan-pistols-server-validated)
- [Server-Checked Interaction and Listen-Server Travel in UE5: an Interactable Interface, a Local Focus Component and ServerTravel From a Portal](./2026-11-19-pseudo-interact-portal-server-travel)
- [Coyote Time, Fall Damage and a Break-Fall Landing in UE5 Multiplayer: CanJumpWhileFalling, Landed Velocity and a Client That Lands First](./2026-11-19-pseudo-coyote-time-fall-damage-break-fall)
- [Undoing a Random Result in UE5 GAS: a Server-Checked Re-Roll Window and 3d6 Keep-Highest-Two Advantage](./2026-11-20-pseudo-dice-advantage-reroll-undo)
- [UE5 AI Perception With Awareness States: Sight, Hearing, Damage and Seeing an Ally Get Hit, Mapped Into a State Tree by Tags](./2026-11-20-pseudo-ai-perception-awareness-states)
- [Tap to Dodge, Hold to Sprint on One Key in UE5: a C++ Tap/Hold Judge on Enhanced Input, Real-Time Thresholds and a Dash on Release](./2026-11-20-pseudo-dodge-tap-sprint-hold)
- [Health Bars for a UE5 Multiplayer Action Game: Overhead Bars Built in C++ UMG, a Boss Bar on Engage, and Per-Viewer Hiding Without Replication](./2026-11-22-pseudo-combat-ui-overhead-boss-bars)
- [Save, Load and Checkpoint Retry for a UE5 Listen-Server Game: USaveGame, a Game Instance Subsystem, SaveGame Properties and a Run That Survives ServerTravel](./2026-11-22-pseudo-save-load-checkpoints-listen-server)
- [A UE5 Settings Menu With Key Remapping: UGameUserSettings, Enhanced Input User Settings, a CommonUI Activatable Screen and Gamepad Navigation That Works](./2026-11-22-pseudo-settings-menu-key-remapping-commonui)
- [A Puzzle Kit for a UE5 Multiplayer Game: Boolean Signals, Soft Actor References, Server-Clock Doors and Hittable Puzzle Pieces Without an Ability System](./2026-11-23-pseudo-puzzle-gimmick-signal-system)
- [NPC Dialogue and a Side Quest in UE5 With No Quest Component: Data Asset Dialogue Trees, Gameplay Tag World Flags and a Consequence You See Next Visit](./2026-11-23-pseudo-npc-dialogue-quests-world-flags)
- [A 2D Side-Scrolling Section Inside a 3D UE5 Game: CharacterMovement Plane Constraint, a Side Camera Mode and Why GetBaseAimRotation Rejected Every Shot](./2026-11-23-pseudo-2d-side-scroll-plane-constraint)
- [Quick-Time Events in UE5 Under Slow Motion: Judge on GetRealTimeSeconds, a Remappable Enhanced Input Context and a Single-Player-Only Rule](./2026-11-24-pseudo-qte-real-time-judge-enhanced-input)
- [A Replicated, Saved Inventory on the PlayerState in UE5: Item Data Assets, One GAS Consumable Ability and Pickups That Survive a Load](./2026-11-24-pseudo-inventory-playerstate-replicated-saved)
- [Pet Drone, Part 1: A Flying Companion That Follows the Player in UE5 With a Plain AAIController, a State Tree and RequestDirectMove Steering](./2026-11-24-pseudo-pet-drone-follow-statetree)
- [Pet Drone, Part 2: A Companion That Only Shoots What the Player Hit, With OnGameplayEffectAppliedDelegateToTarget and Kill Credit Through the Instigator in UE5 GAS](./2026-11-25-pseudo-pet-drone-attack-target-kill-credit)
- [Pet Drone, Part 3: A Local Scan Pulse in UE5 With Custom Depth Stencil Outlines, a Post Process Material and the Blendable Location Traps (Auto Exposure, TSR Jitter, Upscaled UVs)](./2026-11-25-pseudo-pet-drone-scan-custom-stencil-post-process)
- [Perfect-Dodge Slow Motion in UE5 GAS: Ending It on Any Attack With AbilityActivatedCallbacks, Easing World Time Dilation and Keeping the Effects on Real Time](./2026-11-25-pseudo-glitch-time-perfect-dodge-slow-motion)
- [A Perfect Dodge That Never Gets Hit: Judging Backward Dodges From the Dash Start With FMath::SegmentDistToSegmentSafe in UE5](./2026-11-26-pseudo-backward-perfect-dodge-dash-start-check)
- [Training Dummies in UE5 Without a New Enemy Class: A Data-Asset Flag, a Health Floor Tag and a Per-Hit Damage Breakdown Log](./2026-11-26-pseudo-training-dummies-combat-test-map)
- [Light and Heavy Attacks From One GAS Combo Ability: Granting It Twice With Different Input Tags and Blocking With BlockAbilitiesWithTag in UE5](./2026-11-26-pseudo-light-heavy-combo-one-ability-two-specs)
- [Stopping a Chaos Cloth Coat From Folding Over in UE5: Capping Max Distance by Depth, Measuring the Hem Angle, and the Iteration Count That Undid It](./2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth)
- [Ranked Passive Skills in UE5 GAS: One Replicated Attribute per Bonus and a Per-Rank SetByCaller Magnitude](./2026-11-27-pseudo-ranked-skill-nodes-replicated-attributes)
- [Sword Slash Marks and Bullet Decals in UE5: Passing the Look Through the Gameplay Effect Context and Projecting Decals on the Visible Mesh](./2026-11-27-pseudo-hit-marks-gameplay-cue-decals)
- [Lock-On That Only Picks What the Camera Shows in UE5: ProjectWorldLocationToScreen, a Screen Ellipse, a Camera Sight Trace and a Tolerant Server Check](./2026-11-29-pseudo-lock-on-screen-space-targeting)
- [Hard Landings and Knockback in UE5: One Fall Threshold From the Apex, Camera Shakes as Data, and Ending a Hit React When the Root Motion Push Ends](./2026-11-29-pseudo-hard-landing-knockback-animation-vs-movement)
- [Weapon Stances and Shots Fired by Anim Notifies in UE5 GAS: an Upper-Body Hold Pose, Paid Rounds the Server Counts, and a Bullet Index NetSerialize Dropped](./2026-11-29-pseudo-ranged-stances-anim-notify-shots)
- [A Thrown Grenade in UE5 GAS Multiplayer: a Server-Spawned Projectile, One Throw Function for Preview and Server, an Airburst by Lifting the Arc, and Exclusive Skill Upgrades](./2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst)
- [Burn, Slow and Poison Status Effects in UE5 GAS: a Stack Limit That Refreshes the Timer, a Stronger Slow That Has to Replace the Running One, and Looks Driven by Replicated Tags](./2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh)
- [Hit Feedback in UE5 Multiplayer: Which Machine Plays the Flash, Rumble, Sound and Hit Marker, a Marker Confirmed From PostGameplayEffectExecute, and a Recoil Kick That Leaves Aim Alone](./2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker)
- [Ranged, Artillery and Flying Enemies in UE5: Backing Away on the Nav Mesh, a Lobbed Shell With SuggestProjectileVelocity_CustomArc, and a Flyer That Uses RequestDirectMove Instead of Navigation](./2026-12-01-pseudo-enemy-roles-ranged-artillery-flying)
- [Attack Tokens in UE5: Limiting How Many Enemies Attack at Once, With One Return Point, EQS Strafe Spots and Detour Crowd](./2026-12-01-pseudo-attack-tokens-strafe-eqs)
- [Parkour, Part 1: A Predicted Mantle in UE5 Multiplayer With Motion Warping, a Server Re-Check, Grab Assist and Two Warp Windows to Put the Hands on the Ledge](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check)
- [Parkour, Part 2: A Predicted Ladder in UE5 Multiplayer With a MOVE_Custom Rail Mode, Exits Sent as Target Data, a Simulated-Proxy Fix in PhysCustom and Walk-In Grabs](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail)
- [Parkour, Part 3: A Slope Slide in UE5 Multiplayer With No Ability and No RPC: a Custom Movement Mode Started Inside PhysWalking, IsMovingOnGround and a Floor Check That Caused Corrections](./2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc)
- [Ending a UE5 GAS Dash When the Move Ends, Not When the Montage Does: bStopWhenAbilityEnds, a Stop That Came Back as OnInterrupted, and FlushServerMoves](./2026-12-02-pseudo-dash-ends-at-root-motion-finish)
- [A UE5 Camera Shake for Hits Taken That Feels Like Weight, Not Jitter: a One-Push Kick Pattern, One Shake Channel, and a Push Measured From the Player, Not the Camera](./2026-12-03-pseudo-hit-taken-camera-shake-kick-direction)
- [UE5 Over-the-Shoulder Camera Next to a Wall: Why the Spring Arm Collapses the Shoulder Offset, a Shift to the Open Side, and a Dither Fade With Custom Primitive Data](./2026-12-03-pseudo-spring-arm-shoulder-swap-dither-fade)
- [Crates and Pillars That Fade Instead of Pulling the Camera In: One Role per Object, LineTraceComponent on Camera-Ignored Props, and the Aim Trace That Hit a Faded Pillar in UE5](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data)
- [Parkour, Part 4: Vaulting Thin Walls in UE5 Multiplayer: a Vault That Runs Only When the Mantle Finds No Floor, a Landing Search Behind the Wall and a Server Re-Scan](./2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback)
- [Shots That Pass Through Walls When the Gun Pokes Through Them in UE5: a Capsule-to-Muzzle Line Trace for Bullets and a Sphere Sweep Start for Projectiles](./2026-12-04-pseudo-muzzle-through-wall-capsule-trace-sphere-sweep)
- [Per-Map Rules in UE5 With One Data Asset: Stage Data Found by the Game Mode, an Attribute Block as a Gameplay Effect With an Ongoing Tag Requirement, and One Save Switch](./2026-12-04-pseudo-stage-data-asset-ongoing-tag-requirement)
- [Turning a Marketplace Environment Into a Playable Boss Level in UE5: Collision Per Instance, Flood-Fill Boundary Walls, a Sphere Trigger and Dynamic NavMesh for a Rising Arena Floor](./2026-12-05-pseudo-boss-arena-blockout-rising-floor-dynamic-navmesh)
- [An Enemy Attack Telegraph in UE5 GAS That Tells the Player Which Defense Works: a Gameplay Cue That Follows the Attack Montage, a Flash That Ends on the Hit Frame, and an Enum Rename With EnumRedirects](./2026-12-05-pseudo-enemy-attack-telegraph-gameplay-cue-montage-flash)
- [Effects Only on a Perfect Combo Input in UE5 Multiplayer: a COND_SkipOwner Flag on the Ability System Component Read by Anim Notifies, Not a Predicted Gameplay Cue, and a Timing Hint From Montage_GetPosition](./2026-12-05-pseudo-perfect-input-effects-replicated-flag-anim-notify)
- [Combat Camera Effects in UE5 Multiplayer Without Stuck Values: Attack Punch, Perfect-Moment Zoom, Heavy-Hit Roll, Finisher Angle and Boss Pull-Back as Local Pulses Rebuilt Every Frame in the Player Camera Manager](./2026-12-06-pseudo-combat-camera-pulses-local-no-stuck-values)
- [A Healing Potion on a Quick Slot in UE5 GAS Multiplayer: One Use-Blocker Function for Full Health and Empty Stacks, a Server Re-Check Against Double Presses, and Starting Items That a Loaded Save Does Not Refill](./2026-12-06-pseudo-quick-slot-potion-server-refusal-gas)
- [A Sprint That Feels Fast in UE5 Without Motion Blur Settings: Speed-Scaled FOV, Edge Blur and Speed Lines in One Post Process Material, Local to the Player and Eased on Real Time](./2026-12-06-pseudo-sprint-feel-speed-scaled-fov-edge-blur)
- [Pet Drone, Part 4: Companion Voice Chirps in UE5 Multiplayer Without New Replication, Mood Lists in a Data Asset, Replicated Tags and Health Read Locally, and One Gameplay Cue for the Server-Only Kill Event](./2026-12-07-pseudo-pet-drone-voice-chirps-gameplay-cue)
- [Killed Enemies That Stay Dead in a UE5 Save: Stable Enemy IDs Without ActorGuid, Kill XP Carried Over a Checkpoint Retry, and the SaveGame Version Field That Was Never Written Because It Equalled Its Default](./2026-12-07-pseudo-killed-enemies-stay-dead-save-version-default)
- [Seamless Travel With a Loading Screen in UE 5.8: Why the PlayerState Is New Anyway, a Slate Overlay That Survives the World Change, and Server-Decided Level Streaming Volumes for a Listen Server](./2026-12-07-pseudo-seamless-travel-loading-screen-server-streaming)
- [A Black Hole Pull That Reads as Suction in UE5 Multiplayer: an Eased Spiral on the Server, a Body Stretch on Every Machine, and Custom Primitive Data Driving World Position Offset](./2026-12-08-pseudo-black-hole-pull-eased-spiral-body-stretch)
- [One Post Process Look for Every Map in UE5: Camera PostProcessSettings Win Over Volumes, Map Volumes Keep Only Exposure and Grading, and Histogram Exposure Bands of Target ± 1.5 EV](./2026-12-08-pseudo-post-process-house-look-camera-owns)
- [A One-Use Teleport Portal in UE5 Multiplayer: ClientSetCameraFade Instead of a New RPC, TeleportTo Plus ClientSetRotation, Real-Time Phases That Slow Motion Cannot Stretch, and a Replicated Close](./2026-12-08-pseudo-one-way-portal-teleport-camera-fade)
- [A Background Battle Without AI in UE5: PlayAnimation on Skeletal Mesh Components, Full-Body Copies of Additive Clips, a Replicated Kill Time and Frozen Corpses with bNoSkeletonUpdate](./2026-12-10-pseudo-staged-battle-single-node-additive-clips-frozen-corpses)
- [Blood Puddles on a Sloped Landscape in UE5: Deferred Decals Sized to the Slope, a Procedural Outline from World-Space Noise, and Foot Splashes from a Line Trace](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace)
- [A Niagara Fluids Shallow Water Puddle the Player Can Walk Through in UE5: SetSourceActors for the Rigid Mesh Collision Query, a Distance Switch with Hysteresis, and a Round Opacity Mask](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors)
- [Swaying Trees Cost 2 ms of Virtual Shadow Maps in UE5: Shadow Cache Invalidation Behavior Rigid vs Auto, and World Position Offset Disable Distance for Near-Only Sway](./2026-12-11-pseudo-swaying-foliage-virtual-shadow-maps-wpo-disable-distance)
- [Cross-Fading Animation Clips Without an Animation Blueprint in UE5: a Native UAnimInstance for Eleven Skeletons, Hit Times Sampled From Clips With No Notifies, and Culled Background Fight FX](./2026-12-11-pseudo-staged-battle-cross-fade-anim-instance-impact-times)
- [Surface Footsteps in UE5 Multiplayer Without Replication: Anim Notifies, a Line Trace for the Physical Material, Surface Names Instead of EPhysicalSurface, and Blood Decals That Carry No Physical Material](./2026-12-11-pseudo-surface-footsteps-anim-notify-physical-material)
- [UE5 Screen Percentage by Output Resolution: Why `Scalability 2` Quietly Set `r.ScreenPercentage` to 87, and How I Set 100 / 67 % Defaults That Presets Can't Override](./2026-12-13-pseudo-screen-percentage-by-output-resolution-scalability)
- [Rain and Lightning in UE5 Without Touching the Map's Lights: GPU Niagara Rain With Depth Collision, Wet DBuffer Decals Over Pack Materials, and a Multicast Strike With Thunder Delayed by Distance](./2026-12-13-pseudo-rain-lightning-weather-actor-wet-decals-multicast)
- [Rain and Blood Drops on the Camera Lens in UE5: A CPU Drop Simulation, a Render Target Height Map, and Why `BeginDrawCanvasToRenderTarget` Cost 4 ms Until I Swapped In a Deferred `FCanvas`](./2026-12-13-pseudo-lens-droplets-render-target-post-process-canvas)
- [Why UE5 Play In Editor Looks Different From Standalone: Hor+ Framing in the Docked Viewport, the Editor's Own Engine Scalability, and a First Run That Started at Epic](./2026-12-14-pseudo-pie-vs-standalone-look-editor-scalability)
- [Lock-On Backdash and Side Dashes in UE5: Why Picking the Dash Clip Against the Character's Facing Fails With bOrientRotationToMovement, and Sending the Lock Frame With the GAS Press](./2026-12-14-pseudo-lock-on-dash-direction-target-frame)
- [A Predicted Hold-Jump Glide in UE5: a Custom Saved-Move Flag (`FLAG_Custom_1`), a Fall Cap in `NewFallVelocity`, GAS Stamina Drain, and the 0.5 s Server Grace That Removed 18 Corrections](./2026-12-14-pseudo-glide-saved-move-flag-stamina-gas)
- [A Guard Montage With Start, Hold and React Sections in UE5: Seamless Joins Cut From Clip Frames, and Why a Server `Montage_JumpToSection` Never Reaches the Owning Client](./2026-12-15-pseudo-guard-montage-sections-react-gameplay-cue)
- [Making a Blocked Hit Feel Heavy in UE5 Multiplayer: Tiered Hitstop, a Guarding-Player-Only Camera Kick and Block-Point VFX, All From One GAS Gameplay Cue (and Why Not Slow Motion)](./2026-12-15-pseudo-guard-block-feedback-hitstop-camera-kick-gameplay-cue)
- [Why My UE5 Hit Decals Stopped Drawing on Characters: `SetReceivesDecals(false)` for Ground Markers, Turning It Back On Per Mesh, and Blood Splats Aimed With the Hit's `TraceStart` / `TraceEnd`](./2026-12-15-pseudo-hit-decals-receives-decals-blood-splat-trace-direction)
- [Enemy Projectile VFX in UE5 Multiplayer: Muzzle and Trail Spawned Locally in BeginPlay, One Unreliable Multicast for the Impact, and a Cascade Emitter Toggle That `PreSave` Kept Undoing](./2026-12-16-pseudo-enemy-projectile-vfx-local-spawn-unreliable-multicast-impact)
- [Getting a UE5 Lumen Level Back Under 16.67 ms Without Changing the Look: Lumen Final Gather Quality 2 to 1, a 40 m Foliage Cull Behind the Fog, and Measuring One Setting at a Time](./2026-12-16-pseudo-lumen-final-gather-quality-foliage-cull-gpu-pass)
- [Niagara Effect Disappears When the Camera Turns in UE5: Fixed Bounds Smaller Than the Spline, and Fitting Them at Runtime With `SetSystemFixedBounds` Only Near the Player](./2026-12-16-pseudo-niagara-spline-fx-culled-fixed-bounds-setsystemfixedbounds)
- [Background Fights You Can Hear and See in UE5: Sound Concurrency With Platform Scaling Off, Sounds Not Tied to the VFX Cull, and Hit Flashes That Grow With Distance](./2026-12-17-pseudo-background-battle-sound-concurrency-distance-scaled-vfx)
- [A Portal That Shows Its Destination in UE5 for Almost No Cost: a Scene Capture 2D Into a 256 px Render Target, Captured Every 0.25 s Only When Visible, and a Heat-Haze Wobble Material](./2026-12-17-pseudo-portal-destination-preview-scene-capture-on-demand)
- [Both Hands on a Two-Handed Sword in UE5 Without Stretched Arms or Candy-Wrapped Wrists: Grip Sockets on the Weapon Mesh, Two Bone IK With Stretching Off, a Turn About the Grip Axis and RotationMultiplier Twist Bones](./2026-12-17-pseudo-two-handed-weapon-grip-two-bone-ik-no-stretch-forearm-twist)
- [Hit Blood That Spawns Off the Body in UE5 Multiplayer: the Replicated ImpactPoint Is the Attacker's, So Snap It to Your Own Mesh With LineTraceComponent, and a Short Niagara Burst With an Exit Spray](./2026-12-18-pseudo-blood-burst-impact-point-snap-local-body-exit-spray)
- [A Dash Distortion That Can't Cut the Body in UE5: Refraction Method 2D Offset With a Depth-Gap Mask, and a Montage Recovery Window (AnimNotifyState + CurrentMontageStop) That Ends the Dash Tail Sooner](./2026-12-18-pseudo-dash-heat-haze-refraction-2d-offset-montage-recovery-notify-state)
- [Walking While Guarding in UE5: the Guard Montage on an Upper Body Slot So the Legs Keep Walking, and a Predicted Guard Speed From a Saved Move Flag With Upgrade Levels in a GAS Attribute](./2026-12-18-pseudo-guard-walk-upper-body-slot-predicted-speed-saved-move-flag)
- [Directional Blocking in UE5: Pick a Left or Right Guard React From the Weapon's Swing Chord on the Server, Send It as a Gameplay Tag, and Give Parries Their Own Execute Gameplay Cue](./2026-12-19-pseudo-directional-guard-swing-chord-left-right-parry-cue)
- [A Dolly Zoom in UE5 With a Camera Modifier: Widen the FOV and Move the Camera So D × tan(FOV/2) Stays Constant, Played Only on the Local Player's Screen](./2026-12-19-pseudo-dolly-zoom-camera-modifier-fov-distance-portal-entry)
- [Niagara GPU Rain in UE5 That Stays Out of Buildings: Depth-Buffer Collision With Visible Splashes, Kill Occluded Off, and No-Rain Boxes Passed to the Material Through a Material Parameter Collection](./2026-12-19-pseudo-niagara-gpu-rain-depth-collision-splash-no-rain-volumes-mpc)
- [A Wadeable Liquid Floor in UE5 Without Simulating the Whole Floor: a Flow-Map Material for the Surface and Small Niagara Fluids Shallow-Water Patches Dropped Ahead of Each Pawn](./2026-12-20-pseudo-blood-river-floor-local-niagara-fluid-patches-flow-map)
- [A Boss Leap Slam in UE5 Without Root Motion or Motion Warping: a Ballistic LaunchCharacter Arc Timed by an AnimNotifyState, Pattern Cooldowns Read From a Data Asset by StateTree Tasks, and a Fade-and-Teleport Arena Entrance](./2026-12-20-pseudo-boss-leap-slam-launchcharacter-arc-data-driven-patterns-arena-entrance)
- [Backpedalling While Blocking in UE5 Instead of Turning Your Back: Face the Lock-On Target From PhysicsRotation in a Custom CharacterMovementComponent, Keyed on the Saved Move's Guard Flag](./2026-12-20-pseudo-guard-strafe-backpedal-lock-on-physicsrotation)
- [A Rideable Elevator in UE5 Multiplayer Without Replicated Movement: One Replicated Trip Struct, the Car Posed From GetServerWorldTimeSeconds, and a Movable Car That Characters Use as Their Movement Base](./2026-12-21-pseudo-elevator-server-clock-based-movement-tick-prerequisite)
- [Parkour, Part 5: Random Vault Animations in a Predicted UE5 Move Without Desync: a Server-Owned Roll Replicated to the Owner, Sent Back in the Target Data, and Weighted Montage Variants in a Data Asset](./2026-12-21-pseudo-parkour-random-vault-variant-predicted-server-roll)
- [Parkour, Part 6: Ledge Hang and Pole Climb in UE5 Multiplayer Without Placing Ledge Actors: a Rail Each Machine Scans From the Wall, Ledge Ends Found by Bisection, and a Server That Re-Scans Instead of Trusting the Client](./2026-12-21-pseudo-parkour-ledge-hang-pole-climb-scanned-rail)
- [Doors, Valves and Buttons in UE5 Multiplayer: a Predicted Interact Ability With Motion Warping, a Server That Finds the Object From the Sent Move, and Notifies That Fire the Object on the Server Only](./2026-12-22-pseudo-door-push-kick-valve-button-motion-warping-predicted-interact)
- [Surface Swimming in UE5 Without the Water Plugin: a Water PhysicsVolume, PhysSwimming Replaced by a Critically Damped Spring to a Fixed Float Height, and Swim Clips Picked From Velocity So Remote Players Match](./2026-12-22-pseudo-surface-swimming-physicsvolume-physswimming-damped-spring)
- [Hit Blood That Doesn't Look Like a Flat Sticker in UE5 Niagara: Lit Opaque Mesh Spheres Stretched Along Their Velocity, Shrunk to Zero Instead of Faded, and the DirectionalBurst Template's Hidden 1 s Loop](./2026-12-22-pseudo-niagara-blood-droplets-lit-mesh-spheres-facing-velocity)
- [Turning a Cascade Drip Effect Into Camera-Following Rain in UE5, and the Crash From Changing a Component's Type Under the Same UPROPERTY Name](./2026-12-23-pseudo-cascade-rain-camera-area-collision-splashes-component-property-rename)
- [Mouse Stops Turning the Camera After Closing a CommonUI Menu in UE5: the Input Config Reset to NoCapture, and Restoring Game Input Yourself](./2026-12-23-pseudo-commonui-menu-close-mouse-look-stops-input-config-reset)
- [A Radial Skill Tree Screen in UE5 Drawn in One UUserWidget's NativePaint: Nodes Placed by Branch and Depth, D-pad Navigation That Reaches Every Node, and a Hold-to-Learn That Still Goes Through the Server](./2026-12-23-pseudo-skill-tree-radial-dial-nativepaint-gamepad-navigation)
- [UE5 Loading Screen Hides Too Early: Low Mips, Foliage Pop-In and Grey Lumen Frames, and Waiting for Streaming, Asset Compilation and 30 Rendered Frames](./2026-12-26-pseudo-loading-screen-wait-texture-streaming-lumen-settle-camera-cut)
- [Camera and Body Shake When Walking on Uneven Ground in UE5: a Vertical-Only Spring Arm Lag, and Foot Placement Tracing Simple Collision](./2026-12-26-pseudo-walking-camera-shake-vertical-spring-arm-lag-foot-placement-simple-collision)
- [One Style Source for Every Menu Colour in a UE5 C++ UI: Tokens in UDeveloperSettings, a Game Instance Subsystem, and Repainting Open Widgets](./2026-12-26-pseudo-ui-style-tokens-udevelopersettings-repaint-open-menus)
- [Switchable UI Fonts in UE5 C++ UMG: Runtime Composite Fonts, Tabular Digits with bForceMonospaced, and Staging OFL Licences](./2026-12-27-pseudo-runtime-composite-font-tabular-figures-bforcemonospaced-font-setting)
- [A UE5 Title Screen That Mixes UMG Buttons and NativePaint: One ScaleBox Fit, Selection Brackets from GetPaintSpaceGeometry, and Hover That Takes Focus](./2026-12-27-pseudo-title-screen-umg-nativepaint-scalebox-paint-space-geometry)
- [Accessibility Settings That Actually Change the Game in UE5: HUD Scale Without Moving Anchors, a Dynamic HUD, High Contrast, Slate Colour Vision Correction and Per-Machine Prefs](./2026-12-27-pseudo-settings-accessibility-hud-scale-dynamic-hud-colour-vision-deficiency)
- [Gamepad Remapping as a Button Swap in UE5: A Controls Page on Enhanced Input User Settings, Duplicate-Key Warnings and Chord Lead Keys](./2026-12-28-pseudo-gamepad-remap-as-button-swap-enhanced-input-user-settings)
- [Using an Item From the Inventory Did Nothing on the Client in UE5: Firing HandleGameplayEvent on the Owning Client for a LocalPredicted Ability, Plus a Gamepad-Friendly Inventory Screen](./2026-12-28-pseudo-inventory-screen-client-use-localpredicted-handlegameplayevent)
- [An Animated Loading Screen That Keeps Moving During a Blocking Load in UE5: Painting on the Movie Player Thread Without Reading UObjects](./2026-12-28-pseudo-animated-loading-screen-movie-player-thread-no-uobject-reads)
- [Lens Drops That Read as Water, Not a Smudge, in a UE5 Post-Process Material: an Inverted Mini-Lens Refraction, a Fresnel Rim, and a Fade That Keeps the Size](./2026-12-29-pseudo-lens-drops-look-like-water-inverted-refraction-fresnel-rim-fade)
- [Simulating a Paragon Character's Cloth Bones in UE5 Without Touching Its Anim Blueprint: a Cloth-Only Physics Asset and a RigidBody Node in a Post Process Anim Blueprint](./2026-12-29-pseudo-boss-cloth-rigidbody-node-post-process-anim-blueprint)
- [One C++ Anim Notify for Every Boss Ground Slam in UE5: Niagara Dust and Rocks, a Fading Crack Decal, a Distance Camera Shake for Local Players, and Client Montage Copies That Fire the Notify Twice](./2026-12-29-pseudo-ground-slam-anim-notify-niagara-decal-camera-shake)
- [Resizing an Enemy at Runtime in UE5 Multiplayer: One Replicated Actor Scale, Feet Kept on the Floor, Attack Reach That Grows With the Body, and a Copied Paragon Material That Rendered Grey](./2026-12-30-pseudo-enemy-body-scale-replicated-actor-scale-feet-on-floor-attack-reach)
- [A Boss Grab Attack in UE5 Multiplayer: Attaching the Player to a Hand Socket, a Server-Chosen Release Spot With No Movement Corrections, Mash or Teammate Escape, and Super Armor While Holding](./2026-12-30-pseudo-boss-grab-attack-attach-to-hand-socket-server-release-spot-no-corrections)
- [Fading an Actor Out by Camera Distance in UE5 at Every View Distance Setting: Why Cull Distance Was Not Enough, Light Max Draw Distance, and a Custom Primitive Data Fade for Cascade Effects](./2026-12-30-pseudo-fade-actor-by-camera-distance-custom-primitive-data-cascade-view-distance-scale)
- [Melee Hit Feedback in UE5 GAS: Hitstop That Reopens the Hit Window and Plays the Hit Cue Twice, Swing Sounds on the Montage, and Telling Blade Hits From Bullets in One Gameplay Cue](./2026-12-31-pseudo-melee-hit-feedback-hitstop-reopens-notify-window-duplicate-hit-cue)
- [Longer Melee Combos From the Same Montage Sections and a Forward Step on Every Swing in UE5 GAS: Repeat Nodes in a Combo Graph, ApplyRootMotionConstantForce, and a Matching Push on the Enemy](./2026-12-31-pseudo-combo-repeat-nodes-forward-step-root-motion-constant-force-victim-push)
- [Hiding a Stowed Sword and Dissolving It In on Draw in UE5 Multiplayer: Triggering the Effect From the Replicated Equipped Weapon, a Ghost Copy for the Fade-Out, and Custom Primitive Data Instead of a Material Swap](./2026-12-31-pseudo-hidden-stowed-weapon-dissolve-replicated-equipped-weapon-custom-primitive-data)
- [Building an Endless-Looking Training Room in UE5: Boundary Walls That Fade In by Camera Distance, a Spawn Panel That Borrows the Arrow Keys With a High-Priority Input Mapping Context, and an Attacks-Off Switch for the AI](./2027-01-01-pseudo-training-room-wall-fade-by-camera-distance-input-mapping-context-priority-panel)
- [Switchable Lighting Presets for One UE5 Map: Snapshotting the Map's Own Values for Preset 0, RecaptureSky After Every Switch, and an Editor Preview That Steps Aside Around Save, PIE and Undo](./2027-01-01-pseudo-runtime-lighting-presets-recapturesky-editor-preview-save-pie-undo)
- [Fading Every Small Prop Between the UE5 Camera and the Player Automatically: Sorting Placed Meshes by Size at Level Load, Object-Type Traces That Still Find Camera-Ignored Props, and NanitePixelProgrammableDistance for Masked Fades](./2027-01-01-pseudo-camera-fade-props-by-size-object-type-trace-nanite-pixel-programmable-distance)
- [Making a UE5 Boss Fair to Fight: a Recovery Montage Inside the Attack Ability, a Leap Slam Whose Landing Spot Is Pulled Back Toward the Boss Until It Fits, and Attack Choice by Distance in a StateTree Task](./2027-01-02-pseudo-boss-recovery-step-safe-landing-leap-slam-attack-choice-by-distance)
- [An End-of-Level Narration With a Rigged 3D Die in UE5: Rolling Inside the Answer's Range, One Unlock Gameplay Tag Per Item, Carrying the Pick Across ServerTravel on the Save Object, and a 1.8 cm Die Hidden by the Near Clip Plane](./2027-01-02-pseudo-narration-rigged-die-roll-unlock-tag-per-item-carry-choice-across-server-travel-near-clip-plane)
- [UE5 Server-Side Melee Hit Validation Rejects Hits on Big Enemies: Measure the Impact Point to the Capsule Surface, Not the Actor Location](./2027-01-02-pseudo-server-melee-hit-validation-rejects-big-enemies-distance-to-capsule-surface)
- [A Frontal Shield Guard for UE5 Enemies: Blocking Inside the Server Hit Path, the Same Front Test on the Predicting Client, a Guard Gauge That Breaks Into Groggy, and a Turn-Rate Cap That Lets Players Flank](./2027-01-03-pseudo-enemy-frontal-shield-guard-server-hit-path-predicted-block-cue-turn-rate-flank)
- [A Sniper Aim Line That Tells the Truth Under Lag in UE5: Locking the Shot When the AI Stops Turning, Replicating the Lock Point, a Stretched-Cylinder GameplayCue Cut at Cover, and Impact Effects at the Swept Touch Point](./2027-01-03-pseudo-sniper-aim-line-replicated-lock-point-gameplay-cue-projectile-sweep-impact)
- [Cone Attacks, Summoned Turrets and Stationary Enemies in UE5: Filtering a Sphere Query to a Sector, a Sector Decal Telegraph, Summons That Die With Their Owner, and a Static Prop Turned Into a One-Bone Skeletal Mesh](./2027-01-03-pseudo-cone-aoe-summoned-turret-single-bone-skeletal-mesh-stationary-enemy)
:::

::: details Putting a MetaHuman Face on a Paragon Body (a five-part debugging series)

- [Putting a MetaHuman Face on a Paragon Body, Part 1: Four Setup Blockers Before Assemble](./2026-10-14-pseudo-metahuman-paragon-1-setup)
- [Putting a MetaHuman Face on a Paragon Body, Part 2: Making the Face Follow a Head It Wasn't Built For](./2026-10-14-pseudo-metahuman-paragon-2-face-attach)
- [Putting a MetaHuman Face on a Paragon Body, Part 3: Removing a Head Without Losing the Shirt](./2026-10-14-pseudo-metahuman-paragon-3-headless-mesh)
- [Putting a MetaHuman Face on a Paragon Body, Part 4: Grooms That Scatter and Hair That Vanishes at Mid Range](./2026-10-15-pseudo-metahuman-paragon-4-grooms)
- [Putting a MetaHuman Face on a Paragon Body, Part 5: The Coat Stops Flapping and the Braids Won't Calm Down](./2026-10-15-pseudo-metahuman-paragon-5-cloth-and-hair)
:::

## Where it stands

The framework is in place (game mode, player controller and state, the ability system component, a data-driven input config), and the first combat systems are in the build: the greatsword's combo graph with perfect inputs, two weapon slots with a swap, hit detection validated on the server, the damage formula with stats, and elements with resistances, status buildup and element shields.

Since then, defense (dash, guard, parry and their perfect versions, judged on the server by timestamps), the full dice system, lock-on with camera modes and hitstop, a non-combat mode with weapon stowing, and a shared enemy AI framework with a first melee grunt have landed. On 2026-10-21 hit reactions (stagger, knockback, down, launch, a groggy gauge, break-fall), the Curse statuses (stop, sleep, confuse), death, and area attacks with a floor warning ring followed. Next up is the skill tree. The design for every system is on the [wiki's Systems pages](/wiki/pseudo/systems/).

## Credits

- Characters and animations: Paragon Twinblast, Paragon Kwang and Paragon Rampage, from Fab.
- Dice model: Classic dice by Andromeda3D, from Fab.
- "Animated Butterfly" by Artistic_side, licensed under [Creative Commons Attribution 4.0](http://creativecommons.org/licenses/by/4.0/), via [Sketchfab](https://skfb.ly/oFpIO).

Updated 2026-10-21: "Where it stands" now lists hit reactions, the Curse statuses, death and area attacks.

Updated 2026-10-21: the dice section now says pips come only from perfect play, "Where it stands" covers defense, dice, lock-on and enemy AI, and the reading order lists the MetaHuman face series.

Updated 2026-10-20: the code section now reflects the attribute sets in the current design, and "Where it stands" covers the combat systems built since this page was written.
