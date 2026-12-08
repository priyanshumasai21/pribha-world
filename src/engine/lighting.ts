export type LightingId = 'golden' | 'day' | 'rain' | 'neon';

export interface LightingPreset {
  id: LightingId;
  label: string;
  /** Sun direction: elevation above horizon & azimuth (degrees). */
  sunElevation: number;
  sunAzimuth: number;
  sunColor: string;
  sunIntensity: number;
  skyColor: string;
  groundColor: string;
  hemiIntensity: number;
  /** When set, drei <Sky> is replaced by a flat background colour. */
  background: string | null;
  turbidity: number;
  rayleigh: number;
  fogColor: string;
  fogDensity: number;
  exposure: number;
  /** 0–1: how strongly building windows and neon signs glow. */
  glow: number;
  rain: boolean;
  stars: boolean;
  /** Screen-space colour grade, applied over both the fallback world and Google tiles. */
  grade: { color: string; blend: 'soft-light' | 'multiply' | 'overlay' | 'color' | 'screen'; opacity: number };
  /** Swatch for the switcher button. */
  swatch: [string, string];
}

export const LIGHTING: Record<LightingId, LightingPreset> = {
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    sunElevation: 7,
    sunAzimuth: 250,
    sunColor: '#ffb36b',
    sunIntensity: 2.6,
    skyColor: '#ffd3a1',
    groundColor: '#5a4136',
    hemiIntensity: 0.9,
    background: null,
    turbidity: 10,
    rayleigh: 3,
    fogColor: '#e9c4a0',
    fogDensity: 0.00036,
    exposure: 0.62,
    glow: 0.35,
    rain: false,
    stars: false,
    grade: { color: '#ff9a4d', blend: 'soft-light', opacity: 0.32 },
    swatch: ['#ffb36b', '#d9614a'],
  },
  day: {
    id: 'day',
    label: 'Clear Day',
    sunElevation: 52,
    sunAzimuth: 160,
    sunColor: '#ffffff',
    sunIntensity: 2.8,
    skyColor: '#cfe8ff',
    groundColor: '#6d7a5c',
    hemiIntensity: 1.1,
    background: null,
    turbidity: 3,
    rayleigh: 1.1,
    fogColor: '#c7dcea',
    fogDensity: 0.00024,
    exposure: 0.62,
    glow: 0,
    rain: false,
    stars: false,
    grade: { color: '#ffffff', blend: 'soft-light', opacity: 0 },
    swatch: ['#7cc4ff', '#2f7fd1'],
  },
  rain: {
    id: 'rain',
    label: 'Rainy Mood',
    sunElevation: 30,
    sunAzimuth: 200,
    sunColor: '#a9b6c2',
    sunIntensity: 0.55,
    skyColor: '#8e9ba6',
    groundColor: '#2f3438',
    hemiIntensity: 1.05,
    background: '#69757f',
    turbidity: 20,
    rayleigh: 0.5,
    fogColor: '#6f7b85',
    fogDensity: 0.0012,
    exposure: 0.95,
    glow: 0.55,
    rain: true,
    stars: false,
    grade: { color: '#5f7d93', blend: 'color', opacity: 0.28 },
    swatch: ['#8e9ba6', '#3e4b56'],
  },
  neon: {
    id: 'neon',
    label: 'Neon Night',
    sunElevation: -12,
    sunAzimuth: 120,
    sunColor: '#7d6bff',
    sunIntensity: 0.35,
    skyColor: '#5a4ab8',
    groundColor: '#1a1030',
    hemiIntensity: 0.95,
    background: '#070a1a',
    turbidity: 1,
    rayleigh: 0.1,
    fogColor: '#170f33',
    fogDensity: 0.0011,
    exposure: 1.05,
    glow: 1,
    rain: false,
    stars: true,
    grade: { color: '#3a1d8f', blend: 'soft-light', opacity: 0.4 },
    swatch: ['#ff3ea5', '#19e3ff'],
  },
};

export const LIGHTING_ORDER: LightingId[] = ['golden', 'day', 'rain', 'neon'];
