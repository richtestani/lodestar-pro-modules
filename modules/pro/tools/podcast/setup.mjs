// ============================================================
// Podcast tab: getting a show started.
//
//   look()     what the site has so far, and what's in the way
//   start()    a new show with no episodes yet
//   peek()     reads a feed (or finds it from a site's address) and says
//              what's in it, without writing anything
//   bring()    copies that feed's show and episodes into the site
//   connect()  uses an episode list that's in the project but not connected
//
// All of them end up with the same files, the ones you'd write by hand:
//   src/config/modules/podcast.js   the show's settings
//   src/config/podcast/<show>.js    imported episodes (bring and connect)
//   src/config/index.js             one import, and `podcast` in moduleDefaults
//   src/config/pages/episodes.js    only if no page lists the episodes yet
//   package.json                    makes the feed after each build
//
// Nothing that's already there is replaced. If a step fails, the files it
// wrote are put back as they were.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { parseAst } from 'vite'
import { parsePodcastFeed } from '../../podcast/feed.js'
import { downloadArtwork, importPodcast, toModuleSource } from '../../podcast/import.mjs'

const INDEX = 'src/config/index.js'
const MODULE = 'src/config/modules/podcast.js'
const LISTS = 'src/config/podcast'
const FEED_SCRIPT = 'node src/modules/pro/podcast/publish.mjs production'
const DATA = ['feed', 'episodes', 'show', 'audioBase', 'publish', 'subscribe'] // belong in the sitewide settings
const UA = 'Lodestar podcast import (+https://github.com/richtestani/lodestar)'

const fail = (status, msg) => Object.assign(new Error(msg), { status })
const line = (v, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const isUrl = (s) => /^https?:\/\//i.test(s)
const abs = (ctx, f) => path.join(ctx.root, f)
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'podcast'
// JSON, with plain keys: how you'd write it by hand
const source = (v) => JSON.stringify(v, null, 2).replace(/^(\s*)"([a-z_$][\w$]*)":/gim, '$1$2:')

// ---- what's there ---------------------------------------------

async function site(ctx) {
  const { site, moduleDefaults = {} } = await ctx.server.ssrLoadModule('/src/site.config.js')
  const sections = []
  const look = (v, page) => {
    if (!v || typeof v !== 'object') return
    if (v.module === 'podcast') sections.push({ page: page.name || page.slug || 'Home', slug: page.slug || '', props: v.props || {} })
    for (const x of Object.values(v)) look(x, page)
  }
  look(site.homeSections, { name: 'Home', slug: '' })
  for (const p of site.pages || []) look([p.rows, p.sections], p)
  return { site, moduleDefaults, sections }
}

async function load(file) {
  return (await import(pathToFileURL(file).href + `?t=${fs.statSync(file).mtimeMs}`)).default
}

export async function look(ctx) {
  const { site: s, moduleDefaults, sections } = await site(ctx)
  const lists = []
  const dir = abs(ctx, LISTS)
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => /^[^.].*\.m?js$/.test(x)).sort() : []) {
    try {
      const d = await load(path.join(dir, f))
      if (Array.isArray(d?.episodes)) lists.push({ file: `${LISTS}/${f}`, title: d.show?.title || f, count: d.episodes.length })
    } catch { /* not a list, or half-typed */ }
  }
  let own = null
  if (fs.existsSync(abs(ctx, MODULE))) {
    try {
      const d = (await load(abs(ctx, MODULE))) || {}
      own = { file: MODULE, title: d.show?.title || '', count: Array.isArray(d.episodes) ? d.episodes.length : null, feed: d.feed || '' }
    } catch (err) { own = { file: MODULE, error: err.message } }
  }
  return {
    brand: s.brand?.name || '', connected: !!moduleDefaults.podcast, settingsFile: own, lists,
    feedHint: sections.map((x) => x.props.feed).find(Boolean) || '',
    hasPage: sections.some((x) => x.slug),
  }
}

