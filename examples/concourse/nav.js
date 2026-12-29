// src/config/nav.js and the footer from src/config/footer.js, as the demo has them.
export const nav = {
  style:  'classic',
  sticky: true,
  logo:   { display: 'inline' },
  links: [
    { label: 'Inside', to: '/#inside' },
    { label: 'Tickets', to: '/#tickets' },
    { label: 'Questions', to: '/#questions' },
  ],
}

export const footer = {
  style: 'minimal', // the name and one line, centered
  legal: '© {year} Meridian Center. A made-up museum, for the concourse theme demo.',
  fineprint: '',
}
