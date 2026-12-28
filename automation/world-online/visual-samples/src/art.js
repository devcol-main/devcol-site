// Shape and material helpers. Static things are collected in a Bag and baked into ONE vertex-coloured mesh.
import * as THREE from '../vendor/three.module.min.js'
import { LAND, landR } from './plan.js'
export { THREE }
export const U = { uT: { value: 0 }, uNight: { value: 0 }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(60, 200) }, uTint: { value: new THREE.Color(1, 1, 1) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uBuild: { value: 0 }, uCells: { value: null }, uBad: { value: 0 }, uGrow: { value: 0 }, uDock: { value: 0 }, uPetal: { value: new THREE.Vector3() }, uPath: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(99, 99, 99, 98)) } }
export const col = c => c.isColor ? c : new THREE.Color(c)
export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }

// ---- geometry ----
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const cyl = (a, b, h, s = 12, open) => new THREE.CylinderGeometry(a, b, h, s, 1, !!open)
export const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s)
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b)
export const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d)
export const cap = (r, l, a = 4, b = 10) => new THREE.CapsuleGeometry(r, l, a, b)
export const torus = (r, t, a = 8, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc)
export function rbox(w, h, d, r, s = 2) { // rounded box; s = 1 is a plain chamfer (108 triangles)
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)
  const n = 2 * s + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3(), e = 0.5 / n
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const a = Math.sign(v.x), b = Math.sign(v.y), c = Math.sign(v.z)
    v.set(v.x - a * e, v.y - b * e, v.z - c * e).normalize()
    p.setXYZ(i, a * (w / 2 - r) + v.x * r, b * (h / 2 - r) + v.y * r, c * (d / 2 - r) + v.z * r); q.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}
export function lathe(pts, seg = 20, curve = true) { // [[radius, y], ...] from bottom to top
  let v = pts.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]))
  if (curve) v = new THREE.SplineCurve(v).getPoints((pts.length - 1) * 3).map(p => (p.x = Math.max(p.x, 0.0001), p))
  return new THREE.LatheGeometry(v, seg)
}
export function weld(g) { // shared vertices, smooth normals
  const p = g.attributes.position, map = new Map(), pos = [], idx = [], ix = g.index
  for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) { const j = ix ? ix.getX(i) : i, f = v => +v.toFixed(3) || 0, k = f(p.getX(j)) + ',' + f(p.getY(j)) + ',' + f(p.getZ(j)); let a = map.get(k); if (a === undefined) { a = pos.length / 3; map.set(k, a); pos.push(p.getX(j), p.getY(j), p.getZ(j)) } idx.push(a) }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o
}
export function blob(r, d = 4, amp = 0.08, seed = 1, freq = 3) { // a soft lumpy ball
  const g = ico(1, d), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * freq + seed * 1.7) * Math.sin(y * freq * 1.1 + seed * 2.3) + Math.sin(z * freq * 0.9 + seed) * Math.cos(x * freq * 0.8 - seed), k = r * (1 + amp * n); p.setXYZ(i, x * k, y * k, z * k) }
  return weld(g)
}
export function extrude(shape, d, bevel = 0, seg = 2, cs = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(d - bevel * 2, 0.001), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: cs })
  g.translate(0, 0, -(d - bevel * 2) / 2); return g
}
export function arch(w, h, d, bevel) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI); s.lineTo(-w / 2, 0); return extrude(s, d, bevel) }
export function prism(w, h, d, bevel) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return extrude(s, d, bevel) }
export function poly(pts, d, bevel) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); return extrude(s, d, bevel) }
export const tube = (pts, r, n = 14, s = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, s)

