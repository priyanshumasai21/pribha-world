import { useEffect, useState } from 'react';
import { southKorea } from '../tours/south-korea';
import type { LiveFeed } from '../tours/types';
import { koreaTime } from '../engine/weather';
import { useVideoTour } from '../realtour/store';
import { LogoMark } from '../ui/Logo';
import { LocalDrawer } from './LocalDrawer';
import { WalkPlayer } from './WalkPlayer';
import { useReal } from './store';

const DESTS = southKorea.destinations;

/** YouTube's official embed. Live cameras embed by channel, so a restarted stream keeps working. */
export function feedUrl(f: LiveFeed, opts: { autoplay?: boolean } = {}) {
  const common = `autoplay=${opts.autoplay === false ? 0 : 1}&playsinline=1&rel=0&modestbranding=1`;
  if (f.channelId) return `https://www.youtube.com/embed/live_stream?channel=${f.channelId}&${common}`;
  return `https://www.youtube.com/embed/${f.videoId}?${common}&loop=1&playlist=${f.videoId}`;
}

export const feedThumb = (f: LiveFeed) => (f.videoId ? `https://i.ytimg.com/vi/${f.videoId}/hqdefault.jpg` : null);

const KIND: Record<LiveFeed['kind'], { label: string; cls: string }> = {
  live: { label: 'LIVE', cls: 'bg-red-600 text-white' },
  walk: { label: '4K walk', cls: 'bg-white/90 text-ink' },
  '360': { label: '360°', cls: 'bg-celadon text-ink' },
};

/**
 * Live / Relax mode: real, continuously moving footage of the place — 24/7 live cameras, 4K walking
 * films and 360° videos (drag to look around inside the player). Nothing is drawn over the player:
 * controls live in the bars around it, and the AI local opens beside it.
 */
