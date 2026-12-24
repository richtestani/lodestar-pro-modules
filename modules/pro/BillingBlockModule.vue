<!--
  BillingBlockModule — the credits at the foot of a poster: one very big
  line (a date, a name) over who did what.

  { module: 'billingBlock', props: {
      title:   'March 12',
      text:    'Only in theaters.',
      variant: 'grid',             // grid | poster (centered, tightly packed)
      tone:    'dark',             // main | accent | light | dark
      credits: [
        { role: 'Written and directed by', name: 'Ines Marlowe' },
        { role: 'Starring', name: ['Tobias Rook', 'Wren Adeyemi'] },
      ],
      cta:  { label: 'Get tickets', to: '/tickets' },  // or href
      note: 'Small print.',
  }}
-->
<template>
  <section class="bb cut-tone" :class="[`cut-tone--${tone}`, `bb--${variant}`]">
    <div class="container">
      <div class="bb-top">
        <h2 v-if="title" class="bb-title">{{ title }}</h2>
        <CutLink v-if="cta" :link="cta" class="cut-btn" />
      </div>
      <p v-if="text" class="bb-text">{{ text }}</p>
      <dl v-if="credits.length" class="bb-credits">
        <div v-for="(c, i) in credits" :key="i" class="bb-credit">
          <dt>{{ c.role }}</dt>
          <dd v-for="(n, ni) in [].concat(c.name)" :key="ni">{{ n }}</dd>
        </div>
      </dl>
      <p v-if="note" class="bb-note">{{ note }}</p>
    </div>
  </section>
</template>

<script setup>
import CutLink from './cut/CutLink.vue'
import './cut/tones.css'

defineProps({
  title: String, text: String, note: String, cta: Object,
  credits: { type: Array, default: () => [] },
  variant: { type: String, default: 'grid' },
  tone: { type: String, default: 'dark' },
})
</script>

<style scoped>
.bb { padding-block: var(--section-pad); }
.cut-tone--dark { --bb-text: var(--c-light); }
.bb-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.5rem 3rem; }
.bb-title { font-size: clamp(2.6rem, 11vw, 10.5rem); line-height: 0.95; letter-spacing: -0.03em; overflow-wrap: break-word; min-width: 0; }
.bb-text { margin-top: 1.25rem; font-size: clamp(1.2rem, 1.9vw, 1.6rem); line-height: 1.35; font-weight: 600; max-width: 34ch; color: var(--bb-text, inherit); }
.bb-credits { margin-top: clamp(2rem, 4vw, 3.5rem); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 1.5rem 2rem; }
.bb-credit dt { font-size: 1rem; }
.bb-credit dd { margin: 0; font-weight: 700; font-size: 1.4rem; line-height: 1.25; color: var(--bb-text, inherit); }
.bb-note { margin-top: 2.5rem; font-size: 0.95rem; color: var(--bb-text, inherit); }

/* poster: names packed on shared lines, centered */
.bb--poster { text-align: center; }
.bb--poster .bb-top { flex-direction: column; }
.bb--poster .bb-text { margin-inline: auto; }
.bb--poster .bb-credits { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 0.35rem 1.1rem; max-width: 56rem; margin-inline: auto; }
.bb--poster .bb-credit { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 0 0.45rem; }
.bb--poster .bb-credit dt { font-size: 0.95rem; }
.bb--poster .bb-credit dd { font-size: clamp(1.2rem, 2.2vw, 1.65rem); text-transform: uppercase; }
</style>
