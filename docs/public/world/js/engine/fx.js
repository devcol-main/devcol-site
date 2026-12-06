// Pooled particle helpers for the mini VFX (js/world/vfx.js). Nothing here allocates after creation.
//   points(scene, N, opts)  one THREE.Points per effect: per-slot size / alpha / colour, soft sprite, ring-buffer pool.
//   decals(scene, N, opts)  one InstancedMesh of flat quads lying on the ground (rings, streaks, tyre marks), per-slot alpha.
// Sprites are drawn by their own ShaderMaterial and ignore scene lights, so they stay readable at night; `light` (shared
// uniform, default 1) scales every sprite colour if a day/night cycle wants to dim them.
import * as THREE from '../../vendor/three.module.min.js'

// '#rrggbb' -> {r,g,b} in 0..1 as written (the sprite shaders output raw sRGB values).
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}

const VERT_P = 'attribute float aSize;attribute float aAlpha;attribute vec3 aColor;uniform float uScale;uniform float uMin;uniform float uMax;varying float vA;varying vec3 vC;' +
  'void main(){vA=aAlpha;vC=aColor;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(aSize*uScale/max(0.1,-mv.z),uMin,uMax);gl_Position=projectionMatrix*mv;}'
const FRAG_P = 'uniform sampler2D map;uniform float uLight;varying float vA;varying vec3 vC;' +
  'void main(){float a=texture2D(map,gl_PointCoord).a*vA;if(a<0.01)discard;gl_FragColor=vec4(vC*uLight,a);}'
const VERT_D = 'attribute float aA;attribute vec3 aCol;attribute float aCell;varying float vA;varying vec3 vC;varying float vCell;varying vec2 vUv;' +
  'void main(){vA=aA;vC=aCol;vCell=aCell;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}'
const FRAG_D = 'uniform sampler2D map;uniform float uLight;varying float vA;varying vec3 vC;varying float vCell;varying vec2 vUv;' +
  'void main(){float a=texture2D(map,vec2((vUv.x+vCell)/3.0,vUv.y)).a*vA;if(a<0.01)discard;gl_FragColor=vec4(vC*uLight,a);}'

