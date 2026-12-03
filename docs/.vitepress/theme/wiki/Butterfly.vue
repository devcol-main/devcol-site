<script setup lang="ts">
// One line-art butterfly, drawn like the in-game symbols: thin glowing strokes, no fill.
defineProps<{ signal: 'ice' | 'amber' | 'ember'; size?: number; glow?: number }>()
</script>

<template>
  <svg class="bf" :class="signal" :width="size ?? 24" :height="size ?? 24" viewBox="0 0 24 24" aria-hidden="true" :style="{ '--glow': glow ?? 1 }">
    <g class="wings">
      <path d="M12 11.5C9.6 5.6 4.2 3.6 3.4 7.4c-.6 3 2.6 4.6 8.6 4.6M12 11.5c2.4-5.9 7.8-7.9 8.6-4.1.6 3-2.6 4.6-8.6 4.6M12 12.2c-2.2 1.4-6.4 2.9-5.6 5.9.7 2.3 3.8.5 5.6-5.9M12 12.2c2.2 1.4 6.4 2.9 5.6 5.9-.7 2.3-3.8.5-5.6-5.9" />
    </g>
    <path class="body" d="M12 8.6v8.6M12 8.6l-1.4-2.4M12 8.6l1.4-2.4" />
  </svg>
</template>

<style scoped>
.bf {
  --c: #2f86c9;
  display: inline-block;
  overflow: visible;
  fill: none;
  stroke: var(--c);
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: calc(0.35 + var(--glow) * 0.55);
  filter: drop-shadow(0 0 calc(var(--glow) * 3px) var(--c));
}
.bf.amber { --c: #d48a00; }
.bf.ember { --c: #d5432a; }
:global(.dark) .bf { --c: #9fd8ff; }
:global(.dark) .bf.amber { --c: #ffc24d; }
:global(.dark) .bf.ember { --c: #ff6a4d; }
.wings { transform-origin: 12px 12px; animation: flap 0.5s ease-in-out infinite alternate; }
@keyframes flap { from { transform: scaleX(1); } to { transform: scaleX(0.55); } }
@media (prefers-reduced-motion: reduce) { .wings { animation: none; } }
</style>
