// ============================================================
// podcast/feed.js — reads a podcast RSS feed into plain data for the
// podcast module. Plain JS with no dependencies on purpose: the sync
// script (podcast/sync.mjs) runs it in Node, and the module runs the
// same code in the browser for `live: true`, so there is one parser,
// not two that drift apart. No Vue, no Vite, no `@/` imports here.
//
//   parsePodcastFeed(xml, { maxEpisodes }) → { show, episodes, skipped }
//
// Show notes in feeds are HTML written by whoever runs the podcast host.
// They're cut down to a small, safe set of tags (sanitizeHtml) before
// anything renders them, so a feed can't put a script or an iframe on
// the client's site.
// ============================================================

// ── a small, forgiving XML reader ───────────────────────────
// Enough for RSS: elements, attributes, text, CDATA. Comments,
// processing instructions and DOCTYPEs are skipped. A stray closing tag
// is ignored rather than fatal — feeds in the wild aren't always valid.
const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
function decodeXml(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m
    }
    return XML_ENTITIES[e] ?? m // unknown names (&nbsp; in an HTML description) stay for the HTML step
  })
}

function parseAttrs(s) {
  const attrs = {}
  const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g
  let m
  while ((m = re.exec(s))) attrs[m[1]] = decodeXml(m[3] ?? m[4] ?? '')
  return attrs
}

export function parseXml(src) {
  const root = { name: '#root', attrs: {}, children: [], text: '' }
  const stack = [root]
  const top = () => stack[stack.length - 1]
  const n = src.length
  let i = 0
  while (i < n) {
    const lt = src.indexOf('<', i)
    if (lt === -1) { top().text += decodeXml(src.slice(i)); break }
    if (lt > i) top().text += decodeXml(src.slice(i, lt))

    if (src.startsWith('<![CDATA[', lt)) {
      const end = src.indexOf(']]>', lt + 9)
      top().text += src.slice(lt + 9, end < 0 ? n : end)
      i = end < 0 ? n : end + 3
      continue
    }
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4)
      i = end < 0 ? n : end + 3
      continue
    }
    if (src[lt + 1] === '?') {
      const end = src.indexOf('?>', lt + 2)
      i = end < 0 ? n : end + 2
      continue
    }
    if (src[lt + 1] === '!') { // <!DOCTYPE …> — may carry an [internal subset]
      let j = lt + 2, depth = 0
      for (; j < n; j++) {
        const c = src[j]
        if (c === '[') depth++
        else if (c === ']') depth--
        else if (c === '>' && depth <= 0) break
      }
      i = j + 1
      continue
    }

    // a tag — find its closing '>' outside quoted attribute values
    let j = lt + 1, quote = null
    for (; j < n; j++) {
      const c = src[j]
      if (quote) { if (c === quote) quote = null }
      else if (c === '"' || c === "'") quote = c
      else if (c === '>') break
    }
    const raw = src.slice(lt + 1, j)
    i = j + 1

    if (raw[0] === '/') {
      const name = raw.slice(1).trim()
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].name === name) { stack.length = k; break }
      }
      continue
    }
    const selfClosing = raw.endsWith('/')
    const body = selfClosing ? raw.slice(0, -1) : raw
    const m = /^[^\s/>]+/.exec(body)
    if (!m) continue
    const el = { name: m[0], attrs: parseAttrs(body.slice(m[0].length)), children: [], text: '' }
    top().children.push(el)
    if (!selfClosing) stack.push(el)
  }
  return root
}

// first child with any of these tag names (case-insensitive)
function child(el, ...names) {
  if (!el) return null
  const want = names.map((n) => n.toLowerCase())
  return el.children.find((c) => want.includes(c.name.toLowerCase())) || null
}
function children(el, name) {
  const want = name.toLowerCase()
  return el ? el.children.filter((c) => c.name.toLowerCase() === want) : []
}
// first non-empty text among these tags, in order of preference
function text(el, ...names) {
  for (const n of names) {
    const t = child(el, n)?.text.trim()
    if (t) return t
  }
  return ''
}
function find(el, name) {
  if (!el) return null
  for (const c of el.children) {
    if (c.name.toLowerCase() === name) return c
    const deep = find(c, name)
    if (deep) return deep
  }
  return null
}