export function createFx(G) {
  const uScale = { value: 700 }, uLight = { value: 1 }
  let softTex = null, atlasTex = null

  function makeSoft() {
    if (softTex) return softTex
    const c = document.createElement('canvas'); c.width = c.height = 64
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
    softTex = new THREE.CanvasTexture(c)
    softTex.minFilter = THREE.LinearFilter; softTex.generateMipmaps = false
    return softTex
  }
  // three 128 px cells side by side: 0 thin soft ring, 1 soft disc (stretched into streaks), 2 rounded bar (tyre mark)
  function makeAtlas() {
    if (atlasTex) return atlasTex
    const c = document.createElement('canvas'); c.width = 384; c.height = 128
    const g = c.getContext('2d')
    const ring = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    ring.addColorStop(0, 'rgba(255,255,255,0)'); ring.addColorStop(0.6, 'rgba(255,255,255,0)'); ring.addColorStop(0.8, 'rgba(255,255,255,1)'); ring.addColorStop(0.94, 'rgba(255,255,255,0.15)'); ring.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = ring; g.fillRect(0, 0, 128, 128)
    const disc = g.createRadialGradient(192, 64, 0, 192, 64, 64)
    disc.addColorStop(0, 'rgba(255,255,255,1)'); disc.addColorStop(0.5, 'rgba(255,255,255,0.7)'); disc.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = disc; g.fillRect(128, 0, 128, 128)
    g.save(); g.shadowColor = 'white'; g.shadowBlur = 9; g.fillStyle = 'white'
    g.beginPath(); g.roundRect(256 + 40, 8, 48, 112, 14); g.fill(); g.restore()
    atlasTex = new THREE.CanvasTexture(c)
    atlasTex.minFilter = THREE.LinearFilter; atlasTex.generateMipmaps = false
    return atlasTex
  }

  // o: { additive, maxPx (default 200), minPx (default 0), manual (no simulation: use set()/flush()) }
  // emit(x,y,z, vx,vy,vz, life, size0, size1, alpha, {r,g,b}, gravity?, drag?) : gravity is a y acceleration, drag a 1/s rate
  function points(scene, N, o) {
    o = o || {}
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), col = new Float32Array(N * 3)
    const aPos = new THREE.BufferAttribute(pos, 3), aSize = new THREE.BufferAttribute(size, 1), aAlpha = new THREE.BufferAttribute(alpha, 1), aCol = new THREE.BufferAttribute(col, 3)
    ;[aPos, aSize, aAlpha, aCol].forEach(a => a.setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('position', aPos); geo.setAttribute('aSize', aSize); geo.setAttribute('aAlpha', aAlpha); geo.setAttribute('aColor', aCol)
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: makeSoft() }, uScale, uLight, uMin: { value: o.minPx || 0 }, uMax: { value: o.maxPx || 200 } },
      vertexShader: VERT_P, fragmentShader: FRAG_P,
      transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false; pts.renderOrder = 5; pts.visible = false
    scene.add(pts)
    const x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N)
    const age = new Float32Array(N).fill(1), life = new Float32Array(N).fill(1), s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N)
    const gr = new Float32Array(N), dr = new Float32Array(N)
    let next = 0, live = 0
    const up = () => { aPos.needsUpdate = true; aSize.needsUpdate = true; aAlpha.needsUpdate = true; aCol.needsUpdate = true }
    const P = {
      pts, mat, N,
      get alive() { return live },
      emit(px, py, pz, pvx, pvy, pvz, lf, sa, sb, al, c, g, d) {
        const i = next; next = (next + 1) % N
        if (age[i] >= life[i]) live++
        x[i] = px; y[i] = py; z[i] = pz; vx[i] = pvx; vy[i] = pvy; vz[i] = pvz
        age[i] = 0; life[i] = lf; s0[i] = sa; s1[i] = sb; a0[i] = al; gr[i] = g || 0; dr[i] = d || 0
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
        pts.visible = true
      },
      update(dt) {
        if (live === 0) return
        let n = 0
        for (let i = 0; i < N; i++) {
          if (age[i] >= life[i]) continue
          age[i] += dt
          const u = age[i] / life[i]
          if (u >= 1) { size[i] = 0; alpha[i] = 0; continue }
          n++
          vy[i] += gr[i] * dt
          if (dr[i] > 0) { const k = Math.exp(-dr[i] * dt); vx[i] *= k; vy[i] *= k; vz[i] *= k }
          x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt
          pos[i * 3] = x[i]; pos[i * 3 + 1] = y[i]; pos[i * 3 + 2] = z[i]
          size[i] = s0[i] + (s1[i] - s0[i]) * u
          alpha[i] = a0[i] * Math.min(1, u * 8) * (1 - u)
        }
        live = n
        up()
        if (n === 0) pts.visible = false
      },
      // manual pools (leaves): write a slot directly, then flush()
      set(i, px, py, pz, sz, al, c) { pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz; size[i] = sz; alpha[i] = al; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b },
      flush() { up() },
      // worst case for measurements: every slot alive
      fill(cx, cy, cz, spread, c) { for (let i = 0; i < N; i++) P.emit(cx + (Math.random() - 0.5) * spread, cy + Math.random(), cz + (Math.random() - 0.5) * spread, 0.1, 0.2, 0.1, 60, 0.4, 0.8, 0.5, c) },
      clear() { age.fill(1); size.fill(0); alpha.fill(0); live = 0; pts.visible = false; up() },
    }
    return P
  }

  // o: { fadeIn, fadeOut } as fractions of life. spawn(x,y,z, yaw, sx0,sz0, sx1,sz1, life, alpha, cell, {r,g,b}, delay?)
  function decals(scene, N, o) {
    o = o || {}
    const fi = o.fadeIn || 0.1, fo = o.fadeOut || 0.6
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2)
    const aA = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), aCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), aCell = new THREE.InstancedBufferAttribute(new Float32Array(N), 1)
    ;[aA, aCol, aCell].forEach(a => a.setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aA', aA); geo.setAttribute('aCol', aCol); geo.setAttribute('aCell', aCell)
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: makeAtlas() }, uLight },
      vertexShader: VERT_D, fragmentShader: FRAG_D,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
    const mesh = new THREE.InstancedMesh(geo, mat, N)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false; mesh.renderOrder = o.order || 3; mesh.visible = false
    mesh.castShadow = false; mesh.receiveShadow = false
    scene.add(mesh)
    const m = mesh.instanceMatrix.array
    const x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), yaw = new Float32Array(N)
    const ax0 = new Float32Array(N), az0 = new Float32Array(N), ax1 = new Float32Array(N), az1 = new Float32Array(N)
    const age = new Float32Array(N).fill(1), life = new Float32Array(N).fill(1), a0 = new Float32Array(N)
    let next = 0, live = 0
    const D = {
      mesh, mat, N,
      get alive() { return live },
      spawn(px, py, pz, ya, sx0, sz0, sx1, sz1, lf, al, cell, c, delay) {
        const i = next; next = (next + 1) % N
        if (age[i] >= life[i]) live++
        x[i] = px; y[i] = py; z[i] = pz; yaw[i] = ya; ax0[i] = sx0; az0[i] = sz0; ax1[i] = sx1; az1[i] = sz1
        age[i] = -(delay || 0); life[i] = lf; a0[i] = al
        aCell.array[i] = cell; aCol.array[i * 3] = c.r; aCol.array[i * 3 + 1] = c.g; aCol.array[i * 3 + 2] = c.b
        aCell.needsUpdate = true; aCol.needsUpdate = true
        mesh.visible = true
      },
      update(dt) {
        if (live === 0) return
        let n = 0
        for (let i = 0; i < N; i++) {
          if (age[i] >= life[i]) continue
          age[i] += dt
          const u = age[i] / life[i], o4 = i * 16
          if (u >= 1) { m[o4] = m[o4 + 8] = 0; aA.array[i] = 0; continue }
          n++
          if (u < 0) { m[o4] = m[o4 + 2] = m[o4 + 8] = m[o4 + 10] = 0; aA.array[i] = 0; continue }
          const sx = ax0[i] + (ax1[i] - ax0[i]) * u, sz = az0[i] + (az1[i] - az0[i]) * u, c = Math.cos(yaw[i]), s = Math.sin(yaw[i])
          m[o4] = c * sx; m[o4 + 1] = 0; m[o4 + 2] = -s * sx; m[o4 + 3] = 0
          m[o4 + 4] = 0; m[o4 + 5] = 1; m[o4 + 6] = 0; m[o4 + 7] = 0
          m[o4 + 8] = s * sz; m[o4 + 9] = 0; m[o4 + 10] = c * sz; m[o4 + 11] = 0
          m[o4 + 12] = x[i]; m[o4 + 13] = y[i]; m[o4 + 14] = z[i]; m[o4 + 15] = 1
          aA.array[i] = a0[i] * Math.min(1, u / fi) * Math.min(1, (1 - u) / fo)
        }
        live = n
        mesh.instanceMatrix.needsUpdate = true; aA.needsUpdate = true
        if (n === 0) mesh.visible = false
      },
      fill(cx, cy, cz, spread, c) { for (let i = 0; i < N; i++) D.spawn(cx + (Math.random() - 0.5) * spread, cy, cz + (Math.random() - 0.5) * spread, Math.random() * 6, 0.3, 0.9, 0.3, 0.9, 60, 0.5, 2, c) },
      clear() { age.fill(1); aA.array.fill(0); m.fill(0); live = 0; mesh.visible = false; mesh.instanceMatrix.needsUpdate = true; aA.needsUpdate = true },
    }
    D.clear()
    return D
  }

  // once per frame: pixels per world unit at distance 1 (point size in world units -> pixels)
  function tick() {
    const h = G.renderer.domElement.height, fov = G.camera.fov * Math.PI / 180
    uScale.value = h / (2 * Math.tan(fov / 2))
  }
  return { points, decals, tick, light: uLight, rgb }
}
