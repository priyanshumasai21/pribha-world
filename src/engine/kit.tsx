/**
 * Procedural building blocks for the stylized fallback world.
 * Every tour's fallback scene is assembled from these, so new countries can reuse them.
 * Frame convention matches Google 3D Tiles after reorientation: +Y up, +Z north, +X west.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useWorld } from '../state/store';
import { LIGHTING } from './lighting';

export type HeightFn = (x: number, z: number) => number;
export type ColorFn = (x: number, z: number, h: number, out: THREE.Color) => void;

/** Deterministic PRNG so every visit to a destination looks the same. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const gauss = (x: number, z: number, cx: number, cz: number, sx: number, sz = sx) =>
  Math.exp(-(((x - cx) ** 2) / (2 * sx * sx) + ((z - cz) ** 2) / (2 * sz * sz)));

/** Smooth 0→1 between a and b. */
export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------ */
/* Lighting-aware glow: windows, neon, lanterns                        */
/* ------------------------------------------------------------------ */

export function useGlow() {
  return LIGHTING[useWorld((s) => s.lighting)].glow;
}

function makeFacadeTextures() {
  const S = 256;
  const color = document.createElement('canvas');
  const glow = document.createElement('canvas');
  color.width = color.height = glow.width = glow.height = S;
  const c = color.getContext('2d')!;
  const g = glow.getContext('2d')!;
  const r = rng(7);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, S, S);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, S, S);
  // 4 columns × 4 floors per tile: each cell is 3 m × 3 m of facade.
  const cell = S / 4;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * cell + 8;
      const y = row * cell + 12;
      const w = cell - 16;
      const h = cell - 22;
      c.fillStyle = '#3b4a57';
      c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(x, y, w, 4);
      const lit = r();
      if (lit > 0.55) {
        g.fillStyle = lit > 0.85 ? '#cfe7ff' : lit > 0.6 ? '#ffd28a' : '#ffb35c';
        g.fillRect(x, y, w, h);
      }
    }
  }
  // keep the top-left pixel solid wall so roofs (UV 0,0) read as plain concrete
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 6, 6);
  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(color, true), emissive: mk(glow, true) };
}

let facadeCache: ReturnType<typeof makeFacadeTextures> | null = null;
const facade = () => (facadeCache ??= makeFacadeTextures());

/* ------------------------------------------------------------------ */
/* Terrain                                                             */
/* ------------------------------------------------------------------ */

