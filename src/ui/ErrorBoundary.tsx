import { Component, type ReactNode } from 'react';

let webgl: boolean | null = null;
/** Checked once: creating many test contexts can itself exhaust the browser's WebGL limit. */
export function hasWebGL() {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement('canvas');
    webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

/**
 * Shown in place of a 360° photo/video viewer when the browser has WebGL off. Everything else
 * (Street View, Live mode, guided 360° videos, AI locals) keeps working without it.
 */
export function NoWebGL({ onClose, compact }: { onClose?: () => void; compact?: boolean }) {
  return (
    <div className={`grid h-full w-full place-items-center bg-[#0b1d26] p-6 text-center ${compact ? '' : 'absolute inset-0'}`} role="status">
      <div className="max-w-md">
        <div className="text-[18px] font-semibold">360° photos need graphics acceleration</div>
        <p className="mt-2 text-[14px] leading-relaxed text-white/75">
          Your browser has WebGL turned off. In Chrome, open <b>Settings → System</b>, turn on <b>Use graphics acceleration when available</b>, then relaunch Chrome.
        </p>
        <p className="mt-2 text-[13px] text-white/55">Street View, Live · Relax, guided 360° videos and the AI locals work without it.</p>
        {onClose && (
          <button onClick={onClose} className="mt-4 h-11 rounded-xl bg-white/90 px-4 font-medium text-ink">
            Close
          </button>
        )}
      </div>
    </div>
  );
}

export function Crash({ message, detail }: { message: string; detail?: string }) {
  return (
    <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', padding: 24, background: '#0b1d26', color: '#f2f5f3', font: '16px/1.5 system-ui, sans-serif' }}>
      <div style={{ maxWidth: 460, textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: 22, marginBottom: 8 }}>PriBha World couldn’t start</div>
        <p style={{ opacity: 0.85, margin: 0 }}>{message}</p>
        {detail && <pre style={{ marginTop: 16, padding: 12, background: 'rgb(0 0 0 / .35)', borderRadius: 10, fontSize: 12, whiteSpace: 'pre-wrap', textAlign: 'left' }}>{detail}</pre>}
        <button onClick={() => location.reload()} style={{ marginTop: 16, height: 44, padding: '0 18px', borderRadius: 12, border: 0, background: '#e5533d', color: '#fff', fontSize: 15 }}>
          Reload
        </button>
      </div>
    </div>
  );
}

/** Shows what went wrong instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return <Crash message="Something went wrong while loading. Please send this message to the developer:" detail={`${this.state.error.name}: ${this.state.error.message}\n${navigator.userAgent}`} />;
    return this.props.children;
  }
}
