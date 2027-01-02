// ============================================================
// Shop tab for the dev toolbox (/__tools) — set up a shop, connect it to Foxy,
// add products and change them.
//
// Always shown once this package is installed, because it's also how a site
// gets its shop. `shop: false` in moduleDefaults hides it.
//
// Products are kept where you'd write them by hand: in the items of a
// collection page whose itemSections include addToCart. Saving writes there,
// isn't public until it's committed and published, and Undo takes back a
// product added here until the commit. Unlike an episode, a product can be
// changed later: prices and stock do change. Its address (slug) can't.
//
// The signing key is never sent to the page, only whether there is one.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { describe, parsePrice, parseStore } from '../../shop/foxy.js'
import { findKey, prepare, sellingPages, uses } from '../../shop/prepare.mjs'
import { checkStore } from '../../shop/check.mjs'
import { abs, changeFiles, fail, registerIn, source } from '../project.mjs'

const MODULE = 'src/config/modules/shop.js'
const INDEX = 'src/config/index.js'
const IMAGES = 'src/assets/images'
const line = (v, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// Categories with pages of their own came with LodeStar 0.11.0. null before that.
const core = (ctx) => (fs.existsSync(abs(ctx, 'src/collections/core.js')) ? import(pathToFileURL(abs(ctx, 'src/collections/core.js')).href) : null)

const loaded = (ctx) => ctx.server.ssrLoadModule('/src/site.config.js')
const isCollection = (p) => p?.view === 'collection' && p.slug && Array.isArray(p.itemSections)
const images = (ctx, dir = IMAGES) => { try { return fs.readdirSync(abs(ctx, dir)).filter((f) => /\.(jpe?g|png|webp|avif|svg)$/i.test(f)).sort() } catch { return [] } }

// ---- choices, as one line of text: "Small, Large +$4, XL +$6 (sold out)" ----

function readValues(textLine) {
  return String(textLine ?? '').split(',').map((s) => line(s)).filter(Boolean).map((s) => {
    let label = s, price, soldOut = false
    label = label.replace(/\s*\(sold out\)$/i, () => { soldOut = true; return '' })
    label = label.replace(/\s+(?:\+\s*[$£€]?|[-−]\s*[$£€])\s*(\d+(?:\.\d{1,2})?)$/, (m, n) => { price = /^\s*\+/.test(m) ? Number(n) : -Number(n); return '' })
    return price || soldOut ? { label, ...(price ? { price } : {}), ...(soldOut ? { soldOut } : {}) } : label
  })
}
const writeValues = (values) => values.map((v) => (typeof v === 'object' && v ? `${v.label}${v.price ? ` ${v.price < 0 ? '-' : '+'}$${Number.isInteger(v.price) ? Math.abs(v.price) : Math.abs(v.price).toFixed(2)}` : ''}${v.soldOut ? ' (sold out)' : ''}` : String(v))).join(', ')
const readOptions = (rows) => (Array.isArray(rows) ? rows : []).slice(0, 20).map((o) => ({ name: line(o?.name, 100), values: readValues(o?.values) })).filter((o) => o.name || o.values.length)
// null when the config has something this one-line form can't hold
function writeOptions(options = []) {
  const rows = (options || []).map((o) => ({ name: String(o?.name ?? ''), values: writeValues(o?.values || []) }))
  const clean = (options || []).map((o) => ({ name: o?.name, values: (o?.values || []).map((v) => (typeof v === 'object' && v && !v.price && !v.soldOut ? v.label : v)) }))
  const norm = (list) => JSON.stringify(list.map((o) => [o.name, (o.values || []).map((v) => (typeof v === 'object' && v ? [v.label, v.price || 0, !!v.soldOut] : [String(v), 0, false]))]))
  return norm(readOptions(rows)) === norm(clean) ? rows : null
}

// ---- what's there -------------------------------------------

function pictureOf(ctx, item, have) {
  const f = item.image || ''
  if (!f) return 'none'
  if (/^https?:\/\//.test(f)) return 'ok'
  if (have.has(f)) return 'ok'
  return fs.existsSync(abs(ctx, `src/assets/placeholders/${f}`)) ? 'placeholder' : 'missing'
}

// Files of the shop with changes that aren't committed. Empty without git.
function changed(ctx, files) {
  const r = spawnSync('git', ['status', '--porcelain', '-z', '--untracked-files=all', '--', ...files], { cwd: ctx.root, encoding: 'utf8' })
  if (r.status !== 0) return []
  const top = spawnSync('git', ['rev-parse', '--show-prefix'], { cwd: ctx.root, encoding: 'utf8' }).stdout.trim()
  return r.stdout.split('\0').filter((l) => /^.. /.test(l)).map((l) => l.slice(3)).map((f) => (top && f.startsWith(top) ? f.slice(top.length) : f))
}

async function state(ctx) {
  if (typeof ctx.config.onPage !== 'function') return { mode: 'old' }
  const { site, moduleDefaults = {} } = await loaded(ctx)
  const settings = moduleDefaults.shop || null
  const shops = sellingPages(site)
  const pages = (site.pages || []).filter(isCollection)
  const others = pages.filter((p) => !shops.includes(p)).map((p) => ({ slug: p.slug, name: p.name || p.slug, count: (p.items || []).length }))
  const found = findKey(ctx.root, ctx.server.config.mode)
  const base = { brand: site.brand?.name || '', others, shops: [], settings: null, hasKey: !!found.key, keyProblem: found.problem || '' }
  if (!shops.length || !settings) return { ...base, mode: 'none', store: settings?.store || '', selling: shops.map((p) => p.name || p.slug) }

  const pics = images(ctx), have = new Set(pics), files = new Set([MODULE, INDEX])
  const cats = await core(ctx)
  const report = prepare({ site, settings, key: found.key, keyProblem: found.problem })
  for (const page of shops) {
    let listed = null, problem = ''
    try { listed = await ctx.config.items(ctx.config.onPage(page.slug, 'items')) } catch (err) { problem = err.message }
    if (listed) files.add(listed.file)
    base.shops.push({
      slug: page.slug, name: page.name || page.slug, file: listed?.file || '', problem,
      // null: this LodeStar doesn't have them
      categories: cats && { on: !!page.categories, declined: page.categories === false, list: cats.categoriesOf({ ...page, categories: page.categories || true }).map((c) => ({ name: c.name, slug: c.slug, description: c.description || '', count: c.items.length })) },
      products: (listed ? listed.items : (page.items || []).map((value) => ({ value }))).map(({ value: it, src, committed, published, canUndo }) => {
        const d = describe(it)
        if (committed === false && have.has(it.image)) files.add(`${IMAGES}/${it.image}`)
        return {
          slug: it.slug || '', name: it.name || it.slug || '', price: it.price ?? '', category: [it.category ?? []].flat().join(', '), image: it.image || '', picture: pictureOf(ctx, it, have),
          description: Array.isArray(it.description) ? it.description.join('\n\n') : it.description || '', options: writeOptions(it.options), choices: (it.options || []).map((o) => o.name).join(', '),
          maxQuantity: it.maxQuantity ?? '', soldOut: !!it.soldOut, problem: d.noPrice ? "Its price isn't an amount, so it can't be bought" : d.problem ? `Can't be bought: ${d.problem}` : '',
          stage: committed === false ? 'new' : published === false ? 'waiting' : '', canUndo: !!canUndo, src,
        }
      }),
    })
  }
  return {
    ...base, mode: 'shop', images: pics, problems: report.problems.filter((p) => p !== found.problem && !/FOXY_SECRET/.test(p)),
    settings: { store: settings.store || '', signed: settings.signed !== false, domain: report.store?.domain || '', cart: report.store ? `${report.store.cart}?cart=view` : '' },
    categories: [...new Set(shops.flatMap((p) => (p.items || []).flatMap((i) => i.category ?? []).concat((Array.isArray(p.categories) ? p.categories : []).map((c) => c?.name || c))).filter(Boolean))].sort(),
    pending: changed(ctx, [...files]),
  }
}

// ---- setting up ----------------------------------------------

const storeAddress = (v) => {
  const store = parseStore(line(v))
  if (!store) throw fail(400, 'Give the store address from Foxy, like my-shop.foxycart.com.')
  return store.domain
}
// Where the button goes: after the product's heading and photo
function withButton(sections) {
  const out = [...(sections || [])]
  const i = out.findIndex((s) => s.module === 'itemHero')
  out.splice(i + 1, 0, { module: 'addToCart' })
  return out
}
const loadPage = async (file) => (await import(pathToFileURL(file).href + `?t=${fs.statSync(file).mtimeMs}`)).page

async function setup(ctx, { store, from } = {}) {
  const { site, moduleDefaults = {} } = await loaded(ctx)
  const shops = sellingPages(site)
  const existing = from ? (site.pages || []).find((p) => isCollection(p) && p.slug === from) : null
  if (from && !existing) throw fail(404, "That page isn't there any more. Reload and try again.")
  // settings that are already on disk are kept, whether or not they're connected
  const own = fs.existsSync(abs(ctx, MODULE))
  const address = moduleDefaults.shop && !store ? null : storeAddress(store)
  let slug = existing?.slug || shops[0]?.slug
  const out = await changeFiles(ctx, 'shop', async (tx) => {
    let page
    if (!own && !moduleDefaults.shop) {
      tx.write(MODULE, `// The shop's settings. The key that signs the buttons goes in .env.local as
// FOXY_SECRET, never here: see the Shop tab in /__tools.
export default ${source({ store: address, signed: true })}
`)
    }
    if (!slug) {
      const taken = new Set((site.pages || []).map((p) => p.slug))
      for (const name of ['shop', 'store', 'products']) {
        const file = abs(ctx, `src/config/pages/${name}.js`)
        if (taken.has(name)) continue
        if (fs.existsSync(file)) { // written by hand, but not in index.js yet
          const p = await loadPage(file).catch(() => null)
          if (!isCollection(p) || taken.has(p.slug)) continue
          slug = p.slug
        } else {
          slug = name
          tx.write(`src/config/pages/${name}.js`, `// The shop: one page that lists everything, and a page for each product. Add
// products from the Shop tab in /__tools, or here.
export const page = ${source({
            slug: name, name: name[0].toUpperCase() + name.slice(1), view: 'collection',
            seo: { title: 'Shop', description: `Shop ${site.brand?.name || 'our products'} online.` },
            categories: true,
            indexSections: [{ module: 'collectionGrid', props: { title: 'Shop' } }],
            itemSections: [{ module: 'itemHero' }, { module: 'addToCart' }, { module: 'itemDetail' }],
            items: [],
          })}
`)
        }
        page = `${name}.js`
        break
      }
      if (!page) throw fail(409, 'This site already has pages called shop, store and products. Choose one of them to sell from.')
    }
    await registerIn(ctx, tx, { key: 'shop', page, pageName: 'shopPage', readme: 'Shop' })
  })
  // these two use the config editor, which checks each change by itself
  if (own || moduleDefaults.shop) { if (address) await ctx.config.set(['shop', 'store'], address) }
  const now = (await loaded(ctx)).site.pages.find((p) => p.slug === slug)
  if (now && !uses(now.itemSections, 'addToCart')) await ctx.config.set(ctx.config.onPage(slug, 'itemSections'), withButton(now.itemSections))
  return { ...out, slug }
}

async function saveSettings(ctx, { store, signed } = {}) {
  const now = (await loaded(ctx)).moduleDefaults?.shop
  if (!now) throw fail(409, 'This site has no shop settings yet.')
  const address = storeAddress(store)
  if (address !== parseStore(now.store)?.domain) await ctx.config.set(['shop', 'store'], address)
  if (!!signed !== (now.signed !== false)) await ctx.config.set(['shop', 'signed'], !!signed)
  return { ok: true }
}

async function check(ctx) {
  const s = (await loaded(ctx)).moduleDefaults?.shop
  if (!s) throw fail(409, 'This site has no shop settings yet.')
  const { key, problem } = findKey(ctx.root, ctx.server.config.mode)
  const signed = s.signed !== false
  if (signed && problem) return { ok: false, title: 'The signing key is in the wrong file', text: problem }
  const r = await checkStore({ store: s.store, signed, key })
  ctx.log(`shop: ${r.title.toLowerCase()}`)
  return r
}

// ---- products ------------------------------------------------

async function shopPage(ctx, slug) {
  const { site } = await loaded(ctx)
  const shops = sellingPages(site)
  const page = shops.find((p) => p.slug === slug)
  if (!page) throw fail(404, "That shop page isn't there any more. Reload and try again.")
  return { page, shops, list: ctx.config.onPage(page.slug, 'items') }
}

// The form's fields as config values. A field that wasn't sent is left out.
function fields(ctx, b, page, photo, was = {}) {
  const out = {}
  if ('name' in b) { out.name = line(b.name, 255); if (!out.name) throw fail(400, 'What is the product called?') }
  if ('price' in b) {
    const p = parsePrice(line(b.price))
    if (p === null) throw fail(400, 'Give the price as an amount, like 28 or 28.50.')
    const sign = /^\s*([$£€])/.exec(line(b.price))?.[1] || [was, ...(page.items || [])].map((i) => /^\s*([$£€])/.exec(String(i.price ?? ''))?.[1]).find(Boolean) || '$'
    out.price = sign + Number(p).toLocaleString('en-US', { minimumFractionDigits: /\.00$/.test(p) ? 0 : 2, maximumFractionDigits: 2 })
  }
  if ('category' in b) { // commas for more than one
    const names = [...new Set(String(b.category ?? '').split(',').map((s) => line(s, 100)).filter(Boolean))]
    out.category = names.length > 1 ? names : names[0] || ''
  }
  if ('image' in b && !photo) {
    out.image = line(b.image)
    const known = !out.image || images(ctx).includes(out.image) || (page.items || []).some((i) => i.image === out.image)
    if (!known) throw fail(400, `${out.image} isn't in ${IMAGES}/.`)
  }
  if ('description' in b) {
    const parts = String(b.description ?? '').trim().slice(0, 8000).split(/\n\s*\n/).map((s) => line(s, 8000)).filter(Boolean)
    out.description = parts.length > 1 ? parts : parts[0] || ''
  }
  if ('options' in b) {
    out.options = readOptions(b.options)
    for (const o of out.options) {
      if (!o.name) throw fail(400, 'Give each option a name, like Size.')
      if (!o.values.length) throw fail(400, `Give ${o.name} at least one choice.`)
      const labels = o.values.map((v) => (v.label ?? v).toLowerCase())
      if (new Set(labels).size !== labels.length) throw fail(400, `${o.name} has the same choice twice.`)
    }
  }
  if ('maxQuantity' in b) {
    const n = line(b.maxQuantity)
    if (n && !/^[1-9]\d{0,5}$/.test(n)) throw fail(400, 'The most per order should be a whole number, or blank.')
    out.maxQuantity = n ? Number(n) : null
  }
  if ('soldOut' in b) out.soldOut = !!b.soldOut
  return out
}

const codeOf = (i) => String(i.code ?? i.slug)
function sellable(item, { shops, page }, self) {
  const d = describe(item)
  if (d.problem) throw fail(400, `That can't be sold as it is: ${d.problem}.`)
  const twin = shops.flatMap((p) => (p.items || []).filter((i) => !(p === page && i.slug === self)).map((i) => [p, i])).find(([, i]) => codeOf(i) === codeOf(item))
  if (twin) throw fail(409, `${twin[1].name || twin[1].slug} already has the code "${codeOf(item)}".`)
}

// A photo chosen in the page, already made smaller there
const KINDS = { 'image/jpeg': ['.jpg', (b) => b[0] === 0xff && b[1] === 0xd8], 'image/png': ['.png', (b) => b.subarray(1, 4).toString('latin1') === 'PNG'], 'image/webp': ['.webp', (b) => b.subarray(8, 12).toString('latin1') === 'WEBP'] }
function readPhoto(photo) {
  if (!photo) return null
  const [ext, looksRight] = KINDS[photo.type] || []
  const data = Buffer.from(String(photo.data || ''), 'base64')
  if (!ext || data.length < 100 || !looksRight(data)) throw fail(400, "That photo couldn't be read. Try a JPG, PNG or WebP.")
  return { ext, data }
}
function savePhoto(ctx, photo, slug) {
  const have = new Set([...images(ctx), ...images(ctx, 'src/assets/placeholders')].map((f) => f.replace(/\.\w+$/, '').toLowerCase()))
  let name = slug
  for (let n = 2; have.has(name); n++) name = `${slug}-${n}`
  const file = name + photo.ext
  fs.mkdirSync(abs(ctx, IMAGES), { recursive: true })
  fs.writeFileSync(abs(ctx, `${IMAGES}/${file}`), photo.data, { flag: 'wx' })
  return file
}
// Saves the photo, then the product. If the product can't be saved, no photo is left behind.
async function withPhoto(ctx, photo, slug, save) {
  const file = photo && savePhoto(ctx, photo, slug)
  try { return await save(file) } catch (err) {
    if (file) fs.rmSync(abs(ctx, `${IMAGES}/${file}`), { force: true })
    throw err
  }
}

async function add(ctx, b = {}) {
  const shop = await shopPage(ctx, b.page), { page, list } = shop
  const photo = readPhoto(b.photo)
  const v = fields(ctx, { name: '', price: '', ...b.product }, page, photo)
  const code = line(b.product?.code, 200)
  const slug = slugify(v.name)
  if (!slug) throw fail(400, 'The name needs some letters or numbers, for its web address.')
  if ((page.items || []).some((i) => i.slug === slug)) throw fail(409, `There's already a product at /${page.slug}/${slug}. Give this one a slightly different name.`)
  const item = { slug, name: v.name, price: v.price }
  for (const k of ['category', 'image', 'description', 'options', 'maxQuantity', 'soldOut']) if (v[k] && v[k].length !== 0) item[k] = v[k]
  if (code && code !== slug) item.code = code
  sellable(item, shop)
  await withPhoto(ctx, photo, slug, (file) => {
    const { name, price, category, ...rest } = item
    return ctx.config.addItem(list, file ? { slug, name, price, ...(category ? { category } : {}), ...rest, image: file } : item)
  })
  ctx.log(`shop: added ${v.name}`)
  return { ok: true, slug }
}

async function edit(ctx, b = {}) {
  const shop = await shopPage(ctx, b.page), { page, list } = shop
  const photo = readPhoto(b.photo)
  const { items } = await ctx.config.items(list)
  const item = items.find((i) => i.src === b.src)
  if (!item) throw fail(409, 'That product has changed since this page loaded. Reload and try again.')
  const was = item.value
  const v = fields(ctx, b.product || {}, page, photo, was)
  if ('category' in v && line(b.product.category) === line([was.category ?? []].flat().join(', '))) delete v.category // one with a comma in its name stays whole
  if ('price' in v && parsePrice(was.price) === parsePrice(v.price)) delete v.price // keep how it was written
  if (v.options && writeOptions(was.options) && same(readOptions(writeOptions(was.options)), v.options)) delete v.options
  if ('description' in v && same([was.description ?? ''].flat(), [v.description].flat())) delete v.description
  // what's new, without adding empty settings that were never there
  const next = Object.entries(v).filter(([k, x]) => !same(was[k], x) && !(was[k] == null && (!x || x.length === 0)))
  if (!next.length && !photo) return { ok: true, same: true }
  const only = next.length === 1 && next[0][0] === 'soldOut'
  if (!only) sellable({ ...was, ...Object.fromEntries(next) }, shop, was.slug)
  let src = b.src
  await withPhoto(ctx, photo, was.slug, async (file) => {
    if (file) next.push(['image', file])
    for (const [k, x] of next) ({ src } = await ctx.config.setInItem(list, src, k, x))
  })
  ctx.log(`shop: changed ${was.name || was.slug} (${next.map(([k]) => k).join(', ')})`)
  return { ok: true }
}

// ---- categories -----------------------------------------------

// The whole list at once, in order: [{ was, name, slug, description }]. `was` is
// the name it had, so a renamed one takes its products along. Its address stays
// the same unless that was changed too.
async function saveCategories(ctx, b = {}) {
  const lib = await core(ctx)
  if (!lib) throw fail(409, 'Category pages need LodeStar 0.11.0 or newer. Run npm run update.')
  const { page, list } = await shopPage(ctx, b.page)
  const field = page.categoryField || 'category'
  const now = lib.categoriesOf({ ...page, categories: page.categories || true })
  const given = Array.isArray(page.categories) ? page.categories.filter((c) => c && typeof c === 'object') : []
  const rows = (Array.isArray(b.list) ? b.list : []).slice(0, 200).map((r) => ({ was: line(r?.was, 100), name: line(r?.name, 100), slug: line(r?.slug, 100).toLowerCase(), description: line(r?.description, 500) }))
  for (const r of rows) {
    if (!r.name) throw fail(400, 'Give every category a name.')
    if (r.name.includes(',')) throw fail(400, `"${r.name}" can't have a comma in it.`)
    if (!r.slug) r.slug = lib.slugify(r.name)
    if (!/^[a-z0-9][a-z0-9-]*$/.test(r.slug)) throw fail(400, `The address for ${r.name} should be lowercase letters, numbers and dashes.`)
    if (r.was && !now.some((c) => c.name === r.was)) throw fail(409, 'The categories have changed since this page loaded. Reload and try again.')
  }
  const names = rows.map((r) => r.name.toLowerCase())
  const twice = rows.find((r, i) => names.indexOf(r.name.toLowerCase()) !== i)
  if (twice) throw fail(400, `There are two categories called ${twice.name}.`)
  const gone = now.find((c) => c.items.length && !rows.some((r) => r.was === c.name))
  if (gone) throw fail(409, `${gone.name} still has ${gone.items.length} product${gone.items.length === 1 ? '' : 's'} in it. Move them first.`)

  const renamed = new Map(rows.filter((r) => r.was && r.was !== r.name).map((r) => [r.was, r.name]))
  const moved = (v) => { const out = [v ?? []].flat().map((n) => renamed.get(n) || n); return Array.isArray(v) ? out : out[0] }
  const next = rows.map((r) => {
    const old = given.find((c) => c.name === r.was) || {} // keeps its seo and image
    const out = { ...old, name: r.name, slug: r.slug, description: r.description }
    if (out.slug === lib.slugify(r.name)) delete out.slug
    if (!out.description) delete out.description
    return Object.keys(out).length === 1 ? out.name : out
  })
  const problem = lib.categoryProblems({ ...page, categories: next, items: (page.items || []).map((i) => ({ ...i, [field]: moved(i[field]) })) })[0]
  if (problem) throw fail(409, `${problem.replace(/^collection "[^"]*": /, '').replace('an item', 'a product').replace(/\bslug\b/g, 'address')}.`)

  if (!same(page.categories, next)) await ctx.config.set(ctx.config.onPage(page.slug, 'categories'), next)
  let count = 0
  if (renamed.size) {
    for (const { slug } of page.items || []) {
      const item = (await ctx.config.items(list)).items.find((i) => i.value.slug === slug)
      const to = item && moved(item.value[field])
      if (item && !same(to, item.value[field])) { await ctx.config.setInItem(list, item.src, field, to); count++ }
    }
  }
  ctx.log(`shop: saved ${next.length} categories${count ? `, ${count} products moved` : ''}`)
  return { ok: true, moved: count }
}

export default {
  id: 'shop',
  title: 'Shop',
  description: 'Set up the shop, add products, change prices and stock',
  icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h12l-1 10H5L4 7Z"/><path d="M7 9V5.5a3 3 0 0 1 6 0V9"/></svg>',
  page: new URL('./index.html', import.meta.url),
  assets: { 'list.css': new URL('../list.css', import.meta.url), 'list.js': new URL('../list.js', import.meta.url) },
  when: async (ctx) => (await ctx.config.get('shop')) !== false,
  api: {
    'GET state': (ctx) => state(ctx),
    'POST setup': (ctx, body) => setup(ctx, body),
    'POST settings': (ctx, body) => saveSettings(ctx, body),
    'POST check': (ctx) => check(ctx),
    'POST add': (ctx, body) => add(ctx, body),
    'POST edit': (ctx, body) => edit(ctx, body),
    'POST categories': (ctx, body) => saveCategories(ctx, body),
    'POST undo': async (ctx, b = {}) => ({ ok: true, ...(await ctx.config.undoItem((await shopPage(ctx, b.page)).list, String(b.src ?? ''))) }),
  },
}
