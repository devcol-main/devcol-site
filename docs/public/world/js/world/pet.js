// A small low-poly companion (dog, cat or fox) that trots after the walker, sits when you stop and hops when you jump.
// Hidden in vehicles and off the island (it does come along to the personal island, see G.place in modes/walk.js); reappears beside the walker. G.pet = { kind, setKind('dog'|'cat'|'fox'|'none'), model(kind) }.
// setKind emits 'pet'; model(kind) builds a fresh, detached figure (js/online draws other players' pets from it).
const KINDS = ['dog', 'cat', 'fox', 'none']
const SCALE = 0.46        // model units -> metres
const FOLLOW_FAR = 3.2, FOLLOW_NEAR = 1.7, PERSONAL = 1.0
const BODY_R = 0.25

export function install(G) {
  const K = G.kit, P = G.player, T = G.THREE

  // shared geometry by size
  const geoCache = new Map()
  const bx = (w, h, d) => {
    const k = w + ',' + h + ',' + d
    let g = geoCache.get(k)
    if (!g) { g = K.box(w, h, d); geoCache.set(k, g) }
    return g
  }
  const part = (parent, w, h, d, color, x, y, z) => K.add(parent, bx(w, h, d), color, x, y, z)

  // Models face +z, feet at y = 0. rig = everything but the front legs, pivoting at the front hips so a sit is one rotation.
  const SPEC = {
    dog: { body: '#c98f56', dark: '#7a4a2a', light: '#f0dcb8', nose: '#2b2320', legs: '#c98f56', w: 0.62, snout: 0.3, floppy: true, tail: 'dog' },
    cat: { body: '#e8a15a', dark: '#b8702e', light: '#fff0d8', nose: '#d97a7a', legs: '#e8a15a', w: 0.5, snout: 0.18, floppy: false, tail: 'cat' },
    fox: { body: '#e0762e', dark: '#2b2320', light: '#fff4e6', nose: '#2b2320', legs: '#3a2a22', w: 0.56, snout: 0.36, floppy: false, tail: 'fox' },
  }
  function build(kind) {
    const s = SPEC[kind]
    const root = new T.Group(), rig = new T.Group(), HIP_Z = 0.45, HIP_Y = 0.58
    rig.position.set(0, HIP_Y, HIP_Z)
    root.add(rig)
    const legs = []
    const leg = (parent, x, z, y) => {
      const l = K.grp(parent, x, y, z)
      part(l, 0.2, 0.58, 0.22, s.legs, 0, -0.29, 0)
      part(l, 0.22, 0.1, 0.28, s.light, 0, -0.55, 0.03)
      legs.push(l); return l
    }
    // front legs hang from the root, hind legs from the rig
    const fl = leg(root, -s.w / 2 + 0.1, HIP_Z, HIP_Y), fr = leg(root, s.w / 2 - 0.1, HIP_Z, HIP_Y)
    const hl = leg(rig, -s.w / 2 + 0.1, -0.9, 0), hr = leg(rig, s.w / 2 - 0.1, -0.9, 0)
    // body, centred between the hips (rig-local: front hip is the origin)
    part(rig, s.w, 0.6, 1.4, s.body, 0, 0.22, -0.45)
    part(rig, s.w - 0.1, 0.1, 1.0, s.light, 0, -0.05, -0.4)
    // head
    const head = K.grp(rig, 0, 0.62, 0.38)
    part(head, s.w * 0.9, 0.5, 0.52, s.body, 0, 0, 0)
    part(head, s.w * 0.52, 0.24, s.snout, s.light, 0, -0.08, 0.26 + s.snout / 2)
    part(head, 0.14, 0.1, 0.1, s.nose, 0, -0.01, 0.28 + s.snout)
    part(head, 0.09, 0.11, 0.05, '#2b2320', -0.17, 0.08, 0.27); part(head, 0.09, 0.11, 0.05, '#2b2320', 0.17, 0.08, 0.27)
    if (s.floppy) {
      part(head, 0.14, 0.38, 0.22, s.dark, -s.w * 0.45 - 0.06, -0.02, -0.05); part(head, 0.14, 0.38, 0.22, s.dark, s.w * 0.45 + 0.06, -0.02, -0.05)
    } else {
      const ey = kind === 'fox' ? 0.5 : 0.36
      for (const sx of [-1, 1]) {
        const e = new T.Mesh(kind === 'fox' ? K.cone(0.14, ey, 4) : K.cone(0.12, ey, 3), K.mat(kind === 'fox' ? s.dark : s.body))
        e.position.set(sx * 0.2, 0.25 + ey / 2 - 0.04, -0.06); e.castShadow = true; head.add(e)
      }
    }
    // tail
    const tail = K.grp(rig, 0, 0.35, -1.12)
    if (s.tail === 'dog') { part(tail, 0.14, 0.14, 0.55, s.dark, 0, 0.12, -0.2); tail.rotation.x = 0.7 }
    else if (s.tail === 'cat') { part(tail, 0.1, 0.1, 0.95, s.dark, 0, 0.2, -0.4); tail.rotation.x = 0.9; part(tail, 0.1, 0.1, 0.1, s.light, 0, 0.2, -0.9) }
    else { part(tail, 0.34, 0.34, 0.9, s.body, 0, 0.1, -0.4); part(tail, 0.34, 0.34, 0.28, s.light, 0, 0.1, -0.95); tail.rotation.x = 0.35 }
    root.scale.setScalar(SCALE)
    root.visible = false
    G.scenes.island.add(root)
    return { root, rig, legs, tail, head, tailBase: tail.rotation.x, kind, legsFL: fl, legsFR: fr, legsHL: hl, legsHR: hr }
  }
  const models = {}
  let cur = null

  // ---- state ----
  const pet = { x: 0, z: 0, y: 0, h: 0, jy: 0, vy: 0, phase: 0, amt: 0, sit: 0, still: 0, hopT: -1, shown: false }
  let lastPx = 0, lastPz = 0
  const out = [0, 0]

  const at = () => G.place || G
  const blockedAt = (x, z) => at().heightAt(x, z) < at().waterAt(x, z) - 0.25
  function slide(x, z) {
    const cs = at().colliders
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i]
        if (c.npc) continue
        const dx = x - c.x, dz = z - c.z, m = c.r + BODY_R
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue
        const d2 = dx * dx + dz * dz
        if (d2 < m * m) { const d = Math.sqrt(d2) || 1e-4; x = c.x + (dx / d) * m; z = c.z + (dz / d) * m }
      }
    }
    if (G.place && G.place.slide) { const s = G.place.slide(x, z); x = s[0]; z = s[1] }
    out[0] = x; out[1] = z
  }
  const turn = (h, to, k) => {
    const d = ((to - h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
    return h + d * k
  }

  function snap() {
    // beside the walker, a little behind, on dry ground
    const sx = Math.cos(P.h) * 1.1, sz = -Math.sin(P.h) * 1.1
    let x = P.x + sx - Math.sin(P.h) * 0.8, z = P.z + sz - Math.cos(P.h) * 0.8
    if (blockedAt(x, z)) { x = P.x; z = P.z }
    slide(x, z); pet.x = out[0]; pet.z = out[1]
    pet.y = at().groundAt(pet.x, pet.z, P.y); pet.h = P.h
    pet.jy = pet.vy = 0; pet.hopT = -1; pet.still = 0; pet.sit = 0
    lastPx = P.x; lastPz = P.z
  }

  function setKind(k, persist) {
    if (KINDS.indexOf(k) < 0) k = 'dog'
    pet.kind = k
    G.pet.kind = k
    if (persist !== false) try { G.save.setting('pet', k) } catch (e) { /* storage unavailable: the choice lasts for this visit */ }
    if (cur) cur.root.visible = false
    cur = null
    if (k !== 'none') {
      cur = models[k] || (models[k] = build(k))
      if (pet.shown) { cur.root.visible = true; place() }
    }
    G.emit('pet', k)
  }
  function place() {
    if (!cur) return
    cur.root.position.set(pet.x, pet.y + pet.jy, pet.z)
    cur.root.rotation.y = pet.h
  }

  function update(dt) {
    const home = G.place ? G.place.scene : G.scenes.island
    const show = !!cur && (P.scene === 'island' || !!G.place) && P.mode === 'walk'
    if (cur && cur.root.parent !== home) { home.add(cur.root); if (show) snap() }
    if (show !== pet.shown) {
      pet.shown = show
      if (cur) cur.root.visible = show
      if (show) snap()
      else return
    }
    if (!show) return
    const dxp = P.x - lastPx, dzp = P.z - lastPz
    const pSpeed = Math.sqrt(dxp * dxp + dzp * dzp) / Math.max(dt, 1e-3)
    lastPx = P.x; lastPz = P.z
    if (pSpeed > 40) snap() // teleport

    // player hop -> the pet hops a moment later
    if (G.input.jump && pet.jy === 0 && pet.hopT < 0) pet.hopT = 0.12
    if (pet.hopT >= 0) { pet.hopT -= dt; if (pet.hopT < 0 && pet.jy === 0) { pet.vy = 6; pet.hopT = -1; pet.jy = 1e-3 } }
    if (pet.jy > 0) { pet.vy -= 22 * dt; pet.jy += pet.vy * dt; if (pet.jy <= 0) { pet.jy = 0; pet.vy = 0 } }

    const dx = P.x - pet.x, dz = P.z - pet.z, d = Math.sqrt(dx * dx + dz * dz)
    let moving = false, speed = 0
    const wantGo = d > FOLLOW_FAR || (pet.amt > 0.2 && d > FOLLOW_NEAR)
    if (wantGo || d < PERSONAL) {
      let ax = dx / (d || 1), az = dz / (d || 1)
      speed = wantGo ? Math.min(11, 2.2 + (d - FOLLOW_NEAR) * 2.2) : -2.2 // too close: shuffle away
      if (speed < 0) { ax = -ax; az = -az; speed = 2.2 }
      pet.h = turn(pet.h, Math.atan2(ax, az), 1 - Math.exp(-10 * dt))
      const nx = pet.x + ax * speed * dt, nz = pet.z + az * speed * dt
      slide(nx, nz)
      if (!blockedAt(out[0], out[1])) { pet.x = out[0]; pet.z = out[1]; moving = true }
      else if (d > 40) snap()
    } else {
      pet.h = turn(pet.h, Math.atan2(dx, dz), 1 - Math.exp(-3 * dt)) // look at the walker
    }
    pet.y += (at().groundAt(pet.x, pet.z, P.y) - pet.y) * (1 - Math.exp(-18 * dt))

    pet.still = moving || pSpeed > 0.3 ? 0 : pet.still + dt
    const wantSit = pet.still > 1 && pet.jy === 0 ? 1 : 0
    pet.sit += (wantSit - pet.sit) * (1 - Math.exp(-7 * dt))
    if (moving) pet.phase += speed * dt * 3.2
    pet.amt += ((moving ? Math.min(1, speed / 5) : 0) - pet.amt) * (1 - Math.exp(-9 * dt))

    // ---- pose ----
    const m = cur, t = G.time, sit = pet.sit, air = pet.jy > 0
    const sw = Math.sin(pet.phase) * 0.85 * pet.amt
    const tuck = air ? 0.7 : 0
    m.legsFL.rotation.x = sw * (1 - sit) - tuck + sit * 0.1
    m.legsFR.rotation.x = -sw * (1 - sit) - tuck + sit * 0.1
    m.legsHL.rotation.x = -sw * (1 - sit) + tuck - sit * 1.25
    m.legsHR.rotation.x = sw * (1 - sit) + tuck - sit * 1.25
    m.rig.rotation.x = -0.4 * sit + (air ? -0.15 : 0) // a gentler sit: at -0.62 the haunches dipped 0.35 model units under the ground
    m.rig.position.y = 0.58 - sit * 0.06 + Math.abs(Math.cos(pet.phase)) * 0.07 * pet.amt
    const near = d < 4
    const wag = m.kind === 'dog' ? (near ? 0.7 : 0.2) : m.kind === 'fox' ? 0.25 : 0.1
    m.tail.rotation.y = Math.sin(t * (m.kind === 'dog' ? 16 : 3)) * wag * (0.4 + sit)
    m.tail.rotation.x = m.tailBase + (m.kind === 'dog' ? 0 : Math.sin(t * 2) * 0.1) - (moving ? 0.25 : 0)
    m.head.rotation.x = sit * 0.2 + Math.sin(t * 1.7) * 0.03
    place()
  }
  G.addUpdater(update)

  G.pet = { kind: 'dog', setKind, model(k) { const m = build(k); m.root.removeFromParent(); m.root.visible = true; return m }, get hidden() { return !pet.shown } }
  let saved
  try { saved = G.save.setting('pet') } catch (e) { saved = undefined }
  setKind(KINDS.indexOf(saved) >= 0 ? saved : 'dog', false)
}
