import { create } from 'zustand';
import type { LightingId } from '../engine/lighting';

export type Screen = 'landing' | 'explore';
export type MoveMode = 'walk' | 'drone';
export type TilesStatus = 'off' | 'loading' | 'ready' | 'error';
export type CameraCommand = { kind: 'aerial' | 'street'; token: number };

const KEY_STORAGE = 'pribha.mapsKey';

function readStoredKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

interface WorldState {
  screen: Screen;
  tourId: string;
  destIndex: number;
  mode: MoveMode;
  lighting: LightingId;
  /** Google Maps key: .env first, then one pasted on the landing screen. */
  apiKey: string;
  keySource: 'env' | 'local' | 'none';
  tilesStatus: TilesStatus;
  tilesError: string;
  /** When true the scene uses the stylized fallback even if a key exists. */
  forceFallback: boolean;
  fading: boolean;
  camera: CameraCommand;

  enter: (tourId: string) => void;
  goHome: () => void;
  teleport: (index: number) => void;
  setMode: (mode: MoveMode) => void;
  toggleMode: () => void;
  setLighting: (id: LightingId) => void;
  setApiKey: (key: string) => void;
  setTilesStatus: (s: TilesStatus, error?: string) => void;
  setForceFallback: (v: boolean) => void;
}

const stored = readStoredKey();

export const useWorld = create<WorldState>((set, get) => {
  const fadeThen = (fn: () => void) => {
    set({ fading: true });
    window.setTimeout(() => {
      fn();
      window.setTimeout(() => set({ fading: false }), 120);
    }, 380);
  };

  return {
    screen: 'landing',
    tourId: 'south-korea',
    destIndex: 0,
    mode: 'drone',
    lighting: 'golden',
    apiKey: envKey || stored,
    keySource: envKey ? 'env' : stored ? 'local' : 'none',
    tilesStatus: 'off',
    tilesError: '',
    forceFallback: false,
    fading: false,
    camera: { kind: 'aerial', token: 0 },

    enter: (tourId) =>
      fadeThen(() =>
        set((s) => ({
          screen: 'explore',
          tourId,
          destIndex: 0,
          mode: 'drone',
          camera: { kind: 'aerial', token: s.camera.token + 1 },
        })),
      ),

    goHome: () =>
      fadeThen(() => set((s) => ({ screen: 'landing', camera: { kind: 'aerial', token: s.camera.token + 1 } }))),

    teleport: (index) => {
      if (index === get().destIndex && get().screen === 'explore') {
        set((s) => ({ mode: 'drone', camera: { kind: 'aerial', token: s.camera.token + 1 } }));
        return;
      }
      fadeThen(() =>
        set((s) => ({ destIndex: index, mode: 'drone', camera: { kind: 'aerial', token: s.camera.token + 1 } })),
      );
    },

    setMode: (mode) => {
      if (mode === get().mode) return;
      if (mode === 'walk') {
        fadeThen(() => set((s) => ({ mode, camera: { kind: 'street', token: s.camera.token + 1 } })));
      } else {
        set({ mode });
      }
    },

    toggleMode: () => get().setMode(get().mode === 'walk' ? 'drone' : 'walk'),

    setLighting: (lighting) => set({ lighting }),

    setApiKey: (key) => {
      const k = key.trim();
      try {
        if (k) localStorage.setItem(KEY_STORAGE, k);
        else localStorage.removeItem(KEY_STORAGE);
      } catch {
        /* storage unavailable: key lives for this session only */
      }
      set({
        apiKey: envKey || k,
        keySource: envKey ? 'env' : k ? 'local' : 'none',
        tilesStatus: 'off',
        tilesError: '',
        forceFallback: false,
      });
    },

    setTilesStatus: (tilesStatus, tilesError = '') => set({ tilesStatus, tilesError }),
    setForceFallback: (forceFallback) => set({ forceFallback }),
  };
});

/** True when the Google Photorealistic 3D Tiles layer should be attempted. */
export const useUsesGoogleTiles = () =>
  useWorld((s) => !!s.apiKey && !s.forceFallback && s.tilesStatus !== 'error');
