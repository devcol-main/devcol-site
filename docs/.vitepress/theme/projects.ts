export type Item = {
  title: string
  href: string
  blurb: string
  tags: string[]
  img?: string
  video?: string
  poster?: string
  // Seconds. Loop one segment of the video instead of the whole clip (keeps a title screen out).
  start?: number
  fit?: 'cover' | 'contain'
  badge?: string
  // YYYY-MM-DD the item first went public. Used where a list can be sorted by date (the Arcade page).
  date?: string
}
// Items inside each group are listed newest first; keep new entries at the top of their group.
export type Group = { id: string; title: string; note?: string; items: Item[] }

export const groups: Group[] = [
  {
    id: 'unreal-engine',
    title: 'Unreal Engine',
    items: [
      {
        title: 'PSEUDO',
        href: '/blog/pseudo',
        blurb: 'A solo stylish action RPG with a 2d6 dice mechanic and a multiplayer arena mode.',
        tags: ['Unreal Engine 5', 'C++', 'GAS'],
        badge: 'In development',
      },
      {
        title: 'LuckySeven: A Three-Stage UE5 Team Project',
        href: '/projects/luckyseven-ue5-team-project',
        blurb: 'A six-person ninja action game: a parkour escape, combat with a parry, and a building defense.',
        tags: ['Unreal Engine 5', 'C++', 'Team project'],
      },
      {
        title: 'Building an Unreal Engine 5 FPS in 5 Days',
        href: '/projects/building-an-unreal-engine-5-fps-in-5-days',
        blurb: 'A first-person shooter built from scratch in five days.',
        tags: ['Unreal Engine 5', 'Blueprint'],
        img: '/projects/fps-5-days-1.png',
      },
    ],
  },
  {
    id: 'unreal-tutorials',
    title: 'Unreal Engine Tutorials',
    items: [
      {
        title: 'Game Loop & UI Redesign',
        href: '/projects/game-loop-ui-redesign',
        blurb: 'A three-wave level structure with a reworked UI.',
        tags: ['Unreal Engine 5', 'C++'],
        video: '/projects/game-loop-ui-redesign-1.mp4',
        poster: '/projects/h-gameloop-poster.jpg',
        start: 8,
      },
      {
        title: 'Pawn Class 3D Character',
        href: '/projects/pawn-class-3d-character',
        blurb: 'A custom Pawn class driven by the Enhanced Input system.',
        tags: ['Unreal Engine 5', 'C++'],
        video: '/projects/pawn-class-3d-character-1.mp4',
        poster: '/projects/pawn-class-3d-character-1-poster.jpg',
      },
      {
        title: 'Rotation, Movement, Randomization, Spawning',
        href: '/projects/rotation-movement-randomization-spawning',
        blurb: 'Rotating and moving platforms driven by Tick, plus random spawning.',
        tags: ['Unreal Engine 5', 'C++'],
      },
    ],
  },
  {
    id: 'cpp',
    title: 'C++',
    items: [
      {
        title: 'TEAM8-Text-Console-RPG',
        href: '/projects/team8-text-console-rpg',
        blurb: 'A team-built, text-based console RPG with auto-battles and a split-screen layout.',
        tags: ['C++', 'Team project'],
        img: '/projects/team8-text-console-rpg-1.jpg',
      },
    ],
  },
  {
    id: 'unity',
    title: 'Unity',
    items: [
      {
        title: 'Toy Claw',
        href: '/projects/toy-claw',
        blurb: 'A 3D claw machine with real physics, five modes, daily missions and a 15-toy collection.',
        tags: ['Unity', 'WebGL', 'URP'],
        img: '/projects/toy-claw-card.jpg',
        video: '/projects/toy-claw-1.mp4',
        poster: '/projects/toy-claw-1-poster.jpg',
        fit: 'contain',
        badge: 'Play in browser',
      },
      {
        title: 'Bukang Run',
        href: '/projects/bukang-run',
        blurb: 'A three-lane swimming runner about the shark that spent 34 days in a Busan harbor canal.',
        tags: ['Unity 6', 'WebGL', 'Android'],
        img: '/projects/bukang-run-gameplay.png',
        video: '/projects/bukang-run-1.mp4',
        poster: '/projects/bukang-run-1-poster.jpg',
        fit: 'contain',
        badge: 'Play in browser',
      },
      {
        title: 'Press Plane',
        href: '/projects/press-plane',
        blurb: 'Released on Google Play, playable in the browser.',
        tags: ['Unity', 'Google Play'],
        img: '/projects/press-plane-1.png',
        video: '/projects/press-plane-1.mp4',
        poster: '/projects/press-plane-1-poster.jpg',
        fit: 'contain',
        badge: 'Released',
      },
      {
        title: 'Rock Paper Scissors - Advance',
        href: '/projects/rock-paper-scissors-advance',
        blurb: 'Released on Google Play, playable in the browser.',
        tags: ['Unity', 'Google Play'],
        img: '/projects/rock-paper-scissors-advance-icon.png',
        video: '/projects/rock-paper-scissors-advance-1.mp4',
        poster: '/projects/rock-paper-scissors-advance-1-poster.jpg',
        fit: 'contain',
        badge: 'Released',
      },
    ],
  },
  {
    id: 'arcade-web',
    title: 'Arcade Web',
    note: 'Small browser games that run right on this site. TypeScript and Canvas 2D, no engine, and every sound synthesized in code.',
    items: [
      {
        title: 'Arcade Web',
        href: '/projects/arcade-web',
        blurb: 'How the games share a player profile, get onto the site, and are built spec-first with Claude Code.',
        tags: ['TypeScript', 'Canvas 2D', 'WebAudio'],
        img: '/projects/arcade-web-cover.jpg',
      },
      {
        title: 'Jet Rush',
        href: '/projects/jet-rush',
        blurb: 'An endless flying runner through a box city. Steer, climb and boost through the gaps and the rings.',
        tags: ['TypeScript', 'Canvas 2D', 'WebAudio'],
        img: '/projects/jet-rush-1.jpg',
        video: '/projects/jet-rush-1.mp4',
        poster: '/projects/jet-rush-1-poster.jpg',
        badge: 'Play in browser',
      },
      {
        title: 'Melon Merge',
        href: '/projects/melon-merge',
        blurb: 'A fruit merging puzzle with hand-rolled physics. Merge two of a kind and grow a watermelon before the crate overflows.',
        tags: ['TypeScript', 'Canvas 2D', 'WebAudio'],
        img: '/projects/melon-merge-1.jpg',
        video: '/projects/melon-merge-1.mp4',
        poster: '/projects/melon-merge-1-poster.jpg',
        fit: 'contain',
        badge: 'Play in browser',
      },
      {
        title: 'Bug Squash',
        href: '/projects/bug-squash',
        blurb: 'Whack-a-mole in a retro terminal. Squash the bugs and leave the working features alone.',
        tags: ['TypeScript', 'Canvas 2D', 'WebAudio'],
        video: '/projects/bug-squash-1.mp4',
        poster: '/projects/bug-squash-1-poster.jpg',
        fit: 'contain',
        badge: 'Play in browser',
      },
      {
        title: 'Stack Up',
        href: '/projects/stack-up',
        blurb: 'A one-button neon stacking game. Tap to drop the block; whatever overhangs gets sliced off.',
        tags: ['TypeScript', 'Canvas 2D', 'WebAudio'],
        video: '/projects/stack-up-1.mp4',
        poster: '/projects/stack-up-1-poster.jpg',
        fit: 'contain',
        badge: 'Play in browser',
      },
    ],
  },
  {
    id: 'tools',
    title: 'Tools (AI-Assisted)',
    note: 'Small utilities I planned and built with Claude. I wrote the plan and requirements, then tested and revised each one until it worked the way I wanted.',
    items: [
      {
        title: 'iCUE Scheduler',
        href: '/projects/icue-scheduler',
        blurb: 'Switches Corsair iCUE profiles and keyboard brightness by time of day.',
        tags: ['Windows', 'PowerShell', 'WPF'],
        img: '/projects/icue-scheduler-home.png',
      },
      {
        title: 'Brightness Scheduler',
        href: '/projects/brightness-scheduler',
        blurb: 'Schedules brightness and contrast for laptop screens and external monitors.',
        tags: ['Windows', 'C#', '.NET 10'],
        img: '/projects/brightness-scheduler-dashboard.png',
      },
      {
        title: 'NewsBriefing',
        href: '/projects/news-briefing',
        blurb: 'A market briefing written and committed every morning at 07:30 KST.',
        tags: ['Claude routine', 'Slack', 'Markdown'],
      },
      {
        title: 'devcol.net',
        href: '/projects/devcol-net',
        blurb: 'This website: a VitePress site on GitHub Pages, designed and built with Claude.',
        tags: ['VitePress', 'Vue', 'GitHub Pages'],
        img: '/projects/devcol-net-home.jpg',
      },
    ],
  },
]

