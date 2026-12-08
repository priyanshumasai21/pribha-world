export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="pb-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0c05a" />
          <stop offset="0.55" stopColor="#e5533d" />
          <stop offset="1" stopColor="#6fb6ff" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="17" fill="none" stroke="url(#pb-g)" strokeWidth="3.2" />
      <ellipse cx="24" cy="24" rx="7.5" ry="17" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.6" />
      <path d="M7.5 19h33M7.5 29h33" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.4" />
      <ellipse cx="24" cy="24" rx="23" ry="8" fill="none" stroke="#8fd1bf" strokeWidth="1.8" transform="rotate(-24 24 24)" />
      <circle cx="44.2" cy="15.4" r="3" fill="#f0c05a" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={compact ? 30 : 38} />
      <div className="leading-none">
        <div className={`font-display font-bold tracking-tight ${compact ? 'text-[15px]' : 'text-lg'}`}>
          PriBha <span className="text-gold">World</span>
        </div>
        {!compact && <div className="mt-1 text-[12px] text-white/70">Created by Priyanshu Bhatia</div>}
      </div>
    </div>
  );
}
