/// <reference types="google.maps" />
import { useEffect, useRef, useState } from 'react';
import { loadMaps, mapsAuthFailed } from '../ui/StreetView';
import { useWorld } from '../state/store';
import { bus, useReal } from './store';

const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/**
 * Real Google Street View driven by PriBha's own controls (keyboard, joysticks, tour autoplay).
 * Google's viewer draws the imagery and its required logo and terms; nothing is copied or modified.
 */
export function StreetPano({ lat, lon, heading, onFail }: { lat: number; lon: number; heading: number; onFail: (msg: string) => void }) {
  const apiKey = useWorld((s) => s.apiKey);
  const gyro = useReal((s) => s.gyro);
  const box = useRef<HTMLDivElement>(null);
  const pano = useRef<google.maps.StreetViewPanorama | null>(null);
  const svc = useRef<google.maps.StreetViewService | null>(null);
  const [ready, setReady] = useState(false);
  const [label, setLabel] = useState('');

  const goTo = async (la: number, lo: number, hd: number) => {
    if (!svc.current || !pano.current) return;
    try {
      const { data } = await svc.current.getPanorama({
        location: { lat: la, lng: lo },
        radius: 150,
        preference: google.maps.StreetViewPreference.NEAREST,
        sources: [google.maps.StreetViewSource.OUTDOOR],
      });
      if (!data.location?.pano) throw new Error('none');
      pano.current.setPano(data.location.pano);
      pano.current.setPov({ heading: hd, pitch: 0 });
      setLabel(data.location.description ?? '');
      setReady(true);
    } catch {
      onFail('No Street View imagery near this spot.');
    }
  };

  useEffect(() => {
    if (!apiKey) {
      onFail('Add your Google Maps key on the home screen to walk real streets with Street View.');
      return;
    }
    let live = true;
    loadMaps(apiKey)
      .then((maps) => {
        if (!live || !box.current) return;
        if (mapsAuthFailed()) throw new Error('auth');
        pano.current = new maps.StreetViewPanorama(box.current, {
          disableDefaultUI: true,
          linksControl: true,
          clickToGo: true,
          showRoadLabels: false,
          motionTracking: false,
          motionTrackingControl: false,
        });
        svc.current = new maps.StreetViewService();
        pano.current.addListener('pano_changed', () => setLabel(pano.current?.getLocation()?.description ?? ''));
        bus.ctl = {
          rotate: (dy, dp) => {
            const p = pano.current!.getPov();
            pano.current!.setPov({ heading: (p.heading + dy + 360) % 360, pitch: Math.max(-85, Math.min(85, p.pitch + dp)) });
          },
          zoom: (d) => pano.current!.setZoom(Math.max(0, Math.min(4, (pano.current!.getZoom() ?? 1) + d))),
          step: (dir) => {
            const links = pano.current!.getLinks() ?? [];
            const want = (pano.current!.getPov().heading + (dir < 0 ? 180 : 0)) % 360;
            let best: google.maps.StreetViewLink | null = null;
            let bestD = 70;
            for (const l of links) {
              if (!l) continue;
              const d = angleDiff(l.heading ?? 0, want);
              if (l.pano && d < bestD) {
                best = l;
                bestD = d;
              }
            }
            if (!best?.pano) return false;
            pano.current!.setPano(best.pano);
            if (dir > 0) pano.current!.setPov({ heading: best.heading ?? want, pitch: pano.current!.getPov().pitch });
            return true;
          },
          goTo: (la, lo, hd) => void goTo(la, lo, hd),
        };
        void goTo(lat, lon, heading);
      })
      .catch((e: Error) => {
        if (!live) return;
        onFail(
          e.message === 'auth'
            ? 'Google rejected the key. Enable “Maps JavaScript API” for it in Google Cloud Console.'
            : 'Couldn’t reach Google Maps. This sandboxed preview blocks Google’s servers — run the project locally.',
        );
      });
    const onAuth = () => onFail('Google rejected the key. Enable “Maps JavaScript API” for it in Google Cloud Console.');
    window.addEventListener('pribha-maps-auth', onAuth);
    return () => {
      live = false;
      window.removeEventListener('pribha-maps-auth', onAuth);
      bus.ctl = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  // new destination / spot
  useEffect(() => {
    if (pano.current) void goTo(lat, lon, heading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lon, heading]);

  useEffect(() => {
    pano.current?.setOptions({ motionTracking: gyro });
  }, [gyro]);

  return (
    <>
      <div ref={box} className="absolute inset-0 bg-black" />
      {!ready && <div className="pointer-events-none absolute inset-0 grid place-items-center text-[15px] text-white/75">Opening Street View…</div>}
      {ready && label && (
        <div className="pointer-events-none absolute left-1/2 top-[max(84px,calc(env(safe-area-inset-top)+72px))] hidden -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[13px] sm:block">{label}</div>
      )}
    </>
  );
}
