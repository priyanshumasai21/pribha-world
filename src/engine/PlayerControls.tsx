import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useWorld } from '../state/store';
import type { Destination } from '../tours/types';
import { groundTarget, tourLook, virtualKeys, virtualLook } from './input';
import { useTour } from '../state/tour';

const EYE = 1.7;
const WALK = 5;
const DRONE = 45;
const DOWN = new THREE.Vector3(0, -1, 0);

function isTyping() {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

/**
 * WASD + mouse-look walking with ground following, a free-flying drone mode,
 * and a slow cinematic orbit while the landing screen is open.
 */
export function PlayerControls({ dest }: { dest: Destination }) {
  const { camera, gl } = useThree();
  const screen = useWorld((s) => s.screen);
  const mode = useWorld((s) => s.mode);
  const cmd = useWorld((s) => s.camera);

  const keys = useRef(new Set<string>());
  const yaw = useRef(0);
  const pitch = useRef(0);
  const vel = useRef(new THREE.Vector3());
  const snapPending = useRef(false);
  const frame = useRef(0);
  const ray = useRef(new THREE.Raycaster());
  const orbitT = useRef(0);

  // Apply camera commands (arrive at a destination, drop to street level).
  useEffect(() => {
    const shot = cmd.kind === 'street' ? dest.street : dest.aerial;
    camera.position.set(...shot.position);
    const m = new THREE.Matrix4().lookAt(camera.position, new THREE.Vector3(...shot.lookAt), camera.up);
    const e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ');
    yaw.current = e.y;
    pitch.current = e.x;
    vel.current.set(0, 0, 0);
    snapPending.current = cmd.kind === 'street';
    orbitT.current = Math.atan2(shot.position[0] - shot.lookAt[0], shot.position[2] - shot.lookAt[2]);
  }, [cmd.token, cmd.kind, dest, camera]);

  // Keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping()) return;
      const k = e.code;
      keys.current.add(k);
      const s = useWorld.getState();
      if (s.screen !== 'explore') return;
      const tour = useTour.getState();
      if (tour.active) {
        if (k === 'Space') {
          e.preventDefault();
          tour.toggle();
        } else if (k === 'ArrowRight') tour.seek(tour.t + 10);
        else if (k === 'ArrowLeft') tour.seek(tour.t - 10);
        else if (k === 'KeyC') tour.toggleCaptions();
        else if (k === 'Escape') tour.stop();
        return;
      }
      if (k === 'KeyF') s.toggleMode();
      if (k.startsWith('Digit')) {
        const n = Number(k.slice(5)) - 1;
        if (n >= 0 && n < 9) s.teleport(n);
      }
      if (k === 'Space') e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  // Mouse / touch look: drag anywhere on the canvas; click (without dragging) locks the pointer on desktop.
  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    const look = (dx: number, dy: number, k: number) => {
      if (useTour.getState().active) {
        tourLook.yaw -= dx * k;
        tourLook.pitch = THREE.MathUtils.clamp(tourLook.pitch - dy * k, -1.4, 1.4);
        return;
      }
      yaw.current -= dx * k;
      pitch.current = THREE.MathUtils.clamp(pitch.current - dy * k, -1.45, 1.45);
    };
    const onDown = (e: PointerEvent) => {
      if (useWorld.getState().screen !== 'explore') return;
      dragging = true;
      moved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };
    const onMove = (e: PointerEvent) => {
      if (document.pointerLockElement === el) {
        look(e.movementX, e.movementY, 0.0022);
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      look(dx, dy, e.pointerType === 'touch' ? 0.0045 : 0.003);
    };
    const onUp = (e: PointerEvent) => {
      if (dragging && moved < 4 && e.pointerType === 'mouse' && useWorld.getState().screen === 'explore') {
        try {
          const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
          p?.catch?.(() => {});
        } catch {
          /* pointer lock refused (e.g. sandboxed frame): drag-look still works */
        }
      }
      dragging = false;
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [gl]);

  // Leave pointer lock when returning to the landing screen.
  useEffect(() => {
    if (screen !== 'explore' && document.pointerLockElement) document.exitPointerLock();
  }, [screen]);

  const wasTour = useRef(false);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    frame.current++;
    const touring = useTour.getState().active;
    if (touring) {
      wasTour.current = true;
      return; // the tour director owns the camera
    }
    if (wasTour.current) {
      // hand over from the tour: continue from wherever the camera is looking
      wasTour.current = false;
      const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      yaw.current = e.y;
      pitch.current = e.x;
      vel.current.set(0, 0, 0);
    }

    if (screen === 'landing') {
      // slow cinematic orbit around the landmark
      orbitT.current += dt * 0.045;
      const [lx, ly, lz] = dest.aerial.lookAt;
      const [px, py, pz] = dest.aerial.position;
      const r = Math.hypot(px - lx, pz - lz);
      camera.position.set(lx + Math.sin(orbitT.current) * r, py, lz + Math.cos(orbitT.current) * r);
      camera.lookAt(lx, ly, lz);
      return;
    }

    yaw.current += virtualLook.yaw;
    pitch.current = THREE.MathUtils.clamp(pitch.current + virtualLook.pitch, -1.45, 1.45);
    virtualLook.yaw = virtualLook.pitch = 0;
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ');

    const k = keys.current;
    const has = (...codes: string[]) => codes.some((c) => k.has(c) || virtualKeys.has(c));
    const f = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
    const s = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    const u = (has('Space', 'KeyE') ? 1 : 0) - (has('KeyQ', 'KeyC') ? 1 : 0);
    const sprint = has('ShiftLeft', 'ShiftRight') ? 3 : 1;

    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    if (mode === 'walk') forward.setY(0);
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();
    const wish = new THREE.Vector3().addScaledVector(forward, f).addScaledVector(right, s);
    if (wish.lengthSq() > 1) wish.normalize();
    const speed = (mode === 'walk' ? WALK : DRONE) * sprint;
    wish.multiplyScalar(speed);
    if (mode === 'drone') wish.y += u * speed * 0.7;

    // smooth acceleration
    vel.current.lerp(wish, 1 - Math.exp(-dt * (mode === 'walk' ? 10 : 4)));
    camera.position.addScaledVector(vel.current, dt);

    // ground following
    const target = groundTarget.current;
    if (mode === 'walk' && target && (snapPending.current || frame.current % 2 === 0)) {
      const rc = ray.current;
      rc.far = 6000;
      (rc as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
      const tryFrom = (lift: number) => {
        rc.set(new THREE.Vector3(camera.position.x, camera.position.y + lift, camera.position.z), DOWN);
        return rc.intersectObject(target, true).find((h) => h.object.visible && (h.object as THREE.Mesh).isMesh);
      };
      const hit = (snapPending.current ? undefined : tryFrom(2.5)) ?? tryFrom(2000);
      if (hit) {
        const y = hit.point.y + EYE;
        if (snapPending.current) {
          camera.position.y = y;
          snapPending.current = false;
        } else {
          camera.position.y = THREE.MathUtils.lerp(camera.position.y, y, 1 - Math.exp(-dt * 14));
        }
      }
    }
  });

  return null;
}
