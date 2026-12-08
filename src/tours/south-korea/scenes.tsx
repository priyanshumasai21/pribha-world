/**
 * Stylized fallback scenes for Tour 01: South Korea.
 * Local frame: origin = landmark at ground level, +Y up, +Z north, +X west (same as Google 3D Tiles
 * after reorientation), so camera shots work in both rendering modes.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  Buildings,
  Hanok,
  NeonSigns,
  Terrain,
  Trees,
  Water,
  gauss,
  generateCity,
  hanokRoofGeometry,
  line,
  rng,
  scatter,
  smooth,
  useGlow,
  type ColorFn,
  type HeightFn,
  type Lot,
} from '../../engine/kit';

const C = {
  forest: new THREE.Color('#3f6a3a'),
  forestDark: new THREE.Color('#2e4f2f'),
  grass: new THREE.Color('#6f9a4a'),
  city: new THREE.Color('#7d8288'),
  cityLight: new THREE.Color('#9a9c9c'),
  gravel: new THREE.Color('#c9b998'),
  sand: new THREE.Color('#e7d2a6'),
  wetSand: new THREE.Color('#b69f78'),
  seabed: new THREE.Color('#2d5c63'),
  rock: new THREE.Color('#77685a'),
  canola: new THREE.Color('#e6c53a'),
  field: new THREE.Color('#5d8a3c'),
  basalt: new THREE.Color('#3c3a38'),
};

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/* ================================================================== */
/* 1. Namsan Tower & Myeongdong                                        */
/* ================================================================== */

const namsanH: HeightFn = (x, z) =>
  -235 +
  235 * gauss(x, z, 0, 0, 560, 300) +
  40 * gauss(x, z, -500, -120, 260) +
  260 * gauss(x, z, 700, 2400, 500) +
  6 * Math.sin(x * 0.004) * Math.cos(z * 0.003) -
  14 * smooth(-1700, -2100, z);

const namsanC: ColorFn = (x, z, h, out) => {
  const forest = smooth(-215, -190, h);
  out.copy(C.city).lerp(C.cityLight, hash(Math.floor(x / 90), Math.floor(z / 90)) * 0.5);
  out.lerp(hash(x * 0.01, z * 0.01) > 0.5 ? C.forest : C.forestDark, forest);
  if (z < -1900) out.lerp(C.seabed, smooth(-1900, -2000, z));
};

