// How the personal island looks: rounded ink-and-paper shapes, drawn with the same helpers as the people (engine/person-shapes.js).
// Two versions of one design: `plain` is every player's island, the other is the owner's (logo sculpture, crane, DevLog board,
// arcade cabinet). Designed in automation/world-online/visual-samples (d.js). Everything standing still is baked into a few
// vertex-coloured meshes with one shared material. Places and rules stay in isle.js.
import { THREE, PI, detail, col, smooth, two, dim, mix, cyl, sph, cap, torus, tube, rbox, lathe, weld, blob, extrude, rrect, frame, Bag } from '../engine/person-shapes.js'
import { personNight } from '../engine/person.js'

export const INK = '#2a2826', INK2 = '#3b3835', PAPER = '#fbf9f3', PAPER2 = '#eae5d9', PAPER3 = '#d9d2c3', WOOD = '#c08f5c', WOODL = '#dcb07a', WOODD = '#85603f', AMBER = '#ffb45c', RED = '#d2463f'
export const ROOFS = ['#3f8a83', '#c0604a', '#4a6399', '#d39c34', '#6a9458', '#8a70ac'], OWNER_ROOF = '#45413d'
const LEAF = [['#4f9a45', '#b4dc6c'], ['#3f8a55', '#9bd06c']], BLOOM = ['#ea92a6', '#ffdcdc'], PINE = ['#2f7a5c', '#84c088'], TRUNK = ['#7a5638', '#a67c52']
export const PLAZA = { x: 0, z: 5, r: 5.4 }
const sq = (x, z) => Math.pow(x ** 4 + z ** 4, 0.25)
const plazaR = (x, z) => sq(x - PLAZA.x, z - PLAZA.z)
export const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const vary = (c, r, h = 0.01, s = 0.05, l = 0.05) => col(c).clone().offsetHSL((r() - 0.5) * 2 * h, (r() - 0.5) * 2 * s, (r() - 0.5) * 2 * l)
export const plate = (w, h, r, d, bevel = 0.02) => extrude(rrect(w, h, r), d, bevel, 1, 6)
const prism = (w, h, d, bevel) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return extrude(s, d, bevel) }
const squircle = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > 1e-4) { const k = r / sq(x, z); p.setX(i, x * k); p.setZ(i, z * k) } } g.computeVertexNormals(); return g }

// ---- material. fx = glow, gloss, kind: 1 window (sky by day, lamplight at night), .7 grass, .5 sand and stones, .4 leaves ----
const PATH = [[0, 24, 0.5, 18], [0.5, 18, -0.2, 13], [-0.2, 13, 0, 9], [0, 1, 0.25, -4], [0.25, -4, 0, -10], [0.2, -3.4, 4, -5.2], [4, -5.2, 7.2, -5.6]]
const LAMPS = [[-6.3, 10.2], [6.3, 10.2], [-6.3, -0.4], [6.3, -0.4]]
const time = { value: 0 }
const f2 = v => v.toFixed(2)
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`
const POOL = `float pool(vec2 p){float s=0.;${[...LAMPS, [0, -8.6]].map(l => `{vec2 q=p-vec2(${f2(l[0])},${f2(l[1])});s+=exp(-dot(q,q)*.085);}`).join('')}return s;}
`
const GROUND = `uniform float uGrid; float sg(vec2 p,vec2 a,vec2 b){vec2 u=b-a;return distance(p,a+u*clamp(dot(p-a,u)/dot(u,u),0.,1.));}
float pathD(vec2 p){float d=99.;${PATH.map(s => `d=min(d,sg(p,vec2(${f2(s[0])},${f2(s[1])}),vec2(${f2(s[2])},${f2(s[3])})));`).join('')}return d;}
`
function material(ground, grid) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
  m.customProgramCacheKey = () => 'isle-art' + (ground ? 1 : 0)
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNight: personNight, uT: time, uGrid: { value: grid ? 1 : 0 } })
    s.vertexShader = 'attribute vec3 fx; varying vec3 vFx; varying vec3 vL; varying vec3 vP; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vFx=fx; vL=position;
      #ifdef USE_INSTANCING
      vP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
      vP=(modelMatrix*vec4(position,1.)).xyz;
      #endif
      if(fx.z>.3&&fx.z<.45){ float sw=.035*smoothstep(0.,2.5,position.y)+.012; transformed.x+=sin(uT*1.3+position.x*.6+position.z*.4)*sw; transformed.z+=cos(uT*1.05+position.x*.5+position.y*.3)*sw*.7; }`)
    s.fragmentShader = 'varying vec3 vFx; varying vec3 vL; varying vec3 vP; uniform float uNight,uT;\n' + NOISE + POOL + (ground ? GROUND : '') + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (ground ? `{ vec2 p=vL.xz; float r=length(p), n=vn(p*.32)*.6+vn(p*.9)*.4, edge=smoothstep(24.9,24.3,r+(vn(p*.55)-.5)*2.2+(vn(p*2.1)-.5)*.5);
        vec3 grass=mix(vec3(.19,.47,.095),vec3(.36,.60,.13),smoothstep(.2,.8,n)); grass*=.94+.12*vn(p*3.2);
        vec2 q=abs(fract(p-.5)-.5),w=fwidth(p)*1.1+.012; float l=max(1.-smoothstep(0.,w.x,q.x),1.-smoothstep(0.,w.y,q.y)); l*=smoothstep(.6,.05,max(w.x,w.y)*2.); grass=mix(grass,vec3(.9,.95,.75),l*.22*uGrid*(1.-.6*uNight));
        vec3 sand=diffuseColor.rgb*(.95+.09*vn(p*2.3)); float k=smoothstep(.98,.72,pathD(p)+vn(p*1.7)*.3+vn(p*5.)*.12-.2);
        grass=mix(grass,vec3(.68,.47,.24)*(.93+.14*vn(p*4.)),k*.92); diffuseColor.rgb=mix(sand,grass,edge); }` : 'diffuseColor.rgb*=vec3(1.17,1.12,1.04); if(vFx.z>.95) diffuseColor.rgb=mix(vec3(.30,.58,.70),diffuseColor.rgb,uNight); else if(vFx.z>.45&&vFx.z<.55) diffuseColor.rgb*=.93+.14*vn(vL.xz*3.+vL.y);'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.2, vFx.y);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vFx.x * (vFx.z>.95 ? uNight*1.3 : mix(.45,1.25,uNight));' + ' totalEmissiveRadiance += diffuseColor.rgb*vec3(1.,.62,.26)*pool(vP.xz)*uNight*' + (ground ? '.85' : '.4*smoothstep(4.6,1.2,vP.y)') + ';')
      .replace('#include <opaque_fragment>', '{ float f = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.8); outgoingLight += vec3(1.,.96,.88) * (diffuseColor.rgb * .7 + .3) * f * ' + (ground ? '.03' : '.16') + ' * (1. - .85 * uNight); }\n#include <opaque_fragment>')
  }
  return m
}
export const MAT = material(false)
export const tick = t => { time.value = t }

