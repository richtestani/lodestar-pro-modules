#!/usr/bin/env node
// ============================================================
// podcast/sync.mjs — fetches every podcast feed the site uses and saves
// a snapshot the podcast module renders from.
//
//   node src/modules/pro/podcast/sync.mjs              every feed in the config
//   node src/modules/pro/podcast/sync.mjs --feed <url> just that one (repeatable)
//   node src/modules/pro/podcast/sync.mjs --strict     exit 1 if any feed fails
//
// Why a snapshot instead of fetching in the browser: most podcast hosts
// don't allow other sites to read their feed from a browser (CORS), and
// a page that fills in after load is invisible to search engines. Node
// has no such limit, so this runs at build time, writes
//   src/content/podcasts/<feed>.json        episodes + show details
//   src/assets/images/podcast-<feed>.<ext>  the show artwork, local, so
//                                           it gets resized like any photo
// and the prerendered pages carry every episode as real HTML.
//
// Run it before each build (see the README for a `prebuild` one-liner),
// or whenever a new episode is out. A feed that can't be reached keeps
// its last snapshot — a host being down never empties the page.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parsePodcastFeed, feedKey } from './feed.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../..') // src/modules/pro/podcast → project root
const SNAP_DIR = path.join(ROOT, 'src/content/podcasts')
const IMG_DIR = path.join(ROOT, 'src/assets/images')

const COLOR = process.stdout.isTTY && !process.env.NO_COLOR
const C = COLOR ? { dim: '\x1b[2m', b: '\x1b[1m', g: '\x1b[32m', y: '\x1b[33m', red: '\x1b[31m', r: '\x1b[0m' }
                : { dim: '', b: '', g: '', y: '', red: '', r: '' }
const log = (s = '') => process.stdout.write(s + '\n')

const args = process.argv.slice(2)
const STRICT = args.includes('--strict')
const cliFeeds = args.flatMap((a, i) => (a === '--feed' ? [args[i + 1]] : a.startsWith('--feed=') ? [a.slice(7)] : [])).filter(Boolean)

if (!fs.existsSync(path.join(ROOT, 'src/site.config.js'))) {
  console.error(`${C.red}✗ Can't find src/site.config.js from ${ROOT} — run this from an installed copy (src/modules/pro/podcast/sync.mjs).${C.r}`)
  process.exit(1)
}

// ── which feeds does the site use? ──────────────────────────
// Same walk as the base repo's prerender check: home sections, every
// page's sections and rows, and before/after slots.
async function feedsInConfig() {
  const { site, moduleDefaults = {} } = await import(pathToFileURL(path.join(ROOT, 'src/site.config.js')))
  const defaults = moduleDefaults.podcast || {}
  const found = new Map() // url → maxEpisodes
  const add = (s) => {
    if (!s) return
    if (s.module === 'podcast') {
      const p = { ...defaults, ...(s.props || {}) }
      if (p.feed) found.set(p.feed, Math.max(found.get(p.feed) || 0, p.maxEpisodes ?? 100))
    }
    for (const slot of ['before', 'after']) {
      const items = s[slot]
      for (const t of Array.isArray(items) ? items : items ? [items] : []) add(t)
    }
  }
  for (const s of site.homeSections || []) add(s)
  for (const p of site.pages || []) {
    for (const key of ['sections', 'indexSections', 'itemSections']) for (const s of p[key] || []) add(s)
    for (const row of p.rows || []) {
      for (const col of row.columns || [{ modules: row.modules || [] }]) for (const s of col.modules || []) add(s)
    }
  }
  // a feed set only as a sitewide default still counts — the module
  // may be placed somewhere this walk can't see (a docs page, say)
  if (defaults.feed && !found.has(defaults.feed)) found.set(defaults.feed, defaults.maxEpisodes ?? 100)
  return found
}

async function get(url, as = 'text') {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': 'Lodestar podcast sync (+https://github.com/richtestani/lodestar)', Accept: as === 'text' ? 'application/rss+xml, application/xml, text/xml, */*' : 'image/*' },
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText || ''}`.trim() + ` from ${new URL(res.url || url).host}`)
  return as === 'text' ? res.text() : { buf: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') || '' }
}

// Downloads the show artwork once per change of URL. Returns the local
// filename, or '' to keep using the remote URL.
async function localArtwork(key, url, previous) {
  if (!url) return ''
  const old = previous?.show?.imageSource === url && previous.show.image
  if (old && fs.existsSync(path.join(IMG_DIR, old))) return old
  try {
    const { buf, type } = await get(url, 'binary')
    const ext = /png/i.test(type) ? 'png' : /webp/i.test(type) ? 'webp' : /jpe?g/i.test(type) ? 'jpg'
      : (url.split(/[?#]/)[0].match(/\.(jpe?g|png|webp)$/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg')
    const name = `podcast-${key}.${ext}`
    fs.mkdirSync(IMG_DIR, { recursive: true })
    for (const f of fs.readdirSync(IMG_DIR)) if (f.startsWith(`podcast-${key}.`) && f !== name) fs.rmSync(path.join(IMG_DIR, f))
    fs.writeFileSync(path.join(IMG_DIR, name), buf)
    return name
  } catch (e) {
    log(`${C.y}  ! artwork not downloaded (${e.message}) — using the host's URL instead${C.r}`)
    return ''
  }
}

async function sync(url, maxEpisodes) {
  const key = feedKey(url)
  const file = path.join(SNAP_DIR, `${key}.json`)
  const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
  log(`${C.b}${url}${C.r}`)
  try {
    const { show, episodes, skipped, total } = parsePodcastFeed(await get(url), { maxEpisodes })
    if (!episodes.length) throw new Error('the feed has no episodes with audio')
    const image = await localArtwork(key, show.image, previous)
    const snapshot = {
      feed: url,
      syncedAt: new Date().toISOString(),
      show: { ...show, image: image || show.image, imageSource: show.image },
      episodes,
    }
    fs.mkdirSync(SNAP_DIR, { recursive: true })
    fs.writeFileSync(file, JSON.stringify(snapshot, null, 1) + '\n')
    const newOnes = previous ? episodes.filter((e) => !previous.episodes?.some((p) => p.id === e.id)).length : episodes.length
    log(`${C.g}  ✓ ${show.title || 'podcast'}${C.r} ${C.dim}— ${episodes.length}${total > episodes.length ? ` of ${total}` : ''} episodes` +
        `${previous ? `, ${newOnes} new` : ''}${skipped ? `, ${skipped} item(s) without audio skipped` : ''} → ${path.relative(ROOT, file)}${C.r}`)
    return true
  } catch (e) {
    const why = e.name === 'TimeoutError' ? 'timed out after 20s' : e.cause?.code || e.message
    if (previous) log(`${C.y}  ! couldn't refresh (${why}) — kept the snapshot from ${previous.syncedAt?.slice(0, 10) || 'before'}${C.r}`)
    else log(`${C.red}  ✗ couldn't fetch (${why}) — no snapshot yet, so this podcast will show its empty message${C.r}`)
    return false
  }
}

const feeds = cliFeeds.length ? new Map(cliFeeds.map((u) => [u, 100])) : await feedsInConfig()
log(`\n${C.b}✶ Lodestar${C.r} — podcast sync\n`)
if (!feeds.size) {
  log(`${C.dim}No podcast feeds in the config — nothing to do. Add feed: '<rss url>' to a podcast module (or config/modules/podcast.js).${C.r}\n`)
  process.exit(0)
}
let failed = 0
for (const [url, max] of feeds) if (!(await sync(url, max))) failed++
log()
if (failed && STRICT) process.exit(1)
