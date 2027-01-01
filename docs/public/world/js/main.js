/*
 * devcol World: boot, renderer, loop and the shared object `G` that every module receives.
 * (Module-author notes: the real API as implemented. Positions come from js/layout.js, never hardcode them.)
 *
 * MODULE SHAPE
 *   export function install(G) { ... }      each file below is installed once, in this order:
 *   world/island, world/waypoints, modes/walk, modes/car, modes/train, modes/boat, modes/plane, modes/rocket,
 *   scenes/planet. A module that throws is logged and skipped; the rest still run.
 *   Edit only your own file. Boot finishes by calling G.setMode('walk', saved-or-spawn position).
 *
 * G (also window.__world)
 *   G.THREE, G.renderer, G.camera (the one PerspectiveCamera), G.camRig { snap(), cam }, G.L (layout), G.kit (engine/kit.js)
 *   G.scenes.island / G.scenes.planet   THREE.Scene each.  G.scene = active scene.  G.sun = the shadow-casting light.
 *   G.player { x, y, z, h, mode, scene }   heading h: forward = (sin h, 0, cos h). Modes keep it up to date every frame.
 *   G.time, G.dt                        seconds
 *   G.input    move {x (right+), y (forward+)} -1..1, action/exit/map (true one frame), boost/up/down (held), touch, blocked
 *   G.ui       prompt, clearPrompt, toast(text, kind 'info'|'unlock'), setHud({mode, hint, exit, boost, updown}),
 *              label3d(id, {x,y,z,text,sub,scene,max,cls}) -> {set, remove}, fade(toBlack, ms) -> Promise,
 *              openMenu, openMap, closeMap, createPanel(id, title) -> {body, open, close, isOpen, onOpen}, hint(text), modalOpen
 *              setHud flags (touch buttons + hint text): exit:'Get out' shows the Exit button, boost:'Boost' shows Boost,
 *              updown:true shows Up/Down. Keyboard keys are always live: Shift boost, R up, F down, Q exit.
 *   G.save     waypoint(id)/setWaypoint(id), unlocked(id)/setUnlock(id), visited(id)/visit(id), fuel(id)/collectFuel(id),
 *              fuelCount(), rings/addRing(), vehicle(id) / vehicle(id, {x,z,h,y?}) / vehicle(id, null), position(), flag(name[, v]),
 *              exportCode(), importCode(str) -> bool, reset(), flush(), firstVisit. The 5 s write throttle is handled for you.
 *   G.heightAt(x, z)         terrain height (sea floor < 0). G.isLand(x, z) = heightAt > 0.15.
 *   G.waterAt(x, z)          water surface y at that point (0 sea, ~0.55 lake).
 *   G.groundAt(x, z, fromY)  where a walker/car stands: platform top (sky isles) if fromY is near it, else heightAt.
 *   G.colliders, G.addCollider(x, z, r) -> collider (static circles; walker and car slide along them)
 *   G.play     open({id,title,src,ratio,page,target,front,up}) plays a web game in an in-world window (engine/play.js), close(), active
 *   G.interact.add({id,x,z,y?,r,scene?,modes?,label,hint?,onUse,onEnter?,onLeave?,enabled?,ring?}) -> handle {remove(), setColor(hex), mesh}
 *              label/hint may be functions. ring: true (default, gold ring on the ground) | '#hex' | false (invisible trigger).
 *              Several rings: the nearest one containing the player wins. The prompt/button show only for the winner.
 *   G.modes.register(id, ctrl), G.modes.current, G.modes.get(id);  G.setMode(id, opts)  (exit() of the old one, then enter(opts))
 *              ctrl = { enter(opts), exit(), update(dt), camera }  camera = {kind:'follow', yaw, pitch, dist, lookY} |
 *              {kind:'chase', dist, height, lookAhead} | {kind:'custom', update(cam, dt)}
 *              Hide your own meshes in exit(). Leaving a vehicle: G.setMode('walk', { x, z, h?, y? }) (walker appears there).
 *   G.registerScene(id, { scene, enter(opts), exit(), defaultMode });  G.switchScene(id, opts) fades, swaps, enters, sets
 *              mode opts.mode || defaultMode. An unregistered id only shows a "Coming soon" toast.
 *   G.teleport(x, z, y?)     put the walker there (from any scene/mode), camera snapped.
 *   G.unlock(id) / G.has(id) / G.rank()      ids from L.UNLOCKS; unlock toasts + saves + emits 'unlock'
 *   G.on(event, fn) -> off, G.off, G.emit    events: 'unlock','waypoint','entrance','mode','scene','fuel','import','resize'
 *   G.addUpdater(fn(dt))     called every frame in any scene/mode, after the active controller's update.
 *
 * ADDED BY world/island.js
 *   G.world.scatterOk(x, z, margin)  true on free inland ground (no road, plaza, lake, rail strip, entrance, building, hill...)
 *   G.world.reserve(x, z, r)         mark a circle as taken so scenery will not be scattered there (do it before first frame)
 *   G.world.addEntrance(def)         { id, name, sub, to, x, z, y?, kind, scene?, ry?, build?(group, G), tagY?, collider? }.
 *                                    Adds building + ring + tag + visit tracking + enter action. Pass `build(group)` for your own building
 *                                    (group sits at ground/y, local +z is the front); with no build it uses kit.landmark(kind).
 *   G.world.addPlatform({x,z,r,y})   flat circular ground at altitude y (the sky isles are already registered)
 *   G.world.go(to)                   same navigation rule as entrances (path = same tab, URL = new tab, 'scene:planet')
 *   G.world.parts                    anchors for the places the island built (metres, y = world height):
 *                                    docks[id] {x,z,h,deckY} = berth at the pier's far end; parking {x,z}; hangar {x,z}; runway {x,z,y};
 *                                    launchPad {x,z,r,topY}; garage {x,z,front:{x,z,h}} (park the car at `front`).
 *   G.world.platformFor(y)           the sky-isle platform {x,z,r,y} at altitude ~y, or null (used by the walker)
 *   Built by the island, so do not rebuild: terrain, sea, lake, plaza, roads, hill + two tunnel mouths on the rail (the rail runs
 *   into a black wall; the mound hides the train), piers (planks only), runway + parking pad + hangar, launch pad (bare), garage
 *   building, both sky isles (flat tops, platforms), trees/pines/palms/rocks/flowers/houses. The rail corridor (6 m strip) is
 *   flattened and free of scenery, but carries no track.
 *   G.kit: mat(hex, {em, ei, opacity, rough, metal, side, flat}), glow(hex, i), box/cyl/cone/ico/dod/torus, add(parent, geo, hexOrMat, x,y,z),
 *          grp(parent, x,y,z, ry, s), rng(seed), tree/pine/palm/rock/cloud/flower/house/landmark, character() -> {group, pose(phase, amt)},
 *          instancedProp(parent, parts, items), groundRing(r, hex, hAt, cx, cz), tagHeight(kind), WORLD_SCALE, NATURE_SCALE, CHAR_SCALE.
 * ADDED BY world/waypoints.js:  G.waypoints { has(id), unlock(id), teleport(id), list }.  Map overlay = G.ui.panels.map.
 *   The planet scene should call G.waypoints.unlock('planet') on arrival (it also happens automatically on scene 'planet').
 * ADDED BY modes/walk.js:  G.walker { group, place(x,z,h,y) }.  The island does NOT register the unlock rings (garage, stations,
 *   harbor dock, airstrip parking, launch pad) or vehicles: each vehicle module adds its own ring via G.interact.add and calls G.unlock.
 *
 * ADDED BY js/online/online.js (only when online play is on, see ONLINE_ENABLED below; otherwise G.online is undefined and
 *   none of its files are requested):  G.online { state, count, dots() -> [{x,z}], now() server time in ms, leave(), join() }.
 *   While connected G.clock.source gives everyone the same time of day. Events 'look' and 'pet' announce a changed outfit.
 * ADDED BY js/sound/sound.js (only when sound is on, see SOUND_ENABLED below; otherwise G.sound is undefined):
 *   G.emit('sfx', name | { name, x, z, vol }) plays an effect. Safe to emit while sound is off.
 *
 * ADDED BY js/home/home.js (only while HOME_ENABLED or ?home=1 locally): G.home, see that file.
 *
 * Quality: average frame > 34 ms over 3 s drops one step (shadows off, then pixel ratio 1). ?quality=high disables dropping,
 * ?quality=low starts at the lowest step.
 */