// Bag with soft contact shade: darker near the floor and underneath. nc = centre of a tree crown, for one soft ball of light.
export class Art extends Bag {
  constructor(ao = 0.24, base = 0) { super(); this.ao = ao; this.base = base }
  put(g, c, x, y, z, o = {}) {
    const n0 = this.n; super.put(g, c, x, y, z, o)
    const C = o.nc ? new THREE.Vector3(...o.nc).applyMatrix4(this.m) : null, v = new THREE.Vector3(), n = new THREE.Vector3()
    for (let i = n0; i < this.n; i++) {
      const j = i * 3
      if (C) { v.fromArray(this.pos, j).sub(C).normalize(); n.fromArray(this.nor, j).lerp(v, 0.65).normalize().toArray(this.nor, j) }
      if (this.ao && !o.glow) { const k = 1 - this.ao * (0.55 * (1 - smooth(-0.05, 0.55, this.pos[j + 1] - this.base)) + 0.45 * smooth(0.2, -1, this.nor[j + 1])); for (let q = 0; q < 3; q++) this.col[j + q] *= k }
    }
    return this
  }
  mesh(parent, shadow = true, mat = MAT) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = true; if (parent) parent.add(m); return m }
}
export function bake(level, fn, ao, base) { detail(level); const b = new Art(ao, base); fn(b); return b }

// ---- logo ----
const K = 0.0155, lx = x => (x - 121.5) * K, ly = y => (218.5 - y) * K, LM = ly(152.5)
const lean = (b, s, fn) => { const k = Math.SQRT1_2, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(k, k, 0), 0.21 * s), e = new THREE.Euler().setFromQuaternion(q); b.rot(0, LM, 0, [e.x, e.y, e.z], () => b.in(0, -LM, 0, 0, 1, fn)) }
const ring = () => frame(99 * K, 101 * K, 20.5 * K, 15 * K, 0.21, 0.035, 2)
export function mark(b, s, ink) { const k = s / 134, f = () => frame(99 * k, 99 * k, 20 * k, 17 * k, 0.03, 0.006, 1); b.put(f(), ink, -17.5 * k, -17.5 * k, 0); b.put(f(), ink, 17.5 * k, 17.5 * k, 0.012) }
function hook(b) {
  const t = 0.05, p = (x, y) => [lx(x), ly(y), 0]
  b.put(torus(0.158, t, 10, 6), RED, lx(145), ly(30), 0, { r: [0, 0, PI / 6] }); b.put(tube([p(145, 40), p(145, 45), p(150.5, 48.5), p(151, 54), p(146, 58.2), p(139, 57), p(136.4, 53)], t, 26, 10), RED); b.put(tube([p(145, 58), p(145, 63), p(145, 68)], t, 4, 10), RED); b.put(sph(t * 1.15, 12, 10), RED, ...p(145, 68))
  for (const x of [122, 168]) b.put(tube([p(145, 68), p((145 + x) / 2, 80), p(x, 92)], t, 4, 10), RED)
}

// ---- land ----
export function ground(heightAt, owner) {
  const pos = [], c = [], fx = [], idx = [], seg = 96, rs = [0.01, 6, 12, 18, 22, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33.5, 35, 37, 60], C = [['#f3e0b4', 29], ['#e6cd98', 30.6], ['#c9b383', 33], ['#a99a78', 99]]
  rs.forEach((r, j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * PI, x = Math.cos(a) * r, z = Math.sin(a) * r, k = col(C.find(q => r < q[1])[0]); pos.push(x, r > 50 ? -5 : heightAt(x, z), z); c.push(k.r, k.g, k.b); fx.push(0, 0, 0.7); if (j && i < seg) { const n = seg + 1, a0 = (j - 1) * n + i, p = j * n + i; idx.push(a0, a0 + 1, p, a0 + 1, p + 1, p) } } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(fx, 3)); g.setIndex(idx); g.computeVertexNormals()
  const nn = g.attributes.normal; for (let j = 0; j < rs.length; j++) nn.setXYZ(j * (seg + 1) + seg, nn.getX(j * (seg + 1)), nn.getY(j * (seg + 1)), nn.getZ(j * (seg + 1)))
  const m = new THREE.Mesh(g, material(true, owner)); m.receiveShadow = true; return m
}
export function foam() { // two soft lines of foam that breathe along the shore
  const g = new THREE.RingGeometry(28.6, 33, 96, 1).rotateX(-PI / 2)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: time, uNight: personNight }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; uniform float uT,uNight;\n' + NOISE + 'void main(){ float q=length(p.xz)-29.9+(vn(p.xz*.8)-.5)*.8; float e=.35+.3*sin(uT*.75); float a=smoothstep(.16,.06,abs(q-e)); float k=fract(uT*.11); a=max(a,smoothstep(.12,.04,abs(q-mix(2.6,.6,k)))*sin(k*3.14)*.7); a=max(a,smoothstep(e,e-.5,q)*.18*step(-.6,q)); gl_FragColor=vec4(vec3(1.)*mix(1.,.45,uNight),a*.8);\n#include <colorspace_fragment>\n}' }))
  m.position.y = 0.14; m.renderOrder = 1; return m
}

export const STEP = { x: 0, w: 1.3, z0: -11.3, z1: -9.9, h: 0.36 }, DOCK = { x: 0, w: 0.95, z0: 26.4, z1: 31.2, y: 0.86 }
// Height of built floors above the grass, so that feet and furniture stand on them.
export const paved = (x, z) => (plazaR(x, z) < PLAZA.r + 0.15 ? 0.1 : Math.abs(x) < STEP.w && z > STEP.z0 && z < STEP.z1 ? STEP.h : 0)
export const onDock = (x, z) => Math.abs(x - DOCK.x) < DOCK.w && z > DOCK.z0 && z < DOCK.z1

