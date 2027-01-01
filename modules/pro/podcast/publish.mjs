#!/usr/bin/env node
// ============================================================
// podcast/publish.mjs — writes the site's own podcast RSS feed, the
// file Apple Podcasts, Spotify and every podcast app read, from the
// podcast module's episode list (config/modules/podcast.js — typed by
// hand, or made by podcast/import.mjs).
//
//   node src/modules/pro/podcast/publish.mjs [mode]    mode: production | staging (default production)
//
// Runs after `npm run build` (see the README for the one-line postbuild
// hook) and writes into the built site:
//   public/<path>.xml              the feed, e.g. public/feed/podcast.xml
//   public/<path>-artwork.<ext>    the show artwork at a URL that never changes
//   public/<path>-images/          episode covers and show-note images, the same way
// and, for the server (not public):
//   deploy/podcast/nginx.conf      serves the feed at its exact address
//   deploy/podcast/htaccess.txt    the same for Apache, plus old-link redirects
//
// Turned on by `publish` in the podcast module's config:
//   publish: { path: '/feed/podcast' }
// Absolute URLs come from VITE_SITE_URL in .env.<mode>, like the sitemap.
//
// The build stops (exit 1) if the feed would be broken — a missing guid,
// audio, date or site URL, or two episodes sharing a guid — because a
// broken feed is what podcast apps cache. Anything that's only
// imperfect (no duration, artwork the wrong size) is a warning.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sanitizeHtml, parseDuration } from './feed.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../..')
const OUT_DIR = path.join(ROOT, 'public')
const mode = process.argv[2] || 'production'

const COLOR = process.stdout.isTTY && !process.env.NO_COLOR
const C = COLOR ? { dim: '\x1b[2m', b: '\x1b[1m', g: '\x1b[32m', y: '\x1b[33m', red: '\x1b[31m', r: '\x1b[0m' }
                : { dim: '', b: '', g: '', y: '', red: '', r: '' }
const log = (s = '') => process.stdout.write(s + '\n')

// ── XML helpers ─────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
// strips characters XML 1.0 forbids (stray control bytes from a CMS)
const clean = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
const cdata = (s) => `<![CDATA[${clean(s).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
const tag = (name, value, attrs = '') => (value === '' || value == null ? '' : `<${name}${attrs}>${esc(clean(value))}</${name}>`)

export function readEnv(m) {
  const file = path.join(ROOT, `.env.${m}`)
  const out = {}
  if (!fs.existsSync(file)) return out
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const x = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i)
    if (x) out[x[1]] = x[2].trim().replace(/^(['"])(.*)\1$/, '$2')
  }
  return out
}

// 'YYYY-MM-DD' alone → noon UTC that day, so no time zone moves it to
// the day before; anything with a time is used as written
export function toDate(v) {
  if (!v) return null
  const s = String(v).trim()
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00Z` : s)
  return Number.isNaN(d.getTime()) ? null : d
}
const rfc822 = (d) => d.toUTCString().replace('GMT', '+0000')

// width × height of a JPEG or PNG, without an image library
export function imageSize(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue }
      const m = buf[i + 1]
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) }
      i += 2 + buf.readUInt16BE(i + 2)
    }
  }
  return null
}

// Apple's list: https://podcasters.apple.com/support/1691-apple-podcasts-categories
function categoryXml(list) {
  const tree = new Map()
  for (const c of list || []) {
    const [top, sub] = String(c).split('>').map((x) => x.trim())
    if (!top) continue
    if (!tree.has(top)) tree.set(top, new Set())
    if (sub) tree.get(top).add(sub)
  }
  return [...tree].map(([top, subs]) => subs.size
    ? [...subs].map((s) => `    <itunes:category text="${esc(top)}"><itunes:category text="${esc(s)}"/></itunes:category>`).join('\n')
    : `    <itunes:category text="${esc(top)}"/>`).join('\n')
}

// ── build the feed ──────────────────────────────────────────
/**
 * @param {object} cfg   the podcast module's config (show, episodes, audioBase, publish)
 * @param {object} ctx   { siteUrl, artworkUrl, now, images }   images: see feedImages()
 * @returns {{ xml: string, errors: string[], warnings: string[], count: number, scheduled: number, redirects: Array<[string,string]> }}
 */
