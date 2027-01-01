#!/usr/bin/env node
// ============================================================
// podcast/import.mjs — reads any podcast's RSS feed into an editable
// episode list: a plain JS file you keep in the project and add new
// episodes to by hand. Made for moving a podcast off WordPress (or a
// podcast host) onto a Lodestar site without losing anything a podcast
// app depends on.
//
//   node src/modules/pro/podcast/import.mjs <feed url | saved feed.xml> [options]
//
// Works on any RSS feed (WordPress podcast plugins, Libsyn, Buzzsprout,
// Anchor/Spotify, Podbean, …). Needs Node 18+ and nothing else: run it
// inside a Lodestar project (writes into src/config/podcast/) or from
// anywhere with --out. Never overwrites an existing file without --force.
//
// Also usable from code:
//   import { importPodcast, toModuleSource } from './import.mjs'
//   const { data, report } = await importPodcast(url, { audioBase, resolve: true })
//
// What it keeps exactly as the feed has it, because changing them makes
// podcast apps treat old episodes as new: each episode's guid (`id`),
// publish date, and the enclosure's byte length and type.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parsePodcastFeed } from './feed.js'

const UA = 'Lodestar podcast import (+https://github.com/richtestani/lodestar)'

// ── fetching ────────────────────────────────────────────────
const isUrl = (s) => /^https?:\/\//i.test(String(s))

