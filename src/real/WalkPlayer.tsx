import { useCallback, useEffect, useRef, useState } from 'react';
import { loadYT, type YTPlayer } from '../realtour/yt';

/**
 * Walk the real footage: a real 360° (or 4K) walking film you steer yourself.
 * Hold W / ↑ to walk forward (Shift to run), S / ↓ to walk back, A / D / ← / → to turn,
 * Q / E to look down / up, + / − to zoom, Space to keep walking with the crowd or stop.
 * Everything you see moving — people, cars, bikes, the river — is real.
 * The player is YouTube's official embed; all controls sit outside it.
 */
type Pace = 'slow' | 'normal' | 'fast' | 'glide';
const PACES: [Pace, string, number][] = [
  ['slow', 'Slow stroll', 0.5],
  ['normal', 'Normal walk', 1],
  ['fast', 'Fast explorer', 1.5],
  ['glide', 'Auto-glide tour', 1],
];
const rateOf = (p: Pace) => PACES.find((x) => x[0] === p)?.[2] ?? 1;

export function WalkPlayer({ videoId, is360, onNext }: { videoId: string; is360: boolean; onNext?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const view = useRef({ yaw: 0, pitch: 0, fov: 100 });
  const keys = useRef(new Set<string>());
  const [status, setStatus] = useState<'loading' | 'ready' | 'blocked' | 'embed-off'>('loading');
  const [auto, setAuto] = useState(true);
  const [moving, setMoving] = useState<'stop' | 'walk' | 'run' | 'back'>('walk');
  const [progress, setProgress] = useState(0);
  const [yaw, setYaw] = useState(0);
  const [muted, setMuted] = useState(true);
  const [focusHint, setFocusHint] = useState(false);
  const [pace, setPace] = useState<Pace>('normal');
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const paceRef = useRef(pace);
  paceRef.current = pace;
  const nextRef = useRef(onNext);
  nextRef.current = onNext;

  /* ---------- player ---------- */
  useEffect(() => {
    let live = true;
    setStatus('loading');
    loadYT()
      .then((YT) => {
        if (!live || !host.current) return;
        const el = document.createElement('div');
        host.current.innerHTML = '';
        host.current.appendChild(el);
        player.current = new YT.Player(el, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, autoplay: 1, mute: 1, controls: 1, origin: location.origin },
          events: {
            onReady: () => {
              if (!live) return;
              setStatus('ready');
              player.current?.playVideo();
              const sp = player.current?.getSphericalProperties() ?? {};
              view.current = { yaw: sp.yaw ?? 0, pitch: sp.pitch ?? 0, fov: sp.fov ?? 100 };
            },
            onStateChange: (e: { data: number }) => {
              // end of this street: auto-glide moves on to the next one, otherwise walk it again
              if (e.data !== 0) return;
              if (paceRef.current === 'glide' && nextRef.current) nextRef.current();
              else {
                player.current?.seekTo(0, true);
                player.current?.playVideo();
              }
            },
            onError: (e: { data: number }) => setStatus(e.data === 101 || e.data === 150 || e.data === 100 ? 'embed-off' : 'ready'),
          },
        });
      })
      .catch(() => live && setStatus('blocked'));
    return () => {
      live = false;
      try {
        player.current?.destroy();
      } catch {
        /* ignore */
      }
      player.current = null;
    };
  }, [videoId]);

  /* ---------- movement loop ---------- */
  const look = useCallback(
    (dYaw: number, dPitch: number, dFov = 0) => {
      if (!is360 || !player.current) return;
      const sp = player.current.getSphericalProperties?.() ?? {};
      const v = { yaw: sp.yaw ?? view.current.yaw, pitch: sp.pitch ?? view.current.pitch, fov: sp.fov ?? view.current.fov };
      v.yaw = (((v.yaw + dYaw) % 360) + 360) % 360;
      v.pitch = Math.max(-85, Math.min(85, v.pitch + dPitch));
      v.fov = Math.max(30, Math.min(120, v.fov + dFov)); // ≈4× telescope at the narrow end
      view.current = v;
      player.current.setSphericalProperties(v);
      setYaw(Math.round(v.yaw));
    },
    [is360],
  );

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let backAcc = 0;
    let state: typeof moving = 'walk';
    let curRate = 1;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const p = player.current;
      const k = keys.current;
      if (p && status === 'ready') {
        const fwd = k.has('w') || k.has('arrowup');
        const back = k.has('s') || k.has('arrowdown');
        const run = k.has('shift');
        let next: typeof moving = autoRef.current || paceRef.current === 'glide' ? 'walk' : 'stop';
        if (fwd) next = run ? 'run' : 'walk';
        if (back) next = 'back';
        const wantRate = next === 'run' ? 2 : rateOf(paceRef.current);
        if (next !== state || (next === 'walk' && wantRate !== curRate)) {
          state = next;
          curRate = wantRate;
          setMoving(next);
          try {
            if (next === 'back' || next === 'stop') p.pauseVideo();
            else {
              p.setPlaybackRate(wantRate);
              p.playVideo();
            }
          } catch {
            /* player not ready */
          }
        }
        if (state === 'back') {
          backAcc += dt;
          if (backAcc > 0.25) {
            backAcc = 0;
            p.seekTo(Math.max(0, p.getCurrentTime() - 0.5), true);
          }
        }
        const turn = (k.has('a') || k.has('arrowleft') ? -1 : 0) + (k.has('d') || k.has('arrowright') ? 1 : 0);
        const tilt = (k.has('e') ? 1 : 0) - (k.has('q') ? 1 : 0);
        const zoom = (k.has('-') ? 1 : 0) - (k.has('=') || k.has('+') ? 1 : 0);
        if (turn || tilt || zoom) look(turn * 70 * dt, tilt * 50 * dt, zoom * 40 * dt);
        const dur = p.getDuration?.() || 0;
        if (dur) setProgress(p.getCurrentTime() / dur);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [status, look]);

  /* ---------- keyboard (page must have focus; clicking the video moves focus into YouTube) ---------- */
  useEffect(() => {
    const isField = (t: EventTarget | null) => ['INPUT', 'TEXTAREA'].includes((t as HTMLElement)?.tagName);
    const down = (e: KeyboardEvent) => {
      if (isField(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        setAuto((a) => !a);
        return;
      }
      if (['w', 's', 'a', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', '=', '+', '-'].includes(k)) {
        if (k.startsWith('arrow')) e.preventDefault();
        keys.current.add(k);
        // a single tap still turns / looks a little
        if (!e.repeat) {
          if (k === 'a' || k === 'arrowleft') look(-12, 0);
          if (k === 'd' || k === 'arrowright') look(12, 0);
          if (k === 'q') look(0, -8);
          if (k === 'e') look(0, 8);
        }
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => {
      keys.current.clear();
      window.setTimeout(() => setFocusHint(document.activeElement?.tagName === 'IFRAME'), 0);
    };
    const focus = () => setFocusHint(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
    };
  }, [look]);

  /* ---------- touch / mouse buttons ---------- */
  const hold = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      keys.current.add(k);
      if (k === 'a') look(-12, 0);
      if (k === 'd') look(12, 0);
    },
    onPointerUp: () => keys.current.delete(k),
    onPointerCancel: () => keys.current.delete(k),
    onPointerLeave: () => keys.current.delete(k),
  });

  const seekTo = (f: number) => {
    const p = player.current;
    const dur = p?.getDuration?.() || 0;
    if (p && dur) p.seekTo(f * dur, true);
  };

  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const label = { stop: 'Standing still', walk: pace === 'slow' ? 'Strolling' : pace === 'fast' ? 'Exploring fast' : pace === 'glide' ? 'Auto-gliding' : 'Walking', run: 'Running ×2', back: 'Walking back' }[moving];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative min-h-0 flex-1 bg-black">
        <div ref={host} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
        {status !== 'ready' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center text-[14px] text-white/70">
            {status === 'loading' ? 'Loading the real walk…' : status === 'embed-off' ? 'The creator turned off embedding for this video — pick another walk below.' : 'YouTube is blocked on this network.'}
          </div>
        )}
      </div>

      {/* walking controls — outside the player */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/10 bg-[#0a1218] px-3 py-2">
        <div className="grid grid-cols-3 gap-1" aria-label="Walk controls">
          <span />
          <button {...hold('w')} aria-label="Walk forward (hold W)" className="grid h-10 w-10 touch-none place-items-center rounded-lg bg-white/90 text-[18px] text-ink select-none">
            ↑
          </button>
          <span />
          <button {...hold('a')} aria-label="Turn left (A)" disabled={!is360} className="grid h-10 w-10 touch-none place-items-center rounded-lg bg-white/15 text-[18px] select-none disabled:opacity-30">
            ↺
          </button>
          <button {...hold('s')} aria-label="Walk back (hold S)" className="grid h-10 w-10 touch-none place-items-center rounded-lg bg-white/15 text-[18px] select-none">
            ↓
          </button>
          <button {...hold('d')} aria-label="Turn right (D)" disabled={!is360} className="grid h-10 w-10 touch-none place-items-center rounded-lg bg-white/15 text-[18px] select-none disabled:opacity-30">
            ↻
          </button>
        </div>
        <div className="flex flex-col gap-1">
          <button {...hold('shift')} className="h-9 touch-none rounded-lg bg-white/10 px-3 text-[13px] select-none">
            Hold to run ×2
          </button>
          <button onClick={() => setAuto((a) => !a)} aria-pressed={auto || pace === 'glide'} className={`h-9 rounded-lg px-3 text-[13px] ${auto ? 'bg-emerald-500/80 text-ink' : 'bg-white/10'}`}>
            {auto ? 'Walking with the crowd' : 'Stopped'} (Space)
          </button>
        </div>
        <div role="radiogroup" aria-label="Walking pace" className="flex flex-wrap gap-1">
          {PACES.map(([v, l]) => (
            <button key={v} role="radio" aria-checked={pace === v} onClick={() => setPace(v)} className={`h-9 rounded-lg px-2.5 text-[12px] ${pace === v ? 'bg-white/90 text-ink' : 'bg-white/10'}`}>
              {l}
            </button>
          ))}
          {is360 && (
            <>
              <button {...hold('=')} aria-label="Zoom in (telescope)" className="h-9 w-9 touch-none rounded-lg bg-white/10 text-[16px] select-none">
                ＋
              </button>
              <button {...hold('-')} aria-label="Zoom out" className="h-9 w-9 touch-none rounded-lg bg-white/10 text-[16px] select-none">
                －
              </button>
            </>
          )}
        </div>
        <div className="min-w-[180px] flex-1">
          <div className="flex items-center justify-between text-[12px] text-white/70">
            <span>
              <span className={`mr-1 inline-block h-2 w-2 rounded-full ${moving === 'stop' ? 'bg-white/40' : 'animate-pulse bg-emerald-400'}`} />
              {label}
              {is360 && ` · facing ${dirs[Math.round(yaw / 45) % 8]}`}
            </span>
            <span>{Math.round(progress * 100)}% along the route</span>
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(progress * 1000)}
            onChange={(e) => seekTo(Number(e.target.value) / 1000)}
            aria-label="Jump along the route"
            className="mt-1 w-full accent-[#f0c05a]"
          />
          <div className="text-[11px] text-white/45">
            {focusHint ? (
              <button onClick={() => (document.activeElement as HTMLElement)?.blur()} className="text-gold underline">
                Keys paused while the video has focus — click here to walk with the keyboard
              </button>
            ) : (
              `W/↑ walk · S/↓ back · Shift run${is360 ? ' · A/D turn · Q/E look · +/− zoom · drag in the video to look around' : ''}`
            )}
          </div>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => {
              const p = player.current;
              if (!p) return;
              const was = p.isMuted();
              if (was) p.unMute();
              else p.mute();
              setMuted(!was);
            }}
            className="h-10 rounded-lg bg-white/10 px-3 text-[13px]"
          >
            {muted ? 'Sound on' : 'Mute'}
          </button>
          {onNext && (
            <button onClick={onNext} className="h-10 rounded-lg bg-white/10 px-3 text-[13px]">
              Next street (N)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

