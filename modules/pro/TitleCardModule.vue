<!--
  TitleCardModule — a hero staged like an animated title sequence. The
  title fills the width, its letters drop in one at a time, and one of
  them can be a moving cut-paper shape.

  { module: 'titleCard', props: {
      title:    'L[O]W\nLIGHT',   // \n breaks the line; [ ] marks the letter that becomes `mark`
      heading:  'Lowlight',       // what search engines and screen readers get (default: title without the marks)
      mark:     'eye',            // eye | sun | record
      beam:     true,             // a light sweeping round from the mark (default: on for eye)
      scene:    'peaks',          // peaks | waves | city | none — flat art, bottom right
      image:    'still.jpg',      // optional photo in place of the scene
      tone:     'main',           // main | accent | light | dark
      eyebrow, subtitle, note,
      primaryCta: { label, to },  // or href for an outside link
      secondaryCta,
  }}
-->
<template>
  <section class="tc cut-tone" :class="[`cut-tone--${tone}`, { 'is-paused': paused }]">
    <div v-if="photo" class="tc-photo"><img :src="photo" :alt="imageAlt" /></div>
    <svg v-else-if="SCENES[scene]" class="tc-scene" viewBox="0 0 900 560" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <path v-for="(s, i) in SCENES[scene]" :key="i" :d="s.d" :class="`tc-${s.c}`" />
    </svg>

    <div class="tc-inner">
      <p v-if="eyebrow" class="tc-eyebrow">{{ eyebrow }}</p>

      <div class="tc-fit">
        <h1 class="tc-title" :style="{ '--tc-em': em, '--tc-lines': lines.length }">
          <span class="tc-sr">{{ plain }}</span>
          <span v-for="(line, li) in lines" :key="li" class="tc-line" aria-hidden="true"><span
            :ref="(el) => (lineEls[li] = el)" class="tc-run"
          ><template v-for="ch in line" :key="ch.i"><span
            v-if="ch.mark" class="tc-mark"
          ><span v-if="hasBeam" class="tc-beam"></span><span class="tc-l tc-art" :style="{ '--i': ch.i }">
            <svg viewBox="0 0 100 95" focusable="false">
              <template v-if="mark === 'sun'">
                <g class="tc-spin"><path v-for="a in 9" :key="a" :transform="`rotate(${a * 40} 50 47)`" d="M43 14L51 -12 57 15z" class="tc-pop" /></g>
                <path d="M22 24L47 11 74 19 88 46 77 74 50 84 23 73 12 47z" class="tc-ink" />
              </template>
              <template v-else-if="mark === 'record'">
                <g class="tc-spin">
                  <path d="M8 22L38 1 78 5 99 38 93 74 62 95 22 90 1 58z" class="tc-ink" />
                  <path d="M50 10L79 22 76 25 50 15zM50 86L21 73 25 70 50 81z" class="tc-bg" />
                  <path d="M34 36L52 28 69 41 66 60 46 67 31 54z" class="tc-pop" />
                  <circle cx="50" cy="48" r="4.5" class="tc-bg" />
                </g>
              </template>
              <template v-else>
                <path d="M8 22L38 1 78 5 99 38 93 74 62 95 22 90 1 58z" class="tc-ink" />
                <g class="tc-blink"><path d="M16 48L50 24 85 47 50 72z" class="tc-lit" /><circle cx="51" cy="48" r="13" class="tc-pop" /></g>
              </template>
            </svg>
          </span></span><span v-else class="tc-l" :style="{ '--i': ch.i }">{{ ch.c }}</span></template></span></span>
        </h1>
      </div>

      <div class="tc-foot">
        <div class="tc-copy">
          <p v-if="subtitle" class="tc-sub">{{ subtitle }}</p>
          <p v-if="note" class="tc-note">{{ note }}</p>
        </div>
        <div class="tc-actions">
          <CutLink v-if="primaryCta" :link="primaryCta" class="cut-btn" />
          <CutLink v-if="secondaryCta" :link="secondaryCta" class="cut-btn cut-btn--plain" />
          <CutToggle v-if="moves" v-model:paused="paused" class="tc-toggle" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUpdate, onMounted, onUnmounted, ref, watch, nextTick } from 'vue'