// ---- Bag ----
const _w = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _e = new THREE.Euler()
export class Bag {
  constructor(o) { this.ao = o && o.ao || 0; this.pos = []; this.nor = []; this.col = []; this.fx = []; this.idx = []; this.m = new THREE.Matrix4(); this.n = 0 }
  in(x, y, z, ry, s, fn) { const keep = this.m.clone(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_v.set(0, 1, 0), ry || 0), new THREE.Vector3(s || 1, s || 1, s || 1))); fn(this); this.m = keep; return this }
  rot(x, y, z, r, fn) { const keep = this.m.clone(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(r[0], r[1], r[2])), new THREE.Vector3(1, 1, 1))); fn(this); this.m = keep; return this }
  // o: r rotation, s scale, to: colour at the top (gradient), sway, glow (lit at night), gloss, k: free value for the shader
  put(g, c, x = 0, y = 0, z = 0, o = {}) {
    const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s, r = o.r || [0, 0, 0]
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(...s)).premultiply(this.m)
    const nm = new THREE.Matrix3().getNormalMatrix(m), p = g.attributes.position, q = g.attributes.normal, a = col(c), b = o.to ? col(o.to) : null
    let y0 = 0, y1 = 1
    if (b) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y }
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i); _c.copy(a); if (b) _c.lerp(b, (_v.y - y0) / (y1 - y0 || 1))
      _v.applyMatrix4(m); _n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); if (o.nc) { _w.set(...o.nc).applyMatrix4(this.m); _w.subVectors(_v, _w).normalize(); _n.lerp(_w, 0.65).normalize() }
      if (this.ao && !o.glow) _c.multiplyScalar(1 - this.ao * (0.55 * (1 - smooth(-0.05, 0.55, _v.y)) * (_v.y < -0.1 ? 0 : 1) + 0.45 * smooth(0.2, -1, _n.y)))
      this.pos.push(_v.x, _v.y, _v.z); this.nor.push(_n.x, _n.y, _n.z); this.col.push(_c.r, _c.g, _c.b); this.fx.push(o.sway || 0, o.glow || 0, o.gloss || 0, o.k || 0)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(this.n + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(this.n + i)
    this.n += p.count; return this
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(this.fx, 4)); g.setIndex(this.idx); return g }
  mesh(mat, parent, shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = true; if (parent) parent.add(m); return m }
}
export const vary = (c, r, h = 0.01, s = 0.05, l = 0.05) => new THREE.Color(c).offsetHSL((r() - 0.5) * 2 * h, (r() - 0.5) * 2 * s, (r() - 0.5) * 2 * l)

// ---- one material per style ----
// o: { flat, rough, lambert, rim:[colour, strength, power], glow:[day, night], frag: GLSL run after the vertex colour, env, metal }
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`
// Build mode: 1 m guide cells and the outlines of what already stands, drawn into the ground itself; spreads from the middle as uBuild goes 0 to 1.
const CELLS = `uniform float uBuild; uniform sampler2D uCells;
vec3 cells(vec3 c,vec2 p){ if(uBuild<.001) return c; float g=texture2D(uCells,(floor(p+.5)+20.)/40.).g, d=(.5-texture2D(uCells,(p+20.)/40.).r); float s=smoothstep(0.,3.,uBuild*20.-length(p)), m=s*step(.5,g); vec2 q=abs(fract(p)-.5),w=fwidth(p)+.004; float W=min(max(w.x,w.y),.2);
  float e=min(q.x,q.y), l=max(1.-smoothstep(.016,.016+w.x,q.x),1.-smoothstep(.016,.016+w.y,q.y)), n=smoothstep(.05,.05+W,e);
  c=mix(c,vec3(1.),n*m*.1); c=mix(c,vec3(1.),l*m*.8); c=mix(c,vec3(.86,.09,.07),(1.-smoothstep(0.,W,d))*s*.55); return mix(c,vec3(.8,.06,.05),(1.-smoothstep(.02,.02+W,abs(d+.02)))*s*.85); }
`
let seq = 0
export function material(o) {
  const m = o.lambert ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !!o.flat, ...(o.fade ? { transparent: true, opacity: o.fade, depthWrite: false } : {}) }) : new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !!o.flat, roughness: o.rough === undefined ? 0.8 : o.rough, metalness: o.metal || 0 })
  const key = 'smp' + seq++, rim = o.rim || ['#fff', 0, 3], glow = o.glow || [0.25, 1.4]
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: U.uT, uNight: U.uNight, uBuild: U.uBuild, uCells: U.uCells, uBad: U.uBad, uPath: U.uPath, uRim: { value: col(rim[0]) } })
    s.vertexShader = (o.tint ? 'attribute vec3 pet;\n' : '') + 'attribute vec4 fx; varying vec4 vFx; varying vec3 vL; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vFx = fx; vL = position; ${o.tint ? 'if (fx.w > .9) vColor.rgb *= pet;' : ''} float sw = fx.x * 0.07; transformed.x += sin(uT*1.3+position.x*.6+position.z*.4)*sw; transformed.z += cos(uT*1.05+position.x*.5+position.y*.3)*sw*.7;`)
    s.fragmentShader = 'varying vec4 vFx; varying vec3 vL; uniform float uT; uniform float uNight; uniform vec3 uRim;\n' + NOISE + (o.cells ? CELLS : '') + (o.fn || '') + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.frag || ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.16, vFx.z);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vFx.y * mix(${glow[0].toFixed(3)} * (1. - vFx.w), ${glow[1].toFixed(3)}, uNight);`)
      .replace('#include <opaque_fragment>', `{ float f = pow(1. - saturate(dot(normal, normalize(vViewPosition))), ${rim[2].toFixed(2)}); outgoingLight += uRim * (diffuseColor.rgb * .7 + .3) * f * ${rim[1].toFixed(3)} * (1. - .75 * uNight); }\n#include <opaque_fragment>`)
  }
  return m
}