// Settings left on a page win over the sitewide ones, which looks like the tab
// isn't working. -> lines to show
export const hasPage = async (ctx) => (await site(ctx)).sections.some((s) => s.slug)

export async function strays(ctx) {
  const { sections } = await site(ctx)
  return sections.map((s) => [s.page, DATA.filter((k) => k in s.props)]).filter(([, k]) => k.length)
    .map(([page, keys]) => `The podcast section on the ${page} page has its own ${keys.join(', ')}, which ${keys.length > 1 ? 'override' : 'overrides'} the settings here. Take ${keys.length > 1 ? 'them' : 'it'} out of that page's file in src/config/.`)
}

// ---- package.json: the feed has to be made after each build -----

export function makesFeed(ctx) {
  try { return Object.values(JSON.parse(fs.readFileSync(abs(ctx, 'package.json'), 'utf8')).scripts || {}).some((s) => s.includes('podcast/publish.mjs')) } catch { return true }
}
function addFeedStep(ctx, tx) {
  if (makesFeed(ctx)) return
  const text = fs.readFileSync(abs(ctx, 'package.json'), 'utf8')
  const pkg = JSON.parse(text)
  pkg.scripts ??= {}
  pkg.scripts.postbuild = pkg.scripts.postbuild ? `${pkg.scripts.postbuild} && ${FEED_SCRIPT}` : FEED_SCRIPT
  tx.write('package.json', JSON.stringify(pkg, null, text.match(/^([ \t]+)"/m)?.[1] || 2) + (text.endsWith('\n') ? '\n' : ''))
}
export function fixFeedStep(ctx) {
  const tx = transaction(ctx)
  addFeedStep(ctx, tx)
  return { ok: true, files: tx.files() }
}

// ---- writing several files, all or none ------------------------

function transaction(ctx) {
  const before = new Map()
  return {
    write(file, text) {
      const f = abs(ctx, file)
      if (!before.has(file)) before.set(file, fs.existsSync(f) ? fs.readFileSync(f) : null)
      fs.mkdirSync(path.dirname(f), { recursive: true })
      fs.writeFileSync(f, text)
    },
    created(file) { if (!before.has(file)) before.set(file, null) },
    files: () => [...before.keys()],
    rollback() {
      for (const [file, was] of before) {
        if (was === null) fs.rmSync(abs(ctx, file), { force: true })
        else fs.writeFileSync(abs(ctx, file), was)
      }
    },
  }
}

let busy = false
async function change(ctx, fn) {
  if (busy) throw fail(409, 'Still working on the last one.')
  busy = true
  const tx = transaction(ctx)
  try {
    const out = await fn(tx)
    // Vite would hand out the old config until its file watcher catches up
    for (const f of tx.files()) for (const env of Object.values(ctx.server.environments || {})) env.moduleGraph?.onFileChange(abs(ctx, f).split(path.sep).join('/'))
    ctx.log(`podcast: wrote ${tx.files().join(', ')}`)
    return { ok: true, files: tx.files(), ...out }
  } catch (err) {
    tx.rollback()
    throw err
  } finally { busy = false }
}

// ---- src/config/index.js ---------------------------------------

const exportOf = (ast, name) => ast.body.flatMap((n) => (n.type === 'ExportNamedDeclaration' ? n.declaration?.declarations || [] : [])).find((d) => d.id.name === name)?.init
const keyOf = (p) => p.key?.name ?? p.key?.value

// A name for an import that nothing else in the file uses
function freeName(code, name) {
  while (new RegExp(`\\b${name}\\b`).test(code.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''))) name += '_'
  return name
}

// Adds `podcast` to moduleDefaults and, when asked, a page to site.pages.
async function register(ctx, tx, { page }) {
  const file = abs(ctx, INDEX)
  const was = fs.readFileSync(file, 'utf8')
  const byHand = (what) => fail(422, `Couldn't add ${what} to ${INDEX}, because that file is set up differently. Add it by hand: see "The Podcast tab" in the lodestar-pro-modules README.`)
  let ast
  try { ast = parseAst(was) } catch (err) { throw fail(422, `${INDEX} has a syntax error: ${err.message}`) }
  const edits = [] // [position, text], put in from the end
  const imports = []

  const defaults = exportOf(ast, 'moduleDefaults')
  if (defaults?.type !== 'ObjectExpression') throw byHand('podcast')
  const addDefault = !defaults.properties.some((p) => keyOf(p) === 'podcast')
  if (addDefault) {
    const name = freeName(was, 'podcast')
    imports.push(`import ${name} from './modules/podcast.js'`)
    const entry = name === 'podcast' ? 'podcast' : `podcast: ${name}`
    const oneLine = !was.slice(defaults.start, defaults.end).includes('\n') && defaults.properties.length
    edits.push([defaults.start + 1, oneLine ? ` ${entry},` : `\n  ${entry},`])
  }
  if (page) {
    const pages = exportOf(ast, 'site')?.properties?.find((p) => keyOf(p) === 'pages')?.value
    if (pages?.type !== 'ArrayExpression' || !pages.elements.length) throw byHand('the episodes page')
    const name = freeName(was, 'episodesPage')
    imports.push(`import { page as ${name} } from './pages/${page}'`)
    edits.push([pages.elements[0].end, `, ${name}`]) // after Home
  }
  if (!edits.length) return
  const lastImport = ast.body.filter((n) => n.type === 'ImportDeclaration').at(-1)
  const at = lastImport ? (was.indexOf('\n', lastImport.end) + 1 || was.length) : 0 // past a comment on the same line
  edits.push([at, `${imports.join('\n')}\n`])
  let code = was
  for (const [pos, text] of edits.sort((a, b) => b[0] - a[0])) code = code.slice(0, pos) + text + code.slice(pos)
  tx.write(INDEX, code)

  // load both versions: nothing else may have changed
  const check = async (text, n) => {
    const copy = path.join(path.dirname(file), `.lodestar-check-${process.pid}-${Date.now()}-${n}.mjs`)
    try {
      fs.writeFileSync(copy, text)
      const m = await import(pathToFileURL(copy).href)
      return JSON.parse(JSON.stringify({ site: m.site, moduleDefaults: m.moduleDefaults }))
    } finally { fs.rmSync(copy, { force: true }) }
  }
  let a, b
  try { [a, b] = [await check(was, 1), await check(code, 2)] } catch (err) { throw fail(500, `Nothing was changed: ${INDEX} wouldn't load afterwards (${err.message}).`) }
  if (addDefault) delete b.moduleDefaults.podcast
  if (page) b.site.pages.splice(1, 1)
  if (!isDeepStrictEqual(a, b)) throw fail(500, `Nothing was changed: the edit to ${INDEX} would have altered something else. Add podcast to moduleDefaults by hand.`)
}

// A page for the full list, when the site has none
async function episodesPage(ctx, tx, title) {
  const { site: s, sections } = await site(ctx)
  const here = sections.find((x) => x.slug)
  if (here) return { slug: here.slug }
  const taken = new Set((s.pages || []).map((p) => p.slug))
  const slug = ['episodes', 'podcast', 'all-episodes'].find((x) => !taken.has(x) && !fs.existsSync(abs(ctx, `src/config/pages/${x}.js`)))
  if (!slug) return { slug: '' }
  tx.write(`src/config/pages/${slug}.js`, `// Every episode, with notes, search and sharing. The episodes come from
// src/config/modules/podcast.js.
export const page = ${source({
    slug, name: 'Episodes', view: 'rows',
    seo: { title: 'Episodes', description: `Every episode of ${title}.` },
    rows: [{ flush: true, modules: [{ module: 'podcast', props: { layout: 'list' } }] }],
  })}
`)
  return { slug, file: `${slug}.js` }
}

async function needsSetup(ctx) {
  const { moduleDefaults } = await site(ctx)
  if (moduleDefaults.podcast) throw fail(409, `${MODULE} is already connected.`)
}
function notThere(ctx, file) {
  if (fs.existsSync(abs(ctx, file))) throw fail(409, `${file} is already there, and it isn't replaced. Use it, or rename it first.`)
}
function feedAddress(v) {
  const p = '/' + line(v || '/feed/podcast', 200).replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+|\/+$/g, '')
  if (!/^\/[\w/-]+(\.(xml|rss))?$/.test(p)) throw fail(400, 'The feed address should be a plain path, like /feed/podcast.')
  return p
}

// ---- a new show -------------------------------------------------

export async function start(ctx, b = {}) {
  const title = line(b.title)
  if (!title) throw fail(400, 'What is the show called?')
  const email = line(b.email)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, "That email doesn't look right.")
  const audioBase = line(b.audioBase, 2000)
  if (audioBase && !isUrl(audioBase)) throw fail(400, 'Where the audio lives needs a full address (https://…).')
  const author = line(b.author) || title
  await needsSetup(ctx)
  notThere(ctx, MODULE)
  return change(ctx, async (tx) => {
    const page = await episodesPage(ctx, tx, title)
    tx.write(MODULE, `// The podcast: its settings and its episodes. Add episodes from the Podcast tab
// in /__tools, or here, newest first. Leave an episode's \`id\` alone once it's
// published: podcast apps tell episodes apart by it.
export default ${source({
      show: {
        title, author, description: String(b.description ?? '').trim().slice(0, 4000), image: '', language: 'en-US',
        categories: [line(b.category)].filter(Boolean), explicit: !!b.explicit, owner: { name: author, email },
      },
      ...(audioBase ? { audioBase: audioBase.replace(/\/*$/, '/') } : {}),
      publish: { path: '/feed/podcast', ...(page.slug ? { page: `/${page.slug}` } : {}) },
      subscribe: [],
      episodes: [],
    })}
`)
    await register(ctx, tx, { page: page.file })
    addFeedStep(ctx, tx)
    return { title }
  })
}

