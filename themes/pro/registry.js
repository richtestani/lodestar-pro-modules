// ============================================================
// themes/pro/registry.js — fonts and labels for the themes in this
// package. LodeStar reads PRO_THEMES after its own themes/registry.js
// (see scripts/theme-files.mjs in the base repo). Plain ESM with no
// imports, so plain Node can load it.
// ============================================================
export const PRO_THEMES = {
  lowlight: {
    colors: { bg: 'pale pink', text: 'bottle green', 'surface-2': 'bottle green', primary: 'bottle green', 'primary-2': 'poster red' },
    label: 'film / events / music (cut-paper title sequence, pink, green and red)',
    fonts: 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Familjen+Grotesk:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap',
    recommended: ['titleCard', 'ticker', 'features', 'gallery', 'tourDates', 'testimonials', 'billingBlock'],
  },
}
