// Character panel: per-visitor look (colours, hair, hat, backpack) saved as the 'look' setting, applied live to every
// figure made with kit.character({ player: true }) (walker, planet walker, car driver, boat helmsman). Optional pet row.
import { DEFAULT_LOOK } from '../engine/kit.js'

const SKIN = ['#fde3c8', '#f6cfa6', '#eab98a', '#d39a6a', '#b97a4c', '#8d5a3a', '#6b4128', '#4a2c1c']
const HAIR = ['#14110f', '#3a2a22', '#6b4226', '#a8602b', '#d9a441', '#f0d68a', '#c9523f', '#8e6bd9', '#3a86d9', '#e8e8ee']
const SHIRT = ['#e2574c', '#f08a3c', '#f2c230', '#5cbf5a', '#2fa39b', '#5aa9e6', '#3d62c9', '#8e6bd9', '#ec7fb0', '#f4f1ea', '#2b2f3a']
const PANTS = ['#34446b', '#1f2430', '#5d636f', '#8a6a46', '#a9b86a', '#4a7c59', '#7a3b46', '#d8cdb8', '#3a86d9']
const SHOES = ['#3a2a22', '#14110f', '#f4f1ea', '#e2574c', '#3d62c9', '#f2c230', '#5cbf5a', '#8e6bd9']
const HATC = ['#d9473f', '#f08a3c', '#f2c230', '#5cbf5a', '#3a86d9', '#8e6bd9', '#ec7fb0', '#14110f', '#f4f1ea']
const HAIR_STYLES = [['short', 'Short'], ['long', 'Long'], ['bun', 'Bun'], ['none', 'Bald']]
const HATS = [['none', 'No hat'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['straw', 'Straw hat'], ['crown', 'Crown']]
const PACKS = [['none', 'No backpack'], ['small', 'Small'], ['big', 'Big']]
const PETS = [['dog', 'Dog'], ['cat', 'Cat'], ['fox', 'Fox'], ['none', 'None']]
const PRESETS = [
  ['Explorer', {}],
  ['Sailor', { skin: '#eab98a', hair: '#e8e8ee', hairStyle: 'short', shirt: '#f4f1ea', pants: '#3d62c9', shoes: '#14110f', hat: 'cap', hatColor: '#3d62c9', backpack: 'none' }],
  ['Farmer', { skin: '#d39a6a', hair: '#a8602b', hairStyle: 'short', shirt: '#4a7c59', pants: '#8a6a46', shoes: '#3a2a22', hat: 'straw', hatColor: '', backpack: 'small' }],
  ['Royal', { skin: '#fde3c8', hair: '#d9a441', hairStyle: 'long', shirt: '#8e6bd9', pants: '#2b2f3a', shoes: '#f2c230', hat: 'crown', hatColor: '', backpack: 'none' }],
  ['Ninja', { skin: '#f6cfa6', hair: '#14110f', hairStyle: 'bun', shirt: '#2b2f3a', pants: '#1f2430', shoes: '#14110f', hat: 'none', hatColor: '', backpack: 'big' }],
  ['Sunny', { skin: '#b97a4c', hair: '#c9523f', hairStyle: 'long', shirt: '#f2c230', pants: '#2fa39b', shoes: '#f4f1ea', hat: 'beanie', hatColor: '#ec7fb0', backpack: 'small' }],
]

export function install(G) {
  const K = G.kit, ui = G.ui, t = G.t || (x => x)
  const look = Object.assign({}, DEFAULT_LOOK)
  const allowed = { hairStyle: HAIR_STYLES, hat: HATS, backpack: PACKS }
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

  const apply = save => {
    K.setPlayerLook(look)
    if (save) G.save.setting('look', JSON.stringify(look))
  }
  apply(false)
  G.look = { get: () => Object.assign({}, look), set(l) { Object.assign(look, l); apply(true); refresh() } }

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
  const swatchRow = (key, list, label, show) => {
    const row = h('div', { class: 'ch-sw', role: 'group', 'aria-label': t(label) })
    for (const c of list) {
      const b = h('button', { type: 'button', class: 'sw', style: 'background:' + c, 'aria-label': c, onclick: () => { look[key] = c; apply(true); refresh() } })
      row.append(b); btns.push({ el: b, test: () => look[key].toLowerCase() === c })
    }
    const wrap = h('div', null, h('h3', null, t(label)), row)
    if (show) btns.push({ el: wrap, vis: show })
    return wrap
  }
  const styleRow = (key, list, label) => {
    const row = h('div', { class: 'ch-st', role: 'group', 'aria-label': t(label) })
    for (const [v, name] of list) {
      const b = h('button', { type: 'button', onclick: () => { look[key] = v; apply(true); refresh() } }, t(name))
      row.append(b); btns.push({ el: b, test: () => isOn(key, v) })
    }
    return h('div', null, h('h3', null, t(label)), row)
  }
  const presets = h('div', { class: 'ch-st ch-presets' }, PRESETS.map(([name, p]) => {
    const full = Object.assign({}, DEFAULT_LOOK, p)
    const b = h('button', { type: 'button', onclick: () => { Object.assign(look, full); apply(true); refresh() } },
      h('i', { style: 'background:' + full.shirt }), h('i', { style: 'background:' + full.pants }), h('span', null, t(name)))
    return b
  }))
  const pick = a => a[Math.floor(Math.random() * a.length)]
  const randomize = () => {
    look.skin = pick(SKIN); look.hair = pick(HAIR); look.shirt = pick(SHIRT); look.pants = pick(PANTS); look.shoes = pick(SHOES)
    look.hairStyle = pick(HAIR_STYLES)[0]; look.hat = pick(HATS)[0]; look.hatColor = pick(HATC); look.backpack = pick(PACKS)[0]
    apply(true); refresh()
  }
  const petRow = h('div', null, h('h3', null, t('Pet')))
  const petBtns = h('div', { class: 'ch-st' })
  for (const [v, name] of PETS) {
    const b = h('button', { type: 'button', onclick: () => { if (G.pet && G.pet.setKind) G.pet.setKind(v); refresh() } }, t(name))
    petBtns.append(b); btns.push({ el: b, test: () => (G.pet && G.pet.kind || G.save.setting('pet')) === v })
  }
  petRow.append(petBtns)

  panel.body.append(
    h('div', { class: 'ch-top' }, h('h3', null, t('Looks')), h('button', { type: 'button', class: 'ghost', onclick: randomize }, t('Random'))),
    presets,
    swatchRow('skin', SKIN, 'Skin'), swatchRow('hair', HAIR, 'Hair colour'), styleRow('hairStyle', HAIR_STYLES, 'Hair style'),
    swatchRow('shirt', SHIRT, 'Shirt'), swatchRow('pants', PANTS, 'Pants'), swatchRow('shoes', SHOES, 'Shoes'),
    styleRow('hat', HATS, 'Hat'), swatchRow('hatColor', HATC, 'Hat colour', () => look.hat === 'cap' || look.hat === 'beanie'),
    styleRow('backpack', PACKS, 'Backpack'), petRow)

  function refresh() {
    for (const b of btns) {
      if (b.vis) b.el.hidden = !b.vis()
      else b.el.classList.toggle('on', !!b.test())
    }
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
    refresh()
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
      o.yaw = G.player.h + best - c.yaw; o.pitch = 0.16 - c.pitch
 c.lookY = 1.05; cam.zoom = cam.aspect < 1 ? 0.8 : 1.25
      offset()
      cam.updateProjectionMatrix()
    }
  }
  const restore = () => {
    if (!saved) return
    const o = G.camRig.orbit, cam = G.camera
    o.yaw = saved.yaw; o.pitch = saved.pitch; cam.zoom = saved.zoom; saved.c.dist = saved.dist; saved.c.lookY = saved.lookY
    cam.clearViewOffset(); cam.updateProjectionMatrix()
    saved = null
  }
  const baseClose = panel.close
  panel.close = () => { baseClose(); restore() }
  G.on('resize', () => { if (saved) offset() })

  ui.addMenuButton({ id: 'character', label: 'Character', onClick: () => panel.open() })
  refresh()
}
