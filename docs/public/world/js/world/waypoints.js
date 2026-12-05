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
    // player
    const P = G.player
    if (P.scene === 'island') {
      c.save(); c.translate(px(P.x), pz(P.z)); c.rotate(Math.PI - P.h)
      c.fillStyle = '#d2463f'; c.strokeStyle = '#fff'; c.lineWidth = 2.5
      c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 8); c.lineTo(0, 4); c.lineTo(-8, 8); c.closePath(); c.fill(); c.stroke(); c.restore()
    }
  }
  panel.onOpen = () => {
    draw()
    let n = 0
    L.WAYPOINTS.forEach(w => { const on = has(w.id); if (on) n++; buttons[w.id].classList.toggle('locked', !on); buttons[w.id].setAttribute('aria-label', G.t('Waypoint ' + w.n + ', ' + w.name + (on ? '' : ', locked'))) })
    note.textContent = G.t(n + ' of ' + L.WAYPOINTS.length + ' waypoints found. Touch a purple crystal in the world to unlock it, then pick it here to teleport. You can only teleport on foot. The red arrow is you.')
  }
  G.ui.openMap = () => panel.open()
}
