// Vehicle sounds: a looping voice whose pitch and volume follow the speed (m/s). One per audible vehicle.
const KIND = {
  car: { type: 'sawtooth', f: v => 46 + v * 3.4, cut: v => 260 + v * 26, vol: v => 0.07 + Math.min(v, 30) * 0.0028, air: v => Math.min(v, 30) * 0.0016, airF: 900 },
  boat: { type: 'sawtooth', f: v => 34 + v * 2.2, cut: v => 190 + v * 14, vol: v => 0.09 + Math.min(v, 25) * 0.002, air: v => Math.min(v, 25) * 0.0065, airF: 700 },
  train: { type: 'triangle', f: v => 38 + v * 1.2, cut: () => 160, vol: v => 0.05 + Math.min(v, 20) * 0.004, air: v => Math.min(v, 20) * 0.004, airF: 420 },
  plane: { type: 'sawtooth', f: v => 62 + v * 1.5, cut: v => 420 + v * 14, vol: v => 0.07 + Math.min(v, 52) * 0.0012, air: v => Math.min(v, 52) * 0.0022, airF: 1300 },
  rocket: { type: 'sawtooth', f: v => 30 + Math.min(v, 80) * 0.5, cut: () => 170, vol: () => 0.16, air: () => 0.34, airF: 520 },
}
export const isEngine = k => !!KIND[k]
export function createEngine(ctx, out, noise) {
  const a = ctx.createOscillator(), b = ctx.createOscillator(), cut = ctx.createBiquadFilter(), g = ctx.createGain()
  const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(), all = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  cut.type = 'lowpass'; nf.type = 'bandpass'; nf.Q.value = 0.5; n.buffer = noise; n.loop = true
  g.gain.value = ng.gain.value = all.gain.value = 0; b.detune.value = 14
  a.connect(cut); b.connect(cut); cut.connect(g); g.connect(all); n.connect(nf); nf.connect(ng); ng.connect(all)
  if (pan) { all.connect(pan); pan.connect(out) } else all.connect(out)
  a.start(); b.start(); n.start()
  let kind = '', speed = 0
  return {
    // k: vehicle kind or '' for silence; v: speed; near: 0..1 loudness; side: -1..1
    set(k, v, near, side, dt) {
      const t = ctx.currentTime, d = KIND[k]
      if (!d || near < 0.01) { all.gain.setTargetAtTime(0, t, 0.12); kind = ''; return }
      if (k !== kind) { kind = k; speed = v; a.type = b.type = d.type; nf.frequency.value = d.airF }
      speed += (v - speed) * (1 - Math.exp(-6 * dt))
      a.frequency.setTargetAtTime(d.f(speed), t, 0.08); b.frequency.setTargetAtTime(d.f(speed) * 1.5, t, 0.08)
      cut.frequency.setTargetAtTime(d.cut(speed), t, 0.1)
      g.gain.setTargetAtTime(d.vol(speed), t, 0.1); ng.gain.setTargetAtTime(d.air(speed), t, 0.1)
      all.gain.setTargetAtTime(near, t, 0.12)
      if (pan) pan.pan.setTargetAtTime(side, t, 0.1)
    },
  }
}
