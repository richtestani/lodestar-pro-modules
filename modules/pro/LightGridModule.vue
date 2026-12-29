<!--
  LightGridModule — a hero built around a logo. The logo sits in the
  middle over a grid floor that runs to the horizon. A star in the logo
  can catch the light. `grid: false` leaves the floor out. Lines, running lights and a city are there to turn on.

  { module: 'lightGrid', props: {
      logo:     'lodestar-logo.svg', // in src/assets/images/; without one, `title` is set in type
      title:    'LodeStar',           // the logo's alt text, and the h1 if there's no `heading`
      heading:  'LodeStar, a starter kit for client sites', // for search engines and screen readers
      subtitle: 'One command, a whole site.',
      primaryCta: { label, to },      // or href for an outside link
      secondaryCta,
      flare:    { x: 49.9, y: 71.4, tail: 24.6 }, // a star in the logo that catches the light, in % of
                                      // the image; tail: where its long ray ends. Leave out for none
      grid:     true,                 // the floor and horizon; false for a plain hero
      lights:   0,                    // how many run on the grid, 0 to 5
      city:     false,                // needs the grid, as lights do: domes and towers on the horizon
      lines:    false,                // five lines running in behind the logo
  }}

  Every color is a token: --stripe-1…5 for the lines and lights,
  --grid-line for the floor, --city-line for the city.
-->
<template>
  <section ref="root" class="lg" :class="{ 'is-paused': paused, 'no-grid': !grid }">
    <h1 class="lg-sr">{{ heading || title }}</h1>

    <div class="lg-mark">
      <svg v-if="lines" class="lg-lines vx-lines" viewBox="0 0 1440 360" aria-hidden="true" focusable="false">
        <StripeLines :routes="ROUTES" :width="70" :radius="-70" :state="still ? 'done' : 'draw'" />
      </svg>
      <div ref="mark" class="lg-logo">
        <img v-if="logo" :src="asset(logo)" :srcset="srcset(logo) || undefined" sizes="(max-width: 1150px) 88vw, 1010px" :alt="title" fetchpriority="high" />
        <p v-else class="lg-word h-display" aria-hidden="true">{{ title }}</p>
        <span v-if="logo && flare" class="lg-flare" :style="flareVars" aria-hidden="true"><i /><b /></span>
      </div>
    </div>

    <div class="lg-copy">
      <p v-if="subtitle" class="lg-sub">{{ subtitle }}</p>
      <div v-if="primaryCta || secondaryCta" class="lg-actions">
        <CutLink v-if="primaryCta" :link="primaryCta" />
        <CutLink v-if="secondaryCta" :link="secondaryCta" class="btn--ghost" />
      </div>
    </div>

    <div v-if="grid" class="lg-floor" aria-hidden="true">
      <svg :viewBox="`0 ${-SKY} ${W} ${SKY + GROUND}`" preserveAspectRatio="xMidYMin slice" focusable="false">
        <path v-if="city" class="lg-city" :d="CITY" />
        <path class="lg-grid" :d="GRID" />
        <rect class="lg-horizon" y="-1" :width="W" height="2" />
        
      </svg>
      <canvas v-if="count" ref="canvas" />
    </div>
    <CutToggle v-if="count" v-model:paused="paused" class="lg-toggle" />
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { asset, srcset } from '@/composables/useAssets.js'
import { W, SKY, GROUND, gridPath, cityPath, makeRunner, advance, drawRunner } from './vector/floor.js'
import StripeLines from './stripes/StripeLines.vue'
import CutLink from './cut/CutLink.vue'
import CutToggle from './cut/CutToggle.vue'
import './cut/tones.css'
import './stripes/stripes.css'
import './vector/vector.css'

const props = defineProps({
  logo: String,
  title: { type: String, default: '' }, heading: String, subtitle: String,
  primaryCta: Object, secondaryCta: Object,
  flare: Object,
  grid: { type: Boolean, default: true },
  lights: { type: Number, default: 0 },
  city: { type: Boolean, default: false },
  lines: { type: Boolean, default: false },
})

const GRID = gridPath(), CITY = cityPath()
// in from the left, up behind the logo, out to the right
const ROUTES = [{ points: [[-60, 262], [96, 262], [196, 162], [1236, 162], [1336, 62], [1500, 62]] }]

