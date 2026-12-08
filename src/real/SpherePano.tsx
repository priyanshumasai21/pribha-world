import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { XR, createXRStore } from '@react-three/xr';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { bus, useReal } from './store';

/** Shared WebXR store: "Enter VR" puts the current photo sphere around you in a headset. */
export const xrStore = createXRStore({ emulate: false, hand: false, controller: { teleportPointer: false } });

const view = { yaw: Math.PI / 2, pitch: 0, fov: 75, lastInput: 0 };

/* Device-orientation → camera quaternion (the classic DeviceOrientationControls maths). */
const zee = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const orient = { alpha: 0, beta: 0, gamma: 0, ok: false };

function Sphere({ url, onLoad, onError }: { url: string; onLoad: () => void; onError: () => void }) {
  const { gl, camera } = useThree();
  const gyro = useReal((s) => s.gyro);
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const intro = useRef(1);
  const cb = useRef({ onLoad, onError });
  cb.current = { onLoad, onError };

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
        intro.current = 0;
        cb.current.onLoad();
      },
      undefined,
      () => live && cb.current.onError(),
    );
    return () => {
      live = false;
    };
  }, [url, gl]);
  useEffect(() => () => tex?.dispose(), [tex]);

  useFrame((_, dt) => {
    if (gl.xr.isPresenting) return; // the headset drives the camera
    const cam = camera as THREE.PerspectiveCamera;
    if (gyro && orient.ok) {
      const e = new THREE.Euler(
        THREE.MathUtils.degToRad(orient.beta),
        THREE.MathUtils.degToRad(orient.alpha),
        -THREE.MathUtils.degToRad(orient.gamma),
        'YXZ',
      );
      const screenAngle = THREE.MathUtils.degToRad(screen.orientation?.angle ?? 0);
      const q = new THREE.Quaternion().setFromEuler(e).multiply(q1).multiply(new THREE.Quaternion().setFromAxisAngle(zee, -screenAngle));
      cam.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), view.yaw).multiply(q));
    } else {
      if (intro.current < 1) {
        intro.current = Math.min(1, intro.current + dt / 1.6);
        const k = 1 - Math.pow(1 - intro.current, 3);
        cam.fov = THREE.MathUtils.lerp(120, view.fov, k);
        cam.rotation.set(THREE.MathUtils.lerp(-1.2, view.pitch, k), view.yaw - (1 - k) * 0.9, 0, 'YXZ');
      } else {
        cam.fov = THREE.MathUtils.lerp(cam.fov, view.fov, 1 - Math.exp(-dt * 10));
        cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
      }
    }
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

/**
 * Full-screen photo-sphere viewer for real 360° photos (Wikimedia Commons or your own),
 * with drag / pinch / wheel, gyroscope, WebXR, and the shared PriBha control bus.
 */
export function SpherePano({ url, onStep, credit }: { url: string; onStep: (dir: 1 | -1) => boolean; credit?: React.ReactNode }) {
  const surface = useRef<HTMLDivElement>(null);
  const gyro = useReal((s) => s.gyro);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const stepRef = useRef(onStep);
  stepRef.current = onStep;

  useEffect(() => {
    setState('loading');
    Object.assign(view, { yaw: Math.PI / 2, pitch: 0, fov: 75 });
  }, [url]);

  useEffect(() => {
    bus.ctl = {
      rotate: (dy, dp) => {
        view.yaw -= THREE.MathUtils.degToRad(dy);
        view.pitch = THREE.MathUtils.clamp(view.pitch + THREE.MathUtils.degToRad(dp), -1.5, 1.5);
      },
      zoom: (d) => (view.fov = THREE.MathUtils.clamp(view.fov - d * 12, 25, 105)),
      step: (dir) => stepRef.current(dir),
    };
    return () => {
      bus.ctl = null;
    };
  }, []);

  // gyroscope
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

  // drag / pinch / wheel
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
        if (pinch) view.fov = THREE.MathUtils.clamp(view.fov * (pinch / d), 25, 105);
        pinch = d;
      } else {
        const k = (view.fov / 75) * 0.0032;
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
      view.fov = THREE.MathUtils.clamp(view.fov + e.deltaY * 0.04, 25, 105);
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
      <div ref={surface} className="absolute inset-0 cursor-grab touch-none bg-black active:cursor-grabbing">
        <Canvas camera={{ fov: 75, near: 0.1, far: 1200, position: [0, 0, 0.01] }} dpr={[1, 2]}>
          <XR store={xrStore}>
            <Sphere url={url} onLoad={() => setState('ready')} onError={() => setState('error')} />
          </XR>
        </Canvas>
      </div>
      {state === 'loading' && <div className="pointer-events-none absolute inset-0 grid place-items-center text-[15px] text-white/75">Loading 360° photo…</div>}
      {state === 'error' && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-[15px] text-white/80">
          This photo couldn’t be loaded here. Try the next one, or run PriBha World locally.
        </div>
      )}
      {credit}
    </>
  );
}
