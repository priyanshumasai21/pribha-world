import { Component, type ReactNode } from 'react';

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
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
