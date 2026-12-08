import type { Persona } from './guide';

export type FigureGesture = 'bow' | 'wave' | 'heart' | 'cheek' | 'bigheart' | 'vsign' | 'point' | 'none';
export type HairStyle = 'bob' | 'short' | 'bun' | 'cap' | 'diver' | 'long' | 'wavy' | 'curly' | 'braids' | 'fade';
export type Outfit = 'hanbok' | 'street' | 'tourist' | 'diver';

/** Everything needed to draw a person: used for AI locals and for your own traveler avatar. */
export interface Look {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  outfit: Outfit;
  primary: string;
  secondary: string;
  bottom: string;
  face: 'round' | 'oval';
  build: 'slim' | 'regular' | 'broad';
  glasses?: boolean;
}

export const personaLook = (p: Persona): Look => ({
  skin: p.colors.skin,
  hair: p.hair,
  hairColor: p.colors.hair,
  outfit: p.hair === 'diver' ? 'diver' : p.id === 'jun' ? 'street' : 'hanbok',
  primary: p.colors.top,
  secondary: p.colors.trim,
  bottom: p.colors.bottom,
  face: 'oval',
  build: 'regular',
  glasses: p.hair === 'short',
});

/**
 * An original illustrated figure: walk cycle, talking mouth and Korean gestures
 * (bow 인사, finger heart 손가락 하트, cheek heart 볼하트, V-sign, wave, point).
 */
