<!--
  SupergraphicModule — a hero whose title is spelled by five parallel
  lines. They run in from the left edge of the screen, draw the word, and
  leave down the page from its last letter. Follow it with a `ribbon` and
  the same lines carry on around the sections below.

  { module: 'supergraphic', props: {
      title:    'Solara',          // A–Z, 0–9, - + . ! '   \n for a second line
      heading:  'Solara Resort',   // what search engines and screen readers get (default: title)
      image:    'solara-hero.jpg', // fills the hero; its bottom edge stays in view
      imageAlt: 'Glass domes on still water at dusk',
      focus:    '60%',             // the part of the image to keep in view on phones, left to right
      subtitle: 'A weekend under glass.',
      lead:     true,              // lines run in from the left
      tail:     true,              // lines run on down the page
      primaryCta: { label, to },   // or href for an outside link
      secondaryCta,
  }}

  Best with 4 to 8 letters a line. Accents are dropped from the drawn
  title but kept in `heading`.
-->
<template>
  <section class="sg" :class="{ 'is-paused': track.paused, 'has-image': photo }">
    <div v-if="photo" class="sg-photo">
      <img :src="photo" :srcset="srcset(image) || undefined" sizes="100vw" :alt="imageAlt" fetchpriority="high" :style="{ objectPosition: `${focus} 100%` }" />
    </div>
    <h1 class="sg-sr">{{ heading || title.replace(/\n+/g, ' ') }}</h1>

    <svg class="sg-word" :viewBox="`0 0 ${VIEW} ${box.h}`" aria-hidden="true" focusable="false" :style="{ '--st-on': `${onAfter}s` }">
      <g :transform="`translate(${box.x} 0) scale(${box.k})`">
        <StripeLines :routes="box.routes" :width="BAND" :radius="RADIUS" :state="still ? 'done' : 'draw'" />
      </g>
    </svg>

    <div class="sg-copy">
      <p v-if="subtitle" class="sg-sub">{{ subtitle }}</p>
      <div v-if="primaryCta || secondaryCta" class="sg-actions">
        <CutLink v-if="primaryCta" :link="primaryCta" class="sg-btn" />
        <CutLink v-if="secondaryCta" :link="secondaryCta" class="sg-btn sg-btn--plain" />
      </div>
    </div>
    <CutToggle v-model:paused="track.paused" class="sg-toggle" />
  </section>
</template>

<script setup>
import { computed, onUnmounted, watchEffect } from 'vue'
import { asset, srcset } from '@/composables/useAssets.js'
import { layout, BAND, RADIUS } from './stripes/letters.js'
import { track, DEFAULT_TRACK } from './stripes/lines.js'
import StripeLines from './stripes/StripeLines.vue'
import CutLink from './cut/CutLink.vue'
import CutToggle from './cut/CutToggle.vue'
import './cut/tones.css'
import './stripes/stripes.css'

const props = defineProps({
  title: { type: String, default: '' },
  heading: String, subtitle: String,
  image: String, imageAlt: { type: String, default: '' }, focus: { type: String, default: '50%' },
  lead: { type: Boolean, default: true },
  tail: { type: Boolean, default: true },
  primaryCta: Object, secondaryCta: Object,
})

const photo = computed(() => asset(props.image))
// don't animate while the page is being saved as HTML
const still = typeof navigator !== 'undefined' && navigator.webdriver

