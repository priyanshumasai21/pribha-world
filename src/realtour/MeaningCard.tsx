import { useState } from 'react';
import { listen, speak, type Reply } from './guide';

/** Split Hangul into jamo so near-misses (e.g. one wrong vowel) still earn partial credit. */
function jamo(text: string): number[] {
  const out: number[] = [];
  for (const ch of text.replace(/[^\uAC00-\uD7A3a-z0-9]/gi, '')) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c >= 0 && c < 11172) out.push(1000 + Math.floor(c / 588), 2000 + Math.floor((c % 588) / 28), ...(c % 28 ? [3000 + (c % 28)] : []));
    else out.push(ch.toLowerCase().charCodeAt(0));
  }
  return out;
}

export function pronunciationScore(target: string, heard: string): number {
  const a = jamo(target);
  const b = jamo(heard);
  if (!a.length || !b.length) return 0;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return Math.max(0, Math.round(100 * (1 - d[b.length] / Math.max(a.length, b.length))));
}

/** Practice mode: say the phrase back in Korean and get a score with feedback. */
function Practice({ korean }: { korean: string }) {
  const target = (korean.match(/^[^.!?。]+[.!?]?/)?.[0] ?? korean).trim();
  const [state, setState] = useState<'idle' | 'listening' | 'done' | 'error'>('idle');
  const [heard, setHeard] = useState('');
  const [score, setScore] = useState(0);
  const [err, setErr] = useState('');
  const go = async () => {
    setState('listening');
    try {
      const h = await listen('ko-KR').promise;
      const sc = pronunciationScore(target, h);
      setHeard(h);
      setScore(sc);
      setState('done');
      void speak([[sc >= 85 ? '완벽해요!' : sc >= 60 ? '잘했어요!' : '다시 해 봐요!', 'ko-KR']]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t hear you');
      setState('error');
    }
  };
  const verdict = score >= 85 ? ['완벽해요!', 'Wanbyeokhaeyo — perfect!'] : score >= 60 ? ['잘했어요!', 'Jalhaesseoyo — good job, nearly there'] : ['다시 해 봐요!', 'Dasi hae bwayo — let’s try again'];
  return (
    <div className="mt-2 rounded-xl bg-black/25 p-2.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-white/50">Practice saying</div>
          <div className="font-kr truncate text-[15px]">{target}</div>
        </div>
        <button onClick={() => void go()} disabled={state === 'listening'} className={`h-10 shrink-0 rounded-xl px-3 text-[13px] font-medium ${state === 'listening' ? 'animate-pulse bg-red-600' : 'bg-white/90 text-ink'}`}>
          {state === 'listening' ? 'Listening…' : state === 'done' ? 'Try again' : 'Say it'}
        </button>
      </div>
      {state === 'done' && (
        <div className="mt-2 text-[13px]" role="status">
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${score >= 85 ? 'bg-emerald-400' : score >= 60 ? 'bg-gold' : 'bg-red-500'}`} style={{ width: `${score}%` }} />
            </div>
            <span className="w-10 text-right font-semibold">{score}%</span>
          </div>
          <p className="mt-1">
            <span className="font-kr">{verdict[0]}</span> <span className="text-white/70">{verdict[1]}</span>
          </p>
          <p className="text-[12px] text-white/55">
            I heard: <span className="font-kr">{heard || '—'}</span>
          </p>
        </div>
      )}
      {state === 'error' && <p className="mt-1 text-[12px] text-red-300">{err} — voice practice works best in Chrome or Edge.</p>}
    </div>
  );
}

const I = ({ d, s = 20 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Korean reply + romanization + pronunciation button + translation & cultural meaning. */
export function MeaningCard({ r, onReplay }: { r: Reply; onReplay: () => void }) {
  return (
    <div className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
      <div className="flex items-start gap-2">
        <p className="font-kr flex-1 text-[18px] font-medium leading-snug">{r.korean}</p>
        <button onClick={onReplay} aria-label="Hear it in Korean" title="Hear it in Korean" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10">
          <I d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7" s={18} />
        </button>
      </div>
      <p className="mt-0.5 text-[13px] italic text-gold">{r.romanization}</p>
      <div className="mt-2 border-t border-white/10 pt-2 text-[14px]">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-white/50">Meaning</div>
        <p>{r.translation}</p>
        {r.culture && (
          <>
            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/50">Culture & nuance</div>
            <p className="text-white/80">{r.culture}</p>
          </>
        )}
      </div>
      <Practice korean={r.korean} />
      <div className="mt-1.5 text-right text-[11px] text-white/40">{r.source === 'ai' ? 'Gemini' : 'Offline guide'}</div>
    </div>
  );
}
