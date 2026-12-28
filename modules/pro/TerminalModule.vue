<!--
  TerminalModule — an early-80s green screen that types out a few commands
  when it scrolls into view, with a blinking block cursor. Copy the
  commands with one button.

  { module: 'terminal', props: {
      eyebrow: 'Start', title: 'Running in three commands', text: '…', cta: { label, to },
      screen: 'New site',            // the name in the status line
      prompt: '$',
      lines: [
        { in: 'npm install' },
        { in: 'npm run dev', out: ['VITE ready', 'Local: http://localhost:5173/'] },
      ],
      speed: 34,                     // characters a second
      copy: true,
  }}

  Everything is centered: title and text, the screen, then the link.
  Colors: --crt-bg, --crt-ink, --crt-dim.
-->
<template>
  <section class="section tm">
    <div class="container">
      <div v-if="title || text" class="tm-copy">
        <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
        <RichText v-if="title" as="h2" class="h-title" :text="title" />
        <RichText v-if="text" as="p" class="tm-text" :text="text" />
      </div>

      <div ref="root" class="tm-crt">
        <div class="tm-screen">
          <p v-for="(l, i) in rows" :key="i" class="tm-line" :class="{ 'is-out': !l.typed }"><span v-if="l.typed" class="tm-prompt" :class="{ 'is-ahead': l.start > at }">{{ prompt + ' ' }}</span><span>{{ l.text.slice(0, shown(l)) }}</span><i v-if="i === cursorRow" class="tm-cursor" :class="{ 'is-typing': typing }" /><span class="is-ahead">{{ l.text.slice(shown(l)) }}</span></p>
        </div>
        <div class="tm-status">
          <span>{{ screen }}</span>
          <button v-if="copy" type="button" class="tm-copybtn" @click="copyAll"><span aria-live="polite">{{ copyLabel }}</span></button>
        </div>
      </div>
      <p v-if="cta" class="tm-cta"><CutLink :link="cta" /></p>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RichText from '@/components/prose/RichText.vue'
import CutLink from './cut/CutLink.vue'

const props = defineProps({
  eyebrow: String, title: String, text: String, cta: Object,
  screen: { type: String, default: 'Terminal' },
  prompt: { type: String, default: '$' },
  lines: { type: Array, default: () => [] },
  speed: { type: Number, default: 34 },
  copy: { type: Boolean, default: true },
})

// Everything on the screen as one run of characters. Commands are typed a
// character at a time; output lands a line at a time, after a beat.
const BEAT = 10
const rows = computed(() => {
  const out = []
  let n = 0
  for (const l of props.lines) {
    if (l.in) { out.push({ text: l.in, typed: true, start: n, end: n + l.in.length }); n += l.in.length + BEAT }
    for (const o of [l.out ?? []].flat()) { out.push({ text: o, typed: false, start: n, end: n + 3 }); n += 3 }
    if (l.out) n += BEAT
  }
  out.push({ text: '', typed: true, start: n, end: n }) // the prompt it leaves waiting
  return out
})
const total = computed(() => rows.value.at(-1).end)

// Finished unless it's about to type, so the saved HTML has it all. Text
// still to come is invisible but keeps its place, so nothing moves.
const at = ref(Infinity)
const typing = computed(() => at.value < total.value)
const shown = (l) => (l.start > at.value ? 0 : l.typed ? Math.max(0, Math.floor(at.value - l.start)) : l.text.length)
const cursorRow = computed(() => {
  const i = rows.value.findLastIndex(l => l.start <= at.value && l.typed)
  return Math.max(0, i)
})

const root = ref(null)
let io, frame
onMounted(() => {
  if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  at.value = 0
  io = new IntersectionObserver((e) => {
    if (!e.some(x => x.isIntersecting)) return
    io.disconnect(); io = null
    const t0 = performance.now() + 500
    const tick = (t) => {
      at.value = Math.max(0, ((t - t0) / 1000) * props.speed)
      if (at.value < total.value) frame = requestAnimationFrame(tick)
      else at.value = Infinity
    }
    frame = requestAnimationFrame(tick)
  }, { threshold: 0.35 })
  io.observe(root.value)
})

const copyLabel = ref('Copy commands')
let reset
async function copyAll() {
  const text = props.lines.filter(l => l.in).map(l => l.in).join('\n')
  try { await navigator.clipboard.writeText(text); copyLabel.value = 'Copied' }
  catch { copyLabel.value = 'Couldn’t copy' }
  clearTimeout(reset); reset = setTimeout(() => { copyLabel.value = 'Copy commands' }, 2200)
}
onUnmounted(() => { io?.disconnect(); cancelAnimationFrame(frame); clearTimeout(reset) })
</script>

<style scoped>
.tm-copy { max-width: 46rem; margin: 0 auto clamp(2rem, 4vw, 3rem); text-align: center; }
.tm-text { max-width: 52ch; margin: 1.1rem auto 0; color: var(--text-muted); font-size: 1.1rem; }
.tm-cta { margin-top: clamp(1.75rem, 3vw, 2.5rem); text-align: center; }

.tm-crt {
  --ink: var(--crt-ink, #8df06f); --dim: var(--crt-dim, #5aa84a);
  position: relative; overflow: hidden; max-width: 50rem; margin-inline: auto; color: var(--ink); background: var(--crt-bg, #020a04);
  border: 2px solid color-mix(in srgb, var(--ink) 45%, transparent); border-radius: 22px;
  font-family: var(--font-code, 'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace);
  box-shadow: inset 0 0 5rem color-mix(in srgb, var(--ink) 11%, transparent);
}
.tm-crt::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(rgb(0 0 0 / .26) 0 1px, transparent 1px 3px); }
.tm-screen { padding: clamp(1.25rem, 3vw, 2.25rem); padding-bottom: 1.5rem; font-size: clamp(0.88rem, 1.15vw, 1.02rem); line-height: 1.75; text-shadow: 0 0 0.6em color-mix(in srgb, var(--ink) 45%, transparent); }
.tm-line { white-space: pre-wrap; overflow-wrap: anywhere; min-height: 1.75em; }
.tm-line.is-out { color: var(--dim); }
.tm-line + .tm-line:not(.is-out) { margin-top: 0.55em; }
.is-ahead { visibility: hidden; }
.tm-cursor { display: inline-block; width: 0.62em; height: 1.2em; margin-right: -0.62em; vertical-align: -0.24em; background: var(--ink); animation: tm-blink 1.06s steps(1) infinite; }
.tm-cursor.is-typing { animation: none; }
@keyframes tm-blink { 50% { opacity: 0; } }

/* the status line these screens kept along the bottom */
.tm-status { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-inline: clamp(1.25rem, 3vw, 2.25rem); border-top: 1px solid var(--dim); font-size: 0.88rem; min-height: 3rem; }
.tm-copybtn { position: relative; z-index: 1; font: inherit; color: inherit; background: none; border: 0; padding: 0.7rem 0; cursor: pointer; }
.tm-copybtn:hover span { background: var(--ink); color: var(--crt-bg, #020a04); box-shadow: 0 0 0 0.25em var(--ink); }
.tm-copybtn:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) { .tm-cursor { animation: none; } }
</style>
