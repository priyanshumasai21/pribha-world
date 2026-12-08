import { NoWebGL, hasWebGL } from '../ui/ErrorBoundary';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { XR, createXRStore, useXR, useXRInputSourceEvent } from '@react-three/xr';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { bus, useReal } from './store';

/** Shared WebXR store: Enter VR surrounds you with the photo sphere; Enter AR opens a portal in your room. */
export const xrStore = createXRStore({ emulate: false, hand: false, controller: { teleportPointer: false } });

const BASE_FOV = 75;
/** Cardboard gaze: 0…1 progress of "look at the floor to walk". */
const gaze = { progress: 0, cooldown: 0 };
const view = { yaw: Math.PI / 2, pitch: 0, fov: BASE_FOV };

/* device orientation → camera quaternion (classic DeviceOrientationControls maths) */
const zee = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const orient = { alpha: 0, beta: 0, gamma: 0, ok: false };

type Cb = { onLoad: () => void; onError: () => void; onStep: (d: 1 | -1) => boolean };

function useTexture(url: string, cb: React.RefObject<Cb>) {
  const { gl } = useThree();
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let live = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (t) => {
        if (!live) return t.dispose();
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = gl.capabilities.getMaxAnisotropy();
        setTex((old) => {
          old?.dispose();
          return t;
        });
        cb.current?.onLoad();
      },
      undefined,
      () => live && cb.current?.onError(),
    );
    return () => {
      live = false;
    };
  }, [url, gl, cb]);
  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

function Sphere({ url, cb }: { url: string; cb: React.RefObject<Cb> }) {
  const { gl, camera } = useThree();
  const gyro = useReal((s) => s.gyro);
  const mode = useXR((s) => s.mode);
  const tex = useTexture(url, cb);
  const arrive = useRef(1);
  useEffect(() => {
    arrive.current = 0; // optical zoom-in arrival on every new panorama
  }, [tex]);

  // VR controllers: trigger = walk forward, grip = step back
  useXRInputSourceEvent('all', 'select', () => cb.current?.onStep(1), [cb]);
  useXRInputSourceEvent('all', 'squeeze', () => cb.current?.onStep(-1), [cb]);

  useFrame((_, dt) => {
    if (gl.xr.isPresenting) return;
    const cam = camera as THREE.PerspectiveCamera;
    if (arrive.current < 1) arrive.current = Math.min(1, arrive.current + dt / 0.7);
    const k = 1 - Math.pow(1 - arrive.current, 3);
    const targetFov = view.fov * THREE.MathUtils.lerp(0.72, 1, k);
    cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, 1 - Math.exp(-dt * 12));
    if (gyro && orient.ok) {
      const e = new THREE.Euler(THREE.MathUtils.degToRad(orient.beta), THREE.MathUtils.degToRad(orient.alpha), -THREE.MathUtils.degToRad(orient.gamma), 'YXZ');
      const screenAngle = THREE.MathUtils.degToRad(screen.orientation?.angle ?? 0);
      const q = new THREE.Quaternion().setFromEuler(e).multiply(q1).multiply(new THREE.Quaternion().setFromAxisAngle(zee, -screenAngle));
      cam.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), view.yaw).multiply(q));
    } else cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
    cam.updateProjectionMatrix();
  });

  if (!tex) return null;
  if (mode === 'immersive-ar') return <ArPortal tex={tex} />;
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[500, 128, 64]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

