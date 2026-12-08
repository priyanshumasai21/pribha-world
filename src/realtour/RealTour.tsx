import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWorld } from '../state/store';
import { GuideCharacter } from './GuideCharacter';
import {
  GUIDES,
  LANGS,
  NARRATION,
  aiReply,
  hasKoreanVoice,
  listen,
  offlineReply,
  speak,
  speechRecognitionAvailable,
  stopSpeaking,
  type Gesture,
  type Line,
  type Reply,
} from './guide';
import { useVideoTour } from './store';
import { PLACE_NAMES, parseYouTubeId, searchYouTube360, type PlaceKey, type TourVideo } from './videos';

/* ------------------------------------------------------------------ */
/* YouTube IFrame API (official embed — nothing is drawn over it)     */
/* ------------------------------------------------------------------ */

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(r: number): void;
  getVolume(): number;
  setVolume(v: number): void;
  loadVideoById(id: string): void;
  getSphericalProperties(): { yaw?: number; pitch?: number; roll?: number; fov?: number };
  setSphericalProperties(p: { yaw?: number; pitch?: number; roll?: number; fov?: number; enableOrientationSensor?: boolean }): void;
  destroy(): void;
}
type YTNS = { Player: new (el: HTMLElement, opts: unknown) => YTPlayer };

let ytPromise: Promise<YTNS> | null = null;
function loadYT(): Promise<YTNS> {
  const w = window as unknown as { YT?: YTNS & { loaded?: number }; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!ytPromise)
    ytPromise = new Promise((resolve, reject) => {
      w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => {
        ytPromise = null;
        reject(new Error('blocked'));
      };
      document.head.appendChild(s);
      window.setTimeout(() => reject(new Error('timeout')), 15000);
    });
  return ytPromise;
}

