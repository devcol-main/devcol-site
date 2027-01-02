// DOM UI over the canvas. Styling lives in css/world.css. Panels (menu, map) are modal: while one is open
// G.input.blocked is true so the player stands still.
import * as L from '../layout.js'
import * as THREE from '../../vendor/three.module.min.js'
import { LANGS, storeLang } from './i18n.js'
import { isDemoCode, demoUrl } from './save.js'

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag)
  if (attrs) for (const k in attrs) {
    if (k === 'class') el.className = attrs[k]
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k])
    else if (attrs[k] !== false && attrs[k] !== undefined) el.setAttribute(k, attrs[k])
  }
  for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(c))
  return el
}

const MODE_NAMES = { walk: 'On foot', car: 'Car', train: 'Train', boat: 'Boat', plane: 'Plane', rocket: 'Rocket', 'planet-walk': 'On foot' }
const isExternal = to => /^https?:/i.test(to)

export function createUI(G, root) {
  const t = G.t || (x => x)
  const labels = new Map()
  const panels = {}
  const menuSettings = [], menuButtons = [], menuControls = []
  let openPanel = null
  let lastFocus = null
  const v3 = new THREE.Vector3()
  let kbd = false
  addEventListener('keydown', e => { kbd = true; if (e.key === 'Escape' && openPanel) openPanel.close() }, true)
  addEventListener('pointerdown', () => { kbd = false }, true)

  // The site's own logo and name, like the site header. Home opens in a new tab so the World keeps running.
  const brand = h('a', { id: 'brand', href: '/', target: '_blank', rel: 'noopener', 'aria-label': 'DevCol home (opens in a new tab)' }, h('img', { src: '/logo.png', alt: '', width: '24', height: '24' }), h('span', null, 'DevCol'))
  const btnMap = h('button', { id: 'btn-map', type: 'button', onclick: () => toggleMap() }, t('Map'))
  const btnMenu = h('button', { id: 'btn-menu', type: 'button', onclick: () => (panels.menu.isOpen() ? panels.menu.close() : panels.menu.open()) }, t('Menu'))
  const toastBox = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' })
  const labelBox = h('div', { id: 'labels', 'aria-hidden': 'true' })
  const hud = h('div', { id: 'hud' })
  const promptKey = h('kbd', null, 'E')
  const promptLabel = h('b'), promptHint = h('small')
  const promptEl = h('button', { id: 'prompt', type: 'button', hidden: true, onclick: () => G.input.pressAction() }, promptKey, h('span', null, promptLabel, promptHint))
  const hintCard = h('div', { id: 'hint', hidden: true, role: 'note' })
  const fadeEl = h('div', { id: 'fade' })
  const panelBox = h('div', { id: 'panels' })

  // Touch controls: the stick itself is positioned by input.js.
  const stick = h('div', { id: 'stick' }, h('i'))
  const holdBtn = (id, text, name, label) => {
    const b = h('button', { id, type: 'button', class: 'tbtn', 'aria-label': t(label) }, t(text))
    b.addEventListener('pointerdown', e => { e.preventDefault(); G.input.hold(name, true); b.classList.add('down') })
    const up = () => { G.input.hold(name, false); b.classList.remove('down') }
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up)
    return b
  }
  const tapBtn = (id, text, fn, label) => {
    const b = h('button', { id, type: 'button', class: 'tbtn', 'aria-label': t(label) }, t(text))
    b.addEventListener('pointerdown', e => { e.preventDefault(); fn() })
    return b
  }
  const tAction = tapBtn('t-action', 'Use', () => G.input.pressAction(), 'Use')
  const tExit = tapBtn('t-exit', 'Exit', () => G.input.pressExit(), 'Leave vehicle')
  const tBoost = holdBtn('t-boost', 'Boost', 'boost', 'Boost')
  const tJump = holdBtn('t-jump', 'Jump', 'space', 'Jump')
  const tSummon = tapBtn('t-summon', 'Car', () => G.input.pressSummon(), 'Call the car')
  const tSlow = holdBtn('t-slow', 'Slow', 'slow', 'Slow down')
  const tUp = holdBtn('t-up', 'Up', 'up', 'Climb')
  const tDown = holdBtn('t-down', 'Down', 'down', 'Descend')
  const tView = tapBtn('t-view', 'View', () => G.input.pressViewCycle(), 'Change camera view')
  const touchBox = h('div', { id: 'touch' }, stick, tUp, tDown, tView, tBoost, tJump, tSlow, tSummon, tExit, tAction)

  root.append(brand, labelBox, hud, hintCard, touchBox, promptEl, toastBox, h('div', { id: 'topbtns' }, btnMap, btnMenu), panelBox, fadeEl)

  const ui = {
    modalOpen: false,
    panels,
    prompt(label, hint) {
      label = t(label); hint = t(hint)
      promptLabel.textContent = label
      promptHint.textContent = hint || ''
      promptHint.hidden = !hint
      promptEl.hidden = false
      // English verbs lead the label ("Enter PSEUDO"); Korean ones end it ("PSEUDO 들어가기")
      const words = label.split(' ')
      tAction.textContent = G.lang === 'ko' ? words[words.length - 1].slice(0, 5) : (words[0].length <= 3 && words[1] && (words[0] + ' ' + words[1]).length <= 7 ? words[0] + ' ' + words[1] : words[0].slice(0, 7))
      document.body.classList.add('has-prompt')
    },
    clearPrompt() { promptEl.hidden = true; document.body.classList.remove('has-prompt') },
    toast(text, kind) {
      const el = h('div', { class: 'toast ' + (kind || 'info') }, t(text))
      toastBox.append(el)
      while (toastBox.children.length > 3) toastBox.firstChild.remove()
      setTimeout(() => el.classList.add('out'), 3200)
      setTimeout(() => el.remove(), 3700)
    },
    // { mode, hint, exit: 'Get out' | false, boost: 'Boost' | false, jump: 'Jump' | 'Drift' | false, slow: bool,
    //   updown: bool }; hint text is the keyboard help. Omitted jump/slow hide those buttons.
    setHud(o) {
      if (o.mode !== undefined || o.hint !== undefined) {
        hud.replaceChildren(h('b', null, t(MODE_NAMES[o.mode] || o.mode || '')), ...(o.hint ? [h('span', null, t(o.hint))] : []))
      }
      const flag = (name, v) => document.body.classList.toggle(name, !!v)
      flag('show-exit', o.exit); flag('show-boost', o.boost); flag('show-updown', o.updown); flag('show-jump', o.jump); flag('show-slow', o.slow); flag('show-view', o.view)
      if (o.jump) tJump.textContent = t(typeof o.jump === 'string' ? o.jump : 'Jump')
      if (o.exit) tExit.textContent = t(typeof o.exit === 'string' ? o.exit : 'Exit')
      if (o.boost) tBoost.textContent = t(typeof o.boost === 'string' ? o.boost : 'Boost')
      if (o.slow) tSlow.textContent = t(typeof o.slow === 'string' ? o.slow : 'Slow') // slow may be a label ('Brake')
    },
    // Floating name tag. Same id updates it. Returns { remove(), set(partial) }.
    label3d(id, o) {
      let l = labels.get(id)
      if (!l) {
        l = { el: h('div', { class: 'tag' }, h('b'), h('small')), max: 90, scene: 'island', x: 0, y: 0, z: 0, shown: false }
        l.el.style.display = 'none'
        labelBox.append(l.el)
        labels.set(id, l)
      }
      const set = p => {
        Object.assign(l, p)
        if (p.text !== undefined) l.el.firstChild.textContent = t(p.text)
        if (p.sub !== undefined) { l.el.lastChild.textContent = t(p.sub); l.el.lastChild.hidden = !p.sub }
        if (p.cls !== undefined) l.el.className = 'tag ' + p.cls
      }
      set(o)
      return { set, remove() { l.el.remove(); labels.delete(id) } }
    },
    fade(toBlack, ms) {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
      const t = reduce ? 0 : ms === undefined ? 350 : ms
      fadeEl.style.transitionDuration = t + 'ms'
      fadeEl.classList.toggle('black', !!toBlack)
      return new Promise(r => setTimeout(r, t + 20))
    },
    hint(text, onDone) {
      hintCard.replaceChildren(h('p', null, t(text)), h('button', { type: 'button', onclick: () => { hintCard.hidden = true; onDone && onDone() } }, t('Got it')))
      hintCard.hidden = false
    },
    hideHint() { hintCard.hidden = true },
    openMenu() { panels.menu.open() },
    // Menu extension points (rebuilt each time the menu opens):
    //   addSetting({ id, label, get() -> bool, set(bool) })  an on/off toggle under "Settings" (store it with G.save.setting)
    //   addMenuButton({ id, label, onClick })                 a button under "Settings" (e.g. open a Character panel)
    addSetting(def) { menuSettings.push(def) },
    addMenuButton(def) { menuButtons.push(def) },
    //   addMenuControl({ id, label, enabled?() -> bool, render(container) })  a free-form control under "Settings" (sliders etc.);
    //   render runs each time the menu opens, enabled() is checked then too.
    addMenuControl(def) { menuControls.push(def) },
    openMap() { ui.toast('Map is not ready yet') },
    closeMap() { if (panels.map) panels.map.close() },
    // Generic modal panel. Returns { el, body, open(), close(), isOpen(), onOpen }.
    createPanel(id, title) {
      title = t(title)
      const body = h('div', { class: 'body' })
      const closeBtn = h('button', { type: 'button', class: 'x', 'aria-label': t('Close') }, '×')
      const sec = h('section', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, h('header', null, h('h2', null, title), closeBtn), body)
      const wrap = h('div', { class: 'panel-wrap', id: 'panel-' + id, hidden: true }, sec)
      const p = {
        id, el: wrap, body, onOpen: null,
        isOpen: () => !wrap.hidden,
        open() {
          if (openPanel && openPanel !== p) openPanel.close()
          lastFocus = document.activeElement
          if (p.onOpen) p.onOpen(body)
          wrap.hidden = false
          openPanel = p
          ui.modalOpen = true
          G.input.blocked = true
          G.ui.clearPrompt()
          const f = sec.querySelector('input,button:not(.x),a[href]') || closeBtn
          requestAnimationFrame(() => f.focus({ preventScroll: true }))
        },
        close() {
          if (wrap.hidden) return
          wrap.hidden = true
          if (openPanel === p) { openPanel = null; ui.modalOpen = false; G.input.blocked = false }
          // keyboard users get their place back; after a mouse/touch close drop focus so Space/Enter still reach the game
          if (kbd && lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }) } catch (e) { /* ignore */ } } else if (document.activeElement && document.activeElement.blur) document.activeElement.blur()
        },
      }
      closeBtn.addEventListener('click', () => p.close())
      wrap.addEventListener('pointerdown', e => { if (e.target === wrap) p.close() })
      wrap.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.stopPropagation(); p.close() } else if (e.key === 'Tab') {
          const f = [...sec.querySelectorAll('a[href],button:not([disabled]),input,[tabindex="0"]')].filter(x => x.offsetParent !== null)
          if (!f.length) return
          const first = f[0], last = f[f.length - 1]
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
        }
      })
      panelBox.append(wrap)
      panels[id] = p
      return p
    },
    update() {
      const cam = G.camera, cp = cam.position, sc = G.player.scene
      for (const l of labels.values()) {
        const dx = l.x - cp.x, dy = l.y - cp.y, dz = l.z - cp.z, d2 = dx * dx + dy * dy + dz * dz
        let show = l.scene === sc && d2 < l.max * l.max
        if (show) {
          v3.set(l.x, l.y, l.z).project(cam)
          show = v3.z < 1 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.2
        }
        if (!show) { if (l.shown) { l.el.style.display = 'none'; l.shown = false } continue }
        if (!l.shown) { l.el.style.display = ''; l.shown = true }
        const x = (v3.x * 0.5 + 0.5) * innerWidth, y = (-v3.y * 0.5 + 0.5) * innerHeight
        const d = Math.sqrt(d2)
        l.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`
        l.el.style.opacity = Math.min(1, (l.max - d) / (l.max * 0.3)).toFixed(2)
        l.el.style.zIndex = 1000 - (d | 0)
      }
      if (G.input.map && !(openPanel && openPanel.id !== 'map')) toggleMap()
    },
  }

  function toggleMap() {
    const m = panels.map
    if (m && m.isOpen()) m.close()
    else ui.openMap()
  }

  // ---- Menu ----
  const menu = ui.createPanel('menu', 'DevCol World')
  menu.onOpen = body => renderMenu(body)
  function renderMenu(body) {
    const s = G.save
    const rank = G.rank()
    const nEnt = L.ENTRANCES.filter(e => s.visited(e.id)).length
    const nWp = L.WAYPOINTS.filter(w => s.waypoint(w.id)).length
    const unlockList = h('ul', { class: 'unlocks' }, L.UNLOCKS.map(u => {
      const has = G.has(u.id)
      return h('li', { class: has ? 'has' : '' }, h('span', { class: 'mark', 'aria-hidden': 'true' }, has ? '✓' : '·'), h('span', null, h('b', null, t(u.name)), ' ', h('small', null, has ? t('Rank: ' + u.rank) : t(u.how))))
    }))
    // Home and other sites open in a new tab; the site's pages open in a window inside the World (G.world.go).
    const newTab = to => isExternal(to) || to === '/'
    const links = h('ul', { class: 'links' }, L.SITE_LINKS.map(l => h('li', null, h('a', {
      href: l.to, target: newTab(l.to) ? '_blank' : false, rel: newTab(l.to) ? 'noopener' : false,
      onclick: e => {
        if (newTab(l.to) || !G.world || !G.world.go || e.ctrlKey || e.metaKey || e.shiftKey) return
        e.preventDefault()
        menu.close()
        G.world.go(l.to, { title: t(l.name) })
      },
    }, t(l.name)))))
    const msg = h('p', { class: 'msg', role: 'status' })
    const copyText = (text, ok) => {
      const done = () => { msg.textContent = t(ok) }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => { msg.textContent = t('Select the code and copy it.') })
      else msg.textContent = t('Select the code and copy it.')
    }
    // Leaving the page: write the throttled state first (a no-op in demo mode).
    const reloadTo = url => { s.flush(); location.assign(url) }

    const code = h('input', { type: 'text', id: 'code-in', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'DC-XXXX-XXXX', maxlength: '16', 'aria-label': t('Enter a continue code') })
    const apply = h('button', { type: 'button', onclick: async () => {
      const typed = String(code.value).trim().toUpperCase()
      if (isDemoCode(code.value)) { msg.textContent = t('Starting demo...'); reloadTo(demoUrl(true)); return }
      if (String(code.value).trim().toLowerCase() === 'god' && G.unlockGod) { G.unlockGod(); code.value = ''; ui.toast('God mode is on. Switch it off under Settings.'); renderMenu(body); return }
      if (typed.length === 16 && G.unlockOwner && await G.unlockOwner(typed)) { ui.toast('Owner mode is on. Switch it off under Settings.'); renderMenu(body); return }
      if (s.importCode(code.value)) { msg.textContent = t('Progress restored.'); renderMenu(body) } else msg.textContent = t('That code is not valid.')
    } }, t('Use code'))
    code.addEventListener('keydown', e => { if (e.key === 'Enter') apply.click() })

    let saveBlock
    if (s.demo) {
      saveBlock = [
        h('h3', null, t('Demo mode')),
        h('p', { class: 'small' }, t('Everything is unlocked for this visit and nothing is saved. Your own progress in this browser is untouched.')),
        h('div', { class: 'row' },
          h('button', { type: 'button', onclick: () => copyText(demoUrl(true), 'Link copied.') }, t('Copy demo link')),
          h('button', { type: 'button', onclick: () => reloadTo(demoUrl(false)) }, t('Leave demo'))),
        msg,
      ]
    } else {
      const myCode = h('code', { id: 'my-code' }, s.exportCode())
      const copy = h('button', { type: 'button', onclick: () => copyText(myCode.textContent, 'Code copied.') }, t('Copy'))
      const confirmRow = h('div', { class: 'confirm', hidden: true }, h('span', null, t('Erase all progress and start over?')),
        h('button', { type: 'button', class: 'danger', onclick: () => { s.reset(); location.reload() } }, t('Yes, reset')),
        h('button', { type: 'button', onclick: () => { confirmRow.hidden = true; resetBtn.hidden = false } }, t('Cancel')))
      const resetBtn = h('button', { type: 'button', class: 'ghost', onclick: () => { confirmRow.hidden = false; resetBtn.hidden = true } }, t('Reset progress'))
      saveBlock = [
        h('h3', null, t('Continue code')), h('p', { class: 'small' }, t('Your progress is saved in this browser. Use a code to carry it to another device.')),
        h('div', { class: 'row' }, myCode, copy), h('div', { class: 'row' }, code, apply), msg,
        h('div', { class: 'reset' }, resetBtn, confirmRow),
      ]
    }

    // Language: a preference kept apart from progress. Switching reloads so every label is rebuilt in the new language.
    const langRow = h('div', { class: 'row lang', role: 'group', 'aria-label': t('Language') }, LANGS.map(l =>
      h('button', { type: 'button', class: l.id === G.lang ? 'on' : '', 'aria-pressed': l.id === G.lang ? 'true' : 'false', lang: l.id, onclick: () => {
        if (l.id === G.lang) return
        storeLang(l.id)
        const u = new URL(location.href); u.searchParams.delete('lang')
        msg.textContent = t('Changing language...')
        reloadTo(u.toString())
      } }, l.name)))

    const controls = menuControls.filter(c => !c.enabled || c.enabled())
    const settingsBlock = (menuSettings.length || menuButtons.length || controls.length) ? [
      h('h3', null, t('Settings')),
      ...menuButtons.map(b => h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => b.onClick() }, t(b.label)))),
      ...controls.map(c => { const box = h('div', { class: 'row ctl', 'data-ctl': c.id }); c.render(box); return box }),
      ...menuSettings.map(d => {
        const on = !!d.get()
        const btn = h('button', { type: 'button', class: 'toggle' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false', onclick: () => {
          const v = !d.get(); d.set(v)
          btn.classList.toggle('on', v); btn.setAttribute('aria-checked', v ? 'true' : 'false'); btn.textContent = t(v ? 'On' : 'Off')
        } }, t(on ? 'On' : 'Off'))
        return h('div', { class: 'row setting' }, h('span', null, t(d.label)), btn)
      }),
    ] : []

    body.replaceChildren(
      h('div', { class: 'rank' }, h('small', null, t('Rank')), h('b', null, t(rank))),
      h('p', { class: 'stats' }, t(`Places visited ${nEnt}/${L.ENTRANCES.length} · Waypoints ${nWp}/${L.WAYPOINTS.length} · Fuel cells ${s.fuelCount()}/${L.FUEL_CELLS.length}`)),
      h('h3', null, t('Language')), langRow,
      ...settingsBlock,
      h('h3', null, t('Unlocks')), unlockList,
      h('h3', null, t('Controls')),
      h('p', { class: 'small' }, t('Move: WASD or arrows. Sprint: Shift. Jump: Space. Use: E or Enter. Leave vehicle: Q. Call car: C. Map: M. Look around: drag with the mouse.')),
      h('p', { class: 'small' }, t('Phone: drag on the left side to move; the further you push, the faster you go. Hold Sprint to run, drag on the right to look. Buttons on the right appear when they do something.')),
      h('h3', null, t('Site')), links,
      ...saveBlock,
      h('p', { class: 'copy' }, '© devcol. All rights reserved.'),
    )
  }

  return ui
}
