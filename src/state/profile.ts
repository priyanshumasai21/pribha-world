import { create } from 'zustand';
import type { Look } from '../realtour/GuideCharacter';

/** Your traveler profile: shown in the mirror cam, on the mini-map and to other travelers. */
export interface Profile {
  name: string;
  country: string; // ISO 3166-1 alpha-2, used for the flag
  look: Look;
  /** Your real photo (square JPEG data URL, 256 px). Travelers see this instead of a cartoon avatar. */
  photo: string;
  /** How you like to explore Korea. */
  style: 'food' | 'photo' | 'relaxed' | 'hanbok' | 'culture';
  /** Travel passport: destination id → ISO date of first visit. */
  stamps: Record<string, string>;
  /** Accessibility: root text scale (1, 1.15, 1.3) and reduced motion. */
  textScale: number;
  reduceMotion: boolean;
  /** Private mode: explore without appearing to other travelers. */
  privateMode: boolean;
}

export const SKIN_TONES = ['#f8d9c4', '#f1c9a5', '#e2b08a', '#d39a6a', '#b97f55', '#9a6340', '#7a4a2c', '#5a341f', '#3e2415'];
export const HAIR_COLORS = ['#111111', '#3b2a20', '#6b4423', '#a0703c', '#d8b26e', '#e6e1d8', '#b5462f', '#6b6b6b', '#5b4bd6'];

const DEFAULT: Profile = {
  name: 'Traveler',
  country: (typeof navigator !== 'undefined' ? navigator.language.split('-')[1] : '') || 'IN',
  look: {
    skin: '#d39a6a',
    hair: 'short',
    hairColor: '#111111',
    outfit: 'street',
    primary: '#2b3a55',
    secondary: '#f0c05a',
    bottom: '#1f2937',
    face: 'oval',
    build: 'regular',
  },
  photo: '',
  style: 'relaxed',
  stamps: {},
  textScale: 1,
  reduceMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  privateMode: false,
};

const load = (): Profile => {
  try {
    const p = JSON.parse(localStorage.getItem('pribha.profile') || 'null') as Profile | null;
    return p ? { ...DEFAULT, ...p, look: { ...DEFAULT.look, ...p.look } } : DEFAULT;
  } catch {
    return DEFAULT;
  }
};

interface ProfileState extends Profile {
  creatorOpen: boolean;
  update: (p: Partial<Profile>) => void;
  setLook: (l: Partial<Look>) => void;
  openCreator: (open: boolean) => void;
  stamp: (destId: string) => boolean;
  passportOpen: boolean;
  openPassport: (open: boolean) => void;
}

export const useProfile = create<ProfileState>((set, get) => {
  const persist = () => {
    const { name, country, look, photo, style, stamps, textScale, reduceMotion, privateMode } = get();
    try {
      localStorage.setItem('pribha.profile', JSON.stringify({ name, country, look, photo, style, stamps, textScale, reduceMotion, privateMode }));
    } catch {
      /* ignore */
    }
  };
  return {
    ...load(),
    creatorOpen: false,
    update: (p) => {
      set(p);
      persist();
    },
    setLook: (l) => {
      set((s) => ({ look: { ...s.look, ...l } }));
      persist();
    },
    openCreator: (creatorOpen) => set({ creatorOpen }),
    passportOpen: false,
    openPassport: (passportOpen) => set({ passportOpen }),
    /** Returns true the first time a destination is stamped. */
    stamp: (destId) => {
      if (get().stamps[destId]) return false;
      set((s) => ({ stamps: { ...s.stamps, [destId]: new Date().toISOString().slice(0, 10) } }));
      persist();
      return true;
    },
  };
});

/** 🇰🇷-style flag from a country code (regional indicator letters). */
export const flag = (cc: string) =>
  cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🏳️';

export const COUNTRIES: [string, string][] = [
  ['IN', 'India'], ['KR', 'South Korea'], ['US', 'United States'], ['GB', 'United Kingdom'], ['JP', 'Japan'], ['CN', 'China'],
  ['FR', 'France'], ['DE', 'Germany'], ['ES', 'Spain'], ['IT', 'Italy'], ['BR', 'Brazil'], ['MX', 'Mexico'], ['CA', 'Canada'],
  ['AU', 'Australia'], ['NG', 'Nigeria'], ['ZA', 'South Africa'], ['EG', 'Egypt'], ['SA', 'Saudi Arabia'], ['AE', 'UAE'],
  ['ID', 'Indonesia'], ['PH', 'Philippines'], ['VN', 'Vietnam'], ['TH', 'Thailand'], ['NP', 'Nepal'], ['BD', 'Bangladesh'],
  ['PK', 'Pakistan'], ['LK', 'Sri Lanka'], ['TR', 'Türkiye'], ['RU', 'Russia'], ['AR', 'Argentina'], ['KE', 'Kenya'],
];

export const STYLES: [Profile['style'], string][] = [
  ['food', 'Street-food explorer'],
  ['photo', 'Cultural photographer'],
  ['relaxed', 'Relaxed sightseer'],
  ['hanbok', 'Hanbok wearer'],
  ['culture', 'History & culture lover'],
];

/** Centre-crops an image (file or video frame) to a square JPEG data URL. */
export function squareJpeg(src: CanvasImageSource, w: number, h: number, size: number, mirror = false): string {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const s = Math.min(w, h);
  if (mirror) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.82);
}

/** A smaller copy for sending to other travelers (keeps messages light). */
export function shrinkPhoto(dataUrl: string, size = 96): Promise<string> {
  return new Promise((resolve) => {
    if (!dataUrl) return resolve('');
    const img = new Image();
    img.onload = () => resolve(squareJpeg(img, img.naturalWidth, img.naturalHeight, size));
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}
