// ============================================================
// Tour dates tab for the dev toolbox (/__tools) — add shows, and mark one
// sold out, cancelled or postponed.
//
// Shown on a site that uses the tourDates module. Same rules as the Podcast
// tab: adding writes to src/config/ and isn't public until it's committed
// and published, and Undo works until the commit. One difference: an
// upcoming show's status can change, because that really happens after it's
// announced. Nothing else about it can, and past shows are locked.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'

const LIST = ['tourDates', 'shows']
const STATUSES = ['', 'on-sale', 'sold-out', 'cancelled', 'postponed', 'free']
const fail = (status, msg) => Object.assign(new Error(msg), { status })
const line = (v, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

// Real calendar days only: 2026-02-31 isn't one
function isDay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  const d = m && new Date(+m[1], +m[2] - 1, +m[3])
  return !!d && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]
}
// today on this computer, like the module decides it in the visitor's browser
function today() {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const isPast = (s) => (isDay(s.endDate || '') ? s.endDate : s.date || '') < today()
const images = (ctx) => { try { return fs.readdirSync(path.join(ctx.root, 'src/assets/images')).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort() } catch { return [] } }

async function state(ctx) {
  const cfg = (await ctx.config.get('tourDates')) || {}
  if (!Array.isArray(cfg.shows)) return { mode: 'none' }
  let listed = null, problem = ''
  try { listed = await ctx.config.items(LIST) } catch (err) { problem = err.message }
  const rows = (listed ? listed.items : cfg.shows.map((value) => ({ value }))).map(({ value: s, src, committed, published, canUndo }) => ({
    date: s.date || '', endDate: s.endDate || '', time: s.time || '', venue: s.venue || '', name: s.name || '',
    place: [s.city, s.region].filter(Boolean).join(', '), price: s.price || '', note: s.note || '',
    status: s.status || (s.ticketUrl ? 'on-sale' : ''), valid: isDay(s.date || ''), past: isPast(s),
    stage: committed === false ? 'new' : published === false ? 'waiting' : '',
    canUndo: !!canUndo, src,
  })).sort((a, b) => a.date.localeCompare(b.date))
  // the last show's region and so on are usually right for the next one
  const last = cfg.shows[0] || {}
  return { mode: 'own', file: listed?.file || '', problem, shows: rows, images: images(ctx), suggest: { region: last.region || '', country: last.country || '' } }
}

async function add(ctx, b = {}) {
  const s = Object.fromEntries(['date', 'endDate', 'time', 'venue', 'city', 'region', 'country', 'address', 'price', 'ticketUrl', 'status', 'image', 'note', 'name'].map((k) => [k, line(b[k], k === 'note' ? 1000 : 300)]))
  if (!isDay(s.date)) throw fail(400, 'Pick a date.')
  if (!s.venue) throw fail(400, 'Where is it? Give the place.')
  if (s.endDate && (!isDay(s.endDate) || s.endDate < s.date)) throw fail(400, 'The last day should be on or after the first.')
  if (s.ticketUrl && !/^https?:\/\/[^\s]+$/i.test(s.ticketUrl)) throw fail(400, 'The ticket link needs a full address (https://…).')
  if (!STATUSES.includes(s.status)) throw fail(400, 'No such status.')
  if (s.image && !images(ctx).includes(s.image)) throw fail(400, `${s.image} isn't in src/assets/images/.`)
  const cfg = (await ctx.config.get('tourDates')) || {}
  const same = (cfg.shows || []).find((x) => x.date === s.date && line(x.venue).toLowerCase() === s.venue.toLowerCase() && line(x.time).toLowerCase() === s.time.toLowerCase())
  if (same) throw fail(409, `${s.venue} on that date${s.time ? ` at ${s.time}` : ''} is already listed.`)
  if (s.endDate === s.date) s.endDate = ''
  const show = Object.fromEntries(Object.entries(s).filter(([, v]) => v))
  const saved = await ctx.config.addItem(LIST, show)
  ctx.log(`tour dates: added ${s.date} ${s.venue}`)
  return { ok: true, file: saved.file, past: isPast(show) }
}

async function status(ctx, { src, status: value } = {}) {
  if (!STATUSES.includes(value)) throw fail(400, 'No such status.')
  const { items } = await ctx.config.items(LIST)
  const item = items.find((i) => i.src === src)
  if (!item) throw fail(409, 'That show has changed since this page loaded. Reload and try again.')
  if (isPast(item.value)) throw fail(403, 'That show is over, so it is locked.')
  const r = await ctx.config.setInItem(LIST, src, 'status', value)
  ctx.log(`tour dates: ${item.value.date} ${item.value.venue || ''} is now ${value || 'without a status'}`)
  return { ok: true, file: r.file }
}

export default {
  id: 'tour-dates',
  title: 'Tour dates',
  description: 'Add a show, or mark one sold out, cancelled or postponed',
  icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="13" rx="1.8"/><path d="M3 8h14M7 2.5V5M13 2.5V5M7.5 12.5l1.8 1.8 3.4-3.6"/></svg>',
  page: new URL('./index.html', import.meta.url),
  assets: { 'list.css': new URL('../list.css', import.meta.url), 'list.js': new URL('../list.js', import.meta.url) },
  when: (ctx) => ctx.config.uses('tourDates'),
  api: {
    'GET state': (ctx) => state(ctx),
    'POST add': (ctx, body) => add(ctx, body),
    'POST undo': (ctx, body = {}) => ctx.config.undoItem(LIST, String(body.src ?? '')).then((r) => ({ ok: true, ...r })),
    'POST status': (ctx, body) => status(ctx, body),
  },
}
