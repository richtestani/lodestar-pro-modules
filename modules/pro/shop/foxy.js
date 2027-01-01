// ============================================================
// shop/foxy.js — turns a collection item into what Foxy's cart expects.
// Plain JS with no imports: the build (vite.mjs) and the browser both use
// it, so a button is never signed for one set of values and sent another.
//
// Foxy's rules: https://foxy.io/llms.txt (links, loader script) and
// https://wiki.foxycart.com/v/2.0/hmac_validation (signing).
// ============================================================

// 'my-shop' | 'my-shop.foxycart.com' | 'cart.example.com', with or without https://
export function parseStore(store) {
  const host = String(store ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  if (!host) return null
  const domain = host.includes('.') ? host : `${host}.foxycart.com`
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return null
  // the loader wants the subdomain alone for a foxycart.com store, the whole
  // address for a store on its own domain
  const id = domain.endsWith('.foxycart.com') ? domain.slice(0, -'.foxycart.com'.length) : domain
  return { domain, cart: `https://${domain}/cart`, loader: `https://cdn.foxycart.com/${id}/loader.js` }
}

// 28 | '28' | '$28' | '$1,480.50' -> '28.00'. Anything else isn't a price
// ('From $20', 'Call us'), so the item gets no button.
export function parsePrice(v) {
  const m = typeof v === 'number' ? [0, String(v)] : /^\s*[$£€]?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*$/.exec(String(v ?? ''))
  const n = m ? Number(m[1].replace(/,/g, '')) : NaN
  return Number.isFinite(n) && n >= 0 ? n.toFixed(2) : null
}

// Names Foxy gives a meaning of its own, so they can't be an option's name
const RESERVED = new Set(['name', 'price', 'code', 'parent_code', 'image', 'url', 'quantity', 'quantity_max', 'quantity_min', 'category', 'weight',
  'expires', 'length', 'width', 'height', 'cart', 'fcsid', 'empty', 'coupon', 'output', 'sub_token', 'sub_frequency', 'sub_startdate', 'sub_enddate',
  'redirect', 'callback', 'locale', 'template_set', 'discount_name', 'discount_price_amount', 'discount_price_percentage', 'discount_quantity_amount',
  'discount_quantity_percentage'])

// An item as form fields: { code, fixed: [[name, value]], choices: [{ label, name, values: [{ label, value }] }], maxQuantity }
// or { problem } when it can't be sold as written. `extra` is { image, url }, full addresses.
export function describe(item, extra = {}) {
  const price = parsePrice(item.price)
  if (price === null) return { noPrice: true }
  const code = String(item.code ?? item.slug ?? '')
  // spaces and symbols in a code are hashed differently by different Foxy tools
  if (!/^[A-Za-z0-9][\w.-]{0,199}$/.test(code)) return { problem: `its code "${code}" should be letters, numbers, dashes, dots and underscores only` }
  const name = String(item.name ?? '').trim()
  if (!name || name.length > 255) return { problem: 'its name should be 1 to 255 characters' }

  const fixed = [['name', name], ['code', code], ['price', price]]
  if (extra.image) {
    fixed.push(['image', extra.image])
    if (extra.url && extra.url.length <= 200) fixed.push(['url', extra.url]) // Foxy only uses it with an image
  }
  if (item.weight != null && item.weight !== '') {
    if (!(Number(item.weight) >= 0)) return { problem: `its weight "${item.weight}" isn't a number` }
    fixed.push(['weight', String(Number(item.weight))])
  }
  if (item.cartCategory) fixed.push(['category', String(item.cartCategory)])
  const max = item.maxQuantity == null ? null : Number(item.maxQuantity)
  if (max !== null) {
    if (!Number.isInteger(max) || max < 1) return { problem: `its maxQuantity "${item.maxQuantity}" should be a whole number` }
    fixed.push(['quantity_max', String(max)])
  }

  const choices = [], seen = new Set()
  for (const o of item.options || []) {
    const label = String(o?.name ?? '').trim()
    const field = label.replace(/ /g, '_') // how it arrives at Foxy, which shows it with spaces again
    if (!/^[A-Za-z]\w{0,99}$/.test(field)) return { problem: `its option "${label}" needs a name of letters, numbers and spaces` }
    if (RESERVED.has(field.toLowerCase())) return { problem: `"${label}" can't be an option's name, because Foxy uses it for something else` }
    if (seen.has(field.toLowerCase())) return { problem: `it has two options called "${label}"` }
    seen.add(field.toLowerCase())
    const values = []
    for (const v of o.values || []) {
      const text = String(typeof v === 'object' && v ? v.label ?? '' : v).trim()
      const add = typeof v === 'object' && v && v.price != null ? Number(v.price) : 0
      if (!text || /[{}|]/.test(text)) return { problem: `its ${label} choice "${text}" can't be empty or contain { } or |` }
      if (!Number.isFinite(add)) return { problem: `its ${label} choice "${text}" has a price that isn't a number` }
      // {p+3} makes this choice cost 3 more. The sign is always written out.
      values.push({ label: text, add, value: add ? `${text}{p${add < 0 ? '-' : '+'}${Math.abs(add)}}` : text, out: !!v?.soldOut })
    }
    if (!values.length) return { problem: `its option "${label}" has no choices` }
    choices.push({ label, name: field, values })
  }
  return { code, fixed, choices, maxQuantity: max }
}

// The same thing with nothing signed, for a store that has signing off
export const unsigned = (d) => ({ ...d, quantity: 'quantity' })
