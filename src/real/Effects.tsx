import { useEffect, useRef } from 'react';

/**
 * Lens effects drawn over real photo spheres: raindrops sliding down the lens, or cherry-blossom petals.
 * (Not used over Google Street View or YouTube, which must be shown unaltered.)
 */
export function Effects({ kind }: { kind: 'rain' | 'petals' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      c.width = c.clientWidth * dpr;
      c.height = c.clientHeight * dpr;
    };
    resize();
    window.addEventListener('resize', resize);
    const W = () => c.width;
    const H = () => c.height;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    type Drop = { x: number; y: number; r: number; v: number; trail: number };
    type Petal = { x: number; y: number; s: number; rot: number; vr: number; vx: number; vy: number; ph: number };
    const drops: Drop[] = Array.from({ length: 70 }, () => ({ x: Math.random() * W(), y: Math.random() * H(), r: (2 + Math.random() * 7) * dpr, v: Math.random() < 0.3 ? (0.3 + Math.random()) * dpr : 0, trail: 0 }));
    const streaks = Array.from({ length: 140 }, () => ({ x: Math.random() * W(), y: Math.random() * H(), l: (10 + Math.random() * 18) * dpr, v: (14 + Math.random() * 10) * dpr }));
    const petals: Petal[] = Array.from({ length: 46 }, () => ({ x: Math.random() * W(), y: Math.random() * H(), s: (6 + Math.random() * 8) * dpr, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.05, vx: (0.4 + Math.random() * 0.8) * dpr, vy: (0.6 + Math.random() * 1.1) * dpr, ph: Math.random() * 6 }));
    let t = 0;
    const frame = () => {
      t += 1;
      ctx.clearRect(0, 0, W(), H());
      if (kind === 'rain') {
        ctx.strokeStyle = 'rgba(200,220,235,.35)';
        ctx.lineWidth = 1 * dpr;
        for (const s of streaks) {
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.l * 0.15, s.y + s.l);
          ctx.stroke();
          if (!reduce) s.y += s.v;
          if (s.y > H()) {
            s.y = -s.l;
            s.x = Math.random() * W();
          }
        }
        for (const d of drops) {
          const g = ctx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.1, d.x, d.y, d.r);
          g.addColorStop(0, 'rgba(255,255,255,.55)');
          g.addColorStop(0.55, 'rgba(180,200,215,.12)');
          g.addColorStop(1, 'rgba(20,30,40,.35)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r * 0.85, d.r, 0, 0, Math.PI * 2);
          ctx.fill();
          if (d.v && !reduce) {
            d.y += d.v;
            if (d.y > H() + 10) {
              d.y = -10;
              d.x = Math.random() * W();
            }
          }
        }
      } else {
        for (const p of petals) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = 'rgba(255,183,206,.9)';
          ctx.beginPath();
          ctx.moveTo(0, -p.s / 2);
          ctx.bezierCurveTo(p.s * 0.6, -p.s * 0.4, p.s * 0.5, p.s * 0.45, 0, p.s / 2);
          ctx.bezierCurveTo(-p.s * 0.5, p.s * 0.45, -p.s * 0.6, -p.s * 0.4, 0, -p.s / 2);
          ctx.fill();
          ctx.restore();
          if (!reduce) {
            p.x += p.vx + Math.sin(t * 0.02 + p.ph) * 0.6 * dpr;
            p.y += p.vy;
            p.rot += p.vr;
          }
          if (p.y > H() + 20 || p.x > W() + 20) {
            p.y = -20;
            p.x = Math.random() * W() * 0.8;
          }
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [kind]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