export function Terrain({
  heightAt,
  colorAt,
  size = 5000,
  segments = 300,
}: {
  heightAt: HeightFn;
  colorAt: ColorFn;
  size?: number;
  segments?: number;
}) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, segments, segments);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      colorAt(x, z, h, col);
      colors.set([col.r, col.g, col.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [heightAt, colorAt, size, segments]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow name="walkable">
      <meshStandardMaterial vertexColors roughness={0.95} metalness={0} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Water                                                               */
/* ------------------------------------------------------------------ */

export function Water({
  x = 0,
  z = 0,
  w = 40000,
  d = 40000,
  level = 0,
  color = '#2a6f8a',
}: {
  x?: number;
  z?: number;
  w?: number;
  d?: number;
  level?: number;
  color?: string;
}) {
  return (
    <mesh position={[x, level, z]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshPhysicalMaterial color={color} roughness={0.12} metalness={0.05} clearcoat={1} clearcoatRoughness={0.1} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

export interface Lot {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** Base height (terrain height under the lot). */
  y: number;
  rot?: number;
  color: string;
  /** Optional setback crown on tall towers. */
  crown?: boolean;
}

const TILE_M = 12; // metres of facade per texture repeat

function boxForLot(l: Lot) {
  const geos: THREE.BufferGeometry[] = [];
  const add = (w: number, h: number, d: number, y0: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    // Box faces: +x, -x, +y, -y, +z, -z (4 verts each)
    for (let f = 0; f < 6; f++) {
      const isTopBottom = f === 2 || f === 3;
      const across = f < 2 ? d : w;
      for (let v = 0; v < 4; v++) {
        const i = f * 4 + v;
        if (isTopBottom) uv.setXY(i, 0.005, 0.995);
        else uv.setXY(i, (uv.getX(i) * across) / TILE_M, (uv.getY(i) * h) / TILE_M);
      }
    }
    g.translate(0, y0 + h / 2, 0);
    geos.push(g);
  };
  add(l.w, l.h, l.d, 0);
  if (l.crown && l.h > 60) {
    const ch = Math.min(18, l.h * 0.12);
    add(l.w * 0.68, ch, l.d * 0.68, l.h);
    add(1.2, ch * 1.6, 1.2, l.h + ch);
  }
  const merged = mergeGeometries(geos)!;
  geos.forEach((g) => g.dispose());
  merged.rotateY(l.rot ?? 0);
  merged.translate(l.x, l.y - 1.5, l.z);
  const n = merged.attributes.position.count;
  const colors = new Float32Array(n * 3);
  const c = new THREE.Color(l.color);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

/** Many buildings merged into a single draw call, with day/night windows. */
export function Buildings({ lots }: { lots: Lot[] }) {
  const glow = useGlow();
  const geo = useMemo(() => {
    const parts = lots.map(boxForLot);
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    return g;
  }, [lots]);
  useEffect(() => () => geo.dispose(), [geo]);
  const { map, emissive } = facade();
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial
        vertexColors
        map={map}
        emissiveMap={emissive}
        emissive="#ffffff"
        emissiveIntensity={glow * 1.1}
        roughness={0.7}
        metalness={0.1}
      />
    </mesh>
  );
}

/** Thin glowing signs fixed to building faces — only visible as light at night. */
export function NeonSigns({ lots, seed = 3 }: { lots: Lot[]; seed?: number }) {
  const glow = useGlow();
  const { geoA, geoB } = useMemo(() => {
    const r = rng(seed);
    const a: THREE.BufferGeometry[] = [];
    const b: THREE.BufferGeometry[] = [];
    for (const l of lots) {
      if (l.h < 14 || r() > 0.45) continue;
      const vertical = r() > 0.5;
      const sw = vertical ? 1.6 : Math.min(l.w * 0.7, 14);
      const sh = vertical ? Math.min(l.h * 0.5, 22) : 2.2;
      const g = new THREE.BoxGeometry(sw, sh, 0.4);
      const yOff = vertical ? 6 + sh / 2 : Math.min(l.h - 4, 8 + r() * l.h * 0.5);
      g.translate(vertical ? l.w * 0.3 : 0, yOff, l.d / 2 + 0.6);
      g.rotateY((l.rot ?? 0) + (r() > 0.5 ? Math.PI : 0));
      g.translate(l.x, l.y, l.z);
      (r() > 0.5 ? a : b).push(g);
    }
    return { geoA: a.length ? mergeGeometries(a) : null, geoB: b.length ? mergeGeometries(b) : null };
  }, [lots, seed]);
  const k = 0.25 + glow * 3.2;
  return (
    <>
      {geoA && (
        <mesh geometry={geoA}>
          <meshStandardMaterial color="#3a1030" emissive="#ff2f9a" emissiveIntensity={k} toneMapped={false} />
        </mesh>
      )}
      {geoB && (
        <mesh geometry={geoB}>
          <meshStandardMaterial color="#0c2c33" emissive="#19e3ff" emissiveIntensity={k} toneMapped={false} />
        </mesh>
      )}
    </>
  );
}

const CITY_PALETTE = ['#e9e4da', '#d8d2c8', '#c9ced3', '#b9c2c9', '#e0d6c4', '#cfc6bb', '#aeb8c0', '#efe9e1', '#9aa6ae'];

/**
 * Fill a rectangle with city blocks.
 * `heightFn` returns a target building height for a lot centre (≤ 0 means leave empty).
 */
export function generateCity(opts: {
  seed: number;
  rect: [number, number, number, number];
  heightAt: HeightFn;
  heightFn: (x: number, z: number, r: () => number) => number;
  block?: number;
  road?: number;
  rot?: number;
  palette?: string[];
  maxSlope?: number;
}): Lot[] {
  const { seed, rect, heightAt, heightFn, block = 70, road = 16, rot = 0, palette = CITY_PALETTE, maxSlope = 30 } = opts;
  const r = rng(seed);
  const lots: Lot[] = [];
  const [x0, z0, x1, z1] = rect;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  for (let bx = x0; bx < x1; bx += block + road) {
    for (let bz = z0; bz < z1; bz += block + road) {
      // subdivide the block into 2–3 × 2–3 lots
      const nx = 2 + Math.floor(r() * 2);
      const nz = 2 + Math.floor(r() * 2);
      const lw = block / nx;
      const ld = block / nz;
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          if (r() < 0.12) continue;
          let lx = bx + lw * (i + 0.5);
          let lz = bz + ld * (j + 0.5);
          // rotate the grid around the rect centre
          const dx = lx - cx;
          const dz = lz - cz;
          lx = cx + dx * cos - dz * sin;
          lz = cz + dx * sin + dz * cos;
          const h = heightFn(lx, lz, r);
          if (h <= 0) continue;
          const w = lw * (0.7 + r() * 0.22);
          const d = ld * (0.7 + r() * 0.22);
          const hs = [heightAt(lx - w / 2, lz - d / 2), heightAt(lx + w / 2, lz - d / 2), heightAt(lx - w / 2, lz + d / 2), heightAt(lx + w / 2, lz + d / 2)];
          const lo = Math.min(...hs);
          if (Math.max(...hs) - lo > maxSlope) continue;
          lots.push({
            x: lx,
            z: lz,
            w,
            d,
            h: Math.max(6, h),
            y: lo,
            rot: -rot,
            color: palette[Math.floor(r() * palette.length)],
            crown: h > 90 && r() > 0.4,
          });
        }
      }
    }
  }
  return lots;
}

/* ------------------------------------------------------------------ */
/* Trees                                                               */
/* ------------------------------------------------------------------ */

export type TreeKind = 'round' | 'pine' | 'cherry' | 'ginkgo';

export function Trees({ points, kind = 'round', scale = 1 }: { points: [number, number, number][]; kind?: TreeKind; scale?: number }) {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const r = useMemo(() => rng(points.length * 13 + kind.length), [points, kind]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const tint = new THREE.Color();
    const base = kind === 'cherry' ? '#f6b8cf' : kind === 'pine' ? '#2f5a3a' : kind === 'ginkgo' ? '#e2b53a' : '#4f7d3a';
    points.forEach(([x, y, z], i) => {
      const k = scale * (0.75 + r() * 0.6);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
      m.compose(p.set(x, y + 2 * k, z), q, s.set(k, k, k));
      trunk.current!.setMatrixAt(i, m);
      const ch = kind === 'pine' ? 6.5 : 5.2;
      m.compose(p.set(x, y + ch * k, z), q, s.set(k, k * (kind === 'pine' ? 1.4 : 0.85), k));
      crown.current!.setMatrixAt(i, m);
      tint.set(base).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.12);
      crown.current!.setColorAt(i, tint);
    });
    trunk.current!.instanceMatrix.needsUpdate = true;
    crown.current!.instanceMatrix.needsUpdate = true;
    if (crown.current!.instanceColor) crown.current!.instanceColor.needsUpdate = true;
  }, [points, kind, scale, r]);
  return (
    <>
      <instancedMesh ref={trunk} args={[undefined, undefined, points.length]} castShadow>
        <cylinderGeometry args={[0.22, 0.35, 4, 6]} />
        <meshStandardMaterial color="#5b4030" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, points.length]} castShadow receiveShadow>
        {kind === 'pine' ? <coneGeometry args={[2.6, 6, 7]} /> : <icosahedronGeometry args={[3, 1]} />}
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </>
  );
}

