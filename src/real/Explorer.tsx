import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FILTERS, FILTER_ORDER, type FilterId } from '../engine/filters';
import { spatialAudio, type SoundCredit } from '../engine/spatialAudio';
import { fetchWeather, koreaTime, liveFilter, type LiveWeather } from '../engine/weather';
import { NARRATION } from '../realtour/guide';
import { Figure } from '../realtour/GuideCharacter';
import { useVideoTour } from '../realtour/store';
import { GUIDES } from '../realtour/guide';
import { usePanos } from '../state/panoramas';
import { flag, useProfile } from '../state/profile';
import { useWorld } from '../state/store';
import { TOURS } from '../tours/registry';
import type { RealDestination } from '../tours/types';
import { AERIAL, photosNear, type RealPhoto } from './commons';
import { Effects } from './Effects';
import { Joysticks } from './Joysticks';
import { LocalDrawer } from './LocalDrawer';
import { MiniMap, toggleMapEvent } from './MiniMap';
import { MirrorCam, hanbokState, mirrorVideo } from './MirrorCam';
import { blockPeer, connect, mutePeer, sendChat, setTalking, sharePosition, useSocial } from './social';
import { SpherePano, enterCardboard, exitCardboard, sphereYawDeg, xrStore } from './SpherePano';
import { StreetPano } from './StreetPano';
import { axes, bus, useReal, type StreetSource } from './store';

const DESTS: RealDestination[] = TOURS.flatMap((t) => t.destinations);
const isTouch = () => matchMedia('(pointer: coarse)').matches;
const typing = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
};