function plaza(b, owner) {
  const r = rng(8), R = PLAZA.r, slab = (w, h, y, c) => b.put(plate(w * 2, w * 2, w * 0.45, h, 0.04), c, 0, y, 0, { r: [-PI / 2, 0, 0], k: 0.5 })
  slab(R + 0.1, 0.16, -0.03, owner ? INK : '#c9b590'); slab(R - 0.32, 0.16, -0.022, owner ? '#d9d0bc' : '#d8c6a2')
  if (owner) { for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) { const x = i * 1.13, z = k * 1.13; if ((Math.abs(i) === 4 && Math.abs(k) === 4) || sq(x, z) < 1.9) continue; const dark = (i === -3 && k === 3) || (i === 4 && k === -1) || (i === -4 && k === 0) || (i === 1 && k === 4); b.put(rbox(1.07, 0.08, 1.07, 0.03, 1), dark ? INK2 : vary(['#f6f2e8', '#efe9db', '#fbf8f0'][(i * 5 + k * 3 + 90) % 3], r, 0.006, 0.02, 0.012), x, 0.055, z) } return }
  for (let j = 0, q = 0.95; q < R - 0.4; j++, q += 0.66) { // loose stones that follow the outline
    const pt = a => { const c = Math.cos(a), s = Math.sin(a), k = q / sq(c, s); return [c * k, s * k] }, N = 360, len = [0]; for (let i = 1; i <= N; i++) { const [a, d] = pt((i - 1) / N * 2 * PI), [u, v] = pt(i / N * 2 * PI); len.push(len[i - 1] + Math.hypot(u - a, v - d)) }
    const n = Math.round(len[N] / 0.9); let at = 0
    for (let i = 0; i < n; i++) { const L = (i + (j % 2) * 0.5 + (r() - 0.5) * 0.16) / n * len[N]; while (at < N - 1 && len[at + 1] < L) at++; const a = at / N * 2 * PI, [x, z] = pt(a), [u, v] = pt(a + 0.02); b.put(rbox(0.78 + r() * 0.1, 0.1, 0.57 + r() * 0.03, 0.045, 1), vary(['#f4ead4', '#e6d6b4', '#faf3e2', '#dccba8'][(r() * 4) | 0], r, 0.008, 0.03, 0.015), x, 0.05, z, { r: [0, -Math.atan2(v - z, u - x) + (r() - 0.5) * 0.1, 0], k: 0.5 }) }
  }
  b.put(lathe([[0.56, 0], [0.56, 0.08], [0.5, 0.1], [0, 0.1]], 28, false), '#faf3e2', 0, 0, 0, { k: 0.5 })
}

// ---- house: metres of the sample, scaled up by the caller. Front = +z ----
function win(b, x, y, z, s, box) {
  b.in(x, y, z, 0, s, () => {
    b.put(frame(1.06, 1.06, 0.25, 0.12, 0.16, 0.035, 1), INK, 0, 0, 0.08); b.put(plate(0.86, 0.86, 0.15, 0.06), AMBER, 0, 0, 0.05, { glow: 1, k: 1, gloss: 0.8 }); b.put(rbox(0.055, 0.86, 0.05, 0.02, 1), INK, 0, 0, 0.11); b.put(rbox(0.86, 0.055, 0.05, 0.02, 1), INK, 0, 0, 0.11)
    if (box) { b.put(rbox(1, 0.2, 0.3, 0.08, 1), WOOD, 0, -0.68, 0.2); for (let i = 0; i < 7; i++) b.put(blob(0.11, 1, 0.1, i), LEAF[0][i % 2], -0.39 + i * 0.13, -0.54, 0.2 + (i % 2) * 0.05); for (let i = 0; i < 4; i++) b.put(sph(0.06, 7, 5), i % 2 ? PAPER : RED, -0.32 + i * 0.21, -0.45, 0.27) }
  })
}
export function house(b, t, roof, owner) { // t: flat pieces that need no shadow pass of their own
  const W = 4.6, D = 3.9, H = 2.35, R = 1.95, f = D / 2, r = rng(4), an = Math.atan2(R, W / 2), len = (W / 2 + 0.5) / Math.cos(an), wall = owner ? '#f3eee2' : '#f8ecd2', beam = (x, y, z, w, h, d = 0.14, q = 0) => owner || b.put(rbox(w, h, d, 0.045, 1), WOOD, x, y, z, { r: [0, 0, q] })
  b.put(rbox(W + 0.3, 0.5, D + 0.3, 0.2, 2), PAPER3, 0, 0.12, 0); b.put(rbox(W, H + 0.3, D, owner ? 0.34 : 0.2, 3), wall, 0, H / 2 + 0.1, 0, { to: PAPER }); b.put(prism(W - 0.12, R, D - 0.16, 0.1), wall, 0, H, 0, { to: PAPER })
  two(s => {
    b.rot(0, H + R + 0.1, 0, [0, s > 0 ? 0 : PI, -an], () => { b.put(rbox(len, 0.2, D + 0.7, 0.1, 2), dim(roof, 0.45), len / 2 - 0.05, -0.02, 0); t.m = b.m.clone(); for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) t.put(rbox(0.62, 0.1, 0.47, 0.042, 1), vary(roof, r, 0.012, 0.03, 0.03), 0.42 + i * (len - 0.62) / 5, 0.12, (k - 4 + (i % 2 ? 0.25 : -0.25)) * 0.5, { r: [0, 0, 0.13] }) })
    for (const q of [1, -1]) b.rot(0, H + R + 0.08, q * (f + 0.37), [0, 0, -s * an], () => b.put(rbox(len, 0.24, 0.13, 0.06, 1), PAPER, s * (len / 2 - 0.05), -0.03, 0))
  })
  b.put(cap(0.17, D + 0.46, 4, 10), PAPER2, 0, H + R + 0.2, 0, { r: [PI / 2, 0, 0] })
  // door: the logo's rounded square
  b.put(plate(1.2, 1.86, 0.3, 0.16, 0.05), INK, 0, 1.2, f + 0.05); b.put(plate(0.96, 1.66, 0.2, 0.16, 0.05), WOODL, 0, 1.17, f + 0.12, { to: '#ecc892' }); b.put(frame(0.52, 0.52, 0.13, 0.07, 0.08, 0.02, 1), INK, 0, 1.6, f + 0.2); b.put(plate(0.42, 0.42, 0.08, 0.05), AMBER, 0, 1.6, f + 0.19, { glow: 1, k: 1 }); b.put(sph(0.065, 12, 8), RED, 0.33, 1.05, f + 0.24, { gloss: 0.6 })
  b.put(rbox(1.7, 0.26, 0.8, 0.12, 2), PAPER2, 0, 0.1, f + 0.42); b.put(rbox(1.15, 0.05, 0.5, 0.024, 1), owner ? INK2 : roof, 0, 0.25, f + 0.42)
  b.put(rbox(0.17, 0.2, 0.17, 0.06, 1), '#ffd28c', 0.86, 1.86, f + 0.2, { glow: 1 }); b.put(lathe([[0.13, 0], [0.09, 0.06], [0, 0.1]], 10), INK, 0.86, 1.95, f + 0.2)
  for (const x of [-1.45, 1.45]) win(b, x, 1.46, f, 1, true)
  for (const [q, n, w] of [[-PI / 2, W, D], [PI / 2, W, D], [PI, D, W]]) b.in(0, 0, 0, q, 1, () => { beam(0, H + (q === PI ? 0.1 : 0), n / 2 + 0.02, w + 0.06, 0.2, 0.16); for (const x of [-0.95, 0.95]) win(b, x * w / 4, 1.5, n / 2, 0.8, false) })
  if (owner) b.in(0, H + 0.68, f + 0.02, 0, 1, () => mark(b, 0.78, INK)); else {
    two(s => { beam(s * (W / 2 - 0.07), H / 2 + 0.2, f + 0.01, 0.2, H - 0.05); beam(s * (W / 2 - 0.07), H / 2 + 0.2, -f - 0.01, 0.2, H - 0.05); beam(s * 0.86, H + 0.52, f - 0.03, 0.13, 0.95, 0.1, s * 0.62) }); beam(0, H + 0.1, f + 0.02, W + 0.06, 0.2, 0.18); win(b, 0, H + 0.74, f - 0.02, 0.6)
    b.rot(0, 2.52, f + 0.02, [0.42, 0, 0], () => { b.put(rbox(1.72, 0.09, 0.84, 0.04, 1), WOOD, 0, 0, 0.36); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) b.put(rbox(0.36, 0.09, 0.46, 0.038, 1), vary(roof, r, 0.012, 0.03, 0.03), -0.7 + i * 0.35, 0.08 - j * 0.015, 0.2 + j * 0.36, { r: [0.1, 0, 0] }) })
    t.m = b.m.clone(); const q = rng(21); for (let i = 0; i < 64; i++) { const k = i / 64, w = 0.12 + 0.3 * Math.sin(k * 2.4 + 0.4); t.put(sph(0.115, 6, 4), vary(LEAF[1][q() < 0.5 ? 0 : 1], q, 0.015, 0.06, 0.05), 2.12 - 0.55 * (q() - 0.25) * w * 2.4, 0.4 + 2.1 * k + (q() - 0.5) * 0.12, f + 0.09 + q() * 0.05, { s: [1, 1.1, 0.42], r: [0, 0, q() * 3] }) } // ivy
  }
  b.put(rbox(0.66, 1.7, 0.66, 0.14, 2), PAPER2, 1.25, H + 1.75, -0.7); b.put(rbox(0.84, 0.2, 0.84, 0.09, 1), INK2, 1.25, H + 2.6, -0.7)
}
export const SMOKE = [1.25, 5.1, -0.7]

