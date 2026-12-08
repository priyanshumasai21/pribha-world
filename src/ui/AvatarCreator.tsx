import { useState } from 'react';
import { Figure, type FigureGesture, type HairStyle, type Outfit } from '../realtour/GuideCharacter';
import { COUNTRIES, HAIR_COLORS, SKIN_TONES, flag, useProfile } from '../state/profile';
import { connect, disconnectAll, reannounce, useSocial } from '../real/social';

const HAIR: [HairStyle, string][] = [
  ['short', 'Short'], ['fade', 'Short fade'], ['bob', 'Bob'], ['long', 'Long straight'], ['wavy', 'Wavy'],
  ['curly', 'Curly'], ['braids', 'Braids'], ['bun', 'Bun'], ['cap', 'Cap'],
];
const OUTFITS: [Outfit, string][] = [
  ['street', 'Seoul streetwear'],
  ['tourist', 'Casual traveler'],
  ['hanbok', 'Hanbok 한복'],
];

function Chips<T extends string>({ items, value, onPick, label }: { items: [T, string][]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onPick(v)} className={`h-9 rounded-xl px-3 text-[13px] ${value === v ? 'bg-white/90 text-ink' : 'bg-white/10'}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Create your traveler: every skin tone, face shapes, hairstyles, body types and outfits including hanbok. */
export function AvatarCreator() {
  const p = useProfile();
  const [preview, setPreview] = useState<FigureGesture>('wave');
  if (!p.creatorOpen) return null;
  const L = p.look;
  const close = () => {
    p.openCreator(false);
    reannounce();
  };
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-3" role="dialog" aria-label="Create your traveler">
      <div className="grid max-h-[94dvh] w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-[#0c1c24] sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#1b3a47] to-[#0b1d26] p-4">
          <Figure look={L} gesture={preview} size={150} />
          <div className="text-center">
            <div className="text-[17px] font-semibold">
              {flag(p.country)} {p.name}
            </div>
            <div className="text-[12px] text-white/60">This is how other travelers see you</div>
          </div>
          <div className="flex flex-wrap justify-center gap-1">
            {(['wave', 'heart', 'cheek', 'bow', 'vsign'] as FigureGesture[]).map((g) => (
              <button key={g} onClick={() => setPreview(g)} className="h-8 rounded-lg bg-white/10 px-2 text-[12px]">
                {g === 'heart' ? 'Finger heart' : g === 'cheek' ? 'Cheek heart' : g === 'vsign' ? 'V-sign' : g === 'bow' ? 'Bow' : 'Wave'}
              </button>
            ))}
          </div>
        </div>
        <div className="no-scrollbar space-y-4 overflow-y-auto p-5">
          <h2 className="font-display text-[19px] font-bold">Create your traveler</h2>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,140px)] gap-2">
            <label className="block text-[13px] text-white/70">
              Name
              <input value={p.name} maxLength={24} onChange={(e) => p.update({ name: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-black/30 px-2 text-[16px] text-white" />
            </label>
            <label className="block text-[13px] text-white/70">
              Country
              <select value={p.country} onChange={(e) => p.update({ country: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#0e2430] px-2 text-[15px] text-white">
                {COUNTRIES.map(([c, n]) => (
                  <option key={c} value={c}>
                    {flag(c)} {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <div className="mb-1.5 text-[13px] text-white/70">Skin tone</div>
            <div role="radiogroup" aria-label="Skin tone" className="flex flex-wrap gap-2">
              {SKIN_TONES.map((c) => (
                <button key={c} role="radio" aria-checked={L.skin === c} aria-label={`Skin tone ${c}`} onClick={() => p.setLook({ skin: c })} className={`h-9 w-9 rounded-full ring-2 ${L.skin === c ? 'ring-gold' : 'ring-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[13px] text-white/70">Face</div>
              <Chips label="Face shape" items={[['oval', 'Oval'], ['round', 'Round']]} value={L.face} onPick={(face) => p.setLook({ face })} />
            </div>
            <div>
              <div className="mb-1.5 text-[13px] text-white/70">Body</div>
              <Chips label="Body type" items={[['slim', 'Slim'], ['regular', 'Regular'], ['broad', 'Broad']]} value={L.build} onPick={(build) => p.setLook({ build })} />
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-[13px] text-white/70">Hairstyle</div>
            <Chips label="Hairstyle" items={HAIR} value={L.hair} onPick={(hair) => p.setLook({ hair })} />
            <div role="radiogroup" aria-label="Hair colour" className="mt-2 flex flex-wrap gap-2">
              {HAIR_COLORS.map((c) => (
                <button key={c} role="radio" aria-checked={L.hairColor === c} aria-label={`Hair colour ${c}`} onClick={() => p.setLook({ hairColor: c })} className={`h-7 w-7 rounded-full ring-2 ${L.hairColor === c ? 'ring-gold' : 'ring-white/10'}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-[13px] text-white/70">Outfit</div>
            <Chips label="Outfit" items={OUTFITS} value={L.outfit === 'diver' ? 'street' : L.outfit} onPick={(outfit) => p.setLook({ outfit })} />
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-white/70">
              {(
                [
                  ['primary', L.outfit === 'hanbok' ? 'Jeogori (jacket)' : 'Top'],
                  ['secondary', L.outfit === 'hanbok' ? 'Chima / ribbon' : 'Accent'],
                  ['bottom', 'Trousers'],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="flex items-center gap-1.5">
                  <input type="color" value={L[k]} onChange={(e) => p.setLook({ [k]: e.target.value })} className="h-8 w-10 rounded-lg border-0 bg-transparent" />
                  {l}
                </label>
              ))}
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={!!L.glasses} onChange={(e) => p.setLook({ glasses: e.target.checked })} className="h-5 w-5 accent-[#f0c05a]" />
                Glasses
              </label>
            </div>
          </div>
          <fieldset className="space-y-2 rounded-2xl bg-white/5 p-3">
            <legend className="px-1 text-[13px] font-medium text-white/80">Comfort & privacy</legend>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-white/70">Text & controls size</span>
              {[
                [1, 'Normal'],
                [1.15, 'Large'],
                [1.3, 'Extra large'],
              ].map(([v, l]) => (
                <button key={v} onClick={() => p.update({ textScale: v as number })} aria-pressed={p.textScale === v} className={`h-9 rounded-lg px-3 ${p.textScale === v ? 'bg-white/90 text-ink' : 'bg-white/10'}`}>
                  {l}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={p.reduceMotion} onChange={(e) => p.update({ reduceMotion: e.target.checked })} className="h-5 w-5 accent-[#f0c05a]" />
              Reduce motion (no zooms, rain or petals; videos still play)
            </label>
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={p.privateMode}
                onChange={(e) => {
                  p.update({ privateMode: e.target.checked });
                  const place = useSocial.getState().place;
                  if (e.target.checked) disconnectAll();
                  if (place) void connect(place);
                }}
                className="h-5 w-5 accent-[#f0c05a]"
              />
              Private mode — explore without appearing to other travelers
            </label>
          </fieldset>
          <button onClick={close} className="h-12 w-full rounded-2xl bg-vermilion font-medium">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
