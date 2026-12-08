import { useEffect } from 'react';
import { Explorer } from './real/Explorer';
import { disconnectAll } from './real/social';
import { useReal } from './real/store';
import { RealTour } from './realtour/RealTour';
import { useVideoTour } from './realtour/store';
import { usePanos } from './state/panoramas';
import { AvatarCreator } from './ui/AvatarCreator';
import { Landing } from './ui/Landing';
import { PanoViewer } from './ui/PanoViewer';
import { Studio } from './ui/Studio';

export function App() {
  const real = useReal((s) => s.active);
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
      {real && !videoTour && <Explorer />}
      {videoTour && <RealTour />}
      <Studio />
      <PanoViewer />
      <AvatarCreator />
    </>
  );
}
