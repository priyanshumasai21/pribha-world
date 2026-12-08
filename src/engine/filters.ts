/**
 * Atmosphere filters for real photo spheres (Wikimedia Commons and your own 360° photos).
 * Google Street View and YouTube imagery are always shown unaltered, as their terms require.
 */
export type FilterId = 'off' | 'live' | 'morning' | 'golden' | 'night' | 'rain-night' | 'blossom';

export interface FilterPreset {
  id: FilterId;
  label: string;
  css: string; // CSS filter applied to the photo sphere
  grade: { color: string; blend: 'soft-light' | 'multiply' | 'overlay' | 'color' | 'screen'; opacity: number };
  effect: 'rain' | 'petals' | null;
  swatch: [string, string];
}

export const FILTERS: Record<Exclude<FilterId, 'live'>, FilterPreset> = {
  off: { id: 'off', label: 'Original', css: 'none', grade: { color: '#000', blend: 'soft-light', opacity: 0 }, effect: null, swatch: ['#9aa', '#566'] },
  morning: { id: 'morning', label: 'Crisp Morning', css: 'brightness(1.06) contrast(1.06) saturate(1.08)', grade: { color: '#bfe3ff', blend: 'soft-light', opacity: 0.35 }, effect: null, swatch: ['#bfe3ff', '#6fb6ff'] },
  golden: { id: 'golden', label: 'Golden Hour', css: 'contrast(1.05) saturate(1.15) sepia(.18)', grade: { color: '#ff9a4d', blend: 'soft-light', opacity: 0.4 }, effect: null, swatch: ['#ffb36b', '#d9614a'] },
  night: { id: 'night', label: 'Seoul Night', css: 'brightness(.62) contrast(1.15) saturate(1.2) hue-rotate(-8deg)', grade: { color: '#1d2b6b', blend: 'multiply', opacity: 0.35 }, effect: null, swatch: ['#3a4aa8', '#10173a'] },
  'rain-night': { id: 'rain-night', label: 'Rainy Seoul Night', css: 'brightness(.58) contrast(1.12) saturate(.9)', grade: { color: '#3b5878', blend: 'multiply', opacity: 0.4 }, effect: 'rain', swatch: ['#5f7d93', '#1b2733'] },
  blossom: { id: 'blossom', label: 'Cherry Blossom Spring', css: 'brightness(1.05) saturate(1.1)', grade: { color: '#ffc6dc', blend: 'soft-light', opacity: 0.35 }, effect: 'petals', swatch: ['#ffd1e3', '#f28ab2'] },
};

export const FILTER_ORDER: FilterId[] = ['off', 'live', 'morning', 'golden', 'night', 'rain-night', 'blossom'];
