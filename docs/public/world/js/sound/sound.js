// Sound for the World: buses and settings, footsteps, vehicles, ambience, music choice, menu controls.
// Loaded by main.js only while sound is switched on. The AudioContext is created on the first click, tap or key press
// (browser rule) and is suspended while the tab is hidden or a game window is open.
//
// Other modules make a sound without knowing this file:  G.emit('sfx', 'coin')  or  G.emit('sfx', { name, x, z, vol })
// (x, z: a place in the active scene, quieter with distance and panned). Names: SFX in sfx.js.
import { addWords } from '../engine/i18n.js'
import { createMusic } from './music.js'
import { SFX, createSynth, noiseBuffer } from './sfx.js'
import { createEngine, isEngine } from './engines.js'

const HEAR = 45 // metres at which a placed effect has faded out
const STRIDE = Math.PI / 1.7 // metres between footfalls, from the walk cycle in modes/walk.js
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const VOLUMES = [['master', 'Overall volume', 0.8], ['music', 'Music', 0.6], ['sfx', 'Effects', 0.8]]

export function install(G) {
  addWords({ 'Sound': '소리', 'Overall volume': '전체 음량', 'Music': '음악', 'Effects': '효과음', 'Mute': '음소거' })
  const P = G.player, t = G.t
  const level = k => { const v = G.save.setting('snd_' + k), d = VOLUMES.find(q => q[0] === k)[2]; return typeof v === 'number' && v >= 0 && v <= 1 ? v : d }
  const muted = () => !!G.save.setting('snd_mute')
  let ctx = null, bus = null, noise, synth, music, own, others = [], waves, wind
  let last = {} // name -> time, so one effect never stacks on itself

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return false
    ctx = new AC({ latencyHint: 'interactive' })
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -14; limit.ratio.value = 6; limit.connect(ctx.destination)
    bus = { master: ctx.createGain(), music: ctx.createGain(), sfx: ctx.createGain() }
    bus.master.gain.value = 0
    bus.music.connect(bus.master); bus.sfx.connect(bus.master); bus.master.connect(limit)
    noise = noiseBuffer(ctx); synth = createSynth(ctx, noise)
    music = createMusic(ctx, bus.music, noise)
    own = createEngine(ctx, bus.sfx, noise)
    others = [createEngine(ctx, bus.sfx, noise), createEngine(ctx, bus.sfx, noise)]
    waves = loop('lowpass', 520); wind = loop('bandpass', 420)
    levels()
    return true
  }
  function loop(type, f) {
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noise; s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = 0
    s.connect(q); q.connect(g); g.connect(bus.sfx); s.start()
    return { gain: g.gain, freq: q.frequency }
  }
  function levels() {
    if (!ctx) return
    const now = ctx.currentTime
    bus.master.gain.setTargetAtTime(muted() ? 0 : level('master') ** 1.6, now, 0.05)
    bus.music.gain.setTargetAtTime(level('music') ** 1.6, now, 0.05)
    bus.sfx.gain.setTargetAtTime(level('sfx') ** 1.6, now, 0.05)
  }

  // ---- start on a gesture, stop when nobody can be listening ----
  let touched = false
  const wanted = () => touched && !document.hidden && !G.play.active
  function sync() {
    if (!ctx) return
    if (wanted()) { if (ctx.state !== 'running') ctx.resume().catch(() => {}) } else if (ctx.state === 'running') ctx.suspend().catch(() => {})
  }
  const gesture = () => { touched = true; if (!ctx && !build()) return; sync() }
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, gesture, { capture: true, passive: true })
  document.addEventListener('visibilitychange', sync)
  addEventListener('pagehide', () => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}) })
  setInterval(() => { sync(); if (ctx && ctx.state === 'running') { pickMusic(); if (!muted()) music.tick() } }, 250)

  // ---- one-shots ----
  function where(x, z) { // [loudness, pan] as heard by the player, left and right as seen by the camera
    const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz), yaw = G.camRig.viewYaw()
    return [clamp(1 - d / HEAR, 0, 1) ** 2, d < 1 ? 0 : clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(d, 6), -1, 1) * 0.7]
  }
  function play(name, o) {
    if (!ctx || ctx.state !== 'running' || muted() || !SFX[name]) return false
    const now = ctx.currentTime, key = name + (o && o.who ? o.who : '')
    if (now - (last[key] || -1) < 0.03) return false
    last[key] = now
    const g = ctx.createGain()
    let near = 1, side = 0
    if (o && o.x !== undefined) [near, side] = where(o.x, o.z)
    if (near < 0.01) return false
    g.gain.value = near * (o && o.vol !== undefined ? o.vol : 1)
    if (side && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = side; g.connect(p); p.connect(bus.sfx) } else g.connect(bus.sfx)
    SFX[name](synth, now + 0.005, g)
    return true
  }
  G.on('sfx', e => (typeof e === 'string' ? play(e) : e && play(e.name, e)))
  G.on('jump', () => play('jump'))
  G.on('land', () => play('land'))
  G.on('unlock', () => play('unlock'))
  G.on('waypoint', () => play('waypoint'))
  G.on('fuel', () => play('unlock'))
  G.on('entrance', () => play('pickup'))
  G.on('mode', id => { if (id === 'crashed') play('crash'); else if (isEngine(id)) play('door') })
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#ui button, #ui a, #play button'); if (b && !b.closest('#touch') && b.id !== 'prompt') play('click') }, true)

  // ---- what is under a foot ----
  const seg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], k = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1); return Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k) }
  function surface(x, z, y) {
    if (P.scene === 'planet') return 'stone'
    if (G.surfaceAt) { const s = G.surfaceAt(x, z); if (s) return s } // another scene's own answer
    const L = G.L
    if (y > 6) return 'grass'
    for (const d of L.DOCKS) if (seg(x, z, [d.x, d.z], [d.x + Math.sin(d.h) * d.len, d.z + Math.cos(d.h) * d.len]) < 2.4) return 'wood'
    if (Math.hypot(x - L.PLAZA.x, z - L.PLAZA.z) < L.PLAZA.r || Math.hypot(x - L.LAUNCH_PAD.x, z - L.LAUNCH_PAD.z) < L.LAUNCH_PAD.r) return 'stone'
    const R = L.RING_ROAD, k = Math.hypot((x - R.x) / R.rx, (z - R.z) / R.rz)
    if (Math.abs(k - 1) * Math.min(R.rx, R.rz) < R.width / 2) return 'sand'
    for (const s of L.ROAD_SPURS) for (let i = 1; i < s.pts.length; i++) if (seg(x, z, s.pts[i - 1], s.pts[i]) < s.width / 2) return 'sand'
    return G.heightAt(x, z) < 0.75 ? 'sand' : 'grass'
  }

  // ---- footsteps, engines ----
  const walkers = new Map() // id -> { x, y, z, d }
  function steps(id, x, y, z, dt, mine) {
    let w = walkers.get(id)
    if (!w) walkers.set(id, (w = { x, y, z, d: 0 }))
    const move = Math.hypot(x - w.x, y - w.y, z - w.z)
    w.x = x; w.y = y; w.z = z
    if (move > 3 || move / Math.max(dt, 1e-3) < 0.6) { w.d = Math.min(w.d, STRIDE * 0.6); return }
    w.d += move
    if (w.d < STRIDE) return
    w.d %= STRIDE
    play('step-' + surface(x, z, y), mine ? { vol: 0.8 } : { x, z, vol: 0.6, who: id })
  }
  const airborne = () => G.walker && P.mode === 'walk' && G.walker.group.position.y - P.y > 0.05
  const was = { x: P.x, y: P.y, z: P.z }
  let railD = 0
  G.addUpdater(dt => {
    if (!ctx || ctx.state !== 'running') { was.x = P.x; was.y = P.y; was.z = P.z; return }
    const foot = P.mode === 'walk' || P.mode === 'planet-walk'
    if (foot && !airborne()) steps('me', P.x, P.y, P.z, dt, true)
    let v = Math.hypot(P.x - was.x, P.y - was.y, P.z - was.z) / Math.max(dt, 1e-3)
    if (v > 150) v = 0
    was.x = P.x; was.y = P.y; was.z = P.z
    own.set(isEngine(P.mode) ? P.mode : '', v, 1, 0, dt)
    if (P.mode === 'train') { railD += v * dt; if (railD > 11) { railD = 0; play('clack') } }

    // other players
    const list = G.online && P.scene === 'island' ? G.online.players.filter(r => !r.hidden && r.kind !== 'away').map(r => ({ r, d: Math.hypot(r.cur.x - P.x, r.cur.z - P.z) })).sort((a, b) => a.d - b.d) : []
    let e = 0, f = 0
    for (const { r, d } of list) {
      const w = walkers.get(r.id), c = r.cur
      if (r.kind === 'walk') { if (d < HEAR && f++ < 4) steps(r.id, c.x, c.y, c.z, dt, false); continue }
      const sp = w && w.vx !== undefined ? Math.hypot(c.x - w.vx, c.z - w.vz) / Math.max(dt, 1e-3) : 0
      const n = w || { d: 0 }
      n.vx = n.x = c.x; n.vz = n.z = c.z; n.y = c.y; walkers.set(r.id, n)
      if (e < others.length && d < HEAR * 2) { const q = where(P.x + (c.x - P.x) / 2, P.z + (c.z - P.z) / 2); others[e++].set(r.kind, Math.min(sp, 60), q[0] * 0.7, q[1], dt) }
    }
    while (e < others.length) others[e++].set('', 0, 0, 0, dt)
    if (walkers.size > 40) walkers.clear()
    ambience(dt)
  })

  // ---- ambience: waves by the shore, wind up high, birds by day, crickets at night ----
  let senseT = 0, shore = 0, chirpT = 2
  function ambience(dt) {
    const out = P.scene === 'planet' || P.scene === 'house'
    if ((senseT -= dt) <= 0) {
      senseT = 0.5
      let wet = 0
      if (!out) for (let i = 0; i < 8; i++) for (const r of [10, 24]) { const a = i / 8 * Math.PI * 2; if (G.heightAt(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r) < 0) wet++ }
      shore = out ? 0 : clamp(wet / 9, 0, 1) * clamp(1 - (P.y - 8) / 40, 0.05, 1)
      const now = ctx.currentTime
      wind.gain.setTargetAtTime(P.scene === 'house' ? 0 : P.scene === 'planet' ? 0.02 : 0.02 + clamp((P.y - 6) / 50, 0, 1) * 0.12, now, 1)
      wind.freq.setTargetAtTime(380 + Math.sin(G.time * 0.21) * 140, now, 1)
    }
    waves.gain.setTargetAtTime(shore * (0.1 + 0.07 * Math.sin(G.time * 0.75)), ctx.currentTime, 0.3)
    if (out || (chirpT -= dt) > 0) return
    const night = G.clock && G.clock.isNight, low = P.y < 30
    chirpT = night ? 0.5 + Math.random() * 1.2 : 1.8 + Math.random() * 5
    const a = Math.random() * 6.283, d = 6 + Math.random() * 16, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d
    if (low && G.heightAt(x, z) > 0.6) play(night ? 'cricket' : 'bird', { x, z, who: 'amb' })
  }

  function pickMusic() {
    const s = P.scene
    music.want(s === 'planet' ? 'planet' : s === 'home' || s === 'house' ? 'home' : G.clock && G.clock.isNight ? 'night' : 'day')
  }

  // ---- menu ----
  G.ui.addMenuControl({ id: 'sound', label: 'Sound', render(box) {
    box.style.cssText = 'display:grid;gap:8px'
    const el = (tag, a, ...k) => { const n = document.createElement(tag); for (const q in a) n.setAttribute(q, a[q]); n.append(...k); return n }
    const css = 'display:flex;align-items:center;gap:10px;width:100%;justify-content:space-between'
    box.append(el('b', {}, t('Sound')))
    for (const [k, label] of VOLUMES) {
      const r = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(level(k) * 100)), style: 'flex:0 1 180px;accent-color:var(--accent)' })
      r.addEventListener('input', () => { G.save.setting('snd_' + k, +r.value / 100); levels() })
      r.addEventListener('change', () => { if (k !== 'music') play('pickup') })
      box.append(el('label', { style: css }, t(label), r))
    }
    const b = el('button', { type: 'button', role: 'switch', class: 'toggle' })
    const show = () => { const m = muted(); b.classList.toggle('on', m); b.setAttribute('aria-checked', String(m)); b.textContent = t(m ? 'On' : 'Off') }
    b.setAttribute('aria-label', t('Mute'))
    b.addEventListener('click', () => { G.save.setting('snd_mute', muted() ? 0 : 1); levels(); show() })
    show()
    box.append(el('div', { style: css }, t('Mute'), b))
  } })

  G.sound = { play, get state() { return ctx ? ctx.state : 'off' }, get track() { return music ? music.id : '' }, surface, get context() { return ctx }, get bus() { return bus } }
}
