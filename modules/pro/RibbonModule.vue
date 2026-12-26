<!--
  RibbonModule — five parallel lines that run around the sections you put
  inside it. They come in from the left, turn down the right-hand side
  past everything inside, and turn back out at the bottom. One continuous
  line, whatever height the sections turn out to be.

  { module: 'ribbon', props: {
      from: 'left',        // left | top   (top: straight on from a supergraphic or another ribbon)
      to:   'left',        // left | bottom (bottom: carries on into whatever's next)
      sections: [
        { module: 'tourDates',    id: 'tonight', props: { … } },
        { module: 'testimonials', props: { … } },
      ],
  }}

  With no sections it's a short band: { module: 'ribbon', props: { from: 'top' } }
  turns the lines from a supergraphic out to the left.
-->
<template>
  <div
    ref="root" class="rb" :style="vars"
    :class="{ 'rb--top': from === 'left', 'rb--bottom': to === 'left', 'rb--band': !sections.length, 'is-paused': track.paused }"
  >
    <div v-if="sections.length" class="rb-body"><SectionRenderer :sections="sections" /></div>
    <svg class="rb-svg" :viewBox="`0 0 ${size.w} ${size.h}`" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <StripeLines :routes="routes" :width="band" :radius="band * 0.833" :state="state" />
    </svg>
    <CutToggle v-if="!track.titles" v-model:paused="track.paused" class="rb-toggle" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import SectionRenderer from '@/components/SectionRenderer.vue'
import { track } from './stripes/lines.js'
import StripeLines from './stripes/StripeLines.vue'
import CutToggle from './cut/CutToggle.vue'
import './cut/tones.css'
import './stripes/stripes.css'

const props = defineProps({
  sections: { type: Array, default: () => [] },
  from: { type: String, default: 'left' },
  to:   { type: String, default: 'left' },
})

// how far in from the top or bottom edge the lines cross, and the room
// that needs, as fractions of the page width
const CROSS = 0.07
const pct = (n) => `${(n * 100).toFixed(3)}%`
const root = ref(null)
const state = ref('done')
const vars = computed(() => ({
  '--rb-left': pct(track.x - track.w / 2),
  '--rb-room': pct(CROSS + track.w / 2 + 0.022),
  '--rb-band': pct(CROSS * 1.7),
  '--st-on': state.value === 'draw' ? '2.2s' : '0s',
  '--st-dur': '2.4s',
}))

const size = ref({ w: 1440, h: props.sections.length ? 1200 : 1440 * CROSS * 1.7 })
const band = computed(() => track.w * size.value.w)

const routes = computed(() => {
  const { w, h } = size.value
  const x = track.x * w, y = CROSS * w, out = -w * 0.2
  const pts = []
  if (props.from === 'left') pts.push([out, y], [x, y])
  else pts.push([x, -2])
  if (props.to === 'left') pts.push([x, h - (props.sections.length ? y : h - y)], [out, h - (props.sections.length ? y : h - y)])
  else pts.push([x, h + 2])
  return [{ points: pts }]
})

// wait → draw when the lines come into view. Like section motion, nothing
// is hidden in the saved HTML, for reduced motion, or if it's on screen
// already when the page opens.
let ro, io
onMounted(() => {
  const measure = () => {
    if (!root.value) return
    const { offsetWidth: w, offsetHeight: h } = root.value
    if (w && h) size.value = { w, h }
  }
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(root.value)

  if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (props.from !== 'left') return // already on its way from the lines above
  if (root.value.getBoundingClientRect().top < innerHeight * 0.92) return
  state.value = 'wait'
  io = new IntersectionObserver((e) => {
    if (!e.some(x => x.isIntersecting)) return
    state.value = 'draw'; io.disconnect(); io = null
  }, { rootMargin: '0px 0px -18% 0px' })
  io.observe(root.value)
})
onUnmounted(() => { ro?.disconnect(); io?.disconnect() })
</script>

<style>
/* Unscoped on purpose: it makes room inside other modules' sections. */
.rb { position: relative; overflow: clip; }
.rb-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
.rb--band { padding-top: var(--rb-band); }
/* the band already gives the next section its space */
.rb--band + .section, .ls-motion:has(> .rb--band) + .ls-motion > .section { padding-top: clamp(1.5rem, 3.5vw, 3.5rem); }
.rb-toggle { position: absolute; z-index: 2; left: 0.5rem; top: 0.25rem; }

/* sections inside stay clear of the lines: on the right, and where the
   lines cross at the top and bottom */
.rb .rb-body .container {
  margin-left: max(0px, (100% - var(--maxw)) / 2); margin-right: 0;
  width: min(100%, var(--rb-left) - max(0px, (100% - var(--maxw)) / 2));
}
.rb--top > .rb-body > :first-child > *:first-child,
.rb--top > .rb-body > *:first-child:not(.ls-motion) { padding-top: calc(var(--rb-room) + clamp(1.5rem, 3vw, 3rem)); }
.rb--bottom > .rb-body > :last-child > *:last-child,
.rb--bottom > .rb-body > *:last-child:not(.ls-motion) { padding-bottom: calc(var(--rb-room) + clamp(1.5rem, 3vw, 3rem)); }
</style>
