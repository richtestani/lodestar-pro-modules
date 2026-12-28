<!--
  CircuitModule — five thin lines crossing the page between two sections,
  stepping up or down on the way. They draw on as they scroll into view.

  { module: 'circuit', props: {
      go: 'down',   // down | up | flat
      at: 0.3,      // where the step is, 0 (left) to 1 (right)
  }}

  Colors are --stripe-1…5, the same as lightGrid, ribbon and supergraphic.
-->
<template>
  <div ref="root" class="cx" :class="{ 'is-paused': track.paused }" :style="{ '--st-dur': '1.8s', '--st-on': state === 'draw' ? '1.6s' : '0s' }" aria-hidden="true">
    <svg class="vx-lines" :viewBox="`0 0 ${width} ${H}`" preserveAspectRatio="xMidYMid slice" focusable="false">
      <StripeLines :routes="routes" :width="BAND" :radius="-BAND" :state="state" />
    </svg>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { track } from './stripes/lines.js'
import StripeLines from './stripes/StripeLines.vue'
import './stripes/stripes.css'
import './vector/vector.css'

const props = defineProps({
  go: { type: String, default: 'down' },
  at: { type: Number, default: 0.3 },
})
const H = 130, BAND = 45, HIGH = 32, LOW = 98
const root = ref(null)
const width = ref(1440)
const state = ref('done')

const routes = computed(() => {
  const w = width.value, x = Math.min(0.9, Math.max(0.1, props.at)) * w
  if (props.go === 'flat') return [{ points: [[-60, H / 2], [w + 60, H / 2]] }]
  const [a, b] = props.go === 'up' ? [LOW, HIGH] : [HIGH, LOW]
  const half = (LOW - HIGH) / 2 // 45 degrees
  return [{ points: [[-60, a], [x - half, a], [x + half, b], [w + 60, b]] }]
})

let ro, io
onMounted(() => {
  ro = new ResizeObserver(() => { if (root.value?.offsetWidth) width.value = root.value.offsetWidth })
  ro.observe(root.value)
  // nothing is hidden in the saved HTML, for reduced motion, or if it's already on screen
  if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (root.value.getBoundingClientRect().top < innerHeight) return
  state.value = 'wait'
  io = new IntersectionObserver((e) => {
    if (!e.some(x => x.isIntersecting)) return
    state.value = 'draw'; io.disconnect(); io = null
  }, { rootMargin: '0px 0px -12% 0px' })
  io.observe(root.value)
})
onUnmounted(() => { ro?.disconnect(); io?.disconnect() })
</script>

<style scoped>
.cx { height: 130px; overflow: hidden; }
.cx svg { display: block; width: 100%; height: 100%; }
@media (max-width: 700px) { .cx { --vx-line: 2.5px; } }
</style>
