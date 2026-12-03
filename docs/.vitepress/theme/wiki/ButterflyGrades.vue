<script setup lang="ts">
// The butterfly signal for each 2d6 grade, drawn side by side.
import Butterfly from './Butterfly.vue'
import { GRADES } from './signals'

// Fixed scatter positions so the strip looks the same on every load (and in SSR)
const spots = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 37) % 86 + 4,
  y: (i * 53) % 70 + 6,
  d: ((i * 7) % 10) / 10,
}))
</script>

<template>
  <figure class="bf-grades">
    <div class="cols">
      <div v-for="g in GRADES" :key="g.name" class="col">
        <div class="sky" :style="{ '--speed': g.speed + 's' }">
          <span v-for="(s, i) in spots.slice(0, g.count)" :key="i" class="spot" :style="{ left: s.x + '%', top: s.y + '%', animationDelay: -s.d * g.speed + 's' }">
            <Butterfly :signal="g.signal" :glow="g.glow" :size="g.count > 12 ? 14 : 18" />
          </span>
        </div>
        <div class="label">
          <strong>{{ g.short }}</strong>
          <span class="mono">sum {{ g.sums }}</span>
          <span>{{ g.countWord }} · {{ g.signal }} · {{ g.motion.toLowerCase() }}</span>
        </div>
      </div>
    </div>
    <figcaption>
      What each 2d6 grade looks like as a butterfly signal: color, count, brightness and speed change together, so the signal still reads without color. Doubles show twice as many. The numbers of butterflies here only illustrate the design's "a few", "some", "many" and "a swarm".
    </figcaption>
  </figure>
</template>

<style scoped>
.bf-grades { margin: 24px 0; padding: 14px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); }
.cols { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.sky { position: relative; height: 120px; border-radius: 8px; background: radial-gradient(circle at 50% 120%, rgba(127, 127, 160, 0.16), transparent 70%), var(--vp-c-bg); overflow: hidden; }
.spot { position: absolute; animation: drift var(--speed) ease-in-out infinite alternate; }
@keyframes drift { from { transform: translate(0, 4px) rotate(-8deg); } to { transform: translate(5px, -6px) rotate(8deg); } }
.label { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; font-size: 12px; line-height: 1.35; color: var(--vp-c-text-2); }
.label strong { font-size: 13px; color: var(--vp-c-text-1); }
.mono { font-family: var(--vp-font-family-mono); }
figcaption { margin-top: 12px; font-size: 13px; line-height: 1.5; color: var(--vp-c-text-2); }
@media (max-width: 640px) {
  .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .col:last-child { grid-column: 1 / -1; }
}
@media (prefers-reduced-motion: reduce) { .spot { animation: none; } }
</style>
