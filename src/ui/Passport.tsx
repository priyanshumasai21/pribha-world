import { useEffect, useRef, useState } from 'react';
import { useReal } from '../real/store';
import { flag, useProfile } from '../state/profile';
import { southKorea } from '../tours/south-korea';
import { LogoMark } from './Logo';

const DESTS = southKorea.destinations;
const SEAL = ['#c8102e', '#0b5d8f', '#1d7a4f', '#7a3fb0', '#d9771f', '#14808a'];

function Seal({ i, name, date }: { i: number; name: string; date?: string }) {
  const c = SEAL[i % SEAL.length];
  return (
    <div className={`grid aspect-square place-items-center rounded-full border-[3px] p-2 text-center ${date ? '' : 'border-dashed opacity-35'}`} style={{ borderColor: date ? c : '#ffffff55', transform: date ? `rotate(${(i % 3) * 7 - 7}deg)` : undefined }}>
      <div>
        <div className="font-kr text-[15px] font-bold leading-tight" style={{ color: date ? c : '#fff' }}>
          {name}
        </div>
        <div className="mt-0.5 text-[10px] tracking-wide text-white/70">{date ?? 'not yet'}</div>
      </div>
    </div>
  );
}

/** Travel passport: one Korean-style seal per destination you have visited. */
export function Passport() {
  const p = useProfile();
  if (!p.passportOpen) return null;
  const got = DESTS.filter((d) => p.stamps[d.id]).length;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-label="Travel passport" onClick={() => p.openPassport(false)}>
      <div onClick={(e) => e.stopPropagation()} className="w-[min(94vw,560px)] rounded-3xl border border-white/15 bg-[#13283a] p-5 shadow-2xl">
        <div className="flex items-center gap-3">
          <LogoMark size={34} />
          <div className="flex-1">
            <div className="font-display text-[18px] font-bold">PriBha World Passport</div>
            <div className="text-[13px] text-white/65">
              {flag(p.country)} {p.name} · Tour 01 South Korea · {got}/{DESTS.length} stamps
            </div>
          </div>
          <button onClick={() => p.openPassport(false)} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">
            ✕
          </button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {DESTS.map((d, i) => (
            <button key={d.id} onClick={() => (p.openPassport(false), useReal.getState().open(i, 'street'))} className="text-center" aria-label={`${d.name}${p.stamps[d.id] ? `, visited ${p.stamps[d.id]}` : ''}`}>
              <Seal i={i} name={d.nativeName.split(/[·&]/)[0].trim()} date={p.stamps[d.id]} />
              <div className="mt-1 truncate text-[12px] text-white/75">{d.name.split(/[&–(]/)[0].trim()}</div>
            </button>
          ))}
        </div>
        <p className="mt-4 text-[13px] text-white/60">{got === DESTS.length ? '참 잘했어요! (Cham jalhaesseoyo — well done!) You’ve visited every place in Tour 01.' : 'Visit a place in any mode to collect its seal. Created by Priyanshu Bhatia.'}</p>
      </div>
    </div>
  );
}

/** Stamps the passport when you arrive somewhere new, with a short "쾅!" seal animation. */
export function StampWatcher() {
  const active = useReal((s) => s.active);
  const destIndex = useReal((s) => s.destIndex);
  const [shown, setShown] = useState<number | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    if (!active) return;
    const d = DESTS[destIndex];
    if (d && useProfile.getState().stamp(d.id)) {
      setShown(destIndex);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setShown(null), 3200);
    }
  }, [active, destIndex]);
  if (shown === null) return null;
  const d = DESTS[shown];
  return (
    <div className="pointer-events-none fixed left-1/2 top-2 z-50 w-24 -translate-x-1/2" role="status">
      <style>{`@keyframes stampin{0%{transform:scale(2.4) rotate(-20deg);opacity:0}60%{transform:scale(.92) rotate(-6deg);opacity:1}100%{transform:scale(1) rotate(-6deg)}}`}</style>
      <div className="rounded-full bg-[#13283a]/90 p-2 shadow-2xl" style={{ animation: 'stampin .5s ease-out both' }}>
        <Seal i={shown} name={d.nativeName.split(/[·&]/)[0].trim()} date={useProfile.getState().stamps[d.id]} />
      </div>
      <div className="mt-0.5 text-center text-[11px] font-semibold text-white drop-shadow">쾅! Stamped</div>
    </div>
  );
}

/** Applies comfort & accessibility settings to the whole page. */
export function ComfortSettings() {
  const textScale = useProfile((s) => s.textScale);
  const reduce = useProfile((s) => s.reduceMotion);
  useEffect(() => {
    const root = document.getElementById('root');
    if (root) root.style.setProperty('zoom', String(textScale));
  }, [textScale]);
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduce);
  }, [reduce]);
  return null;
}
