// F only: land the player can shape. Data is one level (0..3) and one water flag per 1 m cell, plus the island size.
// The picture is a smooth height field read from those cells, so corners come out round and no block shows.
import { THREE, U, col, shader, END, smooth } from './art.js'
import { SEA, GROW, landR } from './plan.js'
export const HX = 21, HZ = 19, H = 0.8, TOP = 3, SIZES = [0, 1.5, 3], BUDGET = [120, 160, 200]
const W = HX * 2 + 1, D = HZ * 2 + 1, SUB = 4, NX = (W - 1) * SUB + 1, NZ = (D - 1) * SUB + 1, at = (x, z) => (z + HZ) * W + x + HX
const inside = (x, z) => Math.abs(x) <= HX && Math.abs(z) <= HZ
const wob = a => (Math.sin(a * 7 + 1) + Math.sin(a * 11)) * 0.175
export const shore = (x, z) => { const a = Math.atan2(z, x), d = Math.hypot(x, z) - landR(a); return d - wob(a) * smooth(-1.5, 0.5, d) } // metres past the edge of the land

export function terra(scene, grass, rings, start) {
  const lvl = new Int8Array(W * D), wet = new Uint8Array(W * D), run = new Float32Array(W * D); let size = 0
  const ringC = rings.map(q => col(q[2])), earth = col('#c2a374')
  const profile = d => { if (d <= rings[0][0]) return 0; for (let i = 1; i < rings.length; i++) if (d < rings[i][0]) { const k = (d - rings[i - 1][0]) / (rings[i][0] - rings[i - 1][0]); return rings[i - 1][1] + (rings[i][1] - rings[i - 1][1]) * k } return rings[rings.length - 1][1] - 0.4 }
  const tint = (d, c) => { let i = 1; while (i < rings.length - 1 && d > rings[i][0]) i++; const k = Math.max(0, Math.min(1, (d - rings[i - 1][0]) / (rings[i][0] - rings[i - 1][0]))); return c.copy(ringC[i - 1]).lerp(ringC[i], k) }
  // Cells are read through a soft 3 by 3 brush (quadratic B-spline), which is what rounds the corners. `eff` is the water including the mouth.
  const eff = new Uint8Array(W * D), calm = new Uint8Array(W * D), w3 = new Float32Array(9), i3 = new Int32Array(9)
  function near(x, z, all) { // fills the nine cells and weights; true when all nine are alike
    const i = Math.round(x), j = Math.round(z), u = x - i, v = z - j; if (Math.abs(i) >= HX || Math.abs(j) >= HZ) { i3.fill(0); w3.fill(0); return true }
    const c = at(i, j); i3[4] = c; if (calm[c] && !all) return true
    const a = [0.5 * (0.5 - u) ** 2, 0.75 - u * u, 0.5 * (0.5 + u) ** 2], b = [0.5 * (0.5 - v) ** 2, 0.75 - v * v, 0.5 * (0.5 + v) ** 2]
    for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) { i3[q * 3 + p] = c + (q - 1) * W + p - 1; w3[q * 3 + p] = a[p] * b[q] } return false
  }
  const rise = (x, z) => { if (near(x, z)) return lvl[i3[4]] * H; let h = 0; for (let n = 1; n <= TOP; n++) { let f = 0; for (let k = 0; k < 9; k++) if (lvl[i3[k]] >= n) f += w3[k]; if (!f) break; h += smooth(0.26, 0.74, f) } return h * H }
  const water = (x, z) => { if (near(x, z)) return eff[i3[4]]; let f = 0; for (let k = 0; k < 9; k++) if (eff[i3[k]]) f += w3[k]; return f }
  // water keeps to the level of the wet cells: it neither climbs the cliff beside it nor hangs over the edge
  const brim = (x, z) => { if (near(x, z)) return lvl[i3[4]] * H; let m = 0, h = 0; for (let k = 0; k < 9; k++) if (eff[i3[k]]) m += w3[k]; for (let n = 1; n <= TOP; n++) { let f = 0; for (let k = 0; k < 9; k++) if (eff[i3[k]] && lvl[i3[k]] >= n) f += w3[k]; h += smooth(0.26, 0.74, f / (m || 1)) } return h * H }
  function settle() { // a river that reaches the sand runs on into the sea by itself
    eff.set(wet); const q = []; for (let z = 1 - HZ; z < HZ; z++) for (let x = 1 - HX; x < HX; x++) if (wet[at(x, z)] && shore(x, z) > -0.9) q.push([x, z])
    for (let i = 0; i < q.length; i++) { const [x, z] = q[i], d = shore(x, z); if (d > 4.6) continue; let best = null, m = d + 0.3; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + u, b = z + v, e = shore(a, b); if (Math.abs(a) < HX && Math.abs(b) < HZ && e > m) { m = e; best = [a, b] } } if (best && !eff[at(...best)]) { eff[at(...best)] = 1; q.push(best) } }
    for (let z = 1 - HZ; z < HZ; z++) for (let x = 1 - HX; x < HX; x++) { const c = at(x, z); let same = 1; for (let v = -1; v < 2 && same; v++) for (let u = -1; u < 2; u++) { const k = c + v * W + u; if (lvl[k] !== lvl[c] || eff[k] !== eff[c]) { same = 0; break } } calm[c] = same }
  }

  // ---- meshes ----
  const pos = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3), color = new Float32Array(NX * NZ * 3), fx = new Float32Array(NX * NZ * 4), far = new Float32Array(NX * NZ), low = new Float32Array(NX * NZ), idx = []
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; pos[k * 3] = i / SUB - HX; pos[k * 3 + 2] = j / SUB - HZ; if (i && j) { const a = k - NX - 1, b = k - NX, c = k - 1; idx.push(a, c, b, b, c, k) } }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', color, 3], ['fx', fx, 4]]) g.setAttribute(n, new THREE.BufferAttribute(a, s))
  const land = new THREE.Mesh(g, grass); land.receiveShadow = true; land.frustumCulled = false; scene.add(land)
  const wp = new Float32Array(NX * NZ * 3), wa = new Float32Array(NX * NZ * 4), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('wa', new THREE.BufferAttribute(wa, 4))
  const river = new THREE.Mesh(wg, shader('attribute vec4 wa; varying vec4 vA; void main(){ vA=wa; vec3 p=position; p.y+=.012*sin(p.x*2.1+uT*1.6)*cos(p.z*1.9-uT*1.2); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    `varying vec4 vA; void main(){ float e=vA.x, s=vA.y*1.35+uT*1.1*vA.w, fall=vA.z; vec3 c=mix(vec3(.36,.76,.8),vec3(.17,.55,.7),smoothstep(.3,.95,e));
      float n=vn(vec2(s,vW.x*2.3+vW.z*2.3))*vn(vec2(s*1.9+4.,vW.x*3.1-vW.z*3.1)); c=mix(c,vec3(1.),smoothstep(.4,.52,n)*.55*(.35+.65*vA.w)); float w=vn(vW.xz*3.+uT*.25); c=mix(c,vec3(1.),smoothstep(.44,.34,e+(w-.5)*.1)*.6);
      c=mix(c,mix(vec3(.62,.88,.92),vec3(1.),smoothstep(.35,.7,vn(vec2(vW.x*7.+vW.z*7.,vW.y*2.2+uT*4.)))),fall); c*=uTint; float al=1.-smoothstep(2.7,4.2,landSd(vW.xz)+(w-.5)*.8); ${END} gl_FragColor.a=al; }`, {}, { transparent: true }))
  river.frustumCulled = false; river.renderOrder = -1; river.visible = false; scene.add(river)

  function flow() { // steps to the sea for every water cell that is joined to it
    run.fill(-1); const q = []; for (let z = -HZ; z <= HZ; z++) for (let x = -HX; x <= HX; x++) if (eff[at(x, z)] && shore(x, z) > 0.2) { run[at(x, z)] = 0; q.push([x, z]) }
    for (let i = 0; i < q.length; i++) { const [x, z] = q[i]; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + u, b = z + v; if (inside(a, b) && eff[at(a, b)] && run[at(a, b)] < 0 && lvl[at(a, b)] >= lvl[at(x, z)]) { run[at(a, b)] = run[at(x, z)] + 1; q.push([a, b]) } } }
  }
  const c = new THREE.Color(), flip = (p, a, b, e, k) => Math.abs(p[a * 3 + 1] - p[k * 3 + 1]) < Math.abs(p[b * 3 + 1] - p[e * 3 + 1]) // cut each square along its flatter diagonal, so slopes have no teeth
  function build() {
    settle(); flow()
    for (let k = 0; k < NX * NZ; k++) {
      const x = pos[k * 3], z = pos[k * 3 + 2], d = shore(x, z), q = d < 0 ? rise(x, z) : 0, t = profile(d) + q, f = d < 5 ? water(x, z) : 0, cut = smooth(0.2, 0.62, f) * 0.62
      far[k] = d; low[k] = t; pos[k * 3 + 1] = t - cut; tint(d, c); if (cut > 0.02) c.lerp(earth, Math.min(1, cut * 3)); color[k * 3] = c.r; color[k * 3 + 1] = c.g; color[k * 3 + 2] = c.b
      fx[k * 4 + 3] = cut > 0.06 ? 0 : d <= -0.05 ? 1 : 0.35
      wp[k * 3] = x; wp[k * 3 + 1] = Math.max(SEA + 0.06, t - 0.2) - (f > 0 && d < 0 ? Math.max(0, q - brim(x, z)) : 0); wp[k * 3 + 2] = z; wa[k * 4] = f
      if (f > 0) { let s = 0, m = 0, r = 0; near(x, z, true); for (let n = 0; n < 9; n++) { const o = i3[n]; if (!eff[o]) continue; m += w3[n]; s += w3[n] * Math.max(0, run[o]); r += w3[n] * (run[o] >= 0) } wa[k * 4 + 1] = m ? s / m : 0; wa[k * 4 + 3] = m ? r / m : 0 }
    }
    const wi = [], ix = g.index.array
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, l = i ? k - 1 : k, r = i < NX - 1 ? k + 1 : k, u = j ? k - NX : k, v = j < NZ - 1 ? k + NX : k, gx = (pos[l * 3 + 1] - pos[r * 3 + 1]) * SUB / 2, gz = (pos[u * 3 + 1] - pos[v * 3 + 1]) * SUB / 2, q = 1 / Math.hypot(gx, 1, gz)
      nor[k * 3] = gx * q; nor[k * 3 + 1] = q; nor[k * 3 + 2] = gz * q; const st = Math.hypot((low[l] - low[r]) * SUB / 2, (low[u] - low[v]) * SUB / 2); fx[k * 4 + 2] = far[k] < -0.4 ? smooth(0.35, 0.95, st) : 0; wa[k * 4 + 2] = far[k] < -0.4 ? smooth(0.3, 1, Math.hypot((wp[l * 3 + 1] - wp[r * 3 + 1]) * SUB / 2, (wp[u * 3 + 1] - wp[v * 3 + 1]) * SUB / 2)) : 0
      if (i && j) { const a = k - NX - 1, b = k - NX, e = k - 1; if (Math.max(wa[k * 4], wa[a * 4], wa[b * 4], wa[e * 4]) > 0.12 && Math.min(far[k], far[a]) < 4.6) flip(wp, a, b, e, k) ? wi.push(a, e, k, a, k, b) : wi.push(a, e, b, b, e, k); const o = ((j - 1) * (NX - 1) + i - 1) * 6, s = flip(pos, a, b, e, k) ? [a, e, k, a, k, b] : [a, e, b, b, e, k]; for (let n = 0; n < 6; n++) ix[o + n] = s[n] }
    }
    for (const n in g.attributes) g.attributes[n].needsUpdate = true; for (const n in wg.attributes) wg.attributes[n].needsUpdate = true
    g.index.needsUpdate = true; wg.setIndex(wi); river.visible = wi.length > 0
  }
  g.setIndex(idx)

  const used = () => { let n = 0; for (let k = 0; k < lvl.length; k++) n += lvl[k] + wet[k]; return n }
  const T = {
    build, used, land, get size() { return size },
    // height of flat ground, or a reason why nothing can stand here
    y: (x, z) => rise(x, z), wetAt: water,
    flat(x, z) { if (shore(x, z) > -0.12) return '섬 끝이라 놓을 수 없습니다'; if (water(x, z) > 0.2) return '물 위에는 놓을 수 없습니다'; const y = rise(x, z) / H; return Math.abs(y - Math.round(y)) > 0.02 ? '비탈에는 놓을 수 없습니다' : '' },
    save() { const l = [], w = []; for (let z = -HZ; z <= HZ; z++) for (let x = -HX; x <= HX; x++) { if (lvl[at(x, z)]) l.push([x, z, lvl[at(x, z)]]); if (wet[at(x, z)]) w.push([x, z]) } return { size, l, w } },
    load(s) { lvl.fill(0); wet.fill(0); T.resize(s.size); for (const [x, z, n] of s.l) if (inside(x, z)) lvl[at(x, z)] = Math.max(0, Math.min(TOP, n | 0)); for (const [x, z] of s.w) if (inside(x, z)) wet[at(x, z)] = 1; settle() },
    resize(n) { size = Math.max(0, Math.min(SIZES.length - 1, n | 0)); GROW.v = U.uGrow.value = SIZES[size] },
    // one cell, one step. '' when done, 'same' when there was nothing to do
    edit(tool, x, z) {
      if (!inside(x, z)) return '섬 밖입니다'; const k = at(x, z), d = shore(x, z), full = used() >= BUDGET[size]
      if (tool === 'up') { if (d > -1.3) return '바닷가 바로 옆은 올릴 수 없습니다'; if (wet[k]) return '물길을 먼저 메우세요'; if (lvl[k] >= TOP) return `${TOP}단까지 올릴 수 있습니다`; if (full) return '더 고칠 수 있는 칸이 없습니다'; lvl[k]++ }
      else if (tool === 'down') { if (!lvl[k]) return 'same'; lvl[k]-- }
      else if (tool === 'river') { if (d > 2.4) return '여기는 바다입니다'; if (wet[k]) return 'same'; if (full) return '더 고칠 수 있는 칸이 없습니다'; wet[k] = 1 }
      else { if (!wet[k]) return 'same'; wet[k] = 0 }
      settle(); return ''
    },
  }
  T.load(start); return T
}