export function buildFeed(cfg, { siteUrl, artworkUrl, now = new Date(), images = null }) {
  const errors = [], warnings = []
  const show = cfg.show || {}
  const pub = cfg.publish || {}
  const base = cfg.audioBase ? cfg.audioBase.replace(/\/*$/, '/') : ''
  const feedUrl = siteUrl + pub.path
  const pageUrl = siteUrl + (pub.page || '/')

  if (!show.title) errors.push('show.title is missing')
  if (!show.description) warnings.push('show.description is empty — directories show it on the podcast page')
  if (!show.author) warnings.push('show.author is empty')
  if (!show.owner?.email) warnings.push("show.owner.email is missing — Apple and Spotify email it to confirm you own the podcast when it's added or moved")
  if (!(show.categories || []).length) warnings.push('show.categories is empty — Apple requires at least one')
  if (!artworkUrl) warnings.push('no show artwork — Apple requires a square JPEG or PNG, 1400–3000px')

  const audioUrl = (a) => {
    if (!a) return ''
    if (/^https?:\/\//i.test(a)) return a
    if (a.startsWith('//')) return 'https:' + a
    if (a.startsWith('/')) return siteUrl + a
    if (base) return base + String(a).split('/').map(encodeURIComponent).join('/')
    return '' // a bare filename with no audioBase: a file in src/assets/media isn't at a stable URL
  }

  const seen = new Map()
  const items = []
  const redirects = []
  let scheduled = 0
  ;(cfg.episodes || []).forEach((ep, i) => {
    const label = `episode #${i + 1}${ep?.title ? ` "${ep.title}"` : ''}`
    const id = ep?.id ?? ep?.guid
    const date = toDate(ep?.date)
    const url = audioUrl(ep?.audio || ep?.src)
    const missing = [!ep?.title && 'title', !id && 'id (guid)', !date && 'date', !url && (ep?.audio && !base ? 'a full audio URL (or set audioBase)' : 'audio')].filter(Boolean)
    if (missing.length) { errors.push(`${label} needs ${missing.join(', ')}`); return }
    if (seen.has(String(id))) { errors.push(`${label} has the same id as "${seen.get(String(id))}" — every episode needs its own`); return }
    seen.set(String(id), ep.title)
    if (date > now) { scheduled++; return }
    if (!ep.length) warnings.push(`${label} has no length (file size in bytes) — some apps won't download it. import.mjs --check fills it in`)
    const seconds = parseDuration(ep.duration)
    if (!seconds) warnings.push(`${label} has no duration`)

    if (ep.oldAudio) {
      try {
        const old = new URL(ep.oldAudio)
        if (old.host === new URL(siteUrl).host && old.href !== url) redirects.push([old.pathname + old.search, url])
      } catch { /* not a URL — nothing to redirect */ }
    }

    const notes = sanitizeHtml(ep.notes || ep.description || '', { image: (ref) => {
      const src = images ? images.url(ref) : /^https?:/i.test(ref) ? ref : ''
      if (!src) warnings.push(`${label} has an image in its notes that isn't in src/assets/images/: ${ref}`)
      return src ? { src } : null
    } })
    const cover = !ep.image ? {} : /^https?:\/\//.test(ep.image) ? { url: ep.image } : images?.cover(ep.image) || {}
    if (cover.why) warnings.push(`${label} has a cover podcast apps won't get (${cover.why}) — the site still shows it`)
    const type = ep.type || (/\.m4a$/i.test(url) ? 'audio/x-m4a' : 'audio/mpeg')
    items.push({ date, xml: [
      '    <item>',
      `      ${tag('title', ep.title)}`,
      `      <guid isPermaLink="${ep.guidIsPermaLink ? 'true' : 'false'}">${esc(clean(id))}</guid>`,
      `      <pubDate>${rfc822(date)}</pubDate>`,
      `      <link>${esc(pub.episodeLinks && ep.link ? ep.link : pageUrl)}</link>`,
      `      <enclosure url="${esc(url)}" length="${Number(ep.length) || 0}" type="${esc(type)}"/>`,
      seconds ? `      <itunes:duration>${seconds}</itunes:duration>` : '',
      ep.season != null ? `      <itunes:season>${Number(ep.season)}</itunes:season>` : '',
      ep.episode != null ? `      <itunes:episode>${Number(ep.episode)}</itunes:episode>` : '',
      ep.episodeType && ep.episodeType !== 'full' ? `      <itunes:episodeType>${esc(ep.episodeType)}</itunes:episodeType>` : '',
      ep.explicit != null ? `      <itunes:explicit>${ep.explicit ? 'true' : 'false'}</itunes:explicit>` : '',
      cover.url ? `      <itunes:image href="${esc(cover.url)}"/>` : '',
      notes ? `      <description>${cdata(notes)}</description>` : '',
      notes ? `      <content:encoded>${cdata(notes)}</content:encoded>` : '',
      '    </item>',
    ].filter(Boolean).join('\n') })
  })
  items.sort((a, b) => b.date - a.date)
  const limit = Number(pub.limit) || 0
  const listed = limit ? items.slice(0, limit) : items

  const owner = show.owner?.email || show.owner?.name
    ? `    <itunes:owner>${tag('itunes:name', show.owner?.name || show.author)}${tag('itunes:email', show.owner?.email)}</itunes:owner>` : ''
  const lastBuild = listed[0]?.date || now
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:podcast="https://podcastindex.org/namespace/1.0">',
    '  <channel>',
    `    ${tag('title', show.title)}`,
    `    <atom:link href="${esc(feedUrl)}" rel="self" type="application/rss+xml"/>`,
    pub.newFeedUrl ? `    ${tag('itunes:new-feed-url', pub.newFeedUrl)}` : '',
    `    <link>${esc(show.link && pub.keepShowLink ? show.link : siteUrl + '/')}</link>`,
    show.description ? `    <description>${cdata(show.description)}</description>` : '',
    `    ${tag('language', show.language || 'en-US')}`,
    show.copyright ? `    ${tag('copyright', show.copyright)}` : '',
    `    <lastBuildDate>${rfc822(lastBuild)}</lastBuildDate>`,
    '    <generator>Lodestar podcast module</generator>',
    `    ${tag('itunes:author', show.author)}`,
    owner,
    artworkUrl ? `    <itunes:image href="${esc(artworkUrl)}"/>` : '',
    artworkUrl ? `    <image><url>${esc(artworkUrl)}</url>${tag('title', show.title)}<link>${esc(siteUrl + '/')}</link></image>` : '',
    categoryXml(show.categories),
    `    <itunes:explicit>${show.explicit ? 'true' : 'false'}</itunes:explicit>`,
    `    <itunes:type>${show.type === 'serial' ? 'serial' : 'episodic'}</itunes:type>`,
    pub.locked != null ? `    <podcast:locked${show.owner?.email ? ` owner="${esc(show.owner.email)}"` : ''}>${pub.locked ? 'yes' : 'no'}</podcast:locked>` : '',
    ...listed.map((x) => x.xml),
    '  </channel>',
    '</rss>',
    '',
  ].filter((l) => l !== '').join('\n')

  return { xml, errors, warnings, count: listed.length, scheduled, redirects }
}

