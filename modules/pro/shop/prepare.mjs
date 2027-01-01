// ============================================================
// shop/prepare.mjs — works out every product's cart button from the site's
// config. Used by the build step (vite.mjs) and the tests.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { describe, parseStore, unsigned } from './foxy.js'
import { sign } from './sign.mjs'

export const KEY = 'FOXY_SECRET'
const DOCS = "See lodestar-pro-modules' README → Shop."

// Does a module sit anywhere in these sections?
export function uses(sections, name, seen = new Set()) {
  if (!sections || typeof sections !== 'object' || seen.has(sections)) return false
  seen.add(sections)
  return sections.module === name || Object.values(sections).some((v) => uses(v, name, seen))
}

export const sellingPages = (site) => (site.pages || []).filter((p) => p.view === 'collection' && uses(p.itemSections, 'addToCart'))

// The key from .env.local (or the computer's own environment), refusing one
// that's in a file git keeps.
export function findKey(root, mode, env = process.env) {
  const read = (file) => {
    const f = path.join(root, file)
    const m = fs.existsSync(f) && fs.readFileSync(f, 'utf8').match(new RegExp(`^\\s*(?:export\\s+)?${KEY}\\s*=\\s*(.*?)\\s*$`, 'm'))
    return m ? m[1].replace(/^(['"])(.*)\1$/, '$2') : ''
  }
  const exposed = [`.env.${mode}`, '.env.production', '.env.staging', '.env.development'].find((f) => read(f))
  if (exposed) return { problem: `${KEY} is in ${exposed}, which git keeps. Move it to .env.local. If that file was ever pushed, make a new key in Foxy too.` }
  return { key: read(`.env.${mode}.local`) || read('.env.local') || read('.env') || (env[KEY] || '').trim() }
}

// -> { store, products: { 'shop/mug': fields }, problems: [], warnings: [] }
// `extraFor(page, item)` gives the { image, url } to show in the cart.
export function prepare({ site, settings, key = '', keyProblem = '', extraFor = () => ({}) }) {
  const problems = [], warnings = [], products = {}
  const pages = sellingPages(site)
  if (!settings) {
    if (pages.length) problems.push(`/${pages[0].slug} uses addToCart, but there are no shop settings. ${DOCS}`)
    return { store: null, products, problems, warnings }
  }
  const store = parseStore(settings.store)
  if (!store) problems.push(settings.store ? `The store address "${settings.store}" doesn't look right. Use the one from Foxy, like my-shop.foxycart.com.` : 'The shop settings have no store address, like my-shop.foxycart.com.')
  if (settings.provider && settings.provider !== 'foxy') problems.push(`provider "${settings.provider}" isn't supported. Only foxy is.`)
  const signed = settings.signed !== false
  if (signed && keyProblem) problems.push(keyProblem)
  else if (signed && !key) problems.push(`Signed buttons are on, but there's no ${KEY} in .env.local. Copy the store's secret key there, or set signed: false in the shop settings.`)
  if (!signed) warnings.push("Signed buttons are off, so a shopper could change a price before it's added to the cart.")

  const codes = new Map()
  for (const page of pages) {
    for (const item of page.items || []) {
      const at = `${page.slug}/${item.slug}`
      const d = describe(item, extraFor(page, item))
      if (d.noPrice) { warnings.push(`/${at} has no price that can be charged (${JSON.stringify(item.price ?? '')}), so it has no cart button.`); continue }
      if (d.problem) { problems.push(`/${at}: ${d.problem}.`); continue }
      if (codes.has(d.code)) { problems.push(`/${at} and /${codes.get(d.code)} have the same code, "${d.code}". Give one of them its own.`); continue }
      codes.set(d.code, at)
      products[at] = signed ? (key && !keyProblem ? sign(d, key) : null) : unsigned(d)
    }
  }
  return { store, products, problems, warnings }
}
