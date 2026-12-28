// src/config/nav.js and the footer from src/config/footer.js, as the demo has them.
export const nav = {
  style:  'classic',
  sticky: true,
  logo:   { display: 'inline', height: 44 },
  links: [
    { label: 'The kit', to: '/#kit' },
    { label: 'Get started', to: '/#start' },
    { label: 'Docs', to: '/docs/getting-started' },
  ],
}

export const footer = {
  style: 'minimal', // the logo and one line, centered
  logo:  { height: 52 },
  legal: '© {year} LodeStar. A Vue 3 and Vite starter kit for client sites.',
  fineprint: '',
}
