import React, { useState } from 'react';

export interface PapercraftCharacterProps {
  role: 'groom' | 'bride';
  stridePhase: number;
  runIntensity: number; // 0 (resting) to 1 (full sprint)
  isDriftingBack: boolean;
  isReuniting: boolean;
  speechBubble?: string | null;
  onTap?: () => void;
  isReflection?: boolean;
}

const GROOM_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Analysis_output_1_08831f0a.png`;
const BRIDE_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Analysis_output_2_f77b4a55.png`;

export const PapercraftCharacter: React.FC<PapercraftCharacterProps> = React.memo(({
  role,
  stridePhase,
  runIntensity,
  isDriftingBack,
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

  // Gentle idle breathing when standing still
  const idleBreath = runIntensity < 0.05 ? Math.sin(stridePhase * 0.45) * 1.6 : 0;

  // Double-frequency vertical bounce on each footfall while running
  const strideSin = Math.sin(stridePhase);
  const strideCos = Math.cos(stridePhase);
  const bounceLift = Math.abs(strideSin) * 10 * runIntensity;

  // Forward lean when running toward center, slight lean back when drifting;
  // naturally settles back to 0 as runIntensity eases out
  const forwardSign = isGroom ? 1 : -1;
  const leanDeg = isDriftingBack
    ? -forwardSign * 3.5 * runIntensity
    : forwardSign * 5.5 * runIntensity;

  // Squash & stretch on landing vs mid-air
  const scaleY = 1 + (Math.abs(strideSin) - 0.4) * 0.035 * runIntensity;
  const scaleX = 1 - (Math.abs(strideSin) - 0.4) * 0.025 * runIntensity;

  // Articulated limb angles (0 when standing still, vigorous alternating stride when running)
  const frontLegDeg = strideSin * 19 * runIntensity;
  const backLegDeg = -strideSin * 19 * runIntensity;
  const frontArmDeg = -strideSin * 14 * runIntensity;
  const backArmDeg = strideSin * 14 * runIntensity;
  const headTiltDeg = strideCos * 2.8 * runIntensity;
  const hairFlutterDeg = Math.sin(stridePhase - 0.85) * 8.5 * runIntensity;
  const dupattaFlutterDeg = Math.sin(stridePhase - 1.15) * 9.5 * runIntensity;

  // Ground shadow reacts inversely to bounce height
  const shadowScale = 1 - Math.abs(strideSin) * 0.16 * runIntensity;
  const shadowOpacity = 0.24 - Math.abs(strideSin) * 0.08 * runIntensity;

  // Lively alternating puff waves synced to footfalls
  const dustWaveA = Math.max(0, Math.sin(stridePhase * 2));
  const dustWaveB = Math.max(0, Math.cos(stridePhase * 2));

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
          className={`pointer-events-none absolute -top-10 sm:-top-12 z-20 whitespace-nowrap rounded-2xl border border-[#D8B48A]/70 bg-[#FFFDF9]/96 px-2.5 py-1 sm:px-3 sm:py-1.5 text-center shadow-[0_8px_20px_-6px_rgba(122,28,56,0.22)] backdrop-blur-xs transition-all duration-300 ${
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

      {/* Lively Papercraft Footstep Dust Puffs & Petals when accelerating or sprinting */}
      {!isReflection && runIntensity > 0.2 && !isDriftingBack && !isReuniting && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-2 flex items-end gap-1 ${
            isGroom ? '-left-6 sm:-left-9' : '-right-6 sm:-right-9 flex-row-reverse'
          }`}
          style={{
            opacity: Math.min(0.95, runIntensity * 1.05),
          }}
        >
          <span
            style={{
              transform: `translate3d(${(isGroom ? -1 : 1) * (4 + dustWaveA * 10)}px, ${-3 - dustWaveA * 6}px, 0) scale(${0.75 + dustWaveA * 0.55})`,
              opacity: 0.45 + dustWaveA * 0.5,
            }}
            className="h-3.5 w-3.5 rounded-full bg-white/85 shadow-[0_2px_6px_rgba(255,255,255,0.6)]"
          />
          <span
            style={{
              transform: `translate3d(${(isGroom ? -1 : 1) * (2 + dustWaveB * 8)}px, ${-2 - dustWaveB * 8}px, 0) scale(${0.7 + dustWaveB * 0.5})`,
              opacity: 0.45 + dustWaveB * 0.45,
            }}
            className="h-2.5 w-2.5 rounded-full bg-[#FFF7EA]/90"
          />
          <span
            style={{
              transform: `translate3d(${(isGroom ? -1 : 1) * (1 + dustWaveA * 6)}px, ${-dustWaveB * 5}px, 0) scale(${0.8 + dustWaveA * 0.35})`,
            }}
            className="h-2 w-2 rounded-full bg-[#F29EB0]/85"
          />
        </div>
      )}

      {/* Articulated character container */}
      <div
        className="relative will-change-transform"
        style={{
          aspectRatio: isGroom ? '363 / 497' : '383 / 430',
          height: isGroom
            ? 'clamp(104px, min(24vw, 27vh), 410px)'
            : 'clamp(94px, min(21.5vw, 24.5vh), 370px)',
          transform: `translate3d(0, ${-(bounceLift + idleBreath)}px, 0) rotate(${leanDeg}deg) scale(${scaleX}, ${scaleY})`,
          transformOrigin: '50% 85%',
        }}
      >
        {/* Hidden preload/accessibility image */}
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="sr-only"
          draggable={false}
        />

        {isGroom ? (
          /* ================= GROOM ARTICULATED LAYERS ================= */
          <div
            className={`relative h-full w-full ${
              isReflection ? '' : 'drop-shadow-[0_12px_16px_rgba(92,38,48,0.16)]'
            }`}
          >
            {/* Back Leg (Left) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(0% 62%, 46% 62%, 46% 93%, 0% 93%)',
                transformOrigin: '40% 66%',
                transform: `rotate(${backLegDeg}deg)`,
              }}
            />

            {/* Front Leg (Right) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(45% 63%, 95% 63%, 95% 100%, 45% 100%)',
                transformOrigin: '54% 68%',
                transform: `rotate(${frontLegDeg}deg)`,
              }}
            />

            {/* Back Arm (Left) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(0% 41%, 38% 41%, 38% 59%, 0% 59%)',
                transformOrigin: '36% 49%',
                transform: `rotate(${backArmDeg}deg)`,
              }}
            />

            {/* Front Arm (Right) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(68% 41%, 100% 41%, 100% 59%, 68% 59%)',
                transformOrigin: '70% 50%',
                transform: `rotate(${frontArmDeg}deg)`,
              }}
            />

            {/* Main Torso & Kurta Skirt (sits over hip/shoulder seams) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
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
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 4,
                clipPath: 'polygon(16% 0%, 98% 0%, 98% 43.5%, 16% 43.5%)',
                transformOrigin: '54% 41%',
                transform: `rotate(${headTiltDeg}deg)`,
              }}
            />
          </div>
        ) : (
          /* ================= BRIDE ARTICULATED LAYERS ================= */
          <div
            className={`relative h-full w-full ${
              isReflection ? '' : 'drop-shadow-[0_12px_16px_rgba(92,38,48,0.16)]'
            }`}
          >
            {/* Dupatta Tail (flowing charcoal scarf behind) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(61% 52%, 100% 52%, 100% 78%, 61% 78%)',
                transformOrigin: '63% 57%',
                transform: `rotate(${dupattaFlutterDeg}deg)`,
              }}
            />

            {/* Front Leg (Left) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(8% 73%, 48% 73%, 48% 100%, 8% 100%)',
                transformOrigin: '35% 76%',
                transform: `rotate(${frontLegDeg}deg)`,
              }}
            />

            {/* Back Leg (Right) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 1,
                clipPath: 'polygon(52% 73%, 96% 73%, 96% 98%, 52% 98%)',
                transformOrigin: '64% 76%',
                transform: `rotate(${backLegDeg}deg)`,
              }}
            />

            {/* Braid + Bow (bounces behind head) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(60% 30%, 100% 30%, 100% 56%, 60% 56%)',
                transformOrigin: '63% 40%',
                transform: `rotate(${hairFlutterDeg}deg)`,
              }}
            />

            {/* Far/Upper Outstretched Arm */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 2,
                clipPath: 'polygon(0% 41%, 25% 41%, 25% 57%, 0% 57%)',
                transformOrigin: '23% 49%',
                transform: `rotate(${backArmDeg}deg)`,
              }}
            />

            {/* Near/Lower Outstretched Arm */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 4,
                clipPath: 'polygon(12% 52%, 37% 52%, 37% 67%, 12% 67%)',
                transformOrigin: '34% 56%',
                transform: `rotate(${frontArmDeg}deg)`,
              }}
            />

            {/* Main Torso & Red Dress (sits over hip/dupatta seams) */}
            <img
              src={src}
              alt=""
              aria-hidden="true"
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
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain will-change-transform"
              style={{
                zIndex: 4,
                clipPath: 'polygon(4% 0%, 66% 0%, 66% 31%, 62% 43.5%, 4% 43.5%)',
                transformOrigin: '38% 42%',
                transform: `rotate(${headTiltDeg}deg)`,
              }}
            />
          </div>
        )}
      </div>

      {/* Dynamic Ground Contact Shadow */}
      {!isReflection && (
        <div
          aria-hidden="true"
          className="-mt-1 h-3 w-20 sm:w-28 rounded-full bg-[#7A444E]/35 blur-[4px] will-change-transform"
          style={{
            transform: `scaleX(${shadowScale})`,
            opacity: shadowOpacity,
          }}
        />
      )}
    </div>
  );
});

