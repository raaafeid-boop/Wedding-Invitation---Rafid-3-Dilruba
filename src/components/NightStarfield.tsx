import React, { useEffect, useRef } from 'react';
import {
  createRadialGlowSprite,
  getQualityTier,
  recordFrameTiming,
  syncCanvasSize,
  type SpriteBitmap,
} from '../utils/performance';

interface NightStarfieldProps {
  active: boolean;
}

interface StarSpec {
  xFrac: number;
  yFrac: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  colorIdx: number;
  sparkle: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  tailLen: number;
  colorIdx: number;
}

const STAR_COLORS = ['#FFF9E6', '#F8FAFF', '#FFE9EE', '#FFEAB8'];

let starGlowCache: SpriteBitmap[] | null = null;
function getStarGlowSprites(): SpriteBitmap[] {
  if (starGlowCache) return starGlowCache;
  starGlowCache = STAR_COLORS.map((hex) =>
    createRadialGlowSprite(6, [
      [0, hex],
      [0.35, hex],
      [1, 'rgba(255,255,255,0)'],
    ])
  );
  return starGlowCache;
}

const CONSTELLATIONS: Array<{
  stars: Array<[number, number]>;
  edges: Array<[number, number]>;
}> = [
  {
    stars: [
      [150, 96],
      [124, 72],
      [96, 84],
      [98, 118],
      [150, 158],
      [202, 118],
      [204, 84],
      [176, 72],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 0],
    ],
  },
  {
    stars: [
      [1210, 78],
      [1255, 64],
      [1304, 84],
      [1288, 126],
      [1234, 122],
      [1342, 66],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 0],
      [2, 5],
    ],
  },
  {
    stars: [
      [410, 56],
      [458, 74],
      [512, 62],
      [554, 92],
      [598, 76],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    stars: [
      [882, 54],
      [932, 42],
      [964, 74],
      [918, 92],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  },
];

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

export const NightStarfield: React.FC<NightStarfieldProps> = React.memo(({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const starSprites = getStarGlowSprites();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = 1;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = syncCanvasSize(canvas, ctx, vw, vh);
    };
    resize();

    const tier = getQualityTier(vw);
    const starCount = tier === 'lite' ? 42 : tier === 'balanced' ? 58 : 74;
    const stars: StarSpec[] = Array.from({ length: starCount }, (_, idx) => {
      const seed1 = ((idx * 173 + 29) % 1000) / 1000;
      const seed2 = ((idx * 311 + 57) % 1000) / 1000;
      return {
        xFrac: 0.03 + seed1 * 0.94,
        yFrac: 0.03 + Math.pow(seed2, 1.35) * 0.62,
        r: 0.8 + (idx % 4) * 0.42,
        baseAlpha: 0.36 + (idx % 5) * 0.12,
        phase: idx * 0.93,
        speed: 1.1 + (idx % 5) * 0.38,
        colorIdx: idx % STAR_COLORS.length,
        sparkle: idx % 7 === 0,
      };
    });

    const shootingStars: ShootingStar[] = [];
    let nextShootAt = performance.now() + 1800;

    const drawStaticOrFrame = (now: number, dt: number) => {
      const timeSec = now * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, vw, vh);

      // 1. Twinkling upper-sky starfield (zero save()/restore())
      ctx.lineWidth = 0.75;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = reducedMotion
          ? 0.85
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase));
        const alpha = Math.min(1, s.baseAlpha * twinkle);
        const sx = s.xFrac * vw;
        const sy = s.yFrac * vh;

        const sprite = starSprites[s.colorIdx];
        const d = s.r * 3.4;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite.canvas, sx - d * 0.5, sy - d * 0.5, d, d);

        if (s.sparkle && alpha > 0.48) {
          const arm = s.r * 3.8 * twinkle;
          ctx.strokeStyle = STAR_COLORS[s.colorIdx];
          ctx.beginPath();
          ctx.moveTo(sx - arm, sy);
          ctx.lineTo(sx + arm, sy);
          ctx.moveTo(sx, sy - arm);
          ctx.lineTo(sx, sy + arm);
          ctx.stroke();
        }
      }

      // 2. Slow romantic shooting stars gliding across upper night sky
      if (!reducedMotion && activeRef.current) {
        if (now >= nextShootAt) {
          nextShootAt = now + 3400 + Math.random() * 3200;
          const fromLeft = Math.random() > 0.38;
          const startX = fromLeft ? vw * (0.08 + Math.random() * 0.42) : vw * (0.5 + Math.random() * 0.42);
          const startY = vh * (0.04 + Math.random() * 0.22);
          const speed = 220 + Math.random() * 90;
          const angle = fromLeft ? 0.26 + Math.random() * 0.16 : Math.PI - (0.26 + Math.random() * 0.16);
          shootingStars.push({
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 1.45 + Math.random() * 0.55,
            tailLen: 74 + Math.random() * 44,
            colorIdx: Math.random() > 0.4 ? 0 : 2,
          });
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const sh = shootingStars[i];
          sh.life += dt;
          if (sh.life >= sh.maxLife) {
            swapRemove(shootingStars, i);
            continue;
          }
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;

          const t = sh.life / sh.maxLife;
          const env = Math.sin(t * Math.PI);
          const spd = Math.hypot(sh.vx, sh.vy) || 1;
          const ux = sh.vx / spd;
          const uy = sh.vy / spd;
          const tailX = sh.x - ux * sh.tailLen * env;
          const tailY = sh.y - uy * sh.tailLen * env;
          const midX = (tailX + sh.x) * 0.5;
          const midY = (tailY + sh.y) * 0.5;

          ctx.lineCap = 'round';
          // Outer faint tail
          ctx.globalAlpha = 0.24 * env;
          ctx.strokeStyle = STAR_COLORS[sh.colorIdx];
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(sh.x, sh.y);
          ctx.stroke();

          // Bright leading streak
          ctx.globalAlpha = 0.78 * env;
          ctx.strokeStyle = '#FFFDF6';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(midX, midY);
          ctx.lineTo(sh.x, sh.y);
          ctx.stroke();

          const headSprite = starSprites[sh.colorIdx];
          ctx.globalAlpha = env * 0.95;
          ctx.drawImage(headSprite.canvas, sh.x - 5.5, sh.y - 5.5, 11, 11);
        }
      }

      ctx.globalAlpha = 1;
    };

    window.addEventListener('resize', resize, { passive: true });

    if (!active || reducedMotion) {
      drawStaticOrFrame(performance.now(), 0);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const frameMs = now - lastTime;
      recordFrameTiming(frameMs);
      const dt = Math.min(0.05, Math.max(0.001, frameMs * 0.001));
      lastTime = now;
      drawStaticOrFrame(now, dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [active]);

  return (
    <div
      aria-hidden="true"
      style={{ contain: 'layout style paint' }}
      className={`pointer-events-none fixed inset-0 z-[6] overflow-hidden transition-opacity duration-700 will-change-[opacity] ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Delicate Constellations etched softly across the upper night sky */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-x-0 top-0 h-[56dvh] w-full"
        fill="none"
      >
        {CONSTELLATIONS.map((c, cIdx) => (
          <g key={`const-${cIdx}`}>
            {c.edges.map(([a, b], eIdx) => (
              <line
                key={`edge-${cIdx}-${eIdx}`}
                x1={c.stars[a][0]}
                y1={c.stars[a][1]}
                x2={c.stars[b][0]}
                y2={c.stars[b][1]}
                stroke="#FFF2D6"
                strokeOpacity="0.18"
                strokeWidth="0.75"
                strokeDasharray="3 3"
              />
            ))}
            {c.stars.map(([sx, sy], sIdx) => (
              <g key={`cstar-${cIdx}-${sIdx}`}>
                <circle cx={sx} cy={sy} r="3.4" fill="#FFE7B4" fillOpacity="0.22" />
                <circle cx={sx} cy={sy} r="1.4" fill="#FFFDF5" fillOpacity="0.88" />
              </g>
            ))}
          </g>
        ))}
      </svg>

      {/* Twinkling Starfield & Slow Shooting Stars Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});
