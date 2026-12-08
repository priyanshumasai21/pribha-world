import { useEffect, useRef, useState } from 'react';
import { GuideCharacter } from '../realtour/GuideCharacter';
import { GUIDES, LANGS, aiReply, listen, offlineReply, speak, speechRecognitionAvailable, type Gesture, type Reply } from '../realtour/guide';
import { MeaningCard } from '../realtour/MeaningCard';
import { useVideoTour } from '../realtour/store';
import type { RealDestination } from '../tours/types';

type Msg = { from: 'you'; text: string } | { from: 'local'; reply: Reply };

/**
 * The AI local at this destination. Ask in any language (typing or mic) → answer in spoken Korean
 * with Hangul, romanization and a translation & meaning card. Myeongdong adds a street-food menu decoder.
 */
export function LocalDrawer({ dest, onClose, fill }: { dest: RealDestination; onClose: () => void; fill?: boolean }) {
  const t = useVideoTour();
  const persona = GUIDES[dest.local];
  const lang = LANGS.find((l) => l.id === t.lang) ?? LANGS[0];
  const place = dest.places[0];
  const [tab, setTab] = useState<'talk' | 'menu'>('talk');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [gesture, setGesture] = useState<Gesture>('bow');
  const [listening, setListening] = useState<null | (() => void)>(null);
  const [note, setNote] = useState('');
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMsgs([]);
    setGesture('bow');
    const g = window.setTimeout(() => setGesture('none'), 2000);
    if (t.voice) void speak([[persona.intro.ko, 'ko-KR']], () => setSpeaking(true)).then(() => setSpeaking(false));
    return () => window.clearTimeout(g);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dest.id]);
  useEffect(() => {
    void end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, busy]);

  const sayKo = async (ko: string) => {
    if (!t.voice) return;
    await speak([[ko, 'ko-KR']], () => setSpeaking(true));
    setSpeaking(false);
  };

  const ask = async (q: string) => {
    const text = q.trim();
    if (!text) return;
    setDraft('');
    setMsgs((m) => [...m, { from: 'you', text }]);
    setBusy(true);
    let r: Reply;
    try {
      r = t.geminiKey ? await aiReply(text, place, t.lang, persona, t.geminiKey) : offlineReply(text, place, t.lang);
    } catch {
      r = offlineReply(text, place, t.lang);
    }
    setBusy(false);
    setMsgs((m) => [...m, { from: 'local', reply: r }]);
    setGesture(r.gesture);
    window.setTimeout(() => setGesture('none'), 2600);
    void sayKo(r.korean);
  };

  const mic = async () => {
    if (listening) return listening();
    if (!speechRecognitionAvailable()) {
      setNote('Voice input isn’t supported in this browser — type instead');
      return;
    }
    const l = listen(lang.speech);
    setListening(() => l.stop);
    try {
      void ask(await l.promise);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setListening(null);
    }
  };

  const quick = dest.foods ? ['What’s good to eat here?', 'How much is this?', 'Is it spicy?', 'Thank you!'] : ['What is this place?', 'Say hello in Korean', 'Take a photo of me!', 'Where is the restroom?'];

  return (
    <div className={`pointer-events-auto flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0c1c24]/95 shadow-2xl backdrop-blur-xl ${fill ? 'h-full w-full' : 'max-h-[70vh] w-[min(94vw,420px)]'}`} role="dialog" aria-label={`Talk to ${persona.name}`}>
      <div className="flex items-end gap-2 bg-gradient-to-b from-[#16323d] to-transparent px-3 pt-2">
        <GuideCharacter persona={persona} walking={false} speaking={speaking} gesture={gesture} size={66} />
        <div className="mb-3 min-w-0 flex-1">
          <div className="text-[16px] font-semibold">
            {persona.name} <span className="font-kr text-[13px] text-white/60">{persona.nativeName}</span>
          </div>
          <div className="text-[12px] text-white/65">{persona.role} · AI local</div>
        </div>
        <button onClick={onClose} aria-label="Close" className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-white/10">
          ✕
        </button>
      </div>
      {dest.foods && (
        <div className="flex gap-1 px-3 pb-2" role="tablist">
          {(['talk', 'menu'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-9 flex-1 rounded-xl text-[13px] ${tab === k ? 'bg-white/90 text-ink' : 'bg-white/5'}`}>
              {k === 'talk' ? 'Talk' : 'Street-food menu decoder'}
            </button>
          ))}
        </div>
      )}
      {tab === 'menu' && dest.foods ? (
        <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-3">
          {dest.foods.map((f) => (
            <button key={f.ko} onClick={() => void sayKo(f.ko)} className="block w-full rounded-2xl bg-white/5 p-3 text-left ring-1 ring-white/10 hover:bg-white/10">
              <div className="flex items-baseline gap-2">
                <span className="font-kr text-[20px] font-medium">{f.ko}</span>
                <span className="text-[13px] italic text-gold">{f.rom}</span>
                <span className="ml-auto whitespace-nowrap text-[12px] text-[#ff8a6a]" aria-label={`Spice level ${f.spicy} of 3`}>
                  {f.spicy ? `spicy ${'●'.repeat(f.spicy)}${'○'.repeat(3 - f.spicy)}` : 'not spicy'}
                </span>
              </div>
              <div className="text-[14px] font-medium">{f.en}</div>
              <div className="text-[13px] text-white/70">{f.what}</div>
            </button>
          ))}
          <p className="text-center text-[12px] text-white/50">Tap a dish to hear it in Korean. Point and say “이거 주세요 (igeo juseyo) — this one, please.”</p>
        </div>
      ) : (
        <>
          <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto px-3">
            <div className="rounded-2xl bg-white px-3 py-2 text-ink">
              <p className="font-kr text-[15px] font-medium">{persona.intro.ko}</p>
              <p className="text-[12px] italic text-[#9a6b12]">{persona.intro.rom}</p>
              <p className="text-[14px]">{persona.intro.en}</p>
            </div>
            {msgs.map((m, i) =>
              m.from === 'you' ? (
                <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-vermilion px-3 py-2 text-[14px]">{m.text}</div>
              ) : (
                <MeaningCard key={i} r={m.reply} onReplay={() => void sayKo(m.reply.korean)} />
              ),
            )}
            {busy && <div className="w-fit rounded-2xl bg-white/10 px-3 py-2 text-[14px] text-white/70">{persona.name} is thinking…</div>}
            <div ref={end} />
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2">
            {quick.map((q) => (
              <button key={q} onClick={() => void ask(q)} className="h-8 shrink-0 whitespace-nowrap rounded-full bg-white/10 px-3 text-[12px]">
                {q}
              </button>
            ))}
          </div>
          {note && <p className="px-3 text-[12px] text-white/60">{note}</p>}
          <form
            className="flex gap-2 px-3 pb-3"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
          >
            <button type="button" onClick={() => void mic()} aria-label={listening ? 'Stop listening' : 'Speak in any language'} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${listening ? 'animate-pulse bg-vermilion' : 'bg-white/10'}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            </button>
            <label htmlFor="local-input" className="sr-only">
              Ask {persona.name}
            </label>
            <input id="local-input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Ask ${persona.name} in any language`} className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 text-[16px]" />
            <button className="h-11 rounded-xl bg-white/90 px-3 font-medium text-ink">Send</button>
          </form>
        </>
      )}
    </div>
  );
}
