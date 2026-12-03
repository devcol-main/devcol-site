// Dressing for the two sky isles (the flat platforms come from world/areas.js): observatory, trees, rocks, flowers,
// path, signpost, windsock, rocky underside, floating rocks, name tags. It also picks the take-off lane of each landing
// pad: a clear strip from the pad toward the nearest free edge, where the plane rolls off.
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'
import { ribbon } from '../world/terrain.js'

const KEEP = 6 // metres kept clear around waypoint crystals and fuel cells
const LANE_HALF = 3.4 // half width of the take-off strip

const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz)
// distance from point to segment a-b
function segDist(px, pz, ax, az, bx, bz) {
  const ex = bx - ax, ez = bz - az
  let t = ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1)
  t = t < 0 ? 0 : t > 1 ? 1 : t
  return Math.hypot(px - (ax + ex * t), pz - (az + ez * t))
}

function signTexture(THREE_, text, mirror) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 112
  const g = c.getContext('2d')
  g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 512, 112)
  g.fillStyle = '#e2574c'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 102, 512, 10)
  if (mirror) { g.translate(512, 0); g.scale(-1, 1) }
  g.fillStyle = '#1d2433'
  g.font = '800 58px ui-rounded, system-ui, sans-serif'
  g.textBaseline = 'middle'
  g.fillText(text, 26, 58)
  const t = new THREE_.CanvasTexture(c)
  t.colorSpace = THREE_.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function chartBoard(K, parent, x, z, ry, kind) {
  const g = K.grp(parent, x, 0, z, ry)
  const slate = '#46587a'
  ;[-1.3, 1.3].forEach(px => K.add(g, K.cyl(0.07, 0.09, 2.3, 6), slate, px, 1.15, 0))
  K.add(g, K.box(3.5, 2.2, 0.12), slate, 0, 2.6, -0.02)
  K.add(g, K.box(3.2, 1.9, 0.1), '#fff6e6', 0, 2.6, 0.04)
  const f = 0.1
  const cols = ['#5aa9e6', '#ffb347', '#57c06a', '#e2574c', '#9b8cff']
  if (kind === 'bars') {
    const hs = [0.5, 0.9, 0.7, 1.2, 1.0]
    hs.forEach((h, i) => K.add(g, K.box(0.38, h, 0.05), cols[i], -1.05 + i * 0.52, 1.85 + h / 2, f))
    K.add(g, K.box(2.8, 0.05, 0.05), slate, 0, 1.82, f)
  } else if (kind === 'line') {
    const pts = [[-1.2, 2.0], [-0.65, 2.5], [-0.1, 2.25], [0.5, 2.95], [1.2, 2.7]]
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const m = K.add(g, K.box(len, 0.07, 0.05), '#e2574c', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.1, f)
      m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0])
    }
    pts.forEach(p => K.add(g, K.ico(0.1), '#1d2433', p[0], p[1] + 0.1, f))
    K.add(g, K.box(2.8, 0.05, 0.05), slate, 0, 1.82, f)
  } else {
    ;[0, 1, 2].forEach(i => {
      K.add(g, K.box(2.7, 0.46, 0.05), cols[i], 0, 3.3 - i * 0.6, f)
      K.add(g, K.box(1.0 + i * 0.3, 0.14, 0.05), '#fff6e6', -0.6, 3.3 - i * 0.6, f + 0.03)
    })
  }
  return g
}

function buildObservatory(K, g) {
  const cream = '#fff6e6', blue = '#5aa9e6', slate = '#46587a', y0 = 0.25
  K.add(g, K.cyl(2.3, 2.4, 3, 16), cream, 0, y0 + 1.5, 0)
  K.add(g, K.cyl(2.45, 2.45, 0.26, 16), '#e2574c', 0, y0 + 3.0, 0)
  const dome = K.add(g, new THREE.SphereGeometry(2.35, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), blue, 0, y0 + 3.1, 0)
  dome.scale.y = 0.95
  const slit = K.add(g, K.box(0.8, 3.4, 0.4), '#232b3d', 0, y0 + 4.2, 1.45)
  slit.rotation.x = -0.45
  const tube = K.add(g, K.cyl(0.3, 0.22, 2.8, 8), '#cfd3de', 0, y0 + 4.4, 1.5)
  tube.rotation.x = 0.95
  K.add(g, K.cyl(0.34, 0.34, 0.3, 8), slate, 0, y0 + 3.7, 0.9)
  K.add(g, K.cyl(0.04, 0.05, 1.3, 5), slate, 0, y0 + 6.3, 0)
  K.add(g, K.ico(0.22), K.glow('#ffd166', 0.9), 0, y0 + 7.0, 0)
  K.add(g, K.box(1.1, 2.1, 0.14), '#9a6a45', 0, y0 + 1.05, 2.36)
  K.add(g, K.box(1.9, 0.2, 0.8), '#cfd3de', 0, y0 + 0.1, 2.9)
  ;[-1.5, 1.5].forEach(x => {
    const w = K.add(g, K.box(0.55, 0.7, 0.12), '#8fd3ff', x * 0.95, y0 + 1.8, 2.2)
    w.rotation.y = x * 0.18
  })
  // a tripod telescope on the pad beside the door
  const tp = K.grp(g, 3.4, y0, 1.6, -0.5)
  ;[0, 2.1, 4.2].forEach(a => {
    const l = K.add(tp, K.cyl(0.03, 0.04, 1.3, 4), slate, Math.sin(a) * 0.28, 0.62, Math.cos(a) * 0.28)
    l.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2)
  })
  K.add(tp, K.cyl(0.13, 0.1, 1.2, 8), '#e2574c', 0, 1.4, 0).rotation.x = 0.8
}

