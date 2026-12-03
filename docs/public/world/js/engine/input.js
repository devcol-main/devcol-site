// Keyboard + touch input. Edge flags (action, exit, map) are true for exactly one frame; call poll() at frame start.
const STICK_MAX = 56 // px of finger travel for full speed
const STICK_DEAD = 0.14

export function createInput(G, canvas) {
  const keys = new Set()
  let pAction = false, pExit = false, pMap = false
  const touchHeld = { boost: false, up: false, down: false }
  const stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }

  const input = {
    move: { x: 0, y: 0 }, // x: right +, y: forward/up +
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
    if (len > STICK_MAX) { dx *= STICK_MAX / len; dy *= STICK_MAX / len }
    const m = Math.min(1, len / STICK_MAX)
    stick.x = len > 0 ? (dx / Math.max(len, 1e-6)) * m : 0
    stick.y = len > 0 ? (-dy / Math.max(len, 1e-6)) * m : 0
    const el = stickEl()
    if (el) el.firstElementChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`
  })
  const endStick = e => {
    if (e.pointerId !== stick.id) return
    stick.id = -1; stick.x = stick.y = 0
    const el = stickEl()
    if (el) el.classList.remove('on')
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
      return
    }
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    if (stick.id >= 0) {
      const m = Math.hypot(stick.x, stick.y)
      if (m > STICK_DEAD) { const k = (m - STICK_DEAD) / (1 - STICK_DEAD) / m; x = stick.x * k; y = stick.y * k }
    }
    input.move.x = x; input.move.y = y
    input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchHeld.boost
    input.up = keys.has('KeyR') || touchHeld.up
    input.down = keys.has('KeyF') || touchHeld.down
  }
  return input
}
