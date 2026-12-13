<template>
  <div class="pod-share" role="group" :aria-label="`${heading}: ${title}`">
    <label v-if="audio" class="pod-share-time">
      <input v-model="atTime" type="checkbox" />
      <span>{{ startAtLabel }} <strong>{{ formatTime(now) }}</strong></span>
    </label>

    <div class="pod-share-url">
      <input :value="link" readonly :aria-label="linkLabel" @focus="$event.target.select()" />
      <button type="button" class="pod-share-copy" @click="copy">{{ copied ? copiedLabel : copyLabel }}</button>
    </div>

    <ul class="pod-share-nets">
      <li v-if="canNativeShare">
        <button type="button" class="pod-share-net pod-share-net--native" @click="nativeShare">{{ moreLabel }}</button>
      </li>
      <li v-for="n in nets" :key="n.id">
        <a :href="n.href" class="pod-share-net" :class="`pod-share-net--${n.id}`"
           :target="n.id === 'email' ? undefined : '_blank'" :rel="n.id === 'email' ? undefined : 'noopener noreferrer'">{{ n.label }}</a>
      </li>
    </ul>

    <span class="sr-only" role="status" aria-live="polite">{{ status }}</span>
  </div>
</template>

<script setup>
// ============================================================
// EpisodeShare — the share panel under one podcast episode: its link
// (with a copy button), an optional "Start at 12:34" box when that
// episode's player is open, the phone's own share sheet where there is
// one, and links for each network. Used by PodcastModule.vue.
// ============================================================
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { episodeUrl, formatTime, shareLinks } from './share.js'

const props = defineProps({
  pageUrl:  { type: String, required: true },     // the podcast page's absolute URL
  slug:     { type: String, required: true },
  param:    { type: String, default: 'episode' },
  title:    { type: String, default: '' },        // the episode title
  text:     { type: String, default: '' },        // post text — title + show name
  networks: { type: Array, default: undefined },
  audio:    { type: Object, default: null },      // this episode's <audio>, when it's the one playing

  heading:      { type: String, default: 'Share' },
  linkLabel:    { type: String, default: 'Episode link' },
  copyLabel:    { type: String, default: 'Copy link' },
  copiedLabel:  { type: String, default: 'Copied!' },
  moreLabel:    { type: String, default: 'More…' },
  startAtLabel: { type: String, default: 'Start at' },
})

const atTime = ref(false)
const now = ref(0)
const copied = ref(false)
const status = ref('')
const canNativeShare = ref(false)

// timestamp follows the player; the link only changes while the box is ticked
function sync() { if (props.audio) now.value = props.audio.currentTime || 0 }
let bound = null
watch(() => props.audio, (el) => {
  if (bound) for (const ev of ['timeupdate', 'seeked']) bound.removeEventListener(ev, sync)
  bound = el || null
  if (bound) { for (const ev of ['timeupdate', 'seeked']) bound.addEventListener(ev, sync); sync() }
  else atTime.value = false
}, { immediate: true })
onBeforeUnmount(() => { if (bound) for (const ev of ['timeupdate', 'seeked']) bound.removeEventListener(ev, sync) })

// Whole seconds, so the link doesn't rebuild 4× a second while playing
const seconds = computed(() => (atTime.value && props.audio ? Math.floor(now.value) : 0))
const link = computed(() => episodeUrl(props.pageUrl, props.slug, { param: props.param, seconds: seconds.value }))
const nets = computed(() => shareLinks(link.value, { title: props.title, text: props.text, networks: props.networks }))

onMounted(() => { canNativeShare.value = typeof navigator !== 'undefined' && typeof navigator.share === 'function' })

let timer = 0
async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
  } catch {
    // older browsers / plain http: the old way
    const ta = Object.assign(document.createElement('textarea'), { value: link.value })
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(ta); ta.select()
    try { document.execCommand('copy') } catch { /* nothing more to try — the link is selectable in the box */ }
    ta.remove()
  }
  copied.value = true
  status.value = seconds.value ? `${props.copiedLabel} ${props.startAtLabel} ${formatTime(seconds.value)}` : props.copiedLabel
  clearTimeout(timer)
  timer = setTimeout(() => { copied.value = false; status.value = '' }, 2000)
}
onBeforeUnmount(() => clearTimeout(timer))

async function nativeShare() {
  try { await navigator.share({ title: props.title, text: props.text, url: link.value }) }
  catch { /* closed the sheet */ }
}
</script>

<style scoped>
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

.pod-share { display: grid; gap: 0.75rem; margin-top: 0.75rem; padding: 1rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg); }
.section--surface .pod-feature .pod-share { background: var(--surface); }

.pod-share-time { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.9rem; cursor: pointer; width: max-content; }
.pod-share-time input { width: 1rem; height: 1rem; accent-color: var(--primary); margin: 0; }
.pod-share-time strong { font-variant-numeric: tabular-nums; }

.pod-share-url { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.pod-share-url input { flex-basis: 12rem; }
.pod-share-url input {
  flex: 1 1 auto; min-width: 0; min-height: 2.5rem; box-sizing: border-box; font: inherit; font-size: 0.85rem;
  color: var(--text-muted); background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.5rem 0.75rem;
}
.pod-share-url input:focus { outline: 2px solid var(--primary); outline-offset: 1px; color: var(--text); }
.pod-share-copy {
  flex: none; min-width: 7.5rem; font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer;
  color: var(--primary-contrast, #fff); background: var(--primary); border: 1px solid var(--primary); border-radius: 999px; padding: 0.45rem 1rem;
}

.pod-share-nets { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.pod-share-net {
  display: inline-block; font: inherit; font-size: 0.82rem; font-weight: 600; color: var(--text); text-decoration: none; cursor: pointer;
  background: transparent; border: 1px solid var(--border); border-radius: 999px; padding: 0.35rem 0.8rem;
}
.pod-share-net:hover { border-color: var(--primary); color: var(--primary); }
.pod-share-copy:focus-visible, .pod-share-net:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

@media (prefers-reduced-motion: no-preference) {
  .pod-share-net { transition: border-color 0.15s, color 0.15s; }
}
</style>
