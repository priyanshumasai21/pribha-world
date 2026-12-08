import { useEffect } from 'react';
import { Explorer } from './real/Explorer';
import { LiveView } from './real/LiveView';
import { disconnectAll } from './real/social';
import { useReal } from './real/store';
import { RealTour } from './realtour/RealTour';
import { useVideoTour } from './realtour/store';
import { usePanos } from './state/panoramas';
import { AvatarCreator } from './ui/AvatarCreator';
import { Landing } from './ui/Landing';
import { ComfortSettings, Passport, StampWatcher } from './ui/Passport';
import { PanoViewer } from './ui/PanoViewer';
import { Studio } from './ui/Studio';

export function App() {
  const real = useReal((s) => s.active);
  const mode = useReal((s) => s.mode);
  const videoTour = useVideoTour((s) => s.active);
  useEffect(() => {
    void usePanos.getState().load();
  }, []);
  useEffect(() => {
    if (!real && !videoTour) disconnectAll();
  }, [real, videoTour]);
  return (
    <>
      {!real && !videoTour && <Landing />}
      {real && !videoTour && (mode === 'live' ? <LiveView /> : <Explorer />)}
      {videoTour && <RealTour />}
      <Studio />
      <PanoViewer />
      <AvatarCreator />
      <Passport />
      <StampWatcher />
      <ComfortSettings />
    </>
  );
}