// don't animate while the page is being saved as HTML
const still = typeof navigator !== 'undefined' && navigator.webdriver
const paused = ref(false)
const count = computed(() => (props.grid ? Math.max(0, Math.min(5, props.lights)) : 0))
const flareVars = computed(() => ({
  left: `${props.flare.x}%`, top: `${props.flare.y}%`,
  '--tail': props.flare.tail == null ? 0 : (props.flare.x - props.flare.tail) / 100,
}))

const root = ref(null), canvas = ref(null)
let stop = () => {}

// Marks the page once the big logo has scrolled under the nav, so a theme can
// hold the small one back until then (vector does).
const mark = ref(null)
let markIo
onMounted(() => {
  const nav = document.getElementById('main-nav')?.offsetHeight || 0
  markIo = new IntersectionObserver((e) => {
    document.documentElement.toggleAttribute('data-past-logo', e.at(-1).intersectionRatio < 0.35)
  }, { rootMargin: `-${nav}px 0px 0px`, threshold: [0, 0.35] })
  markIo.observe(mark.value)
})
onUnmounted(() => { markIo?.disconnect(); document.documentElement.removeAttribute('data-past-logo') })
onMounted(() => {
  const el = canvas.value, ctx = el?.getContext('2d')
  if (!ctx) return
  const css = getComputedStyle(root.value)
  const color = (i) => css.getPropertyValue(`--stripe-${i + 1}`).trim() || ['#17858f', '#9c1f45', '#d2341f', '#ee7a22', '#f2b53f'][i]
  const runners = Array.from({ length: count.value }, (_, i) => makeRunner(color(i), i))
  // already on their way when the page opens
  for (const r of runners) advance(r, 8)

  function draw() {
    const { width: w, height: h } = el
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const k = Math.max(w / W, h / (SKY + GROUND)) // same fit as the svg: xMidYMin slice
    ctx.setTransform(k, 0, 0, k, (w - W * k) / 2, SKY * k)
    ctx.globalCompositeOperation = 'lighter'
    for (const r of runners) drawRunner(ctx, r, r.lane)
  }
  const ro = new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1)
    el.width = Math.round(el.offsetWidth * dpr); el.height = Math.round(el.offsetHeight * dpr)
    draw()
  })
  ro.observe(el)

  let frame = 0, last = 0, seen = false
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const tick = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t
    for (const r of runners) advance(r, dt)
    draw()
    frame = requestAnimationFrame(tick)
  }
  const sync = () => {
    cancelAnimationFrame(frame); frame = 0
    if (seen && !paused.value && !still && !calm.matches && runners.length) { last = performance.now(); frame = requestAnimationFrame(tick) }
  }
  const io = new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; sync() })
  io.observe(el)
  calm.addEventListener('change', sync)
  const unwatch = watch(paused, sync)
  stop = () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); calm.removeEventListener('change', sync); unwatch() }
})
onUnmounted(() => stop())
</script>

<style scoped>
.lg {
  position: relative; overflow: hidden; isolation: isolate; display: flex; flex-direction: column; align-items: center;
  min-height: min(100svh, 62rem); padding-top: calc(var(--nav-height) + clamp(1.5rem, 5vh, 3.5rem));
  color: var(--on-dark, #fff); background: var(--surface-2);
}
/* without the floor: shorter, the logo and words in the middle of it */
.lg.no-grid { min-height: min(86svh, 48rem); justify-content: center; padding-bottom: clamp(3rem, 8vh, 6rem); }
.lg-sr { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); }

.lg-mark { position: relative; width: 100%; display: grid; place-items: center; }
.lg-lines { position: absolute; left: 50%; top: 50%; width: max(100%, 60rem); translate: -50% -50%; overflow: visible; pointer-events: none; }
.lg-logo { position: relative; width: min(88vw, 63rem, 118svh); }
.lg-logo img { display: block; width: 100%; height: auto; animation: lg-power 1.5s linear backwards; }
.lg-word { font-size: clamp(3rem, 11vw, 9rem); line-height: 1; text-align: center; padding: 0.2em; background: var(--surface-2); }
/* the logo switches on: two flickers, then steady */
@keyframes lg-power {
  0%, 9% { filter: brightness(.25); } 10%, 16% { filter: brightness(1.1); } 17%, 30% { filter: brightness(.35); }
  31%, 36% { filter: brightness(1.15); } 37%, 45% { filter: brightness(.6); } 60% { filter: brightness(1.12); } 100% { filter: none; }
}

