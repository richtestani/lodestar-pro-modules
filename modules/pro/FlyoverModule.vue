<!--
  FlyoverModule — a stretch of sky road between two sections. The car follows
  the scroll: it's in the middle when the strip is mid-screen, and it stops
  when the visitor does.

  { module: 'flyover', props: { ride: 'right' } }  // right | left: which way it goes as you scroll down

  Colors: concourse/inks.css, plus --strip-ground, --strip-far, --strip-far-2.
-->
<template>
  <div ref="root" class="fo" aria-hidden="true">
    <svg viewBox="-720 0 1440 340" focusable="false">
      <circle class="k-far" cx="0" cy="196" r="150" />
      <path class="k-far" d="M-2600 262C-1500 262 -900 300 -300 292S900 250 2600 270V350H-2600Z" />
      <g class="fo-far"><path v-for="x in [-560, -470, 452, 540]" :key="x" class="k-far2" :transform="`translate(${x} ${x < 0 ? 62 : 74}) scale(${ride === 'left' ? 0.8 : -0.8} .8)`" d="M-34 0C-38 -9 -22 -14 -12 -15C-8 -27 14 -27 18 -14L34 -23L31 -4C28 2 -28 5 -34 0Z" /></g>
      <path class="fo-line k-far2-line" d="M-2600 40C-1400 40 -800 66 -300 72S900 78 2600 50" stroke-width="6" />
      <template v-for="[x, y] in COLUMNS" :key="x">
        <path class="k-paper" :d="`M${x - 74} ${y}C${x - 26} ${y + 14} ${x - 15} ${y + 50} ${x - 15} ${y + 90}V316H${x + 2}V${y}Z`" />
        <path class="k-ink" :d="`M${x + 74} ${y}C${x + 26} ${y + 14} ${x + 15} ${y + 50} ${x + 15} ${y + 90}V316H${x}V${y}ZM${x - 15} 316H${x + 15}L${x + 78} 327H${x + 26}Z`" />
      </template>
      <path class="fo-line fo-under" :d="ROAD" transform="translate(0 15)" stroke-width="22" />
      <path ref="line" class="fo-line fo-road" :d="ROAD" stroke-width="16" />
      <g ref="ride_" :transform="PARKED"><g :transform="ride === 'left' ? 'scale(-1 1)' : undefined" v-html="art" /></g>
    </svg>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { sideCar } from './concourse/poster.js'
import './concourse/inks.css'

const props = defineProps({ ride: { type: String, default: 'right' } })

const ROAD = 'M-2600 236C-1500 236 -1000 250 -640 232S-240 164 0 164S360 250 700 244S1500 210 2600 230'
const COLUMNS = [[-1560, 250], [-1010, 258], [-470, 232], [0, 172], [470, 246], [1010, 244], [1560, 236]]
const PARKED = 'translate(0 156)'
const art = sideCar()

const root = ref(null), line = ref(null), ride_ = ref(null)
let stop = () => {}
onMounted(() => {
  // parked in the middle for reduced motion, and in the saved HTML
  if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const path = line.value, total = path.getTotalLength()
  let frame = 0
  const place = () => {
    frame = 0
    const el = root.value
    if (!el) return
    const r = el.getBoundingClientRect()
    // -1 as the strip comes in at the bottom, 0 mid-screen, 1 as it leaves
    const p = Math.max(-1, Math.min(1, 1 - (2 * r.bottom) / (innerHeight + r.height)))
    const far = r.width / (r.height / 340) / 2 + 160 // just off this page's edge
    const eased = p * (0.4 + 0.6 * Math.abs(p)) * (props.ride === 'left' ? -1 : 1)
    const at = total / 2 + eased * far
    const a = path.getPointAtLength(at), b = path.getPointAtLength(at + 30)
    const lean = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
    ride_.value?.setAttribute('transform', `translate(${a.x.toFixed(1)} ${(a.y - 8).toFixed(1)}) rotate(${lean.toFixed(2)})`)
  }
  const ask = () => { if (!frame) frame = requestAnimationFrame(place) }
  const io = new IntersectionObserver((e) => {
    if (e.at(-1).isIntersecting) { addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); ask() }
    else { removeEventListener('scroll', ask); removeEventListener('resize', ask) }
  })
  io.observe(root.value)
  stop = () => { io.disconnect(); cancelAnimationFrame(frame); removeEventListener('scroll', ask); removeEventListener('resize', ask) }
})
onUnmounted(() => stop())
</script>

<style scoped>
.fo {
  --k-far: var(--strip-far, #8cc4cf); --k-far-2: var(--strip-far-2, #4f97a8);
  position: relative; overflow: hidden; height: clamp(14rem, 24vw, 24rem); background: var(--strip-ground, #a8d5dc);
}
/* as tall as the strip; the road runs on past the drawing on wide pages */
.fo svg { position: absolute; left: 50%; bottom: 0; height: 100%; aspect-ratio: 1440 / 340; max-width: none; translate: -50%; overflow: visible; }
.fo-line { fill: none; }
.fo-road { stroke: var(--ink-paper, #fbf6e6); }
.fo-under { stroke: var(--ink-black, #14171d); }
.k-far2-line { stroke: var(--k-far-2); }
</style>
