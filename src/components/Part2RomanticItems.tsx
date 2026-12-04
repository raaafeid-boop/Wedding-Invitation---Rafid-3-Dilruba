import React, { useEffect, useRef } from 'react';
import {
  createFlowerPetalSprite,
  createHeartSprite,
  createRadialGlowSprite,
  getQualityTier,
  recordFrameTiming,
  syncCanvasSize,
  type SpriteBitmap,
} from '../utils/performance';

interface Part2RomanticItemsProps {
  active: boolean;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
  rotSpeed: number;
  kindIdx: 0 | 1 | 2; // 0=gold, 1=petal, 2=heart
}

let part2SpritesCache: [SpriteBitmap, SpriteBitmap, SpriteBitmap] | null = null;
function getPart2Sprites(): [SpriteBitmap, SpriteBitmap, SpriteBitmap] {
  if (part2SpritesCache) return part2SpritesCache;
  part2SpritesCache = [
    createRadialGlowSprite(8, [
      [0, 'rgba(255, 245, 208, 0.96)'],
      [0.45, 'rgba(246, 204, 130, 0.8)'],
      [1, 'rgba(246, 204, 130, 0)'],
    ]),
    createFlowerPetalSprite('#F3A1B4', '#FFF2EC', 8),
    createHeartSprite('#DF5A7A', 8),
  ];
  return part2SpritesCache;
}

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

export const Part2RomanticItems: React.FC<Part2RomanticItemsProps> = React.memo(({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<DustParticle[]>([]);
  const lastTrailRef = useRef({ x: -999, y: -999, time: 0 });

  useEffect(() => {
    if (!active) {
      particlesRef.current = [];
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const sprites = getPart2Sprites();
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = 1;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = syncCanvasSize(canvas, ctx, vw, vh);
    };
    resize();

    const getCap = () => {
      const tier = getQualityTier(vw);
      return tier === 'lite' ? 75 : tier === 'balanced' ? 105 : 140;
    };

    const spawnDust = (x: number, y: number, count: number, burst = false) => {
      const arr = particlesRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = burst ? 18 + Math.random() * 48 : 6 + Math.random() * 16;
        const kindIdx = (i % 3) as 0 | 1 | 2;
        arr.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (burst ? 22 : 12),
          size: kindIdx === 0 ? 3.5 + Math.random() * 3.2 : 4.2 + Math.random() * 3.8,
          life: 0,
          maxLife: burst ? 1.15 + Math.random() * 0.55 : 0.85 + Math.random() * 0.45,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 2.5,
          kindIdx,
        });
      }
      const cap = getCap();
      while (arr.length > cap) {
        arr.shift();
      }
    };

    let rafId = 0;
    let isRunning = false;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const frameMs = now - lastTime;
      recordFrameTiming(frameMs);
      const dt = Math.min(0.033, Math.max(0.001, frameMs * 0.001));
      lastTime = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, vw, vh);

      const arr = particlesRef.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          swapRemove(arr, i);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 8 * dt;
        p.vx *= Math.exp(-1.5 * dt);
        p.rot += p.rotSpeed * dt;

        const alpha = (1 - p.life / p.maxLife) * 0.84;
        const sprite = sprites[p.kindIdx];
        const scale = p.kindIdx === 0 ? p.size / 6 : p.size / 8;

        if (p.kindIdx === 0) {
          ctx.setTransform(scale * dpr, 0, 0, scale * dpr, p.x * dpr, p.y * dpr);
        } else {
          const cosR = Math.cos(p.rot);
          const sinR = Math.sin(p.rot);
          ctx.setTransform(
            cosR * scale * dpr,
            sinR * scale * dpr,
            -sinR * scale * dpr,
            cosR * scale * dpr,
            p.x * dpr,
            p.y * dpr
          );
        }
        ctx.globalAlpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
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

      if (arr.length > 0 && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        isRunning = false;
        if (arr.length === 0) {
          ctx.clearRect(0, 0, vw, vh);
        }
      }
    };

    const ensureLoopRunning = () => {
      if (isRunning || document.hidden) return;
      isRunning = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const onMoveWrapped = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastTrailRef.current.x;
      const dy = e.clientY - lastTrailRef.current.y;
      if (dx * dx + dy * dy > 324 && now - lastTrailRef.current.time > 34) {
        lastTrailRef.current = { x: e.clientX, y: e.clientY, time: now };
        spawnDust(e.clientX, e.clientY, 1, false);
        ensureLoopRunning();
      }
    };

    const onDownWrapped = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea')) return;
      spawnDust(e.clientX, e.clientY, 6, true);
      ensureLoopRunning();
    };

    const onVisibilityChange = () => {
      if (!document.hidden && particlesRef.current.length > 0) {
        ensureLoopRunning();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onMoveWrapped, { passive: true });
    window.addEventListener('pointerdown', onDownWrapped, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMoveWrapped);
      window.removeEventListener('pointerdown', onDownWrapped);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ contain: 'layout style paint' }}
      className="pointer-events-none fixed inset-0 z-[13] h-full w-full motion-reduce:hidden"
    />
  );
});