const PLAYING = 1;

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function Btn({ onClick, label, children, active = false, className = '' }: { onClick: () => void; label: string; children: React.ReactNode; active?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`grid h-11 min-w-11 place-items-center rounded-xl px-2 text-[13px] ${active ? 'bg-white/85 text-ink' : 'bg-white/10 text-white/90 hover:bg-white/15'} ${className}`}
    >
      {children}
    </button>
  );
}
const I = ({ d, s = 20 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

function MeaningCard({ r, onReplay }: { r: Reply; onReplay: () => void }) {
  return (
    <div className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
      <div className="flex items-start gap-2">
        <p className="font-kr flex-1 text-[18px] font-medium leading-snug">{r.korean}</p>
        <button onClick={onReplay} aria-label="Hear it in Korean" title="Hear it in Korean" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10">
          <I d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7" s={18} />
        </button>
      </div>
      <p className="mt-0.5 text-[13px] italic text-gold">{r.romanization}</p>
      <div className="mt-2 border-t border-white/10 pt-2 text-[14px]">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-white/50">Meaning</div>
        <p>{r.translation}</p>
        {r.culture && (
          <>
            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/50">Culture & nuance</div>
            <p className="text-white/80">{r.culture}</p>
          </>
        )}
      </div>
      <div className="mt-1.5 text-right text-[11px] text-white/40">{r.source === 'ai' ? 'Gemini' : 'Offline guide'}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

type Msg = { from: 'you'; text: string } | { from: 'guide'; reply: Reply };

export function RealTour() {
  const t = useVideoTour();
  const mapsKey = useWorld((s) => s.apiKey);
  const video = t.videos.find((v) => v.id === t.current) ?? t.videos[0];
  const persona = GUIDES[t.guide];
  const lang = LANGS.find((l) => l.id === t.lang) ?? LANGS[0];

  const shell = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const view = useRef({ yaw: 0, pitch: 0, fov: 100 });
  const [status, setStatus] = useState<'loading' | 'ready' | 'blocked' | 'embed-off'>('loading');
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ cur: 0, dur: 0 });
  const [rate, setRate] = useState(1);
  const [gyro, setGyro] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [gesture, setGesture] = useState<Gesture>('none');
  const [bubble, setBubble] = useState<Line>(persona.intro.en ? { en: persona.intro.en, ko: persona.intro.ko, rom: persona.intro.rom } : { en: '' });
  const [panel, setPanel] = useState<'guide' | 'videos'>('guide');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState<null | (() => void)>(null);
  const [note, setNote] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const narrIdx = useRef(-1);
  const keys = useRef(new Set<string>());
  const chatEnd = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const flash = (m: string) => {
    setNote(m);
    window.setTimeout(() => setNote(''), 3500);
  };

  // narration plan for this video: lines for each place it visits, in order
  const plan = useMemo(() => {
    const seen = new Set<PlaceKey>();
    return video.places.flatMap((p) => (seen.has(p) ? [] : (seen.add(p), NARRATION[p].map((l) => ({ ...l, place: p })))));
  }, [video]);
  const placeNow: PlaceKey = plan[Math.max(0, narrIdx.current)]?.place ?? video.places[0];

  /* ---------- guide voice ---------- */
  const say = useCallback(
    async (line: Line, g: Gesture = 'none') => {
      setBubble(line);
      setGesture(g);
      window.setTimeout(() => setGesture('none'), 2600);
      if (!useVideoTour.getState().voice) return;
      const p = player.current;
      let vol = 100;
      try {
        vol = p?.getVolume() ?? 100;
        p?.setVolume(Math.min(vol, 25));
      } catch {
        /* player not ready */
      }
      const parts: [string, string][] = [];
      if (line.ko) parts.push([line.ko, 'ko-KR']);
      parts.push([line.en, lang.speech === 'hi-IN' ? 'en-IN' : 'en-US']);
      await speak(parts, () => setSpeaking(true));
      setSpeaking(false);
      try {
        p?.setVolume(vol);
      } catch {
        /* ignore */
      }
    },
    [lang.speech],
  );

  const sayReply = useCallback(
    async (r: Reply) => {
      setBubble({ en: r.translation, ko: r.korean, rom: r.romanization });
      setGesture(r.gesture);
      window.setTimeout(() => setGesture('none'), 2800);
      if (!useVideoTour.getState().voice) return;
      await speak([[r.korean, 'ko-KR']], () => setSpeaking(true));
      setSpeaking(false);
    },
    [],
  );

  // greet when the guide or video changes
  useEffect(() => {
    narrIdx.current = -1;
    setBubble({ en: persona.intro.en, ko: persona.intro.ko, rom: persona.intro.rom });
    setGesture('bow');
    const tm = window.setTimeout(() => setGesture('none'), 2200);
    return () => window.clearTimeout(tm);
  }, [persona, video.id]);

  /* ---------- player lifecycle ---------- */
  useEffect(() => {
    let live = true;
    setStatus('loading');
    loadYT()
      .then((YT) => {
        if (!live || !host.current) return;
        if (player.current) {
          player.current.loadVideoById(video.id);
          return;
        }
        const el = document.createElement('div');
        host.current.innerHTML = '';
        host.current.appendChild(el);
        player.current = new YT.Player(el, {
          videoId: video.id,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, autoplay: 1, controls: 1, origin: location.origin },
          events: {
            onReady: () => {
              setStatus('ready');
              const sp = player.current?.getSphericalProperties() ?? {};
              view.current = { yaw: sp.yaw ?? 0, pitch: sp.pitch ?? 0, fov: sp.fov ?? 100 };
            },
            onStateChange: (e: { data: number }) => {
              setPlaying(e.data === PLAYING);
              if (e.data === PLAYING) setStatus('ready');
            },
            onError: (e: { data: number }) => setStatus(e.data === 101 || e.data === 150 || e.data === 100 ? 'embed-off' : 'ready'),
          },
        });
      })
      .catch(() => live && setStatus('blocked'));
    return () => {
      live = false;
    };
  }, [video.id]);

  useEffect(
    () => () => {
      stopSpeaking();
      try {
        player.current?.destroy();
      } catch {
        /* ignore */
      }
      player.current = null;
    },
    [],
  );

  // progress + narration in step with how far through the video you are
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = player.current;
      if (!p || status !== 'ready') return;
      let cur = 0;
      let dur = 0;
      try {
        cur = p.getCurrentTime();
        dur = p.getDuration();
      } catch {
        return;
      }
      setTime({ cur, dur });
      if (!dur || !plan.length || p.getPlayerState() !== PLAYING) return;
      const lead = 8; // first line after a few seconds
      if (cur < lead) return;
      const idx = Math.min(plan.length - 1, Math.floor(((cur - lead) / Math.max(1, dur - lead)) * plan.length));
      if (idx !== narrIdx.current) {
        narrIdx.current = idx;
        const l = plan[idx];
        void say(l, l.ko ? 'point' : 'none');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, plan, say]);

  /* ---------- 360° controls (via the official API) ---------- */
  const applyView = () => {
    try {
      player.current?.setSphericalProperties({ ...view.current });
    } catch {
      /* not a 360 video */
    }
  };
  const look = (dYaw: number, dPitch: number) => {
    const v = view.current;
    v.yaw = (((v.yaw + dYaw) % 360) + 360) % 360;
    v.pitch = Math.max(-90, Math.min(90, v.pitch + dPitch));
    applyView();
  };
  const zoom = (d: number) => {
    view.current.fov = Math.max(30, Math.min(120, view.current.fov - d * 10));
    applyView();
  };
  const resetView = () => {
    view.current = { yaw: 0, pitch: 0, fov: 100 };
    applyView();
  };
  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (p.getPlayerState() === PLAYING) p.pauseVideo();
    else p.playVideo();
  };
  const seek = (d: number) => {
    const p = player.current;
    if (p) p.seekTo(Math.max(0, p.getCurrentTime() + d), true);
  };
  const cycleRate = () => {
    const rates = [0.75, 1, 1.25, 1.5, 2];
    const r = rates[(rates.indexOf(rate) + 1) % rates.length];
    setRate(r);
    player.current?.setPlaybackRate(r);
  };
  const toggleGyro = async () => {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (!gyro && D.requestPermission) {
      try {
        if ((await D.requestPermission()) !== 'granted') return flash('Motion access was declined');
      } catch {
        return flash('Motion sensors aren’t available here');
      }
    }
    const on = !gyro;
    setGyro(on);
    try {
      player.current?.setSphericalProperties({ enableOrientationSensor: on });
    } catch {
      /* ignore */
    }
    flash(on ? 'Gyroscope on — move your phone to look around' : 'Gyroscope off');
  };
  const fullscreen = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void shell.current?.requestFullscreen().catch(() => flash('Fullscreen isn’t allowed here'));
    } catch {
      flash('Fullscreen isn’t allowed here');
    }
  };

  /* ---------- chat ---------- */
  const ask = async (text: string) => {
    const q = text.trim();
    if (!q) return;
    setDraft('');
    setMsgs((m) => [...m, { from: 'you', text: q }]);
    setThinking(true);
    let r: Reply;
    const key = t.geminiKey || '';
    try {
      r = key ? await aiReply(q, placeNow, t.lang, persona, key) : offlineReply(q, placeNow, t.lang);
    } catch {
      r = offlineReply(q, placeNow, t.lang);
    }
    setThinking(false);
    setMsgs((m) => [...m, { from: 'guide', reply: r }]);
    void sayReply(r);
  };
  useEffect(() => {
    // braces matter: newer browsers return a Promise from scrollIntoView, which must not become the effect's cleanup
    void chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, thinking]);

  const mic = async () => {
    if (listening) return listening();
    if (!speechRecognitionAvailable()) return flash('Voice input isn’t supported in this browser — type instead');
    const l = listen(lang.speech);
    setListening(() => l.stop);
    try {
      const said = await l.promise;
      void ask(said);
    } catch (e) {
      flash((e as Error).message);
    } finally {
      setListening(null);
    }
  };

  /* ---------- keyboard + held-key look ---------- */
  useEffect(() => {
    const typing = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
    };
    const down = (e: KeyboardEvent) => {
      if (typing()) {
        if (e.key === 'Escape') (document.activeElement as HTMLElement).blur();
        return;
      }
      keys.current.add(e.code);
      if (e.repeat) return;
      switch (e.code) {
        case 'Space':
        case 'KeyK':
          e.preventDefault();
          toggle();
          break;
        case 'KeyW':
          player.current?.playVideo();
          break;
        case 'KeyS':
          player.current?.pauseVideo();
          break;
        case 'KeyJ':
          seek(-10);
          break;
        case 'KeyL':
          seek(10);
          break;
        case 'KeyR':
          cycleRate();
          break;
        case 'Equal':
        case 'NumpadAdd':
          zoom(1);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          zoom(-1);
          break;
        case 'Digit0':
          resetView();
          break;
        case 'KeyF':
          fullscreen();
          break;
        case 'KeyG':
          void toggleGyro();
          break;
        case 'KeyT':
          e.preventDefault();
          setPanel('guide');
          window.setTimeout(() => input.current?.focus(), 50);
          break;
        case 'KeyN':
          t.next(1);
          break;
        case 'KeyH':
        case 'Slash':
          setShowHelp((h) => !h);
          break;
        case 'Escape':
          if (showHelp) setShowHelp(false);
          else t.close();
          break;
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = keys.current;
      const yaw = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const pitch = (k.has('KeyE') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyQ') || k.has('ArrowDown') ? 1 : 0);
      if (yaw || pitch) look(yaw * 70 * dt, pitch * 50 * dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      cancelAnimationFrame(raf);
    };
  });

  /* ---------- look pad (hold to turn) ---------- */
  const holdRaf = useRef(0);
  const hold = (dy: number, dp: number) => {
    const stop = () => cancelAnimationFrame(holdRaf.current);
    return {
      onPointerDown: (e: React.PointerEvent) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        let last = performance.now();
        const tick = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          look(dy * 70 * dt, dp * 50 * dt);
          holdRaf.current = requestAnimationFrame(tick);
        };
        stop();
        holdRaf.current = requestAnimationFrame(tick);
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
    };
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const quick = ['What is this place?', 'Say hello in Korean', 'What should I eat here?', 'How do I ask the price?', 'Take a photo of me!'];

  return (
    <div ref={shell} className="fixed inset-0 z-20 flex flex-col bg-[#081419] lg:flex-row" role="application" aria-label="Real 360° video tour">
      {/* ===== video column ===== */}
      <div className="flex min-h-0 flex-col lg:flex-1">
        <header className="flex items-center gap-2 px-3 py-2 pt-[max(8px,env(safe-area-inset-top))]">
          <Btn onClick={t.close} label="Back (Esc)">
            <I d="M15 6l-6 6 6 6" />
          </Btn>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <span className="rounded bg-emerald-500/80 px-1.5 py-px font-bold text-white">REAL 360° VIDEO</span>
              <span className="truncate">{video.channel}</span>
            </div>
            <div className="truncate text-[15px] font-semibold">{video.title}</div>
          </div>
          <Btn onClick={() => setShowHelp(true)} label="Controls (H)">
            <I d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 18h.01" />
          </Btn>
        </header>

        {/* the official YouTube player — nothing is drawn on top of it */}
        <div className="relative aspect-video w-full bg-black lg:aspect-auto lg:min-h-0 lg:flex-1">
          <div ref={host} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
          {status !== 'ready' && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-[15px]">
              {status === 'loading' && <span className="text-white/70">Loading the 360° video…</span>}
              {status === 'blocked' && (
                <div className="max-w-md">
                  <div className="font-semibold">YouTube can’t load in this preview</div>
                  <p className="mt-1 text-white/70">This sandboxed preview blocks YouTube. Open your live site (GitHub Pages) to watch the real 360° tours.</p>
                </div>
              )}
              {status === 'embed-off' && (
                <div className="max-w-md">
                  <div className="font-semibold">This video’s owner doesn’t allow playback on other sites</div>
                  <div className="mt-3 flex justify-center gap-2">
                    <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-white/90 px-4 py-2.5 font-medium text-ink">Watch on YouTube</a>
                    <button onClick={() => t.next(1)} className="rounded-xl bg-white/15 px-4 py-2.5">Next video</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* controls bar (below the player) */}
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2">
          <Btn onClick={toggle} label={playing ? 'Pause (Space)' : 'Walk / play (Space)'} active={playing}>
            <I d={playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'} />
          </Btn>
          <Btn onClick={() => seek(-10)} label="Back 10 s (J)">
            <span className="text-[12px] font-semibold">−10</span>
          </Btn>
          <Btn onClick={() => seek(10)} label="Forward 10 s (L)">
            <span className="text-[12px] font-semibold">+10</span>
          </Btn>
          <Btn onClick={cycleRate} label="Walking speed (R)">
            <span className="text-[12px] font-semibold tabular-nums">{rate}×</span>
          </Btn>
          <span className="px-1 text-[12px] tabular-nums text-white/60">
            {fmt(time.cur)} / {fmt(time.dur)}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <div className="grid grid-cols-3 gap-0.5" aria-label="Look around">
              <span />
              <button {...hold(0, 1)} aria-label="Look up (E/↑)" className="grid h-8 w-8 touch-none place-items-center rounded-lg bg-white/10">
                <I d="M6 15l6-6 6 6" s={16} />
              </button>
              <span />
              <button {...hold(-1, 0)} aria-label="Look left (A/←)" className="grid h-8 w-8 touch-none place-items-center rounded-lg bg-white/10">
                <I d="M15 6l-6 6 6 6" s={16} />
              </button>
              <button onClick={resetView} aria-label="Reset view (0)" className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-[10px]">
                ⦿
              </button>
              <button {...hold(1, 0)} aria-label="Look right (D/→)" className="grid h-8 w-8 touch-none place-items-center rounded-lg bg-white/10">
                <I d="M9 6l6 6-6 6" s={16} />
              </button>
              <span />
              <button {...hold(0, -1)} aria-label="Look down (Q/↓)" className="grid h-8 w-8 touch-none place-items-center rounded-lg bg-white/10">
                <I d="M6 9l6 6 6-6" s={16} />
              </button>
              <span />
            </div>
            <div className="flex flex-col gap-0.5">
              <button onClick={() => zoom(1)} aria-label="Zoom in (+)" className="grid h-8 w-8 place-items-center rounded-lg bg-white/10">＋</button>
              <button onClick={() => zoom(-1)} aria-label="Zoom out (−)" className="grid h-8 w-8 place-items-center rounded-lg bg-white/10">－</button>
            </div>
            <Btn onClick={() => void toggleGyro()} label="Gyroscope (G)" active={gyro}>
              <I d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM3 9c-1 2-1 4 0 6M21 9c1 2 1 4 0 6" />
            </Btn>
            <Btn onClick={fullscreen} label="Fullscreen (F)">
              <I d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </Btn>
            <a
              href={`https://www.youtube.com/watch?v=${video.id}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open in the YouTube app for VR headset / Cardboard"
              className="grid h-11 place-items-center rounded-xl bg-white/10 px-2 text-[12px] font-bold"
            >
              VR
            </a>
          </div>
        </div>
        {note && <div role="status" className="mx-3 mb-2 rounded-xl bg-white/10 px-3 py-2 text-center text-[13px]">{note}</div>}
      </div>

      {/* ===== guide / library column ===== */}
      <aside className="flex min-h-0 flex-1 flex-col border-t border-white/10 lg:w-[400px] lg:flex-none lg:border-l lg:border-t-0">
        <div className="flex gap-1 p-2" role="tablist">
          {(['guide', 'videos'] as const).map((p) => (
            <button key={p} role="tab" aria-selected={panel === p} onClick={() => setPanel(p)} className={`h-10 flex-1 rounded-xl text-[14px] ${panel === p ? 'bg-white/90 text-ink' : 'bg-white/5 text-white/80'}`}>
              {p === 'guide' ? `Guide · ${persona.name}` : 'Real tours'}
            </button>
          ))}
        </div>

        {panel === 'guide' ? (
          <GuidePanel
            personaId={t.guide}
            walking={playing}
            speaking={speaking}
            gesture={gesture}
            bubble={bubble}
            place={placeNow}
            msgs={msgs}
            thinking={thinking}
            draft={draft}
            setDraft={setDraft}
            onAsk={ask}
            onMic={mic}
            listening={!!listening}
            quick={quick}
            chatEnd={chatEnd}
            input={input}
            onReplay={(r) => void sayReply(r)}
          />
        ) : (
          <Library mapsKey={mapsKey} />
        )}
      </aside>

      {showHelp && <Help onClose={() => setShowHelp(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Guide panel                                                         */
/* ------------------------------------------------------------------ */

function GuidePanel(p: {
  personaId: keyof typeof GUIDES;
  walking: boolean;
  speaking: boolean;
  gesture: Gesture;
  bubble: Line;
  place: PlaceKey;
  msgs: Msg[];
  thinking: boolean;
  draft: string;
  setDraft: (s: string) => void;
  onAsk: (s: string) => void;
  onMic: () => void;
  listening: boolean;
  quick: string[];
  chatEnd: React.RefObject<HTMLDivElement | null>;
  input: React.RefObject<HTMLInputElement | null>;
  onReplay: (r: Reply) => void;
}) {
  const t = useVideoTour();
  const persona = GUIDES[p.personaId];
  const [settings, setSettings] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const koVoice = useMemo(() => hasKoreanVoice(), []);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* walk-along strip: the guide walks beside you while the video plays */}
      <div className="relative mx-2 overflow-hidden rounded-2xl bg-gradient-to-b from-[#16323d] to-[#0d2029] px-3 pt-2">
        <div className={`pointer-events-none absolute inset-x-0 bottom-3 h-10 opacity-40 ${p.walking ? 'strip-move' : ''}`} style={{ backgroundImage: 'repeating-linear-gradient(90deg, #8fd1bf33 0 40px, transparent 40px 90px)' }} />
        <style>{`.strip-move{animation:stripmove 1.2s linear infinite}@keyframes stripmove{to{background-position:-90px 0}}@media (prefers-reduced-motion:reduce){.strip-move{animation:none}}`}</style>
        <div className="relative flex items-end gap-2">
          <GuideCharacter persona={persona} walking={p.walking} speaking={p.speaking} gesture={p.gesture} size={matchMedia('(min-width: 1024px)').matches ? 104 : 80} />
          <div className="mb-6 min-w-0 flex-1 rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-ink shadow-lg">
            {p.bubble.ko && <p className="font-kr text-[15px] font-medium leading-snug">{p.bubble.ko}</p>}
            {p.bubble.rom && <p className="text-[12px] italic text-[#9a6b12]">{p.bubble.rom}</p>}
            <p className="text-[14px] leading-snug">{p.bubble.en}</p>
          </div>
        </div>
        <div className="relative -mt-3 flex items-center justify-between pb-2 text-[12px] text-white/70">
          <span>
            {persona.name} · {persona.role}
          </span>
          <span className="rounded-full bg-black/30 px-2 py-0.5">📍 {PLACE_NAMES[p.place]}</span>
        </div>
      </div>

      {/* conversation */}
      <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2">
        {p.msgs.length === 0 && <p className="text-center text-[13px] text-white/55">Ask {persona.name} anything, in any language — the answer comes in Korean with romanization, meaning and cultural notes.</p>}
        {p.msgs.map((m, i) =>
          m.from === 'you' ? (
            <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-vermilion px-3 py-2 text-[14px]">{m.text}</div>
          ) : (
            <MeaningCard key={i} r={m.reply} onReplay={() => p.onReplay(m.reply)} />
          ),
        )}
        {p.thinking && <div className="w-fit rounded-2xl bg-white/10 px-3 py-2 text-[14px] text-white/70">{persona.name} is thinking…</div>}
        <div ref={p.chatEnd} />
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pb-2">
        {p.quick.map((q) => (
          <button key={q} onClick={() => p.onAsk(q)} className="h-8 shrink-0 whitespace-nowrap rounded-full bg-white/10 px-3 text-[12px] hover:bg-white/15">
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2 px-3 pb-[max(10px,env(safe-area-inset-bottom))]"
        onSubmit={(e) => {
          e.preventDefault();
          p.onAsk(p.draft);
        }}
      >
        <button type="button" onClick={p.onMic} aria-label={p.listening ? 'Stop listening' : 'Speak to your guide'} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${p.listening ? 'animate-pulse bg-vermilion' : 'bg-white/10'}`}>
          <I d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
        </button>
        <label htmlFor="guide-input" className="sr-only">
          Message your guide
        </label>
        <input
          id="guide-input"
          ref={p.input}
          value={p.draft}
          onChange={(e) => p.setDraft(e.target.value)}
          placeholder={`Ask ${persona.name}… (T)`}
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 text-[16px]"
        />
        <button className="h-11 shrink-0 rounded-xl bg-white/90 px-3 font-medium text-ink">Send</button>
        <button type="button" onClick={() => setSettings((s) => !s)} aria-label="Guide settings" aria-expanded={settings} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10">
          <I d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 15.4H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.6 4V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1.3z" s={18} />
        </button>
      </form>

      {settings && (
        <div className="mx-3 mb-3 space-y-3 rounded-2xl bg-white/5 p-3 text-[14px] ring-1 ring-white/10">
          <div>
            <div className="mb-1 text-white/70">Your guide</div>
            <div className="flex gap-1.5">
              {Object.values(GUIDES).map((g) => (
                <button key={g.id} onClick={() => t.setGuide(g.id)} aria-pressed={t.guide === g.id} className={`flex-1 rounded-xl px-2 py-2 text-[13px] ${t.guide === g.id ? 'bg-white/90 text-ink' : 'bg-white/10'}`}>
                  {g.name}
                  <span className="font-kr block text-[11px] opacity-70">{g.nativeName}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-white/70">Your language (voice input & translations)</span>
            <select value={t.lang} onChange={(e) => t.setLang(e.target.value as typeof t.lang)} className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#0e2430] px-2 text-[16px]">
              {LANGS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="text-white/70">Guide speaks out loud {koVoice ? '' : '(no Korean voice installed on this device)'}</span>
            <input type="checkbox" checked={t.voice} onChange={(e) => t.setVoice(e.target.checked)} className="h-5 w-5 accent-[#f0c05a]" />
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              t.setGeminiKey(keyDraft);
              setKeyDraft('');
            }}
          >
            <span className="text-white/70">AI conversation (Gemini API key, optional): {t.geminiKey ? 'connected ✓' : 'offline guide in use'}</span>
            <div className="mt-1 flex gap-2">
              <input value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="Paste Gemini API key" autoComplete="off" className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-2 text-[16px]" />
              <button className="h-10 rounded-xl bg-white/90 px-3 text-ink">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Library                                                             */
/* ------------------------------------------------------------------ */

function Library({ mapsKey }: { mapsKey: string }) {
  const t = useVideoTour();
  const [link, setLink] = useState('');
  const [place, setPlace] = useState<PlaceKey>('seoul');
  const [q, setQ] = useState('Seoul');
  const [results, setResults] = useState<TourVideo[]>([]);
  const [msg, setMsg] = useState('');
  const groups = useMemo(() => {
    const m = new Map<string, TourVideo[]>();
    for (const v of t.videos) m.set(v.city, [...(m.get(v.city) ?? []), v]);
    return [...m.entries()];
  }, [t.videos]);

  const search = async () => {
    if (!mapsKey) return setMsg('Add your Google key on the home screen (with YouTube Data API v3 enabled) to search YouTube.');
    setMsg('Searching YouTube…');
    try {
      const r = await searchYouTube360(q, mapsKey);
      setResults(r);
      setMsg(r.length ? '' : 'No results.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-6">
      {groups.map(([city, list]) => (
        <section key={city}>
          <h3 className="mb-1.5 text-[13px] font-medium text-white/60">{city}</h3>
          <div className="space-y-1.5">
            {list.map((v) => (
              <div key={v.id} className={`flex items-center gap-2 rounded-xl p-1.5 ${v.id === t.current ? 'bg-white/15 ring-1 ring-gold' : 'bg-white/5'}`}>
                <button onClick={() => t.play(v.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" className="h-12 w-20 shrink-0 rounded-lg bg-black/40 object-cover" loading="lazy" />
                  <span className="min-w-0">
                    <span className="line-clamp-2 block text-[13px] font-medium leading-tight">{v.title}</span>
                    <span className="block truncate text-[11px] text-white/55">{v.channel}</span>
                  </span>
                </button>
                {v.custom && (
                  <button onClick={() => t.removeVideo(v.id)} aria-label={`Remove ${v.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/60 hover:bg-white/10">
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
        <h3 className="text-[14px] font-medium">Add any YouTube 360° video</h3>
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const id = parseYouTubeId(link);
            if (!id) return setMsg('That doesn’t look like a YouTube link.');
            t.addVideo({ id, title: `${PLACE_NAMES[place]} — 360° tour`, channel: 'Added by you', city: PLACE_NAMES[place], places: [place], custom: true });
            setLink('');
            setMsg('Added ✓');
          }}
        >
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a youtube.com or youtu.be link" aria-label="YouTube link" className="h-10 w-full rounded-xl border border-white/15 bg-black/30 px-2 text-[16px]" />
          <div className="flex gap-2">
            <select value={place} onChange={(e) => setPlace(e.target.value as PlaceKey)} aria-label="Place in the video" className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0e2430] px-2 text-[15px]">
              {(Object.keys(PLACE_NAMES) as PlaceKey[]).map((k) => (
                <option key={k} value={k}>
                  {PLACE_NAMES[k]}
                </option>
              ))}
            </select>
            <button className="h-10 rounded-xl bg-white/90 px-3 text-ink">Add</button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
        <h3 className="text-[14px] font-medium">Search YouTube for 360° walking tours</h3>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search place" className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-2 text-[16px]" />
          <button className="h-10 rounded-xl bg-white/90 px-3 text-ink">Search</button>
        </form>
        <div className="mt-2 space-y-1.5">
          {results.map((v) => (
            <button key={v.id} onClick={() => t.addVideo({ ...v, city: q })} className="flex w-full items-center gap-2 rounded-xl bg-white/5 p-1.5 text-left hover:bg-white/10">
              <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" className="h-10 w-16 shrink-0 rounded-md object-cover" loading="lazy" />
              <span className="min-w-0">
                <span className="line-clamp-2 block text-[12px] leading-tight">{v.title}</span>
                <span className="block truncate text-[11px] text-white/50">{v.channel} · tap to add & play</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      {msg && <p role="status" className="text-center text-[13px] text-white/70">{msg}</p>}
      <p className="text-[12px] leading-relaxed text-white/45">Videos play in YouTube’s official player and stay on YouTube; their creators keep all rights. Built-in tours: LEO SCOTIA, Seoul Metropolitan Government (SEOUL 360) and Busan City (Dynamic Busan).</p>
    </div>
  );
}

function Help({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ['Space / K', 'Walk (play) / stop'],
    ['W · S', 'Start walking · stop'],
    ['A/← · D/→', 'Look left / right (hold)'],
    ['Q/↓ · E/↑', 'Look down / up (hold)'],
    ['+ / −', 'Zoom'],
    ['0', 'Reset view'],
    ['J · L', 'Back / forward 10 s'],
    ['R', 'Walking speed'],
    ['G', 'Gyroscope (phones)'],
    ['F', 'Fullscreen'],
    ['T', 'Talk to your guide'],
    ['N', 'Next tour'],
    ['Drag the video', 'Look around (YouTube 360°)'],
    ['Esc', 'Back'],
  ];
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0c1c24] p-5" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-lg font-bold">Tour controls</h2>
        <table className="mt-3 w-full text-[14px]">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-white/10">
                <td className="whitespace-nowrap py-1.5 pr-3 font-semibold text-gold">{k}</td>
                <td className="py-1.5 text-white/85">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[13px] text-white/65">Your guide walks beside the video while it plays, narrates each place, and answers questions by text or voice (mic button).</p>
      </div>
    </div>
  );
}
