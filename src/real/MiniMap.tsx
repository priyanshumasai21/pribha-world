import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { RealDestination } from '../tours/types';
import type { Geo } from './store';

export interface MapPeer {
  id: string;
  name: string;
  flag: string;
  photo?: string;
  lat: number;
  lon: number;
}

/** Destination point plus an arc showing which way you're looking (field-of-view cone). */
function cone(lat: number, lon: number, heading: number, fov = 70, meters = 70): L.LatLngExpression[] {
  const pts: L.LatLngExpression[] = [[lat, lon]];
  const mPerDegLat = 111_320;
  const mPerDegLon = 111_320 * Math.cos((lat * Math.PI) / 180);
  for (let a = heading - fov / 2; a <= heading + fov / 2; a += fov / 8) {
    const r = (a * Math.PI) / 180;
    pts.push([lat + (Math.cos(r) * meters) / mPerDegLat, lon + (Math.sin(r) * meters) / mPerDegLon]);
  }
  return pts;
}

/**
 * Real OpenStreetMap mini-map: your exact street position + view cone, nearby landmarks,
 * real-photo nodes and other live travelers. Click anywhere to jump there.
 */
export function MiniMap({
  dest,
  all,
  geo,
  nodes,
  peers,
  onJump,
}: {
  dest: RealDestination;
  all: RealDestination[];
  geo: Geo | null;
  nodes: { id: string; lat: number; lon: number }[];
  peers: MapPeer[];
  onJump: (lat: number, lon: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ me?: L.CircleMarker; cone?: L.Polygon; dyn?: L.LayerGroup; peers?: L.LayerGroup }>({});
  const [big, setBig] = useState(false);
  const jump = useRef(onJump);
  jump.current = onJump;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([dest.lat, dest.lon], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => jump.current(e.latlng.lat, e.latlng.lng));
    layers.current.dyn = L.layerGroup().addTo(m);
    layers.current.peers = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // landmarks + photo nodes
  useEffect(() => {
    const m = map.current;
    const g = layers.current.dyn;
    if (!m || !g) return;
    g.clearLayers();
    for (const d of all)
      L.circleMarker([d.lat, d.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#e5533d', fillOpacity: 1 })
        .bindTooltip(d.name)
        .addTo(g);
    for (const lm of dest.landmarks)
      L.circleMarker([lm.lat, lm.lon], { radius: 5, color: '#fff', weight: 1.5, fillColor: '#f0c05a', fillOpacity: 1 })
        .bindTooltip(lm.name)
        .on('click', () => jump.current(lm.lat, lm.lon))
        .addTo(g);
    for (const n of nodes)
      L.circleMarker([n.lat, n.lon], { radius: 3.5, color: '#8fd1bf', weight: 1, fillColor: '#8fd1bf', fillOpacity: 0.9 })
        .on('click', () => jump.current(n.lat, n.lon))
        .addTo(g);
    m.setView([dest.lat, dest.lon], m.getZoom() < 14 ? 16 : m.getZoom());
  }, [dest, all, nodes]);

  // you + view cone
  useEffect(() => {
    const m = map.current;
    if (!m || !geo) return;
    const L0 = layers.current;
    if (!L0.me) L0.me = L.circleMarker([geo.lat, geo.lon], { radius: 7, color: '#fff', weight: 3, fillColor: '#3b82f6', fillOpacity: 1 }).addTo(m);
    else L0.me.setLatLng([geo.lat, geo.lon]);
    if (geo.heading !== null) {
      const pts = cone(geo.lat, geo.lon, geo.heading);
      if (!L0.cone) L0.cone = L.polygon(pts, { color: '#3b82f6', weight: 0, fillOpacity: 0.28 }).addTo(m);
      else L0.cone.setLatLngs(pts);
    } else if (L0.cone) {
      L0.cone.remove();
      L0.cone = undefined;
    }
    if (!m.getBounds().pad(-0.2).contains([geo.lat, geo.lon])) m.panTo([geo.lat, geo.lon], { animate: true });
  }, [geo]);

  // live travelers
  useEffect(() => {
    const g = layers.current.peers;
    if (!g) return;
    g.clearLayers();
    for (const p of peers)
      L.marker([p.lat, p.lon], {
        icon: L.divIcon({ className: '', html: `<div style="display:flex;align-items:center;gap:3px;font:600 11px system-ui;background:#0b1d26;color:#fff;border:2px solid #f0c05a;border-radius:999px;padding:1px 6px 1px 1px;white-space:nowrap;transform:translate(-50%,-50%)">${p.photo && /^data:image\/jpeg;base64,/.test(p.photo) ? `<img src="${p.photo}" alt="" style="width:18px;height:18px;border-radius:999px;object-fit:cover">` : ''}${p.flag} ${p.name.replace(/[<>&"]/g, '')}</div>` }),
      }).addTo(g);
  }, [peers]);

  useEffect(() => {
    window.setTimeout(() => map.current?.invalidateSize(), 220);
  }, [big]);
  useEffect(() => {
    const t = () => setBig((b) => !b);
    window.addEventListener('pribha-map-toggle', t);
    return () => window.removeEventListener('pribha-map-toggle', t);
  }, []);

  return (
    <div
      className={`pointer-events-auto relative isolate shrink-0 overflow-hidden rounded-2xl border border-white/20 shadow-xl transition-all duration-200 ${big ? 'h-[min(60vh,460px)] w-[min(92vw,560px)]' : 'h-36 w-36 sm:h-44 sm:w-44'}`}
    >
      <div ref={el} className="absolute inset-0 bg-[#cfd8dc]" />
      <button
        onClick={() => setBig((b) => !b)}
        aria-label={big ? 'Shrink map (L)' : 'Expand map (L)'}
        className="absolute right-1.5 top-1.5 z-[500] grid h-8 w-8 place-items-center rounded-lg bg-black/60 text-white"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d={big ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
        </svg>
      </button>
      <span className="pointer-events-none absolute left-1.5 top-1.5 z-[500] rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">Tap to jump</span>
    </div>
  );
}

/** Expand/shrink from the keyboard. */
export const toggleMapEvent = () => window.dispatchEvent(new Event('pribha-map-toggle'));