import * as THREE from '../vendor/three.module.min.js'
import * as L from './layout.js'
import * as kit from './engine/kit.js'
import { createBus } from './engine/events.js'
import { createSave } from './engine/save.js'
import { createInput } from './engine/input.js'
import { createCamera } from './engine/camera.js'
import { createUI } from './engine/ui.js'
import { pickLang, createT } from './engine/i18n.js'
import { createInteract } from './engine/interact.js'
import { createPlay } from './engine/play.js'
import { install as island } from './world/island.js'
import { install as daynight } from './world/daynight.js'
import { install as waypoints } from './world/waypoints.js'
import { install as minimap } from './world/minimap.js'
import { install as walk } from './modes/walk.js'
import { install as car } from './modes/car.js'
import { install as train } from './modes/train.js'
import { install as boat } from './modes/boat.js'
import { install as plane } from './modes/plane.js'
import { install as rocket } from './modes/rocket.js'
import { install as vfx } from './world/vfx.js'
import { install as npcs } from './world/npcs.js'
import { install as pet } from './world/pet.js'
import { install as planet } from './scenes/planet.js'
import { install as crash } from './world/crash.js'
import { install as props } from './world/props.js'
import { install as character } from './world/character.js'

// Online play (js/online, server: devcol-world-server). OFF until the public release (automation/world-online/PLAN.md).
// While it is off nothing is imported, requested or shown. ?online=1 turns it on, on a local host only.
const ONLINE_ENABLED = false
// Sound (js/sound): the same rule, ?sound=1 on a local host. Also OFF until the public release.
const SOUND_ENABLED = false
// Gathering, shop and the personal island (js/home): ?home=1 on a local host. OFF until the public release.
const HOME_ENABLED = false
// Optional Discord sign-in (js/account): ?account=1 on a local host. OFF until the public release; change the privacy policy
// in the same commit (automation/world-online/PLAN.md).
const ACCOUNT_ENABLED = false
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const wanted = (params, name, enabled) => enabled || (LOCAL && params.get(name) === '1')

