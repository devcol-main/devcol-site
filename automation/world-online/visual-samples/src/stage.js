// Shared stage: renderer, camera, day/evening, walking loop, grid overlay and the small panels. Styles only add looks.
import { THREE, U, col, smooth } from './art.js'
import { DECK, FURN, WALK_R, IDLE_A, LAND } from './plan.js'
const NAMES = { now: '지금', a: 'A', b: 'B', d: 'D', e: 'E', f: 'F' }
const KO = { rug: '러그', sofa: '소파', table: '탁자', chair: '의자', lamp: '스탠드' }
const VIEWS = {
  all: ['전체', [0, 0.6, -0.9], 0.3, 0.5, 29], who: ['캐릭터', [0.55, 0.85, 3.6], 0.2, 0.16, 6.4], home: ['가구', [7.4, 0.6, -4.9], 0.42, 0.5, 10], house: ['집', [-5.9, 2.4, -4.6], 0.5, 0.2, 14.5], water: ['분수', [0, 0.9, 0], -0.5, 0.34, 9.5],
}
const h = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const k in attrs || {}) k.startsWith('on') ? e.addEventListener(k.slice(2), attrs[k]) : e.setAttribute(k, attrs[k]); e.append(...kids); return e }

export function start(S) {
  const q = new URLSearchParams(location.search), clean = q.has('clean'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700
  if (S.cross) document.body.classList.add('site')
  const canvas = h('canvas', { 'aria-label': S.title }); document.body.append(canvas)
  let renderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) } catch (e) { document.body.append(h('p', { class: 'fail' }, '이 브라우저에서 WebGL을 켤 수 없어 3D 화면을 보여줄 수 없습니다.')); return }
  renderer.toneMapping = S.tone; renderer.shadowMap.enabled = true; renderer.shadowMap.type = S.softShadow ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
  renderer.info.autoReset = false
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(S.fov || 34, 1, 0.3, 600)
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target)
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = S.softShadow ? -0.0012 : -0.0005; sun.shadow.normalBias = S.softShadow ? 0.07 : 0.04; sun.shadow.radius = S.softShadow || 1
  Object.assign(sun.shadow.camera, S.cells ? { left: -21, right: 21, top: 19, bottom: -19, near: 5, far: 90 } : { left: -17, right: 17, top: 15, bottom: -15, near: 5, far: 90 })
  scene.fog = new THREE.Fog('#fff', 60, 200)
  if (!S.noSky) {
    const u = { uTop: { value: new THREE.Color() }, uHor: U.uHor, uSunDir: U.uSunDir, uGlow: { value: new THREE.Color() }, uNight: U.uNight }
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 uTop,uHor,uSunDir,uGlow; uniform float uNight; float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} void main(){ vec3 n=normalize(d); vec3 c=mix(uHor,uTop,pow(clamp(n.y,0.,1.),.55)); float s=max(dot(n,normalize(vec3(uSunDir.x,uSunDir.y*.35,uSunDir.z))),0.); c+=uGlow*(pow(s,6.)*.55+pow(s,60.)*.5);
        vec3 g=floor(n*130.); c+=vec3(step(.9975,h(g)))*uNight*smoothstep(.05,.4,n.y)*.7; ${S.sky || ''} gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` }))
    sky.userData.keep = true; sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); S._sky = u
  }
  const ptr = new Map(), base = new THREE.Vector3()
  const ctx = { ptr, scene, renderer, cam, phone, sun, hemi, points: [] }
  if (S.cells) ctx.looks = h('div', { class: 'looks' })
  S.build(ctx)
  const lamps = ctx.points.map(([x, y, z, c, i, d]) => { const p = new THREE.PointLight(c, 0, d, 1.6); p.position.set(x, y, z); p.userData.i = i; scene.add(p); return p }); ctx.lamps = lamps

  // ---- light: everything blends between S.day and S.eve ----
  const ca = new THREE.Color(), mixC = (t, k, a, b) => t.set(a).lerp(ca.set(b), k), mix = (a, b, k) => a + (b - a) * k
  let night = q.has('eve') ? 1 : 0, nightTo = night
  function light() {
    const k = smooth(0, 1, night), d = S.day, e = S.eve; U.uNight.value = k
    mixC(U.uHor.value, k, d.hor, e.hor); mixC(scene.fog.color, k, d.hor, e.hor); scene.fog.near = mix(d.fog[0], e.fog[0], k); scene.fog.far = mix(d.fog[1], e.fog[1], k); U.uFog.value.set(scene.fog.near, scene.fog.far)
    mixC(sun.color, k, d.sun, e.sun); sun.intensity = mix(d.si, e.si, k); mixC(hemi.color, k, d.hs, e.hs); mixC(hemi.groundColor, k, d.hg, e.hg); hemi.intensity = mix(d.hi, e.hi, k)
    const v = new THREE.Vector3(...d.dir).normalize().lerp(new THREE.Vector3(...e.dir).normalize(), k).normalize(); sun.position.copy(v).multiplyScalar(45).add(base); sun.target.position.copy(base); U.uSunDir.value.copy(v); U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / 3)
    mixC(U.uTint.value, k, '#ffffff', e.water || '#8c9ac8'); renderer.toneMappingExposure = mix(d.exp, e.exp, k)
    for (const p of lamps) p.intensity = p.userData.i * k
    if (S._sky) { mixC(S._sky.uTop.value, k, d.top, e.top); mixC(S._sky.uGlow.value, k, d.glow || '#000', e.glow || '#000') } else mixC(renderer.getClearColor(new THREE.Color()), k, d.hor, e.hor), scene.background = scene.background || new THREE.Color(), scene.background.copy(U.uHor.value)
    if (S.light) S.light(ctx, k)
  }

  // ---- camera: drag to orbit, two fingers or wheel to zoom, right drag or two fingers to pan ----
  const T = new THREE.Vector3(), rig = { yaw: 0, pitch: 0, dist: 20, x: 0, y: 0, z: 0 }, want = { ...rig }
  let view = 'all', follow = false // the character view keeps up with the walk
  const setView = (k, snap) => { const v = VIEWS[k], a = innerWidth / innerHeight; view = k; follow = k === 'who'; Object.assign(want, { x: v[1][0], y: v[1][1], z: v[1][2], yaw: v[2], pitch: v[3], dist: v[4] * (k === 'all' ? Math.max(1, Math.min(2.05, 1.5 / a)) : Math.max(1, Math.min(1.5, 0.95 / a))) * 34 / cam.fov }); if (snap) Object.assign(rig, want) }
  const hash = location.hash.slice(1).split(',').map(Number)
  setView(VIEWS[q.get('view')] ? q.get('view') : 'all', true)
  if (hash.length === 6 && hash.every(isFinite)) { [want.yaw, want.pitch, want.dist, want.x, want.y, want.z] = hash; Object.assign(rig, want); view = '' }
  const clamp = () => { if (ctx.indoor) { want.pitch = Math.min(1.35, Math.max(0.12, want.pitch)); want.dist = Math.min(36, Math.max(4, want.dist)); want.x = Math.min(3.5, Math.max(-3.5, want.x)); want.z = Math.min(3, Math.max(-3, want.z)); return } want.pitch = Math.min(1.4, Math.max(0.04, want.pitch)); want.dist = Math.min(80, Math.max(3, want.dist)); want.x = Math.min(14, Math.max(-14, want.x)); want.z = Math.min(12, Math.max(-12, want.z)); want.y = Math.min(6, Math.max(0, want.y)) }
  const pan = (dx, dy) => { follow = false; const s = want.dist * 0.0011; want.x -= (Math.cos(want.yaw) * dx + Math.sin(want.yaw) * dy) * s; want.z -= (-Math.sin(want.yaw) * dx + Math.cos(want.yaw) * dy) * s }
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY, e.button]); try { canvas.setPointerCapture(e.pointerId) } catch (x) { /* synthetic pointer */ } })
  canvas.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return
    const dx = e.clientX - p[0], dy = e.clientY - p[1]
    if (ptr.size === 1) { if (p[2] === 2 || e.shiftKey) pan(dx, dy); else { want.yaw -= dx * 0.006; want.pitch += dy * 0.005 } } else if (ptr.size === 2) {
      const o = [...ptr].find(a => a[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (b > 5) want.dist *= a / b; pan(dx / 2, dy / 2)
    }
    p[0] = e.clientX; p[1] = e.clientY; clamp(); if (view) { view = ''; sync() }
  })
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => ptr.delete(e.pointerId))
  canvas.addEventListener('wheel', e => { e.preventDefault(); want.dist *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022); clamp() }, { passive: false })

  // ---- 1 m grid and footprints over the deck ----
  const grid = new THREE.Group(); grid.visible = q.has('grid'); scene.add(grid)
  { const p = [], y = DECK.y + 0.06, x0 = DECK.x - DECK.w / 2, z0 = DECK.z - DECK.d / 2
    for (let i = 0; i <= DECK.w; i++) p.push(x0 + i, y, z0, x0 + i, y, z0 + DECK.d); for (let j = 0; j <= DECK.d; j++) p.push(x0, y, z0 + j, x0 + DECK.w, y, z0 + j)
    const line = (a, c, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, toneMapped: false, fog: false })); l.renderOrder = 20; grid.add(l) }
    line(p, '#ffffff', 0.45)
    const f = []; for (const [id, x, z, r, w, d] of FURN) { const W = (r % 2 ? d : w) / 2, D = (r % 2 ? w : d) / 2, a = DECK.x + x, b = DECK.z + z, c = [[-W, -D], [W, -D], [W, D], [-W, D]]; for (let i = 0; i < 4; i++) { const m = c[i], n = c[(i + 1) % 4]; f.push(a + m[0], y, b + m[1], a + n[0], y, b + n[1]) } }
    line(f, '#ff2f6d', 1) }

  // ---- the house: swap the island for the room ----
  let away = null, hidden = []
  const veil = h('div', { class: 'veil', 'aria-hidden': 'true' })
  function indoors(v, snap) {
    if (!ctx.room || !!ctx.indoor === v) return
    const go = () => {
      if (v) { away = { ...want, view, follow }; hidden = scene.children.filter(c => c.visible && !c.isLight && !c.userData.keep && c !== sun.target && c !== ctx.room.rm.root); hidden.forEach(c => { c.visible = false }); for (const f of [ctx.player.group, ctx.pet.group]) { f.visible = true } } else hidden.forEach(c => { c.visible = true })
      ctx.indoor = v; ctx.room.rm.root.visible = v; base.copy(v ? ctx.room.base : new THREE.Vector3()); walking = false; me.amt = 0
      if (v) { follow = false; view = ''; Object.assign(want, { x: 0, y: building ? -0.5 : 0.3, z: 0, yaw: 0.5, pitch: 0.66, dist: 15 * Math.max(1, Math.min(2.3, 1.35 / (innerWidth / innerHeight))) }) } else { const { view: a, follow: b, ...w } = away; Object.assign(want, w); view = a; follow = b }
      Object.assign(rig, want); arm(); light(); sync()
    }
    if (snap || still) return go(); veil.classList.add('on'); setTimeout(() => { go(); veil.classList.remove('on') }, 220)
  }
  const arm = () => { if (!ctx.build) return; ctx.build.set(building && !ctx.indoor); ctx.room.build.set(building && !!ctx.indoor); ctx.room.rm.grid.visible = building && !!ctx.indoor }

  // ---- panels ----
  let walking = q.has('walk')
  const ui = h('div', { class: 'ui' }), read = h('div', { class: 'read', 'aria-live': 'off' })
  const go = (k, pick) => { location.href = k + '.html' + (nightTo ? '?eve' : '') + (k !== S.key || !S.pick ? '' : (nightTo ? '&' : '?') + (q.has('demo') ? 'demo&' : '') + Object.entries({ ...S.pick, ...pick }).map(e => e.join('=')).join('&') + (building ? '&build' : '') + (ctx.indoor ? '&room' : '') + (walking ? '&walk' : '')) + '#' + [want.yaw, want.pitch, want.dist, want.x, want.y, want.z].map(v => v.toFixed(3)).join(',') }
  const tabs = h('nav', { class: 'tabs', 'aria-label': '스타일' }, ...Object.keys(NAMES).map(k => h('button', { type: 'button', ...(k === S.key ? { 'aria-current': 'page' } : {}), onclick: () => k !== S.key && go(k) }, NAMES[k])))
  const vb = Object.keys(VIEWS).map(k => [k, h('button', { type: 'button', onclick: () => { setView(k); sync() } }, VIEWS[k][0])])
  const bt = (t, fn) => h('button', { type: 'button', onclick: () => { fn(); sync() } }, t)
  const bNight = bt('저녁', () => { nightTo = nightTo ? 0 : 1 }), bWalk = bt('걷기', () => { walking = !walking }), bGrid = bt('1 m 격자', () => { grid.visible = !grid.visible; if (grid.visible) setView('home') })
  let building = !!S.cells && q.has('build'), flat = null; U.uBuild.value = building ? 1 : 0
  const bBuild = bt('건축 모드', () => { building = !building; if (building && ctx.play) ctx.play.show(null); if (building) { flat = want.pitch; want.pitch = Math.max(want.pitch, 0.78) } else if (flat !== null) want.pitch = flat; arm() })
  const bRoom = bt('집 안', () => { if (ctx.play) ctx.play.show(null); indoors(!ctx.indoor) })
  const note = h('p', { class: 'note' })
  ctx.sync = () => sync(); ctx.want = want; ctx.free = () => { follow = false; if (view) { view = ''; sync() } }
  function sync() {
    document.body.classList.toggle('building', building); document.body.classList.toggle('indoors', !!ctx.indoor); bRoom.textContent = ctx.indoor ? '밖으로' : '집 안'; bWalk.hidden = !!ctx.indoor
    for (const [k, b] of vb) b.setAttribute('aria-pressed', String(k === view))
    bNight.setAttribute('aria-pressed', String(!!nightTo)); bWalk.setAttribute('aria-pressed', String(walking)); bGrid.setAttribute('aria-pressed', String(grid.visible)); bBuild.setAttribute('aria-pressed', String(building))
    note.textContent = grid.visible ? '분홍 선이 지금 데이터의 자리 크기입니다. ' + FURN.map(f => KO[f[0]] + ' ' + f[4] + '×' + f[5]).join(', ') : building && ctx.indoor ? '한 칸은 1 m입니다. ' + (phone ? '가구를 끌어 옮기고, 버튼으로 15도씩 돌립니다.' : '마우스로 옮기고 클릭해 놓습니다. R은 15도 돌리기, Esc는 취소입니다.') : building ? '한 칸은 1 m이고 붉은 자리에는 이미 무언가 있습니다. ' + (ctx.build && ctx.build.land() ? '도구를 고르고 땅을 누르거나 끌면 칸마다 한 단씩 바뀝니다.' : (phone ? '물건을 끌어 옮기고, 버튼으로 15도씩 돌립니다.' : '마우스로 옮기고 클릭해 놓습니다. R은 15도 돌리기, Esc는 취소입니다.')) : ctx.indoor ? '벽은 보는 쪽에서 사라집니다. 건축 모드를 켜면 가구를 놓고 벽과 바닥 색을 바꿀 수 있습니다.' : S.line
  }
  if (!clean) {
    ui.append(h('header', {}, h('div', { class: 'head' }, h('a', { href: 'index.html', class: 'back' }, '비교 목록'), tabs), h('h1', {}, S.title), note), read,
      h('div', { class: 'bar' }, ...(ctx.build ? [ctx.build.bar, ctx.room.build.bar] : []), h('div', { class: 'grp nb', role: 'group', 'aria-label': '시점' }, ...vb.map(v => v[1])), h('div', { class: 'grp', role: 'group', 'aria-label': '장면' }, bNight, bWalk, ...(S.cells ? [bBuild, bRoom] : [bGrid])), ...(ctx.play ? [h('div', { class: 'grp nb', role: 'group', 'aria-label': '놀이' }, ...ctx.play.buttons), ctx.play.sheet] : [])))
    if (ctx.looks) ctx.looks.append(h('div', { class: 'swatch', role: 'group', 'aria-label': '집 모양' }, ...S.houses.map((n, i) => h('button', { type: 'button', 'aria-pressed': String(i === S.pick.h), onclick: () => i !== S.pick.h && go(S.key, { h: i }) }, n))), h('div', { class: 'swatch', role: 'group', 'aria-label': '섬 색' }, ...S.colors.map(([n, c], i) => h('button', { type: 'button', class: 'dot', title: n, 'aria-label': n, 'aria-pressed': String(i === S.pick.c), style: '--c:' + c, onclick: () => i !== S.pick.c && go(S.key, { c: i }) }))))
    if (ctx.play) ui.append(ctx.play.hud, ctx.play.toast)
    document.body.append(veil, ui); sync()
  }

  function size() { const w = innerWidth, hh = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix() }
  let lastA = innerWidth / innerHeight
  addEventListener('resize', () => { size(); const a = innerWidth / innerHeight; if (Math.abs(a - lastA) > 0.05 && view) setView(view); lastA = a }); size(); light()

  // ---- walking loop: round the fountain, the pet a little behind ----
  const me = { a: IDLE_A, amt: walking ? 1 : 0, ph: 0, h: 0.15 }, pet = { h: 0.2 }
  const turn = (a, b, k) => a + (((b - a + Math.PI) % 6.28319 + 6.28319) % 6.28319 - Math.PI) * k
  function people(dt, t) {
    me.amt += ((walking ? 1 : 0) - me.amt) * (1 - Math.exp(-5 * dt)); if (me.amt < 0.004) me.amt = 0
    const sp = (S.speed || 2) * me.amt; me.a += sp * dt / WALK_R; me.ph += sp * dt * (S.stride || 3)
    const face = (a, tang) => walking ? tang : Math.atan2(cam.position.x - Math.sin(a) * WALK_R, cam.position.z - Math.cos(a) * WALK_R)
    const y = S.plazaY || 0, pa = me.a - 0.36, pr = WALK_R + 0.1
    me.h = turn(me.h, walking ? me.a + Math.PI / 2 : Math.max(-0.7, Math.min(0.9, face(me.a))), 1 - Math.exp(-6 * dt)); pet.h = turn(pet.h, walking ? pa + Math.PI / 2 : 0.35, 1 - Math.exp(-6 * dt))
    const P = ctx.player, D = ctx.pet
    P.group.position.set(Math.sin(me.a) * WALK_R, y, Math.cos(me.a) * WALK_R); P.group.rotation.y = me.h; P.pose(me.ph, me.amt, t)
    if (ctx.indoor) { P.group.position.set(1.75, 0, 2).add(base); P.group.rotation.y = 0.15; D.group.position.set(2.45, 0, 2.3).add(base); D.group.rotation.y = -0.1; P.pose(0, 0, t); D.pose(0, 0, t); return }
    D.group.position.set(Math.sin(pa) * pr, y, Math.cos(pa) * pr); D.group.rotation.y = pet.h; D.pose(me.ph * 1.7, me.amt, t)
  }

  if (q.has('room')) indoors(true, true); else if (!clean) arm()
  { let p0 = null; canvas.addEventListener('pointerdown', e => { p0 = e.isPrimary && !e.button ? [e.clientX, e.clientY] : null }); canvas.addEventListener('pointerup', e => { if (!p0 || !ctx.room || building || ctx.indoor || Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 7) return; const i = ctx.build.hitAt(e.clientX, e.clientY); if (ctx.chase) return; if (i && i.k === 'house') indoors(true); else if (ctx.play) ctx.play.tap(i) }) }

  let last = performance.now(), t = +q.get('t') || 0, acc = 0, frames = 0, ms = 0
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); acc += (now - last); last = now; frames++
    t += dt * (still && !walking ? 0.15 : 1); U.uT.value = t
    if (night !== nightTo) { night += Math.sign(nightTo - night) * dt / 1.3; if (Math.abs(night - nightTo) < dt) night = nightTo; light() }
    { const a = U.uBuild.value, b = building ? 1 : 0; if (a !== b) U.uBuild.value = b > a ? Math.min(1, a + dt / 0.7) : Math.max(0, a - dt / 0.35) }
    if (follow && ctx.player.group.parent) { const g = ctx.player.group.position, w = me.amt; want.x = g.x + (0.55 - Math.sin(IDLE_A) * WALK_R) * (1 - w); want.z = g.z + (3.6 - Math.cos(IDLE_A) * WALK_R) * (1 - w) }
    const k = 1 - Math.exp(-9 * dt); for (const n in rig) rig[n] += (want[n] - rig[n]) * k
    const cp = Math.cos(rig.pitch); T.set(rig.x, rig.y, rig.z).add(base); cam.position.set(rig.x + Math.sin(rig.yaw) * cp * rig.dist, Math.max(rig.y + Math.sin(rig.pitch) * rig.dist, S.minY || -0.6), rig.z + Math.cos(rig.yaw) * cp * rig.dist).add(base); cam.lookAt(T)
    people(dt, t); if (ctx.update) ctx.update(t, dt, U.uNight.value); if (ctx.chase) { cam.position.copy(ctx.chase.pos); cam.lookAt(ctx.chase.look) }
    renderer.info.reset(); const a = performance.now()
    renderer.render(scene, cam)
    ms += performance.now() - a
    if (acc > 500) { const I = renderer.info.render, fps = Math.round(frames * 1000 / acc); window.__stats = { calls: I.calls, tris: I.triangles, fps }; read.innerHTML = `<b>${I.calls}</b> 드로우콜<br><b>${Math.round(I.triangles / 100) / 10}k</b> 삼각형<br><b>${fps}</b> fps`; read.title = '그림자 렌더링까지 포함한 한 프레임 값'; acc = frames = ms = 0 }
    if (!window.__ready && t > 0.4) window.__ready = true
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  if (S.cross && !clean && matchMedia('(hover: hover) and (pointer: fine)').matches) crosshair(canvas, still)
  window.__s = { ctx, want, setView, scene, renderer, draw: () => renderer.render(scene, cam) }
}

// The site's crosshair cursor over the 3D view: the arms breathe and spread on a click.
function crosshair(canvas, still) {
  const c = h('div', { class: 'xh', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('b')); document.body.append(c); canvas.style.cursor = 'none'; if (still) c.classList.add('still')
  const at = e => { c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; c.classList.add('on') }
  addEventListener('pointermove', e => { if (e.target === canvas) at(e); else c.classList.remove('on') }); canvas.addEventListener('pointerleave', () => c.classList.remove('on'))
  canvas.addEventListener('pointerdown', e => { at(e); c.classList.add('hit') }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => c.classList.remove('hit'))
}
