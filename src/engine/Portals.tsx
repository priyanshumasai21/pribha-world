import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { usePanos, type Panorama } from '../state/panoramas';
import { useWorld } from '../state/store';
import type { Destination } from '../tours/types';
import { groundTarget } from './input';

const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * Each 360° photo saved to a destination becomes a portal near the street drop point:
 * a glowing ring around a crystal sphere wrapped in the photo, with a light beam visible from the air.
 * Click it, or walk into it, to step inside the photo.
 */
export function Portals({ dest }: { dest: Destination }) {
  const items = usePanos((s) => s.items);
  const list = useMemo(() => items.filter((p) => p.destId === dest.id).slice(0, 12), [items, dest.id]);
  const [sx, , sz] = dest.street.position;
  const [lx, , lz] = dest.street.lookAt;
  const base = Math.atan2(lx - sx, lz - sz);
  return (
    <>
      {list.map((p, i) => {
        // fan out in front of the walker: 14 m ahead, alternating left/right
        const side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const a = base + side * 0.55;
        const r = 14 + Math.abs(side) * 2;
        return <Portal key={p.id} pano={p} x={sx + Math.sin(a) * r} z={sz + Math.cos(a) * r} fallbackY={dest.street.position[1] - 1.7} />;
      })}
    </>
  );
}

function Portal({ pano, x, z, fallbackY }: { pano: Panorama; x: number; z: number; fallbackY: number }) {
  const url = usePanos((s) => s.urls[pano.id]?.thumb);
  const openViewer = usePanos((s) => s.openViewer);
  const mode = useWorld((s) => s.mode);
  const group = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const [hover, setHover] = useState(false);
  const y = useRef<number | null>(null);
  const inside = useRef(true); // don't trigger on spawn
  const ray = useMemo(() => new THREE.Raycaster(), []);

  useEffect(() => {
    if (!url) return;
    let live = true;
    new THREE.TextureLoader().load(url, (t) => {
      if (!live) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      setTex(t);
    });
    return () => {
      live = false;
    };
  }, [url]);
  useEffect(() => () => tex?.dispose(), [tex]);

  useFrame(({ camera, clock }) => {
    const g = group.current;
    if (!g) return;
    // settle on the ground once the scene (or Google tiles) is there
    if (y.current === null || clock.elapsedTime % 2 < 0.02) {
      const t = groundTarget.current;
      if (t) {
        ray.set(new THREE.Vector3(x, (y.current ?? fallbackY) + 2000, z), DOWN);
        const hit = ray.intersectObject(t, true)[0];
        if (hit) y.current = hit.point.y;
      }
    }
    g.position.set(x, (y.current ?? fallbackY) + 2.4, z);
    const t = clock.elapsedTime;
    if (orb.current) orb.current.rotation.y = t * 0.25;
    if (ring.current) {
      ring.current.rotation.z = t * 0.6;
      ring.current.lookAt(camera.position.x, ring.current.getWorldPosition(new THREE.Vector3()).y, camera.position.z);
    }
    g.position.y += Math.sin(t * 1.3) * 0.12;
    // walk-in trigger
    if (mode === 'walk') {
      const d = Math.hypot(camera.position.x - x, camera.position.z - z);
      if (d < 2.2 && !inside.current) {
        inside.current = true;
        openViewer({ kind: 'photo', id: pano.id });
      } else if (d > 4) inside.current = false;
    }
  });

  return (
    <group ref={group}>
      <mesh
        ref={orb}
        onClick={(e) => {
          e.stopPropagation();
          openViewer({ kind: 'photo', id: pano.id });
        }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
        scale={hover ? 1.12 : 1}
      >
        <sphereGeometry args={[1.5, 48, 32]} />
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.75} roughness={0.15} metalness={0.1} />
      </mesh>
      <mesh ref={ring}>
        <torusGeometry args={[2.1, 0.09, 12, 96, Math.PI * 1.7]} />
        <meshBasicMaterial color="#f0c05a" toneMapped={false} />
      </mesh>
      <mesh position={[0, 60, 0]}>
        <cylinderGeometry args={[0.35, 1.2, 120, 16, 1, true]} />
        <meshBasicMaterial color="#f0c05a" transparent opacity={0.1} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <pointLight color="#ffd28a" intensity={30} distance={14} />
      <Html position={[0, 2.9, 0]} center distanceFactor={22} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div className="glass-dark whitespace-nowrap rounded-full px-3 py-1 text-[13px]">
          <span className="text-gold">360°</span> {pano.name}
        </div>
      </Html>
    </group>
  );
}