// ---- plants and stones ----
const LUMPS = [
  [[1.2, 0, 2.45, 0], [0.8, 0.8, 2.08, 0.32], [0.72, -0.8, 2.2, 0.35], [0.72, 0.1, 3.22, 0.05]],
  [[1.02, 0, 2.2, 0], [0.92, 0.1, 3, 0], [0.64, 0, 3.82, 0.05], [0.62, -0.72, 2.5, 0.35]],
  [[1.08, -0.62, 2.3, 0], [1, 0.72, 2.62, 0.1], [0.78, -0.05, 3.15, -0.1], [0.55, 0.2, 2.05, 0.75]],
]
export function tree(b, x, y, z, s, v, i, bloom) {
  const [lo, hi] = bloom ? BLOOM : LEAF[i % 2]
  b.in(x, y, z, v * 6, s, () => {
    b.put(lathe([[0.44, -0.12], [0.29, 0.16], [0.21, 0.6], [0.19, 1.2], [0.25, 1.9]], 10), TRUNK[0], 0, 0, 0, { to: TRUNK[1] }); b.put(cap(0.08, 0.5, 2, 6), TRUNK[0], 0.28, 1.4, 0.05, { r: [0, 0, -0.8] })
    LUMPS[i % 3].forEach(([r, X, Y, Z], j) => b.put(blob(r, j ? 3 : 4, 0.055, v * 9 + j, 3.4), lo, X, Y, Z, { to: hi, k: 0.4, nc: [0, 2.4, 0] }))
    if (!bloom) for (const a of [0.5, 2.6, 4.4]) { const q = a - v * 6; b.put(sph(0.14, 9, 6), RED, Math.cos(q) * 1.22, 2.2 + Math.sin(a * 3) * 0.25, Math.sin(q) * 1.22, { k: 0.4 }) }
  })
}
export function pine(b, x, y, z, s, v) {
  b.in(x, y, z, v * 6, s, () => { b.put(lathe([[0.32, -0.12], [0.2, 0.2], [0.18, 0.9]], 10), TRUNK[0]); [[1.25, 0.55, 1.5], [1.02, 1.45, 1.4], [0.74, 2.3, 1.35]].forEach(([r, Y, h]) => b.put(lathe([[r * 0.35, 0.12], [r * 0.85, 0.02], [r, 0.14], [r * 0.86, 0.36], [r * 0.5, h * 0.62], [0.09, h * 0.98], [0, h]], 18), PINE[0], 0, Y, 0, { to: PINE[1], k: 0.4 })) })
}
export function palm(b, x, y, z, s, v) {
  b.in(x, y - 0.08, z, v * 6, s, () => {
    b.put(tube([[0, 0, 0], [0.1, 1, 0], [0.38, 2, 0], [0.85, 2.95, 0]], 0.19, 12, 10), TRUNK[0], 0, 0, 0, { to: TRUNK[1] }); b.put(sph(0.3, 12, 8), TRUNK[0], 0, 0, 0, { s: [1, 0.5, 1] })
    for (let i = 0; i < 7; i++) { const g = tube([[0, 0, 0], [0.55, 0.42, 0], [1.15, 0.36, 0], [1.62, -0.12, 0], [1.8, -0.6, 0]], 0.24, 10, 8), t = g.attributes.position; for (let k = 0; k < t.count; k++) { const f = Math.sin(Math.min(1, Math.max(0.05, t.getX(k) / 1.85)) * 2.9); t.setZ(k, t.getZ(k) * (0.35 + f * 1.25)); t.setY(k, t.getY(k) - Math.abs(t.getZ(k)) * 0.35) } g.computeVertexNormals(); b.put(g, i % 2 ? '#4a9c52' : '#68b658', 0.85, 2.95, 0, { r: [0, i / 7 * 2 * PI, 0], k: 0.4 }) }
    for (const a of [0.4, 2.4, 4.4]) b.put(sph(0.17, 9, 6), '#8a5a3c', 0.85 + Math.cos(a) * 0.2, 2.82, Math.sin(a) * 0.2)
  })
}
export function rock(b, x, y, z, r, seed) { // a soft ball with a few flat faces cut into it
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, R = rng(seed), v = new THREE.Vector3(), cut = []
  for (let i = 0; i < 11; i++) cut.push([new THREE.Vector3(R() * 2 - 1, R() * 1.5 - 0.35, R() * 2 - 1).normalize(), 0.7 + R() * 0.16])
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cut) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * 0.9) } p.setXYZ(i, v.x, v.y, v.z) }
  b.put(weld(g), '#a79f92', x, y, z, { s: [r * 1.25, r * 0.88, r * 1.1], r: [0, seed, 0], to: '#ece5d6' })
}
function blade(b, x, y, z, h, a, c, to, lean = 0.3) { // ten triangles, seen from both sides
  const w = 0.028 + h * 0.03, l = h * lean, P = [-w, 0, 0, w, 0, 0, -w * 0.8, h * 0.5, l * 0.3, w * 0.8, h * 0.5, l * 0.3, 0, h, l], g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([...P, ...P], 3)); g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4, 6, 5, 8, 5, 7, 8, 8, 7, 9]); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(10).fill([0, 0.95, 0.3]).flat(), 3)); b.put(g, c, x, y, z, { r: [0, a, 0], to, k: 0.4 })
}
function flower(b, x, y, z, v) {
  const h = 0.26 + v * 0.14, c = [PAPER, '#ffd76a', '#f6a7b6', RED, '#8f9fe0'][(v * 5) | 0], q = 0.95 + v * 0.35
  for (const s of [-1, 1]) blade(b, x, y, z, 0.2, x * 5 + s * 1.5, LEAF[0][0], '#9ccb6c', 0.9); blade(b, x, y, z, h, v * 9, LEAF[0][0], LEAF[0][0], 0.02)
  b.rot(x, y + h, z, [0.5, x * 0.4, 0], () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; b.put(sph(0.075 * q, 6, 4), c, Math.cos(a) * 0.085 * q, 0.008, Math.sin(a) * 0.085 * q, { s: [1.05, 0.38, 0.92], r: [0, -a, 0.25], k: 0.4 }) } b.put(sph(0.046 * q, 6, 4), v > 0.2 && v < 0.4 ? '#fff6dd' : '#ffc02e', 0, 0.028, 0, { k: 0.4 }) })
}
export function bush(b, x, y, z, i) { for (const [r, X, Y, Z] of [[0.62, -0.22, 0.4, 0.05], [0.46, 0.42, 0.3, -0.05]]) b.put(blob(r, 3, 0.08, i + X), LEAF[1][0], x + X, y + Y, z + Z, { to: LEAF[0][1], k: 0.4, s: [1.15, 0.9, 1] }) }
// Wild flowers and grass. Returns { mesh, clear(hit) }: plants under furniture step aside.
export function wild(heightAt, ok) {
  const at = [], R = rng(8), b = bake(0.42, b => {
    const add = (x, z, fn) => { if (!ok(x, z)) return; const n = b.n; fn(heightAt(x, z) - 0.02); at.push([n, b.n, x, z, false]) }
    const tuft = (x, z) => add(x, z, y => { for (let k = 0; k < 4; k++) blade(b, x + (k - 1.5) * 0.06, y, z + (k % 2) * 0.06, 0.2 + R() * 0.16, k * 1.7 + x, '#5c9a3c', '#a9d262') })
    for (let i = 0; i < 520; i++) { const a = R() * 2 * PI, q = Math.sqrt(R()) * 24.6; tuft(Math.cos(a) * q, Math.sin(a) * q) }
    for (let c = 0; c < 17; c++) { const a = c * 2.4 + 0.5, q = 9 + (c * 5.3) % 14.5, n = 3 + (R() * 5 | 0), v = R(); for (let i = 0; i < n; i++) { const x = Math.cos(a) * q + (R() - 0.5) * 1.9, z = Math.sin(a) * q + (R() - 0.5) * 1.9; add(x, z, y => flower(b, x, y, z, Math.min(0.99, R() < 0.7 ? v : R()))) } }
    for (let c = 0; c < 7; c++) { const a = c * 0.9 + 0.35; for (let i = 0; i < 16; i++) { const x = Math.cos(a) * 27 + (R() - 0.5) * 2.2, z = Math.sin(a) * 27 + (R() - 0.5) * 2.2; add(x, z, y => blade(b, x, y, z, 0.5 + R() * 0.5, R() * 6, '#6da84c', i % 5 ? '#b9d67c' : '#e6d290')) } }
  }, 0)
  const mesh = b.mesh(null, false), p = mesh.geometry.attributes.position, y0 = p.array.slice()
  return { mesh, clear(hit) { let any = false; for (const q of at) { const h = hit(q[2], q[3]); if (h === q[4]) continue; q[4] = h; any = true; for (let i = q[0]; i < q[1]; i++) p.array[i * 3 + 1] = y0[i * 3 + 1] - (h ? 40 : 0) } if (any) p.needsUpdate = true } }
}
function beach(b, heightAt) {
  for (const [a, r, k] of [[1.95, 28.4, 0], [2.12, 29, 1], [2.3, 28.2, 0], [-0.28, 28.8, 1], [-0.95, 28.3, 0], [0.62, 28.6, 1], [-1.9, 28.5, 0], [3.3, 28.4, 1]]) { const x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z) + 0.05; k ? b.put(sph(0.2, 9, 5), '#f0b79c', x, y, z, { s: [1, 0.45, 0.85], r: [0.2, a * 3, 0], to: '#fff1e4' }) : b.put(lathe([[0.15, 0], [0.13, 0.08], [0.08, 0.15], [0, 0.3]], 8), '#ead6b4', x, y, z, { r: [1.1, a * 5, 0], to: '#fffaf0' }) }
  const a = 2.55, x = Math.cos(a) * 27.8, z = Math.sin(a) * 27.8; b.put(tube([[-1, 0, 0], [-0.1, 0.1, 0.12], [0.9, 0.02, -0.07]], 0.15, 8, 7), '#b39c7c', x, heightAt(x, z) + 0.1, z, { r: [0, 0.5, 0] })
}

