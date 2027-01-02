// Decorating: pick a piece from the bar, walk or tap to choose the spot, turn it, put it down. Without a piece in hand the
// nearest one is outlined and can be moved or put away. Works the same with keys, mouse and touch; 1 m grid, quarter turns.
import * as THREE from '../../vendor/three.module.min.js'
import * as D from './data.js'
import { piece, size, cells } from './furniture.js'
import { ROOFS } from './isle-art.js'
import { el } from './panels.js'

export function createDecorate(G, H) {
  const P = G.player, S = H.store, T = G.t, isle = H.isle
  let on = false, place = null, held = null, tap = null, sel = -1, spot = null, ok = false
  const place_ = () => (P.scene === 'home' ? isle.places.out : P.scene === 'house' ? isle.places.room : null)
  const can = () => !!place_() && isle.mine() && P.mode === 'walk'

  // ---- bar ----
  const btn = el('button', { type: 'button', id: 'btn-deco', title: T('Decorate') + ' (G)', onclick: () => { btn.blur(); on ? stop() : start() } }, T('Decorate'))
  document.getElementById('topbtns').prepend(btn)
  const act = (id, label, key, fn) => el('button', { type: 'button', id: 'deco-' + id, onclick: e => { e.currentTarget.blur(); fn() } }, T(label), el('kbd', null, key))
  const what = el('b', { role: 'status' }), row = el('div', { class: 'deco-row' }), stock = el('div', { class: 'deco-stock', role: 'group', 'aria-label': T('Furniture') })
  const bRotate = act('rotate', 'Rotate', 'R', rotate), bPlace = act('place', 'Place', 'E', put), bCancel = act('cancel', 'Cancel', 'Q', drop)
  const bMove = act('move', 'Move', 'E', lift), bAway = act('away', 'Put away', 'Q', away), bRoof = act('roof', 'Roof colour', 'R', roof), bDone = act('done', 'Done', 'G', () => stop())
  row.append(what, bRotate, bPlace, bCancel, bMove, bAway, bRoof, bDone)
  const bar = el('div', { id: 'deco', hidden: '' }, row, stock)
  document.getElementById('ui').append(bar)
  const show = (b, v) => { if (b.hidden === v) b.hidden = !v }
  let said = ''
  function face() {
    const e = !held && sel >= 0 ? place.list()[sel] : null
    show(bRotate, !!held); show(bPlace, !!held); show(bCancel, !!held); show(bMove, !!e); show(bAway, !!e); show(bRoof, !held && !e && place.id === 'out')
    if (bPlace.disabled === (held ? ok : false)) bPlace.disabled = !!held && !ok
    const s = held ? H.nameOf(D.ITEM[held.id]) + (ok ? '' : ' · ' + T('It does not fit here')) : e ? H.nameOf(D.ITEM[e[0]]) : place.list().length + ' / ' + place.max
    if (s !== said) what.textContent = said = s
  }
  function goods() {
    const own = D.FURNITURE.filter(f => S.count(f.id) && (f.at === 'both' || f.at === (place.id === 'out' ? 'out' : 'in')))
    const left = stock.scrollLeft
    stock.replaceChildren(...(own.length ? own.map(f => el('button', { type: 'button', 'data-id': f.id, 'aria-label': H.nameOf(f) + ' ×' + S.count(f.id), 'aria-pressed': String(!!held && held.id === f.id && held.from < 0), onclick: e => { e.currentTarget.blur(); take(f.id) } }, el('span', { 'aria-hidden': 'true' }, f.icon), el('small', null, H.nameOf(f)), el('i', null, String(S.count(f.id)))))
      : [el('p', null, T(place.id === 'out' ? 'No outdoor furniture in your bag. The shop on the plaza sells some.' : 'No indoor furniture in your bag. The shop on the plaza sells some.'))]))
    stock.scrollLeft = left
  }

  // ---- in the scene ----
  const group = new THREE.Group()
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5fe3a1', transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  const grid = new THREE.GridHelper(12, 12, '#ffffff', '#ffffff'); grid.material.transparent = true; grid.material.opacity = 0.28; grid.material.depthWrite = false
  pad.renderOrder = 3; grid.renderOrder = 2
  group.add(pad, grid)
  let ghost = null
  const snap = (v, side) => (side % 2 ? Math.floor(v) + 0.5 : Math.round(v))
  function fits(e, skip) {
    if (!cells(e).every(([x, z]) => place.free(x, z))) return false
    const f = D.ITEM[e[0]], mine = new Set(cells(e).map(String))
    return place.list().every((o, i) => i === skip || !!D.ITEM[o[0]].flat !== !!f.flat || !cells(o).some(c => mine.has(String(c))))
  }
  const ahead = d => ({ x: P.x + Math.sin(P.h) * d, z: P.z + Math.cos(P.h) * d })
  function under(p, reach) { // the piece at a point: things on a rug before the rug
    let best = -1, bd = reach
    place.list().forEach((e, i) => { let d = Math.min(...cells(e).map(c => Math.max(Math.abs(c[0] - p.x), Math.abs(c[1] - p.z)))) + (D.ITEM[e[0]].flat ? 0.3 : 0); if (d < bd) { bd = d; best = i } })
    return best
  }
  function hold(id, r, from) {
    if (ghost) ghost.removeFromParent()
    held = { id, r, from }; ghost = piece(id); group.add(ghost); place.skip = from; isle.furnish(); goods()
  }
  function take(id) {
    if (held && held.from < 0 && held.id === id) { drop(); return }
    if (place.list().length >= place.max) { G.ui.toast('This place is full. Put something away first.'); return }
    tap = null; hold(id, held ? held.r : 0, -1); G.emit('sfx', 'pickup')
  }
  function drop() { if (!held) return; held = null; if (ghost) ghost.removeFromParent(); ghost = null; tap = null; place.skip = -1; isle.furnish(); goods() }
  function rotate() { if (held) { held.r = (held.r + 1) % 4; G.emit('sfx', 'rotate') } }
  function lift() { if (held || sel < 0) return; const e = place.list()[sel]; tap = { x: e[1], z: e[2] }; hold(e[0], e[3], sel); G.emit('sfx', 'pickup') }
  function put() {
    if (!held || !spot) return
    if (!ok) { G.emit('sfx', 'error'); return }
    const e = [held.id, spot.x, spot.z, held.r], l = place.list()
    if (held.from >= 0) { l[held.from] = e; drop(); S.changed() } else {
      if (l.length >= place.max || !S.take(held.id)) { drop(); return }
      l.push(e); S.changed()
      if (!S.count(held.id)) drop(); else { tap = null; isle.furnish(); goods() }
    }
    G.emit('sfx', 'place')
  }
  function away() {
    if (held || sel < 0) return
    const l = place.list(), e = l[sel]
    if (!S.add(e[0], 1)) { G.ui.toast('Your bag cannot hold more of these.'); return }
    l.splice(sel, 1); sel = -1; tap = null; S.changed(); isle.furnish(); goods(); G.emit('sfx', 'remove')
  }
  function roof() { if (place.id !== 'out') return; S.d.paint = (S.d.paint + 1) % ROOFS.length; S.changed(); G.emit('sfx', 'place') }

  function start() {
    if (on || !can()) return
    on = true; place = place_(); place.scene.add(group); tap = null; sel = -1; said = ''
    document.body.classList.add('decorating'); bar.hidden = false; btn.textContent = T('Done'); goods(); face(); G.emit('sfx', 'open')
  }
  function stop() {
    if (!on) return
    drop(); on = false; group.removeFromParent(); bar.hidden = true; document.body.classList.remove('decorating'); btn.textContent = T('Decorate')
  }

  // A short press on the ground picks the spot (or the piece there).
  let down = null
  const canvas = G.renderer.domElement, ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3()
  canvas.addEventListener('pointerdown', e => { down = on ? { x: e.clientX, y: e.clientY, t: performance.now() } : null })
  canvas.addEventListener('pointerup', e => {
    if (!on || !down || performance.now() - down.t > 350 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) return
    v2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(v2, G.camera); plane.constant = -place.floor(P.x, P.z)
    if (ray.ray.intersectPlane(plane, hit) && Math.hypot(hit.x - P.x, hit.z - P.z) < 14) tap = { x: hit.x, z: hit.z, px: P.x, pz: P.z }
  })
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || G.play.active) return
    if (e.code === 'KeyG' && !G.ui.modalOpen) { on ? stop() : start() } else if (on && !G.ui.modalOpen && e.code === 'KeyR') { if (held) rotate(); else if (sel < 0) roof() } else if (on && !G.ui.modalOpen && e.code === 'Escape') { if (held) drop(); else stop() }
  })
  G.on('scene', stop)
  G.on('home-replaced', () => { if (on) { held = null; drop(); goods() } })

  return {
    get on() { return on }, get held() { return held }, get sel() { return sel }, get ok() { return ok }, start, stop, take, put, rotate, lift, away, can, fits,
    aim(x, z) { tap = { x, z, px: P.x, pz: P.z } },
    update() {
      show(btn, can())
      if (!on) return
      if (!can() || place !== place_()) { stop(); return }
      const inp = G.input, a = inp.action, q = inp.exit
      inp.action = inp.exit = false // the keys belong to the bar now
      if (tap && tap.px !== undefined && Math.hypot(P.x - tap.px, P.z - tap.pz) > 1.2) tap = null
      if (tap && tap.px === undefined) { tap.px = P.x; tap.pz = P.z }
      if (held) {
        const [w, d] = size(held.id, held.r), at = tap || ahead(1 + Math.max(w, d) / 2)
        spot = { x: snap(at.x, w), z: snap(at.z, d) }
        ok = fits([held.id, spot.x, spot.z, held.r], held.from)
        const y = place.floor(spot.x, spot.z)
        ghost.position.set(spot.x, y + 0.06, spot.z); ghost.rotation.y = held.r * Math.PI / 2
        pad.visible = grid.visible = true; pad.scale.set(w, 1, d); pad.position.set(spot.x, y + 0.05, spot.z); pad.material.color.set(ok ? '#5fe3a1' : '#e2473f')
        grid.position.set(Math.round(spot.x), y + 0.04, Math.round(spot.z))
      } else {
        sel = under(tap || ahead(1.1), tap ? 0.9 : 1.5)
        const e = place.list()[sel]
        grid.visible = false; pad.visible = !!e
        if (e) { const [w, d] = size(e[0], e[3]); pad.scale.set(w + 0.2, 1, d + 0.2); pad.position.set(e[1], place.floor(e[1], e[2]) + 0.06, e[2]); pad.material.color.set('#ffcf4a') }
      }
      face()
      if (a) { if (held) put(); else lift() } else if (q) { if (held) drop(); else away() }
    },
  }
}
