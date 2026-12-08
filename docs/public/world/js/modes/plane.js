// The plane: parked at the airstrip behind a pilot-licence ring, scripted take-off, arcade free flight with a chase camera,
// ring gates, three landing spots (airstrip, Sky Isle, Cloud Rest Stop) with scripted approaches, and the sky dressing.
// State machine: parked (walk mode) -> takeoff -> fly -> landing -> parked. Position of a parked plane is saved.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'
import { buildPlane, CG } from './plane-model.js'
import { makePath } from './plane-path.js'
import { dressAirstrip, paintPad, makeBeacon, buildClouds, buildRingGates } from './plane-dress.js'
import { dressIsles } from './plane-isles.js'
import { buildTrails } from './plane-trails.js'

const BOOST = 52, MIN_SPEED = 20 // m/s: speed at full thrust, and the glide minimum with the engine off (the landing approach assumes >= 20)
const MAX_ROLL = 0.85, YAW_K = 1.1, MAX_PITCH = 0.55
const TO_SPEED = 30, LIFT_SPEED = 23
const RING_HIT = 7.8
const ZONE_R = 95
const HINT = 'W / S nose down / up · A / D bank · hold Shift thrust · Space or X brake · R / F climb / descend · 1 2 3 view (2 / 3: drag to steer)'
const THR_START = 0.45, THR_UP = 0.6, THR_TAU = 2.0, THR_BRAKE_TAU = 0.7 // throttle 0..1 maps MIN_SPEED..BOOST; rises per second while Shift is held, decays like a switched-off engine
const DRAG_TAU = 3.6, BRAKE_TAU = 0.9 // speed settles toward the glide minimum with this time constant: coasting vs airbrake
const LOOK_K = 0.012, LOOK_BANK = 0.6 // mouse / thumb drag: px to pitch stick, and how much of a full bank a drag can ask for
const TAU = Math.PI * 2

const angDiff = (a, b) => ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