// ── text helpers ────────────────────────────────────────────
const HTML_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘',
  rdquo: '”', ldquo: '“', hellip: '…', mdash: '—', ndash: '–', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•',
}
export function decodeHtml(s) {
  return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m
    }
    return HTML_ENTITIES[e.toLowerCase()] ?? m
  })
}

// ![what it shows](file.jpg) — an image in an episode's own show notes
const MD_IMAGE = /!\[([^\]]*)\]\(\s*([^()\s]+)\s*\)/g

// HTML (or plain text) → one line of plain text
export function plainText(html) {
  return decodeHtml(String(html || '')
    .replace(MD_IMAGE, ' ')
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|blockquote|section|article|tr|td|th)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')) // inline tags (a, strong, …) vanish without adding a space
    .replace(/\s+/g, ' ')
    .trim()
}

// cut at a word boundary, with an ellipsis
export function clip(s, max = 220) {
  if (!s || s.length <= max) return s || ''
  const cut = s.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,.;:!?—–-]+$/, '') + '…'
}

// Text going into HTML: escape markup, keep entities the feed already wrote.
const escapeText = (s) => s.replace(/&(?![#a-z0-9]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function safeHref(raw) {
  const href = decodeHtml(raw || '').replace(/[\u0000- \u007f]+/g, '')
  return /^(https?:|mailto:)/i.test(href) ? href : ''
}
const link = (href, label) => `<a href="${escapeAttr(href)}" target="_blank" rel="noopener nofollow">${label}</a>`

// ── show notes: a small, safe subset of HTML ────────────────
// Kept: paragraphs, line breaks, links (http/https/mailto only, opened in
// a new tab), bold/italic, lists, blockquotes. Headings become bold
// paragraphs so a feed's <h1> can't outrank the page's own headings.
// Every attribute except a link's href is dropped. Anything else — and
// the whole contents of script/style/iframe and friends — is removed.
// Plain-text notes become paragraphs, with bare URLs turned into links.
//
// Images are dropped, since a feed can use them to track visitors, unless
// `image(src)` is given: notes written for this site. It turns the src into
// { src, srcset? }, or null to leave the image out. Write them as
// ![what it shows](file.jpg) or <img src="file.jpg" alt="…">.
const KEEP = new Set(['p', 'br', 'a', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'blockquote'])
const AS_PARAGRAPH = new Set(['div', 'section', 'article'])
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|template|svg|math|noscript|textarea|select|button|form|head|title)\b[\s\S]*?<\/\1\s*>/gi

export function sanitizeHtml(input, { image } = {}) {
  if (!input) return ''
  const src = String(input)
  const img = (ref, alt) => {
    const found = image?.(ref)
    if (!found?.src) return ''
    const set = found.srcset ? ` srcset="${escapeAttr(found.srcset)}" sizes="(max-width: 900px) 100vw, 840px"` : ''
    return `<img src="${escapeAttr(found.src)}"${set} alt="${escapeAttr(alt)}" loading="lazy">`
  }

  if (!/<\/?[a-z][^>]*>/i.test(src)) {
    return src.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
      .map((p) => {
        // split on images and URLs first so the URL text itself is escaped exactly once
        const parts = p.split(/(!\[[^\]]*\]\(\s*[^()\s]+\s*\)|https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g)
        const html = parts.map((part, idx) => {
          const pic = part.startsWith('![') && [...part.matchAll(MD_IMAGE)][0]
          if (pic) return img(pic[2], pic[1])
          if (idx % 2 === 0) return escapeText(part)
          const href = safeHref(part)
          return href ? link(href, escapeText(part)) : escapeText(part)
        }).join('')
        return `<p>${html.replace(/\n/g, '<br>')}</p>`
      }).join('')
  }

  const cleaned = src.replace(/<!--[\s\S]*?-->/g, '').replace(DROP_WITH_CONTENT, '')
    .replace(MD_IMAGE, (m, alt, ref) => `<img src="${escapeAttr(ref)}" alt="${escapeAttr(alt)}">`)
  let out = ''
  let last = 0
  const links = [] // per open <a>: did it get a safe href? (an unsafe one is dropped, text kept)
  const tagRe = /<[^>]*>/g
  let m
  while ((m = tagRe.exec(cleaned))) {
    out += escapeText(cleaned.slice(last, m.index))
    last = tagRe.lastIndex
    const t = /^<\s*(\/)?\s*([a-z][a-z0-9]*)\b([^>]*)>$/i.exec(m[0])
    if (!t) continue
    const closing = !!t[1]
    const name = t[2].toLowerCase()
    if (name === 'img') {
      const attr = (a) => { const v = new RegExp(`\\b${a}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(t[3]); return v ? decodeHtml(v[1] ?? v[2] ?? v[3]) : '' }
      out += img(attr('src'), attr('alt'))
      continue
    }
    if (HEADINGS.has(name)) { out += closing ? '</strong></p>' : '<p><strong>'; continue }
    if (AS_PARAGRAPH.has(name)) { out += closing ? '</p>' : '<p>'; continue }
    if (!KEEP.has(name)) continue
    if (name === 'br') { out += '<br>'; continue }
    if (name === 'a') {
      if (closing) { if (links.pop()) out += '</a>'; continue }
      const h = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(t[3])
      const href = safeHref(h ? (h[1] ?? h[2] ?? h[3]) : '')
      links.push(!!href)
      if (href) out += `<a href="${escapeAttr(href)}" target="_blank" rel="noopener nofollow">`
      continue
    }
    if (closing) { out += `</${name}>`; continue }
    out += `<${name}>`
  }
  out += escapeText(cleaned.slice(last))
  // empty paragraphs left behind by dropped tags or <div><p> nesting
  // <div><p>…</p></div> would nest paragraphs; collapse, then drop empties
  return out
    .replace(/(<p>\s*)+<p>/g, '<p>').replace(/<\/p>(\s*<\/p>)+/g, '</p>')
    .replace(/<p>(\s|<br>|&nbsp;)*<\/p>/g, '').trim()
}

// ── durations ───────────────────────────────────────────────
// itunes:duration is '3723', '62:03' or '1:02:03' (sometimes with
// decimals). Returns whole seconds, or 0 when there's nothing usable.
export function parseDuration(v) {
  if (v == null || v === '') return 0
  if (typeof v === 'number') return Math.max(0, Math.round(v))
  const s = String(v).trim()
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s))
  const parts = s.split(':').map(Number)
  if (parts.length > 3 || parts.some((p) => !Number.isFinite(p))) return 0
  return Math.round(parts.reduce((acc, p) => acc * 60 + p, 0))
}

// 2895 → '48 min', 3840 → '1 hr 4 min', 40 → '1 min'
export function formatDuration(sec) {
  if (!sec) return ''
  const h = Math.floor(sec / 3600)
  const m = Math.max(1, Math.round((sec % 3600) / 60))
  if (!h) return `${m} min`
  return m === 60 ? `${h + 1} hr` : `${h} hr${sec % 3600 >= 30 ? ` ${m} min` : ''}`
}

// 3723 → 'PT1H2M3S' (schema.org)
export function isoDuration(sec) {
  if (!sec) return ''
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s ? `${s}S` : ''}`
}

// ── where a feed's snapshot lives ───────────────────────────
// One JSON file per feed URL in src/content/podcasts/, named after the
// URL so two podcasts on one site never collide. The short hash keeps
// names unique after the readable part is trimmed.
export function feedKey(url) {
  const s = String(url || '').trim()
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  const readable = s.replace(/^https?:\/\//i, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60)
  return `${readable || 'feed'}-${h.toString(36)}`
}

// ── the feed itself ─────────────────────────────────────────
const yes = (v) => /^(yes|true|explicit)$/i.test(String(v || '').trim())
const intOrNull = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : null }

function toIso(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr.trim())
  if (!Number.isNaN(d.getTime())) return d.toISOString()
  // 'Tue, 01 Dec 2026 05:00:00 EST' with an unknown zone name → drop the zone
  const d2 = new Date(dateStr.trim().replace(/\s+[A-Z]{2,5}$/, ''))
  return Number.isNaN(d2.getTime()) ? '' : d2.toISOString()
}

export function parsePodcastFeed(xml, { maxEpisodes = 100 } = {}) {
  const doc = parseXml(String(xml || '').replace(/^﻿/, ''))
  const channel = find(doc, 'channel')
  if (!channel) {
    const isAtom = !!find(doc, 'feed')
    throw new Error(isAtom
      ? "this is an Atom feed — podcast apps (and this module) use RSS. Ask the host for the podcast's RSS feed URL."
      : "no <channel> found — this doesn't look like an RSS feed. Check the URL opens the feed's XML, not the podcast's web page.")
  }

  const showImage = child(channel, 'itunes:image')?.attrs.href || text(child(channel, 'image'), 'url')
  const owner = child(channel, 'itunes:owner')
  // 'Comedy' or 'Comedy > Improv' — the nesting matters to Apple Podcasts
  const categories = [...new Set(children(channel, 'itunes:category').flatMap((c) => {
    const subs = children(c, 'itunes:category').map((x) => x.attrs.text).filter(Boolean)
    return subs.length ? subs.map((x) => `${c.attrs.text} > ${x}`) : [c.attrs.text]
  }).filter(Boolean))]
  const showNotes = text(channel, 'description', 'itunes:summary')

  const show = {
    title:       plainText(text(channel, 'title')),
    author:      plainText(text(channel, 'itunes:author', 'author', 'managingEditor') || text(owner, 'itunes:name')),
    description: plainText(showNotes),
    link:        safeHref(text(channel, 'link')) || '',
    image:       safeHref(showImage) || '',
    language:    text(channel, 'language'),
    categories,
    explicit:    yes(text(channel, 'itunes:explicit')),
    type:        text(channel, 'itunes:type') || 'episodic', // 'serial' → oldest first
    // kept for importing and republishing a feed — the module doesn't show these
    owner:       owner ? { name: plainText(text(owner, 'itunes:name')), email: text(owner, 'itunes:email') } : null,
    copyright:   plainText(text(channel, 'copyright')),
    selfUrl:     safeHref(children(channel, 'atom:link').find((l) => l.attrs.rel === 'self')?.attrs.href) || '',
    newFeedUrl:  safeHref(text(channel, 'itunes:new-feed-url')) || '',
    generator:   text(channel, 'generator'),
  }

  let skipped = 0
  const episodes = []
  for (const item of children(channel, 'item')) {
    const enclosure = child(item, 'enclosure')
    const url = safeHref(enclosure?.attrs.url)
    if (!url) { skipped++; continue } // no audio — a blog post in the feed, or a broken item
    const raw = text(item, 'content:encoded', 'description', 'itunes:summary')
    const notes = sanitizeHtml(raw)
    const title = plainText(text(item, 'title', 'itunes:title'))
    const guid = child(item, 'guid')
    const explicitTag = text(item, 'itunes:explicit')
    episodes.push({
      id:          guid?.text.trim() || url,
      guidIsPermaLink: guid ? guid.attrs.isPermaLink !== 'false' : false,
      title:       title || 'Untitled episode',
      date:        toIso(text(item, 'pubDate', 'dc:date')),
      audio:       { url, type: enclosure.attrs.type || '', length: intOrNull(enclosure.attrs.length) || 0 },
      duration:    parseDuration(text(item, 'itunes:duration')),
      season:      intOrNull(text(item, 'itunes:season')),
      episode:     intOrNull(text(item, 'itunes:episode')),
      episodeType: (text(item, 'itunes:episodeType') || 'full').toLowerCase(), // full | trailer | bonus
      image:       safeHref(child(item, 'itunes:image')?.attrs.href) || '',
      link:        safeHref(text(item, 'link')) || '',
      summary:     clip(plainText(text(item, 'itunes:subtitle') || raw), 240),
      notes,
      explicit:    explicitTag ? yes(explicitTag) : null, // null: not set, the show's setting applies
    })
  }

  episodes.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  return { show, episodes: maxEpisodes ? episodes.slice(0, maxEpisodes) : episodes, skipped, total: episodes.length }
}
