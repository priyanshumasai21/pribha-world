/**
 * TEMPLATE — copy this folder to /src/tours/<country-id>/ to add a new country.
 *
 * 1. Copy `/src/tours/template` → `/src/tours/japan` (for example).
 * 2. Fill in the tour fields and one entry per destination below.
 *    - lat / lon: the landmark itself (Google 3D Tiles centre on this point).
 *    - ellipsoidHeight: ground height above the WGS84 ellipsoid ≈ elevation + local geoid offset.
 *    - aerial / street: camera shots in local metres (+Y up, +Z north, +X west).
 * 3. Build a stylized FallbackScene per destination with the helpers in /src/engine/kit.tsx
 *    (Terrain, Water, Buildings + generateCity, Trees, Hanok…). It is shown when no Maps key is set.
 * 4. Register the tour in /src/tours/registry.ts and set status: 'live'.
 */
import type { Tour } from '../types';
import { createElement } from 'react';
import { Terrain } from '../../engine/kit';

const flat = () => 0;
const plain = (_x: number, _z: number, _h: number, out: import('three').Color) => void out.set('#7d8288');

/** Minimal placeholder scene — replace with a real one. */
function PlaceholderScene() {
  return createElement(Terrain, { heightAt: flat, colorAt: plain });
}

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
      id: 'landmark-1',
      name: 'Landmark name',
      nativeName: 'Native landmark name',
      city: 'City',
      blurb: 'Short description.',
      lat: 0,
      lon: 0,
      ellipsoidHeight: 0,
      aerial: { position: [300, 200, -300], lookAt: [0, 0, 0] },
      street: { position: [0, 1.7, -60], lookAt: [0, 10, 0] },
      streetViewSpots: [{ label: 'Viewpoint', lat: 0, lon: 0, heading: 0 }],
      FallbackScene: PlaceholderScene,
    },
  ],
};
