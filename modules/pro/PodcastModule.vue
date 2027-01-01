<template>
  <section class="section pod" :class="[`pod--${layoutName}`, { 'section--surface': surface }]">
    <div class="container pod-wrap">
      <div v-if="eyebrow || title || intro" class="section-head is-center">
        <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
        <h2 v-if="title" class="h-title">{{ title }}</h2>
        <p v-if="intro">{{ intro }}</p>
      </div>

      <p v-if="devNotice" class="pod-dev" role="status">{{ devNotice }}</p>

      <!-- The show: artwork, name, host, about, where to subscribe -->
      <header v-if="showHeader" class="pod-show">
        <img v-if="showArt" class="pod-show-art" :src="showArt.src" :srcset="showArt.srcset || undefined"
             sizes="(max-width: 640px) 160px, 220px" :alt="`${show.title} podcast artwork`" decoding="async" />
        <div class="pod-show-body">
          <p class="pod-kicker">{{ kicker }}</p>
          <h3 class="pod-show-title">{{ show.title }}</h3>
          <p v-if="show.author" class="pod-show-author">{{ byLabel }} {{ show.author }}</p>
          <p v-if="show.description" class="pod-show-desc">{{ show.description }}</p>
          <ul v-if="subscribeLinks.length" class="pod-subs" :aria-label="subscribeLabel">
            <li v-for="s in subscribeLinks" :key="s.url">
              <a :href="s.url" class="pod-sub" target="_blank" rel="noopener" :type="s.rss ? 'application/rss+xml' : undefined">{{ s.label }}</a>
            </li>
          </ul>
        </div>
      </header>

      <!-- Latest episode, featured -->
      <article v-if="featured" :id="anchorId(featured)" class="pod-feature" :class="{ 'is-shared': featured === sharedEp, 'no-art': !artFor(featured) }">
        <img v-if="artFor(featured)" class="pod-feature-art" :src="artFor(featured).src" :srcset="artFor(featured).srcset || undefined"
             sizes="(max-width: 720px) 100vw, 320px" alt="" loading="lazy" decoding="async" />
        <div class="pod-feature-body">
          <p class="pod-kicker">{{ featured === sharedEp ? sharedLabel : latestLabel }}</p>
          <p class="pod-meta">
            <span v-if="featured.typeLabel" class="pod-badge">{{ featured.typeLabel }}</span>
            <span class="pod-meta-text">{{ featured.meta.join(' · ') }}</span>
          </p>
          <h3 class="pod-feature-title">{{ featured.title }}</h3>
          <p v-if="featured.summary" class="pod-feature-sum">{{ featured.summary }}</p>
          <div class="pod-feature-play">
            <button type="button" class="btn pod-play-btn" :aria-pressed="isPlaying(featured)" @click="toggle(featured)">
              <span class="pod-icon" aria-hidden="true">{{ isPlaying(featured) ? '❚❚' : '▶' }}</span>
              {{ isPlaying(featured) ? pauseLabel : playText(featured) }}<span class="sr-only">: {{ featured.title }}</span>
            </button>
            <button v-if="canShare" type="button" class="pod-share-btn" :aria-expanded="sharing === featured.key" @click="toggleShare(featured)">
              <svg class="pod-share-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
              <span class="pod-share-text">{{ shareLabel }}</span><span class="sr-only">: {{ featured.title }}</span>
            </button>
            <a v-if="download" :href="featured.audioUrl" class="pod-link" target="_blank" rel="noopener" download>{{ downloadLabel }}</a>
          </div>
          <audio v-if="active === featured.key" :ref="setAudio" class="pod-audio" controls preload="auto" data-lodestar-player
                 :src="featured.audioUrl" :aria-label="featured.title" @play="onPlay" @pause="playing = false" @ended="playing = false" @loadedmetadata="applyCue" />
          <EpisodeShare v-if="sharing === featured.key && pageUrl" v-bind="shareProps(featured)" />
          <details v-if="notes && featured.notes" class="pod-notes">
            <summary>{{ notesLabel }}</summary>
            <div class="pod-notes-body" v-html="featured.notes" />
          </details>
        </div>
      </article>

      <!-- Search + season filter (list layout) -->
      <div v-if="showTools" class="pod-tools">
        <label class="pod-search">
          <span class="sr-only">{{ searchLabel }}</span>
          <input v-model.trim="query" type="search" :placeholder="searchLabel" autocomplete="off" />
        </label>
        <label v-if="seasons.length > 1 && season == null" class="pod-season">
          <span class="sr-only">{{ seasonLabel }}</span>
          <select v-model="seasonPick">
            <option :value="null">{{ allSeasonsLabel }}</option>
            <option v-for="s in seasons" :key="s" :value="s">{{ seasonLabel }} {{ s }}</option>
          </select>
        </label>
      </div>

      <h3 v-if="featured && listed.length && moreHeading" class="pod-subhead">{{ moreHeading }}</h3>

      <ol v-if="listed.length" :id="pager.id" class="pod-list">
        <li v-for="ep in listed" :id="anchorId(ep)" :key="ep.key" data-pager-item class="pod-ep" :class="{ 'has-art': thumbs, 'is-active': active === ep.key }">
          <img v-if="thumbs && artFor(ep)" class="pod-ep-art" :src="artFor(ep).src" :srcset="artFor(ep).srcset || undefined"
               sizes="72px" alt="" loading="lazy" decoding="async" />
          <div class="pod-ep-body">
            <p class="pod-meta">
              <span v-if="ep.typeLabel" class="pod-badge">{{ ep.typeLabel }}</span>
              <span class="pod-meta-text">{{ ep.meta.join(' · ') }}</span>
            </p>
            <h3 class="pod-ep-title">{{ ep.title }}</h3>
            <p v-if="ep.summary && !isCompact" class="pod-ep-sum">{{ ep.summary }}</p>
          </div>
          <div class="pod-ep-actions">
            <button type="button" class="pod-play" :aria-pressed="isPlaying(ep)" @click="toggle(ep)">
              <span class="pod-icon" aria-hidden="true">{{ isPlaying(ep) ? '❚❚' : '▶' }}</span>
              <span class="pod-play-text">{{ isPlaying(ep) ? pauseLabel : playText(ep) }}</span><span class="sr-only">: {{ ep.title }}</span>
            </button>
            <button v-if="canShare" type="button" class="pod-share-btn" :aria-expanded="sharing === ep.key" @click="toggleShare(ep)">
              <svg class="pod-share-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
              <span class="pod-share-text">{{ shareLabel }}</span><span class="sr-only">: {{ ep.title }}</span>
            </button>
          </div>
          <audio v-if="active === ep.key" :ref="setAudio" class="pod-audio" controls preload="auto" data-lodestar-player
                 :src="ep.audioUrl" :aria-label="ep.title" @play="onPlay" @pause="playing = false" @ended="playing = false" @loadedmetadata="applyCue" />
          <EpisodeShare v-if="sharing === ep.key && pageUrl" class="pod-ep-share" v-bind="shareProps(ep)" />
          <div v-if="(notes && ep.notes && !isCompact) || download" class="pod-ep-foot">
            <details v-if="notes && ep.notes && !isCompact" class="pod-notes">
              <summary>{{ notesLabel }}</summary>
              <div class="pod-notes-body" v-html="ep.notes" />
            </details>
            <a v-if="download" :href="ep.audioUrl" class="pod-link" target="_blank" rel="noopener" download>{{ downloadLabel }}</a>
          </div>
        </li>
      </ol>

      <p v-else-if="!featured" class="pod-empty">{{ query || seasonPick != null ? noMatchText : emptyText }}</p>

      <Pagination v-if="paged" :pager="pager" :more-label="moreLabel" :status-format="statusFormat" />
      <div v-if="moreLink" class="pod-more">
        <RouterLink :to="moreLink.to" class="btn btn--ghost">{{ moreLink.label }}</RouterLink>
      </div>
    </div>
  </section>
