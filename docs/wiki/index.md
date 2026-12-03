---
title: "Wiki"
description: "Game design references for the games built on DevCol, one wiki per game. Right now that's the PSEUDO Wiki: systems, numbers and the world of a solo Unreal Engine 5 action RPG."
---

# Wiki

The [DevLog](/blog/) is a record of what happened while building each game. A wiki is the other half: what the game *is*, written as a reference you can look things up in. Each game gets its own wiki, and each one is kept in step with the design documents in that game's repository.

## PSEUDO Wiki

[PSEUDO](/blog/pseudo) is a stylish action RPG I'm building solo in Unreal Engine 5, where a 2d6 dice roll decides how strong your skills land.

<WikiCards :cards="[
  { title: 'Overview', link: '/wiki/pseudo/', text: 'How the wiki is organized, the core loop, and how to read the numbers.', img: '/blog/pseudo-dice-hud-02.jpg', alt: 'An All-in roll of 6 and 6' },
  { title: 'Systems', link: '/wiki/pseudo/systems/', text: 'Dice, combos, defense, weapons, damage, elements, progression, camera, enemies and controls.', img: '/blog/pseudo-glitch-time-01.jpg', alt: 'Slow motion after a perfect dodge' },
  { title: 'World', link: '/wiki/pseudo/world/', text: 'The world, its symbols, and the tone of the story, without the twists.', img: '/blog/pseudo-scan-03.jpg', alt: 'The scene drawn as columns of zeros and ones' },
]" />

<WikiChart type="bar" title="What a 2d6 roll gives you" :categories="['Crit fail','Failure','Normal','Success','Crit success']" :series="[{ name: 'Chance', values: [2.8, 25.0, 44.4, 25.0, 2.8] }]" unit="%" caption="The five grades every PSEUDO roll is judged by. The full rules are on the Dice page." />

## More wikis

Tumble Teams and the Arcade Web games don't have wikis yet. Their design notes live in the [DevLog](/blog/) and on the [Projects](/projects/) pages for now. When a game has enough rules that a reference page beats a blog post, it gets a section here.
