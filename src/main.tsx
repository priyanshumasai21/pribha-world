import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { Crash, ErrorBoundary, hasWebGL } from './ui/ErrorBoundary';

(window as unknown as { __pribhaMounted?: boolean }).__pribhaMounted = true;
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {hasWebGL() ? (
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    ) : (
      <Crash message="Your browser has WebGL turned off or doesn’t support it, so the 3D and 360° views can’t run. Try the latest Chrome, Safari or Firefox, and turn on hardware acceleration." />
    )}
  </StrictMode>,
);
