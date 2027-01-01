// ============================================================
// shop/useCart.js — the store, and the shopper's cart in it.
//
//   const { shop, count, productFor } = useCart()
//
//   shop        { store, problem }; store is null when there's no shop
//   count       how many things are in the cart, kept up to date by Foxy
//   productFor  ('shop', 'mug') -> the fields its button sends, or null
//
// Foxy's own script does the rest: it turns a button or cart link into its
// side cart. Until it has loaded, or if it's blocked, both still work and go
// to the store's cart page.
// ============================================================
import { onMounted, readonly, ref } from 'vue'
import { moduleDefaults, site } from '@/site.config.js'
import { prepared } from './prepared.js'
import { describe, parseStore, unsigned } from './foxy.js'

// Without the build step nothing can be signed, so only an unsigned store works
function byHand() {
  const settings = moduleDefaults.shop
  if (!settings) return { store: null, products: {}, problem: '' }
  if (settings.signed !== false) return { store: parseStore(settings.store), products: {}, problem: 'Signed buttons need a LodeStar newer than 0.8.1. Run npm run update, or set signed: false in the shop settings.' }
  const products = {}
  for (const page of site.pages.filter((p) => p.view === 'collection')) {
    for (const item of page.items || []) {
      const d = describe(item)
      if (d.fixed) products[`${page.slug}/${item.slug}`] = unsigned(d)
    }
  }
  return { store: parseStore(settings.store), products, problem: '' }
}

const shop = prepared || byHand()
const count = ref(0)
const refused = ref('') // dev only: why the last item didn't go in
let loaded = false

function load() {
  // not while prerendering, or Foxy's cart would be saved into every page
  if (loaded || !shop.store || navigator.webdriver) return
  loaded = true
  const FC = (window.FC = window.FC || {})
  const before = FC.onLoad
  FC.onLoad = () => {
    before?.()
    const update = () => { count.value = Number(window.FC?.json?.item_count) || 0 }
    // With validation off, Foxy takes a signed field for a note on the order
    // and adds nothing, with no error. Say so while the site is being built.
    if (import.meta.env.DEV) window.FC.client.on('cart-submit.done', () => {
      const json = window.FC?.json || {}
      const notes = Object.keys(json.custom_fields || {}).some((k) => /\|\|[0-9a-f]{64}/.test(k))
      refused.value = notes && (Number(json.item_count) || 0) <= count.value ? "Foxy didn't add this item, because cart validation is off in the store. Turn it on in Foxy's admin, or set signed: false in the shop settings." : ''
    })
    for (const ev of ['ready', 'render', 'cart-submit', 'cart-update', 'cart-item-quantity-update', 'cart-item-remove', 'sidecart-hide']) {
      window.FC.client.on(`${ev}.done`, update)
    }
  }
  const s = document.createElement('script')
  s.src = shop.store.loader
  s.async = true
  document.head.append(s)
}

export function useCart() {
  onMounted(load)
  return {
    shop,
    count: readonly(count),
    refused: readonly(refused),
    productFor: (page, slug) => shop.products[`${page}/${slug}`] || null,
  }
}
