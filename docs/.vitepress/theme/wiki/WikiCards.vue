<script setup lang="ts">
// Page cards for wiki overviews. A card shows a screenshot when the page has one,
// otherwise one key number from that page.
//   <WikiCards :cards="[{ title, link, text, img?, stat?, statLabel? }]" />
type Card = { title: string; link: string; text: string; img?: string; alt?: string; stat?: string; statLabel?: string }
defineProps<{ cards: Card[]; wide?: boolean }>()
</script>

<template>
  <div class="cards" :class="{ wide }">
    <a v-for="c in cards" :key="c.link" :href="c.link" class="card">
      <div class="media">
        <img v-if="c.img" :src="c.img" :alt="c.alt ?? ''" loading="lazy">
        <div v-else class="stat"><span class="big" :class="{ long: (c.stat ?? '').length > 7 }">{{ c.stat }}</span><span class="sl">{{ c.statLabel }}</span></div>
      </div>
      <div class="body">
        <span class="ct">{{ c.title }}</span>
        <span class="cx">{{ c.text }}</span>
      </div>
    </a>
  </div>
</template>

<style scoped>
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; margin: 20px 0 28px; }
.cards.wide { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
.card { display: flex; flex-direction: column; border: 1px solid var(--vp-c-divider); border-radius: 12px; overflow: hidden; background: var(--vp-c-bg-soft); text-decoration: none !important; color: inherit !important; transition: border-color 0.2s, transform 0.2s; }
.card:hover { border-color: var(--vp-c-brand-1); transform: translateY(-2px); }
.media { aspect-ratio: 16 / 9; background: var(--vp-c-bg); border-bottom: 1px solid var(--vp-c-divider); }
.media img { width: 100%; height: 100%; object-fit: cover; display: block; margin: 0; }
.stat { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 8px; text-align: center;
  background: linear-gradient(135deg, var(--vp-c-default-soft), transparent 70%); }
.big { font-size: 34px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; color: var(--vp-c-text-1); font-family: var(--vp-font-family-mono); }
.big.long { font-size: 22px; }
.sl { font-size: 12px; color: var(--vp-c-text-2); }
.body { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px 14px; }
.ct { font-weight: 600; font-size: 15px; line-height: 1.35; color: var(--vp-c-text-1); }
.cx { font-size: 13px; line-height: 1.5; color: var(--vp-c-text-2); }
</style>
