---
title: Getting started
order: 1
---

# Getting started

LodeStar makes a new project next to its own folder. You keep the kit as a master copy and never deploy it directly.

## Create a site

From inside the `lodestar` folder, run setup:

```bash
node setup.mjs
```

It asks for a name, a site template, a theme, a nav style, your pages and contact details. Press Enter to take the suggestion in brackets.

To skip the questions and look around first:

```bash
node setup.mjs --yes
```

### Site templates

A template decides which pages and home sections you begin with. Any template works with any theme.

| Template | What you get |
|---|---|
| `standard` | About and Contact, with a home page made from the theme’s recommended modules |
| `service` | Features, Pricing, Customers, About and Contact, for a company selling a service or subscription |

```bash
node setup.mjs --template service
```

## Run it

```bash
cd ../your-site
npm install
npm run dev
```

The dev server prints an address to open. Save any file and the page updates.

> While the dev server runs, open `/__tools` for the theme editor, SEO review and launch check.

## Where things live

Almost everything you’ll change is in `src/config`:

```text
src/config/
  site.js     brand, theme, contact details, SEO
  nav.js      navigation style and links
  footer.js   footer content and layout
  home.js     the home page
  pages/      one file for each other page
  modules/    defaults for a module, if you need them
  index.js    puts it all together
```

## Next

Add some sections in [Pages and modules](/docs/pages-and-modules), or change the look in [Themes](/docs/themes).
