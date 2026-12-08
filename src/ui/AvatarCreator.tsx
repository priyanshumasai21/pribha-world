import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, STYLES, flag, squareJpeg, useProfile } from '../state/profile';
import { connect, disconnectAll, reannounce, useSocial } from '../real/social';
import { TravelerPhoto } from './TravelerPhoto';

/** Your traveler profile: a real photo of you (no cartoon avatars), name, country and travel style. */
export function AvatarCreator() {
  const p = useProfile();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<'off' | 'on' | 'denied'>('off');
  const [preview, setPreview] = useState('wave');
  const stopCam = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCam('off');
  };
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);
  if (!p.creatorOpen) return null;
  const close = () => {
    stopCam();
    p.openCreator(false);
    reannounce();
  };
  const onFile = (f: File | undefined) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      p.update({ photo: squareJpeg(img, img.naturalWidth, img.naturalHeight, 256) });
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };
  const startCam = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false });
      stream.current = s;
      setCam('on');
      window.setTimeout(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      }, 0);
    } catch {
      setCam('denied');
    }
  };
  const snap = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    p.update({ photo: squareJpeg(v, v.videoWidth, v.videoHeight, 256, true) });
    stopCam();
  };
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-3" role="dialog" aria-label="Your traveler profile">
      <div className="grid max-h-[94dvh] w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-[#0c1c24] sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#1b3a47] to-[#0b1d26] p-4">
          {cam === 'on' ? (
            <video ref={video} muted playsInline className="h-40 w-40 -scale-x-100 rounded-full object-cover ring-2 ring-white/70" />
          ) : (
            <TravelerPhoto photo={p.photo} name={p.name} size={160} gesture={preview} hanbok={p.style === 'hanbok' ? '#c8102e' : null} />
          )}
          <div className="text-center">
            <div className="text-[17px] font-semibold">
              {flag(p.country)} {p.name}
            </div>
            <div className="text-[12px] text-white/60">This is how other travelers see you</div>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {cam === 'on' ? (
              <>
                <button onClick={snap} className="h-10 rounded-xl bg-white/90 px-3 text-[13px] font-medium text-ink">
                  Take photo
                </button>
                <button onClick={stopCam} className="h-10 rounded-xl bg-white/10 px-3 text-[13px]">
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button onClick={() => void startCam()} className="h-10 rounded-xl bg-white/90 px-3 text-[13px] font-medium text-ink">
                  Use camera
                </button>
                <label className="grid h-10 cursor-pointer place-items-center rounded-xl bg-white/10 px-3 text-[13px]">
                  Upload photo
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
                </label>
                {p.photo && (
                  <button onClick={() => p.update({ photo: '' })} className="h-10 rounded-xl bg-white/10 px-3 text-[13px]">
                    Remove
                  </button>
                )}
              </>
            )}
          </div>
          {cam === 'denied' && <p className="text-center text-[12px] text-red-300">Camera blocked — upload a photo instead.</p>}
          <div className="flex flex-wrap justify-center gap-1">
            {[
              ['wave', 'Wave'],
              ['heart', 'Finger heart'],
              ['cheek', 'Cheek heart'],
              ['bow', 'Bow'],
              ['vsign', 'V-sign'],
            ].map(([g, l]) => (
              <button key={g} onClick={() => setPreview(g)} className="h-8 rounded-lg bg-white/10 px-2 text-[12px]">
                {l}
              </button>
            ))}
          </div>
          <p className="text-center text-[11px] text-white/45">Your photo stays in this browser and is shared only as a small picture with travelers you meet (not in private mode).</p>
        </div>
        <div className="no-scrollbar space-y-4 overflow-y-auto p-5">
          <h2 className="font-display text-[19px] font-bold">Your traveler profile</h2>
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
            <div className="mb-1.5 text-[13px] text-white/70">How do you like to explore Korea?</div>
            <div role="radiogroup" aria-label="Travel style" className="flex flex-wrap gap-1.5">
              {STYLES.map(([v, l]) => (
                <button key={v} role="radio" aria-checked={p.style === v} onClick={() => p.update({ style: v })} className={`h-9 rounded-xl px-3 text-[13px] ${p.style === v ? 'bg-white/90 text-ink' : 'bg-white/10'}`}>
                  {l}
                </button>
              ))}
            </div>
            {p.style === 'hanbok' && <p className="mt-1.5 text-[12px] text-white/55">A hanbok collar is added to your photo — change its colour with the 한복 button next to your mirror cam.</p>}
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
