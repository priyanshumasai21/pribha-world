import { useEffect, useRef, useState } from 'react';
import { LIGHTING, LIGHTING_ORDER } from '../engine/lighting';
import { virtualKeys, virtualLook } from '../engine/input';
import { useWorld } from '../state/store';
import { usePanos } from '../state/panoramas';
import { useTour } from '../state/tour';
import { useReal } from '../real/store';
import { getTour } from '../tours/registry';
import { Wordmark } from './Logo';

const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

function Icon({ d, size = 20 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function DestinationCard() {
  const { tourId, destIndex, mode } = useWorld();
  const d = getTour(tourId).destinations[destIndex];
  return (
    <div className="glass-dark max-w-[min(70vw,340px)] rounded-2xl px-4 py-3" key={d.id}>
      <div className="flex items-center gap-2 text-[12px] text-white/65">
        <span>{d.city}</span>
        <span className="h-1 w-1 rounded-full bg-white/40" />
        <span className={mode === 'walk' ? 'text-celadon' : 'text-sky'}>{mode === 'walk' ? 'Walking' : 'Drone'}</span>
      </div>
      <div className="font-display mt-1 text-[17px] font-bold leading-tight">{d.name}</div>
      <div className="font-kr text-[14px] text-white/75">{d.nativeName}</div>
      <p className="mt-1.5 hidden text-[13px] leading-snug text-white/65 sm:block">{d.blurb}</p>
    </div>
  );
}

function LightingSwitcher() {
  const { lighting, setLighting } = useWorld();
  return (
    <div className="glass-dark flex gap-1 rounded-2xl p-1" role="radiogroup" aria-label="Lighting">
      {LIGHTING_ORDER.map((id) => {
        const p = LIGHTING[id];
        const on = id === lighting;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={on}
            title={p.label}
            onClick={() => setLighting(id)}
            className={`flex h-11 items-center gap-2 rounded-xl px-2.5 text-[13px] transition ${on ? 'bg-white/90 text-ink' : 'text-white/80 hover:bg-white/10'}`}
          >
            <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: `linear-gradient(135deg, ${p.swatch[0]}, ${p.swatch[1]})` }} />
            <span className="hidden whitespace-nowrap lg:inline">{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SourceBadge() {
  const { apiKey, tilesStatus, forceFallback, setForceFallback } = useWorld();
  const label = !apiKey || forceFallback || tilesStatus === 'error' ? 'Stylized' : tilesStatus === 'ready' ? 'Google 3D' : 'Loading tiles…';
  return (
    <button
      onClick={() => apiKey && tilesStatus !== 'error' && setForceFallback(!forceFallback)}
      title={apiKey ? 'Switch between Google 3D Tiles and the stylized world' : 'Add a Google Maps key on the home screen to stream real 3D cities'}
      className="glass-dark hidden h-11 items-center gap-2 rounded-2xl px-3 text-[13px] text-white/80 sm:flex"
    >
      <span className={`h-2 w-2 rounded-full ${label === 'Google 3D' ? 'bg-emerald-300' : label === 'Stylized' ? 'bg-gold' : 'animate-pulse bg-sky'}`} />
      {label}
    </button>
  );
}

function TeleportBar() {
  const { tourId, destIndex, teleport } = useWorld();
  const dests = getTour(tourId).destinations;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    refs.current[destIndex]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [destIndex]);
  return (
    <nav aria-label="Teleport" className="glass-dark no-scrollbar mx-auto flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5">
      {dests.map((d, i) => {
        const on = i === destIndex;
        return (
          <button
            key={d.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            onClick={() => teleport(i)}
            aria-current={on ? 'location' : undefined}
            className={`flex h-12 shrink-0 items-center gap-2.5 rounded-xl px-3 text-left transition ${on ? 'bg-vermilion text-white shadow-md shadow-vermilion/30' : 'text-white/85 hover:bg-white/10'}`}
          >
            <span className={`grid h-6 w-6 place-items-center rounded-md text-[12px] font-semibold tabular-nums ${on ? 'bg-white/25' : 'bg-white/10'}`}>{i + 1}</span>
            <span className="leading-tight">
              <span className="block whitespace-nowrap text-[14px] font-medium">{d.name.split(' & ')[0]}</span>
              <span className="font-kr block whitespace-nowrap text-[12px] opacity-70">{d.city}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function PanoButtons() {
  const openStudio = usePanos((s) => s.openStudio);
  const count = usePanos((s) => s.items.length);
  const startTour = useTour((s) => s.start);
  const openReal = useReal((s) => s.open);
  return (
    <div className="flex gap-2">
      <button
        onClick={() => openReal()}
        aria-label="Real 360° places"
        title="Real places: Street View, real 360° photos and your own"
        className="flex h-11 items-center gap-2 rounded-2xl bg-emerald-600 px-3 text-[14px] font-medium text-white shadow-lg"
      >
        Real 360°
      </button>
      <button
        onClick={startTour}
        aria-label="Play 360° walking tour"
        title="Guided 360° walking tour: Seoul, day to night"
        className="flex h-11 items-center gap-2 rounded-2xl bg-vermilion px-3 text-[14px] font-medium text-white shadow-lg shadow-vermilion/30"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        Tour
      </button>
      <button
        onClick={() => openStudio('photos')}
        className="glass-dark flex h-11 items-center gap-2 rounded-2xl px-3 text-[14px] text-white/90 hover:bg-white/10"
        title="Your 360° photos and live Street View"
        aria-label="360° Places"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f0c05a" strokeWidth="1.9" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>
        360°{count > 0 && <span className="rounded-md bg-white/15 px-1.5 text-[12px] tabular-nums">{count}</span>}
      </button>
      <button
        onClick={() => window.dispatchEvent(new Event('pribha-snap360'))}
        className="glass-dark flex h-11 items-center gap-2 rounded-2xl px-3 text-[14px] text-white/90 hover:bg-white/10"
        title="Capture a 4K 360° photo of the view around you"
        aria-label="Snap 360"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
        <span className="hidden sm:inline">Snap 360</span>
      </button>
    </div>
  );
}

function ModeToggle() {
  const { mode, setMode } = useWorld();
  return (
    <div className="glass-dark flex rounded-2xl p-1" role="radiogroup" aria-label="Movement mode">
      {(['walk', 'drone'] as const).map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          onClick={() => setMode(m)}
          className={`flex h-11 items-center gap-1.5 rounded-xl px-3 text-[14px] capitalize transition ${mode === m ? 'bg-white/90 text-ink' : 'text-white/80 hover:bg-white/10'}`}
        >
          <Icon size={18} d={m === 'walk' ? 'M13 4a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0M9 21l2-6 3 3v3M7 12l3-4h3l2 4 3 1M11 15l-1-4' : 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 6h5M15 6h5M6.5 6l4 4.5M17.5 6l-4 4.5M8 17l2.5-3M16 17l-2.5-3'} />
          {m}
        </button>
      ))}
    </div>
  );
}

function Help() {
  const [open, setOpen] = useState(() => !isTouch() && window.innerWidth > 900);
  const touch = isTouch();
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="glass-dark grid h-11 w-11 place-items-center rounded-2xl text-white/85" title="Controls">
        <Icon d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 18h.01" />
      </button>
      {open && (
        <div className="glass-dark absolute bottom-14 left-0 w-[260px] rounded-2xl p-4 text-[13px] leading-relaxed text-white/85">
          <div className="mb-2 font-medium text-white">Controls</div>
          {touch ? (
            <ul className="space-y-1">
              <li>Drag the screen to look around</li>
              <li>Pad to move; ▲▼ climb in drone mode</li>
              <li>Walk / Drone to switch modes</li>
            </ul>
          ) : (
            <ul className="space-y-1">
              <li><b>W A S D</b> move · <b>Shift</b> sprint</li>
              <li>Click to lock mouse look (Esc to release), or drag</li>
              <li><b>F</b> walk ⇄ drone · <b>Space/E</b> up · <b>Q/C</b> down</li>
              <li><b>1–5</b> teleport</li>
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function PadButton({ code, label, className = '' }: { code: string; label: string; className?: string }) {
  const press = (on: boolean) => (on ? virtualKeys.add(code) : virtualKeys.delete(code));
  return (
    <button
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        press(true);
      }}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`glass-dark grid h-12 w-12 select-none place-items-center rounded-xl text-white/85 active:bg-white/25 ${className}`}
    >
      <Icon d="M6 15l6-6 6 6" />
    </button>
  );
}

/** Simple touch pad for phones. Phase 4 replaces this with dual virtual joysticks. */
function TouchPad() {
  const mode = useWorld((s) => s.mode);
  useEffect(() => () => virtualKeys.clear(), []);
  return (
    <div className="pointer-events-auto flex items-end gap-2">
      {mode === 'drone' && (
        <div className="flex flex-col gap-2">
          <PadButton code="Space" label="Climb" />
          <PadButton code="KeyQ" label="Descend" className="rotate-180" />
        </div>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        <span />
        <PadButton code="KeyW" label="Forward" />
        <span />
        <PadButton code="KeyA" label="Left" className="-rotate-90" />
        <PadButton code="KeyS" label="Back" className="rotate-180" />
        <PadButton code="KeyD" label="Right" className="rotate-90" />
      </div>
    </div>
  );
}

export function Hud() {
  const goHome = useWorld((s) => s.goHome);
  const [touch] = useState(isTouch);
  useEffect(() => () => void (virtualLook.yaw = virtualLook.pitch = 0), []);
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-col gap-3">
          <div className="glass-dark hidden self-start rounded-2xl py-1.5 pl-2 pr-3.5 sm:block">
            <Wordmark compact />
          </div>
          <DestinationCard />
        </div>
        <div className="pointer-events-auto flex flex-col items-end gap-2 sm:flex-row sm:items-start">
          <div className="flex gap-2">
            <SourceBadge />
            <button onClick={goHome} title="Home" aria-label="Back to destinations" className="glass-dark grid h-11 w-11 place-items-center rounded-2xl text-white/85">
              <Icon d="M3 11l9-7 9 7M5 10v10h14V10" />
            </button>
          </div>
          <LightingSwitcher />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {touch && (
          <div className="flex justify-end">
            <TouchPad />
          </div>
        )}
        <div className="pointer-events-auto flex flex-wrap items-end gap-2 self-start">
          <Help />
          <ModeToggle />
          <PanoButtons />
        </div>
        <div className="pointer-events-auto flex justify-center">
          <TeleportBar />
        </div>
      </div>
    </div>
  );
}
