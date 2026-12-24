// DevCol World layout: the single source of truth for where everything is.
// Units are metres. x = east, z = south, y = up. Sea level is y = 0. Heading h means forward = (sin h, 0, cos h).
// Every module reads positions from here; nothing else hardcodes world coordinates.

export const SEA_LEVEL = 0
export const WORLD_RADIUS = 430 // boats and planes are turned back beyond this distance from the origin

// Land is the union of these ellipses (centre x/z, radii rx/rz). `h` is the plateau height above the sea.
export const LAND = [
  { id: 'main', x: 0, z: 0, rx: 150, rz: 125, h: 1.6 },
  { id: 'airfield', x: -150, z: -30, rx: 48, rz: 52, h: 1.6 },
  { id: 'launch', x: 0, z: -112, rx: 32, rz: 30, h: 1.6 },
  { id: 'study', x: 264, z: -72, rx: 38, rz: 34, h: 1.8 },
  { id: 'lighthouse', x: 253, z: 105, rx: 30, rz: 28, h: 1.8 },
]
export const BEACH_WIDTH = 9 // metres over which the land slopes down to the sea floor at the shoreline

export const PLAZA = { x: 0, z: 52, r: 11 }
export const SPAWN = { x: 0, z: 58, h: Math.PI } // facing north, toward the village

// Site entrances. `to` is a site path, a full URL (opens in a new tab), or 'scene:planet'.
export const ENTRANCES = [
  { id: 'pseudo', name: 'PSEUDO', sub: 'UE5 action RPG wiki', to: '/wiki/pseudo/', x: -50, z: 43, kind: 'obelisk' },
  { id: 'arcade', name: 'Arcade', sub: 'Step in to visit Arcade Planet', to: 'scene:planet', x: 50, z: 43, kind: 'cabinet' },
  { id: 'devlog', name: 'DevLog', sub: 'Build notes', to: '/blog/', x: -26, z: 12, kind: 'board' },
  { id: 'projects', name: 'Projects', sub: 'Portfolio', to: '/projects/', x: 26, z: 12, kind: 'hall' },
  { id: 'discord', name: 'Discord', sub: 'Feedback and votes', to: 'https://discord.gg/7YTgpP8CCt', x: 44, z: 75, kind: 'beacon' },
  // Reached by vehicle:
  { id: 'study', name: 'Study Notes', sub: 'Study Isle library', to: '/study/', x: 268, z: -78, kind: 'library' },
  { id: 'about', name: 'About', sub: 'Lighthouse Isle', to: '/about', x: 255, z: 100, kind: 'lighthouse' },
  { id: 'stats', name: 'Site Stats', sub: 'Sky Isle observatory', to: '/stats', x: -224, z: -146, y: 48, kind: 'observatory' },
]
// Shop stall and the villager with the daily request (js/home, only while that is switched on).
export const SHOP = { x: -17, z: 39 }
export const REQUEST_SPOT = { x: -22, z: 41 }
// Rowing boat to the personal island, on the beach south of the harbour (no boat unlock needed). h points out to sea.
export const FERRY = { x: 142, z: 28, h: 1.2 }
// The personal island is its own scene with its own coordinates: centre (0, 0), north = -z.
export const ISLE = {
  r: 30, flat: 24, h: 1.2, // shoreline radius, radius of the level ground, its height
  arrive: { x: 0, z: 23, h: Math.PI }, boat: { x: 0, z: 27, h: 0 },
  house: { x: 0, z: -14 }, door: { x: 0, z: -9.2 },
  field: { x: 9, z: -7, gap: 2.2, cols: 4 },
  trees: [[-21, -8, 0], [-19, 9, 1], [20, 10, 0], [-10, -20, 2], [11, -19.5, 2], [21.5, -6, 1], [-22.5, 1, 2]], // x, z, kind
}
export const ROOM = { size: 8, door: { x: 0, z: 3.6 } } // the house, centre (0, 0)

export const ENTRANCE_RADIUS = 6.5

export const LAKE = { x: 0, z: -25, rx: 36, rz: 19 }
export const TUNNEL_HILL = { x: 80, z: -76, r: 22, h: 13 }
export const PINE_WOODS = { x: -75, z: -70, r: 34 }

