<!--
  TickerModule — a band of short lines running across the page.

  { module: 'ticker', props: {
      items:     ['Keep the log', 'Count the stairs'],
      separator: '✕',
      tone:      'dark',   // main | accent | light | dark
      speed:     70,       // pixels per second, roughly
      reverse:   false,
  }}

  Stops on hover and has a pause button. With reduced motion set it's a
  plain, still row.
-->
<template>
  <section class="tk cut-tone" :class="[`cut-tone--${tone}`, { 'is-paused': paused }]" aria-label="Highlights">
    <ul class="tk-sr"><li v-for="(t, i) in items" :key="i">{{ t }}</li></ul>
    <div class="tk-view" aria-hidden="true">
      <div class="tk-track" :style="{ animationDuration: `${seconds}s`, animationDirection: reverse ? 'reverse' : null }">
        <span v-for="n in copies * 2" :key="n" class="tk-set"><template v-for="(t, i) in items" :key="i"><span>{{ t }}</span><span class="tk-sep">{{ separator }}</span></template></span>
      </div>
    </div>
    <CutToggle v-model:paused="paused" class="tk-toggle" />
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import CutToggle from './cut/CutToggle.vue'
import './cut/tones.css'

const props = defineProps({
  items: { type: Array, default: () => [] },
  separator: { type: String, default: '✕' },
  tone: { type: String, default: 'dark' },
  speed: { type: Number, default: 70 },
  reverse: { type: Boolean, default: false },
})
const paused = ref(false)

// The track is two identical halves and slides by one half, so each half
// has to be wider than any screen. Letters are about 24px wide here.
const setWidth = computed(() => Math.max(200, props.items.join('').length * 24 + props.items.length * 90))
const copies = computed(() => Math.ceil(3000 / setWidth.value))
const seconds = computed(() => Math.round((setWidth.value * copies.value) / Math.max(10, props.speed)))
</script>

<style scoped>
.tk { position: relative; display: flex; align-items: center; overflow: hidden; }
.tk-view { flex: 1; min-width: 0; overflow: hidden; padding-block: 0.9rem; }
.tk-track { display: flex; width: max-content; animation: tk-run 40s linear infinite; }
.tk-view:hover .tk-track, .is-paused .tk-track { animation-play-state: paused; }
@keyframes tk-run { to { transform: translateX(-50%); } }
.tk-set { display: flex; flex: none; align-items: center; font-family: var(--font-display); font-size: clamp(1.3rem, 2.4vw, 2.1rem); line-height: 1.3; white-space: nowrap; }
.tk-set > span { padding-right: 1.5rem; }
.tk-sep { font-size: 0.7em; color: var(--c-sep, var(--c-shape)); }
.tk-toggle { margin-inline: 0.5rem; }
.tk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (prefers-reduced-motion: reduce) {
  .tk-track { animation: none; }
  .tk-toggle { display: none; }
}
</style>