// The show artwork file, and what Apple would object to. Shared with the
// toolbox's Podcast tab. -> { file: '' when it's missing, ext, warnings }
export function checkArtwork(img) {
  const file = ['src/assets/images', 'src/assets/media'].map((d) => path.join(ROOT, d, img)).find((f) => fs.existsSync(f)) || ''
  if (!file) return { file, ext: '', warnings: [`show artwork "${img}" isn't in src/assets/images/`] }
  const warnings = []
  const ext = path.extname(file).toLowerCase().replace('.jpeg', '.jpg')
  const buf = fs.readFileSync(file)
  const size = imageSize(buf)
  if (!['.jpg', '.png'].includes(ext)) warnings.push(`show artwork is ${ext} — Apple accepts JPEG or PNG only`)
  if (size && (size.w !== size.h || size.w < 1400 || size.w > 3000)) warnings.push(`show artwork is ${size.w}×${size.h} — Apple wants square, 1400–3000px`)
  if (buf.length > 512 * 1024) warnings.push(`show artwork is ${Math.round(buf.length / 1024)}KB — Apple recommends under 512KB`)
  return { file, ext, warnings }
}

// Is an image usable as an episode's cover in podcast apps? '' or why not.
export function coverProblem(file) {
  if (!/\.(jpe?g|png)$/i.test(file)) return 'apps take JPEG or PNG'
  const size = imageSize(fs.readFileSync(file))
  return !size || (size.w === size.h && size.w >= 1400 && size.w <= 3000) ? ''
    : `it's ${size.w}×${size.h}, and Apple wants square, 1400–3000px`
}

