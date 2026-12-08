// Keyboard, mouse and touch input. Edge flags (action, exit, map, jump) are true for exactly one frame; call poll() at
// frame start. `look` is the camera drag for this frame in px (mouse drag anywhere, or a thumb on the right of a phone).
//
// Keys: WASD/arrows move · E/Enter use · Space jump (on foot) or drift (car), held = `space` · Shift sprint/boost ·
// X slow / brake (plane airbrake, together with Space). Ctrl is NOT a game key (Ctrl+W closes the tab) · Q leave vehicle · R/F climb/descend · M map.
// Touch: floating stick on the left (speed grows with distance, full at the ring), drag on the right to look,
// buttons for use / exit / sprint / jump / slow / up / down appear when the current mode uses them.
const STICK_MAX = 56 // ring radius in px
const STICK_DEAD = 0.12, KNOB_MAX = 1.0

export function createInput(G, canvas) {
  const keys = new Set()
  let pAction = false, pExit = false, pMap = false, pJump = false, pSummon = false
  let pView = 0, pViewCycle = false // vehicle camera view: Digit1-3 / Numpad1-3, or the touch View button
  const touchHeld = { boost: false, up: false, down: false, space: false, slow: false }
  const stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }
  const lookPtr = { id: -1, x: 0, y: 0, mouse: false }
  let lookX = 0, lookY = 0

  const input = {
    move: { x: 0, y: 0 }, // x: right +, y: forward/up +
    sprint: 0, // 1 while Shift or the Sprint button is held
    look: { x: 0, y: 0, active: false }, // drag px this frame; active while a drag is in progress
    action: false, exit: false, map: false, jump: false, summon: false, // summon: C or the touch Car button (edge)
    boost: false, up: false, down: false, space: false, slow: false,
    blocked: false, // set by the UI while a panel is open
    touch: false,
    pressAction() { pAction = true },
    pressExit() { pExit = true },
    pressJump() { pJump = true },
    pressSummon() { pSummon = true },
    pressViewCycle() { pViewCycle = true },
    view: 0, viewCycle: false, // edge: 1|2|3 when that number key was pressed this frame; viewCycle from the touch View button
    hold(name, v) { touchHeld[name] = v; if (name === 'space' && v) pJump = true },
  }

  function enableTouch() {
    if (input.touch) return
    input.touch = true
    document.body.classList.add('touch')
  }
  if (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) enableTouch()

  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyR', 'KeyF', 'KeyM', 'KeyX', 'KeyC', 'Enter', 'ShiftLeft', 'ShiftRight', 'Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'])

  addEventListener('keydown', e => {
    const t = e.target
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
    const c = e.code
    // keys pressed with Ctrl/Meta/Alt stay browser shortcuts
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!GAME_KEYS.has(c)) return
    const onControl = t && (t.tagName === 'BUTTON' || t.tagName === 'A')
    if ((c === 'Enter' || c === 'Space') && onControl) return // let the focused control handle it
    e.preventDefault()
    if (e.repeat) return
    keys.add(c)
    if (c === 'KeyE' || c === 'Enter') pAction = true
    else if (c === 'Space') pJump = true
    else if (c === 'KeyQ') pExit = true
    else if (c === 'KeyM') pMap = true
    else if (c === 'KeyC') pSummon = true
    else if (c.startsWith('Digit') || c.startsWith('Numpad')) pView = +c.slice(-1)
  })
  addEventListener('keyup', e => { keys.delete(e.code) })
  const releaseAll = () => {
    keys.clear(); stick.id = -1; stick.x = stick.y = 0; lookPtr.id = -1; input.look.active = false
    for (const k in touchHeld) touchHeld[k] = false
  }
  addEventListener('blur', releaseAll)

  // Floating stick (left thumb) and look drag (right thumb or mouse).
  const stickEl = () => document.getElementById('stick')
  canvas.addEventListener('pointerdown', e => {
    if (input.blocked) return
    if (e.pointerType === 'mouse') {
      if (e.button !== 0 && e.button !== 2) return
      lookPtr.id = e.pointerId; lookPtr.x = e.clientX; lookPtr.y = e.clientY; lookPtr.mouse = true
      input.look.active = true
      try { canvas.setPointerCapture(e.pointerId) } catch (err) { /* ignore */ }
      return
    }
    enableTouch()
    if (e.clientX > innerWidth * 0.45) {
      if (lookPtr.id >= 0) return
      lookPtr.id = e.pointerId; lookPtr.x = e.clientX; lookPtr.y = e.clientY; lookPtr.mouse = false
      input.look.active = true
      try { canvas.setPointerCapture(e.pointerId) } catch (err) { /* ignore */ }
      return
    }
    if (stick.id >= 0) return
    stick.id = e.pointerId
    stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0
    try { canvas.setPointerCapture(e.pointerId) } catch (err) { /* ignore */ }
    const el = stickEl()
    if (el) { el.style.left = stick.ox + 'px'; el.style.top = stick.oy + 'px'; el.classList.add('on'); el.firstElementChild.style.transform = 'translate(-50%,-50%)' }
  })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === lookPtr.id) {
      lookX += e.clientX - lookPtr.x; lookY += e.clientY - lookPtr.y
      lookPtr.x = e.clientX; lookPtr.y = e.clientY
      return
    }
    if (e.pointerId !== stick.id) return
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy
    const len = Math.hypot(dx, dy)
    // a thumb that keeps going past the ring drags the ring along, so it never runs out of travel
    const far = STICK_MAX * 1.4
    if (len > far) { const k = (len - far) / len; stick.ox += dx * k; stick.oy += dy * k; dx -= dx * k; dy -= dy * k }
    const l = Math.max(Math.hypot(dx, dy), 1e-6)
    const r = Math.min(1, l / STICK_MAX)
    stick.x = (dx / l) * r
    stick.y = (-dy / l) * r
    const el = stickEl()
    if (el) {
      const kl = Math.min(l, STICK_MAX * KNOB_MAX)
      el.style.left = stick.ox + 'px'; el.style.top = stick.oy + 'px'
      el.firstElementChild.style.transform = `translate(calc(-50% + ${(dx / l) * kl}px), calc(-50% + ${(dy / l) * kl}px))`
    }
  })
  const endPtr = e => {
    if (e.pointerId === lookPtr.id) { lookPtr.id = -1; input.look.active = false; return }
    if (e.pointerId !== stick.id) return
    stick.id = -1; stick.x = stick.y = 0
    const el = stickEl()
    if (el) el.classList.remove('on', 'run')
  }
  canvas.addEventListener('pointerup', endPtr)
  canvas.addEventListener('pointercancel', endPtr)

  input.poll = function poll() {
    input.action = pAction; input.exit = pExit; input.map = pMap; input.jump = pJump; input.summon = pSummon
    pAction = pExit = pMap = pJump = pSummon = false
    input.view = pView; input.viewCycle = pViewCycle; pView = 0; pViewCycle = false
    input.look.x = lookX; input.look.y = lookY
    lookX = lookY = 0
    if (input.blocked) {
      input.move.x = input.move.y = 0
      input.action = input.exit = input.jump = input.summon = false
      input.view = 0; input.viewCycle = false
      input.boost = input.up = input.down = input.space = input.slow = false
      input.sprint = 0
      input.look.x = input.look.y = 0
      return
    }
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    if (stick.id >= 0) {
      const r = Math.hypot(stick.x, stick.y)
      if (r > STICK_DEAD) { const m = Math.min(1, (r - STICK_DEAD) / (1 - STICK_DEAD)); x = stick.x / r * m; y = stick.y / r * m }
    }
    input.move.x = x; input.move.y = y
    const held = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchHeld.boost
    input.boost = held
    input.sprint = held ? 1 : 0
    const el = stickEl()
    if (el && stick.id >= 0) el.classList.toggle('run', held)
    input.space = keys.has('Space') || touchHeld.space
    input.slow = keys.has('KeyX') || touchHeld.slow
    input.up = keys.has('KeyR') || touchHeld.up
    input.down = keys.has('KeyF') || touchHeld.down
  }
  return input
}
