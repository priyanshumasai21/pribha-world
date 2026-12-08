import { create } from 'zustand';
import { seoulWalkingTour, type TourChapter } from '../tours/south-korea/walkingTour';
import { getTour } from '../tours/registry';
import { useWorld } from './store';

export const TOUR = seoulWalkingTour;
export const TOTAL = TOUR.chapters.reduce((s, c) => s + c.duration, 0);

/** Start time of each chapter on the overall timeline. */
export const CHAPTER_START = TOUR.chapters.reduce<number[]>((acc, _c, i) => [...acc, i ? acc[i - 1] + TOUR.chapters[i - 1].duration : 0], []);

export function chapterAt(t: number): { index: number; chapter: TourChapter; local: number } {
  let i = TOUR.chapters.length - 1;
  while (i > 0 && t < CHAPTER_START[i]) i--;
  return { index: i, chapter: TOUR.chapters[i], local: t - CHAPTER_START[i] };
}

interface TourState {
  active: boolean;
  playing: boolean;
  t: number;
  speed: number;
  captions: boolean;
  chapterIndex: number;
  /** Bumps when the timeline jumps so the director re-snaps the camera. */
  seekToken: number;
  start: () => void;
  stop: (freeRoam?: boolean) => void;
  toggle: () => void;
  seek: (t: number) => void;
  setSpeed: (s: number) => void;
  toggleCaptions: () => void;
  setT: (t: number) => void;
}

/** Point the world (scene + lighting) at the given chapter. */
function applyChapter(c: TourChapter) {
  const w = useWorld.getState();
  const idx = getTour(w.tourId).destinations.findIndex((d) => d.id === c.destId);
  useWorld.setState({ screen: 'explore', destIndex: idx >= 0 ? idx : w.destIndex, lighting: c.lighting, mode: 'drone' });
}

function fadeThrough(fn: () => void) {
  useWorld.setState({ fading: true });
  window.setTimeout(() => {
    fn();
    window.setTimeout(() => useWorld.setState({ fading: false }), 350);
  }, 380);
}

export const useTour = create<TourState>((set, get) => ({
  active: false,
  playing: false,
  t: 0,
  speed: 1,
  captions: true,
  chapterIndex: 0,
  seekToken: 0,

  start: () =>
    fadeThrough(() => {
      applyChapter(TOUR.chapters[0]);
      set((s) => ({ active: true, playing: true, t: 0, chapterIndex: 0, seekToken: s.seekToken + 1 }));
    }),

  stop: (freeRoam = false) => {
    if (freeRoam) {
      const c = TOUR.chapters[get().chapterIndex];
      useWorld.setState({ mode: c.fly ? 'drone' : 'walk' });
      set({ active: false, playing: false });
    } else
      fadeThrough(() => {
        set({ active: false, playing: false });
        useWorld.getState().teleport(useWorld.getState().destIndex);
      });
  },

  toggle: () => set((s) => ({ playing: !s.playing })),

  seek: (t) => {
    const next = Math.max(0, Math.min(TOTAL - 0.01, t));
    const { index } = chapterAt(next);
    const jump = () => {
      applyChapter(TOUR.chapters[index]);
      set((s) => ({ t: next, chapterIndex: index, seekToken: s.seekToken + 1 }));
    };
    if (index !== get().chapterIndex) fadeThrough(jump);
    else jump();
  },

  setSpeed: (speed) => set({ speed }),
  toggleCaptions: () => set((s) => ({ captions: !s.captions })),

  /** Advance the clock (called every frame by the director). Handles chapter cuts. */
  setT: (t) => {
    if (t >= TOTAL) {
      set({ t: TOTAL - 0.01, playing: false });
      return;
    }
    const { index } = chapterAt(t);
    if (index !== get().chapterIndex) {
      set({ t, chapterIndex: index, playing: false });
      fadeThrough(() => {
        applyChapter(TOUR.chapters[index]);
        set((s) => ({ playing: true, seekToken: s.seekToken + 1 }));
      });
    } else set({ t });
  },
}));
