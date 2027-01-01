// The island scene: sky, light, sea, terrain, roads, scenery, the five village entrances, and the world helpers
// other modules use (see the API block in main.js).
import * as THREE from '../../vendor/three.module.min.js'
import * as L from '../layout.js'
import * as K from '../engine/kit.js'
import { createTerrain, ribbon, DEEP } from './terrain.js'
import { buildScenery } from './scenery.js'
import { buildPlaza, buildHill, buildDocks, buildAirstrip, buildLaunchPad, buildGarage, buildSkyIsles } from './areas.js'

const ENT_GOLD = '#ffcf4a', ENT_DONE = '#5fe3a1'
const ENT_SCALE = 1.15

export function install(G) {
  const scene = G.scenes.island
  const touchy = navigator.maxTouchPoints > 0 || 'ontouchstart' in window

  // ---- sky, fog, light ----
  const horizon = new THREE.Color('#d2ecff'), top = new THREE.Color('#3b97e6')
  scene.fog = new THREE.Fog('#d2ecff', 110, 420)
  const skyGeo = new THREE.SphereGeometry(1000, 24, 14), sp = skyGeo.attributes.position, sc = [], tmp = new THREE.Color()
  for (let i = 0; i < sp.count; i++) {
    const y = Math.max(0, sp.getY(i) / 1000)
    tmp.copy(horizon).lerp(top, Math.min(1, Math.pow(y, 0.55) * 1.3))
    sc.push(tmp.r, tmp.g, tmp.b)
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3))
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }))
  sky.renderOrder = -10
  sky.frustumCulled = false
  scene.add(sky)

  scene.add(new THREE.HemisphereLight('#eaf6ff', '#c3e6a2', 0.95))
  const sun = new THREE.DirectionalLight('#fff1d8', 2.3)
  const SUN_OFF = new THREE.Vector3(-28, 52, 30)
  sun.castShadow = true
  sun.shadow.mapSize.set(touchy ? 1024 : 2048, touchy ? 1024 : 2048)
  const shc = sun.shadow.camera
  shc.left = -48; shc.right = 48; shc.top = 48; shc.bottom = -48; shc.near = 5; shc.far = 160
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3
  scene.add(sun, sun.target)
  G.sun = sun

  // ---- sea ----
  const seaGeo = new THREE.PlaneGeometry(900, 900, 120, 120)
  seaGeo.rotateX(-Math.PI / 2)
  const seaMat = new THREE.MeshStandardMaterial({ color: '#25b3ea', transparent: true, opacity: 0.84, roughness: 0.35, flatShading: true })
  const uTime = { value: 0 }
  seaMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = vec3(position);\n transformed.y += sin(position.x*0.27+uTime*0.9)*0.1 + cos(position.z*0.23-uTime*0.7)*0.1 + sin((position.x+position.z)*0.5+uTime*1.3)*0.045;')
  }
  const sea = new THREE.Mesh(seaGeo, seaMat)
  sea.position.y = -0.02
  scene.add(sea)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), K.mat(DEEP))
  floor.position.y = -5
  floor.receiveShadow = false
  scene.add(floor)

  // ---- clouds: one instanced mesh, rotating very slowly ----
  const cloudGroup = new THREE.Group()
  const puffs = []
  const cr = K.rng(13)
  for (let i = 0; i < 18; i++) {
    const a = cr() * 6.283, d = 140 + cr() * 330, cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = 85 + cr() * 60, s = 4 + cr() * 6
    ;[[0, 0, 0, 1.6], [1.8, -0.1, 0.3, 1.2], [-1.7, -0.15, -0.2, 1.1], [0.5, 0.5, -0.4, 1.1]].forEach(q => puffs.push({ x: cx + q[0] * s, y: cy + q[1] * s, z: cz + q[2] * s, ry: 0, s: q[3] * s }))
  }
  K.instancedProp(cloudGroup, [{ geo: K.ico(1, 1), color: '#ffffff', scale: [1, 0.62, 1] }], puffs, { shadow: false }).forEach(m => { m.material = K.mat('#ffffff', { em: '#ffffff', ei: 0.55, flat: false }); m.receiveShadow = false })
  scene.add(cloudGroup)
  const backdrop = [sky, sun, sun.target, sea, floor, cloudGroup, ...scene.children.filter(o => o.isHemisphereLight)]

  // ---- terrain ----
  const T = createTerrain()
  scene.add(T.mesh)
  const BW = L.BEACH_WIDTH
  G.heightAt = T.heightAt
  G.isLand = (x, z) => T.heightAt(x, z) > 0.15
  G.waterAt = T.waterAt
  const platforms = []
  // Paving lies on the terrain: the plaza discs (areas.js) and the road ribbons (below). Feet stand on top of it.
  const paving = (x, z) => {
    const d = Math.hypot(x - L.PLAZA.x, z - L.PLAZA.z)
    if (d < L.PLAZA.r) return d < 4.2 ? 0.17 : d < 8 ? 0.14 : 0.1
    for (const r of T.roads) for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], ex = r.pts[i][0] - ax, ez = r.pts[i][1] - az
      const k = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)))
      if (Math.hypot(x - ax - ex * k, z - az - ez * k) < r.width / 2) return 0.07
    }
    return 0
  }
  G.groundAt = (x, z, fromY) => {
    if (fromY !== undefined && fromY > 6) for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i]
      if (fromY > p.y - 3 && Math.hypot(x - p.x, z - p.z) < p.r) return p.y
    }
    return T.heightAt(x, z) + paving(x, z)
  }
  // nearest platform whose altitude is close to y (so a walker up there stays on it)
  const platformFor = y => { for (let i = 0; i < platforms.length; i++) if (Math.abs(platforms[i].y - y) < 3) return platforms[i]; return null }

  // lake water
  const lk = new THREE.Mesh(new THREE.CircleGeometry(1, 48), K.mat('#3cc2f0', { opacity: 0.88, rough: 0.25 }))
  lk.rotation.x = -Math.PI / 2
  lk.scale.set(L.LAKE.rx * 1.14, L.LAKE.rz * 1.14, 1)
  lk.position.set(L.LAKE.x, T.LAKE_WATER, L.LAKE.z)
  scene.add(lk)

  // ---- roads ----
  const roadMat = K.mat('#efd596', { rough: 1, side: THREE.DoubleSide })
  // Inside the plaza the road runs under the plaza discs: sink it there, or the two nearly coplanar surfaces z-fight and
  // the road shows through the plaza from some camera angles.
  const PZ = L.PLAZA
  const roadH = (x, z) => {
    const d = Math.hypot(x - PZ.x, z - PZ.z)   // full sink well inside the plaza, none just outside its edge
    return T.heightAt(x, z) - 0.2 * Math.min(1, Math.max(0, (PZ.r + 0.4 - d) / 1.2))
  }
  T.roads.forEach((r, i) => {
    const m = new THREE.Mesh(ribbon(r.pts, r.width, roadH, 0.06 + i * 0.004), roadMat)
    m.receiveShadow = true
    scene.add(m)
  })

  buildPlaza(G, scene)
  buildHill(G, scene, T)
  const parts = {}
  parts.docks = buildDocks(G, scene)
  Object.assign(parts, buildAirstrip(G, scene))
  parts.launchPad = buildLaunchPad(G, scene)
  parts.garage = buildGarage(G, scene)
  buildSkyIsles(G, scene, platforms)
  const scen = buildScenery(G, scene, T)

  // ---- world helpers ----
  G.world = {
    scatterOk: (x, z, margin) => scen.scatterOk(x, z, margin),
    reserve: (x, z, r) => T.reserve(x, z, r, false),
    addPlatform: p => { platforms.push(p) },
    platformFor,
    backdrop, // sky, lights, sea, clouds (and stars, moon, sun from daynight.js): lent to the personal island while it is shown
    parts,
    go,
    addEntrance,
    LAKE_WATER: T.LAKE_WATER,
  }

  // Where a link goes from inside the World:
  //   'scene:planet'      the Arcade Planet scene
  //   '/' and full URLs   a new tab (the home page is the site itself; Discord and the like are other sites)
  //   any other site path a page window inside the World (engine/play.js); `from` = { title, target, front, up, dist }
  //                       makes the camera fly to the building first
  function go(to, from) {
    G.save.flush()
    if (to === 'scene:planet') { G.switchScene('planet'); return }
    if (to === '/' || /^https?:/i.test(to)) {
      // 'noopener' as a feature makes window.open return null even on success, so cut the opener by hand
      const w = window.open(to, '_blank')
      if (w) { try { w.opener = null } catch (e) { /* cross-origin, already isolated */ } } else location.href = to
      return
    }
    if (G.play && G.play.open({ kind: 'page', id: to, src: to, ...(from || {}) })) return
    location.href = to
  }

  // ---- entrances ----
  const entrances = {}
  function addEntrance(def) {
    const sceneId = def.scene || 'island'
    const target = G.scenes[sceneId] || scene
    const gy = def.y !== undefined ? def.y : G.heightAt(def.x, def.z)
    const ry = def.ry !== undefined ? def.ry : Math.atan2(L.PLAZA.x - def.x, L.PLAZA.z - def.z)
    const g = K.grp(target, def.x, gy, def.z, ry)
    const padY = def.y !== undefined ? 0 : 0.02
    K.add(g, K.cyl(4.4, 4.7, 0.3, 24), '#f1e0b4', 0, padY + 0.1, 0).castShadow = false
    if (def.build) def.build(g, G, def)
    else K.landmark(g, def.kind, 0, 0.2, 0, 0, ENT_SCALE)
    if (def.collider !== false && sceneId === 'island') G.addCollider(def.x, def.z, def.colliderR || 2.4)
    const done = () => G.save.visited(def.id)
    const tagH = def.tagY !== undefined ? def.tagY : K.tagHeight(def.kind) * ENT_SCALE + 0.6
    const tag = G.ui.label3d('ent-' + def.id, { x: def.x, y: gy + tagH, z: def.z, text: def.name, sub: def.sub, scene: sceneId, max: 130, cls: done() ? 'visited' : '' })
    const ring = G.interact.add({
      id: 'ent-' + def.id, x: def.x, z: def.z, y: def.y, r: L.ENTRANCE_RADIUS, scene: sceneId, ring: done() ? ENT_DONE : ENT_GOLD,
      label: 'Enter ' + def.name, hint: def.sub,
      onEnter() {
        if (G.save.visit(def.id)) {
          G.emit('entrance', def.id)
          const v = L.VILLAGE_ENTRANCE_IDS
          if (v.indexOf(def.id) >= 0) G.ui.toast('Visited ' + def.name + ' (' + v.filter(i => G.save.visited(i)).length + ' of ' + v.length + ' village places)')
        }
        refresh()
      },
      onUse() {
        // the camera flies to the building's front (local +z), then the page opens over it
        const front = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry))
        const target = new THREE.Vector3(def.x, gy + tagH * 0.42, def.z).addScaledVector(front, 2)
        go(def.to, { title: def.name, target, front, up: new THREE.Vector3(0, 1, 0), dist: Math.max(9, tagH * 1.1) })
      },
    })
    function refresh() { const d = done(); ring.setColor(d ? ENT_DONE : ENT_GOLD); tag.set({ cls: d ? 'visited' : '' }) }
    entrances[def.id] = { def, group: g, ring, tag, refresh }
    return entrances[def.id]
  }
  L.ENTRANCES.filter(e => L.VILLAGE_ENTRANCE_IDS.indexOf(e.id) >= 0).forEach(addEntrance)
  G.on('import', () => { for (const k in entrances) entrances[k].refresh() })

  // ---- scene registration ----
  G.registerScene('island', {
    scene,
    defaultMode: 'walk',
    enter() { /* the walker is placed by the walk mode */ },
    exit() {},
  })

  // ---- per frame: sky follows camera, shadow follows the player, water and clouds move ----
  const snap = 2
  G.addUpdater(dt => {
    if (sky.parent !== G.scene) return
    const c = G.camera.position
    sky.position.copy(c)
    uTime.value = G.time
    cloudGroup.rotation.y += dt * 0.004
    const tx = Math.round(G.player.x / snap) * snap, tz = Math.round(G.player.z / snap) * snap
    sun.target.position.set(tx, G.player.y, tz)
    sun.position.set(tx + SUN_OFF.x, G.player.y + SUN_OFF.y, tz + SUN_OFF.z)
  })
}