/** AR: a glowing doorway-orb floats in your room; walk into it and South Korea surrounds you. */
function ArPortal({ tex }: { tex: THREE.Texture }) {
  const { camera } = useThree();
  const [inside, setInside] = useState(false);
  const center = useRef(new THREE.Vector3(0, 1.4, -2));
  const ring = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    const p = new THREE.Vector3();
    camera.getWorldPosition(p);
    const isIn = p.distanceTo(center.current) < 1.05;
    if (isIn !== inside) setInside(isIn);
    if (ring.current) ring.current.rotation.z = st.clock.elapsedTime * 0.6;
  });
  if (inside)
    return (
      <mesh position={center.current} scale={[-1, 1, 1]}>
        <sphereGeometry args={[30, 96, 48]} />
        <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
      </mesh>
    );
  return (
    <group position={center.current}>
      <mesh>
        <sphereGeometry args={[1.2, 96, 48]} />
        <meshBasicMaterial map={tex} side={THREE.FrontSide} toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <torusGeometry args={[1.32, 0.03, 12, 96]} />
        <meshBasicMaterial color="#f0c05a" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Google Cardboard-style stereo: renders each eye into half the screen; look down to walk. */
function Cardboard({ cb }: { cb: React.RefObject<Cb> }) {
  const stereo = useRef<THREE.StereoCamera | null>(null);
  if (!stereo.current) {
    stereo.current = new THREE.StereoCamera();
    stereo.current.aspect = 0.5;
    stereo.current.eyeSep = 0.064;
  }
  const fwd = useRef(new THREE.Vector3());
  useFrame(({ gl, scene, camera, size }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.updateMatrixWorld();
    stereo.current!.update(cam);
    gl.autoClear = false;
    gl.clear();
    gl.setScissorTest(true);
    const w = size.width / 2;
    gl.setScissor(0, 0, w, size.height);
    gl.setViewport(0, 0, w, size.height);
    gl.render(scene, stereo.current!.cameraL);
    gl.setScissor(w, 0, w, size.height);
    gl.setViewport(w, 0, w, size.height);
    gl.render(scene, stereo.current!.cameraR);
    gl.setScissorTest(false);
    gl.setViewport(0, 0, size.width, size.height);
    gl.autoClear = true;
    // gaze walking: look ~45° down at your feet for 1.5 s
    cam.getWorldDirection(fwd.current);
    gaze.cooldown = Math.max(0, gaze.cooldown - dt);
    if (fwd.current.y < -0.7 && gaze.cooldown === 0) {
      gaze.progress = Math.min(1, gaze.progress + dt / 1.5);
      if (gaze.progress >= 1) {
        gaze.progress = 0;
        gaze.cooldown = 2.5;
        cb.current?.onStep(1);
      }
    } else gaze.progress = Math.max(0, gaze.progress - dt * 2);
  }, 1);
  return null;
}

/** Reticle + walk progress ring drawn in the centre of each eye. */
function CardboardOverlay({ onExit }: { onExit: () => void }) {
  const rings = useRef<(SVGCircleElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      for (const r of rings.current) if (r) r.style.strokeDashoffset = String(88 * (1 - gaze.progress));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-black" />
      {[25, 75].map((x, i) => (
        <svg key={x} width="36" height="36" viewBox="0 0 36 36" className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%` }}>
          <circle cx="18" cy="18" r="3" fill="white" opacity=".9" />
          <circle ref={(el) => void (rings.current[i] = el)} cx="18" cy="18" r="14" fill="none" stroke="#f0c05a" strokeWidth="3" strokeDasharray="88" strokeDashoffset="88" transform="rotate(-90 18 18)" />
        </svg>
      ))}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-center text-[12px] text-white/85">Look down at your feet to walk</div>
      <button onClick={onExit} className="pointer-events-auto absolute left-1/2 top-3 h-10 -translate-x-1/2 rounded-full bg-black/70 px-4 text-[13px] text-white">
        Exit headset mode
      </button>
    </div>
  );
}

/** Enter Cardboard mode: fullscreen, landscape, gyroscope on. */
export async function enterCardboard(): Promise<string | null> {
  const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  if (D.requestPermission) {
    try {
      if ((await D.requestPermission()) !== 'granted') return 'Motion access was declined — headset mode needs it.';
    } catch {
      return 'Motion sensors aren’t available here.';
    }
  }
  try {
    await document.documentElement.requestFullscreen?.();
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* fullscreen / orientation lock are optional (iOS doesn't allow them) */
  }
  useReal.setState({ cardboard: true, gyro: true, hideUi: true });
  return null;
}

export function exitCardboard() {
  useReal.setState({ cardboard: false, hideUi: false });
  try {
    (screen.orientation as unknown as { unlock?: () => void }).unlock?.();
    if (document.fullscreenElement) void document.exitFullscreen();
  } catch {
    /* ignore */
  }
}

/**
 * Full-screen viewer for real photo spheres (Wikimedia Commons or your own),
 * with drag / pinch / wheel (up to 4× zoom), gyroscope, VR, AR portal and photo capture.
 */
function SpherePanoGL({
  url,
  onStep,
  credit,
  filterCss = 'none',
  geo,
}: {
  url: string;
  onStep: (dir: 1 | -1) => boolean;
  credit?: React.ReactNode;
  filterCss?: string;
  geo?: { lat: number; lon: number };
}) {
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gyro = useReal((s) => s.gyro);
  const cardboard = useReal((s) => s.cardboard);
  const setGeo = useReal((s) => s.setGeo);
  const lat = geo?.lat;
  const lon = geo?.lon;
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [fade, setFade] = useState(false);
  const cb = useRef<Cb>({ onLoad: () => {}, onError: () => {}, onStep });
  cb.current = {
    onLoad: () => {
      setState('ready');
      setFade(false);
    },
    onError: () => setState('error'),
    onStep: (d) => {
      setFade(true);
      return onStep(d);
    },
  };

  useEffect(() => {
    setState('loading');
    view.yaw = Math.PI / 2;
    view.pitch = 0;
    view.fov = BASE_FOV;
  }, [url]);

  useEffect(() => {
    if (lat != null && lon != null) setGeo({ lat, lon, heading: null });
  }, [lat, lon, setGeo]);

  useEffect(() => {
    bus.ctl = {
      rotate: (dy, dp) => {
        view.yaw -= THREE.MathUtils.degToRad(dy);
        view.pitch = THREE.MathUtils.clamp(view.pitch + THREE.MathUtils.degToRad(dp), -1.5, 1.5);
      },
      zoom: (d) => (view.fov = THREE.MathUtils.clamp(view.fov - d * 10, BASE_FOV / 4, 105)),
      step: (dir) => cb.current.onStep(dir),
      strafe: (dir) => cb.current.onStep(dir),
      capture: () => canvas.current,
    };
    return () => {
      bus.ctl = null;
    };
  }, []);

  useEffect(() => {
    if (!gyro) return;
    const on = (e: DeviceOrientationEvent) => {
      if (e.alpha === null) return;
      orient.alpha = e.alpha;
      orient.beta = e.beta ?? 0;
      orient.gamma = e.gamma ?? 0;
      orient.ok = true;
    };
    window.addEventListener('deviceorientation', on);
    return () => {
      window.removeEventListener('deviceorientation', on);
      orient.ok = false;
    };
  }, [gyro]);

  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const down = (e: PointerEvent) => {
      node.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pts.set(e.pointerId, cur);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) view.fov = THREE.MathUtils.clamp(view.fov * (pinch / d), BASE_FOV / 4, 105);
        pinch = d;
      } else {
        const k = (view.fov / BASE_FOV) * 0.0032;
        view.yaw += (cur.x - prev.x) * k;
        view.pitch = THREE.MathUtils.clamp(view.pitch + (cur.y - prev.y) * k, -1.5, 1.5);
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      view.fov = THREE.MathUtils.clamp(view.fov + e.deltaY * 0.04, BASE_FOV / 4, 105);
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('wheel', wheel, { passive: false });
    return () => {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      node.removeEventListener('wheel', wheel);
    };
  }, []);

  return (
    <>
      <div ref={surface} className="absolute inset-0 cursor-grab touch-none bg-black active:cursor-grabbing" style={{ filter: filterCss }}>
        <Canvas ref={canvas} camera={{ fov: BASE_FOV, near: 0.1, far: 1200, position: [0, 0, 0.01] }} dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }}>
          <XR store={xrStore}>
            <Sphere url={url} cb={cb} />
            {cardboard && <Cardboard cb={cb} />}
          </XR>
        </Canvas>
      </div>
      <div className={`pointer-events-none absolute inset-0 bg-black transition-opacity duration-300 ${fade || state === 'loading' ? 'opacity-40' : 'opacity-0'}`} />
      {state === 'loading' && <div className="pointer-events-none absolute inset-0 grid place-items-center text-[15px] text-white/80">Loading real 360° photo…</div>}
      {state === 'error' && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-[15px] text-white/80">This photo couldn’t be loaded. Press W for the next one.</div>
      )}
      {cardboard && <CardboardOverlay onExit={exitCardboard} />}
      {!cardboard && credit}
    </>
  );
}

/** Current photo-sphere yaw as a compass-free value (for spatial audio when the heading is unknown). */
export const sphereYawDeg = () => (-THREE.MathUtils.radToDeg(view.yaw - Math.PI / 2) + 360) % 360;

/** Real photo sphere viewer; falls back to a clear message when WebGL is off. */
export function SpherePano(props: Parameters<typeof SpherePanoGL>[0]) {
  return hasWebGL() ? <SpherePanoGL {...props} /> : <NoWebGL />;
}
