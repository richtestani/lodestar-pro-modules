<!--
  BeamwayModule — a stretch of monorail between two sections. The train
  follows the scroll: it's at the center when the strip is mid-screen, and
  it stops when the visitor does.

  { module: 'beamway', props: {
      ride:   'right',   // the way it travels as you scroll down: right | left
      height: 'medium',  // small | medium
  }}
-->
<template>
  <div ref="root" class="bw" :class="`bw--${height}`" aria-hidden="true">
    <svg :viewBox="`-720 0 1440 250`" preserveAspectRatio="xMidYMax slice" focusable="false">
      <path class="bw-pylon" :d="PYLONS.map((x) => pylon(x, 236, 143)).join('')" />
      <rect class="bw-beam" x="-2600" y="130" width="5200" height="14" />
      <rect class="bw-shade" x="-2600" y="139" width="5200" height="5" />
      <rect class="bw-ground" x="-2600" y="228" width="5200" height="30" />
      <path class="bw-pylon" :d="PYLONS.map((x) => `M${x - 26} 229h52v7h-52Z`).join('')" />
      <g transform="translate(0 130)"><g ref="train" class="bw-train"><MonoTrain /></g></g>
    </svg>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { PYLONS, pylon } from './concourse/scene.js'
import MonoTrain from './concourse/MonoTrain.vue'

const props = defineProps({
  ride:   { type: String, default: 'right' },
  height: { type: String, default: 'medium' },
})

const root = ref(null), train = ref(null)
let stop = () => {}
onMounted(() => {
  // parked in the middle for reduced motion, and in the saved HTML
  if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let frame = 0
  const place = () => {
    frame = 0
    const el = root.value
    if (!el) return
    const r = el.getBoundingClientRect(), view = innerHeight
    // -1 as the strip comes in at the bottom, 0 mid-screen, 1 as it leaves
    const p = Math.max(-1, Math.min(1, 1 - (2 * (r.top + r.height)) / (view + r.height)))
    // far enough to be off a page of this width, train and all
    const unit = Math.max(r.width / 1440, r.height / 250)
    const far = r.width / unit / 2 + 370
    // ease through the middle, so it lingers where you can see it
    const eased = p * (0.35 + 0.65 * Math.abs(p))
    train.value?.setAttribute('transform', `translate(${(eased * far * (props.ride === 'left' ? -1 : 1)).toFixed(1)} 0)`)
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
.bw { overflow: hidden; background: linear-gradient(var(--sky-top, #58b9d1), var(--sky-low, #e2f3f2)); --lit-c: var(--concrete, #fff); --shade-c: var(--concrete-shade, #8fb0c2); }
.bw svg { display: block; width: 100%; height: clamp(12rem, 19vw, 18rem); }
.bw--small svg { height: clamp(9rem, 13vw, 12rem); }
.bw-pylon { fill: color-mix(in srgb, var(--lit-c) 62%, var(--shade-c)); }
.bw-ground { fill: var(--bg); }
.bw-beam  { fill: color-mix(in srgb, var(--lit-c) 86%, var(--shade-c)); }
.bw-shade { fill: color-mix(in srgb, var(--lit-c) 38%, var(--shade-c)); }
</style>
