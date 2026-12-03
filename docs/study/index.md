---
title: Study
---

# Study

Notes from learning Unreal Engine, C++, and the tools around them. Most of these started as something that wasn't obvious the first time I ran into it.

## How the notes connect

Most notes come in chains: each one builds on the one before it. Start at the left of a row.

<FlowLanes
  title="Reading paths"
  :lanes="[
  { label: 'PSEUDO: setting up GAS', steps: [
      { title: 'ASC on the PlayerState', sub: 'Where ability state lives', link: '/study/ability-system-component-on-the-player-state' },
      { title: 'Pawn Data and Input Tags', sub: 'One class, two roles', link: '/study/pawn-data-and-input-tags' },
      { title: 'Linked Anim Layers', sub: 'Animations per weapon mode', link: '/study/linked-anim-layers-for-weapon-modes' },
    ] },
  { label: 'PSEUDO: data', steps: [
      { title: 'Spreadsheets vs Data Assets', sub: 'Numbers in CSV, structure in assets', link: '/study/csv-datatables-vs-data-assets' },
      { title: 'Hard vs Soft References', sub: 'What a data asset loads', link: '/study/hard-vs-soft-references-for-data-assets' },
    ] },
  { label: 'A coin-collecting game in UE5 C++', steps: [
      { title: 'Item Interface', sub: 'The class design', link: '/study/interface-based-item-class-design' },
      { title: 'Pickup on Collision', sub: 'Overlap events', link: '/study/collision-based-item-pickup' },
      { title: 'Item Spawning', sub: 'Weighted spawn table', link: '/study/item-spawning-and-level-data-management' },
      { title: 'Game Loop', sub: 'Levels and timer', link: '/study/game-loop-and-flow-control' },
      { title: 'Health and Score', sub: 'Damage and score', link: '/study/character-health-and-score-management' },
    ] },
  { label: 'Git', steps: [
      { title: 'Git LFS for Unreal', sub: 'Large binary assets', link: '/study/git-lfs-for-unreal-engine-projects' },
      { title: 'README GIFs and Images', sub: 'Media in a README', link: '/study/github-readme-gifs-and-images' },
    ] },
  ]"
  caption="Each note has a diagram of the mechanism it explains, or example images for the README note."
/>

## Unreal Engine

- [Designing Item Classes Around an Interface](/study/interface-based-item-class-design): a C++ interface for pickups, and why I kept it small.
- [Picking Up Items on Collision](/study/collision-based-item-pickup): connecting overlap events to the interface.
- [Item Spawning and Level Data Management](/study/item-spawning-and-level-data-management): random spawns and drop rates from a data table.
- [Character Health and Score Management](/study/character-health-and-score-management): why health sits on the character and score sits on GameState.
- [Controlling Game Flow with a Game Loop](/study/game-loop-and-flow-control): GameMode versus GameState for a level loop.
- [Putting the Ability System Component on the PlayerState](/study/ability-system-component-on-the-player-state): owner vs avatar, initializing on both sides, and keeping state across pawn swaps.
- [One Character Class, Two Roles: Pawn Data and Input Tags](/study/pawn-data-and-input-tags): one pawn class driven by a data asset, with input routed through gameplay tags.
- [Numbers in Spreadsheets, References in Data Assets](/study/csv-datatables-vs-data-assets): CSV DataTables for numbers, DataAssets for structure, joined by row IDs.
- [Hard vs Soft References in Gameplay Data Assets](/study/hard-vs-soft-references-for-data-assets): what each reference loads, and who should own the load.
- [Linked Anim Layers for Weapon Modes](/study/linked-anim-layers-for-weapon-modes): one Anim Blueprint calling an Anim Layer Interface, a layer Blueprint per weapon, and a direct offline retarget for the second moveset.

## Git

- [Managing Unreal Engine Projects with Git LFS](/study/git-lfs-for-unreal-engine-projects): keeping large binary assets from bloating the repo.
- [Embedding GIFs and Images in a GitHub README](/study/github-readme-gifs-and-images): sizing and centering media in a README.
