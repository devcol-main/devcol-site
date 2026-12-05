<script setup lang="ts">
import Arrow from './Arrow.vue'
// /world/ is a static page outside VitePress, so its links opt out of the SPA router with target="_self".
</script>

<template>
  <section class="world-teaser" aria-labelledby="world-title">
    <div class="wrap world-grid">
      <a class="world-img" href="/world/" target="_self" tabindex="-1" aria-hidden="true"><img src="/world-cover.jpg" alt="" width="1440" height="900" loading="lazy" decoding="async" /></a>
      <div class="world-copy">
        <p class="eyebrow mono"><span class="pill-dot" aria-hidden="true"></span>New · Explorable 3D</p>
        <h2 id="world-title">Explore the World<em>.</em></h2>
        <p>Walk, drive, sail and fly around a small island to reach every part of the site. Each landmark opens a section: the PSEUDO wiki, the DevLog, the projects, and an arcade planet with every web game.</p>
        <div class="actions">
          <a class="btn brand" href="/world/" target="_self">Enter the World<span class="ico" aria-hidden="true"><Arrow kind="right" :width="1.6" /></span></a>
        </div>
      </div>
    </div>
  </section>
</template>
