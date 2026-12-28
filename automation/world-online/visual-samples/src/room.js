// F only: the inside of the house. A cutaway room: the walls between the camera and the furniture step aside.
import { THREE, U, Bag, rng, vary, cap, sph, cyl, rbox, lathe, blob, frame, plate, torus } from './art.js'
import { win } from './life.js'
export const RW = 7, RD = 6, RH = 2.75
const INK = '#2a2826', PAPER = '#fbf9f3', PAPER2 = '#eae5d9', WOOD = '#c39a6d', WOODL = '#dcb88c', WOODD = '#8d6a4b'
export const WALLS = [['크림', '#fff6e4'], ['살구', '#f7d9c0'], ['하늘', '#cfe0e4'], ['풀빛', '#d5dfbf']], FLOORS = [['밝은 나무', '#ffffff'], ['짙은 나무', '#b58a68'], ['회색 나무', '#cfcdc6']]
export const ROOM_KINDS = {
  bed: { name: '침대', max: 2, foot: [0, 1.6, 2.2] }, sofa: { name: '소파', max: 3, foot: [0, 1.9, 0.95] }, table: { name: '탁자', max: 3, foot: [0, 1.8, 0.9] }, chair: { name: '의자', max: 6, foot: [0, 0.7, 0.7], again: 1 },
  shelf: { name: '책장', max: 4, foot: [0, 1.5, 0.45] }, lamp: { name: '스탠드', max: 4, foot: [0, 0.6, 0.6] }, plant: { name: '화분', max: 6, foot: [0, 0.6, 0.6] }, rug: { name: '러그', max: 3, foot: [0, 1.9, 1.9], under: 1 },
}
export const ROOM_START = [{ k: 'bed', x: -2.5, z: -1.75, q: 0 }, { k: 'shelf', x: -0.75, z: -2.75, q: 0 }, { k: 'rug', x: 0.75, z: 0.25, q: 0 }, { k: 'sofa', x: 1.75, z: -2.25, q: 0 }, { k: 'table', x: 0.75, z: 0.25, q: 0 }, { k: 'chair', x: -0.75, z: 0.25, q: 6 }, { k: 'lamp', x: 3, z: -2.5, q: 0 }, { k: 'plant', x: -3, z: 2.5, q: 0 }].map(i => ({ ...i, v: 0 }))
export const inRoom = (x, z) => (Math.abs(x) > RW / 2 + 0.01 || Math.abs(z) > RD / 2 + 0.01 ? '벽에 닿습니다' : '')
export const DOOR = [2, 2.3, 1.5, 1.4, 0] // kept clear

export const EXTRA = {
  bed(b, C) {
    b.put(rbox(1.56, 0.22, 2.12, 0.09, 3), WOOD, 0, 0.2, 0); for (const x of [-0.68, 0.68]) for (const z of [-0.95, 0.95]) b.put(cyl(0.06, 0.05, 0.14, 8), WOODD, x, 0.06, z)
    b.put(rbox(1.6, 0.95, 0.14, 0.13, 4), WOODL, 0, 0.6, -1.02); b.put(rbox(1.46, 0.24, 1.98, 0.11, 4), PAPER, 0, 0.4, 0.02)
    b.put(rbox(1.56, 0.24, 1.36, 0.115, 4), C.sofa[0], 0, 0.45, 0.36, { to: C.sofa[1] }); b.put(rbox(1.58, 0.13, 0.32, 0.06, 3), PAPER, 0, 0.53, -0.28); for (const x of [-0.37, 0.37]) b.put(rbox(0.62, 0.2, 0.42, 0.1, 4), PAPER2, x, 0.58, -0.72, { to: PAPER, r: [0.22, 0, 0] })
  },
  shelf(b, C) {
    const r = rng(12); b.put(rbox(1.5, 0.09, 0.42, 0.035, 2), WOODD, 0, 0.05, 0); for (const x of [-0.71, 0.71]) b.put(rbox(0.08, 1.75, 0.42, 0.035, 2), WOOD, x, 0.9, 0); b.put(rbox(1.36, 1.68, 0.05, 0.02, 1), WOODL, 0, 0.9, -0.18); for (const y of [0.1, 0.65, 1.2, 1.75]) b.put(rbox(1.44, 0.07, 0.42, 0.03, 2), WOOD, 0, y, 0)
    const ink = [C.sofa[0], '#e2b978', PAPER2, '#b9634c', '#6f8f68', '#4d6a8c']
    for (const y of [0.14, 0.69, 1.24]) { let x = -0.62; const end = y === 0.69 ? 0.1 : 0.55; while (x < end) { const w = 0.07 + r() * 0.05, h = 0.3 + r() * 0.12; b.put(rbox(w, h, 0.26, 0.012, 1), vary(ink[(r() * 6) | 0], r, 0.01, 0.04, 0.04), x + w / 2, y + h / 2, 0.03, { r: [0, 0, r() < 0.12 ? -0.14 : 0] }); x += w + 0.012 } }
    b.put(lathe([[0.1, 0], [0.13, 0.1], [0.1, 0.2], [0.06, 0.24], [0.075, 0.27]], 16), PAPER, 0.4, 0.69, 0.03); b.put(lathe([[0.13, 0], [0.15, 0.14], [0.12, 0.14]], 14), C.red, -0.35, 1.79, 0); for (let i = 0; i < 6; i++) b.put(sph(0.09, 7, 5), C.leaf1[i % 2], -0.35 + Math.cos(i) * 0.1, 1.98 + (i % 3) * 0.05, Math.sin(i) * 0.1)
  },
  plant(b, C) { b.put(lathe([[0.17, 0], [0.24, 0.06], [0.26, 0.32], [0.21, 0.34], [0.19, 0.28]], 20), PAPER, 0, 0, 0); for (let i = 0; i < 7; i++) b.put(sph(0.17, 9, 7), C.palm[i % 2], Math.cos(i * 0.9) * 0.16, 0.56 + (i % 3) * 0.15, Math.sin(i * 0.9) * 0.16, { s: [0.62, 1.45, 0.62], r: [Math.sin(i * 0.9) * 0.5, 0, -Math.cos(i * 0.9) * 0.5] }) },
}

