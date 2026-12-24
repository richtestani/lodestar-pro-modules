<template>
  <a v-if="link.href" :href="link.href" class="btn"><slot>{{ link.label }}</slot></a>
  <RouterLink v-else :to="link.to" class="btn"><slot>{{ link.label }}</slot></RouterLink>
</template>

<script setup>
// A module CTA: { label, to } for a page on this site, or { label, href }
// for somewhere else (a ticket shop, a trailer).
defineProps({ link: { type: Object, required: true } })
</script>
