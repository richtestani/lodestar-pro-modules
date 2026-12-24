<template>
  <button type="button" class="cut-toggle" :aria-label="paused ? 'Play animation' : 'Pause animation'" @click="$emit('update:paused', !paused)">
    <svg v-if="paused" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4l13 8-13 9z" /></svg>
    <svg v-else viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 4h5l-.5 16H5zM14 4h5v16h-4.5z" /></svg>
  </button>
</template>

<script setup>
// Pause button for anything that keeps moving on its own.
defineProps({ paused: Boolean })
defineEmits(['update:paused'])
</script>
