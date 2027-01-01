// node --test test/
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { describe, parsePrice, parseStore } from '../modules/pro/shop/foxy.js'
import { hash, sign } from '../modules/pro/shop/sign.mjs'
import { findKey, prepare } from '../modules/pro/shop/prepare.mjs'
import { checkStore } from '../modules/pro/shop/check.mjs'

// From the tests of Foxy's own Node SDK (foxy-sdk, tests/backend/Signer.test.ts), key '1'
test("hashes match Foxy's published ones", () => {
  assert.equal(hash('1', 'ABC123', 'name', 'My Example Product'), 'dbaa042ec8018e342058417e058d7a479226976c7cb287664197fd67970c4715')
  assert.equal(hash('1', 'ABC123', 'name', '--OPEN--'), '3f2075135e3455131bd0d6ce8643551e9e2e43bc09dd0474fa3effbe4e588c9e')
})

test("hashes match the PHP helper in Foxy's docs, symbols included", (t) => {
  const values = ['Salt & Pepper', '12" vinyl', "Kid's tee", '<b>', 'Café ☕', 'medium{p+3}']
  const php = `$v=json_decode(stream_get_contents(STDIN)); echo json_encode(array_map(fn($x)=>hash_hmac('sha256', htmlspecialchars('abc123'.''.'name'.$x, ENT_COMPAT), 'k3y'), $v));`
  const r = spawnSync('php', ['-r', php], { input: JSON.stringify(values), encoding: 'utf8' })
  if (r.error) return t.skip('php is not installed')
  assert.deepEqual(JSON.parse(r.stdout), values.map((v) => hash('k3y', 'abc123', 'name', v)))
})

test('prices', () => {
  for (const [v, want] of [[28, '28.00'], ['$28', '28.00'], ['$1,480.50', '1480.50'], ['12.5', '12.50'], ['£9', '9.00'], [0, '0.00']]) assert.equal(parsePrice(v), want)
  for (const v of ['From $20', 'Call us', '', null, undefined, -4, '$1,48', '28 each', NaN]) assert.equal(parsePrice(v), null, String(v))
})

test('store addresses', () => {
  const want = { domain: 'my-shop.foxycart.com', cart: 'https://my-shop.foxycart.com/cart', loader: 'https://cdn.foxycart.com/my-shop/loader.js' }
  for (const v of ['my-shop', 'my-shop.foxycart.com', 'https://my-shop.foxycart.com/', 'My-Shop.foxycart.com']) assert.deepEqual(parseStore(v), want)
  assert.equal(parseStore('cart.example.com').loader, 'https://cdn.foxycart.com/cart.example.com/loader.js')
  for (const v of ['', null, 'my shop', 'a"b.com']) assert.equal(parseStore(v), null)
})

const mug = { slug: 'mug', name: 'Mug', price: '$28', options: [{ name: 'Mug size', values: ['Small', { label: 'Large', price: 4 }, { label: 'Tiny', price: -1.5 }] }], maxQuantity: 6 }

test('options, signed on the value', () => {
  const d = describe(mug)
  assert.deepEqual(d.choices[0].values.map((v) => v.value), ['Small', 'Large{p+4}', 'Tiny{p-1.5}'])
  const s = sign(d, 'k')
  assert.equal(s.choices[0].name, 'Mug_size')
  assert.equal(s.choices[0].values[1].value, `Large{p+4}||${hash('k', 'mug', 'Mug_size', 'Large{p+4}')}`)
  assert.match(s.quantity, /^quantity\|\|[0-9a-f]{64}\|\|open$/)
  assert.ok(s.fixed.every(([n]) => /^\w+\|\|[0-9a-f]{64}$/.test(n)))
})

