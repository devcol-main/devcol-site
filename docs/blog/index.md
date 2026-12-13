---
title: DevLog
layout: page
description: Progress notes, debugging write-ups, and build logs from PSEUDO, Tumble Teams, the Arcade Web and Unity games, and this site.
---

<BlogIndex />

<!--
Post list read by .vitepress/theme/posts.data.ts (the page shows it as cards through BlogIndex).
Keep the format: `## Project`, one description line, then `- YYYY-MM-DD: [Title](./slug)` newest first.
Optional per-post frontmatter for the cards: `tags: [A, B]` and `image: /path.jpg`.

## PSEUDO

A solo Unreal Engine 5 stylish action RPG built around a 2d6 dice mechanic.

- 2026-12-15: [Why My UE5 Hit Decals Stopped Drawing on Characters: `SetReceivesDecals(false)` for Ground Markers, Turning It Back On Per Mesh, and Blood Splats Aimed With the Hit's `TraceStart` / `TraceEnd`](./2026-12-15-pseudo-hit-decals-receives-decals-blood-splat-trace-direction)
- 2026-12-15: [Making a Blocked Hit Feel Heavy in UE5 Multiplayer: Tiered Hitstop, a Guarding-Player-Only Camera Kick and Block-Point VFX, All From One GAS Gameplay Cue (and Why Not Slow Motion)](./2026-12-15-pseudo-guard-block-feedback-hitstop-camera-kick-gameplay-cue)
- 2026-12-15: [A Guard Montage With Start, Hold and React Sections in UE5: Seamless Joins Cut From Clip Frames, and Why a Server `Montage_JumpToSection` Never Reaches the Owning Client](./2026-12-15-pseudo-guard-montage-sections-react-gameplay-cue)
- 2026-12-14: [UE5 Montage Blends Out at Half the Clip: How `RateScale` Stretches the Default 0.25 s Blend-Out, Why `OnBlendOut` Raced an Anim Notify, and the `BlendOutTriggerTime` 0 Fix](./2026-12-14-pseudo-montage-blend-out-ratescale-blendouttriggertime)
- 2026-12-14: [A Predicted Hold-Jump Glide in UE5: a Custom Saved-Move Flag (`FLAG_Custom_1`), a Fall Cap in `NewFallVelocity`, GAS Stamina Drain, and the 0.5 s Server Grace That Removed 18 Corrections](./2026-12-14-pseudo-glide-saved-move-flag-stamina-gas)
- 2026-12-14: [Lock-On Backdash and Side Dashes in UE5: Why Picking the Dash Clip Against the Character's Facing Fails With bOrientRotationToMovement, and Sending the Lock Frame With the GAS Press](./2026-12-14-pseudo-lock-on-dash-direction-target-frame)
- 2026-12-14: [Why UE5 Play In Editor Looks Different From Standalone: Hor+ Framing in the Docked Viewport, the Editor's Own Engine Scalability, and a First Run That Started at Epic](./2026-12-14-pseudo-pie-vs-standalone-look-editor-scalability)
- 2026-12-13: [Rain and Blood Drops on the Camera Lens in UE5: A CPU Drop Simulation, a Render Target Height Map, and Why `BeginDrawCanvasToRenderTarget` Cost 4 ms Until I Swapped In a Deferred `FCanvas`](./2026-12-13-pseudo-lens-droplets-render-target-post-process-canvas)
- 2026-12-13: [Rain and Lightning in UE5 Without Touching the Map's Lights: GPU Niagara Rain With Depth Collision, Wet DBuffer Decals Over Pack Materials, and a Multicast Strike With Thunder Delayed by Distance](./2026-12-13-pseudo-rain-lightning-weather-actor-wet-decals-multicast)
- 2026-12-13: [UE5 Screen Percentage by Output Resolution: Why `Scalability 2` Quietly Set `r.ScreenPercentage` to 87, and How I Set 100 / 67 % Defaults That Presets Can't Override](./2026-12-13-pseudo-screen-percentage-by-output-resolution-scalability)
- 2026-12-11: [Surface Footsteps in UE5 Multiplayer Without Replication: Anim Notifies, a Line Trace for the Physical Material, Surface Names Instead of EPhysicalSurface, and Blood Decals That Carry No Physical Material](./2026-12-11-pseudo-surface-footsteps-anim-notify-physical-material)
- 2026-12-11: [Cross-Fading Animation Clips Without an Animation Blueprint in UE5: a Native UAnimInstance for Eleven Skeletons, Hit Times Sampled From Clips With No Notifies, and Culled Background Fight FX](./2026-12-11-pseudo-staged-battle-cross-fade-anim-instance-impact-times)
- 2026-12-11: [Swaying Trees Cost 2 ms of Virtual Shadow Maps in UE5: Shadow Cache Invalidation Behavior Rigid vs Auto, and World Position Offset Disable Distance for Near-Only Sway](./2026-12-11-pseudo-swaying-foliage-virtual-shadow-maps-wpo-disable-distance)
- 2026-12-10: [Chaos Cloth Coat Wraps Between the Legs When Running in UE5: FrictionCoefficient Lets the Calf Collision Drag the Panel, Not Missing Collision](./2026-12-10-pseudo-chaos-cloth-friction-coat-wraps-legs)
- 2026-12-10: [UE5 Boss Stands Still Next to the Player: a State Tree Approach Task Waiting on a MoveTo That Reports Moving at Speed 0, and Why Every Walking Enemy Needs an Approach Time Limit](./2026-12-10-pseudo-statetree-moveto-stuck-max-approach-time)
- 2026-12-10: [A Niagara Fluids Shallow Water Puddle the Player Can Walk Through in UE5: SetSourceActors for the Rigid Mesh Collision Query, a Distance Switch with Hysteresis, and a Round Opacity Mask](./2026-12-10-pseudo-niagara-fluids-shallow-water-puddle-source-actors)
- 2026-12-10: [Blood Puddles on a Sloped Landscape in UE5: Deferred Decals Sized to the Slope, a Procedural Outline from World-Space Noise, and Foot Splashes from a Line Trace](./2026-12-10-pseudo-blood-puddle-decals-landscape-foot-splash-trace)
- 2026-12-10: [A Background Battle Without AI in UE5: PlayAnimation on Skeletal Mesh Components, Full-Body Copies of Additive Clips, a Replicated Kill Time and Frozen Corpses with bNoSkeletonUpdate](./2026-12-10-pseudo-staged-battle-single-node-additive-clips-frozen-corpses)
- 2026-12-08: [A One-Use Teleport Portal in UE5 Multiplayer: ClientSetCameraFade Instead of a New RPC, TeleportTo Plus ClientSetRotation, Real-Time Phases That Slow Motion Cannot Stretch, and a Replicated Close](./2026-12-08-pseudo-one-way-portal-teleport-camera-fade)
- 2026-12-08: [One Post Process Look for Every Map in UE5: Camera PostProcessSettings Win Over Volumes, Map Volumes Keep Only Exposure and Grading, and Histogram Exposure Bands of Target ± 1.5 EV](./2026-12-08-pseudo-post-process-house-look-camera-owns)
- 2026-12-08: [A Black Hole Pull That Reads as Suction in UE5 Multiplayer: an Eased Spiral on the Server, a Body Stretch on Every Machine, and Custom Primitive Data Driving World Position Offset](./2026-12-08-pseudo-black-hole-pull-eased-spiral-body-stretch)
- 2026-12-07: [Seamless Travel With a Loading Screen in UE 5.8: Why the PlayerState Is New Anyway, a Slate Overlay That Survives the World Change, and Server-Decided Level Streaming Volumes for a Listen Server](./2026-12-07-pseudo-seamless-travel-loading-screen-server-streaming)
- 2026-12-07: [Killed Enemies That Stay Dead in a UE5 Save: Stable Enemy IDs Without ActorGuid, Kill XP Carried Over a Checkpoint Retry, and the SaveGame Version Field That Was Never Written Because It Equalled Its Default](./2026-12-07-pseudo-killed-enemies-stay-dead-save-version-default)
- 2026-12-07: [Pet Drone, Part 4: Companion Voice Chirps in UE5 Multiplayer Without New Replication, Mood Lists in a Data Asset, Replicated Tags and Health Read Locally, and One Gameplay Cue for the Server-Only Kill Event](./2026-12-07-pseudo-pet-drone-voice-chirps-gameplay-cue)
- 2026-12-06: [A Sprint That Feels Fast in UE5 Without Motion Blur Settings: Speed-Scaled FOV, Edge Blur and Speed Lines in One Post Process Material, Local to the Player and Eased on Real Time](./2026-12-06-pseudo-sprint-feel-speed-scaled-fov-edge-blur)
- 2026-12-06: [A Healing Potion on a Quick Slot in UE5 GAS Multiplayer: One Use-Blocker Function for Full Health and Empty Stacks, a Server Re-Check Against Double Presses, and Starting Items That a Loaded Save Does Not Refill](./2026-12-06-pseudo-quick-slot-potion-server-refusal-gas)
- 2026-12-06: [Combat Camera Effects in UE5 Multiplayer Without Stuck Values: Attack Punch, Perfect-Moment Zoom, Heavy-Hit Roll, Finisher Angle and Boss Pull-Back as Local Pulses Rebuilt Every Frame in the Player Camera Manager](./2026-12-06-pseudo-combat-camera-pulses-local-no-stuck-values)
- 2026-12-05: [Effects Only on a Perfect Combo Input in UE5 Multiplayer: a COND_SkipOwner Flag on the Ability System Component Read by Anim Notifies, Not a Predicted Gameplay Cue, and a Timing Hint From Montage_GetPosition](./2026-12-05-pseudo-perfect-input-effects-replicated-flag-anim-notify)
- 2026-12-05: [An Enemy Attack Telegraph in UE5 GAS That Tells the Player Which Defense Works: a Gameplay Cue That Follows the Attack Montage, a Flash That Ends on the Hit Frame, and an Enum Rename With EnumRedirects](./2026-12-05-pseudo-enemy-attack-telegraph-gameplay-cue-montage-flash)
- 2026-12-05: [Turning a Marketplace Environment Into a Playable Boss Level in UE5: Collision Per Instance, Flood-Fill Boundary Walls, a Sphere Trigger and Dynamic NavMesh for a Rising Arena Floor](./2026-12-05-pseudo-boss-arena-blockout-rising-floor-dynamic-navmesh)
- 2026-12-04: [Parkour, Part 4: Vaulting Thin Walls in UE5 Multiplayer: a Vault That Runs Only When the Mantle Finds No Floor, a Landing Search Behind the Wall and a Server Re-Scan](./2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback)
- 2026-12-04: [Shots That Pass Through Walls When the Gun Pokes Through Them in UE5: a Capsule-to-Muzzle Line Trace for Bullets and a Sphere Sweep Start for Projectiles](./2026-12-04-pseudo-muzzle-through-wall-capsule-trace-sphere-sweep)
- 2026-12-04: [Per-Map Rules in UE5 With One Data Asset: Stage Data Found by the Game Mode, an Attribute Block as a Gameplay Effect With an Ongoing Tag Requirement, and One Save Switch](./2026-12-04-pseudo-stage-data-asset-ongoing-tag-requirement)
- 2026-12-03: [Crates and Pillars That Fade Instead of Pulling the Camera In: One Role per Object, LineTraceComponent on Camera-Ignored Props, and the Aim Trace That Hit a Faded Pillar in UE5](./2026-12-03-pseudo-camera-fade-objects-custom-primitive-data)
- 2026-12-03: [UE5 Over-the-Shoulder Camera Next to a Wall: Why the Spring Arm Collapses the Shoulder Offset, a Shift to the Open Side, and a Dither Fade With Custom Primitive Data](./2026-12-03-pseudo-spring-arm-shoulder-swap-dither-fade)
- 2026-12-03: [A UE5 Camera Shake for Hits Taken That Feels Like Weight, Not Jitter: a One-Push Kick Pattern, One Shake Channel, and a Push Measured From the Player, Not the Camera](./2026-12-03-pseudo-hit-taken-camera-shake-kick-direction)
- 2026-12-02: [Ending a UE5 GAS Dash When the Move Ends, Not When the Montage Does: bStopWhenAbilityEnds, a Stop That Came Back as OnInterrupted, and FlushServerMoves](./2026-12-02-pseudo-dash-ends-at-root-motion-finish)
- 2026-12-02: [Parkour, Part 3: A Slope Slide in UE5 Multiplayer With No Ability and No RPC: a Custom Movement Mode Started Inside PhysWalking, IsMovingOnGround and a Floor Check That Caused Corrections](./2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc)
- 2026-12-02: [Parkour, Part 2: A Predicted Ladder in UE5 Multiplayer With a MOVE_Custom Rail Mode, Exits Sent as Target Data, a Simulated-Proxy Fix in PhysCustom and Walk-In Grabs](./2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail)
- 2026-12-01: [Parkour, Part 1: A Predicted Mantle in UE5 Multiplayer With Motion Warping, a Server Re-Check, Grab Assist and Two Warp Windows to Put the Hands on the Ledge](./2026-12-01-pseudo-parkour-mantle-motion-warping-server-check)
- 2026-12-01: [Attack Tokens in UE5: Limiting How Many Enemies Attack at Once, With One Return Point, EQS Strafe Spots and Detour Crowd](./2026-12-01-pseudo-attack-tokens-strafe-eqs)
- 2026-12-01: [Ranged, Artillery and Flying Enemies in UE5: Backing Away on the Nav Mesh, a Lobbed Shell With SuggestProjectileVelocity_CustomArc, and a Flyer That Uses RequestDirectMove Instead of Navigation](./2026-12-01-pseudo-enemy-roles-ranged-artillery-flying)
- 2026-11-30: [Hit Feedback in UE5 Multiplayer: Which Machine Plays the Flash, Rumble, Sound and Hit Marker, a Marker Confirmed From PostGameplayEffectExecute, and a Recoil Kick That Leaves Aim Alone](./2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker)
- 2026-11-30: [Burn, Slow and Poison Status Effects in UE5 GAS: a Stack Limit That Refreshes the Timer, a Stronger Slow That Has to Replace the Running One, and Looks Driven by Replicated Tags](./2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh)
- 2026-11-30: [A Thrown Grenade in UE5 GAS Multiplayer: a Server-Spawned Projectile, One Throw Function for Preview and Server, an Airburst by Lifting the Arc, and Exclusive Skill Upgrades](./2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst)
- 2026-11-29: [Weapon Stances and Shots Fired by Anim Notifies in UE5 GAS: an Upper-Body Hold Pose, Paid Rounds the Server Counts, and a Bullet Index NetSerialize Dropped](./2026-11-29-pseudo-ranged-stances-anim-notify-shots)
- 2026-11-29: [Hard Landings and Knockback in UE5: One Fall Threshold From the Apex, Camera Shakes as Data, and Ending a Hit React When the Root Motion Push Ends](./2026-11-29-pseudo-hard-landing-knockback-animation-vs-movement)
- 2026-11-29: [Lock-On That Only Picks What the Camera Shows in UE5: ProjectWorldLocationToScreen, a Screen Ellipse, a Camera Sight Trace and a Tolerant Server Check](./2026-11-29-pseudo-lock-on-screen-space-targeting)
- 2026-11-27: [Sword Slash Marks and Bullet Decals in UE5: Passing the Look Through the Gameplay Effect Context and Projecting Decals on the Visible Mesh](./2026-11-27-pseudo-hit-marks-gameplay-cue-decals)
- 2026-11-27: [Ranked Passive Skills in UE5 GAS: One Replicated Attribute per Bonus and a Per-Rank SetByCaller Magnitude](./2026-11-27-pseudo-ranked-skill-nodes-replicated-attributes)
- 2026-11-27: [Stopping a Chaos Cloth Coat From Folding Over in UE5: Capping Max Distance by Depth, Measuring the Hem Angle, and the Iteration Count That Undid It](./2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth)
- 2026-11-26: [Light and Heavy Attacks From One GAS Combo Ability: Granting It Twice With Different Input Tags and Blocking With BlockAbilitiesWithTag in UE5](./2026-11-26-pseudo-light-heavy-combo-one-ability-two-specs)
- 2026-11-26: [Training Dummies in UE5 Without a New Enemy Class: A Data-Asset Flag, a Health Floor Tag and a Per-Hit Damage Breakdown Log](./2026-11-26-pseudo-training-dummies-combat-test-map)
- 2026-11-26: [A Perfect Dodge That Never Gets Hit: Judging Backward Dodges From the Dash Start With FMath::SegmentDistToSegmentSafe in UE5](./2026-11-26-pseudo-backward-perfect-dodge-dash-start-check)
- 2026-11-25: [Perfect-Dodge Slow Motion in UE5 GAS: Ending It on Any Attack With AbilityActivatedCallbacks, Easing World Time Dilation and Keeping the Effects on Real Time](./2026-11-25-pseudo-glitch-time-perfect-dodge-slow-motion)
- 2026-11-25: [Pet Drone, Part 3: A Local Scan Pulse in UE5 With Custom Depth Stencil Outlines, a Post Process Material and the Blendable Location Traps (Auto Exposure, TSR Jitter, Upscaled UVs)](./2026-11-25-pseudo-pet-drone-scan-custom-stencil-post-process)
- 2026-11-25: [Pet Drone, Part 2: A Companion That Only Shoots What the Player Hit, With OnGameplayEffectAppliedDelegateToTarget and Kill Credit Through the Instigator in UE5 GAS](./2026-11-25-pseudo-pet-drone-attack-target-kill-credit)
- 2026-11-24: [Pet Drone, Part 1: A Flying Companion That Follows the Player in UE5 With a Plain AAIController, a State Tree and RequestDirectMove Steering](./2026-11-24-pseudo-pet-drone-follow-statetree)
- 2026-11-24: [A Replicated, Saved Inventory on the PlayerState in UE5: Item Data Assets, One GAS Consumable Ability and Pickups That Survive a Load](./2026-11-24-pseudo-inventory-playerstate-replicated-saved)
- 2026-11-24: [Quick-Time Events in UE5 Under Slow Motion: Judge on GetRealTimeSeconds, a Remappable Enhanced Input Context and a Single-Player-Only Rule](./2026-11-24-pseudo-qte-real-time-judge-enhanced-input)
- 2026-11-23: [A 2D Side-Scrolling Section Inside a 3D UE5 Game: CharacterMovement Plane Constraint, a Side Camera Mode and Why GetBaseAimRotation Rejected Every Shot](./2026-11-23-pseudo-2d-side-scroll-plane-constraint)
- 2026-11-23: [NPC Dialogue and a Side Quest in UE5 With No Quest Component: Data Asset Dialogue Trees, Gameplay Tag World Flags and a Consequence You See Next Visit](./2026-11-23-pseudo-npc-dialogue-quests-world-flags)
- 2026-11-23: [A Puzzle Kit for a UE5 Multiplayer Game: Boolean Signals, Soft Actor References, Server-Clock Doors and Hittable Puzzle Pieces Without an Ability System](./2026-11-23-pseudo-puzzle-gimmick-signal-system)
- 2026-11-23: [A Flying ACharacter Bobs at the Water Surface in UE5: bCanSwim Defaults to True and PhysicsVolumeChanged Switches It to MOVE_Swimming](./2026-11-23-pseudo-flying-character-bcanswim-water-bob)
- 2026-11-23: [A Dead Player Gets Up After Pressing Attack in UE5 GAS: State.Dead Missing From ActivationBlockedTags, and Two Other Ways a Death Montage Breaks](./2026-11-23-pseudo-dead-player-ability-replaces-death-montage)
- 2026-11-23: [Gameplay Cues Never Reach PIE Clients When Fired From Editor Python: FEditorScriptExecutionGuard Makes Every RPC Local in UE5](./2026-11-23-pseudo-editor-python-rpcs-run-locally)
- 2026-11-22: [A UE5 Settings Menu With Key Remapping: UGameUserSettings, Enhanced Input User Settings, a CommonUI Activatable Screen and Gamepad Navigation That Works](./2026-11-22-pseudo-settings-menu-key-remapping-commonui)
- 2026-11-22: [Save, Load and Checkpoint Retry for a UE5 Listen-Server Game: USaveGame, a Game Instance Subsystem, SaveGame Properties and a Run That Survives ServerTravel](./2026-11-22-pseudo-save-load-checkpoints-listen-server)
- 2026-11-22: [Health Bars for a UE5 Multiplayer Action Game: Overhead Bars Built in C++ UMG, a Boss Bar on Engage, and Per-Viewer Hiding Without Replication](./2026-11-22-pseudo-combat-ui-overhead-boss-bars)
- 2026-11-22: [A Hit From Behind Lights the Top of the Screen: Camera Pitch in UnrotateVector and a Yaw-Only Frame for UE5 Damage Direction Indicators](./2026-11-22-pseudo-hit-direction-indicator-camera-pitch)
- 2026-11-22: [A Low-Health Heartbeat That Plays but Can't Be Heard in UE5: 98 % of the Energy Below 150 Hz, and How to Meter the Real Output](./2026-11-22-pseudo-low-health-heartbeat-not-heard)
- 2026-11-22: [A Dead Player Stands Up When the UE5 Death Montage Ends: a Parked Section End and Two Touching Anim Segments](./2026-11-22-pseudo-death-montage-stands-up-touching-segments)
- 2026-11-22: [UE5 AI That Hitches While Walking: StopMovement Resets Velocity, a Random EQS Pick Reverses the Strafe, and Unsmoothed Blend Space Inputs](./2026-11-22-pseudo-ai-stopmovement-velocity-reset-hitch)
- 2026-11-22: [UE5 Ragdoll Corpses That Jump Seconds Later or Climb a Slope: Ragdoll Self-Collision, Joint Limits and a Death Pose Inside the Ground](./2026-11-22-pseudo-ragdoll-corpse-jumps-climbs-slope)
- 2026-11-20: [A Large UE5 Enemy That Twitches While Strafing: Detour Crowd MaxAgentRadius and the Braking Frame](./2026-11-20-pseudo-detour-crowd-max-agent-radius-jitter)
- 2026-11-20: [UE5 Ragdoll Launches Into the Air on Death: Montage Auto Blend-Out, Unlimited Depenetration and Joints That Start Apart](./2026-11-20-pseudo-ragdoll-launch-on-death)
- 2026-11-20: [Tap to Dodge, Hold to Sprint on One Key in UE5: a C++ Tap/Hold Judge on Enhanced Input, Real-Time Thresholds and a Dash on Release](./2026-11-20-pseudo-dodge-tap-sprint-hold)
- 2026-11-20: [UE5 AI Perception With Awareness States: Sight, Hearing, Damage and Seeing an Ally Get Hit, Mapped Into a State Tree by Tags](./2026-11-20-pseudo-ai-perception-awareness-states)
- 2026-11-20: [Undoing a Random Result in UE5 GAS: a Server-Checked Re-Roll Window and 3d6 Keep-Highest-Two Advantage](./2026-11-20-pseudo-dice-advantage-reroll-undo)
- 2026-11-19: [Coyote Time, Fall Damage and a Break-Fall Landing in UE5 Multiplayer: CanJumpWhileFalling, Landed Velocity and a Client That Lands First](./2026-11-19-pseudo-coyote-time-fall-damage-break-fall)
- 2026-11-19: [Server-Checked Interaction and Listen-Server Travel in UE5: an Interactable Interface, a Local Focus Component and ServerTravel From a Portal](./2026-11-19-pseudo-interact-portal-server-travel)
- 2026-11-19: [Server-Validated Hitscan in UE5 GAS: Predicted Ammo Cost, an Ammo ID in Every Shot, and a Shotgun Spread the Server Can Re-Check](./2026-11-19-pseudo-hitscan-pistols-server-validated)
- 2026-11-18: [A UE5 Boss With Data Phases and a State Tree: Super-Armor Enrage, Authored Attack Patterns, a Linked Combat Loop and a Server-Judged Thrown Rock](./2026-11-18-pseudo-boss-phases-statetree)
- 2026-11-18: [Breakable Body Parts With Their Own HP in UE5 GAS: Bone-to-Part Lookup, a Meta Attribute, and a Shielded Hit That Played No GameplayCue](./2026-11-18-pseudo-breakable-parts-shield)
- 2026-11-18: [Area Attacks in UE5 GAS the Server Can Trust: One Sphere Query, Multi-Target Target Data and a Telegraph Ring Timed by the Montage](./2026-11-18-pseudo-aoe-attacks-server-validated)
- 2026-11-17: [Hit Reactions, a Groggy Gauge and Break-Fall in UE5 GAS: Reaction Tiers, a Server Hit React Ability, and an Ability Trigger That Fired on Child Tags](./2026-11-17-pseudo-hit-reactions-groggy-break-fall)
- 2026-11-17: [A Server-Rolled 2d6 Dice Ability in UE5 GAS: Pips as an Attribute, a Throw Notify, FRandomStream and a DataTable of Effects](./2026-11-17-pseudo-dice-roll-ability-gas)
- 2026-11-17: [Fair Parry and Dodge Windows on a UE5 Listen Server: Press Timestamps, a 0.15 s Grace, and GAS Target Data](./2026-11-17-pseudo-server-judged-parry-dodge)
- 2026-11-16: [Witch Time in UE5 Without Slowing the Player: a Time Dilation Stack, CustomTimeDilation, Hitstop and a Predicted Hit Cue](./2026-11-16-pseudo-time-dilation-lock-on-hitstop)
- 2026-11-16: [A Server-Validated Skill Tree in UE5 GAS: XP From Kills, Level Growth Effects, Four Node Types and a Clean Respec](./2026-11-16-pseudo-skill-tree-progression-gas)
- 2026-11-16: [Elemental Damage, Resistances and Status Buildup in UE5 GAS: Data Assets, One Execution, and a Poison DoT That Counted Stacks Twice](./2026-11-16-pseudo-elements-resistances-gas)
- 2026-11-15: [Predicted Weapon Swap and Auto-Stow in UE5 GAS: One Ability, One Anim Notify, and a Combat Timer](./2026-11-15-pseudo-weapon-swap-auto-stow)
- 2026-11-15: [A UE5 State Tree Enemy AI With One GAS Attack Ability: Data-Driven Attack Selection for a Melee Grunt](./2026-11-15-pseudo-enemy-ai-statetree-core)
- 2026-11-15: [Toes Sinking Into the Floor on the First Step and on Jumps in UE5: a Foot Floor Guard After Foot Placement](./2026-11-15-pseudo-foot-floor-guard)
- 2026-11-15: [UE5 Enemy Melee That Whiffs on a Standing Player: AI MaxRange and Facing vs. Where the Clip's Weapon Lands](./2026-11-15-pseudo-boss-swing-whiffs-reach)
- 2026-11-15: [A Raised Arm Tears the Coat, Aiming Up Fades the Body: Two UE5 Causes Behind One Clipping Report](./2026-11-15-pseudo-grenade-aim-coat-shoulder)
- 2026-11-14: [Data-Driven RPG Stats in UE5 GAS: Curve Tables, Modifier Magnitude Calculations and One Infinite Effect](./2026-11-14-pseudo-data-driven-stats-mmc)
- 2026-11-14: [Melee Hit Detection in UE5 With GAS Target Data: Blade Sweeps, Physics Asset Bones and Server Validation](./2026-11-14-pseudo-melee-hit-detection-build)
- 2026-11-14: [Building a UE5 Melee Combo With One Gameplay Ability: A Combo Graph, Montage Sections and a Predicted Advance](./2026-11-14-pseudo-melee-combo-graph-build)
- 2026-11-14: [A Hitch That Always Hit at 61 Seconds: UE5 Garbage Collection, Not the Content on Screen](./2026-11-12-pseudo-gc-hitch-at-61-seconds)
- 2026-11-12: [A Status Look the Client Never Showed: Replicated Gameplay Tags That Arrive Before BeginPlay](./2026-11-07-pseudo-status-look-missing-on-client)
- 2026-11-11: [Two Enemies Nothing Could Hurt: Meshes With No Physics Asset in UE5](./2026-11-06-pseudo-buff-enemies-no-physics-asset)
- 2026-11-10: [The Same Trap From the Front: A Niagara Refraction Trail That Erased the Attacker's Torso](./2026-11-05-pseudo-sword-distortion-cuts-body-front)
- 2026-11-09: [A Niagara Burn Effect With No Flames, and a Re-Activate That Crashed the UE5 Editor](./2026-11-05-pseudo-burn-status-recursion-crash)
- 2026-11-09: [A Dash That Cut the Player in Half: A Niagara Refraction Ribbon Edge-On to the Camera](./2026-11-05-pseudo-dash-distortion-cuts-body)
- 2026-11-08: [Distortion Effects That Drew Nothing: r.RefractionQuality and Medium Scalability](./2026-11-05-pseudo-distortion-effects-draw-nothing)
- 2026-11-07: [A Beam That Started Off the Gun: Stale Bones on Off-Screen Remote Players in UE5](./2026-11-05-pseudo-remote-shot-stale-muzzle)
- 2026-11-07: [Bringing Back the Dash Pose: A Longer Montage Blend-Out That Ended the UE5 Dash Ability Early](./2026-11-05-pseudo-dash-pose-blend-out-cuts-dash)
- 2026-11-06: [Knocked Back With Pistols Out: An Aiming Torso, Foot IK and a UE5 Hit Reaction Fix That Took Two Rounds](./2026-11-04-pseudo-pistol-knockback-broken-legs)
- 2026-11-06: [My Safety Net Ended Healthy Shots: Montage_IsPlaying and the Blend-Out](./2026-11-04-pseudo-fire-blend-out-false-stuck)
- 2026-11-06: [The Gun Dipped on Every Ammo Switch: UE5 Montages Blend In From the Slot, Not the Screen](./2026-11-04-pseudo-ammo-switch-gun-dip)
- 2026-11-05: [Switch Ammo, Press Fire, Nothing Happens: Three UE5 GAS Bugs Behind One Report](./2026-11-04-pseudo-ammo-switch-lost-presses)
- 2026-11-05: [The Pistols That Wouldn't Fire: A Bug I Couldn't Reproduce and the Auto-Stow It Pointed To](./2026-11-03-pseudo-pistols-wont-fire-after-swap)
- 2026-11-05: [Three Foot Bugs That Weren't Foot IK: A Sunken Idle Foot, a Dragging Dash Leg and UE5 Foot Placement](./2026-11-02-pseudo-idle-foot-sink-dash-leg-drag)
- 2026-11-05: [The Coat Wasn't Clipping, the Idle Was: Telling Chaos Cloth from Animation in UE5](./2026-11-01-pseudo-coat-through-thigh-relaxed-idle)
- 2026-11-04: [A Coat That Shattered Only After a Fresh Spawn: Chaos Cloth Anim Drive in UE5, and the Test That Hid It](./2026-11-01-pseudo-coat-shards-anim-drive)
- 2026-11-04: [A Lock-On That Waited for the Release: Moving a UE5 Input Tap Decision to the Press](./2026-11-01-pseudo-lock-on-click-on-press)
- 2026-11-04: [A Groggy Gauge That Never Filled: A UE5 Data Asset Where 0 Means Off and the Log Says Nothing](./2026-10-23-pseudo-player-groggy-never-triggers)
- 2026-11-03: [Planning a First Steam Release Backwards: Fees, Waiting Periods and Fixed Dates](./2026-10-22-pseudo-steam-release-backwards)
- 2026-10-29: [A Red Lumen Warning on an Empty Menu Map: Exposure, Cached Lighting and Why I Turned Lumen Off](./2026-10-22-pseudo-menu-lumen-exposure-warning)
- 2026-10-29: [Start Pressed, Nothing Moves: FInputModeUIOnly Survives OpenLevel in UE5](./2026-10-22-pseudo-menu-start-no-control)
- 2026-10-29: [The Hit Cue That Was Never Registered: GameplayCueName and a Blueprint Child](./2026-10-20-pseudo-hit-cue-never-plays)
- 2026-10-28: [A Guard That Never Let Go: WaitInputRelease in UE 5.8](./2026-10-20-pseudo-guard-input-release)
- 2026-10-28: [Hits That Only Landed When the Host Was Watching: Bones That Don't Refresh on a UE5 Listen Server](./2026-10-20-pseudo-offscreen-enemy-hits)
- 2026-10-28: [Two UE5 Bugs from the First Enemy: A Spring Arm That Jerked the Camera and an AI Controller with Tick Off](./2026-10-20-pseudo-first-enemy-camera-and-facing)
- 2026-10-28: [The Server Never Swapped: Ending a LocalPredicted GAS Ability Too Early in UE5](./2026-10-19-pseudo-predicted-weapon-swap)
- 2026-10-27: [A Greatsword at the Hip and Swings That Hit Nothing: Paragon Bone Names and UE5 Hit Detection](./2026-10-19-pseudo-greatsword-grip-and-hits)
- 2026-10-27: [Air Control 0.05: Why My Character Couldn't Change Direction After a Jump](./2026-10-16-pseudo-air-control)
- 2026-10-26: [Putting a MetaHuman Face on a Paragon Body, Part 5: The Coat Stops Flapping and the Braids Won't Calm Down](./2026-10-15-pseudo-metahuman-paragon-5-cloth-and-hair)
- 2026-10-26: [Putting a MetaHuman Face on a Paragon Body, Part 4: Grooms That Scatter and Hair That Vanishes at Mid Range](./2026-10-15-pseudo-metahuman-paragon-4-grooms)
- 2026-10-25: [Putting a MetaHuman Face on a Paragon Body, Part 3: Removing a Head Without Losing the Shirt](./2026-10-14-pseudo-metahuman-paragon-3-headless-mesh)
- 2026-10-25: [Putting a MetaHuman Face on a Paragon Body, Part 2: Making the Face Follow a Head It Wasn't Built For](./2026-10-14-pseudo-metahuman-paragon-2-face-attach)
- 2026-10-24: [Putting a MetaHuman Face on a Paragon Body, Part 1: Four Setup Blockers Before Assemble](./2026-10-14-pseudo-metahuman-paragon-1-setup)
- 2026-10-15: [Why WASD Did Nothing: A Player Controller with Tick Turned Off](./2026-10-13-pseudo-player-controller-tick-blocks-input)
- 2026-10-15: [Git Setup for a UE5 Project Before the First Push](./2026-10-11-pseudo-git-setup)

## Tumble Teams

An Unreal Engine 5 multiplayer game.

- 2026-11-04: [Tumble Teams DevLog #3: Five Minigames on One Match Flow](./2026-10-24-tumble-teams-devlog-03-minigame-playlist)
- 2026-10-05: [Server-Side Damage and Hit Detection for Melee Abilities in UE5 GAS](./2026-10-03-tumble-teams-damage-and-hit-detection)
- 2026-10-05: [Why Mixamo Animations Broke on My Character, and the Retargeting Pipeline That Fixed It](./2026-10-03-tumble-teams-mixamo-retargeting)
- 2026-10-05: [Moving Health into GAS Attributes in UE5, and Head-Up Bars for Every Player](./2026-10-02-tumble-teams-gas-health-and-head-ui)
- 2026-10-05: [Replicated Stamina and Predicted Sprint with UE5's Gameplay Ability System](./2026-10-02-tumble-teams-gas-stamina-and-sprint)
- 2026-10-05: [Swapping in a New UE5 Character: Root Motion, Jump Clips, and a Blank BlendSpace](./2026-10-02-tumble-teams-root-motion-and-blendspace)
- 2026-10-05: [Testing a UE5 Chat Plugin with Two Players](./2026-09-27-tumble-teams-chat-two-player-testing)
- 2026-10-05: [Why Enter Wouldn't Open My UE5 Chat Box (and Why It Crashed with Two Players)](./2026-09-10-tumble-teams-chat-focus-bugs)
- 2026-10-03: [Tumble Teams DevLog #2: Data-Driven Input and Preparing for GAS in UE5](./2026-10-03-tumble-teams-devlog-02-input-and-pawn-init)
- 2026-10-03: [Why Only the Listen-Server Host Couldn't Move: BeginPlay Runs Before Possess in UE5](./2026-09-18-tumble-teams-listen-server-host-cant-move)
- 2026-10-03: [Tumble Teams DevLog #1: Building a Server-Authoritative Chat Plugin in UE5](./2026-08-11-tumble-teams-devlog-01-chatcore)

## Arcade Web

Small browser games built with TypeScript, Canvas 2D, and WebAudio, playable on this site.

- 2026-12-03: [Jet Rush: Making an Endless Runner Faster Without Making It Impossible](./2026-12-03-arcade-web-jet-rush-difficulty-by-distance)
- 2026-12-03: [Melon Merge Update: A Shake That Actually Loosens the Pile, Special Fruit and a Paused Game-Over Timer](./2026-12-03-arcade-web-melon-merge-shake-special-fruit)
- 2026-10-15: [Moving Each Arcade Web Game into Its Own Repository](./2026-10-15-arcade-web-one-repo-per-game)
- 2026-10-15: [Bug Squash: Rebuilding a Neon Copy as a Retro Terminal](./2026-10-14-arcade-web-bug-squash-terminal-redesign)
- 2026-10-15: [Building Stack Up in Small Steps with a Three-Agent Loop](./2026-10-13-arcade-web-stack-up)

## Unity Games

Small Unity 6 games with web builds that run on this site: Bukang Run and Toy Claw.

- 2026-12-03: [Bukang Run in Three Builds: Oxygen-Free Diving, a Faster Ramp and a See-Through Unity Water Plane](./2026-12-03-bukang-run-three-builds)
- 2026-12-03: [Toy Claw: From a Two-Button Arcade Claw to Free Four-Way Control in Unity](./2026-12-03-toy-claw-two-buttons-to-free-claw)

## Building devcol.net

How this site itself was put together.

- 2026-10-30: [Cookie-Free Analytics for devcol.net on Cloudflare Workers](./2026-10-23-devcol-analytics)
- 2026-09-17: [Building devcol.net](./2026-09-17-building-devcol-net)
-->
