// Waypoint crystals, unlock-on-touch, and the Map overlay with teleport.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'
import * as K from '../engine/kit.js'

const BX0 = -265, BX1 = 312, BZ0 = -226, BZ1 = 150
const MAP_S = 2 // canvas pixels per metre

export function install(G) {
  const scene = G.scenes.island
  const crystals = {}
  const locked = K.mat('#8f86b8', { em: '#6a5fa0', ei: 0.15 }), live = K.mat('#9b8cff', { em: '#9b8cff', ei: 0.95 })
  const octa = new THREE.OctahedronGeometry(0.75)

  L.WAYPOINTS.filter(w => w.open).forEach(w => G.save.setWaypoint(w.id))
  const has = id => G.save.waypoint(id)

  L.WAYPOINTS.filter(w => w.x !== undefined).forEach(w => {
    const y = w.y !== undefined ? w.y : G.heightAt(w.x, w.z)
    const g = K.grp(scene, w.x, y, w.z)
    K.add(g, K.cyl(0.9, 1.1, 0.7, 6), '#cfd3de', 0, 0.35, 0)
    K.add(g, K.cyl(0.6, 0.6, 0.12, 6), '#46587a', 0, 0.76, 0)
    const crystal = K.add(g, octa, has(w.id) ? live : locked, 0, 2.2, 0)
    crystal.scale.y = 1.5
    const halo = K.add(g, K.torus(1.1, 0.04, 5, 28), K.glow('#c9bfff', 0.8), 0, 2.2, 0)
    halo.rotation.x = Math.PI / 2
    halo.castShadow = false
    G.addCollider(w.x, w.z, 0.9)
    const tag = G.ui.label3d('wp-' + w.id, { x: w.x, y: y + 4.3, z: w.z, text: w.name, sub: has(w.id) ? 'Waypoint' : 'Touch to unlock', scene: 'island', max: 34, cls: 'wp' })
    G.interact.add({ id: 'wp-' + w.id, x: w.x, z: w.z, y: w.y, r: 2.6, ring: false, onEnter() { unlock(w.id) } })
    crystals[w.id] = { crystal, halo, tag, w }
  })

  function refreshCrystals() {
    for (const id in crystals) {
      const c = crystals[id], on = has(id)
      c.crystal.material = on ? live : locked
      c.halo.visible = on
      c.tag.set({ sub: on ? 'Waypoint' : 'Touch to unlock' })
    }
  }
  refreshCrystals()
  G.on('import', refreshCrystals)

  function unlock(id) {
    const w = L.WAYPOINTS.find(q => q.id === id)
    if (!w || !G.save.setWaypoint(id)) return false
    G.ui.toast('Waypoint ' + w.n + ' found: ' + w.name, 'unlock')
    refreshCrystals()
    G.emit('waypoint', id)
    return true
  }

  // Standing spot near a crystal: dry, clear of colliders, on the isle's platform for sky waypoints.
  function arrival(w) {
    const base = Math.atan2(-w.x, -w.z)
    for (let r = 3.4; r < 9; r += 1.4) for (let k = 0; k < 12; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5
      const x = w.x + Math.sin(a) * r, z = w.z + Math.cos(a) * r
      const pf = w.y !== undefined ? G.world.platformFor(w.y) : null
      const ok = pf ? Math.hypot(x - pf.x, z - pf.z) < pf.r - 2 : G.heightAt(x, z) > 0.6
      if (ok && G.colliders.every(c => Math.hypot(x - c.x, z - c.z) > c.r + 0.8)) return { x, z, h: a }
    }
    return { x: w.x + 3, z: w.z, h: 0 }
  }

  function teleport(id) {
    const w = L.WAYPOINTS.find(q => q.id === id)
    if (!w) return false
    if (!has(id)) { G.ui.toast('Not found yet. Touch its crystal in the world first.'); return false }
    if (G.player.mode !== 'walk' && G.player.mode !== 'planet-walk') { G.ui.toast('Leave your vehicle first'); return false }
    G.ui.closeMap()
    if (w.scene && w.scene !== 'island') { G.switchScene(w.scene); return true }
    const a = arrival(w)
    if (G.player.scene !== 'island') G.switchScene('island', { x: a.x, z: a.z, h: a.h, y: w.y })
    else G.setMode('walk', { x: a.x, z: a.z, h: a.h, y: w.y })
    return true
  }

  G.waypoints = { has, unlock, teleport, list: L.WAYPOINTS }
  G.on('scene', e => { if (e.id === 'planet') unlock('planet') })

  // ---- Map overlay ----
  const panel = G.ui.createPanel('map', 'Map')
  const cw = Math.round((BX1 - BX0) * MAP_S), ch = Math.round((BZ1 - BZ0) * MAP_S)
  const canvas = document.createElement('canvas')
  canvas.width = cw; canvas.height = ch
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', G.t('Top-down map of the island with its roads, rail, docks and sky isles'))
  const stage = document.createElement('div')
  stage.className = 'map-stage'
  stage.append(canvas)
  const note = document.createElement('p')
  note.className = 'map-note'
  panel.body.append(stage, note)
  const buttons = {}
  L.WAYPOINTS.forEach(w => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'wpb'
    b.innerHTML = '<span class="n"></span><span class="nm"></span>'
    b.querySelector('.n').textContent = w.n
    b.querySelector('.nm').textContent = G.t(w.name)
    if (w.x !== undefined) { b.style.left = ((w.x - BX0) / (BX1 - BX0)) * 100 + '%'; b.style.top = ((w.z - BZ0) / (BZ1 - BZ0)) * 100 + '%' } else b.classList.add('corner')
    b.addEventListener('click', () => teleport(w.id))
    stage.append(b)
    buttons[w.id] = b
  })

  const px = x => (x - BX0) * MAP_S, pz = z => (z - BZ0) * MAP_S

  // ---- Personal map marker: click/tap the map to drop it; beacon + pin + edge arrow in the world ----
  const mk = createMarker(G, scene)
  const actions = document.createElement('div')
  actions.className = 'map-actions'
  const clearBtn = document.createElement('button')
  clearBtn.type = 'button'
  clearBtn.className = 'map-clear'
  clearBtn.textContent = G.t('Clear marker')
  clearBtn.addEventListener('click', () => { mk.clear(); draw() })
  actions.append(clearBtn)
  note.after(actions)
  const note2 = document.createElement('p')
  note2.className = 'map-note'
  note2.textContent = G.t('Click or tap the map to place a marker. Keyboard: focus the map, move the cross with the arrow keys (Shift = bigger steps), press Enter to place.')
  actions.after(note2)
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', G.t('Top-down map of the island with its roads, rail, docks and sky isles') + '. ' + G.t('Press Enter to place a marker at the cross.'))
  const cur = { x: (BX0 + BX1) / 2, z: (BZ0 + BZ1) / 2 }
  const clampX = x => Math.max(BX0, Math.min(BX1, x)), clampZ = z => Math.max(BZ0, Math.min(BZ1, z))
  stage.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('.wpb')) return
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    const x = clampX(BX0 + ((e.clientX - r.left) / r.width) * (BX1 - BX0)), z = clampZ(BZ0 + ((e.clientY - r.top) / r.height) * (BZ1 - BZ0))
    cur.x = x; cur.z = z
    mk.set(x, z); draw()
  })
  canvas.addEventListener('focus', () => { if (G.player.scene === 'island') { cur.x = clampX(G.player.x); cur.z = clampZ(G.player.z) } draw() })
  canvas.addEventListener('blur', () => draw())
  canvas.addEventListener('keydown', e => {
    const st = e.shiftKey ? 40 : 10
    if (e.key === 'ArrowLeft') cur.x = clampX(cur.x - st)
    else if (e.key === 'ArrowRight') cur.x = clampX(cur.x + st)
    else if (e.key === 'ArrowUp') cur.z = clampZ(cur.z - st)
    else if (e.key === 'ArrowDown') cur.z = clampZ(cur.z + st)
    else if (e.key === 'Enter' || e.key === ' ') mk.set(cur.x, cur.z)
    else return
    e.preventDefault(); e.stopPropagation()
    draw()
  })
  function ell(ctx, e, grow) { ctx.beginPath(); ctx.ellipse(px(e.x), pz(e.z), (e.rx + grow) * MAP_S, (e.rz + grow) * MAP_S, 0, 0, Math.PI * 2) }
  function draw() {
    const c = canvas.getContext('2d')
    c.fillStyle = '#bfe6fb'; c.fillRect(0, 0, cw, ch)
    c.fillStyle = '#d6f0fd'; L.LAND.forEach(e => { ell(c, e, 12); c.fill() })
    c.fillStyle = '#f2dc9c'; L.LAND.forEach(e => { ell(c, e, 2); c.fill() })
    c.fillStyle = '#9bdc7f'; L.LAND.forEach(e => { ell(c, e, -5); c.fill() })
    c.fillStyle = '#59c9ec'; ell(c, { x: L.LAKE.x, z: L.LAKE.z, rx: L.LAKE.rx, rz: L.LAKE.rz }, 2); c.fill()
    const H = L.TUNNEL_HILL
    c.fillStyle = '#7fb866'; c.beginPath(); c.arc(px(H.x), pz(H.z), H.r * MAP_S, 0, 6.3); c.fill()
    const W = L.PINE_WOODS
    c.fillStyle = 'rgba(63,160,110,0.55)'; c.beginPath(); c.arc(px(W.x), pz(W.z), W.r * MAP_S, 0, 6.3); c.fill()
    c.fillStyle = '#f6e7c0'; c.beginPath(); c.arc(px(L.PLAZA.x), pz(L.PLAZA.z), L.PLAZA.r * MAP_S, 0, 6.3); c.fill()
    // roads
    const road = (width, style, path) => { c.strokeStyle = style; c.lineWidth = width * MAP_S; c.lineCap = 'round'; c.lineJoin = 'round'; path() ; c.stroke() }
    const paths = []
    paths.push(() => { ell(c, L.RING_ROAD, 0) })
    L.ROAD_SPURS.forEach(s => paths.push(() => { c.beginPath(); s.pts.forEach((q, i) => (i ? c.lineTo(px(q[0]), pz(q[1])) : c.moveTo(px(q[0]), pz(q[1])))) }))
    const widths = [L.RING_ROAD.width, ...L.ROAD_SPURS.map(s => s.width)]
    paths.forEach((p, i) => road(widths[i] + 1.6, '#d9b866', p))
    paths.forEach((p, i) => road(widths[i], '#fff1c9', p))
    // rail
    c.setLineDash([7, 6]); c.strokeStyle = '#59627a'; c.lineWidth = 2.5; ell(c, L.RAIL, 0); c.stroke(); c.setLineDash([])
    c.fillStyle = '#59627a'; L.STATIONS.forEach(s => { c.fillRect(px(L.RAIL.x + L.RAIL.rx * Math.cos(s.a)) - 5, pz(L.RAIL.z + L.RAIL.rz * Math.sin(s.a)) - 5, 10, 10) })
    // docks, airstrip, pad, garage
    c.strokeStyle = '#a97a4a'; c.lineWidth = 4; L.DOCKS.forEach(d => { c.beginPath(); c.moveTo(px(d.x), pz(d.z)); c.lineTo(px(d.x + Math.sin(d.h) * d.len), pz(d.z + Math.cos(d.h) * d.len)); c.stroke() })
    const A = L.AIRSTRIP
    c.save(); c.translate(px(A.x), pz(A.z)); c.rotate(-A.h); c.fillStyle = '#59627a'; c.fillRect(-A.width / 2 * MAP_S, -A.len / 2 * MAP_S, A.width * MAP_S, A.len * MAP_S); c.restore()
    c.fillStyle = '#9aa0b0'; c.beginPath(); c.arc(px(L.LAUNCH_PAD.x), pz(L.LAUNCH_PAD.z), L.LAUNCH_PAD.r * MAP_S, 0, 6.3); c.fill()
    c.fillStyle = '#e2574c'; c.fillRect(px(L.GARAGE.x) - 6, pz(L.GARAGE.z) - 6, 12, 12)
    // sky isles (dashed: reached by plane)
    c.font = '700 13px system-ui, sans-serif'; c.textAlign = 'center'
    L.SKY_ISLES.forEach(s => {
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(px(s.x), pz(s.z), s.r * MAP_S, 0, 6.3); c.fill()
      c.setLineDash([8, 6]); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.stroke(); c.setLineDash([])
      c.fillStyle = '#3b4a68'; c.fillText(G.t(s.name + ' (' + s.y + ' m)'), px(s.x), pz(s.z) + s.r * MAP_S + 16)
    })
    // places
    c.font = '700 13px system-ui, sans-serif'
    const places = [['Garage', L.GARAGE.x - 4, L.GARAGE.z + 22], ['Airstrip', L.AIRSTRIP.x, L.AIRSTRIP.z + L.AIRSTRIP.len / 2 + 14], ['Launch Pad', L.LAUNCH_PAD.x, L.LAUNCH_PAD.z - 14], ['Harbor', 150, 22], ['Lake', L.LAKE.x, L.LAKE.z + 4]]
    places.forEach(q => { c.fillStyle = '#3b4a68'; c.fillText(G.t(q[0]), px(q[1]), pz(q[2])) })
    L.ENTRANCES.forEach(e => {
      const done = G.save.visited(e.id)
      c.fillStyle = done ? '#2a9d5c' : '#ffffff'; c.strokeStyle = '#1d2433'; c.lineWidth = 2
      c.beginPath(); c.arc(px(e.x), pz(e.z), 6, 0, 6.3); c.fill(); c.stroke()
      c.fillStyle = '#1d2433'; c.fillText(G.t(e.name), px(e.x), pz(e.z) - 11)
    })
    // marker + keyboard cross
    const m = mk.get()
    if (m) {
      c.save(); c.translate(px(m.x), pz(m.z))
      c.fillStyle = '#ff7a3d'; c.strokeStyle = '#fff'; c.lineWidth = 3
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-8, -15); c.arc(0, -20, 9, Math.PI * 0.82, Math.PI * 0.18, false); c.closePath(); c.fill(); c.stroke()
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -20, 3.2, 0, 6.3); c.fill(); c.restore()
    }
    if (document.activeElement === canvas) {
      c.strokeStyle = '#1d2433'; c.lineWidth = 2.5; c.beginPath()
      c.moveTo(px(cur.x) - 12, pz(cur.z)); c.lineTo(px(cur.x) + 12, pz(cur.z)); c.moveTo(px(cur.x), pz(cur.z) - 12); c.lineTo(px(cur.x), pz(cur.z) + 12); c.stroke()
    }
    // player
    const P = G.player
    if (P.scene === 'island') {
      c.save(); c.translate(px(P.x), pz(P.z)); c.rotate(Math.PI - P.h)
      c.fillStyle = '#d2463f'; c.strokeStyle = '#fff'; c.lineWidth = 2.5
      c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 8); c.lineTo(0, 4); c.lineTo(-8, 8); c.closePath(); c.fill(); c.stroke(); c.restore()
    }
  }
  mk.onChange = () => { clearBtn.disabled = !mk.get() }
  panel.onOpen = () => {
    draw()
    clearBtn.disabled = !mk.get()
    let n = 0
    L.WAYPOINTS.forEach(w => { const on = has(w.id); if (on) n++; buttons[w.id].classList.toggle('locked', !on); buttons[w.id].setAttribute('aria-label', G.t('Waypoint ' + w.n + ', ' + w.name + (on ? '' : ', locked'))) })
    note.textContent = G.t(n + ' of ' + L.WAYPOINTS.length + ' waypoints found. Touch a purple crystal in the world to unlock it, then pick it here to teleport. You can only teleport on foot. The red arrow is you.')
  }
  G.ui.openMap = () => panel.open()
}

