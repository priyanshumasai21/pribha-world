import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  LOOKS,
  canvasToBlob,
  describeSource,
  enhance,
  fitToEquirect,
  loadImage,
  maxOutputWidth,
  thumbnail,
  type EnhanceSettings,
  type LookId,
  type SourceInfo,
} from '../engine/enhance';
import { captureApi } from '../engine/Capture360';
import { usePanos } from '../state/panoramas';
import { useWorld } from '../state/store';
import { TOURS, getTour } from '../tours/registry';

const ALL_DESTS = TOURS.flatMap((t) => t.destinations);
const CUSTOM = '__custom';

interface Draft {
  fitted: HTMLCanvasElement;
  preview: HTMLCanvasElement; // 1024-wide copy for live preview
  info: SourceInfo;
  fileName: string;
  origin: 'upload' | 'capture';
}

function Slider({ label, value, min, max, step = 0.05, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  const id = `sl-${label}`;
  return (
    <div>
      <div className="flex items-baseline justify-between text-[14px]">
        <label htmlFor={id} className="text-white/85">
          {label}
        </label>
        <span className="tabular-nums text-white/60">{value > 0 ? '+' : ''}{Math.round(value * 100)}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-6 w-full accent-[#f0c05a]" />
    </div>
  );
}

/** Before/after split view of the flat panorama. */
function Compare({ before, after }: { before: string; after: string | null }) {
  const [x, setX] = useState(55);
  const box = useRef<HTMLDivElement>(null);
  const set = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setX(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={box}
      className="relative aspect-[2/1] w-full touch-none select-none overflow-hidden rounded-2xl bg-black/40"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e.clientX);
      }}
      onPointerMove={(e) => e.buttons && set(e.clientX)}
    >
      <img src={before} alt="Original panorama" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      {after && (
        <img
          src={after}
          alt="Enhanced panorama preview"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 0 0 ${x}%)` }}
          draggable={false}
        />
      )}
      <div className="absolute inset-y-0 w-0.5 bg-white/90 shadow" style={{ left: `${x}%` }}>
        <div className="absolute top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-lg">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg>
        </div>
      </div>
      <span className="absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-[12px]">Original</span>
      <span className="absolute right-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-[12px]">Enhanced</span>
    </div>
  );
}

function Editor({ draft, onDone, onCancel }: { draft: Draft; onDone: (id: string) => void; onCancel: () => void }) {
  const { tourId, destIndex } = useWorld();
  const add = usePanos((s) => s.add);
  const maxW = useMemo(maxOutputWidth, []);
  const [s, setS] = useState<EnhanceSettings>({ ...DEFAULT_SETTINGS, width: Math.min(4096, maxW || 4096) });
  const [place, setPlace] = useState(getTour(tourId).destinations[destIndex]?.id ?? ALL_DESTS[0].id);
  const [custom, setCustom] = useState('');
  const [name, setName] = useState(() => (draft.origin === 'capture' ? `Snap at ${getTour(tourId).destinations[destIndex].name.split(' & ')[0]}` : draft.fileName.replace(/\.[^.]+$/, '').slice(0, 40)));
  const [after, setAfter] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ p: number; label: string } | null>(null);
  const [err, setErr] = useState('');
  const before = useMemo(() => draft.preview.toDataURL('image/jpeg', 0.85), [draft]);

  // live preview at 1024 px
  useEffect(() => {
    let live = true;
    const t = window.setTimeout(async () => {
      try {
        const c = await enhance(draft.preview, { ...s, width: 1024 });
        if (live) setAfter(c.toDataURL('image/jpeg', 0.85));
      } catch (e) {
        if (live) setErr((e as Error).message);
      }
    }, 180);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [draft, s]);

  const u = <K extends keyof EnhanceSettings>(k: K) => (v: EnhanceSettings[K]) => setS((o) => ({ ...o, [k]: v }));
  const dest = ALL_DESTS.find((d) => d.id === place);
  const placeName = place === CUSTOM ? custom.trim() || 'My places' : dest?.name ?? 'My places';

  const run = async () => {
    setErr('');
    try {
      setProgress({ p: 0, label: 'Starting' });
      const out = await enhance(draft.fitted, s, (p, label) => setProgress({ p, label }));
      setProgress({ p: 1, label: 'Encoding JPEG' });
      const image = await canvasToBlob(out, 'image/jpeg', 0.93);
      const thumb = await canvasToBlob(thumbnail(out, 640), 'image/jpeg', 0.85);
      const id = `pano-${Date.now().toString(36)}`;
      await add({
        id,
        name: name.trim() || 'Untitled 360',
        destId: place === CUSTOM ? null : place,
        placeName,
        width: out.width,
        height: out.height,
        look: LOOKS[s.look].label,
        createdAt: Date.now(),
        image,
        thumb,
      });
      onDone(id);
    } catch (e) {
      setErr((e as Error).message || 'Enhancement failed');
      setProgress(null);
    }
  };

  const kindText =
    draft.origin === 'capture'
      ? 'Captured live from PriBha World'
      : draft.info.kind === 'sphere'
        ? 'Full 360° photo sphere'
        : draft.info.kind === 'wide'
          ? 'Wide panorama — top and bottom softly filled'
          : 'Partial panorama — sides softly filled';

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <Compare before={before} after={after} />
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-white/65">
          <span>{kindText}</span>
          <span className="tabular-nums">
            {draft.info.width}×{draft.info.height} → <b className="text-gold">{s.width}×{s.width / 2}</b>
          </span>
          <span>Drag the line to compare</span>
        </div>
        <div className="mt-4">
          <div className="mb-2 text-[14px] text-white/80">Look</div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(LOOKS) as LookId[]).map((k) => (
              <button
                key={k}
                onClick={() => u('look')(k)}
                aria-pressed={s.look === k}
                className={`h-10 rounded-xl px-3 text-[14px] ${s.look === k ? 'bg-white/90 text-ink' : 'bg-white/10 text-white/85 hover:bg-white/15'}`}
              >
                {LOOKS[k].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <div>
          <label htmlFor="pano-name" className="text-[14px] text-white/80">Name</label>
          <input id="pano-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-[16px]" />
        </div>
        <div>
          <label htmlFor="pano-place" className="text-[14px] text-white/80">Place</label>
          <select id="pano-place" value={place} onChange={(e) => setPlace(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0e2430] px-3 text-[16px]">
            {TOURS.map((t) => (
              <optgroup key={t.id} label={t.country}>
                {t.destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={CUSTOM}>New place…</option>
          </select>
          {place === CUSTOM ? (
            <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Bukchon Hanok Village" aria-label="New place name" className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-[16px]" />
          ) : (
            <p className="mt-1 text-[13px] text-white/55">Appears as a glowing portal at this destination.</p>
          )}
        </div>
        <div>
          <div className="text-[14px] text-white/80">Output</div>
          <div className="mt-1 flex gap-2">
            {[4096, 8192].map((w) => (
              <button
                key={w}
                disabled={w > maxW}
                onClick={() => u('width')(w)}
                aria-pressed={s.width === w}
                className={`h-11 flex-1 rounded-xl text-[14px] disabled:opacity-35 ${s.width === w ? 'bg-gold text-ink' : 'bg-white/10 text-white/85'}`}
              >
                {w === 4096 ? '4K · 4096×2048' : '8K · 8192×4096'}
              </button>
            ))}
          </div>
        </div>
        <Slider label="Sharpen" value={s.sharpen} min={0} max={1.5} onChange={u('sharpen')} />
        <Slider label="Clarity" value={s.clarity} min={0} max={1} onChange={u('clarity')} />
        <Slider label="Vibrance" value={s.vibrance} min={-0.5} max={1} onChange={u('vibrance')} />
        <Slider label="Warmth" value={s.warmth} min={-1} max={1} onChange={u('warmth')} />
        <Slider label="Contrast" value={s.contrast} min={0} max={0.6} onChange={u('contrast')} />

        {err && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-[14px] text-red-200">{err}</p>}
        {progress ? (
          <div aria-live="polite">
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.round(progress.p * 100)}%` }} />
            </div>
            <p className="mt-1.5 text-[13px] text-white/70">{progress.label}</p>
          </div>
        ) : (
          <div className="flex gap-2">
            <button onClick={onCancel} className="h-12 rounded-2xl bg-white/10 px-4 text-[15px]">Cancel</button>
            <button onClick={run} className="h-12 flex-1 rounded-2xl bg-vermilion text-[15px] font-medium shadow-lg shadow-vermilion/30">
              Enhance to {s.width === 8192 ? '8K' : '4K'} & add
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Library({ onPick }: { onPick: (f: File) => void }) {
  const { items, urls, openViewer, persistent } = usePanos();
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => {
    const m = new Map<string, typeof items>();
    for (const p of items) m.set(p.placeName, [...(m.get(p.placeName) ?? []), p]);
    return [...m.entries()];
  }, [items]);
  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) onPick(f);
        }}
        className={`flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-6 text-center transition sm:flex-row sm:text-left ${drag ? 'border-gold bg-gold/10' : 'border-white/20'}`}
      >
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f0c05a" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>
        </div>
        <div className="flex-1">
          <div className="font-medium">Add a 360° photo or video you shot</div>
          <p className="text-[14px] text-white/65">Photos: phone photo sphere, 360-camera shot or wide panorama — enhanced to 4K/8K. Videos: equirectangular MP4 from Insta360, GoPro MAX or Ricoh Theta — played with live enhancement.</p>
        </div>
        <button onClick={() => input.current?.click()} className="h-12 shrink-0 rounded-2xl bg-white/90 px-5 font-medium text-ink">
          Choose file
        </button>
        <input ref={input} type="file" accept="image/*,video/*" className="sr-only" onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])} />
      </div>
      {!persistent && <p className="mt-2 text-[13px] text-white/55">This browser blocks storage here, so photos stay until you close the page.</p>}

      {groups.length === 0 ? (
        <p className="mt-6 text-center text-[14px] text-white/55">No 360° photos yet. Add one above, or use “Snap 360” in the world to capture the view around you.</p>
      ) : (
        groups.map(([place, list]) => (
          <section key={place} className="mt-6">
            <h3 className="mb-2 text-[14px] font-medium text-white/75">{place}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {list.map((p) => (
                <button key={p.id} onClick={() => openViewer({ kind: 'photo', id: p.id })} className="group overflow-hidden rounded-2xl bg-white/5 text-left ring-1 ring-white/10 hover:ring-gold">
                  <img src={urls[p.id]?.thumb} alt={p.name} className="aspect-[2/1] w-full object-cover transition group-hover:scale-105" />
                  <div className="px-3 py-2">
                    <div className="truncate text-[14px] font-medium">{p.name}</div>
                    <div className="text-[12px] tabular-nums text-white/55">{p.width}×{p.height} · {p.look}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function StreetTab() {
  const openViewer = usePanos((s) => s.openViewer);
  const keySource = useWorld((s) => s.keySource);
  return (
    <div>
      <p className="text-[14px] leading-relaxed text-white/70">
        Real Google Street View, streamed live through Google’s official viewer at curated spots. {keySource === 'none' ? 'Add your Maps key on the home screen first; ' : ''}
        the key needs the <b className="text-white/90">Maps JavaScript API</b> enabled as well as the Map Tiles API.
      </p>
      {TOURS.map((t) =>
        t.destinations.map((d) => (
          <section key={d.id} className="mt-5">
            <h3 className="text-[14px] font-medium text-white/75">{d.name}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {d.streetViewSpots.map((s, i) => (
                <button key={s.label} onClick={() => openViewer({ kind: 'street', destId: d.id, spot: i })} className="h-11 rounded-xl bg-white/10 px-3 text-[14px] hover:bg-white/15">
                  {s.label}
                </button>
              ))}
            </div>
          </section>
        )),
      )}
    </div>
  );
}

export function Studio() {
  const { studioOpen, studioTab, closeStudio, openStudio, openViewer } = usePanos();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !usePanos.getState().viewer && closeStudio();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeStudio]);

  // "Snap 360" from the HUD dispatches this event
  useEffect(() => {
    const snap = async () => {
      if (!captureApi.capture) return;
      openStudio('photos');
      setBusy('Capturing the world around you…');
      await new Promise((r) => setTimeout(r, 60));
      try {
        const c = await captureApi.capture(4096);
        setDraft({ fitted: c, preview: thumbnail(c, 1024), info: describeSource(c.width, c.height), fileName: 'snap', origin: 'capture' });
      } finally {
        setBusy('');
      }
    };
    window.addEventListener('pribha-snap360', snap);
    return () => window.removeEventListener('pribha-snap360', snap);
  }, [openStudio]);

  const pick = async (f: File) => {
    if (f.type.startsWith('video/')) {
      closeStudio();
      openViewer({ kind: 'video', url: URL.createObjectURL(f), name: f.name.replace(/\.[^.]+$/, '') });
      return;
    }
    setBusy('Reading photo…');
    try {
      const img = await loadImage(f);
      const w = 'naturalWidth' in img ? img.naturalWidth : img.width;
      const h = 'naturalHeight' in img ? img.naturalHeight : img.height;
      const fitted = fitToEquirect(img, 8192);
      setDraft({ fitted, preview: thumbnail(fitted, 1024), info: describeSource(w, h), fileName: f.name, origin: 'upload' });
    } catch {
      setBusy('That file couldn’t be read as an image.');
      window.setTimeout(() => setBusy(''), 2500);
      return;
    }
    setBusy('');
  };

  if (!studioOpen) return null;
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 sm:items-center sm:p-6" role="dialog" aria-label="360° Places">
      <div className="glass-dark flex max-h-[100dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[92vh] sm:rounded-3xl" style={{ background: 'rgb(9 22 30 / .88)' }}>
        <header className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <h2 className="font-display flex-1 text-[19px] font-bold">{draft ? 'Enhance your 360°' : '360° Places'}</h2>
          {!draft && (
            <div className="flex rounded-xl bg-white/10 p-1" role="tablist">
              {(['photos', 'street'] as const).map((t) => (
                <button key={t} role="tab" aria-selected={studioTab === t} onClick={() => openStudio(t)} className={`h-9 rounded-lg px-3 text-[14px] ${studioTab === t ? 'bg-white/90 text-ink' : 'text-white/80'}`}>
                  {t === 'photos' ? 'My photos' : 'Street View'}
                </button>
              ))}
            </div>
          )}
          <button onClick={() => (draft ? setDraft(null) : closeStudio())} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {busy ? (
            <p className="py-16 text-center text-[15px] text-white/75">{busy}</p>
          ) : draft ? (
            <Editor
              draft={draft}
              onCancel={() => setDraft(null)}
              onDone={(id) => {
                setDraft(null);
                closeStudio();
                openViewer({ kind: 'photo', id });
              }}
            />
          ) : studioTab === 'photos' ? (
            <Library onPick={pick} />
          ) : (
            <StreetTab />
          )}
        </div>
      </div>
    </div>
  );
}
