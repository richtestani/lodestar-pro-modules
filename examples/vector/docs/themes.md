---
title: Themes
order: 3
---

# Themes

A theme sets the colors, type and shapes. No module has a color or font of its own.

## Switch themes

Change one word in `src/config/site.js`:

```js
export const theme = 'vector'
```

The fonts change with it, and the dev server reloads when you save.

| Theme | Made for |
|---|---|
| `north` | Anything. This is the default |
| `fresh` | Services and trades |
| `pulse` | Tech, software and startups |
| `harvest` | Restaurants and cafes |
| `press` | Publishing and service companies |

## Change a color

Put it in `src/themes/overrides.css`. It wins over the theme, and stays if you switch to another one.

```css
:root {
  --primary:    #ff5b2e;
  --on-primary: #030c0e;
}
```

The Theme tool in `/__tools` writes this file for you and checks the contrast as you go.

## Change a module’s styles

Use `src/themes/custom.css`. It loads last, so it always wins.

```css
:root:root .stat-value {
  color: var(--stripe-1);
}
```

### Why the double `:root`

Some themes come with a rules file that restyles modules. Those rules start with `:root:root`, so yours need to as well.

## Install a pro theme

From inside the `lodestar-pro-modules` folder:

```bash
node install.mjs ../your-site
```

Then set `theme` to its name. There’s nothing else to connect.
