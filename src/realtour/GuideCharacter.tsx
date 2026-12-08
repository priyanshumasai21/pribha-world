import type { Gesture, Persona } from './guide';

/**
 * An original illustrated guide who walks beside you. Pure SVG + CSS:
 * walk cycle while the tour plays, mouth moves while speaking, and gestures (bow, wave, finger heart, point).
 */
export function GuideCharacter({ persona, walking, speaking, gesture, size = 150 }: { persona: Persona; walking: boolean; speaking: boolean; gesture: Gesture; size?: number }) {
  const c = persona.colors;
  const cls = ['guide', walking ? 'is-walking' : '', speaking ? 'is-speaking' : '', gesture !== 'none' ? `g-${gesture}` : ''].join(' ');
  return (
    <div className={cls} style={{ width: size, height: size * 1.6 }} aria-hidden="true">
      <style>{`
        .guide{position:relative}
        .guide svg{width:100%;height:100%;overflow:visible}
        .guide .body{transform-origin:60px 150px;transition:transform .4s cubic-bezier(.3,.7,.3,1)}
        .guide.is-walking .body{animation:gbob .5s ease-in-out infinite}
        .guide.is-walking .legL{animation:gstep .5s ease-in-out infinite;transform-origin:52px 128px}
        .guide.is-walking .legR{animation:gstep .5s ease-in-out infinite reverse;transform-origin:68px 128px}
        .guide.is-walking .armL{animation:gswing .5s ease-in-out infinite reverse;transform-origin:42px 82px}
        .guide.is-walking .armR{animation:gswing .5s ease-in-out infinite;transform-origin:78px 82px}
        .guide .armR,.guide .armL{transition:transform .35s}
        .guide.g-bow .upper{transform:rotate(18deg);transform-origin:60px 120px}
        .guide .upper{transition:transform .45s cubic-bezier(.3,.7,.3,1)}
        .guide.g-wave .armR{animation:gwave .35s ease-in-out infinite alternate !important;transform-origin:78px 82px}
        .guide.g-point .armR{transform:rotate(-100deg) !important;transform-origin:78px 82px;animation:none !important}
        .guide.g-heart .armR{transform:rotate(-140deg) !important;transform-origin:78px 82px;animation:none !important}
        .guide .mouth{transform-origin:60px 58px}
        .guide.is-speaking .mouth{animation:gtalk .18s ease-in-out infinite alternate}
        .guide .blink{animation:gblink 4s infinite}
        .guide .hearts{opacity:0}
        .guide.g-heart .hearts{opacity:1}
        .guide.g-heart .hearts path{animation:grise 1.6s ease-out infinite}
        .guide.g-heart .hearts path:nth-child(2){animation-delay:.5s}
        .guide.g-heart .hearts path:nth-child(3){animation-delay:1s}
        @keyframes gbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
        @keyframes gstep{0%,100%{transform:rotate(16deg)}50%{transform:rotate(-16deg)}}
        @keyframes gswing{0%,100%{transform:rotate(14deg)}50%{transform:rotate(-14deg)}}
        @keyframes gwave{from{transform:rotate(-150deg)}to{transform:rotate(-115deg)}}
        @keyframes gtalk{from{transform:scaleY(.3)}to{transform:scaleY(1.2)}}
        @keyframes gblink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
        @keyframes grise{0%{transform:translateY(0) scale(.6);opacity:0}20%{opacity:1}100%{transform:translateY(-46px) scale(1.1);opacity:0}}
        @media (prefers-reduced-motion:reduce){.guide *{animation:none !important}}
      `}</style>
      <svg viewBox="0 0 120 192">
        <ellipse cx="60" cy="186" rx="30" ry="5" fill="rgb(0 0 0 / .25)" />
        <g className="body">
          {/* legs */}
          <g className="legL">
            <rect x="47" y="126" width="11" height="48" rx="5" fill={c.bottom} />
            <rect x="44" y="170" width="16" height="8" rx="4" fill="#222" />
          </g>
          <g className="legR">
            <rect x="62" y="126" width="11" height="48" rx="5" fill={c.bottom} />
            <rect x="60" y="170" width="16" height="8" rx="4" fill="#222" />
          </g>
          <g className="upper">
            {/* back arm */}
            <g className="armL">
              <rect x="34" y="80" width="10" height="44" rx="5" fill={c.top} />
              <circle cx="39" cy="125" r="5" fill={c.skin} />
            </g>
            {/* torso: hanbok-inspired jacket with goreum ribbon */}
            <path d="M38 78 Q60 68 82 78 L86 132 Q60 140 34 132 Z" fill={c.top} />
            <path d="M60 74 L50 100 L60 96 Z" fill="#fff" opacity=".9" />
            <path d="M60 74 L70 100 L60 96 Z" fill="#fff" opacity=".75" />
            <path d="M58 98 q-6 14 -10 26 M60 98 q4 14 10 24" stroke={c.trim} strokeWidth="4" fill="none" strokeLinecap="round" />
            <rect x="34" y="126" width="52" height="7" rx="3" fill={c.trim} opacity=".9" />
            {/* front arm */}
            <g className="armR">
              <rect x="76" y="80" width="10" height="44" rx="5" fill={c.top} />
              <rect x="76" y="114" width="10" height="5" fill={c.trim} />
              <circle cx="81" cy="125" r="5" fill={c.skin} />
            </g>
            {/* head */}
            <rect x="54" y="62" width="12" height="12" rx="4" fill={c.skin} />
            <circle cx="60" cy="46" r="21" fill={c.skin} />
            {persona.hair === 'bob' && <path d="M38 48 Q36 20 60 20 Q84 20 82 48 L82 60 Q76 52 76 40 Q60 34 44 40 Q44 52 38 60 Z" fill={c.hair} />}
            {persona.hair === 'short' && (
              <>
                <path d="M39 42 Q40 22 60 22 Q80 22 81 42 Q74 32 60 32 Q46 32 39 42 Z" fill={c.hair} />
                <rect x="44" y="40" width="12" height="7" rx="3" fill="none" stroke="#222" strokeWidth="1.6" />
                <rect x="64" y="40" width="12" height="7" rx="3" fill="none" stroke="#222" strokeWidth="1.6" />
                <path d="M56 43h8" stroke="#222" strokeWidth="1.6" />
              </>
            )}
            {persona.hair === 'bun' && (
              <>
                <circle cx="60" cy="20" r="9" fill={c.hair} />
                <path d="M39 46 Q38 24 60 24 Q82 24 81 46 Q74 34 60 34 Q46 34 39 46 Z" fill={c.hair} />
                <path d="M40 36 Q60 26 80 36" stroke="#f0c05a" strokeWidth="3" fill="none" />
              </>
            )}
            <g className="blink">
              <circle cx="52" cy="47" r="2.3" fill="#222" />
              <circle cx="68" cy="47" r="2.3" fill="#222" />
            </g>
            <circle cx="47" cy="54" r="3" fill="#ff8a8a" opacity=".45" />
            <circle cx="73" cy="54" r="3" fill="#ff8a8a" opacity=".45" />
            <ellipse className="mouth" cx="60" cy="58" rx="4" ry="2.2" fill="#9b3b3b" />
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
