import React, { useEffect, useRef, useState } from 'react';

export interface RunnerMotionSnapshot {
  stridePhase: number;
  runIntensity: number;
  isDriftingBack: boolean;
}

export interface PapercraftCharacterProps {
  role: 'groom' | 'bride';
  stridePhase?: number;
  runIntensity?: number;
  isDriftingBack?: boolean;
  motionRef?: React.MutableRefObject<RunnerMotionSnapshot>;
  subscribersRef?: React.MutableRefObject<Set<() => void>>;
  phaseOffset?: number;
  isReuniting: boolean;
  speechBubble?: string | null;
  onTap?: () => void;
  isReflection?: boolean;
}

const GROOM_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Analysis_output_1_08831f0a.png`;
const BRIDE_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Analysis_output_2_f77b4a55.png`;

export const PapercraftCharacter: React.FC<PapercraftCharacterProps> = React.memo(({
  role,
  stridePhase = 0,
  runIntensity = 0,
  isDriftingBack = false,
  motionRef,
  subscribersRef,
  phaseOffset = 0,
  isReuniting,
  speechBubble,
  onTap,
  isReflection = false,
}) => {
  const [imageError, setImageError] = useState(false);

  const isGroom = role === 'groom';
  const src = isGroom ? GROOM_SRC : BRIDE_SRC;
  const alt = isGroom
    ? 'Rafid — 3D papercraft groom in a dark charcoal kurta running cheerfully'
    : 'Dilruba — 3D papercraft bride in a red outfit with braided hair and dark dupatta running cheerfully';

  const bodyRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const dustWrapRef = useRef<HTMLDivElement>(null);
  const dustARef = useRef<HTMLSpanElement>(null);
  const dustBRef = useRef<HTMLSpanElement>(null);
  const dustCRef = useRef<HTMLSpanElement>(null);

  const backLegRef = useRef<HTMLImageElement>(null);
  const frontLegRef = useRef<HTMLImageElement>(null);
  const backArmRef = useRef<HTMLImageElement>(null);
  const frontArmRef = useRef<HTMLImageElement>(null);
  const headRef = useRef<HTMLImageElement>(null);
  const hairRef = useRef<HTMLImageElement>(null);
  const dupattaRef = useRef<HTMLImageElement>(null);

  const isReunitingRef = useRef(isReuniting);
  isReunitingRef.current = isReuniting;

  useEffect(() => {
    const applyPose = (phase: number, intensity: number, driftingBack: boolean) => {
      const idleBreath = intensity < 0.05 ? Math.sin(phase * 0.45) * 1.6 : 0;
      const strideSin = Math.sin(phase);
      const strideCos = Math.cos(phase);
      const bounceLift = Math.abs(strideSin) * 10 * intensity;

      const forwardSign = isGroom ? 1 : -1;
      const leanDeg = driftingBack
        ? -forwardSign * 3.5 * intensity
        : forwardSign * 5.5 * intensity;

      const scaleY = 1 + (Math.abs(strideSin) - 0.4) * 0.035 * intensity;
      const scaleX = 1 - (Math.abs(strideSin) - 0.4) * 0.025 * intensity;

      if (bodyRef.current) {
        bodyRef.current.style.transform = `translate3d(0, ${(-(bounceLift + idleBreath)).toFixed(2)}px, 0) rotate(${leanDeg.toFixed(2)}deg) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
      }

      if (isReflection) {
        return;
      }

      const frontLegDeg = strideSin * 19 * intensity;
      const backLegDeg = -strideSin * 19 * intensity;
      const frontArmDeg = -strideSin * 14 * intensity;
      const backArmDeg = strideSin * 14 * intensity;
      const headTiltDeg = strideCos * 2.8 * intensity;

      if (backLegRef.current) {
        backLegRef.current.style.transform = `rotate(${backLegDeg.toFixed(2)}deg)`;
      }
      if (frontLegRef.current) {
        frontLegRef.current.style.transform = `rotate(${frontLegDeg.toFixed(2)}deg)`;
      }
      if (backArmRef.current) {
        backArmRef.current.style.transform = `rotate(${backArmDeg.toFixed(2)}deg)`;
      }
      if (frontArmRef.current) {
        frontArmRef.current.style.transform = `rotate(${frontArmDeg.toFixed(2)}deg)`;
      }
      if (headRef.current) {
        headRef.current.style.transform = `rotate(${headTiltDeg.toFixed(2)}deg)`;
      }

      if (!isGroom) {
        const hairFlutterDeg = Math.sin(phase - 0.85) * 8.5 * intensity;
        const dupattaFlutterDeg = Math.sin(phase - 1.15) * 9.5 * intensity;
        if (hairRef.current) {
          hairRef.current.style.transform = `rotate(${hairFlutterDeg.toFixed(2)}deg)`;
        }
        if (dupattaRef.current) {
          dupattaRef.current.style.transform = `rotate(${dupattaFlutterDeg.toFixed(2)}deg)`;
        }
      }

      if (shadowRef.current) {
        const shadowScale = 1 - Math.abs(strideSin) * 0.16 * intensity;
        const shadowOpacity = 0.24 - Math.abs(strideSin) * 0.08 * intensity;
        shadowRef.current.style.transform = `scaleX(${shadowScale.toFixed(3)})`;
        shadowRef.current.style.opacity = shadowOpacity.toFixed(3);
      }

      if (dustWrapRef.current) {
        const showDust = intensity > 0.2 && !driftingBack && !isReunitingRef.current;
        if (!showDust) {
          dustWrapRef.current.style.opacity = '0';
        } else {
          dustWrapRef.current.style.opacity = Math.min(0.95, intensity * 1.05).toFixed(3);
          const dustWaveA = Math.max(0, Math.sin(phase * 2));
          const dustWaveB = Math.max(0, Math.cos(phase * 2));
          const dir = isGroom ? -1 : 1;

          if (dustARef.current) {
            dustARef.current.style.transform = `translate3d(${(dir * (4 + dustWaveA * 10)).toFixed(1)}px, ${(-3 - dustWaveA * 6).toFixed(1)}px, 0) scale(${(0.75 + dustWaveA * 0.55).toFixed(3)})`;
            dustARef.current.style.opacity = (0.45 + dustWaveA * 0.5).toFixed(3);
          }
          if (dustBRef.current) {
            dustBRef.current.style.transform = `translate3d(${(dir * (2 + dustWaveB * 8)).toFixed(1)}px, ${(-2 - dustWaveB * 8).toFixed(1)}px, 0) scale(${(0.7 + dustWaveB * 0.5).toFixed(3)})`;
            dustBRef.current.style.opacity = (0.45 + dustWaveB * 0.45).toFixed(3);
          }
          if (dustCRef.current) {
            dustCRef.current.style.transform = `translate3d(${(dir * (1 + dustWaveA * 6)).toFixed(1)}px, ${(-dustWaveB * 5).toFixed(1)}px, 0) scale(${(0.8 + dustWaveA * 0.35).toFixed(3)})`;
          }
        }
      }
    };

    if (motionRef && subscribersRef) {
      const updateFromRef = () => {
        const snap = motionRef.current;
        applyPose(snap.stridePhase + phaseOffset, snap.runIntensity, snap.isDriftingBack);
      };
      updateFromRef();
      const subs = subscribersRef.current;
      subs.add(updateFromRef);
      return () => {
        subs.delete(updateFromRef);
      };
    }

    applyPose(stridePhase + phaseOffset, runIntensity, isDriftingBack);
  }, [
    isGroom,
    isReflection,
    motionRef,
    subscribersRef,
    phaseOffset,
    stridePhase,
    runIntensity,
    isDriftingBack,
  ]);

  if (imageError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-[#C99870]/30 bg-[#FDF3EA]/90 p-3 text-center">
        <span className="font-serif text-lg font-semibold text-[#7A1C38]">
          {isGroom ? 'Rafid' : 'Dilruba'}
        </span>
      </div>
    );
  }

  return (
    <div
      onPointerDown={(e) => {
        if (!isReflection && !isReuniting && onTap) {
          e.stopPropagation();
          onTap();
        }
      }}
      className={`relative flex flex-col items-center select-none ${
        isReflection ? 'pointer-events-none' : 'cursor-pointer'
      }`}
    >
      {/* Playful Mini Speech Bubble + Blush Heart on Direct Character Tap */}
      {!isReflection && speechBubble && !isReuniting && (
        <div
          role="status"
          className={`pointer-events-none absolute -top-10 sm:-top-12 z-20 whitespace-nowrap rounded-2xl border border-[#D8B48A]/70 bg-[#FFFDF9]/96 px-2.5 py-1 sm:px-3 sm:py-1.5 text-center shadow-[0_8px_20px_-6px_rgba(122,28,56,0.22)] transition-all duration-300 ${
            isGroom
              ? 'left-1 translate-x-0 sm:left-1/2 sm:-translate-x-1/2'
              : 'right-1 translate-x-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2'
          }`}
        >
          <span className="inline-flex items-center gap-1 font-serif text-[11px] sm:text-sm font-semibold text-[#7A1C38]">
            <span>{speechBubble}</span>
            <span aria-hidden="true" className="text-[#C93B5B]">♥</span>
          </span>
          <span
            aria-hidden="true"
            className={`absolute -bottom-1.5 h-2.5 w-2.5 rotate-45 border-b border-r border-[#D8B48A]/70 bg-[#FFFDF9] ${
              isGroom ? 'left-6 sm:left-1/2 sm:-translate-x-1/2' : 'right-6 sm:right-auto sm:left-1/2 sm:-translate-x-1/2'
            }`}
          />
        </div>
      )}

      {/* Lively Papercraft Footstep Dust Puffs & Petals (always mounted when running scene active; 0 React re-renders) */}
      {!isReflection && !isReuniting && (
        <div
          ref={dustWrapRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className={`pointer-events-none absolute bottom-2 flex items-end gap-1 will-change-[opacity] ${
            isGroom ? '-left-6 sm:-left-9' : '-right-6 sm:-right-9 flex-row-reverse'
          }`}
        >
          <span
            ref={dustARef}
            className="h-3.5 w-3.5 rounded-full bg-white/85 shadow-[0_2px_6px_rgba(255,255,255,0.6)] will-change-transform"
          />
          <span
            ref={dustBRef}
            className="h-2.5 w-2.5 rounded-full bg-[#FFF7EA]/90 will-change-transform"
          />
          <span
            ref={dustCRef}
            className="h-2 w-2 rounded-full bg-[#F29EB0]/85 will-change-transform"
          />
        </div>
      )}

      {/* Articulated character container */}
      <div
        ref={bodyRef}
        className="runner-body-box relative will-change-transform"
        style={{
          aspectRatio: isGroom ? '363 / 497' : '383 / 430',
          height: isGroom
            ? 'var(--groom-h, clamp(104px, min(24vw, 27dvh), 410px))'
            : 'var(--bride-h, clamp(94px, min(21.5vw, 24.5dvh), 370px))',
          transform: 'translate3d(0, 0, 0)',
          transformOrigin: '50% 85%',
        }}
      >
        {/* Accessible image & immediate sync decode warmup */}
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          decoding="sync"
          fetchPriority="high"
          onError={() => setImageError(true)}
          className="sr-only"
          draggable={false}
        />

        {isReflection ? (
          /* Single fast silhouette sprite for river reflection (replaces 8 clipped layers per reflection) */
          <img
            src={src}
            alt=""
            aria-hidden="true"
            decoding="sync"
            draggable={false}
            className="pointer-events-none h-full w-full object-contain opacity-90"
          />
        ) : isGroom ? (
          /* ================= GROOM ARTICULATED LAYERS ================= */
          <div className="relative h-full w-full">
            {/* Back Leg (Left) */}
            <img
              ref={backLegRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(0% 62%, 46% 62%, 46% 93%, 0% 93%)',
                transformOrigin: '40% 66%',
              }}
            />

            {/* Front Leg (Right) */}
            <img
              ref={frontLegRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(45% 63%, 95% 63%, 95% 100%, 45% 100%)',
                transformOrigin: '54% 68%',
              }}
            />

            {/* Back Arm (Left) */}
            <img
              ref={backArmRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(0% 41%, 38% 41%, 38% 59%, 0% 59%)',
                transformOrigin: '36% 49%',
              }}
            />

            {/* Front Arm (Right) */}
            <img
              ref={frontArmRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(68% 41%, 100% 41%, 100% 59%, 68% 59%)',
                transformOrigin: '70% 50%',
              }}
            />

            {/* Main Torso & Kurta Skirt */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              style={{
                zIndex: 3,
                clipPath:
                  'polygon(33% 39%, 73% 39%, 73% 73%, 57% 75%, 38% 74%, 13% 71%, 13% 58%, 33% 57%)',
              }}
            />

            {/* Head & Hair */}
            <img
              ref={headRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 4,
                clipPath: 'polygon(16% 0%, 98% 0%, 98% 43.5%, 16% 43.5%)',
                transformOrigin: '54% 41%',
              }}
            />
          </div>
        ) : (
          /* ================= BRIDE ARTICULATED LAYERS ================= */
          <div className="relative h-full w-full">
            {/* Dupatta Tail (flowing charcoal scarf behind) */}
            <img
              ref={dupattaRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(61% 52%, 100% 52%, 100% 78%, 61% 78%)',
                transformOrigin: '63% 57%',
              }}
            />

            {/* Front Leg (Left) */}
            <img
              ref={frontLegRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(8% 73%, 48% 73%, 48% 100%, 8% 100%)',
                transformOrigin: '35% 76%',
              }}
            />

            {/* Back Leg (Right) */}
            <img
              ref={backLegRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(52% 73%, 96% 73%, 96% 98%, 52% 98%)',
                transformOrigin: '64% 76%',
              }}
            />

            {/* Braid + Bow (bounces behind head) */}
            <img
              ref={hairRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(60% 30%, 100% 30%, 100% 56%, 60% 56%)',
                transformOrigin: '63% 40%',
              }}
            />

            {/* Far/Upper Outstretched Arm */}
            <img
              ref={backArmRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(0% 41%, 25% 41%, 25% 57%, 0% 57%)',
                transformOrigin: '23% 49%',
              }}
            />

            {/* Near/Lower Outstretched Arm */}
            <img
              ref={frontArmRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 4,
                clipPath: 'polygon(12% 52%, 37% 52%, 37% 67%, 12% 67%)',
                transformOrigin: '34% 56%',
              }}
            />

            {/* Main Torso & Red Dress */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              style={{
                zIndex: 3,
                clipPath:
                  'polygon(21% 41%, 66% 41%, 66% 56%, 75% 60%, 75% 78%, 52% 85%, 22% 84%, 21% 60%)',
              }}
            />

            {/* Head */}
            <img
              ref={headRef}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="sync"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 4,
                clipPath: 'polygon(4% 0%, 66% 0%, 66% 31%, 62% 43.5%, 4% 43.5%)',
                transformOrigin: '38% 42%',
              }}
            />
          </div>
        )}
      </div>

      {/* Dynamic Ground Contact Shadow (radial gradient replaces expensive CSS blur filter) */}
      {!isReflection && (
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="-mt-1 h-3.5 w-20 sm:w-28 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(122,68,78,0.42)_0%,rgba(122,68,78,0.16)_52%,transparent_78%)] will-change-[opacity,transform]"
          style={{
            transform: 'scaleX(1)',
            opacity: 0.24,
          }}
        />
      )}
    </div>
  );
});
