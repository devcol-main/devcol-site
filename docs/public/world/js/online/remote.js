// One other player: a short buffer of received positions, drawn DELAY behind so movement between them is smooth.
import { person, petFigure, vehicle, gesture, rest, GESTURE_S } from './figure.js'
import { isPanelLook } from '../world/character.js'
import { EMOTES, PHRASES, isNick, nameText } from './words.js'

const DELAY = 240 // ms: the 200 ms send interval plus up to two frames on the sender's side
const SEE = { walk: 170, other: 420 } // metres: beyond this no meshes exist
const PET_SEE = 70
const MODES = ['walk', 'car', 'train', 'boat', 'plane', 'away', 'in']
const JUMP_V = 7.2, GRAVITY = 22 // as in modes/walk.js
const BUBBLE_S = 4.5
const TAU = Math.PI * 2
const angle = d => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI
const ease = (k, dt) => 1 - Math.exp(-k * dt)

// home = we are on a personal island: walkers are outside there, or in the house ('in').
export function createRemote(G, d, home) {
  const K = G.kit, where = m => (!home ? 'island' : MODES[m] === 'in' ? 'house' : 'home')
  let at = where(d.m), scene = G.scenes[at]
  const looks = l => (isPanelLook(l) ? l : K.DEFAULT_LOOK)
  let look = looks(d.look), pet = d.pet
  let fig = null, dog = null, ride = null, rideKind = '', tag = null
  let off // smallest seen (arrival time - sender's clock): turns k into our time without network jitter
  const cur = { x: d.p[0], y: d.p[1], z: d.p[2], h: d.p[3], m: d.m }
  const buf = [{ t: performance.now() - 1000, x: cur.x, y: cur.y, z: cur.z, h: cur.h, m: cur.m, j: 0, tp: 1 }]
  let phase = 0, amt = 0, jy = 0, vy = 0, pitch = 0, roll = 0
  let act = -1, actT = 0, bubbleT = 0
  const dogAt = { x: cur.x, z: cur.z, y: cur.y, h: cur.h, phase: 0, amt: 0, sit: 0 }

  const called = nick => (isNick(nick) ? nick : nameText(d.name, G.lang))
  const r = {
    id: d.id, name: d.name, nick: d.nick || '', label: called(d.nick), hidden: false, reported: false, named: true, cur, // named = close enough for a name tag (online.js)
    get kind() { return MODES[cur.m] },
    get scene() { return at },
    move(m) {
      const now = performance.now(), last = buf[buf.length - 1], lag = now - m.k
      off = off === undefined ? lag : Math.min(lag, off + Math.max(0, now - last.t) * 0.02) // drifts up slowly if the route gets longer
      const t = Math.max(last.t + 1, Math.min(now, Math.max(now - 400, m.k + off)))
      // Standing still sends nothing, so restart from the old spot just before the first step.
      if (t - last.t > 320) buf.push({ ...last, t: t - 200, j: 0, tp: 0 })
      buf.push({ t, x: m.p[0], y: m.p[1], z: m.p[2], h: m.p[3], m: m.m, j: m.j ? 1 : 0, tp: m.tp ? 1 : 0 })
      if (buf.length > 24) buf.splice(0, buf.length - 24)
    },
    rename(nick) { r.nick = nick; r.label = called(nick); r.reported = false; if (tag) tag.set({ text: r.label }) },
    dress(l, p) { look = looks(l); pet = p; strip() },
    emote(i) { act = i; actT = 0; bubble('emote', EMOTES[i] ? EMOTES[i][0] : ''); heard('emote') },
    say(i) { bubble('say', PHRASES[i] || ''); heard('say') },
    update,
    dispose() { strip(); untag() },
  }
  function heard(name) { if (!r.hidden && MODES[cur.m] !== 'away' && G.player.scene === at) G.emit('sfx', { name, x: cur.x, z: cur.z, who: r.id }) }
  function bubble(kind, text) {
    if (r.hidden || !text) return
    bubbleT = BUBBLE_S
    if (tag) tag.set({ sub: text, cls: 'player ' + kind })
    r.pending = { sub: text, cls: 'player ' + kind }
  }
  function untag() { if (tag) { tag.remove(); tag = null } }
  function strip() { // remove every mesh; update() builds them again when they are needed
    if (fig) { fig.dispose(); fig = null }
    if (dog) { dog.group.removeFromParent(); dog = null }
    if (ride) { ride.group.removeFromParent(); ride = null; rideKind = '' }
  }
  function sample(now) {
    const t = now - DELAY
    while (buf.length > 1 && buf[1].t <= t) {
      buf.shift()
      if (buf[0].j && jy === 0) { vy = JUMP_V; heard('jump') }
    }
    const a = buf[0], b = buf[1]
    cur.m = a.m
    if (!b || b.tp || t <= a.t) { cur.x = a.x; cur.y = a.y; cur.z = a.z; cur.h = a.h; return }
    const f = (t - a.t) / (b.t - a.t)
    cur.x = a.x + (b.x - a.x) * f; cur.y = a.y + (b.y - a.y) * f; cur.z = a.z + (b.z - a.z) * f
    cur.h = a.h + angle(b.h - a.h) * f
  }

  function update(dt, now) {
    const px = cur.x, py = cur.y, pz = cur.z, ph = cur.h
    sample(now)
    if (bubbleT > 0 && (bubbleT -= dt) <= 0) { r.pending = null; if (tag) tag.set({ sub: '', cls: 'player' }) }
    if (act >= 0 && (actT += dt) > GESTURE_S) { act = -1; if (fig) rest(fig.pivots) }

    if (where(cur.m) !== at && MODES[cur.m] !== 'away') { strip(); untag(); at = where(cur.m); scene = G.scenes[at] }
    const P = G.player, kind = MODES[cur.m] === 'in' ? 'walk' : MODES[cur.m], cp = G.camera.position
    const far = Math.hypot(cur.x - cp.x, cur.z - cp.z)
    if (r.hidden || P.scene !== at || kind === 'away' || (home && kind !== 'walk') || far > (kind === 'walk' ? SEE.walk : SEE.other)) { strip(); untag(); return }

    if (!fig) { fig = person(K, look); scene.add(fig.group) }
    if (rideKind !== kind) {
      if (ride) { ride.group.removeFromParent(); ride = null }
      ride = vehicle(K, kind); rideKind = kind
      if (ride) { scene.add(ride.group); ride.group.add(fig.group) } else scene.add(fig.group)
      fig.group.position.set(0, 0, 0); fig.group.rotation.set(0, 0, 0)
      jy = vy = amt = pitch = roll = 0
    } else if (ride && fig.group.parent !== ride.group) ride.group.add(fig.group)

    const step = Math.hypot(cur.x - px, cur.z - pz), speed = Math.min(60, step / Math.max(dt, 1e-3))
    let top = 2.15
    if (ride) {
      const dh = angle(cur.h - ph) / Math.max(dt, 1e-3), fly = kind === 'plane'
      pitch += ((fly && speed > 4 ? Math.max(-0.6, Math.min(0.6, Math.atan2(cur.y - py, step || 1))) : 0) - pitch) * ease(4, dt)
      roll += ((fly ? Math.max(-0.8, Math.min(0.8, -dh * 0.8)) : 0) - roll) * ease(4, dt)
      ride.group.position.set(cur.x, cur.y - ride.lift, cur.z)
      ride.group.rotation.set(-pitch, cur.h, roll)
      fig.group.position.set(ride.seat[0], ride.seat[1], ride.seat[2])
      fig.pose(0, 0)
      top = ride.tag
    } else {
      if (vy !== 0 || jy > 0) { vy -= GRAVITY * dt; jy += vy * dt; if (jy <= 0) jy = vy = 0 }
      if (jy === 0) phase += step * 1.7
      amt += ((jy > 0 ? 0.35 : Math.min(1, speed / 5)) - amt) * ease(10, dt)
      // Feet on our own terrain when it agrees with the sender's height.
      const g = ground(cur.x, cur.z, cur.y), y = Math.abs(g - cur.y) < 1.5 ? g : cur.y
      fig.pose(phase, amt)
      fig.group.position.set(cur.x, y + jy, cur.z)
      fig.group.rotation.y = cur.h
      top += y - cur.y + jy
    }
    // Players pass through each other: never let our own eye end up inside somebody's head or car.
    const clear = Math.hypot(far, cur.y + 1.6 - cp.y) > (ride ? 3 : 1.3)
    fig.group.visible = clear
    if (ride) ride.group.visible = clear
    if (act >= 0) { rest(fig.pivots); gesture(fig.pivots, act, actT) }

    const wantPet = pet !== 'none' && kind === 'walk' && far < PET_SEE
    if (!wantPet) { if (dog) { dog.group.removeFromParent(); dog = null } } else {
      if (!dog) { dog = petFigure(G, pet); scene.add(dog.group); dogAt.x = cur.x + 1.1; dogAt.z = cur.z; dogAt.y = cur.y; dogAt.sit = 0 }
      follow(dt, speed)
    }

    if (!r.named && bubbleT <= 0) { untag(); return }
    if (!tag) tag = G.ui.label3d('player-' + r.id, { scene: at, raw: true, text: r.label, sub: '', cls: 'player', x: cur.x, y: 0, z: cur.z, ...r.pending })
    place.x = cur.x; place.y = cur.y + top; place.z = cur.z; place.max = kind === 'walk' ? 70 : 160
    tag.set(place)
  }
  const ground = (x, z, y) => (G.place || G).groundAt(x, z, y) // drawn only where we are ourselves
  const place = { x: 0, y: 0, z: 0, max: 70 }

  // A lighter version of world/pet.js: trot after the owner, sit when they stop. No collisions.
  function follow(dt, ownerSpeed) {
    const q = dogAt, dx = cur.x - q.x, dz = cur.z - q.z, dist = Math.hypot(dx, dz)
    if (dist > 25) { q.x = cur.x + 1.1; q.z = cur.z }
    const go = dist > 3.2 || (q.amt > 0.2 && dist > 1.7), sp = go ? Math.min(11, 2.2 + (dist - 1.7) * 2.2) : 0
    if (go) { q.x += dx / dist * sp * dt; q.z += dz / dist * sp * dt }
    q.h += angle(Math.atan2(dx, dz) - q.h) * ease(go ? 10 : 3, dt)
    q.y = ground(q.x, q.z, cur.y)
    q.phase += sp * dt * 3.2
    q.amt += (Math.min(1, sp / 5) - q.amt) * ease(9, dt)
    q.sit += ((!go && ownerSpeed < 0.3 ? 1 : 0) - q.sit) * ease(4, dt)
    dog.pose(q.phase, q.amt, q.sit)
    dog.group.position.set(q.x, q.y, q.z); dog.group.rotation.y = q.h
  }
  return r
}
