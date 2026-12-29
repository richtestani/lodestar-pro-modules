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
    title:       'Meridian Center. A museum of the future.',
    description: 'Ride the monorail, sit under the dome and see how the 1960s thought today would look. Open every day but Tuesday.',
  },
}

export const homeSections = [

  { module: 'pavilion', props: {
      title:    'Spend a day in tomorrow',
      subtitle: 'A museum of the future, the way it looked in 1964. The monorail stops at the front door.',
      primaryCta:   { label: 'Get tickets', to: '/#tickets' },
      secondaryCta: { label: 'See what’s inside', to: '/#inside' },
      night: false, // true: stars out, lights on
  }},

  { module: 'features', id: 'inside', props: {
      title:   'Three things to do before lunch',
      surface: false,
      items: [
        { icon: 'concourse-train.svg',  title: 'Ride the loop',      text: 'Twelve minutes around the grounds, on a beam 20 feet up. Sit in the nose if you’re early.' },
        { icon: 'concourse-dome.svg',   title: 'Sit under the dome', text: 'A new show on the hour, projected across all 320 panels.' },
        { icon: 'concourse-planet.svg', title: 'Leave the planet',   text: 'Strap in for launch, then walk through a moon base built for a family of four.' },
      ],
  }},

  { module: 'beamway', props: { ride: 'right' } },

  { module: 'pricing', id: 'tickets', props: {
      title: 'Tickets',
      tiers: [
        { name: 'Afternoon', price: '$14', features: ['In from 2 p.m.', 'All exhibits', 'One monorail ride'], cta: { label: 'Choose afternoon', to: '/#tickets' } },
        { name: 'All day',   price: '$22', featured: true, features: ['In from 9 a.m.', 'All exhibits and dome shows', 'Ride as often as you like'], cta: { label: 'Choose all day', to: '/#tickets' } },
        { name: 'Family',    price: '$64', features: ['Two adults, up to three kids', 'Everything in all day', 'Free parking'], cta: { label: 'Choose family', to: '/#tickets' } },
      ],
  }},

  { module: 'faq', id: 'questions', props: {
      title: 'Before you come',
      items: [
        { q: 'When are you open?', a: '9 a.m. to 9 p.m. every day but Tuesday. The last monorail leaves at 8:45.' },
        { q: 'How long should we plan for?', a: 'Four hours covers the exhibits, one dome show and lunch. Most families stay for the lights at sunset.' },
        { q: 'Is it wheelchair accessible?', a: 'Yes. Every building is step-free, and each train has space for two wheelchairs.' },
        { q: 'Can we bring food?', a: 'Yes. There are picnic tables under the beam, on the shady side of the pavilion.' },
      ],
  }},

  { module: 'cta', props: {
      title: 'Stay for the lights',
      text:  'The pavilion lights up at sunset, and the last train goes around in the dark.',
      cta:   { label: 'Get tickets', to: '/#tickets' },
  }},

]
