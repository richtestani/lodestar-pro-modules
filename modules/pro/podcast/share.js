// ============================================================
// podcast/share.js — links for sharing one episode: the episode's own
// address on the podcast page (?episode=<slug>, optionally &t=<seconds>
// to start at a moment), and the share-intent URLs for each network.
// No dependencies and no DOM, so it's usable from Node as well.
// ============================================================

// ── time ────────────────────────────────────────────────────
// 754 → '12:34', 3754 → '1:02:34'
export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

// '754', '12:34', '1:02:34', '12m34s', '1h2m34s' → seconds; anything else → null
export function parseTime(value) {
  if (value == null || value === '') return null
  const v = String(value).trim()
  if (/^\d+$/.test(v)) return parseInt(v, 10)
  if (/^\d+(:\d{1,2}){1,2}$/.test(v)) return v.split(':').reduce((acc, part) => acc * 60 + parseInt(part, 10), 0)
  const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i)
  if (m && (m[1] || m[2] || m[3])) return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)
  return null
}

// ── episode slugs ───────────────────────────────────────────
// 'Ep.186: Unhinged, Wrapped & Reassembled' → 'ep-186-unhinged-wrapped-reassembled'
// (the same shape WordPress gives a post, so moved shows keep familiar links)
export function slugify(text, max = 80) {
  const s = String(text || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return s.length > max ? s.slice(0, max).replace(/-[^-]*$/, '') || s.slice(0, max) : s
}

// Gives every episode a unique slug from its title; a repeated title gets
// -2, -3… in list order (oldest first, so existing links never shift when
// a newer episode reuses a title).
export function assignSlugs(episodes) {
  const taken = new Map()
  const byAge = [...episodes].sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  const out = new Map()
  for (const e of byAge) {
    const base = slugify(e.title) || (e.episode != null ? `episode-${e.episode}` : 'episode')
    const n = (taken.get(base) || 0) + 1
    taken.set(base, n)
    out.set(e, n === 1 ? base : `${base}-${n}`)
  }
  return out
}

// Finds the episode a shared link names. Accepts its slug, its episode
// number ('186') or its feed guid, so hand-typed links work too.
export function findEpisode(episodes, ref) {
  if (ref == null || ref === '') return null
  const r = String(ref).trim()
  const lower = r.toLowerCase()
  return episodes.find((e) => e.slug === lower)
    || episodes.find((e) => String(e.id) === r)
    || (/^\d+$/.test(r) ? episodes.find((e) => e.episode != null && String(e.episode) === r) : null)
    || null
}

// ── the link itself ─────────────────────────────────────────
// pageUrl + ?episode=<slug>[&t=<seconds>]; other query keys (the page
// number, utm tags…) are dropped so every share of an episode is the same link.
export function episodeUrl(pageUrl, slug, { param = 'episode', seconds = 0 } = {}) {
  const u = new URL(pageUrl)
  u.search = ''
  u.hash = ''
  u.searchParams.set(param, slug)
  if (seconds > 0) u.searchParams.set('t', String(Math.floor(seconds)))
  return u.toString()
}

// ── networks ────────────────────────────────────────────────
export const NETWORKS = ['facebook', 'x', 'bluesky', 'threads', 'reddit', 'linkedin', 'email']

const LABELS = {
  facebook: 'Facebook', x: 'X', bluesky: 'Bluesky', threads: 'Threads',
  reddit: 'Reddit', linkedin: 'LinkedIn', email: 'Email',
}

// [{ id, label, href }] for the networks asked for, in that order.
// `text` is the post text ('Ep.186: … – Humorus Podcast'); the URL is
// added where the network needs it in the text.
export function shareLinks(url, { title = '', text = '', networks = NETWORKS } = {}) {
  const eu = encodeURIComponent(url)
  const et = encodeURIComponent(title)
  const withUrl = encodeURIComponent(`${text || title} ${url}`.trim())
  const build = {
    facebook: () => `https://www.facebook.com/sharer/sharer.php?u=${eu}`,
    x:        () => `https://x.com/intent/post?url=${eu}&text=${encodeURIComponent(text || title)}`,
    bluesky:  () => `https://bsky.app/intent/compose?text=${withUrl}`,
    threads:  () => `https://www.threads.net/intent/post?text=${withUrl}`,
    reddit:   () => `https://www.reddit.com/submit?url=${eu}&title=${et}`,
    linkedin: () => `https://www.linkedin.com/sharing/share-offsite/?url=${eu}`,
    email:    () => `mailto:?subject=${et}&body=${withUrl}`,
  }
  return (networks || []).filter((id) => build[id]).map((id) => ({ id, label: LABELS[id], href: build[id]() }))
}