export function Figure({ look, walking = false, speaking = false, gesture = 'none', size = 150 }: { look: Look; walking?: boolean; speaking?: boolean; gesture?: FigureGesture; size?: number }) {
  const L = look;
  const w = L.build === 'slim' ? 0.9 : L.build === 'broad' ? 1.12 : 1;
  const cls = ['fig', walking ? 'is-walking' : '', speaking ? 'is-speaking' : '', gesture !== 'none' ? `g-${gesture}` : ''].join(' ');
  const headRy = L.face === 'round' ? 21 : 23;
  const hair = L.hairColor;
  return (
    <div className={cls} style={{ width: size, height: size * 1.6 }} aria-hidden="true">
      <style>{`
        .fig{position:relative}.fig svg{width:100%;height:100%;overflow:visible}
        .fig .body{transform-origin:60px 150px}
        .fig.is-walking .body{animation:fbob .5s ease-in-out infinite}
        .fig.is-walking .legL{animation:fstep .5s ease-in-out infinite;transform-origin:52px 128px}
        .fig.is-walking .legR{animation:fstep .5s ease-in-out infinite reverse;transform-origin:68px 128px}
        .fig.is-walking .armL{animation:fswing .5s ease-in-out infinite reverse;transform-origin:42px 82px}
        .fig.is-walking .armR{animation:fswing .5s ease-in-out infinite;transform-origin:78px 82px}
        .fig .armR,.fig .armL,.fig .upper{transition:transform .4s cubic-bezier(.3,.7,.3,1)}
        .fig.g-bow .upper{transform:rotate(22deg);transform-origin:60px 122px}
        .fig.g-wave .armR{animation:fwave .35s ease-in-out infinite alternate !important;transform-origin:78px 82px}
        .fig.g-point .armR{transform:rotate(-100deg) !important;transform-origin:78px 82px;animation:none !important}
        .fig.g-heart .armR,.fig.g-vsign .armR{transform:rotate(-140deg) !important;transform-origin:78px 82px;animation:none !important}
        .fig.g-cheek .armR{transform:rotate(-165deg) !important;transform-origin:78px 82px;animation:none !important}
        .fig.g-cheek .armL{transform:rotate(165deg) !important;transform-origin:42px 82px;animation:none !important}
        .fig.g-bigheart .armR{transform:rotate(-205deg) !important;transform-origin:78px 82px;animation:none !important}
        .fig.g-bigheart .armL{transform:rotate(205deg) !important;transform-origin:42px 82px;animation:none !important}
        .fig .vs{opacity:0}.fig.g-vsign .vs{opacity:1}
        .fig .mouth{transform-origin:60px 58px}.fig.is-speaking .mouth{animation:ftalk .18s ease-in-out infinite alternate}
        .fig .blink{animation:fblink 4s infinite;transform-origin:60px 47px}
        .fig .hearts{opacity:0}.fig.g-heart .hearts,.fig.g-cheek .hearts,.fig.g-bigheart .hearts{opacity:1}
        .fig.g-heart .hearts path,.fig.g-cheek .hearts path,.fig.g-bigheart .hearts path{animation:frise 1.6s ease-out infinite}
        .fig .hearts path:nth-child(2){animation-delay:.5s}.fig .hearts path:nth-child(3){animation-delay:1s}
        @keyframes fbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
        @keyframes fstep{0%,100%{transform:rotate(16deg)}50%{transform:rotate(-16deg)}}
        @keyframes fswing{0%,100%{transform:rotate(14deg)}50%{transform:rotate(-14deg)}}
        @keyframes fwave{from{transform:rotate(-150deg)}to{transform:rotate(-115deg)}}
        @keyframes ftalk{from{transform:scaleY(.3)}to{transform:scaleY(1.2)}}
        @keyframes fblink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
        @keyframes frise{0%{transform:translateY(0) scale(.6);opacity:0}20%{opacity:1}100%{transform:translateY(-46px) scale(1.1);opacity:0}}
        @media (prefers-reduced-motion:reduce){.fig *{animation:none !important}}
      `}</style>
      <svg viewBox="0 0 120 192">
        <ellipse cx="60" cy="186" rx="30" ry="5" fill="rgb(0 0 0 / .25)" />
        <g className="body">
          <g className="legL">
            <rect x="47" y="126" width="11" height="48" rx="5" fill={L.outfit === 'hanbok' ? L.secondary : L.bottom} />
            <rect x="44" y="170" width="16" height="8" rx="4" fill={L.outfit === 'diver' ? '#111' : '#222'} />
          </g>
          <g className="legR">
            <rect x="62" y="126" width="11" height="48" rx="5" fill={L.outfit === 'hanbok' ? L.secondary : L.bottom} />
            <rect x="60" y="170" width="16" height="8" rx="4" fill={L.outfit === 'diver' ? '#111' : '#222'} />
          </g>
          <g className="upper">
            <g className="armL">
              <rect x="34" y="80" width="10" height="44" rx="5" fill={L.outfit === 'tourist' ? L.skin : L.primary} />
              {L.outfit === 'tourist' && <rect x="34" y="80" width="10" height="14" rx="5" fill={L.primary} />}
              <circle cx="39" cy="125" r="5" fill={L.skin} />
            </g>
            <g transform={`translate(60 0) scale(${w} 1) translate(-60 0)`}>
              {L.outfit === 'hanbok' && (
                <>
                  <path d="M30 116 Q60 108 90 116 L96 160 Q60 168 24 160 Z" fill={L.secondary} opacity=".95" />
                  <path d="M38 78 Q60 68 82 78 L84 118 Q60 124 36 118 Z" fill={L.primary} />
                  <path d="M60 74 L50 100 L60 96 Z" fill="#fff" opacity=".9" />
                  <path d="M60 74 L70 100 L60 96 Z" fill="#fff" opacity=".75" />
                  <path d="M58 98 q-6 14 -10 26 M60 98 q4 14 10 24" stroke={L.secondary === '#ffffff' ? '#e5533d' : L.secondary} strokeWidth="4" fill="none" strokeLinecap="round" />
                </>
              )}
              {L.outfit === 'street' && (
                <>
                  <path d="M37 78 Q60 68 83 78 L86 132 Q60 138 34 132 Z" fill={L.primary} />
                  <path d="M46 76 Q60 92 74 76" stroke={L.secondary} strokeWidth="5" fill="none" />
                  <rect x="48" y="104" width="24" height="12" rx="4" fill="rgb(0 0 0 / .18)" />
                  <path d="M56 84v14M64 84v14" stroke={L.secondary} strokeWidth="2" />
                </>
              )}
              {L.outfit === 'tourist' && (
                <>
                  <path d="M38 78 Q60 70 82 78 L84 130 Q60 136 36 130 Z" fill={L.primary} />
                  <path d="M44 78 L52 130 M76 78 L70 130" stroke={L.secondary} strokeWidth="4" />
                  <circle cx="60" cy="96" r="6" fill="none" stroke={L.secondary} strokeWidth="2" />
                </>
              )}
              {L.outfit === 'diver' && (
                <>
                  <path d="M38 78 Q60 70 82 78 L84 132 Q60 138 36 132 Z" fill={L.primary} />
                  <path d="M38 96 H84" stroke={L.secondary} strokeWidth="3" />
                </>
              )}
              {L.outfit !== 'hanbok' && <rect x="36" y="126" width="48" height="7" rx="3" fill={L.bottom} />}
            </g>
            <g className="armR">
              <rect x="76" y="80" width="10" height="44" rx="5" fill={L.outfit === 'tourist' ? L.skin : L.primary} />
              {L.outfit === 'tourist' && <rect x="76" y="80" width="10" height="14" rx="5" fill={L.primary} />}
              <circle cx="81" cy="125" r="5" fill={L.skin} />
              <g className="vs">
                <rect x="77" y="127" width="3" height="9" rx="1.5" fill={L.skin} transform="rotate(-12 78 127)" />
                <rect x="82" y="127" width="3" height="9" rx="1.5" fill={L.skin} transform="rotate(12 83 127)" />
              </g>
            </g>
            <rect x="54" y="62" width="12" height="12" rx="4" fill={L.skin} />
            {(L.hair === 'long' || L.hair === 'braids' || L.hair === 'wavy') && (
              <path d={L.hair === 'wavy' ? 'M38 44 Q34 70 40 84 Q44 78 42 70 Q48 82 46 92 L74 92 Q72 82 78 70 Q76 78 80 84 Q86 70 82 44 Z' : 'M38 44 Q36 76 42 92 L78 92 Q84 76 82 44 Z'} fill={hair} />
            )}
            {L.hair === 'braids' && (
              <>
                <path d="M40 70 q-4 10 0 20 q4 10 0 20" stroke={hair} strokeWidth="6" fill="none" strokeLinecap="round" />
                <path d="M80 70 q4 10 0 20 q-4 10 0 20" stroke={hair} strokeWidth="6" fill="none" strokeLinecap="round" />
              </>
            )}
            <ellipse cx="60" cy="46" rx="21" ry={headRy} fill={L.skin} />
            {L.hair === 'bob' && <path d="M38 48 Q36 20 60 20 Q84 20 82 48 L82 60 Q76 52 76 40 Q60 34 44 40 Q44 52 38 60 Z" fill={hair} />}
            {(L.hair === 'short' || L.hair === 'long' || L.hair === 'wavy' || L.hair === 'braids') && <path d="M39 42 Q40 22 60 22 Q80 22 81 42 Q74 32 60 32 Q46 32 39 42 Z" fill={hair} />}
            {L.hair === 'fade' && <path d="M40 38 Q42 22 60 22 Q78 22 80 38 Q72 30 60 30 Q48 30 40 38 Z" fill={hair} opacity=".85" />}
            {L.hair === 'curly' && (
              <g fill={hair}>
                {[30, 50, 70, 90, 110, 130, 150].map((a) => (
                  <circle key={a} cx={60 + Math.cos((a * Math.PI) / 180) * -20} cy={40 - Math.sin((a * Math.PI) / 180) * 18} r="9" />
                ))}
              </g>
            )}
            {L.hair === 'bun' && (
              <>
                <circle cx="60" cy="20" r="9" fill={hair} />
                <path d="M39 46 Q38 24 60 24 Q82 24 81 46 Q74 34 60 34 Q46 34 39 46 Z" fill={hair} />
              </>
            )}
            {L.hair === 'cap' && (
              <>
                <path d="M38 40 Q40 20 60 20 Q80 20 82 40 Z" fill={L.secondary} />
                <path d="M60 40 H92 Q90 44 82 44 H60 Z" fill={L.secondary} />
              </>
            )}
            {L.hair === 'diver' && (
              <>
                <path d="M37 50 Q36 18 60 18 Q84 18 83 50 L80 56 Q78 34 60 32 Q42 34 40 56 Z" fill="#111" />
                <rect x="42" y="38" width="36" height="12" rx="6" fill="#9fd3e6" stroke="#111" strokeWidth="2.5" opacity=".9" />
              </>
            )}
            {L.glasses && L.hair !== 'diver' && (
              <>
                <rect x="44" y="41" width="12" height="8" rx="3" fill="none" stroke="#222" strokeWidth="1.6" />
                <rect x="64" y="41" width="12" height="8" rx="3" fill="none" stroke="#222" strokeWidth="1.6" />
                <path d="M56 45h8" stroke="#222" strokeWidth="1.6" />
              </>
            )}
            <g className="blink">
              <circle cx="52" cy="47" r="2.3" fill="#222" />
              <circle cx="68" cy="47" r="2.3" fill="#222" />
            </g>
            <circle cx="47" cy="55" r="3" fill="#ff8a8a" opacity=".45" />
            <circle cx="73" cy="55" r="3" fill="#ff8a8a" opacity=".45" />
            <ellipse className="mouth" cx="60" cy="59" rx="4" ry="2.2" fill="#9b3b3b" />
          </g>
        </g>
        <g className="hearts" fill="#ff5c8a">
          <path d="M96 50c-3-6-11-3-8 3l8 8 8-8c3-6-5-9-8-3z" />
          <path d="M84 40c-2-4-8-2-6 2l6 6 6-6c2-4-4-6-6-2z" />
          <path d="M104 36c-2-4-8-2-6 2l6 6 6-6c2-4-4-6-6-2z" />
        </g>
      </svg>
    </div>
  );
}

/** The guide/AI local, drawn from their persona. */
export function GuideCharacter({ persona, walking, speaking, gesture, size = 150 }: { persona: Persona; walking: boolean; speaking: boolean; gesture: FigureGesture; size?: number }) {
  return <Figure look={personaLook(persona)} walking={walking} speaking={speaking} gesture={gesture} size={size} />;
}
