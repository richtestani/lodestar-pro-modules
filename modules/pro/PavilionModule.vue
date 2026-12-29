<!--
  PavilionModule — a hero from the 1960s future: a white ribbed pavilion
  under a wide sky, palms either side, and a monorail that pulls in and
  stops on the center line. It arrives once, then nothing on the page moves.

  { module: 'pavilion', props: {
      title:    'Spend a day in tomorrow',
      subtitle: 'One line about the place.',
      primaryCta:   { label, to },   // or href for an outside link
      secondaryCta: { label, to },
      logo:   'logo.svg',            // in src/assets/images/: takes the title's place on screen
      night:  false,                 // stars out, lights on
      train:  true,                  // false leaves the beam empty
      palms:  true,
  }}

  Colors are tokens, all with defaults, so it works in any theme: --sky-top,
  --sky-low, --concrete, --concrete-shade, --glass, --leaf, --train,
  --train-stripe. The night ones end in -night.
-->
<template>
  <section class="pv" :class="{ 'is-night': night }">
    <div class="pv-copy">
      <h1 v-if="logo" class="pv-logo"><img :src="asset(logo)" :srcset="srcset(logo) || undefined" sizes="(max-width: 700px) 88vw, 640px" :alt="title" fetchpriority="high" /></h1>
      <h1 v-else class="pv-title h-display">{{ title }}</h1>
      <p v-if="subtitle" class="pv-sub">{{ subtitle }}</p>
      <div v-if="primaryCta || secondaryCta" class="pv-actions">
        <CutLink v-if="primaryCta" :link="primaryCta" />
        <CutLink v-if="secondaryCta" :link="secondaryCta" class="btn--ghost" />
      </div>
    </div>

    <div class="pv-scene"><svg :viewBox="`${-W / 2} 0 ${W} ${H}`" aria-hidden="true" focusable="false">
      <g v-if="night" class="pv-stars"><circle v-for="([x, y, r], i) in STARS" :key="i" :cx="x" :cy="y" :r="r" /></g>
      <circle class="pv-sun" cx="0" cy="232" r="196" />

      <!-- wings -->
      <rect class="pv-wing" x="-2600" y="438" width="5200" :height="GROUND - 438" />
      <path class="pv-glass" :d="WING_ARCHES" />
      <rect class="pv-slab" x="-2600" y="430" width="5200" height="11" />

      <!-- the pavilion -->
      <path v-for="(d, i) in BAYS" :key="'b' + i" class="pv-glass" :d="d" />
      <path v-for="(p, i) in PANELS" :key="'p' + i" class="pv-panel" :style="{ '--lit': `${Math.round(p.lit * 100)}%` }" :d="p.d" />
      <path class="pv-rib" :d="RIB_PATHS.join('')" />

      <!-- the crown: a ring of glass, a flat cap, one mast -->
      <path class="pv-glass" d="M-70 100H70L76 132Q0 142 -76 132Z" />
      <path class="pv-mullion" d="M-56 100L-61 135M-38 100L-41 136M-19 100L-20 137M0 100V137M19 100L20 137M38 100L41 136M56 100L61 135" />
      <path class="pv-cap" d="M-104 96C-70 82 -34 78 0 78S70 82 104 96C70 106 34 108 0 108S-70 106 -104 96Z" />
      <path class="pv-cap-under" d="M-104 96C-70 106 -34 108 0 108S70 106 104 96C70 100 34 101 0 101S-70 100 -104 96Z" />
      <path class="pv-mast" d="M-3.5 80L-0.8 8H0.8L3.5 80Z" />
      <circle class="pv-lamp" cx="0" cy="8" r="4" />

      <template v-if="palms">
        <g v-for="side in [1, -1]" :key="side" :transform="`scale(${side} 1)`" class="pv-palm"><template v-for="(p, i) in PALMS" :key="i"><path class="pv-trunk" :d="p.trunk" /><path :d="p.crown" /></template></g>
      </template>

      <rect class="pv-ground" x="-2600" :y="GROUND" width="5200" :height="H - GROUND" />

      <!-- monorail -->
      <path class="pv-pylon" :d="PYLONS.map((x) => pylon(x, H - 22)).join('')" />
      <rect class="pv-beam" x="-2600" :y="BEAM" width="5200" height="14" />
      <rect class="pv-beam-shade" x="-2600" :y="BEAM + 9" width="5200" height="5" />
      <g v-if="train" :transform="`translate(0 ${BEAM})`"><g class="pv-train"><MonoTrain /></g></g>
    </svg></div>
  </section>
</template>

<script setup>
import { asset, srcset } from '@/composables/useAssets.js'
import { W, H, GROUND, BEAM, PANELS, RIB_PATHS, BAYS, WING_ARCHES, PYLONS, STARS, pylon, palm } from './concourse/scene.js'
import MonoTrain from './concourse/MonoTrain.vue'
import CutLink from './cut/CutLink.vue'