export function dressIsles(G, scene) {
  const K = G.kit, NS = K.NATURE_SCALE
  const lanes = {}
  const trees = [], pines = [], rocks = [], flowers = []
  const tickers = []
  const debug = {}
  const stats = L.ENTRANCES.find(e => e.id === 'stats')

  L.SKY_ISLES.forEach((s, si) => {
    const rnd = K.rng(900 + si)
    const group = scene.children.find(c => c.isGroup && Math.abs(c.position.x - s.x) < 0.01 && Math.abs(c.position.z - s.z) < 0.01 && Math.abs(c.position.y - s.y) < 0.01)
    const dec = K.grp(scene, s.x, s.y, s.z)
    const pad = { x: s.pad.x - s.x, z: s.pad.z - s.z, r: s.pad.r }
    const R = s.r - 1.2

    // ---- things already on the isle (rim trees and rocks), in isle-local coordinates ----
    const existing = []
    if (group) group.children.forEach(c => {
      if (c.isGroup) existing.push({ x: c.position.x, z: c.position.z, r: 1.7 })
      else if (c.geometry && c.geometry.type === 'DodecahedronGeometry') existing.push({ x: c.position.x, z: c.position.z, r: 1.3 })
    })
    // fixed layout items on this isle (crystal, fuel cell, observatory): hard blockers, with a wider keep-out for decoration
    const fixed = []
    L.WAYPOINTS.forEach(w => { if (w.y === s.y && w.x !== undefined) fixed.push({ x: w.x - s.x, z: w.z - s.z, r: KEEP, hard: 2.5 }) })
    L.FUEL_CELLS.forEach(f => { if (f.y === s.y) fixed.push({ x: f.x - s.x, z: f.z - s.z, r: KEEP, hard: 2.5 }) })
    const hasObs = stats && stats.y === s.y && Math.hypot(stats.x - s.x, stats.z - s.z) < s.r
    const obs = hasObs ? { x: stats.x - s.x, z: stats.z - s.z, r: 6.2, hard: 4.5 } : null
    if (obs) fixed.push(obs)

    // ---- take-off lane: from the pad, the heading with the longest clear run to the edge ----
    let best = { h: 0, run: -1 }
    for (let k = 0; k < 48; k++) {
      const h = (k / 48) * Math.PI * 2, fx = Math.sin(h), fz = Math.cos(h)
      const b = pad.x * fx + pad.z * fz, c = pad.x * pad.x + pad.z * pad.z - R * R
      let run = -b + Math.sqrt(Math.max(0, b * b - c))
      const blockers = fixed.map(o => ({ x: o.x, z: o.z, r: o.hard })).concat(existing)
      for (const o of blockers) {
        const rx = o.x - pad.x, rz = o.z - pad.z, along = rx * fx + rz * fz
        if (along > 0 && along < run && Math.abs(rx * fz - rz * fx) < o.r + LANE_HALF) run = Math.min(run, Math.max(0, along - o.r - 2))
      }
      if (run > best.run + 0.01) best = { h, run }
    }
    const lane = { h: best.h, run: best.run, fx: Math.sin(best.h), fz: Math.cos(best.h) }
    lanes[s.id] = lane
    const laneEnd = { x: pad.x + lane.fx * (lane.run + 4), z: pad.z + lane.fz * (lane.run + 4) }

    // ---- path from the pad to the observatory (bends around crystal and fuel cell) ----
    const placed = []
    let pathPts = null
    if (obs) {
      const front = Math.atan2(L.PLAZA.x - stats.x, L.PLAZA.z - stats.z)
      const end = { x: obs.x + Math.sin(front) * 5.2, z: obs.z + Math.cos(front) * 5.2 }
      const dx = end.x - pad.x, dz = end.z - pad.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len
      let start
      const pr = Math.min(pad.r * 0.72, 6.5)
      const clear = pts => fixed.every(o => o === obs || pts.every(q => Math.hypot(q.x - pad.x, q.z - pad.z) < pr + 0.3 || dist2(q.x, q.z, o.x, o.z) > o.r - 1))
      for (const off of [0, 3, -3, 5, -5, 7, -7, 9, -9, 12, -12]) {
        const mid = { x: (pad.x + end.x) / 2 - uz * off, z: (pad.z + end.z) / 2 + ux * off }
        const mx = mid.x - pad.x, mz = mid.z - pad.z, ml = Math.hypot(mx, mz) || 1
        start = { x: pad.x + (mx / ml) * pr, z: pad.z + (mz / ml) * pr }
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(start.x, 0, start.z), new THREE.Vector3(mid.x, 0, mid.z), new THREE.Vector3(end.x, 0, end.z)])
        const samp = curve.getPoints(24)
        if (clear(samp.map(v => ({ x: v.x, z: v.z })))) { pathPts = samp.map(v => [v.x, v.z]); break }
      }
      if (!pathPts) pathPts = [[start.x, start.z], [end.x, end.z]]
      const path = new THREE.Mesh(ribbon(pathPts, 2.3, () => 0, 0.07), K.mat('#efd596', { rough: 1, side: THREE.DoubleSide }))
      path.receiveShadow = true
      dec.add(path)
      // stepping edges so it reads as a paved path
      for (let i = 2; i < pathPts.length - 1; i += 3) {
        const a = pathPts[i], b = pathPts[i + 1]
        const m = K.add(dec, K.box(2.9, 0.05, 0.16), '#e2c586', (a[0] + b[0]) / 2, 0.09, (a[1] + b[1]) / 2)
        m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2
        m.castShadow = false
      }
    }

    // ---- placement test for decoration ----
    const free = (x, z, rad) => {
      if (Math.hypot(x, z) > s.r - 2.4 - rad) return false
      if (Math.hypot(x - pad.x, z - pad.z) < pad.r + rad + 0.8) return false
      if (segDist(x, z, pad.x, pad.z, laneEnd.x, laneEnd.z) < LANE_HALF + 0.8 + rad) return false
      for (const o of fixed) if (Math.hypot(x - o.x, z - o.z) < o.r + rad) return false
      for (const o of existing) if (Math.hypot(x - o.x, z - o.z) < o.r + rad + 0.6) return false
      for (const o of placed) if (Math.hypot(x - o.x, z - o.z) < o.r + rad) return false
      if (pathPts) for (let i = 0; i < pathPts.length - 1; i++) if (segDist(x, z, pathPts[i][0], pathPts[i][1], pathPts[i + 1][0], pathPts[i + 1][1]) < 1.8 + rad) return false
      return true
    }
    const spot = (n, rmin, rmax, rad, tries = 60) => {
      for (let k = 0; k < tries; k++) {
        const a = rnd() * 6.2832, d = rmin + rnd() * (rmax - rmin), x = Math.cos(a) * d, z = Math.sin(a) * d
        if (free(x, z, rad)) { placed.push({ x, z, r: rad }); return { x, z } }
      }
      return null
    }
    const wy = s.y

    // ---- observatory-side chart boards (a nod to the stats page) ----
    if (obs) {
      const front = Math.atan2(L.PLAZA.x - stats.x, L.PLAZA.z - stats.z)
      const target = { x: obs.x + Math.sin(front) * 5, z: obs.z + Math.cos(front) * 5 }
      ;[[front + 1.62, 9.6, 'bars'], [front - 1.62, 9.6, 'line'], [front - 1.0, 14, 'cards']].forEach(([a, d, kind]) => {
        const x = obs.x + Math.sin(a) * d, z = obs.z + Math.cos(a) * d
        if (!free(x, z, 2.2)) { debug[s.id + '-board-rejected'] = (debug[s.id + '-board-rejected'] || 0) + 1; return }
        placed.push({ x, z, r: 2.2 })
        chartBoard(K, dec, x, z, Math.atan2(target.x - x, target.z - z), kind)
      })
    }

    // ---- Cloud Rest Stop furniture: windsock, bench, signpost ----
    if (!obs) {
      const away = lane.h + Math.PI
      const tryAt = (a0, d, rad) => {
        for (const da of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
          const a = a0 + da, x = Math.sin(a) * d, z = Math.cos(a) * d
          if (free(x, z, rad)) { placed.push({ x, z, r: rad }); return { x, z } }
        }
        return null
      }
      const ws = tryAt(away + 0.9, 11.2, 1.2)
      if (ws) {
        const g = K.grp(dec, ws.x, 0, ws.z)
        K.add(g, K.cyl(0.08, 0.11, 4, 6), '#46587a', 0, 2, 0)
        const piv = K.grp(g, 0, 3.8, 0)
        const sock = K.add(piv, K.cone(0.5, 2.0, 8), '#ff7a3c', 0, 0, 1.0)
        sock.rotation.x = Math.PI / 2
        K.add(piv, K.cyl(0.5, 0.5, 0.35, 8), '#ffffff', 0, 0, 0.9).rotation.x = Math.PI / 2
        tickers.push(t => { piv.rotation.y = 0.7 + Math.sin(t * 0.37) * 0.3 + Math.sin(t * 1.3) * 0.06; piv.rotation.x = 0.1 + Math.sin(t * 2.2) * 0.07 })
      }
      const bn = tryAt(away - 0.8, 10.8, 1.5)
      if (bn) {
        const g = K.grp(dec, bn.x, 0, bn.z, Math.atan2(-bn.x, -bn.z))
        K.add(g, K.box(2.2, 0.14, 0.7), '#9a6a45', 0, 0.55, 0); K.add(g, K.box(2.2, 0.6, 0.1), '#9a6a45', 0, 0.95, -0.32)
        K.add(g, K.box(0.14, 0.55, 0.6), slateC, -0.95, 0.27, 0); K.add(g, K.box(0.14, 0.55, 0.6), slateC, 0.95, 0.27, 0)
      }
      const sp = tryAt(away + 2.3, 10.5, 1.8)
      if (sp) {
        const g = K.grp(dec, sp.x, 0, sp.z)
        K.add(g, K.cyl(0.1, 0.13, 3.4, 6), '#8a5a3c', 0, 1.7, 0)
        K.add(g, K.ico(0.2), K.glow('#ffd166', 0.8), 0, 3.5, 0)
        ;[['Sky Isle', L.SKY_ISLES[0], 2.9], ['Airstrip', { x: L.AIRSTRIP.x, z: L.AIRSTRIP.z }, 2.2]].forEach(([name, to, y]) => {
          const dx = to.x - s.x, dz = to.z - s.z, m = Math.round(Math.hypot(dx, dz))
          const b = K.grp(g, 0, y, 0, Math.atan2(dx, dz))
          K.add(b, K.box(0.12, 0.62, 3.0), '#fff6e6', 0, 0, 1.55)
          K.add(b, K.box(0.12, 0.44, 0.44), '#fff6e6', 0, 0, 3.05).rotation.x = Math.PI / 4
          ;[[-1, -Math.PI / 2, false], [1, Math.PI / 2, true]].forEach(([sd, ry, mir]) => {
            const p = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.56), new THREE.MeshBasicMaterial({ map: signTexture(THREE, name + '  ' + m + ' m', mir), toneMapped: false }))
            p.position.set(sd * 0.07, 0, 1.5); p.rotation.y = ry
            b.add(p)
          })
        })
      }
    }

    // ---- trees, rocks, flowers ----
    const nT = Math.round(s.r * 0.36), nP = Math.round(s.r * 0.2), nR = Math.round(s.r * 0.35)
    for (let i = 0; i < nT; i++) { const p = spot(i, 7, s.r - 4, 1.8); if (p) trees.push({ x: s.x + p.x, y: wy, z: s.z + p.z, ry: rnd() * 6.28, s: NS * (0.8 + rnd() * 0.5), v: rnd() }) }
    for (let i = 0; i < nP; i++) { const p = spot(i, 8, s.r - 4, 1.6); if (p) pines.push({ x: s.x + p.x, y: wy, z: s.z + p.z, ry: rnd() * 6.28, s: NS * 1.1 * (0.85 + rnd() * 0.3), v: rnd() }) }
    for (let i = 0; i < nR; i++) { const p = spot(i, 6, s.r - 3, 1.0); if (p) rocks.push({ x: s.x + p.x, y: wy + 0.1, z: s.z + p.z, ry: rnd() * 6.28, s: NS * (0.35 + rnd() * 0.4), v: rnd(), c: 0 }) }
    const nC = Math.round(s.r * 0.35)
    for (let i = 0; i < nC; i++) {
      const c = spot(i, 4, s.r - 5, 1.2, 40)
      if (!c) continue
      const tint = rnd(), n = 5 + ((rnd() * 5) | 0)
      for (let k = 0; k < n; k++) {
        const aa = rnd() * 6.28, dd = rnd() * 2.4, x = c.x + Math.cos(aa) * dd, z = c.z + Math.sin(aa) * dd
        if (free(x, z, 0.1)) flowers.push({ x: s.x + x, y: wy, z: s.z + z, ry: 0, s: NS * (0.8 + rnd() * 0.5), v: rnd() < 0.6 ? tint : rnd() })
      }
    }

    // ---- rocky underside: chunks clinging to the cone, hanging spikes and a few small floating rocks ----
    const coneTop = -1.55, coneH = s.r * 1.5, coneR = d => s.r * 0.8 * Math.max(0, 1 - d / coneH)
    for (let i = 0; i < Math.round(s.r * 0.5); i++) {
      const a = rnd() * 6.28, d = 1.5 + rnd() * coneH * 0.75, rr = coneR(d) * 0.97
      rocks.push({ x: s.x + Math.cos(a) * rr, y: s.y + coneTop - d, z: s.z + Math.sin(a) * rr, ry: rnd() * 6.28, s: (1.3 + rnd() * 2.2) * (1 - d / coneH * 0.5), v: rnd(), c: 1 + (rnd() > 0.5 ? 1 : 0), under: true })
    }
    for (let i = 0; i < Math.round(s.r * 0.22); i++) {
      const d = 6 + rnd() * coneH * 0.8, a = rnd() * 6.28, rr = coneR(d) + 3 + rnd() * 7
      rocks.push({ x: s.x + Math.cos(a) * rr, y: s.y + coneTop - d, z: s.z + Math.sin(a) * rr, ry: rnd() * 6.28, s: 0.8 + rnd() * 1.4, v: rnd(), c: 2, under: true })
    }

    // ---- name tag, visible from the air ----
    G.ui.label3d('isle-' + s.id, { x: s.x, y: s.y + (obs ? 17 : 14), z: s.z, text: s.name, sub: obs ? 'Observatory and landing pad' : 'Rest stop and landing pad', scene: 'island', max: 520, cls: 'wp' })

  })

  return {
    lanes, debug,
    buildObservatory: g => buildObservatory(K, g),
    // instanced decoration, built once all isles have been planned
    finish() {
      K.instancedProp(scene, [
        { geo: K.cyl(0.16, 0.24, 1.3, 6), color: '#9a6a45', pos: [0, 0.65, 0] },
        { geo: K.ico(1.15), colors: t => ['#3fb558', '#2c9c58', '#62cc5c', '#35a868'][(t.v * 4) | 0], pos: [0, 2.1, 0] },
        { geo: K.ico(0.75), colors: t => ['#3fb558', '#2c9c58', '#62cc5c', '#35a868'][((t.v * 9) | 0) % 4], pos: [0.75, 1.6, 0.3], when: t => t.v > 0.35 },
      ], trees)
      K.instancedProp(scene, [
        { geo: K.cyl(0.14, 0.2, 1, 6), color: '#8a5a3c', pos: [0, 0.5, 0] },
        { geo: K.cone(1.2, 1.7, 7), color: '#3a9d6b', vary: 0.12, pos: [0, 1.7, 0] },
        { geo: K.cone(0.92, 1.5, 7), color: '#43ab74', vary: 0.12, pos: [0, 2.6, 0] },
        { geo: K.cone(0.6, 1.2, 7), color: '#52ba80', vary: 0.12, pos: [0, 3.4, 0] },
      ], pines)
      const rc = ['#b9bcc6', '#a67f5d', '#b88f6a']
      K.instancedProp(scene, [{ geo: K.dod(1), colors: r => rc[r.c], pos: [0, 0.35, 0], scale: [1.15, 0.8, 0.95] }], rocks)
      K.instancedProp(scene, [
        { geo: K.cyl(0.03, 0.03, 0.35, 4), color: '#4aa35a', pos: [0, 0.17, 0] },
        { geo: K.ico(0.13), colors: f => ['#ff8a7a', '#ffd166', '#ffffff', '#c59bff'][(f.v * 4) | 0], pos: [0, 0.4, 0] },
      ], flowers, { shadow: false })
    },
    update(t) { for (let i = 0; i < tickers.length; i++) tickers[i](t) },
  }
}
const slateC = '#46587a'
