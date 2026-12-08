import { hanbokSvg } from '../real/MirrorCam';

/**
 * A traveler as they really look: their own photo (no cartoon avatar), with Korean gestures shown
 * as real-feeling reactions — floating hearts, a polite nod for the bow, a wave and a V-sign badge.
 * Without a photo, a clean initials portrait is shown instead.
 */
export function TravelerPhoto({
  photo,
  name,
  size = 48,
  gesture = 'none',
  hanbok,
  rounded = 'full',
}: {
  photo?: string;
  name: string;
  size?: number;
  gesture?: string;
  hanbok?: string | null;
  rounded?: 'full' | 'xl';
}) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?';
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const anim = gesture === 'bow' ? 'tp-bow' : gesture === 'wave' ? 'tp-wave' : '';
  const badge: Record<string, string> = { vsign: '✌', wave: '👋', bow: '인사', heart: '🫰', cheek: '볼하트', bigheart: '머리 위 하트' };
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <style>{`@keyframes tpbow{0%,100%{transform:none}40%,60%{transform:perspective(200px) rotateX(18deg) translateY(6%)}}@keyframes tpwave{0%,100%{transform:none}25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}@keyframes tpheart{0%{transform:translateY(0) scale(.6);opacity:0}20%{opacity:1}100%{transform:translateY(-120%) scale(1.1);opacity:0}}.tp-bow{animation:tpbow 1.2s ease-in-out 2}.tp-wave{animation:tpwave .5s ease-in-out 4}`}</style>
      <span className={`block h-full w-full overflow-hidden ${rounded === 'full' ? 'rounded-full' : 'rounded-xl'} ring-2 ring-white/70 ${anim}`}>
        {photo ? (
          <img src={photo} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full w-full place-items-center font-semibold text-white" style={{ background: `hsl(${hue} 45% 32%)`, fontSize: size * 0.38 }}>
            {initials}
          </span>
        )}
        {hanbok && <img alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(hanbokSvg(hanbok))}`} className="pointer-events-none absolute inset-x-0 bottom-0 w-full" />}
      </span>
      {(gesture === 'heart' || gesture === 'cheek' || gesture === 'bigheart') &&
        [0, 1, 2].map((i) => (
          <svg key={i} viewBox="0 0 24 24" width={size * 0.32} height={size * 0.32} className="pointer-events-none absolute" style={{ left: `${15 + i * 30}%`, bottom: '30%', animation: `tpheart 1.4s ease-out ${i * 0.35}s infinite` }} aria-hidden="true">
            <path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="#ff5c8a" />
          </svg>
        ))}
      {gesture !== 'none' && badge[gesture] && (
        <span className="font-kr absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-1.5 text-[10px] leading-4 text-white">{badge[gesture]}</span>
      )}
    </span>
  );
}
