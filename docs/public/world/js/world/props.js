// Interactive props: kickable balls and breakable crates / barrels / fences. A tiny custom solver, no physics library.
//   Balls: sphere vs ground (slope, bounce, rolling friction), static circle colliders, the walker (kick, jump to pop up) and the
//   car (shove); they float on water and go back to their home spot when lost.
//   Breakables: slide and wobble when the walker pushes them; the car breaks them above BREAK_V (chunks from a pool); they come
//   back after RESPAWN seconds. Everything farther than FREEZE from the player is skipped.
import * as THREE from '../../vendor/three.module.min.js'
import { makeChunks } from './chunks.js'

const FREEZE = 90, GRAV = 18, BREAK_V = 6, RESPAWN = 30
const WALKER_R = 0.45, CAR_CIRCLES = [-1.3, 0, 1.3], CAR_CR = 1.0
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

// ---------------------------------------------------------------- ball models (vertex-coloured, flat shaded)
function ballGeo(kind, r) {
  let g
  if (kind === 'football') g = new THREE.IcosahedronGeometry(r, 1)
  else g = new THREE.SphereGeometry(r, 18, 12)
  g = g.index ? g.toNonIndexed() : g
  const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3), c = new THREE.Color(), v = new THREE.Vector3()
  const set = (i, hex) => { c.set(hex); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b }
  const ico = []
  if (kind === 'football') { // black patches on the 12 icosahedron corners
    const t = (1 + Math.sqrt(5)) / 2
    ;[[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].forEach(a => ico.push(new THREE.Vector3(...a).normalize()))
  }
  for (let f = 0; f < n; f += 3) {
    v.set(0, 0, 0)
    for (let k = 0; k < 3; k++) v.x += pos.getX(f + k), v.y += pos.getY(f + k), v.z += pos.getZ(f + k)
    v.normalize()
    let hex = '#ffffff'
    if (kind === 'beach') {
      const sector = Math.floor(((Math.atan2(v.z, v.x) / (Math.PI * 2) + 1) % 1) * 6)
      hex = Math.abs(v.y) > 0.88 ? '#ffffff' : ['#ff5a4a', '#ffffff', '#ffd23f', '#ffffff', '#3aa6ff', '#ffffff'][sector]
    } else if (kind === 'football') {
      let best = -1; for (let i = 0; i < ico.length; i++) best = Math.max(best, v.dot(ico[i]))
      hex = best > 0.88 ? '#23272f' : '#f6f3ea'
    } else if (kind === 'basket') {
      const lat = Math.abs(v.y) < 0.08, lon = Math.abs(Math.sin(Math.atan2(v.z, v.x) * 1)) < 0.09
      hex = lat || lon ? '#3b2417' : '#e8803a'
    } else if (kind === 'bouncy') {
      hex = Math.floor((v.y + 1) * 3.2) % 2 ? '#ff7eb6' : '#8e6bff'
    }
    for (let k = 0; k < 3; k++) set(f + k, hex)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}
const ballMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, flatShading: true })

// ---------------------------------------------------------------- breakable models
const WOOD = '#d9a05b', WOOD_D = '#a86f35'
const mats = {}
const mat = hex => mats[hex] || (mats[hex] = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, flatShading: true }))
const box = (g, w, h, d, hex, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(hex)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m }
function buildBody(type, hex) {
  const g = new THREE.Group()
  g.rotation.order = 'YXZ'
  if (type === 'crate') {
    box(g, 0.9, 0.9, 0.9, WOOD, 0, 0, 0)
    box(g, 0.96, 0.12, 0.96, WOOD_D, 0, 0.4, 0); box(g, 0.96, 0.12, 0.96, WOOD_D, 0, -0.4, 0)
    ;[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].forEach(q => box(g, 0.12, 0.92, 0.12, WOOD_D, q[0], 0, q[1]))
  } else if (type === 'barrel') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 1.0, 12), mat(hex)); b.castShadow = b.receiveShadow = true; g.add(b)
    ;[-0.3, 0.3].forEach(y => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 12), mat('#2f3a52')); r.position.y = y; g.add(r) })
  } else { // fence: two rails and three posts
    box(g, 2.0, 0.12, 0.1, WOOD, 0, 0.18, 0); box(g, 2.0, 0.12, 0.1, WOOD, 0, -0.15, 0)
    ;[-0.9, 0, 0.9].forEach(x => box(g, 0.14, 0.9, 0.14, WOOD_D, x, 0, 0))
  }
  return g
}
const SPEC = { crate: { r: 0.62, hh: 0.45, fric: 4 }, barrel: { r: 0.44, hh: 0.5, fric: 1.8 }, fence: { r: 0.85, hh: 0.45, fric: 5 } }
const CHUNK_COLORS = { crate: [WOOD, WOOD_D], barrel: ['#c0392b', '#2f3a52'], fence: [WOOD, WOOD_D] }

