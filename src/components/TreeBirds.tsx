import React, { useEffect, useRef, useState } from 'react';

interface TreeBirdsProps {
  active: boolean;
  isReuniting: boolean;
  onBirdTap?: (x: number, y: number) => void;
}

type TreeSide = 'left' | 'right';
type BirdPhase = 'perched' | 'flying' | 'landing';

interface BirdPlumage {
  name: string;
  body: string;
  wing: string;
  belly: string;
  crest?: string;
  beak: string;
}

interface BirdBatch {
  label: string;
  pair: [BirdPlumage, BirdPlumage];
}

const BIRD_BATCHES: BirdBatch[] = [
  {
    label: 'Rose Garden Finches',
    pair: [
      {
        name: 'Rose Finch',
        body: '#8D5A64',
        wing: '#6B404A',
        belly: '#F4DCD6',
        beak: '#DDA771',
      },
      {
        name: 'Blush Sparrow',
        body: '#A26D76',
        wing: '#7A4C55',
        belly: '#FAF0EC',
        beak: '#E0AC78',
      },
    ],
  },
  {
    label: 'Golden Sunbirds',
    pair: [
      {
        name: 'Golden Oriole',
        body: '#DF9B3E',
        wing: '#7A542E',
        belly: '#FFF3C6',
        beak: '#C87E46',
      },
      {
        name: 'Saffron Finch',
        body: '#E8B154',
        wing: '#946738',
        belly: '#FFF8DE',
        beak: '#D68E52',
      },
    ],
  },
  {
    label: 'Sky Bluebirds',
    pair: [
      {
        name: 'Cerulean Bluebird',
        body: '#5D8FBE',
        wing: '#3E6791',
        belly: '#F7E2D4',
        beak: '#D99E6A',
      },
      {
        name: 'Mist Bluebird',
        body: '#79A7D1',
        wing: '#4D78A3',
        belly: '#FFF2E6',
        beak: '#DDA673',
      },
    ],
  },
  {
    label: 'Ivory Love-Doves',
    pair: [
      {
        name: 'Ivory Dove',
        body: '#FFFDF8',
        wing: '#EFE3DB',
        belly: '#F7EAE3',
        beak: '#D59C6F',
      },
      {
        name: 'Pearl Dove',
        body: '#FAF3EE',
        wing: '#E5D3CA',
        belly: '#FFFDF9',
        beak: '#D59C6F',
      },
    ],
  },
  {
    label: 'Sage & Coral Songbirds',
    pair: [
      {
        name: 'Sage Warbler',
        body: '#67947A',
        wing: '#476E58',
        belly: '#F9C9B6',
        beak: '#DCA46E',
      },
      {
        name: 'Coral Robin',
        body: '#E2877B',
        wing: '#8C5954',
        belly: '#FFF2E8',
        beak: '#CFA06A',
      },
    ],
  },
];

interface PerchSpec {
  xPct: number;
  svgY: number; // within 0..360 midMeadow viewBox
  facing: 1 | -1;
  scale: number;
}

const TREE_PERCHES: Record<TreeSide, [PerchSpec, PerchSpec]> = {
  // Left blossoming tree canopy (x ~4.2%..6.4%)
  left: [
    { xPct: 4.1, svgY: 31, facing: 1, scale: 1.05 },
    { xPct: 6.3, svgY: 44, facing: 1, scale: 0.9 },
  ],
  // Right blossoming tree canopy (x ~93.7%..95.9%)
  right: [
    { xPct: 95.9, svgY: 29, facing: -1, scale: 1.05 },
    { xPct: 93.7, svgY: 42, facing: -1, scale: 0.9 },
  ],
};

const FLY_DURATION_MS = 6400;
const LAND_DURATION_MS = 1650;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

interface TreeFlightState {
  phase: BirdPhase;
  batchIndex: number;
  phaseStartMs: number;
}

