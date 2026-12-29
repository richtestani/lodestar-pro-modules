<!--
  The monorail, centered on x = 0 and sitting on y = 0 (the top of its beam).
  Nose cones both ends, one band of glass, one stripe. For use inside an <svg>.
-->
<template>
  <g class="mt">
    <path class="mt-skirt" d="M-318 -4H318L306 13H-306Z" />
    <path class="mt-body" :d="BODY" />
    <path class="mt-under" d="M-350 -14C-342 -5 -326 0 -306 0H306C326 0 342 -5 350 -14Z" />
    <path class="mt-stripe" d="M-353 -21H353L350 -13H-350Z" />
    <path class="mt-glass" :d="WINDOWS" />
    <path class="mt-glass" d="M-334 -31C-326 -43 -311 -51 -292 -53V-31ZM334 -31C326 -43 311 -51 292 -53V-31Z" />
    <path class="mt-seam" d="M-141 -61V0M0 -62V0M141 -61V0" />
  </g>
</template>

<script setup>
const BODY = 'M-355 -17C-350 -40 -322 -62 -272 -62H272C322 -62 350 -40 355 -17C352 -6 330 0 306 0H-306C-330 0 -352 -6 -355 -17Z'
// four cars, five windows each, a gap either side of every join
const WINDOWS = [-211, -70.5, 70.5, 211].map((c) =>
  [-2, -1, 0, 1, 2].map((i) => {
    const x = c + i * 25 - 10
    return `M${x + 4} -53h12a4 4 0 0 1 4 4v14a4 4 0 0 1 -4 4h-12a4 4 0 0 1 -4 -4v-14a4 4 0 0 1 4 -4Z`
  }).join('')).join('')
</script>

<style scoped>
.mt-body   { fill: var(--train, #fff); }
.mt-under, .mt-skirt { fill: var(--train-shade, #b9cdd6); }
.mt-stripe { fill: var(--train-stripe, #e0480f); }
.mt-glass  { fill: var(--train-glass, #16325c); }
.mt-seam   { fill: none; stroke: var(--train-shade, #b9cdd6); stroke-width: 2; }
</style>
