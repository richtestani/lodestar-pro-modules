// ============================================================
// podcast/useEpisodes.js — a show's episodes, ready to put on a page:
// from the feed's saved snapshot, from the config's own list, or both.
//
//   const { show, all, showArt, artFor, seasons, devNotice } = useEpisodes(props)
//
// `props` takes the podcast module's data settings (feed, episodes,
// audioBase, show, order, live, proxy, locale, typeLabels); anything left out
// has a default. The podcast module uses it, and so do the podcast themes in
// lodestar-pro-themes, so scheduling, share links and artwork work the same
// everywhere. Call it in a component's setup.
//
//   all       every published episode, in order: { key, slug, title, date,
//             episode, season, duration, summary, notes, image, audioUrl,
//             dateText, durationText, meta, typeLabel, … }
//   artFor    { src, srcset } for an episode: its own image, else the show's
//   ownArt    the same, but null when it has no image of its own
// ============================================================
import { computed, onMounted, ref } from 'vue'
import { asset, media, srcset } from '@/composables/useAssets.js'
import { clip, feedKey, formatDuration, parseDuration, parsePodcastFeed, plainText, sanitizeHtml } from './feed.js'
import { assignSlugs } from './share.js'

const snapshots = import.meta.glob('/src/content/podcasts/*.json', { eager: true, import: 'default' })
const TYPE_LABELS = { trailer: 'Trailer', bonus: 'Bonus' }

export function useEpisodes(props) {
  // ── data: the snapshot, plus anything fetched live ──────────
  const snapshot = computed(() => (props.feed ? snapshots[`/src/content/podcasts/${feedKey(props.feed)}.json`] : null) || null)
  const fresh = ref(null) // { show, episodes } from live

  const devNotice = computed(() => {
    if (!import.meta.env.DEV) return ''
    if (props.feed && !snapshot.value && !fresh.value) return `[podcast] No snapshot of ${props.feed} yet. Run: node src/modules/pro/podcast/sync.mjs — then restart npm run dev.`
    if (!props.feed && !(props.episodes || []).length) return '[podcast] Set feed: \'<rss url>\' (or list episodes by hand) — see the lodestar-pro-modules README.'
    return ''
  })

  const source = computed(() => fresh.value || snapshot.value || { show: {}, episodes: [] })

  const show = computed(() => {
    const s = { ...source.value.show }
    for (const [k, v] of Object.entries(props.show || {})) if (v) s[k] = v
    return s
  })

  // Local artwork (synced, or a filename the author set) gets a srcset;
  // remote artwork is used as is.
  function art(ref) {
    if (!ref) return null
    const remote = /^(https?:)?\/\//.test(ref)
    return { src: remote ? ref : asset(ref), srcset: remote ? '' : srcset(ref) }
  }
  const showArt = computed(() => art(show.value.image))
  // an episode image that's just the show's artwork again doesn't count
  const ownArt = (ep) => (ep.image && ep.image !== show.value.imageSource ? art(ep.image) : null)
  const artFor = (ep) => ownArt(ep) || showArt.value

  const fmtDate = (iso) => {
    const d = iso ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso) : null
    return d && !Number.isNaN(d.getTime())
      ? new Intl.DateTimeFormat(props.locale || 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d) : ''
  }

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
    const list = [...(source.value.episodes || []), ...(props.episodes || []).map(fromConfig).filter(Boolean)]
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
        typeLabel: e.episodeType !== 'full' ? (props.typeLabels?.[e.episodeType] ?? TYPE_LABELS[e.episodeType] ?? '') : '',
        dateText: fmtDate(e.date),
        durationText: formatDuration(e.duration),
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
    for (const e of [...(source.value.episodes || []), ...(props.episodes || [])]) if (e?.season != null) set.add(Number(e.season))
    return [...set].sort((a, b) => a - b)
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
      const parsed = parsePodcastFeed(await res.text(), { maxEpisodes: props.maxEpisodes ?? 100 })
      if (!parsed.episodes.length) return
      const s = snapshot.value?.show || {}
      // keep the snapshot's local artwork while the feed's image is unchanged
      const image = s.imageSource === parsed.show.image ? s.image : parsed.show.image
      fresh.value = { show: { ...parsed.show, image, imageSource: parsed.show.image }, episodes: parsed.episodes }
    } catch (e) {
      if (import.meta.env.DEV) console.info(`[podcast] live: couldn't read ${props.feed} from the browser (${e.message}) — using the snapshot. Set proxy, or turn live off.`)
    }
  })

  return { show, showArt, artFor, ownArt, all, seasons, devNotice }
}
