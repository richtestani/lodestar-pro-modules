<!--
  HighwayModule — a hero printed like a 1960s travel poster: a road in the
  sky, a bubble car coming at you, a city far behind. The car drives in once,
  then nothing on the page moves.

  { module: 'highway', props: {
      title:    'Take the high road',
      subtitle: 'One line about the place.',
      kicker:   'Now open',           // a short line over the title
      primaryCta:   { label, to },    // or href for an outside link
      secondaryCta: { label, to },
      car: true,                      // false leaves the road empty
  }}

  Six flat inks and no pictures to load. The colors are tokens: see
  concourse/inks.css, plus --poster-ground, --poster-far and --poster-far-2.
-->
<template>
  <section class="hw">
    <div class="hw-copy">
      <p v-if="kicker" class="hw-kicker">{{ kicker }}</p>
      <h1 class="hw-title h-display">{{ title }}</h1>
      <p v-if="subtitle" class="hw-sub">{{ subtitle }}</p>
      <div v-if="primaryCta || secondaryCta" class="hw-actions">
        <CutLink v-if="primaryCta" :link="primaryCta" />
        <CutLink v-if="secondaryCta" :link="secondaryCta" class="btn--ghost" />
      </div>
    </div>
    <div class="hw-art"><svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false" v-html="art" /></div>
  </section>
</template>

<script setup>
import { highway } from './concourse/poster.js'
import CutLink from './cut/CutLink.vue'
import './concourse/inks.css'

const props = defineProps({
  title: { type: String, default: '' }, subtitle: String, kicker: String,
  primaryCta: Object, secondaryCta: Object,
  car: { type: Boolean, default: true },
})
const art = highway({ car: props.car })
</script>

<style scoped>
.hw {
  --k-ground: var(--poster-ground, #16807a); --k-far: var(--poster-far, #3c9d95); --k-far-2: var(--poster-far-2, #0d5c59);
  position: relative; overflow: hidden; isolation: isolate; display: flex; align-items: center;
  min-height: min(100svh, 62rem); padding-top: var(--nav-height);
  color: var(--ink-paper, #fbf6e6); background: var(--k-ground);
}
.hw-copy { position: relative; z-index: 1; width: min(42vw, 44rem); padding: 2rem 0 9vh clamp(1.5rem, 5vw, 6rem); }
.hw-kicker { font-size: clamp(1.15rem, 1.7vw, 1.5rem); font-weight: 600; font-style: italic; margin-bottom: 0.5rem; }
.hw-title { font-size: clamp(3.2rem, 7.4vw, 7.75rem); line-height: 0.93; }
.hw-sub { max-width: 24em; margin-top: clamp(1rem, 2.4vh, 1.75rem); font-size: clamp(1.2rem, 1.6vw, 1.45rem); line-height: 1.42; text-wrap: pretty; }
.hw-actions { display: flex; flex-wrap: wrap; gap: 0.9rem 1.4rem; margin-top: clamp(1.5rem, 3.5vh, 2.25rem); }
.hw-art { position: absolute; inset: 0; z-index: -1; }
.hw-art svg { display: block; width: 100%; height: 100%; }

/* down the road from the far bend, once */
.hw-art :deep(.hw-car), .hw-art :deep(.hw-shadow) { animation: hw-arrive 1.7s 0.25s cubic-bezier(0.3, 0.55, 0.25, 1) backwards; }
@keyframes hw-arrive {
  0%   { transform: translate(250px, -322px) scale(0.05); }
  22%  { transform: translate(362px, -282px) scale(0.075); }
  42%  { transform: translate(412px, -206px) scale(0.13); }
  100% { transform: none; }
}
@media (prefers-reduced-motion: reduce) { .hw-art :deep(.hw-car), .hw-art :deep(.hw-shadow) { animation: none; } }

/* narrow pages: words above, and a tighter crop of the same print below */
@media (max-width: 1080px) {
  .hw { display: block; min-height: 0; }
  .hw-copy { width: auto; padding: clamp(2rem, 7vw, 3.5rem) 1.25rem 0; text-align: center; }
  .hw-title { font-size: clamp(3.4rem, 16vw, 7rem); text-wrap: balance; }
  .hw-sub { margin-inline: auto; }
  .hw-actions { justify-content: center; }
  .hw-art { position: relative; inset: auto; height: 80vw; margin-top: 1rem; }
  .hw-art svg { position: absolute; bottom: 0; left: 50%; width: 172vw; height: auto; aspect-ratio: 16 / 9; max-width: none; transform: translateX(-69.5%); }
}
@media (max-width: 600px) {
  .hw-art { height: 104vw; }
  .hw-art svg { width: 206vw; }
}
</style>