const $ = id => document.getElementById(id)

function showFallback() {
  $('fallback').hidden = false
  $('boot').hidden = true
}

function boot() {
  const canvas = $('c')
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  } catch (e) { showFallback(); return }
  if (!renderer.getContext()) { showFallback(); return }

  const params = new URLSearchParams(location.search)
  const qParam = params.get('quality')
  const touchy = navigator.maxTouchPoints > 0 || 'ontouchstart' in window
  const maxRatio = touchy ? 1.5 : 2
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, maxRatio))

  const bus = createBus()
  const G = {
    THREE, L, kit, renderer,
    scenes: { island: new THREE.Scene(), planet: new THREE.Scene() },
    player: { x: L.SPAWN.x, y: 0, z: L.SPAWN.z, h: L.SPAWN.h, mode: 'walk', scene: 'island' },
    time: 0, dt: 0,
    colliders: [],
    sun: null,
    on: bus.on.bind(bus), off: bus.off.bind(bus), emit: bus.emit.bind(bus),
    // Placeholders until world/island.js installs the real terrain.
    heightAt: () => 0, isLand: () => true, waterAt: () => 0, groundAt: () => 0,
    world: {}, waypoints: null, walker: null,
  }
  G.scene = G.scenes.island
  window.__world = G

  G.lang = pickLang()
  G.t = createT(G.lang)
  document.documentElement.lang = G.lang
  G.save = createSave(G)
  G.input = createInput(G, canvas)
  G.camRig = createCamera(G)
  G.camera = G.camRig.cam
  G.ui = createUI(G, $('ui'))
  G.interact = createInteract(G)
  G.play = createPlay(G)
  G.addCollider = (x, z, r) => { const c = { x, z, r }; G.colliders.push(c); return c }

  // ---- unlocks and rank ----
  G.has = id => G.save.unlocked(id)
  G.unlock = id => {
    const u = L.UNLOCKS.find(q => q.id === id)
    if (!u || !G.save.setUnlock(id)) return false
    G.ui.toast('Unlocked: ' + u.name + ' (rank ' + u.rank + ')', 'unlock')
    G.emit('unlock', id)
    return true
  }
  G.rank = () => {
    for (let i = L.UNLOCKS.length - 1; i >= 0; i--) if (G.save.unlocked(L.UNLOCKS[i].id)) return L.UNLOCKS[i].rank
    return 'Visitor'
  }

  // ---- modes and scenes ----
  const modeMap = new Map()
  G.modes = {
    current: null,
    register(id, ctrl) { ctrl.id = id; modeMap.set(id, ctrl); return ctrl },
    get: id => modeMap.get(id),
  }
  G.setMode = (id, opts) => {
    const c = modeMap.get(id)
    if (!c) return false
    const old = G.modes.current
    if (old && old.exit) old.exit(id)
    G.modes.current = c
    G.player.mode = id
    if (c.enter) c.enter(opts || {})
    G.camRig.snap()
    G.emit('mode', id)
    return true
  }
  const sceneDefs = {}
  let switching = false
  G.registerScene = (id, def) => { sceneDefs[id] = def; if (def.scene) G.scenes[id] = def.scene }
  G.switchScene = async (id, opts) => {
    opts = opts || {}
    const def = sceneDefs[id]
    if (!def) { G.ui.toast(id === 'planet' ? 'Arcade Planet: coming soon' : 'Coming soon'); return false }
    if (switching) return false
    switching = true
    await G.ui.fade(true, 350)
    const old = sceneDefs[G.player.scene]
    if (old && old !== def && old.exit) old.exit()
    G.scene = def.scene
    G.player.scene = id
    if (def.enter) def.enter(opts)
    G.setMode(opts.mode || def.defaultMode, opts)
    G.emit('scene', { id })
    G.ui.clearPrompt()
    await G.ui.fade(false, 350)
    switching = false
    return true
  }
  G.teleport = (x, z, y) => {
    const o = { x, z, y }
    if (G.player.scene !== 'island') return G.switchScene('island', o)
    G.setMode('walk', o)
    return true
  }
  const updaters = []
  G.addUpdater = fn => { updaters.push(fn) }

  // ---- install modules ----
  const mods = [['island', island], ['daynight', daynight], ['waypoints', waypoints], ['minimap', minimap], ['walk', walk], ['car', car], ['train', train], ['boat', boat], ['plane', plane], ['rocket', rocket], ['vfx', vfx], ['crash', crash], ['props', props], ['npcs', npcs], ['pet', pet], ['planet', planet], ['character', character]]
  for (const [name, fn] of mods) {
    try { fn(G) } catch (e) { console.error('module ' + name + ' failed to install', e) }
  }

  // ---- start position: last saved spot if it is still dry land, else the spawn ----
  let start = { x: L.SPAWN.x, z: L.SPAWN.z, h: L.SPAWN.h }
  const sp = G.save.position()
  if (sp && G.isLand(sp.x, sp.z)) start = sp
  G.setMode('walk', start)

  const home = !wanted(params, 'home', HOME_ENABLED) ? null : import('./home/home.js').then(m => m.install(G)).catch(e => console.error('module home failed to install', e))
  const account = !wanted(params, 'account', ACCOUNT_ENABLED) ? null : Promise.resolve(home).then(() => import('./account/account.js')).then(m => m.install(G)).catch(e => console.error('module account failed to install', e))
  if (wanted(params, 'sound', SOUND_ENABLED)) import('./sound/sound.js').then(m => m.install(G)).catch(e => console.error('module sound failed to install', e))
  // After the account, so that a signed-in player enters with their nickname.
  if (wanted(params, 'online', ONLINE_ENABLED)) Promise.resolve(account).then(() => import('./online/online.js')).then(m => m.install(G)).catch(e => console.error('module online failed to install', e))
    // Visiting personal islands needs all of them (opening one also a sign-in).
    .then(() => Promise.all([home, account])).then(() => G.online && import('./online/visit.js')).then(m => m && m.install(G)).then(() => G.online && import('./online/minigames.js')).then(m => m && m.install(G)).catch(e => { console.error('module visit or minigames failed to install', e); if (G.online && G.online.state === 'off') G.online.enter(null) })

  // ---- resize ----
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false)
    G.camRig.resize(innerWidth, innerHeight)
    G.emit('resize')
  }
  addEventListener('resize', resize)
  resize()

  // ---- quality ----
  let level = 0
  function setLevel(n) {
    level = n
    if (n >= 1) { if (G.sun) G.sun.castShadow = false }
    if (n >= 2) renderer.setPixelRatio(1)
  }
  if (qParam === 'low') setLevel(2)
  let acc = 0, accN = 0, accT = 0, warm = 0

  // ---- first visit ----
  if (G.save.firstVisit && !G.save.flag('hint')) {
    setTimeout(() => {
      G.ui.hint(G.input.touch ? 'Drag on the left side to move, drag on the right to look. Hold Sprint to run. Walk into a glowing ring and tap the button to enter. Map and Menu are top right.' : 'Walk to a glowing ring and press E to enter. Map and Menu are top right.', () => G.save.flag('hint', 1))
      setTimeout(() => { G.ui.hideHint(); G.save.flag('hint', 1) }, 16000)
    }, 1200)
  }

  if (G.save.demo) {
    document.body.classList.add('demo')
    setTimeout(() => G.ui.toast('Demo mode: everything is unlocked. Nothing is saved.', 'unlock'), 900)
  }

  let last = performance.now(), posT = 0, first = true
  function frame(now) {
    requestAnimationFrame(frame)
    const raw = (now - last) / 1000
    last = now
    const dt = Math.min(raw, 0.05)
    G.dt = dt
    G.time += dt
    if (G.play.active) { // a game window is open: the world is frozen behind it (engine/play.js)
      if (G.play.update(dt, G.camera)) renderer.render(G.scene, G.camera)
      return
    }
    G.input.poll()
    const c = G.modes.current
    if (c && c.update) c.update(dt)
    for (let i = 0; i < updaters.length; i++) updaters[i](dt)
    G.interact.update()
    G.camRig.update(dt)
    G.ui.update()
    if (G.time - posT > 1 && G.player.scene === 'island' && G.player.mode === 'walk') { posT = G.time; G.save.position(G.player) }
    G.save.tick(G.time)
    renderer.render(G.scene, G.camera)
    if (first) { first = false; const b = $('boot'); b.classList.add('done'); setTimeout(() => { b.hidden = true }, 600) }

    // average frame time over 3 s; skip the first seconds (shader compile) and tab switches
    if (qParam !== 'high' && level < 2 && raw < 0.5) {
      warm += raw
      if (warm > 2.5) {
        acc += raw; accN++; accT += raw
        if (accT >= 3) {
          if (acc / accN > 0.034) { setLevel(level + 1); warm = 1.5 }
          acc = accN = accT = 0
        }
      }
    }
  }
  requestAnimationFrame(frame)
}

try { boot() } catch (e) { console.error(e); showFallback() }