export function install(G) {
  const p = G.player, scene = G.scenes.island
  const chunks = makeChunks(G, 56)
  const tmpQ = new THREE.Quaternion(), tmpAxis = new THREE.Vector3()

  // ---- free spots ----
  const clearOfColliders = (x, z, r) => { const cs = G.colliders; for (let i = 0; i < cs.length; i++) if (Math.hypot(x - cs[i].x, z - cs[i].z) < cs[i].r + r) return false; return true }
  function findSpot(x, z, ok) {
    for (let r = 0; r < 40; r += 1.2) for (let k = 0; k < 14; k++) {
      const a = k * 0.45 + r, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r
      if (ok(sx, sz)) return { x: sx, z: sz }
    }
    return { x, z }
  }
  const dryOk = (x, z) => G.heightAt(x, z) > 0.5 && G.waterAt(x, z) === 0 && clearOfColliders(x, z, 1)
  const groundOk = (x, z) => G.world.scatterOk(x, z, 2.5) && dryOk(x, z)

  // ---- balls ----
  const balls = []
  function addBall(kind, r, x, z, o) {
    o = o || {}
    const m = new THREE.Mesh(ballGeo(kind, r), ballMat)
    m.castShadow = true
    scene.add(m)
    const b = { m, r, kind, hx: x, hz: z, x, y: G.heightAt(x, z) + r, z, vx: 0, vy: 0, vz: 0, bounce: o.bounce || 0.62, roll: o.roll || 1.3, away: 0, lost: 0, pop: 0, inWater: false }
    m.position.set(b.x, b.y, b.z)
    balls.push(b)
    return b
  }
  const shore = (cx, cz, dx, dz, from, to, lvl) => { // first point walking from the centre outwards where the ground drops to `lvl`
    const l = Math.hypot(dx, dz); dx /= l; dz /= l
    for (let d = from; d < to; d += 1) if (G.heightAt(cx + dx * d, cz + dz * d) < lvl) return { x: cx + dx * (d - 3), z: cz + dz * (d - 3) }
    return { x: cx + dx * from, z: cz + dz * from }
  }
  const shoreIn = (cx, cz, dx, dz, from, to, lvl) => { // same, walking inwards from outside: the first dip is the water's edge
    const l = Math.hypot(dx, dz); dx /= l; dz /= l
    for (let d = from; d > to; d -= 1) if (G.heightAt(cx + dx * d, cz + dz * d) < lvl) return { x: cx + dx * (d + 3), z: cz + dz * (d + 3) }
    return { x: cx + dx * from, z: cz + dz * from }
  }
  {
    const L = G.L
    const sb = shore(0, 0, 0.12, 1, 90, 170, 1.45)
    const beach = findSpot(sb.x, sb.z, (x, z) => dryOk(x, z))
    addBall('beach', 0.55, beach.x, beach.z, { bounce: 0.7, roll: 0.55 })
    const fb = findSpot(L.PLAZA.x + 4, L.PLAZA.z + 4, dryOk)
    addBall('football', 0.32, fb.x, fb.z, { bounce: 0.6 })
    const sl = shoreIn(L.LAKE.x, L.LAKE.z, -1, 0.1, 70, 10, 0.6)
    const lk = findSpot(sl.x - 1, sl.z, (x, z) => G.heightAt(x, z) > 1.3 && clearOfColliders(x, z, 1))
    addBall('basket', 0.42, lk.x, lk.z, { bounce: 0.68 })
    const hb = findSpot(120, 22, dryOk)
    addBall('bouncy', 0.38, hb.x, hb.z, { bounce: 0.8, roll: 0.7 })
  }

  // walker velocity, estimated from its own motion (the walker module does not expose it)
  let wpx = p.x, wpz = p.z, wvx = 0, wvz = 0, wvy = 0, wprevFeet = 0
  const feetY = () => (G.walker && G.walker.group.visible ? G.walker.group.position.y : p.y)
  function trackWalker(dt) {
    if (dt <= 0) return
    const dx = p.x - wpx, dz = p.z - wpz
    if (dx * dx + dz * dz > 9) { wvx = wvz = 0 } else { wvx = dx / dt; wvz = dz / dt }
    wpx = p.x; wpz = p.z
    const f = feetY(); wvy = (f - wprevFeet) / dt; wprevFeet = f
  }

  const carS = () => (G.car && G.car.state) || null
  function stepBall(b, dt) {
    const car = carS(), walking = p.mode === 'walk'
    // gravity, water, ground
    const gy = G.heightAt(b.x, b.z), w = G.waterAt(b.x, b.z)
    b.vy -= GRAV * dt
    b.inWater = gy < w - 0.05 || (w === 0 && gy < -0.2)
    const surface = b.inWater ? Math.max(w, 0) : gy
    if (b.inWater) {
      const fl = surface + b.r * 1.1
      if (b.y < fl) b.vy += (fl - b.y) * 60 * dt
      b.vy *= Math.exp(-2.2 * dt)
      const f = Math.exp(-1.1 * dt); b.vx *= f; b.vz *= f
    }
    const ad = Math.exp(-0.35 * dt); b.vx *= ad; b.vz *= ad
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    const g2 = G.heightAt(b.x, b.z)
    if (!b.inWater && b.y - b.r < g2) {
      b.y = g2 + b.r
      if (b.vy < 0) { b.vy = -b.vy * b.bounce; if (b.vy < 1.6) b.vy = 0 }
      // roll down slopes, rolling friction
      const sx = (G.heightAt(b.x + 0.6, b.z) - g2) / 0.6, sz = (G.heightAt(b.x, b.z + 0.6) - g2) / 0.6
      b.vx -= sx * GRAV * 0.4 * dt; b.vz -= sz * GRAV * 0.4 * dt
      const f = Math.exp(-b.roll * dt); b.vx *= f; b.vz *= f
    }
    // static colliders
    const cs = G.colliders
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i], dx = b.x - c.x, dz = b.z - c.z, m = c.r + b.r
      if (Math.abs(dx) > m || Math.abs(dz) > m) continue
      const d2 = dx * dx + dz * dz
      if (d2 < m * m) {
        const d = Math.sqrt(d2) || 1e-4, nx = dx / d, nz = dz / d
        b.x = c.x + nx * m; b.z = c.z + nz * m
        const vn = b.vx * nx + b.vz * nz
        if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vz -= 1.55 * vn * nz }
      }
    }
    // the walker: kick, or pop upward when landing on it
    b.pop -= dt
    if (walking) {
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), reach = b.r + WALKER_R
      if (d < reach) {
        const nx = d > 1e-3 ? dx / d : Math.sin(p.h), nz = d > 1e-3 ? dz / d : Math.cos(p.h)
        const feet = feetY(), air = feet - p.y
        const ws = Math.hypot(wvx, wvz)
        if (air > 0.12 && feet < b.y + b.r * 0.7 && b.pop <= 0) { // jumped onto / into it
          b.vy = Math.max(b.vy, 6.5 + ws * 0.25); b.pop = 0.35
          b.vx += nx * (1.2 + ws * 0.3); b.vz += nz * (1.2 + ws * 0.3)
        } else {
          const tgt = ws > 0.4 ? Math.min(ws * 1.0 + 1.0, 14) : 0.7
          const vn = b.vx * nx + b.vz * nz
          if (vn < tgt) { b.vx += nx * (tgt - vn); b.vz += nz * (tgt - vn) }
          if (ws > 4 && b.vy < 1) b.vy = 1.2 + ws * 0.12
        }
        b.x = p.x + nx * reach; b.z = p.z + nz * reach
      }
    }
    // the car (driving, rolling or parked)
    if (car && p.scene === 'island') {
      const s = Math.sin(car.h), c = Math.cos(car.h), sv = Math.sin(car.vh), cv = Math.cos(car.vh)
      for (let k = 0; k < 3; k++) {
        const cx = car.x + s * CAR_CIRCLES[k], cz = car.z + c * CAR_CIRCLES[k]
        const dx = b.x - cx, dz = b.z - cz, reach = CAR_CR + b.r
        if (b.y - b.r > car.y + 1.4 || dx * dx + dz * dz > reach * reach) continue
        const d = Math.hypot(dx, dz) || 1e-3, nx = dx / d, nz = dz / d
        const cvn = (sv * nx + cv * nz) * car.v, vn = b.vx * nx + b.vz * nz
        const tgt = Math.max(cvn * 1.3 + 2, 0.2)
        if (vn < tgt) { b.vx += nx * (tgt - vn); b.vz += nz * (tgt - vn); if (Math.abs(car.v) > 8) b.vy = Math.max(b.vy, 3) }
        b.x = cx + nx * reach; b.z = cz + nz * reach
      }
    }
    // roll the mesh
    const sp = Math.hypot(b.vx, b.vz)
    if (sp > 0.05) {
      tmpAxis.set(b.vz, 0, -b.vx).multiplyScalar(1 / sp)
      tmpQ.setFromAxisAngle(tmpAxis, (sp * dt) / b.r)
      b.m.quaternion.premultiply(tmpQ)
    }
    b.m.position.set(b.x, b.y, b.z)
    // lost? back home
    const dh = Math.hypot(b.x - b.hx, b.z - b.hz)
    const sea = b.inWater && w === 0
    if ((sea && dh > 25) || dh > 140) b.lost += dt; else b.lost = Math.max(0, b.lost - dt)
    if (b.lost > (sea ? 6 : 30)) resetBall(b)
  }
  function resetBall(b) {
    b.x = b.hx; b.z = b.hz; b.y = G.heightAt(b.hx, b.hz) + b.r + 0.1; b.vx = b.vy = b.vz = 0; b.lost = 0
    b.m.position.set(b.x, b.y, b.z)
  }

  // ---- breakables ----
  const bodies = []
  function addBody(type, x, z, level, yaw, hex, group) {
    const sp = SPEC[type]
    const g = buildBody(type, hex)
    scene.add(g)
    const bd = { g, type, r: sp.r, hh: sp.hh, fric: sp.fric, hx: x, hz: z, hyaw: yaw, level, group, x, z, y: G.heightAt(x, z) + sp.hh + level * 0.9, vx: 0, vz: 0, vy: 0, yaw, tx: 0, tz: 0, tvx: 0, tvz: 0, alive: true, back: 0, pop: 0 }
    g.position.set(bd.x, bd.y, bd.z); g.rotation.y = yaw
    bodies.push(bd)
    return bd
  }
  const stacks = []
  function cluster(name, bx, bz, build) {
    const s = findSpot(bx, bz, groundOk)
    build(s.x, s.z, name)
  }
  cluster('village-w', -22, 28, (x, z, n) => { // a pyramid of crates and a barrel
    addBody('crate', x - 0.55, z, 0, 0.1, null, n); addBody('crate', x + 0.55, z, 0, -0.08, null, n); addBody('crate', x, z, 1, 0.2, null, n)
    addBody('barrel', x + 1.6, z + 0.6, 0, 0, '#c0392b', n)
  })
  cluster('village-e', 38, 32, (x, z, n) => {
    addBody('barrel', x, z, 0, 0, '#3a7bd5', n); addBody('barrel', x + 0.95, z, 0, 0, '#c0392b', n); addBody('barrel', x + 0.5, z + 0.8, 0, 0, '#3a7bd5', n)
    addBody('crate', x - 1.4, z + 0.2, 0, 0.3, null, n)
  })
  cluster('harbour', 128, 22, (x, z, n) => {
    for (let i = 0; i < 3; i++) addBody('crate', x + i * 0.98, z, 0, 0.05 * i, null, n)
    addBody('crate', x + 0.5, z, 1, 0, null, n); addBody('crate', x + 1.5, z, 1, 0.1, null, n)
    addBody('barrel', x + 3.2, z + 0.4, 0, 0, '#3a7bd5', n); addBody('barrel', x - 1.3, z + 0.3, 0, 0, '#c0392b', n)
  })
  cluster('farm', -72, 44, (x, z, n) => { // a short fence with a crate behind it
    for (let i = 0; i < 5; i++) addBody('fence', x + i * 1.9, z, 0, 0, null, n)
    addBody('crate', x + 2.5, z - 1.4, 0, 0.2, null, n); addBody('crate', x + 3.5, z - 1.4, 0, 0, null, n)
  })

  function breakBody(bd, vx, vz) {
    bd.alive = false; bd.g.visible = false; bd.back = RESPAWN
    const cols = CHUNK_COLORS[bd.type]
    chunks.burst(bd.x, bd.y, bd.z, bd.type === 'fence' ? 7 : 6, { colors: cols, speed: 3.2, up: 4.5, size: bd.type === 'fence' ? 0.28 : 0.24, bx: vx * 0.6, bz: vz * 0.6 })
    chunks.burst(bd.x, bd.y - 0.2, bd.z, 3, { colors: ['#e9e4d6', '#cfc8b6'], speed: 1.6, up: 1.4, size: 0.4, life: 0.9, spread: 0.8 })
  }

  function stepBody(bd, dt, car, walking) {
    if (!bd.alive) {
      bd.back -= dt
      if (bd.back <= 0) {
        const nearP = Math.hypot(p.x - bd.hx, p.z - bd.hz) < 3 || (car && Math.hypot(car.x - bd.hx, car.z - bd.hz) < 4)
        if (!nearP) { // come back where it started, popping in
          bd.alive = true; bd.x = bd.hx; bd.z = bd.hz; bd.yaw = bd.hyaw; bd.vx = bd.vz = bd.vy = 0; bd.tx = bd.tz = bd.tvx = bd.tvz = 0
          bd.y = G.heightAt(bd.x, bd.z) + bd.hh + bd.level * 0.9; bd.g.visible = true; bd.pop = 0.4
        } else bd.back = 1
      }
      return
    }
    // walker: pushed out of the way, wobbles
    if (walking) {
      const dx = bd.x - p.x, dz = bd.z - p.z, d = Math.hypot(dx, dz), reach = bd.r + WALKER_R
      if (d < reach && bd.level === 0 && feetY() < bd.y + bd.hh) {
        const nx = d > 1e-3 ? dx / d : Math.sin(p.h), nz = d > 1e-3 ? dz / d : Math.cos(p.h)
        const ws = Math.hypot(wvx, wvz), push = Math.min(ws * 0.75 + 0.4, 6)
        const vn = bd.vx * nx + bd.vz * nz
        if (vn < push) { bd.vx += nx * (push - vn); bd.vz += nz * (push - vn) }
        bd.x = p.x + nx * reach; bd.z = p.z + nz * reach
        bd.tvz -= nx * ws * 0.5; bd.tvx += nz * ws * 0.5
      }
    }
    // car: shoves slowly, breaks when fast
    if (car) {
      const s = Math.sin(car.h), c = Math.cos(car.h), sv = Math.sin(car.vh), cv = Math.cos(car.vh)
      for (let k = 0; k < 3; k++) {
        const cx = car.x + s * CAR_CIRCLES[k], cz = car.z + c * CAR_CIRCLES[k], dx = bd.x - cx, dz = bd.z - cz, reach = bd.r + CAR_CR
        if (dx * dx + dz * dz > reach * reach) continue
        if (Math.abs(car.v) > BREAK_V) { breakBody(bd, sv * car.v, cv * car.v); car.v *= 0.93; return }
        const d = Math.hypot(dx, dz) || 1e-3, nx = dx / d, nz = dz / d, vn = bd.vx * nx + bd.vz * nz, tgt = Math.abs(car.v) * 0.9 + 0.3
        if (vn < tgt) { bd.vx += nx * (tgt - vn); bd.vz += nz * (tgt - vn) }
        bd.x = cx + nx * reach; bd.z = cz + nz * reach
        bd.tvz -= nx * 2; bd.tvx += nz * 2
      }
    }
    // slide
    const sp = Math.hypot(bd.vx, bd.vz)
    if (sp > 0.03) {
      const f = Math.exp(-bd.fric * dt)
      bd.vx *= f; bd.vz *= f
      const nx = bd.x + bd.vx * dt, nz = bd.z + bd.vz * dt
      if (G.heightAt(nx, nz) < 0.3) { bd.vx = bd.vz = 0 } else { bd.x = nx; bd.z = nz }
      bd.yaw += (bd.vx * 0.15) * dt
      const cs = G.colliders
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i], dx = bd.x - c.x, dz = bd.z - c.z, m = c.r + bd.r
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue
        const d2 = dx * dx + dz * dz
        if (d2 < m * m) { const d = Math.sqrt(d2) || 1e-4; bd.x = c.x + dx / d * m; bd.z = c.z + dz / d * m; bd.vx *= 0.3; bd.vz *= 0.3 }
      }
    } else { bd.vx = bd.vz = 0 }
    // other bodies at the same level
    for (let j = 0; j < bodies.length; j++) {
      const o = bodies[j]
      if (o === bd || !o.alive || o.level !== bd.level) continue
      const dx = bd.x - o.x, dz = bd.z - o.z, m = (bd.r + o.r) * 0.9
      if (Math.abs(dx) > m || Math.abs(dz) > m) continue
      const d2 = dx * dx + dz * dz
      if (d2 < m * m) {
        const d = Math.sqrt(d2) || 1e-3, nx = dx / d, nz = dz / d, ov = (m - d) * 0.5
        bd.x += nx * ov; bd.z += nz * ov
        const vn = bd.vx * nx + bd.vz * nz, on = o.vx * nx + o.vz * nz
        if (on < vn) { /* the other one is being pushed by us: hand over some speed */ o.vx -= nx * (vn - on) * 0.4; o.vz -= nz * (vn - on) * 0.4; bd.vx -= nx * (vn - on) * 0.3; bd.vz -= nz * (vn - on) * 0.3 }
      }
    }
    // height: stand on the ground or on a body below; fall when the support is gone
    let top = G.heightAt(bd.x, bd.z)
    if (bd.level > 0) for (let j = 0; j < bodies.length; j++) {
      const o = bodies[j]
      if (o === bd || !o.alive || o.level >= bd.level) continue
      if (Math.hypot(bd.x - o.x, bd.z - o.z) < (bd.r + o.r) * 0.75 && o.y + o.hh > top) top = o.y + o.hh
    }
    const want = top + bd.hh
    if (bd.y > want + 0.005 || bd.vy > 0) {
      bd.vy -= 22 * dt; bd.y += bd.vy * dt
      if (bd.y <= want) { bd.y = want; if (bd.vy < -4) { bd.tvx += (Math.random() - 0.5) * 3; bd.tvz += (Math.random() - 0.5) * 3 } bd.vy = 0 }
    } else { bd.y = want; bd.vy = 0 }
    // wobble: a damped spring back to upright
    bd.tvx += (-bd.tx * 60 - bd.tvx * 6) * dt; bd.tvz += (-bd.tz * 60 - bd.tvz * 6) * dt
    bd.tx = clamp(bd.tx + bd.tvx * dt, -0.35, 0.35); bd.tz = clamp(bd.tz + bd.tvz * dt, -0.35, 0.35)
    place(bd)
  }
  function place(bd) {
    bd.g.position.set(bd.x, bd.y, bd.z)
    bd.g.rotation.set(bd.tx, bd.yaw, bd.tz)
  }

  G.addUpdater(dt => {
    if (p.scene !== 'island') return
    trackWalker(dt)
    const walking = p.mode === 'walk'
    const car = carS()
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]
      if ((b.x - p.x) * (b.x - p.x) + (b.z - p.z) * (b.z - p.z) > FREEZE * FREEZE) continue
      stepBall(b, Math.min(dt, 0.033))
    }
    const carOn = car && (Math.abs(car.v) > 0.4 || p.mode === 'car')
    for (let i = 0; i < bodies.length; i++) {
      const bd = bodies[i]
      if ((bd.x - p.x) * (bd.x - p.x) + (bd.z - p.z) * (bd.z - p.z) > FREEZE * FREEZE) continue
      if (bd.pop > 0) { bd.pop = Math.max(0, bd.pop - dt); bd.g.scale.setScalar(clamp(1 - bd.pop / 0.4, 0.15, 1)) } else if (bd.g.scale.x !== 1) bd.g.scale.setScalar(1)
      stepBody(bd, dt, carOn ? car : null, walking)
    }
  })

  G.props = { balls, bodies, resetBall }
}
