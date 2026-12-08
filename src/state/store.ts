import { create } from 'zustand';

/** App-wide keys and settings. Keys from .env always win; others are saved in this browser only. */
const read = (k: string) => {
  try {
    return localStorage.getItem(`pribha.${k}`) ?? '';
  } catch {
    return '';
  }
};
const write = (k: string, v: string) => {
  try {
    if (v) localStorage.setItem(`pribha.${k}`, v);
    else localStorage.removeItem(`pribha.${k}`);
  } catch {
    /* storage unavailable */
  }
};

const envGoogle = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
const envFreesound = (import.meta.env.VITE_FREESOUND_API_KEY as string | undefined)?.trim() ?? '';

interface WorldState {
  /** Google key: Street View (Maps JavaScript API) + YouTube search (YouTube Data API v3). */
  apiKey: string;
  keySource: 'env' | 'local' | 'none';
  /** Freesound key: real field recordings for spatial audio. */
  freesoundKey: string;
  setApiKey: (key: string) => void;
  setFreesoundKey: (key: string) => void;
}

const storedGoogle = read('mapsKey');

export const useWorld = create<WorldState>((set) => ({
  apiKey: envGoogle || storedGoogle,
  keySource: envGoogle ? 'env' : storedGoogle ? 'local' : 'none',
  freesoundKey: envFreesound || read('freesoundKey'),
  setApiKey: (key) => {
    const k = key.trim();
    write('mapsKey', k);
    set({ apiKey: envGoogle || k, keySource: envGoogle ? 'env' : k ? 'local' : 'none' });
  },
  setFreesoundKey: (key) => {
    write('freesoundKey', key.trim());
    set({ freesoundKey: envFreesound || key.trim() });
  },
}));
