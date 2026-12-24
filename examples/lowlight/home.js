// ============================================================
// examples/lowlight/home.js — a home page for the lowlight theme, for a
// made-up film. To try it in a LodeStar project with this package installed:
//
//   cp examples/lowlight/home.js        your-project/src/config/home.js
//   cp examples/lowlight/images/*.svg   your-project/src/assets/images/
//
// then set `theme = 'lowlight'` in src/config/site.js, and for the slanted
// section wipes set `enabled: true, effect: 'cut'` in src/config/motion.js.
// ============================================================

export const homePage = {
  slug: '', name: 'Home', view: 'home', seo: {
    title:       'Lowlight. In theaters March 12.',
    description: 'Every night the lamp goes out. Every night something swims closer.',
  },
}

export const homeSections = [

  { module: 'titleCard', props: {
      title:    'L[O]W\nLIGHT',
      heading:  'Lowlight',
      mark:     'eye',
      scene:    'peaks',
      eyebrow:  'In theaters March 12',
      subtitle: 'Every night the lamp goes out. Every night something swims closer.',
      primaryCta:   { label: 'Get tickets', to: '/#showtimes' },
      secondaryCta: { label: 'See the stills', to: '/#stills' },
  }},

  { module: 'ticker', props: {
      items: ['Don’t look at the water', 'Keep the log', 'Count the stairs'],
  }},

  { module: 'features', id: 'story', props: {
      title:   'Three keepers. One left to tell it.',
      columns: 3,
      items: [
        { icon: 'lowlight-light.svg',   title: 'The light',   text: 'Built to warn ships away. Nobody asked what else had been following it in.' },
        { icon: 'lowlight-island.svg',  title: 'The island',  text: 'Eleven acres of rock, one radio, and a supply boat that comes on the first of the month.' },
        { icon: 'lowlight-logbook.svg', title: 'The logbook', text: 'Forty years of entries in the same handwriting, by six different men.' },
      ],
  }},

  { module: 'gallery', id: 'stills', props: {
      title:  'Scenes, cut out',
      images: [
        { src: 'lowlight-boat.svg',   alt: 'The last supply boat' },
        { src: 'lowlight-stairs.svg', alt: 'Rook climbs to the lamp' },
        { src: 'lowlight-beam.svg',   alt: 'What the beam found' },
      ],
  }},

  // schema: false — tourDates' structured data describes concerts, not screenings
  { module: 'tourDates', id: 'showtimes', props: {
      title: 'Opening weekend',
      schema: false,
      groupByMonth: false,
      shows: [
        { date: '2027-03-12', time: '7:00 PM', venue: 'The Regent, Main Hall', city: 'Harbor Street', ticketUrl: 'https://example.com' },
        { date: '2027-03-13', time: '6:30 PM', venue: 'Harbor Street Cinema',  city: 'Harbor Street', ticketUrl: 'https://example.com' },
        { date: '2027-03-13', time: '8:15 PM', venue: 'Bluebird Drive-In',     city: 'Route 9',       status: 'sold-out' },
      ],
  }},

  { module: 'testimonials', props: {
      items: [
        { quote: 'I slept with every lamp on. Then I unplugged them.', author: 'Sample review', role: 'The Harbor Courier' },
      ],
  }},

  { module: 'billingBlock', props: {
      title: 'March 12',
      credits: [
        { role: 'Written and directed by', name: 'Ines Marlowe' },
        { role: 'Starring',    name: ['Tobias Rook', 'Wren Adeyemi'] },
        { role: 'Photography', name: 'Lena Voss' },
        { role: 'Editing',     name: 'Paul Okafor' },
        { role: 'Music',       name: 'The Fog Signals' },
      ],
      note: 'Lowlight is a made-up film used as sample content.',
  }},

]