function NSeoulTower() {
  const glow = useGlow();
  const white = '#ecebe6';
  const seg = [0, 1, 2, 3, 4, 5, 6];
  return (
    <group>
      <mesh position={[0, 5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[16, 18, 10, 32]} />
        <meshStandardMaterial color={white} roughness={0.6} />
      </mesh>
      <mesh position={[0, 70, 0]} castShadow>
        <cylinderGeometry args={[3.6, 5.2, 120, 24]} />
        <meshStandardMaterial color={white} roughness={0.5} />
      </mesh>
      <mesh position={[0, 132, 0]} castShadow>
        <cylinderGeometry args={[13, 10, 8, 32]} />
        <meshStandardMaterial color="#d9d8d2" roughness={0.5} />
      </mesh>
      <mesh position={[0, 142, 0]} castShadow>
        <cylinderGeometry args={[15, 15, 12, 40]} />
        <meshStandardMaterial color="#26323d" metalness={0.6} roughness={0.2} emissive="#6c7dff" emissiveIntensity={0.15 + glow * 2.4} toneMapped={glow < 0.5} />
      </mesh>
      <mesh position={[0, 150, 0]} castShadow>
        <cylinderGeometry args={[11, 15, 4, 40]} />
        <meshStandardMaterial color={white} roughness={0.5} />
      </mesh>
      {seg.map((i) => (
        <mesh key={i} position={[0, 156 + i * 11.5, 0]} castShadow>
          <cylinderGeometry args={[1.8 - i * 0.18, 2 - i * 0.18, 11.5, 12]} />
          <meshStandardMaterial
            color={i % 2 ? white : '#c8352b'}
            emissive={i % 2 ? '#000000' : '#ff2a1a'}
            emissiveIntensity={glow * 1.5}
            roughness={0.5}
          />
        </mesh>
      ))}
      <mesh position={[0, 238, 0]}>
        <sphereGeometry args={[0.9, 12, 12]} />
        <meshStandardMaterial color="#ff3b2f" emissive="#ff3b2f" emissiveIntensity={1 + glow * 4} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Myeongdong-gil at street level: food carts with glowing awnings and shop neon facing the lane. */
function MyeongdongStreet({ lots }: { lots: Lot[] }) {
  const glow = useGlow();
  const { carts, signs } = useMemo(() => {
    const r = rng(77);
    const carts: { x: number; z: number; c: string; y: number }[] = [];
    const signs: { x: number; z: number; y: number; h: number; c: string; side: number }[] = [];
    const awn = ['#e5533d', '#f0c05a', '#2f9e8f', '#e0e0e0', '#c43d7a'];
    const neon = ['#ff2f9a', '#19e3ff', '#ffe14a', '#7cff6b', '#ff7a2f', '#b45bff'];
    for (let z = 1120; z < 1720; z += 13) {
      const side = (Math.round(z / 13) % 2 ? 1 : -1) as 1 | -1;
      const x = 280 + side * 5.5;
      carts.push({ x, z: z + r() * 4, c: awn[Math.floor(r() * awn.length)], y: namsanH(x, z) });
    }
    // signs hang on the street-facing walls of real buildings along the lane
    for (const l of lots) {
      const dx = l.x - 280;
      if (Math.abs(dx) > 60 || l.z < 1090 || l.z > 1760) continue;
      const side = dx > 0 ? 1 : -1;
      const x = l.x - side * (l.w / 2 + 0.25);
      const n = 1 + Math.floor(r() * 2);
      for (let k = 0; k < n; k++) {
        const h = Math.min(l.h - 4, 3 + r() * 8);
        if (h < 2) continue;
        signs.push({ x, z: l.z + (r() - 0.5) * l.d * 0.6, y: l.y + 3 + r() * Math.max(0, l.h - h - 5), h, c: neon[Math.floor(r() * neon.length)], side });
      }
    }
    return { carts, signs };
  }, [lots]);
  return (
    <group>
      {carts.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[1.6, 1.1, 2.6]} />
            <meshStandardMaterial color="#d9d4cc" roughness={0.6} />
          </mesh>
          <mesh position={[0, 2.2, 0]} rotation-z={0.12} castShadow>
            <boxGeometry args={[2.4, 0.12, 3.2]} />
            <meshStandardMaterial color={c.c} emissive={c.c} emissiveIntensity={0.1 + glow * 0.9} roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[1.7, 0.08, 2.7]} />
            <meshStandardMaterial color="#ffd27a" emissive="#ffc561" emissiveIntensity={0.3 + glow * 3} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {signs.map((s, i) => (
        <mesh key={i} position={[s.x, s.y + s.h / 2, s.z]} rotation-y={s.side > 0 ? Math.PI / 2 : -Math.PI / 2}>
          <boxGeometry args={[1.4, s.h, 0.3]} />
          <meshStandardMaterial color="#20121c" emissive={s.c} emissiveIntensity={0.2 + glow * 3.4} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function NamsanScene() {
  const lots = useMemo(() => {
    const myeong = (x: number, z: number) => x > -150 && x < 750 && z > 1050 && z < 1750;
    return generateCity({
      seed: 11,
      rect: [-1700, -1750, 1700, 2000],
      heightAt: namsanH,
      block: 84,
      road: 18,
      heightFn: (x, z, r) => {
        const h = namsanH(x, z);
        if (h > -205) return 0; // forest on Namsan
        if (Math.abs(x - 280) < 14 && z > 900 && z < 1800) return 0; // Myeongdong-gil corridor
        if (myeong(x, z)) return 14 + r() * 30;
        if (z > 1500) return 30 + r() * r() * 150; // downtown towers
        if (z < -900) return 18 + r() * 55; // Yongsan / Itaewon
        return 10 + r() * r() * 70;
      },
    });
  }, []);
  const pines = useMemo(() => scatter(21, 1400, [-1100, -700, 1100, 700], namsanH, (x, z, h) => h > -200 && Math.hypot(x, z) > 30), []);
  return (
    <group>
      <Terrain heightAt={namsanH} colorAt={namsanC} />
      <Water level={-243} z={-2600} w={6000} d={1200} color="#3f7d8f" />
      <Buildings lots={lots} />
      <NeonSigns lots={lots} />
      <Trees points={pines} kind="pine" scale={1.3} />
      <MyeongdongStreet lots={lots} />
      <NSeoulTower />
    </group>
  );
}

/* ================================================================== */
/* 2. Gyeongbokgung Palace                                             */
/* ================================================================== */

const PAL = { x0: -250, x1: 250, z0: -415, z1: 330 };
const inPalace = (x: number, z: number, pad = 0) => x > PAL.x0 - pad && x < PAL.x1 + pad && z > PAL.z0 - pad && z < PAL.z1 + pad;

const gyeongH: HeightFn = (x, z) =>
  320 * gauss(x, z, 0, 1550, 520, 380) +
  280 * gauss(x, z, 1500, 700, 380) +
  30 * smooth(300, 1200, z) * (inPalace(x, z) ? 0 : 1) +
  -2 * smooth(-200, -1600, z);

const gyeongC: ColorFn = (x, z, h, out) => {
  out.copy(C.city).lerp(C.cityLight, hash(Math.floor(x / 80), Math.floor(z / 80)) * 0.5);
  if (inPalace(x, z)) {
    const axis = Math.abs(x) < 95 && z < 75;
    out.copy(!axis && hash(Math.floor(x / 34), Math.floor(z / 34)) > 0.45 ? C.grass : C.gravel);
  }
  if (Math.abs(x) < 70 && z < -430) out.set(Math.abs(x) < 24 ? '#c9c2b4' : '#5f6469');
  if (x > -110 && x < 30 && z < -1430 && z > -1570) out.copy(C.grass); // Seoul Plaza lawn
  if (x > 60 && x < 330 && z < -1440 && z > -1660) out.copy(C.gravel); // Deoksugung
  if (x > 40 && x < 440 && z < -1660 && z > -1700) out.set('#a89a86'); // stone wall road
  out.lerp(C.forest, smooth(45, 90, h));
};

function PalaceWalls() {
  const wall = (x: number, z: number, w: number, d: number) => (
    <group key={`${x}${z}`} position={[x, 0, z]}>
      <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 5.2, d]} />
        <meshStandardMaterial color="#b0704f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 5.5, 0]} castShadow>
        <boxGeometry args={[w + 1, 0.8, d + 1]} />
        <meshStandardMaterial color="#3d4446" roughness={0.8} />
      </mesh>
    </group>
  );
  const W = PAL.x1 - PAL.x0;
  const D = PAL.z1 - PAL.z0;
  return (
    <>
      {wall(-140, PAL.z0, 220, 2)}
      {wall(140, PAL.z0, 220, 2)}
      {wall(0, PAL.z1, W, 2)}
      {wall(PAL.x0, (PAL.z0 + PAL.z1) / 2, 2, D)}
      {wall(PAL.x1, (PAL.z0 + PAL.z1) / 2, 2, D)}
    </>
  );
}

function Gwanghwamun() {
  return (
    <group position={[0, 0, PAL.z0]}>
      {/* granite base with a walk-through central arch */}
      {[-11.5, 11.5].map((x) => (
        <mesh key={x} position={[x, 4.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[17, 9, 16]} />
          <meshStandardMaterial color="#c4bdb0" roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 7.25, 0]} castShadow>
        <boxGeometry args={[6, 3.5, 16]} />
        <meshStandardMaterial color="#c4bdb0" roughness={0.95} />
      </mesh>
      {[-11, 11].map((x) => (
        <mesh key={x} position={[x, 3, 0]}>
          <boxGeometry args={[4.6, 6, 16.4]} />
          <meshStandardMaterial color="#2a2522" roughness={1} />
        </mesh>
      ))}
      <Hanok position={[0, 9, 0]} w={26} d={11} wallH={4.5} tiers={2} platform={0.4} />
    </group>
  );
}

function HanokVillage({ rect, seed, count }: { rect: [number, number, number, number]; seed: number; count: number }) {
  const { bodies, roofs } = useMemo(() => {
    const pts = scatter(seed, count, rect, gyeongH, (x, z) => !inPalace(x, z, 40));
    const r = rng(seed);
    const body: THREE.BufferGeometry[] = [];
    const roof: THREE.BufferGeometry[] = [];
    const base = hanokRoofGeometry(6.5, 4.5, 3, 0.8, 0.25);
    for (const [x, y, z] of pts) {
      const rot = Math.round(r() * 3) * (Math.PI / 2) + (r() - 0.5) * 0.1;
      const b = new THREE.BoxGeometry(11, 3.2, 7);
      b.translate(0, 1.6, 0);
      b.rotateY(rot);
      b.translate(x, y, z);
      body.push(b);
      const rf = base.clone();
      rf.translate(0, 3.2, 0);
      rf.rotateY(rot);
      rf.translate(x, y, z);
      roof.push(rf);
    }
    return { bodies: mergeGeometries(body), roofs: mergeGeometries(roof) };
  }, [rect, seed, count]);
  const glow = useGlow();
  return (
    <>
      <mesh geometry={bodies} castShadow receiveShadow>
        <meshStandardMaterial color="#e6dccb" emissive="#ffb560" emissiveIntensity={glow * 0.5} roughness={0.9} />
      </mesh>
      <mesh geometry={roofs} castShadow>
        <meshStandardMaterial color="#454b4d" roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

/** King Sejong (seated, gilded) and Admiral Yi Sun-sin (standing, bronze) on Gwanghwamun Square. */
function Statues() {
  const gold = <meshStandardMaterial color="#d8a83c" metalness={0.85} roughness={0.28} />;
  const bronze = <meshStandardMaterial color="#3d4a43" metalness={0.6} roughness={0.45} />;
  const stone = <meshStandardMaterial color="#b9b3a8" roughness={0.9} />;
  return (
    <>
      <group position={[0, 0, -770]} rotation-y={Math.PI}>
        <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[10, 3, 8]} />
          {stone}
        </mesh>
        <mesh position={[0, 4.2, 0.4]} castShadow>
          <boxGeometry args={[4.4, 2.6, 3.4]} />
          {gold}
        </mesh>
        <mesh position={[0, 6.4, -0.6]} castShadow>
          <boxGeometry args={[3.2, 3.6, 2.2]} />
          {gold}
        </mesh>
        <mesh position={[0, 8.9, -0.4]} castShadow>
          <sphereGeometry args={[0.95, 20, 16]} />
          {gold}
        </mesh>
        <mesh position={[0, 9.9, -0.4]} castShadow>
          <cylinderGeometry args={[0.6, 0.75, 0.9, 16]} />
          {gold}
        </mesh>
      </group>
      <group position={[0, 0, -1010]} rotation-y={Math.PI}>
        <mesh position={[0, 5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5, 10, 5]} />
          {stone}
        </mesh>
        <mesh position={[0, 13.2, 0]} castShadow>
          <cylinderGeometry args={[1.1, 1.7, 6.4, 12]} />
          {bronze}
        </mesh>
        <mesh position={[0, 17.2, 0]} castShadow>
          <sphereGeometry args={[0.9, 16, 12]} />
          {bronze}
        </mesh>
        <mesh position={[1.4, 13.5, 0.6]} rotation-z={0.15} castShadow>
          <boxGeometry args={[0.25, 6.5, 0.25]} />
          {bronze}
        </mesh>
      </group>
      {/* fountain jets in front of Admiral Yi */}
      <Water x={0} z={-1050} w={26} d={30} level={0.25} color="#3d7f93" />
    </>
  );
}

/** Deoksugung: Daehanmun gate on Sejong-daero, Junghwajeon hall, the Western-style Seokjojeon, the stone wall road and the royal guard. */
function Deoksugung() {
  const glow = useGlow();
  const ginkgo = useMemo(
    () => [...line([70, -1690], [430, -1700], 12, gyeongH), ...line([70, -1668], [430, -1678], 14, gyeongH)],
    [],
  );
  const wall = (x: number, z: number, w: number, d: number) => (
    <group key={`${x},${z}`} position={[x, 0, z]}>
      <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 4.4, d]} />
        <meshStandardMaterial color="#9c8f7f" roughness={0.95} />
      </mesh>
      <mesh position={[0, 4.7, 0]} castShadow>
        <boxGeometry args={[w + 0.8, 0.7, d + 0.8]} />
        <meshStandardMaterial color="#3d4446" roughness={0.85} />
      </mesh>
    </group>
  );
  return (
    <group>
      {wall(60, -1490, 2, 100)}
      {wall(60, -1625, 2, 70)}
      {wall(195, -1660, 270, 2)}
      {wall(330, -1550, 2, 220)}
      {wall(195, -1440, 270, 2)}
      {/* Daehanmun faces east onto Sejong-daero */}
      <Hanok position={[60, 0, -1550]} rotation={Math.PI / 2} w={18} d={8} wallH={5} platform={0.5} open />
      <Hanok position={[190, 0, -1545]} w={26} d={15} wallH={6} tiers={2} platform={2.5} />
      <Hanok position={[150, 0, -1610]} w={18} d={10} wallH={4.5} platform={1} />
      <group position={[260, 0, -1480]}>
        <mesh position={[0, 9, 0]} castShadow receiveShadow>
          <boxGeometry args={[46, 18, 24]} />
          <meshStandardMaterial color="#e8e2d4" emissive="#ffe2b0" emissiveIntensity={glow * 0.6} roughness={0.7} />
        </mesh>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} position={[-18 + i * 4, 8, -13]} castShadow>
            <cylinderGeometry args={[0.7, 0.8, 14, 12]} />
            <meshStandardMaterial color="#f2ede2" roughness={0.6} />
          </mesh>
        ))}
        <mesh position={[0, 19.5, -12.5]} rotation-z={Math.PI / 4} scale={[1, 1, 1]}>
          <boxGeometry args={[12, 12, 1.2]} />
          <meshStandardMaterial color="#efe9dc" roughness={0.7} />
        </mesh>
      </group>
      <RoyalGuards />
      <Trees points={ginkgo} kind="ginkgo" scale={1.25} />
    </group>
  );
}

const GUARD_COLORS = ['#c8352b', '#1f4fa0', '#e0b02a', '#2f7d4a', '#c8352b', '#1f4fa0'];

function RoyalGuards() {
  const r = useMemo(() => rng(88), []);
  const people = useMemo(() => {
    const list: { x: number; z: number; c: string; flag: boolean }[] = [];
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 9; i++) list.push({ x: 38 - row * 5, z: -1568 + i * 4.5, c: GUARD_COLORS[(i + row) % GUARD_COLORS.length], flag: i % 3 === 0 && row === 1 });
    return list;
  }, []);
  return (
    <group>
      {people.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation-y={-Math.PI / 2 + (r() - 0.5) * 0.1}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.45, 1.7, 10]} />
            <meshStandardMaterial color={p.c} roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.88, 0]} castShadow>
            <sphereGeometry args={[0.2, 12, 10]} />
            <meshStandardMaterial color="#e2b99a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.08, 0]}>
            <cylinderGeometry args={[0.5, 0.5, 0.04, 16]} />
            <meshStandardMaterial color="#141414" />
          </mesh>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.16, 0.2, 0.25, 12]} />
            <meshStandardMaterial color="#141414" />
          </mesh>
          {p.flag && (
            <>
              <mesh position={[0.4, 2.4, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 4.8, 6]} />
                <meshStandardMaterial color="#5b4030" />
              </mesh>
              <mesh position={[0.4, 4, 0.7]}>
                <boxGeometry args={[0.04, 1.6, 1.3]} />
                <meshStandardMaterial color={GUARD_COLORS[(i + 2) % 4]} side={THREE.DoubleSide} />
              </mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
}

export function GyeongbokgungScene() {
  const lots = useMemo(
    () =>
      generateCity({
        seed: 22,
        rect: [-1700, -1700, 1700, 900],
        heightAt: gyeongH,
        block: 84,
        road: 20,
        heightFn: (x, z, r) => {
          if (inPalace(x, z, 60)) return 0;
          if (x > -140 && x < 70 && z < -1390 && z > -1590) return 0; // Seoul Plaza
          if (x > 30 && x < 440 && z < -1400 && z > -1720) return 0; // Deoksugung + stone wall road
          if (Math.abs(x) < 80 && z < -400) return 0; // Sejong-daero & Gwanghwamun Square
          if (gyeongH(x, z) > 45) return 0;
          if (z > -350 && Math.abs(x) < 900) return 0; // Bukchon / Seochon hanok areas
          if (z < -500 && Math.abs(x) < 600) return 30 + r() * 80; // Gwanghwamun offices
          return 12 + r() * r() * 70;
        },
      }),
    [],
  );
  const pines = useMemo(
    () =>
      [
        ...scatter(31, 900, [-1700, 600, 1700, 2400], gyeongH, (_x, _z, h) => h > 50),
        ...scatter(32, 520, [PAL.x0 + 8, PAL.z0 + 20, PAL.x1 - 8, PAL.z1 - 8], gyeongH, (x, z) =>
          Math.hypot(x - 170, z - 120) > 75 && !(Math.abs(x) < 95 && z < 300) && hash(Math.floor(x / 34), Math.floor(z / 34)) > 0.45,
        ),
      ],
    [],
  );
  const ginkgo = useMemo(() => [...line([-60, -470], [-60, -1500], 18, gyeongH), ...line([60, -470], [60, -1500], 18, gyeongH)], []);
  return (
    <group>
      <Terrain heightAt={gyeongH} colorAt={gyeongC} />
      <Buildings lots={lots} />
      <NeonSigns lots={lots} seed={5} />
      <PalaceWalls />
      <Gwanghwamun />
      <Hanok position={[0, 0, -200]} w={24} d={10} wallH={5} platform={0.4} open />
      {/* Geunjeongjeon throne hall on its two-tier stone terrace */}
      <mesh position={[0, 1, 0]} receiveShadow name="walkable">
        <boxGeometry args={[60, 2, 46]} />
        <meshStandardMaterial color="#bdb5a7" roughness={0.95} />
      </mesh>
      <Hanok position={[0, 2, 0]} w={32} d={20} wallH={7} tiers={2} platform={2} />
      {/* cloister corridors round the throne-hall courtyard */}
      <Hanok position={[-41.5, 0, -92]} w={67} d={7} wallH={4} platform={0.6} />
      <Hanok position={[41.5, 0, -92]} w={67} d={7} wallH={4} platform={0.6} />
      <Hanok position={[0, 0, -92]} w={16} d={8} wallH={4.5} platform={0.3} open />
      <Hanok position={[0, 0, 62]} w={150} d={7} wallH={4} platform={0.6} />
      <Hanok position={[-75, 0, -15]} rotation={Math.PI / 2} w={150} d={7} wallH={4} platform={0.6} />
      <Hanok position={[75, 0, -15]} rotation={Math.PI / 2} w={150} d={7} wallH={4} platform={0.6} />
      <Hanok position={[0, 0, 110]} w={22} d={14} wallH={5.5} platform={1.5} />
      <Hanok position={[0, 0, 190]} w={28} d={14} wallH={5.5} platform={1.5} />
      <Hanok position={[0, 0, 262]} w={24} d={12} wallH={5} platform={1.2} />
      {[
        [-130, -60], [-175, 40], [-205, 150], [-160, -250], [-205, -320], [-130, 250],
        [150, -260], [205, -170], [150, -60], [210, 270], [130, 290],
      ].map(([x, z]) => (
        <Hanok key={`${x},${z}`} position={[x, 0, z]} rotation={Math.abs(x) > 180 ? Math.PI / 2 : 0} w={22} d={10} wallH={4.5} platform={1} />
      ))}
      {/* Gyeonghoeru pavilion on its lotus pond */}
      <Water x={170} z={120} w={128} d={112} level={0.3} color="#3e6f73" />
      <Hanok position={[170, 0, 120]} w={34} d={26} wallH={4.5} platform={5} roofColor="#3a4042" />
      <Statues />
      <Deoksugung />
      <HanokVillage rect={[-900, -350, -300, 700]} seed={41} count={380} />
      <HanokVillage rect={[300, -350, 900, 600]} seed={42} count={300} />
      <Trees points={pines} kind="pine" scale={1.2} />
      <Trees points={ginkgo} kind="round" scale={1.1} />
    </group>
  );
}

/* ================================================================== */
/* 3. Yeouido Han River Park                                           */
/* ================================================================== */

const riverMask = (z: number) => smooth(70, 110, z) * (1 - smooth(1120, 1160, z));
const yeouidoH: HeightFn = (x, z) => 2 - 9 * riverMask(z) + 80 * gauss(x, z, 300, 2500, 700, 300) - 5 * smooth(-1150, -1260, z);

const yeouidoC: ColorFn = (x, z, h, out) => {
  out.copy(C.city).lerp(C.cityLight, hash(Math.floor(x / 90), Math.floor(z / 90)) * 0.5);
  if (z > -10 && z < 80) out.copy(C.grass);
  if (z > 1110 && z < 1170) out.copy(C.grass);
  if (Math.abs(x) < 120 && z < -150 && z > -1100) out.copy(C.grass); // Yeouido Park
  out.lerp(C.wetSand, smooth(0, -4, h));
};

function Bridge({ x, color = '#9aa3a8' }: { x: number; color?: string }) {
  const piers = Array.from({ length: 18 }, (_, i) => 40 + i * 62);
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 13, 600]} castShadow receiveShadow name="walkable">
        <boxGeometry args={[26, 2.4, 1300]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      {piers.map((z) => (
        <mesh key={z} position={[0, 4, z]} castShadow>
          <boxGeometry args={[18, 16, 4]} />
          <meshStandardMaterial color="#8b9196" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function GoldTower({ position, h }: { position: [number, number, number]; h: number }) {
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <boxGeometry args={[46, h, 26]} />
        <meshPhysicalMaterial color="#d9a441" metalness={0.9} roughness={0.18} clearcoat={1} />
      </mesh>
      <mesh position={[0, h + 4, 0]} castShadow>
        <boxGeometry args={[30, 8, 18]} />
        <meshPhysicalMaterial color="#d9a441" metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  );
}

function GlassTower({ position, h, w = 44, d = 30 }: { position: [number, number, number]; h: number; w?: number; d?: number }) {
  const glow = useGlow();
  return (
    <mesh position={[position[0], position[1] + h / 2, position[2]]} castShadow>
      <boxGeometry args={[w, h, d]} />
      <meshPhysicalMaterial color="#5d7d93" metalness={0.7} roughness={0.12} emissive="#9fc6ff" emissiveIntensity={glow * 0.35} />
    </mesh>
  );
}

export function YeouidoScene() {
  const lots = useMemo(
    () => [
      ...generateCity({
        seed: 33,
        rect: [-1700, -1150, 1700, -130],
        heightAt: yeouidoH,
        block: 90,
        road: 22,
        heightFn: (x, _z, r) => {
          if (Math.abs(x) < 130) return 0;
          if (x > 100 && x < 900) return 60 + r() * 130;
          return 25 + r() * 70;
        },
      }),
      ...generateCity({
        seed: 34,
        rect: [-2000, 1200, 2000, 2300],
        heightAt: yeouidoH,
        block: 100,
        road: 20,
        heightFn: (_x, _z, r) => 20 + r() * 55,
      }),
    ],
    [],
  );
  const cherries = useMemo(
    () => [...line([-1600, 22], [1600, 22], 11, yeouidoH), ...line([-1600, 52], [1600, 52], 13, yeouidoH)],
    [],
  );
  const parkTrees = useMemo(() => scatter(51, 260, [-110, -1080, 110, -170], yeouidoH), []);
  return (
    <group>
      <Terrain heightAt={yeouidoH} colorAt={yeouidoC} />
      <Water level={-1.2} z={615} w={6000} d={1090} color="#2f6d80" />
      <Water level={-1.6} z={-1300} w={6000} d={120} color="#2f6d80" />
      <Buildings lots={lots} />
      <NeonSigns lots={lots} seed={9} />
      <GoldTower position={[-560, 2, -950]} h={250} />
      <GlassTower position={[260, 2, -420]} h={333} w={50} d={34} />
      <GlassTower position={[560, 2, -320]} h={280} w={46} d={46} />
      <GlassTower position={[420, 2, -620]} h={250} w={38} d={38} />
      <Bridge x={-900} />
      <Bridge x={950} color="#c4c9cc" />
      <Trees points={cherries} kind="cherry" scale={1.15} />
      <Trees points={parkTrees} kind="round" />
    </group>
  );
}

/* ================================================================== */
/* 4. Haeundae Beach, Busan                                            */
/* ================================================================== */

const shore = (x: number) => -60 + 0.00009 * x * x;
const haeundaeH: HeightFn = (x, z) => {
  const s = shore(x);
  const land = smooth(s - 30, s + 90, z);
  return (
    -9 + 11 * land + 6 * smooth(s + 90, s + 400, z) +
    90 * gauss(x, z, -1050, -60, 230) +
    45 * gauss(x, z, 950, -170, 140) +
    560 * gauss(x, z, -1500, 2400, 650) +
    200 * gauss(x, z, 700, 2000, 500)
  );
};
const haeundaeC: ColorFn = (x, z, h, out) => {
  const s = shore(x);
  out.copy(C.city).lerp(C.cityLight, hash(Math.floor(x / 90), Math.floor(z / 90)) * 0.5);
  if (z < s + 95 && Math.abs(x) < 900) out.copy(C.sand).lerp(C.wetSand, smooth(s + 15, s - 20, z));
  if (h < -1) out.copy(C.seabed);
  out.lerp(C.forest, smooth(30, 70, h));
};

function LCT() {
  const glow = useGlow();
  const towers: [number, number, number][] = [
    [-780, 150, 411],
    [-720, 230, 339],
    [-860, 230, 333],
  ];
  return (
    <>
      {towers.map(([x, z, h]) => (
        <group key={x} position={[x, haeundaeH(x, z), z]}>
          <mesh position={[0, h / 2, 0]} castShadow>
            <cylinderGeometry args={[19, 24, h, 6]} />
            <meshPhysicalMaterial color="#6e8798" metalness={0.75} roughness={0.12} emissive="#a6d1ff" emissiveIntensity={glow * 0.4} />
          </mesh>
          <mesh position={[0, h + 10, 0]} castShadow>
            <coneGeometry args={[19, 22, 6]} />
            <meshPhysicalMaterial color="#8aa3b3" metalness={0.8} roughness={0.15} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export function HaeundaeScene() {
  const lots = useMemo(
    () =>
      generateCity({
        seed: 44,
        rect: [-1500, 40, 1800, 1900],
        heightAt: haeundaeH,
        block: 80,
        road: 20,
        heightFn: (x, z, r) => {
          const s = shore(x);
          if (z < s + 110) return 0;
          if (haeundaeH(x, z) > 30) return 0;
          if (Math.hypot(x + 790, z - 190) < 140) return 0; // LCT site
          if (x > 1150) return 120 + r() * 170; // Marine City
          if (z < s + 300) return 35 + r() * 110; // beachfront hotels
          return 15 + r() * r() * 70;
        },
      }),
    [],
  );
  const palms = useMemo(() => line([-850, shore(-850) + 105], [850, shore(850) + 105], 16, haeundaeH).map(([x]) => [x, haeundaeH(x, shore(x) + 105), shore(x) + 105] as [number, number, number]), []);
  const pines = useMemo(
    () => [
      ...scatter(61, 300, [-1350, -300, -750, 150], haeundaeH, (_x, _z, h) => h > 15),
      ...scatter(62, 160, [800, -330, 1100, -20], haeundaeH, (_x, _z, h) => h > 8),
      ...scatter(63, 800, [-2400, 1600, 1500, 2500], haeundaeH, (_x, _z, h) => h > 40),
    ],
    [],
  );
  return (
    <group>
      <Terrain heightAt={haeundaeH} colorAt={haeundaeC} />
      <Water level={0} color="#2a6f86" />
      <Buildings lots={lots} />
      <NeonSigns lots={lots} seed={13} />
      <LCT />
      <Trees points={palms} kind="round" scale={1.05} />
      <Trees points={pines} kind="pine" scale={1.2} />
    </group>
  );
}

/* ================================================================== */
/* 5. Seongsan Ilchulbong, Jeju                                        */
/* ================================================================== */

const coneH = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  const a = Math.atan2(z, x);
  const rim = 178 + 10 * Math.sin(a * 9) + 6 * Math.sin(a * 23);
  if (r < 255) return 88 + (rim - 88) * Math.pow(r / 255, 5);
  if (r < 300) return rim;
  // west (+X) side slopes gently down to the village; other sides are sea cliffs
  const westness = smooth(0.2, 0.9, Math.cos(a));
  const fall = THREE.MathUtils.lerp(1.7, 0.75, westness);
  return rim - (r - 300) * fall;
};
const jejuLand = (x: number, z: number) => smooth(420, 650, x) * (1 - smooth(900, 1300, Math.abs(z + 100)));
const seongsanH: HeightFn = (x, z) => Math.max(coneH(x, z), -10 + 18 * jejuLand(x, z) + 30 * gauss(x, z, 2200, 400, 400));

const seongsanC: ColorFn = (x, z, h, out) => {
  const r = Math.hypot(x, z);
  const a = Math.atan2(z, x);
  if (r < 310) out.copy(C.grass).lerp(C.forestDark, smooth(255, 300, r) * 0.6);
  else if (h > 5 && Math.cos(a) < 0.35 && r < 600) out.copy(C.rock);
  else if (h > 2 && x < 520) out.copy(C.grass).lerp(C.field, smooth(300, 520, x));
  else if (h > 2) {
    const k = hash(Math.floor(x / 45), Math.floor(z / 45));
    out.copy(k > 0.62 ? C.canola : C.field).lerp(C.grass, k < 0.2 ? 0.5 : 0);
  } else out.copy(C.basalt).lerp(C.seabed, smooth(1, -6, h));
};

export function SeongsanScene() {
  const lots = useMemo(
    () =>
      generateCity({
        seed: 55,
        rect: [560, -650, 1600, 350],
        heightAt: seongsanH,
        block: 60,
        road: 16,
        maxSlope: 6,
        palette: ['#f3efe6', '#e8e2d6', '#d7e3ea', '#f0e2cf', '#dfe8dc'],
        heightFn: (_x, _z, r) => (r() < 0.45 ? 0 : 5 + r() * 8),
      }).filter((l) => l.y > 1),
    [],
  );
  const shrubs = useMemo(() => scatter(71, 500, [-300, -300, 300, 300], seongsanH, (x, z) => Math.hypot(x, z) > 240 && Math.hypot(x, z) < 300), []);
  const pines = useMemo(() => scatter(72, 300, [300, -700, 1600, 400], seongsanH, (_x, _z, h) => h > 3), []);
  return (
    <group>
      <Terrain heightAt={seongsanH} colorAt={seongsanC} segments={340} />
      <Water level={0} color="#1f6f8a" />
      <Buildings lots={lots} />
      <Trees points={shrubs} kind="round" scale={0.7} />
      <Trees points={pines} kind="pine" scale={1.1} />
    </group>
  );
}