export function LiveView() {
  const r = useReal();
  const dest = DESTS[r.destIndex] ?? DESTS[0];
  const feeds = dest.live;
  const [feed, setFeed] = useState(0);
  const [calm, setCalm] = useState(false);
  const [clock, setClock] = useState(koreaTime().text);
  const f = feeds[feed] ?? feeds[0];

  useEffect(() => setFeed(0), [r.destIndex]);
  useEffect(() => {
    const id = window.setInterval(() => setClock(koreaTime().text), 20000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (calm) setCalm(false);
        else if (r.panel) r.setPanel(r.panel);
        else r.close();
      } else if (/^[1-6]$/.test(e.key)) r.setDest(Number(e.key) - 1);
      else if (e.key === 'n' || e.key === 'N') setFeed((i) => (i + 1) % Math.max(1, feeds.length));
      else if (e.key === 'c' || e.key === 'C') setCalm((c) => !c);
      else if (e.key === 't' || e.key === 'T') r.setPanel('local');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calm, feeds.length, r]);

  const modes: [string, string][] = [
    ['street', 'Street walk'],
    ['guided', 'Guided 360°'],
    ['aerial', 'Aerial'],
    ['live', 'Live · Walk'],
  ];

  return (
    <div className="absolute inset-0 flex flex-col bg-[#05080b] text-white">
      {/* top bar (outside the player) */}
      <header className={`flex shrink-0 flex-wrap items-center gap-2 px-3 pb-2 pt-[max(10px,env(safe-area-inset-top))] ${calm ? 'hidden' : ''}`}>
        <div className="flex min-w-0 items-center gap-2">
          <LogoMark size={30} />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[15px] font-semibold">
              {dest.name} <span className="font-kr text-[13px] font-normal text-white/60">{dest.nativeName}</span>
            </div>
            <div className="text-[12px] text-white/60">
              PriBha World · Created by Priyanshu Bhatia · Seoul {clock} KST
            </div>
          </div>
        </div>
        <div role="tablist" aria-label="How to explore" className="glass-dark ml-auto flex gap-1 overflow-x-auto rounded-2xl p-1 no-scrollbar">
          {modes.map(([m, label]) => (
            <button
              key={m}
              role="tab"
              aria-selected={m === 'live'}
              onClick={() => (m === 'guided' ? useVideoTour.getState().open(dest.videos[0]) : r.setMode(m as 'street' | 'aerial' | 'live'))}
              className={`h-9 whitespace-nowrap rounded-xl px-3 text-[13px] ${m === 'live' ? 'bg-white/90 text-ink' : 'text-white/85'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button onClick={() => r.setPanel('local')} className="glass-dark h-11 rounded-xl px-3 text-[13px]">
          Talk to the local (T)
        </button>
        <button onClick={() => setCalm(true)} className="glass-dark h-11 rounded-xl px-3 text-[13px]" title="Calm mode (C)">
          Calm mode
        </button>
        <button onClick={r.close} aria-label="Leave" className="glass-dark grid h-11 w-11 place-items-center rounded-xl text-[18px]">
          ×
        </button>
      </header>

      {/* player + side panel */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative flex min-h-0 flex-1 flex-col bg-black">
          {f && f.videoId && f.kind !== 'live' ? (
            <WalkPlayer key={f.videoId} videoId={f.videoId} is360={f.kind === '360'} onNext={() => {
                // next real walk here; after the last one, glide on to the next destination
                const later = feeds.findIndex((x, i) => i > feed && x.videoId && x.kind !== 'live');
                if (later >= 0) setFeed(later);
                else r.setDest((r.destIndex + 1) % DESTS.length);
              }} />
          ) : f ? (
            <iframe
              key={feedUrl(f)}
              title={`${f.label} — ${f.by}`}
              src={feedUrl(f)}
              className="absolute inset-0 h-full w-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen; accelerometer; gyroscope"
              allowFullScreen
            />
          ) : (
            <div className="grid h-full place-items-center px-6 text-center text-white/70">No live feed for this place yet — try Street walk or Guided 360°.</div>
          )}
        </div>
        {r.panel === 'local' && !calm && (
          <aside className="relative h-[48vh] shrink-0 p-2 lg:h-auto lg:w-[420px]">
            <LocalDrawer fill dest={dest} onClose={() => r.setPanel('local')} />
          </aside>
        )}
      </div>

      {/* bottom bar (outside the player) */}
      {calm ? (
        <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 text-[12px] text-white/60">
          <span>
            Calm mode · {f?.label} — {f?.by}
          </span>
          <button onClick={() => setCalm(false)} className="h-9 rounded-lg bg-white/10 px-3 text-white/85">
            Show controls (C)
          </button>
        </div>
      ) : (
        <footer className="shrink-0 space-y-2 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {feeds.map((x, i) => {
              const k = KIND[x.kind];
              return (
                <button
                  key={x.label}
                  onClick={() => setFeed(i)}
                  aria-pressed={i === feed}
                  className={`flex h-14 shrink-0 items-center gap-2 rounded-xl pr-3 text-left ring-1 ${i === feed ? 'bg-white/15 ring-white/60' : 'bg-white/5 ring-white/10'}`}
                >
                  {feedThumb(x) ? <img src={feedThumb(x)!} alt="" className="h-14 w-20 rounded-l-xl object-cover" /> : <span className="grid h-14 w-20 place-items-center rounded-l-xl bg-red-950 text-[11px]">● LIVE</span>}
                  <span className="max-w-[220px]">
                    <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${k.cls}`}>{k.label}</span>
                    <span className="text-[13px]">{x.label}</span>
                    <span className="block truncate text-[11px] text-white/55">by {x.by} · YouTube</span>
                  </span>
                </button>
              );
            })}
          </div>
          <nav aria-label="Destinations" className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {DESTS.map((d, i) => (
              <button key={d.id} onClick={() => r.setDest(i)} className={`h-10 shrink-0 rounded-xl px-3 text-[13px] ${i === r.destIndex ? 'bg-vermilion' : 'bg-white/10 text-white/85'}`}>
                <span className="mr-1.5 opacity-70">{i + 1}</span>
                {d.name.split(/[&–(]/)[0].trim()}
              </button>
            ))}
          </nav>
        </footer>
      )}
    </div>
  );
}
