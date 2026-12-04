import React, { useEffect, useRef } from 'react';
import { LANTERN_THEMES, type SentBlessingReceipt } from '../utils/lanternThemes';
import { RealisticSkyLantern } from './RealisticSkyLantern';

export interface SkyLanternLaunchRequest {
  launchId: number;
  blessing: SentBlessingReceipt;
}

interface SkyLanternLaunchProps {
  request: SkyLanternLaunchRequest | null;
  lightsOff?: boolean;
  onComplete: () => void;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export const SkyLanternLaunch: React.FC<SkyLanternLaunchProps> = ({
  request,
  lightsOff = false,
  onComplete,
}) => {
  const lanternBodyRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!request) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      const el = lanternBodyRef.current;
      if (el) {
        el.style.opacity = '1';
        el.style.transform = 'translate3d(-50%, -8dvh, 0) scale(1)';
      }
      const timer = window.setTimeout(() => onCompleteRef.current(), 2200);
      return () => window.clearTimeout(timer);
    }

    const totalDurationSec = 6.4;
    const seed = (request.launchId * 1.93) % (Math.PI * 2);
    const windDir = request.launchId % 2 === 0 ? 1 : -1;

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;
    let tilt = 0;
    let ribbonTilt = 0;
    let prevWindX = 0;

    const tick = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const u = clamp01(elapsedSec / totalDurationSec);
      const vh = Math.max(480, window.innerHeight);
      const vw = Math.max(320, window.innerWidth);

      // Gentle ignition buoyancy ramp-up from stillness -> steady thermal ascent
      const yStart = vh * 0.22;
      const yEnd = -vh * 0.78;
      const thermalCurve = smoothstep(0, 1, Math.pow(u, 1.28));
      // Subtle vertical thermal puff oscillation early in flight
      const bobY = Math.sin(elapsedSec * 2.1 + seed) * 5 * (1 - smoothstep(0.4, 1, u));
      const y = yStart + (yEnd - yStart) * thermalCurve + bobY;

      // Smooth multi-harmonic night breeze drift
      const windAmp = Math.min(58, Math.max(20, vw * 0.048));
      const windEnvelope = smoothstep(0.03, 0.24, u);
      const windX =
        windDir *
        windEnvelope *
        (Math.sin(elapsedSec * 1.05 + seed) * windAmp * 0.66 +
          Math.sin(elapsedSec * 0.46 + seed * 1.6) * windAmp * 0.44);

      const windVx = (windX - prevWindX) / dt;
      prevWindX = windX;

      // Realistic aerodynamic lantern roll tilting gently into wind currents
      const targetTilt = Math.max(
        -5.5,
        Math.min(5.5, windVx * 0.085 + Math.sin(elapsedSec * 1.45 + seed) * 1.35)
      );
      tilt += (targetTilt - tilt) * (1 - Math.exp(-3.8 * dt));

      // Hanging wish note pendulum slightly lags the lantern frame
      const targetRibbonTilt = -tilt * 0.48 + Math.sin(elapsedSec * 1.85 + seed + 0.7) * 1.7;
      ribbonTilt += (targetRibbonTilt - ribbonTilt) * (1 - Math.exp(-5.0 * dt));

      // Ignition bloom (0.88 -> 1.05) then natural perspective shrink far into the sky (1.05 -> 0.42)
      const igniteScale = 0.88 + smoothstep(0, 0.14, u) * 0.17;
      const altitudeShrink = smoothstep(0.16, 1.0, u) * 0.63;
      const scale = Math.max(0.38, igniteScale - altitudeShrink);

      // Smooth fade in at ignition & quiet fade out high among stars
      const fadeIn = smoothstep(0, 0.075, u);
      const fadeOut = 1 - smoothstep(0.76, 1.0, u);
      const opacity = clamp01(fadeIn * fadeOut);

      const bodyEl = lanternBodyRef.current;
      if (bodyEl) {
        bodyEl.style.opacity = opacity.toFixed(4);
        bodyEl.style.transform = `translate3d(calc(-50% + ${windX.toFixed(2)}px), ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${tilt.toFixed(2)}deg)`;
      }

      const tagEl = tagRef.current;
      if (tagEl) {
        tagEl.style.transform = `rotate(${ribbonTilt.toFixed(2)}deg)`;
      }

      if (u < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        onCompleteRef.current();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [request]);

  if (!request) return null;

  const theme = LANTERN_THEMES[request.blessing.colorIndex % LANTERN_THEMES.length];

  return (
    <div
      aria-live="polite"
      aria-label={`Your blessing lantern from ${request.blessing.sender} is rising into the sky`}
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden select-none"
    >
      <div
        key={request.launchId}
        ref={lanternBodyRef}
        style={{
          opacity: 0,
          transformOrigin: '50% 42%',
          transform: 'translate3d(-50%, 22vh, 0) scale(0.88)',
        }}
        className="absolute left-1/2 bottom-[22dvh] flex w-[clamp(184px,36vw,290px)] flex-col items-center will-change-[opacity,transform]"
      >
        {/* Warm Atmospheric Ember Halo */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle, rgba(255,242,196,0.82) 0%, ${theme.halo} 44%, transparent 74%)`,
          }}
          className="relative flex h-40 w-40 sm:h-48 sm:w-48 items-center justify-center rounded-full"
        >
          {/* Rising Sparkle Embers from Open Burner */}
          <span
            style={{ '--hx': '-14px' } as React.CSSProperties}
            className="animate-heart-rise absolute bottom-5 left-1/3 h-1.5 w-1.5 rounded-full bg-[#FFE8B0]"
          />
          <span
            style={{ '--hx': '16px', animationDelay: '0.32s' } as React.CSSProperties}
            className="animate-heart-rise absolute bottom-7 right-1/3 h-1.5 w-1.5 rounded-full bg-[#FFD2E0]"
          />
          <span
            style={{ '--hx': '3px', animationDelay: '0.68s' } as React.CSSProperties}
            className="animate-heart-rise absolute bottom-4 left-1/2 h-2 w-2 rounded-full bg-[#FFF7DE]"
          />

          <RealisticSkyLantern
            theme={theme}
            showHangingCord
            intenseGlow
            className="relative h-36 w-28 sm:h-42 sm:w-34 drop-shadow-[0_14px_28px_rgba(255,204,116,0.5)]"
          />
        </div>

        {/* Gently Trailing Silk Greeting Note Hanging Below Lantern */}
        <div
          ref={tagRef}
          style={{ transformOrigin: '50% 0%' }}
          className={`-mt-2.5 w-full rounded-2xl border px-4 py-2.5 text-center shadow-[0_14px_34px_-8px_rgba(38,14,24,0.45)] will-change-transform ${
            lightsOff
              ? 'border-[#F3D5A6]/60 bg-[#23101E]/88 text-[#FFF5E8]'
              : 'border-[#D8B48A]/85 bg-[#FFFDF9]/92 text-[#6B1630]'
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
