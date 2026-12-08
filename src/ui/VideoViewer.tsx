import { NoWebGL, hasWebGL } from './ErrorBoundary';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { LOOKS, type LookId } from '../engine/enhance';
import { usePanos } from '../state/panoramas';

/**
 * 360° video player (Insta360, GoPro MAX, Ricoh Theta… exported as equirectangular MP4).
 * Every frame runs through a live GPU enhancement pass: edge-aware sharpening, vibrance and the
 * same cinematic looks as the photo enhancer.
 */

const FS = `
uniform sampler2D map; uniform vec2 texel;
uniform float sharpen, vibrance, lookAmt, lift, sat;
uniform vec3 shadowTint, highTint;
varying vec2 vUv;
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
void main(){
  vec3 c = texture2D(map, vUv).rgb;
  vec3 n = texture2D(map, vUv + vec2(texel.x,0.)).rgb + texture2D(map, vUv - vec2(texel.x,0.)).rgb
         + texture2D(map, vUv + vec2(0.,texel.y)).rgb + texture2D(map, vUv - vec2(0.,texel.y)).rgb;
  vec3 d = c - n*0.25;
  c += sharpen * d * smoothstep(0.004, 0.03, abs(lum(d)));
  c = clamp(c, 0., 1.);
  float mx = max(c.r,max(c.g,c.b)), mn = min(c.r,min(c.g,c.b));
  c = mix(vec3(lum(c)), c, (1. + vibrance*(1.-(mx-mn))) * sat);
  vec3 tone = mix(shadowTint, highTint, smoothstep(0.15, 0.85, lum(c)));
  c = mix(c, clamp(c + (tone-0.5)*0.6, 0., 1.), lookAmt);
  c = lift + c*(1.-lift);
  gl_FragColor = vec4(clamp(c,0.,1.), 1.);
}`;

const look = { yaw: Math.PI / 2, pitch: 0, fov: 80 };

function VideoSphere({ video, lookId, sharpen }: { video: HTMLVideoElement; lookId: LookId; sharpen: boolean }) {
  const { camera } = useThree();
  const tex = useMemo(() => {
    const t = new THREE.VideoTexture(video);
    t.colorSpace = THREE.NoColorSpace; // raw sRGB in, raw sRGB out: grading happens in display space
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }, [video]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: tex },
          texel: { value: new THREE.Vector2(1 / 3840, 1 / 1920) },
          sharpen: { value: 0.8 },
          vibrance: { value: 0.25 },
          lookAmt: { value: 0 },
          lift: { value: 0 },
          sat: { value: 1 },
          shadowTint: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
          highTint: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: FS,
        side: THREE.BackSide,
      }),
    [tex],
  );
  useEffect(() => {
    const set = () => video.videoWidth && mat.uniforms.texel.value.set(1 / video.videoWidth, 1 / video.videoHeight);
    set();
    video.addEventListener('loadedmetadata', set);
    return () => video.removeEventListener('loadedmetadata', set);
  }, [video, mat]);
  useEffect(() => {
    const L = LOOKS[lookId];
    const u = mat.uniforms;
    u.lookAmt.value = L.amount;
    u.lift.value = L.lift;
    u.sat.value = L.sat;
    u.shadowTint.value.set(...L.shadow);
    u.highTint.value.set(...L.highlight);
    u.sharpen.value = sharpen ? 0.9 : 0;
    u.vibrance.value = sharpen ? 0.25 : 0;
  }, [lookId, sharpen, mat]);
  useEffect(() => () => {
    tex.dispose();
    mat.dispose();
  }, [tex, mat]);
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = THREE.MathUtils.lerp(cam.fov, look.fov, 1 - Math.exp(-dt * 10));
    cam.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    cam.updateProjectionMatrix();
  });
  return (
    <mesh scale={[-1, 1, 1]} material={mat}>
      <sphereGeometry args={[500, 96, 64]} />
    </mesh>
  );
}

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

