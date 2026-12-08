import type { Reply } from './guide';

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
      <div className="mt-1.5 text-right text-[11px] text-white/40">{r.source === 'ai' ? 'Gemini' : 'Offline guide'}</div>
    </div>
  );
}
