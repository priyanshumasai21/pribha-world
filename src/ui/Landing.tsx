import { useState } from 'react';
import { useWorld } from '../state/store';
import { useTour } from '../state/tour';
import { useReal } from '../real/store';
import { useVideoTour } from '../realtour/store';
import { COMING_SOON, TOURS } from '../tours/registry';
import type { Tour } from '../tours/types';
import { LogoMark, Wordmark } from './Logo';

function Taegeuk({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="#f7f4ee" />
      <path d="M8 20a12 12 0 0 1 24 0a6 6 0 0 1-12 0a6 6 0 0 0-12 0z" fill="#cd2e3a" />
      <path d="M8 20a6 6 0 0 0 12 0a6 6 0 0 1 12 0a12 12 0 0 1-24 0z" fill="#0047a0" />
    </svg>
  );
}

function LiveTourCard({ tour }: { tour: Tour }) {
  const enter = useWorld((s) => s.enter);
  const startTour = useTour((s) => s.start);
  const openReal = useReal((s) => s.open);
  const openVideoTour = useVideoTour((s) => s.open);
  return (
    <article className="glass relative w-[min(86vw,400px)] shrink-0 snap-start overflow-hidden rounded-3xl p-5">
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-40 blur-2xl"
        style={{ background: `radial-gradient(circle, ${tour.accent[0]}, transparent 70%)` }}
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[13px] text-white/70">Tour {String(tour.index).padStart(2, '0')}</div>
          <h3 className="font-display mt-1 text-2xl font-bold leading-tight">{tour.country}</h3>
          <div className="font-kr text-[15px] text-white/75">{tour.nativeCountry}</div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Taegeuk />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[12px] font-medium text-emerald-200 ring-1 ring-emerald-300/30">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> Live
          </span>
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-snug text-white/85">{tour.tagline}</p>
      <ol className="mt-4 space-y-1.5">
        {tour.destinations.map((d, i) => (
          <li key={d.id} className="flex items-baseline gap-3 text-[14px]">
            <span className="w-4 text-right tabular-nums text-gold">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{d.name}</span>
            <span className="shrink-0 text-[12px] text-white/55">{d.city}</span>
          </li>
        ))}
      </ol>
      <button
        onClick={() => openVideoTour()}
        className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-vermilion font-medium text-white shadow-lg shadow-vermilion/30 transition hover:brightness-110 active:scale-[.98]"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        Real 360° walking tour with a guide
      </button>
      <button
        onClick={() => openReal(0)}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 font-medium text-white transition hover:bg-white/15 active:scale-[.98]"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>
        Street View & 360° photos
      </button>
      <button
        onClick={() => enter(tour.id)}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 font-medium text-white transition hover:bg-white/15 active:scale-[.98]"
      >
        3D world
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
      {tour.id === 'south-korea' && (
        <button
          onClick={startTour}
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 font-medium text-white transition hover:bg-white/15 active:scale-[.98]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          3D walking tour · Seoul day to night
        </button>
      )}
    </article>
  );
}

function SoonCard({ index, country, nativeCountry, teaser }: (typeof COMING_SOON)[number]) {
  return (
    <article className="glass-dark relative flex w-[min(62vw,230px)] shrink-0 snap-start flex-col rounded-3xl p-5 opacity-80">
      <div className="text-[13px] text-white/55">Tour {String(index).padStart(2, '0')}</div>
      <h3 className="font-display mt-1 text-xl font-bold text-white/80">{country}</h3>
      <div className="text-[14px] text-white/55">{nativeCountry}</div>
      <p className="mt-3 flex-1 text-[14px] leading-snug text-white/60">{teaser}</p>
      <span className="mt-4 self-start rounded-full border border-white/15 px-3 py-1 text-[12px] text-white/65">Coming soon</span>
    </article>
  );
}

function MapSource() {
  const { keySource, tilesStatus, tilesError, setApiKey } = useWorld();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const google = keySource !== 'none' && tilesStatus !== 'error';
  return (
    <div className="glass-dark rounded-2xl p-3.5 text-[14px]">
      <div className="flex items-center gap-3">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${google ? 'bg-emerald-300' : 'bg-gold'}`} />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{google ? 'Google Photorealistic 3D Tiles' : 'Stylized 3D world'}</div>
          <div className="truncate text-[13px] text-white/60">
            {keySource === 'env'
              ? 'Key loaded from .env'
              : keySource === 'local'
                ? tilesStatus === 'error'
                  ? `Key failed: ${tilesError}`
                  : 'Using the key saved in this browser'
                : 'Add a Maps key to stream real cities'}
          </div>
        </div>
        {keySource !== 'env' && (
          <button onClick={() => setOpen((o) => !o)} className="h-11 shrink-0 rounded-xl px-3 text-[14px] text-celadon hover:bg-white/10">
            {open ? 'Close' : keySource === 'local' ? 'Change' : 'Add key'}
          </button>
        )}
      </div>
      {open && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setApiKey(draft);
            setOpen(false);
          }}
        >
          <label className="sr-only" htmlFor="maps-key">
            Google Maps API key
          </label>
          <input
            id="maps-key"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste Map Tiles API key"
            autoComplete="off"
            spellCheck={false}
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 text-[16px] placeholder:text-white/40"
          />
          <button className="h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Save</button>
        </form>
      )}
    </div>
  );
}

export function Landing() {
  return (
    <div className="absolute inset-0 flex flex-col overflow-y-auto no-scrollbar">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(180deg,rgb(11_29_38/.6)_0%,rgb(11_29_38/.15)_30%,rgb(11_29_38/.45)_55%,rgb(11_29_38/.94)_100%)]" />
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(90deg,rgb(11_29_38/.7)_0%,rgb(11_29_38/.25)_45%,transparent_70%)]" />
      <header className="relative flex items-center justify-between px-5 pt-[max(18px,env(safe-area-inset-top))] sm:px-10">
        <Wordmark />
        <a
          href="#tours"
          className="glass hidden h-11 items-center rounded-full px-4 text-[14px] sm:flex"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('tours')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          Choose a destination
        </a>
      </header>

      <section className="relative mt-auto px-5 pb-6 pt-12 sm:px-10">
        <div className="rise max-w-2xl">
          <div className="mb-4 flex items-center gap-2 text-[14px] text-white/80">
            <LogoMark size={20} /> A walkable 3D atlas of real places
          </div>
          <h1 className="font-display text-[clamp(40px,7vw,68px)] font-bold leading-[1.02] tracking-tight [text-wrap:balance]">
            PriBha <span className="text-gold">World</span>
          </h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/85">
            Walk the streets, fly a drone over the skyline and change the light from golden hour to neon night — starting with
            five landmarks across South Korea.
          </p>
          <p className="mt-2 text-[14px] text-white/60">Created by Priyanshu Bhatia</p>
        </div>
      </section>

      <section id="tours" className="relative pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="flex items-end justify-between px-5 sm:px-10">
          <h2 className="text-[15px] font-medium text-white/80">Destinations</h2>
        </div>
        <div className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 sm:scroll-px-10 sm:px-10">
          {TOURS.map((t) => (
            <LiveTourCard key={t.id} tour={t} />
          ))}
          {COMING_SOON.map((c) => (
            <SoonCard key={c.index} {...c} />
          ))}
        </div>
        <div className="mt-4 max-w-[520px] px-5 sm:px-10">
          <MapSource />
        </div>
      </section>
    </div>
  );
}