test('items that would fail at Foxy are named', () => {
  const bad = (x) => describe({ ...mug, ...x }).problem
  assert.match(bad({ options: [{ name: 'Price', values: ['a'] }] }), /uses it for something else/)
  assert.match(bad({ options: [{ name: 'Size', values: ['a{p:1}'] }] }), /can't be empty or contain/)
  assert.match(bad({ options: [{ name: 'Size', values: [] }] }), /no choices/)
  assert.match(bad({ options: [{ name: 'Size', values: ['a'] }, { name: 'size', values: ['b'] }] }), /two options/)
  assert.match(bad({ code: 'a b' }), /its code/)
  assert.match(bad({ maxQuantity: 1.5 }), /whole number/)
  assert.equal(bad({}), undefined)
})

const site = (items) => ({ pages: [{ slug: 'shop', view: 'collection', itemSections: [{ module: 'itemHero', after: [{ module: 'addToCart' }] }], items }, { slug: 'team', view: 'collection', itemSections: [{ module: 'itemDetail' }], items: [{ slug: 'al', name: 'Al' }] }] })

test('prepare: problems stop a build, and nothing goes out unsigned by accident', () => {
  const ok = prepare({ site: site([mug]), settings: { store: 'x' }, key: 'k' })
  assert.deepEqual([ok.problems, ok.warnings, Object.keys(ok.products)], [[], [], ['shop/mug']])
  const noKey = prepare({ site: site([mug]), settings: { store: 'x' } })
  assert.match(noKey.problems[0], /FOXY_SECRET/)
  assert.equal(noKey.products['shop/mug'], null)
  const off = prepare({ site: site([mug]), settings: { store: 'x', signed: false } })
  assert.equal(off.products['shop/mug'].quantity, 'quantity')
  assert.match(off.warnings[0], /change a price/)
  assert.match(prepare({ site: site([mug, { ...mug, slug: 'mug2', code: 'mug' }]), settings: { store: 'x' }, key: 'k' }).problems[0], /same code/)
  assert.match(prepare({ site: site([{ ...mug, price: 'Call us' }]), settings: { store: 'x' }, key: 'k' }).warnings[0], /no price/)
  assert.match(prepare({ site: site([mug]) }).problems[0], /no shop settings/)
  assert.deepEqual(prepare({ site: { pages: [] } }).problems, [])
})

test('the key is refused from a file git keeps', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-'))
  assert.equal(findKey(dir, 'production', {}).key, '')
  fs.writeFileSync(path.join(dir, '.env.local'), 'A=1\nFOXY_SECRET="abc=="\n')
  assert.equal(findKey(dir, 'production', {}).key, 'abc==')
  fs.writeFileSync(path.join(dir, '.env.production'), 'FOXY_SECRET=abc\n')
  assert.match(findKey(dir, 'production', {}).problem, /git keeps/)
  fs.rmSync(dir, { recursive: true })
})

// How Foxy answered a real store with validation off is in `off` below
test('the connection check reads Foxy’s answers', async (t) => {
  const real = globalThis.fetch
  t.after(() => { globalThis.fetch = real })
  const answer = (fn) => { globalThis.fetch = async (url, o) => fn([...o.body], url) }
  const json = (o) => new Response(JSON.stringify({ items: [], messages: { errors: [], warnings: [], info: [] }, ...o }))
  const ask = (signed = true) => checkStore({ store: 'x', signed, key: signed ? 'k' : '' })
  const name = (f) => f.find(([k]) => k.startsWith('name'))[1]

  answer((f) => json({ items: [{ name: name(f) }] }))
  assert.match((await ask()).title, /prices are protected/)
  assert.match((await ask(false)).title, /aren't protected/)
  answer((f) => json({ custom_fields: Object.fromEntries(f.map(([k, value]) => [k, { value }])) }))
  assert.match((await ask()).title, /validation is off/)
  answer(() => new Response('<h1>Invalid signature</h1>'))
  assert.match((await ask()).title, /refused the signature/)
  answer((f) => (name(f).includes('&') ? new Response('Invalid signature') : json({ items: [{ name: name(f) }] })))
  assert.match((await ask()).title, /not for names with &/)
  answer(() => new Response('', { status: 503 }))
  assert.equal((await ask()).ok, null)
  answer(() => new Response('', { status: 404 }))
  assert.match((await ask()).title, /no store/)
  answer(() => { throw new TypeError('fetch failed') })
  assert.match((await ask()).title, /Couldn't reach/)
  assert.match((await checkStore({ store: 'x', signed: true, key: '' })).title, /key is missing/)
})
