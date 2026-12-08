import { create } from 'zustand';
import type { LightingId } from '../engine/lighting';
import { useWorld } from '../state/store';
import { REAL_TOUR } from './realTour';

export type RealSource = 'street' | 'photos' | 'mine';

/** Anything that can show a panorama implements this, so keyboard, joysticks and the tour drive it the same way. */
export interface PanoController {
  rotate: (dYawDeg: number, dPitchDeg: number) => void;
  zoom: (delta: number) => void;
  /** Move to the next panorama forward (1) or back (-1). Returns false if there's nowhere to go. */
  step: (dir: 1 | -1) => boolean;
  /** Street View only: jump to a location. */
  goTo?: (lat: number, lon: number, heading: number) => void;
}

export const bus: { ctl: PanoController | null } = { ctl: null };

/** Analogue input from the on-screen joysticks (−1…1). */
export const axes = { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };

interface RealState {
  active: boolean;
  destIndex: number;
  source: RealSource;
  photoIndex: number;
  mood: LightingId | null;
  gyro: boolean;
  help: boolean;
  captions: boolean;
  tour: { on: boolean; chapter: number; step: number };
  open: (destIndex?: number) => void;
  close: () => void;
  setDest: (i: number) => void;
  setSource: (s: RealSource) => void;
  setPhoto: (i: number) => void;
  setMood: (m: LightingId | null) => void;
  toggleGyro: () => void;
  toggleHelp: () => void;
  toggleCaptions: () => void;
  startTour: () => void;
  stopTour: () => void;
  advanceTour: () => void;
}

export const useReal = create<RealState>((set, get) => ({
  active: false,
  destIndex: 0,
  source: 'photos',
  photoIndex: 0,
  mood: null,
  gyro: false,
  help: false,
  captions: true,
  tour: { on: false, chapter: 0, step: 0 },

  open: (destIndex) =>
    set({
      active: true,
      destIndex: destIndex ?? useWorld.getState().destIndex,
      source: useWorld.getState().apiKey ? 'street' : 'photos',
      photoIndex: 0,
    }),
  close: () => set({ active: false, tour: { on: false, chapter: 0, step: 0 } }),
  setDest: (destIndex) => set({ destIndex, photoIndex: 0 }),
  setSource: (source) => set({ source, photoIndex: 0, tour: { ...get().tour, on: source === 'street' && get().tour.on } }),
  setPhoto: (photoIndex) => set({ photoIndex }),
  setMood: (mood) => set({ mood }),
  toggleGyro: () => set((s) => ({ gyro: !s.gyro })),
  toggleHelp: () => set((s) => ({ help: !s.help })),
  toggleCaptions: () => set((s) => ({ captions: !s.captions })),

  startTour: () => set({ source: 'street', tour: { on: true, chapter: 0, step: 0 } }),
  stopTour: () => set((s) => ({ tour: { ...s.tour, on: false } })),
  advanceTour: () =>
    set((s) => {
      const c = REAL_TOUR[s.tour.chapter];
      if (s.tour.step + 1 < c.steps) return { tour: { ...s.tour, step: s.tour.step + 1 } };
      if (s.tour.chapter + 1 < REAL_TOUR.length) return { tour: { on: true, chapter: s.tour.chapter + 1, step: 0 } };
      return { tour: { ...s.tour, on: false } };
    }),
}));