// ---- built things ----
function lampPost(b, x, z) { // ink gooseneck, red link, hanging lantern
  b.in(x, 0, z, x > 0 ? PI : 0, 1.2, () => { b.put(lathe([[0.2, -0.05], [0.19, 0.1], [0.08, 0.18], [0.055, 0.4]], 14), INK); b.put(tube([[0, 0.2, 0], [0, 1.6, 0], [0, 2.5, 0], [0.16, 2.88, 0], [0.45, 2.88, 0], [0.6, 2.66, 0]], 0.05, 24, 8), INK); b.put(torus(0.06, 0.02, 8, 6), RED, 0.62, 2.58, 0); b.put(lathe([[0.27, 0], [0.22, 0.12], [0.06, 0.2], [0, 0.23]], 18), INK, 0.62, 2.29, 0); b.put(rbox(0.34, 0.36, 0.34, 0.13, 2), '#ffcf86', 0.62, 2.14, 0, { glow: 1 }) })
}
const lampHead = ([x, z]) => [x - Math.sign(x) * 0.744, 2.57, z]
function dock(b) {
  const r = rng(6), { x: X, z0, z1, y } = DOCK, n = 9, d = (z1 - z0) / n
  for (let i = 0; i < n; i++) b.put(rbox(1.9 + r() * 0.1, 0.11, d - 0.05, 0.04, 1), vary(WOODL, r, 0.008, 0.05, 0.035), X + (r() - 0.5) * 0.05, y - 0.055, z0 + (i + 0.5) * d, { r: [0, (r() - 0.5) * 0.03, 0] })
  two(s => { b.put(rbox(0.12, 0.14, z1 - z0, 0.03, 1), WOODD, X + s * 0.7, y - 0.17, (z0 + z1) / 2); const P = [z0 + 0.3, (z0 + z1) / 2, z1 - 0.2]; for (const z of P) { b.put(cap(0.11, 2.4, 3, 8), WOODD, X + s * 0.98, y - 0.85, z, { to: WOOD }); b.put(cyl(0.125, 0.125, 0.06, 10), PAPER, X + s * 0.98, y + 0.42, z) } for (let i = 0; i < 2; i++) b.put(tube([[X + s * 0.98, y + 0.3, P[i]], [X + s * 0.98, y + 0.1, (P[i] + P[i + 1]) / 2], [X + s * 0.98, y + 0.3, P[i + 1]]], 0.026, 8, 5), PAPER2) })
}
export function boat() { // the rowing boat, bow = +z, water line at 0
  const b = bake(0.7, b => b.in(0, 0.3, 0, 0, 1.5, () => {
    b.put(lathe([[0, -0.36], [0.34, -0.33], [0.52, -0.1], [0.6, 0.14], [0.53, 0.15], [0.42, -0.08], [0.28, -0.2], [0, -0.22]], 26), '#3f8078', 0, 0, 0, { to: '#62a89c', s: [1, 1, 1.85] }); b.put(torus(0.57, 0.045, 6, 30), PAPER, 0, 0.15, 0, { r: [PI / 2, 0, 0], s: [1, 1.85, 1] })
    for (const z of [-0.35, 0.4]) b.put(rbox(0.92, 0.05, 0.24, 0.02, 1), WOODL, 0, 0.05, z); two(s => { b.put(cap(0.024, 1.3, 2, 6), WOOD, s * 0.34, 0.2, 0.1, { r: [1.45, s * 0.2, 0] }); b.put(rbox(0.14, 0.03, 0.34, 0.012, 1), WOOD, s * 0.22, 0.14, -0.75, { r: [0.1, s * 0.2, 0] }) })
  }), 0)
  return b.mesh()
}
function halos(list) { // soft lights round the lamps, one draw
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(q => q.slice(0, 3)), 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(list.map(q => q[3]), 1))
  const uH = { value: 600 }, v = new THREE.Vector2(), p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uNight: personNight, uH }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float sz; uniform float uH; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=sz*uH/-p.z; }', fragmentShader: 'uniform float uNight; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.55,.2)*pow(max(1.-d,0.),2.2)*uNight*.7,1.); }' }))
  p.frustumCulled = false; p.renderOrder = 5; p.onBeforeRender = (r, s, cam) => { uH.value = r.getDrawingBufferSize(v).y * cam.projectionMatrix.elements[5] / 2 }; return p
}

