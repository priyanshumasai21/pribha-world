import { create } from 'zustand';
import type { GuideId, Lang } from './guide';
import { BUILTIN_VIDEOS, loadCustomVideos, saveCustomVideos, type TourVideo } from './videos';

const pref = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(`pribha.${k}`);
    return v === null ? d : (JSON.parse(v) as T);
  } catch {
    return d;
  }
};
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(`pribha.${k}`, JSON.stringify(v));
  } catch {
    /* ignore */
  }
};

const navLang = (): Lang => {
  const l = (typeof navigator !== 'undefined' ? navigator.language : 'en').slice(0, 2);
  return (['en', 'hi', 'es', 'fr', 'ja', 'ko'] as Lang[]).includes(l as Lang) ? (l as Lang) : 'en';
};

interface VideoTourState {
  active: boolean;
  videos: TourVideo[];
  current: string; // video id
  guide: GuideId;
  lang: Lang;
  voice: boolean;
  geminiKey: string;
  open: (id?: string) => void;
  close: () => void;
  play: (id: string) => void;
  next: (dir?: 1 | -1) => void;
  addVideo: (v: TourVideo) => void;
  removeVideo: (id: string) => void;
  setGuide: (g: GuideId) => void;
  setLang: (l: Lang) => void;
  setVoice: (v: boolean) => void;
  setGeminiKey: (k: string) => void;
}

const envGemini = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';

export const useVideoTour = create<VideoTourState>((set, get) => ({
  active: false,
  videos: [...BUILTIN_VIDEOS, ...loadCustomVideos()],
  current: BUILTIN_VIDEOS[0].id,
  guide: pref<GuideId>('guide', 'minji'),
  lang: pref<Lang>('lang', navLang()),
  voice: pref('voice', true),
  geminiKey: envGemini || pref('geminiKey', ''),

  open: (id) => set((s) => ({ active: true, current: id ?? s.current })),
  close: () => set({ active: false }),
  play: (current) => set({ current }),
  next: (dir = 1) => {
    const { videos, current } = get();
    const i = videos.findIndex((v) => v.id === current);
    set({ current: videos[(i + dir + videos.length) % videos.length].id });
  },
  addVideo: (v) => {
    const videos = [...get().videos.filter((x) => x.id !== v.id), { ...v, custom: true }];
    saveCustomVideos(videos.filter((x) => x.custom));
    set({ videos, current: v.id });
  },
  removeVideo: (id) => {
    const videos = get().videos.filter((x) => x.id !== id || !x.custom);
    saveCustomVideos(videos.filter((x) => x.custom));
    set((s) => ({ videos, current: s.current === id ? videos[0].id : s.current }));
  },
  setGuide: (guide) => {
    save('guide', guide);
    set({ guide });
  },
  setLang: (lang) => {
    save('lang', lang);
    set({ lang });
  },
  setVoice: (voice) => {
    save('voice', voice);
    set({ voice });
  },
  setGeminiKey: (k) => {
    save('geminiKey', k.trim());
    set({ geminiKey: envGemini || k.trim() });
  },
}));