// Roads (car and foot). The ring road is an ellipse; spurs are polylines of [x, z].
export const RING_ROAD = { x: 0, z: -11, rx: 84, rz: 58, width: 7 }
export const ROAD_SPURS = [
  { id: 'harbor', width: 7, pts: [[84, -11], [112, -4], [150, 3]] },
  { id: 'airfield', width: 7, pts: [[-84, -11], [-112, -4], [-138, -8]] },
  { id: 'launch', width: 7, pts: [[0, -69], [0, -104]] },
  { id: 'garage', width: 6, pts: [[-47, 70], [-28, 58], [-9, 49]] },
  { id: 'discord', width: 6, pts: [[44, 72], [26, 59], [9, 49]] },
  { id: 'village-n', width: 5, pts: [[-26, 16], [-12, 36], [0, 44]] },
  { id: 'village-n2', width: 5, pts: [[26, 16], [12, 36], [0, 44]] },
  { id: 'village-w', width: 5, pts: [[-46, 44], [-11, 50]] },
  { id: 'village-e', width: 5, pts: [[46, 44], [11, 50]] },
  { id: 'station', width: 5, pts: [[0, 62], [0, 90]] },
]

export const GARAGE = { x: -53, z: 60, h: 0.45 } // doors face south-east so the follow camera sees the car parked in front

// Rail: one ellipse, trains run clockwise seen from above (east -> south -> west -> north).
// A point on the track at angle a: (x + rx*cos a, z + rz*sin a). Stations list their angle.
export const RAIL = { x: 0, z: 0, rx: 118, rz: 96, gauge: 1.5 }
export const STATIONS = [
  { id: 'village', name: 'Village', a: Math.PI / 2 },   // (0, 96)
  { id: 'airfield', name: 'Airfield', a: Math.PI },      // (-118, 0)
  { id: 'launch', name: 'Launch', a: -Math.PI / 2 },     // (0, -96)
  { id: 'harbor', name: 'Harbor', a: 0 },                // (118, 0)
]

// Docks: a pier from `x,z` (on the shore) pointing along heading `h` for `len` metres. Boats berth at the far end.
export const DOCKS = [
  { id: 'harbor', name: 'Harbor Dock', x: 148, z: 3, h: Math.PI / 2, len: 18 },
  { id: 'study', name: 'Study Isle Dock', x: 228, z: -66, h: -Math.PI / 2, len: 12 },
  { id: 'lighthouse', name: 'Lighthouse Dock', x: 226, z: 98, h: -Math.PI / 2, len: 12 },
]

// Airstrip: runway centre, length along heading `h`, width. Planes take off toward `h`.
export const AIRSTRIP = { x: -160, z: -30, h: Math.PI, len: 78, width: 14, hangar: { x: -138, z: -52 }, parking: { x: -146, z: -8 } }

// Sky islands (flat tops at altitude y). Landing pads are where a plane may land and its pilot gets out.
export const SKY_ISLES = [
  { id: 'sky', name: 'Sky Isle', x: -220, z: -143, y: 48, r: 34, pad: { x: -208, z: -132, r: 9 } },
  { id: 'cloud', name: 'Cloud Rest Stop', x: -143, z: -182, y: 62, r: 18, pad: { x: -143, z: -182, r: 8 } },
]
export const RINGS = [
  { x: -176, z: -76, y: 20, h: 2.5 }, { x: -190, z: -98, y: 32, h: 2.6 }, { x: -202, z: -118, y: 42, h: 2.7 },
  { x: -120, z: -150, y: 56, h: 1.2 }, { x: -60, z: -150, y: 50, h: 1.57 }, { x: 60, z: -120, y: 44, h: 1.9 }, { x: 160, z: -40, y: 38, h: 2.6 },
]
export const FLIGHT = { minAlt: 6, maxAlt: 110 }

export const LAUNCH_PAD = { x: 0, z: -114, r: 9 }

// Fuel cells for the rocket: one per far-away place, so each vehicle has a reason to be used.
export const FUEL_CELLS = [
  { id: 'study', x: 276, z: -62 },
  { id: 'lighthouse', x: 262, z: 112 },
  { id: 'sky', x: -230, z: -152, y: 48 },
]