// ---- the owner's pieces ----
const SY = 0.3, HUB = 0.76, MAST = [5.3, -2.6]
function crane(b) {
  const hx = Math.cos(SY) * lx(145), hz = -Math.sin(SY) * lx(145), [mx, mz] = MAST, a = Math.atan2(-(hz - mz), hx - mx), L = Math.hypot(hx - mx, hz - mz), H = 5.7, m = INK
  b.in(mx, 0, mz, a, 1, () => {
    b.put(rbox(1.5, 0.34, 1.5, 0.15, 2), PAPER2, 0, 0.12, 0); b.put(rbox(1.1, 0.16, 1.1, 0.07, 1), INK2, 0, 0.34, 0)
    for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) b.put(cap(0.055, H - 0.4, 3, 8), m, x, H / 2 + 0.2, z)
    for (let i = 0; i < 6; i++) { const y = 0.72 + i * 0.82, q = (i % 2 ? 1 : -1) * 0.66; two(s => { b.put(cap(0.032, 0.78, 3, 6), m, 0, y + 0.3, s * 0.25, { r: [0, 0, q] }); b.put(cap(0.032, 0.78, 3, 6), m, s * 0.25, y + 0.3, 0, { r: [q, 0, 0] }) }) }
    b.put(cyl(0.46, 0.4, 0.18, 24), INK2, 0, H + 0.12, 0); b.put(rbox(0.72, 0.68, 0.74, 0.2, 3), PAPER, 0.16, H + 0.5, 0.46, { to: '#ffffff' }); b.put(plate(0.5, 0.36, 0.1, 0.05), AMBER, 0.535, H + 0.54, 0.46, { r: [0, PI / 2, 0], glow: 1, k: 1 }); b.put(plate(0.46, 0.36, 0.1, 0.05), AMBER, 0.16, H + 0.54, 0.84, { glow: 1, k: 1 })
    const y = H + 0.4, e = L + 0.75
    for (const z of [-0.17, 0.17]) b.put(cap(0.05, e + 1.9, 3, 8), m, (e - 1.9) / 2, y, z, { r: [0, 0, PI / 2] }); b.put(cap(0.05, e - 0.5, 3, 8), m, (e - 0.3) / 2, y + 0.46, 0, { r: [0, 0, PI / 2] })
    for (let i = 0; i < 10; i++) two(s => b.put(cap(0.026, 0.52, 3, 6), m, 0.37 + i * (e - 0.6) / 9.6, y + 0.23, s * 0.085, { r: [s * -0.36, 0, (i % 2 ? 1 : -1) * 0.52] }))
    b.put(lathe([[0.16, 0], [0.09, 0.3], [0.06, 1.25]], 12), m, 0, y + 0.1, 0); b.put(sph(0.1, 14, 10), RED, 0, y + 1.42, 0, { glow: 1 })
    b.put(tube([[0, y + 1.28, 0], [1.6, y + 0.98, 0], [3.4, y + 0.5, 0]], 0.022, 8, 6), m); b.put(tube([[0, y + 1.28, 0], [-0.8, y + 0.7, 0], [-1.7, y + 0.06, 0]], 0.022, 8, 6), m)
    b.put(rbox(0.72, 0.8, 0.62, 0.15, 2), PAPER2, -1.55, y - 0.32, 0, { to: PAPER }); b.put(rbox(0.74, 0.12, 0.64, 0.05, 1), INK2, -1.55, y - 0.32, 0); b.put(rbox(0.42, 0.14, 0.5, 0.06, 1), INK2, L, y - 0.1, 0)
  })
  return H + 0.3
}
function cabinet(b) { // Arcade
  b.put(rbox(1, 0.16, 0.92, 0.07, 2), INK2, 0, 0.08, 0); two(s => b.put(rbox(0.1, 1.72, 0.86, 0.048, 2), PAPER, s * 0.45, 0.98, -0.02))
  b.put(rbox(0.84, 0.86, 0.72, 0.06, 2), INK, 0, 0.55, 0); b.put(rbox(0.84, 0.14, 0.42, 0.06, 2), INK2, 0, 0.98, 0.28, { r: [0.2, 0, 0] }); b.put(rbox(0.84, 0.9, 0.4, 0.06, 2), INK, 0, 1.35, -0.2, { r: [-0.12, 0, 0] })
  b.rot(0, 1.32, 0.03, [-0.14, 0, 0], () => { b.put(plate(0.68, 0.56, 0.1, 0.05), '#20323a', 0, 0, 0); for (const [x, y, w, c] of [[-0.13, -0.17, 0.3, '#8fc7b8'], [-0.08, -0.09, 0.26, '#e2b978'], [-0.03, -0.01, 0.22, '#f1ede2'], [-0.07, 0.07, 0.18, '#7fb0c9']]) b.put(rbox(w, 0.065, 0.02, 0.008, 1), c, x + 0.08, y, 0.032, { glow: 1 }) })
  b.put(rbox(0.9, 0.24, 0.5, 0.09, 2), PAPER, 0, 1.86, -0.06, { glow: 0.3 }); for (let i = 0; i < 3; i++) b.put(plate(0.12, 0.12, 0.03, 0.03, 0.008), INK, -0.2 + i * 0.2, 1.86, 0.2)
  b.put(cyl(0.016, 0.016, 0.15, 8), PAPER2, -0.2, 1.1, 0.3); b.put(sph(0.055, 14, 10), RED, -0.2, 1.19, 0.3, { gloss: 0.6 }); for (const x of [0.08, 0.22]) b.put(cyl(0.042, 0.042, 0.04, 14), PAPER, x, 1.055, 0.32, { r: [0.2, 0, 0] }); b.put(plate(0.2, 0.26, 0.05, 0.03, 0.008), INK2, 0, 0.5, 0.375)
}
function board(b) { // DevLog
  two(s => b.put(cap(0.065, 1.75), INK, s * 0.92, 0.95, 0)); b.put(frame(2.1, 1.3, 0.24, 0.1, 0.14, 0.04, 2), INK, 0, 1.36, 0); b.put(plate(1.95, 1.15, 0.16, 0.07), WOODL, 0, 1.36, 0)
  const card = (x, y, w, h, z, n) => b.rot(x, y, 0.06, [0, 0, z], () => { b.put(plate(w, h, 0.04, 0.02, 0.005), PAPER); for (let i = 0; i < n; i++) b.put(rbox((i ? 0.72 : 0.5) * w * (i === n - 1 ? 0.6 : 1), i ? 0.022 : 0.045, 0.008, 0.003, 1), i ? '#a9a69f' : INK, -w * 0.14, h / 2 - 0.1 - i * 0.075, 0.013) })
  card(-0.52, 1.4, 0.62, 0.7, 0.04, 6); card(0.16, 1.55, 0.56, 0.42, -0.05, 4); card(0.2, 1.08, 0.5, 0.36, 0.03, 3); card(0.7, 1.34, 0.34, 0.5, -0.02, 4); b.put(sph(0.045, 10, 8), RED, -0.52, 1.71, 0.09)
}