</template>

<script setup>
// ============================================================
// podcast — a podcast's show page and episode list from its RSS feed:
// show artwork, host and subscribe links, a featured latest episode,
// episode rows with play buttons, show notes, search and a season
// filter, and schema.org PodcastSeries / PodcastEpisode data.
//
// Episodes come from a snapshot of the feed saved at build time by
// podcast/sync.mjs (src/content/podcasts/<feed>.json), so the episode
// list is real HTML in the prerendered page — see the README for why
// it isn't fetched in the browser. `live: true` also checks the feed
// from the browser after load, for hosts that allow it.
//
// Or skip the feed: `episodes: [...]` lists them by hand, with audio
// files in src/assets/media/.
//
// Players: nothing downloads until Play is pressed; one player plays at
// a time across the whole site (shared with the base media players).
//
// Sharing: each episode has a Share button with its own link —
// this page + ?episode=<slug>, optionally &t=<seconds> to start at a
// moment. Opening that link features the episode at the top of the
// module, cued to that time.
// ============================================================
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { asset, media, srcset } from '@/composables/useAssets.js'
import { usePagination } from '@/composables/usePagination.js'
import Pagination from '@/components/ui/Pagination.vue'
import { useSinglePlayback } from '@/components/media/singlePlayback.js'
import { feedKey, parsePodcastFeed, sanitizeHtml, plainText, clip, parseDuration, formatDuration, isoDuration } from './podcast/feed.js'
import { assignSlugs, episodeUrl, findEpisode, formatTime, parseTime } from './podcast/share.js'
import EpisodeShare from './podcast/EpisodeShare.vue'

