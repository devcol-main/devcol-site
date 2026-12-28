// F only: one lap by boat round the player's own island against recorded laps. A lap is a list of positions, so nobody has to be online.
import { THREE, U, Bag, sph, cap, torus, cyl } from './art.js'
import { SEA, landR } from './plan.js'
import { shore } from './terra.js'
export const GATES = 10, HALF = 2.9
const A0 = -1.0, ang = i => A0 + i / GATES * 6.28319, out = i => 11.3 + 3.4 * Math.sin(i * 2.4)
export const gate = i => { const a = ang(i % GATES), r = landR(a) + out(i % GATES); return [Math.cos(a) * r, Math.sin(a) * r, a] }
export function drive(b, steer, brake, dt, top = 7.4) { // the same rules for the player and the practice lap
  const v = (brake ? 2.4 : top) - Math.abs(steer) * 1.5; b.v += (v - b.v) * (1 - Math.exp(-1.6 * dt)); b.h += steer * 1.75 * dt * (0.35 + 0.65 * Math.min(1, b.v / 7)); b.x += Math.sin(b.h) * b.v * dt; b.z += Math.cos(b.h) * b.v * dt
  const d = shore(b.x, b.z), l = Math.hypot(b.x, b.z); if (d < 5.9) { const k = (5.9 - d) / l; b.x += b.x * k; b.z += b.z * k; b.v *= Math.exp(-3 * dt) } else if (d > 20) { const k = (20 - d) / l; b.x += b.x * k; b.z += b.z * k; b.v *= Math.exp(-3 * dt) }
}
const turn = (b, x, z) => { const a = Math.atan2(x - b.x, z - b.z) - b.h; return Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 2.4)) }
const startOf = () => { const [x, z, a] = gate(0), h = Math.atan2(-Math.sin(a), Math.cos(a)); return { x: x - Math.sin(h) * 5, z: z - Math.cos(h) * 5, h, v: 0 } }
const through = (b, i) => { const [x, z, a] = gate(i), u = (b.x - x) * Math.cos(a) + (b.z - z) * Math.sin(a), w = -(b.x - x) * Math.sin(a) + (b.z - z) * Math.cos(a); return Math.abs(u) < HALF && Math.abs(w) < 0.9 }
export function practice(top = 6.7) { const b = startOf(), log = []; let n = 0, t = 0; while (n <= GATES && t < 120) { if (Math.round(t * 60) % 6 === 0) log.push([b.x, b.z, b.h].map(v => +v.toFixed(2))); const [x, z] = gate(n); drive(b, turn(b, x, z), false, 1 / 60, top); if (through(b, n)) n++; t += 1 / 60 } return { t: +t.toFixed(2), log } }
export const sane = r => (r && Number.isFinite(r.t) && r.t > 5 && r.t < 600 && Array.isArray(r.log) && r.log.length < 6100 && r.log.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)) ? r : null)