export function room(mat, wallMat, floorMat, C) {
  const root = new THREE.Group(), walls = [], r = rng(33)
  const f = new Bag({ ao: 0.12 }), n = 12, d = RD / n; for (let i = 0; i < n; i++) { const cut = -RW / 2 + 1.6 + ((i * 2.3) % 4.2); for (const [a, b] of [[-RW / 2, cut], [cut, RW / 2]]) f.put(rbox(b - a - 0.012, 0.1, d - 0.012, 0.018, 1), vary('#e3c193', r, 0.006, 0.05, 0.03), (a + b) / 2, -0.05, -RD / 2 + (i + 0.5) * d) }
  const F = f.mesh(floorMat, root, false); F.receiveShadow = true
  const s = new Bag({ ao: 0.2 }); s.put(rbox(RW + 0.5, 0.5, RD + 0.5, 0.2, 4), PAPER2, 0, -0.36, 0); s.mesh(mat, root, false)
  for (const [ry, len, off, kind] of [[0, RW, RD / 2, 'back'], [Math.PI / 2, RD, RW / 2, 'left'], [-Math.PI / 2, RD, RW / 2, 'right'], [Math.PI, RW, RD / 2, 'front']]) {
    const g = new THREE.Group(), w = new Bag(), t = new Bag({ ao: 0.1 }); g.rotation.y = ry
    w.put(rbox(len + 0.36, RH, 0.18, 0.07, 2), '#ffffff', 0, RH / 2, -off - 0.09)
    t.put(rbox(len, 0.72, 0.05, 0.02, 1), PAPER, 0, 0.36, -off + 0.02); for (let x = -len / 2 + 0.5; x < len / 2; x += 0.5) t.put(rbox(0.018, 0.6, 0.014, 0.005, 1), PAPER2, x, 0.38, -off + 0.05); t.put(rbox(len, 0.07, 0.09, 0.03, 2), WOODL, 0, 0.74, -off + 0.04); t.put(rbox(len, 0.12, 0.08, 0.03, 2), WOODL, 0, 0.06, -off + 0.04); t.put(rbox(len + 0.4, 0.12, 0.26, 0.05, 2), WOODL, 0, RH, -off - 0.07)
    if (kind === 'front') { t.put(plate(1.16, 2.06, 0.3, 0.14, 0.04), INK, -DOOR[0], 1.04, -off + 0.02); t.put(plate(0.96, 1.88, 0.2, 0.12, 0.04), WOODL, -DOOR[0], 0.98, -off + 0.08); t.put(sph(0.06, 10, 8), C.red, -DOOR[0] + 0.34, 0.95, -off + 0.19); win(t, 1.4, 1.62, -off - 0.02, 0.95, C, false) } else for (const x of kind === 'back' ? [-1.9, 1.75] : [-0.2]) win(t, x, 1.68, -off - 0.02, kind === 'back' ? 1.05 : 1.25, C, false)
    if (kind === 'back') { t.put(frame(0.72, 0.56, 0.06, 0.06, 0.05, 0.02, 2), WOODD, -0.1, 2.0, -off + 0.04); t.put(plate(0.62, 0.46, 0.04, 0.02), '#a9cbd0', -0.1, 2.0, -off + 0.03); t.put(sph(0.2, 12, 6), C.leaf1[0], -0.18, 1.8, -off + 0.05, { s: [1.3, 0.6, 0.12] }); t.put(sph(0.07, 10, 6), '#f3c95c', 0.08, 2.1, -off + 0.05, { s: [1, 1, 0.2] }) }
    w.mesh(wallMat, g, false); t.mesh(mat, g, false); root.add(g); walls.push([g, Math.sin(ry) * -off, Math.cos(ry) * -off])
  }
  const p = []; for (let x = -3; x <= 3; x++) p.push(x + (RW % 2 ? 0.5 : 0), 0.012, -RD / 2, x + (RW % 2 ? 0.5 : 0), 0.012, RD / 2); for (let z = -2; z <= 2; z++) p.push(-RW / 2, 0.012, z, RW / 2, 0.012, z)
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p.filter((_, i) => Math.abs(p[i - i % 6]) <= RW / 2 + 0.01), 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, toneMapped: false })); grid.visible = false; root.add(grid)
  const v = new THREE.Vector3()
  return { root, grid, tick(cam) { v.copy(cam.position).sub(root.position); for (const [g, x, z] of walls) g.visible = v.x * x + v.z * z < (x * x + z * z) + 0.2 } }
}
