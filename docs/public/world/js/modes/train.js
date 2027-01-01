// Train: track, level crossings and four stations around L.RAIL, a toy steam train that runs the loop all the time,
// and the 'train' ride mode. The simulation is one scalar (arc length along the loop), so it costs nothing per frame.
import * as THREE from '../../vendor/three.module.min.js'
import { trackLayout, PLAT } from './train-layout.js'

const CRUISE = 22, ACC = 5.5, DEC = 5 // m/s, m/s^2
const DWELL = 6, DWELL_RIDER = 9, DWELL_HURRY = 2.5
const HURRY_K = 1.5, BOOST_K = 1.3, WAIT_MAX = 30 // when someone waits longer than this, the train runs faster
const SCALE = 1.1, RAIL_HALF = 0.9
const CAR_OFF = [6.6, 2.2, -2.2, -6.6] // car centres relative to the train's middle point
const ACCENTS = { village: '#e2574c', airfield: '#3fb5a0', launch: '#9b8cff', harbor: '#5aa9e6' }

export function install(G) {
  const K = G.kit, L = G.L, p = G.player
  const T = trackLayout()
  const scene = G.scenes.island
  const root = new THREE.Group()
  scene.add(root)
  G.renderer.localClippingEnabled = true // the train is clipped by the tunnel mouth walls (see tmat)
  const tmp = { x: 0, z: 0, tx: 0, tz: 0, h: 0 }

  // ================= track =================
  const nS = Math.round(T.total / 2)
  const sm = []
  for (let i = 0; i < nS; i++) {
    T.at((i * T.total) / nS, tmp)
    sm.push({ x: tmp.x, z: tmp.z, y: G.heightAt(tmp.x, tmp.z), ox: Math.cos(tmp.h), oz: -Math.sin(tmp.h) })
  }
  function sweep(profile, mat) {
    const m = profile.length, pos = new Float32Array(nS * m * 3), idx = []
    for (let i = 0; i < nS; i++) for (let j = 0; j < m; j++) {
      const s = sm[i], o = (i * m + j) * 3
      pos[o] = s.x + s.ox * profile[j][0]; pos[o + 1] = s.y + profile[j][1]; pos[o + 2] = s.z + s.oz * profile[j][0]
    }
    for (let i = 0; i < nS; i++) for (let j = 0; j < m; j++) {
      const i2 = (i + 1) % nS, j2 = (j + 1) % m, a = i * m + j, b = i * m + j2, c = i2 * m + j, d = i2 * m + j2
      idx.push(a, b, c, b, d, c)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, mat)
    mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
  const D2 = THREE.DoubleSide
  sweep([[-2.0, -0.03], [2.0, -0.03], [1.5, 0.12], [-1.5, 0.12]], K.mat('#d6c9a6', { side: D2, rough: 1 }))
  const railMat = K.mat('#8a90a0', { side: D2, metal: 0.3, rough: 0.5 })
  ;[-RAIL_HALF, RAIL_HALF].forEach(o => sweep([[o - 0.07, 0.22], [o + 0.07, 0.22], [o + 0.07, 0.34], [o - 0.07, 0.34]], railMat))
  // sleepers
  const sl = [], sq = K.rng(5), nSl = Math.round(T.total / 0.95)
  for (let i = 0; i < nSl; i++) {
    T.at((i * T.total) / nSl, tmp)
    sl.push({ x: tmp.x, y: G.heightAt(tmp.x, tmp.z) + 0.17, z: tmp.z, ry: tmp.h, v: sq() })
  }
  K.instancedProp(root, [{ geo: K.box(2.3, 0.1, 0.4), color: '#9a6a45', vary: 0.14 }], sl, { shadow: false })

  // ================= level crossings =================
  {
    const cols = ['#c99a66', '#b98a5a'], rampCol = '#a97a4a'
    let count = 0
    T.crossings.forEach(c => { count += Math.ceil(c.width / 0.7) + 2 })
    const mesh = new THREE.InstancedMesh(K.box(1, 1, 1), K.mat('#ffffff'), count)
    mesh.receiveShadow = true; mesh.castShadow = true; mesh.frustumCulled = false
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color()
    let n = 0
    const put = (x, y, z, hr, tilt, sx, sy, sz, hex) => {
      e.set(tilt, hr, 0, 'YXZ'); q.setFromEuler(e)
      mesh.setMatrixAt(n, m4.compose(v.set(x, y, z), q, sc.set(sx, sy, sz)))
      mesh.setColorAt(n, col.set(hex)); n++
    }
    T.crossings.forEach(c => {
      const base = G.heightAt(c.x, c.z), fx = Math.sin(c.hr), fz = Math.cos(c.hr), ax = Math.cos(c.hr), az = -Math.sin(c.hr)
      const Lc = 4.2 / c.sinPhi, np = Math.ceil(c.width / 0.7)
      for (let i = 0; i < np; i++) {
        const o = (i - (np - 1) / 2) * 0.7
        put(c.x + ax * o, base + 0.15, c.z + az * o, c.hr, 0, 0.66, 0.3, Lc, cols[i % 2])
      }
      for (const sg of [-1, 1]) {
        const d = Lc / 2 + 0.42
        put(c.x + fx * d * sg, base + 0.124, c.z + fz * d * sg, c.hr, 0.29 * sg, c.width, 0.12, 0.9, rampCol)
      }
      if (c.ext > 0) { // the station road: sand strip from the end of the spur up to the planks
        const d0 = Lc / 2 - 0.1, d1 = c.ext + 0.3, mid = (d0 + d1) / 2
        const strip = K.add(root, K.box(c.width, 0.1, d1 - d0), '#efd596', c.x - fx * mid, base + 0.03, c.z - fz * mid)
        strip.rotation.y = c.hr; strip.castShadow = false
      }
    })
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    root.add(mesh)
  }

  // ================= stations =================
  // The roof fades out while the walker is near, otherwise the follow camera looks at nothing but roof.
  const roofMats = []
  const roofMat = hex => { const m = K.mat(hex).clone(); m.transparent = true; roofMats.push(m); return m }
  const stations = T.stations.map((st, k) => {
    const base = G.heightAt(st.x, st.z), top = base + PLAT.h, acc = ACCENTS[st.id] || '#e2574c'
    const g = K.grp(root, st.x, base, st.z, st.h)
    K.add(g, K.box(PLAT.hw * 2, PLAT.h, PLAT.half * 2), '#f3e2b3', 0, PLAT.h / 2, 0)
    K.add(g, K.box(0.3, 0.04, PLAT.half * 2), '#ffd166', -PLAT.hw + 0.15, PLAT.h + 0.02, 0).castShadow = false
    ;[-1, 1].forEach(sz => [-1.3, 1.3].forEach(sx => {
      K.add(g, K.box(0.18, 2.55, 0.18), '#fff6e6', sx, PLAT.h + 1.275, sz * 3.8)
      G.addCollider(st.x + st.ox * sx + st.tx * sz * 3.8, st.z + st.oz * sx + st.tz * sz * 3.8, 0.22)
    }))
    const roof = K.add(g, K.box(4.0, 0.2, 9.4), roofMat(acc), 0, 3.05, 0)
    roof.rotation.z = -0.06
    K.add(g, K.box(0.1, 1.5, 6.2), '#fff6e6', 1.58, PLAT.h + 0.75, 0)
    // bench
    K.add(g, K.box(0.5, 0.1, 1.8), '#9a6a45', 0.95, PLAT.h + 0.5, -2.0)
    K.add(g, K.box(0.1, 0.55, 1.8), '#9a6a45', 1.2, PLAT.h + 0.8, -2.0)
    ;[-0.8, 0.8].forEach(dz => K.add(g, K.box(0.4, 0.45, 0.1), '#46587a', 0.95, PLAT.h + 0.23, -2.0 + dz))
    // lamp
    K.add(g, K.cyl(0.07, 0.1, 2.6, 6), '#46587a', 1.4, PLAT.h + 1.3, 5.0)
    K.add(g, K.ico(0.25), K.glow('#ffe9a8', 1), 1.4, PLAT.h + 2.7, 5.0)
    // name sign on the roof edge, readable from both sides
    const cv = document.createElement('canvas')
    cv.width = 512; cv.height = 128
    const cx = cv.getContext('2d')
    cx.fillStyle = '#fff6e6'; cx.fillRect(0, 0, 512, 128)
    cx.fillStyle = acc; cx.fillRect(0, 0, 512, 14); cx.fillRect(0, 114, 512, 14)
    cx.fillStyle = '#1d2433'; cx.textAlign = 'center'; cx.textBaseline = 'middle'
    cx.font = '800 62px system-ui, -apple-system, "Segoe UI", Arial, sans-serif'
    cx.fillText(st.name.toUpperCase(), 256, 66)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const signMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    ;[-1, 1].forEach(sd => {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), signMat)
      pl.position.set(-1.98 + (sd > 0 ? 0.04 : 0), 2.5, 0)
      pl.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2
      g.add(pl)
    })
    const tag = G.ui.label3d('st-' + st.id, { x: st.x, y: top + 4.1, z: st.z, text: st.name, sub: 'Train station', scene: 'island', max: 120 })
    const ring = G.interact.add({
      id: 'station-' + st.id, x: st.x, z: st.z, y: top + 0.03, r: 2.4,
      label: () => (boardable(k) ? 'Board the train' : null),
      hint: () => 'Next stop: ' + stations[(k + 1) % 4].name,
      onEnter: () => { G.unlock('train'); waitAt = k },
      onLeave: () => { if (waitAt === k) { waitAt = -1; hurryLatch = false; hidePill() }; tag.set({ sub: 'Train station' }) },
      onUse: () => board(k),
    })
    return { st, ring, tag, top, name: st.name }
  })

  // The island's ground does not know about platforms: lift the walker when it stands on one.
  const baseGround = G.groundAt
  G.groundAt = (x, z, fromY) => {
    const y = baseGround(x, z, fromY)
    if (fromY !== undefined && fromY > 6) return y
    for (let i = 0; i < T.stations.length; i++) {
      const st = T.stations[i], dx = x - st.x, dz = z - st.z
      if (dx > 9 || dx < -9 || dz > 9 || dz < -9) continue
      if (Math.abs(dx * st.tx + dz * st.tz) < PLAT.half && Math.abs(dx * st.ox + dz * st.oz) < PLAT.hw) return G.heightAt(x, z) + PLAT.h
    }
    return y
  }

  // ================= the train =================
  // Everything is clipped by the two tunnel-mouth wall planes: visible only on the outer side of either wall, so the
  // train vanishes into one mouth and reappears from the other. Materials are clones so the clip does not leak.
  const planes = T.mouths.length === 2 ? T.mouths.map(m => new THREE.Plane(new THREE.Vector3(m.ux, 0, m.uz), -(m.ux * m.wx + m.uz * m.wz))) : null
  const tmats = new Map()
  const tmat = (hex, o) => {
    const key = hex + JSON.stringify(o || {})
    let m = tmats.get(key)
    if (!m) {
      m = K.mat(hex, o).clone()
      if (planes) { m.clippingPlanes = planes; m.clipIntersection = true; m.clipShadows = true }
      tmats.set(key, m)
    }
    return m
  }
  const tglow = (hex, i) => tmat(hex, { em: hex, ei: i })
  const wheels = []
  const tadd = (g, geo, mat, x, y, z) => K.add(g, geo, mat, x, y, z)
  function wheel(g, x, z, big) {
    const hub = K.grp(g, x, 0.42, z), spin = K.grp(hub, 0, 0, 0)
    tadd(spin, K.cyl(0.42, 0.42, 0.2, 12), tmat('#2f3a52'), 0, 0, 0).rotation.z = Math.PI / 2
    tadd(spin, K.cyl(0.16, 0.16, 0.24, 8), tmat('#ffd166'), 0, 0, 0).rotation.z = Math.PI / 2
    tadd(spin, K.box(0.26, 0.08, 0.7), tmat('#cfd3de'), 0, 0, 0)
    wheels.push(spin)
  }
  let trainEye = null
  const trainHide = []
  function buildCar(kind, body) {
    const g = new THREE.Group()
    const c = K.grp(g, 0, 0.34, 0, 0, SCALE) // 0.34: wheel bottoms sit on the rail tops
    tadd(c, K.box(1.9, 0.3, 3.4), tmat('#46587a'), 0, 0.55, 0)
    ;[-1.05, 1.05].forEach(z => [-0.82, 0.82].forEach(x => wheel(c, x, z)))
    if (kind === 'engine') {
      tadd(c, K.cyl(0.78, 0.78, 2.2, 12), tmat(body), 0, 1.5, 0.55).rotation.x = Math.PI / 2
      ;[0.05, 1.1].forEach(z => tadd(c, K.cyl(0.8, 0.8, 0.12, 12), tmat('#ffd166'), 0, 1.5, z).rotation.x = Math.PI / 2)
      tadd(c, K.box(1.8, 1.9, 1.3), tmat(body), 0, 1.65, -1.05)
      trainHide.push(tadd(c, K.box(2.05, 0.22, 1.6), tmat('#ffd166'), 0, 2.7, -1.05)) // cab roof and front window are hidden in first person
      trainHide.push(tadd(c, K.box(1.2, 0.6, 0.08), tmat('#8fd3ff', { rough: 0.2 }), 0, 2.05, -0.38))
      ;[-1, 1].forEach(s => tadd(c, K.box(0.08, 0.6, 0.7), tmat('#8fd3ff', { rough: 0.2 }), s * 0.92, 2.05, -1.05))
      tadd(c, K.cyl(0.26, 0.2, 0.9, 8), tmat('#46587a'), 0, 2.6, 1.1)
      tadd(c, K.cyl(0.36, 0.26, 0.25, 8), tmat('#46587a'), 0, 3.1, 1.1)
      tadd(c, K.cyl(0.3, 0.3, 0.2, 10), tglow('#ffe9a8', 1), 0, 1.5, 1.68).rotation.x = Math.PI / 2
      tadd(c, K.box(1.7, 0.4, 0.5), tmat('#ffd166'), 0, 0.55, 1.85)
      // first-person eye: leaning out of the cab window, so the chimney sits off to the side; local +z = forward
      trainEye = new THREE.Object3D()
      trainEye.position.set(1.4, 2.6, -1.2)
      c.add(trainEye)
    } else {
      tadd(c, K.box(0.3, 0.2, 0.5), tmat('#2f3a52'), 0, 0.6, 1.85)
      tadd(c, K.box(0.3, 0.2, 0.5), tmat('#2f3a52'), 0, 0.6, -1.85)
      if (kind === 'cargo') {
        tadd(c, K.box(1.8, 0.7, 3), tmat(body), 0, 1.05, 0)
        ;[[-0.3, 1.7, -0.8], [0.3, 1.6, 0], [-0.2, 1.75, 0.8], [0.35, 1.9, -0.4]].forEach((q, i) => tadd(c, K.ico(0.5), tmat(['#ffd166', '#ff8a7a', '#7bd67a', '#8fd3ff'][i]), q[0], q[1], q[2]))
      } else {
        tadd(c, K.box(1.8, 1.5, 3), tmat(body), 0, 1.45, 0)
        tadd(c, K.box(1.95, 0.2, 3.2), tmat('#fff6e6'), 0, 2.3, 0)
        ;[-1, 1].forEach(s => [-0.8, 0.8].forEach(z => tadd(c, K.box(0.08, 0.7, 0.9), tmat('#fff6e6'), s * 0.92, 1.6, z)))
      }
    }
    root.add(g)
    return g
  }
  const cars = [buildCar('engine', '#e2574c'), buildCar('pass', '#5aa9e6'), buildCar('cargo', '#3fb5a0'), buildCar('pass', '#ffb347')]
  const WHEEL_R = 0.42 * SCALE

  // smoke
  const NP = 26
  const smokeMat = K.mat('#ffffff', { opacity: 0.85, em: '#ffffff', ei: 0.25 }).clone()
  smokeMat.depthWrite = false
  const smoke = new THREE.InstancedMesh(K.ico(0.5, 1), smokeMat, NP)
  smoke.castShadow = false; smoke.receiveShadow = false; smoke.frustumCulled = false
  const pu = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), age: new Float32Array(NP).fill(9), life: new Float32Array(NP).fill(1) }
  let puNext = 0, puT = 0
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), ps = new THREE.Vector3()
  for (let i = 0; i < NP; i++) smoke.setMatrixAt(i, pm.makeScale(0, 0, 0))
  root.add(smoke)

  // ================= simulation =================
  const stopS = T.stations.map(s => s.s)
  const startS = T.wrap(stopS[0] - 75)
  const S = { s: startS, v: 14, mode: 0, t: 0, next: 0 }
  const sim = { s: 0, v: 0, mode: 0, t: 0, next: 0 }
  let riding = false, skip = -1, waitAt = -1, hurryLatch = false, lock = 0, boost = false

  function dwellTime(st, rider, hurry) {
    if (rider) return skip === st.next ? 1.8 : DWELL_RIDER
    return hurry ? DWELL_HURRY : DWELL
  }
  function advance(st, dt, hurry, boosting, rider) {
    if (st.mode === 1) {
      if (hurry && st.next !== waitAt && st.t > DWELL_HURRY) st.t = DWELL_HURRY
      st.t -= dt
      if (st.t <= 0) { st.mode = 0; st.next = (st.next + 1) % 4; st.v = 0.5 }
      return
    }
    const k = hurry ? HURRY_K : 1
    if (hurry && st.next !== waitAt) { // nobody is waiting there: run through
      st.v = Math.min(CRUISE * k, st.v + ACC * k * dt)
      st.s = T.wrap(st.s + st.v * dt)
      if (T.delta(stopS[st.next], st.s) <= 0) st.next = (st.next + 1) % 4
      return
    }
    const dd = T.delta(stopS[st.next], st.s)
    let tgt = Math.min(CRUISE * k * (boosting ? BOOST_K : 1), Math.sqrt(2 * DEC * k * 0.8 * Math.max(dd - 0.1, 0)))
    if (tgt < 1 && dd > 0.4) tgt = 1
    if (tgt > st.v) st.v = Math.min(tgt, st.v + ACC * k * dt)
    else st.v = Math.max(tgt, st.v - DEC * k * 1.3 * dt)
    st.s = T.wrap(st.s + st.v * dt)
    if (T.delta(stopS[st.next], st.s) <= 0.12) {
      st.s = stopS[st.next]; st.v = 0; st.mode = 1
      st.t = dwellTime(st, rider, hurry && waitAt !== st.next)
    }
  }
  function eta(k, hurry) {
    if (S.mode === 1 && S.next === k) return 0
    sim.s = S.s; sim.v = S.v; sim.mode = S.mode; sim.t = S.t; sim.next = S.next
    for (let t = 0; t < 150; t += 0.1) {
      advance(sim, 0.1, hurry, false, false)
      if (sim.mode === 1 && sim.next === k) return t + 0.1
    }
    return 150
  }
  const boardable = k => {
    if (riding || G.time < lock || S.next !== k) return false
    if (S.mode === 1) return S.t > 0.8
    return S.v < 3.5 && T.delta(stopS[k], S.s) < 14
  }
  const DEPART_SHOW = 4 // the countdown covers the last 4 s of a stop
  let dn = 0, dnShown = 0, dnTag = -1 // seconds left before the train leaves (0: not counting down), station whose name tag shows it
  const canAlight = () => riding && S.mode === 1 && S.next !== skip && S.t > 0.3

  // ---- waiting hint ----
  let pill = null
  try {
    pill = document.createElement('div')
    pill.id = 'train-eta'
    pill.setAttribute('role', 'status')
    pill.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:96px;padding:6px 14px;background:rgba(255,255,255,.94);color:#1d2433;border-radius:999px;box-shadow:0 3px 12px rgba(29,36,51,.2);font:700 13px system-ui,-apple-system,"Segoe UI",Arial,sans-serif;pointer-events:none;white-space:nowrap;z-index:2'
    pill.hidden = true
    const ui = document.getElementById('ui')
    if (ui) ui.appendChild(pill)
  } catch (e) { pill = null }
  let pillText = '', pillKind = 0 // kind 1: departure countdown on foot (big, red, above the prompt); 2: same while riding (top)
  function showPill(t, kind) {
    kind = kind || 0
    if (!pill || (t === pillText && kind === pillKind)) return
    pillText = t; pillKind = kind
    pill.textContent = G.t(t)
    pill.hidden = !t
    if (!t) return
    const touch = document.body.classList.contains('touch'), s = pill.style
    if (kind === 2) { s.bottom = 'auto'; s.top = touch ? '124px' : '108px' } else { s.top = 'auto'; s.bottom = touch ? '176px' : '96px' }
    s.background = kind ? '#e2574c' : 'rgba(255,255,255,.94)'; s.color = kind ? '#fff' : '#1d2433'
    s.font = (kind ? '800 22px' : '700 13px') + ' system-ui,-apple-system,"Segoe UI",Arial,sans-serif'
    s.padding = kind ? '8px 22px' : '6px 14px'
  }
  const hidePill = () => showPill('')
  let etaT = 0

  // ---- riding ----
  function board(k) {
    if (!boardable(k)) return
    riding = true; skip = k
    waitAt = -1; hurryLatch = false; hidePill()
    if (S.mode === 1 && S.t > 1.8) S.t = 1.8
    G.setMode('train', { station: k })
  }
  function alight() {
    const k = S.next, st = T.stations[k]
    riding = false; lock = G.time + 2.5
    G.setMode('walk', { x: st.x, z: st.z, h: Math.atan2(st.ox, st.oz) })
  }
  let hudKey = ''
  function hud() {
    const nm = stations[S.next].name
    let key, hint
    if (canAlight()) { key = 'a' + S.next; hint = 'At ' + nm + ' · E or Q to get off · 1 2 3 view' } else if (S.mode === 1) { key = 'w' + S.next; hint = 'At ' + nm + ' · leaving soon · 1 2 3 view' } else { key = 'n' + S.next; hint = 'Riding to ' + nm + ' · drag to look around' + (document.body.classList.contains('touch') ? '' : ' · hold Shift to go faster') + ' · 1 2 3 view' }
    if (key === hudKey) return
    hudKey = key
    G.ui.setHud({ mode: 'train', hint, exit: false, boost: 'Faster', updown: false, view: true })
  }
  const alightRing = G.interact.add({
    id: 'train-alight', x: 0, z: 0, r: 80, ring: false, modes: ['train'],
    label: () => (canAlight() ? 'Get off at ' + stations[S.next].name : null),
    hint: () => (dn > 0 ? 'Departing in ' + dn : 'The train waits a few seconds'), onUse: alight,
  })

  // camera: beside the train, inside the loop, a little behind; kept out of the tunnel hill
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3()
  let snapCam = true
  const H = T.hill
  // while the train is inside the hill the camera waits at the exit mouth, so the train is seen coming out
  const mArc = T.mouths.map(m => T.arcOfPoint(m.x, m.z))
  const mIn = T.mouths.length === 2 ? (T.delta(mArc[1], mArc[0]) > 0 ? 0 : 1) : -1
  let wasTun = false, camSide = 1 // +1: inside the loop, -1: outside
  // Rider's view control: G.input.look orbits the camera around the train (the rig accumulates it into G.camRig.orbit),
  // the wheel zooms, and after IDLE_BACK seconds without input the view eases back to the automatic one.
  const IDLE_BACK = 3
  let zoom = 1, wheelT = 99, toldLook = false
  addEventListener('wheel', e => {
    if (!riding || (G.ui && G.ui.modalOpen)) return
    zoom = Math.min(2.2, Math.max(0.5, zoom * (e.deltaY > 0 ? 1.08 : 0.93))); wheelT = 0
  }, { passive: true })
  const wrapPi = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
  const blockedAt = (x, z) => {
    const cs = G.colliders
    for (let i = 0; i < cs.length; i++) { const c = cs[i], m = c.r + 3; if (Math.abs(x - c.x) < m && Math.abs(z - c.z) < m && Math.hypot(x - c.x, z - c.z) < m) return true }
    return false
  }
  const camera = {
    kind: 'custom',
    update(cam, dt) {
      T.at(S.s, tmp)
      const gy = G.heightAt(tmp.x, tmp.z)
      let wx, wy, wz, lx, ly, lz
      const xm = mIn < 0 ? null : T.mouths[1 - mIn]
      const ph = mIn < 0 ? -99 : T.delta(S.s, mArc[mIn]), pe = mIn < 0 ? 99 : T.delta(S.s, mArc[1 - mIn])
      const inTun = !!xm && ph > -5 && pe < 9
      if (inTun && !wasTun) snapCam = true // hard cut: a smooth swing would pass through the hill
      wasTun = inTun
      const orb = G.camRig.orbit
      wheelT += dt
      orb.pitch = Math.max(-0.6, Math.min(1, orb.pitch))
      if (orb.idle > IDLE_BACK && !G.input.look.active) { // ease back to the automatic view
        const e = 1 - Math.exp(-2.4 * dt)
        orb.yaw = wrapPi(orb.yaw); orb.yaw -= orb.yaw * e; orb.pitch -= orb.pitch * e
        if (Math.abs(orb.yaw) < 0.002) orb.yaw = 0
        if (Math.abs(orb.pitch) < 0.002) orb.pitch = 0
        if (wheelT > IDLE_BACK) { zoom += (1 - zoom) * e; if (Math.abs(zoom - 1) < 0.003) zoom = 1 }
      }
      const manual = Math.abs(orb.yaw) > 0.03 || Math.abs(orb.pitch) > 0.03 || Math.abs(zoom - 1) > 0.03
      if (inTun) {
        wx = xm.x + xm.ux * 15 - xm.uz * 7; wz = xm.z + xm.uz * 15 + xm.ux * 7; wy = G.heightAt(xm.x, xm.z) + 3.4
        lx = xm.x + xm.ux * 1; lz = xm.z + xm.uz * 1; ly = G.heightAt(xm.x, xm.z) + 2.2
      } else {
        const ox = Math.cos(tmp.h), oz = -Math.sin(tmp.h)
        wx = tmp.x - tmp.tx * 4 - ox * 10.5 * camSide; wz = tmp.z - tmp.tz * 4 - oz * 10.5 * camSide; wy = gy + 4.6
        if (!manual && blockedAt(wx, wz)) { // a building or tree stands where the camera wants to be: try the other side of the track
          const ax = tmp.x - tmp.tx * 4 + ox * 10.5 * camSide, az = tmp.z - tmp.tz * 4 + oz * 10.5 * camSide
          if (!blockedAt(ax, az)) { camSide = -camSide; wx = ax; wz = az; snapCam = true }
        }
        lx = tmp.x + tmp.tx * 2; lz = tmp.z + tmp.tz * 2; ly = gy + 1.9
        if (manual) { // orbit the automatic camera position around the look point; the tunnel cut above never gets here
          const rx = wx - lx, rz = wz - lz, ry = wy - ly, dh = Math.hypot(rx, rz), d = Math.hypot(dh, ry) * zoom
          const az = Math.atan2(rx, rz) + orb.yaw, el = Math.max(0.05, Math.min(1.3, Math.atan2(ry, dh) + orb.pitch)), ce = Math.cos(el)
          wx = lx + Math.sin(az) * ce * d; wz = lz + Math.cos(az) * ce * d; wy = ly + Math.sin(el) * d
          const g = Math.max(G.heightAt(wx, wz), 0) + 1.2
          if (wy < g) wy = g
        }
      }
      const k = snapCam ? 1 : 1 - Math.exp(-(orb.idle < 0.4 ? 14 : 4.5) * dt)
      snapCam = false
      camPos.x += (wx - camPos.x) * k; camPos.y += (wy - camPos.y) * k; camPos.z += (wz - camPos.z) * k
      camLook.x += (lx - camLook.x) * k; camLook.y += (ly - camLook.y) * k; camLook.z += (lz - camLook.z) * k
      const dx = camPos.x - H.x, dz = camPos.z - H.z
      const r = Math.hypot(dx, dz), lim = H.r + 2.5
      if (r < lim) { const f = lim / (r || 1); camPos.x = H.x + (r ? dx : 1) * f; camPos.z = H.z + (r ? dz : 0) * f }
      cam.position.copy(camPos)
      cam.lookAt(camLook)
    },
  }
  // Views 1 and 2 cannot show the inside of the hill (the train is clipped away there): while the cab is near or inside it,
  // the automatic camera above (the exit mouth) takes over.
  const eyeInTunnel = () => {
    if (mIn < 0) return false
    const s = S.s + CAR_OFF[0] - 1
    return T.delta(s, mArc[mIn]) > -9 && T.delta(s, mArc[1 - mIn]) < 12
  }
  const ctrl = {
    camera,
    eye: { obj: trainEye, hide: trainHide, top: { dist: 48, ahead: 0, k: 9 }, fallback: eyeInTunnel },
    onView() { snapCam = true },
    enter() {
      riding = true
      snapCam = true; camSide = 1
      G.camRig.resetOrbit(); G.camRig.orbit.idle = 99; zoom = 1; wheelT = 99
      if (!toldLook && document.body.classList.contains('touch')) { toldLook = true; G.ui.toast('Drag to look around') }
      T.at(S.s, tmp)
      camPos.set(tmp.x - tmp.tx * 4 - Math.cos(tmp.h) * 10.5, G.heightAt(tmp.x, tmp.z) + 4.6, tmp.z - tmp.tz * 4 + Math.sin(tmp.h) * 10.5)
      camLook.set(tmp.x, G.heightAt(tmp.x, tmp.z) + 1.9, tmp.z)
      hudKey = ''
      hud()
    },
    exit() { riding = false; skip = -1; G.camRig.resetOrbit(); trainHide.forEach(m => { m.visible = true }) },
    update() {
      if (G.input.exit) { if (canAlight()) alight(); else G.ui.toast('Get off at the next stop') }
    },
  }
  G.modes.register('train', ctrl)

  // ================= per frame =================
  const hillD = (x, z) => Math.hypot(x - H.x, z - H.z)
  G.addUpdater(dt => {
    const inIsland = G.player.scene === 'island'
    boost = riding && G.input.boost
    const hurry = hurryLatch && waitAt >= 0 && !riding
    advance(S, dt, hurry, boost, riding)
    dn = S.mode === 1 && S.t <= DEPART_SHOW ? Math.max(1, Math.ceil(S.t)) : 0
    if (dn !== dnShown || (dn && S.next !== dnTag) || (!dn && dnTag >= 0)) { // the station name tag carries the countdown for everyone
      if (dnTag >= 0 && (!dn || dnTag !== S.next)) stations[dnTag].tag.set({ sub: 'Train station' })
      if (dn) stations[S.next].tag.set({ sub: 'Departing in ' + dn })
      dnTag = dn ? S.next : -1; dnShown = dn
    }
    if (hurryLatch && waitAt < 0) hurryLatch = false

    // waiting hint and the "call" behaviour
    if (waitAt >= 0 && !riding && inIsland && G.player.mode === 'walk') {
      etaT -= dt
      if (etaT <= 0) {
        etaT = 0.25
        if (!hurryLatch && eta(waitAt, false) > WAIT_MAX) hurryLatch = true
        const e = eta(waitAt, hurryLatch)
        if (e > 0) {
          showPill('Train arrives in ' + Math.ceil(e) + ' s')
          stations[waitAt].tag.set({ sub: 'Train arrives in ' + Math.ceil(e) + ' s' })
        } else if (!dn) { showPill(''); stations[waitAt].tag.set({ sub: 'Train is here' }) }
      }
    } else if (pillText && !riding) hidePill()
    // departure countdown: a big pill for riders (top) and for the walker waiting on this platform
    if (dn && riding) showPill('Departing in ' + dn, 2)
    else if (dn && waitAt === S.next && !riding && inIsland && G.player.mode === 'walk') showPill('Departing in ' + dn, 1)
    else if (pillKind) hidePill()

    if (!inIsland) return
    let near = 99
    if (riding && S.mode === 1) near = 0 // stopped at a station: see through its roof
    if (G.player.mode === 'walk') for (let i = 0; i < T.stations.length; i++) near = Math.min(near, Math.hypot(G.player.x - T.stations[i].x, G.player.z - T.stations[i].z))
    const ro = near < 8 ? 0.22 : near > 13 ? 1 : 0.22 + ((near - 8) / 5) * 0.78
    for (let i = 0; i < roofMats.length; i++) roofMats[i].opacity += (ro - roofMats[i].opacity) * (1 - Math.exp(-8 * dt))
    // cars
    const d = S.v * dt
    for (let i = 0; i < 4; i++) {
      T.at(S.s + CAR_OFF[i], tmp)
      cars[i].position.set(tmp.x, G.heightAt(tmp.x, tmp.z), tmp.z)
      cars[i].rotation.y = tmp.h
    }
    for (let i = 0; i < wheels.length; i++) wheels[i].rotation.x += d / WHEEL_R
    // smoke from the chimney (not inside the hill)
    T.at(S.s + CAR_OFF[0], tmp)
    const cxp = tmp.x + tmp.tx * 1.25, czp = tmp.z + tmp.tz * 1.25, cyp = G.heightAt(tmp.x, tmp.z) + 4.0
    puT -= dt
    if (puT <= 0 && hillD(tmp.x, tmp.z) > H.r + 14) {
      puT = S.mode === 1 ? 0.4 : 0.13
      const i = puNext; puNext = (puNext + 1) % NP
      pu.x[i] = cxp; pu.y[i] = cyp; pu.z[i] = czp
      pu.vx[i] = tmp.tx * S.v * 0.45 + (Math.random() - 0.5) * 0.5; pu.vz[i] = tmp.tz * S.v * 0.45 + (Math.random() - 0.5) * 0.5; pu.vy[i] = 2.2 + Math.random() * 0.6
      pu.age[i] = 0; pu.life[i] = 2.1
    }
    for (let i = 0; i < NP; i++) {
      if (pu.age[i] >= pu.life[i]) continue
      pu.age[i] += dt
      const u = pu.age[i] / pu.life[i]
      pu.x[i] += pu.vx[i] * dt; pu.y[i] += pu.vy[i] * dt; pu.z[i] += pu.vz[i] * dt
      pu.vx[i] *= 1 - 0.8 * dt; pu.vz[i] *= 1 - 0.8 * dt; pu.vy[i] *= 1 - 0.45 * dt
      const sz = u >= 1 ? 0 : (0.35 + 1.05 * u) * (u > 0.7 ? (1 - u) / 0.3 : 1)
      smoke.setMatrixAt(i, pm.compose(pv.set(pu.x[i], pu.y[i], pu.z[i]), pq, ps.set(sz, sz, sz)))
    }
    smoke.instanceMatrix.needsUpdate = true

    if (riding) {
      T.at(S.s, tmp)
      p.x = tmp.x; p.z = tmp.z; p.y = G.heightAt(tmp.x, tmp.z) + 1; p.h = tmp.h
      alightRing.def.x = p.x; alightRing.def.z = p.z
      hud()
    }
  })

  G.train = { S, T, eta, board, alight }
}
