// ============================================================
// Podcast tab for the dev toolbox (/__tools) — add episodes, see where the
// show stands, change its settings.
//
// LodeStar picks this folder up by itself and shows the tab on a site that
// uses the podcast module, whatever its theme.
//
//   • Adding writes to the episode list in src/config/. The feed is made
//     from that list by the next build, so nothing is public until the
//     change is committed and the site published.
//   • Episodes that are already there can't be edited or removed here. One
//     added from this tab can be undone until it's committed (ctx.config
//     enforces that).
//   • Ids and the feed address are shown, never changed: podcast apps
//     recognise episodes and the show by them.
//   • A show hosted elsewhere (`feed: '<url>'`) gets a Sync button instead.
//   • With no episode list yet, the tab starts a new show or imports one:
//     see setup.mjs.
// ============================================================
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { feedKey, formatDuration, parseDuration } from '../../podcast/feed.js'
import { mp3Duration, probe, readDuration } from '../../podcast/import.mjs'
import { buildFeed, checkArtwork, coverProblem, feedImages, groupWarnings, readEnv, toDate } from '../../podcast/publish.mjs'
import { addPage, bring, connect, fixFeedStep, hasPage, look, makesFeed, peek, start, strays } from './setup.mjs'

const LIST = ['podcast', 'episodes']
const TYPES = ['full', 'trailer', 'bonus']
const fail = (status, msg) => Object.assign(new Error(msg), { status })
const isUrl = (s) => /^https?:\/\//i.test(s)
const text = (v, max = 20000) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max)
const mediaDir = (ctx) => path.join(ctx.root, 'src/assets/media')

const show = (ep) => ({
  title: ep.title || 'Untitled', date: toDate(ep.date)?.toISOString() || '', season: ep.season ?? null, episode: ep.episode ?? null,
  episodeType: ep.episodeType || 'full', duration: formatDuration(parseDuration(ep.duration)), audio: ep.audio || ep.src || '', id: String(ep.id ?? ep.guid ?? ''),
})

// Where a new episode stands on its way out.
function stage(ep, item, now) {
  if (item.committed === false) return 'new'
  const date = toDate(ep.date)
  if (date > now) return 'scheduled'
  // the last publish went out without it, or before its date
  if (item.published === false || (item.published && date > new Date(item.published))) return 'waiting'
  return ''
}

// 'Episode-185.mp3' → 'Episode-186.mp3', keeping any zero-padding
function nextFile(name, number) {
  if (!name || !number || isUrl(name)) return ''
  const m = name.match(/^(.*?)(\d+)(\D*\.\w+)$/)
  return m && Number(m[2]) === number - 1 ? m[1] + String(number).padStart(m[2].length, '0') + m[3] : ''
}

async function state(ctx) {
  const cfg = (await ctx.config.get('podcast')) || {}
  if (cfg.feed) return hosted(ctx, cfg)
  if (!Array.isArray(cfg.episodes)) return { mode: 'none', found: await look(ctx) }

  const now = new Date()
  let listed = null, problem = ''
  try { listed = await ctx.config.items(LIST) } catch (err) { problem = err.message }
  const episodes = (listed ? listed.items.map((it) => ({
    ...show(it.value), stage: stage(it.value, it, now), canUndo: it.canUndo, src: it.canUndo ? it.src : undefined,
  })) : cfg.episodes.map((ep) => ({ ...show(ep), stage: toDate(ep.date) > now ? 'scheduled' : '' })))
    .sort((a, b) => b.date.localeCompare(a.date))

  // the same checks the build runs
  const siteUrl = (readEnv('production').VITE_SITE_URL || '').replace(/\/+$/, '')
  const feedPath = cfg.publish?.path ? '/' + String(cfg.publish.path).replace(/^\/+|\/+$/g, '') : ''
  const img = cfg.show?.image || ''
  const art = img && !isUrl(img) ? checkArtwork(img) : { warnings: img ? [`show artwork is linked from ${new URL(img).host} — copy it into src/assets/images/`] : [] }
  let errors = [], warnings = [], inFeed = null
  if (feedPath) {
    if (!siteUrl) errors.push("VITE_SITE_URL isn't set in .env.production, so the feed can't be made")
    const r = buildFeed({ ...cfg, publish: { ...cfg.publish, path: feedPath } }, { siteUrl: siteUrl || 'https://example.com', artworkUrl: img ? 'https://example.com/art.jpg' : '', now, images: feedImages(siteUrl, 'feed.xml') })
    errors = [...errors, ...r.errors]
    const names = { 'show.owner.email': 'the owner email', 'show.description': 'the description', 'show.author': 'the host or author', 'show.categories': 'the category list' }
    warnings = groupWarnings([...art.warnings, ...r.warnings]).map((w) => w.replace(/^show\.[\w.]+/, (k) => names[k] || k))
    inFeed = r.count
  }

  const numbers = cfg.episodes.map((e) => Number(e.episode)).filter((n) => n > 0)
  const next = numbers.length ? Math.max(...numbers) + 1 : cfg.episodes.length ? null : 1
  const latest = cfg.episodes.find((e) => Number(e.episode) === next - 1)
  return {
    mode: 'own', file: listed?.file || '', problem, episodes, errors, warnings, inFeed,
    counts: { live: episodes.filter((e) => e.stage === '').length, scheduled: episodes.filter((e) => e.date > now.toISOString()).length, pending: episodes.filter((e) => e.stage === 'new').length },
    feed: feedPath ? siteUrl + feedPath : '', audioBase: cfg.audioBase || '',
    next: { episode: next, season: latest?.season ?? null, file: nextFile(latest?.audio, next) },
    strays: await strays(ctx), hasPage: await hasPage(ctx), feedStep: !feedPath || makesFeed(ctx),
    settings: settingsOf(cfg), images: images(ctx), noteImages: images(ctx, /\.(jpe?g|png|webp|gif|avif)$/i),
  }
}