// ---- marker implementation (world side) ----
const REACH = 6
function createMarker(G, scene) {
  const THREE_ = THREE
  if (!document.getElementById('marker-css')) {
    const st = document.createElement('style')
    st.id = 'marker-css'
    st.textContent = '.mk-arrow{position:absolute;left:0;top:0;display:none;flex-direction:column;align-items:center;gap:2px;will-change:transform;pointer-events:none}' +
      '.mk-arrow i{display:block;width:26px;height:26px;background:#ff7a3d;clip-path:polygon(100% 50%,10% 6%,30% 50%,10% 94%);filter:drop-shadow(0 0 0 #fff)}' +
      '.mk-arrow span{font:800 11px var(--font,system-ui);color:#1d2433;background:rgba(255,255,255,.94);border-radius:8px;padding:1px 6px;white-space:nowrap}' +
      '.tag.mk b{color:#e0561c}.map-actions{margin:10px 0 0;display:flex;gap:8px}.map-clear{font:700 14px var(--font,system-ui);padding:8px 14px;border-radius:999px;border:2px solid #ff7a3d;background:#fff;color:#c4430f;cursor:pointer}.map-clear:disabled{opacity:.45;cursor:default}' +
      '#panel-map canvas:focus-visible{outline:3px solid #7b61e8;outline-offset:-3px}'
    document.head.append(st)
  }
  // beacon: two soft open cylinders with a vertical alpha gradient (fog off so it shows from far away)
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 64
  const g2 = gc.getContext('2d'), gr = g2.createLinearGradient(0, 64, 0, 0)
  gr.addColorStop(0, 'rgba(255,170,90,0.95)'); gr.addColorStop(0.6, 'rgba(255,190,120,0.35)'); gr.addColorStop(1, 'rgba(255,220,170,0)')
  g2.fillStyle = gr; g2.fillRect(0, 0, 4, 64)
  const tex = new THREE_.CanvasTexture(gc)
  const bm = o => new THREE_.MeshBasicMaterial({ map: tex, transparent: true, opacity: o, depthWrite: false, fog: false, side: THREE_.DoubleSide, blending: THREE_.AdditiveBlending, toneMapped: false })
  const root = new THREE_.Group()
  root.visible = false
  scene.add(root)
  const H = 320
  const wide = new THREE_.Mesh(new THREE_.CylinderGeometry(3.2, 3.2, H, 20, 1, true), bm(0.45)); wide.position.y = H / 2
  const core = new THREE_.Mesh(new THREE_.CylinderGeometry(0.7, 0.7, H, 12, 1, true), bm(0.9)); core.position.y = H / 2
  wide.renderOrder = core.renderOrder = 5
  const pin = new THREE_.Group()
  const pinMat = K.mat('#ff7a3d', { em: '#ff7a3d', ei: 0.7 })
  const cone = new THREE_.Mesh(new THREE_.ConeGeometry(0.75, 1.8, 14), pinMat); cone.rotation.x = Math.PI; cone.position.y = 0.9
  const ball = new THREE_.Mesh(new THREE_.SphereGeometry(0.85, 16, 12), pinMat); ball.position.y = 2.4
  pin.add(cone, ball); pin.position.y = 3
  root.add(wide, core, pin)
  const tag = G.ui.label3d('marker', { x: 0, y: 0, z: 0, text: 'Marker · 0 m', sub: '', scene: 'none', max: 1e6, cls: 'mk' })
  const arrow = document.createElement('div'); arrow.className = 'mk-arrow'
  const ai = document.createElement('i'), at = document.createElement('span')
  arrow.append(ai, at)
  ;(document.getElementById('labels') || document.body).append(arrow)

  let m = null, shownDist = -1, arrowOn = false, gy = 0
  const v = new THREE_.Vector3()
  const api = {
    onChange: null,
    get: () => m,
    set(x, z) {
      m = { x: +x.toFixed(1), z: +z.toFixed(1) }
      gy = Math.max(G.heightAt(m.x, m.z), 0)
      root.position.set(m.x, gy, m.z); root.visible = true
      tag.set({ x: m.x, y: gy + 5.6, z: m.z, scene: 'island' })
      shownDist = -1
      try { G.save.marker(m) } catch (e) { /* save unavailable */ }
      if (api.onChange) api.onChange()
      return m
    },
    clear() {
      m = null; root.visible = false; arrow.style.display = 'none'; arrowOn = false
      tag.set({ scene: 'none' })
      try { G.save.marker(null) } catch (e) { /* ignore */ }
      if (api.onChange) api.onChange()
    },
  }
  G.marker = { get: () => (m ? { x: m.x, z: m.z } : null), set: (x, z) => { api.set(x, z) }, clear: () => api.clear() }

  G.addUpdater(() => {
    if (!m) return
    const P = G.player
    if (P.scene !== 'island') { if (arrowOn) { arrow.style.display = 'none'; arrowOn = false } return }
    pin.position.y = 3 + Math.sin(G.time * 2) * 0.35; pin.rotation.y = G.time * 1.2
    const dx = m.x - P.x, dz = m.z - P.z, d = Math.hypot(dx, dz)
    if (d <= REACH && (P.y === undefined || P.y - gy < 30)) {
      api.clear(); G.ui.toast('Marker reached', 'unlock'); return
    }
    const rd = Math.round(d)
    if (rd !== shownDist) {
      shownDist = rd
      tag.set({ text: 'Marker · ' + rd + ' m' })
      at.textContent = rd + ' m'
    }
    // edge arrow when the pin is off-screen
    const cam = G.camera
    v.set(m.x, gy + 6, m.z).project(cam)
    let nx = v.x, ny = v.y
    const behind = v.z > 1
    if (behind) { nx = -nx; ny = -ny }
    const on = !behind && Math.abs(nx) < 0.94 && Math.abs(ny) < 0.9 && !G.ui.modalOpen
    if (on || G.ui.modalOpen) { if (arrowOn) { arrow.style.display = 'none'; arrowOn = false } return }
    if (!arrowOn) { arrow.style.display = 'flex'; arrowOn = true }
    if (Math.abs(nx) < 1e-3 && Math.abs(ny) < 1e-3) ny = -1
    const W = innerWidth / 2, Hh = innerHeight / 2, mx = 34, my = 60
    const sx = nx * W, sy = -ny * Hh // screen px offsets from centre (y down)
    const k = Math.min((W - mx) / (Math.abs(sx) || 1e-6), (Hh - my) / (Math.abs(sy) || 1e-6))
    const ex = sx * k + W, ey = sy * k + Hh
    ai.style.transform = 'rotate(' + Math.atan2(sy, sx).toFixed(3) + 'rad)'
    arrow.style.transform = 'translate3d(' + ex.toFixed(1) + 'px,' + ey.toFixed(1) + 'px,0) translate(-50%,-50%)'
  })

  // restore from the save
  try { const s = G.save.marker(); if (s && isFinite(s.x) && isFinite(s.z)) api.set(s.x, s.z) } catch (e) { /* ignore */ }
  return api
}
