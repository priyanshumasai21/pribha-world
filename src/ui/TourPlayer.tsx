import { useEffect, useRef, useState } from 'react';
import { CHAPTER_START, TOTAL, TOUR, chapterAt, useTour } from '../state/tour';
import { tourHud, tourLook } from '../engine/input';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Compass() {
  const ref = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const h = tourHud.heading;
      if (ref.current) ref.current.style.transform = `rotate(${-h}deg)`;
      if (label.current) label.current.textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(h / 45) % 8];
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <button
      onClick={() => {
        tourLook.yaw = 0;
        tourLook.pitch = 0;
      }}
      title="Reset view to the direction of travel"
      aria-label="Reset view"
      className="glass-dark relative grid h-14 w-14 place-items-center rounded-full"
    >
      <div ref={ref} className="absolute inset-1.5">
        <span className="absolute left-1/2 top-0 -translate-x-1/2 text-[10px] font-bold text-vermilion">N</span>
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[9px] text-white/50">S</span>
      </div>
      <span ref={label} className="text-[12px] font-semibold tabular-nums">S</span>
    </button>
  );
}

function Captions() {
  const on = useTour((s) => s.captions);
  const q = useTour((s) => Math.floor(s.t * 2));
  const { chapter, local } = chapterAt(q / 2);
  const cap = [...chapter.captions].reverse().find((c) => c.at <= local);
  const [shown, setShown] = useState(cap?.text);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    setVis(false);
    const t = window.setTimeout(() => {
      setShown(cap?.text);
      setVis(!!cap);
    }, 250);
    return () => window.clearTimeout(t);
  }, [cap?.text, cap]);
  if (!on || !shown) return null;
  return (
    <p className={`mx-auto max-w-2xl rounded-2xl bg-black/55 px-4 py-2.5 text-center text-[15px] leading-snug text-white transition-opacity duration-300 sm:text-[17px] ${vis ? 'opacity-100' : 'opacity-0'}`}>
      {shown}
    </p>
  );
}

