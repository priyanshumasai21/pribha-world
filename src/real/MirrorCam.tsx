import { TravelerPhoto } from '../ui/TravelerPhoto';
import { useEffect, useRef, useState } from 'react';
import { type FigureGesture } from '../realtour/GuideCharacter';
import { speak } from '../realtour/guide';
import { flag, useProfile } from '../state/profile';
import { sendEmote } from './social';

/** The selfie video element, shared with photo mode so your face can go in the travel photo. */
export const mirrorVideo: { el: HTMLVideoElement | null } = { el: null };

/** Hanbok try-on: an original jeogori (jacket) with white dongjeong collar and goreum ribbon, worn at the bottom of the selfie. */
export const HANBOK_COLORS = ['#c8102e', '#1d6fb8', '#e9a6c3', '#2e8b57', '#f0c05a'];
export const hanbokSvg = (c: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><path d="M0 60V34Q14 18 36 10L50 34 64 10Q86 18 100 34V60Z" fill="${c}"/><path d="M0 44h12v4H0zM0 51h12v4H0zM88 44h12v4H88zM88 51h12v4H88z" fill="#f0c05a"/><path d="M36 10 50 34 64 10 60 9 50 27 40 9Z" fill="#fff"/><path d="M50 34 34 60h8l8-16 8 16h8Z" fill="#7a0f1f" opacity=".9"/><circle cx="50" cy="35" r="3" fill="#7a0f1f"/></svg>`;
export const hanbokState: { color: string | null; img: HTMLImageElement | null } = { color: null, img: null };

export const GESTURES: { id: Exclude<FigureGesture, 'none' | 'point'>; ko: string; rom: string; en: string }[] = [
  { id: 'heart', ko: '손가락 하트', rom: 'Songarak hateu', en: 'Finger heart' },
  { id: 'cheek', ko: '볼하트', rom: 'Bol hateu', en: 'Cheek heart' },
  { id: 'bigheart', ko: '머리 위 하트', rom: 'Meori wi hateu', en: 'Big arm heart over your head' },
  { id: 'bow', ko: '인사', rom: 'Insa', en: 'Polite bow' },
  { id: 'vsign', ko: '브이', rom: 'Beui', en: 'V-sign / peace' },
  { id: 'wave', ko: '안녕', rom: 'Annyeong', en: 'Wave' },
];

function GestureIcon({ id }: { id: string }) {
  const d: Record<string, string> = {
    heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
    cheek: 'M7 9a3 3 0 1 1 0 .1M17 9a3 3 0 1 1 0 .1M8 16c2 2 6 2 8 0',
    bigheart: 'M12 13a2 2 0 1 0 0 .1M12 15v6M12 11C7 11 4 8 5 5s5-2 7 1c2-3 6-4 7-1s-2 6-7 6',
    bow: 'M12 4a2 2 0 1 0 0 .1M12 7v5l5 4M12 12l-5 7M12 12l3 7',
    vsign: 'M9 21v-8L6 4M15 21v-8l3-9M9 13h6',
    wave: 'M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V6a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-14 0v-2a1.5 1.5 0 0 1 3 0',
  };
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d[id]} />
    </svg>
  );
}

/**
 * Selfie / mirror cam in the corner of the real-world view: your camera (or your avatar) with the
 * Korean gesture bar. Gestures animate your avatar, float hearts, speak the Korean name and are
 * shown to other travelers nearby.
 */
export function MirrorCam({ onToast }: { onToast: (ko: string, rom: string, en: string) => void }) {
  const p = useProfile();
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<'off' | 'on' | 'denied'>('off');
  const [gesture, setGesture] = useState<FigureGesture>('none');
  const [hanbok, setHanbok] = useState<string | null>(hanbokState.color);
  const cycleHanbok = () => {
    const i = hanbok ? HANBOK_COLORS.indexOf(hanbok) : -1;
    const next = i + 1 < HANBOK_COLORS.length ? HANBOK_COLORS[i + 1] : null;
    hanbokState.color = next;
    if (next) {
      const img = new Image();
      img.src = `data:image/svg+xml;utf8,${encodeURIComponent(hanbokSvg(next))}`;
      hanbokState.img = img;
    }
    setHanbok(next);
    if (next && i === -1) onToast('한복 입어 봐요!', 'Hanbok ibeo bwayo!', 'Let’s try on a hanbok! Tap again for another colour.');
  };
  const stream = useRef<MediaStream | null>(null);

  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      mirrorVideo.el = null;
    },
    [],
  );

  const toggleCam = async () => {
    if (cam === 'on') {
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      mirrorVideo.el = null;
      setCam('off');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
        mirrorVideo.el = video.current;
      }
      setCam('on');
    } catch {
      setCam('denied');
    }
  };

  const doGesture = (g: (typeof GESTURES)[number]) => {
    setGesture(g.id);
    window.setTimeout(() => setGesture('none'), 2400);
    onToast(g.ko, g.rom, g.en);
    sendEmote(g.id);
    void speak([[g.ko, 'ko-KR']]);
  };

  return (
    <div className="pointer-events-auto flex items-end gap-2">
      <div className="relative h-36 w-28 overflow-hidden rounded-2xl border border-white/25 bg-gradient-to-b from-[#1b3a47] to-[#0b1d26] shadow-xl sm:h-40 sm:w-32">
        <video ref={video} muted playsInline className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${cam === 'on' ? '' : 'hidden'}`} />
        {cam === 'on' && hanbok && (
          <img alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(hanbokSvg(hanbok))}`} className="pointer-events-none absolute inset-x-0 bottom-0 w-full" />
        )}
        {cam !== 'on' && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center">
            <div className="mb-3">
              <TravelerPhoto photo={p.photo} name={p.name} size={86} gesture={gesture} hanbok={hanbok} rounded="xl" />
            </div>
          </div>
        )}
        {cam === 'on' && gesture !== 'none' && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 130" aria-hidden="true">
            {[20, 50, 78].map((x, i) => (
              <path key={x} d="M0 0c-3-6-11-3-8 3l8 8 8-8c3-6-5-9-8-3z" fill="#ff5c8a" transform={`translate(${x} ${100 - i * 24})`}>
                <animateTransform attributeName="transform" type="translate" values={`${x} 110; ${x} 20`} dur="1.6s" repeatCount="indefinite" />
              </path>
            ))}
          </svg>
        )}
        <div className="absolute left-1 top-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px]">
          {flag(p.country)} {p.name}
        </div>
        <button onClick={() => void toggleCam()} aria-label={cam === 'on' ? 'Turn camera off' : 'Turn selfie camera on'} className="absolute bottom-1 right-1 grid h-8 w-8 place-items-center rounded-lg bg-black/55">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d={cam === 'on' ? 'M3 3l18 18M4 8h3l2-3h6l2 3h3v11H4z' : 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'} />
          </svg>
        </button>
        {cam === 'denied' && <div className="absolute inset-x-1 top-6 rounded bg-black/70 p-1 text-[10px]">Camera blocked — showing your avatar</div>}
      </div>
      <div className="glass-dark flex flex-col gap-1 rounded-2xl p-1" role="toolbar" aria-label="Korean gestures">
        {GESTURES.map((g) => (
          <button key={g.id} onClick={() => doGesture(g)} title={`${g.en} — ${g.ko} (${g.rom})`} aria-label={`${g.en}: ${g.ko}`} className="grid h-9 w-9 place-items-center rounded-xl text-white/90 hover:bg-white/15 active:bg-white/25">
            <GestureIcon id={g.id} />
          </button>
        ))}
        <button onClick={cycleHanbok} title="Hanbok try-on (tap for colours)" aria-label="Hanbok try-on" aria-pressed={!!hanbok} className={`grid h-9 w-9 place-items-center rounded-xl text-[15px] hover:bg-white/15 ${hanbok ? 'bg-white/20' : ''}`}>
          <span className="font-kr text-[12px] font-bold" style={{ color: hanbok ?? '#fff' }}>한복</span>
        </button>
        <button onClick={() => p.openCreator(true)} title="Edit your avatar" aria-label="Edit your avatar" className="grid h-9 w-9 place-items-center rounded-xl text-[11px] font-bold text-gold hover:bg-white/15">
          Me
        </button>
      </div>
    </div>
  );
}
