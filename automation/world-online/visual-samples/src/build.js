// F only: pick a piece, move it, turn it in 15 degree steps, put it down; and shape the land cell by cell. Mouse, touch and keys.
// Used twice, for the island and for the room inside the house. Nothing here draws the pieces.
import { THREE, U } from './art.js'
import { SIZES, BUDGET } from './terra.js'
export const STEP = Math.PI / 12, SNAP = 0.25
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b)
const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a) n.startsWith('on') ? e.addEventListener(n.slice(2), a[n]) : e.setAttribute(n, a[n]); e.append(...k); return e }

// ---- shapes on the ground: rect = [x, z, w, d, ry] ----
export const rectSd = (x, z, [a, b, w, d, q]) => { const c = Math.cos(q), s = Math.sin(q), u = Math.abs((x - a) * c - (z - b) * s) - w / 2, v = Math.abs((x - a) * s + (z - b) * c) - d / 2; return Math.min(Math.max(u, v), 0) + Math.hypot(Math.max(u, 0), Math.max(v, 0)) }
const corners = ([a, b, w, d, q]) => { const c = Math.cos(q), s = Math.sin(q); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * w / 2, v = j * d / 2; return [a + u * c + v * s, b - u * s + v * c] }) }
export function rectsMeet(A, B) { // separating axes of the two turned rectangles; touching edges are fine
  const p = corners(A), r = corners(B)
  for (const q of [A[4], B[4]]) for (const [i, j] of [[Math.cos(q), -Math.sin(q)], [Math.sin(q), Math.cos(q)]]) { const m = p.map(([x, z]) => x * i + z * j), n = r.map(([x, z]) => x * i + z * j); if (Math.max(...m) <= Math.min(...n) + 0.02 || Math.max(...n) <= Math.min(...m) + 0.02) return false }
  return true
}

