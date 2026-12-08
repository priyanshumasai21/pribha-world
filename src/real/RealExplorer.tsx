import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LIGHTING, LIGHTING_ORDER } from '../engine/lighting';
import { usePanos } from '../state/panoramas';
import { getTour } from '../tours/registry';
import { useWorld } from '../state/store';
import { photosNear, type RealPhoto } from './commons';
import { Joysticks } from './Joysticks';
import { MORE_TOURS, REAL_TOUR } from './realTour';
import { SpherePano, xrStore } from './SpherePano';
import { StreetPano } from './StreetPano';
import { axes, bus, useReal, type RealSource } from './store';
import { useVideoTour } from '../realtour/store';

const isTouch = () => matchMedia('(pointer: coarse)').matches;
const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
};

function Icon({ d, size = 20 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function TopBtn({ onClick, label, active = false, disabled = false, children }: { onClick: () => void; label: string; active?: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      className={`glass-dark grid h-11 min-w-11 place-items-center rounded-2xl px-2.5 text-[13px] disabled:opacity-40 ${active ? 'bg-white/85 text-ink' : 'text-white/90 hover:bg-white/15'}`}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */

function useCommons(destId: string, lat: number, lon: number) {
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; photos: RealPhoto[] }>({ status: 'loading', photos: [] });
  useEffect(() => {
    let live = true;
    setState({ status: 'loading', photos: [] });
    photosNear(destId, lat, lon)
      .then((photos) => live && setState({ status: 'ready', photos }))
      .catch(() => live && setState({ status: 'error', photos: [] }));
    return () => {
      live = false;
    };
  }, [destId, lat, lon]);
  return state;
}

function Credit({ p }: { p: RealPhoto }) {
  return (
    <div className="pointer-events-auto absolute bottom-1 right-2 max-w-[70vw] truncate rounded bg-black/55 px-2 py-0.5 text-[11px] text-white/80">
      Photo: {p.artist} ·{' '}
      <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">
        {p.license}
      </a>{' '}
      ·{' '}
      <a href={p.pageUrl} target="_blank" rel="noopener noreferrer" className="underline">
        Wikimedia Commons
      </a>
    </div>
  );
}

function PhotosSource({ destId, lat, lon }: { destId: string; lat: number; lon: number }) {
  const { status, photos } = useCommons(destId, lat, lon);
  const { photoIndex, setPhoto, setSource } = useReal();
  const step = useCallback(
    (dir: 1 | -1) => {
      if (!photos.length) return false;
      setPhoto((photoIndex + dir + photos.length) % photos.length);
      return true;
    },
    [photos.length, photoIndex, setPhoto],
  );
  if (status === 'loading') return <Center>Finding real 360° photos near here on Wikimedia Commons…</Center>;
  if (status === 'error' || !photos.length)
    return (
      <Center>
        <div className="font-display text-lg font-bold">{status === 'error' ? 'Couldn’t reach Wikimedia Commons' : 'No 360° photos found here yet'}</div>
        <p className="mt-2 text-white/75">
          {status === 'error'
            ? 'This sandboxed preview blocks outside sites. Run PriBha World locally (npm run dev) and real photo spheres load straight from Commons.'
            : 'Try Street View, or add your own 360° photos of this place.'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button onClick={() => setSource('street')} className="h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Street View</button>
          <button onClick={() => setSource('mine')} className="h-11 rounded-xl bg-white/15 px-4">My 360</button>
        </div>
      </Center>
    );
  const p = photos[Math.min(photoIndex, photos.length - 1)];
  return (
    <>
      <SpherePano url={p.url} onStep={step} credit={<Credit p={p} />} />
      <Strip
        items={photos.map((x) => ({ id: x.id, label: x.title, thumb: x.thumb }))}
        index={photoIndex}
        onPick={setPhoto}
        label={`${photoIndex + 1} / ${photos.length} · ${p.distance < 1000 ? `${Math.round(p.distance)} m` : `${(p.distance / 1000).toFixed(1)} km`} away`}
      />
    </>
  );
}

function MineSource({ destId }: { destId: string }) {
  const { items, urls, openStudio } = usePanos();
  const { photoIndex, setPhoto } = useReal();
  const mine = useMemo(() => {
    const here = items.filter((p) => p.destId === destId);
    return here.length ? here : items;
  }, [items, destId]);
  const step = useCallback(
    (dir: 1 | -1) => {
      if (!mine.length) return false;
      setPhoto((photoIndex + dir + mine.length) % mine.length);
      return true;
    },
    [mine.length, photoIndex, setPhoto],
  );
  if (!mine.length)
    return (
      <Center>
        <div className="font-display text-lg font-bold">No 360° photos of your own yet</div>
        <p className="mt-2 text-white/75">Shoot a photo sphere on your phone or a 360 camera, then add it — PriBha enhances it to 4K.</p>
        <button onClick={() => openStudio('photos')} className="mt-4 h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Add 360° photo or video</button>
      </Center>
    );
  const p = mine[Math.min(photoIndex, mine.length - 1)];
  return (
    <>
      <SpherePano url={urls[p.id]?.image} onStep={step} />
      <Strip items={mine.map((x) => ({ id: x.id, label: x.name, thumb: urls[x.id]?.thumb }))} index={photoIndex} onPick={setPhoto} label={`${photoIndex + 1} / ${mine.length} · ${p.name}`} />
    </>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-[#0b1d26] p-6">
      <div className="glass-dark max-w-md rounded-3xl p-6 text-center text-[15px]">{children}</div>
    </div>
  );
}

function Strip({ items, index, onPick, label }: { items: { id: string; label: string; thumb?: string }[]; index: number; onPick: (i: number) => void; label?: string }) {
  return (
    <div className="no-scrollbar pointer-events-auto absolute inset-x-0 bottom-[250px] mx-auto flex max-w-3xl items-center justify-start gap-2 overflow-x-auto px-3 sm:bottom-auto sm:top-[max(118px,calc(env(safe-area-inset-top)+106px))] sm:justify-center">
      {label && <span className="shrink-0 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[13px]">{label}</span>}
      {items.length > 1 && items.map((it, i) => (
        <button
          key={it.id}
          onClick={() => onPick(i)}
          title={it.label}
          aria-label={it.label}
          aria-current={i === index}
          className={`h-12 w-24 shrink-0 overflow-hidden rounded-lg bg-black/40 ring-2 ${i === index ? 'ring-gold' : 'ring-white/10'}`}
        >
          {it.thumb && <img src={it.thumb} alt="" loading="lazy" className="h-full w-full object-cover" crossOrigin="anonymous" />}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Explorer                                                            */
/* ------------------------------------------------------------------ */

const HELP: [string, string][] = [
  ['W / ↑', 'Walk forward (next panorama)'],
  ['S / ↓', 'Step back'],
  ['A / ← · D / →', 'Turn left / right'],
  ['Q / E', 'Look down / up'],
  ['+ / − or scroll', 'Zoom'],
  ['Drag · pinch', 'Look around · zoom'],
  ['1 – 5', 'Jump to a place'],
  ['Space', 'Play / pause the walking tour'],
  ['G', 'Gyroscope (phones)'],
  ['M', 'Change mood (photo spheres)'],
  ['V', 'Enter VR (WebXR headset)'],
  ['F', 'Fullscreen'],
  ['H or ?', 'This help'],
  ['Esc', 'Leave'],
];

export function RealExplorer() {
  const r = useReal();
  const tourId = useWorld((s) => s.tourId);
  const dests = getTour(tourId).destinations;
  const dest = dests[r.destIndex] ?? dests[0];
  const [spot, setSpot] = useState(0);
  const [svError, setSvError] = useState('');
  const [note, setNote] = useState('');
  const [moodOpen, setMoodOpen] = useState(false);
  const [touch] = useState(isTouch);
  const chapter = REAL_TOUR[r.tour.chapter];
  const keys = useRef(new Set<string>());

  const flash = (msg: string) => {
    setNote(msg);
    window.setTimeout(() => setNote(''), 3200);
  };

  useEffect(() => {
    setSpot(0);
    setSvError('');
  }, [r.destIndex]);

  // follow the tour's chapter to the right destination
  useEffect(() => {
    if (!r.tour.on) return;
    const i = dests.findIndex((d) => d.id === chapter.destId);
    if (i >= 0 && i !== r.destIndex) r.setDest(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.tour.on, r.tour.chapter]);

  const sv = r.tour.on ? { lat: chapter.lat, lon: chapter.lon, heading: chapter.heading } : (dest.streetViewSpots[spot] ?? dest.streetViewSpots[0]);

  // walking-tour autoplay: step forward along Street View links
  useEffect(() => {
    if (!r.tour.on || r.source !== 'street') return;
    const id = window.setInterval(() => {
      const ctl = bus.ctl;
      if (!ctl) return;
      if (!ctl.step(1)) ctl.rotate(45, 0);
      useReal.getState().advanceTour();
    }, 2600);
    return () => window.clearInterval(id);
  }, [r.tour.on, r.source]);

  // photo slideshow autoplay
  const [slideshow, setSlideshow] = useState(false);
  useEffect(() => {
    if (!slideshow || r.source === 'street') return;
    const id = window.setInterval(() => bus.ctl?.step(1), 9000);
    return () => window.clearInterval(id);
  }, [slideshow, r.source]);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => flash('Fullscreen isn’t allowed in this view'));
    } catch {
      flash('Fullscreen isn’t allowed in this view');
    }
  };
  const toggleGyro = async () => {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (!r.gyro && D.requestPermission) {
      try {
        if ((await D.requestPermission()) !== 'granted') return flash('Motion access was declined');
      } catch {
        return flash('Motion sensors aren’t available here');
      }
    }
    r.toggleGyro();
    flash(!r.gyro ? 'Gyroscope on — move your phone to look around' : 'Gyroscope off');
  };
  const enterVR = async () => {
    if (r.source === 'street') return flash('VR works on photo spheres — switch to Real photos or My 360');
    try {
      const s = await xrStore.enterVR();
      if (!s) flash('No VR headset found. Open PriBha World in a headset browser such as Meta Quest Browser.');
    } catch {
      flash('No VR headset found. Open PriBha World in a headset browser such as Meta Quest Browser.');
    }
  };
  const cycleMood = () => {
    if (r.source === 'street') return flash('Moods apply to photo spheres; Google imagery is shown unaltered');
    const order = [null, ...LIGHTING_ORDER];
    r.setMood(order[(order.indexOf(r.mood) + 1) % order.length]);
  };
  const playPause = () => {
    if (r.source === 'street') {
      if (r.tour.on) r.stopTour();
      else r.startTour();
    } else setSlideshow((s) => !s);
  };

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping() || usePanos.getState().viewer || usePanos.getState().studioOpen) return;
      const k = e.code;
      keys.current.add(k);
      if (e.repeat && !['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(k)) return;
      const ctl = bus.ctl;
      switch (k) {
        case 'KeyW':
        case 'ArrowUp':
          e.preventDefault();
          ctl?.step(1);
          break;
        case 'KeyS':
        case 'ArrowDown':
          e.preventDefault();
          ctl?.step(-1);
          break;
        case 'Equal':
        case 'NumpadAdd':
          ctl?.zoom(1);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          ctl?.zoom(-1);
          break;
        case 'Space':
          e.preventDefault();
          playPause();
          break;
        case 'KeyF':
          toggleFullscreen();
          break;
        case 'KeyG':
          void toggleGyro();
          break;
        case 'KeyM':
          cycleMood();
          break;
        case 'KeyV':
          void enterVR();
          break;
        case 'KeyH':
        case 'Slash':
          r.toggleHelp();
          break;
        case 'Escape':
          if (useReal.getState().help) r.toggleHelp();
          else r.close();
          break;
        default:
          if (k.startsWith('Digit')) {
            const n = Number(k.slice(5)) - 1;
            if (n >= 0 && n < dests.length) {
              r.stopTour();
              r.setDest(n);
            }
          }
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  });

  // continuous input: held keys + joysticks
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let stepCooldown = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = keys.current;
      const ctl = bus.ctl;
      if (ctl) {
        const turn = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + axes.moveX * 0.8 + axes.lookX;
        const tilt = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0) - axes.lookY;
        if (turn || tilt) ctl.rotate(turn * 80 * dt, tilt * 55 * dt);
        stepCooldown -= dt;
        if (stepCooldown <= 0 && Math.abs(axes.moveY) > 0.6) {
          ctl.step(axes.moveY < 0 ? 1 : -1);
          stepCooldown = 0.8;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const caption = r.tour.on && chapter.captions.length ? chapter.captions[Math.min(chapter.captions.length - 1, Math.floor((r.tour.step * chapter.captions.length) / chapter.steps))] : '';
  const grade = r.mood && r.source !== 'street' ? LIGHTING[r.mood].grade : null;
  const sources: [RealSource, string][] = [
    ['street', 'Street View'],
    ['photos', 'Real photos'],
    ['mine', 'My 360'],
  ];

  return (
    <div className="fixed inset-0 z-10 bg-black" role="application" aria-label="Real 360° explorer">
      {r.source === 'street' ? (
        svError ? (
          <Center>
            <div className="font-display text-lg font-bold">Street View unavailable</div>
            <p className="mt-2 text-white/75">{svError}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button onClick={() => r.setSource('photos')} className="h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Real photos (Commons)</button>
              <button onClick={() => r.setSource('mine')} className="h-11 rounded-xl bg-white/15 px-4">My 360</button>
            </div>
          </Center>
        ) : (
          <StreetPano lat={sv.lat} lon={sv.lon} heading={sv.heading} onFail={setSvError} />
        )
      ) : r.source === 'photos' ? (
        <PhotosSource destId={dest.id} lat={dest.lat} lon={dest.lon} />
      ) : (
        <MineSource destId={dest.id} />
      )}
      {grade && grade.opacity > 0 && <div className="pointer-events-none absolute inset-0" style={{ background: grade.color, mixBlendMode: grade.blend, opacity: grade.opacity }} />}

      {/* HUD */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex max-w-[min(62vw,380px)] flex-col gap-2">
            <div className="glass-dark rounded-2xl px-4 py-3">
              <div className="flex items-center gap-2 text-[12px] text-white/70">
                <span className="rounded bg-emerald-500/80 px-1.5 py-px text-[11px] font-bold text-white">REAL 360°</span>
                {dest.city}
              </div>
              <div className="font-display mt-1 text-[16px] font-bold leading-tight">{r.tour.on ? chapter.title : dest.name}</div>
              <div className="font-kr text-[14px] text-white/75">{r.tour.on ? chapter.nativeTitle : dest.nativeName}</div>
              <details className="mt-1.5 text-[12px] text-white/70">
                <summary className="cursor-pointer select-none">More 360° tours of Korea</summary>
                <ul className="mt-1 space-y-1">
                  {MORE_TOURS.map((m) => (
                    <li key={m.url}>
                      <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-celadon underline">
                        {m.label}
                      </a>{' '}
                      — {m.note}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
            <div className="glass-dark flex rounded-2xl p-1" role="tablist" aria-label="Imagery source">
              {sources.map(([s, l]) => (
                <button
                  key={s}
                  role="tab"
                  aria-selected={r.source === s}
                  onClick={() => {
                    setSvError('');
                    r.setSource(s);
                  }} className={`h-9 flex-1 whitespace-nowrap rounded-xl px-2.5 text-[13px] ${r.source === s ? 'bg-white/90 text-ink' : 'text-white/85'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
            <TopBtn onClick={playPause} label={r.source === 'street' ? (r.tour.on ? 'Pause walking tour (Space)' : 'Play real walking tour (Space)') : slideshow ? 'Stop slideshow (Space)' : 'Slideshow (Space)'} active={r.tour.on || slideshow}>
              <span className="flex items-center gap-1.5">
                <Icon d={r.tour.on || slideshow ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'} size={18} />
                <span className="hidden sm:inline">{r.source === 'street' ? 'Walk tour' : 'Slideshow'}</span>
              </span>
            </TopBtn>
            <div className="relative">
              <TopBtn onClick={() => (r.source === 'street' ? cycleMood() : setMoodOpen((o) => !o))} label="Mood (M)" active={!!r.mood && r.source !== 'street'}>
                <span className="h-5 w-5 rounded-full" style={{ background: r.mood ? `linear-gradient(135deg, ${LIGHTING[r.mood].swatch.join(',')})` : 'conic-gradient(#ffb36b,#7cc4ff,#8e9ba6,#ff3ea5,#ffb36b)' }} />
              </TopBtn>
              {moodOpen && r.source !== 'street' && (
                <div className="glass-dark absolute right-0 top-12 z-10 flex w-44 flex-col gap-1 rounded-2xl p-1.5">
                  {[null, ...LIGHTING_ORDER].map((m) => (
                    <button
                      key={m ?? 'off'}
                      onClick={() => {
                        r.setMood(m);
                        setMoodOpen(false);
                      }}
                      className={`flex h-10 items-center gap-2 rounded-xl px-2.5 text-[14px] ${r.mood === m ? 'bg-white/85 text-ink' : 'hover:bg-white/10'}`}
                    >
                      <span className="h-4 w-4 rounded-full" style={{ background: m ? `linear-gradient(135deg, ${LIGHTING[m].swatch.join(',')})` : '#888' }} />
                      {m ? LIGHTING[m].label : 'Original'}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <TopBtn onClick={() => void toggleGyro()} label="Gyroscope (G)" active={r.gyro}>
              <Icon d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM3 9c-1 2-1 4 0 6M21 9c1 2 1 4 0 6" />
            </TopBtn>
            <TopBtn onClick={() => void enterVR()} label="Enter VR (V)">
              <span className="text-[12px] font-bold">VR</span>
            </TopBtn>
            <TopBtn onClick={toggleFullscreen} label="Fullscreen (F)">
              <Icon d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </TopBtn>
            <TopBtn onClick={() => useVideoTour.getState().open()} label="Real 360° video tours with a guide">
              <span className="text-[12px] font-bold">▶ 360° video</span>
            </TopBtn>
            <TopBtn onClick={r.toggleHelp} label="Controls (H)" active={r.help}>
              <Icon d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 18h.01" />
            </TopBtn>
            <TopBtn onClick={r.close} label="Leave (Esc)">
              <Icon d="M6 6l12 12M18 6L6 18" />
            </TopBtn>
          </div>
        </div>

        {note && <div role="status" className="glass-dark mx-auto rounded-xl px-4 py-2 text-center text-[14px]">{note}</div>}

        <div className="flex flex-col gap-3">
          {caption && r.captions && <p className="mx-auto max-w-2xl rounded-2xl bg-black/60 px-4 py-2.5 text-center text-[15px] leading-snug sm:text-[17px]">{caption}</p>}
          {touch && <Joysticks />}
          <div className="pointer-events-auto flex flex-col items-center gap-2">
            {r.source === 'street' && !r.tour.on && dest.streetViewSpots.length > 1 && (
              <div className="glass-dark no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1">
                {dest.streetViewSpots.map((s, i) => (
                  <button key={s.label} onClick={() => setSpot(i)} aria-current={i === spot} className={`h-9 shrink-0 whitespace-nowrap rounded-xl px-3 text-[13px] ${i === spot ? 'bg-white/90 text-ink' : 'text-white/85'}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            {r.tour.on && (
              <div className="glass-dark flex items-center gap-1 rounded-2xl p-1">
                {REAL_TOUR.map((c, i) => (
                  <span key={c.id} className={`h-1.5 w-10 rounded-full ${i < r.tour.chapter ? 'bg-vermilion' : i === r.tour.chapter ? 'bg-gold' : 'bg-white/25'}`} title={c.title} />
                ))}
                <button onClick={r.toggleCaptions} aria-label="Captions" className={`ml-2 h-8 rounded-lg px-2 text-[11px] font-bold ${r.captions ? 'bg-white text-ink' : 'border border-white/50'}`}>
                  CC
                </button>
              </div>
            )}
            <nav aria-label="Places" className="glass-dark no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5">
              {dests.map((d, i) => (
                <button
                  key={d.id}
                  onClick={() => {
                    r.stopTour();
                    r.setDest(i);
                  }}
                  aria-current={i === r.destIndex}
                  className={`flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-[14px] ${i === r.destIndex ? 'bg-vermilion text-white' : 'text-white/85 hover:bg-white/10'}`}
                >
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-white/15 text-[12px] tabular-nums">{i + 1}</span>
                  <span className="whitespace-nowrap">{d.name.split(' & ')[0]}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      {r.help && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/50 p-4" onClick={r.toggleHelp}>
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-[#0c1c24] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">Controls</h2>
            <table className="mt-3 w-full text-[14px]">
              <tbody>
                {HELP.map(([k, v]) => (
                  <tr key={k} className="border-t border-white/10">
                    <td className="whitespace-nowrap py-1.5 pr-3 font-semibold text-gold">{k}</td>
                    <td className="py-1.5 text-white/85">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[13px] text-white/65">On phones: left stick walks and turns, right stick looks, or turn on the gyroscope and move your phone.</p>
          </div>
        </div>
      )}
    </div>
  );
}
