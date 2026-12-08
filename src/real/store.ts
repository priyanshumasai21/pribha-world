import { create } from 'zustand';
import type { FilterId } from '../engine/filters';

export type Mode = 'street' | 'aerial' | 'live';
export type StreetSource = 'street' | 'photos' | 'mine';

/** Anything that shows a panorama implements this, so keyboard, joysticks, VR and autoplay drive it the same way. */
export interface PanoController {
  /** Turn right/look up in degrees. */
  rotate: (dYawDeg: number, dPitchDeg: number) => void;
  zoom: (delta: number) => void;
  /** Step forward (1) / back (-1). Returns false if there's nowhere to go. */
  step: (dir: 1 | -1) => boolean;
  /** Side-step left (-1) / right (1). */
  strafe?: (dir: 1 | -1) => boolean;
  goTo?: (lat: number, lon: number, heading?: number) => void;
  /** Photo mode: a canvas of the current view (photo spheres only). */
  capture?: () => HTMLCanvasElement | null;
}

export const bus: { ctl: PanoController | null } = { ctl: null };
export const axes = { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };

export interface Geo {
  lat: number;
  lon: number;
  heading: number | null; // degrees from north, null when unknown (most photo spheres)
}

interface ExplorerState {
  active: boolean;
  destIndex: number;
  mode: Mode;
  source: StreetSource;
  photoIndex: number;
  filter: FilterId;
  gyro: boolean;
  help: boolean;
  hideUi: boolean;
  captions: boolean;
  autoplay: boolean;
  step: number;
  geo: Geo | null;
  /** Street View is showing Google's keyless embed (our keys can't steer it). */
  svEmbed: boolean;
  /** Phone-in-headset stereo mode (Google Cardboard style). */
  cardboard: boolean;
  mirror: boolean;
  panel: null | 'local' | 'social' | 'audio';
  open: (destIndex?: number, mode?: Mode) => void;
  close: () => void;
  setDest: (i: number) => void;
  setMode: (m: Mode) => void;
  setSource: (s: StreetSource) => void;
  setPhoto: (i: number) => void;
  setFilter: (f: FilterId) => void;
  setGeo: (g: Geo) => void;
  setPanel: (p: ExplorerState['panel']) => void;
  toggle: (k: 'gyro' | 'help' | 'hideUi' | 'captions' | 'autoplay' | 'mirror' | 'cardboard') => void;
  advance: () => void;
}

export const useReal = create<ExplorerState>((set) => ({
  active: false,
  destIndex: 0,
  mode: 'street',
  source: 'photos',
  photoIndex: 0,
  filter: 'live',
  gyro: false,
  help: false,
  hideUi: false,
  captions: true,
  autoplay: false,
  step: 0,
  geo: null,
  svEmbed: false,
  cardboard: false,
  mirror: false,
  panel: null,
  open: (destIndex = 0, mode = 'street') =>
    set({ active: true, destIndex, mode, source: 'street', photoIndex: 0, autoplay: false, step: 0, hideUi: false }),
  close: () => set({ active: false, cardboard: false, autoplay: false, hideUi: false, panel: null }),
  setDest: (destIndex) => set({ destIndex, photoIndex: 0, autoplay: false, step: 0, geo: null }),
  setMode: (mode) => set({ mode, photoIndex: 0 }),
  setSource: (source) => set({ source, photoIndex: 0, autoplay: false }),
  setPhoto: (photoIndex) => set({ photoIndex }),
  setFilter: (filter) => set({ filter }),
  setGeo: (geo) =>
    set((s) => (s.geo && s.geo.lat === geo.lat && s.geo.lon === geo.lon && s.geo.heading === geo.heading ? s : { geo })),
  setPanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),
  toggle: (k) => set((s) => ({ [k]: !s[k] }) as Partial<ExplorerState>),
  advance: () => set((s) => ({ step: s.step + 1 })),
}));
