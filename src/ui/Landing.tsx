import { useEffect, useState } from 'react';
import { featuredPhotos, type RealPhoto } from '../real/commons';
import { useReal } from '../real/store';
import { Figure } from '../realtour/GuideCharacter';
import { GUIDES } from '../realtour/guide';
import { useVideoTour } from '../realtour/store';
import { usePanos } from '../state/panoramas';
import { flag, useProfile } from '../state/profile';
import { useWorld } from '../state/store';
import { COMING_SOON, TOURS } from '../tours/registry';
import { LogoMark } from './Logo';
import { feedThumb } from '../real/LiveView';

/** Real photographs of Seoul from Wikimedia Commons as a slow, credited slideshow. */
function RealBackdrop() {
  const [photos, setPhotos] = useState<RealPhoto[]>([]);
  const [i, setI] = useState(0);
  useEffect(() => {
    featuredPhotos(37.5796, 126.977)
      .then(setPhotos)
      .catch(() => setPhotos([]));
  }, []);
  useEffect(() => {
    if (photos.length < 2) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % photos.length), 9000);
    return () => window.clearInterval(id);
  }, [photos.length]);
  const p = photos[i];
  return (
    <div className="fixed inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_30%_20%,#1f4a5a_0%,#0b1d26_60%)]">
      <style>{`@keyframes kb{from{transform:scale(1.05)}to{transform:scale(1.18) translate(-2%,-1%)}}.kb{animation:kb 18s ease-out both}@media (prefers-reduced-motion:reduce){.kb{animation:none}}`}</style>
      {p && <img key={p.id} src={p.url} alt="" className="kb absolute inset-0 h-full w-full object-cover opacity-90 transition-opacity duration-1000" />}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_29_38/.55)_0%,rgb(11_29_38/.2)_35%,rgb(11_29_38/.7)_70%,rgb(11_29_38/.96)_100%)]" />
      {p && (
        <a href={p.pageUrl} target="_blank" rel="noopener noreferrer" className="absolute bottom-1 right-2 z-10 max-w-[70vw] truncate rounded bg-black/50 px-2 py-0.5 text-[11px] text-white/75">
          Real photo: {p.title} — {p.artist} · {p.license} · Wikimedia Commons
        </a>
      )}
    </div>
  );
}

function Keys() {
  const w = useWorld();
  const v = useVideoTour();
  const [open, setOpen] = useState(false);
  const [g, setG] = useState('');
  const [ai, setAi] = useState('');
  const [fs, setFs] = useState('');
  const rows = [
    { on: !!w.apiKey, name: 'Google key', what: 'Optional — Street View already works without it. Adds WASD/joystick walking, live mini-map tracking and YouTube 360° search (enable Maps JavaScript API & YouTube Data API v3)' },
    { on: !!v.geminiKey, name: 'Gemini key', what: 'Free conversation with AI locals + chat translation' },
    { on: !!w.freesoundKey, name: 'Freesound key', what: 'Binaural real field-recording soundscapes' },
  ];
  return (
    <div className="glass-dark rounded-2xl p-3.5 text-[14px]">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <div className="flex-1">
          <div className="font-medium">Unlock everything</div>
          <div className="text-[13px] text-white/60">{rows.filter((r) => r.on).length} of 3 optional keys · Street View, 360° photos & videos, VR headset mode and AI locals all work without any</div>
        </div>
        <span className="text-celadon">{open ? 'Close' : 'Set up'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          {rows.map((r) => (
            <div key={r.name} className="text-[13px]">
              <span className={r.on ? 'text-emerald-300' : 'text-white/80'}>{r.on ? '✓' : '○'} {r.name}</span> <span className="text-white/55">— {r.what}</span>
            </div>
          ))}
          {(
            [
              ['Google Maps / YouTube key', g, setG, () => w.setApiKey(g)],
              ['Gemini API key', ai, setAi, () => v.setGeminiKey(ai)],
              ['Freesound API key', fs, setFs, () => w.setFreesoundKey(fs)],
            ] as const
          ).map(([label, val, set, save]) => (
            <form
              key={label}
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                save();
                set('');
              }}
            >
              <input value={val} onChange={(e) => set(e.target.value)} placeholder={label} aria-label={label} autoComplete="off" spellCheck={false} className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 text-[16px]" />
              <button className="h-10 rounded-xl bg-white/90 px-3 font-medium text-ink">Save</button>
            </form>
          ))}
          <p className="text-[12px] text-white/50">Keys are stored only in this browser. On GitHub Pages you can also add them as repository secrets.</p>
        </div>
      )}
    </div>
  );
}