// Waypoints: touch to unlock, then teleport from the map. `scene` defaults to 'island'.
export const WAYPOINTS = [
  { id: 'plaza', n: 1, name: 'Plaza', x: 7, z: 46, open: true },
  { id: 'harbor', n: 2, name: 'Harbor', x: 138, z: -8 },
  { id: 'airfield', n: 3, name: 'Airfield', x: -132, z: 2 },
  { id: 'launch', n: 4, name: 'Launch Pad', x: -12, z: -104 },
  { id: 'study', n: 5, name: 'Study Isle', x: 258, z: -64 },
  { id: 'lighthouse', n: 6, name: 'Lighthouse Isle', x: 246, z: 110 },
  { id: 'sky', n: 7, name: 'Sky Isle', x: -214, z: -138, y: 48 },
  { id: 'planet', n: 8, name: 'Arcade Planet', scene: 'planet' },
]

// Arcade Planet: a separate scene. Each game is a building on a small sphere.
export const PLANET = { radius: 26 }
// `src` is what the game page's <GameFrame> embeds (keep them in step with docs/arcade/*.md); `ratio` is width / height, 9 / 16 when absent.
// In the World a game plays in an in-world window (engine/play.js); `to` is its page on the site.
export const ARCADE_GAMES = [
  { id: 'jet-rush', name: 'Jet Rush', sub: 'Endless flying runner', to: '/arcade/jet-rush', src: '/games/jet-rush/index.html', lat: 0.55, lon: 0.0, color: '#5aa9e6' },
  { id: 'melon-merge', name: 'Melon Merge', sub: 'Drop and merge fruit', to: '/arcade/melon-merge', src: '/games/melon-merge/index.html', lat: 0.25, lon: 1.1, color: '#57c06a' },
  { id: 'bug-squash', name: 'Bug Squash', sub: 'Whack-a-mole in a terminal', to: '/arcade/bug-squash', src: '/games/bug-squash/index.html', lat: -0.35, lon: 0.55, color: '#9b8cff' },
  { id: 'stack-up', name: 'Stack Up', sub: 'One-button tower', to: '/arcade/stack-up', src: '/games/stack-up/index.html', lat: 0.15, lon: -1.1, color: '#ffb347' },
  { id: 'press-plane', name: 'Press Plane', sub: 'Hold to climb', to: '/arcade/press-plane', src: 'https://itch.io/embed-upload/15969002?color=333333', ratio: 2 / 3, lat: -0.45, lon: -0.6, color: '#e2574c' },
  { id: 'toy-claw', name: 'Toy Claw', sub: '3D claw machine', to: '/arcade/toy-claw', src: '/games/toy-claw/index.html', lat: -0.1, lon: -2.2, color: '#ff7eb6' },
  { id: 'rps-advance', name: 'Rock Paper Scissors', sub: 'Advance', to: '/arcade/rock-paper-scissors-advance', src: 'https://itch.io/embed-upload/15989559?color=333333', ratio: 2 / 3, lat: 0.2, lon: 2.6, color: '#3fb5a0' },
]
export const PLANET_SPAWN = { lat: 0.2, lon: 0.15 }
export const PLANET_EXIT = { lat: 0.85, lon: 0.9 } // return portal back to the Plaza

// Unlock rules, in the order a visitor normally meets them. `rank` is the title shown in the menu once earned.
export const UNLOCKS = [
  { id: 'car', name: 'Car', how: 'Walk to the Garage', rank: 'Driver' },
  { id: 'train', name: 'Train pass', how: 'Reach any station', rank: 'Passenger' },
  { id: 'boat', name: 'Boat', how: 'Reach the Harbor Dock', rank: 'Sailor' },
  { id: 'plane', name: 'Pilot licence', how: 'Stand at all five village entrances, then go to the Airstrip', rank: 'Pilot' },
  { id: 'rocket', name: 'Rocket', how: 'Collect the three fuel cells (Study Isle, Lighthouse Isle, Sky Isle)', rank: 'Astronaut' },
]
export const VILLAGE_ENTRANCE_IDS = ['pseudo', 'arcade', 'devlog', 'projects', 'discord']

// Plain links shown in the always-available menu, so nobody has to play to reach the site.
export const SITE_LINKS = [
  { name: 'Home', to: '/' }, { name: 'PSEUDO Wiki', to: '/wiki/pseudo/' }, { name: 'Arcade', to: '/arcade/' },
  { name: 'DevLog', to: '/blog/' }, { name: 'Projects', to: '/projects/' }, { name: 'Study', to: '/study/' },
  { name: 'About', to: '/about' }, { name: 'Discord', to: 'https://discord.gg/7YTgpP8CCt' },
]
