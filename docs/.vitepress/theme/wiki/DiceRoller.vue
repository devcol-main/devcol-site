<script setup lang="ts">
// Try PSEUDO's roll: 2d6 (or Advantage: 3d6, keep the highest two), judged by grade,
// with the butterfly signal for that grade and a tally of your rolls against the exact odds.
import { computed, ref } from 'vue'
import Butterfly from './Butterfly.vue'
import { GRADES, ODDS_2D6, ODDS_ADV, gradeOf } from './signals'

const advantage = ref(false)
const dice = ref<number[]>([3, 4])
const dropped = ref<number | null>(null)
const rolling = ref(false)
const rolled = ref(false)
const tally = ref([0, 0, 0, 0, 0])
const total = computed(() => tally.value.reduce((a, b) => a + b, 0))

const d6 = () => 1 + Math.floor(Math.random() * 6)

function once() {
  const r = advantage.value ? [d6(), d6(), d6()] : [d6(), d6()]
  let drop: number | null = null
  if (r.length === 3) drop = r.indexOf(Math.min(...r))
  const kept = r.filter((_, i) => i !== drop)
  return { r, drop, kept, grade: gradeOf(kept[0] + kept[1]) }
}

function roll() {
  if (rolling.value) return
  rolling.value = true
  let n = 0
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const tick = () => {
    const t = once()
    dice.value = t.r
    dropped.value = t.drop
    if (reduce || ++n >= 8) {
      tally.value[t.grade]++
      rolling.value = false
      rolled.value = true
      return
    }
    setTimeout(tick, 55)
  }
  tick()
}

function rollMany(count: number) {
  let last = once()
  for (let i = 0; i < count; i++) {
    last = once()
    tally.value[last.grade]++
  }
  dice.value = last.r
  dropped.value = last.drop
  rolled.value = true
}

function setMode(adv: boolean) {
  if (advantage.value === adv) return
  advantage.value = adv
  tally.value = [0, 0, 0, 0, 0]
  dice.value = adv ? [3, 4, 2] : [3, 4]
  dropped.value = adv ? 2 : null
  rolled.value = false
}

const kept = computed(() => dice.value.filter((_, i) => i !== dropped.value))
const sum = computed(() => kept.value[0] + kept.value[1])
const grade = computed(() => GRADES[gradeOf(sum.value)])
const isDouble = computed(() => kept.value[0] === kept.value[1])
const swarm = computed(() => (rolled.value && !rolling.value ? grade.value.count * (isDouble.value ? 2 : 1) : 0))
const odds = computed(() => (advantage.value ? ODDS_ADV : ODDS_2D6))

// Pip layout for a d6 face on a 3x3 grid
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const spots = Array.from({ length: 44 }, (_, i) => ({ x: (i * 41) % 92 + 2, y: (i * 29) % 78 + 4, d: ((i * 7) % 10) / 10 }))
</script>

