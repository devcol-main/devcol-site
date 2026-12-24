// Background music, written for the World and played live by small synth voices (no audio files, so nothing to license).
// A track: bpm, beats per bar, bars of { chord: [midi...], bass: midi, tune: [[beat, midi, length], ...] }, looped.
const hz = m => 440 * Math.pow(2, (m - 69) / 12)
const bars = (chords, tunes) => tunes.map((tune, i) => ({ ...chords[i % chords.length], tune }))
const c = (bass, ...chord) => ({ bass, chord })

export const TRACKS = {
  // Bright and walking pace: C major, a call and an answer, then a lift to the fourth.
  day: { bpm: 92, beats: 4, lead: 'pluck', arp: true, shaker: true, bars: bars(
    [c(48, 64, 67, 71), c(45, 60, 64, 67), c(41, 60, 64, 69), c(43, 59, 62, 67)], [
      [[0, 76, 1], [1.5, 74, 0.5], [2, 72, 1], [3, 67, 1]], [[0, 69, 1.5], [2, 72, 1], [3, 74, 1]],
      [[0, 76, 1], [1, 77, 0.5], [1.5, 76, 0.5], [2, 72, 2]], [[0, 74, 3]],
      [[0, 76, 1], [1.5, 79, 0.5], [2, 76, 1], [3, 74, 1]], [[0, 72, 1.5], [2, 69, 1], [3, 72, 1]],
      [[0, 69, 1], [1, 72, 1], [2, 77, 1], [3, 76, 1]], [[0, 74, 1], [1.5, 71, 0.5], [2, 67, 2]],
      [], [[2, 72, 0.5], [2.5, 74, 0.5], [3, 76, 1]], [[0, 81, 1.5], [2, 79, 1], [3, 76, 1]], [[0, 74, 2.5]],
      [[0, 79, 1], [1.5, 76, 0.5], [2, 74, 1], [3, 72, 1]], [[0, 76, 1.5], [2, 72, 1.5]], [[0, 69, 1], [1, 72, 1], [2, 74, 1], [3, 71, 1]], [[0, 72, 3]],
    ]) },
  // Slow bells over a low pad: A minor, lots of space.
  night: { bpm: 62, beats: 4, lead: 'bell', bars: bars(
    [c(45, 57, 60, 64), c(41, 57, 60, 65), c(48, 55, 60, 64), c(43, 55, 59, 62)], [
      [[0, 76, 2], [2.5, 72, 1.5]], [[1, 69, 2]], [[0, 67, 1], [1, 72, 1], [2, 76, 2]], [[0, 74, 3]],
      [[0, 81, 2], [2, 79, 1], [3, 76, 1]], [[0, 77, 2], [2.5, 72, 1]], [[0, 76, 3]], [],
      [[0.5, 72, 1], [2, 76, 2]], [[0, 69, 3]], [[1, 74, 1], [2, 72, 2]], [[0, 71, 2], [3, 67, 1]],
    ]) },
  // Your own island: a waltz in F.
  home: { bpm: 104, beats: 3, lead: 'soft', arp: true, bars: bars(
    [c(41, 57, 60, 65), c(38, 57, 62, 65), c(46, 58, 62, 65), c(48, 55, 58, 64)], [
      [[0, 72, 2], [2, 69, 1]], [[0, 74, 3]], [[0, 70, 1], [1, 74, 1], [2, 77, 1]], [[0, 76, 2], [2, 72, 1]],
      [[0, 77, 2], [2, 76, 1]], [[0, 74, 1], [1, 72, 1], [2, 69, 1]], [[0, 70, 2], [2, 67, 1]], [[0, 72, 3]],
      [[0, 81, 2], [2, 79, 1]], [[0, 77, 2], [2, 74, 1]], [[0, 77, 1], [1, 74, 1], [2, 70, 1]], [[0, 67, 1], [1, 70, 1], [2, 76, 1]],
      [[0, 77, 3]], [[0, 69, 1], [1, 74, 2]], [[0, 74, 1], [1, 70, 1], [2, 67, 1]], [[0, 65, 3]],
    ]) },
  // Arcade Planet: square leads and a running bass in E minor.
  planet: { bpm: 116, beats: 4, lead: 'chip', run: true, shaker: true, bars: bars(
    [c(40, 64, 67, 71), c(36, 64, 67, 72), c(43, 62, 67, 71), c(38, 62, 66, 69)], [
      [[0, 76, 0.5], [0.5, 79, 0.5], [1, 83, 1], [2.5, 81, 0.5], [3, 79, 1]], [[0, 76, 1.5], [2, 72, 1]], [[0, 74, 0.5], [0.5, 79, 0.5], [1, 83, 1.5], [3, 79, 1]], [[0, 78, 1], [1, 74, 2]],
      [[0, 76, 0.5], [0.5, 79, 0.5], [1, 83, 1], [2.5, 86, 0.5], [3, 83, 1]], [[0, 84, 1.5], [2, 79, 1.5]], [[0, 83, 1], [1, 79, 1], [2, 74, 2]], [[0, 78, 0.5], [1, 81, 0.5], [2, 78, 1]],
      [], [[0, 72, 0.5], [1, 76, 0.5], [2, 79, 1]], [], [[0, 74, 0.5], [1, 78, 0.5], [2, 81, 1]],
    ]) },
}
export const trackSeconds = t => t.bars.length * t.beats * 60 / t.bpm