// ---- from a feed ------------------------------------------------

async function get(url) {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, text/html, */*' } })
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { http: res.status })
  return { text: await res.text(), url: res.url || url }
}
const why = (e) => (e.name === 'TimeoutError' ? 'it took too long' : e.http === 403 || e.http === 503 ? 'the site blocks automatic requests' : e.cause?.code || e.message)
function episodesIn(xml) {
  try {
    const p = parsePodcastFeed(xml, { maxEpisodes: 0 })
    return p.episodes.length ? p : null
  } catch { return null }
}

// A feed's own address, a WordPress site's, or a saved feed.xml in the project.
// From a site's address it finds two plugins' feeds, Seriously Simple Podcasting
// and PowerPress. Both use /feed/podcast, or ?feed=podcast on a site with plain
// links. Any other podcast works by giving the feed's own address.
const FEED_PATHS = ['/feed/podcast', '/?feed=podcast']
async function findFeed(ctx, input) {
  let given = line(input, 2000)
  if (!given) throw fail(400, 'Give the feed address, or just the site address.')
  const local = path.resolve(ctx.root, given)
  if (/\.(xml|rss)$/i.test(given) && !isUrl(given) && local.startsWith(ctx.root + path.sep) && fs.existsSync(local)) {
    const p = episodesIn(fs.readFileSync(local, 'utf8'))
    if (!p) throw fail(422, `${given} has no podcast episodes in it.`)
    return { source: local, shown: given, ...p }
  }
  if (!isUrl(given)) given = `https://${given}`
  let base
  try { base = new URL(given) } catch { throw fail(400, "That doesn't look like a web address.") }

  let first, blocked
  try { first = await get(base.href) } catch (e) { blocked = e }
  const direct = first && episodesIn(first.text)
  if (direct) return { source: first.url, shown: first.url, ...direct }

  // the address given was the site, not the feed
  for (const p of FEED_PATHS) {
    try {
      const r = await get(base.origin + p)
      const found = episodesIn(r.text)
      if (found) return { source: r.url, shown: r.url, ...found }
    } catch (e) { blocked ??= e }
  }
  throw fail(422, `No podcast feed found at ${base.host}${blocked ? ` (${why(blocked)})` : ''}. Try the feed's own address. If you can open the feed in a browser, save it as feed.xml in this project's folder and enter feed.xml here.`)
}

const KINDS = [[/seriously simple podcasting/i, 'Seriously Simple Podcasting'], [/powerpress|blubrry/i, 'PowerPress'], [/wordpress/i, 'WordPress']]
export async function peek(ctx, { url } = {}) {
  const f = await findFeed(ctx, url)
  const head = `${f.show.generator || ''}`
  const dates = f.episodes.map((e) => e.date).filter(Boolean).sort()
  return {
    url: f.shown, title: f.show.title, author: f.show.author, count: f.episodes.length,
    // WordPress lists only the newest few per page, and the import reads them all
    more: isUrl(f.source) && /wordpress|seriously simple/i.test(head), kind: KINDS.find(([re]) => re.test(head))?.[1] || '',
    newest: f.episodes.find((e) => e.date === dates.at(-1))?.title || '', from: dates[0] || '', to: dates.at(-1) || '', file: `${LISTS}/${slugify(f.show.title)}.js`,
  }
}

// Most episodes in one place ('https://bucket.s3…/')? Then list just file names.
function commonBase(episodes) {
  const counts = new Map()
  for (const e of episodes) {
    const dir = isUrl(e.audio) && !/[?#]/.test(e.audio) ? e.audio.slice(0, e.audio.lastIndexOf('/') + 1) : ''
    if (dir) counts.set(dir, (counts.get(dir) || 0) + 1)
  }
  const [dir, n] = [...counts].sort((a, b) => b[1] - a[1])[0] || []
  return n >= Math.max(1, episodes.length * 0.6) ? dir : ''
}

export function bring(ctx, { url } = {}) {
  return {
    async stream(write) {
      const end = (o) => write(`\n::done::${JSON.stringify(o)}\n`)
      try { end(await bringIn(ctx, url, (s) => write(`${s.trim()}\n`))) } catch (err) { end({ error: err.message }) }
    },
  }
}

async function bringIn(ctx, url, say) {
  const { moduleDefaults } = await site(ctx)
  const current = moduleDefaults.podcast
  const empty = current && Array.isArray(current.episodes) && !current.episodes.length && !current.feed
  if (current && !empty) throw fail(409, 'This site already has episodes, so a feed isn\'t imported over them.')

  const f = await findFeed(ctx, url)
  say(`Reading ${f.shown}`)
  const { data, report } = await importPodcast(f.source, { resolve: true, durations: true, log: say })
  const base = commonBase(data.episodes)
  if (base) for (const e of data.episodes) if (e.audio.startsWith(base)) e.audio = decodeURIComponent(e.audio.slice(base.length))
  let feedPath = '/feed/podcast'
  try { feedPath = feedAddress(data.feedPath) } catch { /* ?feed=podcast, a host's own address */ }

  const notes = []
  if (report.unresolved.length) notes.push(`${report.unresolved.length} audio file${report.unresolved.length === 1 ? " didn't answer and keeps its" : "s didn't answer and keep their"} old address, which stops working once the old site is gone: ${report.unresolved.slice(0, 5).map((x) => x.title).join('; ')}${report.unresolved.length > 5 ? '…' : ''}`)
  if (report.durations.failed.length) notes.push(`${report.durations.failed.length} episode${report.durations.failed.length === 1 ? ' has' : 's have'} no length that could be read.`)
  if (report.savedWordPressPage) notes.push('A saved WordPress feed holds one page only, usually the newest 10 to 50 episodes.')

  const name = slugify(data.show.title)
  const list = `${LISTS}/${name}.js`
  if (!empty) { notThere(ctx, MODULE); notThere(ctx, list) }

  const art = async (tx) => {
    if (!isUrl(data.show.image || '')) return
    say('Saving the show artwork')
    try {
      const dir = abs(ctx, 'src/assets/images')
      const had = new Set(fs.existsSync(dir) ? fs.readdirSync(dir) : [])
      let n = `podcast-${name}`
      while ([...had].some((x) => x.startsWith(`${n}.`))) n += '-new'
      const file = await downloadArtwork(data.show.image, dir, n)
      tx.created(`src/assets/images/${file}`)
      data.show.imageSource = data.show.image
      data.show.image = file
    } catch (e) { notes.push(`The show artwork couldn't be saved (${e.message}), so it's still linked from the old site.`) }
  }

  const out = await change(ctx, async (tx) => {
    await art(tx)
    const count = data.episodes.length
    if (empty) { // a show started here, with nothing in it yet: fill it in
      const show = { ...current.show, ...Object.fromEntries(Object.entries(data.show).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))) }
      await ctx.config.set(['podcast', 'show'], show)
      if (base) await ctx.config.set(['podcast', 'audioBase'], base)
      await ctx.config.set(['podcast', 'publish', 'path'], feedPath)
      await ctx.config.set(['podcast', 'episodes'], data.episodes)
      addFeedStep(ctx, tx)
      const page = await episodesPage(ctx, tx, show.title)
      await register(ctx, tx, { page: page.file })
      if (page.slug) await ctx.config.set(['podcast', 'publish', 'page'], `/${page.slug}`)
      return { count }
    }
    const page = await episodesPage(ctx, tx, data.show.title)
    const { importedFrom, importedAt, show, episodes } = data
    tx.write(list, toModuleSource({ importedFrom, importedAt, show, ...(base ? { audioBase: base } : {}), episodes }))
    tx.write(MODULE, settingsFile(name, { path: feedPath, ...(page.slug ? { page: `/${page.slug}` } : {}) }))
    await register(ctx, tx, { page: page.file })
    addFeedStep(ctx, tx)
    return { count }
  })
  return { ...out, title: data.show.title, feedPath, audioBase: base, notes }
}