// Everything fixed on the island except the house. -> { group, colliders, tick(t) }
export function fixtures(I, heightAt, owner) {
  const group = new THREE.Group(), colliders = [], y = I.h, hit = (x, z, r) => colliders.push({ x, z, r })
  let move = null
  const b = bake(0.8, b => {
    I.trees.forEach(([x, z, k], i) => { const v = (i * 0.37 + 0.2) % 1, s = 1.25 + (i % 3) * 0.12, Y = heightAt(x, z); k === 1 ? palm(b, x, Y, z, s * 1.1, v) : k === 2 ? pine(b, x, Y, z, s, v) : tree(b, x, Y, z, s, v, i, i === 0 && !owner); hit(x, z, 0.5) })
    ;[[-14, 21, 0.8], [17, 19.5, 1.1], [-25.5, -11, 1]].forEach(([x, z, s], i) => { rock(b, x, heightAt(x, z) + 0.15, z, s, i * 4 + 2); rock(b, x + s * 1.3, heightAt(x + s * 1.3, z + 0.5), z + 0.5, s * 0.5, i * 3 + 5); hit(x, z, s * 1.2) })
    ;[[-5.2, -16.5], [5.4, -17.2], [-19.5, -12.5], [22.5, 3.5], [-22.5, 13.8], [12.5, 22]].forEach(([x, z], i) => { bush(b, x, heightAt(x, z), z, i); hit(x, z, 0.75) })
    b.in(0, y, 0, 0, 1, () => { for (const [x, z] of LAMPS) { lampPost(b, x, z); hit(x, z, 0.3) } })
    dock(b); beach(b, heightAt)
    if (!owner) return
    const S = 1.2
    b.in(PLAZA.x, y + 0.03, PLAZA.z, 0, S, () => {
      b.put(squircle(weld(lathe([[1.5, 0], [1.56, 0.12], [1.5, 0.3], [1.42, 0.34]], 48))), PAPER2, 0, 0.04, 0, { to: '#ffffff' }); b.put(squircle(weld(lathe([[0.95, 0.2], [0.95, 0.62], [0.9, 0.74], [0.8, 0.78], [0.3, 0.79], [0, 0.79]], 48, false))), PAPER2, 0, 0, 0, { to: PAPER, s: [1.1, 1, 0.72], r: [0, SY, 0] }); b.put(squircle(weld(lathe([[1.46, 0.3], [0, 0.31]], 48, false))), PAPER2)
      b.in(0, HUB, 0, SY, 1, () => lean(b, -1, () => b.put(ring(), '#1f1d1b', lx(104), ly(169), 0, { gloss: 0.5 })))
      const top = crane(b); hit(PLAZA.x, PLAZA.z, 1.75); hit(PLAZA.x + MAST[0] * S, PLAZA.z + MAST[1] * S, 1.05)
      const back = bake(0.8, q => { lean(q, 1, () => q.put(ring(), '#1f1d1b', lx(139), ly(134.5), 0, { gloss: 0.5 })); hook(q) }, 0).mesh(), rope = bake(0.8, q => q.put(cyl(0.02, 0.02, 1, 6), INK2, 0, 0.5, 0), 0).mesh(null, false), g = new THREE.Group()
      detail(0.8); g.position.set(PLAZA.x, y + 0.03 + HUB * S, PLAZA.z); g.rotation.y = SY; g.scale.setScalar(S); g.add(back, rope); group.add(g); const ry = ly(17); rope.position.x = lx(145)
      // every 9 s the hook lifts the back square a little, holds it and sets it down again
      move = t => { const p = t % 9, up = p < 3.5 ? 0 : p < 5 ? (1 - Math.cos((p - 3.5) / 1.5 * PI)) / 2 : p < 6 ? 1 : p < 7.6 ? (1 + Math.cos((p - 6) / 1.6 * PI)) / 2 : 0, l = up * 0.32; back.position.y = l; rope.position.y = ry + l; rope.scale.y = Math.max(0.1, top - HUB - ry - l) }
    })
    b.in(8.6, y, 8.6, -0.5, 1.25, () => cabinet(b)); hit(8.6, 8.6, 0.8); b.in(-8.8, y, 9.2, 0.6, 1.2, () => board(b)); hit(-8.1, 8.7, 0.45); hit(-8.8, 9.2, 0.45); hit(-9.5, 9.7, 0.45)
  }, 0.24, y)
  b.mesh(group)
  const p = bake(0.6, p => p.in(PLAZA.x, y, PLAZA.z, 0, 1, () => plaza(p, owner)), 0.05); p.mesh(group, false)
  const h = LAMPS.map(l => { const [x, Y, z] = lampHead(l); return [x, y + Y, z, 3.4] }); h.push([1.3, y + 2.8, -10.8, 2.6]); if (owner) h.push([8.6, y + 1.8, 9, 2.4]); group.add(halos(h))
  return { group, colliders, tick(t) { if (move) move(t) } }
}
export function smoke() { // five puffs from the chimney, one instanced draw
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshLambertMaterial({ color: '#fffdf8', transparent: true, opacity: 0.7, depthWrite: false }), 5), M = new THREE.Matrix4(); m.frustumCulled = false
  return { mesh: m, tick(t, x, y, z) { for (let i = 0; i < 5; i++) { const f = (t * 0.16 + i / 5) % 1, k = Math.sin(f * PI) * (0.6 + f); M.makeScale(k, k, k).setPosition(x + f * 1.3 + Math.sin(t + i) * 0.1, y + f * 2.8, z - f * 0.4); m.setMatrixAt(i, M) } m.instanceMatrix.needsUpdate = true } }
}