async function readSource(source, fetchImpl) {
  if (!isUrl(source)) return fs.readFileSync(source, 'utf8')
  const res = await fetchImpl(source, { redirect: 'follow', signal: AbortSignal.timeout(30000), headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*' } })
  if (!res.ok) { const e = new Error(`${res.status} ${res.statusText || ''}`.trim()); e.status = res.status; throw e }
  return res.text()
}

// WordPress caps feeds at "Syndication feeds show the most recent N
// items" (Settings → Reading). Older items are on ?paged=2, 3, … — read
// pages until one adds nothing new.
async function readAllPages(source, firstXml, fetchImpl, log) {
  const pages = [firstXml]
  const seen = new Set(parsePodcastFeed(firstXml, { maxEpisodes: 0 }).episodes.map((e) => e.id))
  for (let n = 2; n <= 200; n++) {
    const u = new URL(source)
    u.searchParams.set('paged', String(n))
    let xml
    try { xml = await readSource(u.href, fetchImpl) } catch (e) { if (e.status === 404) break; throw e }
    let eps
    try { eps = parsePodcastFeed(xml, { maxEpisodes: 0 }).episodes } catch { break }
    const fresh = eps.filter((e) => !seen.has(e.id))
    if (!fresh.length) break
    fresh.forEach((e) => seen.add(e.id))
    pages.push(xml)
    log(`  page ${n}: ${fresh.length} more`)
  }
  return pages
}

// Follows an audio URL's redirects by hand (podcast plugins and hosts
// usually bounce through a stats/download URL first) and reports where
// it lands. HEAD first; servers that refuse HEAD get a 1-byte GET.
export async function probe(url, fetchImpl = globalThis.fetch) {
  let current = url
  const hops = []
  for (let i = 0; i < 10; i++) {
    let res
    try {
      res = await fetchImpl(current, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': UA } })
      if (res.status === 405 || res.status === 403 || res.status === 501) {
        res = await fetchImpl(current, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': UA, Range: 'bytes=0-0' } })
        res.body?.cancel?.()
      }
    } catch (e) {
      return { url: current, ok: false, status: 0, error: e.name === 'TimeoutError' ? 'timed out' : (e.cause?.code || e.message), hops }
    }
    const loc = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && loc) {
      hops.push(current)
      current = new URL(loc, current).href
      continue
    }
    const range = /\/(\d+)$/.exec(res.headers.get('content-range') || '')
    return {
      url: current, hops, status: res.status, ok: res.status === 200 || res.status === 206,
      type: (res.headers.get('content-type') || '').split(';')[0].trim(),
      length: range ? Number(range[1]) : Number(res.headers.get('content-length')) || 0,
    }
  }
  return { url: current, ok: false, status: 0, error: 'too many redirects', hops }
}

// ── MP3 duration from the first bytes of the file ───────────
// Feeds often say 0:00 (or nothing). Reads the start of the MP3: skips
// the ID3 tag, then uses the Xing/Info or VBRI header's frame count
// (exact, also for VBR) or, for constant bitrate, file size ÷ bitrate.
const BITRATES = {
  '1-1': [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  '1-2': [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  '1-3': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  '2-1': [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  '2-2': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
}
BITRATES['2-3'] = BITRATES['2-2']
const RATES = { 1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 2.5: [11025, 12000, 8000] }

function frameAt(buf, i) {
  if (i + 4 > buf.length || buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) return null
  const v = { 0: 2.5, 2: 2, 3: 1 }[(buf[i + 1] >> 3) & 3]
  const layer = { 1: 3, 2: 2, 3: 1 }[(buf[i + 1] >> 1) & 3]
  const bi = buf[i + 2] >> 4, si = (buf[i + 2] >> 2) & 3
  if (!v || !layer || bi === 0 || bi === 15 || si === 3) return null
  const bitrate = BITRATES[`${v === 1 ? 1 : 2}-${layer}`][bi] * 1000
  const rate = RATES[v][si]
  const pad = (buf[i + 2] >> 1) & 1
  const mono = (buf[i + 3] >> 6) === 3
  const samples = layer === 1 ? 384 : layer === 2 ? 1152 : v === 1 ? 1152 : 576
  const size = layer === 1 ? (Math.floor((12 * bitrate) / rate) + pad) * 4 : Math.floor((samples / 8) * bitrate / rate) + pad
  return { v, layer, bitrate, rate, mono, samples, size }
}

export function mp3Duration(buf, totalBytes) {
  let start = 0
  if (buf.length >= 10 && buf.toString('latin1', 0, 3) === 'ID3') {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f)
    start = 10 + size + (buf[5] & 0x10 ? 10 : 0)
    if (start >= buf.length) return { needOffset: start }
  }
  for (let i = start; i < Math.min(buf.length - 4, start + 65536); i++) {
    const f = frameAt(buf, i)
    if (!f) continue
    // a real frame is followed by another one — rules out stray 0xFF bytes
    if (i + f.size + 4 <= buf.length && !frameAt(buf, i + f.size)) continue
    const side = f.v === 1 ? (f.mono ? 17 : 32) : (f.mono ? 9 : 17)
    const xing = i + 4 + side
    const tag = buf.toString('latin1', xing, xing + 4)
    if ((tag === 'Xing' || tag === 'Info') && buf[xing + 7] & 1) {
      return { seconds: Math.round((buf.readUInt32BE(xing + 8) * f.samples) / f.rate), how: tag === 'Info' ? 'header' : 'vbr header' }
    }
    if (buf.toString('latin1', i + 36, i + 40) === 'VBRI') {
      return { seconds: Math.round((buf.readUInt32BE(i + 36 + 14) * f.samples) / f.rate), how: 'vbr header' }
    }
    if (totalBytes) return { seconds: Math.round(((totalBytes - i) * 8) / f.bitrate), how: 'bitrate' }
    return null
  }
  return null
}

export async function readDuration(url, length, fetchImpl = globalThis.fetch) {
  const get = async (from) => {
    const res = await fetchImpl(url, { headers: { 'User-Agent': UA, Range: `bytes=${from}-${from + 131071}` }, signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw new Error(`${res.status}`)
    const range = /\/(\d+)$/.exec(res.headers.get('content-range') || '')
    // a server that ignores Range sends the whole file — only read the start
    const reader = res.body.getReader()
    const chunks = []
    let got = 0
    while (got < 131072) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      got += value.length
    }
    reader.cancel().catch(() => {})
    return { buf: Buffer.concat(chunks), total: range ? Number(range[1]) : 0 }
  }
  const first = await get(0)
  // the server's own size beats the feed's — feeds sometimes carry a wrong length
  const total = first.total || length
  let r = mp3Duration(first.buf, total)
  if (r?.needOffset) { // a big ID3 tag (embedded cover art) — read from after it
    const later = await get(r.needOffset)
    r = mp3Duration(later.buf, total ? total - r.needOffset : 0)
  }
  return r && r.seconds ? r : null
}

// ── small helpers ───────────────────────────────────────────
async function pool(items, n, fn) {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; await fn(items[i], i) }
  }))
}
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'podcast'
const NUM_IN_TITLE = /\b(?:ep(?:isode)?|#)\.?\s*#?\s*(\d{1,4})\b/i
const NUM_PREFIX = /^\s*(?:ep(?:isode)?\.?\s*#?\s*\d{1,4}|#\d{1,4})\s*[:\-–—|.]\s*/i

// '{episode:3}' → 007; tokens: episode, season, slug (from the title), file (the feed's filename)
function fillName(pattern, ep, origUrl) {
  return pattern.replace(/\{(\w+)(?::(\d+))?\}/g, (m, key, pad) => {
    let v = key === 'slug' ? slugify(ep.title)
      : key === 'file' ? decodeURIComponent(new URL(origUrl).pathname.split('/').pop() || '')
      : ep[key]
    if (v == null || v === '') return m
    v = String(v)
    return pad ? v.padStart(Number(pad), '0') : v
  })
}

// ── the import itself ───────────────────────────────────────
/**
 * Reads a podcast feed into an episode list.
 * @param {string} source  feed URL, or a path to a saved feed XML file
 * @param {object} [o]
 * @param {string}  [o.audioBase]  where the audio really lives, e.g. 'https://bucket.s3.us-east-1.amazonaws.com/'
 * @param {string}  [o.audioName]  filename under audioBase when it can't be worked out, e.g. 'Episode-{episode}.mp3'
 * @param {boolean} [o.resolve]    follow each episode's audio URL to where it really lands
 * @param {boolean} [o.check]      confirm every final audio URL answers, and is audio
 * @param {boolean} [o.durations]  read missing durations from the MP3 files themselves
 * @param {boolean} [o.paged]      read ?paged=2… (default: only for WordPress feeds)
 * @param {boolean} [o.numberFromTitle=true]  'Ep.185: …' → episode: 185 when the feed has no number
 * @param {boolean} [o.cleanTitles]  drop that 'Ep.185: ' prefix from titles
 * @param {function} [o.fetch]     fetch implementation (tests)
 * @param {function} [o.log]       progress lines
 * @returns {Promise<{ data: object, report: object }>}
 */
export async function importPodcast(source, o = {}) {
  const fetchImpl = o.fetch || globalThis.fetch
  const log = o.log || (() => {})
  const base = o.audioBase ? o.audioBase.replace(/\/*$/, '/') : ''

  const firstXml = await readSource(source, fetchImpl)
  const first = parsePodcastFeed(firstXml, { maxEpisodes: 0 })
  const wantsPages = o.paged ?? (isUrl(source) && /wordpress/i.test(first.show.generator))
  const pages = wantsPages ? await readAllPages(source, firstXml, fetchImpl, log) : [firstXml]

  const byId = new Map()
  let skipped = 0
  for (const xml of pages) {
    const p = parsePodcastFeed(xml, { maxEpisodes: 0 })
    skipped += p.skipped
    for (const e of p.episodes) if (!byId.has(e.id)) byId.set(e.id, e)
  }
  const parsed = [...byId.values()].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const report = { pages: pages.length, skipped, numbered: 0, durations: { read: 0, failed: [] }, offBase: [], unresolved: [], check: [], redirects: 0 }

  const episodes = parsed.map((e) => {
    let { episode, title } = e
    if (episode == null && o.numberFromTitle !== false) {
      const m = NUM_IN_TITLE.exec(title)
      if (m) { episode = Number(m[1]); report.numbered++ }
    }
    if (o.cleanTitles) title = title.replace(NUM_PREFIX, '') || title
    return {
      id: e.id, title, date: e.date,
      audio: e.audio.url, length: e.audio.length || 0, type: e.audio.type || 'audio/mpeg',
      duration: e.duration || 0,
      season: e.season, episode, episodeType: e.episodeType,
      explicit: e.explicit, image: e.image, link: e.link,
      notes: e.notes,
      ...(e.guidIsPermaLink ? { guidIsPermaLink: true } : {}),
      _orig: e.audio.url,
    }
  })

  // where does each episode's audio really live?
  if (o.resolve) {
    log(`  following ${episodes.length} audio links…`)
    await pool(episodes, 6, async (ep) => {
      const r = await probe(ep.audio, fetchImpl)
      if (!r.ok) { report.unresolved.push({ title: ep.title, url: ep.audio, why: r.error || `HTTP ${r.status}` }); return }
      if (r.hops.length) report.redirects++
      ep.audio = r.url
      if (!ep.length && r.length) ep.length = r.length
    })
  }

  // point at audioBase: by the resolved URL, else by the filename pattern
  if (base) {
    for (const ep of episodes) {
      if (ep.audio.startsWith(base)) ep.audio = decodeURIComponent(ep.audio.slice(base.length))
      else if (o.audioName) ep.audio = fillName(o.audioName, ep, ep._orig)
      else report.offBase.push({ title: ep.title, url: ep.audio })
      if (/\{\w+(?::\d+)?\}/.test(ep.audio)) report.offBase.push({ title: ep.title, url: `${ep.audio} (no value for a {token})` })
    }
  }
  const finalUrl = (ep) => (isUrl(ep.audio) || !base ? ep.audio : base + ep.audio.split('/').map(encodeURIComponent).join('/'))

  if (o.check) {
    log(`  checking ${episodes.length} audio files…`)
    await pool(episodes, 6, async (ep) => {
      const r = await probe(finalUrl(ep), fetchImpl)
      if (!r.ok) report.check.push({ title: ep.title, url: finalUrl(ep), why: r.error || `HTTP ${r.status}` })
      else if (r.type && !/^audio\/|^video\/mp4/.test(r.type)) report.check.push({ title: ep.title, url: finalUrl(ep), why: `served as ${r.type} — set Content-Type to ${ep.type || 'audio/mpeg'}` })
      if (r.ok && !ep.length && r.length) ep.length = r.length
    })
  }

  if (o.durations) {
    const missing = episodes.filter((ep) => !ep.duration)
    if (missing.length) log(`  reading ${missing.length} durations from the audio files…`)
    await pool(missing, 4, async (ep) => {
      try {
        const r = await readDuration(finalUrl(ep), ep.length, fetchImpl)
        if (r) { ep.duration = r.seconds; report.durations.read++ } else report.durations.failed.push(ep.title)
      } catch { report.durations.failed.push(ep.title) }
    })
  }

  const s = first.show
  let feedPath = ''
  try { feedPath = new URL(s.selfUrl || source).pathname } catch { /* a local file */ }
  const data = {
    importedFrom: isUrl(source) ? source : path.basename(source),
    importedAt: new Date().toISOString(),
    feedPath, // the address podcast apps subscribe to — the new site should serve its feed here
    show: {
      title: s.title, author: s.author, description: s.description, link: s.link,
      image: s.image, language: s.language, categories: s.categories,
      explicit: s.explicit, type: s.type, owner: s.owner, copyright: s.copyright,
    },
    ...(base ? { audioBase: base } : {}),
    episodes: episodes.map(({ _orig, ...ep }) => (_orig !== finalUrl(ep) ? { ...ep, oldAudio: _orig } : ep)),
  }
  report.total = data.episodes.length
  report.savedWordPressPage = !isUrl(source) && /wordpress/i.test(first.show.generator)
  report.zeroDurations = data.episodes.filter((e) => !e.duration).length
  report.noNumber = data.episodes.filter((e) => e.episode == null && e.episodeType === 'full').length
  return { data, report }
}

// The episode list as an editable JS module (JSON is valid JS).
export function toModuleSource(data) {
  return `// ============================================================
// ${data.show.title || 'Podcast'} — imported from ${data.importedFrom}
// on ${data.importedAt.slice(0, 10)} by podcast/import.mjs. This file is now the source of truth:
// edit it, and add new episodes at the top of \`episodes\`.
//
// Use it as the podcast module's sitewide default:
//   // config/modules/podcast.js
//   import imported from '../podcast/<this file>.js'
//   export default { ...imported, subscribe: [ … ] }
//
// Leave each episode's \`id\` exactly as it is: podcast apps use it to tell
// episodes apart, and a changed id shows up as a brand-new episode.
// \`oldAudio\` is where the audio used to be linked (for redirects).
// ============================================================
export default ${JSON.stringify(data, null, 2)}
`
}

// Downloads the show artwork so the site doesn't hotlink the old host.
export async function downloadArtwork(url, dir, name, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl(url, { redirect: 'follow', signal: AbortSignal.timeout(30000), headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${res.status}`)
  const type = res.headers.get('content-type') || ''
  const ext = /png/i.test(type) ? 'png' : /webp/i.test(type) ? 'webp' : 'jpg'
  fs.mkdirSync(dir, { recursive: true })
  const file = `${name}.${ext}`
  fs.writeFileSync(path.join(dir, file), Buffer.from(await res.arrayBuffer()))
  return file
}

// ── command line ────────────────────────────────────────────
const HELP = `
Usage: node import.mjs <feed url | saved feed.xml> [options]

Reads a podcast RSS feed into an editable episode list for the podcast
module. Nothing is uploaded or changed anywhere — it only reads the feed
(and, with the options below, the audio files' headers).

  --audio-base <url>    where the audio really lives (S3 bucket, CDN). Episodes whose
                        audio ends up there are stored as filenames under it.
  --audio-name <pat>    filename under --audio-base when it can't be worked out from the
                        feed, e.g. "Episode-{episode}.mp3"  (tokens: {episode} {season}
                        {slug} {file}; {episode:3} pads to 001)
  --resolve             follow each audio link's redirects (stats/download URLs) to the real file
  --check               confirm every final audio file answers and is served as audio
  --durations           read missing durations from the MP3s themselves (a few KB each)
  --paged / --no-paged  read older pages (?paged=2…). Default: on for WordPress feeds
  --clean-titles        "Ep.185: Title" → "Title" (the episode number is kept separately)
  --no-number-from-title  don't take episode numbers from titles
  --out <file>          where to write (default: src/config/podcast/<show>.js in a
                        Lodestar project, ./<show>.js elsewhere). .json writes JSON.
  --no-artwork          don't download the show artwork
  --dry-run             show what would be imported; write nothing
  --force               overwrite an existing output file
`

function parseArgs(argv) {
  const o = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) { o._.push(a); continue }
    const [k, inline] = a.slice(2).split(/=(.*)/s)
    const takesValue = ['audio-base', 'audio-name', 'out'].includes(k)
    o[k] = takesValue ? (inline ?? argv[++i]) : !k.startsWith('no-')
    if (k.startsWith('no-')) o[k.slice(3)] = false
  }
  return o
}

function findProjectRoot(from) {
  let dir = path.resolve(from)
  for (;;) {
    if (fs.existsSync(path.join(dir, 'src/site.config.js'))) return dir
    const up = path.dirname(dir)
    if (up === dir) return null
    dir = up
  }
}

async function main() {
  const COLOR = process.stdout.isTTY && !process.env.NO_COLOR
  const C = COLOR ? { dim: '\x1b[2m', b: '\x1b[1m', g: '\x1b[32m', y: '\x1b[33m', red: '\x1b[31m', r: '\x1b[0m' }
                  : { dim: '', b: '', g: '', y: '', red: '', r: '' }
  const say = (s = '') => process.stdout.write(s + '\n')
  const args = parseArgs(process.argv.slice(2))
  const source = args._[0]
  if (!source || args.help || args.h) { say(HELP); process.exit(source ? 0 : 1) }

  say(`\n${C.b}✶ Lodestar${C.r} — podcast import\n${C.dim}${source}${C.r}`)
  let data, report
  try {
    ({ data, report } = await importPodcast(source, {
      audioBase: args['audio-base'], audioName: args['audio-name'],
      resolve: !!args.resolve, check: !!args.check, durations: !!args.durations,
      paged: args.paged, cleanTitles: !!args['clean-titles'], numberFromTitle: args['number-from-title'],
      log: (s) => say(C.dim + s + C.r),
    }))
  } catch (e) {
    const why = e.name === 'TimeoutError' ? 'timed out' : e.cause?.code || e.message
    say(`${C.red}✗ Couldn't read the feed: ${why}${C.r}`)
    if (isUrl(source)) say(`${C.dim}  If the site blocks scripts, open the feed in a browser, save it as feed.xml, and import that file instead.${C.r}`)
    process.exit(1)
  }

  const eps = data.episodes
  const fmt = (sec) => (sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '—')
  say(`\n${C.g}✓ ${data.show.title}${C.r} — ${eps.length} episodes${report.pages > 1 ? ` from ${report.pages} feed pages` : ''}` +
      `${report.skipped ? `, ${report.skipped} item(s) without audio skipped` : ''}`)
  if (eps.length) say(`${C.dim}  newest ${eps[0].date.slice(0, 10)} · oldest ${eps.at(-1).date.slice(0, 10)} · feed path ${data.feedPath || '(unknown)'}${C.r}`)
  for (const ep of eps.slice(0, 3)) say(`${C.dim}  ${ep.episode != null ? `E${ep.episode}`.padEnd(6) : '      '}${ep.date.slice(0, 10)}  ${fmt(ep.duration).padStart(6)}  ${ep.title.slice(0, 50)}\n          audio: ${ep.audio}${C.r}`)
  if (eps.length > 3) say(`${C.dim}  …${C.r}`)

  const warn = (msg, list, show = (x) => `${x.title} — ${x.url}${x.why ? ` (${x.why})` : ''}`) => {
    if (!list.length) return
    say(`${C.y}! ${msg} (${list.length}):${C.r}`)
    for (const x of list.slice(0, 12)) say(`${C.y}    ${typeof x === 'string' ? x : show(x)}${C.r}`)
    if (list.length > 12) say(`${C.y}    … and ${list.length - 12} more${C.r}`)
  }
  say()
  if (report.numbered) say(`${C.dim}· ${report.numbered} episode numbers taken from titles${C.r}`)
  if (report.redirects) say(`${C.dim}· ${report.redirects} audio links redirected to their real file${C.r}`)
  if (args.durations) say(`${C.dim}· ${report.durations.read} durations read from the audio files${C.r}`)
  warn("audio links that didn't resolve — kept as they were", report.unresolved)
  warn(`not under --audio-base, kept as full URLs${args.resolve ? '' : ' (try --resolve, or --audio-name)'}`, report.offBase)
  warn('audio files that failed the check', report.check)
  warn("durations that couldn't be read", report.durations.failed)
  if (report.zeroDurations && !args.durations) say(`${C.y}! ${report.zeroDurations} episodes have no duration in the feed — add --durations to read them from the files${C.r}`)
  if (report.savedWordPressPage) say(`${C.y}! A saved WordPress feed file holds one page only (usually the newest 10–50). Import the feed URL to get every page, or save ?paged=2, 3… too.${C.r}`)
  if (report.noNumber) say(`${C.dim}· ${report.noNumber} full episodes have no episode number${C.r}`)
  if (!args.check && (args['audio-base'] || args.resolve)) say(`${C.dim}· run again with --check to confirm every audio file answers before you switch over${C.r}`)

  const root = findProjectRoot(process.cwd())
  const name = slugify(data.show.title)
  const out = path.resolve(args.out || (root ? path.join(root, 'src/config/podcast', `${name}.js`) : `${name}.js`))

  if (args['dry-run']) { say(`\n${C.dim}Dry run — nothing written. Would write ${path.relative(process.cwd(), out)}.${C.r}\n`); return }
  if (fs.existsSync(out) && !args.force) {
    say(`\n${C.red}✗ ${path.relative(process.cwd(), out)} already exists — it may have hand edits. Use --force to replace it, or --out for another file.${C.r}\n`)
    process.exit(1)
  }

  if (args.artwork !== false && data.show.image && isUrl(data.show.image)) {
    const dir = root ? path.join(root, 'src/assets/images') : path.dirname(out)
    try {
      const file = await downloadArtwork(data.show.image, dir, `podcast-${name}`)
      data.show.imageSource = data.show.image
      data.show.image = file
      say(`${C.g}✓${C.r} artwork → ${path.relative(process.cwd(), path.join(dir, file))}`)
    } catch (e) {
      say(`${C.y}! artwork not downloaded (${e.message}) — still linked from ${new URL(data.show.image).host}${C.r}`)
    }
  }

  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, out.endsWith('.json') ? JSON.stringify(data, null, 2) + '\n' : toModuleSource(data))
  say(`${C.g}✓${C.r} ${eps.length} episodes → ${path.relative(process.cwd(), out)}`)
  if (root && !out.endsWith('.json')) {
    say(`\n${C.dim}Next, in src/config/modules/podcast.js:${C.r}`)
    say(`  import imported from '../podcast/${path.basename(out)}'`)
    say(`  export default { ...imported }`)
    say(`${C.dim}(and add podcast to moduleDefaults in config/index.js if it isn't there yet)${C.r}\n`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => { console.error(e); process.exit(1) })
}
