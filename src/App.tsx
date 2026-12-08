import { useEffect, useState } from 'react';
import { WorldCanvas } from './engine/WorldCanvas';
import { LIGHTING } from './engine/lighting';
import { useWorld } from './state/store';
import { Hud } from './ui/Hud';
import { Landing } from './ui/Landing';
import { PanoViewer } from './ui/PanoViewer';
import { Studio } from './ui/Studio';
import { usePanos } from './state/panoramas';
import { useTour } from './state/tour';
import { TourPlayer } from './ui/TourPlayer';
import { RealExplorer } from './real/RealExplorer';
import { useReal } from './real/store';
import { RealTour } from './realtour/RealTour';
import { useVideoTour } from './realtour/store';

/** Screen-space colour grade so lighting presets also tint Google's photographic tiles. */
function Grade() {
  const p = LIGHTING[useWorld((s) => s.lighting)];
  return (
    <div
      className="pointer-events-none fixed inset-0 transition-opacity duration-700"
      style={{ background: `radial-gradient(120% 90% at 50% 40%, transparent 40%, rgb(0 0 0 / .35)), ${p.grade.color}`, mixBlendMode: p.grade.blend, opacity: p.grade.opacity }}
    />
  );
}

function Fade() {
  const fading = useWorld((s) => s.fading);
  return <div className={`pointer-events-none fixed inset-0 bg-ink transition-opacity duration-300 ${fading ? 'opacity-100' : 'opacity-0'}`} />;
}

function TilesToast() {
  const { tilesStatus, tilesError, keySource } = useWorld();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (tilesStatus === 'error' && keySource !== 'none') {
      setShown(true);
      const t = window.setTimeout(() => setShown(false), 7000);
      return () => window.clearTimeout(t);
    }
  }, [tilesStatus, keySource]);
  if (!shown) return null;
  return (
    <div role="status" className="glass-dark fixed left-1/2 top-[max(16px,env(safe-area-inset-top))] z-20 w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl px-4 py-3 text-[14px]">
      <div className="font-medium">Couldn’t reach Google 3D Tiles</div>
      <div className="text-white/70">Showing the stylized world instead. {tilesError}</div>
    </div>
  );
}

export function App() {
  const screen = useWorld((s) => s.screen);
  const touring = useTour((s) => s.active);
  const real = useReal((s) => s.active);
  const videoTour = useVideoTour((s) => s.active);
  useEffect(() => {
    void usePanos.getState().load();
  }, []);
  return (
    <>
      <WorldCanvas paused={real || videoTour} />
      <Grade />
      {touring ? <TourPlayer /> : screen === 'landing' ? <Landing /> : <Hud />}
      {real && !videoTour && <RealExplorer />}
      {videoTour && <RealTour />}
      <TilesToast />
      <Studio />
      <PanoViewer />
      <Fade />
    </>
  );
}
