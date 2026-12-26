// ============================================================
// examples/solara/home.js — a home page for the solara theme, for a
// made-up resort. To try it in a LodeStar project with this package installed:
//
//   cp examples/solara/home.js        your-project/src/config/home.js
//   cp examples/solara/images/*.jpg   your-project/src/assets/images/
//
// then set `theme = 'solara'` in src/config/site.js.
// ============================================================

export const homePage = {
  slug: '', name: 'Home', view: 'home', seo: {
    title:       'Solara. A weekend under glass.',
    description: 'A lakeside resort under glass domes, two hours from the city.',
  },
}

export const homeSections = [

  { module: 'supergraphic', props: {
      title:    'Solara',
      image:    'solara-hero.jpg',
      imageAlt: 'Three glass domes on still water at dusk, white towers lit inside',
      focus:    '60%',
      subtitle: 'A weekend under glass, two hours from the city.',
      primaryCta: { label: 'Reserve a stay', to: '/contact' },
  }},

  // turns the title's lines out to the left
  { module: 'ribbon', props: { from: 'top' } },

  { module: 'features', id: 'rooms', props: {
      title:   'The future, as promised',
      surface: false,
      items: [
        { icon: 'solara-lounge.jpg', title: 'The lounge',     text: 'One chair, one lamp and a round window onto the lake. The ceiling dims as the sun goes down.' },
        { icon: 'solara-line.jpg',   title: 'The line',       text: 'A silent car to the outer domes, running over the water all night.' },
        { icon: 'solara-sleep.jpg',  title: 'The sleep wall', text: 'Private capsules, each lit in a color you choose at the door.' },
      ],
  }},

  { module: 'parallax', props: { title: 'Follow the lines', image: 'solara-corridor.jpg', speed: 0.12 } },

  // the lines come back in and run around the schedule and the quote
  { module: 'ribbon', props: { sections: [

    // schema: false — tourDates' structured data describes concerts
    { module: 'tourDates', id: 'evenings', props: {
        title: 'Evenings',
        schema: false,
        groupByMonth: false,
        shows: [
          { date: '2027-06-04', time: '7:40 PM',  venue: 'Sunset from the upper deck',   city: 'Tower one' },
          { date: '2027-06-05', time: '9:00 PM',  venue: 'Synthesizer recital',          city: 'The lounge' },
          { date: '2027-06-11', time: '11:15 PM', venue: 'Night car to the outer dome',  city: 'Platform two', status: 'sold-out' },
          { date: '2027-06-12', time: '9:00 PM',  venue: 'Lights down, all levels',      city: 'Every dome' },
        ],
    }},

    { module: 'testimonials', props: {
        items: [
          { quote: 'The quietest place I have ever slept. I woke up and the lake was orange.', author: 'Sample guest', role: 'Capsule 23' },
        ],
    }},

  ]}},

]
