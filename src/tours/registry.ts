import type { Tour } from './types';
import { southKorea } from './south-korea';

/** Live tours. Add new countries here once their folder is built from /src/tours/template. */
export const TOURS: Tour[] = [southKorea];

/** Upcoming slots shown on the landing screen. */
export const COMING_SOON: { index: number; country: string; nativeCountry: string; teaser: string }[] = [
  { index: 2, country: 'Japan', nativeCountry: '日本', teaser: 'Shibuya crossings and Kyoto shrines' },
  { index: 3, country: 'India', nativeCountry: 'भारत', teaser: 'From Jaipur forts to Varanasi ghats' },
  { index: 4, country: 'Italy', nativeCountry: 'Italia', teaser: 'Roman piazzas and Amalfi cliffs' },
];

export const getTour = (id: string) => TOURS.find((t) => t.id === id) ?? TOURS[0];
