# Autopost ledger

Source notes that have already been handled (posted, merged into another post, or skipped on purpose).
The autopost run reads this file to find what's new, and appends one line per source it handles.
Format: `- <repo>: <source path or commit range> -> <post slug | skipped: reason>`

## Cut-off as of 2026-11-04

- PSEUDO: Documents/Debugging/DBG-001 .. DBG-030 -> all handled (posted, merged into a series, or skipped)
- TumbleTeams: Documents/Devlogs/* up to devlog_2026-10-03_DamageAndHitDetection.md -> all posted
- TumbleTeams: commits up to df86fec (2026-10-24, minigame playlist work) -> 2026-10-24-tumble-teams-devlog-03-minigame-playlist

## PSEUDO issue records (Documents/Issues)

Format: `- PSEUDO: Documents/Issues/ISS-NNN <name>.md -> <post slug | skipped: reason>`. Records not listed (e.g. ISS-008, still open) are picked up by a later run.

- PSEUDO: Documents/Issues/ISS-004 Anim Layers.md -> skipped: no general lesson (130-word asset list)
- PSEUDO: Documents/Issues/ISS-005 Face Swap.md -> skipped: covered by the MetaHuman on Paragon series (2026-10-14/15 posts)
- PSEUDO: Documents/Issues/ISS-006 Foot IK.md -> skipped: no general lesson beyond 2026-11-02-pseudo-idle-foot-sink-dash-leg-drag (under 300 words)
- PSEUDO: Documents/Issues/ISS-007 Melee Combo.md -> 2026-11-14-pseudo-melee-combo-graph-build
- PSEUDO: Documents/Issues/ISS-016 Weapon Core.md -> 2026-11-14-pseudo-melee-hit-detection-build (folded)
- PSEUDO: Documents/Issues/ISS-017 Hit Pipeline A.md -> 2026-11-14-pseudo-melee-hit-detection-build
- PSEUDO: Documents/Issues/ISS-018 Stats and Data B1.md -> 2026-11-14-pseudo-data-driven-stats-mmc
- PSEUDO: Documents/Issues/ISS-012 Foot Sinking On Start And Jump.md -> 2026-11-15-pseudo-foot-floor-guard
- PSEUDO: Documents/Issues/ISS-019 AI Core.md -> 2026-11-15-pseudo-enemy-ai-statetree-core
- PSEUDO: Documents/Issues/ISS-021 Weapon Swap.md -> 2026-11-15-pseudo-weapon-swap-auto-stow (folded)
- PSEUDO: Documents/Issues/ISS-022 Non-Combat Mode.md -> 2026-11-15-pseudo-weapon-swap-auto-stow
- PSEUDO: Documents/Issues/ISS-324 Grenade Aim Coat.md -> skipped: covered by 2026-11-15-pseudo-grenade-aim-coat-shoulder
- PSEUDO: Documents/Issues/ISS-544 Sevarog Attack Whiffs.md -> skipped: covered by 2026-11-15-pseudo-boss-swing-whiffs-reach
- PSEUDO: Documents/Issues/ISS-025 Elements and Resistances B2.md -> 2026-11-16-pseudo-elements-resistances-gas
- PSEUDO: Documents/Issues/ISS-026 Progression and Skill Tree.md -> 2026-11-16-pseudo-skill-tree-progression-gas
- PSEUDO: Documents/Issues/ISS-030 Lock-On and Feel.md -> 2026-11-16-pseudo-time-dilation-lock-on-hitstop
- PSEUDO: Documents/Issues/ISS-035 Defense.md -> 2026-11-17-pseudo-server-judged-parry-dodge
- PSEUDO: Documents/Issues/ISS-038 Dice.md -> 2026-11-17-pseudo-dice-roll-ability-gas
- PSEUDO: Documents/Issues/ISS-040 Reactions and Status.md -> 2026-11-17-pseudo-hit-reactions-groggy-break-fall
- PSEUDO: Documents/Issues/ISS-042 AoE.md -> 2026-11-18-pseudo-aoe-attacks-server-validated
- PSEUDO: Documents/Issues/ISS-044 Part Health.md -> 2026-11-18-pseudo-breakable-parts-shield
- PSEUDO: Documents/Issues/ISS-045 Boss Rampage.md -> 2026-11-18-pseudo-boss-phases-statetree
- PSEUDO: Documents/Issues/ISS-049 Ranged Shooting.md -> 2026-11-19-pseudo-hitscan-pistols-server-validated
- PSEUDO: Documents/Issues/ISS-079 Ranged Redesign.md -> 2026-11-19-pseudo-hitscan-pistols-server-validated (later redesign of the same feature, written as one post)
- PSEUDO: Documents/Issues/ISS-052 Game Flow and Interact.md -> 2026-11-19-pseudo-interact-portal-server-travel
- PSEUDO: Documents/Issues/ISS-056 Jump and Landing.md -> 2026-11-19-pseudo-coyote-time-fall-damage-break-fall
- PSEUDO: Documents/Issues/ISS-058 Dice Unlocks.md -> 2026-11-20-pseudo-dice-advantage-reroll-undo
- PSEUDO: Documents/Issues/ISS-060 AI Perception.md -> 2026-11-20-pseudo-ai-perception-awareness-states
- PSEUDO: Documents/Issues/ISS-064 Batch 1 Fixes.md -> skipped: chore (batch fixes; menu input fix already posted as 2026-10-22-pseudo-menu-start-no-control)
- PSEUDO: Documents/Issues/ISS-067 Menu Debug Docs.md -> skipped: chore (debug-doc work, no code change)
- PSEUDO: Documents/Issues/ISS-069 Main Menu Buttons.md -> skipped: no general lesson (short placeholder menu-button pass, later replaced by the UI rework)
- PSEUDO: Documents/Issues/ISS-071 Unlock All Cheat.md -> skipped: chore (cheat)
- PSEUDO: Documents/Issues/ISS-073 Non-Combat Tuning.md -> skipped: chore (tuning-only)
- PSEUDO: Documents/Issues/ISS-075 Level Metrics and Gym.md -> skipped: covered by /wiki/pseudo/systems/level-metrics (gym, method and numbers already there)
- PSEUDO: Documents/Issues/ISS-077 Sprint Tap Hold.md -> 2026-11-20-pseudo-dodge-tap-sprint-hold
- PSEUDO: Documents/Issues/ISS-613 Enemy Ragdoll Launch.md -> skipped: covered by 2026-11-20-pseudo-ragdoll-launch-on-death
- PSEUDO: Documents/Issues/ISS-614 Prime Helix Move-Off Jitter.md -> skipped: covered by 2026-11-20-pseudo-detour-crowd-max-agent-radius-jitter
- PSEUDO: Documents/Issues/ISS-081 Animation Pass.md -> skipped: chore (batch of animation feedback items: montage rate scales, clip swaps, a stowed layer)
- PSEUDO: Documents/Issues/ISS-083 Combat UI.md -> 2026-11-22-pseudo-combat-ui-overhead-boss-bars
- PSEUDO: Documents/Issues/ISS-085 Save Load and Checkpoints.md -> 2026-11-22-pseudo-save-load-checkpoints-listen-server
- PSEUDO: Documents/Issues/ISS-087 Settings UI and Key Remapping.md -> 2026-11-22-pseudo-settings-menu-key-remapping-commonui
- PSEUDO: Documents/Issues/ISS-089 Gimmick Kit and Puzzles.md -> 2026-11-23-pseudo-puzzle-gimmick-signal-system
- PSEUDO: Documents/Issues/ISS-091 NPC Dialogue and Side Quest.md -> 2026-11-23-pseudo-npc-dialogue-quests-world-flags
- PSEUDO: Documents/Issues/ISS-093 Side Scroll Section.md -> 2026-11-23-pseudo-2d-side-scroll-plane-constraint
- PSEUDO: Documents/Issues/ISS-095 QTE.md -> 2026-11-24-pseudo-qte-real-time-judge-enhanced-input
- PSEUDO: Documents/Issues/ISS-099 Project Review Pass.md -> skipped: chore (review pass: batch of fixes and montage / cloth tuning)
- PSEUDO: Documents/Issues/ISS-101 Asset Additions.md -> skipped: chore (asset additions)
- PSEUDO: Documents/Issues/ISS-103 Inventory Core.md -> 2026-11-24-pseudo-inventory-playerstate-replicated-saved
- PSEUDO: Documents/Issues/ISS-105 Build Fix Inventory Log Category.md -> 2026-11-24-pseudo-inventory-playerstate-replicated-saved (folded: unity-build log category fix)
- PSEUDO: Documents/Issues/ISS-110 Batch 2 Fixes.md -> skipped: chore (batch fixes)
- PSEUDO: Documents/Issues/ISS-112 Swap and Coat.md -> skipped: chore (follow-up fixes and cloth tuning)
- PSEUDO: Documents/Issues/ISS-118 Pet Drone Spawn and Follow.md -> 2026-11-24-pseudo-pet-drone-follow-statetree (Pet Drone series, part 1)
- PSEUDO: Documents/Issues/ISS-120 Camera View Rework.md -> skipped: chore (tuning-only: camera mode values)
- PSEUDO: Documents/Issues/ISS-123 Pet Drone Attack.md -> 2026-11-25-pseudo-pet-drone-attack-target-kill-credit (Pet Drone series, part 2)
- PSEUDO: Documents/Issues/ISS-125 Pet Drone Look and Tuning.md -> 2026-11-25-pseudo-pet-drone-attack-target-kill-credit (folded: look pass that closed part 2's leftovers, crossfaded clips)
- PSEUDO: Documents/Issues/ISS-127 Pet Drone Scan.md -> 2026-11-25-pseudo-pet-drone-scan-custom-stencil-post-process (Pet Drone series, part 3)
- PSEUDO: Documents/Issues/ISS-130 Leftover Cleanup.md -> skipped: chore (cleanup)
- PSEUDO: Documents/Issues/ISS-132 Glitch Time Feedback.md -> 2026-11-25-pseudo-glitch-time-perfect-dodge-slow-motion
- PSEUDO: Documents/Issues/ISS-134 Backdash Graze Perfect Dodge.md -> 2026-11-26-pseudo-backward-perfect-dodge-dash-start-check
- PSEUDO: Documents/Issues/ISS-136 Plugins VFX Cutscene UI.md -> skipped: chore (plugin enabling only)
- PSEUDO: Documents/Issues/ISS-137 Temp Player HP Bar.md -> skipped: no general lesson (placeholder HUD bar, to be replaced)
- PSEUDO: Documents/Issues/ISS-138 Combat Test Map and Training Dummies.md -> 2026-11-26-pseudo-training-dummies-combat-test-map
- PSEUDO: Documents/Issues/ISS-139 Combo Light Heavy Split.md -> 2026-11-26-pseudo-light-heavy-combo-one-ability-two-specs
- PSEUDO: Documents/Issues/ISS-140 Animation Pass 2.md -> skipped: chore (batch of animation feedback items: jump clips per mode, guard hold, dash pose, roll, stagger rate)
- PSEUDO: Documents/Issues/ISS-141 Coat Cloth Clipping and Flap.md -> 2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth
- PSEUDO: Documents/Issues/ISS-142 Lock-On Click.md -> skipped: covered by 2026-11-01-pseudo-lock-on-click-on-press
- PSEUDO: Documents/Issues/ISS-143 Glitch Time Skill Nodes.md -> 2026-11-27-pseudo-ranked-skill-nodes-replicated-attributes
- PSEUDO: Documents/Issues/ISS-144 Hit Marks.md -> 2026-11-27-pseudo-hit-marks-gameplay-cue-decals
- PSEUDO: Documents/Issues/ISS-155 Overnight Follow-up Fixes.md -> skipped: chore (batch follow-up fixes; its coat section is used in 2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth and its hit-mark section in 2026-11-27-pseudo-hit-marks-gameplay-cue-decals)
- PSEUDO: Documents/Issues/ISS-157 Coat Shards.md -> skipped: covered by 2026-11-01-pseudo-coat-shards-anim-drive
- PSEUDO: Documents/Issues/ISS-158 Lock-On Screen Targeting.md -> 2026-11-29-pseudo-lock-on-screen-space-targeting
- PSEUDO: Documents/Issues/ISS-167 Slash Mark Element Color.md -> skipped: chore (look-only follow-up to the hit marks: element colors for the slash decal)
- PSEUDO: Documents/Issues/ISS-168 Animation Fixes Feet Dash.md -> skipped: covered by 2026-11-02-pseudo-idle-foot-sink-dash-leg-drag (DBG-025); guard pose part was reverted
- PSEUDO: Documents/Issues/ISS-173 Landing Feel and Camera Shakes.md -> 2026-11-29-pseudo-hard-landing-knockback-animation-vs-movement
- PSEUDO: Documents/Issues/ISS-175 Knockback.md -> 2026-11-29-pseudo-hard-landing-knockback-animation-vs-movement (folded)
- PSEUDO: Documents/Issues/ISS-183 Twinblast FX.md -> skipped: chore (FX asset wiring and notify placement; its muzzle socket finding is mentioned in 2026-11-29-pseudo-ranged-stances-anim-notify-shots)
- PSEUDO: Documents/Issues/ISS-184 Ranged Stances.md -> 2026-11-29-pseudo-ranged-stances-anim-notify-shots
- PSEUDO: Documents/Issues/ISS-190 Scan Soft Look.md -> skipped: chore (look-only scan tuning)
- PSEUDO: Documents/Issues/ISS-192 Kwang FX.md -> skipped: chore (FX asset wiring and notify placement)
- PSEUDO: Documents/Issues/ISS-194 Theme Color.md -> skipped: chore (look-only: glow colors follow the selected ammo)
- PSEUDO: Documents/Issues/ISS-195 Drone Glow and Flashlight Key.md -> skipped: chore (look and a key binding)
- PSEUDO: Documents/Issues/ISS-196 Enemy Overhead Bar Combat Only.md -> skipped: no general lesson (300-word visibility rule for the enemy bar)
- PSEUDO: Documents/Issues/ISS-198 Shirt Slot Split.md -> skipped: chore (asset: mesh copy with split material slots)
- PSEUDO: Documents/Issues/ISS-200 Stowed Draw Input.md -> skipped: covered by 2026-11-03-pseudo-pistols-wont-fire-after-swap (answers DBG-026; draw-only rule is on /wiki/pseudo/systems/controls)
- PSEUDO: Documents/Issues/ISS-202 Polish Batch.md -> skipped: chore (polish batch)
- PSEUDO: Documents/Issues/ISS-203 Greatsword Glow.md -> skipped: chore (look-only: material copy and glow color)
- PSEUDO: Documents/Issues/ISS-204 Ammo Switch Blend.md -> skipped: covered by 2026-11-04-pseudo-ammo-switch-gun-dip
- PSEUDO: Documents/Issues/ISS-205 PIE Unlock Default.md -> skipped: chore (cheat / PIE default)
- PSEUDO: Documents/Issues/ISS-206 Dash Afterimage Weapons.md -> skipped: chore (look fix for the dash afterimage)
- PSEUDO: Documents/Issues/ISS-207 Split Mesh Colors.md -> skipped: chore (fix of copied material function links; possible debugging-style post later: re-pointed MaterialFunctionCall nodes lost 178 input links)
- PSEUDO: Documents/Issues/ISS-208 Kwang Twinblast SFX.md -> skipped: chore (asset copy and notify placement)
- PSEUDO: Documents/Issues/ISS-209 Kwang Ult Particles.md -> skipped: chore (asset import)
- PSEUDO: Documents/Issues/ISS-219 Run 2026-11-04 Feedback Batch.md -> skipped: chore (feedback batch; knockback legs part is DBG-029)
- PSEUDO: Documents/Issues/ISS-225 Vortex Grenade.md -> 2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst
- PSEUDO: Documents/Issues/ISS-229 Vortex Grenade Fixes and Trails.md -> 2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst (folded: pull, Cluster, Glitch Field, sky throw; trail part is look-only)
- PSEUDO: Documents/Issues/ISS-231 Ranged Trails Beam Dry Fire.md -> skipped: chore (look-only trails, beam and dry-fire sound)
- PSEUDO: Documents/Issues/ISS-232 Grenade Rework.md -> 2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst (later rework of the same feature, written as one post)
- PSEUDO: Documents/Issues/ISS-233 Status Effects and Debuff VFX.md -> 2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh
- PSEUDO: Documents/Issues/ISS-234 Melee Trails and Hit Streak.md -> skipped: chore (look-only melee trails)
- PSEUDO: Documents/Issues/ISS-240 Combat VFX Feedback.md -> 2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst (folded: airburst by lifting the arc; Poison cap 5 used in 2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh; rest is look feedback)
- PSEUDO: Documents/Issues/ISS-242 Forward Dash Pose.md -> skipped: covered by 2026-11-05-pseudo-dash-pose-blend-out-cuts-dash
- PSEUDO: Documents/Issues/ISS-243 Laser Muzzle On The Client.md -> skipped: covered by 2026-11-05-pseudo-remote-shot-stale-muzzle
- PSEUDO: Documents/Issues/ISS-244 Poison And Slow Particles.md -> skipped: chore (look-only follow-up; mentioned briefly in 2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh)
- PSEUDO: Documents/Issues/ISS-245 Trail Restyle And Distortion.md -> skipped: chore (look-only trail restyle; its distortion bugs are 2026-11-05-pseudo-distortion-effects-draw-nothing and 2026-11-05-pseudo-dash-distortion-cuts-body)
- PSEUDO: Documents/Issues/ISS-246 Hit Feedback Signals.md -> 2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker
- PSEUDO: Documents/Issues/ISS-247 Gravity Looks.md -> skipped: chore (look-only: second Gravity black hole look and a Niagara color fix)
- PSEUDO: Documents/Issues/ISS-248 Enemy Roles.md -> 2026-12-01-pseudo-enemy-roles-ranged-artillery-flying
- PSEUDO: Documents/Issues/ISS-249 Attack Tokens Strafe EQS.md -> 2026-12-01-pseudo-attack-tokens-strafe-eqs
- PSEUDO: Documents/Issues/ISS-250 Parkour Base And Mantle.md -> 2026-12-01-pseudo-parkour-mantle-motion-warping-server-check
- PSEUDO: Documents/Issues/ISS-251 Parkour Ladder.md -> 2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail
- PSEUDO: Documents/Issues/ISS-255 Parkour Slope Slide.md -> 2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc
- PSEUDO: Documents/Issues/ISS-256 Traversal Point Markers.md -> skipped: chore (look-only world marker and scan outline colour for ladders / poles)
- PSEUDO: Documents/Issues/ISS-260 Dash Recovery And Side Roll.md -> 2026-12-02-pseudo-dash-ends-at-root-motion-finish

## Handled after the cut-off

- PSEUDO: Documents/Debugging/DBG-031 Forward Dash Pose Cuts The Dash And Sinks The Feet (2026-11-05).md -> 2026-11-05-pseudo-dash-pose-blend-out-cuts-dash
- PSEUDO: Documents/Debugging/DBG-032 Remote Shot Starts At A Stale Muzzle (2026-11-05).md -> 2026-11-05-pseudo-remote-shot-stale-muzzle
- PSEUDO: Documents/Debugging/DBG-033 Distortion Effects Draw Nothing (2026-11-05).md -> 2026-11-05-pseudo-distortion-effects-draw-nothing
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-05) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-034 Dash Distortion Cuts The Body In Half (2026-11-05).md -> 2026-11-05-pseudo-dash-distortion-cuts-body
- PSEUDO: Documents/Debugging/DBG-035 Burn Status Never Activates And Crashes The Editor (2026-11-05).md -> 2026-11-05-pseudo-burn-status-recursion-crash
- PSEUDO: Documents/Debugging/DBG-036 Pack Distortion Pair Cuts The Body From The Front (2026-11-05).md -> 2026-11-05-pseudo-sword-distortion-cuts-body-front
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-06) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-037 Buff Enemies Cannot Be Hit Without A Physics Asset (2026-11-06).md -> 2026-11-06-pseudo-buff-enemies-no-physics-asset
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-07) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-038 Grenade Aim Tears The Coat Shoulder And Fades The Body (2026-11-07).md -> 2026-11-15-pseudo-grenade-aim-coat-shoulder (fixed 2026-11-14)
- PSEUDO: Documents/Debugging/DBG-039 Status Look Missing On Client When Status Already Running (2026-11-07).md -> 2026-11-07-pseudo-status-look-missing-on-client
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-08) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-038 still Open (checked 2026-11-13) -> stays PENDING (posted 2026-11-14 run, see above)
- PSEUDO: Documents/Debugging/DBG-040 Portal View Hitch (2026-11-12).md -> 2026-11-12-pseudo-gc-hitch-at-61-seconds
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-13) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-041 Sevarog Attacks Whiff (2026-11-14).md -> 2026-11-15-pseudo-boss-swing-whiffs-reach
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-14) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-041 (checked 2026-11-15); ISS-008 still open, left for a later run
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-15) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-041 (checked 2026-11-16); ISS-008 still open, left for a later run
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-16) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-041 (checked 2026-11-17); ISS-008 still open, left for a later run
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-17) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-041 (checked 2026-11-18); ISS-008 still open, left for a later run
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-18) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-042 Enemy Ragdoll Launches On Death (2026-11-18).md -> 2026-11-20-pseudo-ragdoll-launch-on-death
- PSEUDO: Documents/Debugging/DBG-043 Prime Helix Move-Off Jitter (2026-11-18).md -> 2026-11-20-pseudo-detour-crowd-max-agent-radius-jitter
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-19) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-044 Enemy Melee Starts Out Of Reach (2026-11-20).md -> updated 2026-11-15-pseudo-boss-swing-whiffs-reach
- PSEUDO: Documents/Debugging/DBG-045 Corpse Jumps Seconds After Ragdoll (2026-11-20).md -> 2026-11-22-pseudo-ragdoll-corpse-jumps-climbs-slope
- PSEUDO: Documents/Debugging/DBG-046 Corpse Climbs Up A Slope (2026-11-20).md -> 2026-11-22-pseudo-ragdoll-corpse-jumps-climbs-slope
- PSEUDO: Documents/Debugging/DBG-047 Enemy Walk Hitches And Leg Pops (2026-11-20).md -> 2026-11-22-pseudo-ai-stopmovement-velocity-reset-hitch
- PSEUDO: Documents/Debugging/DBG-048 Dead Player Stands Up After The Death Clip (2026-11-20).md -> 2026-11-22-pseudo-death-montage-stands-up-touching-segments
- PSEUDO: Documents/Debugging/DBG-049 Heartbeat Not Heard (2026-11-20).md -> 2026-11-22-pseudo-low-health-heartbeat-not-heard
- PSEUDO: Documents/Debugging/DBG-050 Rear Hit Lights The Top Edge (2026-11-21).md -> 2026-11-22-pseudo-hit-direction-indicator-camera-pitch
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-21) -> nothing to post
- PSEUDO: Documents/Debugging/DBG-051 Server Cues Missing On Clients In Scripted Tests (2026-11-21).md -> 2026-11-23-pseudo-editor-python-rpcs-run-locally
- PSEUDO: Documents/Debugging/DBG-052 Dead Player Stands Up (2026-11-22).md -> 2026-11-23-pseudo-dead-player-ability-replaces-death-montage
- PSEUDO: Documents/Debugging/DBG-053 Heartbeat Survives Death (2026-11-22).md -> updated 2026-11-22-pseudo-low-health-heartbeat-not-heard
- PSEUDO: Documents/Debugging/DBG-054 Drone Swims After A Dive (2026-11-22).md -> 2026-11-23-pseudo-flying-character-bcanswim-water-bob
- PSEUDO: Documents/Issues/ISS-008 still open (checked 2026-11-22), left for a later run
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-22) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-23)
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-23) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-24); ISS-008 still open
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-24) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-25); ISS-008 still open
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-25) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-26); ISS-008 still open
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-26) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-28); ISS-008 still open
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-28) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-29); ISS-008 still open
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-29) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-11-30); ISS-008 still open
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-11-30) -> nothing to post
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-12-01); ISS-008 still open; ISS-252 still open (#252 / #253 hang jumps, bar, pole turn), left for a later run
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-12-01) -> nothing to post
- PSEUDO: Documents/Issues/Done/2026-11/ISS-267 Dash Booster FX.md -> skipped: chore (look-only VFX pass; the dash body cut is covered by 2026-11-05-pseudo-dash-distortion-cuts-body)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-268 Vortex Grenade Looks And Overload Knockback.md -> skipped: chore (mostly a look pass on the grenade preview; the blast knockback is a small extension of the existing knockback reaction)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-269 Bullet Holes Shotgun Sparks Drone Aim.md -> skipped: chore (look-only: bullet-hole decals, muzzle sparks, drone aim point)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-270 Status Looks On Skeletal Mesh.md -> skipped: chore (look-only status VFX; the Burn crash is covered by 2026-11-05-pseudo-burn-status-recursion-crash)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-271 Melee Distortion Pair And Motion Blur Trail.md -> skipped: chore (look-only trail pass; the body cut is covered by 2026-11-05-pseudo-sword-distortion-cuts-body-front)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-277 Poison Drips And Puddle.md -> skipped: chore (look-only poison VFX and old asset deletion)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-278 Test Combat Layout.md -> skipped: chore (test map layout)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-283 Status Look Missing When Already Running.md -> skipped: covered by 2026-11-07-pseudo-status-look-missing-on-client
- PSEUDO: Documents/Issues/Done/2026-11/ISS-284 Camera Shake Feel And Hit Direction.md -> 2026-12-03-pseudo-hit-taken-camera-shake-kick-direction
- PSEUDO: Documents/Issues/Done/2026-11/ISS-285 Camera Next To Walls.md -> 2026-12-03-pseudo-spring-arm-shoulder-swap-dither-fade
- PSEUDO: Documents/Issues/Done/2026-11/ISS-286 Dither Fade For Marked Objects.md -> 2026-12-03-pseudo-camera-fade-objects-custom-primitive-data
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-12-02); ISS-008 and ISS-252 still open; issue records from ISS-292 on left for later runs (three-per-day limit)
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-12-02) -> nothing to post
- PSEUDO: Documents/Issues/Done/2026-11/ISS-292 Parkour Vault.md -> 2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback
- PSEUDO: Documents/Issues/Done/2026-11/ISS-293 Muzzle Through Walls.md -> 2026-12-04-pseudo-muzzle-through-wall-capsule-trace-sphere-sweep
- PSEUDO: Documents/Issues/Done/2026-11/ISS-297 Grenade Area Preview Look And Hide On Throw.md -> skipped: chore (look pass on the grenade area ring, plus hiding the aim visuals during a throw)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-300 Projectile Start Next To Walls.md -> 2026-12-04-pseudo-muzzle-through-wall-capsule-trace-sphere-sweep (redesign of the projectile part of ISS-293)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-302 Opening Stage Data.md -> 2026-12-04-pseudo-stage-data-asset-ongoing-tag-requirement
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-12-03); ISS-008 and ISS-252 still open; issue records from ISS-303 on left for later runs (three-per-day limit)
- TumbleTeams: no new Devlogs and no commits after df86fec (checked 2026-12-03) -> nothing to post
- PSEUDO: Documents/Issues/Done/2026-11/ISS-303 Opening Level Blockout.md -> 2026-12-05-pseudo-boss-arena-blockout-rising-floor-dynamic-navmesh
- PSEUDO: Documents/Issues/Done/2026-11/ISS-305 Opening Visual Pass.md -> skipped: chore (look pass on the opening level: blood floor, decals, corpses)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-309 Opening Feedback.md -> skipped: chore (follow-up route and look fixes on the opening level)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-311 Buff Hit Bodies And Lock-On Marker.md -> skipped: chore (physics asset bodies and a lock-on marker socket, small follow-up)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-313 Rampage Size And Big Rock.md -> skipped: chore (tuning-only boss size and rock pass)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-314 Attack Type Indicator.md -> 2026-12-05-pseudo-enemy-attack-telegraph-gameplay-cue-montage-flash
- PSEUDO: Documents/Issues/Done/2026-11/ISS-319 Rampage Melee Contact.md -> skipped: chore (follow-up fix to the boss resize; the whiff topic is covered by 2026-11-15-pseudo-boss-swing-whiffs-reach)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-320 Attack Type Names.md -> 2026-12-05-pseudo-enemy-attack-telegraph-gameplay-cue-montage-flash (folded: enum value rename)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-321 Attack Hint Flash.md -> 2026-12-05-pseudo-enemy-attack-telegraph-gameplay-cue-montage-flash (redesign of the same feature, written as one post)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-322 Ult Gun Rear Flames.md -> skipped: chore (look-only, later replaced by a vent glow)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-323 Perfect Combo Lightning and Hint.md -> 2026-12-05-pseudo-perfect-input-effects-replicated-flag-anim-notify
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-12-04); ISS-008 and ISS-252 still open; issue records from ISS-324 on left for later runs (three-per-day limit)
- TumbleTeams: commits df86fec..e9e584d (2026-11-18 .. 2026-12-03: layout audit tool, map script polish, docs translation, review lows) -> skipped: routine fixes, no new feature or system; last handled commit is now e9e584d
- PSEUDO: Documents/Issues/Done/2026-11/ISS-324 Grenade Aim Coat.md -> skipped: covered by 2026-11-15-pseudo-grenade-aim-coat-shoulder (pointer to DBG-038)
- PSEUDO: Documents/Issues/Done/2026-11/ISS-325 Combat Camera Techniques.md -> 2026-12-06-pseudo-combat-camera-pulses-local-no-stuck-values
- PSEUDO: Documents/Issues/Done/2026-11/ISS-326 Quick Slot Potion.md -> 2026-12-06-pseudo-quick-slot-potion-server-refusal-gas
- PSEUDO: Documents/Issues/Done/2026-11/ISS-327 Sprint Feel.md -> 2026-12-06-pseudo-sprint-feel-speed-scaled-fov-edge-blur
- PSEUDO: no new Debugging notes after DBG-054 (checked 2026-12-05); ISS-008 and ISS-252 still open; issue records from ISS-328 on left for later runs (three-per-day limit)
- TumbleTeams: no new Devlogs and no commits after e9e584d (checked 2026-12-05) -> nothing to post

## Wiki follow-ups


## Screenshots wanted

- 2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker: the hit marker and kill marker on the crosshair, and the white body flash (`Documents/Issues/Images/ISS-246/marker.png`, `kill_marker.png`; checked 2026-12-05: debug spheres cover the crosshair in both, not usable, a clean capture is needed).
- 2026-11-29-pseudo-ranged-stances-anim-notify-shots: the heavy gun stance hold and the basic ammo regen bar under the crosshair (`Documents/Debugging/Images/ISS-184/11_basic_ammo_bar.png`, Git LFS).
- 2026-11-29-pseudo-hard-landing-knockback-animation-vs-movement: the fall warning (danger pose with the vignette) just before a 1200 cm landing.
- 2026-11-27-pseudo-chaos-cloth-max-distance-cap-by-depth: before / after side strafe of the coat. Already captured in the PSEUDO repo (`Documents/Debugging/Images/ISS-141/before_strafe_1.png`, `after_strafe_1.png`, `ISS-155/before_turn_iter4_subdiv2.png`, `after_turn.png`) but stored in Git LFS, which this run could not download.
- 2026-11-27-pseudo-hit-marks-gameplay-cue-decals: the slash decal on an enemy and the per-ammo wall decals. Already captured (`Documents/Debugging/Images/ISS-144/slash.png`, `shots_v2.png`, `ISS-155/slash_minion_testred.png`, `slash_dummy_testred.png`), Git LFS, not downloadable from this run.
- 2026-11-27-pseudo-ranked-skill-nodes-replicated-attributes: the Common tree with the four Glitch nodes, and the damage breakdown line during the release buff.
- 2026-11-24-pseudo-qte-real-time-judge-enhanced-input: the ring QTE on screen (ring, target circle, Good band, key name) during the slow motion.
- 2026-11-24-pseudo-inventory-playerstate-replicated-saved: the inventory screen with a few stacks, the detail panel and the equipped / quick markers.
- 2026-11-24-pseudo-pet-drone-follow-statetree: the drone at the player's upper left in combat, and `pseudo.Debug.Pet 1` showing the follow point.
- 2026-11-23-pseudo-2d-side-scroll-plane-constraint: the side camera view of the 2D section with the pistol crosshair on the aim ray.
- 2026-11-23-pseudo-puzzle-gimmick-signal-system: `pseudo.Debug.Gimmicks 1` view of the sequence puzzle (numbered links) and the dice display.
- 2026-11-22-pseudo-hit-direction-indicator-camera-pitch: the hit edge at the bottom for a back hit with the camera pitched down and the attacker below (after the fix).
- 2026-11-22-pseudo-combat-ui-overhead-boss-bars: the boss bar at the top and an elite overhead bar in the same frame.
- 2026-12-02-pseudo-parkour-ladder-custom-movement-mode-rail: side view of the hands on the rungs mid-climb and the top exit (no capture exists).
- 2026-12-02-pseudo-parkour-slope-slide-movement-mode-no-rpc: mid-slide on the 20 degree slope, own camera and the other player's view. Already captured (`Documents/Design/Images/Traversal/slide_20_own_camera.png`, `slide_20_other_view.png`, `slide_20_host_side.png`, `slide_20_other_side.png`), Git LFS, not downloaded in this run.
- 2026-12-03-pseudo-spring-arm-shoulder-swap-dither-fade: wall on the right with the camera on the left shoulder, back to the wall with the dither fade, and the client seeing the faded host fully drawn. Already captured (`Documents/Design/Images/Camera/ISS-285_1_wall_right_shift_left.png`, `ISS-285_3_back_to_wall_dither_fade.png`, `ISS-285_5_client_sees_faded_host.png`), Git LFS, not downloadable from this run.
- 2026-12-03-pseudo-camera-fade-objects-custom-primitive-data: the pillar dithered at 0.8 with the character visible behind it. Already captured (`Documents/Design/Images/Camera/ISS-286_1_pillar_faded.png`), Git LFS, not downloadable from this run.
- 2026-12-03-pseudo-hit-taken-camera-shake-kick-direction: a short clip of a heavy hit from the side (camera pushed away from the attacker); no capture exists.

- 2026-12-04-pseudo-parkour-vault-thin-walls-mantle-fallback: the vault frozen mid-move from the own camera and from the other player's view. Already captured (`Documents/Design/Images/Traversal/vault_100_own_camera.png`, `vault_100_other_view.png`), Git LFS, not downloadable from this run.
- 2026-12-04-pseudo-muzzle-through-wall-capsule-trace-sphere-sweep: top view of a character pressed against a wall with the muzzle past it, and the shot ending on the wall (no capture exists).

## Maintenance log

- 2026-11-13: wiki follow-up done: /wiki/pseudo/systems/defense "Status" now says the forward dash holds a single sprint pose and only back/left/right use borrowed evade clips (DBG-031).
- 2026-11-14: wiki follow-up done: /wiki/pseudo/systems/camera now describes the 70 / 30 cm dither fade of the local character (was a hard hide under 50 cm, fade listed as open) (DBG-038).
- 2026-11-15: wiki follow-up done: /wiki/pseudo/systems/weapons "Status" now says auto stow and the draw attack are in the build (was: on an unmerged branch) (ISS-022). Also, with today's posts, corrected the status lines of /wiki/pseudo/systems/skill-tree (was "designed but not built yet") and /wiki/pseudo/systems/stats-and-level (XP, levels and SP were listed as future work) from ISS-026.
- 2026-11-16: linked today's posts in: /wiki/pseudo/systems/defense (timing section -> parry/dodge build log, break-fall section -> reactions build log) and /wiki/pseudo/systems/dice (Under the hood -> dice build log).
- 2026-11-17: linked today's posts in: /wiki/pseudo/systems/combo-and-cancels (Area attacks -> AoE build log), /wiki/pseudo/systems/enemy-ai (data phases -> boss build log; also fixed the phase tag name from `Boss.Phase.N` to `State.Phase.N`, per ISS-045 and the source), /wiki/pseudo/systems/rampage (Related pages -> parts and boss build logs).
- 2026-11-18: linked today's posts in: /wiki/pseudo/systems/weapons (Ranged mode -> hitscan build log), /wiki/pseudo/systems/controls (L2 interact paragraph -> interaction and travel build log), /wiki/pseudo/systems/level-metrics (Edges and coyote time -> jump and landing build log).
- 2026-11-19: linked today's posts in and corrected status lines: /wiki/pseudo/systems/controls (tap / hold section -> dodge and sprint build log), /wiki/pseudo/systems/dice (Status: Advantage and Re-Roll nodes now exist, per ISS-058; link to the re-roll build log), /wiki/pseudo/systems/enemy-ai (Suspicious now leaves to Return, and perception / search / return home are built, per ISS-060; link to the perception build log).
- 2026-11-21: linked today's posts in and corrected a status line: /wiki/pseudo/systems/controls (the tap/hold threshold is now a per-player setting, per ISS-087; link to the settings and remapping build log), 2026-11-20-pseudo-ragdoll-launch-on-death (Related line to the later corpse post). Also added an Update section to 2026-11-15-pseudo-boss-swing-whiffs-reach from DBG-044.
- 2026-11-22: linked today's posts in: 2026-10-19-pseudo-predicted-weapon-swap (Update paragraph: the 'RPC ran locally' suspicion is now traced, link to the editor Python post), 2026-11-22-pseudo-death-montage-stands-up-touching-segments (Related line to the second dead-player post), /wiki/pseudo/systems/camera (override mode -> 2D section build log). Also added an Update section to 2026-11-22-pseudo-low-health-heartbeat-not-heard from DBG-053.
- 2026-11-23: linked today's posts in: 2026-11-23-pseudo-flying-character-bcanswim-water-bob (Related line to Pet Drone, Part 1), 2026-11-22-pseudo-save-load-checkpoints-listen-server (spawned-actor sentence -> inventory build log, the dropped pickup that lost its item).
- 2026-11-24: linked today's posts in: 2026-11-24-pseudo-pet-drone-follow-statetree (Next line to parts 2 and 3), /wiki/pseudo/systems/defense (slow motion section -> Glitch Time build log), 2026-11-16-pseudo-time-dilation-lock-on-hitstop (Related line to the Glitch Time build log).
- 2026-11-25: linked today's posts in and corrected the wiki from ISS-134 / ISS-139: /wiki/pseudo/systems/defense (backward perfect dodge judged from the dash start, special ammo +1; link), /wiki/pseudo/systems/weapons (special ammo is refilled +1 up to its cap, emptied special stays selected, dry fire), /wiki/pseudo/systems/combo-and-cancels (light / heavy split is built; status line; link), /wiki/pseudo/systems/controls (RMB / triangle heavy combo and stowed draw attack), /wiki/pseudo/systems/damage-formula (link to the training dummy post), 2026-11-14-pseudo-melee-combo-graph-build (What changed later -> light / heavy build log).
- 2026-11-26: linked today's posts in: /wiki/pseudo/systems/defense (slow motion section -> ranked skill nodes build log), /wiki/pseudo/systems/skill-tree (Learning a node -> ranked skill nodes build log), 2026-11-01-pseudo-coat-shards-anim-drive (Related line to the Max Distance cap build log).
- 2026-11-28: linked today's posts in and corrected the wiki from ISS-173: /wiki/pseudo/systems/level-metrics (landing recovery now on every damaging landing from 500 cm, was 1000 cm; drop table row; double jump restarts the drop; link), /wiki/pseudo/systems/controls (Lock-on -> screen-space lock-on build log), /wiki/pseudo/systems/weapons (Ranged mode -> ranged stances build log), 2026-11-01-pseudo-lock-on-click-on-press (Related line).
- 2026-11-29: linked today's posts in and corrected the wiki from ISS-233 / ISS-240: /wiki/pseudo/systems/elements (Poison is 3 damage per stack per second, was 2; new Burn and Slow subsection with a link; Status line lists Burn and Slow), /wiki/pseudo/systems/weapons (Ranged mode -> grenade build log), 2026-11-16-pseudo-time-dilation-lock-on-hitstop (Related line to the hit feedback build log).
- 2026-11-30: linked today's posts in and corrected the wiki from ISS-249: /wiki/pseudo/systems/enemy-ai (attack struct field is `TokenCost`, 3 tokens per player, EQS strafe; links to the tokens and enemy roles build logs), /wiki/pseudo/systems/level-metrics (Limits -> mantle build log), 2026-11-15-pseudo-enemy-ai-statetree-core (Related line).
- 2026-12-01: linked today's posts in: /wiki/pseudo/systems/level-metrics (Slopes -> slope slide and ladder build logs), /wiki/pseudo/systems/defense (dash paragraph -> dash recovery build log), 2026-12-01-pseudo-parkour-mantle-motion-warping-server-check (Next line to parts 2 and 3), 2026-11-05-pseudo-dash-pose-blend-out-cuts-dash (Related line).
- 2026-12-02: linked today's posts in: /wiki/pseudo/systems/camera (Staying off walls -> shoulder shift and fade objects build logs; character fade paragraph -> shoulder shift build log), 2026-11-30-pseudo-hit-feedback-flash-rumble-server-confirmed-marker (Related line to the hit-taken camera kick build log).
- 2026-12-03: linked today's posts in and corrected the wiki from ISS-293: /wiki/pseudo/systems/weapons (shots are traced from the muzzle to the camera's aim point, not from the camera; link to the muzzle-through-wall build log), /wiki/pseudo/systems/level-metrics (Limits -> vault build log), 2026-12-01-pseudo-parkour-mantle-motion-warping-server-check (Next line adds Part 4), 2026-11-19-pseudo-hitscan-pistols-server-validated (Related line).
- 2026-12-04: linked today's posts in and corrected the wiki from ISS-314 / ISS-320 / ISS-321: /wiki/pseudo/systems/defense (Reading enemy attacks: four kinds Basic / Strong / Special / Ultra with blue / orange / red flashes, was three kinds with old names; link), /wiki/pseudo/systems/enemy-ai (telegraph colours were red / purple, now the short blue / orange / red flash; link), /wiki/pseudo/systems/combo-and-cancels (Perfect inputs -> perfect input effects build log), 2026-11-17-pseudo-server-judged-parry-dodge (Related line), 2026-11-14-pseudo-melee-combo-graph-build (What changed later -> perfect input effects build log).
- 2026-12-05: linked today's posts in and corrected the wiki from ISS-326 / ISS-327: /wiki/pseudo/systems/camera (sprint FOV is 65 plus up to 8 deg by speed, was a fixed 85; chart updated; links to the sprint feel and combat camera pulses build logs), /wiki/pseudo/systems/controls (potion is quick slot 1 on key 1 / D-pad up, was Q with a hold menu that was never built; D-pad down opens the inventory; link), 2026-12-03-pseudo-hit-taken-camera-shake-kick-direction (Related line), 2026-11-24-pseudo-inventory-playerstate-replicated-saved (Related line).

## Media backfill done

- 2026-12-01-pseudo-parkour-mantle-motion-warping-server-check: 4 stills (one vs two warp windows at 1 m and 2 m)
- 2026-12-01-pseudo-attack-tokens-strafe-eqs: 3 stills (strafe and firing-spot EQS queries, six-minion fight)
- 2026-12-01-pseudo-enemy-roles-ranged-artillery-flying: 1 still (brute and flyer); siege_minion.png left out (a readable sign names an unreleased boss), no landing ring capture exists
- 2026-11-30-pseudo-vortex-grenade-server-spawned-arc-airburst: 3 stills (Gravity black hole, Aegis and Glitch fields); arc_area_preview.png left out (a readable machine name above the other player)
- 2026-11-30-pseudo-burn-slow-poison-gas-stack-refresh: 3 stills (Burn, Slow, Poison overlays)
- 2026-11-29-pseudo-lock-on-screen-space-targeting: 2 stills (debug view before and after locking on)