// o: key, kinds { id: { name, max, foot: [front offset, w, d], one, again, vary, under } }, make(kind, v) -> Group, ghost(group, on), rects, dots, start, spot(x, z) -> reason or '',
// y(x, z), tops, root, lim [x, z], changed(rects, items), terra (island only), save
export function builder(X, o) {
  let ids = 0; const bank = new Map() // what is inside a piece belongs to the piece, so undo never brings back spent things
  let items = [], held = null, on = false, undo = [], msg = '', bad0 = false, tab = (o.tabs || [['items']])[0][0], tool = null, brush = 2, stroke = null, dirty = false
  const K = o.kinds, off = o.root.position, T = o.terra
  const foot = (k, x, z, q, c = 1) => { const [f, w, d] = K[k].foot.map(v => v * c), a = q * STEP; return [x + Math.sin(a) * f, z + Math.cos(a) * f, w, d, a] }
  const rectOf = i => foot(i.k, i.x, i.z, i.q, i.s), others = () => items.filter(i => i !== held)
  function why(k, x, z, q, c) { // '' when the piece fits here
    const R = foot(k, x, z, q, c), co = Math.cos(R[4]), s = Math.sin(R[4]), y0 = o.y(R[0], R[1]), n = Math.ceil(R[2] / 0.3), m = Math.ceil(R[3] / 0.3)
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (i / n - 0.5) * R[2], v = (j / m - 0.5) * R[3], a = R[0] + u * co + v * s, b = R[1] - u * s + v * co, e = o.spot(a, b); if (e) return e; if (Math.abs(o.y(a, b) - y0) > 0.05) return '높이가 다른 땅에 걸칩니다' }
    if (o.rects.some(r => rectsMeet(R, r)) || o.dots.some(([a, b, r]) => rectSd(a, b, R) < r - 0.04)) return '이미 있는 물건과 겹칩니다'
    const hit = others().find(i => !K[i.k].under === !K[k].under && rectsMeet(R, rectOf(i))); return hit ? josa(K[hit.k].name, '과', '와') + ' 겹칩니다' : ''
  }
  function near(k, x, z, q, c) { // closest spot where it fits, looking outwards in rings
    for (let r = 0; r < 26; r += 0.5) { const n = r ? Math.ceil(r * 6) : 1; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, u = snap(x + Math.cos(a) * r), v = snap(z + Math.sin(a) * r); if (!why(k, u, v, q, c)) return [u, v] } }
    return null
  }
  const snap = v => Math.round(v / SNAP) * SNAP

  // ---- the footprint under the piece in hand ----
  const mark = new THREE.Group(), fill = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, fog: false }), rim = new THREE.LineBasicMaterial({ toneMapped: false, fog: false })
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), fill), line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([a, b]) => new THREE.Vector3(a, 0, b))), rim)
  const front = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.28, 0, 0.12), new THREE.Vector3(0, 0, 0.5), new THREE.Vector3(0.28, 0, 0.12)]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false }))
  mark.add(plane, line, front); mark.visible = false; const tile = new THREE.Mesh(plane.geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, depthTest: false, toneMapped: false, fog: false })); tile.visible = false; tile.renderOrder = 7; o.root.add(tile); for (const [m, n] of [[plane, 5], [line, 6], [front, 6]]) m.renderOrder = n; o.root.add(mark)

  const add = i => { i.s = i.s || 1; i.n = i.n || ++ids; ids = Math.max(ids, i.n); i.d = bank.get(i.n) || (o.check ? o.check(i.k, i.d, i.v) : undefined); if (i.d) bank.set(i.n, i.d); i.g = o.make(i.k, i.v, i.d); i.g.scale.setScalar(i.s); i.y = 0; pose(i); o.root.add(i.g); items.push(i); return i }
  const drop = i => { o.root.remove(i.g); items = items.filter(j => j !== i) }
  const pose = i => { i.g.position.set(i.x, i.y + o.y(i.x, i.z), i.z); i.g.rotation.y = i.q * STEP }
  const plain = deep => ({ items: items.map(({ n, k, x, z, q, v, s, d }) => ({ n, k, x, z, q, v, s, ...(deep && d ? { d } : {}) })), land: T ? T.save() : null })
  function load(st) {
    items.slice().forEach(drop); if (T && st.land) { T.load(st.land); T.build() }
    for (const i of st.items) { if (!K[i.k] || items.filter(j => j.k === i.k).length >= K[i.k].max) continue; const at = why(i.k, i.x, i.z, i.q, i.s) ? near(i.k, i.x, i.z, i.q, i.s) : [i.x, i.z]; if (at) add({ ...i, x: at[0], z: at[1] }) }
    done()
  }
  function done() { o.changed(others().map(rectOf), others()); store() }
  function store() { if (o.save && !held) try { localStorage.setItem(o.key, JSON.stringify(plain(true))) } catch (e) { /* private window */ } }
  const keep = () => { undo.push(JSON.stringify(held ? held.was : plain())); if (undo.length > 40) undo.shift() }

  // ---- taking, moving, turning, putting down ----
  function hold(i, fresh) { const was = plain(); if (fresh) was.items.pop(); held = i; i.was = was; i.fresh = fresh; i.from = [i.x, i.z, i.q, i.v]; tool = null; o.ghost(i.g, true); mark.visible = true; done(); show() }
  function take(k, x, z, q = 0, v, c) {
    if (held) cancel(); const kd = K[k], n = kd.name
    if (kd.one) return hold(items.find(i => i.k === k))
    if (items.filter(i => i.k === k).length >= kd.max) { msg = `${josa(n, '은', '는')} ${kd.max}개까지 놓을 수 있습니다`; return show() }
    if (kd.sum && kd.sum.reduce((n, a) => n + items.filter(i => i.k === a).length, 0) >= kd.cap) { msg = `공방 물건은 모두 합쳐 ${kd.cap}개까지 놓을 수 있습니다`; return show() }
    c = c || kd.size || 1; const o2 = x === undefined ? ground(innerWidth / 2, innerHeight * 0.55) || [0, 7] : [x, z], at = near(k, o2[0], o2[1], q, c)
    if (!at) { msg = `${josa(n, '을', '를')} 놓을 빈자리가 없습니다`; return show() }
    hold(add({ k, x: at[0], z: at[1], q, s: c, d: o.fresh ? o.fresh(k) : undefined, v: v === undefined ? (kd.vary ? (Math.random() * kd.vary) | 0 : 0) : v }), true)
  }
  function restyle() { const n = K[held.k].vary; if (!n) return; held.v = (held.v + 1) % n; o.root.remove(held.g); held.g = o.make(held.k, held.v, held.d); held.g.scale.setScalar(held.s); pose(held); o.root.add(held.g); o.ghost(held.g, true); show() }
  const lim = (v, m) => Math.max(-m, Math.min(m, v))
  function to(x, z) { if (!held) return; held.x = lim(snap(x), o.lim[0]); held.z = lim(snap(z), o.lim[1]); show() }
  function turn(d) { if (!held) return; held.q = (held.q + d + 24) % 24; show() }
  function let_go() { const i = held; o.ghost(i.g, false); held = null; mark.visible = false; return i }
  function put() {
    if (!held) return; const bad = why(held.k, held.x, held.z, held.q, held.s); if (bad) { bar.classList.remove('no'); void bar.offsetWidth; bar.classList.add('no'); return }
    keep(); const i = let_go(), again = K[i.k].again && i.fresh; done(); msg = `${josa(K[i.k].name, '을', '를')} 놓았습니다`
    const run = K[i.k].run, f = i.q * STEP; if (again) take(i.k, i.x + (run ? Math.sin(f) * run : K[i.k].foot[1]), i.z + (run ? Math.cos(f) * run : 0), i.q, i.v, i.s); else show()
  }
  function cancel() { if (!held) return; const i = let_go(); if (i.fresh) drop(i); else { const v = i.v; [i.x, i.z, i.q, i.v] = i.from; if (v !== i.v) { o.root.remove(i.g); i.g = o.make(i.k, i.v, i.d); i.g.scale.setScalar(i.s); o.root.add(i.g) } pose(i) } msg = ''; done(); show() }
  function away() { if (!held || K[held.k].one) return; if (held.fresh) return cancel(); keep(); const i = let_go(); if (o.gone) o.gone(i); drop(i); msg = `${josa(K[i.k].name, '을', '를')} 치웠습니다`; done(); show() }
  function back() { if (!undo.length) return; if (held) cancel(); load(JSON.parse(undo.pop())); msg = '한 단계 되돌렸습니다'; show() }
  function grow() {
    if (held) cancel(); if (T.size >= SIZES.length - 1) return; keep(); T.resize(T.size + 1); T.build(); done(); msg = `섬이 넓어졌습니다 (${T.size + 1}/${SIZES.length})`; show()
  }
  function shape(p) { // one touch of the brush, on every cell once per stroke
    const a = brush === 2 ? Math.floor(p[0]) : Math.round(p[0]), b = brush === 2 ? Math.floor(p[1]) : Math.round(p[1]); let bad = '', did = false
    for (let i = 0; i < brush; i++) for (let j = 0; j < brush; j++) {
      const x = a + i, z = b + j, id = x + ',' + z; if (stroke.seen.has(id)) continue; stroke.seen.add(id)
      const R = [x, z, 1.3, 1.3, 0], hit = items.find(i => rectsMeet(R, rectOf(i))), no = hit ? `${josa(K[hit.k].name, '이', '가')} 있어서 고칠 수 없습니다` : o.keepOff(R) || T.edit(tool, x, z); if (!no) did = true; else if (no !== 'same') bad = no
    }
    if (did) { dirty = true; stroke.did = true } bad0 = !did && !!bad; msg = bad && !did ? bad : `고친 칸 ${T.used()}/${BUDGET[T.size]}`; show()
  }
  function endStroke() { const s = stroke; stroke = null; tile.visible = false; if (s && s.did) { undo.push(s.was); if (undo.length > 40) undo.shift(); T.build(); dirty = false; done() } show() }
  function hint(p) { tile.visible = !!p; if (p) { const e = brush === 2 ? 0.5 : 0, a = (brush === 2 ? Math.floor(p[0]) : Math.round(p[0])) + e, b = (brush === 2 ? Math.floor(p[1]) : Math.round(p[1])) + e; tile.position.set(a, o.y(a, b) + 0.06, b); tile.scale.set(brush, 1, brush); tile.material.color.set(tool === 'river' ? '#5cc4dc' : tool === 'down' ? '#e8a860' : '#ffffff') } }
  function reset() { if (held) cancel(); keep(); load(o.start); msg = '처음 배치로 돌렸습니다'; show() }

  // ---- panel ----
  const say = el('p', { class: 'say', role: 'status' }), row = el('div', { class: 'row' }), bar = el('div', { class: 'build', role: 'group', 'aria-label': '놓기' }, say, row)
  const btn = (id, t, fn, label) => { const b = el('button', { type: 'button', 'data-b': id, ...(label ? { 'aria-label': label } : {}), onclick: e => { if (e.detail) b.blur(); fn() } }, t); return b }
  const kindB = Object.keys(K).map(k => btn(k, K[k].one ? K[k].name + ' 옮기기' : K[k].name, () => take(k))), undoB = btn('undo', '되돌리기', back), resetB = btn('reset', '처음으로', reset)
  const pick = t => () => { tool = tool === t ? null : t; msg = ''; show() }, toolB = T ? [['up', '땅 올리기'], ['down', '땅 깎기'], ['river', '물길 파기'], ['fill', '물길 메우기']].map(([t, n]) => btn(t, n, pick(t))) : [], brushB = btn('brush', '', () => { brush = 3 - brush; show() }), growB = btn('grow', '', grow)
  const tabB = (o.tabs || []).map(([t, n]) => btn('tab-' + t, n, () => { tab = t; tool = null; msg = ''; mode = null; show(); if (o.onTab) o.onTab() })), tabs = el('div', { class: 'tabrow', role: 'group', 'aria-label': '건축 종류' }, ...tabB); if (o.tabs) bar.prepend(tabs); if (o.extra) bar.append(o.extra); if (o.seeds) bar.append(o.seeds)
  const busy = [btn('left', '↺ 15°', () => turn(1), '왼쪽으로 15도 돌리기'), btn('right', '↻ 15°', () => turn(-1), '오른쪽으로 15도 돌리기'), btn('style', '모양', restyle), btn('put', '놓기', put), btn('away', '치우기', away), btn('cancel', '취소', cancel)]
  let mode = null
  function show() {
    const m = held ? 'held' : tab, idle = tab === 'land' ? [...toolB, brushB, growB, undoB, resetB] : [...kindB.filter(b => !K[b.dataset.b].tab || K[b.dataset.b].tab === tab), undoB, resetB]
    if (mode !== m) { mode = m; const f = row.contains(document.activeElement); row.replaceChildren(...(held ? busy : idle)); if (f) (held ? busy[3] : idle[0]).focus() }
    undoB.disabled = !undo.length; tabs.hidden = !!held; if (o.extra) o.extra.hidden = !!held || (!!o.tabs && tab !== 'look'); if (o.seeds) o.seeds.hidden = !(held && held.fresh && held.k === 'flower'); for (const b of tabB) b.setAttribute('aria-pressed', String(b.dataset.b === 'tab-' + tab)); for (const b of toolB) b.setAttribute('aria-pressed', String(b.dataset.b === tool))
    if (T) { brushB.textContent = `붓 ${brush}×${brush}`; growB.textContent = `섬 넓히기 ${T.size + 1}/${SIZES.length}`; growB.disabled = T.size >= SIZES.length - 1 }
    if (!held) { say.textContent = msg || (tab === 'land' ? (tool ? '땅 위를 누르거나 끌어서 고치세요. 도구를 다시 누르면 화면을 돌릴 수 있습니다.' : `도구를 고르세요. 고친 칸 ${T.used()}/${BUDGET[T.size]}`) : (o.hints && o.hints[tab]) || o.hello); say.className = bad0 && stroke ? 'say bad' : 'say'; return }
    const bad = why(held.k, held.x, held.z, held.q, held.s), R = rectOf(held), deg = ((held.q * 15 + 180) % 360 + 360) % 360 - 180, n = K[held.k].name
    say.textContent = bad ? `${n}: ${bad}` : `${n} ${deg}°, 여기에 놓을 수 있습니다`; say.className = bad ? 'say bad' : 'say'
    busy[2].hidden = !K[held.k].vary; busy[3].setAttribute('aria-disabled', String(!!bad)); busy[4].hidden = !!K[held.k].one || held.fresh; busy[5].textContent = held.fresh && K[held.k].again ? '그만' : '취소'
    mark.position.set(R[0], o.y(R[0], R[1]) + 0.045, R[1]); mark.rotation.y = R[4]; plane.scale.set(R[2], 1, R[3]); line.scale.set(R[2], 1, R[3]); front.position.z = R[3] / 2; front.visible = !!K[held.k].front
    fill.color.set(bad ? '#d8382c' : '#ffffff'); rim.color.set(bad ? '#a81f16' : '#1f5f52'); front.material.color.copy(rim.color); U.uBad.value = bad ? 1 : 0
  }

  // ---- pointer and keys. Runs before the camera's own listeners. ----
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3()
  const aim = (x, y) => { ray.setFromCamera(v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), X.cam) }
  function ground(x, y) { aim(x, y); let p = null; for (const h of o.tops) { flat.constant = -h; if (!ray.ray.intersectPlane(flat, hitP)) continue; p = [hitP.x - off.x, hitP.z - off.z]; if (!h || o.y(p[0], p[1]) > h - 0.06) return p } return p } // highest terrace first
  function under(x, y, list) { aim(x, y); const h = ray.intersectObjects(list.map(i => i.g), true)[0]; if (h) return list.find(i => { let g = h.object; while (g && g !== i.g) g = g.parent; return !!g }); const p = ground(x, y); return p && list.find(i => rectSd(p[0], p[1], rectOf(i)) < 0.05) }
  const cv = X.renderer.domElement; let grab = null, tap = null, downs = 0, lead = null
  cv.addEventListener('pointerdown', e => {
    if (!on || e.button) return; downs++; tap = downs === 1 ? [e.clientX, e.clientY] : null
    if (stroke) { X.ptr.set(lead[0], [lead[1], lead[2], 0]); if (stroke.did && performance.now() - stroke.t < 350) { load(JSON.parse(stroke.was)); stroke.did = false } endStroke(); return } // a second finger moves the camera instead, and a pinch leaves no mark
    if (tool && downs === 1) { const p = ground(e.clientX, e.clientY); tap = null; if (p) { lead = [e.pointerId, e.clientX, e.clientY]; stroke = { seen: new Set(), was: JSON.stringify(plain()), did: false, t: performance.now() }; try { cv.setPointerCapture(e.pointerId) } catch (x) { /* synthetic pointer */ } hint(p); shape(p); e.stopImmediatePropagation() } return }
    if (held && e.pointerType !== 'mouse' && downs === 1) { const p = ground(e.clientX, e.clientY); if (p && (rectSd(p[0], p[1], rectOf(held)) < 0.5 || under(e.clientX, e.clientY, [held]))) { grab = [e.pointerId, held.x - p[0], held.z - p[1]]; try { cv.setPointerCapture(e.pointerId) } catch (x) { /* synthetic pointer */ } e.stopImmediatePropagation() } }
  })
  cv.addEventListener('pointermove', e => {
    if (!on) return; if (e.pointerType === 'mouse' && !e.buttons && downs) { downs = 0; tap = null; if (stroke) endStroke() } // let go outside the window
    if (tool) { const p = ground(e.clientX, e.clientY); if (stroke && lead[0] === e.pointerId) { lead[1] = e.clientX; lead[2] = e.clientY; if (p) { hint(p); shape(p) } e.stopImmediatePropagation(); return } hint(e.pointerType === 'mouse' && !e.buttons ? p : null) }
    if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 7) tap = null
    if (grab && grab[0] === e.pointerId) { const p = ground(e.clientX, e.clientY); if (p) to(p[0] + grab[1], p[1] + grab[2]); e.stopImmediatePropagation() } else if (held && e.pointerType === 'mouse' && !e.buttons) { const p = ground(e.clientX, e.clientY); if (p) { const f = K[held.k].foot[0], a = held.q * STEP; to(p[0] - Math.sin(a) * f, p[1] - Math.cos(a) * f) } }
  })
  cv.addEventListener('pointerup', e => {
    if (!on || e.button > 0) return; downs = Math.max(0, downs - 1); if (stroke && lead[0] === e.pointerId) { endStroke(); tap = null; return } const was = grab; if (grab && grab[0] === e.pointerId) grab = null
    if (!tap) return; tap = null; if (was) return
    if (held) { if (e.pointerType === 'mouse') put(); else { const p = ground(e.clientX, e.clientY); if (p) to(p[0], p[1]) } } else { const i = under(e.clientX, e.clientY, items); if (i) hold(i) }
  })
  cv.addEventListener('pointercancel', () => { downs = 0; grab = tap = null; if (stroke) endStroke() })
  cv.addEventListener('pointerleave', () => { if (!stroke) tile.visible = false })
  addEventListener('keydown', e => {
    if (!on || e.metaKey || e.altKey) return; const b = e.target.closest && e.target.closest('button')
    if (e.ctrlKey) return
    if (!held) { if (e.key === 'Escape' && tool) { tool = null; tile.visible = false; show() } return } const k = e.key
    if (k === 'r' || k === 'R' || e.code === 'KeyR') turn(e.shiftKey ? -1 : 1); else if (e.code === 'KeyV') restyle(); else if (k === 'Escape') cancel(); else if (k === 'Delete' || k === 'Backspace') away(); else if (k === 'Enter' && !b) put()
    else if (k.startsWith('Arrow')) { const a = Math.round(Math.atan2(X.cam.position.x - off.x - held.x, X.cam.position.z - off.z - held.z) / (Math.PI / 2)) * Math.PI / 2, [i, j] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; to(held.x + (i * Math.cos(a) + j * Math.sin(a)) * SNAP, held.z + (-i * Math.sin(a) + j * Math.cos(a)) * SNAP) } else return
    e.preventDefault()
  })

  const num = Number.isFinite, clean = s => { // never trust what storage gives back
    if (!s || !Array.isArray(s.items)) return null
    const list = s.items.filter(i => i && Object.hasOwn(K, i.k) && [i.x, i.z, i.q].every(num)).slice(0, 260).map(i => ({ ...(Number.isInteger(i.n) && i.n > 0 && i.n < 1e9 ? { n: i.n } : {}), d: i.d, k: i.k, x: lim(i.x, o.lim[0]), z: lim(i.z, o.lim[1]), q: ((Math.round(i.q) % 24) + 24) % 24, v: Math.abs(i.v | 0) % (K[i.k].vary || 1), s: num(i.s) ? Math.max(0.4, Math.min(1.3, i.s)) : 1 })), cell = (a, n) => (Array.isArray(a) ? a.filter(c => Array.isArray(c) && c.length === n && c.every(Number.isInteger)) : [])
    if (Object.keys(K).some(k => K[k].one && !list.some(i => i.k === k)) || (T && !s.land)) return null
    return { items: list, land: T ? { size: s.land.size | 0, l: cell(s.land.l, 3), w: cell(s.land.w, 2) } : null }
  }
  let first = o.start; if (o.save) try { first = clean(JSON.parse(localStorage.getItem(o.key))) || first } catch (e) { /* first visit */ }
  { const seen = new Set(); for (const i of first.items) if (i.n) { if (seen.has(i.n)) delete i.n; else seen.add(i.n) } ids = Math.max(0, ...seen) }
  load(first); show()
  return {
    bar, store, rectOf, on: () => on, get live() { return others() }, forget() { undo = []; show() }, put_in(i) { const n = items.filter(j => j.k === i.k).length; if (n >= K[i.k].max || why(i.k, i.x, i.z, i.q || 0, i.s || 1)) return null; return add({ q: 0, v: 0, ...i }) }, redress(d) { if (!held) return; bank.set(held.n, held.d = d); o.root.remove(held.g); held.g = o.make(held.k, held.v, d); pose(held); o.root.add(held.g); o.ghost(held.g, true); show() },
    get items() { return items }, get held() { return held }, why, land: () => tab === 'land', take, to, turn, near, load, grow, terra: T, redo: () => o.changed(items.map(rectOf), items),  hitAt: (x, y) => under(x, y, items), use(t) { tool = t }, put, cancel, away, back, reset,
    set(v) { on = v; if (!v) { if (stroke) endStroke(); cancel(); tool = null; tile.visible = false; msg = ''; show() } bar.hidden = !v; cv.dataset.build = v ? 1 : '' },
    of: k => items.find(i => i.k === k),
    tick(dt) { if (dirty) { dirty = false; T.build(); o.changed(items.map(rectOf), items) } for (const i of items) { const y = i === held ? 0.16 : 0, k = 1 - Math.exp(-(i === held ? 14 : 20) * dt); i.y += (y - i.y) * k; if (Math.abs(i.y - y) < 0.002) i.y = y; pose(i) } },
  }
}