// ---- land: rings around the shared outline. rings: [metres from the edge, height, colour] ----
export function land(rings, o = {}) {
  const seg = o.seg || 96, pos = [], c = [], idx = [], fx = [], r = rng(5), inner = o.inner || [0, 0.3, 0.55, 0.78]
  const rows = inner.map(k => [k, 0, rings[0][2], 1]).concat(rings.map(q => [q[0], q[1], q[2], 0]))
  rows.forEach(([d, y, cc, frac], j) => {
    for (let i = 0; i <= seg; i++) {
      const a = (i % seg) / seg * Math.PI * 2, R = landR(a), w = o.wob ? (Math.sin(a * 7 + 1) * 0.5 + Math.sin(a * 11) * 0.5) * o.wob * smooth(-1.5, 0.5, frac ? -9 : d) : 0
      const jit = o.jit && !(i % seg === 0) ? (r() - 0.5) * o.jit : 0, q = frac ? R * d : R + d + w + (j > inner.length ? jit : jit * 1.5)
      pos.push(Math.cos(a) * q, y + (o.jy && !frac && d > 0 ? (r() - 0.5) * o.jy : 0), Math.sin(a) * q)
      const k = col(cc); c.push(k.r, k.g, k.b); fx.push(0, 0, 0, frac || d <= (o.grassTo || 0) ? 1 : 0)
    }
    if (j) for (let i = 0; i < seg; i++) { const n = seg + 1, a = (j - 1) * n + i, b = a + 1, p = j * n + i, q = p + 1; idx.push(a, b, p, b, q, p) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(fx, 4)); g.setIndex(idx); g.computeVertexNormals()
  { const n = g.attributes.normal, s = seg + 1; for (let j = 0; j < rows.length; j++) { const a = j * s, b = a + seg, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const i of [a, b]) n.setXYZ(i, x / l, y / l, z / l) } }
  return g
}

// ---- water ----
const LANDGL = `uniform float uGrow,uDock; float landSd(vec2 p){float r=length(p)+1e-4;vec2 q=abs(p)/r/vec2(${LAND.rx.toFixed(2)},${LAND.rz.toFixed(2)});return r-pow(pow(q.x,${LAND.p.toFixed(2)})+pow(q.y,${LAND.p.toFixed(2)}),${(-1 / LAND.p).toFixed(5)})-uGrow;}`
export const shader = (vs, fs, u, more) => new THREE.ShaderMaterial({ uniforms: Object.assign({ uT: U.uT, uHor: U.uHor, uFog: U.uFog, uTint: U.uTint, uSunDir: U.uSunDir, uSunC: U.uSunC, uNight: U.uNight, uGrow: U.uGrow, uDock: U.uDock }, u), vertexShader: 'uniform float uT; varying vec3 vW;\n' + vs, fragmentShader: 'uniform float uT,uNight; uniform vec3 uHor,uTint,uSunDir,uSunC; uniform vec2 uFog; varying vec3 vW;\n' + NOISE + LANDGL + fs, ...more })
export const END = `float fd=distance(vW,cameraPosition); c=mix(c,uHor,smoothstep(uFog.x,uFog.y,fd)); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>`
export function sea(o) { // o: shallow, mid, deep, foam, shore (metres past the land edge), facets
  const pos = [], idx = [], seg = 96, ds = o.facets ? [-1, 1, 2.2, 3.4, 4.8, 6.4, 8.4, 10.8, 13.6, 17, 21, 26, 33, 45, 70, 170] : [-1, 2, 5, 9, 14, 22, 40, 170]
  const r = rng(3)
  ds.forEach((d, j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319 + (o.facets && j % 2 ? 3.14159 / seg : 0), q = landR(a) + d + (o.facets && i % seg ? (r() - 0.5) * 0.5 : 0); pos.push(Math.cos(a) * q, 0, Math.sin(a) * q) } if (j) for (let i = 0; i < seg; i++) { const n = seg + 1, a = (j - 1) * n + i, p = j * n + i; idx.push(a, a + 1, p, a + 1, p + 1, p) } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  const amp = o.facets ? 0.13 : 0.04
  const m = shader(`void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; p.y+=(sin(p.x*.55+uT*.9)+cos(p.z*.6-uT*.8)+.6*sin((p.x+p.z)*.8+uT*1.3))*${amp}; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `uniform vec3 a,b,d,f; void main(){ float sd=landSd(vW.xz)-${o.shore.toFixed(2)}; float n=vn(vW.xz*.35+uT*.06);
      vec3 c=mix(a,b,smoothstep(.2,4.5,sd+n*1.4)); c=mix(c,d,smoothstep(4.,17.,sd+n*3.)); vec3 V=normalize(cameraPosition-vW);
      ${o.facets ? `vec3 N=normalize(cross(dFdy(vW),dFdx(vW))); if(N.y<0.)N=-N; N=normalize(vec3(N.x*2.2,N.y,N.z*2.2)); float fr=pow(1.-max(dot(N,V),0.),3.); c*=.82+.36*max(dot(N,uSunDir),0.); c=mix(c,mix(vec3(.35,.72,.95),uHor,.25+.5*uNight),fr*.34); c+=uSunC*pow(max(dot(reflect(-V,N),uSunDir),0.),40.)*.55;`
      : `float w=vn(vW.xz*1.1+vec2(uT*.25,-uT*.2)); float w2=vn(vW.zx*1.3-vec2(uT*.22,uT*.17)); c=mix(c,f,smoothstep(.035,.0,abs(w-w2))*.26*smoothstep(11.,2.,sd));`}
      float q=sd+(vn(vW.xz*.9)-.5)*.7; float e1=.28+.26*sin(uT*.75); float l1=smoothstep(.14,.08,abs(q-e1)); float ph=fract(uT*.11); float l2=smoothstep(.1,.04,abs(q-mix(2.3,.5,ph)))*sin(ph*3.14)*.7;
      c=mix(c,f,max(smoothstep(e1,e1-.35,q)*.35,max(l1,l2))*.85); c*=uTint; ${o.extra || ''} ${END} }`,
    { a: { value: col(o.shallow) }, b: { value: col(o.mid) }, d: { value: col(o.deep) }, f: { value: col(o.foam || '#ffffff') } })
  return new THREE.Mesh(g, m)
}
export function pool(r, o, seg = 40) { // round basin water with rings from the falling drops
  const g = new THREE.CircleGeometry(r, seg); g.rotateX(-Math.PI / 2); if (o.sq) squircle(g)
  const m = shader('varying vec2 vP; void main(){ vP=position.xz; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    `varying vec2 vP; uniform vec3 a,b,f; void main(){ float r=${o.sq ? 'pow(dot(vP*vP,vP*vP),.25)' : 'length(vP)'}/${r.toFixed(3)}; float an=atan(vP.y,vP.x); float s=${o.spots || 8}.; float k=floor(an/6.28318*s+.5)/s*6.28318; float q=distance(vP,vec2(cos(k),sin(k))*${(o.land || r * 0.7).toFixed(3)});
      vec3 c=mix(a,b,smoothstep(.2,1.,r)); float w=fract(q*2.2-uT*1.1); float ring=${o.facets ? 'step(.8,w)' : 'smoothstep(.7,.85,w)*smoothstep(1.,.9,w)'}*smoothstep(.75,.1,q); c=mix(c,f,ring*.75); c=mix(c,f,smoothstep(.93,.97,r)*.6); c*=mix(uTint,vec3(1.),uNight*.35); ${o.extra || ''} ${END} }`,
    { a: { value: col(o.a) }, b: { value: col(o.b) }, f: { value: col(o.f || '#ffffff') } })
  return new THREE.Mesh(g, m)
}
// Falling water: `n` streams of `k` drops, instanced. from/to: [radius, y], top: extra height.
export function drops(parent, geo, mat, n, k, from, to, top, speed = 0.7) {
  const m = new THREE.InstancedMesh(geo, mat, n * k), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(); m.frustumCulled = false; parent.add(m)
  return t => { let i = 0; for (let a = 0; a < n; a++) for (let b = 0; b < k; b++) { const f = (b / k + t * speed + a * 0.37) % 1, an = a / n * 6.28318, r = from[0] + (to[0] - from[0]) * f, y = from[1] + (to[1] - from[1]) * f + 4 * top * f * (1 - f), s = 0.55 + 0.6 * Math.sin(f * 3.14159); M.compose(P.set(Math.cos(an) * r, y, Math.sin(an) * r), Q, S.set(s, s, s)); m.setMatrixAt(i++, M) } m.instanceMatrix.needsUpdate = true }
}
// Round soft lights as one Points draw: [x, y, z, size (m), colour, dayStrength]
export function halos(parent, list) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(q => q.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(q => col(q[4]).toArray()), 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(list.map(q => q[3]), 1))
  const uH = { value: 600 }, m = new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight, uH }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float sz; attribute vec3 color; varying vec3 c; uniform float uH; void main(){ c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=sz*uH/-p.z; }', fragmentShader: 'varying vec3 c; uniform float uNight; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(1.-d,0.),2.2); gl_FragColor=vec4(c*a*uNight*.6,1.); }' })
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; p.onBeforeRender = (r, s, cam) => { uH.value = r.getDrawingBufferSize(new THREE.Vector2()).y * cam.projectionMatrix.elements[5] / 2 }; parent.add(p); return p
}
// Moving figure: parts { name: [x, y, z, drawFn(bag)] }; `root` = parent part name in 5th place.
// One skinned mesh per figure: every part is a bone, so a whole character is a single draw call.
export function figure(mat, parts) {
  const group = new THREE.Group(), p = {}, bag = new Bag(), si = [], bones = [], off = {}
  for (const k in parts) {
    const [x, y, z, fn, on] = parts[k], g = new THREE.Bone(), o = on ? off[on] : [0, 0, 0]; g.position.set(x, y, z); off[k] = [o[0] + x, o[1] + y, o[2] + z]; const n0 = bag.n
    bag.in(...off[k], 0, 1, () => fn(bag)); for (let i = n0; i < bag.n; i++) si.push(bones.length, 0, 0, 0)
    ;(on ? p[on] : group).add(g); p[k] = g; g.userData.y = y; bones.push(g)
  }
  const g = bag.geo(), w = new Float32Array(bag.n * 4); for (let i = 0; i < bag.n; i++) w[i * 4] = 1
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4))
  const m = new THREE.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); return { group, p }
}
// Continuous falling water: n thin arcs in one draw call, streaks run along them in the shader.
export function streams(parent, n, from, to, top, w, o = {}) {
  const pos = [], uv = [], idx = []
  for (let a = 0; a < n; a++) {
    const an = (a + (o.turn || 0)) / n * 6.28318, g = tube([0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map(f => { const r = from[0] + (to[0] - from[0]) * f; return [Math.cos(an) * r, from[1] + (to[1] - from[1]) * f + 4 * top * f * (1 - f), Math.sin(an) * r] }), w, 16, o.seg || 7), b = pos.length / 3
    pos.push(...g.attributes.position.array); for (let i = 0; i < g.attributes.uv.count; i++) uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i) + a * 1.37); idx.push(...Array.from(g.index.array, i => i + b))
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  const m = shader('varying vec2 vU; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    `varying vec2 vU; uniform vec3 a,f; void main(){ float s=vn(vec2(vU.x*${(o.len || 9).toFixed(1)}-uT*${(o.speed || 4.2).toFixed(1)},vU.y*5.)); ${o.facets ? 's=step(.5,s);' : 's=smoothstep(.3,.75,s);'} vec3 c=mix(a,f,s); c*=mix(uTint,vec3(1.),uNight*.4); gl_FragColor=vec4(c,mix(.45,.95,s)*smoothstep(1.,.93,vU.x));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    { a: { value: col(o.a || '#a8e6f2') }, f: { value: col('#ffffff') } }, { transparent: true, depthWrite: false })
  const M = new THREE.Mesh(g, m); parent.add(M); return M
}
// Round to rounded square: pushes a lathe or disc out so it fits |x|^4 + |z|^4 = r^4.
export function squircle(g) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > 1e-4) { const k = r / Math.pow(x ** 4 + z ** 4, 0.25); p.setX(i, x * k); p.setZ(i, z * k) } }
  g.computeVertexNormals(); return g
}
export function rrect(w, h, r, S = THREE.Shape, n = 7) { // built from points: no doubled corner points, which would fold the bevel
  const s = new S(), x = w / 2 - r, y = h / 2 - r, p = []
  ;[[x, -y, -1], [x, y, 0], [-x, y, 1], [-x, -y, 2]].forEach(([a, b, q]) => { for (let i = 0; i <= n; i++) { const t = (q + i / n) * Math.PI / 2; p.push(new THREE.Vector2(a + Math.cos(t) * r, b + Math.sin(t) * r)) } })
  s.setFromPoints(p); return s
}
// Rounded square frame, the shape in the DevCol logo. w, h outside; t the bar; d the depth.
export function frame(w, h, r, t, d, bevel = 0.03, seg = 3) { const s = rrect(w, h, r); s.holes.push(rrect(w - t * 2, h - t * 2, Math.max(r - t, 0.012), THREE.Path)); return extrude(s, d, bevel, seg, 8) }
export const plate = (w, h, r, d, bevel = 0.02) => extrude(rrect(w, h, r), d, bevel, 2, 8)
