import { NoWebGL, hasWebGL } from './ErrorBoundary';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { FILTERS } from '../engine/filters';
import { liveFilter } from '../engine/weather';
import { useReal } from '../real/store';
import { usePanos } from '../state/panoramas';
import { StreetView } from './StreetView';
import { VideoViewer } from './VideoViewer';

/* ------------------------------------------------------------------ */
/* Immersive sphere                                                    */
/* ------------------------------------------------------------------ */

const view = { yaw: 0, pitch: 0, fov: 75, lastInput: 0 };

function Sphere({ url, onReady }: { url: string; onReady: () => void }) {
  const { gl, camera } = useThree();
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const intro = useRef(0);

  useEffect(() => {
    let live = true;
    new THREE.TextureLoader().load(url, (t) => {
      if (!live) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = gl.capabilities.getMaxAnisotropy();
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      setTex((old) => {
        old?.dispose();
        return t;
      });
      intro.current = 0;
      onReady();
    });
    return () => {
      live = false;
    };
  }, [url, gl, onReady]);
  useEffect(() => () => tex?.dispose(), [tex]);

  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    // "little planet" swoop: start looking straight down with a very wide lens, then rise to the horizon
    if (intro.current < 1 && tex) {
      intro.current = Math.min(1, intro.current + dt / 2.4);
      const e = 1 - Math.pow(1 - intro.current, 3);
      cam.fov = THREE.MathUtils.lerp(150, view.fov, e);
      cam.rotation.set(THREE.MathUtils.lerp(-1.5, view.pitch, e), view.yaw - (1 - e) * 1.6, 0, 'YXZ');
      cam.updateProjectionMatrix();
      return;
    }
    if (performance.now() - view.lastInput > 4000) view.yaw += dt * 0.035; // idle drift
    cam.fov = THREE.MathUtils.lerp(cam.fov, view.fov, 1 - Math.exp(-dt * 10));
    cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
    cam.updateProjectionMatrix();
  });

  if (!tex) return null;
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[500, 128, 64]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

function usePanoGestures(el: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const touch = () => (view.lastInput = performance.now());
    const down = (e: PointerEvent) => {
      node.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      touch();
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pts.set(e.pointerId, cur);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) view.fov = THREE.MathUtils.clamp(view.fov * (pinch / d), 25, 105);
        pinch = d;
      } else {
        const k = (view.fov / 75) * 0.0032;
        view.yaw += (cur.x - prev.x) * k;
        view.pitch = THREE.MathUtils.clamp(view.pitch + (cur.y - prev.y) * k, -1.5, 1.5);
      }
      touch();
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      view.fov = THREE.MathUtils.clamp(view.fov + e.deltaY * 0.04, 25, 105);
      touch();
    };
    const key = (e: KeyboardEvent) => {
      const k = 0.06;
      if (e.key === 'ArrowLeft') view.yaw += k;
      else if (e.key === 'ArrowRight') view.yaw -= k;
      else if (e.key === 'ArrowUp') view.pitch = Math.min(1.5, view.pitch + k);
      else if (e.key === 'ArrowDown') view.pitch = Math.max(-1.5, view.pitch - k);
      else if (e.key === '+' || e.key === '=') view.fov = Math.max(25, view.fov - 5);
      else if (e.key === '-') view.fov = Math.min(105, view.fov + 5);
      else return;
      touch();
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', key);
    return () => {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      node.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
    };
  }, [el]);
}

function Btn({ onClick, label, children, active = false }: { onClick: () => void; label: string; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`glass-dark flex h-11 items-center gap-2 rounded-2xl px-3 text-[14px] ${active ? 'bg-white/85 text-ink' : 'text-white/90 hover:bg-white/15'}`}
    >
      {children}
    </button>
  );
}