function tone(ctx, out, type, f, at, len, vol, attack, cut) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.value = f
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(vol, at + attack)
  g.gain.setTargetAtTime(0, at + Math.max(attack, len * 0.5), len * 0.3)
  let tail = g
  if (cut) { tail = ctx.createBiquadFilter(); tail.type = 'lowpass'; tail.frequency.value = cut; g.connect(tail) }
  o.connect(g); tail.connect(out)
  o.start(at); o.stop(at + len * 2.2 + 0.1)
}
const LEAD = {
  pluck(ctx, out, f, at, len) { tone(ctx, out, 'triangle', f, at, len * 0.9, 0.2, 0.008); tone(ctx, out, 'sine', f * 2, at, 0.18, 0.05, 0.004) },
  bell(ctx, out, f, at, len) { tone(ctx, out, 'sine', f, at, len * 1.4, 0.17, 0.01); tone(ctx, out, 'sine', f * 2.76, at, 0.5, 0.03, 0.004); tone(ctx, out, 'sine', f / 2, at, len, 0.05, 0.05) },
  soft(ctx, out, f, at, len) { tone(ctx, out, 'triangle', f, at, len, 0.17, 0.03, 1800); tone(ctx, out, 'sine', f, at, len, 0.08, 0.05) },
  chip(ctx, out, f, at, len) { tone(ctx, out, 'square', f, at, len * 0.7, 0.055, 0.005, 2600) },
}

// Schedules bar `n` of a track at time `at`; returns the bar's length in seconds. Works on any BaseAudioContext.
export function playBar(ctx, out, noise, track, n, at) {
  const b = track.bars[n % track.bars.length], beat = 60 / track.bpm, len = track.beats * beat
  for (const [t, m, l] of b.tune) LEAD[track.lead](ctx, out, hz(m), at + t * beat, l * beat)
  for (const m of b.chord) tone(ctx, out, 'triangle', hz(m - 12), at, len * 0.8, 0.032, Math.min(0.5, len * 0.25), 900)
  if (track.run) for (let i = 0; i < track.beats * 2; i++) tone(ctx, out, 'triangle', hz(b.bass + (i % 4 === 3 ? 12 : 0)), at + i * beat / 2, beat * 0.4, 0.13, 0.006, 700)
  else { tone(ctx, out, 'sine', hz(b.bass), at, beat * 1.6, 0.16, 0.02); if (track.beats === 4) tone(ctx, out, 'sine', hz(b.bass + 7), at + 2 * beat, beat * 1.4, 0.1, 0.02) }
  if (track.arp) for (let i = 1; i < track.beats * 2; i += track.beats === 3 ? 2 : 1) tone(ctx, out, 'triangle', hz(b.chord[i % b.chord.length]), at + i * beat / 2, beat * 0.4, 0.04, 0.006)
  if (track.shaker) for (let i = 0; i < track.beats; i++) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = at + (i + 0.5) * beat
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 6500
    g.gain.setValueAtTime(0.022, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.07)
    s.connect(f); f.connect(g); g.connect(out); s.start(t, i * 0.13, 0.09)
  }
  return len
}

export function createMusic(ctx, out, noise) {
  let id = '', bus = null, n = 0, next = 0
  return {
    get id() { return id },
    // Fades the old tune out and starts the new one from its first bar. '' stops the music.
    want(k) {
      if (k === id) return
      id = k
      if (bus) { const old = bus; old.gain.setTargetAtTime(0, ctx.currentTime, 0.7); setTimeout(() => old.disconnect(), 6000) }
      bus = null
      if (!k) return
      bus = ctx.createGain(); bus.gain.value = 0; bus.gain.setTargetAtTime(1, ctx.currentTime + 0.8, 0.8); bus.connect(out)
      n = 0; next = ctx.currentTime + 1
    },
    // Call a few times a second: keeps about one bar scheduled ahead.
    tick() {
      if (!bus) return
      if (next < ctx.currentTime) next = ctx.currentTime + 0.1
      while (next < ctx.currentTime + 1.2) next += playBar(ctx, bus, noise, TRACKS[id], n++, next)
    },
  }
}
