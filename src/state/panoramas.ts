import { create } from 'zustand';

/** A 360° photo saved in this browser (enhanced image + thumbnail live in IndexedDB). */
export interface Panorama {
  id: string;
  name: string;
  /** A built-in destination id (shows as a portal in the 3D world) or a custom place name. */
  destId: string | null;
  placeName: string;
  width: number;
  height: number;
  look: string;
  createdAt: number;
  image: Blob;
  thumb: Blob;
}

export type ViewerTarget =
  | { kind: 'photo'; id: string }
  | { kind: 'street'; destId: string; spot: number }
  | { kind: 'video'; url: string; name: string }
  | null;

const DB = 'pribha-world';
const STORE = 'panoramas';

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((res, rej) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

interface PanoState {
  items: Panorama[];
  urls: Record<string, { image: string; thumb: string }>;
  persistent: boolean;
  studioOpen: boolean;
  studioTab: 'photos' | 'street';
  viewer: ViewerTarget;
  load: () => Promise<void>;
  add: (p: Panorama) => Promise<void>;
  remove: (id: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  openStudio: (tab?: 'photos' | 'street') => void;
  closeStudio: () => void;
  openViewer: (t: ViewerTarget) => void;
}

const urlsFor = (p: Panorama) => ({ image: URL.createObjectURL(p.image), thumb: URL.createObjectURL(p.thumb) });

export const usePanos = create<PanoState>((set, get) => ({
  items: [],
  urls: {},
  persistent: true,
  studioOpen: false,
  studioTab: 'photos',
  viewer: null,

  load: async () => {
    try {
      const all = await tx<Panorama[]>('readonly', (s) => s.getAll() as IDBRequest<Panorama[]>);
      all.sort((a, b) => b.createdAt - a.createdAt);
      const urls: PanoState['urls'] = {};
      for (const p of all) urls[p.id] = urlsFor(p);
      set({ items: all, urls, persistent: true });
    } catch {
      set({ persistent: false }); // private mode / sandbox: keep photos for this session only
    }
  },

  add: async (p) => {
    set((s) => ({ items: [p, ...s.items], urls: { ...s.urls, [p.id]: urlsFor(p) } }));
    if (get().persistent) {
      try {
        await tx('readwrite', (s) => s.put(p));
      } catch {
        set({ persistent: false });
      }
    }
  },

  remove: async (id) => {
    const u = get().urls[id];
    if (u) {
      URL.revokeObjectURL(u.image);
      URL.revokeObjectURL(u.thumb);
    }
    set((s) => {
      const urls = { ...s.urls };
      delete urls[id];
      return { items: s.items.filter((p) => p.id !== id), urls, viewer: s.viewer?.kind === 'photo' && s.viewer.id === id ? null : s.viewer };
    });
    try {
      await tx('readwrite', (s) => s.delete(id));
    } catch {
      /* ignore */
    }
  },

  rename: async (id, name) => {
    const p = get().items.find((x) => x.id === id);
    if (!p) return;
    const next = { ...p, name };
    set((s) => ({ items: s.items.map((x) => (x.id === id ? next : x)) }));
    try {
      await tx('readwrite', (s) => s.put(next));
    } catch {
      /* ignore */
    }
  },

  openStudio: (tab) => set((s) => ({ studioOpen: true, studioTab: tab ?? s.studioTab })),
  closeStudio: () => set({ studioOpen: false }),
  openViewer: (viewer) => {
    if (document.pointerLockElement) document.exitPointerLock();
    set({ viewer });
  },
}));
