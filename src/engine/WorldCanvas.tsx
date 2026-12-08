import { Canvas } from '@react-three/fiber';
import { Bvh } from '@react-three/drei';
import { Suspense, useCallback } from 'react';
import type * as THREE from 'three';
import { useUsesGoogleTiles, useWorld } from '../state/store';
import { getTour } from '../tours/registry';
import type { Destination } from '../tours/types';
import { Atmosphere } from './Atmosphere';
import { GoogleTiles } from './GoogleTiles';
import { PlayerControls } from './PlayerControls';
import { Portals } from './Portals';
import { Capture360 } from './Capture360';
import { TourDirector } from './TourDirector';
import { groundTarget } from './input';

function FallbackWorld({ dest }: { dest: Destination }) {
  const Scene = dest.FallbackScene;
  const ref = useCallback((g: THREE.Group | null) => {
    groundTarget.current = g;
  }, []);
  return (
    <Bvh firstHitOnly>
      <group ref={ref}>
        <Scene key={dest.id} />
      </group>
    </Bvh>
  );
}

const MOBILE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export function WorldCanvas({ paused = false }: { paused?: boolean }) {
  const tourId = useWorld((s) => s.tourId);
  const destIndex = useWorld((s) => s.destIndex);
  const google = useUsesGoogleTiles();
  const dest = getTour(tourId).destinations[destIndex];

  return (
    <Canvas
      shadows={!MOBILE}
      frameloop={paused ? 'never' : 'always'}
      dpr={MOBILE ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: !MOBILE, powerPreference: 'high-performance' }}
      camera={{ fov: 62, near: 0.5, far: 24000, position: dest.aerial.position }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }}
    >
      <Atmosphere />
      <Suspense fallback={null}>
        {google ? <GoogleTiles dest={dest} /> : <FallbackWorld dest={dest} />}
      </Suspense>
      <Portals dest={dest} />
      <PlayerControls dest={dest} />
      <Capture360 />
      <TourDirector />
    </Canvas>
  );
}
