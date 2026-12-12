// In-world game window: the camera flies up to an arcade building, the game's page opens over the spot where the
// building stands and grows into a centred window, and the world behind it freezes and blurs. Closing reverses it
// and the visitor carries on from the same place. Works for any embeddable page (our /games/ builds and itch.io).
//
// G.play.open({ id, title, src, ratio, page, target, front, up }) -> bool
//   target Vector3   the point the camera looks at (front face of the building, world space)
//   front  Vector3   unit vector from that point toward where the camera should stand
//   up     Vector3   unit "up" at that point (the surface normal on the planet)
//   ratio            width / height of the game, 9 / 16 when absent;  page  link to the game's page on the site
// G.play.close(), G.play.active, G.play.update(dt, cam) -> true when the frame must be drawn (called by main.js)
import * as THREE from '../../vendor/three.module.min.js'

const V = THREE.Vector3
const FLY_MS = 700
const DIST = 7.2 // metres in front of the target where the camera stops
const QUAD_H = 3.4 // height of the in-world rectangle the window grows out of

export function createPlay(G) {
  const t = s => G.t(s)
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag)
    for (const k in attrs || {}) { if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k]); else el.setAttribute(k, attrs[k]) }
    for (const c of kids) el.append(c)
    return el
  }

  // A fresh iframe per game, created with its src and removed on close: changing an iframe's src would add entries to
  // the browser history, and Back would then step through the iframe instead of closing the window.
  let frame = null
  const box = h('div', { class: 'play-frame' })
  const titleEl = h('b')
  const pageA = h('a', { class: 'play-page', target: '_blank', rel: 'noopener' })
  const closeBtn = h('button', { type: 'button', class: 'play-close', onclick: () => close() })
  const bar = h('div', { class: 'play-bar' }, titleEl, pageA, closeBtn)
  const root = h('div', { id: 'play', hidden: '', role: 'dialog', 'aria-modal': 'true' }, box, bar)
  document.body.append(root)
  const canvas = document.getElementById('c')

  let state = 'idle' // idle | in | open | out
  let cur = null, tw = null, popGuard = false
  const from = { pos: new V(), look: new V(), up: new V() }
  const to = { pos: new V(), look: new V(), up: new V() }
  const tmpLook = new V(), tmpUp = new V()

  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
  const place = r => Object.assign(box.style, { left: r.l + 'px', top: r.t + 'px', width: r.w + 'px', height: r.h + 'px' })

  // The rectangle in front of the building, projected to the screen: the window starts and ends there.
  function quadRect(cam) {
    const ratio = cur.ratio, hh = QUAD_H / 2, hw = hh * ratio
    const right = new V().crossVectors(cur.up, cur.front).normalize()
    const xs = [], ys = []
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = cur.target.clone().addScaledVector(right, a * hw).addScaledVector(cur.up, b * hh).project(cam)
      xs.push((p.x + 1) / 2 * innerWidth); ys.push((1 - p.y) / 2 * innerHeight)
    }
    const l = Math.min(...xs), tp = Math.min(...ys)
    return { l, t: tp, w: Math.max(...xs) - l, h: Math.max(...ys) - tp }
  }
  // The open window: as large as fits under the bar, keeping the game's shape.
  function finalRect() {
    const barH = 52, m = innerWidth < 600 ? 6 : 18
    const maxW = innerWidth - m * 2, maxH = innerHeight - barH - m * 2
    let w = maxW, hgt = w / cur.ratio
    if (hgt > maxH) { hgt = maxH; w = hgt * cur.ratio }
    return { l: (innerWidth - w) / 2, t: m + barH + (maxH - hgt) / 2, w, h: hgt }
  }

  function setPose(cam, k) {
    cam.position.lerpVectors(from.pos, to.pos, k)
    tmpLook.lerpVectors(from.look, to.look, k)
    tmpUp.lerpVectors(from.up, to.up, k).normalize()
    cam.up.copy(tmpUp)
    cam.lookAt(tmpLook)
  }

  function open(o) {
    if (state !== 'idle' || !o || !o.src) return false
    const cam = G.camera
    cur = { ...o, ratio: o.ratio || 9 / 16, target: o.target.clone(), front: o.front.clone().normalize(), up: o.up.clone().normalize() }
    from.pos.copy(cam.position)
    from.look.copy(cam.position).add(cam.getWorldDirection(new V()).multiplyScalar(DIST))
    from.up.copy(cam.up)
    const dist = DIST * (cam.aspect < 1 ? 1.35 : 1)
    to.pos.copy(cur.target).addScaledVector(cur.front, dist).addScaledVector(cur.up, 0.6)
    to.look.copy(cur.target)
    to.up.copy(cur.up)

    G.ui.clearPrompt()
    G.ui.modalOpen = true
    G.input.blocked = true
    G.save.flush()
    document.body.classList.add('playing')
    titleEl.textContent = o.title || ''
    pageA.textContent = t('Game page') + ' ↗'
    if (o.page) { pageA.href = o.page; pageA.hidden = false } else pageA.hidden = true
    // Esc works only while focus can reach us: inside an itch.io frame it cannot, so the hint is shown for our own builds
    const sameOrigin = new URL(cur.src, location.href).origin === location.origin
    closeBtn.textContent = t('Back to the world') + (G.input.touch || !sameOrigin ? '' : ' (Esc)')
    try { history.pushState({ devcolPlay: o.id || 1 }, '') } catch (e) { /* ignore */ }
    state = 'in'
    tw = { t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : FLY_MS }
    return true
  }

  function showWindow() {
    const cam = G.camera
    root.hidden = false
    root.classList.remove('shown')
    box.style.transition = 'none'
    place(quadRect(cam))
    canvas.classList.add('play-dim')
    frame = h('iframe', { title: cur.title || 'Game', allow: 'autoplay; fullscreen; gamepad', allowfullscreen: '', src: cur.src })
    frame.addEventListener('load', () => { if (state === 'open') { try { frame.contentWindow.focus() } catch (e) { /* ignore */ } } })
    box.replaceChildren(frame)
    hookFrame()
    void box.offsetWidth // commit the start rectangle before the transition
    box.style.transition = ''
    requestAnimationFrame(() => { place(finalRect()); root.classList.add('shown') })
    state = 'open'
  }

  // Our own builds are same-origin: let Esc inside the game close the window too (itch.io frames use the button).
  // Hook the game's document as soon as it exists, not at 'load', which waits for every asset.
  let hookTimer = 0
  const onKey = e => { if (e.key === 'Escape') close() }
  function hookFrame() {
    clearInterval(hookTimer)
    let tries = 0
    hookTimer = setInterval(() => {
      if (state !== 'open' || ++tries > 100) { clearInterval(hookTimer); return }
      let w
      try { w = frame && frame.contentWindow; if (!w || w.location.href === 'about:blank') return } catch (e) { clearInterval(hookTimer); return } // cross-origin
      if (w.__devcolPlayHooked) { clearInterval(hookTimer); return }
      w.__devcolPlayHooked = true
      w.addEventListener('keydown', onKey, true)
      clearInterval(hookTimer)
    }, 100)
  }

  function close(fromPop) {
    if (state !== 'open') return
    state = 'out'
    if (!fromPop && history.state && history.state.devcolPlay) { popGuard = true; try { history.back() } catch (e) { popGuard = false } }
    root.classList.remove('shown')
    place(quadRect(G.camera))
    canvas.classList.remove('play-dim')
    setTimeout(() => {
      box.replaceChildren(); frame = null
      root.hidden = true
      // fly back to where the visitor was
      const swap = (a, b) => { const c = a.clone(); a.copy(b); b.copy(c) }
      swap(from.pos, to.pos); swap(from.look, to.look); swap(from.up, to.up)
      tw = { t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : FLY_MS }
    }, 380)
  }

  function finish() {
    state = 'idle'
    tw = null
    cur = null
    document.body.classList.remove('playing')
    G.ui.modalOpen = false
    G.input.blocked = false
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur()
  }

  addEventListener('popstate', () => {
    if (popGuard) { popGuard = false; return }
    if (state === 'open') close(true)
  })
  addEventListener('keydown', e => { if (state === 'open' && e.key === 'Escape') { e.stopPropagation(); close() } }, true)
  addEventListener('resize', () => { if (state === 'open') { box.style.transition = 'none'; place(finalRect()); void box.offsetWidth; box.style.transition = '' } })

  let redraw = 0
  G.on('resize', () => { redraw = 2 })

  const api = {
    get active() { return state !== 'idle' },
    open,
    close: () => close(),
    // Runs instead of the world's update while a game is open. Returns true when the canvas must be redrawn.
    update(dt, cam) {
      if (tw) {
        const k = Math.min(1, (performance.now() - tw.t0) / tw.ms)
        setPose(cam, ease(k))
        if (k >= 1) {
          tw = null
          if (state === 'in') showWindow()
          else if (state === 'out') { setPose(cam, 1); finish() }
        }
        return true
      }
      if (redraw > 0) { redraw--; return true }
      return false // the world is frozen behind the game: keep the last image
    },
  }
  return api
}