function VideoViewerGL({ url, name }: { url: string; name: string }) {
  const openViewer = usePanos((s) => s.openViewer);
  const surface = useRef<HTMLDivElement>(null);
  const video = useMemo(() => {
    const v = document.createElement('video');
    v.src = url;
    v.crossOrigin = 'anonymous';
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    return v;
  }, [url]);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [lookId, setLook] = useState<LookId>('natural');
  const [sharpen, setSharpen] = useState(true);
  const [err, setErr] = useState('');
  const [res, setRes] = useState('');

  useEffect(() => {
    Object.assign(look, { yaw: Math.PI / 2, pitch: 0, fov: 80 });
    const onTime = () => setTime(video.currentTime);
    const onMeta = () => {
      setDur(video.duration);
      setRes(`${video.videoWidth}×${video.videoHeight}`);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onErr = () => setErr('This browser can’t decode that video. Try an H.264 MP4 export.');
    const handlers: [string, () => void][] = [
      ['timeupdate', onTime],
      ['loadedmetadata', onMeta],
      ['play', onPlay],
      ['pause', onPause],
      ['error', onErr],
    ];
    handlers.forEach(([e, h]) => video.addEventListener(e, h));
    video.play().catch(() => setPlaying(false));
    return () => {
      handlers.forEach(([e, h]) => video.removeEventListener(e, h));
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [video]);

  // drag / pinch / wheel look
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
        if (pinch) look.fov = THREE.MathUtils.clamp(look.fov * (pinch / d), 30, 110);
        pinch = d;
      } else {
        const k = (look.fov / 80) * 0.0032;
        look.yaw += (cur.x - prev.x) * k;
        look.pitch = THREE.MathUtils.clamp(look.pitch + (cur.y - prev.y) * k, -1.5, 1.5);
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      look.fov = THREE.MathUtils.clamp(look.fov + e.deltaY * 0.04, 30, 110);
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

  const toggle = () => (video.paused ? video.play().catch(() => {}) : video.pause());

  return (
    <>
      <div ref={surface} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
        <Canvas camera={{ fov: 80, near: 0.1, far: 1200, position: [0, 0, 0.01] }} dpr={[1, 2]}>
          <VideoSphere video={video} lookId={lookId} sharpen={sharpen} />
        </Canvas>
      </div>
      {err && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <p className="glass-dark max-w-md rounded-2xl p-5 text-center text-[15px]">{err}</p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-3 pt-[max(12px,env(safe-area-inset-top))] sm:p-5">
        <button onClick={() => openViewer(null)} aria-label="Close video" className="glass-dark pointer-events-auto grid h-11 w-11 place-items-center rounded-2xl">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div className="glass-dark pointer-events-auto min-w-0 rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-[12px] text-white/70">
            <span className="rounded bg-vermilion px-1.5 py-px text-[11px] font-bold text-white">360° VIDEO</span>
            <span className="tabular-nums">{res}</span>
          </div>
          <div className="truncate text-[16px] font-semibold">{name}</div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="glass-dark mx-auto max-w-3xl rounded-2xl px-3 py-2">
          <input
            type="range"
            aria-label="Video position"
            min={0}
            max={dur || 0}
            step={0.1}
            value={time}
            onChange={(e) => (video.currentTime = Number(e.target.value))}
            className="h-6 w-full accent-[#e5533d]"
          />
          <div className="flex flex-wrap items-center gap-1">
            <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10">
              {playing ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              )}
            </button>
            <button
              onClick={() => {
                video.muted = !video.muted;
                setMuted(video.muted);
              }}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 9h4l5-4v14l-5-4H4z" />
                {muted ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
              </svg>
            </button>
            <span className="text-[13px] tabular-nums text-white/75">
              {fmt(time)} / {fmt(dur)}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-1">
              <button onClick={() => setSharpen((s) => !s)} aria-pressed={sharpen} className={`h-9 rounded-lg px-2.5 text-[13px] ${sharpen ? 'bg-gold text-ink' : 'bg-white/10'}`}>
                Enhance
              </button>
              <select value={lookId} onChange={(e) => setLook(e.target.value as LookId)} aria-label="Look" className="h-9 rounded-lg border border-white/15 bg-[#0e2430] px-2 text-[14px]">
                {(Object.keys(LOOKS) as LookId[]).map((k) => (
                  <option key={k} value={k}>
                    {LOOKS[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function VideoViewer(props: { url: string; name: string }) {
  return hasWebGL() ? <VideoViewerGL {...props} /> : <NoWebGL compact />;
}
