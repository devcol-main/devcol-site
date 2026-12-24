// Minimap (round, top right, rotates with the camera) and compass strip (top centre). Both are 2D canvases in the UI layer:
// no draw calls in the 3D scene. Redrawn at most 30 Hz, hidden under panels, off the island and during fades.
// Settings 'minimap' / 'compass' (G.save.setting, default on); the menu toggles come from G.ui.addSetting.
import * as L from '../layout.js'
import { drawIsland } from './mapdraw.js'

const BX0 = -265, BX1 = 312, BZ0 = -226, BZ1 = 150
const BS = 1.6 // pre-rendered base map, pixels per metre
const TAU = Math.PI * 2
const PX_PER_DEG = 3.4 // compass scale
const DIRS = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]]

export function install(G) {
  const ui = document.getElementById('ui')
  if (!ui) return
  const t = G.t || (x => x)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const on = name => G.save.setting(name) !== false

  // ---- data ----
  const items = [] // entrances and waypoints with a position
  L.ENTRANCES.forEach(e => items.push({ kind: 'e', id: e.id, name: t(e.name), x: e.x, z: e.z }))
  L.WAYPOINTS.filter(w => w.x !== undefined).forEach(w => items.push({ kind: 'w', id: w.id, name: t(w.name), x: w.x, z: w.z }))
  const markerName = t('Marker')

  // ---- DOM ----
  const mm = document.createElement('button')
  mm.type = 'button'; mm.id = 'minimap'; mm.hidden = true
  mm.setAttribute('aria-label', t('Minimap. Tap to open the map.'))
  const mmCv = document.createElement('canvas')
  mm.append(mmCv)
  mm.addEventListener('click', () => { mm.blur(); G.ui.openMap() })
  const cp = document.createElement('div')
  cp.id = 'compass'; cp.hidden = true; cp.setAttribute('aria-hidden', 'true')
  const cpCv = document.createElement('canvas')
  cp.append(cpCv)
  ui.append(mm, cp)
  const mc = mmCv.getContext('2d'), cc = cpCv.getContext('2d')

  // ---- settings ----
  G.ui.addSetting({ id: 'minimap', label: 'Minimap', get: () => on('minimap'), set: v => { G.save.setting('minimap', !!v) } })
  G.ui.addSetting({ id: 'compass', label: 'Compass', get: () => on('compass'), set: v => { G.save.setting('compass', !!v) } })

  // ---- pre-rendered island (same drawing code as the big map) ----
  const base = document.createElement('canvas')
  base.width = Math.round((BX1 - BX0) * BS); base.height = Math.round((BZ1 - BZ0) * BS)
  drawIsland(base.getContext('2d'), G, { s: BS, x0: BX0, z0: BZ0, labels: false })

  // ---- sizing (read from CSS, only on resize / when shown) ----
  let mw = 0, cw = 0, ch = 0, sized = false
  function size() {
    mw = mm.clientWidth; cw = cp.clientWidth; ch = cp.clientHeight
    if (mm.hidden && cp.hidden) return
    if (mw) { mmCv.width = Math.round(mw * dpr); mmCv.height = Math.round(mw * dpr) }
    if (cw && ch) { cpCv.width = Math.round(cw * dpr); cpCv.height = Math.round(ch * dpr) }
    sized = true
  }
  addEventListener('resize', () => { sized = false })

  const cam = G.camera, dir = new G.THREE.Vector3()
  const heading = () => { cam.getWorldDirection(dir); return Math.atan2(dir.x, dir.z) }
  const wrapA = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI
  const zoomFor = m => (m === 'walk' ? 80 : m === 'car' ? 105 : m === 'train' ? 120 : m === 'boat' ? 130 : 170)
  let R = 80

  function glyph(c, it, x, y, r, alpha) {
    c.globalAlpha = alpha
    c.lineWidth = 1.6 * dpr
    if (it.kind === 'e') {
      c.fillStyle = G.save.visited(it.id) ? '#2a9d5c' : '#ffd24a'; c.strokeStyle = '#1d2433'
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke()
    } else {
      c.fillStyle = G.save.waypoint(it.id) ? '#9b8cff' : '#a8a3c4'; c.strokeStyle = '#fff'
      c.beginPath(); c.moveTo(x, y - r * 1.2); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r, y); c.closePath(); c.fill(); c.stroke()
    }
    c.globalAlpha = 1
  }
  function pin(c, x, y, k) { // orange teardrop, tip at (x, y)
    c.save(); c.translate(x, y); c.scale(k, k)
    c.fillStyle = '#ff7a3d'; c.strokeStyle = '#fff'; c.lineWidth = 2
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -11); c.arc(0, -15, 6.5, Math.PI * 0.82, Math.PI * 0.18, false); c.closePath(); c.fill(); c.stroke()
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -15, 2.3, 0, TAU); c.fill(); c.restore()
  }

  function drawMap(dt, hc) {
    const P = G.player, size = mmCv.width, half = size / 2
    R += (zoomFor(P.mode) - R) * (1 - Math.exp(-3.5 * dt))
    const rot = hc - Math.PI, cs = Math.cos(rot), sn = Math.sin(rot), s = half / R
    mc.setTransform(1, 0, 0, 1, 0, 0)
    mc.fillStyle = '#bfe6fb'; mc.fillRect(0, 0, size, size)
    mc.save()
    mc.translate(half, half); mc.rotate(rot); mc.scale(s, s); mc.translate(-P.x, -P.z)
    mc.drawImage(base, BX0, BZ0, BX1 - BX0, BZ1 - BZ0)
    mc.restore()
    const lim = half * 0.86
    for (let i = 0; i < items.length; i++) {
      const it = items[i], dx = it.x - P.x, dz = it.z - P.z, d = Math.hypot(dx, dz)
      if (d > R * 3) continue
      let x = half + (dx * cs - dz * sn) * s, y = half + (dx * sn + dz * cs) * s
      if (d * s > lim) { const k = lim / (d * s); x = half + (x - half) * k; y = half + (y - half) * k; glyph(mc, it, x, y, 4 * dpr, 0.6) } else glyph(mc, it, x, y, 5 * dpr, 1)
    }
    const m = G.marker && G.marker.get()
    if (m) {
      const dx = m.x - P.x, dz = m.z - P.z, d = Math.hypot(dx, dz)
      let x = half + (dx * cs - dz * sn) * s, y = half + (dx * sn + dz * cs) * s
      if (d * s > lim) { const k = lim / (d * s); x = half + (x - half) * k; y = half + (y - half) * k }
      pin(mc, x, y, dpr * 0.85)
    }
    // other players (js/online), only while online
    const others = G.online ? G.online.dots() : null
    if (others) for (let i = 0; i < others.length; i++) {
      const o = others[i], dx = o.x - P.x, dz = o.z - P.z
      if (Math.hypot(dx, dz) * s > lim) continue
      mc.fillStyle = '#2f7de1'; mc.strokeStyle = '#fff'; mc.lineWidth = 1.8 * dpr
      mc.beginPath(); mc.arc(half + (dx * cs - dz * sn) * s, half + (dx * sn + dz * cs) * s, 4.5 * dpr, 0, TAU); mc.fill(); mc.stroke()
    }
    // player arrow, always centred
    mc.save(); mc.translate(half, half); mc.rotate(rot + Math.PI - P.h); mc.scale(dpr * 1.1, dpr * 1.1)
    mc.fillStyle = '#d2463f'; mc.strokeStyle = '#fff'; mc.lineWidth = 2.2
    mc.beginPath(); mc.moveTo(0, -9); mc.lineTo(6.5, 7); mc.lineTo(0, 3.5); mc.lineTo(-6.5, 7); mc.closePath(); mc.fill(); mc.stroke(); mc.restore()
    // N disc on the rim and the camera-forward notch
    const nx = half + Math.sin(rot) * (half - 11 * dpr), ny = half - Math.cos(rot) * (half - 11 * dpr)
    mc.fillStyle = '#1d2433'; mc.beginPath(); mc.arc(nx, ny, 9 * dpr, 0, TAU); mc.fill()
    mc.fillStyle = '#fff'; mc.font = '800 ' + 11 * dpr + 'px system-ui,sans-serif'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.fillText('N', nx, ny + 0.5 * dpr)
    mc.beginPath(); mc.moveTo(half, 2 * dpr); mc.lineTo(half - 5 * dpr, 10 * dpr); mc.lineTo(half + 5 * dpr, 10 * dpr); mc.closePath(); mc.fill()
  }

  const cand = [] // reused compass candidates
  for (let i = 0; i < items.length; i++) cand.push({ it: items[i], d: 0, rel: 0 })
  const placed = []
  function drawCompass(hc) {
    const P = G.player, w = cpCv.width, h = cpCv.height, bearC = Math.PI - hc, ppr = PX_PER_DEG * 180 / Math.PI * dpr
    cc.setTransform(1, 0, 0, 1, 0, 0); cc.clearRect(0, 0, w, h)
    cc.save(); cc.beginPath(); cc.roundRect(0, 0, w, h, 14 * dpr); cc.clip()
    cc.fillStyle = 'rgba(255,255,255,0.92)'; cc.fillRect(0, 0, w, h)
    const deg = bearC * 180 / Math.PI, halfDeg = w / ppr / 2 * 180 / Math.PI + 8
    for (let a = Math.floor((deg - halfDeg) / 15) * 15; a <= deg + halfDeg; a += 15) {
      const x = w / 2 + wrapA((a - deg) * Math.PI / 180) * ppr, m = ((a % 360) + 360) % 360
      let card = null
      for (let i = 0; i < 8; i++) if (DIRS[i][1] === m) card = DIRS[i][0]
      cc.strokeStyle = card ? '#1d2433' : '#8a93a8'; cc.lineWidth = (card ? 2 : 1.2) * dpr
      cc.beginPath(); cc.moveTo(x, 0); cc.lineTo(x, (card ? 8 : 5) * dpr); cc.stroke()
      if (card) { cc.fillStyle = card.length === 1 ? '#d2463f' : '#59627a'; cc.font = '800 ' + (card.length === 1 ? 13 : 10) * dpr + 'px system-ui,sans-serif'; cc.textAlign = 'center'; cc.textBaseline = 'top'; cc.fillText(card, x, 8 * dpr) }
    }
    const yDot = h * 0.55, yTxt = h * 0.7, fs = (h > 46 ? 10 : 9.5) * dpr
    cc.font = '700 ' + fs + 'px system-ui,sans-serif'; cc.textBaseline = 'top'; cc.textAlign = 'center'
    placed.length = 0
    // marker first: always visible, pinned to the strip edge when it is outside the window
    const mk = G.marker && G.marker.get()
    if (mk) {
      const dx = mk.x - P.x, dz = mk.z - P.z, rel = wrapA(Math.atan2(dx, -dz) - bearC)
      let x = w / 2 + rel * ppr; const edge = x < 16 * dpr || x > w - 16 * dpr
      if (edge) x = Math.max(16 * dpr, Math.min(w - 16 * dpr, x))
      cc.fillStyle = '#ff7a3d'; cc.strokeStyle = '#fff'; cc.lineWidth = 1.6 * dpr
      cc.beginPath(); cc.moveTo(x, yDot + 6 * dpr); cc.lineTo(x - 5.5 * dpr, yDot - 4 * dpr); cc.lineTo(x + 5.5 * dpr, yDot - 4 * dpr); cc.closePath(); cc.fill(); cc.stroke()
      const label = markerName + ' ' + Math.round(Math.hypot(dx, dz)) + 'm'
      cc.fillStyle = '#c4430f'; cc.fillText(label, Math.max(cc.measureText(label).width / 2 + 3 * dpr, Math.min(w - cc.measureText(label).width / 2 - 3 * dpr, x)), yTxt)
      placed.push(x)
    }
    for (let i = 0; i < cand.length; i++) { const q = cand[i], dx = q.it.x - P.x, dz = q.it.z - P.z; q.d = Math.hypot(dx, dz); q.rel = wrapA(Math.atan2(dx, -dz) - bearC) }
    cand.sort((a, b) => a.d - b.d)
    const maxLabels = w < 330 * dpr ? 3 : 5, gap = 64 * dpr
    let n = 0
    for (let i = 0; i < cand.length && n < maxLabels; i++) {
      const q = cand[i], x = w / 2 + q.rel * ppr
      if (x < 40 * dpr || x > w - 40 * dpr) continue
      let ok = true
      for (let j = 0; j < placed.length; j++) if (Math.abs(placed[j] - x) < gap) { ok = false; break }
      if (!ok) continue
      placed.push(x); n++
      glyph(cc, q.it, x, yDot, 4.6 * dpr, 1)
      cc.fillStyle = '#1d2433'; cc.fillText(q.it.name + ' ' + Math.round(q.d) + 'm', x, yTxt)
    }
    cc.restore()
    cc.fillStyle = '#d2463f'; cc.beginPath(); cc.moveTo(w / 2 - 5 * dpr, 0); cc.lineTo(w / 2 + 5 * dpr, 0); cc.lineTo(w / 2, 6 * dpr); cc.closePath(); cc.fill()
  }

  // ---- per-frame: visibility every frame (cheap), drawing at most 30 Hz ----
  const fadeEl = document.getElementById('fade')
  let acc = 1, accDt = 0, mmShown = false, cpShown = false, eta = null, dodge = false
  G.addUpdater(dt => {
    const hide = G.player.scene !== 'island' || G.ui.modalOpen || (fadeEl && fadeEl.classList.contains('black'))
    const wantMm = !hide && on('minimap'), wantCp = !hide && on('compass')
    if (wantMm !== mmShown) { mmShown = wantMm; mm.hidden = !wantMm; sized = false; acc = 1 }
    if (wantCp !== cpShown) { cpShown = wantCp; cp.hidden = !wantCp; document.body.classList.toggle('has-compass', wantCp); sized = false; acc = 1 }
    if (!mmShown && !cpShown) return
    accDt += dt; acc += dt
    if (acc < 1 / 30) return
    acc = 0
    if (!sized) size()
    if (!eta) eta = document.getElementById('train-eta')
    const dg = !!(eta && !eta.hidden && eta.style.top !== 'auto' && innerWidth < 760) // the rider countdown needs the space
    if (dg !== dodge) { dodge = dg; mm.classList.toggle('dodge', dg) }
    const hc = heading()
    if (mmShown && mw) drawMap(accDt, hc)
    if (cpShown && cw && ch) drawCompass(hc)
    accDt = 0
  })
  G.minimap = { redraw() { acc = 1 } }
}
