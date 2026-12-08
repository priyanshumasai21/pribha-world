import type { GuideId } from '../realtour/guide';
import type { PlaceKey } from '../realtour/videos';

/** A real Street View viewpoint. */
export interface StreetViewSpot {
  label: string;
  lat: number;
  lon: number;
  /** Compass heading to face on arrival (degrees, 0 = north). */
  heading: number;
  pitch?: number;
}

export interface FoodItem {
  ko: string;
  rom: string;
  en: string;
  what: string;
  spicy: 0 | 1 | 2 | 3;
}

/** A real-world destination: everything shown is real photography, Street View or real 360° video. */
export interface RealDestination {
  id: string;
  name: string;
  nativeName: string;
  city: string;
  region: string;
  blurb: string;
  lat: number;
  lon: number;
  streetSpots: StreetViewSpot[];
  landmarks: { name: string; lat: number; lon: number }[];
  /** YouTube IDs of real 360° videos for the guided tour (see realtour/videos.ts). */
  videos: string[];
  places: PlaceKey[];
  local: GuideId;
  foods?: FoodItem[];
}

export type TourStatus = 'live' | 'coming-soon';

export interface Tour {
  id: string;
  index: number;
  country: string;
  nativeCountry: string;
  tagline: string;
  status: TourStatus;
  accent: [string, string];
  destinations: RealDestination[];
}
