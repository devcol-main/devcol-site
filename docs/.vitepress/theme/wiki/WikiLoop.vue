<script setup lang="ts">
// A loop diagram: the top row runs left to right, the return row runs right to left back to the start.
//   <WikiLoop title="..." :top="[{ title: 'A', text: '...' }]" :back="[{ title: 'B' }]" back-label="On a bad roll" />
type Step = { title: string; text?: string; link?: string; accent?: boolean }
defineProps<{ title?: string; top: Step[]; back?: Step[]; backLabel?: string; caption?: string }>()
</script>

<template>
  <figure class="loop">
    <div v-if="title" class="lt">{{ title }}</div>
    <ol class="row top">
      <li v-for="(s, i) in top" :key="s.title" class="step" :class="{ accent: s.accent }">
        <span class="n mono">{{ i + 1 }}</span>
        <a v-if="s.link" :href="s.link" class="st">{{ s.title }}</a><span v-else class="st">{{ s.title }}</span>
        <span v-if="s.text" class="sx">{{ s.text }}</span>
      </li>
    </ol>
    <template v-if="back?.length">
      <div class="turn"><span>{{ backLabel ?? 'And back' }}</span></div>
      <ol class="row back">
        <li v-for="s in back" :key="s.title" class="step alt" :class="{ accent: s.accent }">
          <a v-if="s.link" :href="s.link" class="st">{{ s.title }}</a><span v-else class="st">{{ s.title }}</span>
          <span v-if="s.text" class="sx">{{ s.text }}</span>
        </li>
      </ol>
      <div class="return mono">↺ back to step 1</div>
    </template>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
.loop { margin: 24px 0; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); }
.lt { font-weight: 600; font-size: 15px; margin-bottom: 12px; }
.row { list-style: none; margin: 0; padding: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 22px; }
.row.back { direction: rtl; }
.row.back .step { direction: ltr; }
.step { position: relative; margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); display: flex; flex-direction: column; gap: 3px; }
.step.alt { border-style: dashed; }
.step.accent { border-color: var(--vp-c-brand-1); box-shadow: 0 0 0 1px var(--vp-c-brand-1) inset; }
.step + .step::before { content: '→'; position: absolute; left: -18px; top: 50%; transform: translateY(-50%); color: var(--vp-c-text-3); font-size: 15px; }
.row.back .step + .step::before { content: '←'; left: auto; right: -18px; }
.n { font-size: 11px; color: var(--vp-c-text-3); }
.st { font-weight: 600; font-size: 14px; line-height: 1.3; color: var(--vp-c-text-1); }
a.st { color: var(--vp-c-brand-1); text-decoration: none; }
a.st:hover { text-decoration: underline; }
.sx { font-size: 12.5px; line-height: 1.45; color: var(--vp-c-text-2); }
.turn { display: flex; justify-content: flex-end; margin: 6px 0; padding-right: 10%; font-size: 12px; color: var(--vp-c-text-2); }
.turn span::before { content: '↓ '; }
.return { margin-top: 8px; font-size: 12px; color: var(--vp-c-text-2); }
.mono { font-family: var(--vp-font-family-mono); }
figcaption { margin-top: 10px; font-size: 13px; line-height: 1.5; color: var(--vp-c-text-2); }
@media (max-width: 720px) {
  .row, .row.back { grid-auto-flow: row; direction: ltr; gap: 18px; }
  .step + .step::before, .row.back .step + .step::before { content: '↓'; left: 50%; right: auto; top: -17px; transform: translateX(-50%); }
  .turn { justify-content: center; padding: 0; }
}
</style>