import { asset } from '@/composables/useAssets.js'
import CutLink from './cut/CutLink.vue'
import CutToggle from './cut/CutToggle.vue'
import './cut/tones.css'

const props = defineProps({
  title: { type: String, default: '' },
  heading: String,
  mark: { type: String, default: 'eye' },
  beam: { type: Boolean, default: undefined },
  scene: { type: String, default: 'peaks' },
  image: String,
  imageAlt: { type: String, default: '' },
  tone: { type: String, default: 'main' },
  eyebrow: String, subtitle: String, note: String,
  primaryCta: Object, secondaryCta: Object,
})

// Flat art, drawn on a 900 x 560 board that sits in the bottom right corner.
// c: shape (the tone's second color) | ink | lit | pop
const SCENES = {
  peaks: [{ c: 'shape', d: 'M0 560L70 420 210 450 330 290 520 330 640 190 900 220V560z' }],
  waves: [
    { c: 'shape', d: 'M0 560L40 400 190 330 260 410 420 320 500 400 670 300 750 380 900 300V560z' },
    { c: 'ink', d: 'M60 560L150 470 290 440 350 500 510 430 590 490 760 420 900 470V560z' },
  ],
  city: [
    { c: 'shape', d: 'M120 560L128 380 214 372 216 250 322 262 326 330 410 322 414 160 520 172 524 290 610 284 616 210 716 200 722 340 806 334 812 130 900 122V560z' },
    { c: 'lit', d: 'M446 206l26-2 1 34-27 1zM446 262l26-2 1 34-27 1zM844 176l24-2 1 34-25 1zM250 300l26-2 1 30-27 1zM650 244l24-2 1 32-25 1z' },
  ],
}

const photo = computed(() => asset(props.image))
const plain = computed(() => props.heading || props.title.replace(/[[\]]/g, '').replace(/\n+/g, ' '))

// 'L[O]W\nLIGHT' → lines of { c, mark, i }; i counts across the whole
// title so the letters drop in one after another. Only the first [ ] is a mark.
const lines = computed(() => {
  let i = 0, used = false
  return props.title.split('\n').map((line) => {
    const out = []
    for (const m of line.matchAll(/\[(.)\]|(.)/gu)) {
      const mark = m[1] !== undefined && !used
      if (mark) used = true
      out.push({ c: (m[1] ?? m[2]).replace(' ', '\u00a0'), mark, i: i++ })
    }
    return out
  })
})
const hasMark = computed(() => lines.value.some(l => l.some(c => c.mark)))
const hasBeam = computed(() => hasMark.value && (props.beam ?? props.mark === 'eye'))
const moves = computed(() => hasMark.value) // blinking, spinning or sweeping until paused
const paused = ref(false)

// Fit the longest line to the width. `em` is that line's width in ems, so
// the CSS can size the type from the container alone: no resize listener,
// and the value saved in the prerendered HTML is right at any screen size.
const lineEls = ref([])
const em = ref(Math.max(1, ...lines.value.map(l => l.length * 0.86)))
onBeforeUpdate(() => { lineEls.value.length = lines.value.length })
function measure() {
  const widths = lineEls.value.filter(Boolean).map(el => el.offsetWidth / parseFloat(getComputedStyle(el).fontSize))
  const w = Math.max(0, ...widths)
  if (w > 0.5) em.value = Math.round(w * 1000) / 1000
}
let live = true
onMounted(() => {
  measure()
  // again once the display font has replaced the fallback
  document.fonts?.ready.then(() => live && measure())
  document.fonts?.addEventListener?.('loadingdone', measure)
})
onUnmounted(() => { live = false; document.fonts?.removeEventListener?.('loadingdone', measure) })
watch(lines, () => nextTick(measure))
</script>

<style scoped>
.tc { position: relative; overflow: hidden; isolation: isolate; }
.tc-inner {
  max-width: 1600px; margin-inline: auto; min-height: min(100svh, 62rem);
  padding: calc(var(--nav-height) + clamp(1rem, 3vw, 2.5rem)) max(5vw, 1.25rem) clamp(1.5rem, 3vw, 3rem);
  display: flex; flex-direction: column; justify-content: space-between; gap: 2rem;
}
.tc-eyebrow { position: relative; z-index: 2; font-weight: 700; font-size: 1.15rem; }