// imported episode lists carry extra keys (importedFrom, feedPath, …) —
// keep them off the <section> as stray HTML attributes
defineOptions({ inheritAttrs: false })

const props = defineProps({
  eyebrow: String,
  title:   { type: String, default: '' },
  intro:   String,

  feed:     { type: String, default: '' },          // the podcast's RSS URL
  episodes: { type: Array, default: () => [] },     // by hand, instead of (or on top of) a feed
  audioBase: { type: String, default: '' },
  publish:   { type: Object, default: null },       // { path: '/feed/podcast', … } — this site publishes the feed (podcast/publish.mjs)         // hand-listed audio elsewhere: 'https://bucket.s3.amazonaws.com/podcast/'
  show:     { type: Object, default: () => ({}) },  // override title / author / description / image / link

  layout:   { type: String, default: 'list' },      // 'list' | 'latest' | 'compact'
  limit:    { type: Number, default: undefined },   // how many: compact 3, latest 3 under the feature, list all; 0 = all
  pageSize: { type: Number, default: 10 },          // when showing all: episodes per page / per batch
  pagination: { type: String, default: 'more' },    // 'more' (Load more) | 'pages' (1 2 3 …, ?page= in the URL) | 'endless'
  pageParam:  { type: String, default: 'page' },    // URL key for 'pages'
  season:   { type: [Number, String], default: null }, // only this season
  order:    { type: String, default: '' },          // 'newest' | 'oldest' — default from the feed (serial shows run oldest first)

  showInfo:  { type: Boolean, default: undefined }, // the show header — on for list + latest
  subscribe: { type: Array, default: () => [] },    // [{ label?, url }] — Apple, Spotify, …
  rssLink:   { type: Boolean, default: true },      // add the feed itself to the subscribe links
  search:    { type: Boolean, default: undefined }, // list: on once there are more episodes than one page
  thumbs:    { type: Boolean, default: false },     // artwork on each row (episode art, else the show's)
  notes:     { type: Boolean, default: true },      // expandable show notes
  download:  { type: Boolean, default: false },     // a download link per episode
  moreLink:  { type: Object, default: null },       // { label, to } — e.g. compact strip → /podcast
  surface:   { type: Boolean, default: false },
  maxEpisodes: { type: Number, default: 100 },      // read by sync.mjs: how many to keep in the snapshot

  live:  { type: Boolean, default: false },         // also fetch the feed in the browser after load
  proxy: { type: String, default: '' },             // for live: 'https://your-proxy/?url={url}'

  share:         { type: Boolean, default: undefined }, // a Share button per episode — on for list + latest
  shareNetworks: { type: Array, default: undefined },   // ['facebook','x','bluesky','threads','reddit','linkedin','email'] — any subset, in order
  shareParam:    { type: String, default: 'episode' },  // URL key for a shared episode: /podcast?episode=<slug>&t=<seconds>

  schema: { type: Boolean, default: undefined },    // JSON-LD — on for list + latest
  locale: { type: String, default: 'en-US' },

  kicker:          { type: String, default: 'Podcast' },
  byLabel:         { type: String, default: 'Hosted by' },
  subscribeLabel:  { type: String, default: 'Listen on' },
  latestLabel:     { type: String, default: 'Latest episode' },
  moreHeading:     { type: String, default: 'More episodes' },
  playLabel:       { type: String, default: 'Play' },
  pauseLabel:      { type: String, default: 'Pause' },
  notesLabel:      { type: String, default: 'Show notes' },
  downloadLabel:   { type: String, default: 'Download' },
  moreLabel:       { type: String, default: 'More episodes' },
  searchLabel:     { type: String, default: 'Search episodes' },
  seasonLabel:     { type: String, default: 'Season' },
  allSeasonsLabel: { type: String, default: 'All seasons' },
  emptyText:       { type: String, default: 'New episodes are on the way — check back soon.' },
  noMatchText:     { type: String, default: 'No episodes match that.' },
  statusFormat:    { type: String, default: 'Showing {start}–{end} of {total} episodes' },
  typeLabels:      { type: Object, default: () => ({}) }, // { trailer: 'Trailer', bonus: 'Bonus' }
  shareLabel:      { type: String, default: 'Share' },
  sharedLabel:     { type: String, default: 'Shared episode' }, // kicker on an episode opened from a shared link
  playFromLabel:   { type: String, default: 'Play from' },      // 'Play from 12:34' on a link with &t=
  copyLabel:       { type: String, default: 'Copy link' },
  copiedLabel:     { type: String, default: 'Copied!' },
  shareMoreLabel:  { type: String, default: 'More…' },          // the phone's own share sheet
  startAtLabel:    { type: String, default: 'Start at' },
})

// ── data: the snapshot, plus anything fetched live ──────────
const snapshots = import.meta.glob('/src/content/podcasts/*.json', { eager: true, import: 'default' })
const snapshot = computed(() => (props.feed ? snapshots[`/src/content/podcasts/${feedKey(props.feed)}.json`] : null) || null)
const fresh = ref(null) // { show, episodes } from live

