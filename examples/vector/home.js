// ============================================================
// examples/vector/home.js — a home page for the vector theme, built from
// LodeStar's own logo. To try it in a LodeStar project with this package
// installed:
//
//   cp examples/vector/home.js     your-project/src/config/home.js
//   cp examples/vector/images/*    your-project/src/assets/images/
//   cp examples/vector/docs/*.md   your-project/src/content/docs/
//
// then set `theme = 'vector'` in src/config/site.js. site.js and nav.js next
// to this file show the brand, footer and nav settings the demo uses.
// ============================================================

export const homePage = {
  slug: '', name: 'Home', view: 'home', seo: {
    title:       'LodeStar. A starter kit for client sites.',
    description: 'A Vue 3 and Vite starter kit. One command sets up a client site with a theme, navigation, pages and a home page made of modules.',
  },
}

export const homeSections = [

  { module: 'lightGrid', props: {
      logo:     'lodestar-logo.svg',
      title:    'LodeStar',
      heading:  'LodeStar, a starter kit for client sites',
      grid:     true, // the floor behind the hero. false for plain black
      flare:    { x: 49.8, y: 75.2, tail: 23.7 },
      subtitle: 'A Vue and Vite starter kit for client sites. One command and the theme, pages and navigation are in place.',
      primaryCta:   { label: 'Read the docs', to: '/docs/getting-started' },
      secondaryCta: { label: 'See what’s in it', to: '/#kit' },
  }},

  { module: 'features', id: 'kit', props: {
      title:   'Most of a client site, before you start',
      surface: false,
      items: [
        { icon: 'vector-modules.svg', title: 'Pages made of modules', text: 'Heroes, features, pricing, galleries, maps, FAQs. List the ones you want, in the order you want them.' },
        { icon: 'vector-config.svg',  title: 'One folder to edit',    text: 'Brand, navigation, pages and footer all live in src/config. Change the content without opening a component.' },
        { icon: 'vector-pages.svg',   title: 'Real pages, not a shell', text: 'The build saves every page as finished HTML, with a sitemap and robots.txt, so search engines can read all of it.' },
      ],
  }},

  { module: 'terminal', id: 'start', props: {
      title: 'Three commands to a running site',
      text:  'Setup asks for a name, a theme and a nav style. Add `--yes` to take the defaults and look around first.',
      cta:   { label: 'Getting started', to: '/docs/getting-started' },
      screen: 'New site',
      lines: [
        { in: 'node setup.mjs --yes', out: ['✓ Done.', 'my-site created with the north theme,', 'classic nav, 7 home sections, 2 other pages.'] },
        { in: 'cd ../my-site && npm install' },
        { in: 'npm run dev', out: 'Local: http://localhost:5173/' },
      ],
  }},

  { module: 'stats', props: {
      items: [
        { value: '18', label: 'Modules in the kit' },
        { value: '5',  label: 'Themes to start from' },
        { value: '10', label: 'Checks before launch' },
        { value: '1',  label: 'Command to publish' },
      ],
  }},

  { module: 'features', props: {
      variant: 'rows',
      items: [
        { layout: 'statement',
          title: 'A toolbox for the last ten percent',
          lead:  'Open /__tools while you work. It has a theme editor, an SEO review, a launch check and a publish button.',
          text:  'It only exists while the dev server is running, and none of it is in the site you ship.',
          cta:   { label: 'What the launch check covers', to: '/docs/publishing' } },
      ],
  }},

  { module: 'faq', props: {
      title: 'Before you try it',
      items: [
        { q: 'Do I need to know Vue?', a: 'Not to build a site from what’s in the kit. Everything on the page comes from plain config files. You’ll want Vue when you write a module of your own.' },
        { q: 'Where can I host a site?', a: 'Anywhere that serves files. The build is a folder of HTML, CSS and JavaScript, and settings for Apache and Nginx are included.' },
        { q: 'Can I change themes later?', a: 'Yes. The theme is one word in src/config/site.js. Colors, type and fonts all follow it, and your own color changes stay.' },
        { q: 'Can a site have a blog or docs?', a: 'Both. Posts and docs are Markdown files: add one to its folder and it becomes a page.' },
      ],
  }},

  { module: 'cta', props: {
      title: 'Build the site, not the setup',
      text:  'Start with the docs. The first page gets you to a running site.',
      cta:   { label: 'Read the docs', to: '/docs/getting-started' },
  }},

]
