import React, { useEffect, useRef } from 'react';
import { getOptimalCanvasDpr, isConstrainedViewportOrDevice } from '../utils/performance';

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
  color: string;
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
  tint: string;
}

const STAR_COLORS = ['#FFF9E6', '#F8FAFF', '#FFE9EE', '#FFEAB8'];

const CONSTELLATIONS: Array<{
  stars: Array<[number, number]>;
  edges: Array<[number, number]>;
}> = [
  // Upper-left delicate romantic heart constellation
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
  // Upper-right celestial crown / lyre constellation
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
  // High center-left sweeping dipper arc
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
  // High center-right quiet diamond cluster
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

export const NightStarfield: React.FC<NightStarfieldProps> = React.memo(({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = getOptimalCanvasDpr(vw);

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = getOptimalCanvasDpr(vw);
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const starCount = isConstrainedViewportOrDevice(vw) ? 50 : 74;
    const stars: StarSpec[] = Array.from({ length: starCount }, (_, idx) => {
      const seed1 = ((idx * 173 + 29) % 1000) / 1000;
      const seed2 = ((idx * 311 + 57) % 1000) / 1000;
      return {
        xFrac: 0.03 + seed1 * 0.94,
        yFrac: 0.03 + Math.pow(seed2, 1.35) * 0.62,
        r: 0.75 + (idx % 4) * 0.42,
        baseAlpha: 0.35 + (idx % 5) * 0.12,
        phase: idx * 0.93,
        speed: 1.1 + (idx % 5) * 0.38,
        color: STAR_COLORS[idx % STAR_COLORS.length],
        sparkle: idx % 7 === 0,
      };
    });

    const shootingStars: ShootingStar[] = [];
    let nextShootAt = performance.now() + 1800;

    const drawStaticOrFrame = (now: number, dt: number) => {
      const timeSec = now * 0.001;
      ctx.clearRect(0, 0, vw, vh);

      // 1. Twinkling upper-sky starfield
      for (const s of stars) {
        const twinkle = reducedMotion
          ? 0.85
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase));
        const alpha = Math.min(1, s.baseAlpha * twinkle);
        const sx = s.xFrac * vw;
        const sy = s.yFrac * vh;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.sparkle && alpha > 0.45) {
          const arm = s.r * 3.8 * twinkle;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(sx - arm, sy);
          ctx.lineTo(sx + arm, sy);
          ctx.moveTo(sx, sy - arm);
          ctx.lineTo(sx, sy + arm);
          ctx.stroke();
        }
        ctx.restore();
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
            tint: Math.random() > 0.4 ? '#FFF6D6' : '#FFE8EE',
          });
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const sh = shootingStars[i];
          sh.life += dt;
          if (sh.life >= sh.maxLife) {
            shootingStars.splice(i, 1);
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

          const grad = ctx.createLinearGradient(tailX, tailY, sh.x, sh.y);
          grad.addColorStop(0, 'rgba(255, 246, 214, 0)');
          grad.addColorStop(0.65, `rgba(255, 246, 214, ${(0.38 * env).toFixed(3)})`);
          grad.addColorStop(1, `rgba(255, 253, 246, ${(0.92 * env).toFixed(3)})`);

          ctx.save();
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(sh.x, sh.y);
          ctx.stroke();

          ctx.fillStyle = sh.tint;
          ctx.globalAlpha = env * 0.95;
          ctx.beginPath();
          ctx.arc(sh.x, sh.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    };

    window.addEventListener('resize', resize);

    if (!active) {
      drawStaticOrFrame(performance.now(), 0);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    if (reducedMotion) {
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
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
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
      className={`pointer-events-none fixed inset-0 z-[6] overflow-hidden transition-opacity duration-700 will-change-[opacity] ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Delicate Constellations etched softly across the upper night sky */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-x-0 top-0 h-[56vh] w-full"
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