/* the star catches the light, then a spark runs out along its tail */
.lg-flare { position: absolute; width: 0; height: 0; pointer-events: none; container-type: normal; }
.lg-flare i, .lg-flare b { position: absolute; }
.lg-flare i {
  width: clamp(5rem, 17vw, 13rem); aspect-ratio: 1; translate: -50% -50%; opacity: 0; mix-blend-mode: screen;
  background:
    radial-gradient(closest-side, #fff 0 4%, rgb(255 244 214 / .55) 12%, transparent 46%),
    radial-gradient(50% 1.6% at center, #fff, transparent),
    radial-gradient(1.6% 50% at center, #fff, transparent);
  animation: lg-flare 8s 1.6s ease-in-out infinite;
}
@keyframes lg-flare { 0%, 100%, 14% { opacity: 0; scale: .3; rotate: -20deg; } 5% { opacity: 1; scale: 1; rotate: 8deg; } }
.lg-flare b {
  right: 0; top: -2px; height: 4px; width: clamp(2rem, 7vw, 5rem); border-radius: 4px; opacity: 0;
  background: linear-gradient(90deg, #fff, rgb(255 236 180 / .9) 20%, transparent);
  animation: lg-tail 8s 1.6s ease-in infinite;
}
@keyframes lg-tail {
  0%, 5% { opacity: 0; transform: none; } 6% { opacity: 1; } 11% { opacity: 1; }
  13%, 100% { opacity: 0; transform: translateX(calc(var(--tail) * min(88vw, 63rem, 118svh) * -.72)); }
}

.lg-copy { position: relative; z-index: 1; text-align: center; padding: clamp(1.25rem, 3.4vh, 2.5rem) 1.25rem 0; max-width: 44rem; }
.lg-sub { font-size: clamp(1.15rem, 1.7vw, 1.45rem); line-height: 1.45; text-wrap: balance; }
.lg-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 1rem 1.25rem; margin-top: clamp(1.25rem, 3vh, 2rem); }

.lg-floor { position: relative; flex: 1 0 clamp(15rem, 40svh, 26rem); width: 100%; margin-top: clamp(-5.5rem, -6vw, -1rem); }
.lg-floor svg, .lg-floor canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.lg-floor path { fill: none; vector-effect: non-scaling-stroke; }
.lg-grid { stroke: var(--grid-line, color-mix(in srgb, var(--stripe-1, #17858f) 55%, transparent)); stroke-width: 1.25; }

.lg-city { stroke: var(--city-line, var(--stripe-1, #17858f)); stroke-width: 1.25; }
.lg-horizon { fill: var(--stripe-1, #17858f); }
/* brightest in the middle, gone by the edges */
.lg-floor svg { -webkit-mask: linear-gradient(90deg, transparent, #000 32% 68%, transparent); mask: linear-gradient(90deg, transparent, #000 32% 68%, transparent); }
.lg-floor::before { /* light on the horizon */
  content: ''; position: absolute; inset: 0 0 auto; height: 55%;
  background: radial-gradient(60% 45% at 50% 46%, color-mix(in srgb, var(--stripe-1, #17858f) 26%, transparent), transparent);
}
.lg-floor::after { content: ''; position: absolute; inset: 55% 0 0; background: linear-gradient(transparent, var(--bg)); }
.lg-toggle { position: absolute; z-index: 2; right: 0.5rem; bottom: 0.25rem; color: inherit; }
.lg-toggle:focus-visible { outline: 3px solid currentColor; outline-offset: -3px; }
.is-paused :is(.lg-flare i, .lg-flare b) { animation-play-state: paused; }

@media (max-width: 700px) {
  .lg { padding-top: calc(var(--nav-height) + 2.5rem); min-height: min(100svh, 46rem); }
  .lg-logo { width: 94vw; }
  .lg-floor { margin-top: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .lg-logo img, .lg-flare i, .lg-flare b { animation: none; }
  .lg-toggle { display: none; }
}
</style>
