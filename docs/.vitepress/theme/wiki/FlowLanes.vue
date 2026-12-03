<script setup lang="ts">
// Lanes of boxes joined by arrows, for "what calls what" and "what loads what" diagrams.
//   <FlowLanes title="..." :lanes="[{ label: 'Server', steps: [{ title: 'PossessedBy', sub: '...' }, ...] }]" />
// A step can be { title, sub?, code?, link?, tone?: 'accent' | 'muted' | 'warn' }.
type Step = { title: string; sub?: string; code?: boolean; link?: string; tone?: 'accent' | 'muted' | 'warn' }
type Lane = { label?: string; steps: Step[]; arrow?: string }
defineProps<{ title?: string; lanes: Lane[]; caption?: string }>()
// Let long code names wrap at dots, slashes, underscores and camelCase joins instead of mid-word
const brk = (s: string) => s.replace(/([._/])/g, '$1\u200b').replace(/([a-z])([A-Z])/g, '$1\u200b$2')
</script>

<template>
  <figure class="lanes">
    <div v-if="title" class="lt">{{ title }}</div>
    <div v-for="(lane, li) in lanes" :key="li" class="lane">
      <div v-if="lane.label" class="ll">{{ lane.label }}</div>
      <ol class="steps">
        <li v-for="(s, si) in lane.steps" :key="si" class="step" :class="s.tone" :data-arrow="lane.arrow ?? '→'">
          <a v-if="s.link" :href="s.link" class="st" :class="{ mono: s.code }">{{ s.code ? brk(s.title) : s.title }}</a>
          <span v-else class="st" :class="{ mono: s.code }">{{ s.code ? brk(s.title) : s.title }}</span>
          <span v-if="s.sub" class="sx">{{ s.sub }}</span>
        </li>
      </ol>
    </div>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
.lanes { margin: 24px 0; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); }
.lt { font-weight: 600; font-size: 15px; margin-bottom: 12px; }
.lane + .lane { margin-top: 14px; padding-top: 14px; border-top: 1px dashed var(--vp-c-divider); }
.ll { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--vp-c-text-2); margin-bottom: 8px; }
.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 22px; }
.step { position: relative; margin: 0; padding: 9px 11px; border-radius: 9px; background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.step + .step::before { content: attr(data-arrow); position: absolute; left: -18px; top: 50%; transform: translateY(-50%); color: var(--vp-c-text-3); font-size: 15px; }
.step.accent { border-color: var(--vp-c-brand-1); box-shadow: 0 0 0 1px var(--vp-c-brand-1) inset; }
.step.muted { border-style: dashed; background: transparent; }
.step.warn { border-color: #d48a00; }
:global(.dark) .step.warn { border-color: #ffc24d; }
.st { font-weight: 600; font-size: 13.5px; line-height: 1.35; color: var(--vp-c-text-1); overflow-wrap: anywhere; }
.st.mono { font-family: var(--vp-font-family-mono); font-size: 12.5px; font-weight: 500; overflow-wrap: normal; }
a.st { color: var(--vp-c-brand-1); text-decoration: none; }
a.st:hover { text-decoration: underline; }
.sx { overflow-wrap: anywhere; font-size: 12.5px; line-height: 1.45; color: var(--vp-c-text-2); }
figcaption { margin-top: 12px; font-size: 13px; line-height: 1.5; color: var(--vp-c-text-2); }
@media (max-width: 720px) {
  .steps { grid-auto-flow: row; gap: 18px; }
  .step + .step::before { content: '↓'; left: 50%; top: -17px; transform: translateX(-50%); }
}
</style>
