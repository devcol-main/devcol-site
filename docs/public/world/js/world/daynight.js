// Game clock + day/night lighting for the island scene. One full day = DAY_SECONDS real seconds.
// G.clock = { t (0..1, 0 = midnight), hour (0..24), isNight, paused, set(hour), enabled, source, DAY_SECONDS }.
// source: null, or a function returning the hour. While it is set the shared online time replaces the local clock (js/online).
// It drives the pieces island.js built (sky dome vertex colours, fog, hemisphere light, the shadow-casting G.sun, cloud material)
// by finding them in G.scenes.island, and adds stars, moon/sun discs, lit windows and lamp pools. Nothing allocates per frame.
import * as THREE from '../../vendor/three.module.min.js'
import * as K from '../engine/kit.js'

const DAY_SECONDS = 600
const START_HOUR = 8
const NOON_HOUR = 12

// Keyframes (hour). Fields: top/hor sky, fog, sun colour + intensity, moon intensity, hemisphere sky/ground + intensity,
// glow (sunset glow strength on the sky), n (nightness 0..1: stars, windows, lamps), cloud colour + emissive intensity.
// Hours 10..15.5 hold exactly the original daytime look.
const KEYS = [
  { h: 0, top: '#0e1b4a', hor: '#2c4585', fog: '#22346c', fn: 95, ff: 380, sc: '#ffffff', si: 0, mi: 0.62, hs: '#8aa2e0', hg: '#4b5d96', hi: 1.0, glow: 0, n: 1, cc: '#55639a', ce: 0.06 },
  { h: 4.6, top: '#0e1b4a', hor: '#2c4585', fog: '#22346c', fn: 95, ff: 380, sc: '#ffffff', si: 0, mi: 0.62, hs: '#8aa2e0', hg: '#4b5d96', hi: 1.0, glow: 0, n: 1, cc: '#55639a', ce: 0.06 },
  { h: 5.3, top: '#6c86c8', hor: '#ffb27a', fog: '#efb592', fn: 100, ff: 400, sc: '#ffd8b8', si: 2.0, mi: 0.1, hs: '#fff0e6', hg: '#cde0a8', hi: 1.0, glow: 1, n: 0.5, cc: '#ffc4a0', ce: 0.3 },
  { h: 8, top: '#4a9be0', hor: '#f2e0c4', fog: '#ebe0cc', fn: 108, ff: 415, sc: '#ffe4bc', si: 2.0, mi: 0, hs: '#f0f2ee', hg: '#c6e2a0', hi: 0.92, glow: 0.2, n: 0, cc: '#fff4e8', ce: 0.5 },
  { h: 10, top: '#3b97e6', hor: '#d2ecff', fog: '#d2ecff', fn: 110, ff: 420, sc: '#fff1d8', si: 2.3, mi: 0, hs: '#eaf6ff', hg: '#c3e6a2', hi: 0.95, glow: 0, n: 0, cc: '#ffffff', ce: 0.55 },
  { h: 15.5, top: '#3b97e6', hor: '#d2ecff', fog: '#d2ecff', fn: 110, ff: 420, sc: '#fff1d8', si: 2.3, mi: 0, hs: '#eaf6ff', hg: '#c3e6a2', hi: 0.95, glow: 0, n: 0, cc: '#ffffff', ce: 0.55 },
  { h: 17.6, top: '#5870b8', hor: '#ff9a5c', fog: '#f0a878', fn: 100, ff: 400, sc: '#ffd2a8', si: 2.0, mi: 0.1, hs: '#ffeadb', hg: '#c4d49c', hi: 0.98, glow: 1, n: 0.2, cc: '#ffb48a', ce: 0.3 },
  { h: 18.9, top: '#2b3170', hor: '#c8607a', fog: '#7c5c88', fn: 95, ff: 390, sc: '#ffa890', si: 0.9, mi: 0.4, hs: '#a8a8d8', hg: '#70749a', hi: 0.9, glow: 0.7, n: 0.75, cc: '#c88aa8', ce: 0.18 },
  { h: 20.4, top: '#0e1b4a', hor: '#2c4585', fog: '#22346c', fn: 95, ff: 380, sc: '#ffffff', si: 0, mi: 0.62, hs: '#8aa2e0', hg: '#4b5d96', hi: 1.0, glow: 0, n: 1, cc: '#55639a', ce: 0.06 },
  { h: 24, top: '#0e1b4a', hor: '#2c4585', fog: '#22346c', fn: 95, ff: 380, sc: '#ffffff', si: 0, mi: 0.62, hs: '#8aa2e0', hg: '#4b5d96', hi: 1.0, glow: 0, n: 1, cc: '#55639a', ce: 0.06 },
]
const C = s => new THREE.Color(s)
KEYS.forEach(k => { ['top', 'hor', 'fog', 'sc', 'hs', 'hg', 'cc'].forEach(f => { k[f] = C(k[f]) }) })