export function Landing() {
  const tour = TOURS[0];
  const openExplorer = useReal((s) => s.open);
  const openVideo = useVideoTour((s) => s.open);
  const profile = useProfile();
  const openStudio = usePanos((s) => s.openStudio);
  return (
    <div className="absolute inset-0 overflow-y-auto no-scrollbar">
      <RealBackdrop />
      <div className="relative">
        <header className="flex items-center justify-between gap-3 px-5 pt-[max(18px,env(safe-area-inset-top))] sm:px-10">
          <div className="flex items-center gap-2.5">
            <LogoMark size={38} />
            <div className="leading-none">
              <div className="font-display text-lg font-bold">
                PriBha <span className="text-gold">World</span>
              </div>
              <div className="mt-1 text-[12px] text-white/75">Created by Priyanshu Bhatia</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
          <button onClick={() => profile.openPassport(true)} className="glass h-12 rounded-full px-4 text-[14px]">
            Passport {Object.keys(profile.stamps).length}/{tour.destinations.length}
          </button>
          <button onClick={() => profile.openCreator(true)} className="glass flex h-12 items-center gap-2 rounded-full pl-1 pr-4 text-[14px]">
            <span className="grid h-10 w-10 place-items-end overflow-hidden rounded-full bg-[#1b3a47]">
              <Figure look={profile.look} size={30} />
            </span>
            {flag(profile.country)} {profile.name}
          </button>
          </div>
        </header>

        <section className="px-5 pb-6 pt-16 sm:px-10 sm:pt-24">
          <div className="rise max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-[13px] text-emerald-100 ring-1 ring-emerald-300/30">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" /> 100% real places — no 3D models
            </div>
            <h1 className="font-display text-[clamp(40px,7vw,72px)] font-bold leading-[1.02] tracking-tight [text-wrap:balance]">
              PriBha <span className="text-gold">World</span>
            </h1>
            <p className="mt-3 font-display text-[clamp(20px,3vw,30px)] font-semibold leading-tight text-white">Experience South Korea in VR — for real.</p>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/90">
              Stand on real Korean streets. Walk Google Street View stop by stop, look around real 360° photos and videos, put your phone in a VR headset, chat with AI locals in Korean, and meet other travelers exploring right now.
            </p>
            <p className="mt-2 text-[14px] text-white/65">Created by Priyanshu Bhatia</p>
          </div>
        </section>

        <section className="px-5 pb-[max(28px,env(safe-area-inset-bottom))] sm:px-10">
          <div className="glass rounded-3xl p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-[13px] text-white/70">Tour 01</div>
                <h2 className="font-display text-[26px] font-bold leading-tight">
                  {tour.country} <span className="font-kr text-[18px] font-medium text-white/70">{tour.nativeCountry}</span>
                </h2>
                <p className="text-[15px] text-white/80">{tour.tagline}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-[13px] font-medium text-emerald-200 ring-1 ring-emerald-300/30">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> Live
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tour.destinations.map((d, i) => (
                <article key={d.id} className="overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10">
                  <button onClick={() => openExplorer(i, 'live')} className="group relative block h-32 w-full overflow-hidden" aria-label={`Watch ${d.name} live`}>
                    {(() => {
                      const f = d.live.find((x) => x.videoId);
                      const t = f && feedThumb(f);
                      return t ? <img src={t} alt="" loading="lazy" className="h-full w-full scale-110 object-cover transition-transform duration-700 group-hover:scale-125" /> : <div className="h-full w-full bg-[#173540]" />;
                    })()}
                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                    {d.live.some((x) => x.kind === 'live') && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> LIVE
                      </span>
                    )}
                    <span className="absolute bottom-2 left-3 flex items-center gap-2 text-left">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-vermilion text-[13px] font-bold">{i + 1}</span>
                      <span>
                        <span className="block text-[16px] font-semibold leading-tight">{d.name}</span>
                        <span className="font-kr text-[13px] text-white/75">{d.nativeName}</span>
                      </span>
                    </span>
                  </button>
                  <div className="p-3.5">
                    <p className="text-[14px] leading-snug text-white/75">{d.blurb}</p>
                    <p className="mt-1 text-[12px] text-white/55">
                      AI local: {GUIDES[d.local].name} — {GUIDES[d.local].role}
                      {profile.stamps[d.id] && <span className="ml-1.5 text-gold">· Stamped {profile.stamps[d.id]}</span>}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      <button onClick={() => openExplorer(i, 'street')} className="h-10 rounded-xl bg-vermilion text-[13px] font-medium">
                        Street walk
                      </button>
                      <button onClick={() => openExplorer(i, 'live')} className="h-10 rounded-xl bg-white/90 text-[13px] font-medium text-ink">
                        Live · Relax
                      </button>
                      <button onClick={() => (useReal.getState().open(i, 'street'), openVideo(d.videos[0]))} className="h-10 rounded-xl bg-white/15 text-[13px]">
                        Guided 360° / VR
                      </button>
                      <button onClick={() => openExplorer(i, 'aerial')} className="h-10 rounded-xl bg-white/15 text-[13px]">
                        Aerial
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="glass-dark rounded-2xl p-4">
              <h2 className="text-[15px] font-medium">More real tours coming soon</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {COMING_SOON.map((c) => (
                  <span key={c.index} title={c.teaser} className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] text-white/70">
                    Tour {String(c.index).padStart(2, '0')} · {c.country} <span className="opacity-70">{c.nativeCountry}</span>
                  </span>
                ))}
              </div>
              <button onClick={() => openStudio('photos')} className="mt-3 h-10 rounded-xl bg-white/10 px-3 text-[13px]">
                Add your own real 360° photos & videos (4K enhancer)
              </button>
            </div>
            <Keys />
          </div>
        </section>
      </div>
    </div>
  );
}