export const TreeBirds: React.FC<TreeBirdsProps> = React.memo(({
  active,
  isReuniting,
  onBirdTap,
}) => {
  const [trees, setTrees] = useState<Record<TreeSide, TreeFlightState>>({
    left: { phase: 'perched', batchIndex: 0, phaseStartMs: 0 },
    right: { phase: 'perched', batchIndex: 3, phaseStartMs: 0 },
  });

  const treesRef = useRef(trees);
  treesRef.current = trees;

  const birdElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const wingElRefs = useRef<Record<string, SVGGElement | null>>({});

  const getPerchPx = (side: TreeSide, idx: 0 | 1, vw: number, vh: number) => {
    const spec = TREE_PERCHES[side][idx];
    const meadowFrac = vw >= 640 ? 0.5016 : 0.4712; // matches h-[62%]/h-[66%] * h-[76%] in Part1GardenBackdrop
    const bottomFrac = (1 - spec.svgY / 360) * meadowFrac;
    return {
      x: (spec.xPct / 100) * vw,
      y: vh * (1 - bottomFrac),
      facing: spec.facing,
      scale: spec.scale,
    };
  };

  useEffect(() => {
    if (!active) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let vw = Math.max(320, window.innerWidth);
    let vh = Math.max(320, window.innerHeight);
    let rafId = 0;
    let lastIdleUpdate = 0;

    const updatePositions = (now: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(updatePositions);
        return;
      }

      const bothPerched =
        treesRef.current.left.phase === 'perched' &&
        treesRef.current.right.phase === 'perched';

      if (bothPerched && lastIdleUpdate !== 0 && now - lastIdleUpdate < 66) {
        rafId = requestAnimationFrame(updatePositions);
        return;
      }
      if (bothPerched) {
        lastIdleUpdate = now;
      }

      const tSec = now * 0.001;

      (['left', 'right'] as TreeSide[]).forEach((side) => {
        const st = treesRef.current[side];
        const elapsed = now - st.phaseStartMs;

        // Advance phase transitions cleanly when timers elapse
        if (st.phase === 'flying' && elapsed >= FLY_DURATION_MS) {
          setTrees((prev) => {
            if (prev[side].phase !== 'flying') return prev;
            return {
              ...prev,
              [side]: {
                phase: 'landing',
                batchIndex: (prev[side].batchIndex + 1) % BIRD_BATCHES.length,
                phaseStartMs: performance.now(),
              },
            };
          });
        } else if (st.phase === 'landing' && elapsed >= LAND_DURATION_MS) {
          setTrees((prev) => {
            if (prev[side].phase !== 'landing') return prev;
            return {
              ...prev,
              [side]: {
                ...prev[side],
                phase: 'perched',
                phaseStartMs: performance.now(),
              },
            };
          });
        }

        ([0, 1] as const).forEach((idx) => {
          const key = `${side}-${idx}`;
          const el = birdElRefs.current[key];
          const wingEl = wingElRefs.current[key];
          if (!el) return;

          const perch = getPerchPx(side, idx, vw, vh);

          if (st.phase === 'perched' || reducedMotion) {
            const idleBob = reducedMotion ? 0 : Math.sin(tSec * 2.2 + idx * 1.9 + (side === 'right' ? 1 : 0)) * 1.4;
            const headNod = reducedMotion ? 0 : Math.sin(tSec * 1.3 + idx * 2.4) * 3;
            el.style.opacity = '1';
            el.style.transform = `translate3d(${perch.x.toFixed(1)}px, ${(perch.y + idleBob).toFixed(1)}px, 0) translate(-50%, -82%) scaleX(${perch.facing}) scale(${perch.scale}) rotate(${headNod.toFixed(1)}deg)`;
            if (wingEl) {
              wingEl.style.transform = 'rotate(0deg) scaleY(1)';
            }
            return;
          }

          if (st.phase === 'flying') {
            const u = clamp01(elapsed / FLY_DURATION_MS);
            const staggerU = clamp01((elapsed - idx * 130) / (FLY_DURATION_MS - 130));
            const dirSign = side === 'left' ? 1 : -1;

            // Smooth takeoff -> wide sky loop -> glide toward outer upper sky
            const climb = easeOutCubic(clamp01(staggerU / 0.24));
            const loopAngle = staggerU * Math.PI * 2.35 + (idx === 1 ? 0.36 : 0);
            const skyCenterX = vw * 0.5;
            const skyCenterY = vh * (0.21 + idx * 0.045);
            const loopRx = vw * (0.31 + idx * 0.05);
            const loopRy = vh * (0.09 + idx * 0.025);

            const loopX = skyCenterX - dirSign * Math.cos(loopAngle) * loopRx;
            const loopY = skyCenterY - Math.sin(loopAngle) * loopRy + Math.sin(staggerU * Math.PI * 5 + idx) * 10;

            // Exit glide upward toward outer sky during final 18%
            const exitBlend = easeInOutQuad(clamp01((staggerU - 0.82) / 0.18));
            const exitX = side === 'left' ? vw * 1.06 : -vw * 0.06;
            const exitY = vh * (0.12 + idx * 0.05);

            const curX = lerp(lerp(perch.x, loopX, climb), exitX, exitBlend);
            const curY = lerp(lerp(perch.y, loopY, climb), exitY, exitBlend);

            // Compute instantaneous velocity heading for realistic banking & flip
            const nextU = Math.min(1, staggerU + 0.015);
            const nClimb = easeOutCubic(clamp01(nextU / 0.24));
            const nLoopAngle = nextU * Math.PI * 2.35 + (idx === 1 ? 0.36 : 0);
            const nLoopX = skyCenterX - dirSign * Math.cos(nLoopAngle) * loopRx;
            const nLoopY = skyCenterY - Math.sin(nLoopAngle) * loopRy;
            const nExitBlend = easeInOutQuad(clamp01((nextU - 0.82) / 0.18));
            const nextX = lerp(lerp(perch.x, nLoopX, nClimb), exitX, nExitBlend);
            const nextY = lerp(lerp(perch.y, nLoopY, nClimb), exitY, nExitBlend);

            const vx = nextX - curX;
            const vy = nextY - curY;
            const flyFacing = vx >= 0 ? 1 : -1;
            const pitchDeg = Math.max(-28, Math.min(24, (Math.atan2(vy, Math.max(2, Math.abs(vx))) * 180) / Math.PI));

            const fadeOut = u > 0.88 ? clamp01((1 - u) / 0.12) : 1;
            el.style.opacity = fadeOut.toFixed(3);
            el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) translate(-50%, -65%) scaleX(${flyFacing}) scale(${(perch.scale * 0.96).toFixed(2)}) rotate(${pitchDeg.toFixed(1)}deg)`;

            if (wingEl) {
              const flap = Math.sin(tSec * 24 + idx * 1.4);
              wingEl.style.transform = `translateY(${(-4 + flap * 3.5).toFixed(1)}px) scaleY(${(0.35 + 0.85 * Math.abs(flap)).toFixed(2)}) rotate(${(-28 + flap * 34).toFixed(1)}deg)`;
            }
            return;
          }

          if (st.phase === 'landing') {
            const staggerU = clamp01((elapsed - idx * 160) / (LAND_DURATION_MS - 160));
            const easeU = easeOutCubic(staggerU);

            const startX = side === 'left' ? vw * (0.28 + idx * 0.08) : vw * (0.72 - idx * 0.08);
            const startY = vh * (0.06 + idx * 0.035);
            const arcLift = Math.sin(staggerU * Math.PI) * -26;

            const curX = lerp(startX, perch.x, easeU);
            const curY = lerp(startY, perch.y, easeU) + arcLift;

            // As they approach branch, orient to perch.facing
            const flyFacing = staggerU < 0.72 ? (perch.x >= startX ? 1 : -1) : perch.facing;
            const flareDeg = (1 - easeU) * -14;

            el.style.opacity = clamp01(staggerU / 0.18).toFixed(3);
            el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) translate(-50%, -82%) scaleX(${flyFacing}) scale(${perch.scale}) rotate(${flareDeg.toFixed(1)}deg)`;

            if (wingEl) {
              const brakeFlap = Math.sin(tSec * 18 + idx) * (1 - easeU * 0.85);
              wingEl.style.transform = `translateY(${(-2.5 * (1 - easeU) + brakeFlap * 2.2).toFixed(1)}px) rotate(${(-24 * (1 - easeU) + brakeFlap * 24).toFixed(1)}deg)`;
            }
          }
        });
      });

      rafId = requestAnimationFrame(updatePositions);
    };

    const onResize = () => {
      vw = Math.max(320, window.innerWidth);
      vh = Math.max(320, window.innerHeight);
      lastIdleUpdate = 0;
    };
    window.addEventListener('resize', onResize, { passive: true });

    rafId = requestAnimationFrame(updatePositions);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [active]);

  const handleTriggerTree = (side: TreeSide, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const cur = treesRef.current[side];
    if (cur.phase !== 'perched' || isReuniting) return;

    const rect = e.currentTarget.getBoundingClientRect();
    onBirdTap?.(rect.left + rect.width / 2, rect.top + rect.height / 2);

    setTrees((prev) => ({
      ...prev,
      [side]: {
        ...prev[side],
        phase: 'flying',
        phaseStartMs: performance.now(),
      },
    }));
  };

  if (!active) return null;

  return (
    <div style={{ contain: 'layout style' }} className="pointer-events-none fixed inset-0 z-[21] overflow-hidden select-none">
      {/* Rendered Perched & Flying Tree Birds */}
      {(['left', 'right'] as TreeSide[]).map((side) => {
        const st = trees[side];
        const batch = BIRD_BATCHES[st.batchIndex % BIRD_BATCHES.length];

        return ([0, 1] as const).map((idx) => {
          const bird = batch.pair[idx];
          const key = `${side}-${idx}`;
          const isFlying = st.phase !== 'perched';

          return (
            <div
              key={key}
              ref={(el) => {
                birdElRefs.current[key] = el;
              }}
              aria-hidden="true"
              style={{ left: 0, top: 0 }}
              className="pointer-events-none absolute h-[clamp(26px,3.2dvh,54px)] w-[clamp(34px,4.2dvh,70px)] will-change-transform"
            >
              <svg
                viewBox="0 0 36 28"
                className="h-full w-full overflow-visible"
                fill="none"
              >
                {/* Delicate branch claws (visible when perched) */}
                {!isFlying && (
                  <g stroke="#6E4E46" strokeWidth="1.2" strokeLinecap="round">
                    <line x1="15.5" y1="21" x2="14.5" y2="25" />
                    <line x1="19.5" y1="21" x2="20" y2="25" />
                  </g>
                )}

                {/* Fanned Tail */}
                <path d="M9.5 16.5 L1.5 12 L2.5 15.8 L9.5 18.8 Z" fill={bird.wing} />

                {/* Rounded Songbird Body */}
                <ellipse cx="16.5" cy="17.2" rx="7.6" ry="5.1" fill={bird.body} />

                {/* Warm Sunlit Breast */}
                <path
                  d="M13 19.6 C16.5 22.4, 21.8 21.4, 23.6 17.8 C21.2 19.6, 16.8 20.1, 13 19.6 Z"
                  fill={bird.belly}
                />

                {/* Expressive Wing (tucked when perched, flapping when flying) */}
                <g
                  ref={(el) => {
                    wingElRefs.current[key] = el;
                  }}
                  style={{ transformOrigin: '16px 16px' }}
                >
                  {isFlying ? (
                    <path
                      d="M19 16 C17 7.5, 10 2.5, 4.5 3.5 C7 8.5, 10.5 13, 14 16.5 Z"
                      fill={bird.wing}
                    />
                  ) : (
                    <path
                      d="M11 16.4 C15 14, 19.4 14.8, 20.4 17.6 C17.5 19.2, 13.2 18.6, 11 16.4 Z"
                      fill={bird.wing}
                    />
                  )}
                </g>

                {/* Head, Beak & Eye */}
                <circle cx="22.4" cy="13.2" r="3.9" fill={bird.body} />
                <polygon points="25.8,12.4 30.2,13.5 25.8,14.8" fill={bird.beak} />
                <circle cx="23.5" cy="12.6" r="0.82" fill="#23181B" />
                <circle cx="23.75" cy="12.35" r="0.28" fill="#FFFFFF" />
              </svg>
            </div>
          );
        });
      })}

      {/* Clickable Tree-Bird Hotspots (active whenever that tree's birds are perched) */}
      {!isReuniting &&
        (['left', 'right'] as TreeSide[]).map((side) => {
          const st = trees[side];
          if (st.phase !== 'perched') return null;

          return (
            <button
              key={`hotspot-${side}`}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleTriggerTree(side, e)}
              aria-label={`Click the ${BIRD_BATCHES[st.batchIndex].label} perched on the ${side} tree to let them fly away`}
              className={`pointer-events-auto absolute bottom-[40%] sm:bottom-[43%] ${
                side === 'left' ? 'left-[1.2%] sm:left-[2%]' : 'right-[1.2%] sm:right-[2%]'
              } h-[clamp(54px,7vw,120px)] w-[clamp(62px,8vw,140px)] cursor-pointer rounded-full bg-transparent transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]`}
            />
          );
        })}
    </div>
  );
});
