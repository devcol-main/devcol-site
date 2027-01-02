// Character panel: per-visitor look (colours, hair, hat, backpack) saved as the 'look' setting, applied live to every
// figure made with kit.character({ player: true }) (walker, planet walker, car driver, boat helmsman). Optional pet row.
import { DEFAULT_LOOK } from '../engine/kit.js'
import { install as installQuests } from './quests.js'

const SKIN = ['#fde3c8', '#f6cfa6', '#eab98a', '#d39a6a', '#b97a4c', '#8d5a3a', '#6b4128', '#4a2c1c']
const HAIR = ['#14110f', '#3a2a22', '#6b4226', '#a8602b', '#d9a441', '#f0d68a', '#c9523f', '#8e6bd9', '#3a86d9', '#e8e8ee']
const SHIRT = ['#3f8078', '#e2574c', '#f08a3c', '#f2c230', '#5cbf5a', '#2fa39b', '#5aa9e6', '#3d62c9', '#8e6bd9', '#ec7fb0', '#f4f1ea', '#2b2f3a']
const PANTS = ['#34446b', '#1f2430', '#5d636f', '#8a6a46', '#a9b86a', '#4a7c59', '#7a3b46', '#d8cdb8', '#3a86d9']
const SHOES = ['#8a6a46', '#3a2a22', '#14110f', '#f4f1ea', '#e2574c', '#3d62c9', '#f2c230', '#5cbf5a', '#8e6bd9']
const HATC = ['#d9473f', '#f08a3c', '#f2c230', '#5cbf5a', '#3a86d9', '#8e6bd9', '#ec7fb0', '#14110f', '#f4f1ea']
const HAIR_STYLES = [['short', 'Short'], ['long', 'Long'], ['bob', 'Bob'], ['tail', 'Ponytail'], ['bun', 'Bun'], ['curly', 'Curly'], ['none', 'Bald']]
const OUTFITS = [['coat', 'Coat'], ['overalls', 'Overalls'], ['skirt', 'Skirt'], ['hoodie', 'Hoodie']]
// The site owner's outfit and island (home/isle-art.js). A code typed under "Use code" switches it on in this browser. It is
// decoration only: anyone could switch it on in their own browser, and isPanelLook() keeps it from showing to other players.
const OWNER = ['owner', 'DevCol'], OWNER_HASH = '50c212adb77abd84c5d1df5fd8c5840da53fea1de143bf67c3b11b55e461bf74'
const OWNER_LOOK = { skin: '#f6cfa6', hair: '#3a2a22', hairStyle: 'short', outfit: 'owner', face: 'plain', shirt: '#2a2826', pants: '#cfc5b2', shoes: '#f4f1ea', hat: 'beanie', hatColor: '#f4f1ea', backpack: 'big' }
const FACE = [['plain', 'Calm'], ['logo', 'Logo'], ['rascal', 'Rascal'], ['happy', 'Happy'], ['aloof', 'Aloof'], ['bold', 'Bold'], ['wow', 'Surprised'], ['shy', 'Shy'], ['wink', 'Wink']]
const HATS = [['none', 'No hat'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['straw', 'Straw hat'], ['crown', 'Crown']]
const PACKS = [['none', 'No backpack'], ['small', 'Small'], ['big', 'Big']]
const PETS = [['dog', 'Dog'], ['cat', 'Cat'], ['fox', 'Fox'], ['none', 'None']]
// Colours behind the Night Owl quest (extra swatches on top of the free ones).
const NIGHT = { hair: ['#27e0ff', '#ff4fd8', '#7cffb2'], shirt: ['#1b1f5e', '#7cffb2', '#ff4fd8'], pants: ['#1b1f5e', '#27e0ff'], shoes: ['#27e0ff', '#ff4fd8'], hatColor: ['#27e0ff', '#ff4fd8'] }
const PRESETS = [
  ['Explorer', {}],
  ['Sailor', { skin: '#eab98a', hair: '#e8e8ee', hairStyle: 'short', outfit: 'hoodie', face: 'bold', shirt: '#f4f1ea', pants: '#3d62c9', shoes: '#14110f', hat: 'cap', hatColor: '#3d62c9', backpack: 'none' }],
  ['Farmer', { skin: '#d39a6a', hair: '#a8602b', hairStyle: 'short', outfit: 'overalls', face: 'happy', shirt: '#f2c230', pants: '#4a7c59', shoes: '#3a2a22', hat: 'straw', hatColor: '', backpack: 'small' }],
  ['Royal', { skin: '#fde3c8', hair: '#d9a441', hairStyle: 'long', outfit: 'skirt', face: 'aloof', shirt: '#f4f1ea', pants: '#7a3b46', shoes: '#f2c230', hat: 'crown', hatColor: '', backpack: 'none' }],
  ['Ninja', { skin: '#f6cfa6', hair: '#14110f', hairStyle: 'tail', outfit: 'hoodie', face: 'logo', shirt: '#2b2f3a', pants: '#1f2430', shoes: '#14110f', hat: 'none', hatColor: '', backpack: 'big' }],
  ['Sunny', { skin: '#b97a4c', hair: '#c9523f', hairStyle: 'curly', outfit: 'overalls', face: 'wink', shirt: '#f2c230', pants: '#3a86d9', shoes: '#f4f1ea', hat: 'beanie', hatColor: '#ec7fb0', backpack: 'small' }],
]

// Is this a look the panel can produce? Used on looks that come from other players (js/online), so colours stay within the
// palettes and the material cache stays small.
const COLOURS = new Set([].concat(SKIN, HAIR, SHIRT, PANTS, SHOES, HATC, ...Object.values(NIGHT)))
export function isPanelLook(l) {
  const has = (list, v) => list.some(a => a[0] === v)
  return !!l && ['skin', 'hair', 'shirt', 'pants', 'shoes'].every(k => COLOURS.has(l[k])) && (l.hatColor === '' || COLOURS.has(l.hatColor)) &&
    has(HAIR_STYLES, l.hairStyle) && (l.outfit === undefined || has(OUTFITS, l.outfit)) && (l.face === undefined || has(FACE, l.face)) && has(HATS, l.hat) && has(PACKS, l.backpack)
}

export function install(G) {
  const K = G.kit, ui = G.ui, t = G.t || (x => x)
  installQuests(G)
  const Q = G.quests
  G.owner = !!G.save.setting('owner')
  const locked = item => !G.owner && Q.itemLocked(item)
  // Items of a look that are still locked ('hat:crown', 'backpack:big', 'colours:night').
  const lockedItems = l => {
    const out = []
    if (l.hat !== 'none' && locked('hat:' + l.hat)) out.push('hat:' + l.hat)
    if (l.backpack !== 'small' && l.backpack !== 'none' && locked('backpack:' + l.backpack)) out.push('backpack:' + l.backpack)
    for (const k in NIGHT) if (l[k] && NIGHT[k].indexOf(String(l[k]).toLowerCase()) >= 0 && locked('colours:night')) { out.push('colours:night'); break }
    return out
  }
  // A saved or imported look may use something still locked: those parts fall back to the default look.
  const clean = l => {
    if (l.outfit === 'owner' && !G.owner) Object.assign(l, DEFAULT_LOOK)
    if (l.hat !== 'none' && locked('hat:' + l.hat)) l.hat = DEFAULT_LOOK.hat
    if (l.backpack !== 'small' && l.backpack !== 'none' && locked('backpack:' + l.backpack)) l.backpack = DEFAULT_LOOK.backpack
    if (locked('colours:night')) for (const k in NIGHT) if (NIGHT[k].indexOf(String(l[k]).toLowerCase()) >= 0) l[k] = DEFAULT_LOOK[k]
    return l
  }
  const look = Object.assign({}, DEFAULT_LOOK)
  const allowed = { hairStyle: HAIR_STYLES, outfit: [...OUTFITS, OWNER], face: FACE, hat: HATS, backpack: PACKS }
  const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
  // Saved value is untrusted (localStorage): keep only known fields with valid values.
  try {
    let s = G.save.setting('look')
    if (typeof s === 'string') s = JSON.parse(s)
    if (s && typeof s === 'object') {
      for (const k of ['skin', 'hair', 'shirt', 'pants', 'shoes']) if (isHex(s[k])) look[k] = s[k]
      if (s.hatColor === '' || isHex(s.hatColor)) look.hatColor = s.hatColor
      for (const k in allowed) if (allowed[k].some(a => a[0] === s[k])) look[k] = s[k]
    }
  } catch (e) { /* bad saved look: use the default */ }
  clean(look)
  if (G.pet && G.pet.setKind && locked('pet:' + G.pet.kind)) G.pet.setKind('dog', false)

  const apply = save => {
    K.setPlayerLook(look)
    if (save) { G.save.setting('look', JSON.stringify(look)); G.emit('look') }
  }
  apply(false)
  G.look = { get: () => Object.assign({}, look), set(l) { Object.assign(look, l); clean(look); apply(true); refresh() } }

  const ownerSwitch = () => ui.addSetting({ id: 'owner', label: 'Owner mode', get: () => G.owner, set: setOwner })
  function setOwner(v) {
    G.owner = !!v; G.save.setting('owner', G.owner)
    if (v) Object.assign(look, OWNER_LOOK)
    clean(look); apply(true); refresh(); G.emit('owner', G.owner)
  }
  // -> true when `code` is the owner's code
  G.unlockOwner = async code => {
    if (!window.crypto || !crypto.subtle) return false
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('devcol-world-owner:' + code)))
    if (Array.from(d, b => b.toString(16).padStart(2, '0')).join('') !== OWNER_HASH) return false
    if (!G.owner) { ownerSwitch(); setOwner(true) }
    return true
  }
  if (G.owner) ownerSwitch()

  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag)
    for (const k in attrs || {}) { if (k === 'class') el.className = attrs[k]; else if (k.startsWith('on')) el[k] = attrs[k]; else el.setAttribute(k, attrs[k]) }
    for (const c of kids.flat()) if (c != null) el.append(c)
    return el
  }
  const panel = ui.createPanel('character', 'Character')
  panel.el.classList.add('char-wrap')
  const btns = [] // { el, test() } so selection state refreshes without rebuilding
  const isOn = (k, v) => look[k] === v
  // Tapping a locked item shows its quest under the row's heading instead of applying it.
  const noteFor = () => { const n = h('p', { class: 'ch-lock', role: 'status', hidden: 'hidden' }); return n }
  const showLock = (note, item) => { note.textContent = '🔒 ' + t(Q.lockText(item)); note.hidden = false; if (note.scrollIntoView) note.scrollIntoView({ block: 'nearest' }) }
  const swatchRow = (key, list, label, show) => {
    const row = h('div', { class: 'ch-sw', role: 'group', 'aria-label': t(label) }), note = noteFor()
    const add = (c, item) => {
      const b = h('button', { type: 'button', class: 'sw', style: 'background:' + c, 'aria-label': c, onclick: () => {
        if (item && locked(item)) { showLock(note, item); return }
        note.hidden = true; look[key] = c; apply(true); refresh()
      } })
      row.append(b); btns.push({ el: b, test: () => look[key].toLowerCase() === c, lock: item })
    }
    for (const c of list) add(c, null)
    for (const c of NIGHT[key] || []) add(c, 'colours:night')
    const wrap = h('div', null, h('h3', null, t(label)), row, note)
    if (show) btns.push({ el: wrap, vis: show })
    return wrap
  }
  const styleRow = (key, list, label, prefix) => {
    const row = h('div', { class: 'ch-st', role: 'group', 'aria-label': t(label) }), note = noteFor()
    for (const [v, name] of list) {
      const item = prefix && v !== 'none' && v !== 'small' ? prefix + ':' + v : null
      const b = h('button', { type: 'button', onclick: () => {
        if (item && locked(item)) { showLock(note, item); return }
        note.hidden = true; look[key] = v; apply(true); refresh()
      } }, t(name))
      row.append(b); btns.push({ el: b, test: () => isOn(key, v), lock: item, hide: v === 'owner' ? () => !G.owner : null })
    }
    return h('div', null, h('h3', null, t(label)), row, note)
  }
  const presetNote = noteFor()
  const presets = h('div', { class: 'ch-st ch-presets' }, PRESETS.map(([name, p]) => {
    const full = Object.assign({}, DEFAULT_LOOK, p)
    const lk = () => lockedItems(full)[0] || null
    const b = h('button', { type: 'button', onclick: () => {
      const item = lk()
      if (item) { showLock(presetNote, item); return }
      presetNote.hidden = true; Object.assign(look, full); apply(true); refresh()
    } }, h('i', { style: 'background:' + full.shirt }), h('i', { style: 'background:' + full.pants }), h('span', null, t(name)))
    btns.push({ el: b, lockFn: lk })
    return b
  }))
  const pick = a => a[Math.floor(Math.random() * a.length)]
  const randomize = () => {
    const ok = (k, v) => v === 'none' || !locked(k + ':' + v)
    const free = (list, v) => list.concat(locked('colours:night') ? [] : v || [])
    look.skin = pick(SKIN); look.hair = pick(free(HAIR, NIGHT.hair)); look.shirt = pick(free(SHIRT, NIGHT.shirt)); look.pants = pick(free(PANTS, NIGHT.pants)); look.shoes = pick(free(SHOES, NIGHT.shoes))
    look.hairStyle = pick(HAIR_STYLES)[0]; look.outfit = pick(OUTFITS)[0]; look.face = pick(FACE)[0]; look.hat = pick(HATS.filter(a => ok('hat', a[0])))[0]; look.hatColor = pick(free(HATC, NIGHT.hatColor)); look.backpack = pick(PACKS.filter(a => a[0] === 'small' || ok('backpack', a[0])))[0]
    apply(true); refresh()
  }
  const petRow = h('div', null, h('h3', null, t('Pet')))
  const petBtns = h('div', { class: 'ch-st' })
  for (const [v, name] of PETS) {
    const item = v === 'cat' || v === 'fox' ? 'pet:' + v : null
    const b = h('button', { type: 'button', onclick: () => {
      if (item && locked(item)) { showLock(petNote, item); return }
      petNote.hidden = true; if (G.pet && G.pet.setKind) G.pet.setKind(v); refresh()
    } }, t(name))
    petBtns.append(b); btns.push({ el: b, test: () => (G.pet && G.pet.kind || G.save.setting('pet')) === v, lock: item })
  }
  const petNote = noteFor()
  petRow.append(petBtns, petNote)

  // ---- quests panel (list with progress) ----
  const doneCount = () => Q.list.filter(q => Q.done(q.id) || Q.cheat()).length
  const qpanel = ui.createPanel('quests', 'Quests')
  const renderQuests = () => {
    const rows = Q.list.map(q => {
      const dn = Q.done(q.id) || Q.cheat(), [n, g] = Q.progress(q.id)
      const cnt = dn ? '✓' : n + (q.unit || '') + '/' + g + (q.unit || '')
      return h('li', { class: dn ? 'has' : '' },
        h('div', { class: 'q-head' }, h('b', null, t(q.name)), h('span', { class: 'q-n' }, cnt)),
        h('small', null, t(q.text)),
        h('div', { class: 'q-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + (dn ? 100 : Math.round(n / g * 100)) + '%' })),
        h('small', { class: 'q-rw' }, (dn ? '' : '🔒 ') + t(q.reward)))
    })
    qpanel.body.replaceChildren(
      h('p', { class: 'small' }, t('Finish small quests to unlock outfit options and pets.') + (Q.cheat() ? ' ' + t('Cheats are on: everything is unlocked.') : '')),
      h('ul', { class: 'quests' }, rows))
  }
  qpanel.onOpen = renderQuests
  Q.onChange(() => { refresh(); if (qpanel.isOpen()) renderQuests() })
  const questBtn = h('button', { type: 'button', class: 'ghost', onclick: () => qpanel.open() }, t('Quests'))
  ui.addMenuButton({ id: 'quests', label: 'Quests', onClick: () => qpanel.open() })

  // ---- rotating the figure while customising: drag the 3D view, or the arrow buttons ----
  let rotT = null, drag = -1, dragX = 0
  const orbit = G.camRig.orbit
  const spin = d => { rotT = (rotT === null ? orbit.yaw : rotT) + d }
  const rotBtn = (txt, label, d) => h('button', { type: 'button', 'aria-label': t(label), onclick: () => spin(d) }, txt)
  const rotRow = h('div', { class: 'ch-rot' }, rotBtn('◀', 'Rotate left', -0.8), h('span', null, t('Drag the view to rotate')), rotBtn('▶', 'Rotate right', 0.8))
  const cv = document.getElementById('c')
  if (cv) {
    cv.addEventListener('pointerdown', e => {
      if (!saved || !panel.isOpen() || drag >= 0) return
      drag = e.pointerId; dragX = e.clientX; rotT = null
      try { cv.setPointerCapture(e.pointerId) } catch (err) { /* ignore */ }
    })
    cv.addEventListener('pointermove', e => { if (e.pointerId === drag) { orbit.yaw -= (e.clientX - dragX) * 0.008; dragX = e.clientX } })
    const end = e => { if (e.pointerId === drag) drag = -1 }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end)
  }
  G.addUpdater(dt => { if (saved && rotT !== null && drag < 0) { orbit.yaw += (rotT - orbit.yaw) * (1 - Math.exp(-9 * dt)); if (Math.abs(rotT - orbit.yaw) < 0.002) rotT = null } })

  panel.body.append(
    h('div', { class: 'ch-top' }, h('h3', null, t('Rotate')), questBtn), rotRow,
    h('div', { class: 'ch-top' }, h('h3', null, t('Looks')), h('button', { type: 'button', class: 'ghost', onclick: randomize }, t('Random'))),
    presetNote, presets,
    styleRow('face', FACE, 'Face'), swatchRow('skin', SKIN, 'Skin'), swatchRow('hair', HAIR, 'Hair colour'), styleRow('hairStyle', HAIR_STYLES, 'Hair style'),
    styleRow('outfit', [...OUTFITS, OWNER], 'Outfit'), swatchRow('shirt', SHIRT, 'Top colour'), swatchRow('pants', PANTS, 'Trousers and skirt'), swatchRow('shoes', SHOES, 'Shoes'),
    styleRow('hat', HATS, 'Hat', 'hat'), swatchRow('hatColor', HATC, 'Hat colour', () => look.hat === 'cap' || look.hat === 'beanie'),
    styleRow('backpack', PACKS, 'Backpack', 'backpack'), petRow)

  function refresh() {
    for (const b of btns) {
      if (b.hide) b.el.hidden = b.hide()
      if (b.vis) b.el.hidden = !b.vis()
      else {
        if (b.test) b.el.classList.toggle('on', !!b.test())
        const lk = b.lockFn ? !!b.lockFn() : !!(b.lock && locked(b.lock))
        b.el.classList.toggle('locked', lk)
        if (lk) b.el.setAttribute('aria-disabled', 'true'); else b.el.removeAttribute('aria-disabled')
      }
    }
    questBtn.textContent = t('Quests') + ' ' + doneCount() + '/' + Q.list.length
    petRow.hidden = !(G.pet && G.pet.setKind)
  }

  // Frame the figure from the front while the panel is open (follow cameras only), shifted clear of the sheet.
  let saved = null
  const offset = () => {
    const cam = G.camera, w = innerWidth, hh = innerHeight
    if (w < 700) cam.setViewOffset(w, hh, 0, hh * 0.2, w, hh)
    else cam.setViewOffset(w, hh, w * 0.17, 0, w, hh)
  }
  panel.onOpen = () => {
    refresh(); rotT = null
    const c = G.modes.current && G.modes.current.camera, cam = G.camera, o = G.camRig.orbit
    if (c && c.kind === 'follow' && !saved) {
      saved = { c, dist: c.dist, lookY: c.lookY, yaw: o.yaw, pitch: o.pitch, zoom: cam.zoom }
      c.dist = 4.6
      // Front view unless a collider (house, tree, fountain) would sit around the camera: then swing to the nearest clear side.
      const d = c.dist * (cam.aspect < 1 ? 1.45 : 1) * Math.cos(0.16), p = G.player, cs = G.colliders || []
      let best = 0
      for (const da of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, Math.PI]) {
        const x = p.x + Math.sin(G.player.h + da) * d, z = p.z + Math.cos(G.player.h + da) * d
        if (!cs.some(k => (x - k.x) * (x - k.x) + (z - k.z) * (z - k.z) < (k.r + 1) * (k.r + 1))) { best = da; break }
      }
      if (G.walker && G.modes.current.id === 'walk') G.player.h += best // turn the figure to the camera as well
      o.yaw = G.player.h + (G.modes.current.id === 'walk' ? 0 : best) - c.yaw; o.pitch = 0.16 - c.pitch
 c.lookY = 1.05; cam.zoom = cam.aspect < 1 ? 0.8 : 1.25
      offset()
      cam.updateProjectionMatrix()
    }
  }
  const restore = () => {
    if (!saved) return
    const o = G.camRig.orbit, cam = G.camera
    rotT = null; drag = -1
    o.yaw = saved.yaw; o.pitch = saved.pitch; cam.zoom = saved.zoom; saved.c.dist = saved.dist; saved.c.lookY = saved.lookY
    cam.clearViewOffset(); cam.updateProjectionMatrix()
    saved = null
  }
  const baseClose = panel.close
  panel.close = () => { baseClose(); restore() }
  G.on('resize', () => { if (saved) offset() })

  // ---- cheats: a time-of-day control in Settings (demo mode or after the GOD code) ----
  const fmtHour = hr => { const m = Math.round(hr * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }
  ui.addMenuControl({
    id: 'time', label: 'Time of day', enabled: () => Q.cheat() && !!G.clock && !G.clock.source, // online everyone shares the server's time
    render(box) {
      const c = G.clock
      const out = h('b', { class: 'tc-val' }, fmtHour(c.hour))
      const range = h('input', { type: 'range', min: '0', max: '24', step: '0.25', value: String(c.hour), 'aria-label': t('Time of day') })
      range.addEventListener('input', () => { c.set(+range.value); out.textContent = fmtHour(c.hour) })
      const pause = h('button', { type: 'button', class: 'toggle' + (c.paused ? ' on' : '') }, t(c.paused ? 'Resume time' : 'Pause time'))
      pause.onclick = () => { c.paused = !c.paused; pause.classList.toggle('on', c.paused); pause.textContent = t(c.paused ? 'Resume time' : 'Pause time') }
      const quick = [['Morning', 8], ['Noon', 12], ['Sunset', 18.5], ['Night', 23]].map(([n, hr]) =>
        h('button', { type: 'button', onclick: () => { c.set(hr); range.value = String(hr); out.textContent = fmtHour(c.hour) } }, t(n)))
      box.classList.add('timectl')
      box.append(h('div', { class: 'tc-top' }, h('span', null, t('Time of day')), out), range, h('div', { class: 'tc-btns' }, quick, pause))
      const iv = setInterval(() => {
        if (!box.isConnected) { clearInterval(iv); return }
        if (document.activeElement !== range) { range.value = String(c.hour); out.textContent = fmtHour(c.hour) }
      }, 500)
    },
  })

  ui.addMenuButton({ id: 'character', label: 'Character', onClick: () => panel.open() })
  refresh()
}