/* title */
.tc-fit { container-type: inline-size; margin-block: auto; }
.tc-title {
  position: relative; font-family: var(--font-display); font-weight: var(--display-weight, 700);
  letter-spacing: -0.035em; line-height: 0.95;
  font-size: min(calc(98cqi / var(--tc-em)), calc(max(100svh - 21rem, 44svh) / var(--tc-lines)));
}
.tc-line { display: block; white-space: nowrap; }
.tc-run { display: inline-block; }
.tc-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; font-size: 1rem; }

.tc-l { display: inline-block; animation: tc-drop 0.9s cubic-bezier(0.2, 1.3, 0.4, 1) backwards; animation-delay: calc(0.1s + var(--i) * 0.08s); }
.tc-l:nth-child(even) { --r: 11deg; }
@keyframes tc-drop { from { transform: translateY(-140svh) rotate(var(--r, -14deg)); } }

/* the letter that's a shape */
.tc-mark { position: relative; display: inline-block; width: 0.8em; height: 0.76em; margin-inline: 0.05em; }
.tc-art { position: absolute; inset: 0; }
.tc-art svg { display: block; width: 100%; height: 100%; overflow: visible; }
.tc-beam {
  position: absolute; z-index: -1; left: 50%; top: 50%; width: 170vmax; height: 58vmax; margin-top: -29vmax;
  background: var(--c-beam); clip-path: polygon(0 49.6%, 100% 0, 100% 100%, 0 50.4%);
  transform-origin: 0 50%; rotate: 8deg;
  animation: tc-turn 16s linear 1.4s infinite, tc-on 0.5s steps(3) 1.1s backwards;
}
@keyframes tc-turn { from { rotate: 8deg; } to { rotate: 368deg; } }
@keyframes tc-on { from { opacity: 0; } }
.tc-spin { transform-origin: 50px 47px; animation: tc-spin 12s steps(48) infinite; }
@keyframes tc-spin { to { transform: rotate(360deg); } }
.tc-blink { transform-origin: 50px 48px; animation: tc-blink 5s steps(1) infinite; }
@keyframes tc-blink { 0%, 92% { transform: none; } 93%, 97% { transform: scaleY(0.08); } }
.is-paused .tc-beam, .is-paused .tc-spin, .is-paused .tc-blink { animation-play-state: paused; }

.tc-ink { fill: var(--c-ink); }
.tc-bg { fill: var(--c-bg); }
.tc-lit { fill: var(--c-light); }
.tc-pop { fill: var(--c-pop); }
.tc-shape { fill: var(--c-shape); }

/* art */
.tc-scene { position: absolute; z-index: -1; right: 0; bottom: 0; width: 64%; height: 62%; animation: tc-rise 0.9s cubic-bezier(0.2, 0.9, 0.3, 1) backwards; }
.tc-photo { position: absolute; z-index: -1; right: 0; bottom: 0; width: 56%; height: 82%; clip-path: polygon(16% 9%, 100% 0, 100% 100%, 0 100%); animation: tc-rise 0.9s cubic-bezier(0.2, 0.9, 0.3, 1) backwards; }
.tc-photo img { width: 100%; height: 100%; object-fit: cover; }
@keyframes tc-rise { from { transform: translateY(100%); } }

/* foot */
.tc-foot { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1.5rem 3rem; }
.tc-sub { font-size: clamp(1.2rem, 1.9vw, 1.7rem); line-height: 1.3; font-weight: 700; max-width: 25ch; text-wrap: balance; }
.tc-note { margin-top: 0.6rem; font-weight: 500; }
.tc-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1rem; }

@media (max-width: 700px) {
  .tc-inner { min-height: min(92svh, 46rem); }
  .tc-scene { width: 100%; height: 45%; }
  .tc-photo { width: 100%; height: 52%; clip-path: polygon(0 12%, 100% 0, 100% 100%, 0 100%); }
}
@media (prefers-reduced-motion: reduce) {
  .tc-l, .tc-beam, .tc-spin, .tc-blink, .tc-scene, .tc-photo { animation: none; }
  .tc-toggle { display: none; }
}
</style>
