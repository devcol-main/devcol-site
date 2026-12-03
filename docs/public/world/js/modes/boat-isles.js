// Study Isle (library) and Lighthouse Isle (lighthouse): entrance buildings, paths from the piers, dressing.
// Terrain and piers already exist; everything here is placed relative to layout data and checked against the
// colliders that the island scenery already registered, so nothing is built on top of a tree or a crystal.
import * as THREE from '../../vendor/three.module.min.js'

const GOLD = '#ffd166', RED = '#e2574c', DARK = '#46587a', BODY = '#fff6e6', WOOD = '#9a6a45'
const BOOKS = ['#e2574c', '#5aa9e6', '#ffd166', '#3fb5a0', '#9b8cff', '#ff7a3c']

export function installIsles(G, docks) {
  const K = G.kit, L = G.L, scene = G.scenes.island
  const NS = K.NATURE_SCALE

  const toWorld = (def, lx, lz) => {
    const c = Math.cos(def.ry), s = Math.sin(def.ry)
    return [def.x + lx * c + lz * s, def.z - lx * s + lz * c]
  }
  const farFromKeyPoints = (x, z, m) => L.FUEL_CELLS.every(f => f.y !== undefined || Math.hypot(x - f.x, z - f.z) > m) &&
    L.WAYPOINTS.every(w => w.x === undefined || w.y !== undefined || Math.hypot(x - w.x, z - w.z) > m)
  const free = (x, z, r, building) => G.heightAt(x, z) > 0.9 &&
    G.colliders.every(c => Math.hypot(x - c.x, z - c.z) > c.r + r) && (!building || farFromKeyPoints(x, z, 6 + r))

  // Pick the first rotation of `ry0` (tried in order) where every [lx, lz, r] circle fits; falls back to ry0.
  function chooseRy(def, ry0, circles) {
    for (const dr of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
      const d = { x: def.x, z: def.z, ry: ry0 + dr }
      if (circles.every(c => { const w = toWorld(d, c[0], c[1]); return free(w[0], w[1], c[2], true) })) return ry0 + dr
    }
    return ry0
  }
  const addCollidersLocal = (def, list) => list.forEach(c => { const w = toWorld(def, c[0], c[1]); G.addCollider(w[0], w[1], c[2]) })

  // ---- A* over a 1 m grid between two points, avoiding water and colliders; returns a smoothed polyline ----
  function route(ax, az, bx, bz) {
    const pad = 14, x0 = Math.floor(Math.min(ax, bx) - pad), z0 = Math.floor(Math.min(az, bz) - pad)
    const W = Math.ceil(Math.abs(ax - bx) + pad * 2), H = Math.ceil(Math.abs(az - bz) + pad * 2)
    const cols = G.colliders.filter(c => c.x > x0 - 4 && c.x < x0 + W + 4 && c.z > z0 - 4 && c.z < z0 + H + 4)
    const bad = new Uint8Array(W * H)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = x0 + i + 0.5, z = z0 + j + 0.5
      let b = G.heightAt(x, z) < 0.08
      for (let k = 0; !b && k < cols.length; k++) { const c = cols[k]; if (Math.hypot(x - c.x, z - c.z) < c.r + 1.15) b = true }
      bad[j * W + i] = b ? 1 : 0
    }
    const cell = (x, z) => Math.max(0, Math.min(H - 1, Math.floor(z - z0))) * W + Math.max(0, Math.min(W - 1, Math.floor(x - x0)))
    const s = cell(ax, az), g = cell(bx, bz)
    bad[s] = 0; bad[g] = 0
    const gs = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H)
    const heap = [[0, s]]
    gs[s] = 0
    const gx = g % W, gz = (g / W) | 0
    const push = n => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = () => {
      const top = heap[0], last = heap.pop()
      if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = i * 2 + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m } }
      return top
    }
    while (heap.length) {
      const [, n] = pop()
      if (done[n]) continue
      done[n] = 1
      if (n === g) break
      const nx = n % W, nz = (n / W) | 0
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue
        const mx = nx + dx, mz = nz + dz
        if (mx < 0 || mz < 0 || mx >= W || mz >= H) continue
        const m = mz * W + mx
        if (bad[m] || done[m]) continue
        if (dx && dz && (bad[nz * W + mx] || bad[mz * W + nx])) continue
        const c = gs[n] + (dx && dz ? 1.414 : 1)
        if (c < gs[m]) { gs[m] = c; from[m] = n; push([c + Math.hypot(mx - gx, mz - gz), m]) }
      }
    }
    if (!done[g]) return null
    let pts = []
    for (let n = g; n >= 0; n = from[n]) pts.push([x0 + (n % W) + 0.5, z0 + ((n / W) | 0) + 0.5])
    pts.reverse()
    pts[0] = [ax, az]; pts[pts.length - 1] = [bx, bz]
    const los = (p, q) => {
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.5)
      for (let i = 0; i <= n; i++) if (bad[cell(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)]) return false
      return true
    }
    const out = [pts[0]]
    for (let i = 0, j = 1; i < pts.length - 1; ) {
      j = pts.length - 1
      while (j > i + 1 && !los(pts[i], pts[j])) j--
      out.push(pts[j]); i = j
    }
    let sm = out
    for (let it = 0; it < 2; it++) {
      const nxt = [sm[0]]
      for (let i = 0; i < sm.length - 1; i++) {
        const p = sm[i], q = sm[i + 1]
        nxt.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75])
      }
      nxt.push(sm[sm.length - 1]); sm = nxt
    }
    return sm
  }

  // Sand-coloured stepping discs along a polyline (one instanced mesh per path).
  function layPath(pts) {
    const items = [], dots = []
    let carry = 0
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1])
      for (let d = carry; d < l; d += 1.25) {
        const t = d / l, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t, h = G.heightAt(x, z)
        dots.push([x, z])
        if (h > 0.08) items.push({ x, y: h + 0.07, z, ry: (items.length * 2.3) % 6.28, s: 0.92 + ((items.length * 7) % 5) * 0.04, v: ((items.length * 37) % 10) / 10 })
        carry = d + 1.25 - l
      }
    }
    K.instancedProp(scene, [{ geo: K.cyl(1.0, 1.08, 0.14, 9), color: '#f2d58a', vary: 0.1, pos: [0, 0, 0] }], items, { shadow: false })
    return dots
  }

  // Instanced flowers and palms scattered by `ok`, kept off the path dots.
  function dress(def, o) {
    const r = K.rng(o.seed), flowers = [], palms = [], rocks = []
    const nearPath = (x, z, m) => o.path.some(p => Math.hypot(x - p[0], z - p[1]) < m)
    const spot = (n, tries, test, cb) => { for (let k = 0, got = 0; k < tries && got < n; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * o.rad, x = def.x + Math.cos(a) * d, z = def.z + Math.sin(a) * d; if (test(x, z)) { cb(x, z); got++ } } }
    for (let c = 0; c < o.flowerClumps; c++) {
      const a = r() * 6.28, d = 4 + Math.sqrt(r()) * (o.rad - 6), cx = def.x + Math.cos(a) * d, cz = def.z + Math.sin(a) * d, tint = r()
      if (!free(cx, cz, 0.5, false)) continue
      for (let i = 0; i < 9; i++) {
        const aa = r() * 6.28, dd = r() * 2.6, x = cx + Math.cos(aa) * dd, z = cz + Math.sin(aa) * dd
        if (free(x, z, 0.35, false) && !nearPath(x, z, 1.5) && Math.hypot(x - def.x, z - def.z) > 5.4) flowers.push({ x, y: G.heightAt(x, z), z, ry: 0, s: NS * (0.8 + r() * 0.5), v: r() < 0.6 ? tint : r() })
      }
    }
    K.instancedProp(scene, [
      { geo: K.cyl(0.03, 0.03, 0.35, 4), color: '#4aa35a', pos: [0, 0.17, 0] },
      { geo: K.ico(0.13), colors: f => ['#ff8a7a', '#ffd166', '#ffffff', '#c59bff'][(f.v * 4) | 0], pos: [0, 0.4, 0] },
    ], flowers, { shadow: false })
    // palms on the beach ring
    spot(o.palms, 400, (x, z) => { const h = G.heightAt(x, z); return h > 0.45 && h < 1.1 && free(x, z, 0.5, false) && !nearPath(x, z, 3) && Math.hypot(x - o.keepOut[0], z - o.keepOut[1]) > 9 }, (x, z) => {
      const s = (0.75 + r() * 0.35) * NS
      palms.push({ x, y: G.heightAt(x, z), z, ry: r() * 6.28, s, v: r() }); G.addCollider(x, z, 0.4 * s)
    })
    const parts = []
    let px = 0, py = 0
    for (let i = 0; i < 5; i++) { parts.push({ geo: K.cyl(0.16, 0.2, 0.8, 6), color: '#b98a5a', pos: [px, py + 0.4, 0], rot: [0, 0, -i * 0.07] }); px += i * 0.055; py += 0.76 }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; parts.push({ geo: K.cone(0.42, 2, 4), color: i % 2 ? '#57c06a' : '#3fae6a', pos: [px + Math.cos(a) * 0.85, py - 0.1, Math.sin(a) * 0.85], rot: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25], scale: [1, 1, 0.45] }) }
    if (palms.length) K.instancedProp(scene, parts, palms)
    spot(o.rocks, 300, (x, z) => { const h = G.heightAt(x, z); return h > 0.3 && h < 1.2 && free(x, z, 1.2, false) && !nearPath(x, z, 3) && Math.hypot(x - o.keepOut[0], z - o.keepOut[1]) > 9 }, (x, z) => {
      const s = (0.5 + r() * 0.5) * NS
      rocks.push({ x, y: G.heightAt(x, z) + 0.05 * s, z, ry: r() * 6, s, v: r() }); G.addCollider(x, z, 0.85 * s)
    })
    if (rocks.length) K.instancedProp(scene, [{ geo: K.dod(1), color: '#b9bcc6', vary: 0.14, pos: [0, 0.35, 0], scale: [1.15, 0.7, 0.95] }], rocks)
  }

  const bench = (parent, x, z, ry) => {
    const b = K.grp(parent, x, 0.1, z, ry)
    K.add(b, K.box(2.2, 0.12, 0.6), WOOD, 0, 0.5, 0); K.add(b, K.box(2.2, 0.55, 0.1), WOOD, 0, 0.9, -0.28)
    K.add(b, K.box(0.12, 0.5, 0.5), DARK, -0.95, 0.25, 0); K.add(b, K.box(0.12, 0.5, 0.5), DARK, 0.95, 0.25, 0)
    return b
  }
  const lamp = (parent, x, z) => {
    K.add(parent, K.cyl(0.08, 0.12, 3.2, 6), DARK, x, 1.7, z)
    K.add(parent, K.ico(0.28), K.glow('#ffe9a8', 1.0), x, 3.4, z)
  }

  const dockOf = id => docks.find(d => d.id === id)

  // =================================================================================================
  // Study Isle: a small library with a giant stack of books
  // =================================================================================================
  function studyIsle() {
    const e = L.ENTRANCES.find(q => q.id === 'study'), dk = dockOf('study')
    const BZ = -6.4 // building centre, behind the ring
    const ry0 = Math.atan2(dk.d.x - e.x, dk.d.z - e.z)
    const parts = [[-3.7, BZ, 3.4], [0, BZ, 3.4], [3.7, BZ, 3.4], [5.4, -0.2, 1.8], [-5.6, 1.2, 1.3]]
    const def = { x: e.x, z: e.z, ry: chooseRy({ x: e.x, z: e.z }, ry0, parts) }
    G.world.addEntrance({
      id: 'study', name: e.name, sub: e.sub, to: e.to, x: e.x, z: e.z, ry: def.ry, kind: 'library', tagY: 9.4, collider: false,
      build(g) {
        const b = K.grp(g, 0, 0.1, BZ)
        const add = (geo, c, x, y, z, o) => K.add(b, geo, c, x, y, z, o)
        add(K.box(9.8, 0.9, 6.8), '#d7cdb9', 0, 0, 0)
        add(K.box(9, 3.4, 6), '#fff3dc', 0, 2.15, 0)
        // gable roof along x
        const sh = new THREE.Shape()
        sh.moveTo(-3.7, 0); sh.lineTo(3.7, 0); sh.lineTo(0, 2.3); sh.lineTo(-3.7, 0)
        const rg = new THREE.ExtrudeGeometry(sh, { depth: 10.2, bevelEnabled: false })
        rg.translate(0, 0, -5.1); rg.rotateY(Math.PI / 2)
        add(rg, '#5aa9e6', 0, 3.85, 0)
        add(K.box(10.4, 0.16, 0.34), '#ffffff', 0, 6.17, 0)
        // book-spine frieze under the eave
        for (let i = 0; i < 18; i++) add(K.box(0.4, 0.46 + (i % 3) * 0.08, 0.36), BOOKS[i % BOOKS.length], -4.25 + i * 0.5, 3.35, 3.1).castShadow = false
        // portico
        ;[-1.9, -0.65, 0.65, 1.9].forEach(x => add(K.cyl(0.22, 0.24, 3.1, 8), BODY, x, 2.0, 4.0))
        add(K.box(5.2, 0.3, 2), BODY, 0, 3.75, 3.95)
        const pg = new THREE.Shape()
        pg.moveTo(-2.7, 0); pg.lineTo(2.7, 0); pg.lineTo(0, 1.25); pg.lineTo(-2.7, 0)
        add(new THREE.ExtrudeGeometry(pg, { depth: 0.35, bevelEnabled: false }), '#e8dcc6', 0, 3.9, 4.75)
        add(K.box(5.4, 0.18, 0.3), RED, 0, 3.9, 5.0)
        // open-book emblem
        add(K.box(1.5, 0.12, 0.7), RED, 0, 4.42, 4.98).rotation.x = -0.35
        ;[-1, 1].forEach(sd => { const pgm = add(K.box(0.72, 0.66, 0.05), '#ffffff', sd * 0.38, 4.62, 5.1); pgm.rotation.y = sd * -0.4 })
        add(K.box(5.6, 0.2, 1.2), '#d7cdb9', 0, 0.6, 4.7)
        add(K.box(1.5, 2.5, 0.18), WOOD, 0, 1.75, 3.05); add(K.box(1.0, 1.0, 0.1), '#8fd3ff', 0, 2.2, 3.15)
        ;[-3.2, 3.2].forEach(x => { add(K.box(1.5, 1.7, 0.1), '#ffffff', x, 2.35, 3.03); add(K.box(1.25, 1.45, 0.12), K.glow('#8fd3ff', 0.35), x, 2.35, 3.05) })
        ;[-1.3, 1.3].forEach(z => add(K.box(0.1, 1.5, 1.1), K.glow('#8fd3ff', 0.35), 4.5, 2.4, z))
        ;[-1.3, 1.3].forEach(z => add(K.box(0.1, 1.5, 1.1), K.glow('#8fd3ff', 0.35), -4.5, 2.4, z))
        // cupola with a bell light
        add(K.box(1.3, 1.1, 1.3), '#fff3dc', 0, 6.5, 0); add(K.cone(1.1, 1.1, 4), RED, 0, 7.6, 0).rotation.y = Math.PI / 4
        add(K.ico(0.28), K.glow(GOLD, 0.9), 0, 6.6, 0.68)
        // giant book stack
        const st = K.grp(g, 5.4, 0.1, -0.2, 0.5)
        const stack = [[2.7, 0.6, 1.9, 0, 0], [2.3, 0.5, 1.7, 0.35, 1], [2.0, 0.45, 1.5, -0.3, 2], [1.6, 0.4, 1.2, 0.6, 3]]
        let y = 0
        stack.forEach(s => {
          const bk = K.grp(st, 0, y + s[1] / 2, 0, s[3])
          K.add(bk, K.box(s[0], s[1], s[2]), BOOKS[s[4]], 0, 0, 0)
          K.add(bk, K.box(s[0] - 0.12, s[1] - 0.16, s[2] + 0.04), BODY, 0.06, 0, 0.0)
          y += s[1]
        })
        const lean = K.grp(st, -1.8, 1.05, 0.5, 0.2); lean.rotation.z = 0.28
        K.add(lean, K.box(0.5, 2.2, 1.6), '#3fb5a0', 0, 0, 0); K.add(lean, K.box(0.4, 2.05, 1.5), BODY, 0.1, 0, 0)
        // reading bench with a book and a lamp
        const bn = bench(g, -5.6, 1.2, Math.PI / 2 + 0.2)
        K.add(bn, K.box(0.7, 0.08, 0.5), RED, 0.3, 0.6, 0).rotation.y = 0.3
        lamp(g, -6.6, 3.2)
      },
    })
    addCollidersLocal(def, [[-3.7, BZ, 3.0], [0, BZ, 3.0], [3.7, BZ, 3.0], [5.4, -0.2, 1.8], [-5.6, 1.2, 1.0], [-5.6, 2.2, 1.0], [-6.6, 3.2, 0.3]])

    const pts = route(dk.d.x, dk.d.z, ...toWorld(def, 0, 4.9)) || [[dk.d.x, dk.d.z], toWorld(def, 0, 4.9)]
    const dots = layPath(pts)
    dress({ x: 264, z: -72 }, { seed: 321, rad: 30, flowerClumps: 26, palms: 7, rocks: 4, path: dots, keepOut: [dk.d.x, dk.d.z] })
  }

  // =================================================================================================
  // Lighthouse Isle: striped tower, rotating lamp, keeper's hut
  // =================================================================================================
  const beams = []
  function lighthouseIsle() {
    const e = L.ENTRANCES.find(q => q.id === 'about'), dk = dockOf('lighthouse')
    const ry0 = Math.atan2(dk.d.x - e.x, dk.d.z - e.z)
    // keeper's hut candidates in local coordinates (beside and behind the tower)
    const huts = [[-6.5, -7.5], [6.5, -7.5], [-8, -3], [8, -3], [0, -10]]
    let ry = ry0, hut = null
    search: for (const dr of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.4, -2.4, 3.1]) {
      const d = { x: e.x, z: e.z, ry: ry0 + dr }
      for (const h of huts) { const w = toWorld(d, h[0], h[1]); if (free(w[0], w[1], 3.4, true)) { ry = ry0 + dr; hut = h; break search } }
    }
    const def = { x: e.x, z: e.z, ry }
    G.world.addEntrance({
      id: 'about', name: e.name, sub: e.sub, to: e.to, x: e.x, z: e.z, ry, kind: 'lighthouse', tagY: 20.5, collider: true, colliderR: 3.0,
      build(g) {
        const add = (geo, c, x, y, z, o) => K.add(g, geo, c, x, y, z, o)
        add(K.cyl(3.5, 3.9, 0.9, 12), '#c9ccd6', 0, 0.4, 0)
        let y = 0.85
        for (let i = 0; i < 5; i++) {
          const r0 = 2.55 - i * 0.17, r1 = r0 - 0.17
          add(K.cyl(r1, r0, 2.6, 14), i % 2 ? RED : BODY, 0, y + 1.3, 0); y += 2.6
        }
        const tr = yy => 2.55 - ((yy - 0.85) / 13) * 0.85
        ;[4.2, 7.2, 10.3].forEach(yy => { const rr = tr(yy); add(K.box(0.7, 0.9, 0.3), '#8fd3ff', 0, yy, rr - 0.05); add(K.box(0.9, 1.1, 0.2), DARK, 0, yy, rr - 0.12) })
        add(K.box(1.2, 2.1, 0.5), WOOD, 0, 1.9, tr(1.9) - 0.05)
        add(K.box(1.6, 0.25, 0.7), DARK, 0, 3.0, tr(3.0) - 0.05)
        // gallery
        add(K.cyl(2.35, 2.2, 0.3, 14), DARK, 0, y + 0.15, 0)
        const ry2 = y + 0.3
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; add(K.cyl(0.05, 0.05, 0.75, 5), '#cfd3de', Math.cos(a) * 2.25, ry2 + 0.37, Math.sin(a) * 2.25) }
        add(K.torus(2.25, 0.06, 5, 24), '#cfd3de', 0, ry2 + 0.75, 0).rotation.x = Math.PI / 2
        // lantern room
        add(K.cyl(1.2, 1.2, 1.7, 10), K.mat('#ffe9a8', { em: '#ffd166', ei: 0.7, opacity: 0.88 }), 0, ry2 + 0.85, 0).castShadow = false
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; add(K.cyl(0.07, 0.07, 1.8, 5), DARK, Math.cos(a) * 1.22, ry2 + 0.9, Math.sin(a) * 1.22) }
        add(K.cyl(1.5, 1.5, 0.2, 10), DARK, 0, ry2 + 1.8, 0)
        add(K.cone(1.7, 1.5, 10), RED, 0, ry2 + 2.65, 0)
        add(K.ico(0.25), K.glow(GOLD, 0.8), 0, ry2 + 3.5, 0)
        add(K.cyl(0.04, 0.04, 0.8, 4), DARK, 0, ry2 + 3.7, 0)
        // lamp + beams
        const lampG = K.grp(g, 0, ry2 + 0.9, 0)
        const core = new THREE.Mesh(K.ico(0.5), K.glow('#fff3b0', 2.2)); lampG.add(core)
        const halo = new THREE.Mesh(K.ico(1.0, 1), new THREE.MeshBasicMaterial({ color: '#fff1b0', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }))
        lampG.add(halo)
        // beam: an open cone along +x whose vertex colour fades to black at the far end (additive blending)
        const cg = new THREE.ConeGeometry(3.4, 40, 14, 1, true); cg.translate(0, -20, 0); cg.rotateZ(Math.PI / 2)
        const cp = cg.attributes.position, cc = []
        for (let i = 0; i < cp.count; i++) { const f = 0.15 * Math.pow(1 - Math.min(1, cp.getX(i) / 40), 1.3); cc.push(f, f * 0.95, f * 0.7) }
        cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3))
        const bm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
        const b1 = new THREE.Mesh(cg, bm), b2 = new THREE.Mesh(cg, bm)
        b1.rotation.z = -0.06; b2.rotation.set(0, Math.PI, -0.06)
        b1.frustumCulled = b2.frustumCulled = false
        lampG.add(b1, b2)
        beams.push(lampG)
        // rocks at the foot
        ;[[3.8, -3.5, 0.9], [-4.4, -2.6, 0.7], [1.5, -5, 0.6]].forEach((q, i) => K.rock(g, q[0], 0.1, q[1], q[2] * NS * 0.8, i * 0.37))
        // keeper's hut
        if (hut) {
          const h = K.grp(g, hut[0], 0.1, hut[1], Math.atan2(-hut[0], -hut[1]) + Math.PI)
          K.add(h, K.box(4.2, 0.5, 3.6), '#d7cdb9', 0, 0, 0)
          K.add(h, K.box(3.9, 2.3, 3.3), '#fff3dc', 0, 1.4, 0)
          K.add(h, K.cone(3.3, 1.7, 4), RED, 0, 3.4, 0).rotation.y = Math.PI / 4
          K.add(h, K.box(0.6, 1.3, 0.6), '#c9ccd6', 1.1, 3.9, -0.6)
          K.add(h, K.box(0.8, 1.5, 0.1), WOOD, 0, 1.2, 1.67)
          ;[-1.3, 1.3].forEach(x => { K.add(h, K.box(0.7, 0.7, 0.1), K.glow('#8fd3ff', 0.35), x, 1.7, 1.67) })
          K.add(h, K.box(0.14, 0.14, 1.7), BODY, 1.8, 0.6, 2.3)
          // barrels
          ;[[2.9, 1.6], [3.5, 0.6], [2.7, 0.4]].forEach(b => K.add(h, K.cyl(0.4, 0.4, 0.8, 8), WOOD, b[0], 0.4, b[1]))
        }
        lamp(g, 5.6, 3.6)
      },
    })
    const w = hut ? toWorld(def, hut[0], hut[1]) : null
    if (w) G.addCollider(w[0], w[1], 2.6)
    addCollidersLocal(def, [[5.6, 3.6, 0.3]])
    const goal = toWorld(def, 0, 5.2)
    const pts = route(dk.d.x, dk.d.z, goal[0], goal[1]) || [[dk.d.x, dk.d.z], goal]
    const dots = layPath(pts)
    dress({ x: 253, z: 105 }, { seed: 654, rad: 26, flowerClumps: 20, palms: 6, rocks: 5, path: dots, keepOut: [dk.d.x, dk.d.z] })
  }

  studyIsle()
  lighthouseIsle()

  // ---- name tags readable from the sea; hidden up close, where the entrance tags take over ----
  const tags = [
    { id: 'isle-study', x: 264, z: -72, y: 12, text: 'Study Isle' },
    { id: 'isle-lighthouse', x: 253, z: 105, y: 26, text: 'Lighthouse Isle' },
  ].map(t => ({ t, h: G.ui.label3d(t.id, { x: t.x, y: t.y, z: t.z, text: t.text, sub: '', scene: 'island', max: 440, cls: 'isle' }), hidden: false }))
  G.addUpdater(dt => {
    for (let i = 0; i < beams.length; i++) beams[i].rotation.y += dt * 0.55
    const p = G.player
    for (let i = 0; i < tags.length; i++) {
      const o = tags[i], far = Math.hypot(p.x - o.t.x, p.z - o.t.z) > 85
      if (far === o.hidden) { o.hidden = !far; o.h.set({ scene: far ? 'island' : 'none' }) }
    }
  })
}
