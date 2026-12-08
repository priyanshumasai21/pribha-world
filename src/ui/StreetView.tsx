/// <reference types="google.maps" />
import { useEffect, useRef, useState } from 'react';
import { usePanos } from '../state/panoramas';
import { useWorld } from '../state/store';
import { TOURS } from '../tours/registry';

/**
 * Live Google Street View through the official Maps JavaScript API.
 * Imagery streams from Google with its own attribution; nothing is downloaded or modified,
 * which is what Google's terms require for Street View content.
 */

let mapsPromise: Promise<typeof google.maps> | null = null;
const FAIL_KEY = 'pribha.mapsKeyFailed';
let authFailed = (() => {
  try {
    return sessionStorage.getItem(FAIL_KEY) === '1';
  } catch {
    return false;
  }
})();
export const mapsAuthFailed = () => authFailed;

function markFailed() {
  if (authFailed) return;
  authFailed = true;
  try {
    sessionStorage.setItem(FAIL_KEY, '1');
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('pribha-maps-auth'));
}

/**
 * Google reports some key problems (billing not enabled, API not activated, referrer not allowed)
 * only as console errors, without calling gm_authFailure. Watch for them so the site can switch
 * to Google's keyless Street View embed instead of showing a broken, darkened panorama.
 */
let watching = false;
function watchMapsErrors() {
  if (watching) return;
  watching = true;
  const orig = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const text = args.map(String).join(' ');
    if (/maps\.googleapis|Google Maps|MapError|enable Billing/i.test(text) && /Billing|MapError|API key|not authorized|ApiNotActivated|RefererNotAllowed|InvalidKey/i.test(text)) markFailed();
    orig(...args);
  };
}

export function loadMaps(key: string): Promise<typeof google.maps> {
  if (mapsPromise) return mapsPromise;
  mapsPromise = new Promise((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    watchMapsErrors();
    w.gm_authFailure = markFailed;
    w.__pribhaMapsReady = () => resolve(google.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__pribhaMapsReady`;
    s.async = true;
    s.onerror = () => {
      mapsPromise = null;
      reject(new Error('Could not reach maps.googleapis.com'));
    };
    document.head.appendChild(s);
    window.setTimeout(() => reject(new Error('Timed out loading the Maps JavaScript API')), 15000);
  });
  return mapsPromise;
}

export function StreetView({ destId, spot }: { destId: string; spot: number }) {
  const apiKey = useWorld((s) => s.apiKey);
  const openViewer = usePanos((s) => s.openViewer);
  const dest = TOURS.flatMap((t) => t.destinations).find((d) => d.id === destId)!;
  const s = dest.streetSpots[spot] ?? dest.streetSpots[0];
  const box = useRef<HTMLDivElement>(null);
  const pano = useRef<google.maps.StreetViewPanorama | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(apiKey ? 'loading' : 'error');
  const [error, setError] = useState(apiKey ? '' : 'Add a Google Maps key on the home screen to open live Street View.');

  useEffect(() => {
    const onAuth = () => {
      setState('error');
      setError('Google rejected the key. Enable “Maps JavaScript API” for it in Google Cloud Console (Street View runs on that API).');
    };
    window.addEventListener('pribha-maps-auth', onAuth);
    return () => window.removeEventListener('pribha-maps-auth', onAuth);
  }, []);

  useEffect(() => {
    if (!apiKey || !box.current) return;
    let live = true;
    setState('loading');
    loadMaps(apiKey)
      .then(async (maps) => {
        if (!live || !box.current) return;
        if (authFailed) throw new Error('Google rejected the key for the Maps JavaScript API.');
        if (!pano.current) {
          pano.current = new maps.StreetViewPanorama(box.current, {
            addressControl: false,
            fullscreenControl: false,
            motionTracking: false,
            motionTrackingControl: false,
            showRoadLabels: false,
            zoomControl: false,
            panControl: false,
          });
        }
        const svc = new maps.StreetViewService();
        const { data } = await svc.getPanorama({
          location: { lat: s.lat, lng: s.lon },
          radius: 200,
          preference: maps.StreetViewPreference.NEAREST,
          sources: [maps.StreetViewSource.OUTDOOR],
        });
        if (!live || !data.location?.pano) return;
        pano.current.setPano(data.location.pano);
        pano.current.setPov({ heading: s.heading, pitch: s.pitch ?? 0 });
        pano.current.setVisible(true);
        setState('ready');
      })
      .catch((e: Error) => {
        if (!live) return;
        setState('error');
        setError(
          /reach|Timed out/.test(e.message)
            ? `${e.message}. This sandboxed preview blocks Google’s servers — run the project locally to use Street View.`
            : e.message.includes('ZERO_RESULTS')
              ? 'No Street View imagery near this spot.'
              : e.message,
        );
      });
    return () => {
      live = false;
    };
  }, [apiKey, s]);

  return (
    <>
      <div ref={box} className="absolute inset-0" />
      {state !== 'ready' && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="glass-dark max-w-md rounded-3xl p-6 text-center">
            <div className="font-display text-lg font-bold">{state === 'loading' ? 'Opening Street View…' : 'Street View unavailable'}</div>
            <p className="mt-2 text-[15px] leading-relaxed text-white/75">{state === 'loading' ? `${s.label}, ${dest.city}` : error}</p>
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-3 pt-[max(12px,env(safe-area-inset-top))] sm:p-5">
        <button
          onClick={() => openViewer(null)}
          aria-label="Close Street View"
          className="glass-dark pointer-events-auto grid h-11 w-11 place-items-center rounded-2xl text-white/90"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div className="glass-dark pointer-events-auto rounded-2xl px-4 py-2.5">
          <div className="text-[16px] font-semibold leading-tight">{s.label}</div>
          <div className="text-[13px] text-white/70">Live Street View · {dest.name}</div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex justify-center p-3 pb-[max(28px,env(safe-area-inset-bottom))]">
        <div className="glass-dark no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5">
          {dest.streetSpots.map((v: { label: string }, i: number) => (
            <button
              key={v.label}
              onClick={() => openViewer({ kind: 'street', destId, spot: i })}
              aria-current={v === s}
              className={`h-11 shrink-0 whitespace-nowrap rounded-xl px-3 text-[14px] ${v === s ? 'bg-vermilion text-white' : 'text-white/85 hover:bg-white/10'}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
