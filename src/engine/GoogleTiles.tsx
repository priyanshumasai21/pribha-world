import { useEffect, useMemo, useRef } from 'react';
import { TilesAttributionOverlay, TilesPlugin, TilesRenderer } from '3d-tiles-renderer/r3f';
import {
  GLTFExtensionsPlugin,
  GoogleCloudAuthPlugin,
  ReorientationPlugin,
  TileCompressionPlugin,
  TilesFadePlugin,
} from '3d-tiles-renderer/plugins';
import type { TilesRenderer as TilesRendererImpl } from '3d-tiles-renderer/three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as THREE from 'three';
import { useWorld } from '../state/store';
import type { Destination } from '../tours/types';
import { groundTarget } from './input';

const ROOT_URL = 'https://tile.googleapis.com/v1/3dtiles/root.json';
const DEG = THREE.MathUtils.DEG2RAD;
const LOAD_TIMEOUT_MS = 15000;

/**
 * Google Maps Photorealistic 3D Tiles, re-centred so the destination's landmark sits at the origin.
 * Any failure (bad key, API not enabled, offline, blocked network) flips the store to 'error'
 * and the stylized fallback world takes over.
 */
export function GoogleTiles({ dest }: { dest: Destination }) {
  const apiKey = useWorld((s) => s.apiKey);
  const setStatus = useWorld((s) => s.setTilesStatus);
  const tilesRef = useRef<TilesRendererImpl>(null);

  const draco = useMemo(() => {
    const d = new DRACOLoader();
    d.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    return d;
  }, []);

  const authArgs = useMemo(() => [{ apiToken: apiKey, autoRefreshToken: true, useRecommendedSettings: true }] as const, [apiKey]);
  const gltfArgs = useMemo(() => [{ dracoLoader: draco }] as const, [draco]);
  const reorientArgs = useMemo(
    () => [{ lat: dest.lat * DEG, lon: dest.lon * DEG, height: dest.ellipsoidHeight, recenter: true }] as const,
    [dest],
  );

  useEffect(() => {
    if (useWorld.getState().tilesStatus !== 'ready') setStatus('loading');
    const t = window.setTimeout(() => {
      if (useWorld.getState().tilesStatus === 'loading') setStatus('error', 'Timed out reaching tile.googleapis.com');
    }, LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [apiKey, setStatus]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (tilesRef.current) groundTarget.current = tilesRef.current.group;
    }, 250);
    return () => {
      window.clearInterval(id);
      groundTarget.current = null;
    };
  }, []);

  return (
    <TilesRenderer
      ref={tilesRef}
      url={ROOT_URL}
      onLoadRootTileset={() => setStatus('ready')}
      onLoadError={(e) => {
        const { tilesStatus } = useWorld.getState();
        if (tilesStatus !== 'ready') setStatus('error', e.error?.message || 'Could not load Google 3D Tiles');
      }}
    >
      <TilesPlugin plugin={GoogleCloudAuthPlugin} args={[...authArgs]} />
      <TilesPlugin plugin={GLTFExtensionsPlugin} args={[...gltfArgs]} />
      <TilesPlugin plugin={TileCompressionPlugin} />
      <TilesPlugin plugin={TilesFadePlugin} />
      <TilesPlugin plugin={ReorientationPlugin} args={[...reorientArgs]} />
      <TilesAttributionOverlay style={{ bottom: 6, right: 8, fontSize: 10, opacity: 0.85 }} />
    </TilesRenderer>
  );
}
