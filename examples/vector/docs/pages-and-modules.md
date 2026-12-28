---
title: Pages and modules
order: 2
---

# Pages and modules

A page is a list of modules. Each one takes its content from `props`.

## The home page

The list is `homeSections` in `src/config/home.js`:

```js
export const homeSections = [
  { module: 'hero', props: {
      title:      'Fresh bread, every morning',
      image:      'storefront.jpg',
      primaryCta: { label: 'Order ahead', to: '/contact' },
  }},
  { module: 'features', props: {
      title: 'What we bake',
      items: [
        { icon: '✦', title: 'Sourdough', text: 'Two days in the making.' },
        { icon: '◈', title: 'Pastry',    text: 'Butter, and plenty of it.' },
      ],
  }},
  { module: 'cta', props: {
      title: 'Save a loaf for me',
      cta:   { label: 'Get in touch', to: '/contact' },
  }},
]
```

Reorder, remove or repeat entries as you like. If a name isn’t a module, the dev server warns you and the build stops.

## Link to a section

Give a section an `id`, next to `module` and not inside `props`:

```js
{ module: 'features', id: 'services', props: { … } }
```

Then link to it from the nav or a button with `/#services`.

## Add a page

1. Copy a file in `src/config/pages` and rename it.
2. Import it in `src/config/index.js`.
3. Add it to the `pages` list in the same file.

```js
import { page as menuPage } from './pages/menu.js'

export const site = {
  pages: [homePage, menuPage, contactPage],
}
```

## Add a docs page

Put a Markdown file in `src/content/docs`. The file name becomes the address, and `order` sets its place in the sidebar:

```md
---
title: Opening hours
order: 4
---

# Opening hours

## Weekdays
```

Second and third level headings make the “on this page” list.