const settingsFile = (list, publish) => `// The podcast's settings. The episodes are in ../podcast/${list}.js; add new ones
// from the Podcast tab in /__tools.
import imported from '../podcast/${list}.js'

export default {
  ...imported,
  publish: { path: '${publish.path}'${publish.page ? `, page: '${publish.page}'` : ''} },
  subscribe: [],
}
`

// Every show needs a page for the full list: 'Show notes' and the feed link to it
export async function addPage(ctx) {
  const { moduleDefaults } = await site(ctx)
  return change(ctx, async (tx) => {
    const page = await episodesPage(ctx, tx, moduleDefaults.podcast?.show?.title || 'the podcast')
    if (!page.file) throw fail(409, 'There is already a page for the episodes.')
    await register(ctx, tx, { page: page.file })
    await ctx.config.set(['podcast', 'publish', 'page'], `/${page.slug}`)
  })
}

// ---- a list that's already in the project -----------------------

export async function connect(ctx, { file } = {}) {
  // connected, but the settings have no episode list
  if (file === 'empty') return { ok: true, files: [(await ctx.config.set(['podcast', 'episodes'], [])).file] }
  await needsSetup(ctx)
  const found = await look(ctx)
  if (file === MODULE && found.settingsFile && !found.settingsFile.error) {
    return change(ctx, async (tx) => {
      const page = await episodesPage(ctx, tx, found.settingsFile.title || found.brand)
      await register(ctx, tx, { page: page.file })
      addFeedStep(ctx, tx)
    })
  }
  const list = found.lists.find((l) => l.file === file)
  if (!list) throw fail(404, 'That file has no episode list.')
  notThere(ctx, MODULE)
  const data = await load(abs(ctx, file))
  let feedPath = '/feed/podcast'
  try { feedPath = feedAddress(data.feedPath) } catch { /* keep the usual one */ }
  return change(ctx, async (tx) => {
    const page = await episodesPage(ctx, tx, list.title)
    tx.write(MODULE, settingsFile(path.basename(file).replace(/\.js$/, ''), { path: feedPath, ...(page.slug ? { page: `/${page.slug}` } : {}) }))
    await register(ctx, tx, { page: page.file })
    addFeedStep(ctx, tx)
  })
}
