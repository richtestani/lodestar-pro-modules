// ============================================================
// shop/check.mjs — asks Foxy to put a test item in an empty cart, and works out
// from its answer whether the address, the key and the store's cart validation
// agree. It runs on your computer, not in the browser. Nothing is ordered: the
// cart belongs to a visitor that doesn't exist.
//
// How Foxy answers, as JSON (output=json):
//   validation on, good signature   the item is in `items`
//   validation off, signed fields   `items` is empty and the fields turn up in
//                                   `custom_fields` under their signed names
//   anything refused                an error, as JSON or as a page
// ============================================================
import { describe, parseStore, unsigned } from './foxy.js'
import { sign } from './sign.mjs'

const text = (s) => String(s ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

// Foxy may set a cookie and send us on, so redirects are followed by hand, with
// the cookies, and never to another address.
async function ask(url, body) {
  const jar = new Map(), home = new URL(url).host
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(url, {
      method: body ? 'POST' : 'GET', body, redirect: 'manual', signal: AbortSignal.timeout(20000),
      headers: { Accept: 'application/json, text/html', 'User-Agent': 'LodeStar shop check', ...(jar.size ? { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}) },
    })
    for (const c of res.headers.getSetCookie()) { const m = /^([^=;]+)=([^;]*)/.exec(c); if (m) jar.set(m[1], m[2]) }
    const to = res.status >= 300 && res.status < 400 && res.headers.get('location')
    if (!to) return { status: res.status, text: await res.text() }
    const next = new URL(to, url)
    if (next.host !== home || next.protocol !== 'https:') return { status: res.status, text: '', away: next.host }
    next.searchParams.set('output', 'json')
    url = next.href
    if (res.status !== 307 && res.status !== 308) body = undefined
  }
  return { status: 0, text: '' }
}

// -> { result: 'added' | 'off' | 'refused' | 'missing' | 'unreachable' | 'unclear', detail }
async function tryItem(store, name, key) {
  const d = describe({ slug: 'lodestar-check', name, price: 1 })
  const f = key ? sign(d, key) : unsigned(d)
  let r
  try {
    r = await ask(store.cart, new URLSearchParams([...f.fixed, [f.quantity, '1'], ['output', 'json']]))
  } catch (e) { return { result: 'unreachable', detail: e.name === 'TimeoutError' ? 'it took too long' : e.cause?.code || e.message } }
  let json = null
  try { json = JSON.parse(r.text) } catch { /* a page */ }
  if (json && typeof json === 'object') {
    const said = text([json.messages?.errors, json.messages?.warnings].flat(3).filter(Boolean).map((m) => (typeof m === 'string' ? m : m.message || JSON.stringify(m))).join(' ')).slice(0, 300)
    const got = Object.values(json.items || {})
    if (got.length) return { result: 'added', detail: got[0]?.name === name ? '' : `it's called "${got[0]?.name}" in the cart` }
    if (Object.keys(json.custom_fields || {}).some((k) => /\|\|[0-9a-f]{64}/.test(k))) return { result: 'off', detail: '' }
    return { result: said ? 'refused' : 'unclear', detail: said }
  }
  const said = text(r.text).slice(0, 300)
  if (r.status === 404) return { result: 'missing', detail: '' }
  if (r.away) return { result: 'unclear', detail: `it sent the check on to ${r.away}` }
  if ([403, 429].includes(r.status) || r.status >= 500) return { result: 'unclear', detail: `it answered with HTTP ${r.status}` }
  return { result: /valid|sign|hmac|secur|tamper|encrypt/i.test(said) ? 'refused' : 'unclear', detail: said }
}

// -> { ok: true | false | null, title, text }, null when it can't tell
export async function checkStore({ store: address, signed, key }) {
  const store = parseStore(address)
  if (!store) return { ok: false, title: "The store address doesn't look right", text: 'Use the one from Foxy, like my-shop.foxycart.com.' }
  if (signed && !key) return { ok: false, title: 'The signing key is missing', text: 'Put it in .env.local first. The steps are above.' }
  const said = (r) => (r.detail ? ` Foxy said: "${r.detail}"` : '')
  const r = await tryItem(store, 'LodeStar check', signed ? key : '')
  if (r.result === 'unreachable') return { ok: false, title: `Couldn't reach ${store.domain}`, text: `Check the address and your internet connection (${r.detail}).` }
  if (r.result === 'missing') return { ok: false, title: `There's no store at ${store.domain}`, text: 'Check the address in Foxy.' }
  if (r.result === 'unclear') return { ok: null, title: "Couldn't tell from Foxy's answer", text: `Add something to the cart on the site instead, and see if it arrives.${r.detail ? ` What came back: ${r.detail}` : ''}` }
  if (r.result === 'off') return { ok: false, title: 'Cart validation is off in Foxy', text: 'The address is right, but Foxy isn\'t checking signatures, so nothing gets into the cart. Turn cart validation on in Foxy\'s admin, and click the check button beside it: the setting isn\'t saved until you do.' }
  if (r.result === 'refused') {
    return signed
      ? { ok: false, title: "Foxy refused the signature", text: `The key in .env.local is probably not this store's. Copy it again from the cart validation setting in Foxy. Foxy can list other keys too, and only that one works here.${said(r)}` }
      : { ok: false, title: 'Foxy refused the item', text: `Cart validation is probably on in Foxy, so the buttons have to be signed. Turn on "Signed buttons" here.${said(r)}` }
  }
  if (!signed) return { ok: true, title: 'Connected, but prices aren\'t protected', text: 'A test item went into the cart. Anyone could change a price before adding an item, so turn on signed buttons before you take real orders.' }
  // Foxy's own tools disagree about how to sign these, so it's worth a look
  const s = await tryItem(store, 'Check & "check"', key)
  if (s.result === 'refused') return { ok: false, title: 'Connected, but not for names with & or quotes', text: `A plain name works, and one with & or " in it was refused. Leave them out of product names for now, and report this.${said(s)}` }
  return { ok: true, title: 'Connected, and prices are protected', text: s.result === 'added' ? 'Foxy accepted a signed test item, and one with & and quotes in its name.' : 'Foxy accepted a signed test item.' }
}
