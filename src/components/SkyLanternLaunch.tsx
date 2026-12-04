import React, { useEffect } from 'react';
import { LANTERN_THEMES, type SentBlessingReceipt } from '../utils/lanternThemes';

export interface SkyLanternLaunchRequest {
  launchId: number;
  blessing: SentBlessingReceipt;
}

interface SkyLanternLaunchProps {
  request: SkyLanternLaunchRequest | null;
  lightsOff?: boolean;
  onComplete: () => void;
}

export const SkyLanternLaunch: React.FC<SkyLanternLaunchProps> = ({
  request,
  lightsOff = false,
  onComplete,
}) => {
  useEffect(() => {
    if (!request) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(onComplete, reduced ? 1600 : 4250);
    return () => window.clearTimeout(timer);
  }, [request, onComplete]);

  if (!request) return null;

  const theme = LANTERN_THEMES[request.blessing.colorIndex % LANTERN_THEMES.length];
  const uid = `sky-${request.launchId}`;

  return (
    <div
      aria-live="polite"
      aria-label={`Your blessing lantern from ${request.blessing.sender} is rising into the sky`}
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden select-none"
    >
      <div
        key={request.launchId}
        className="animate-sky-lantern-rise absolute left-1/2 bottom-[22dvh] flex w-[clamp(180px,36vw,290px)] flex-col items-center will-change-[opacity,transform]"
      >
        {/* Warm Radial Ember Aura */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle, rgba(255,244,206,0.75) 0%, ${theme.halo} 45%, transparent 74%)`,
          }}
          className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-full"
        >
          {/* Rising Sparkle Embers */}
          <span
            style={{ '--hx': '-14px' } as React.CSSProperties}
            className="animate-heart-rise absolute bottom-4 left-1/3 h-2 w-2 rounded-full bg-[#FFE8B0]"
          />
          <span
            style={{ '--hx': '16px', animationDelay: '0.28s' } as React.CSSProperties}
            className="animate-heart-rise absolute bottom-6 right-1/3 h-1.5 w-1.5 rounded-full bg-[#FFD2E0]"
          />
          <span
            style={{ '--hx': '4px', animationDelay: '0.52s' } as React.CSSProperties}
            className="animate-heart-rise absolute bottom-3 left-1/2 h-2 w-2 rounded-full bg-[#FFF7DE]"
          />

          <svg viewBox="0 0 80 96" className="relative h-32 w-28 sm:h-36 sm:w-32 drop-shadow-[0_14px_26px_rgba(255,212,135,0.45)]" fill="none">
            <defs>
              <linearGradient id={`${uid}-paper`} x1="40" y1="6" x2="40" y2="76" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={theme.top} stopOpacity="0.96" />
                <stop offset="55%" stopColor={theme.mid} stopOpacity="0.92" />
                <stop offset="100%" stopColor={theme.bottom} stopOpacity="0.94" />
              </linearGradient>
              <radialGradient id={`${uid}-flame`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="55%" stopColor="#FFF0B8" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#FFF0B8" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path
              d="M14 26C14 13.6 25.2 6 40 6C54.8 6 66 13.6 66 26L58.4 69C57.4 74.2 49.6 78 40 78C30.4 78 22.6 74.2 21.6 69L14 26Z"
              fill={`url(#${uid}-paper)`}
              stroke="rgba(255,255,255,0.85)"
              strokeWidth="2"
            />
            <path
              d="M14 26C14 13.6 25.2 6 40 6C54.8 6 66 13.6 66 26L58.4 69C57.4 74.2 49.6 78 40 78C30.4 78 22.6 74.2 21.6 69L14 26Z"
              stroke={theme.stroke}
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <path d="M29 8.4C26 28 26.8 52 30.4 76" stroke={theme.rib} strokeOpacity="0.5" strokeWidth="1.2" />
            <path d="M51 8.4C54 28 53.2 52 49.6 76" stroke={theme.rib} strokeOpacity="0.5" strokeWidth="1.2" />
            <circle cx="40" cy="49" r="17" fill={`url(#${uid}-flame)`} />
            <ellipse cx="40" cy="53" rx="4.5" ry="7" fill="#FFFDF8" className="animate-candle-flicker" />
            <ellipse cx="40" cy="74.4" rx="14.4" ry="4" fill={theme.rim} fillOpacity="0.92" />
            <line x1="40" y1="78.4" x2="40" y2="89" stroke={theme.stroke} strokeWidth="2" strokeLinecap="round" />
            <circle cx="40" cy="90.5" r="2.6" fill="#F0C578" />
          </svg>
        </div>

        {/* Floating Ribbon Card under Guest's Rising Lantern */}
        <div
          className={`-mt-2 w-full rounded-2xl border px-4 py-2.5 text-center shadow-[0_14px_34px_-8px_rgba(38,14,24,0.45)] ${
            lightsOff
              ? 'border-[#F3D5A6]/60 bg-[#23101E]/90 text-[#FFF5E8]'
              : 'border-[#D8B48A]/85 bg-[#FFFDF9]/94 text-[#6B1630]'
          }`}
        >
          <p className="font-serif text-sm sm:text-base font-semibold leading-snug line-clamp-2">
            &ldquo;{request.blessing.text}&rdquo;
          </p>
          <p className={`mt-1 font-sans text-[11px] font-medium ${lightsOff ? 'text-[#F3D5A6]' : 'text-[#8C5B62]'}`}>
            — {request.blessing.sender}
          </p>
        </div>
      </div>
    </div>
  );
};