// ---- the room: walls between the camera and the furniture step aside ----
export function room(size, doorX) {
  const root = new THREE.Group(), R = size / 2, RH = 3, r = rng(33), walls = []
  const f = bake(0.6, f => { const n = 16, d = size / n; for (let i = 0; i < n; i++) { const cut = -R + 1.6 + ((i * 2.3) % 4.9); for (const [a, e] of [[-R, cut], [cut, R]]) f.put(rbox(e - a - 0.012, 0.1, d - 0.012, 0.018, 1), vary('#d9a873', r, 0.006, 0.05, 0.03), (a + e) / 2, -0.05, -R + (i + 0.5) * d) } f.put(rbox(size + 0.5, 0.5, size + 0.5, 0.2, 2), PAPER2, 0, -0.36, 0); f.put(rbox(1.7, 0.05, 0.8, 0.02, 1), '#4f8580', doorX, 0.012, R - 0.45); f.put(rbox(1.5, 0.05, 0.6, 0.02, 1), '#5d9790', doorX, 0.018, R - 0.45) }, 0)
  f.mesh(root, false)
  for (const [ry, kind] of [[0, 'back'], [PI / 2, 'left'], [-PI / 2, 'right'], [PI, 'front']]) {
    const g = bake(0.7, t => {
      t.put(rbox(size + 0.36, RH, 0.18, 0.07, 1), '#fbe8c6', 0, RH / 2, -R - 0.09); t.put(rbox(size, 0.72, 0.05, 0.02, 1), PAPER, 0, 0.36, -R + 0.02); for (let x = -R + 0.5; x < R; x += 0.5) t.put(new THREE.BoxGeometry(0.018, 0.6, 0.014), PAPER2, x, 0.38, -R + 0.05)
      t.put(rbox(size, 0.07, 0.09, 0.03, 1), WOODL, 0, 0.74, -R + 0.04); t.put(rbox(size, 0.12, 0.08, 0.03, 1), WOODL, 0, 0.06, -R + 0.04); t.put(rbox(size + 0.4, 0.12, 0.26, 0.05, 1), WOODL, 0, RH, -R - 0.07)
      if (kind === 'front') { t.put(plate(1.16, 2.06, 0.3, 0.14, 0.04), INK, -doorX, 1.04, -R + 0.02); t.put(plate(0.96, 1.88, 0.2, 0.12, 0.04), WOODL, -doorX, 0.98, -R + 0.08); t.put(sph(0.06, 10, 8), RED, -doorX + 0.34, 0.95, -R + 0.19); return }
      for (const x of kind === 'back' ? [-2.2, 2.2] : [0]) win(t, x, 1.75, -R - 0.02, 1.15, false)
      if (kind === 'back') { t.put(frame(0.82, 0.64, 0.06, 0.06, 0.05, 0.02, 1), WOODD, 0, 2, -R + 0.04); t.put(plate(0.72, 0.54, 0.04, 0.02), '#8fc4cc', 0, 2, -R + 0.03); t.put(sph(0.23, 12, 6), LEAF[0][0], -0.1, 1.78, -R + 0.05, { s: [1.3, 0.6, 0.12] }); t.put(sph(0.08, 10, 6), '#f3c03c', 0.2, 2.13, -R + 0.05, { s: [1, 1, 0.2] }) }
    }, 0).mesh(root, false); g.rotation.y = ry; walls.push([g, Math.sin(ry) * -R, Math.cos(ry) * -R])
  }
  return { root, tick(c) { for (const [g, x, z] of walls) g.visible = c.x * x + c.z * z < R * R + 0.2 } }
}