// Everything is worked out from the letters, in a drawing 1440 wide that
// always spans the page. No measuring, so the saved HTML is already right.
const VIEW = 1440, MARGIN = 95, MAX = 1.3
const box = computed(() => {
  const l = layout(props.title, { lead: props.lead, tail: props.tail })
  if (import.meta.env.DEV && l.unknown.length) console.warn(`[supergraphic] no drawing for ${l.unknown.map(c => `"${c}"`).join(', ')} in "${props.title}" — left out of the title`)
  const k = Math.min(MAX, (VIEW - MARGIN * 2) / l.width)
  const x = VIEW - MARGIN - l.width * k // against the right, where the lines go down
  const steps = Math.max(1, l.routes.at(-1)?.order || 1)
  return {
    k, x, h: Math.round(l.height * k),
    tail: l.tailX === null ? null : (x + l.tailX * k) / VIEW,
    routes: l.routes.map(r => ({ points: r.points, delay: Math.min(0.24, 1.6 / steps) * r.order })),
  }
})
const onAfter = computed(() => (box.value.routes.at(-1)?.delay || 0) + 2.7)

// Tell ribbons further down where the lines come from.
track.titles++
watchEffect(() => {
  track.x = box.value.tail ?? DEFAULT_TRACK.x
  track.w = (BAND * box.value.k) / VIEW
})
onUnmounted(() => {
  if (--track.titles) return
  Object.assign(track, DEFAULT_TRACK, { paused: false })
})
</script>

<style scoped>
.sg {
  position: relative; overflow: hidden; isolation: isolate; color: #fff; background: var(--surface-2);
  display: flex; flex-direction: column; justify-content: space-between; gap: 2rem;
  min-height: max(36rem, min(66.6vw, 100svh));
  padding-top: calc(var(--nav-height) + clamp(0.5rem, 5.4vw, 5.5rem));
}
.sg-sr { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); }
.sg-photo { position: absolute; inset: 0; z-index: -2; }
.sg-photo img { display: block; width: 100%; height: 100%; object-fit: cover; transform-origin: 60% 80%; animation: sg-push 26s ease-in-out infinite alternate; }
.is-paused .sg-photo img { animation-play-state: paused; }
@keyframes sg-push { to { transform: scale(1.06); } }
/* keeps the intro readable over the picture */
.has-image::before { content: ''; position: absolute; z-index: -1; left: 0; bottom: 0; width: max(46%, 20rem); height: 46%; background: radial-gradient(ellipse at 0 100%, rgb(13 10 22 / .82), rgb(13 10 22 / 0) 70%); }

.sg-word { display: block; width: 100%; height: auto; overflow: visible; flex: none; pointer-events: none; }
.sg-copy { position: relative; padding: 0 clamp(1.25rem, 5vw, 6rem) clamp(1.75rem, 4.4vw, 4.5rem); max-width: 34rem; }
.sg-sub { max-width: 12.5em; font-size: clamp(1.25rem, 1.7vw, 1.6rem); line-height: 1.3; font-weight: 500; text-wrap: balance; }
.sg-actions { display: flex; flex-wrap: wrap; gap: 0.75rem 1rem; margin-top: 1.4rem; }
.sg-actions .btn.sg-btn { background: #fff; border-color: #fff; color: #14171f; }
.sg-actions .btn.sg-btn--plain { background: transparent; border-color: rgb(255 255 255 / .75); color: #fff; }
.sg-actions .btn:focus-visible, .sg-toggle:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
.sg-toggle { position: absolute; right: 0.5rem; top: calc(var(--nav-height) - 0.25rem); opacity: .75; }
.sg-toggle:hover, .sg-toggle:focus-visible { opacity: 1; }

/* phones: the words go up in the sky, clear of the picture's subject */
@media (max-width: 899px) {
  .sg { justify-content: flex-start; gap: 1.75rem; min-height: min(100svh, 42rem); }
  .sg-copy { padding-right: 22%; }
  .sg-toggle { top: auto; right: auto; bottom: 0.25rem; left: 0.25rem; }
  .has-image::before { display: none; }
  .has-image::after { content: ''; position: absolute; z-index: -1; inset: 0 0 40%; background: linear-gradient(rgb(13 10 22 / .6) 55%, rgb(13 10 22 / 0)); }
}
@media (prefers-reduced-motion: reduce) {
  .sg-photo img { animation: none; }
  .sg-toggle { display: none; }
}
</style>
