// Keyboard + touch input. Edge flags (action, exit, map) are true for exactly one frame; call poll() at frame start.
// Stick zones, as a fraction of the ring radius: speed ramps from the dead zone up to WALK_AT, then the run
// ramps in from RUN_FROM and is full at RUN_AT (a little past the ring), so pushing harder always goes faster.
const STICK_MAX = 56 // ring radius in px
const STICK_DEAD = 0.12, WALK_AT = 0.8, RUN_FROM = 0.86, RUN_AT = 1.15, KNOB_MAX = 1.18

export function createInput(G, canvas) {
  const keys = new Set()
  let pAction = false, pExit = false, pMap = false
  const touchHeld = { boost: false, up: false, down: false }
  const stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }

  const input = {
    move: { x: 0, y: 0 }, // x: right +, y: forward/up +
    sprint: 0, // 0..1: how far the touch stick is pushed into the run zone (or 1 while a run key/button is held)
    action: false, exit: false, map: false,
    boost: false, up: false, down: false,
    blocked: false, // set by the UI while a panel is open
    touch: false,
    pressAction() { pAction = true },
    pressExit() { pExit = true },
    hold(name, v) { touchHeld[name] = v },
  }

  function enableTouch() {
    if (input.touch) return
    input.touch = true
    document.body.classList.add('touch')
  }
  if (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) enableTouch()

  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyR', 'KeyF', 'KeyM', 'Enter', 'ShiftLeft', 'ShiftRight'])

  addEventListener('keydown', e => {
    const t = e.target
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const c = e.code
    if (!GAME_KEYS.has(c)) return
    const onControl = t && (t.tagName === 'BUTTON' || t.tagName === 'A')
    if ((c === 'Enter' || c === 'Space') && onControl) return // let the focused control handle it
    e.preventDefault()
    if (e.repeat) return
    keys.add(c)
    if (c === 'KeyE' || c === 'Enter' || c === 'Space') pAction = true
    else if (c === 'KeyQ') pExit = true
    else if (c === 'KeyM') pMap = true
  })
  addEventListener('keyup', e => { keys.delete(e.code) })
  addEventListener('blur', () => { keys.clear(); stick.id = -1; stick.x = stick.y = 0 })

  // Floating stick: appears where the left thumb lands.
  const stickEl = () => document.getElementById('stick')
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return
    enableTouch()
    if (stick.id >= 0 || e.clientX > innerWidth * 0.62 || input.blocked) return
    stick.id = e.pointerId
    stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0
    try { canvas.setPointerCapture(e.pointerId) } catch (err) { /* ignore */ }
    const el = stickEl()
    if (el) { el.style.left = stick.ox + 'px'; el.style.top = stick.oy + 'px'; el.classList.add('on'); el.firstElementChild.style.transform = 'translate(-50%,-50%)' }
  })
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy
    const len = Math.hypot(dx, dy)
    // a thumb that keeps going past the ring drags the ring along, so it never runs out of travel
    const far = STICK_MAX * RUN_AT * 1.25
    if (len > far) { const k = (len - far) / len; stick.ox += dx * k; stick.oy += dy * k; dx -= dx * k; dy -= dy * k }
    const r = Math.min(RUN_AT, Math.hypot(dx, dy) / STICK_MAX)
    const l = Math.max(Math.hypot(dx, dy), 1e-6)
    stick.x = (dx / l) * r
    stick.y = (-dy / l) * r
    const el = stickEl()
    if (el) {
      const kl = Math.min(l, STICK_MAX * KNOB_MAX)
      el.style.left = stick.ox + 'px'; el.style.top = stick.oy + 'px'
      el.firstElementChild.style.transform = `translate(calc(-50% + ${(dx / l) * kl}px), calc(-50% + ${(dy / l) * kl}px))`
    }
  })
  const endStick = e => {
    if (e.pointerId !== stick.id) return
    stick.id = -1; stick.x = stick.y = 0
    const el = stickEl()
    if (el) el.classList.remove('on', 'run')
  }
  canvas.addEventListener('pointerup', endStick)
  canvas.addEventListener('pointercancel', endStick)

  input.poll = function poll() {
    input.action = pAction; input.exit = pExit; input.map = pMap
    pAction = pExit = pMap = false
    if (input.blocked) {
      input.move.x = input.move.y = 0
      input.action = input.exit = false
      input.boost = input.up = input.down = false
      input.sprint = 0
      return
    }
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    let run = 0
    if (stick.id >= 0) {
      const r = Math.hypot(stick.x, stick.y)
      if (r > STICK_DEAD) {
        const m = Math.min(1, (r - STICK_DEAD) / (WALK_AT - STICK_DEAD))
        x = stick.x / r * m; y = stick.y / r * m
        run = Math.max(0, Math.min(1, (r - RUN_FROM) / (RUN_AT - RUN_FROM)))
      }
      const el = stickEl()
      if (el) el.classList.toggle('run', run > 0.5 && G.player.mode !== 'plane')
    }
    input.move.x = x; input.move.y = y
    const held = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchHeld.boost
    // the plane's stick is bank and pitch, so pushing it hard must not open the throttle
    if (G.player.mode === 'plane') run = 0
    input.sprint = held ? 1 : run
    input.boost = held || run > 0.5
    input.up = keys.has('KeyR') || touchHeld.up
    input.down = keys.has('KeyF') || touchHeld.down
  }
  return input
}