export function install(G) {
  const scene = G.scenes.island
  const sun = G.sun
  if (!sun) return

  // ---- find what island.js built ----
  let sky = null, hemi = null
  scene.children.forEach(o => {
    if (o.isHemisphereLight) hemi = o
    if (o.isMesh && o.renderOrder === -10 && o.geometry.attributes.color) sky = o
  })
  if (!sky || !hemi || !scene.fog) return
  const skyGeo = sky.geometry, skyPos = skyGeo.attributes.position, skyCol = skyGeo.attributes.color
  const NV = skyPos.count
  const vk = new Float32Array(NV), vx = new Float32Array(NV), vz = new Float32Array(NV)
  for (let i = 0; i < NV; i++) {
    const y = Math.max(0, skyPos.getY(i) / 1000)
    vk[i] = Math.min(1, Math.pow(y, 0.55) * 1.3)
    const hx = skyPos.getX(i), hz = skyPos.getZ(i), hl = Math.hypot(hx, hz) || 1
    vx[i] = hx / hl; vz[i] = hz / hl
  }
  const cloudMat = K.mat('#ffffff', { em: '#ffffff', ei: 0.55, flat: false })
  const cloudMat2 = K.mat('#ffffff', { em: '#ffffff', ei: 0.32 }) // K.cloud() puffs on the isles
  const lampMat = K.glow('#ffe9a8', 1.0)
  const winMat0 = K.mat('#8fd3ff')

  // ---- the clock ----
  const clock = {
    t: START_HOUR / 24, hour: START_HOUR, isNight: false, paused: false, enabled: true, source: null, DAY_SECONDS,
    set(h) { h = ((h % 24) + 24) % 24; clock.hour = h; clock.t = h / 24; dirty = true; apply(true) },
  }
  G.clock = clock
  let dirty = true, since = 1

  // ---- sun direction: noon = island.js's original offset, arcing over the sky ----
  const OFF = { x: -28, y: 52, z: 30 }
  const LEN = Math.hypot(OFF.x, OFF.y, OFF.z)
  const M = { x: OFF.x / LEN, y: OFF.y / LEN, z: OFF.z / LEN }
  const hl = Math.hypot(OFF.x, OFF.z)
  const A = { x: OFF.z / hl, z: -OFF.x / hl } // horizontal, perpendicular to the noon azimuth
  const sdir = { x: 0, y: 1, z: 0 }

  // ---- night dressing: stars, moon, sun disc, window material, lamp pools ----
  const SR = 920
  const starN = 650, sp = new Float32Array(starN * 3), scol = new Float32Array(starN * 3)
  const sr = K.rng(77)
  for (let i = 0; i < starN; i++) {
    const u = sr(), v = sr(), th = u * 6.2832, y = 0.04 + v * 0.96, r = Math.sqrt(1 - y * y), b = 0.45 + sr() * 0.55, tint = sr()
    sp[i * 3] = Math.cos(th) * r * SR; sp[i * 3 + 1] = y * SR; sp[i * 3 + 2] = Math.sin(th) * r * SR
    scol[i * 3] = b * (0.85 + tint * 0.15); scol[i * 3 + 1] = b * 0.92; scol[i * 3 + 2] = b * (1 - tint * 0.12)
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  starGeo.setAttribute('color', new THREE.BufferAttribute(scol, 3))
  const starMat = new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false })
  const stars = new THREE.Points(starGeo, starMat)
  stars.frustumCulled = false; stars.renderOrder = -9; stars.visible = false
  scene.add(stars)

  function discTex(inner, mid, outer, hasCrater) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128
    const g = cv.getContext('2d')
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, inner); gr.addColorStop(0.3, inner); gr.addColorStop(0.34, mid); gr.addColorStop(0.6, outer); gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
    if (hasCrater) {
      g.fillStyle = 'rgba(150,165,205,0.35)'
      ;[[56, 54, 6], [72, 68, 4], [60, 74, 3.5]].forEach(c => { g.beginPath(); g.arc(c[0], c[1], c[2], 0, 6.2832); g.fill() })
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const mkSprite = (tex, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, toneMapped: false, depthWrite: false }))
    s.scale.set(size, size, 1); s.renderOrder = -8; s.frustumCulled = false; s.visible = false
    scene.add(s)
    return s
  }
  const moon = mkSprite(discTex('rgba(236,241,255,1)', 'rgba(150,175,235,0.35)', 'rgba(110,140,220,0.08)', true), 190)
  const sunDisc = mkSprite(discTex('rgba(255,244,214,1)', 'rgba(255,190,110,0.4)', 'rgba(255,160,90,0.1)', false), 260)

  const winMat = new THREE.MeshStandardMaterial({ color: '#8fd3ff', flatShading: true, roughness: 0.85, emissive: new THREE.Color('#ffd68a'), emissiveIntensity: 0 })
  const poolMat = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,214,140,0.9)'); gr.addColorStop(0.5, 'rgba(255,190,100,0.28)'); gr.addColorStop(1, 'rgba(255,170,80,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  })()
  if (G.world.backdrop) { G.world.backdrop.push(stars, moon, sunDisc); G.world.winMat = winMat } // winMat: windows that light up at night
  let dressed = false
  function dress() { // runs on the first frame, when every module has added its meshes
    dressed = true
    const wp = new THREE.Vector3()
    const pools = []
    scene.traverse(o => {
      if (!o.isMesh) return
      if (o.material === winMat0) o.material = winMat
      else if (o.material === lampMat && o.parent === scene) { o.getWorldPosition(wp); pools.push([wp.x, wp.z]) }
    })
    const geo = new THREE.CircleGeometry(3.2, 20); geo.rotateX(-Math.PI / 2)
    pools.forEach(p => {
      const m = new THREE.Mesh(geo, poolMat)
      m.position.set(p[0], G.heightAt(p[0], p[1]) + 0.16, p[1])
      m.renderOrder = 2; m.castShadow = false; m.receiveShadow = false
      scene.add(m)
    })
  }

  // ---- keyframe sampling (in place) ----
  const cur = { top: C('#000'), hor: C('#000'), fog: C('#000'), sc: C('#000'), hs: C('#000'), hg: C('#000'), cc: C('#000'), fn: 0, ff: 0, si: 0, mi: 0, hi: 0, glow: 0, n: 0, ce: 0 }
  const GLOW = C('#ff8a4a'), MOONC = C('#a9bfff'), tmp = C('#000')
  function sample(h) {
    let i = 0
    while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++
    const a = KEYS[i], b = KEYS[i + 1]
    let f = (h - a.h) / (b.h - a.h)
    f = f < 0 ? 0 : f > 1 ? 1 : f
    f = f * f * (3 - 2 * f)
    cur.top.copy(a.top).lerp(b.top, f); cur.hor.copy(a.hor).lerp(b.hor, f); cur.fog.copy(a.fog).lerp(b.fog, f)
    cur.sc.copy(a.sc).lerp(b.sc, f); cur.hs.copy(a.hs).lerp(b.hs, f); cur.hg.copy(a.hg).lerp(b.hg, f); cur.cc.copy(a.cc).lerp(b.cc, f)
    cur.fn = a.fn + (b.fn - a.fn) * f; cur.ff = a.ff + (b.ff - a.ff) * f
    cur.si = a.si + (b.si - a.si) * f; cur.mi = a.mi + (b.mi - a.mi) * f; cur.hi = a.hi + (b.hi - a.hi) * f
    cur.glow = a.glow + (b.glow - a.glow) * f; cur.n = a.n + (b.n - a.n) * f; cur.ce = a.ce + (b.ce - a.ce) * f
  }

  function apply(forceSky) {
    const h = clock.hour
    sample(h)
    clock.isNight = h < 5.5 || h >= 19.8
    // sun direction (true, may be below the horizon)
    const th = (h - 12) / 12 * Math.PI, s = Math.sin(th), c = Math.cos(th)
    sdir.x = s * A.x + c * M.x; sdir.y = c * M.y; sdir.z = s * A.z + c * M.z
    // shadow light: the sun above the horizon, the moon (opposite) below it. Fade through the switch, keep the angle usable.
    const up = sdir.y > -0.1
    let lx = up ? sdir.x : -sdir.x, ly = up ? sdir.y : -sdir.y, lz = up ? sdir.z : -sdir.z
    const fade = Math.min(1, Math.max(0, up ? (sdir.y + 0.1) / 0.15 : (-sdir.y - 0.1) / 0.15))
    if (ly < 0.3) { const k = Math.sqrt((1 - 0.09) / Math.max(1e-6, lx * lx + lz * lz)); lx *= k; lz *= k; ly = 0.3 }
    sun.userData.dx = lx; sun.userData.dy = ly; sun.userData.dz = lz
    if (up) { sun.color.copy(cur.sc); sun.intensity = cur.si * fade } else { sun.color.copy(MOONC); sun.intensity = cur.mi * fade }
    if (up && cur.mi > 0.05) { // dusk/dawn: the moon fills in as the sun weakens
      tmp.copy(cur.sc).lerp(MOONC, cur.mi / (cur.mi + cur.si + 0.001)); sun.color.copy(tmp)
      sun.intensity = (cur.si + cur.mi * 0.5) * fade
    }
    hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi
    const fog = scene.fog
    fog.color.copy(cur.fog); fog.near = cur.fn; fog.far = cur.ff
    cloudMat.color.copy(cur.cc); cloudMat.emissive.copy(cur.cc); cloudMat.emissiveIntensity = cur.ce
    cloudMat2.color.copy(cur.cc); cloudMat2.emissive.copy(cur.cc); cloudMat2.emissiveIntensity = cur.ce * 0.58
    // night dressing
    const n = cur.n
    G.kit.personNight.value = n
    lampMat.emissiveIntensity = 1 + n * 1.6
    winMat.emissiveIntensity = n * n * 1.5
    poolMat.opacity = n * n * 0.42
    const sa = n > 0.55 ? (n - 0.55) / 0.45 : 0
    starMat.opacity = sa; stars.visible = sa > 0.01
    // sky dome vertex colours (cheap: ~375 verts), only when something moved
    if (forceSky || since > 0.15) {
      since = 0
      const gl = cur.glow
      for (let i = 0; i < NV; i++) {
        const k = vk[i]
        let r = cur.hor.r + (cur.top.r - cur.hor.r) * k, g = cur.hor.g + (cur.top.g - cur.hor.g) * k, b = cur.hor.b + (cur.top.b - cur.hor.b) * k
        if (gl > 0) {
          let d = vx[i] * sdir.x + vz[i] * sdir.z
          const hn = Math.hypot(sdir.x, sdir.z) || 1
          d = d / hn
          if (d > 0) {
            const w = gl * d * d * d * (1 - k) * (1 - k) * 0.85
            r += (GLOW.r - r) * w; g += (GLOW.g - g) * w; b += (GLOW.b - b) * w
          }
        }
        skyCol.setXYZ(i, r, g, b)
      }
      skyCol.needsUpdate = true
    }
  }

  // ---- menu setting ----
  const on0 = G.save.setting('daynight')
  clock.enabled = on0 === undefined ? true : !!on0
  if (!clock.enabled) { clock.hour = NOON_HOUR; clock.t = 0.5 }
  if (G.ui && G.ui.addSetting) {
    G.ui.addSetting({
      id: 'daynight', label: 'Day and night cycle',
      get: () => clock.enabled,
      set: v => { clock.enabled = !!v; G.save.setting('daynight', v ? 1 : 0); if (!v) clock.set(NOON_HOUR) },
    })
  }
  apply(true)

  // ---- per frame ----
  const camPos = G.camera.position
  G.addUpdater(dt => {
    if (clock.enabled && (clock.source || !clock.paused)) {
      clock.hour = clock.source ? clock.source() : clock.hour + dt * 24 / DAY_SECONDS
      if (clock.hour >= 24) clock.hour -= 24
      clock.t = clock.hour / 24
      dirty = true
    }
    if (sky.parent !== G.scene) return
    if (!dressed && G.player.scene === 'island') dress()
    since += dt
    if (dirty) { apply(false); dirty = false }
    // shadow light follows the player along the current light direction (island.js snaps the target; we reuse it)
    const tp = sun.target.position
    sun.position.set(tp.x + sun.userData.dx * LEN, tp.y + sun.userData.dy * LEN, tp.z + sun.userData.dz * LEN)
    // sky-attached things follow the camera
    stars.position.copy(camPos)
    if (stars.visible) { stars.rotation.y = clock.hour * 0.02 }
    const sy = sdir.y
    moon.visible = -sy > -0.06 && cur.n > 0.3
    if (moon.visible) { moon.position.set(camPos.x - sdir.x * SR, camPos.y - sdir.y * SR, camPos.z - sdir.z * SR); moon.material.opacity = Math.min(1, (cur.n - 0.3) * 2.5) * Math.min(1, (-sy + 0.06) * 6) }
    sunDisc.visible = sy > -0.04 && sy < 0.62
    if (sunDisc.visible) { sunDisc.position.set(camPos.x + sdir.x * SR, camPos.y + sdir.y * SR, camPos.z + sdir.z * SR); sunDisc.material.opacity = Math.min(1, (0.62 - sy) * 2.2) * Math.min(1, (sy + 0.04) * 12) }
  })
}