const I = ({ d, s = 20 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

function Btn({ onClick, label, active = false, children, className = '' }: { onClick: () => void; label: string; active?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`glass-dark grid h-11 min-w-11 place-items-center rounded-2xl px-2.5 text-[13px] ${active ? '!bg-white/85 text-ink' : 'text-white/90 hover:bg-white/15'} ${className}`}
    >
      {children}
    </button>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-[#0b1d26] p-6">
      <div className="glass-dark max-w-md rounded-3xl p-6 text-center text-[15px]">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Real photo sources                                                  */
/* ------------------------------------------------------------------ */

function useCommons(dest: RealDestination) {
  const [s, set] = useState<{ status: 'loading' | 'ready' | 'error'; photos: RealPhoto[] }>({ status: 'loading', photos: [] });
  useEffect(() => {
    let live = true;
    set({ status: 'loading', photos: [] });
    photosNear(dest.id, dest.lat, dest.lon)
      .then((photos) => live && set({ status: 'ready', photos }))
      .catch(() => live && set({ status: 'error', photos: [] }));
    return () => {
      live = false;
    };
  }, [dest]);
  return s;
}

function Strip({ items, index, onPick, label }: { items: { id: string; thumb?: string; label: string }[]; index: number; onPick: (i: number) => void; label: string }) {
  return (
    <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-2 overflow-x-auto">
      <span className="shrink-0 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[12px]">{label}</span>
      {items.length > 1 &&
        items.map((it, i) => (
          <button key={it.id} onClick={() => onPick(i)} title={it.label} aria-label={it.label} aria-current={i === index} className={`h-10 w-20 shrink-0 overflow-hidden rounded-lg bg-black/40 ring-2 ${i === index ? 'ring-gold' : 'ring-white/10'}`}>
            {it.thumb && <img src={it.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />}
          </button>
        ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panels                                                              */
/* ------------------------------------------------------------------ */

function SocialPanel({ onClose }: { onClose: () => void }) {
  const s = useSocial();
  const [scope, setScope] = useState<'place' | 'global'>('place');
  const [draft, setDraft] = useState('');
  const geminiKey = useVideoTour((v) => v.geminiKey);
  const lang = useVideoTour((v) => v.lang);
  const [tr, setTr] = useState<Record<string, string>>({});
  const peers = Object.values(s.peers);
  const msgs = s.messages.filter((m) => m.scope === scope);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void end.current?.scrollIntoView({ block: 'end' });
    useSocial.setState({ unread: 0 });
  }, [msgs.length]);
  const translate = async (id: string, text: string, to: 'ko' | 'mine') => {
    if (!geminiKey) return setTr((t) => ({ ...t, [id]: 'Add a Gemini key in the guide settings to translate.' }));
    try {
      const target = to === 'ko' ? 'Korean (Hangul, then romanization in brackets)' : lang === 'hi' ? 'Hindi' : lang === 'es' ? 'Spanish' : lang === 'fr' ? 'French' : lang === 'ja' ? 'Japanese' : 'English';
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `Translate into ${target}. Reply with the translation only:\n\n${text}` }] }] }),
      });
      const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      setTr((t) => ({ ...t, [id]: j.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '…' }));
    } catch {
      setTr((t) => ({ ...t, [id]: 'Translation failed.' }));
    }
  };
  return (
    <div className="pointer-events-auto flex max-h-[70vh] w-[min(94vw,400px)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0c1c24]/95 shadow-2xl backdrop-blur-xl" role="dialog" aria-label="Travelers">
      <div className="flex items-center gap-2 px-4 pt-3">
        <div className="flex-1">
          <div className="text-[16px] font-semibold">Travelers</div>
          <div className="text-[12px] text-white/60">
            {s.status === 'live' ? `${peers.length} here · ${s.globalCount} online` : s.status === 'connecting' ? 'Connecting…' : s.status === 'error' ? 'Couldn’t connect' : s.status === 'private' ? 'Private mode — you’re invisible to others' : 'Offline'}
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">
          ✕
        </button>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2">
        {s.status === 'private' && <p className="text-[13px] text-white/55">Private mode is on (Me → Comfort & privacy). Turn it off to see and talk with other travelers.</p>}
        {s.status !== 'private' && peers.length === 0 && <p className="text-[13px] text-white/55">No one else is exploring here right now. Share your link with friends to walk together!</p>}
        {peers.map((p) => (
          <div key={p.id} className={`w-24 shrink-0 rounded-2xl bg-white/5 p-1.5 text-center ring-1 ${p.talking ? 'ring-emerald-400' : 'ring-white/10'}`}>
            <div className="flex justify-center">{p.look && <Figure look={p.look} gesture={(p.gesture as never) ?? 'none'} size={44} />}</div>
            <div className="truncate text-[12px]">
              {flag(p.country)} {p.name}
            </div>
            {p.talking && <div className="text-[10px] text-emerald-300">speaking…</div>}
            <div className="mt-1 flex justify-center gap-1">
              <button onClick={() => mutePeer(p.id, !s.muted[p.id])} aria-pressed={!!s.muted[p.id]} className="h-7 rounded-md bg-white/10 px-1.5 text-[10px]">
                {s.muted[p.id] ? 'Unmute' : 'Mute'}
              </button>
              <button onClick={() => blockPeer(p.id)} className="h-7 rounded-md bg-red-900/60 px-1.5 text-[10px]">
                Block
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1 px-4" role="tablist">
        {(['place', 'global'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={scope === k} onClick={() => setScope(k)} className={`h-8 flex-1 rounded-lg text-[13px] ${scope === k ? 'bg-white/90 text-ink' : 'bg-white/5'}`}>
            {k === 'place' ? 'This place' : 'Everyone'}
          </button>
        ))}
      </div>
      <div className="no-scrollbar min-h-24 flex-1 space-y-1.5 overflow-y-auto px-4 py-2">
        {msgs.map((m) => (
          <div key={m.id} className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-[14px] ${m.mine ? 'ml-auto bg-vermilion' : 'bg-white/10'}`}>
            {!m.mine && (
              <div className="text-[11px] text-white/60">
                {flag(m.country)} {m.name}
              </div>
            )}
            <div>{m.text}</div>
            {tr[m.id] && <div className="mt-1 border-t border-white/15 pt-1 text-[13px] text-gold">{tr[m.id]}</div>}
            <div className="mt-0.5 flex gap-2 text-[11px] text-white/55">
              <button onClick={() => void translate(m.id, m.text, 'ko')}>→ 한국어</button>
              {!m.mine && <button onClick={() => void translate(m.id, m.text, 'mine')}>→ my language</button>}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form
        className="flex gap-2 px-3 pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          sendChat(scope, draft);
          setDraft('');
        }}
      >
        <button
          type="button"
          onPointerDown={() => void setTalking(true)}
          onPointerUp={() => void setTalking(false)}
          onPointerLeave={() => s.mic === 'talking' && void setTalking(false)}
          aria-label="Hold to talk (or hold X)"
          title="Hold to talk to nearby travelers (X)"
          className={`grid h-11 shrink-0 place-items-center rounded-xl px-3 text-[12px] font-semibold ${s.mic === 'talking' ? 'bg-emerald-500' : s.mic === 'denied' ? 'bg-red-500/40' : 'bg-white/10'}`}
        >
          {s.mic === 'denied' ? 'Mic blocked' : s.mic === 'talking' ? 'Talking…' : 'Hold to talk'}
        </button>
        <label htmlFor="social-input" className="sr-only">
          Message travelers
        </label>
        <input id="social-input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={scope === 'place' ? 'Say hi to travelers here' : 'Message everyone'} className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 text-[16px]" />
        <button className="h-11 rounded-xl bg-white/90 px-3 font-medium text-ink">Send</button>
      </form>
      <p className="px-4 pb-3 text-[11px] text-white/45">Peer-to-peer and public: anyone exploring PriBha World can see your name, avatar, messages and position. Voice volume follows real distance.</p>
    </div>
  );
}

function AudioPanel({ dest, onClose }: { dest: RealDestination; onClose: () => void }) {
  const { freesoundKey, setFreesoundKey } = useWorld();
  const [state, setState] = useState<'off' | 'loading' | 'on' | 'error'>('off');
  const [credits, setCredits] = useState<SoundCredit[]>([]);
  const [err, setErr] = useState('');
  const [vol, setVol] = useState(0.8);
  const [draft, setDraft] = useState('');
  const start = async () => {
    setState('loading');
    setErr('');
    try {
      await spatialAudio.start(dest.id, freesoundKey, setCredits);
      setState('on');
    } catch (e) {
      setErr((e as Error).message || 'Couldn’t load sounds');
      setState('error');
    }
  };
  useEffect(() => () => spatialAudio.stop(), []);
  useEffect(() => {
    if (state === 'on') void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dest.id]);
  return (
    <div className="pointer-events-auto w-[min(94vw,380px)] space-y-3 rounded-3xl border border-white/15 bg-[#0c1c24]/95 p-4 text-[14px] shadow-2xl backdrop-blur-xl" role="dialog" aria-label="Spatial audio">
      <div className="flex items-center justify-between">
        <div className="text-[16px] font-semibold">Binaural street sound</div>
        <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">
          ✕
        </button>
      </div>
      <p className="text-white/70">Real field recordings (Freesound, Creative Commons) placed around you in 3D — they pan as you turn. Use headphones.</p>
      {!freesoundKey ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFreesoundKey(draft);
          }}
          className="space-y-2"
        >
          <p className="text-white/60">Add a free Freesound API key (freesound.org → API → apply for credentials).</p>
          <div className="flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Freesound API key" aria-label="Freesound API key" className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-2 text-[16px]" />
            <button className="h-10 rounded-xl bg-white/90 px-3 text-ink">Save</button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <button onClick={() => (state === 'on' ? (spatialAudio.stop(), setState('off')) : void start())} className="h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">
              {state === 'on' ? 'Stop' : state === 'loading' ? 'Loading…' : 'Play sounds'}
            </button>
            <input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => (setVol(+e.target.value), spatialAudio.setVolume(+e.target.value))} aria-label="Volume" className="flex-1 accent-[#f0c05a]" />
          </div>
          {err && <p className="text-red-300">{err}</p>}
          {credits.length > 0 && (
            <ul className="space-y-1 text-[12px] text-white/60">
              {credits.map((c) => (
                <li key={c.url}>
                  “{c.name}” by {c.username} ·{' '}
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="underline">
                    {c.license.replace(/^https?:\/\/creativecommons.org\/(licenses|publicdomain)\//, 'CC ').replace(/\/$/, '')}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Photo mode                                                          */
/* ------------------------------------------------------------------ */

function shutterSound() {
  try {
    const ctx = new AudioContext();
    const len = ctx.sampleRate * 0.12;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * (i < len * 0.3 || i > len * 0.55 ? 1 : 0.2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
    window.setTimeout(() => void ctx.close(), 400);
  } catch {
    /* no audio */
  }
}

function capturePhoto(dest: RealDestination, filterCss: string, grade: { color: string; blend: string; opacity: number }, withSelfie: boolean): HTMLCanvasElement | null {
  const src = bus.ctl?.capture?.() ?? null;
  const W = 1920;
  const H = 1080;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  if (src) {
    ctx.filter = filterCss === 'none' ? 'none' : filterCss;
    const s = Math.max(W / src.width, H / src.height);
    ctx.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s);
    ctx.filter = 'none';
    if (grade.opacity > 0) {
      ctx.globalAlpha = grade.opacity;
      ctx.globalCompositeOperation = grade.blend as GlobalCompositeOperation;
      ctx.fillStyle = grade.color;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    // Street View can't be captured (cross-origin, and Google's terms) → a postcard of you at the place
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0b1d26');
    g.addColorStop(1, '#16323d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = '700 96px Unbounded, system-ui';
    ctx.fillText(dest.name, 90, 300);
    ctx.font = '500 56px "Noto Sans KR", system-ui';
    ctx.fillStyle = '#f0c05a';
    ctx.fillText(dest.nativeName, 90, 390);
  }
  const v = mirrorVideo.el;
  if (withSelfie && v && v.videoWidth) {
    const sw = src ? 420 : 760;
    const sh = (sw * v.videoHeight) / v.videoWidth;
    const x = src ? W - sw - 50 : W - sw - 120;
    const y = H - sh - (src ? 50 : 140);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, 28);
    ctx.clip();
    ctx.translate(x + sw, y);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0, sw, sh);
    ctx.restore();
    const img = hanbokState.img;
    if (hanbokState.color && img?.complete) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, sw, sh, 28);
      ctx.clip();
      ctx.drawImage(img, x, y + sh - sw * 0.6, sw, sw * 0.6);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, 28);
    ctx.stroke();
  }
  // travel stamp
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.roundRect(40, H - 120, 640, 80, 18);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 34px Unbounded, system-ui';
  ctx.fillText('PriBha World', 64, H - 70);
  ctx.font = '500 22px Outfit, system-ui';
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillText(`${dest.city} · ${date}`, 64, H - 46);
  return c;
}

/* ------------------------------------------------------------------ */
/* Explorer                                                            */
/* ------------------------------------------------------------------ */

const HELP: [string, string][] = [
  ['W / ↑ · S / ↓', 'Step forward / back along the real street'],
  ['A · D', 'Strafe left / right'],
  ['← · →', 'Turn'],
  ['Q · E', 'Look down / up'],
  ['+ / − / scroll', 'Zoom (up to 4×)'],
  ['Drag · pinch', 'Look around · zoom'],
  ['Click ground arrows', 'Walk (Street View)'],
  ['W / S (no Google key)', 'Next / previous tour stop — click the street first to walk inside Street View'],
  ['1 – 6', 'Jump to a destination'],
  ['Space', 'Auto-walk with storytelling captions'],
  ['J', 'Guided 360° video tour'],
  ['H', 'Photo mode (hide all UI) · P / Enter = shutter'],
  ['M', 'Atmosphere filter (real photos)'],
  ['L', 'Expand mini-map'],
  ['T', 'Talk to the AI local'],
  ['C · hold X', 'Travelers chat · push-to-talk'],
  ['G · V · R', 'Gyroscope · VR (Quest / Vision Pro, or phone in a Cardboard-style headset — look down to walk) · AR portal'],
  ['F', 'Fullscreen'],
  ['?', 'This help'],
  ['Esc', 'Close panel / leave'],
];

export function Explorer() {
  const r = useReal();
  const dest = DESTS[r.destIndex] ?? DESTS[0];
  const profile = useProfile();
  const social = useSocial();
  const [spot, setSpot] = useState(0);
  const [svError, setSvError] = useState('');
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<{ ko: string; rom: string; en: string } | null>(null);
  const [weather, setWeather] = useState<LiveWeather | null>(null);
  const [clock, setClock] = useState(koreaTime().text);
  const [idle, setIdle] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [selfieInPhoto, setSelfieInPhoto] = useState(true);
  const [flash, setFlash] = useState(false);
  const [touch] = useState(isTouch);
  const [jumpTo, setJumpTo] = useState<{ lat: number; lon: number } | null>(null);
  const keys = useRef(new Set<string>());
  const commons = useCommons(dest);

  const flashNote = (m: string) => {
    setNote(m);
    window.setTimeout(() => setNote(''), 3400);
  };

  /* ---------- live: weather, clock, social ---------- */
  useEffect(() => {
    let live = true;
    fetchWeather(dest.lat, dest.lon)
      .then((w) => live && setWeather(w))
      .catch(() => live && setWeather(null));
    return () => {
      live = false;
    };
  }, [dest]);
  useEffect(() => {
    const id = window.setInterval(() => setClock(koreaTime().text), 20000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    void connect(dest.id);
    setSpot(0);
    setSvError('');
    setJumpTo(null);
  }, [dest.id]);
  useEffect(() => {
    if (r.geo) sharePosition(r.geo);
  }, [r.geo]);

  /* ---------- auto-fading HUD ---------- */
  useEffect(() => {
    let t = 0;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), 4500);
    };
    wake();
    ['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      window.clearTimeout(t);
      ['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((e) => window.removeEventListener(e, wake));
    };
  }, []);

  /* ---------- sources ---------- */
  const photos = useMemo(() => {
    if (r.mode !== 'aerial') return commons.photos;
    const a = commons.photos.filter((p) => AERIAL.test(p.title));
    return a.length ? a : commons.photos;
  }, [commons.photos, r.mode]);
  const { items: mineAll, urls } = usePanos();
  const mine = useMemo(() => {
    const here = mineAll.filter((p) => p.destId === dest.id);
    return here.length ? here : mineAll;
  }, [mineAll, dest.id]);

  const source: StreetSource = r.mode === 'aerial' ? 'photos' : r.source;
  const list = source === 'photos' ? photos : [];
  const stepPhoto = useCallback(
    (n: number) => (dir: 1 | -1) => {
      if (!n) return false;
      useReal.getState().setPhoto((useReal.getState().photoIndex + dir + n) % n);
      return true;
    },
    [],
  );

  const filterId: Exclude<FilterId, 'live'> = r.filter === 'live' ? liveFilter(weather) : r.filter;
  const preset = FILTERS[filterId];
  const canFilter = source !== 'street';

  /* ---------- autoplay walk with storytelling ---------- */
  const lines = useMemo(() => dest.places.flatMap((p) => NARRATION[p]), [dest]);
  useEffect(() => {
    if (!r.autoplay) return;
    const id = window.setInterval(() => {
      const ctl = bus.ctl;
      if (!ctl) return;
      if (!ctl.step(1)) ctl.rotate(50, 0);
      useReal.getState().advance();
    }, source === 'street' ? (r.svEmbed ? 14000 : 2800) : 9000);
    return () => window.clearInterval(id);
  }, [r.autoplay, source, r.svEmbed]);

  /* ---------- keyless Street View embed: W/S, joystick and autoplay hop between tour stops ---------- */
  useEffect(() => {
    if (!r.svEmbed || source !== 'street') return;
    const n = dest.streetSpots.length;
    const hop = (dir: number) => {
      setJumpTo(null);
      setSpot((i) => (i + (dir > 0 ? 1 : -1) + n) % n);
      return true;
    };
    bus.ctl = { rotate: () => {}, zoom: () => {}, step: hop, strafe: hop };
    return () => {
      bus.ctl = null;
    };
  }, [r.svEmbed, source, dest]);
  const caption = r.autoplay && r.captions && lines.length ? lines[Math.floor(r.step / 3) % lines.length] : null;

  /* ---------- spatial audio follows your heading ---------- */
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const h = useReal.getState().geo?.heading;
      spatialAudio.setHeading(h ?? sphereYawDeg());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------- actions ---------- */
  const fullscreen = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => flashNote('Fullscreen isn’t allowed here'));
    } catch {
      flashNote('Fullscreen isn’t allowed here');
    }
  };
  const gyro = async () => {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (!r.gyro && D.requestPermission) {
      try {
        if ((await D.requestPermission()) !== 'granted') return flashNote('Motion access was declined');
      } catch {
        return flashNote('Motion sensors aren’t available here');
      }
    }
    r.toggle('gyro');
    flashNote(!r.gyro ? 'Gyroscope on — move your phone to look around' : 'Gyroscope off');
  };
  const xr = async (mode: 'vr' | 'ar') => {
    if (source === 'street') {
      // Google's Street View can't be split into two eyes, so VR uses the real 360° photos or videos.
      if (mode === 'vr' && (commons.photos.length || mine.length)) {
        r.setSource(commons.photos.length ? 'photos' : 'mine');
        flashNote('Headset mode uses real 360° photos — tap VR again to put your phone in the headset');
      } else if (mode === 'vr') {
        flashNote('No 360° photos here — opening the 360° video tour (use the YouTube app’s headset button for VR)');
        openGuided();
      } else {
        flashNote('AR works with real 360° photos — switching to Real photos');
        r.setSource('photos');
      }
      return;
    }
    try {
      const supported = mode === 'vr' ? await navigator.xr?.isSessionSupported('immersive-vr') : await navigator.xr?.isSessionSupported('immersive-ar');
      if (!supported) throw new Error('none');
      const s = mode === 'vr' ? await xrStore.enterVR() : await xrStore.enterAR();
      if (!s) throw new Error();
    } catch {
      if (mode === 'vr') {
        // no WebXR headset → phone-in-a-viewer stereo mode (Cardboard and similar headsets)
        const err = await enterCardboard();
        if (err) flashNote(err);
      } else flashNote('AR portal needs an ARCore phone in Chrome (Android).');
    }
  };
  const cycleFilter = () => {
    if (!canFilter) return flashNote('Filters apply to real 360° photos — Google Street View is shown unaltered');
    r.setFilter(FILTER_ORDER[(FILTER_ORDER.indexOf(r.filter) + 1) % FILTER_ORDER.length]);
  };
  const takePhoto = () => {
    const c = capturePhoto(dest, canFilter ? preset.css : 'none', canFilter ? preset.grade : { color: '#000', blend: 'soft-light', opacity: 0 }, selfieInPhoto);
    if (!c) return;
    shutterSound();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
    setShot(c.toDataURL('image/jpeg', 0.92));
    if (source === 'street') flashNote('Street View can’t be captured, so this is a postcard with your selfie. Real photos capture the full view.');
  };
  const savePhoto = async () => {
    if (!shot) return;
    try {
      const blob = await (await fetch(shot)).blob();
      const file = new File([blob], `PriBha World ${dest.city}.jpg`, { type: 'image/jpeg' });
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (nav.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file], title: 'PriBha World' }));
      const a = document.createElement('a');
      a.href = shot;
      a.download = file.name;
      a.click();
    } catch {
      flashNote('Saving isn’t allowed in this view — open the live site');
    }
  };
  const openGuided = () => {
    const v = useVideoTour.getState();
    v.open(dest.videos[0]);
    if (!dest.videos.length) flashNote(`No built-in 360° video for ${dest.name} yet — search YouTube in “Real tours”`);
  };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (typing() || usePanos.getState().viewer || usePanos.getState().studioOpen || useProfile.getState().creatorOpen) return;
      const k = e.code;
      keys.current.add(k);
      const ctl = bus.ctl;
      if (e.repeat && !['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD'].includes(k)) return;
      if (r.hideUi && !r.cardboard && (k === 'KeyP' || k === 'Enter')) return takePhoto();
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
        case 'KeyA':
          ctl?.strafe?.(-1);
          break;
        case 'KeyD':
          ctl?.strafe?.(1);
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
          r.toggle('autoplay');
          break;
        case 'KeyH':
          r.toggle('hideUi');
          break;
        case 'KeyM':
          cycleFilter();
          break;
        case 'KeyL':
          toggleMapEvent();
          break;
        case 'KeyT':
          r.setPanel('local');
          break;
        case 'KeyC':
          r.setPanel('social');
          break;
        case 'KeyX':
          void setTalking(true);
          break;
        case 'KeyJ':
          openGuided();
          break;
        case 'KeyG':
          void gyro();
          break;
        case 'KeyV':
          void xr('vr');
          break;
        case 'KeyR':
          void xr('ar');
          break;
        case 'KeyF':
          fullscreen();
          break;
        case 'Slash':
          r.toggle('help');
          break;
        case 'Escape':
          if (shot) setShot(null);
          else if (r.cardboard) exitCardboard();
          else if (r.hideUi) r.toggle('hideUi');
          else if (r.help) r.toggle('help');
          else if (r.panel) r.setPanel(r.panel);
          else r.close();
          break;
        default:
          if (k.startsWith('Digit')) {
            const n = Number(k.slice(5)) - 1;
            if (n >= 0 && n < DESTS.length) r.setDest(n);
          }
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
      if (e.code === 'KeyX') void setTalking(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  });

  // held keys + joysticks: turning, looking, walking
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let cool = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = keys.current;
      const ctl = bus.ctl;
      if (ctl) {
        const turn = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0) + axes.moveX * 0.8 + axes.lookX;
        const tilt = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0) - axes.lookY;
        if (turn || tilt) ctl.rotate(turn * 80 * dt, tilt * 55 * dt);
        cool -= dt;
        if (cool <= 0 && Math.abs(axes.moveY) > 0.6) {
          ctl.step(axes.moveY < 0 ? 1 : -1);
          cool = 0.8;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------- view ---------- */
  const sv = jumpTo ? { lat: jumpTo.lat, lon: jumpTo.lon, heading: r.geo?.heading ?? 0, pitch: 0 } : (dest.streetSpots[spot] ?? dest.streetSpots[0]);
  const photo = list[Math.min(r.photoIndex, Math.max(0, list.length - 1))];
  const minePhoto = mine[Math.min(r.photoIndex, Math.max(0, mine.length - 1))];
  const peers = Object.values(social.peers).filter((p) => p.lat !== undefined) as { id: string; name: string; country: string; lat: number; lon: number }[];
  const hud = r.hideUi ? 'hidden' : idle && !r.svEmbed && !r.panel && !r.help ? 'opacity-0 pointer-events-none' : 'opacity-100';
  const local = GUIDES[dest.local];
  const onJump = (lat: number, lon: number) => {
    if (source === 'street') {
      setJumpTo({ lat, lon });
      bus.ctl?.goTo?.(lat, lon);
    } else if (list.length) {
      let best = 0;
      let bestD = Infinity;
      list.forEach((p, i) => {
        const d = Math.hypot(p.lat - lat, p.lon - lon);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      r.setPhoto(best);
    }
  };

  return (
    <div className="fixed inset-0 z-10 bg-black" role="application" aria-label={`Real 360° explorer — ${dest.name}`}>
      {/* ===== real imagery ===== */}
      {source === 'street' ? (
        svError ? (
          <Center>
            <div className="font-display text-lg font-bold">Street View unavailable</div>
            <p className="mt-2 text-white/75">{svError}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button onClick={() => (setSvError(''), r.setSource('photos'))} className="h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Real 360° photos</button>
              <button onClick={openGuided} className="h-11 rounded-xl bg-white/15 px-4">360° video tour</button>
            </div>
          </Center>
        ) : (
          <StreetPano lat={sv.lat} lon={sv.lon} heading={sv.heading} pitch={sv.pitch} onFail={setSvError} />
        )
      ) : source === 'photos' ? (
        commons.status === 'loading' ? (
          <Center>Finding real 360° photos near {dest.name}…</Center>
        ) : !photo ? (
          <Center>
            <div className="font-display text-lg font-bold">{commons.status === 'error' ? 'Couldn’t reach Wikimedia Commons' : 'No 360° photos found here yet'}</div>
            <p className="mt-2 text-white/75">{commons.status === 'error' ? 'This preview blocks outside sites — use the live site.' : 'Try Street View or the 360° video tour.'}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button onClick={() => r.setSource('street')} className="h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Street View</button>
              <button onClick={openGuided} className="h-11 rounded-xl bg-white/15 px-4">360° video tour</button>
            </div>
          </Center>
        ) : (
          <SpherePano
            url={photo.url}
            onStep={stepPhoto(list.length)}
            filterCss={preset.css}
            geo={{ lat: photo.lat, lon: photo.lon }}
            credit={
              <div className="pointer-events-auto absolute bottom-1 left-1/2 max-w-[80vw] -translate-x-1/2 truncate rounded bg-black/55 px-2 py-0.5 text-[11px] text-white/80">
                Photo: {photo.artist} ·{' '}
                <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {photo.license}
                </a>{' '}
                ·{' '}
                <a href={photo.pageUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  Wikimedia Commons
                </a>
                {preset.id !== 'off' && ' · filtered'}
              </div>
            }
          />
        )
      ) : !minePhoto ? (
        <Center>
          <div className="font-display text-lg font-bold">No 360° photos of your own yet</div>
          <p className="mt-2 text-white/75">Shoot a photo sphere on your phone or a 360 camera — PriBha enhances it to 4K.</p>
          <button onClick={() => usePanos.getState().openStudio('photos')} className="mt-4 h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">Add 360° photo or video</button>
        </Center>
      ) : (
        <SpherePano url={urls[minePhoto.id]?.image} onStep={stepPhoto(mine.length)} filterCss={preset.css} />
      )}

      {canFilter && preset.grade.opacity > 0 && <div className="pointer-events-none absolute inset-0" style={{ background: preset.grade.color, mixBlendMode: preset.grade.blend, opacity: preset.grade.opacity }} />}
      {canFilter && preset.effect && !profile.reduceMotion && <Effects kind={preset.effect} />}
      {flash && <div className="pointer-events-none absolute inset-0 bg-white" />}

      {/* ===== HUD ===== */}
      <div className={`pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pt-[max(12px,env(safe-area-inset-top))] ${r.svEmbed && source === 'street' ? 'pb-[max(34px,env(safe-area-inset-bottom))] sm:pb-[34px]' : 'pb-[max(12px,env(safe-area-inset-bottom))]'} transition-opacity duration-500 sm:p-4 ${hud}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex max-w-[min(64vw,400px)] flex-col gap-2">
            <div className="glass-dark rounded-2xl px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/70">
                <span className="font-display font-bold text-white">
                  PriBha <span className="text-gold">World</span>
                </span>
                <span className="rounded bg-emerald-500/80 px-1.5 py-px font-bold text-white">REAL</span>
                <span className="tabular-nums">
                  {dest.city} {clock} KST{weather ? ` · ${weather.tempC}°C ${weather.label}` : ''}
                </span>
              </div>
              <div className="font-display mt-0.5 text-[15px] font-bold leading-tight">{dest.name}</div>
              <div className="font-kr text-[13px] text-white/75">{dest.nativeName}</div>
            </div>
            <div className="glass-dark flex overflow-x-auto rounded-2xl p-1 no-scrollbar" role="tablist" aria-label="Exploration mode">
              {(
                [
                  ['street', 'Street walk'],
                  ['guided', 'Guided tour'],
                  ['aerial', 'Aerial 360°'],
                  ['live', 'Live · Relax'],
                ] as const
              ).map(([m, l]) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={m === 'guided' ? false : r.mode === m}
                  onClick={() => (m === 'guided' ? openGuided() : r.setMode(m))}
                  className={`h-9 flex-1 whitespace-nowrap rounded-xl px-2.5 text-[13px] ${m !== 'guided' && r.mode === m ? 'bg-white/90 text-ink' : 'text-white/85'}`}
                >
                  {l}
                </button>
              ))}
            </div>
            {r.mode === 'street' && (
              <div className="glass-dark flex rounded-2xl p-1" role="tablist" aria-label="Imagery">
                {(
                  [
                    ['street', 'Street View'],
                    ['photos', 'Real photos'],
                    ['mine', 'My 360'],
                  ] as const
                ).map(([s, l]) => (
                  <button key={s} role="tab" aria-selected={r.source === s} onClick={() => (setSvError(''), r.setSource(s))} className={`h-8 flex-1 whitespace-nowrap rounded-xl px-2 text-[12px] ${r.source === s ? 'bg-white/90 text-ink' : 'text-white/80'}`}>
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="pointer-events-auto flex max-w-[50vw] flex-wrap justify-end gap-1.5">
            <Btn onClick={() => r.toggle('autoplay')} label={r.autoplay ? 'Stop auto-walk (Space)' : 'Auto-walk with stories (Space)'} active={r.autoplay}>
              <I d={r.autoplay ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'} s={18} />
            </Btn>
            <Btn onClick={() => r.setPanel('local')} label={`Talk to ${local.name} — AI local (T)`} active={r.panel === 'local'}>
              <span className="text-[12px] font-semibold">{local.name.split(' ')[0]}</span>
            </Btn>
            <Btn onClick={() => r.setPanel('social')} label="Travelers: chat & voice (C)" active={r.panel === 'social'}>
              <span className="flex items-center gap-1">
                <I d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M12 20c0-3 3-5 6-5s4 2 4 5" s={18} />
                <span className="tabular-nums">{Object.keys(social.peers).length}</span>
                {social.unread > 0 && r.panel !== 'social' && <span className="h-2 w-2 rounded-full bg-vermilion" />}
              </span>
            </Btn>
            <Btn onClick={() => r.setPanel('audio')} label="Binaural street sound" active={r.panel === 'audio'}>
              <I d="M3 14v-2a9 9 0 0 1 18 0v2M3 14h3v6H3zM18 14h3v6h-3z" s={18} />
            </Btn>
            <Btn onClick={cycleFilter} label={canFilter ? `Atmosphere: ${r.filter === 'live' ? `Live (${preset.label})` : preset.label} (M)` : 'Atmosphere filters work on real photos (M)'}>
              <span className="h-5 w-5 rounded-full" style={{ background: `linear-gradient(135deg, ${preset.swatch.join(',')})`, opacity: canFilter ? 1 : 0.4 }} />
            </Btn>
            <Btn onClick={() => r.toggle('mirror')} label="Selfie mirror cam & gestures" active={r.mirror}>
              <I d="M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" s={18} />
            </Btn>
            <Btn onClick={() => r.toggle('hideUi')} label="Photo mode — hide UI (H)">
              <I d="M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" s={18} />
            </Btn>
            <Btn onClick={() => void gyro()} label="Gyroscope (G)" active={r.gyro}>
              <I d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" s={18} />
            </Btn>
            <Btn onClick={() => void xr('vr')} label="VR — headset or phone-in-viewer (V)">
              <span className="text-[11px] font-bold">VR</span>
            </Btn>
            <Btn onClick={() => void xr('ar')} label="AR portal (R)">
              <span className="text-[11px] font-bold">AR</span>
            </Btn>
            <Btn onClick={fullscreen} label="Fullscreen (F)">
              <I d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" s={18} />
            </Btn>
            <Btn onClick={() => r.toggle('help')} label="Controls (?)" active={r.help}>
              <I d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 18h.01" s={18} />
            </Btn>
            <Btn onClick={r.close} label="Leave (Esc)">
              <I d="M6 6l12 12M18 6L6 18" s={18} />
            </Btn>
          </div>
        </div>

        {r.panel && (
          <div className="pointer-events-none absolute right-3 top-[132px] z-10 sm:right-4">
            {r.panel === 'local' && <LocalDrawer dest={dest} onClose={() => r.setPanel('local')} />}
            {r.panel === 'social' && <SocialPanel onClose={() => r.setPanel('social')} />}
            {r.panel === 'audio' && <AudioPanel dest={dest} onClose={() => r.setPanel('audio')} />}
          </div>
        )}

        <div className="flex flex-col gap-2">
          {note && <div role="status" className="glass-dark mx-auto rounded-xl px-4 py-2 text-center text-[14px]">{note}</div>}
          {toast && (
            <div className="mx-auto rounded-2xl bg-black/60 px-4 py-2 text-center">
              <div className="font-kr text-[20px] font-medium">{toast.ko}</div>
              <div className="text-[12px] text-gold">
                {toast.rom} · {toast.en}
              </div>
            </div>
          )}
          {caption && (
            <p className="mx-auto max-w-2xl rounded-2xl bg-black/60 px-4 py-2.5 text-center text-[15px] leading-snug sm:text-[17px]">
              {caption.ko && <span className="font-kr mr-1 text-gold">{caption.ko}</span>}
              {caption.en}
            </p>
          )}
          <div className="flex items-end justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
              {r.mirror && <MirrorCam onToast={(ko, rom, en) => (setToast({ ko, rom, en }), window.setTimeout(() => setToast(null), 2400))} />}
            {source === 'photos' && list.length > 0 && (
              <Strip
                items={list.map((p) => ({ id: p.id, thumb: p.thumb, label: p.title }))}
                index={r.photoIndex}
                onPick={r.setPhoto}
                label={`${r.photoIndex + 1}/${list.length} · ${photo && photo.distance < 1000 ? `${Math.round(photo.distance)} m` : `${((photo?.distance ?? 0) / 1000).toFixed(1)} km`} from ${dest.name.split(':')[0].split(' & ')[0]}`}
              />
            )}
            </div>
            <MiniMap dest={dest} all={DESTS} geo={r.geo} nodes={source === 'photos' ? list.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon })) : []} peers={peers.map((p) => ({ ...p, flag: flag(p.country) }))} onJump={onJump} />
          </div>
          {touch && <Joysticks />}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            {source === 'street' && dest.streetSpots.length > 1 && (
              <div className="glass-dark no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1">
                {dest.streetSpots.map((s, i) => (
                  <button key={s.label} onClick={() => (setJumpTo(null), setSpot(i))} aria-current={i === spot && !jumpTo} className={`h-8 shrink-0 whitespace-nowrap rounded-xl px-3 text-[12px] ${i === spot && !jumpTo ? 'bg-white/90 text-ink' : 'text-white/85'}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            <nav aria-label="Destinations" className="glass-dark no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5">
              {DESTS.map((d, i) => (
                <button key={d.id} onClick={() => r.setDest(i)} aria-current={i === r.destIndex} className={`flex h-10 shrink-0 items-center gap-2 rounded-xl px-2.5 text-[13px] ${i === r.destIndex ? 'bg-vermilion text-white' : 'text-white/85 hover:bg-white/10'}`}>
                  <span className="grid h-5 w-5 place-items-center rounded bg-white/15 text-[11px] tabular-nums">{i + 1}</span>
                  <span className="whitespace-nowrap">{d.name.split(':')[0].split(' & ')[0]}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      {/* ===== photo mode ===== */}
      {r.hideUi && !r.cardboard && !shot && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 pb-[max(20px,env(safe-area-inset-bottom))]">
          {canFilter && (
            <div className="pointer-events-auto flex flex-wrap justify-center gap-1.5">
              {FILTER_ORDER.map((f) => (
                <button key={f} onClick={() => r.setFilter(f)} aria-pressed={r.filter === f} className={`h-8 rounded-full px-3 text-[12px] ${r.filter === f ? 'bg-white text-ink' : 'bg-black/50'}`}>
                  {f === 'live' ? 'Live' : FILTERS[f].label}
                </button>
              ))}
            </div>
          )}
          <div className="pointer-events-auto flex items-center gap-4">
            <button onClick={() => r.toggle('hideUi')} className="h-11 rounded-full bg-black/50 px-4 text-[13px]">
              Exit (H)
            </button>
            <button onClick={takePhoto} aria-label="Take photo (P)" className="grid h-[72px] w-[72px] place-items-center rounded-full border-4 border-white bg-white/25 active:scale-95">
              <span className="h-14 w-14 rounded-full bg-white" />
            </button>
            <label className="flex h-11 items-center gap-2 rounded-full bg-black/50 px-4 text-[13px]">
              <input type="checkbox" checked={selfieInPhoto} onChange={(e) => setSelfieInPhoto(e.target.checked)} className="h-4 w-4 accent-[#f0c05a]" />
              Selfie {mirrorVideo.el ? '' : '(turn on mirror cam)'}
            </label>
          </div>
        </div>
      )}
      {shot && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/80 p-4">
          <div className="w-full max-w-3xl">
            <img src={shot} alt={`Travel photo at ${dest.name}`} className="w-full rounded-2xl shadow-2xl" />
            <div className="mt-3 flex justify-center gap-2">
              <button onClick={() => void savePhoto()} className="h-11 rounded-xl bg-white/90 px-5 font-medium text-ink">
                Save / share
              </button>
              <button onClick={() => setShot(null)} className="h-11 rounded-xl bg-white/15 px-5">
                Back
              </button>
            </div>
          </div>
        </div>
      )}

      {r.help && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/55 p-4" onClick={() => r.toggle('help')}>
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-[#0c1c24] p-5" onClick={(e) => e.stopPropagation()}>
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
            <p className="mt-3 text-[13px] text-white/65">
              On phones: left stick walks & turns, right stick looks — or turn on the gyroscope. {profile.name}, you appear to other travelers as {flag(profile.country)} {profile.name}.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