/** Scatter tree positions inside a rectangle, snapped to the terrain. */
export function scatter(
  seed: number,
  count: number,
  rect: [number, number, number, number],
  heightAt: HeightFn,
  keep: (x: number, z: number, h: number) => boolean = () => true,
): [number, number, number][] {
  const r = rng(seed);
  const out: [number, number, number][] = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 20) {
    const x = rect[0] + r() * (rect[2] - rect[0]);
    const z = rect[1] + r() * (rect[3] - rect[1]);
    const h = heightAt(x, z);
    if (keep(x, z, h)) out.push([x, h, z]);
  }
  return out;
}

/** Evenly spaced points along a line (for avenues of trees, lamp rows…). */
export function line(from: [number, number], to: [number, number], step: number, heightAt: HeightFn): [number, number, number][] {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = Math.max(1, Math.floor(len / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[1] + (to[1] - from[1]) * t;
    return [x, heightAt(x, z), z] as [number, number, number];
  });
}

/* ------------------------------------------------------------------ */
/* Korean architecture                                                 */
/* ------------------------------------------------------------------ */

/**
 * Hipped-and-gabled Korean roof with the signature up-swept eave corners.
 * w/d are half-extents of the eave footprint, h is ridge height, lift raises the corners.
 */
export function hanokRoofGeometry(w: number, d: number, h: number, lift = 1.6, sag = 0.5) {
  const N = 12;
  const ridge = Math.max(0.5, w - d * 0.85);
  const eave = (s: number) => lift * Math.pow(Math.abs(2 * s - 1), 2.4) - sag * (1 - Math.abs(2 * s - 1));
  const verts: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => verts.push(...a, ...b, ...c);
  // front (z = -d) and back (z = +d): ruled surfaces between eave and ridge
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const s0 = i / N;
      const s1 = (i + 1) / N;
      const e0 = [-w + 2 * w * s0, eave(s0), side * d];
      const e1 = [-w + 2 * w * s1, eave(s1), side * d];
      const r0 = [-ridge + 2 * ridge * s0, h, 0];
      const r1 = [-ridge + 2 * ridge * s1, h, 0];
      if (side < 0) {
        tri(e0, e1, r1);
        tri(e0, r1, r0);
      } else {
        tri(e1, e0, r0);
        tri(e1, r0, r1);
      }
    }
  }
  // hipped ends: fans from the ridge ends
  for (const side of [-1, 1]) {
    const apex = [side * ridge, h, 0];
    for (let i = 0; i < N; i++) {
      const s0 = i / N;
      const s1 = (i + 1) / N;
      const e0 = [side * w, eave(s0), -d + 2 * d * s0];
      const e1 = [side * w, eave(s1), -d + 2 * d * s1];
      if (side < 0) tri(e0, e1, apex);
      else tri(e1, e0, apex);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

/** A palace hall: stone platform, red columns, painted walls, one or two tiers of roof. */
export function Hanok({
  position,
  rotation = 0,
  w,
  d,
  wallH = 6,
  tiers = 1,
  platform = 2,
  roofColor = '#3d4446',
  open = false,
}: {
  position: [number, number, number];
  rotation?: number;
  w: number;
  d: number;
  wallH?: number;
  tiers?: 1 | 2;
  platform?: number;
  roofColor?: string;
  /** Gate pavilion: columns and roof only, so you can walk through. */
  open?: boolean;
}) {
  const glow = useGlow();
  const roofs = useMemo(() => {
    const list = [{ g: hanokRoofGeometry(w / 2 + 3, d / 2 + 3, Math.min(w, d) * 0.32, 1.8), y: platform + wallH }];
    if (tiers === 2)
      list.push({
        g: hanokRoofGeometry(w / 2 - 1, d / 2 - 1, Math.min(w, d) * 0.3, 1.6),
        y: platform + wallH * 2 + 1.5,
      });
    return list;
  }, [w, d, wallH, tiers, platform]);
  const cols = Math.max(3, Math.round(w / 4.5));
  const colX = Array.from({ length: cols }, (_, i) => -w / 2 + 1 + (i * (w - 2)) / (cols - 1));
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, platform / 2, 0]} castShadow receiveShadow name="walkable">
        <boxGeometry args={[w + 8, platform, d + 8]} />
        <meshStandardMaterial color="#b9b2a5" roughness={0.95} />
      </mesh>
      <mesh position={[0, platform + wallH / 2, 0]} castShadow visible={!open}>
        <boxGeometry args={[w - 1.5, wallH, d - 1.5]} />
        <meshStandardMaterial color="#d8c7a2" emissive="#ffa552" emissiveIntensity={glow * 1.1} roughness={0.9} />
      </mesh>
      {tiers === 2 && (
        <mesh position={[0, platform + wallH * 1.5 + 1, 0]} castShadow>
          <boxGeometry args={[w - 6, wallH, d - 6]} />
          <meshStandardMaterial color="#d8c7a2" roughness={0.9} />
        </mesh>
      )}
      {colX.flatMap((x) =>
        [-1, 1].map((s) => (
          <mesh key={`${x}${s}`} position={[x, platform + wallH / 2, (s * d) / 2]} castShadow>
            <cylinderGeometry args={[0.35, 0.4, wallH, 8]} />
            <meshStandardMaterial color="#9c2a1f" roughness={0.7} />
          </mesh>
        )),
      )}
      {/* dancheong band under the eaves */}
      <mesh position={[0, platform + wallH - 0.4, 0]}>
        <boxGeometry args={[w + 0.4, 0.8, d + 0.4]} />
        <meshStandardMaterial color="#2f7d6d" emissive="#3fd1b0" emissiveIntensity={glow * 0.6} roughness={0.8} />
      </mesh>
      {roofs.map((r, i) => (
        <mesh key={i} geometry={r.g} position={[0, r.y, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={roofColor} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