const devNotice = computed(() => {
  if (!import.meta.env.DEV) return ''
  if (props.feed && !snapshot.value && !fresh.value) return `[podcast] No snapshot of ${props.feed} yet. Run: node src/modules/pro/podcast/sync.mjs — then restart npm run dev.`
  if (!props.feed && !props.episodes.length) return '[podcast] Set feed: \'<rss url>\' (or list episodes by hand) — see the lodestar-pro-modules README.'
  return ''
})

const source = computed(() => fresh.value || snapshot.value || { show: {}, episodes: [] })

const show = computed(() => {
  const s = { ...source.value.show }
  for (const [k, v] of Object.entries(props.show || {})) if (v) s[k] = v
  return s
})

const isCompact = computed(() => props.layout === 'compact')
const layoutName = computed(() => (['list', 'latest', 'compact'].includes(props.layout) ? props.layout : 'list'))
const showHeader = computed(() => (props.showInfo ?? !isCompact.value) && !!show.value.title)
const wantsSchema = computed(() => props.schema ?? !isCompact.value)

// Local artwork (synced, or a filename the author set) gets a srcset;
// remote artwork is used as is.
function art(ref) {
  if (!ref) return null
  const remote = /^(https?:)?\/\//.test(ref)
  return { src: remote ? ref : asset(ref), srcset: remote ? '' : srcset(ref) }
}
const showArt = computed(() => art(show.value.image))
function artFor(ep) {
  // an episode image that's just the show's artwork again → the local copy
  if (ep.image && ep.image !== show.value.imageSource) return art(ep.image)
  return showArt.value
}

const fmtDate = (iso) => {
  const d = iso ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso) : null
  return d && !Number.isNaN(d.getTime())
    ? new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(d) : ''
}
const TYPE_LABELS = { trailer: 'Trailer', bonus: 'Bonus' }

