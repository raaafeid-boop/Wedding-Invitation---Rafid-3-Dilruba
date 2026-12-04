import React, { useEffect, useRef } from 'react';

interface Part1GardenBackdropProps {
  progress?: number;
  progressRef?: React.MutableRefObject<number>;
  progressSubscribersRef?: React.MutableRefObject<Set<() => void>>;
  opacity: number;
  cloudPuff?: { id: number; key: number } | null;
  treeRustle?: { side: 'left' | 'right'; key: number } | null;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface CloudFlightConfig {
  id: number;
  topPct: number;
  widthClass: string;
  direction: 'right' | 'left';
  durationSec: number;
  delaySec: number;
  bobSec: number;
  variant: 0 | 1 | 2;
  opacity: number;
}

export const PART1_CLOUDS: CloudFlightConfig[] = [
  { id: 0, topPct: 7, widthClass: 'w-[98px] sm:w-[158px] 2xl:w-[215px]', direction: 'right', durationSec: 68, delaySec: -10, bobSec: 7.4, variant: 0, opacity: 0.86 },
  { id: 1, topPct: 16, widthClass: 'w-[90px] sm:w-[144px] 2xl:w-[196px]', direction: 'left', durationSec: 78, delaySec: -26, bobSec: 8.6, variant: 1, opacity: 0.82 },
  { id: 2, topPct: 26, widthClass: 'w-[108px] sm:w-[174px] 2xl:w-[235px]', direction: 'right', durationSec: 86, delaySec: -44, bobSec: 9.2, variant: 2, opacity: 0.84 },
  { id: 3, topPct: 11, widthClass: 'w-[78px] sm:w-[124px] 2xl:w-[172px]', direction: 'right', durationSec: 62, delaySec: -38, bobSec: 6.8, variant: 1, opacity: 0.76 },
  { id: 4, topPct: 36, widthClass: 'w-[94px] sm:w-[150px] 2xl:w-[205px]', direction: 'left', durationSec: 72, delaySec: -18, bobSec: 8.1, variant: 0, opacity: 0.78 },
  { id: 5, topPct: 48, widthClass: 'w-[86px] sm:w-[138px] 2xl:w-[188px]', direction: 'right', durationSec: 92, delaySec: -56, bobSec: 9.5, variant: 2, opacity: 0.72 },
  { id: 6, topPct: 58, widthClass: 'w-[102px] sm:w-[160px] 2xl:w-[218px]', direction: 'left', durationSec: 82, delaySec: -6, bobSec: 7.7, variant: 0, opacity: 0.76 },
  { id: 7, topPct: 68, widthClass: 'w-[82px] sm:w-[128px] 2xl:w-[176px]', direction: 'right', durationSec: 66, delaySec: -30, bobSec: 7.1, variant: 1, opacity: 0.7 },
];

interface BirdFlightConfig {
  id: number;
  topPct: number;
  durationSec: number;
  delaySec: number;
  scale: number;
  flapDurationSec: number;
  direction: 'right' | 'left';
  bodyColor: string;
  wingColor: string;
  bellyColor: string;
}

const SKY_BIRDS: BirdFlightConfig[] = [
  {
    id: 1,
    topPct: 15,
    durationSec: 26,
    delaySec: -4,
    scale: 1.06,
    flapDurationSec: 0.92,
    direction: 'right',
    bodyColor: '#FFFDF9',
    wingColor: '#F3EAE2',
    bellyColor: '#EBD9CE',
  },
  {
    id: 2,
    topPct: 18.5,
    durationSec: 26,
    delaySec: -5.6,
    scale: 0.88,
    flapDurationSec: 0.84,
    direction: 'right',
    bodyColor: '#FFFDF9',
    wingColor: '#EFE4DB',
    bellyColor: '#E5CFC3',
  },
  {
    id: 3,
    topPct: 13.5,
    durationSec: 30,
    delaySec: -11,
    scale: 0.74,
    flapDurationSec: 0.98,
    direction: 'right',
    bodyColor: '#8B626A',
    wingColor: '#724D55',
    bellyColor: '#D6B9B4',
  },
  {
    id: 4,
    topPct: 23,
    durationSec: 32,
    delaySec: -15,
    scale: 0.92,
    flapDurationSec: 0.88,
    direction: 'left',
    bodyColor: '#7D545E',
    wingColor: '#66414B',
    bellyColor: '#DEC4BE',
  },
  {
    id: 5,
    topPct: 26,
    durationSec: 32,
    delaySec: -16.6,
    scale: 0.78,
    flapDurationSec: 0.96,
    direction: 'left',
    bodyColor: '#8E646D',
    wingColor: '#754F58',
    bellyColor: '#E5CEC7',
  },
];

export const Part1GardenBackdrop: React.FC<Part1GardenBackdropProps> = React.memo(({
  progress = 0,
  progressRef,
  progressSubscribersRef,
  opacity,
  cloudPuff = null,
  treeRustle = null,
}) => {
  const rainbowRef = useRef<HTMLDivElement>(null);
  const cloudsRef = useRef<HTMLDivElement>(null);
  const birdsRef = useRef<HTMLDivElement>(null);
  const farHillRef = useRef<SVGSVGElement>(null);
  const mandapRef = useRef<HTMLDivElement>(null);
  const mandapGlowRef = useRef<SVGEllipseElement>(null);
  const mandapLightsRef = useRef<SVGGElement>(null);
  const midMeadowRef = useRef<SVGSVGElement>(null);
  const nearSlopeRef = useRef<SVGSVGElement>(null);

  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;

  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const syncProgressVisuals = (pRaw: number) => {
      const p = clamp(pRaw, 0, 1);
      const rainbowAlpha = smoothstepRange(0.7, 0.96, p);
      if (rainbowRef.current) {
        rainbowRef.current.style.opacity = rainbowAlpha > 0.01 ? (rainbowAlpha * 0.68).toFixed(3) : '0';
      }
      if (mandapRef.current) {
        mandapRef.current.style.opacity = (0.54 + p * 0.4).toFixed(3);
      }
      if (mandapGlowRef.current) {
        mandapGlowRef.current.style.opacity = (0.75 + p * 0.25).toFixed(3);
      }
      if (mandapLightsRef.current) {
        mandapLightsRef.current.style.opacity = (0.55 + p * 0.45).toFixed(3);
      }
    };

    if (progressRef && progressSubscribersRef) {
      const onProgress = () => syncProgressVisuals(progressRef.current);
      onProgress();
      const subs = progressSubscribersRef.current;
      subs.add(onProgress);
      return () => {
        subs.delete(onProgress);
      };
    }

    syncProgressVisuals(progress);
  }, [progress, progressRef, progressSubscribersRef]);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;

