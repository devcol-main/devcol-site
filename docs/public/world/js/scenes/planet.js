// Arcade Planet scene: a small bright planet with its own sky, light, scenery, six arcade buildings, a return portal,
// the landed rocket, and the 'planet-walk' mode (scenes/planet-walk.js). Registered as scene 'planet'.
// Everything here is placed from js/layout.js (ARCADE_GAMES, PLANET_SPAWN, PLANET_EXIT, PLANET) and sits on the sphere
// through planet-terrain.js, so nothing uses latitude/longitude after the first conversion to a direction.
import * as THREE from '../../vendor/three.module.min.js'
import * as T from './planet-terrain.js'
import { orientedInstances, surfaceGroup, sphereRing, buildClouds, buildStars, clipSegment } from './planet-props.js'
import { BUILDERS, buildSignpost, buildPortal } from './planet-buildings.js'
import { createPlanetWalk } from './planet-walk.js'
import { buildRocket } from '../modes/rocket-model.js'
import { createSmoke } from '../modes/rocket-fx.js'

const V = THREE.Vector3
const R = T.R

export function install(G) {
  const L = G.L, K = G.kit, scene = G.scenes.planet
  const touchy = navigator.maxTouchPoints > 0 || 'ontouchstart' in window
  const islandSun = G.sun
  const rnd = K.rng(2024)
  const rot = (v, axis, a) => v.clone().applyAxisAngle(axis, a)
  const BS = 0.8 // buildings are authored ~7 m wide; this brings them to a good size on a 26 m planet
  const RING_D = 5.4 // ring centre distance in front of a building
  const wp0 = p => T.worldPos(p, 0)

  // ---------------------------------------------------------------- where things go
  T.clearSites()
  function snapToLand(p0) {
    const p = p0.clone()
    if (T.rawHeight(p.x, p.y, p.z) > 0.28) return p
    const t0 = T.anyTangent(p)
    for (let d = 1.5; d < 45; d += 1.5) for (let k = 0; k < 16; k++) {
      const c = T.along(p, rot(t0, p, (k / 16) * Math.PI * 2), d)
      if (T.rawHeight(c.x, c.y, c.z) > 0.28) return c
    }
    return p
  }
  const S0 = snapToLand(T.dirFromLatLon(L.PLANET_SPAWN.lat, L.PLANET_SPAWN.lon))
  const games = L.ARCADE_GAMES.map(def => ({ def, p: snapToLand(T.dirFromLatLon(def.lat, def.lon)) }))
  const EP = snapToLand(T.dirFromLatLon(L.PLANET_EXIT.lat, L.PLANET_EXIT.lon))
  const C = new V()
  games.forEach(g => C.add(g.p))
  C.normalize()
  // Arrival heading: face the arcade, but never put the follow camera inside a building.
  const F0 = T.tangentToward(S0, C)
  {
    const base = F0.clone(), w = wp0(S0), head = w.clone().addScaledVector(S0, 1.6)
    const probe = games.map(g => { const c = wp0(g.p); return { x: c.x, y: c.y, z: c.z, r: 4.2, top: 8, ux: g.p.x, uy: g.p.y, uz: g.p.z } })
    let best = base, bs = -1e9
    for (let k = -12; k <= 12; k++) {
      const a = (k * Math.PI) / 12, f = rot(base, S0, a)
      const want = w.clone().addScaledVector(S0, 8).addScaledVector(f, -14.5), full = want.distanceTo(head)
      clipSegment(probe, head, want)
      const score = (want.distanceTo(head) / full) * 6 - Math.abs(a) * 1.5
      if (score > bs) { bs = score; best = f }
    }
    F0.copy(best)
  }
  // rocket and signpost: beside the arrival point, clear of every building
  const clearOf = (p, d) => games.every(g => g.p.distanceTo(p) * R > d) && EP.distanceTo(p) * R > d - 3
  function pickSide(angles, dist, minClear) {
    let fallback = null
    for (const a of angles) for (const dd of [dist, dist + 2, dist + 4, dist - 1.5]) {
      const p = T.along(S0, rot(F0, S0, a), dd)
      if (!fallback) fallback = p
      if (clearOf(p, minClear) && T.rawHeight(p.x, p.y, p.z) > 0.3) return p
    }
    return fallback
  }
  const rocketP = pickSide([1.0, 1.35, 0.7, 1.8, 2.3], 10, 11) // left of the arrival heading
  const signP = pickSide([-1.1, -1.5, -0.7, -2.0], 6.4, 8.5) // right
  const avoid = [] // { p, r } circles (metres) that scenery keeps out of
  const keep = (p, r) => avoid.push({ p, r })
  T.addSite(S0, 3.6, 4); keep(S0, 4.6)
  T.addSite(rocketP, 4.4, 4); keep(rocketP, 6.2)
  T.addSite(signP, 2.0, 3); keep(signP, 3.2)
  games.forEach(g => {
    g.front = T.tangentToward(g.p, S0)
    g.ringP = T.along(g.p, g.front, RING_D)
    T.addSite(g.p, 4.6, 4); T.addSite(g.ringP, 3.4, 3.5)
    keep(g.p, 6.4); keep(g.ringP, 4.4)
  })
  const portalFront = T.tangentToward(EP, S0)
  const portalRingP = T.along(EP, portalFront, 4.0)
  T.addSite(EP, 4.0, 4); T.addSite(portalRingP, 3.4, 3.5)
  keep(EP, 5.4); keep(portalRingP, 4.4)

  // ---------------------------------------------------------------- ground and sea
  scene.add(T.buildTerrain(touchy ? 18 : 22))
  scene.add(T.buildSea())

  const cols = [] // walker colliders: { x, y, z, r } at ground level, world space
  // top > 0 marks a tall collider (building, house, rocket) the camera must not sit inside
  const addCol = (v, r, top) => { const l = v.length() || 1; cols.push({ x: v.x, y: v.y, z: v.z, r, top: top || 0, ux: v.x / l, uy: v.y / l, uz: v.z / l }) }
  const wp = (p, lift) => T.worldPos(p, lift || 0)
  const spots = [] // standing rings: { x, y, z, r, label, hint, onUse, ring }
  const tags = [] // name tags: { h, a } hidden when the planet is in the way
  const anim = [] // t => void
  const tag = (id, a, text, sub) => {
    const h = G.ui.label3d(id, { x: a.x, y: a.y, z: a.z, text, sub, scene: 'planet', max: 80 })
    tags.push({ h, a, on: true })
  }
  function addSpot(id, p, r, color, label, hint, onUse) {
    const ring = sphereRing(p, r, color)
    scene.add(ring)
    const w = wp(p, 0)
    spots.push({ id, x: w.x, y: w.y, z: w.z, r, label, hint, onUse, ring })
  }

  // ---------------------------------------------------------------- walker
  const smoke = createSmoke(scene, 32)
  const rocketModel = buildRocket()
  const rkGroup = new THREE.Group()
  rkGroup.add(rocketModel.group)
  rkGroup.scale.setScalar(0.58)
  T.frameAt(rocketP, T.headingTo(rocketP, T.tangentToward(rocketP, S0)), rkGroup.quaternion)
  scene.add(rkGroup)
  const rk = { group: rkGroup, model: rocketModel, p: rocketP, baseR: T.radiusAt(rocketP.x, rocketP.y, rocketP.z), t0: T.anyTangent(rocketP, new V()), lift: 0 }
  rkGroup.position.copy(rocketP).multiplyScalar(rk.baseR)
  addCol(wp(rocketP, 0), 1.5, 7)

  const env = { scene, spots, cols, smoke, rocket: rk, S0, F0 }
  const walk = createPlanetWalk(G, env)

  // ---------------------------------------------------------------- arcade buildings
  function go(to) {
    walk.savePos(true)
    if (G.world && G.world.go) G.world.go(to)
    else location.href = to
  }
  games.forEach(g => {
    const grp = surfaceGroup(scene, g.p, T.headingTo(g.p, g.front), BS)
    const res = BUILDERS[g.def.id](grp, g.def.color)
    grp.updateMatrixWorld(true)
    res.colliders.forEach(c => addCol(grp.localToWorld(new V(c[0], 0, c[1])), c[2] * BS, (res.tagY - 1.5) * BS))
    if (res.update) anim.push(res.update)
    tag('pl-' + g.def.id, grp.localToWorld(new V(0, res.tagY, 0)), g.def.name, g.def.sub)
    // Play inside the world: the camera flies to the building's front and the game opens over it (engine/play.js).
    const play = () => {
      if (!g.def.src || !G.play) return go(g.def.to)
      const o = grp.localToWorld(new V(0, 0, 0)), up = g.p.clone().normalize()
      const front = grp.localToWorld(new V(0, 0, 1)).sub(o).normalize()
      const target = o.clone().addScaledVector(up, res.tagY * BS * 0.42).addScaledVector(front, 2.2 * BS)
      walk.savePos(true)
      G.play.open({ id: g.def.id, title: g.def.name, src: g.def.src, ratio: g.def.ratio, page: g.def.to, target, front, up })
    }
    addSpot('game-' + g.def.id, g.ringP, 2.5, g.def.color, 'Play ' + g.def.name, g.def.sub, play)
  })

  // ---------------------------------------------------------------- return portal
  {
    const grp = surfaceGroup(scene, EP, T.headingTo(EP, portalFront), 0.85)
    const res = buildPortal()
    grp.add(res.group)
    grp.updateMatrixWorld(true)
    res.colliders.forEach(c => addCol(grp.localToWorld(new V(c[0], 0, c[1])), c[2] * 0.85, 5))
    anim.push(res.update)
    tag('pl-exit', grp.localToWorld(new V(0, res.tagY, 0)), 'Back to the island', 'Return portal')
    const ent = L.ENTRANCES.find(e => e.id === 'arcade') || { x: 50, z: 43 }
    const dx = L.PLAZA.x - ent.x, dz = L.PLAZA.z - ent.z, dl = Math.hypot(dx, dz) || 1
    const back = { x: ent.x + (dx / dl) * (L.ENTRANCE_RADIUS + 2), z: ent.z + (dz / dl) * (L.ENTRANCE_RADIUS + 2), h: Math.atan2(dx, dz) }
    addSpot('exit', portalRingP, 2.7, '#9bd8ff', 'Back to the island', 'Return to the Plaza by the Arcade', () => G.switchScene('island', { x: back.x, z: back.z, h: back.h, mode: 'walk' }))
  }

  // ---------------------------------------------------------------- landed rocket
  addSpot('rocket', rocketP, 3.6, '#ffcf4a', 'Fly back to the island', 'Take the rocket to the launch pad', () => walk.beginDepart())
  tag('pl-rocket', wp(rocketP, 0.58 * 12.6 + 1.8), 'Rocket', 'Fly back to the island')

  // ---------------------------------------------------------------- signpost near the spawn
  {
    const grp = surfaceGroup(scene, signP, 0, 0.8)
    const entries = games.map(g => ({ name: g.def.name, sub: G.t(g.def.sub), color: g.def.color, angle: T.headingTo(signP, T.tangentToward(signP, g.p)) }))
    grp.add(buildSignpost(entries))
    addCol(wp(signP, 0), 0.4)
  }

  // ---------------------------------------------------------------- stepping stones: a loop through the buildings, plus a spur to the portal
  const stones = []
  {
    const b1 = T.anyTangent(C, new V()), b2 = new V().crossVectors(C, b1)
    const ord = games.slice().sort((a, b) => Math.atan2(a.ringP.dot(b2), a.ringP.dot(b1)) - Math.atan2(b.ringP.dot(b2), b.ringP.dot(b1)))
    const poly = ord.map(g => g.ringP)
    poly.push(poly[0])
    const polys = [poly, [S0, portalRingP]]
    const centres = games.map(g => g.p).concat([EP])
    const rings = games.map(g => g.ringP).concat([portalRingP])
    const q = new V()
    for (const pl of polys) for (let i = 0; i < pl.length - 1; i++) {
      const a = pl[i], b = pl[i + 1], ang = Math.acos(Math.min(1, a.dot(b)))
      if (ang < 1e-4) continue
      const n = Math.max(1, Math.round((ang * R) / 2.5)), so = Math.sin(ang)
      for (let k = 0; k < n; k++) {
        const t = k / n, k1 = Math.sin((1 - t) * ang) / so, k2 = Math.sin(t * ang) / so
        q.set(a.x * k1 + b.x * k2, a.y * k1 + b.y * k2, a.z * k1 + b.z * k2).normalize()
        if (T.heightOf(q.x, q.y, q.z) < 0.12) continue
        if (centres.some(c => c.distanceTo(q) * R < 5.8) || rings.some(c => c.distanceTo(q) * R < 3.2)) continue
        const p = q.clone()
        stones.push({ p, ry: rnd() * 6.28, s: 0.85 + rnd() * 0.35, v: rnd() })
      }
    }
    orientedInstances(scene, [{ geo: K.cyl(0.55, 0.62, 0.12, 6), color: '#efe3c0', vary: 0.14, pos: [0, 0.02, 0] }], stones, { shadow: false })
    stones.forEach(s => keep(s.p, 1.7))
  }

  // ---------------------------------------------------------------- scatter: trees, pines, rocks, flowers, houses, boats
  const free = (p, margin) => { for (let i = 0; i < avoid.length; i++) if (avoid[i].p.distanceTo(p) * R < avoid[i].r + margin) return false; return true }
  const randDir = () => { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z); return new V(r * Math.cos(a), z, r * Math.sin(a)) }
  function scatter(n, lo, hi, margin, mk) {
    const out = []
    let guard = 0
    while (out.length < n && guard++ < n * 60) {
      const p = randDir(), h = T.heightOf(p.x, p.y, p.z)
      if (h < lo || h > hi || !free(p, margin)) continue
      const it = mk(p, h)
      out.push(it)
      keep(p, it.keepR || 0)
    }
    return out
  }
  const NS = K.NATURE_SCALE
  const trees = scatter(46, 0.3, 1.8, 1.4, (p) => { const v = rnd(); return { p, ry: rnd() * 6.28, s: NS * (0.8 + rnd() * 0.5), v, keepR: 1.2 } })
  const pines = scatter(30, 0.3, 1.9, 1.4, (p) => ({ p, ry: rnd() * 6.28, s: NS * (0.85 + rnd() * 0.55), v: rnd(), keepR: 1.2 }))
  const G4 = K.GREENS
  orientedInstances(scene, [
    { geo: K.cyl(0.16, 0.24, 1.3, 6), color: '#9a6a45', pos: [0, 0.65, 0] },
    { geo: K.ico(1.15), colors: it => G4[(it.v * 4) | 0], pos: [0, 2.1, 0] },
    { geo: K.ico(0.75), colors: it => G4[((it.v * 9) | 0) % 4], pos: [0.75, 1.6, 0.3], when: it => it.v > 0.35 },
    { geo: K.ico(0.6), colors: it => G4[((it.v * 13) | 0) % 4], pos: [-0.6, 2.6, -0.3], when: it => it.v > 0.7 },
  ], trees)
  orientedInstances(scene, [
    { geo: K.cyl(0.14, 0.2, 1, 6), color: '#8a5a3c', pos: [0, 0.5, 0] },
    { geo: K.cone(1.2, 1.7, 7), color: '#3a9d6b', vary: 0.1, pos: [0, 1.7, 0] },
    { geo: K.cone(0.92, 1.5, 7), color: '#43ab74', vary: 0.1, pos: [0, 2.6, 0] },
    { geo: K.cone(0.6, 1.2, 7), color: '#52ba80', vary: 0.1, pos: [0, 3.4, 0] },
  ], pines)
  trees.concat(pines).forEach(t => addCol(wp(t.p, 0), 0.5 * t.s / NS))

  const rocks = scatter(22, -0.45, 1.9, 0.6, (p) => { const s = 0.5 + rnd() * 0.8; return { p, ry: rnd() * 6.28, s, v: rnd(), lift: 0.05, keepR: s } })
  orientedInstances(scene, [{ geo: K.dod(1), color: '#b9bcc6', vary: 0.2, scale: [1, 0.65, 1], pos: [0, 0.1, 0] }], rocks)
  rocks.forEach(r => { if (T.heightOf(r.p.x, r.p.y, r.p.z) > T.WADE) addCol(wp(r.p, 0), 0.7 * r.s) })

  const flowers = scatter(170, 0.3, 1.8, 0.6, (p) => ({ p, ry: rnd() * 6.28, s: 1.4, v: rnd() }))
  const FC = ['#ff8a7a', '#ffd166', '#ffffff', '#c59bff']
  orientedInstances(scene, [
    { geo: K.cyl(0.03, 0.03, 0.35, 4), color: '#4aa35a', pos: [0, 0.17, 0] },
    { geo: K.ico(0.13), colors: it => FC[(it.v * 4) | 0], pos: [0, 0.4, 0] },
  ], flowers, { shadow: false })

  const roofs = ['#ff7a5c', '#ffb347', '#5aa9e6', '#3fb5a0']
  scatter(5, 0.35, 1.5, 3.2, (p, h) => ({ p, keepR: 2.8 })).forEach((it, i) => {
    const g = surfaceGroup(scene, it.p, T.headingTo(it.p, T.tangentToward(it.p, S0)), K.WORLD_SCALE * 0.85)
    K.house(g, 0, 0, 0, 0, 1, roofs[i % 4])
    addCol(wp(it.p, 0), 2.7, 5)
  })

  // little sailboats on the sea
  {
    let n = 0, guard = 0
    const sail = new THREE.Shape()
    sail.moveTo(0, 0); sail.lineTo(0, 3.4); sail.lineTo(1.7, 0)
    const sailGeo = new THREE.ShapeGeometry(sail), sailMat = K.mat('#ffffff', { side: THREE.DoubleSide })
    while (n < 3 && guard++ < 4000) {
      const p = randDir()
      if (T.heightOf(p.x, p.y, p.z) > -0.55 || !free(p, 1)) continue
      const g = surfaceGroup(scene, p, rnd() * 6.28, 0.7, -T.heightOf(p.x, p.y, p.z) + 0.05)
      K.add(g, K.box(0.9, 0.5, 2.0), '#fff6e6', 0, 0.2, 0)
      K.add(g, K.box(0.95, 0.12, 2.05), '#e2574c', 0, 0.02, 0)
      K.add(g, K.cyl(0.05, 0.06, 3.8, 5), '#9a6a45', 0, 2.0, 0.1)
      const s = new THREE.Mesh(sailGeo, sailMat)
      s.position.set(0.04, 0.5, 0.1); s.rotation.y = -Math.PI / 2; s.castShadow = true
      g.add(s)
      keep(p, 6)
      n++
    }
  }

  // ---------------------------------------------------------------- sky, stars, moon, clouds
  const skyGeo = new THREE.SphereGeometry(850, 24, 14), sp = skyGeo.attributes.position, sc = []
  const horizon = new THREE.Color('#d9f0ff'), top = new THREE.Color('#3b8fe0'), tmpC = new THREE.Color()
  for (let i = 0; i < sp.count; i++) {
    const y = Math.max(0, sp.getY(i) / 850)
    tmpC.copy(horizon).lerp(top, Math.min(1, Math.pow(y, 0.55) * 1.25))
    sc.push(tmpC.r, tmpC.g, tmpC.b)
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3))
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }))
  sky.renderOrder = -10
  sky.frustumCulled = false
  scene.add(sky)
  scene.add(buildStars(70, 700, 31))

  const moon = new THREE.Group()
  K.add(moon, K.ico(1, 1), '#e9e4f5', 0, 0, 0).castShadow = false
  K.add(moon, K.ico(0.3, 0), '#cfc8e6', 0.5, 0.65, 0.6).castShadow = false
  K.add(moon, K.ico(0.2, 0), '#cfc8e6', -0.6, -0.3, 0.75).castShadow = false
  const mring = K.add(moon, K.torus(1.7, 0.05, 5, 40), '#ffd166', 0, 0, 0)
  mring.rotation.set(1.2, 0.3, 0); mring.castShadow = false
  const moonDir = S0.clone().multiplyScalar(0.5).addScaledVector(F0, 0.8).addScaledVector(new V().crossVectors(F0, S0), 0.5).normalize()
  moon.position.copy(moonDir).multiplyScalar(135)
  moon.scale.setScalar(6.5)
  scene.add(moon)

  const cloudPivots = []
  for (let gi = 0; gi < 3; gi++) {
    const items = []
    for (let i = 0; i < 5; i++) items.push({ p: randDir(), ry: rnd() * 6.28, s: 1.5 + rnd() * 1.0, alt: R + 14 + rnd() * 6 })
    const cl = buildClouds(items)
    const pivot = new THREE.Group()
    pivot.rotation.set(rnd() * 3, 0, rnd() * 3)
    pivot.add(cl.group)
    scene.add(pivot)
    cloudPivots.push({ g: cl.group, w: 0.012 + gi * 0.006 })
  }

  // ---------------------------------------------------------------- light
  const hemi = new THREE.HemisphereLight('#eaf6ff', '#bfe3a0', 0.95)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#fff1d8', 2.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(touchy ? 1024 : 2048, touchy ? 1024 : 2048)
  const shc = sun.shadow.camera
  shc.left = -34; shc.right = 34; shc.top = 34; shc.bottom = -34; shc.near = 4; shc.far = 160
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3
  scene.add(sun, sun.target)

  // ---------------------------------------------------------------- per frame (only while on the planet)
  const fr = walk.frame
  const mq = new THREE.Matrix4(), nF = new V(), sd = new V(), cp = new V(), ab = new V()
  G.addUpdater(dt => {
    if (G.player.scene !== 'planet') return
    const t = G.time
    // the sun rides with the visitor (always day where you stand); the sky's zenith follows your up
    sd.copy(fr.P).multiplyScalar(0.8).addScaledVector(fr.Rt, -0.42).addScaledVector(fr.F, -0.2).normalize()
    sun.target.position.copy(fr.W)
    sun.position.copy(fr.W).addScaledVector(sd, 70)
    hemi.position.copy(fr.P)
    nF.copy(fr.F).negate()
    sky.quaternion.setFromRotationMatrix(mq.makeBasis(fr.Rt, fr.P, nF))
    for (let i = 0; i < cloudPivots.length; i++) cloudPivots[i].g.rotation.y += dt * cloudPivots[i].w
    moon.rotation.y += dt * 0.05
    for (let i = 0; i < anim.length; i++) anim[i](t)
    for (let i = 0; i < spots.length; i++) spots[i].ring.userData.update(t)
    // hide name tags that the planet itself would hide
    cp.copy(G.camera.position)
    const lim = (R + 1.2) * (R + 1.2)
    for (let i = 0; i < tags.length; i++) {
      const tg = tags[i]
      ab.copy(tg.a).sub(cp)
      const l2 = ab.lengthSq(), u = Math.max(0, Math.min(1, -cp.dot(ab) / (l2 || 1)))
      const hidden = cp.x + ab.x * u, hy = cp.y + ab.y * u, hz = cp.z + ab.z * u
      const occ = hidden * hidden + hy * hy + hz * hz < lim
      if (occ === tg.on) { tg.on = !occ; tg.h.set({ scene: occ ? 'none' : 'planet' }) }
    }
  })

  // ---------------------------------------------------------------- scene registration and resume
  G.registerScene('planet', {
    scene,
    defaultMode: 'planet-walk',
    enter() {
      if (G.sun !== sun) { sun.castShadow = islandSun ? islandSun.castShadow : true; G.sun = sun }
    },
    exit() {
      if (islandSun) { islandSun.castShadow = sun.castShadow; G.sun = islandSun }
      G.camera.up.set(0, 1, 0)
      G.save.flag('onPlanet', 0)
    },
  })

  // a visitor who reloaded (or came back from a game page) while on the planet resumes there
  if (G.save.flag('onPlanet')) {
    queueMicrotask(() => {
      G.ui.fade(true, 0)
      G.switchScene('planet', { resume: true })
    })
  }
  G.planet = { cols: env.cols, walker: walk, spots, S0, F0, games: games.map(g => ({ id: g.def.id, p: g.p, ringP: g.ringP })), exitP: EP, rocketP, rocketLift: () => rk.lift }
}