// 'ep1.mp3' + audioBase → a full URL on S3, a CDN, the old server…
// Full URLs and '/paths' are left alone; with no audioBase, bare
// filenames resolve against src/assets/media/ as usual.
function withBase(ref) {
  if (!ref || !props.audioBase || /^(https?:)?\/\//.test(ref) || ref.startsWith('/')) return ref
  return props.audioBase.replace(/\/+$/, '') + '/' + String(ref).split('/').map(encodeURIComponent).join('/')
}

// An image in this site's own show notes: a file in src/assets/images/, or a
// full https address.
function noteImage(ref) {
  if (/^https?:\/\//i.test(ref)) return { src: ref }
  return /^[^/\\:]+$/.test(ref) ? { src: asset(ref), srcset: srcset(ref) } : null
}

// hand-written episodes → the same shape the feed parser produces
function fromConfig(e, i) {
  if (!e?.audio && !e?.src) {
    if (import.meta.env.DEV) console.warn(`[podcast] episode #${i + 1} (${e?.title || 'untitled'}) needs audio: 'file.mp3' — skipped`)
    return null
  }
  const raw = e.notes || e.description || ''
  return {
    id: e.id || e.audio || e.src, title: e.title || 'Untitled episode', date: e.date || '',
    audio: { url: withBase(e.audio || e.src), type: e.type || '' },
    duration: parseDuration(e.duration), season: e.season ?? null, episode: e.episode ?? null,
    episodeType: e.episodeType || 'full', image: e.image || '', link: e.link || '',
    summary: e.summary || clip(plainText(raw), 240), notes: sanitizeHtml(raw, { image: noteImage }), own: true,
  }
}

const all = computed(() => {
  // an episode dated in the future is scheduled: hidden here, and left out
  // of a published feed, until the first build after that time. Judged by when
  // the site was built, so the page never lists an episode the feed doesn't
  // have yet (in dev, and on a LodeStar older than that value, by the clock).
  const now = Date.parse(import.meta.env.LODESTAR_BUILT_AT || '') || Date.now()
  // a date alone means noon UTC, the same as in the feed
  const time = (d) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T12:00:00Z` : d).getTime()
  const list = [...(source.value.episodes || []), ...props.episodes.map(fromConfig).filter(Boolean)]
    .filter((e) => !e.date || !(time(e.date) > now))
  const seen = new Set()
  const out = []
  for (const e of list) {
    const key = String(e.id || e.audio?.url)
    if (seen.has(key)) continue
    seen.add(key)
    const num = [e.season != null && seasons.value.length > 1 ? `S${e.season}` : '', e.episode != null ? `E${e.episode}` : ''].filter(Boolean).join(' · ')
    out.push({
      ...e,
      key,
      // sanitized again here: hand-edited snapshots and live fetches get the same treatment
      notes: e.own ? e.notes : sanitizeHtml(e.notes),
      audioUrl: media(e.audio?.url),
      typeLabel: e.episodeType !== 'full' ? (props.typeLabels[e.episodeType] ?? TYPE_LABELS[e.episodeType] ?? '') : '',
      meta: [num, fmtDate(e.date), formatDuration(e.duration)].filter(Boolean),
    })
  }
  // a stable slug per episode for its share link
  const slugs = assignSlugs(out)
  for (const e of out) e.slug = slugs.get(e)
  const oldestFirst = props.order ? props.order === 'oldest' : show.value.type === 'serial'
  out.sort((a, b) => (a.date || '').localeCompare(b.date || '') * (oldestFirst ? 1 : -1))
  return out
})

// seasons present (for the filter), read from the raw list so the "S2"
// label above doesn't depend on itself
const seasons = computed(() => {
  const set = new Set()
  for (const e of [...(source.value.episodes || []), ...props.episodes]) if (e?.season != null) set.add(Number(e.season))
  return [...set].sort((a, b) => a - b)
})

// ── filtering, paging, featuring ────────────────────────────
const query = ref('')
const seasonPick = ref(null)
// a new search or season starts again from the first page
watch([query, seasonPick], () => pager.reset())

const inSeason = computed(() => {
  const s = props.season ?? seasonPick.value
  return s == null ? all.value : all.value.filter((e) => Number(e.season) === Number(s))
})
const matching = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return inSeason.value
  return inSeason.value.filter((e) => {
    const hay = `${e.title} ${e.summary} ${e.episode ?? ''}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
})

// An episode opened from a shared link (?episode=…) takes the featured
// spot on any layout but compact; otherwise 'latest' features the newest.
const linkedRef = ref(null)
const sharedEp = computed(() => (linkedRef.value ? findEpisode(all.value, linkedRef.value) : null))
const featured = computed(() => {
  if (query.value) return null
  if (sharedEp.value) return sharedEp.value
  return (props.layout === 'latest' ? inSeason.value.find((e) => e.episodeType !== 'trailer') || inSeason.value[0] : null) || null
})

const showTools = computed(() => layoutName.value === 'list' && (props.search ?? all.value.length > props.pageSize))

const pool = computed(() => (featured.value ? matching.value.filter((e) => e.key !== featured.value.key) : matching.value))
// limit unset: list shows everything, compact and latest show 3. 0 = everything.
// "Everything" is split into pages (or batches) of pageSize.
const limitN = computed(() => props.limit ?? (layoutName.value === 'list' ? 0 : 3))
const paged = computed(() => limitN.value === 0)
const pager = usePagination(() => (paged.value ? pool.value : []), {
  mode: () => props.pagination, pageSize: () => props.pageSize, param: () => props.pageParam,
})
const listed = computed(() => (paged.value ? pager.visible : pool.value.slice(0, limitN.value)))

const subscribeLinks = computed(() => {
  const HOSTS = [
    [/podcasts\.apple\.com|itunes\.apple\.com/, 'Apple Podcasts'], [/open\.spotify\.com/, 'Spotify'],
    [/music\.youtube\.com/, 'YouTube Music'], [/youtube\.com|youtu\.be/, 'YouTube'], [/overcast\.fm/, 'Overcast'],
    [/pocketcasts\.com/, 'Pocket Casts'], [/music\.amazon|audible/, 'Amazon Music'], [/castbox\.fm/, 'Castbox'],
    [/podcastaddict\.com/, 'Podcast Addict'], [/iheart\.com/, 'iHeartRadio'], [/castro\.fm/, 'Castro'],
  ]
  const links = (props.subscribe || []).filter((s) => s?.url).map((s) => ({
    url: s.url, label: s.label || HOSTS.find(([re]) => re.test(s.url))?.[1] || new URL(s.url, 'https://x.invalid').host.replace(/^www\./, ''),
  }))
  const rss = props.feed || props.publish?.path
  if (props.rssLink && rss && !links.some((l) => l.url === rss)) links.push({ url: rss, label: 'RSS', rss: true })
  return links
})

// ── playback ────────────────────────────────────────────────
// Rows ship as plain text with a Play button; the <audio> element only
// appears for the episode being played, so a 100-episode page stays light.
const active = ref(null)
const playing = ref(false)
const audioEl = shallowRef(null) // shallow: the share panel follows its time
const setAudio = (el) => { if (el) audioEl.value = el }
const isPlaying = (ep) => active.value === ep.key && playing.value

async function toggle(ep) {
  useSinglePlayback()
  if (active.value === ep.key && audioEl.value) {
    if (audioEl.value.paused) audioEl.value.play().catch(() => {})
    else audioEl.value.pause()
    return
  }
  audioEl.value = null
  active.value = ep.key
  playing.value = false
  cueAt.value = 0
  await nextTick()
  audioEl.value?.play().catch(() => {}) // a click started it, so browsers allow it
}

// ── sharing ─────────────────────────────────────────────────
// A link with &t= opens that episode's player at that moment. Browsers
// won't start audio without a click, so it waits on "Play from 12:34".
const cueAt = ref(0)
const playText = (ep) => (cueAt.value && active.value === ep.key ? `${props.playFromLabel} ${formatTime(cueAt.value)}` : props.playLabel)
function applyCue(e) {
  if (!cueAt.value) return
  const el = e?.target || audioEl.value
  if (!el) return
  el.currentTime = Number.isFinite(el.duration) ? Math.min(cueAt.value, Math.max(0, el.duration - 1)) : cueAt.value
}
function onPlay() { playing.value = true; cueAt.value = 0 }

const canShare = computed(() => props.share ?? !isCompact.value)
const sharing = ref(null)
const toggleShare = (ep) => { sharing.value = sharing.value === ep.key ? null : ep.key }
const anchorId = (ep) => `${props.shareParam}-${ep.slug}`

// the page's own address, on the live domain when VITE_SITE_URL is set —
// read after mount, so the prerendered HTML never bakes in a local URL
const pageUrl = ref('')
function shareProps(ep) {
  return {
    pageUrl: pageUrl.value, slug: ep.slug, param: props.shareParam, title: ep.title,
    text: show.value.title ? `${ep.title} – ${show.value.title}` : ep.title,
    networks: props.shareNetworks, audio: active.value === ep.key ? audioEl.value : null,
    heading: props.shareLabel, copyLabel: props.copyLabel, copiedLabel: props.copiedLabel,
    moreLabel: props.shareMoreLabel, startAtLabel: props.startAtLabel,
  }
}

onMounted(async () => {
  pageUrl.value = (SITE_URL || window.location.origin) + window.location.pathname
  if (isCompact.value) return
  const q = new URLSearchParams(window.location.search)
  const wanted = q.get(props.shareParam)
  if (!wanted) return
  linkedRef.value = wanted
  const ep = sharedEp.value
  if (!ep) {
    if (import.meta.env.DEV) console.info(`[podcast] ?${props.shareParam}=${wanted}: no episode by that slug, number or guid`)
    return
  }
  const t = parseTime(q.get('t'))
  if (t > 0) {
    // render the player now, paused, so it's ready at that time
    cueAt.value = t
    active.value = ep.key
  }
  await nextTick()
  document.getElementById(anchorId(ep))?.scrollIntoView({ block: 'start' })
})

// ── live refresh (optional) ─────────────────────────────────
// Skipped while prerendering (navigator.webdriver), so the static HTML
// always comes from the snapshot, and silently skipped if the host
// doesn't allow it — the snapshot is still there.
onMounted(async () => {
  if (!props.live || !props.feed || navigator.webdriver) return
  try {
    const url = props.proxy ? props.proxy.replace('{url}', encodeURIComponent(props.feed)) : props.feed
    const res = await fetch(url, { signal: AbortSignal.timeout?.(10000) })
    if (!res.ok) return
    const parsed = parsePodcastFeed(await res.text(), { maxEpisodes: props.maxEpisodes })
    if (!parsed.episodes.length) return
    const s = snapshot.value?.show || {}
    // keep the snapshot's local artwork while the feed's image is unchanged
    const image = s.imageSource === parsed.show.image ? s.image : parsed.show.image
    fresh.value = { show: { ...parsed.show, image, imageSource: parsed.show.image }, episodes: parsed.episodes }
  } catch (e) {
    if (import.meta.env.DEV) console.info(`[podcast] live: couldn't read ${props.feed} from the browser (${e.message}) — using the snapshot. Set proxy, or turn live off.`)
  }
})

// ── structured data ─────────────────────────────────────────
// VITE_SITE_URL (.env.production) makes URLs absolute to the live site —
// not to the local server the prerender step runs on
const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/+$/, '')
const absUrl = (u) => { try { return u ? new URL(u, SITE_URL || window.location.origin).href : undefined } catch { return undefined } }
// an episode's own address on this page — its share link, without &t=
function episodeLink(e) {
  if (!canShare.value || !e.slug) return ''
  try { return episodeUrl(absUrl(window.location.pathname), e.slug, { param: props.shareParam }) } catch { return '' }
}
const uid = useId()
const scriptId = `pod-jsonld-${uid}`
function writeSchema() {
  if (typeof document === 'undefined') return
  document.getElementById(scriptId)?.remove()
  if (!wantsSchema.value || !show.value.title) return
  const series = {
    '@type': 'PodcastSeries',
    name: show.value.title,
    description: show.value.description || undefined,
    url: show.value.link || undefined,
    webFeed: props.feed || undefined,
    image: absUrl(showArt.value?.src),
    author: show.value.author ? { '@type': 'Person', name: show.value.author } : undefined,
  }
  const episodes = all.value.slice(0, 50).map((e) => ({
    '@type': 'PodcastEpisode',
    name: e.title,
    datePublished: e.date ? e.date.slice(0, 10) : undefined,
    description: e.summary || undefined,
    image: e.image ? absUrl(artFor(e)?.src) : undefined,
    url: episodeLink(e) || e.link || undefined,
    episodeNumber: e.episode ?? undefined,
    timeRequired: isoDuration(e.duration) || undefined,
    associatedMedia: { '@type': 'MediaObject', contentUrl: absUrl(e.audioUrl) },
    partOfSeries: { '@type': 'PodcastSeries', name: show.value.title, url: show.value.link || undefined },
  }))
  const el = document.createElement('script')
  el.type = 'application/ld+json'
  el.id = scriptId
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [series, ...episodes] }).replace(/</g, '\\u003c')
  document.head.appendChild(el)
}
onMounted(writeSchema)
watch([all, show], writeSchema)
onBeforeUnmount(() => {
  document.getElementById(scriptId)?.remove()
  audioEl.value?.pause()
})
</script>

