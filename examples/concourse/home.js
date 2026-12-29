// ============================================================
// examples/concourse/home.js — a home page for the concourse theme, for a
// made-up science and transit museum. The place, prices and hours are all
// sample content. To try it in a LodeStar project with this package installed:
//
//   cp examples/concourse/home.js    your-project/src/config/home.js
//   cp examples/concourse/images/*   your-project/src/assets/images/
//
// then set `theme = 'concourse'` in src/config/site.js. nav.js next to this
// file has the nav and footer settings the demo uses.
// ============================================================

export const homePage = {
  slug: '', name: 'Home', view: 'home', seo: {
    title:       'Meridian Center. A museum of tomorrow.',
    description: 'Rides, shows and rooms from the future we were promised. Open every day but Tuesday.',
  },
}

export const homeSections = [

  { module: 'highway', props: {
      kicker:   'See tomorrow from the driver’s seat',
      title:    'Take the high road',
      subtitle: 'Meridian Center is a museum of the future, the way 1964 pictured it. You can ride in most of it.',
      primaryCta:   { label: 'Get tickets', to: '/#tickets' },
      secondaryCta: { label: 'See the rides', to: '/#rides' },
  }},

  { module: 'features', id: 'rides', props: {
      title:   'Pick a direction',
      surface: false,
      items: [
        { icon: 'concourse-launch.svg', title: 'Straight up',    text: 'Strap in, count down, and see the coast from 90 miles overhead.' },
        { icon: 'concourse-deep.svg',   title: 'Way down',       text: 'Six seats, one big window and whatever swims past it.' },
        { icon: 'concourse-house.svg',  title: 'Home by dinner', text: 'Walk through a house that turns to follow the sun. The kitchen still works.' },
      ],
  }},

  { module: 'flyover', props: { ride: 'right' } },

  { module: 'pricing', id: 'tickets', props: {
      title: 'Tickets',
      tiers: [
        { name: 'Afternoon', price: '$14', features: ['In from 2 p.m.', 'Every exhibit', 'One ride of your choice'], cta: { label: 'Choose afternoon', to: '/#tickets' } },
        { name: 'All day',   price: '$22', featured: true, features: ['In from 9 a.m.', 'Every exhibit', 'Every ride, twice if you like'], cta: { label: 'Choose all day', to: '/#tickets' } },
        { name: 'Family',    price: '$64', features: ['Two adults, up to three kids', 'Everything in all day', 'Free parking'], cta: { label: 'Choose family', to: '/#tickets' } },
      ],
  }},

  { module: 'faq', id: 'questions', props: {
      title: 'Before you come',
      items: [
        { q: 'When are you open?', a: '9 a.m. to 9 p.m. every day but Tuesday. The last ride leaves at 8:45.' },
        { q: 'How long should we plan for?', a: 'Four hours covers the exhibits, two rides and lunch.' },
        { q: 'Is it wheelchair accessible?', a: 'Yes. Every building is step-free, and each ride has a car you can roll into.' },
        { q: 'Can we bring food?', a: 'Yes. There are picnic tables on the terrace, under the road.' },
      ],
  }},

  { module: 'cta', props: {
      title: 'Tomorrow opens at nine',
      text:  'Buy online and walk straight in.',
      cta:   { label: 'Get tickets', to: '/#tickets' },
  }},

]
