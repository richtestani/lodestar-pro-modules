# lodestar-pro-modules

Premium modules and nav styles for [Lodestar](https://github.com/richtestani/lodestar).
Kept out of the base repo so every client site starts lean by default —
this only exists in a project once you install it there.

**v0.12.0 · requires lodestar >= 0.2.0** (section motion needs the newer SectionRenderer hook) — see `CHANGELOG.md` for release notes.

## What's in here

- **`parallax` module** (`modules/pro/ParallaxModule.vue`) — full-bleed
  section whose background scroll-shifts against the foreground copy. Same
  prop shape as the base `hero` module, plus `speed` (0–1, default 0.35).
  Respects `prefers-reduced-motion`.
- **`chart` module** (`modules/pro/ChartModule.vue`) — presentation-style
  charts: a big headline number, label and a bar, line, donut or pie chart
  that animates in. One chart or several in a row. See below.
- **`tourDates` module** (`modules/pro/TourDatesModule.vue`) — a
  performer's show listing with month grouping, ticket links, status
  badges, a compact "next shows" layout and `MusicEvent` structured
  data. See below.
- **`untangle` module** (`modules/pro/UntangleModule.vue`) — a
  fidget-able before/after of a messy tech stack. Tools jiggle in a
  tangled web visitors can drag and fling; "Analyze" merges the redundant
  ones, drops the dead ones and settles the rest into clean lanes. See
  below.
- **`chartHero` module** (`modules/pro/ChartHeroModule.vue`) — a dark,
  full-width hero with a floating chart card: bars grow in on load, a
  trend line draws across them, stage labels line up under the bars.
  Gradient background, optional photo, grid texture and orbit rings.
  See below.
- **`assessment` module** (`modules/pro/AssessmentModule.vue`) — a
  multi-step questionnaire, one question per screen, scored in the
  browser into an overall maturity level plus a bar and takeaway per
  area. Optional lead capture via Formspree. No backend. See below.
- **`addToCart` module** (`modules/pro/AddToCartModule.vue`) — sells a
  collection's items through Foxy (FoxyCart), with signed buttons and a cart
  link in the nav bar. See Shop below.
- **`podcast` module** (`modules/pro/PodcastModule.vue`) — a podcast's
  show header, featured latest episode and episode list from its RSS
  feed, with play buttons, show notes, search, a season filter and
  `PodcastSeries` structured data, and a Share button per episode
  (link, copy, share sheet, social networks, "start at" a moment).
  Episodes are saved at build time by `podcast/sync.mjs`, so they're in
  the prerendered HTML. See below.
- **Section motion** (`components/pro/SectionMotion.vue`) — every
  top-level page section reveals as it scrolls into view, with optional
  item stagger and full-screen-height sections. Applies to all modules
  automatically; configured once in `config/motion.js`. See below.
- **`mega` nav** (`components/pro/MegaNav.vue`) — top-level nav links can
  carry a `children` array, rendered as a full-width dropdown panel on
  desktop and an inline accordion in the mobile drawer. Eight built-in
  looks (`megaPreset`), each adjustable one option at a time. See below.

The pro themes (lowlight, solara, vector and concourse) and the modules built
for them are in their own package,
[lodestar-pro-themes](https://github.com/richtestani/lodestar-pro-themes). The
two install side by side. If a site already uses one of those themes, install
that package before updating this one; the installer stops if you forget.

## Installing into a project

With `npm run dev` running in the site, open `/__tools`, go to **Add-ons** and
press **Install**. Or, from inside this repo:
```
node install.mjs /path/to/your-lodestar-project
```
Both copy `modules/pro/` and `components/pro/` into the target project's `src/`. No further wiring needed — Lodestar's `modules/registry.js` and
`App.vue` each check for these via `import.meta.glob` and pick them up
automatically once they exist.

Prefer to do it by hand, or don't want to clone this repo separately each
time:
```
git clone <this repo url> /tmp/lodestar-pro
cp -r /tmp/lodestar-pro/modules/pro     your-project/src/modules/pro
cp -r /tmp/lodestar-pro/components/pro  your-project/src/components/pro
```

(If you'd rather track this as a git submodule instead of a one-time copy,
that works too — add it at, say, `.lodestar-pro/` in the project, then
symlink or copy the two folders in from there. A plain copy is simpler for
a one-person shop and avoids submodule footguns, so that's the default here.)

## Using it

```js
// site.config.js
homeSections: [
  { module: 'parallax', props: {
      eyebrow: 'Featured', title: 'A moment worth pausing on.',
      image: 'featured.jpg', speed: 0.35,
  }},
  // ...
],
nav: {
  style: 'mega',
  trigger:    'click',   // 'click' | 'hover' — hover only applies when overlay is true
  overlay:    true,      // true = panel floats over the page; false = pushes content down inline
  megaLayout: 'wide',    // 'wide' | 'stacked'
  megaPreset: 'classic', // look — see "Mega nav looks" below
  hoverBg:    '#f4efe6', // shared with the base nav styles too — optional
  hoverText:  '#c0392b',
  links: [
    // grouped — headed columns, for when a menu genuinely needs it
    { label: 'Our Collection', to: '/collection', icon: 'sofa.svg', children: [
      { heading: 'Couches', links: [
        { label: 'Sofa', to: '/collection/sofa' },
        { label: 'Love Seat', to: '/collection/loveseat' },
        { label: 'Ottoman', to: '/collection/ottoman' },
        { label: 'Recliner', to: '/collection/recliner' },
      ]},
      { heading: 'Tables', links: [
        { label: 'Kitchen', to: '/collection/kitchen' },
        { label: 'Dining', to: '/collection/dining' },
        { label: 'Bedside', to: '/collection/bedside' },
      ]},
    ]},
    // flat — just a plain list, no headings
    { label: 'Shop', to: '/shop', children: [
      { label: 'Tableware', to: '/shop/tableware' },
      { label: 'Linens',    to: '/shop/linens' },
    ]},
    { label: 'About', to: '/about' },
  ],
},
```

**Flat vs. grouped is a per-link choice, not automatic** — a link's `children`
is either a plain array of `{ label, to, icon }` (flat, no headings), or an
array of `{ heading?, links: [...] }` (grouped into headed columns/sections).
Use grouped only where it earns its keep — a big catalog with real
categories (the furniture example above), not a 3-item dropdown.

**Icons** work on any link, top-level or nested — `icon: 'filename.svg'`,
resolved through the same `src/assets/images/` resolver as module images.
`nav.iconPosition` (`'left'` | `'right'`) controls where they sit, globally.

**`trigger: 'hover'`** is a CSS-only reveal and only takes effect when
`overlay: true` — with `overlay: false` the panel pushes page content down,
which is a bad experience to trigger by accidental mouse movement, so that
combination always behaves as click regardless of `trigger`. Mobile always
uses tap, regardless of either setting.

If `site.config.js` references `parallax` or `mega` without this package
installed, `npm run build` in the lodestar project fails with a clear
message rather than shipping a page with a silently-missing section or a
silently-downgraded nav — see `scripts/prerender.mjs` in the base repo. In
dev (`npm run dev`), a mega/not-installed mismatch also shows a red banner
on the page itself, not just a console warning, since that build-time check
doesn't run under `npm run dev`.

## Mega nav looks

Pick a starting look with `megaPreset`, then override any single option.

| `megaPreset` | What it looks like |
|---|---|
| `classic` (default) | Rounded panel centered under the parent, links highlight as soft chips |
| `flush` | Square panel, links run edge to edge, grouped columns split by hairlines |
| `tabbed` | Open parent fills with the accent color; the panel hangs off it with a matching top edge |
| `underline` | No fills: an accent bar under the top link, an accent underline on drop links |
| `sidebar` | Flush links with an accent stripe on the left edge on hover |
| `store` | Full-width panel, columns aligned to the page content (classic retail mega menu) |
| `dark` | Dark bar and panel (the theme's `--surface-2`), pill-shaped top links |
| `brand` | Bar in `--primary`, panel in `--primary-2`, white text |

```js
// config/nav.js
nav: {
  style: 'mega',
  megaPreset: 'tabbed',
  // any of these override the preset, one at a time:
  colorway:   'light',   // 'light' | 'tinted' | 'dark' | 'brand'
  corners:    'square',  // 'rounded' | 'square' | 'pill'
  dropStyle:  'flush',   // 'inset' | 'flush' | 'bar' | 'underline'
  topStyle:   'tab',     // 'plain' | 'underline' | 'pill' | 'tab'
  panelAlign: 'start',   // 'center' | 'start' | 'full'
  highlight:  'fill',    // 'fill' (tinted background) | 'text' (color only)

  // colors, all optional (any CSS color):
  hoverBg:    '#f4efe6', // highlight background — top links AND drop links
  hoverText:  '#c0392b', // highlight text color — top links AND drop links
  accent:     '#c0392b', // tab fill, underline bars, sidebar stripe
  accentText: '#ffffff', // text on the tab fill
  navBg:      '#111',    // bar (and mobile drawer) background
  navText:    '#eee',
  panelBg:    '#1b1b1b',
  panelText:  '#eee',
}
```

- **Top links and drop links share one highlight.** `hoverBg` / `hoverText`
  (or the colorway's defaults) apply to both levels, including the active
  page, so the bar and the panel always match.
- **Colorways recolor the whole nav,** not just the panel, so the highlight
  stays readable at both levels. If `hoverText` clashes with a dark or brand
  colorway, that's the override winning; drop it to get the colorway's.
- **The `dark` colorway uses `--footer-accent`** for its accent when the
  theme sets it (for themes whose `--primary` is too dark to read on
  `--surface-2`), otherwise `--primary`. Set `accent` to choose your own.
- **Logo options carry over.** The mega nav reads the same `nav.logo` block
  as the base nav (`display: 'inline' | 'overhang' | 'tab'`, `height`,
  `mobileHeight`, `withText`, `shrinkOnScroll`), so switching `nav.style`
  to `'mega'` keeps your logo layout. The tab plate stays a light surface in
  the dark and brand colorways.
- Panels that would run off either edge of the screen slide back in.
- A parent stays highlighted while you're on any of its child pages.
- Style options are desktop only. The mobile drawer is always the same tap
  accordion, colored to match the colorway.
- Unknown option names log a warning in dev and fall back to the preset.

## Chart module

A section of one or more charts, each led by a large number. Add it like
any module:

```js
{ module: 'chart', props: {
    eyebrow: 'Growth',
    title:   'Our numbers keep going up',
    intro:   'Four years of steady progress.',   // optional
    charts: [
      { value: '2,400+', label: 'Clients served', type: 'bar',
        data: [ { label: '2022', value: 640 }, { label: '2023', value: 1180 },
                { label: '2024', value: 1790 }, { label: '2025', value: 2400 } ] },
      { value: '98%', label: 'Client retention', type: 'donut', data: 98 },
      { value: '$4.2M', label: 'Revenue managed', type: 'line',
        data: { Q1: 1.1, Q2: 1.9, Q3: 2.6, Q4: 4.2 } },
    ],
}}
```

- **`type`**: `bar` (default), `line`, `donut`, `pie`.
- **`data`**: a list of `{ label, value }`, or an object `{ label: value }`.
  For a donut or pie, a single number draws a progress ring out of `max`
  (default 100); several values draw slices with a legend.
- **`value`** is the headline and counts up when the chart appears. Text
  around the number is kept (`$4.2M`, `2,400+`, `4.9/5`). It's display
  text, so it doesn't have to match the data.
- Per chart, optional: `text` (a sentence under the label), `color` (any CSS
  color; default the theme's `--primary`; pie and donut slices use shades
  of it).
- **Display options:** `horizontal: true` on a bar chart (values shown at
  the end of each bar), `filled: true` on a donut (same as `type: 'pie'`),
  `area: false` on a line chart.
- **Hover values** appear over bars, line points and slices (tap on touch).
  `prefix` / `suffix` format them, e.g. `prefix: '$', suffix: 'M'` turns
  `1.1` into `$1.1M`; they also apply to horizontal-bar values and legends.
  Turn hovers off per chart with `tooltips: false`.
- Section options: `onSurface: true` (tinted band, like features),
  `cards: true` (each chart in a card).
- **One chart** gets a presentation layout: the number and text on the
  left, a large chart on the right, stacking on phones. **Two or more**
  sit side by side and wrap as needed.

## Chart hero module

A hero for consultancies, SaaS and anything selling "results": headline
copy on the left, a chart card on the right that animates as the page
loads.

```js
{ module: 'chartHero', props: {
    eyebrow:     'Independent Executive Technology Advisory',
    title:       'Turn Technology Investment Into',
    titleAccent: 'Business Value.',              // own line, in the accent color
    subtitle:    'Technology should accelerate your business…',
    primaryCta:   { label: 'Schedule a Conversation', to: '/contact' },
    secondaryCta: { label: 'Take the Free Assessment', to: '/assessment' },
    accent: '#3fc1b4',                            // optional; default the theme's --primary
    card: {
      eyebrow: 'Business Value Framework',
      title:   'Strategy → Execution',            // '→' is drawn in the accent color
      data:    [16, 28, 40, 57, 74, 94],          // numbers or { label, value }
      stages:  ['Clarity', 'Priorities', 'Outcomes'],
    },
}}
```

- **`stages`** are spread across the bars and each sits under its share
  (six bars, three stages → two bars each), so labels always line up.
- **`card.trend: false`** drops the line across the bar tops.
- **Background:** a dark gradient by default. `bgFrom` / `bgTo` change its
  two stops; `image` adds a photo under it (toned down so copy stays
  readable). `grid: false` removes the grid texture, `orbits: false` the
  rings behind the card.
- **`align: 'center'`** centers the copy and puts the card underneath.
- **`delay`** (ms, default 350) — when the bars start.
- Leave out `card` for a text-only dark hero.
- The hero is always dark: inside it, `--text`, `--text-muted` and
  `--border` are redefined, so it works with light themes.
- **Animation** is CSS keyframes, not the scroll-armed transitions the
  chart module uses. A hero is always on the first screen, so it plays as
  the page paints, with no JS and no flash of hidden content. The
  prerendered HTML holds the finished chart; reduced-motion visitors see
  it finished.

## Assessment module

A self-assessment or quiz: an intro card, one question per screen with a
progress bar, then a results page. Everything is scored in the browser.

```js
{ module: 'assessment', props: {
    eyebrow: 'Free assessment',
    title:   'How well is your technology serving the business?',
    intro:   'Twenty questions, about five minutes.',
    categories: [
      { name: 'Technology Strategy',
        insights: [ 'No shared roadmap…', 'A roadmap exists but…', 'Documented and reviewed…', 'Strategy and planning move together…' ],
        questions: [
          { q: 'How effective is your technology operating model at delivering against business needs?',
            options: [ 'Roles and decisions are unclear', 'Delivery often depends on individual heroics',
                       'Accountability and delivery processes are documented', 'Operating model adapts predictably to changing priorities' ] },
          // …
        ] },
      // …more areas
    ],
    levels: [
      { min: 0,  label: 'Ad hoc',    text: 'Technology decisions are mostly reactive…' },
      { min: 30, label: 'Emerging',  text: '…' },
      { min: 55, label: 'Defined',   text: '…' },
      { min: 80, label: 'Optimized', text: '…' },
    ],
    capture: { enabled: true },                    // optional, see below
    cta: { label: 'Talk through your results', to: '/contact' },
}}
```

- **Scoring:** options score 1, 2, 3… in order, so list them worst first.
  For anything else give `{ label, score }`. Each area and the overall
  result become a 0–100 score; a level's `min` is on that scale.
- **`insights`** per area: one line per level, in the same order as
  `levels` (or an object keyed by level label).
- **Lead capture** posts the contact details, scores and every answer to
  the contact form's Formspree endpoint (`site.contact.formspree`, or
  `capture.endpoint`). By default it's an optional "send us your results"
  card under the score. `capture.gate: true` asks before showing results
  instead. If no endpoint is set, a gate is skipped so nobody gets stuck.
  Also: `fields` (default `['name', 'email', 'company']`; `phone`, `role`
  or `{ name, label, type, required }`), `title`, `text`, `submitLabel`,
  `thanks`.
- **Saved progress:** answers are kept in the visitor's browser per page
  (`storageKey` to override), so a refresh or a later visit continues.
  Changing the number of questions resets saved answers.
- Next stays clickable; without an answer it says so instead of looking
  disabled. Keyboard and screen readers move to each new question.
- Also: `accent`, `onSurface`, `helpText`, `startLabel`, `resultsLabel`.
  No `categories` → demo questions (`modules/pro/assessmentDemo.js`).
- Give it its own page (e.g. `/assessment`) and point a hero CTA at it.

## Shop

Turns a collection into a store: an Add to cart button on each item's page and
a cart link in the nav bar. [Foxy](https://foxy.io) (FoxyCart) runs the cart,
checkout and payments, so the site stays plain files with no server of its own.
Needs a LodeStar newer than 0.8.1 for signed buttons.

### The Shop tab

Run `npm run dev`, open `/__tools` and choose **Shop**. Needs a LodeStar newer
than 0.8.1.

- **Setting up:** give your Foxy store's address, and choose a new Shop page or
  a collection page the site already has. It writes the files described below.
- **Checkout:** change the address, turn signed buttons on or off, and see
  whether the signing key is in place (never the key itself). **Check the
  connection** puts a test item in an empty cart at Foxy and says what's wrong if
  it doesn't go in. Nothing is ordered.
- **Products:** add one with its photo, options and price, change one, or mark it
  sold out. A photo is made smaller and saved in `src/assets/images/`. In the
  Options box, `Small, Large +$4, XL +$6 (sold out)` is three choices.

- **Categories:** give each one a page of its own, like `/shop/shirts`, then set
  their order, names and descriptions. A renamed category takes its products
  along and keeps its address. To turn the pages off, put `categories: false` in
  the shop page's file. Their addresses stop working. Needs LodeStar 0.11.0.

**How many products?** Up to about 250 is comfortable. The store stays quick well
past that, but each product is a page to build, and one person keeps the list.

| Products | |
|---|---|
| Up to 250 | A good fit, if prices and stock don't change every day |
| 250 to 1,000 | Works. Publishing takes longer and the list is long to manage |
| More, or live stock counts | Use Shopify or WooCommerce |

Saving changes the files in this project only. Nothing is live until you commit
and publish, and **Undo** takes back a product you added until you commit it. A
product's web address can't change here. To delete one that's committed, take it
out of the page's file.

`shop: false` in `moduleDefaults` hides the tab on a site that won't sell.

### Setting it up by hand

1. Make a store at foxy.io. Testing is free until you take real orders.
2. Add the settings:

```js
// config/modules/shop.js   (+ import it into moduleDefaults in config/index.js, as `shop`)
export default {
  store: 'my-shop.foxycart.com',   // or the store's own domain
  signed: true,                    // the default: see Signing
}
```

3. Put the store's secret key in `.env.local`, which git ignores. Never put it in a
   file you commit, or in anything under `src/`:

```
FOXY_SECRET=the-key-from-foxy
```

4. In Foxy, turn on cart validation (signed links and forms) for the store. The
   setting only takes effect once you click the check button beside it, which
   saves it.
5. Add the module to a collection's item pages:

```js
{ slug: 'shop', name: 'Shop', view: 'collection',
  indexSections: [{ module: 'collectionGrid' }],
  categories: true, // a page for each `category`, like /shop/kitchen
  itemSections: [{ module: 'itemHero' }, { module: 'addToCart' }, { module: 'itemDetail' }],
  items: [
    { slug: 'mug', name: 'Mug', price: '$28', image: 'mug.jpg',
      options: [{ name: 'Size', values: ['Small', { label: 'Large', price: 4 }] }] },
  ] }
```

Restart `npm run dev` after adding the key.

`addToCart` goes in `itemSections` only. It sells the product whose page it's on,
so on the home page it has nothing to sell.

### What an item can have

| Field | |
|---|---|
| `price` | `28`, `'$28'` or `'$1,480.50'`. Anything else (`'Call us'`) means no button |
| `options` | `[{ name, values }]`. A value is text, or `{ label, price, soldOut }`, where `price` is added to the item's (or taken off, if negative) |
| `soldOut` | `true` shows "Sold out" in place of the button |
| `maxQuantity` | The most one order can have |
| `weight` | For shipping rates, in the unit the store uses |
| `code` | The product's code in Foxy. Its `slug` unless set. No two can match |
| `cartCategory` | The Foxy category, for shipping and tax rules. It has to exist in Foxy. An item's own `category` is only for showing |

Props on `addToCart`: `label`, `soldOutLabel`, `quantity: false` to hide the
quantity box, and `choices: 'buttons'` to show each option's choices as buttons
rather than a list.

### Signing

A cart button is a form, so anyone could edit its price before sending it.
Signing stops that: the build adds a code to every field that only your key can
make, and Foxy refuses a field that doesn't match. The key stays on your
computer. The build stops if the key is missing, is in a file git keeps, or has
ended up in the finished site.

Foxy's setting and `signed` have to match, or nothing gets into the cart. If
Foxy's is off while `signed` is on, it takes the signed fields for notes on the
order and adds no product, without an error. While you're working on the site, a
note on the product's page says so. If it's the other way round, Foxy refuses
every button.

### The cart

The side cart is Foxy's own. Change its colors and wording in Foxy's
admin, where the checkout and receipt are styled too. If its script is blocked
or hasn't loaded, the button and cart link go to the store's cart page instead.

The build saves a small copy of each item's photo in `/cart-images/` for the
cart. It needs `VITE_SITE_URL`, so photos show once the site is live.

The cart link is in both the standard nav and the mega nav.

### Your server

If the server sends a Content-Security-Policy, it has to allow the store.
LodeStar's `deploy/nginx.conf.txt` has one. Add to these parts of it, with your
store's address:

| Part | Add |
|---|---|
| `script-src`, `connect-src` | `https://cdn.foxycart.com https://my-shop.foxycart.com` |
| `style-src`, `font-src` | `https://cdn.foxycart.com` |
| `form-action`, `frame-src` | `https://my-shop.foxycart.com` |

Foxy doesn't publish a full list. After changing it, add something to the cart
on the live site and look in the browser's console: anything still blocked is
named there.

Run `npm test` here to check the signing against Foxy's published examples.

## Podcast module

A podcast page from the show's RSS feed: artwork, host and "Listen on"
links, an optional featured latest episode, and episode rows with a
Play button, date, length and expandable show notes. Search and a
season filter appear once there's more than a page of episodes.

Set the feed once as a sitewide default, so a full page and a home-page
strip share it:

```js
// config/modules/podcast.js   (+ import it into moduleDefaults in config/index.js)
export default {
  feed: 'https://feeds.buzzsprout.com/123456.rss',   // the RSS URL from the podcast host
  subscribe: [                                         // labels are worked out from the URL
    { url: 'https://podcasts.apple.com/us/podcast/…' },
    { url: 'https://open.spotify.com/show/…' },
    { label: 'Our YouTube', url: 'https://youtube.com/@…' },
  ],
}
```

```js
// a podcast page — show header, latest episode featured, the rest below
{ slug: 'podcast', name: 'Podcast', view: 'rows', rows: [
  { flush: true, modules: [ { module: 'podcast', props: { layout: 'latest', limit: 0 } } ] },
]}

// a compact strip on the home page
{ module: 'podcast', props: {
    title: 'New on the podcast', layout: 'compact', surface: true,
    moreLink: { label: 'All episodes', to: '/podcast' } } }
```

### Getting the episodes: `sync.mjs`

The module doesn't read the feed in the browser. Most podcast hosts
block that (CORS), and a list that fills in after load is invisible to
search engines. Instead, a small script reads the feed in Node and saves
a snapshot the module renders from:

```
node src/modules/pro/podcast/sync.mjs
```

It finds every feed the config uses and writes
`src/content/podcasts/<feed>.json` (episodes and show details) plus
`src/assets/images/podcast-<feed>.jpg` (the show artwork, kept local so
it's resized to WebP like any other photo instead of loading the host's
3000px original). Commit both. If the host is down, the last snapshot is
kept, so a failed fetch never empties the page (`--strict` makes it exit
1 instead). `--feed <url>` syncs one feed by hand.

To pick up new episodes on every build, add it as a prebuild step once
per project:

```
npm pkg set scripts.podcast="node src/modules/pro/podcast/sync.mjs" scripts.prebuild="npm run podcast"
```

New episodes then appear on the next build/deploy. In `npm run dev`, a
feed with no snapshot yet shows a red notice; run the sync, then restart
dev so the new files are picked up.

**Show notes** are the host's HTML cut down to paragraphs, links, bold,
italics, lists and quotes. Scripts, iframes, images, styles and every
attribute except a link's `href` are removed, and links open in a new
tab with `rel="noopener nofollow"`.

### Props

**Layouts:** `layout: 'list'` (default; show header and every episode),
`'latest'` (the newest full episode as a big card, 3 more below),
`'compact'` (titles and Play buttons only, 3, no header). `limit` sets
how many; `limit: 0` shows every episode on any layout.

**Long archives:** whenever every episode is showing, they're split into
`pageSize` (10) at a time. `pagination: 'more'` (default) adds a "Load
more" button; `'pages'` gives numbered pages with `?page=3` in the URL;
`'endless'` loads more as the visitor scrolls. Search and the season
filter go back to the first page. Uses Lodestar's shared pagination, so
it needs a Lodestar copy that has `usePagination` (see the base README →
Pagination).

**Content:** `feed`, `episodes`, `audioBase`, `publish`, `subscribe`, `rssLink` (adds the feed as an "RSS"
link, default on), `show` (override any of `title`, `author`,
`description`, `image`, `link`), `season` (only that season),
`order` (`'newest'` | `'oldest'`; default newest first, or oldest first
for feeds marked serial), `maxEpisodes` (how many the sync keeps,
default 100).

**Display:** `share`, `shareNetworks`, `shareParam`, `pagination`, `pageParam`, `showInfo` (the show header; on for list and latest),
`thumbs` (artwork on each row), `notes` (show notes, default on),
`download` (a download link per episode), `search` (default: on when
there's more than one page), `pageSize` (10), `moreLink`, `surface`,
`eyebrow` / `title` / `intro`, `locale` (`'en-US'`).

**Text:** `kicker`, `byLabel`, `subscribeLabel`, `latestLabel`,
`moreHeading`, `playLabel`, `pauseLabel`, `notesLabel`, `downloadLabel`,
`moreLabel`, `statusFormat`, `searchLabel`, `seasonLabel`, `allSeasonsLabel`,
`emptyText`, `noMatchText`, `typeLabels` (`{ trailer, bonus }` badges),
`shareLabel`, `sharedLabel`, `playFromLabel`, `copyLabel`, `copiedLabel`,
`shareMoreLabel`, `startAtLabel`.

**Sharing one episode:** every episode on the `list` and `latest`
layouts gets a Share button (`share: false` turns it off; `share: true`
adds it to `compact`). It opens a panel with the episode's own link and
a Copy button, the phone's own share sheet ("More…", where the browser
has one) and links for Facebook, X, Bluesky, Threads, Reddit, LinkedIn
and Email (`shareNetworks: ['facebook', 'bluesky', 'email']` picks some,
in that order). While that episode is playing, a **Start at 12:34** box
adds the current moment to the link.

The link is the podcast page plus `?episode=<slug>`, and `&t=<seconds>`
for a moment: `/podcast?episode=ep-186-unhinged-wrapped-reassembled&t=754`.
Slugs come from the title the way WordPress makes them; a repeated title
gets `-2`. The episode number (`?episode=186`) and the feed guid work
too, and `t` also takes `12:34` or `12m34s`. Opening a link puts that
episode in the featured spot, marked "Shared episode", scrolls to it and,
with `t`, waits on a **Play from 12:34** button (browsers don't allow
audio to start without a click). `shareParam` changes the `episode` key.
Links use `VITE_SITE_URL` as the domain when it's set.

Link previews on Facebook, iMessage, Bluesky etc. show the podcast
page's own title, description and image, not the episode's: the episode
is a spot on that page, not a page of its own, and those sites don't run
JavaScript. Give the podcast page a good `seo` title, description and
share image.

**Playback:** rows carry no `<audio>` until Play is pressed, so nothing
downloads up front and a 100-episode page stays light. One player plays
at a time across the site, shared with the base media players.

**Live refresh (optional):** `live: true` also reads the feed in the
visitor's browser after load and swaps in any newer episodes. It only
works if the host allows it, or through your own proxy:
`proxy: 'https://your-proxy.example/?url={url}'`. If it fails, the
snapshot stays. It never runs during prerendering, so the static HTML
always matches the snapshot.

**Without a feed:** list episodes by hand, with audio in
`src/assets/media/` or full URLs:

```js
{ module: 'podcast', props: {
    show: { title: 'Back Porch Sessions', author: 'Elle Sera', image: 'porch.jpg' },
    episodes: [
      { title: 'Episode 1: Where the songs come from', date: '2026-11-20',
        audio: 'ep1.mp3', duration: '42:10', episode: 1,
        notes: 'Plain text or simple HTML. Links like https://ellesera.com work.' },
    ] } }
```

**Audio on another server** (S3, a CDN, the old host): give `audio` as
a full URL, or set `audioBase` once and list filenames. Nothing is
uploaded or copied; the player streams straight from there.

```js
// config/modules/podcast.js
export default {
  show: { title: 'Back Porch Sessions', author: 'Elle Sera', image: 'porch.jpg' },
  audioBase: 'https://my-bucket.s3.us-east-1.amazonaws.com/podcast/',
  episodes: [
    { title: 'Where the songs come from', date: '2026-11-20', audio: 'ep01.mp3', duration: '42:10', episode: 1 },
    { title: 'Live at Kings',             date: '2026-11-27', audio: 'https://cdn.example.com/kings.mp3' }, // full URL wins
  ],
}
```

For files on S3: the objects have to be publicly readable (or served
through CloudFront), and each needs `Content-Type: audio/mpeg` (or the
right type for `.m4a`); uploads sometimes get `binary/octet-stream`,
which some browsers won't play. No S3 CORS setup is needed to play.
`download: true` can't force a save from another domain, so the link
opens the file in a new tab instead, unless the object has
`Content-Disposition: attachment` set on S3.

### Moving a podcast in: `import.mjs`

Reads any podcast's RSS feed (a WordPress podcast plugin, Libsyn,
Buzzsprout, Anchor/Spotify, Podbean, …) into an editable episode list:
a JS file you keep in the project and add new episodes to by hand. It
only reads; nothing is uploaded or changed anywhere.

```
node src/modules/pro/podcast/import.mjs https://oldsite.com/feed/podcast \
  --audio-base https://my-bucket.s3.us-east-1.amazonaws.com/ \
  --resolve --check --durations --dry-run
```

Drop `--dry-run` to write `src/config/podcast/<show>.js` (and the show
artwork into `src/assets/images/`), then use it as the module's default:

```js
// config/modules/podcast.js
import imported from '../podcast/my-show.js'
export default { ...imported, subscribe: [ … ] }
```

- **Kept exactly:** each episode's guid (`id`), publish date and the
  audio file's byte length and type. Podcast apps use the guid to tell
  episodes apart; a changed one shows up as a brand-new episode. The
  show's owner, categories, explicit flag and copyright come along too.
- **`--resolve`** follows each audio link's redirects (WordPress plugins
  and hosts often link to a stats/download URL first) to the real file.
  With **`--audio-base`**, files that land there are stored as filenames
  under it; the old link is kept as `oldAudio`, for redirects.
- **`--audio-name "Episode-{episode}.mp3"`**: when links can't be
  followed, build the filename from the episode instead (`{episode}`,
  `{season}`, `{slug}`, `{file}`; `{episode:3}` → `007`).
- **`--check`** confirms every final audio file answers and is served
  as audio (catches missing files and S3 objects with the wrong
  Content-Type).
- **`--durations`**: many feeds say `0:00`. This reads the start of each
  MP3 (a few KB, not the file) for its real length, VBR included.
- **WordPress feeds are read page by page** (`?paged=2`, …), since
  WordPress only lists the newest few by default (`--no-paged` to stop).
- Episode numbers come from titles like "Ep.185: …" when the feed has
  none; `--clean-titles` also drops that prefix from the title.
- Never overwrites an existing file without `--force`. `--out file.js`
  (or `.json`) writes anywhere, so it also works outside a Lodestar
  project. If a site blocks scripts, save the feed from a browser and
  import the file.
- From code: `import { importPodcast } from './podcast/import.mjs'` →
  `const { data, report } = await importPodcast(url, { audioBase, resolve: true })`.

### Publishing the site's own feed: `publish.mjs`

When the site *is* the podcast's home (episodes listed in the config,
audio on S3 or similar), it also has to publish the RSS feed that Apple
Podcasts, Spotify and every podcast app read. Turn it on with `publish`
and set `VITE_SITE_URL` in `.env.production`:

```js
// config/modules/podcast.js
import imported from '../podcast/my-show.js'
export default {
  ...imported,
  publish: { path: '/feed/podcast', page: '/podcast' },
}
```

and run it after each build, once per project:

```
npm pkg set scripts.postbuild="node src/modules/pro/podcast/publish.mjs production"
```

Every `npm run build` then writes:

- `public/feed/podcast.xml`: the feed. Every episode's guid, date and
  file size go out exactly as listed, so apps see the same episodes.
- `public/feed/podcast-artwork.jpg`: the show artwork at a URL that
  doesn't change between builds.
- `deploy/podcast/nginx.conf` and `htaccess.txt`: serve the feed at its
  exact address (`/feed/podcast`, with or without a trailing slash, as
  `application/rss+xml`), plus a 301 for every old audio link on the
  site's own domain (`oldAudio` from the import) to the file's new home.
  On Forge, `include` the nginx file inside the site's `server { }` block.

**Keep the address.** If the podcast is moving from another site, set
`path` to the address apps already use (the import records it as
`feedPath`) and point the domain at the new site; subscribers carry on
without noticing. Moving to a *different* address needs the old feed to
redirect, and `publish.newFeedUrl` tells apps about the move.

- **The build stops** if the feed would be broken (an episode missing its
  id, audio or date, two episodes with the same id, no `VITE_SITE_URL`),
  because apps cache what they read. Missing durations or sizes, artwork
  that isn't square 1400–3000px JPEG/PNG, and a missing owner email are
  warnings.
- **Scheduled episodes:** an episode dated in the future stays out of the
  feed and off the page until then (and needs a build after that time).
- **New episodes:** use the Podcast tab (below), or upload the MP3 to the
  bucket, add an entry at the top of `episodes` with a new unique `id`, its `date`, `audio`, `length`
  (bytes) and `duration`, then build.
- Also: `limit` (newest N in the feed), `episodeLinks: true` (use each
  episode's own `link` instead of `page`), `keepShowLink`, `locked: true`
  (`podcast:locked`, asks other hosts not to import the show).

### The Podcast tab

With `npm run dev` running, open `/__tools`. The tab is there when the site uses
the podcast module, with any theme.

**With no podcast yet**, the tab sets one up. You don't have to edit any files:

- **Start a new podcast** asks for the title and a few details. Until the first
  episode is out, the podcast themes show "First episode coming soon".
- **Import a podcast** takes a WordPress site's address and finds the feed from
  the Seriously Simple Podcasting or PowerPress plugin. For anything else, give
  the address of its RSS feed. It shows what it found before you import. Every
  episode keeps its `id` and date, the audio stays where it is, and nothing on
  the old site changes. If the site blocks it, save the feed from your browser
  as `feed.xml` in the project folder and enter `feed.xml`.
- **Connect** appears when the project has settings or an episode list that
  `src/config/index.js` doesn't use yet.

Each one writes `config/modules/podcast.js`, adds `podcast` to `moduleDefaults`,
makes an Episodes page if no page has the podcast module, and adds the feed to
the build (`postbuild` in `package.json`).

**To add an episode:**

1. Upload the MP3 to your bucket.
2. In the tab, give the title and file name and press **Add episode**. It checks
   that the file answers, reads its size and length, and gives it a new `id`.
3. Commit, then publish. The tab shows the command. Until you publish, only your
   copy of the site has the episode.

**Images.** There are two places for them, and both use files from
`src/assets/images/`:

- **Episode image** (`image: 'loaf.jpg'`) leads the episode on the site. If it's
  a square JPEG or PNG, 1400 to 3000 pixels, it's also the episode's cover in the
  feed. Any other shape shows on the site only. Episodes without one use the
  show's artwork. `thumbs: true` shows it in the episode list too.
- **In the show notes**, write `![What it shows](oven.jpg)`, or use **Insert** in
  the tab. They show on the site and in some apps (Overcast, Pocket Casts).
  Apple Podcasts and Spotify leave them out, so the notes should make sense
  without them.

The build puts copies next to the feed (`/feed/podcast-images/`) at addresses
that don't change. Images in the notes of a show hosted elsewhere are still
removed, because they can be used to track visitors.

**Undo** takes back an episode you just added, until you commit it. Older
episodes can't be changed from the tab, and neither can ids or the feed address,
because podcast apps rely on them. To correct one, edit the file by hand.

It also shows how many episodes are in the next feed and the same warnings as
the build, and edits the show details, categories, artwork, "Listen on" links
and how many episodes the feed holds.

The episode list has to be in the module's sitewide defaults
(`config/modules/podcast.js`, or a file it imports). A show hosted elsewhere
(`feed: '…'`) gets a **Sync now** button instead.

A scheduled episode isn't shown on the site, but its details are in the site's
JavaScript once you publish. Keep anything secret out until the day.

**Structured data:** a `PodcastSeries` plus a `PodcastEpisode` for each
of the newest 50 episodes, on for list and latest, off for compact so a
home strip doesn't repeat the podcast page (`schema` to override).
Image and audio URLs are made absolute with `VITE_SITE_URL`.

## Tour dates module

A performer's show listing: upcoming shows sorted by date and grouped by
month, past shows in a collapsed list, ticket buttons, sold-out /
cancelled / free badges, an optional featured "next show" card, and
schema.org `MusicEvent` structured data so shows can appear in Google's
event listings.

Put the shows in a sitewide module default so every `tourDates` instance
shares one list — a full listing on `/shows` and a "next 3" strip on the
home page, both edited in one place:

```js
// config/modules/tourDates.js   (+ import it into moduleDefaults in config/index.js)
export default {
  performer: 'Jenna Hale',      // structured data; defaults to site.brand.name
  performerType: 'Person',      // 'MusicGroup' (default) | 'Person'
  shows: [
    { date: '2026-12-05', time: '9:00 PM',
      venue: 'The Pour House', city: 'Raleigh', region: 'NC',
      address: '224 S Blount St',            // optional, street only → map link
      price: '$12 adv / $15 door',           // public ticket price, free text
      ticketUrl: 'https://…',
      status: 'on-sale',                     // on-sale | sold-out | cancelled | postponed | free
      image: 'pour-house.jpg',               // optional — used by featureNext
      note: 'w/ special guest' },
    { date: '2026-12-12', venue: 'Kings', city: 'Raleigh', region: 'NC', status: 'sold-out' },
  ],
}
```

```js
// a full listing page
{ slug: 'shows', name: 'Shows', view: 'rows', rows: [
  { flush: true, modules: [
    { module: 'tourDates', props: { eyebrow: 'On tour', title: 'Upcoming shows', featureNext: true } },
  ]},
]}

// a compact strip on the home page
{ module: 'tourDates', props: {
    title: 'Next shows', layout: 'compact', surface: true,
    moreLink: { label: 'All dates', to: '/shows' } } }
```

**Per show:** `date` (`'YYYY-MM-DD'`, required — anything else is skipped
with a dev warning), `endDate` (multi-day), `time` (free text; `8pm`,
`8:00 PM` and `20:00` are all understood for structured data), `venue`,
`city`, `region`, `country`, `address`, `price`, `ticketUrl`, `status`,
`image`, `note`, `name` (overrides the event name, default "Performer at
Venue"), `map: true` (map link from venue + city when there's no
address), `mapUrl` (your own link).

**Module props:** `layout` (`'list'` | `'compact'`), `limit` (compact
defaults to 3), `groupByMonth` (on for list, off for compact),
`featureNext` (next show as a big card — only when it has an `image`),
`past` (`'collapsed'` | `'open'` | `false`; compact hides past shows),
`pastLimit` (12), `moreLink`, `surface`, `ticketLabel`, `nextLabel`,
`pastLabel`, `emptyText`, `statusLabels` (override badge text),
`locale` (`'en-US'`), `schema`, `performer`, `performerType`,
`currency` (`'USD'`).

**Upcoming vs. past is decided in the visitor's browser**, so a show moves
to the past list the day after it happens without a rebuild; a show stays
"upcoming" through its date (or `endDate`). The prerendered HTML that
crawlers read reflects the day you built — rebuild occasionally to keep
it fresh.

**Structured data:** one JSON-LD block of upcoming shows is added to the
page `<head>` (and baked into the prerendered HTML). On by default for
`layout: 'list'`, off for `'compact'` so a home strip doesn't duplicate
the shows page; force either way with `schema: true|false`. Cancelled and
postponed shows are marked with the matching `eventStatus`; sold-out
shows get `SoldOut` availability. The first number in `price` becomes the
offer price. Check a live page with Google's Rich Results Test.

**The Tour dates tab** in `/__tools` adds shows to this list. It works like the
Podcast tab: nothing is live until you commit and publish, and **Undo** works
until the commit. Choose how people get in and it asks only for what applies: a
free gig at a bar needs no ticket link or price. You can change an upcoming show's status at any time (sold
out, cancelled, postponed). Past shows are locked.

**Keep private details out.** Everything in config ships in the site's
JavaScript, so don't put performance fees, private-event dates or contact
details here.

## Untangle module

An interactive "before and after" for a tech or operations business. The
section opens on a living, slightly jiggly web of a client's tools —
problem tools flagged red with a note on hover (tap on touch). Visitors
can drag and fling anything. **Analyze** reorganizes it: redundant tools
glide into the tool that replaces them and merge, dead ones fade out, the
rest settle into labeled lanes joined by flowing connections, renamed
where it makes sense, and the counts above tick down. Then an optional
result line and button.

```js
{ module: 'untangle', props: {
    eyebrow: 'See it for yourself',
    title:   'Your tech stack, untangled',
    intro:   'Poke at it, then let us sort it out.',
    result:  'Five fewer tools to pay for. One place your data lives.',
    cta:     { label: 'Map my stack', to: '/contact' },
}}
```

That alone shows a built-in small-business demo (CRM, POS, QuickBooks,
two email platforms, two clouds, three spreadsheets, an old server). To
tell your own story, add `lanes`, `nodes`, `links` and `cleanLinks`:

```js
{ module: 'untangle', props: {
    lanes: ['Intake', 'Practice', 'Billing'],          // column (or row, on phones) labels
    nodes: [
      { id: 'clio',  label: 'Clio',      lane: 'Practice' },
      { id: 'forms', label: 'Web forms', lane: 'Intake' },
      { id: 'qb',    label: 'QuickBooks', lane: 'Billing' },
      { id: 'xl',    label: 'Billing.xlsx', lane: 'Billing', cleanLabel: 'Automated invoicing',
        issue: 'Hours re-typed from Clio every month' },
      { id: 'fax',   label: 'eFax',  mergeInto: 'forms', issue: 'Intake still arrives by fax' },
      { id: 'nas',   label: 'Office NAS', remove: true, issue: 'Backups last checked in 2022' },
    ],
    links:      [['forms', 'clio'], ['fax', 'clio'], ['clio', 'xl'], ['xl', 'qb'], ['nas', 'clio']],
    cleanLinks: [['forms', 'clio'], ['clio', 'xl'], ['xl', 'qb']],
}}
```

**Per node:** `id` (required, unique), `label`, `lane` (a lane name or
index; only kept tools use it — missing means the middle lane),
`cleanLabel` (its name after Analyze), `issue` (red flag plus a note),
`mergeInto` (the id it folds into), `remove: true` (fades out). A node
with neither `mergeInto` nor `remove` is kept.

**Links:** `links` is the mess, `cleanLinks` the after; both are
`[fromId, toId]` pairs. Clean links that touch a merged or removed tool
are skipped. Bad ids are skipped with a warning in dev.

**Section props:** `analyzeLabel` (`'Analyze'`), `resetLabel`
(`'Tangle it again'`), `hint` (the line under the graph; `''` hides it),
`statLabels` (`{ tools, connections, issues }` — the words after each
count), `issueColor` (`'#d64545'`), `result`, `cta` (`{ label, to }`; a
`to` starting with `/` is a site link, anything else a plain link),
`onSurface`.

- The counts are worked out from your data: every node / kept nodes,
  `links` / `cleanLinks`, nodes with an `issue` / 0.
- Wide screens get columns; below 560px the lanes become rows.
- Clean lanes take their slots in the order the tools sit when Analyze is
  pressed, so nothing crosses on the way in.
- Colors come from the theme (`--primary` for the clean state).
- The animation pauses while the section is off screen and stops once
  the clean layout settles.
- The prerendered HTML gets a settled, identical-every-build layout.
  Reduced-motion visitors get no jiggle, and Analyze jumps straight to
  the result. Screen readers get a text summary of the problems and an
  announcement after Analyze.
- Six to fourteen tools reads best. Keep notes short — they're a tooltip.

## Section motion

Unlike `parallax`, this isn't a module you add to a section list — once
installed, it wraps every top-level page section (home, `sections` pages,
collection pages). **Nothing animates until you turn it on** in the
project's `src/config/motion.js`:

```js
export const motion = {
  enabled:    true,       // reveal sections as they scroll into view
  effect:     'rise',     // 'rise' | 'fade' | 'scale' | 'slide' | 'cut'
  fullHeight: false,      // separate switch — sections at least one screen tall
  stagger:    ['features', 'stats', 'pricing'],  // or true for every supported module
  staggerSelectors: {},   // item selectors for your own modules, e.g. { logos: '.logo' }
}
```

Per section, in `homeSections` / a page's `sections`:

```js
{ module: 'faq', motion: false, props: { ... } }                 // no animation here
{ module: 'cta', motion: { effect: 'fade' }, props: { ... } }    // override any setting
{ module: 'pricing', motion: { fullHeight: false }, props: {...} } // not full height
```

- **Stagger** cascades a module's repeating items in one after another
  instead of moving the whole section. Built-in item selectors: features,
  stats, testimonials, gallery, pricing, team, faq, menu, collectionGrid.
- **Full height** uses `min-height: 100svh`, so long sections still grow,
  and centers shorter content vertically. No scroll-snapping.
- Whatever is on the first screen shows immediately; only sections below
  the fold animate in.
- Reduced-motion users see everything with no animation. The build's
  prerender snapshot never contains hidden content.
- Modules inside a RowLayout column are never wrapped — they aren't page
  sections.

**Requires the base repo's hook** — `SectionRenderer.vue` picking up
`components/pro/SectionMotion.vue`, `config/motion.js`, and `motion` in
`config/index.js`. `install.mjs` warns if the target project predates it.

## Adding more premium modules

1. Drop the `.vue` in `modules/pro/`.
2. Register it in `modules/pro/registry.js`.
3. Add its name to `PRO_MODULES` in `modules/pro/manifest.js`.

That's it — no changes needed in the base lodestar repo. Anything you add
here becomes available in a project the next time you run `install.mjs`
(or re-copy the folders).