<style scoped>
.pod-wrap { max-width: 900px; }
.pod--compact .pod-wrap { max-width: 760px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

.pod-dev { margin: 0 0 1.5rem; padding: 0.75rem 1rem; border: 1px dashed #d24545; border-radius: var(--radius); color: #d24545; font-size: 0.9rem; }

.pod-kicker { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--primary); margin: 0; }

/* show header */
.pod-show { display: grid; grid-template-columns: 1fr; gap: 1.25rem 2rem; align-items: center; margin-bottom: 2.5rem; }
@media (min-width: 640px) { .pod-show { grid-template-columns: 220px 1fr; } }
.pod-show-art { width: 160px; aspect-ratio: 1; object-fit: cover; border-radius: var(--radius); box-shadow: var(--shadow); display: block; background: var(--surface-2); }
@media (min-width: 640px) { .pod-show-art { width: 220px; } }
.pod-show-title { font-family: var(--font-display); font-size: clamp(1.6rem, 3.5vw, 2.3rem); line-height: 1.1; margin: 0.3rem 0 0.2rem; }
.pod-show-author { margin: 0; color: var(--text-muted); font-weight: 600; }
.pod-show-desc { margin: 0.75rem 0 0; color: var(--text-muted); display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.pod-subs { list-style: none; margin: 1.1rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.pod-sub { display: inline-block; padding: 0.4rem 0.85rem; border: 1px solid var(--border); border-radius: 999px; font-size: 0.85rem; font-weight: 600; color: var(--text); text-decoration: none; background: var(--bg); }
.section--surface .pod-sub { background: var(--surface); }
.pod-sub:hover { border-color: var(--primary); color: var(--primary); }

/* featured latest episode */
.pod-feature { display: grid; grid-template-columns: 1fr; border-radius: var(--radius); overflow: hidden; background: var(--surface); box-shadow: var(--shadow); margin-bottom: 2.5rem; }
.section--surface .pod-feature { background: var(--bg); }
@media (min-width: 720px) { .pod-feature { grid-template-columns: 300px 1fr; } .pod-feature.no-art { grid-template-columns: 1fr; } }
.pod-feature-art { width: 100%; aspect-ratio: 1; object-fit: cover; display: block; background: var(--surface-2); }
.pod-feature-body { padding: 1.75rem; display: flex; flex-direction: column; gap: 0.4rem; min-width: 0; justify-content: center; }
.pod-feature-title { font-family: var(--font-display); font-size: clamp(1.35rem, 2.6vw, 1.8rem); line-height: 1.2; margin: 0.1rem 0; }
.pod-feature-sum { margin: 0; color: var(--text-muted); }
.pod-feature-play { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-top: 0.9rem; }
.pod-play-btn { display: inline-flex; align-items: center; gap: 0.55rem; }
.pod-feature .pod-audio { margin-top: 0.75rem; }

.pod-subhead { font-family: var(--font-body); font-size: 0.78rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin: 0; padding-bottom: 0.6rem; border-bottom: 1px solid var(--border); }

/* search + season */
.pod-tools { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 1rem; }
.pod-search { flex: 1 1 240px; }
.pod-tools input, .pod-tools select { width: 100%; min-height: 2.75rem; box-sizing: border-box; font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.6rem 0.85rem; }
.section--surface .pod-tools input, .section--surface .pod-tools select { background: var(--surface); }
.pod-tools input:focus, .pod-tools select:focus { outline: 2px solid var(--primary); outline-offset: 1px; }

/* episode rows */
.pod-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--border); }
.pod-ep { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1.25rem; align-items: center; padding: 1.15rem 0; border-bottom: 1px solid var(--border); }
.pod-ep.has-art { grid-template-columns: 56px 1fr auto; }
@media (min-width: 640px) { .pod-ep.has-art { grid-template-columns: 72px 1fr auto; } }
.pod-ep-art { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: calc(var(--radius) * 0.6); display: block; background: var(--surface-2); }
.pod-ep-body { min-width: 0; }
.pod-ep-title { font-family: var(--font-display); font-size: 1.1rem; font-weight: 600; line-height: 1.3; margin: 0.15rem 0 0; overflow-wrap: anywhere; }
.pod-ep-sum { margin: 0.3rem 0 0; color: var(--text-muted); font-size: 0.93rem; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.pod-ep .pod-audio, .pod-ep-foot { grid-column: 1 / -1; }
.pod-ep-foot { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 1.25rem; }
.pod-ep-foot .pod-notes { flex: 1 1 100%; }
.pod-ep.has-art .pod-ep-foot { padding-left: calc(56px + 1.25rem); }
@media (min-width: 640px) { .pod-ep.has-art .pod-ep-foot { padding-left: calc(72px + 1.25rem); } }
.pod-audio { display: block; width: 100%; margin-top: 0.5rem; }

.pod-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0; margin: 0; font-size: 0.8rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.pod-meta-text { word-spacing: 0.08em; }
.pod-badge { font-size: 0.64rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; padding: 0.2rem 0.5rem; margin-right: 0.6rem; border-radius: 999px; border: 1px solid var(--primary); color: var(--primary); }

.pod-play { display: inline-flex; align-items: center; gap: 0.45rem; font: inherit; font-size: 0.88rem; font-weight: 600; color: var(--primary); background: transparent; border: 1px solid currentColor; border-radius: 999px; padding: 0.45rem 0.95rem; cursor: pointer; white-space: nowrap; }
.pod-play:hover, .pod-play[aria-pressed="true"] { background: var(--primary); color: var(--primary-contrast, #fff); border-color: var(--primary); }
.pod-play:focus-visible, .pod-play-btn:focus-visible, .pod-share-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

/* share */
.pod-ep-actions { display: flex; align-items: center; gap: 0.4rem; }
.pod-share-btn { display: inline-flex; align-items: center; gap: 0.4rem; font: inherit; font-size: 0.85rem; font-weight: 600; color: var(--text-muted); background: transparent; border: 1px solid var(--border); border-radius: 999px; padding: 0.45rem 0.85rem; cursor: pointer; white-space: nowrap; }
.pod-share-btn:hover, .pod-share-btn[aria-expanded="true"] { color: var(--primary); border-color: var(--primary); }
.pod-share-icon { width: 1em; height: 1em; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pod-ep .pod-ep-share { grid-column: 1 / -1; }
.pod-feature.is-shared { outline: 2px solid var(--primary); outline-offset: -2px; }
.pod-feature, .pod-ep { scroll-margin-top: calc(var(--header-h, 72px) + 1rem); }
.pod-icon { font-size: 0.75em; line-height: 1; width: 1em; text-align: center; }
@media (max-width: 480px) {
  .pod-play { padding: 0.55rem; width: 2.4rem; height: 2.4rem; justify-content: center; }
  .pod-play-text, .pod-ep .pod-share-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .pod-ep .pod-share-btn { padding: 0.55rem; width: 2.4rem; height: 2.4rem; justify-content: center; }
}

/* show notes */
.pod-notes { margin-top: 0.35rem; }
.pod-notes summary { cursor: pointer; font-size: 0.85rem; font-weight: 600; color: var(--text-muted); width: max-content; }
.pod-notes summary:hover { color: var(--text); }
.pod-notes-body { margin-top: 0.75rem; font-size: 0.93rem; color: var(--text); overflow-wrap: anywhere; }
.pod-notes-body :deep(p) { margin: 0 0 0.75rem; }
.pod-notes-body :deep(ul), .pod-notes-body :deep(ol) { margin: 0 0 0.75rem; padding-left: 1.25rem; }
.pod-notes-body :deep(a) { color: var(--primary); }
.pod-notes-body :deep(img) { display: block; max-width: 100%; height: auto; border-radius: var(--radius); }
.pod-notes-body :deep(blockquote) { margin: 0 0 0.75rem; padding-left: 0.9rem; border-left: 3px solid var(--border); color: var(--text-muted); }
.pod-link { font-size: 0.85rem; font-weight: 600; color: var(--text-muted); }
.pod-link:hover { color: var(--primary); }

.pod-empty { text-align: center; color: var(--text-muted); padding: 1.5rem 0; }
.pod-more { text-align: center; margin-top: 2rem; }

/* compact: tighter rows, no notes or summaries */
.pod--compact .pod-ep { padding: 0.85rem 0; }

@media (prefers-reduced-motion: no-preference) {
  .pod-sub, .pod-play, .pod-share-btn { transition: background-color 0.15s, color 0.15s, border-color 0.15s; }
}
</style>
