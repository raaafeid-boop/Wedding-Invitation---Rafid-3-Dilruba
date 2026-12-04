import React, { useEffect, useRef } from 'react';
import {
  createFlowerPetalSprite,
  getQualityTier,
  recordFrameTiming,
  syncCanvasSize,
  type SpriteBitmap,
} from '../utils/performance';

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
  colorIdx: number;
  x: number;
  y: number;
  sinA: number;
  alpha: number;
  depthFront: boolean;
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

const BASE_PETAL_SIZE = 6;

let daySpritesCache: SpriteBitmap[] | null = null;
let nightSpritesCache: SpriteBitmap[] | null = null;

function getSwirlSprites(isNight: boolean): SpriteBitmap[] {
  if (isNight) {
    if (!nightSpritesCache) {
      nightSpritesCache = NIGHT_PETAL_PALETTE.map((fill) =>
        createFlowerPetalSprite(fill, 'rgba(255, 253, 250, 0.72)', BASE_PETAL_SIZE)
      );
    }
    return nightSpritesCache;
  }
  if (!daySpritesCache) {
    daySpritesCache = DAY_PETAL_PALETTE.map((fill) =>
      createFlowerPetalSprite(fill, 'rgba(255, 253, 250, 0.7)', BASE_PETAL_SIZE)
    );
  }
  return daySpritesCache;
}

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
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let width = 300;
    let height = 104;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(220, rect.width || 300);
      height = Math.max(80, rect.height || 104);
      dpr = syncCanvasSize(canvas, ctx, width, height);
    };
    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(canvas);

    const SWIRL_DURATION_MS = 3800;
    let burstStartMs = 0;
    let petals: SwirlPetal[] = [];
    const sortedIndices: number[] = [];

    const spawnSwirlRing = (now: number) => {
      const tier = getQualityTier();
      const count = tier === 'lite' ? 12 : 16;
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
          colorIdx: idx % DAY_PETAL_PALETTE.length,
          x: 0,
          y: 0,
          sinA: 0,
          alpha: 0,
          depthFront: true,
        };
      });
      sortedIndices.length = count;
      for (let i = 0; i < count; i++) {
        sortedIndices[i] = i;
      }
      burstStartMs = now;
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
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        petals = [];
        sortedIndices.length = 0;
        scheduleNextSwirl(1800);
        return;
      }

      const frameMs = now - lastTime;
      recordFrameTiming(frameMs);
      const dt = Math.min(0.05, Math.max(0.001, frameMs * 0.001));
      lastTime = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);

      const elapsed = now - burstStartMs;
      const u = Math.min(1, elapsed / SWIRL_DURATION_MS);

      if (u >= 1) {
        petals = [];
        sortedIndices.length = 0;
        scheduleNextSwirl(5600 + Math.random() * 2800);
        return;
      }

      const fadeIn = Math.min(1, u / 0.24);
      const fadeOut = u > 0.64 ? Math.max(0, 1 - (u - 0.64) / 0.36) : 1;
      const envelope = fadeIn * fadeIn * fadeOut;

      const expand = 0.78 + Math.sin(u * Math.PI * 0.85) * 0.26;
      const cx = width * 0.5;
      const cy = height * 0.64;
      const maxRx = width * 0.41;
      const maxRy = height * 0.21;
      const isNight = lightsOffRef.current;

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.angle += p.angVel * dt * (1.12 - u * 0.28);
        p.tilt += p.tiltSpeed * dt;

        const rx = maxRx * p.radiusFrac * expand;
        const ry = maxRy * p.radiusFrac * expand;
        p.x = cx + Math.cos(p.angle) * rx;
        const sinA = Math.sin(p.angle);
        p.sinA = sinA;
        const lift = Math.sin(u * Math.PI) * p.liftMax + Math.sin(now * 0.004 + p.phase) * 2.2;
        p.y = cy + sinA * ry - lift;

        p.depthFront = sinA >= 0;
        const depthFade = p.depthFront ? 1 : 0.48;
        p.alpha = envelope * depthFade * (isNight ? 0.78 : 0.68);
      }

      sortedIndices.sort((a, b) => petals[a].sinA - petals[b].sinA);

      if (envelope > 0.15) {
        ctx.strokeStyle = isNight
          ? `rgba(255, 224, 178, ${(envelope * 0.14).toFixed(3)})`
          : `rgba(244, 172, 190, ${(envelope * 0.18).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy - 2,
          maxRx * 0.62 * expand,
          maxRy * 0.58 * expand,
          0,
          0.12 * Math.PI,
          0.88 * Math.PI
        );
        ctx.stroke();
      }

      const sprites = getSwirlSprites(isNight);
      for (let i = 0; i < sortedIndices.length; i++) {
        const p = petals[sortedIndices[i]];
        const sprite = sprites[p.colorIdx];
        const scale = (p.size / BASE_PETAL_SIZE) * (p.depthFront ? 1.04 : 0.86);
        const cosR = Math.cos(p.tilt);
        const sinR = Math.sin(p.tilt);
        ctx.setTransform(
          cosR * scale * dpr,
          sinR * scale * dpr,
          -sinR * scale * dpr,
          cosR * scale * dpr,
          p.x * dpr,
          p.y * dpr
        );
        ctx.globalAlpha = p.alpha < 0 ? 0 : p.alpha > 1 ? 1 : p.alpha;
        ctx.drawImage(
          sprite.canvas,
          -sprite.halfW,
          -sprite.halfH,
          sprite.logicalW,
          sprite.logicalH
        );
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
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
      style={{ contain: 'layout style paint' }}
      className="pointer-events-none absolute -bottom-1 sm:bottom-0 left-1/2 z-[15] h-[clamp(86px,13vh,180px)] w-[clamp(240px,26vw,520px)] -translate-x-1/2 motion-reduce:hidden"
    />
  );
});