<template>
  <div class="roller">
    <div class="head">
      <div class="title">Try a roll</div>
      <div class="mode" role="group" aria-label="Roll type">
        <button :class="{ on: !advantage }" @click="setMode(false)">2d6</button>
        <button :class="{ on: advantage }" @click="setMode(true)">Advantage (3d6, keep 2)</button>
      </div>
    </div>

    <div class="stage">
      <div class="sky" aria-hidden="true">
        <span v-for="(s, i) in spots.slice(0, swarm)" :key="`${total}-${i}`" class="spot" :style="{ left: s.x + '%', top: s.y + '%', animationDuration: grade.speed + 's', animationDelay: -s.d * grade.speed + 's' }">
          <Butterfly :signal="grade.signal" :glow="grade.glow" :size="20" />
        </span>
      </div>
      <div class="dice" :class="{ rolling }">
        <svg v-for="(v, i) in dice" :key="i" class="die" :class="{ dropped: i === dropped }" viewBox="0 0 60 60" :aria-label="`Die showing ${v}`" role="img">
          <rect x="3" y="3" width="54" height="54" rx="12" />
          <circle v-for="p in PIPS[v]" :key="p" :cx="14 + (p % 3) * 16" :cy="14 + Math.floor(p / 3) * 16" r="5" />
        </svg>
      </div>
      <div class="result" aria-live="polite">
        <template v-if="rolled && !rolling">
          <div class="sum"><span class="mono">{{ kept[0] }} + {{ kept[1] }} = {{ sum }}</span></div>
          <div class="grade" :class="grade.signal">{{ grade.name }}<span v-if="isDouble" class="double">Double</span></div>
          <div class="dr-note">{{ grade.countWord }} {{ grade.signal }} butterfl{{ grade.count === 1 && !isDouble ? 'y' : 'ies' }}<span v-if="isDouble">, twice as many for a double</span></div>
        </template>
        <div v-else class="dr-note">{{ rolling ? 'Rolling…' : 'Press Roll. The grade decides the effect, not the exact sum.' }}</div>
      </div>
    </div>

    <div class="actions">
      <button class="primary" :disabled="rolling" @click="roll">Roll</button>
      <button :disabled="rolling" @click="rollMany(100)">Roll 100 times</button>
      <span class="count mono">{{ total.toLocaleString('en-US') }} rolls</span>
    </div>

    <div class="tally">
      <div class="legend"><span><i class="sw you" />Your rolls</span><span><i class="sw exact" />Exact odds</span></div>
      <div v-for="(g, i) in GRADES" :key="g.name" class="row">
        <span class="label">{{ g.short }}</span>
        <div class="bars">
          <div class="bar you" :style="{ width: (total ? (tally[i] / total) * 100 : 0) * 2 + '%' }" />
          <div class="bar exact" :style="{ width: odds[i] * 2 + '%' }" />
        </div>
        <span class="mono pct">{{ total ? ((tally[i] / total) * 100).toFixed(1) : '0.0' }}% / {{ odds[i].toFixed(1) }}%</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.roller { margin: 24px 0; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.title { font-weight: 600; font-size: 15px; }
.mode { display: inline-flex; border: 1px solid var(--vp-c-divider); border-radius: 8px; overflow: hidden; }
.mode button { padding: 5px 10px; font-size: 13px; color: var(--vp-c-text-2); }
.mode button.on { background: var(--vp-c-bg); color: var(--vp-c-text-1); font-weight: 600; }
.stage { position: relative; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 20px; min-height: 150px; padding: 16px; border-radius: 10px; background: var(--vp-c-bg); overflow: hidden; }
.sky { position: absolute; inset: 0; pointer-events: none; }
.spot { position: absolute; animation: rise ease-in-out infinite alternate; }
@keyframes rise { from { transform: translate(0, 6px) rotate(-10deg); } to { transform: translate(6px, -8px) rotate(10deg); } }
.dice { position: relative; display: flex; gap: 10px; }
.die { width: 64px; height: 64px; }
.die rect { fill: var(--vp-c-bg-soft); stroke: var(--vp-c-text-1); stroke-width: 2; }
.die circle { fill: var(--vp-c-text-1); }
.die.dropped { opacity: 0.3; }
.rolling .die { animation: shake 0.11s linear infinite alternate; }
@keyframes shake { from { transform: rotate(-6deg); } to { transform: rotate(6deg) translateY(-3px); } }
.result { position: relative; }
.sum { font-size: 14px; color: var(--vp-c-text-2); }
.grade { font-size: 22px; font-weight: 700; line-height: 1.3; }
.grade.amber { color: #b87400; } .grade.ember { color: #c0391f; }
:global(.dark) .grade.amber { color: #ffc24d; } :global(.dark) .grade.ember { color: #ff6a4d; }
.double { margin-left: 8px; padding: 2px 7px; border-radius: 6px; font-size: 12px; vertical-align: middle; background: var(--vp-c-default-soft); color: var(--vp-c-text-1); }
.dr-note { font-size: 13px; color: var(--vp-c-text-2); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 12px 0; }
.actions button { padding: 6px 14px; border-radius: 8px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); font-size: 14px; }
.actions button.primary { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: var(--vp-c-white); font-weight: 600; }
.actions button:disabled { opacity: 0.6; }
.count { margin-left: auto; font-size: 12px; color: var(--vp-c-text-2); }
.mono { font-family: var(--vp-font-family-mono); }
.legend { display: flex; gap: 16px; font-size: 12px; color: var(--vp-c-text-2); margin-bottom: 6px; }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
.row { display: grid; grid-template-columns: 90px 1fr 110px; align-items: center; gap: 8px; margin: 4px 0; font-size: 12px; }
.label { color: var(--vp-c-text-1); }
.pct { color: var(--vp-c-text-2); text-align: right; white-space: nowrap; }
.bars { display: flex; flex-direction: column; gap: 2px; }
.bar { height: 7px; border-radius: 0 4px 4px 0; max-width: 100%; transition: width 0.25s; }
.you { background: #257de0; } .exact { background: #f47230; }
:global(.dark) .you { background: #338ced; } :global(.dark) .exact { background: #e76624; }
@media (max-width: 560px) {
  .stage { grid-template-columns: 1fr; justify-items: center; text-align: center; }
  .die { width: 52px; height: 52px; }
  .row { grid-template-columns: 70px 1fr auto; }
  .pct { font-size: 11px; }
}
@media (prefers-reduced-motion: reduce) { .spot, .rolling .die { animation: none; } }
</style>