const byHref = new Map(groups.flatMap((g) => g.items).map((it) => [it.href, it]))

// Shown on the home page, in this order.
export const featured: Item[] = [
  '/projects/toy-claw',
  '/projects/bukang-run',
  '/projects/jet-rush',
  '/projects/melon-merge',
  '/projects/stack-up',
  '/projects/bug-squash',
  '/projects/press-plane',
  '/projects/rock-paper-scissors-advance',
  '/projects/building-an-unreal-engine-5-fps-in-5-days',
  '/projects/game-loop-ui-redesign',
  '/projects/pawn-class-3d-character',
  '/projects/team8-text-console-rpg',
].map((href) => byHref.get(href)!)

// The stacked cards under "Projects" on the home page, in this order. Four cards; the sticky stack gets
// heavy past that.
export const stack: Item[] = ['/projects/toy-claw', '/projects/bukang-run', '/projects/jet-rush', '/projects/melon-merge'].map((href) => byHref.get(href)!)

// Every project for the "All" tab of the Featured slider: the featured ones first, then the rest in groups order.
export const allProjects: Item[] = [...featured, ...groups.flatMap((g) => g.items).filter((it) => !featured.includes(it))]

// Home page filter tabs. Each tab pulls every project from the listed groups.
export const categories: { label: string; groups: string[] }[] = [
  { label: 'Unreal Engine', groups: ['unreal-engine', 'unreal-tutorials'] },
  { label: 'C++', groups: ['cpp'] },
  { label: 'Unity', groups: ['unity'] },
  { label: 'Arcade Web', groups: ['arcade-web'] },
  { label: 'Tools', groups: ['tools'] },
]

export function projectsIn(groupIds: string[]): Item[] {
  return groups.filter((g) => groupIds.includes(g.id)).flatMap((g) => g.items)
}