export function race(X, root, mat, ghostMat, boatGeo, C, o) { // o: best() -> record, finished(record, isBest), quit()
  const g = new THREE.Group(); g.visible = false; root.add(g)
  const mk = m => { const b = new THREE.Mesh(boatGeo, m); g.add(b); return b }, mine = mk(mat), ghost = mk(ghostMat)
  const buoy = new Bag(); buoy.put(sph(0.42, 14, 10), C.red, 0, 0.1, 0); buoy.put(torus(0.4, 0.06, 5, 20), '#fbf9f3', 0, 0.12, 0, { r: [1.57, 0, 0] }); buoy.put(cap(0.04, 0.9, 2, 6), '#2a2826', 0, 0.8, 0); buoy.put(sph(0.12, 8, 6), '#ffd9a0', 0, 1.35, 0, { glow: 1.1 })
  const buoys = new THREE.InstancedMesh(buoy.geo(), mat, GATES * 2); buoys.frustumCulled = false; g.add(buoys)
  const next = new THREE.Group(), hoop = new THREE.Mesh(new THREE.TorusGeometry(HALF, 0.09, 6, 40, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true, opacity: 0.9 })); next.add(hoop); g.add(next)
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5).rotateX(-Math.PI / 2).translate(0, 0, -1.9), new THREE.ShaderMaterial({ uniforms: { uT: U.uT, k: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p=vec2(position.x,-position.z-(-.6)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform float uT,k; void main(){ float d=p.y, w=.42+d*.24, e=abs(abs(p.x)-w), a=smoothstep(.2,.04,e)*(.75+.25*sin(d*7.+uT*9.))+.22*smoothstep(w,w*.3,abs(p.x)); gl_FragColor=vec4(vec3(1.),a*smoothstep(-.2,.3,d)*smoothstep(4.6,1.,d)*k*.8); }' })); g.add(wake)
  let on = false, b = null, n = 0, t = 0, wait = 0, log = [], rival = null, input = [0, 0], over = null; const M = new THREE.Matrix4(), cam = new THREE.Vector3(), look = new THREE.Vector3()
  const pose = (m, x, z, h, T, tilt = 0) => { m.position.set(x, SEA + 0.34 + Math.sin(T * 1.7 + x) * 0.05, z); m.rotation.set(Math.sin(T * 1.3) * 0.02, h, tilt) }
  const mark = () => { const [x, z, a] = gate(n); next.position.set(x, SEA + 0.15, z); next.rotation.y = -a; next.visible = n <= GATES }
  const at = (r, s) => { const l = r.log, f = Math.min(l.length - 1, Math.max(0, s) * 10), i = Math.floor(f), j = Math.min(l.length - 1, i + 1), k = f - i; return [l[i][0] + (l[j][0] - l[i][0]) * k, l[i][1] + (l[j][1] - l[i][1]) * k, l[i][2] + (l[j][2] - l[i][2]) * k] }
  return {
    get on() { return on }, get state() { return { n, t, wait, over, b, rival } }, next: () => gate(n % GATES), steer(v) { input[0] = v }, brake(v) { input[1] = v ? 1 : 0 },
    start(r) { rival = r; for (let i = 0; i < GATES; i++) { const [x, z, a] = gate(i); for (const s of [0, 1]) { const q = s ? HALF + 0.3 : -HALF - 0.3; buoys.setMatrixAt(i * 2 + s, M.makeTranslation(x + Math.cos(a) * q, SEA + 0.1, z + Math.sin(a) * q)) } } buoys.instanceMatrix.needsUpdate = true; b = startOf(); n = 0; t = 0; wait = 3; log = []; over = null; input = [0, 0]; on = true; g.visible = true; mark(); cam.set(b.x - Math.sin(b.h) * 9, 3.4, b.z - Math.cos(b.h) * 9) },
    stop() { on = false; g.visible = false; X.chase = null },
    tick(dt, T) {
      if (!on) return
      if (wait > 0) wait -= dt; else if (!over) { let k = dt; while (k > 0) { const h = Math.min(k, 1 / 60); if (log.length <= t * 10) log.push([b.x, b.z, b.h].map(v => +v.toFixed(2))); drive(b, input[0], input[1], h); t += h; k -= h; if (through(b, n)) { n++; mark(); if (n > GATES) { over = { t: +t.toFixed(2), log }; o.finished(over); break } } } } else drive(b, turn(b, ...gate(n % GATES)) * 0.6, true, dt)
      pose(mine, b.x, b.z, b.h, T, -input[0] * 0.12); const [x, z, h] = at(rival, t); ghost.visible = Math.hypot(x - b.x, z - b.z) > 1.2; pose(ghost, x, z, h, T + 2); wake.position.set(b.x, SEA + 0.1, b.z); wake.rotation.y = b.h; wake.material.uniforms.k.value = Math.min(1, b.v / 6)
      const P = X.player; P.group.position.copy(mine.position); P.group.position.y += 0.02; P.group.position.x -= Math.sin(b.h) * 0.3; P.group.position.z -= Math.cos(b.h) * 0.3; P.group.rotation.y = b.h; P.sit(T)
      const k = 1 - Math.exp(-3.2 * dt), wide = innerWidth / innerHeight < 0.8 ? 1.25 : 1; look.set(b.x - Math.sin(b.h) * 9 * wide, 3.4 * wide, b.z - Math.cos(b.h) * 9 * wide); cam.lerp(look, k); look.set(b.x + Math.sin(b.h) * 4, 0, b.z + Math.cos(b.h) * 4); X.chase = { pos: cam, look }
    },
  }
}
