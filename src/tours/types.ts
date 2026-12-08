import type { ComponentType } from 'react';

/** A position in the destination's local frame, in metres. +Y is up. */
export type Vec3 = [number, number, number];

export interface CameraShot {
  /** Camera position in local metres (origin = the landmark at ground level). */
  position: Vec3;
  /** Point the camera looks at. */
  lookAt: Vec3;
}

export interface StreetViewSpot {
  label: string;
  lat: number;
  lon: number;
  /** Compass heading to face on arrival (degrees, 0 = north). */
  heading: number;
  pitch?: number;
}

export interface Destination {
  id: string;
  /** Short label for the teleport bar. */
  name: string;
  /** Native-language label (shown beside the English name). */
  nativeName: string;
  city: string;
  blurb: string;
  lat: number;
  lon: number;
  /**
   * Approximate ground height above the WGS84 ellipsoid (metres) at lat/lon.
   * Used to place the Google 3D Tiles origin near street level. Ground-following
   * raycasts refine the real height once tiles stream in.
   */
  ellipsoidHeight: number;
  /** Aerial establishing shot used on arrival (drone mode). */
  aerial: CameraShot;
  /** Where "Walk" drops you, and which way you face. */
  street: CameraShot;
  /** Curated Google Street View viewpoints (live imagery via the Maps JavaScript API). */
  streetViewSpots: StreetViewSpot[];
  /** Stylized fallback scene, rendered when Google 3D Tiles are unavailable. */
  FallbackScene: ComponentType;
}

export type TourStatus = 'live' | 'coming-soon';

export interface Tour {
  id: string;
  /** "Tour 01" style index shown on the landing screen. */
  index: number;
  country: string;
  nativeCountry: string;
  tagline: string;
  status: TourStatus;
  /** Accent colours used on the tour card. */
  accent: [string, string];
  destinations: Destination[];
}
