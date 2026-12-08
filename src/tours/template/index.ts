/**
 * TEMPLATE — copy this folder to /src/tours/<country-id>/ to add a real-world country tour.
 * Everything must be real imagery:
 *  - streetSpots: Google Street View viewpoints (lat/lon/heading)
 *  - videos: YouTube IDs of real 360° walking videos (add them to realtour/videos.ts with credits)
 *  - real 360° photos are found automatically on Wikimedia Commons near lat/lon
 * Then register the tour in /src/tours/registry.ts.
 */
import type { Tour } from '../types';

export const templateTour: Tour = {
  id: 'template',
  index: 0,
  country: 'Country name',
  nativeCountry: 'Native name',
  tagline: 'One line that sells the trip.',
  status: 'coming-soon',
  accent: ['#888888', '#444444'],
  destinations: [
    {
      id: 'place-1',
      name: 'Place name',
      nativeName: 'Native name',
      city: 'City',
      region: 'Region',
      blurb: 'Short description.',
      lat: 0,
      lon: 0,
      streetSpots: [{ label: 'Viewpoint', lat: 0, lon: 0, heading: 0 }],
      landmarks: [],
      videos: [],
      live: [],
      places: ['seoul'],
      local: 'minji',
    },
  ],
};
