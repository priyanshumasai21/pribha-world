import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TOTAL, TOUR, chapterAt, useTour } from '../state/tour';
import { useWorld } from '../state/store';
import { groundTarget, tourLook, tourHud } from './input';

const EYE = 1.7;
const DOWN = new THREE.Vector3(0, -1, 0);
const EASE = 2.5; // seconds of acceleration at each end of a shot

/** Distance along the route with a gentle start and stop (trapezoidal speed profile). */
function travelled(t: number, d: number, L: number) {
  const a = Math.min(EASE, d / 2);
  const v = L / (d - a);
  if (t <= 0) return 0;
  if (t >= d) return L;
  if (t < a) return (0.5 * v * t * t) / a;
  if (t > d - a) return L - (0.5 * v * (d - t) * (d - t)) / a;
  return v * (t - a / 2);
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAngle = (a: number, b: number, k: number) => a + wrap(b - a) * k;

/**
 * Drives the camera like a 360° tour video: the rig moves along each chapter's route and faces where it's
 * heading (or a landmark), while the viewer's drag offsets let them look anywhere.
 */
export function TourDirector() {
  const active = useTour((s) => s.active);
  return active ? <Director /> : null;
}

function Director() {
  const { camera } = useThree();
  const seekToken = useTour((s) => s.seekToken);
  const curves = useMemo(
    () =>
      TOUR.chapters.map((c) => {
        const pts = c.path.map((p) => (p.length === 3 ? new THREE.Vector3(p[0], p[1], p[2]) : new THREE.Vector3(p[0], 0, p[1])));
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        return { curve, length: curve.getLength() };
      }),
    [],
  );
  const st = useRef({ yaw: 0, pitch: 0, groundY: null as number | null, snap: true, frame: 0, dist: 0 });
  const ray = useMemo(() => {
    const r = new THREE.Raycaster();
    (r as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
    r.far = 6000;
    return r;
  }, []);

  useEffect(() => {
    st.current.snap = true;
    st.current.groundY = null;
    tourLook.yaw = 0;
    tourLook.pitch = 0;
  }, [seekToken]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = useTour.getState();
    const fading = useWorld.getState().fading;
    let t = s.t;
    if (s.playing && !fading) {
      t = Math.min(TOTAL, t + dt * s.speed);
      s.setT(t);
      t = useTour.getState().t;
    }
    const { index, chapter, local } = chapterAt(t);
    const { curve, length } = curves[index];
    const d = travelled(local, chapter.duration, length);
    const p = curve.getPointAt(Math.min(1, d / length));
    const tan = curve.getTangentAt(Math.min(0.999, Math.max(0.001, d / length)));
    const S = st.current;
    S.frame++;

    // height: follow the ground when walking, the route when flying
    let y = p.y;
    if (!chapter.fly) {
      const target = groundTarget.current;
      if (target && (S.snap || S.groundY === null || S.frame % 2 === 0)) {
        ray.set(new THREE.Vector3(p.x, (S.groundY ?? 0) + 400, p.z), DOWN);
        const hit = ray.intersectObject(target, true).find((h) => h.object.visible);
        if (hit) S.groundY = S.groundY === null || S.snap ? hit.point.y : THREE.MathUtils.lerp(S.groundY, hit.point.y, 0.35);
      }
      const speed = Math.abs(d - S.dist) / Math.max(dt, 1e-3);
      const bob = Math.sin(d * 1.9) * 0.035 * Math.min(1, speed / 3);
      y = (S.groundY ?? 0) + EYE + bob;
    }
    S.dist = d;

    // rig heading: along the route, blended toward any active landmark focus
    let yaw = Math.atan2(-tan.x, -tan.z);
    let pitch = chapter.fly ? Math.asin(THREE.MathUtils.clamp(tan.y, -1, 1)) * 0.6 : 0;
    for (const f of chapter.focus ?? []) {
      if (local < f.from - 1.5 || local > f.to + 1.5) continue;
      const w = Math.min(1, (local - (f.from - 1.5)) / 1.5, (f.to + 1.5 - local) / 1.5);
      const dx = f.target[0] - p.x;
      const dy = f.target[1] - y;
      const dz = f.target[2] - p.z;
      const fy = Math.atan2(-dx, -dz);
      const fp = Math.atan2(dy, Math.hypot(dx, dz));
      yaw = lerpAngle(yaw, fy, w);
      pitch = THREE.MathUtils.lerp(pitch, fp, w);
    }
    if (S.snap) {
      S.yaw = yaw;
      S.pitch = pitch;
      S.snap = false;
    } else {
      const k = 1 - Math.exp(-dt * 2.2);
      S.yaw = lerpAngle(S.yaw, yaw, k);
      S.pitch = THREE.MathUtils.lerp(S.pitch, pitch, k);
    }

    camera.position.set(p.x, y, p.z);
    const finalYaw = S.yaw + tourLook.yaw;
    const finalPitch = THREE.MathUtils.clamp(S.pitch + tourLook.pitch, -1.45, 1.45);
    camera.rotation.set(finalPitch, finalYaw, 0, 'YXZ');
    // the HUD compass reads this (0 = north, clockwise; +Z is north, +X is west)
    tourHud.heading = ((((-finalYaw * 180) / Math.PI + 180) % 360) + 360) % 360;
  });
  return null;
}
