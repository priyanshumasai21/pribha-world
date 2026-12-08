import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Sky, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { LIGHTING } from './lighting';
import { useWorld } from '../state/store';

/** Sky, fog, sun & hemisphere light, rain — all driven by the active lighting preset. */
export function Atmosphere() {
  const id = useWorld((s) => s.lighting);
  const p = LIGHTING[id];
  const { scene, gl } = useThree();

  const sunDir = useMemo(() => {
    const el = THREE.MathUtils.degToRad(p.sunElevation);
    const az = THREE.MathUtils.degToRad(p.sunAzimuth);
    return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  }, [p.sunElevation, p.sunAzimuth]);

  useEffect(() => {
    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    scene.background = p.background ? new THREE.Color(p.background) : null;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = p.exposure;
  }, [p, scene, gl]);

  // Keep the shadow-casting sun near the camera so shadows stay crisp wherever you roam.
  const sun = useRef<THREE.DirectionalLight>(null);
  const lightDir = useMemo(() => (sunDir.y < 0.15 ? sunDir.clone().setY(0.35).normalize() : sunDir), [sunDir]);
  useFrame(({ camera }) => {
    const l = sun.current;
    if (!l) return;
    l.target.position.set(camera.position.x, 0, camera.position.z);
    l.position.copy(l.target.position).addScaledVector(lightDir, 600);
    l.target.updateMatrixWorld();
  });

  return (
    <>
      {/* image-based lighting baked from the current sky, so glass and water pick up reflections */}
      <Environment key={id} frames={1} resolution={matchMedia('(pointer: coarse)').matches ? 32 : 128}>
        {p.background ? (
          <>
            <color attach="background" args={[p.background]} />
            <hemisphereLight args={[p.skyColor, p.groundColor, 1]} />
          </>
        ) : (
          <Sky sunPosition={sunDir.clone().multiplyScalar(1000)} turbidity={p.turbidity} rayleigh={p.rayleigh} />
        )}
      </Environment>
      {!p.background && (
        <Sky
          distance={45000}
          sunPosition={sunDir.clone().multiplyScalar(1000)}
          turbidity={p.turbidity}
          rayleigh={p.rayleigh}
          mieCoefficient={0.006}
          mieDirectionalG={0.86}
        />
      )}
      {p.stars && <Stars radius={4000} depth={800} count={4000} factor={60} fade speed={0.4} />}
      <hemisphereLight args={[p.skyColor, p.groundColor, p.hemiIntensity]} />
      <directionalLight
        ref={sun}
        color={p.sunColor}
        intensity={p.sunIntensity}
        castShadow={p.sunIntensity > 1}
        shadow-mapSize={matchMedia('(pointer: coarse)').matches ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-220}
        shadow-camera-right={220}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
        shadow-camera-far={1400}
        shadow-bias={-0.0004}
      />
      {p.rain && <Rain />}
    </>
  );
}

const DROPS = 5000;
const BOX = 140;

/** Streaked rain that follows the camera. */
function Rain() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(DROPS * 6);
    for (let i = 0; i < DROPS; i++) {
      const x = (Math.random() - 0.5) * BOX;
      const y = Math.random() * BOX;
      const z = (Math.random() - 0.5) * BOX;
      pos.set([x, y, z, x - 0.12, y - 1.6, z + 0.05], i * 6);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  const ref = useRef<THREE.LineSegments>(null);
  useFrame(({ camera }, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    const fall = 46 * Math.min(dt, 0.05);
    for (let i = 0; i < DROPS; i++) {
      const o = i * 6;
      arr[o + 1] -= fall;
      arr[o + 4] -= fall;
      if (arr[o + 4] < 0) {
        arr[o + 1] += BOX;
        arr[o + 4] += BOX;
      }
    }
    a.needsUpdate = true;
    ref.current?.position.set(camera.position.x, camera.position.y - BOX * 0.55, camera.position.z);
  });
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#c9d7e2" transparent opacity={0.38} fog={false} />
    </lineSegments>
  );
}
