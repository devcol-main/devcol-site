// One-shot effects, all synthesised. Each entry: (S, at, out) => void, where S has osc() and hiss() below.
// `out` already carries volume, distance and pan. Nothing in the game is told by sound alone.
export function noiseBuffer(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}
export function createSynth(ctx, noise) {
  const env = (g, at, vol, attack, len) => {
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(vol, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + len)
  }
  return {
    // tone from f0 to f1 over len
    osc(out, at, type, f0, f1, len, vol, attack = 0.004) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = type
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + attack + len)
      env(g, at, vol, attack, len)
      o.connect(g); g.connect(out); o.start(at); o.stop(at + attack + len + 0.05)
    },
    // filtered noise, filter from f0 to f1
    hiss(out, at, type, f0, f1, len, vol, attack = 0.004, q = 0.8) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q
      f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + attack + len)
      env(g, at, vol, attack, len)
      s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random()); s.stop(at + attack + len + 0.05)
    },
  }
}
const vary = (v, by = 0.12) => v * (1 + (Math.random() * 2 - 1) * by)
const notes = (S, o, at, list, gap, type, vol, len) => list.forEach((f, i) => S.osc(o, at + i * gap, type, f, f, len, vol))

export const SFX = {
  'step-grass': (S, t, o) => S.hiss(o, t, 'bandpass', vary(900), 500, 0.07, 0.16, 0.008),
  'step-sand': (S, t, o) => S.hiss(o, t, 'lowpass', vary(1500), 600, 0.12, 0.12, 0.02),
  'step-wood': (S, t, o) => { S.osc(o, t, 'sine', vary(190), 110, 0.07, 0.24, 0.002); S.hiss(o, t, 'bandpass', 1400, 900, 0.03, 0.1, 0.002) },
  'step-stone': (S, t, o) => { S.hiss(o, t, 'bandpass', vary(2300), 1600, 0.035, 0.16, 0.002, 1.5); S.osc(o, t, 'sine', vary(260), 180, 0.03, 0.08, 0.002) },
  jump: (S, t, o) => S.osc(o, t, 'sine', 260, 560, 0.14, 0.2),
  land: (S, t, o) => { S.osc(o, t, 'sine', 150, 70, 0.1, 0.28); S.hiss(o, t, 'lowpass', 1200, 400, 0.08, 0.14) },
  click: (S, t, o) => S.osc(o, t, 'sine', 720, 620, 0.045, 0.16, 0.002),
  open: (S, t, o) => { S.osc(o, t, 'sine', 420, 640, 0.09, 0.14); S.osc(o, t + 0.05, 'sine', 640, 840, 0.09, 0.09) },
  close: (S, t, o) => S.osc(o, t, 'sine', 620, 400, 0.1, 0.14),
  error: (S, t, o) => { S.osc(o, t, 'triangle', 240, 210, 0.11, 0.2); S.osc(o, t + 0.13, 'triangle', 200, 170, 0.14, 0.2) },
  unlock: (S, t, o) => { notes(S, o, t, [523, 659, 784, 1047], 0.1, 'triangle', 0.2, 0.35); S.osc(o, t + 0.4, 'sine', 2093, 2093, 0.5, 0.05) },
  waypoint: (S, t, o) => notes(S, o, t, [784, 1175, 1568], 0.08, 'sine', 0.14, 0.4),
  pickup: (S, t, o) => notes(S, o, t, [660, 990], 0.06, 'triangle', 0.18, 0.14),
  coin: (S, t, o) => { S.osc(o, t, 'square', 988, 988, 0.05, 0.07); S.osc(o, t + 0.06, 'square', 1319, 1319, 0.24, 0.07) },
  cast: (S, t, o) => S.hiss(o, t, 'bandpass', 700, 2600, 0.22, 0.16, 0.05, 1.5),
  plop: (S, t, o) => { S.osc(o, t, 'sine', 420, 130, 0.12, 0.26); S.hiss(o, t + 0.02, 'lowpass', 1800, 500, 0.14, 0.1) },
  bite: (S, t, o) => { S.osc(o, t, 'sine', 300, 90, 0.16, 0.36); S.hiss(o, t, 'lowpass', 2600, 600, 0.22, 0.24) },
  catch: (S, t, o) => { S.hiss(o, t, 'lowpass', 3000, 500, 0.3, 0.2); notes(S, o, t + 0.12, [587, 740, 880, 1175], 0.075, 'triangle', 0.18, 0.22) },
  harvest: (S, t, o) => { S.hiss(o, t, 'bandpass', 1200, 2600, 0.08, 0.2); notes(S, o, t + 0.06, [587, 880], 0.07, 'triangle', 0.18, 0.2) },
  plant: (S, t, o) => { S.osc(o, t, 'sine', 160, 90, 0.1, 0.26); S.hiss(o, t + 0.05, 'lowpass', 900, 400, 0.16, 0.18) },
  water: (S, t, o) => { S.hiss(o, t, 'highpass', 2600, 1800, 0.55, 0.09, 0.08); for (let i = 0; i < 5; i++) S.osc(o, t + i * 0.09, 'sine', vary(900, 0.3), 1500, 0.05, 0.05) },
  place: (S, t, o) => { S.osc(o, t, 'sine', 210, 95, 0.1, 0.34, 0.002); S.hiss(o, t, 'bandpass', 1500, 700, 0.05, 0.14, 0.002) },
  remove: (S, t, o) => S.osc(o, t, 'triangle', 300, 620, 0.1, 0.18),
  rotate: (S, t, o) => S.osc(o, t, 'triangle', 480, 540, 0.04, 0.14, 0.002),
  emote: (S, t, o) => { S.osc(o, t, 'sine', 520, 900, 0.09, 0.18); S.osc(o, t + 0.08, 'sine', 800, 1100, 0.08, 0.1) },
  say: (S, t, o) => { for (let i = 0; i < 4; i++) S.osc(o, t + i * 0.065, 'triangle', vary(430, 0.25), vary(380, 0.2), 0.045, 0.12) },
  door: (S, t, o) => { S.osc(o, t, 'triangle', 130, 180, 0.16, 0.18); S.osc(o, t + 0.2, 'sine', 150, 80, 0.09, 0.3) },
  crash: (S, t, o) => { S.hiss(o, t, 'lowpass', 3800, 180, 0.7, 0.5); S.osc(o, t, 'sine', 120, 35, 0.4, 0.4); for (let i = 0; i < 3; i++) S.hiss(o, t + 0.12 + i * 0.11, 'bandpass', vary(2600, 0.3), 1500, 0.06, 0.16, 0.002, 3) },
  count: (S, t, o) => S.osc(o, t, 'square', 440, 440, 0.12, 0.09),
  go: (S, t, o) => S.osc(o, t, 'square', 880, 880, 0.35, 0.09),
  tag: (S, t, o) => notes(S, o, t, [880, 660, 880], 0.07, 'square', 0.08, 0.07),
  finish: (S, t, o) => notes(S, o, t, [523, 659, 784, 1047, 784, 1047], 0.11, 'triangle', 0.2, 0.3),
  // ambience one-shots
  bird: (S, t, o) => { const f = 2300 + Math.random() * 1500, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) S.osc(o, t + i * 0.12, 'sine', vary(f), f * (Math.random() < 0.5 ? 1.25 : 0.8), 0.07, 0.06, 0.015) },
  cricket: (S, t, o) => { const f = vary(4300, 0.05); for (let i = 0; i < 4; i++) S.osc(o, t + i * 0.045, 'sine', f, f, 0.022, 0.035, 0.008) },
  clack: (S, t, o) => { S.hiss(o, t, 'bandpass', 900, 500, 0.05, 0.22, 0.002, 2); S.hiss(o, t + 0.11, 'bandpass', 800, 450, 0.05, 0.16, 0.002, 2) },
}
