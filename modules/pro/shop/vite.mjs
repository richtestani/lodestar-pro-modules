// ============================================================
// shop/vite.mjs — the shop's build step. It replaces shop/prepared.js with
// every product's cart fields, signed with the key in .env.local.
//
//   • build: anything that would make a button fail stops the build
//   • dev:   the same problems show on the page and in the terminal instead
//
// It also writes a small copy of each product's photo to /cart-images/, for
// the cart. The address is signed, so it can't be a file name that Vite
// changes with every build.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { findKey, KEY, prepare } from './prepare.mjs'

const FILE = '/src/modules/pro/shop/prepared.js'
const PHOTOS = ['src/assets/images', 'src/assets/placeholders']

export default function shop(root) {
  let isBuild, mode, server, siteUrl = '', key = '', sharp = null, result
  const photos = new Map() // code -> file
  const isPrepared = (id) => id.split('?')[0].replace(/\\/g, '/').endsWith(FILE)

  async function config() {
    if (server) return server.ssrLoadModule('/src/site.config.js')
    return import(pathToFileURL(path.join(root, 'src/site.config.js')).href)
  }

  function extraFor(page, item) {
    const url = siteUrl ? `${siteUrl}/${page.slug}/${item.slug}` : ''
    if (/^https:\/\//.test(item.image || '')) return { image: item.image, url }
    if (!isBuild || !siteUrl || !item.image || !/\.(jpe?g|png|webp|avif)$/i.test(item.image)) return {}
    const file = PHOTOS.map((d) => path.join(root, d, item.image)).find((f) => fs.existsSync(f))
    if (!file) return {}
    const code = String(item.code ?? item.slug)
    photos.set(code, file)
    return { image: `${siteUrl}/cart-images/${code}${sharp ? '.jpg' : path.extname(file).toLowerCase()}`, url }
  }

  async function run() {
    const { site, moduleDefaults = {} } = await config()
    const found = findKey(root, mode)
    key = found.key || ''
    photos.clear()
    return (result = prepare({ site, settings: moduleDefaults.shop, key, keyProblem: found.problem, extraFor }))
  }

  return {
    name: 'lodestar-pro-shop',
    enforce: 'pre',

    async configResolved(c) {
      isBuild = c.command === 'build'
      mode = c.mode
      const url = String(c.env.VITE_SITE_URL || '').replace(/\/+$/, '')
      siteUrl = /^https?:\/\//.test(url) && !/\/\/(www\.)?example\.com$/.test(url) ? url : ''
      try { sharp = (await import('sharp')).default } catch { /* photos are copied as they are */ }
    },

    async buildStart() {
      if (!isBuild) return
      const { problems, warnings, products } = await run()
      if (problems.length) this.error(`The shop isn't ready:\n${problems.map((p) => `  • ${p}`).join('\n')}`)
      for (const w of warnings) this.warn(w)
      const n = Object.keys(products).length
      if (n) this.info?.(`${n} cart button${n === 1 ? '' : 's'} ready`)
    },

    async load(id) {
      if (!isPrepared(id)) return null
      const { store, products, problems, warnings } = isBuild ? result : await run()
      if (!isBuild) for (const p of [...problems, ...warnings]) server?.config.logger.warn(`[shop] ${p}`)
      return `export const prepared = ${JSON.stringify({ store, products, problem: problems[0] || '' })}\n`
    },

    async generateBundle(_, bundle) {
      for (const [code, file] of photos) {
        const source = sharp ? await sharp(file).resize(360, 360, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer() : fs.readFileSync(file)
        this.emitFile({ type: 'asset', fileName: `cart-images/${code}${sharp ? '.jpg' : path.extname(file).toLowerCase()}`, source })
      }
      // The key must never be published, however it got in
      if (key) for (const [name, f] of Object.entries(bundle)) {
        if (String(f.code ?? f.source ?? '').includes(key)) this.error(`${KEY} ended up in ${name}. Nothing in src/ should mention it.`)
      }
    },

    // A server that sends a Content-Security-Policy has to allow Foxy
    closeBundle() {
      if (!isBuild || !result?.store || !Object.keys(result.products).length) return
      const host = `https://${result.store.domain}`
      console.log(`\n[shop] If your server sends a Content-Security-Policy (deploy/nginx.conf.txt does), it has to allow your store, or the cart is blocked. README → Shop → Your server has the lines for ${host}.\n`)
    },

    configureServer(s) {
      server = s
      const refresh = (file) => {
        const rel = path.relative(root, file).replace(/\\/g, '/')
        if (!rel.startsWith('src/config/') && !/^\.env(\.|$)/.test(rel)) return
        const graph = s.environments?.client?.moduleGraph || s.moduleGraph
        for (const mod of graph.getModulesByFile(path.join(root, FILE)) || []) graph.invalidateModule(mod)
      }
      for (const ev of ['add', 'change', 'unlink']) s.watcher.on(ev, refresh)
    },
  }
}