defineProps({
  title: { type: String, default: '' }, subtitle: String, logo: String,
  primaryCta: Object, secondaryCta: Object,
  night: { type: Boolean, default: false },
  train: { type: Boolean, default: true },
  palms: { type: Boolean, default: true },
})

// the right-hand pair; the left is the same two, mirrored
const PALMS = [palm(566, 318, GROUND, 1.15), palm(636, 366, GROUND, 0.9)]
</script>

<style scoped>
.pv {
  --top: var(--sky-top, #58b9d1); --low: var(--sky-low, #e2f3f2); --lit-c: var(--concrete, #ffffff); --shade-c: var(--concrete-shade, #8fb0c2);
  --glass-c: var(--glass, #1d4a72); --leaf-c: var(--leaf, #1f6b63); --ink-c: var(--text, #12284a);
  position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center;
  min-height: min(100svh, 64rem); padding-top: calc(var(--nav-height) + clamp(2rem, 6vh, 4.25rem));
  color: var(--ink-c); background: linear-gradient(var(--top), var(--low) 82%);
}
.pv.is-night {
  --top: var(--sky-top-night, #0a1836); --low: var(--sky-low-night, #2b5a86); --lit-c: var(--concrete-night, #dbe9f5); --shade-c: var(--concrete-shade-night, #3d6390);
  --glass-c: var(--glass-night, #ffd98a); --leaf-c: #0c2440; --ink-c: var(--on-dark, #fff);
  --train-shade: #7f9dbb; --train-glass: #ffd98a;
}
.pv-copy { position: relative; z-index: 1; width: 100%; max-width: 78rem; padding-inline: 1.25rem; text-align: center; }
.pv-title { font-size: clamp(2.6rem, 5.9vw, 5.5rem); line-height: 1.02; text-wrap: balance; }
.pv-logo { margin: 0 auto; width: min(100%, 40rem); }
.pv-logo img { display: block; width: 100%; height: auto; }
.pv-sub { max-width: 34rem; margin: clamp(0.9rem, 2vh, 1.4rem) auto 0; font-size: clamp(1.15rem, 1.6vw, 1.4rem); line-height: 1.45; text-wrap: balance; }
.pv-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.85rem 1rem; margin-top: clamp(1.25rem, 3vh, 2rem); }

/* always as tall as its space, so the mast never gets cut off. The wings run
   on past the drawing's edge to fill a page of any width */
.pv-scene { position: relative; flex: 1 0 clamp(20rem, 52svh, 36rem); width: 100%; margin-top: clamp(0.5rem, 2vh, 1.5rem); }
.pv-scene svg { position: absolute; left: 50%; bottom: 0; height: 100%; aspect-ratio: 1440 / 600; max-width: none; translate: -50%; overflow: visible; }
.pv-sun { fill: color-mix(in srgb, #fff 42%, transparent); }
.is-night .pv-sun { fill: color-mix(in srgb, #fff 7%, transparent); }
.pv-stars { fill: #fff; opacity: 0.85; }
.pv-panel { fill: color-mix(in srgb, var(--lit-c) var(--lit), var(--shade-c)); }
.pv-rib, .pv-cap, .pv-slab { fill: var(--lit-c); }
.pv-rib { stroke: color-mix(in srgb, var(--shade-c) 70%, transparent); stroke-width: 1; }
.pv-cap-under { fill: var(--shade-c); }
.pv-mast { fill: var(--lit-c); }
.pv-lamp { fill: var(--train-stripe, #e0480f); }
.pv-mullion { fill: none; stroke: var(--lit-c); stroke-width: 2.5; }
.pv-glass { fill: var(--glass-c); }
.pv-wing { fill: color-mix(in srgb, var(--lit-c) 72%, var(--shade-c)); }
.pv-palm { fill: var(--leaf-c); }
.pv-trunk { fill: color-mix(in srgb, var(--leaf-c) 55%, var(--shade-c)); }
.pv-ground { fill: var(--bg); }
.is-night .pv-ground { fill: var(--surface-2, #12284a); }
.pv-pylon { fill: color-mix(in srgb, var(--lit-c) 62%, var(--shade-c)); }
.pv-beam { fill: color-mix(in srgb, var(--lit-c) 86%, var(--shade-c)); }
.pv-beam-shade { fill: color-mix(in srgb, var(--lit-c) 38%, var(--shade-c)); }

/* pulls in from the left and eases to a stop, once */
.pv-train { animation: pv-arrive 4.2s 0.3s cubic-bezier(0.12, 0.72, 0.2, 1) backwards; }
@keyframes pv-arrive { from { transform: translateX(-1200px); } }
@media (prefers-reduced-motion: reduce) { .pv-train { animation: none; } }
@media (max-width: 700px) {
  .pv { min-height: min(100svh, 50rem); }
  .pv-train :deep(.mt) { transform: scale(0.72); } /* so both noses fit */
}
</style>