    const applyParallax = (px: number, py: number) => {
      if (cloudsRef.current) {
        cloudsRef.current.style.transform = `translate3d(${(px * 12).toFixed(1)}px, ${(py * 6).toFixed(1)}px, 0)`;
      }
      if (birdsRef.current) {
        birdsRef.current.style.transform = `translate3d(${(px * 9).toFixed(1)}px, ${(py * 4).toFixed(1)}px, 0)`;
      }
      if (farHillRef.current) {
        farHillRef.current.style.transform = `translate3d(${(px * 6).toFixed(1)}px, ${(py * 3).toFixed(1)}px, 0)`;
      }
      if (mandapRef.current) {
        mandapRef.current.style.transform = `translate3d(calc(-50% + ${(px * 10).toFixed(1)}px), ${(py * 4).toFixed(1)}px, 0)`;
      }
      if (midMeadowRef.current) {
        midMeadowRef.current.style.transform = `translate3d(${(px * 13).toFixed(1)}px, ${(py * 5).toFixed(1)}px, 0)`;
      }
      if (nearSlopeRef.current) {
        nearSlopeRef.current.style.transform = `translate3d(${(px * 20).toFixed(1)}px, ${(py * 7).toFixed(1)}px, 0)`;
      }
    };

    const tick = () => {
      rafId = 0;
      if (document.hidden || opacityRef.current <= 0.01) return;

      const dx = targetRef.current.x - currentRef.current.x;
      const dy = targetRef.current.y - currentRef.current.y;
      currentRef.current.x += dx * 0.09;
      currentRef.current.y += dy * 0.09;

      applyParallax(currentRef.current.x, currentRef.current.y);

      if (Math.abs(dx) > 0.0008 || Math.abs(dy) > 0.0008) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current.x = targetRef.current.x;
        currentRef.current.y = targetRef.current.y;
        applyParallax(currentRef.current.x, currentRef.current.y);
      }
    };

    const ensureRunning = () => {
      if (!rafId && !document.hidden && opacityRef.current > 0.01) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (opacityRef.current <= 0.02) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetRef.current = { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1) };
      ensureRunning();
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (opacityRef.current <= 0.02) return;
      if (e.gamma === null || e.beta === null) return;
      const nx = clamp(e.gamma / 28, -1, 1);
      const ny = clamp((e.beta - 35) / 28, -1, 1);
      targetRef.current = { x: nx, y: ny };
      ensureRunning();
    };

    const onVisibility = () => {
      if (!document.hidden) ensureRunning();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    ensureRunning();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (opacity <= 0.01) return null;

  return (
    <div
      aria-hidden="true"
      style={{ opacity, contain: 'layout style paint' }}
      className="pointer-events-none fixed inset-0 z-[4] overflow-hidden select-none will-change-[opacity]"
    >
      {/* Pastel Double-Rainbow Arc fading in softly behind the Mandap & Bridge Floral Arch after 70% */}
      <div
        ref={rainbowRef}
        style={{
          opacity: 0,
          maskImage:
            'radial-gradient(ellipse 72% 84% at 50% 88%, rgba(0,0,0,0.92) 28%, rgba(0,0,0,0.58) 66%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 72% 84% at 50% 88%, rgba(0,0,0,0.92) 28%, rgba(0,0,0,0.58) 66%, transparent 100%)',
        }}
        className="pointer-events-none absolute bottom-[27%] sm:bottom-[30%] left-1/2 w-[112vw] max-w-[1600px] -translate-x-1/2 will-change-[opacity]"
      >
        <svg viewBox="0 0 1000 500" className="h-auto w-full overflow-visible" fill="none">
          <g>
            {/* Faint Outer Secondary Pastel Rainbow (reversed spectrum) */}
            <path d="M 46 475 A 454 415 0 0 1 954 475" stroke="#D8C2EC" strokeOpacity="0.2" strokeWidth="9" />
            <path d="M 54 475 A 446 407 0 0 1 946 475" stroke="#BFE0F0" strokeOpacity="0.2" strokeWidth="9" />
            <path d="M 62 475 A 438 399 0 0 1 938 475" stroke="#C8E4C8" strokeOpacity="0.18" strokeWidth="9" />
            <path d="M 70 475 A 430 391 0 0 1 930 475" stroke="#FBF0BC" strokeOpacity="0.2" strokeWidth="9" />
            <path d="M 78 475 A 422 383 0 0 1 922 475" stroke="#F8C8AE" strokeOpacity="0.2" strokeWidth="9" />
            <path d="M 86 475 A 414 375 0 0 1 914 475" stroke="#F3AFC2" strokeOpacity="0.2" strokeWidth="9" />

            {/* Primary Soft Romantic Pastel Rainbow Arc */}
            <path d="M 124 478 A 376 342 0 0 1 876 478" stroke="#F2A4BA" strokeOpacity="0.38" strokeWidth="12" />
            <path d="M 134 478 A 366 332 0 0 1 866 478" stroke="#F9CAAE" strokeOpacity="0.38" strokeWidth="12" />
            <path d="M 144 478 A 356 322 0 0 1 856 478" stroke="#FDF2BC" strokeOpacity="0.38" strokeWidth="12" />
            <path d="M 154 478 A 346 312 0 0 1 846 478" stroke="#C6E4C5" strokeOpacity="0.36" strokeWidth="12" />
            <path d="M 164 478 A 336 302 0 0 1 836 478" stroke="#BCE0F2" strokeOpacity="0.36" strokeWidth="12" />
            <path d="M 174 478 A 326 292 0 0 1 826 478" stroke="#D8C2EB" strokeOpacity="0.34" strokeWidth="12" />
          </g>
        </svg>
      </div>

      {/* Realistic Free-Moving Cumulus Clouds drifting smoothly at distinct sky heights */}
      <div
        ref={cloudsRef}
        className="absolute inset-x-0 top-0 h-[46%] overflow-hidden will-change-transform"
      >
        {PART1_CLOUDS.map((c) => (
          <div
            key={c.id}
            style={{
              top: `${c.topPct}%`,
              left: 0,
              animationDuration: `${c.durationSec}s`,
              animationDelay: `${c.delaySec}s`,
              opacity: c.opacity,
            }}
            className={`${
              c.direction === 'left' ? 'animate-cloud-drift-left' : 'animate-cloud-drift-right'
            } absolute ${c.widthClass} will-change-transform`}
          >
            <div
              className="animate-cloud-bob"
              style={{
                animationDuration: `${c.bobSec}s`,
                animationDelay: `${(c.delaySec * 0.4).toFixed(1)}s`,
              }}
            >
              <div
                key={`cpuff-${c.id}-${cloudPuff?.id === c.id ? cloudPuff.key : 'idle'}`}
                className={cloudPuff?.id === c.id ? 'animate-cloud-puff' : undefined}
              >
                <svg viewBox="0 0 180 96" className="h-auto w-full overflow-visible" fill="none">
                  <defs>
                    <radialGradient id={`cloudTop-${c.id}`} cx="45%" cy="35%" r="65%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                      <stop offset="68%" stopColor="#FFF6F0" stopOpacity="0.88" />
                      <stop offset="100%" stopColor="#F2D7DC" stopOpacity="0.18" />
                    </radialGradient>
                    <radialGradient id={`cloudBase-${c.id}`} cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#FFF8F3" stopOpacity="0.72" />
                      <stop offset="65%" stopColor="#EACBD4" stopOpacity="0.42" />
                      <stop offset="100%" stopColor="#EACBD4" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <ellipse
                    cx="90"
                    cy="66"
                    rx={c.variant === 2 ? '74' : '66'}
                    ry="19"
                    fill={`url(#cloudBase-${c.id})`}
                  />

                  {c.variant === 0 ? (
                    <g>
                      <circle cx="46" cy="56" r="22" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="76" cy="40" r="29" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="110" cy="44" r="25" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="138" cy="57" r="19" fill={`url(#cloudTop-${c.id})`} />
                      <ellipse cx="92" cy="60" rx="58" ry="18" fill={`url(#cloudTop-${c.id})`} />
                    </g>
                  ) : c.variant === 1 ? (
                    <g>
                      <circle cx="42" cy="58" r="19" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="68" cy="44" r="24" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="98" cy="37" r="27" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="129" cy="50" r="21" fill={`url(#cloudTop-${c.id})`} />
                      <ellipse cx="88" cy="60" rx="54" ry="17" fill={`url(#cloudTop-${c.id})`} />
                    </g>
                  ) : (
                    <g>
                      <circle cx="38" cy="58" r="21" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="68" cy="42" r="27" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="102" cy="36" r="30" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="136" cy="49" r="23" fill={`url(#cloudTop-${c.id})`} />
                      <circle cx="154" cy="60" r="15" fill={`url(#cloudTop-${c.id})`} />
                      <ellipse cx="94" cy="61" rx="64" ry="18" fill={`url(#cloudTop-${c.id})`} />
                    </g>
                  )}

                  <ellipse cx="78" cy="34" rx="22" ry="10" fill="#FFFFFF" fillOpacity="0.45" />
                  <ellipse cx="108" cy="39" rx="18" ry="8" fill="#FFFFFF" fillOpacity="0.38" />
                </svg>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Graceful Realistic Gliding Doves & Songbirds with Articulated Feathered Wings */}
      <div
        ref={birdsRef}
        className="absolute inset-x-0 top-0 h-[42%] overflow-hidden will-change-transform"
      >
        {SKY_BIRDS.map((b) => (
          <div
            key={b.id}
            style={{
              top: `${b.topPct}%`,
              left: 0,
              animationDuration: `${b.durationSec}s`,
              animationDelay: `${b.delaySec}s`,
            }}
            className={`${
              b.direction === 'left' ? 'animate-sky-glide-left' : 'animate-sky-glide'
            } absolute will-change-transform`}
          >
            <div style={{ transform: `scale(${b.scale})` }}>
              <svg viewBox="0 0 56 36" className="h-6 w-10 sm:h-7 sm:w-12 2xl:h-9 2xl:w-16" fill="none">
                <g
                  className="animate-bird-wing-far"
                  style={{ animationDuration: `${b.flapDurationSec}s` }}
                >
                  <path
                    d="M27 20 C23 11, 16 5, 11 4 C14 9, 17 14, 21 19 Z"
                    fill={b.wingColor}
                    fillOpacity="0.88"
                  />
                </g>

                <path
                  d="M17 21 L5 18.5 L8 21.2 L4.5 23.5 L17 23 Z"
                  fill={b.wingColor}
                />

                <path
                  d="M15 21.5 C20 18.5, 29 18, 35 19.5 C38 17.2, 41.5 16.5, 43.8 18 C45 18.8, 45.2 20.4, 44 21.6 C41.5 23.8, 35.5 25.4, 27 25.2 C21.5 25, 17.5 23.6, 15 21.5 Z"
                  fill={b.bodyColor}
                />
                <path
                  d="M20 22.8 C25 24.5, 34 24.4, 40.5 22 C37.5 24.4, 29.5 25.5, 20 22.8 Z"
                  fill={b.bellyColor}
                  fillOpacity="0.85"
                />
                <polygon points="44.2,18.7 48.2,19.8 44.1,20.7" fill="#D59B6B" />
                <circle cx="42.1" cy="18.9" r="0.75" fill="#2F2126" />

                <g
                  className="animate-bird-wing"
                  style={{ animationDuration: `${b.flapDurationSec}s` }}
                >
                  <path
                    d="M31 20.5 C28 11, 20 3.5, 12 2.5 C13.5 6, 15 9.2, 16.2 11.4 C14.5 11, 13.8 11.5, 15.6 13.8 C17.4 16, 20.8 19.5, 24.5 21.2 Z"
                    fill={b.bodyColor}
                    stroke={b.wingColor}
                    strokeWidth="0.6"
                  />
                  <path
                    d="M15 6.5 Q22 12 26.5 19.2"
                    stroke={b.wingColor}
                    strokeWidth="0.75"
                    strokeLinecap="round"
                    strokeOpacity="0.65"
                  />
                </g>
              </svg>
            </div>
          </div>
        ))}
      </div>

      {/* Lush Back Garden: Layered Hills + Garden Cypresses, Rose Hedges, Flowering Trees + Center Wedding Mandap */}
      <div className="absolute inset-x-0 bottom-0 h-[62%] sm:h-[66%]">
        {/* Far Papercraft Garden Hill + Distant Cypress & Tree Silhouettes */}
        <svg
          ref={farHillRef}
          viewBox="0 0 1440 440"
          preserveAspectRatio="none"
          className="absolute inset-x-[-4%] bottom-0 h-[94%] w-[108%] will-change-transform"
          fill="none"
        >
          <path
            d="M0 184 Q240 124 540 164 T1060 152 T1440 180 L1440 440 L0 440 Z"
            fill="#E3DCD2"
            fillOpacity="0.68"
          />
          <path
            d="M0 184 Q240 124 540 164 T1060 152 T1440 180"
            stroke="rgba(255,255,255,0.68)"
            strokeWidth="2"
          />

          <ellipse cx="148" cy="140" rx="20" ry="42" fill="#B6C6B1" fillOpacity="0.62" />
          <ellipse cx="192" cy="148" rx="15" ry="30" fill="#C4D1BE" fillOpacity="0.58" />
          <circle cx="290" cy="146" r="24" fill="#C8D3BE" fillOpacity="0.55" />
          <ellipse cx="1270" cy="144" rx="19" ry="40" fill="#B6C6B1" fillOpacity="0.62" />
          <ellipse cx="1225" cy="152" rx="14" ry="28" fill="#C4D1BE" fillOpacity="0.58" />
          <circle cx="1135" cy="150" r="22" fill="#C8D3BE" fillOpacity="0.55" />
        </svg>

        {/* Distant Center Wedding Mandap / Floral Arch Silhouette nestled in the garden */}
        <div
          ref={mandapRef}
          style={{
            transform: 'translate3d(-50%, 0, 0)',
            opacity: 0.54,
          }}
          className="absolute bottom-[34%] sm:bottom-[36%] left-1/2 w-[clamp(165px,20vw,410px)] will-change-transform"
        >
          <svg viewBox="0 0 240 190" className="h-auto w-full" fill="none">
            <defs>
              <radialGradient id="mandapGlow" cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#FFF7DC" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#FAD5B0" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#FAD5B0" stopOpacity="0" />
              </radialGradient>
            </defs>

            <ellipse ref={mandapGlowRef} cx="120" cy="108" rx="68" ry="62" fill="url(#mandapGlow)" style={{ opacity: 0.75 }} />

            <rect x="52" y="72" width="12" height="106" rx="4" fill="#E3C3BC" stroke="#FFFDF9" strokeWidth="1.2" />
            <rect x="176" y="72" width="12" height="106" rx="4" fill="#E3C3BC" stroke="#FFFDF9" strokeWidth="1.2" />
            <rect x="38" y="172" width="164" height="10" rx="4" fill="#DFBBB4" />

            <circle cx="34" cy="166" r="16" fill="#A9BF9F" fillOpacity="0.82" />
            <circle cx="20" cy="171" r="12" fill="#B9CCB0" fillOpacity="0.82" />
            <circle cx="206" cy="166" r="16" fill="#A9BF9F" fillOpacity="0.82" />
            <circle cx="220" cy="171" r="12" fill="#B9CCB0" fillOpacity="0.82" />
            <circle cx="32" cy="162" r="3" fill="#E88AA3" />
            <circle cx="208" cy="162" r="3" fill="#E88AA3" />

            <path
              d="M52 76 C52 28, 188 28, 188 76"
              stroke="#D9ACA5"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M52 76 C52 28, 188 28, 188 76"
              stroke="#FFFDF9"
              strokeOpacity="0.65"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            <circle cx="120" cy="37" r="8" fill="#E79AAE" />
            <circle cx="105" cy="41" r="6" fill="#F2BEC9" />
            <circle cx="135" cy="41" r="6" fill="#F2BEC9" />
            <circle cx="62" cy="70" r="6" fill="#E79AAE" />
            <circle cx="178" cy="70" r="6" fill="#E79AAE" />
            <circle cx="80" cy="51" r="5" fill="#DFB68C" />
            <circle cx="160" cy="51" r="5" fill="#DFB68C" />

            <path
              d="M64 74 Q120 96 176 74"
              stroke="#DFB68C"
              strokeWidth="2.2"
              strokeDasharray="3 4"
            />
            <g ref={mandapLightsRef} style={{ opacity: 0.55 }}>
              <circle cx="120" cy="85" r="3" fill="#FFF7D6" />
              <circle cx="94" cy="81" r="2.2" fill="#FFF7D6" />
              <circle cx="146" cy="81" r="2.2" fill="#FFF7D6" />
            </g>
          </svg>
        </div>

        {/* Mid Garden Meadow + Flowering Rose Bushes & Blossoming Garden Trees */}
        <svg
          ref={midMeadowRef}
          viewBox="0 0 1440 360"
          preserveAspectRatio="none"
          className="absolute inset-x-[-4%] bottom-0 h-[76%] w-[108%] will-change-transform"
          fill="none"
        >
          {/* Soft sage-meadow back slope */}
          <path
            d="M0 138 Q360 186 720 142 T1440 132 L1440 360 L0 360 Z"
            fill="#DCE2D2"
            fillOpacity="0.65"
          />
          <path
            d="M0 138 Q360 186 720 142 T1440 132"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="2"
          />

          {/* Left blossoming garden tree + lush rose hedges */}
          <g
            key={treeRustle?.side === 'left' ? `lt-${treeRustle.key}` : 'lt-idle'}
            className={treeRustle?.side === 'left' ? 'animate-tree-sway' : undefined}
            style={{ transformOrigin: '114px 166px' }}
          >
            <rect x="108" y="76" width="12" height="90" rx="5" fill="#9E7B6E" fillOpacity="0.72" />
            <circle cx="114" cy="56" r="36" fill="#A6BC9B" fillOpacity="0.8" />
            <circle cx="86" cy="68" r="24" fill="#B5C9AB" fillOpacity="0.8" />
            <circle cx="144" cy="66" r="26" fill="#9AB28E" fillOpacity="0.76" />
            {/* Blossom flowers in left garden tree */}
            <circle cx="98" cy="46" r="4.5" fill="#F2AEBE" />
            <circle cx="128" cy="54" r="5" fill="#F6C3CF" />
            <circle cx="86" cy="72" r="4" fill="#E88AA3" />
            <circle cx="140" cy="73" r="4" fill="#F2AEBE" />
          </g>

          {/* Right blossoming garden tree + lush rose hedges */}
          <g
            key={treeRustle?.side === 'right' ? `rt-${treeRustle.key}` : 'rt-idle'}
            className={treeRustle?.side === 'right' ? 'animate-tree-sway' : undefined}
            style={{ transformOrigin: '1324px 164px' }}
          >
            <rect x="1318" y="74" width="12" height="90" rx="5" fill="#9E7B6E" fillOpacity="0.72" />
            <circle cx="1324" cy="54" r="36" fill="#A6BC9B" fillOpacity="0.8" />
            <circle cx="1296" cy="66" r="25" fill="#B5C9AB" fillOpacity="0.8" />
            <circle cx="1352" cy="66" r="24" fill="#9AB28E" fillOpacity="0.76" />
            <circle cx="1310" cy="46" r="4.5" fill="#F2AEBE" />
            <circle cx="1338" cy="56" r="5" fill="#F6C3CF" />
            <circle cx="1298" cy="71" r="4" fill="#E88AA3" />
          </g>

          {/* Curved blooming garden shrubs across the mid meadow */}
          <circle cx="215" cy="156" r="22" fill="#9BB392" fillOpacity="0.72" />
          <circle cx="242" cy="162" r="17" fill="#AEC3A5" fillOpacity="0.72" />
          <circle cx="212" cy="150" r="3.5" fill="#E88AA3" />
          <circle cx="236" cy="156" r="3.5" fill="#F5C7D2" />

          <circle cx="1220" cy="152" r="22" fill="#9BB392" fillOpacity="0.72" />
          <circle cx="1192" cy="158" r="17" fill="#AEC3A5" fillOpacity="0.72" />
          <circle cx="1224" cy="146" r="3.5" fill="#E88AA3" />
          <circle cx="1198" cy="152" r="3.5" fill="#F5C7D2" />
        </svg>

        {/* Near Foreground Garden Slope + Soft Wildflowers */}
        <svg
          ref={nearSlopeRef}
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          className="absolute inset-x-[-4%] bottom-0 h-[52%] w-[108%] will-change-transform"
          fill="none"
        >
          <path
            d="M0 116 Q280 78 720 110 T1440 98 L1440 280 L0 280 Z"
            fill="#E5D5CE"
            fillOpacity="0.58"
          />
          <path
            d="M0 116 Q280 78 720 110 T1440 98"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="2"
          />
          {/* Subtle garden wildflowers & foliage tufts along foreground crest */}
          <circle cx="165" cy="105" r="4" fill="#E88AA3" fillOpacity="0.8" />
          <circle cx="182" cy="109" r="3" fill="#FFF2C6" fillOpacity="0.85" />
          <circle cx="420" cy="99" r="3.5" fill="#F29EB0" fillOpacity="0.75" />
          <circle cx="1025" cy="104" r="3.5" fill="#F29EB0" fillOpacity="0.75" />
          <circle cx="1265" cy="101" r="4" fill="#E88AA3" fillOpacity="0.8" />
          <circle cx="1284" cy="106" r="3" fill="#FFF2C6" fillOpacity="0.85" />
        </svg>
      </div>
    </div>
  );
});

