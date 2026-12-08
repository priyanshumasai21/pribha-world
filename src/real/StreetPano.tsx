/// <reference types="google.maps" />
import { useEffect, useRef, useState } from 'react';
import { loadMaps, mapsAuthFailed } from '../ui/StreetView';
import { useWorld } from '../state/store';
import { bus, useReal } from './store';

const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/**
 * Real Google Street View, driven by PriBha's own controls (WASD, joysticks, autoplay, mini-map).
 * Google's viewer draws the imagery, ground arrows, logo and terms; nothing is copied or altered.
 */
function StreetPanoApi({ lat, lon, heading, pitch = 0, onFail }: { lat: number; lon: number; heading: number; pitch?: number; onFail: (msg: string) => void }) {
  const apiKey = useWorld((s) => s.apiKey);
  const gyro = useReal((s) => s.gyro);
  const setGeo = useReal((s) => s.setGeo);
  const box = useRef<HTMLDivElement>(null);
  const pano = useRef<google.maps.StreetViewPanorama | null>(null);
  const svc = useRef<google.maps.StreetViewService | null>(null);
  const [ready, setReady] = useState(false);
  const [label, setLabel] = useState('');

  const goTo = async (la: number, lo: number, hd?: number, pt = 0) => {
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
      if (hd !== undefined) pano.current.setPov({ heading: hd, pitch: pt });
      setReady(true);
    } catch {
      onFail('No Street View imagery near this spot — try another viewpoint or Real photos.');
    }
  };

  const pick = (wantHeading: number) => {
    const links = pano.current?.getLinks() ?? [];
    let best: google.maps.StreetViewLink | null = null;
    let bestD = 60;
    for (const l of links) {
      if (!l?.pano) continue;
      const d = angleDiff(l.heading ?? 0, wantHeading);
      if (d < bestD) {
        best = l;
        bestD = d;
      }
    }
    return best;
  };

  useEffect(() => {
    if (!apiKey) return onFail('nokey');
    let live = true;
    loadMaps(apiKey)
      .then((maps) => {
        if (!live || !box.current) return;
        if (mapsAuthFailed()) throw new Error('auth');
        const p = new maps.StreetViewPanorama(box.current, {
          disableDefaultUI: true,
          linksControl: true, // clickable ground arrows
          clickToGo: true,
          showRoadLabels: true,
          motionTracking: false,
          motionTrackingControl: false,
        });
        pano.current = p;
        svc.current = new maps.StreetViewService();
        const report = () => {
          const pos = p.getPosition();
          if (pos) setGeo({ lat: pos.lat(), lon: pos.lng(), heading: p.getPov().heading });
        };
        p.addListener('pano_changed', () => setLabel(p.getLocation()?.description ?? ''));
        p.addListener('position_changed', report);
        p.addListener('pov_changed', report);
        bus.ctl = {
          rotate: (dy, dp) => {
            const v = p.getPov();
            p.setPov({ heading: (v.heading + dy + 360) % 360, pitch: Math.max(-85, Math.min(85, v.pitch + dp)) });
          },
          // zoom 0 = 90° field of view … 3 ≈ 11° (about a 4× telescope on the default view)
          zoom: (d) => p.setZoom(Math.max(0, Math.min(3, (p.getZoom() ?? 1) + d * 0.5))),
          step: (dir) => {
            const h = p.getPov().heading;
            const best = pick((h + (dir < 0 ? 180 : 0)) % 360);
            if (!best?.pano) return false;
            p.setPano(best.pano);
            if (dir > 0) p.setPov({ heading: best.heading ?? h, pitch: p.getPov().pitch });
            return true;
          },
          strafe: (dir) => {
            const h = p.getPov().heading;
            const best = pick((h + dir * 90 + 360) % 360);
            if (!best?.pano) return false;
            p.setPano(best.pano); // keep facing the same way: a true side-step
            return true;
          },
          goTo: (la, lo, hd) => void goTo(la, lo, hd),
        };
        void goTo(lat, lon, heading, pitch);
      })
      .catch((e: Error) => {
        if (!live) return;
        onFail(
          e.message === 'auth'
            ? 'Google rejected the key. Enable “Maps JavaScript API” for it in Google Cloud Console.'
            : 'Couldn’t reach Google Maps. This sandboxed preview blocks Google’s servers — use the live site.',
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

  useEffect(() => {
    if (pano.current) void goTo(lat, lon, heading, pitch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lon, heading, pitch]);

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

/** Google's own keyless Street View embed (the same one "Share → Embed a map" gives you). */
export const streetEmbedUrl = (lat: number, lon: number, heading = 0, pitch = 0) =>
  `https://www.google.com/maps/embed?origin=mfe&pb=!6m7!1m6!2m2!1d${lat.toFixed(6)}!2d${lon.toFixed(6)}!3f${Math.round(heading)}!4f${Math.round(pitch)}!5f0.8`;

function StreetEmbed({ lat, lon, heading, pitch = 0 }: { lat: number; lon: number; heading: number; pitch?: number }) {
  const setGeo = useReal((s) => s.setGeo);
  const [loaded, setLoaded] = useState(false);
  const src = streetEmbedUrl(lat, lon, heading, pitch);
  useEffect(() => {
    setLoaded(false);
    setGeo({ lat, lon, heading });
  }, [src, lat, lon, heading, setGeo]);
  useEffect(() => {
    useReal.setState({ svEmbed: true });
    return () => useReal.setState({ svEmbed: false });
  }, []);
  return (
    <>
      <iframe
        key={src}
        title="Google Street View"
        src={src}
        onLoad={() => setLoaded(true)}
        className="absolute inset-0 h-full w-full border-0 bg-black"
        allow="accelerometer; gyroscope; fullscreen"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
      />
      {!loaded && <div className="pointer-events-none absolute inset-0 grid place-items-center text-[15px] text-white/75">Opening Street View…</div>}
    </>
  );
}

/**
 * Real Google Street View. With a Maps key it is driven by PriBha's own controls (WASD, joysticks,
 * autoplay, mini-map). Without one (or if the key fails) Google's free embed is used instead:
 * drag to look, click the arrows on the street to walk, and W/S or autoplay hop between tour stops.
 */
export function StreetPano(props: { lat: number; lon: number; heading: number; pitch?: number; onFail: (msg: string) => void }) {
  const apiKey = useWorld((s) => s.apiKey);
  const [embed, setEmbed] = useState(!apiKey || mapsAuthFailed());
  useEffect(() => setEmbed(!apiKey || mapsAuthFailed()), [apiKey]);
  if (embed) return <StreetEmbed {...props} />;
  return <StreetPanoApi {...props} onFail={() => setEmbed(true)} />;
}
