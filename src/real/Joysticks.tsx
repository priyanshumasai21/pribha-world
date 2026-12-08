import { useRef, useState } from 'react';
import { axes } from './store';

/** Translucent virtual thumbstick. Writes −1…1 values into the shared `axes`. */
function Stick({ label, onMove }: { label: string; onMove: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const R = 44;
  const update = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2);
    let y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > R) {
      x = (x / d) * R;
      y = (y / d) * R;
    }
    setKnob({ x, y });
    onMove(x / R, y / R);
  };
  const end = () => {
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      ref={base}
      role="application"
      aria-label={label}
      className="pointer-events-auto relative h-[120px] w-[120px] touch-none select-none rounded-full border border-white/25 bg-black/25 backdrop-blur-sm"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => e.buttons && update(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full border border-white/40 bg-white/30 shadow-lg"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
      <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[12px] text-white/70">{label}</span>
    </div>
  );
}

/** Left stick: walk forward/back + turn. Right stick: look around. */
export function Joysticks() {
  return (
    <div className="pointer-events-none flex items-end justify-between">
      <Stick
        label="Move"
        onMove={(x, y) => {
          axes.moveX = x;
          axes.moveY = y;
        }}
      />
      <Stick
        label="Look"
        onMove={(x, y) => {
          axes.lookX = x;
          axes.lookY = y;
        }}
      />
    </div>
  );
}
