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
  solara: {
    colors: { bg: 'cool white', text: 'ink', 'surface-2': 'night blue-black', primary: 'ink', 'primary-2': 'brick red' },
    label: '70s future (five-color lines, wide space-age lettering, night and white)',
    fonts: 'https://fonts.googleapis.com/css2?family=Michroma&family=Outfit:wght@400;500;600;700&display=swap',
    recommended: ['supergraphic', 'ribbon', 'features', 'parallax', 'tourDates', 'testimonials', 'gallery'],
  },
  vector: {
    colors: { bg: 'warm black', text: 'soft white', 'surface-2': 'near black', primary: 'amber' },
    label: 'retro future / software / docs (black and amber, centered, green-screen code)',
    fonts: 'https://fonts.googleapis.com/css2?family=Bruno+Ace&family=IBM+Plex+Mono:wght@400;500&family=Saira:wght@400;500;600;700&display=swap',
    recommended: ['lightGrid', 'features', 'terminal', 'stats', 'faq', 'cta'],
  },
  concourse: {
    colors: { bg: 'white', text: 'navy', 'surface-2': 'night navy', primary: 'orange' },
    label: '60s future / attractions / events / travel (white pavilion, monorail, day into night)',
    fonts: 'https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600;700&family=Righteous&display=swap',
    recommended: ['pavilion', 'features', 'beamway', 'pricing', 'faq', 'cta'],
  },
}