function ChapterCard() {
  const idx = useTour((s) => s.chapterIndex);
  const [show, setShow] = useState(true);
  useEffect(() => {
    setShow(true);
    const t = window.setTimeout(() => setShow(false), 4200);
    return () => window.clearTimeout(t);
  }, [idx]);
  const c = TOUR.chapters[idx];
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-[28%] text-center transition-all duration-700 ${show ? 'opacity-100' : '-translate-y-2 opacity-0'}`}>
      <div className="text-[13px] font-medium text-gold drop-shadow">Chapter {idx + 1} of {TOUR.chapters.length}</div>
      <div className="font-display mt-1 text-[clamp(30px,6vw,54px)] font-bold leading-none drop-shadow-[0_2px_18px_rgb(0_0_0/.6)]">{c.title}</div>
      <div className="font-kr mt-2 text-[18px] text-white/85 drop-shadow">{c.nativeTitle}</div>
    </div>
  );
}

function Scrubber() {
  const q = useTour((s) => Math.floor(s.t * 4));
  const seek = useTour((s) => s.seek);
  const bar = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const t = q / 4;
  const at = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * TOTAL;
  };
  return (
    <div className="relative">
      {hover !== null && (
        <div className="pointer-events-none absolute -top-8 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/75 px-2 py-0.5 text-[12px]" style={{ left: `${(hover / TOTAL) * 100}%` }}>
          {chapterAt(hover).chapter.title} · {fmt(hover)}
        </div>
      )}
      <div
        ref={bar}
        role="slider"
        aria-label="Tour position"
        aria-valuemin={0}
        aria-valuemax={Math.round(TOTAL)}
        aria-valuenow={Math.round(t)}
        aria-valuetext={`${fmt(t)} of ${fmt(TOTAL)}`}
        tabIndex={0}
        className="flex h-6 cursor-pointer touch-none items-center gap-[3px]"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seek(at(e.clientX));
        }}
        onPointerMove={(e) => {
          setHover(at(e.clientX));
          if (e.buttons) seek(at(e.clientX));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {TOUR.chapters.map((c, i) => {
          const start = CHAPTER_START[i];
          const fill = Math.max(0, Math.min(1, (t - start) / c.duration));
          return (
            <div key={c.id} className="relative h-1.5 overflow-hidden rounded-full bg-white/25" style={{ flex: c.duration }}>
              <div className="absolute inset-y-0 left-0 bg-vermilion" style={{ width: `${fill * 100}%` }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Ctl({ onClick, label, children, wide = false }: { onClick: () => void; label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`grid h-11 place-items-center rounded-xl text-white/90 hover:bg-white/10 ${wide ? 'px-3' : 'w-11'}`}>
      {children}
    </button>
  );
}

export function TourPlayer() {
  const { playing, toggle, speed, setSpeed, captions, toggleCaptions, stop, seek, chapterIndex } = useTour();
  const q = useTour((s) => Math.floor(s.t));
  const [hint, setHint] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setHint(false), 7000);
    return () => window.clearTimeout(t);
  }, []);
  const speeds = [0.5, 1, 1.5, 2];
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="glass-dark pointer-events-auto rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-[12px] text-white/70">
            <span className="rounded bg-vermilion px-1.5 py-px text-[11px] font-bold text-white">360°</span>
            {TOUR.subtitle}
          </div>
          <div className="text-[16px] font-semibold leading-tight">{TOUR.title}</div>
        </div>
        <div className="pointer-events-auto flex items-start gap-2">
          <Compass />
          <button onClick={() => stop()} aria-label="Exit tour" title="Exit tour (Esc)" className="glass-dark grid h-11 w-11 place-items-center rounded-2xl">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </div>

      <ChapterCard />

      <div className="flex flex-col gap-3">
        {hint && (
          <div className="mx-auto flex items-center gap-2 rounded-full bg-black/55 px-4 py-2 text-[14px]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-2a1.5 1.5 0 0 1 3 0V12M14 10.5a1.5 1.5 0 0 1 3 0V12M17 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2a7 7 0 0 1-5-3l-3-5a1.5 1.5 0 0 1 2.5-1.5L8 14" /></svg>
            Drag to look around — the tour keeps moving
          </div>
        )}
        <Captions />
        <div className="glass-dark pointer-events-auto mx-auto w-full max-w-3xl rounded-2xl px-3 pb-2 pt-3">
          <Scrubber />
          <div className="mt-1 flex items-center gap-1">
            <Ctl onClick={toggle} label={playing ? 'Pause (Space)' : 'Play (Space)'}>
              {playing ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              )}
            </Ctl>
            <Ctl onClick={() => seek(CHAPTER_START[Math.min(chapterIndex + 1, TOUR.chapters.length - 1)])} label="Next chapter">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5v14l9-7zM16 5h2.5v14H16z" /></svg>
            </Ctl>
            <span className="ml-1 whitespace-nowrap text-[13px] tabular-nums text-white/75">
              {fmt(q)} / {fmt(TOTAL)}
            </span>
            <span className="ml-2 hidden min-w-0 truncate text-[13px] text-white/60 sm:inline">{TOUR.chapters[chapterIndex].title}</span>
            <div className="ml-auto flex items-center">
              <Ctl onClick={() => setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length])} label="Playback speed" wide>
                <span className="text-[13px] font-semibold tabular-nums">{speed}×</span>
              </Ctl>
              <Ctl onClick={toggleCaptions} label={captions ? 'Hide captions (C)' : 'Show captions (C)'}>
                <span className={`rounded border px-1 text-[11px] font-bold ${captions ? 'border-white bg-white text-ink' : 'border-white/60'}`}>CC</span>
              </Ctl>
              <Ctl onClick={() => stop(true)} label="Free roam from here" wide>
                <span className="text-[13px]">Free roam</span>
              </Ctl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
