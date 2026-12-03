import React, { useEffect, useRef } from 'react';
import { getOptimalCanvasDpr } from '../utils/performance';

interface DancePetalSwirlProps {
  active: boolean;
  lightsOff: boolean;
}

interface SwirlPetal {
  angle: number;
  angVel: number;
  radiusFrac: number;
  liftMax: number;
  size: number;
  tilt: number;
  tiltSpeed: number;
  phase: number;
  color: string;
}

const DAY_PETAL_PALETTE = [
  '#F4A6BA',
  '#E87B98',
  '#FFF2EC',
  '#F7C5D0',
  '#F2D4AE',
  '#D96584',
];

const NIGHT_PETAL_PALETTE = [
  '#F8C6D0',
  '#FCE3B8',
  '#FFF4E8',
  '#F298B0',
  '#EBC18B',
  '#FAD6DF',
];

export const DancePetalSwirl: React.FC<DancePetalSwirlProps> = React.memo(({
  active,
  lightsOff,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightsOffRef = useRef(lightsOff);
  lightsOffRef.current = lightsOff;

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let width = 300;
    let height = 104;
    let dpr = getOptimalCanvasDpr();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(220, rect.width || 300);
      height = Math.max(80, rect.height || 104);
      dpr = getOptimalCanvasDpr();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(canvas);

    const SWIRL_DURATION_MS = 3800;
    let burstStartMs = 0;
    let petals: SwirlPetal[] = [];

    const spawnSwirlRing = (now: number) => {
      const palette = lightsOffRef.current ? NIGHT_PETAL_PALETTE : DAY_PETAL_PALETTE;
      const count = 16;
      const dir = Math.random() > 0.35 ? 1 : -1;
      petals = Array.from({ length: count }, (_, idx) => {
        const baseAngle = (idx / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        return {
          angle: baseAngle,
          angVel: dir * (1.75 + Math.random() * 0.75),
          radiusFrac: 0.44 + (idx % 4) * 0.14 + Math.random() * 0.12,
          liftMax: 6 + Math.random() * 14,
          size: 4.1 + Math.random() * 2.8,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: (Math.random() - 0.5) * 3.8,
          phase: idx * 0.7,
          color: palette[idx % palette.length],
        };
      });
      burstStartMs = now;
    };

    const drawPetal = (p: SwirlPetal, x: number, y: number, alpha: number, depthFront: boolean) => {
      const s = p.size * (depthFront ? 1.04 : 0.86);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.tilt);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = p.color;

      ctx.beginPath();
      ctx.moveTo(-s * 0.85, 0);
      ctx.bezierCurveTo(-s * 0.48, -s * 0.72, s * 0.44, -s * 0.8, s * 0.9, -s * 0.14);
      ctx.quadraticCurveTo(s * 0.64, 0, s * 0.9, s * 0.14);
      ctx.bezierCurveTo(s * 0.44, s * 0.8, -s * 0.48, s * 0.72, -s * 0.85, 0);
      ctx.closePath();
      ctx.fill();

      // Subtle ivory sheen along petal edge
      ctx.fillStyle = 'rgba(255, 253, 250, 0.38)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.12, -s * 0.14, s * 0.34, s * 0.14, -0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const scheduleNextSwirl = (delayMs: number) => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        if (disposed) return;
        if (document.hidden) {
          scheduleNextSwirl(1500);
          return;
        }
        const now = performance.now();
        spawnSwirlRing(now);
        lastTime = now;
        rafId = requestAnimationFrame(tick);
      }, delayMs);
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (document.hidden) {
        ctx.clearRect(0, 0, width, height);
        petals = [];
        scheduleNextSwirl(1800);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const elapsed = now - burstStartMs;
      const u = Math.min(1, elapsed / SWIRL_DURATION_MS);

      if (u >= 1) {
        petals = [];
        scheduleNextSwirl(5600 + Math.random() * 2800);
        return;
      }

      // Smooth bell fade-in & slow taper-out
      const fadeIn = Math.min(1, u / 0.24);
      const fadeOut = u > 0.64 ? Math.max(0, 1 - (u - 0.64) / 0.36) : 1;
      const envelope = fadeIn * fadeIn * fadeOut;

      // Elliptical ring expands subtly with their slow-dance turn
      const expand = 0.78 + Math.sin(u * Math.PI * 0.85) * 0.26;
      const cx = width * 0.5;
      const cy = height * 0.64;
      const maxRx = width * 0.41;
      const maxRy = height * 0.21;

      const renderList = petals.map((p) => {
        p.angle += p.angVel * dt * (1.12 - u * 0.28);
        p.tilt += p.tiltSpeed * dt;

        const rx = maxRx * p.radiusFrac * expand;
        const ry = maxRy * p.radiusFrac * expand;
        const x = cx + Math.cos(p.angle) * rx;
        const sinA = Math.sin(p.angle);
        const lift = Math.sin(u * Math.PI) * p.liftMax + Math.sin(now * 0.004 + p.phase) * 2.2;
        const y = cy + sinA * ry - lift;

        const depthFront = sinA >= 0;
        const depthFade = depthFront ? 1 : 0.48;
        const alpha = envelope * depthFade * (lightsOffRef.current ? 0.78 : 0.68);

        return { p, x, y, alpha, sinA, depthFront };
      });

      renderList.sort((a, b) => a.sinA - b.sinA);

      if (envelope > 0.15) {
        ctx.save();
        ctx.strokeStyle = lightsOffRef.current
          ? `rgba(255, 224, 178, ${(envelope * 0.14).toFixed(3)})`
          : `rgba(244, 172, 190, ${(envelope * 0.18).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 2, maxRx * 0.62 * expand, maxRy * 0.58 * expand, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      for (const item of renderList) {
        drawPetal(item.p, item.x, item.y, item.alpha, item.depthFront);
      }

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize);
    scheduleNextSwirl(1450);

    return () => {
      disposed = true;
      window.clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-1 sm:bottom-0 left-1/2 z-[15] h-[clamp(86px,13vh,180px)] w-[clamp(240px,26vw,520px)] -translate-x-1/2 motion-reduce:hidden"
    />
  );
});