export function install(G) {
  const K = G.kit, scene = G.scenes.island, p = G.player
  const A = L.AIRSTRIP

  // ---------------------------------------------------------------- world dressing
  const isles = dressIsles(G, scene)
  const stats = L.ENTRANCES.find(e => e.id === 'stats')
  if (stats) G.world.addEntrance({ id: stats.id, name: stats.name, sub: stats.sub, to: stats.to, x: stats.x, z: stats.z, y: stats.y, kind: stats.kind, build: g => isles.buildObservatory(g), tagY: 9.5, collider: false })
  isles.finish()
  const air = dressAirstrip(G, scene)

  // ---------------------------------------------------------------- landing spots
  const spots = []
  const gyAir = G.heightAt(A.parking.x, A.parking.z) + 0.14
  spots.push({ id: 'airstrip', name: 'Airstrip', platform: false, gy: gyAir, park: { x: A.parking.x, z: A.parking.z, h: Math.PI }, zone: { x: A.x, z: A.z, y: G.heightAt(A.x, A.z) + 0.14 }, ringR: 4.2 })
  L.SKY_ISLES.forEach(s => {
    const lane = isles.lanes[s.id]
    spots.push({ id: s.id, name: s.name, platform: true, gy: s.y, park: { x: s.pad.x, z: s.pad.z, h: lane.h }, zone: { x: s.pad.x, z: s.pad.z, y: s.y }, lane, isle: s, ringR: 3.8 })
    const near = [].concat(L.WAYPOINTS.filter(w => w.y === s.y && w.x !== undefined), L.FUEL_CELLS.filter(f => f.y === s.y)).map(o => Math.hypot(o.x - s.pad.x, o.z - s.pad.z) - 2)
    paintPad(K, scene, s.pad.x, s.y, s.pad.z, Math.min(s.pad.r * 0.72, ...near, 7), lane.h)
  })
  spots.forEach(sp => { sp.beacon = makeBeacon(scene, sp.zone.x, sp.zone.y, sp.zone.z, 75, '#fff0b0') })

  // ---------------------------------------------------------------- the plane
  const model = buildPlane(K)
  model.root.visible = true
  scene.add(model.root)
  const eul = new THREE.Euler(0, 0, 0, 'YXZ')
  let state = 'parked'
  let cur = spots[0] // spot the plane is parked at
  let px = cur.park.x, pz = cur.park.z, ph = cur.park.h
  let pitch = 0, roll = 0, speed = 0
  let thr = THR_START, dragP = 0, dragB = 0 // throttle level; drag "stick" deflection (pitch up +, bank right +)
  let collider = null
  const pt = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1 }

  const sv = G.save.vehicle('plane')
  if (sv) {
    let bd = 40, bs = null
    spots.forEach(sp => { const d = Math.hypot(sv.x - sp.park.x, sv.z - sp.park.z); if (d < bd) { bd = d; bs = sp } })
    if (bs) { cur = bs; px = sv.x; pz = sv.z; ph = sv.h }
  }

  function setPose() {
    model.root.position.set(p.x, p.y, p.z)
    eul.set(-pitch, p.h, roll)
    model.root.quaternion.setFromEuler(eul)
  }
  function showParked() {
    pitch = roll = 0
    model.root.position.set(px, cur.gy + CG, pz)
    eul.set(0, ph, 0)
    model.root.quaternion.setFromEuler(eul)
    if (!cur.platform && !collider) collider = G.addCollider(px, pz, 1.7)
  }
  function dropCollider() {
    if (!collider) return
    const i = G.colliders.indexOf(collider)
    if (i >= 0) G.colliders.splice(i, 1)
    collider = null
  }
  // The walker stands just behind the tail, which is also the centre of the Fly ring.
  const behind = (sp, x, z, h) => ({ x: x - Math.sin(h) * 5.6, z: z - Math.cos(h) * 5.6 })

  function parkNow() {
    px = p.x; pz = p.z; ph = p.h
    G.save.vehicle('plane', { x: px, z: pz, h: ph, y: cur.gy })
    G.save.flush()
  }

  // ---------------------------------------------------------------- rings in the sky
  const gates = buildRingGates(G, scene)
  const got = new Uint8Array(L.RINGS.length)
  let gotN = 0
  let prevX = 0, prevY = 0, prevZ = 0

  function resetRings() { got.fill(0); gotN = 0; for (let i = 0; i < got.length; i++) gates.setDone(i, false) }
  function checkRings() {
    for (let i = 0; i < gates.rings.length; i++) {
      if (got[i]) continue
      const r = gates.rings[i], c = r.def
      const d0 = (prevX - c.x) * r.nx + (prevZ - c.z) * r.nz, d1 = (p.x - c.x) * r.nx + (p.z - c.z) * r.nz
      if (d0 * d1 > 0 || d0 === d1) continue
      const t = d0 / (d0 - d1)
      const dx = prevX + (p.x - prevX) * t - c.x, dy = prevY + (p.y - prevY) * t - c.y, dz = prevZ + (p.z - prevZ) * t - c.z
      if (dx * dx + dy * dy + dz * dz > RING_HIT * RING_HIT) continue
      got[i] = 1; gotN++
      gates.setDone(i, true); gates.pulse(i)
      if (!G.save.flag('ring' + i)) { G.save.flag('ring' + i, 1); G.save.addRing() }
      G.ui.toast(gotN === got.length ? 'Ring course complete' : 'Ring ' + gotN + ' / ' + got.length)
    }
  }

  // ---------------------------------------------------------------- flight HUD (own DOM, own style)
  const st = document.createElement('style')
  st.textContent = '#flight{position:absolute;left:calc(14px + var(--safe-l,0px));top:calc(58px + var(--safe-t,0px));z-index:2;display:flex;flex-direction:column;gap:6px;pointer-events:none;font:700 13px var(--font,system-ui)}' +
    '#flight[hidden]{display:none}#flight>div{display:flex;align-items:center;gap:8px;width:max-content;padding:5px 11px;background:rgba(255,255,255,.92);border-radius:999px;box-shadow:var(--shadow);color:var(--ink,#1d2433)}' +
    '#flight .thr i{display:block;width:64px;height:8px;border-radius:4px;background:#d9dfea;overflow:hidden}#flight .thr b{display:block;height:100%;width:0;background:#2a9d5c;border-radius:4px}' +
    '#flight small{font-weight:600;color:var(--muted,#5a6478)}#flight .arrow{width:22px;height:22px;flex:none;transition:transform .1s linear}' +
    '#flight .nav.ok{background:#e6f7ec;outline:2px solid #2a9d5c}#flight .nav.ok::after{content:"in range";font-size:11px;color:#2a9d5c}'
  document.head.appendChild(st)
  const hudEl = document.createElement('div')
  hudEl.id = 'flight'; hudEl.hidden = true
  hudEl.innerHTML = '<div class="nav"><svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 20 12 15 4 20Z" fill="#d2463f"/></svg><span class="nt"></span></div><div class="alt"></div><div class="thr"><span class="tl"></span><i><b></b></i><span class="tp"></span></div><div class="rg"></div>'
  const uiRoot = document.getElementById('ui')
  uiRoot.appendChild(hudEl)
  const elArrow = hudEl.querySelector('.arrow'), elNt = hudEl.querySelector('.nt'), elNav = hudEl.querySelector('.nav'), elAlt = hudEl.querySelector('.alt'), elRg = hudEl.querySelector('.rg')
  const elThrBar = hudEl.querySelector('.thr b'), elThrPct = hudEl.querySelector('.tp'), elThrLbl = hudEl.querySelector('.tl')
  let hudT = 0, lastNav = '', lastAlt = '', lastRg = '', lastThr = -1
  function updateHud() {
    let best = null, bd = 1e9
    for (let i = 0; i < spots.length; i++) { const z = spots[i].zone, d = Math.hypot(z.x - p.x, z.z - p.z); if (d < bd) { bd = d; best = spots[i] } }
    const dx = best.zone.x - p.x, dz = best.zone.z - p.z
    const rel = Math.atan2(dx * -Math.cos(p.h) + dz * Math.sin(p.h), dx * Math.sin(p.h) + dz * Math.cos(p.h))
    elArrow.style.transform = 'rotate(' + (rel * 57.3).toFixed(0) + 'deg)'
    const nav = best.name + ' ' + Math.round(bd) + ' m'
    if (nav !== lastNav) { elNt.textContent = G.t(nav); lastNav = nav }
    elNav.classList.toggle('ok', state === 'fly' && inCone(best))
    const alt = 'Alt ' + Math.round(p.y) + ' m · ' + Math.round(speed) + ' m/s'
    if (alt !== lastAlt) { elAlt.textContent = G.t(alt); lastAlt = alt }
    const tp = Math.round(thr * 100)
    if (tp !== lastThr) { lastThr = tp; elThrBar.style.width = tp + '%'; elThrPct.textContent = tp + '%'; elThrLbl.textContent = G.t('Throttle') }
    const rg = 'Ring ' + gotN + ' / ' + got.length
    if (rg !== lastRg) { elRg.textContent = G.t(rg); lastRg = rg }
  }

  // ---------------------------------------------------------------- flight limits
  const BUMPS = [{ x: A.hangar.x, z: A.hangar.z, r: 14, top: 18 }, { x: L.LAUNCH_PAD.x, z: L.LAUNCH_PAD.z, r: 16, top: 36 }, { x: L.TUNNEL_HILL.x, z: L.TUNNEL_HILL.z, r: L.TUNNEL_HILL.r + 5, top: G.heightAt(L.TUNNEL_HILL.x, L.TUNNEL_HILL.z) + L.TUNNEL_HILL.h + 10 }]
  L.ENTRANCES.forEach(e => { if (e.kind === 'lighthouse') BUMPS.push({ x: e.x, z: e.z, r: 14, top: 36 }); else if (e.kind === 'library') BUMPS.push({ x: e.x, z: e.z, r: 12, top: 22 }) })
  const terrainFloor = (x, z) => {
    let f = Math.max(L.FLIGHT.minAlt, Math.max(0, G.heightAt(x, z)) + 10)
    for (let i = 0; i < BUMPS.length; i++) { const b = BUMPS[i]; if (Math.hypot(x - b.x, z - b.z) < b.r && b.top > f) f = b.top }
    return f
  }
  const coneH = s => s.r * 1.5
  // radius of the isle's rocky underside at a depth below its top
  const undersideR = (s, depth) => (depth < 1.6 ? s.r : Math.max(0, s.r * 0.8 * (1 - (depth - 1.6) / coneH(s))))

  function inCone(sp) {
    const dx = p.x - sp.zone.x, dz = p.z - sp.zone.z, h = Math.hypot(dx, dz), dy = p.y - sp.zone.y
    return h < ZONE_R && dy > 4 && dy < 20 + h * 0.55
  }

  // ---------------------------------------------------------------- take-off
  let tk = null
  function beginTakeoff() {
    const sp = cur, cy = sp.gy + CG
    p.x = px; p.z = pz; p.h = ph; p.y = cy
    const f = { x: Math.sin(ph), z: Math.cos(ph) }
    let keys, gEnd
    if (sp.platform) {
      keys = [{ x: px, y: cy, z: pz, tx: f.x * 20, ty: 0, tz: f.z * 20 }, { x: px + f.x * 60, y: cy, z: pz + f.z * 60, tx: f.x * 20, ty: 0, tz: f.z * 20 }]
      gEnd = sp.lane.run + 1.2
    } else {
      const ex = A.x, ez = pz - 20 // onto the runway centre line, 20 m ahead
      keys = [{ x: px, y: cy, z: pz, tx: f.x * 22, ty: 0, tz: f.z * 22 }, { x: ex, y: cy, z: ez, tx: f.x * 22, ty: 0, tz: f.z * 22 }]
      gEnd = 1e9
    }
    tk = { t: 0, d: 0, v: 0, path: makePath(keys), gEnd, air: false, dip: false, vy: 0, y: cy, lastH: ph }
    speed = 0; pitch = 0; roll = 0
    resetRings()
    dropCollider()
  }
  function updateTakeoff(dt) {
    tk.t += dt
    tk.v = Math.min(TO_SPEED, tk.v + (tk.air ? 6 : 12) * dt)
    if (tk.dip) tk.v += 6 * dt
    tk.d += tk.v * dt
    tk.path.at(tk.d, pt)
    p.x = pt.x; p.z = pt.z
    const h = Math.atan2(pt.tx, pt.tz)
    const dh = angDiff(tk.lastH, h)
    tk.lastH = h
    p.h += angDiff(p.h, h)
    const cy = cur.gy + CG
    if (!tk.air) {
      if (cur.platform && tk.d >= tk.gEnd) { tk.air = true; tk.dip = tk.v < LIFT_SPEED + 2; tk.vy = 0 } else if (tk.v >= LIFT_SPEED) { tk.air = true; tk.vy = 0 }
    }
    let rollT = 0
    if (tk.air) {
      if (tk.dip) {
        tk.vy = Math.max(-12, tk.vy - 11 * dt)
        pitch += (clamp(Math.atan2(tk.vy, tk.v), -0.4, 0.3) - pitch) * (1 - Math.exp(-5 * dt))
        if (tk.v >= LIFT_SPEED + 2) tk.dip = false
      } else {
        pitch += (0.22 - pitch) * (1 - Math.exp(-2.6 * dt))
        tk.vy = tk.v * Math.sin(pitch)
      }
      tk.y += tk.vy * dt
      if (!cur.platform || Math.hypot(p.x - cur.isle.x, p.z - cur.isle.z) < cur.isle.r) tk.y = Math.max(tk.y, cur.gy + CG)
      rollT = clamp(-dh / Math.max(dt, 1e-3) * 0.9, -0.5, 0.5)
    }
    roll += (rollT - roll) * (1 - Math.exp(-6 * dt))
    p.y = tk.y
    speed = tk.v
    model.prop.rotation.z += dt * (12 + tk.v)
    if (tk.t >= 3 && tk.air && !tk.dip && tk.v >= 26 || tk.t > 4.5) beginFlight()
    setPose()
  }

  // ---------------------------------------------------------------- free flight
  let lastEdge = -99
  function beginFlight() {
    state = 'fly'
    tk = null
    speed = Math.max(speed, MIN_SPEED)
    prevX = p.x; prevY = p.y; prevZ = p.z
  }
  function updateFly(dt) {
    const inp = G.input
    // drag acts like a virtual stick: deflection follows the drag, springs back to centre on release
    if (inp.look.active && G.camRig.views.current !== 1) { dragP = clamp(dragP + inp.look.y * LOOK_K, -1, 1); dragB = clamp(dragB + inp.look.x * LOOK_K, -1, 1) } else { const k = Math.exp(-3 * dt); dragP *= k; dragB *= k }
    // W / stick up = nose down, S / stick down = nose up; dragging up = nose down; R / F climb or descend directly
    const iy = clamp(-inp.move.y + dragP + (inp.up ? 1 : 0) - (inp.down ? 1 : 0), -1, 1)
    const ix = clamp(inp.move.x + dragB * LOOK_BANK, -1, 1)
    // Shift = engine thrust (throttle climbs); released = the engine winds down; Space / X = airbrake (everything falls fast)
    const brake = !!(inp.space || inp.slow)
    if (brake) thr *= Math.exp(-dt / THR_BRAKE_TAU)
    else if (inp.boost) thr = Math.min(1, thr + THR_UP * dt)
    else thr *= Math.exp(-dt / THR_TAU)
    if (thr < 0.002) thr = 0
    roll += (ix * MAX_ROLL - roll) * (1 - Math.exp(-4.5 * dt))
    let yawRate = -Math.sin(roll) * YAW_K
    // world edge: blend in a turn back toward the centre
    const rr = Math.hypot(p.x, p.z), edge = L.WORLD_RADIUS - 90
    if (rr > edge) {
      const k = clamp((rr - edge) / 60, 0, 1)
      const want = Math.atan2(-p.x, -p.z), d = angDiff(p.h, want)
      yawRate = yawRate * (1 - k) + clamp(d * 2.2, -1.1, 1.1) * k
      if (G.time - lastEdge > 20 && rr > edge + 20) { lastEdge = G.time; G.ui.toast('Turning back: that is the edge of the map') }
    }
    p.h += yawRate * dt
    // pitch: input, eased away from the altitude limits
    let pT = iy * MAX_PITCH
    const dxl = Math.sin(p.h) * speed * 1.3, dzl = Math.cos(p.h) * speed * 1.3
    const fl = Math.max(terrainFloor(p.x, p.z), terrainFloor(p.x + dxl * 0.5, p.z + dzl * 0.5), terrainFloor(p.x + dxl, p.z + dzl))
    if (p.y < fl + 10) pT = Math.max(pT, clamp((fl + 10 - p.y) * 0.06, 0, 0.5))
    if (p.y > L.FLIGHT.maxAlt - 20) pT = Math.min(pT, (L.FLIGHT.maxAlt - p.y) * 0.04)
    if (speed < 26 && p.y > fl + 16) pT -= (26 - speed) * 0.012 // slow: the nose sinks gently, never a stall
    pitch += (pT - pitch) * (1 - Math.exp(-3 * dt))
    const vT = Math.max(MIN_SPEED, MIN_SPEED + (BOOST - MIN_SPEED) * thr - pitch * 12)
    speed += (vT - speed) * (1 - Math.exp(-dt / (brake ? BRAKE_TAU : vT > speed ? 0.8 : DRAG_TAU)))
    const cp = Math.cos(pitch)
    prevX = p.x; prevY = p.y; prevZ = p.z
    p.x += Math.sin(p.h) * cp * speed * dt
    p.z += Math.cos(p.h) * cp * speed * dt
    p.y += Math.sin(pitch) * speed * dt
    // hard floor and ceiling (recovered smoothly), sky isles
    const f0 = terrainFloor(p.x, p.z)
    if (p.y < f0) p.y += (f0 - p.y) * (1 - Math.exp(-10 * dt)) + 0.02
    if (p.y > L.FLIGHT.maxAlt) p.y = L.FLIGHT.maxAlt
    for (let i = 0; i < L.SKY_ISLES.length; i++) {
      const s = L.SKY_ISLES[i], dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1e-3
      const top = s.y
      if (p.y > top - 3 && d < s.r + 6) {
        // above the isle: float up to clear the observatory and the trees
        if (p.y < top + 14) p.y += (top + 14 - p.y) * (1 - Math.exp(-4 * dt))
      }
      if (p.y < top + 5 && p.y > top - coneH(s) - 6) {
        const w = undersideR(s, top - p.y) + 3
        if (d < w) {
          p.x = s.x + (dx / d) * w; p.z = s.z + (dz / d) * w
          const away = Math.atan2(dx, dz)
          p.h += clamp(angDiff(p.h, away), -1, 1) * 1.5 * dt
        }
      }
    }
    model.prop.rotation.z += dt * (26 + speed)
    checkRings()
    setPose()
  }

  // ---------------------------------------------------------------- landing
  let ld = null
  // Entry keys for a scripted approach that must end flying along (fx, fz) through (tx, tz). The plane first reaches an entry
  // point `rin` m behind the target on the final line. If it is ahead of that point, or would have to turn sharply, a wide
  // waypoint on its own side of the line is added so the path arcs in instead of swinging back through the target.
  function approachKeys(tx, tz, fx, fz, rin, ey) {
    const cp = Math.cos(pitch), hx = Math.sin(p.h), hz = Math.cos(p.h)
    const ex = tx - fx * rin, ez = tz - fz * rin
    const rx = p.x - ex, rz = p.z - ez
    const along = rx * fx + rz * fz, lat = rx * -fz + rz * fx
    const dist = Math.hypot(rx, rz) || 1
    const turn = -(rx * hx + rz * hz) / dist // cos of the angle between the heading and the direction to the entry point
    const keys = [null]
    const tbx = p.x - tx, tbz = p.z - tz, back = -(tbx * fx + tbz * fz), tlat = Math.abs(tbx * -fz + tbz * fx)
    const direct = back > 30 && tlat < back * 0.55 && -(tbx * hx + tbz * hz) / (Math.hypot(tbx, tbz) || 1) > 0.8 // already lined up behind the target
    const near = dist < 22 && along < 6
    if (direct) { /* straight in from the current heading, no entry point */ } else if (!near && (along > -12 || turn < 0.55)) {
      const side = lat === 0 ? (hx * fz - hz * fx > 0 ? 1 : -1) : (lat > 0 ? 1 : -1)
      const sx = ex - fx * 26 + -fz * side * 42, sz = ez - fz * 26 + fx * side * 42
      keys.push({ x: sx, y: (p.y + ey) * 0.5, z: sz, tx: 0, ty: 0, tz: 0, s: 1 })
    }
    if (!direct) keys.push({ x: ex, y: ey, z: ez, tx: fx * rin * 0.8, ty: 0, tz: fz * rin * 0.8 })
    // start key last so its tangent can use the chord to the next key; tangent magnitude is kept modest to avoid overshoot
    const nx = direct ? tx : keys[1].x, nz = direct ? tz : keys[1].z, ny = direct ? ey : keys[1].y
    const ch = Math.hypot(nx - p.x, ny - p.y, nz - p.z)
    keys[0] = { x: p.x, y: p.y, z: p.z, tx: hx * cp * ch * 0.7, ty: Math.sin(pitch) * ch * 0.35, tz: hz * cp * ch * 0.7 }
    if (!direct && keys.length === 3) { // waypoint tangent: along the chord from the start to the entry point, perpendicular blend
      const w = keys[1], e = keys[2]
      const dx = e.x - keys[0].x, dz = e.z - keys[0].z, l = Math.hypot(dx, dz) || 1
      const m = Math.hypot(e.x - w.x, e.z - w.z) * 0.9
      w.tx = dx / l * m; w.tz = dz / l * m
    }
    return keys
  }
  function beginLanding(sp) {
    const cy = sp.gy + CG
    const park = sp.park
    const ey = cy + clamp((p.y - cy) * 0.5, 5, 9)
    let keys
    if (sp.platform) {
      const fx = Math.sin(park.h), fz = Math.cos(park.h)
      keys = approachKeys(park.x, park.z, fx, fz, 46, ey)
      keys.push({ x: park.x, y: cy, z: park.z, tx: fx * 22, ty: 0, tz: fz * 22 })
    } else {
      const tz0 = A.z + A.len / 2 - 6 // touch down near the south end, roll north, taxi east onto the pad
      keys = approachKeys(A.x, tz0, 0, -1, 70, ey)
      keys.push({ x: A.x, y: cy, z: tz0, tx: 0, ty: 0, tz: -30 }, { x: park.x, y: cy, z: park.z, tx: 0, ty: 0, tz: -10 })
    }
    const path = makePath(keys)
    ld = { sp, path, t: 0, T: clamp(2 * path.length / Math.max(speed, 20), 3.2, 9), lastH: p.h }
    state = 'landing'
    G.ui.clearPrompt()
  }
  function updateLanding(dt) {
    ld.t += dt
    const tau = Math.min(1, ld.t / ld.T)
    ld.path.at(ld.path.length * (1 - (1 - tau) * (1 - tau)), pt)
    p.x = pt.x; p.y = pt.y; p.z = pt.z
    const h = Math.atan2(pt.tx, pt.tz), dh = angDiff(ld.lastH, h)
    ld.lastH = h
    p.h += angDiff(p.h, h)
    pitch = Math.asin(clamp(pt.ty, -1, 1))
    roll += (clamp(-dh / Math.max(dt, 1e-3) * 0.9, -0.5, 0.5) * (1 - tau) - roll) * (1 - Math.exp(-6 * dt))
    speed = ld.path.length * 2 * (1 - tau) / ld.T
    model.prop.rotation.z += dt * (10 + speed)
    setPose()
    if (tau >= 1) finishLanding()
  }
  function finishLanding() {
    const sp = ld.sp
    ld = null
    cur = sp
    p.x = sp.park.x; p.z = sp.park.z; p.h = sp.park.h; p.y = sp.gy + CG
    pitch = roll = 0
    setPose()
    parkNow()
    state = 'parked'
    if (!sp.platform) collider = G.addCollider(px, pz, 1.7)
    placeFlyRing()
    G.ui.toast('Landed at ' + sp.name)
    const w = behind(sp, px, pz, ph)
    G.setMode('walk', { x: w.x, z: w.z, h: ph, y: sp.platform ? sp.gy : G.heightAt(w.x, w.z) })
  }

  // ---------------------------------------------------------------- rings the walker can stand in
  const missing = () => L.VILLAGE_ENTRANCE_IDS.filter(id => !G.save.visited(id))
  const entName = id => (L.ENTRANCES.find(e => e.id === id) || { name: id }).name
  const lic = behind(spots[0], spots[0].park.x, spots[0].park.z, spots[0].park.h)
  G.interact.add({
    id: 'plane-licence', x: lic.x, z: lic.z, r: 5.2, ring: '#ffcf4a',
    enabled: () => !G.has('plane'),
    label: () => { const m = missing(); return m.length ? 'Pilot licence: visit ' + m.length + ' more village entrance' + (m.length > 1 ? 's' : '') : 'Pilot licence' },
    hint: () => { const m = missing(); return m.length ? 'Still to visit: ' + m.map(entName).join(', ') : 'Stand here to collect it' },
    onEnter() { if (!missing().length) G.unlock('plane') },
    onUse() { if (!missing().length) G.unlock('plane') },
  })
  let flyRing = null
  function placeFlyRing() {
    if (flyRing) flyRing.remove()
    const w = behind(cur, px, pz, ph)
    flyRing = G.interact.add({
      id: 'plane-fly', x: w.x, z: w.z, y: cur.platform ? cur.gy : undefined, r: cur.ringR, ring: '#ffcf4a',
      enabled: () => G.has('plane') && state === 'parked',
      label: 'Fly',
      hint: () => 'Take off from ' + cur.name,
      onUse() { G.setMode('plane', { takeoff: true }) },
    })
  }
  spots.forEach(sp => {
    G.interact.add({
      id: 'plane-land-' + sp.id, x: sp.zone.x, z: sp.zone.z, r: ZONE_R, ring: false, modes: ['plane'],
      enabled: () => state === 'fly' && inCone(sp),
      label: () => 'Land at ' + sp.name,
      hint: 'Automatic approach',
      onUse() { beginLanding(sp) },
    })
  })

  // ---------------------------------------------------------------- chase camera: behind and above, lagging in position and
  // heading, tilting with the nose so a dive or climb stays in frame
  const cs = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, init: false }
  const _look = new THREE.Vector3()
  function chaseCam(cam, dt) {
    if (!cs.init) { cs.x = p.x; cs.y = p.y; cs.z = p.z; cs.yaw = p.h; cs.pitch = pitch; cs.init = true }
    const k = 1 - Math.exp(-8 * dt)
    cs.x += (p.x - cs.x) * k; cs.y += (p.y - cs.y) * k; cs.z += (p.z - cs.z) * k
    cs.yaw += angDiff(cs.yaw, p.h) * (1 - Math.exp(-2.8 * dt))
    cs.pitch += (pitch - cs.pitch) * (1 - Math.exp(-2.5 * dt))
    const pc = cs.pitch * 0.7, cp = Math.cos(pc), fx = Math.sin(cs.yaw) * cp, fy = Math.sin(pc), fz = Math.cos(cs.yaw) * cp
    let cx = cs.x - fx * 25, cy = cs.y - fy * 25 + 8, cz = cs.z - fz * 25
    const g = Math.max(G.heightAt(cx, cz), 0) + 1.5
    if (cy < g) cy = g
    cam.position.set(cx, cy, cz)
    cam.lookAt(_look.set(cs.x + fx * 20, cs.y + fy * 20 + 1, cs.z + fz * 20))
  }

  // ---------------------------------------------------------------- wingtip trails
  const trails = buildTrails(scene, model.root)
  const trailUpdate = dt => {
    let k = 0
    if (state === 'fly' || state === 'takeoff' || state === 'landing') {
      const air = clamp((p.y - cur.gy - CG - 2) / 6, 0, 1) // none on the ground
      const fast = clamp((speed - 26) / 10, 0, 1)
      const act = clamp(0.35 + Math.abs(roll) / MAX_ROLL * 0.8 + Math.max(0, pitch) / MAX_PITCH * 0.5 + clamp((speed - 38) / 14, 0, 1) * 0.4, 0, 1.2)
      k = state === 'landing' ? 0 : air * fast * act * 0.6
    }
    trails.update(dt, k, G.camera.position)
  }

  // ---------------------------------------------------------------- mode controller
  const ctrl = {
    camera: { kind: 'custom', update: chaseCam },
    eye: { obj: model.eye, hide: [model.prop, model.canopy, ...model.topWing], top: { dist: 75, ahead: 22, k: 10 } },
    onView() { cs.init = false },
    enter(o) {
      cs.init = false
      if (o && o.takeoff) { state = 'takeoff'; beginTakeoff(); thr = THR_START; dragP = dragB = 0 }
      hudEl.hidden = false
      lastNav = lastAlt = lastRg = ''; lastThr = -1
      G.ui.setHud({ mode: 'plane', hint: HINT, exit: false, boost: 'Thrust', slow: 'Brake', updown: true, view: true })
      setPose()
    },
    exit() {
      hudEl.hidden = true
      model.prop.visible = true; model.canopy.visible = true; model.topWing.forEach(m => { m.visible = true })
      trails.hide()
      if (state !== 'parked') { // pulled out mid-air by something else: the plane goes back to where it was parked
        state = 'parked'; tk = null; ld = null
        showParked()
        placeFlyRing()
      }
    },
    update(dt) {
      if (state === 'takeoff') updateTakeoff(dt)
      else if (state === 'fly') updateFly(dt)
      else if (state === 'landing') updateLanding(dt)
      trailUpdate(dt)
      hudT -= dt
      if (hudT <= 0) { hudT = 0.1; updateHud() }
    },
  }
  G.modes.register('plane', ctrl)

  // ---------------------------------------------------------------- per-frame extras
  const snap2 = v => Math.round(v / 2) * 2
  G.addUpdater(dt => {
    const t = G.time
    gates.update(dt, t)
    isles.update(t)
    air.update(t)
    clouds.update(t)
    const cp = G.camera.position
    for (let i = 0; i < spots.length; i++) { // fade the column out when the camera is close so it never blocks the view
      const z = spots[i].zone
      spots[i].beacon.material.opacity = clamp((Math.hypot(cp.x - z.x, cp.z - z.z) - 28) / 40, 0, 1) * (0.85 + Math.sin(t * 1.6 + i) * 0.15)
    }
    // while flying, the shadow box sits halfway between the plane and the ground so both the plane and its shadow fit
    if (G.player.mode === 'plane' && G.player.scene === 'island' && G.sun) {
      const tx = snap2(p.x), tz = snap2(p.z), ty = snap2(Math.max(0, p.y * 0.5))
      G.sun.target.position.set(tx, ty, tz)
      G.sun.position.set(tx - 28, ty + 52, tz + 30)
    }
  })

  const keep = []
  L.RINGS.forEach(r => keep.push({ x: r.x, y: r.y, z: r.z, r: 18 }))
  L.SKY_ISLES.forEach(s => keep.push({ x: s.x, y: s.y, z: s.z, r: s.r + 14 }))
  keep.push({ x: A.x, y: 22, z: A.z, r: 52 })
  const clouds = buildClouds(G, scene, keep)

  showParked()
  placeFlyRing()
  G.plane = { spots, get state() { return state }, rings: got, begin: () => G.setMode('plane', { takeoff: true }), land: id => beginLanding(spots.find(s => s.id === id)) }
}