function PhotoViewer({ id }: { id: string }) {
  const { items, urls, openViewer, remove } = usePanos();
  const filterId = useReal((s) => s.filter);
  const p = items.find((x) => x.id === id);
  const siblings = useMemo(() => items.filter((x) => p && x.placeName === p.placeName), [items, p]);
  const surface = useRef<HTMLDivElement>(null);
  const [match, setMatch] = useState(false);
  const [ready, setReady] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [note, setNote] = useState('');
  usePanoGestures(surface);
  useEffect(() => {
    Object.assign(view, { yaw: Math.PI / 2, pitch: 0, fov: 75, lastInput: performance.now() }); // face the photo's centre
    setReady(false);
    setConfirmDel(false);
  }, [id]);
  if (!p) return null;
  const preset = FILTERS[filterId === 'live' ? liveFilter(null) : filterId];
  const grade = preset.grade;

  const download = () => {
    if (window.top !== window) {
      setNote('Saving files works when you run PriBha World locally, not inside this preview');
      window.setTimeout(() => setNote(''), 3500);
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = urls[id].image;
      a.download = `${p.name.replace(/[^\w\s-]/g, '').trim() || 'pribha-360'} ${p.width}x${p.height}.jpg`;
      a.click();
      setNote('Download started');
    } catch {
      setNote('This preview can’t start downloads — run the app locally to save files');
    }
    window.setTimeout(() => setNote(''), 3500);
  };

  return (
    <>
      <div ref={surface} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
        <Canvas camera={{ fov: 150, near: 0.1, far: 1200, position: [0, 0, 0.01] }} gl={{ antialias: true }} dpr={[1, 2]}>
          <Sphere url={urls[id]?.image} onReady={() => setReady(true)} />
        </Canvas>
      </div>
      {match && grade.opacity > 0 && (
        <div className="pointer-events-none absolute inset-0" style={{ background: grade.color, mixBlendMode: grade.blend, opacity: grade.opacity }} />
      )}
      {!ready && <div className="absolute inset-0 grid place-items-center text-[15px] text-white/80">Loading {p.width}×{p.height} panorama…</div>}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 pt-[max(12px,env(safe-area-inset-top))] sm:p-5">
        <div className="pointer-events-auto flex items-start gap-2">
          <Btn onClick={() => openViewer(null)} label="Close 360 view">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </Btn>
          <div className="glass-dark rounded-2xl px-4 py-2.5">
            <div className="text-[16px] font-semibold leading-tight">{p.name}</div>
            <div className="text-[13px] text-white/70">
              {p.placeName} · <span className="tabular-nums">{p.width}×{p.height}</span> · {p.look}
            </div>
          </div>
        </div>
        <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
          <Btn onClick={() => setMatch((m) => !m)} label={`Atmosphere: ${preset.label}`} active={match}>
            <span className="h-4 w-4 rounded-full" style={{ background: `linear-gradient(135deg, ${preset.swatch.join(',')})` }} />
            <span className="hidden sm:inline">Mood</span>
          </Btn>
          <Btn onClick={download} label="Download enhanced JPEG">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
            <span className="hidden sm:inline">Save</span>
          </Btn>
          {confirmDel ? (
            <Btn onClick={() => void remove(id)} label="Confirm delete">
              <span className="text-[#ff9b8a]">Delete?</span>
            </Btn>
          ) : (
            <Btn onClick={() => setConfirmDel(true)} label="Delete this photo">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
            </Btn>
          )}
        </div>
      </div>

      {note && <div role="status" className="glass-dark absolute left-1/2 top-24 -translate-x-1/2 rounded-xl px-4 py-2 text-[14px]">{note}</div>}

      {siblings.length > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="glass-dark no-scrollbar flex max-w-full gap-2 overflow-x-auto rounded-2xl p-2">
            {siblings.map((s) => (
              <button
                key={s.id}
                onClick={() => openViewer({ kind: 'photo', id: s.id })}
                aria-current={s.id === id}
                className={`shrink-0 overflow-hidden rounded-xl ring-2 ${s.id === id ? 'ring-gold' : 'ring-transparent'}`}
                title={s.name}
              >
                <img src={urls[s.id]?.thumb} alt={s.name} className="h-14 w-28 object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
      {ready && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 text-[13px] text-white/70">Drag to look · pinch or scroll to zoom</div>
      )}
    </>
  );
}

function PanoViewerGL() {
  const viewer = usePanos((s) => s.viewer);
  const openViewer = usePanos((s) => s.openViewer);
  useEffect(() => {
    if (!viewer) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && openViewer(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [viewer, openViewer]);
  if (!viewer) return null;
  return (
    <div className="fixed inset-0 z-30 bg-black" role="dialog" aria-label="360° view">
      {viewer.kind === 'photo' ? (
        <PhotoViewer id={viewer.id} />
      ) : viewer.kind === 'video' ? (
        <VideoViewer url={viewer.url} name={viewer.name} />
      ) : (
        <StreetView destId={viewer.destId} spot={viewer.spot} />
      )}
    </div>
  );
}

export function PanoViewer() {
  const viewer = usePanos((s) => s.viewer);
  const openViewer = usePanos((s) => s.openViewer);
  if (hasWebGL()) return <PanoViewerGL />;
  return viewer ? (
    <div className="fixed inset-0 z-40">
      <NoWebGL onClose={() => openViewer(null)} />
    </div>
  ) : null;
}