// ---- a show hosted somewhere else
function hosted(ctx, cfg) {
  let snap = null
  try { snap = JSON.parse(fs.readFileSync(path.join(ctx.root, 'src/content/podcasts', `${feedKey(cfg.feed)}.json`), 'utf8')) } catch {}
  return { mode: 'hosted', feed: cfg.feed, syncedAt: snap?.syncedAt || null, title: snap?.show?.title || '', episodes: (snap?.episodes || []).map((e) => ({ ...show({ ...e, audio: e.audio?.url }), stage: '' })) }
}

function sync(ctx) {
  return new Promise((resolve, reject) => {
    const script = fileURLToPath(new URL('../../podcast/sync.mjs', import.meta.url))
    const child = spawn(process.execPath, [script, '--strict'], { cwd: ctx.root, env: { ...process.env, NO_COLOR: '1' }, timeout: 120000 })
    let out = ''
    child.stdout.on('data', (d) => { out += d })
    child.stderr.on('data', (d) => { out += d })
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve({ ok: true, log: out.trim() }) : reject(fail(502, out.trim() || "Couldn't sync the feed."))))
  })
}

// ---- the audio file: is it there, how big, how long?
async function inspect(ctx, cfg, input) {
  let audio = text(input, 2000)
  if (!audio) throw fail(400, 'Which audio file? Give its file name.')
  const base = cfg.audioBase ? cfg.audioBase.replace(/\/*$/, '/') : ''
  if (base && audio.startsWith(base)) audio = decodeURIComponent(audio.slice(base.length))
  const ext = audio.split(/[?#]/)[0].match(/\.(\w+)$/)?.[1]?.toLowerCase()
  const guess = { m4a: 'audio/x-m4a', mp4: 'video/mp4', ogg: 'audio/ogg', wav: 'audio/wav' }[ext] || 'audio/mpeg'

  // no audioBase: a file in the site itself, which only works without a feed of our own
  if (!isUrl(audio) && !base) {
    if (cfg.publish?.path) throw fail(400, 'Give the full address (https://…), or set audioBase in the podcast settings file.')
    const file = path.resolve(mediaDir(ctx), audio)
    if (!file.startsWith(mediaDir(ctx) + path.sep) || !fs.existsSync(file)) throw fail(404, `${audio} isn't in src/assets/media/.`)
    const buf = fs.readFileSync(file)
    return { audio, url: '', length: buf.length, type: guess, duration: mp3Duration(buf, buf.length)?.seconds || 0, warnings: [] }
  }

  const url = isUrl(audio) ? audio : base + audio.split('/').map(encodeURIComponent).join('/')
  const r = await probe(url)
  if (!r.ok) {
    throw fail(422, r.status === 404 ? `There's no file at ${url}` : r.status === 403
      ? `The server refused ${url}. On S3 that means the file isn't there (check the name) or isn't public.`
      : `Couldn't reach ${url} (${r.error || `HTTP ${r.status}`}).`)
  }
  const warnings = []
  const isMedia = /^(audio|video)\//.test(r.type)
  if (!isMedia) warnings.push(`The server says this file is "${r.type || 'nothing'}". Some browsers won't play it until its Content-Type is ${guess}.`)
  let duration = 0
  if (ext === 'mp3' || r.type === 'audio/mpeg') try { duration = (await readDuration(url, r.length))?.seconds || 0 } catch {}
  return { audio, url, length: r.length || 0, type: isMedia ? r.type : guess, duration, warnings }
}

async function check(ctx, { audio } = {}) {
  const r = await inspect(ctx, (await ctx.config.get('podcast')) || {}, audio)
  return { ...r, durationText: formatDuration(r.duration) }
}

async function add(ctx, body = {}) {
  const cfg = (await ctx.config.get('podcast')) || {}
  const title = text(body.title, 300).replace(/\s+/g, ' ')
  if (!title) throw fail(400, 'Give the episode a title.')
  const date = new Date(body.date)
  if (!body.date || Number.isNaN(date.getTime())) throw fail(400, 'Pick a date and time.')
  const whole = (v, name) => {
    if (v == null || v === '') return undefined
    if (!Number.isInteger(Number(v)) || Number(v) < 1) throw fail(400, `${name} should be a whole number.`)
    return Number(v)
  }
  const season = whole(body.season, 'Season'), episode = whole(body.episode, 'Episode number')
  const episodeType = TYPES.includes(body.episodeType) ? body.episodeType : 'full'
  const list = cfg.episodes || []
  const same = episode && episodeType === 'full' && list.find((e) => Number(e.episode) === episode && (e.season ?? null) === (season ?? null) && (e.episodeType || 'full') === 'full')
  if (same) throw fail(409, `Episode ${episode} already exists: "${same.title}".`)

  const file = await inspect(ctx, cfg, body.audio)
  const used = list.find((e) => (e.audio || e.src) === file.audio)
  if (used) throw fail(409, `${file.audio} is already used by "${used.title}".`)
  const duration = parseDuration(text(body.duration, 20)) || file.duration
  if (text(body.duration, 20) && !parseDuration(text(body.duration, 20))) throw fail(400, 'Write the duration as 42:10 or 1:02:10.')
  const notes = text(body.notes)
  const image = text(body.image, 300)
  if (image && !images(ctx).includes(image)) throw fail(400, 'Pick a JPEG or PNG from src/assets/images/.')
  const why = image && coverProblem(path.join(ctx.root, 'src/assets/images', image))
  if (why) file.warnings.push(`The image shows on the site but not in podcast apps: ${why}.`)

  const ep = {
    id: `urn:uuid:${crypto.randomUUID()}`, title, date: date.toISOString(),
    audio: file.audio, length: file.length, type: file.type, ...(duration ? { duration } : {}),
    ...(season ? { season } : {}), ...(episode ? { episode } : {}), ...(episodeType !== 'full' ? { episodeType } : {}),
    ...(image ? { image } : {}), ...(notes ? { notes } : {}),
  }
  const saved = await ctx.config.addItem(LIST, ep)
  ctx.log(`podcast: added "${title}"`)
  return { ok: true, file: saved.file, title, scheduled: date > new Date(), warnings: file.warnings }
}

async function undo(ctx, { src } = {}) {
  const r = await ctx.config.undoItem(LIST, String(src ?? ''))
  ctx.log('podcast: took back an episode that was not committed')
  return { ok: true, ...r }
}

// ---- settings: only these, each with its own check
const line = (max) => (v) => text(v, max).replace(/\s+/g, ' ')
const SETTINGS = {
  title: { path: ['show', 'title'], clean: (v) => line(300)(v) || (() => { throw fail(400, 'The show needs a title.') })() },
  author: { path: ['show', 'author'], clean: line(300) },
  description: { path: ['show', 'description'], clean: (v) => text(v, 4000) },
  copyright: { path: ['show', 'copyright'], clean: line(300) },
  language: { path: ['show', 'language'], clean: (v) => (/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(line(20)(v)) ? line(20)(v) : (() => { throw fail(400, 'Language is a code like en-US.') })()) },
  ownerName: { path: ['show', 'owner', 'name'], clean: line(300) },
  ownerEmail: { path: ['show', 'owner', 'email'], clean: (v) => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(line(300)(v)) ? line(300)(v) : (() => { throw fail(400, "That owner email doesn't look right.") })()) },
  categories: { path: ['show', 'categories'], clean: (v) => [].concat(v || []).map(line(120)).filter(Boolean) },
  explicit: { path: ['show', 'explicit'], clean: Boolean },
  image: { path: ['show', 'image'], clean: (v, ctx) => (images(ctx).includes(v) ? v : (() => { throw fail(400, 'Pick a JPEG or PNG from src/assets/images/.') })()) },
  limit: { path: ['publish', 'limit'], clean: (v) => (Number.isInteger(Number(v || 0)) && Number(v || 0) >= 0 ? Number(v || 0) : (() => { throw fail(400, 'Episodes in the feed should be a whole number, or 0 for all.') })()) },
  subscribe: {
    path: ['subscribe'],
    clean: (v, ctx, cfg) => [].concat(v || []).map((s) => ({ label: line(60)(s?.label), url: text(s?.url, 2000) })).filter((s) => s.url || s.label).map((s) => {
      if (!isUrl(s.url)) throw fail(400, `${s.label || 'A subscribe link'} needs a full address (https://…).`)
      const { label, ...kept } = (cfg.subscribe || []).find((x) => x.url === s.url) || {}
      return { ...(s.label ? { label: s.label } : {}), ...kept, url: s.url }
    }),
  },
}
const getIn = (o, keys) => keys.reduce((x, k) => x?.[k], o)
function settingsOf(cfg) {
  const out = Object.fromEntries(Object.entries(SETTINGS).map(([k, s]) => [k, getIn(cfg, s.path) ?? (k === 'limit' ? 0 : k === 'explicit' ? false : ['categories', 'subscribe'].includes(k) ? [] : '')]))
  return { ...out, language: out.language || 'en-US' }
}
function images(ctx, kind = /\.(jpe?g|png)$/i) {
  try { return fs.readdirSync(path.join(ctx.root, 'src/assets/images')).filter((f) => kind.test(f)).sort() } catch { return [] }
}

async function settings(ctx, { changes } = {}) {
  const cfg = (await ctx.config.get('podcast')) || {}
  const todo = []
  for (const [key, value] of Object.entries(changes || {})) { // check them all before saving any
    if (!Object.hasOwn(SETTINGS, key)) throw fail(400, `"${key}" can't be changed here.`)
    if (key === 'limit' && !cfg.publish?.path) throw fail(400, "This site doesn't publish its own feed yet.")
    todo.push([SETTINGS[key].path, SETTINGS[key].clean(value, ctx, cfg)])
  }
  const files = new Set()
  // a feed without an owner is imported as `owner: null`, which has no room for a name
  if (todo.some(([p]) => p[1] === 'owner') && cfg.show && 'owner' in cfg.show && !cfg.show.owner) files.add((await ctx.config.set(['podcast', 'show', 'owner'], { name: cfg.show.author || '', email: '' })).file)
  for (const [keys, value] of todo) files.add((await ctx.config.set(['podcast', ...keys], value)).file)
  return { ok: true, files: [...files] }
}

export default {
  id: 'podcast',
  title: 'Podcast',
  description: 'Add an episode, see what is in the feed, change the show settings',
  icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5M7 17.5h6"/></svg>',
  page: new URL('./index.html', import.meta.url),
  assets: { 'list.css': new URL('../list.css', import.meta.url), 'list.js': new URL('../list.js', import.meta.url) },
  // the podcast themes' own modules count too, so a new show can start from either
  when: async (ctx) => (await ctx.config.uses('podcast')) || (await ctx.config.uses('coverStory')) || ctx.config.uses('dial'),
  api: {
    'GET state': (ctx) => state(ctx),
    'POST check': (ctx, body) => check(ctx, body),
    'POST add': (ctx, body) => add(ctx, body),
    'POST undo': (ctx, body) => undo(ctx, body),
    'POST settings': (ctx, body) => settings(ctx, body),
    'POST sync': (ctx) => sync(ctx),
    'POST start': (ctx, body) => start(ctx, body),
    'POST peek': (ctx, body) => peek(ctx, body),
    'POST import': (ctx, body) => bring(ctx, body),
    'POST connect': (ctx, body) => connect(ctx, body),
    'POST page': (ctx) => addPage(ctx),
    'POST feed-step': (ctx) => fixFeedStep(ctx),
  },
}
