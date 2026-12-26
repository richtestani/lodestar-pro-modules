<template>
  <g class="st-lines">
    <g :stroke-width="lane * 1.05">
      <template v-for="(r, ri) in drawn" :key="ri">
        <path
          v-for="(d, k) in r.d" :key="k" :d="d" pathLength="1"
          class="st-lane" :class="[`st-${k + 1}`, { 'is-drawing': state === 'draw', 'is-waiting': state === 'wait' }]"
          :style="{ '--st-delay': `${(r.delay + k * 0.09).toFixed(2)}s` }"
        />
      </template>
    </g>
    <g v-if="glints && state !== 'wait'" class="st-glints" :stroke-width="lane * 0.2">
      <template v-for="(r, ri) in drawn" :key="ri">
        <path v-for="(d, k) in r.d" :key="k" :d="d" class="st-glint" :style="{ '--st-delay': `${(-7 + r.delay + k * 0.12).toFixed(2)}s` }" />
      </template>
    </g>
  </g>
</template>

<script setup>
import { computed } from 'vue'
import { lanes, LANES } from './lines.js'

const props = defineProps({
  routes: { type: Array, default: () => [] },     // [{ points, delay }]
  width:  { type: Number, required: true },       // of the whole band
  radius: { type: Number, required: true },
  state:  { type: String, default: 'done' },      // wait | draw | done
  glints: { type: Boolean, default: true },
})
const lane = computed(() => props.width / LANES)
const drawn = computed(() => props.routes.map(r => ({ d: lanes(r.points, props.width, props.radius), delay: r.delay || 0 })))
</script>