// Images episodes use, by file name in src/assets/images/. They get a fixed
// address next to the feed, like the show artwork: the site's own copies are
// renamed whenever they change, and podcast apps remember addresses.
// `files` collects what has to be copied: path under public/ → source.
export function feedImages(siteUrl, xmlPath) {
  const files = new Map()
  const find = (ref) => (/^[^/\\:]+$/.test(ref) && ['src/assets/images', 'src/assets/media'].map((d) => path.join(ROOT, d, ref)).find((f) => fs.existsSync(f))) || ''
  const url = (ref) => {
    if (/^https?:\/\//i.test(ref)) return ref
    const file = find(ref)
    if (!file) return ''
    const rel = `${xmlPath.replace(/\.(xml|rss)$/i, '')}-images/${path.basename(file)}`
    files.set(rel, file)
    return `${siteUrl}/${rel.split('/').map(encodeURIComponent).join('/')}`
  }
  return {
    files, url,
    cover(ref) {
      const file = find(ref)
      const why = file ? coverProblem(file) : `${ref} isn't in src/assets/images/`
      return why ? { why } : { url: url(ref) }
    },
  }
}

// 185 episodes with the same gap become one line
export function groupWarnings(warnings) {
  const grouped = new Map() // key → [count, first original message]
  for (const w of warnings) {
    const key = w.replace(/^episode #\d+ (".*" )?(?=has )/, 'episode ')
    const g = grouped.get(key)
    grouped.set(key, g ? [g[0] + 1, g[1]] : [1, w])
  }
  return [...grouped].map(([key, [n, first]]) => (n > 1 ? `${n} episodes: ${key.replace(/^episode /, '')}` : first))
}

// ── server config for the feed's exact address ──────────────
// The feed is a file (feed/podcast.xml); its address has no extension
// (/feed/podcast, the one podcast apps already have). These serve the
// file at that address — with and without a trailing slash, since
// WordPress used the slash form — as application/rss+xml.
function serverFiles(feedPath, xmlPath, redirects) {
  const p = feedPath.replace(/\/+$/, '')
  const re = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const nginx = [
    '# Generated by podcast/publish.mjs on every build — edit config/modules/podcast.js, not this.',
    '# Include inside the site\'s server { } block (Forge: Edit Nginx Configuration), e.g.',
    `#   include ${'<site path>'}/deploy/podcast/nginx.conf;`,
    '',
    `# the podcast feed, at the address podcast apps already subscribe to`,
    `location ~ ^${re}/?$ {`,
    '    types { }',
    '    default_type "application/rss+xml; charset=utf-8";',
    `    try_files /${xmlPath} =404;`,
    '}',
    ...(redirects.length ? ['', `# old audio links (${redirects.length}) → where the files live now`,
      ...redirects.map(([from, to]) => `location = ${from.split('?')[0]} { return 301 ${to}; }`)] : []),
    '',
  ].join('\n')
  const apache = [
    '# Generated by podcast/publish.mjs on every build — add to the site\'s .htaccess.',
    '<IfModule mod_rewrite.c>',
    '  RewriteEngine On',
    `  RewriteRule ^${re.slice(1)}/?$ /${xmlPath} [L,T=application/rss+xml]`,
    '</IfModule>',
    ...(redirects.length ? ['', `# old audio links (${redirects.length}) → where the files live now`,
      ...redirects.map(([from, to]) => `Redirect 301 ${from.split('?')[0]} ${to}`)] : []),
    '',
  ].join('\n')
  return { nginx, apache }
}

// ── main ────────────────────────────────────────────────────
async function main() {
  if (!fs.existsSync(path.join(ROOT, 'src/site.config.js'))) {
    log(`${C.red}✗ Can't find src/site.config.js from ${ROOT} — run this from an installed copy (src/modules/pro/podcast/publish.mjs).${C.r}`)
    process.exit(1)
  }
  const { moduleDefaults = {} } = await import(pathToFileURL(path.join(ROOT, 'src/site.config.js')))
  const cfg = moduleDefaults.podcast || {}
  if (!cfg.publish?.path) {
    log(`${C.dim}podcast feed: not published (add publish: { path: '/feed/podcast' } to config/modules/podcast.js to turn it on)${C.r}`)
    return
  }
  log(`\n${C.b}✶ Lodestar${C.r} — podcast feed ${C.dim}(${mode})${C.r}\n`)

  const pub = cfg.publish
  const feedPath = '/' + String(pub.path).replace(/^\/+|\/+$/g, '')
  if (/\.(xml|rss)$/i.test(feedPath) === false && feedPath.includes('.')) {
    log(`${C.red}✗ publish.path "${pub.path}" — use a plain path like /feed/podcast or /podcast.xml${C.r}`); process.exit(1)
  }
  const siteUrl = (readEnv(mode).VITE_SITE_URL || '').replace(/\/+$/, '')
  if (!siteUrl) {
    log(`${C.red}✗ VITE_SITE_URL isn't set in .env.${mode} — the feed needs the site's full address (https://…) for every link in it.${C.r}`)
    process.exit(1)
  }
  if (!fs.existsSync(OUT_DIR)) { log(`${C.red}✗ public/ not found — run the build first.${C.r}`); process.exit(1) }

  // the feed file: /feed/podcast → feed/podcast.xml; /podcast.xml stays as is
  const xmlPath = (/\.(xml|rss)$/i.test(feedPath) ? feedPath : feedPath + '.xml').slice(1)
  const warnings = []

  // artwork: copied to a fixed URL next to the feed (build assets get a new
  // hashed name whenever they change, and directories cache the URL)
  let artworkUrl = ''
  const img = cfg.show?.image
  if (img && /^https?:\/\//i.test(img)) {
    artworkUrl = img
    warnings.push(`show artwork is linked from ${new URL(img).host} — copy it into src/assets/images/ so it doesn't vanish with the old site`)
  } else if (img) {
    const { file: src, ext, warnings: w } = checkArtwork(img)
    warnings.push(...w)
    if (src) {
      const rel = xmlPath.replace(/\.(xml|rss)$/i, '') + '-artwork' + ext
      fs.mkdirSync(path.dirname(path.join(OUT_DIR, rel)), { recursive: true })
      fs.copyFileSync(src, path.join(OUT_DIR, rel))
      artworkUrl = `${siteUrl}/${rel}`
    }
  }

  const images = feedImages(siteUrl, xmlPath)
  const { xml, errors, warnings: w2, count, scheduled, redirects } = buildFeed({ ...cfg, publish: { ...pub, path: feedPath } }, { siteUrl, artworkUrl, images })
  warnings.push(...w2)

  if (errors.length) {
    log(`${C.red}${C.b}Podcast feed not written — fix these first:${C.r}`)
    for (const e of errors.slice(0, 20)) log(`${C.red}  ✗ ${e}${C.r}`)
    if (errors.length > 20) log(`${C.red}  … and ${errors.length - 20} more${C.r}`)
    log()
    process.exit(1)
  }

  const outFile = path.join(OUT_DIR, xmlPath)
  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, xml)
  log(`${C.g}✓${C.r} ${siteUrl}${feedPath} ${C.dim}→ public/${xmlPath} (${count} episodes${scheduled ? `, ${scheduled} scheduled for later` : ''})${C.r}`)
  if (artworkUrl.startsWith(siteUrl)) log(`${C.g}✓${C.r} artwork ${C.dim}→ ${artworkUrl.slice(siteUrl.length + 1)}${C.r}`)

  for (const [rel, file] of images.files) {
    const to = path.join(OUT_DIR, rel)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(file, to)
    const kb = Math.round(fs.statSync(file).size / 1024)
    if (kb > 1024) warnings.push(`${path.basename(file)} is ${(kb / 1024).toFixed(1)}MB — podcast apps download it at full size, so save a smaller copy`)
  }
  if (images.files.size) log(`${C.g}✓${C.r} ${images.files.size} episode image${images.files.size === 1 ? '' : 's'} ${C.dim}→ public/${path.dirname([...images.files.keys()][0])}/${C.r}`)

  const { nginx, apache } = serverFiles(feedPath, xmlPath, redirects)
  const deployDir = path.join(ROOT, 'deploy/podcast')
  fs.mkdirSync(deployDir, { recursive: true })
  fs.writeFileSync(path.join(deployDir, 'nginx.conf'), nginx)
  fs.writeFileSync(path.join(deployDir, 'htaccess.txt'), apache)
  log(`${C.g}✓${C.r} server config ${C.dim}→ deploy/podcast/nginx.conf, htaccess.txt${redirects.length ? ` (with ${redirects.length} old-link redirects)` : ''}${C.r}`)

  if (warnings.length) log()
  for (const w of groupWarnings(warnings)) log(`${C.y}! ${w}${C.r}`)
  log()
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => { console.error(e); process.exit(1) })
}
