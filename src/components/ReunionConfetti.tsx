import React, { useEffect, useRef } from 'react';
import {
  createHeartSprite,
  createOffscreenSprite,
  createSparkleSprite,
  getQualityTier,
  recordFrameTiming,
  syncCanvasSize,
  type SpriteBitmap,
} from '../utils/performance';

interface ReunionConfettiProps {
  active: boolean;
  burstKey: number;
  rainKey?: number;
  originElementRef: React.RefObject<HTMLDivElement | null>;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  colorIdx: number;
  shapeIdx: 0 | 1 | 2 | 3; // 0=ribbon, 1=heart, 2=petal, 3=sparkle
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
}

const PALETTE = [
  '#A6264B', // romantic burgundy
  '#E56B84', // rose pink
  '#F4B0BF', // soft blush
  '#DFB17B', // champagne gold
  '#F5D9B2', // warm pearl gold
  '#FFFDF9', // ivory paper
];

const BASE_SPRITE_SIZE = 16;

type ShapeSprites = [SpriteBitmap, SpriteBitmap, SpriteBitmap, SpriteBitmap];

let cachedSpriteBank: ShapeSprites[] | null = null;

function createRibbonSprite(color: string, size: number): SpriteBitmap {
  const box = size * 2.2;
  return createOffscreenSprite(box, box, 2, (ctx, cx, cy) => {
    ctx.fillStyle = color;
    ctx.fillRect(cx - size * 0.6, cy - size * 0.3, size * 1.2, size * 0.6);
  });
}

function createConfettiPetalSprite(color: string, size: number): SpriteBitmap {
  const box = size * 2.4;
  return createOffscreenSprite(box, box, 2, (ctx, cx, cy) => {
    const r = size * 0.55;
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.85, -r * 0.4, r * 0.85, r * 0.65, 0, r);
    ctx.bezierCurveTo(-r * 0.85, r * 0.65, -r * 0.85, -r * 0.4, 0, -r);
    ctx.closePath();
    ctx.fill();
  });
}

function getConfettiSpriteBank(): ShapeSprites[] {
  if (cachedSpriteBank) return cachedSpriteBank;
  cachedSpriteBank = PALETTE.map((color) => [
    createRibbonSprite(color, BASE_SPRITE_SIZE),
    createHeartSprite(color, BASE_SPRITE_SIZE),
    createConfettiPetalSprite(color, BASE_SPRITE_SIZE),
    createSparkleSprite(color, BASE_SPRITE_SIZE),
  ]);
  return cachedSpriteBank;
}

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

export const ReunionConfetti: React.FC<ReunionConfettiProps> = React.memo(({
  active,
  burstKey,
  rainKey = 0,
  originElementRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spawnRainRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active) {
      spawnRainRef.current = null;
      return;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const spriteBank = getConfettiSpriteBank();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = 1;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = syncCanvasSize(canvas, ctx, width, height);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const particles: ConfettiParticle[] = [];
    const activeTimers = new Set<number>();
    let rafId = 0;
    let lastTime = performance.now();
    let isLoopRunning = false;

    const getMaxParticles = () => {
      const tier = getQualityTier(width);
      return tier === 'lite' ? 220 : tier === 'balanced' ? 340 : 480;
    };

    const getOrigin = () => {
      const rect = originElementRef.current?.getBoundingClientRect();
      return {
        originX: rect ? rect.left + rect.width * 0.5 : width * 0.5,
        originY: rect ? rect.top + rect.height * 0.55 : height * 0.42,
        stageTop: rect ? rect.top : height * 0.14,
      };
    };

    const trimCap = () => {
      const cap = getMaxParticles();
      while (particles.length > cap) {
        particles.shift();
      }
    };

    const spawnBurstWave = (count: number, speedScale: number) => {
      const { originX, originY } = getOrigin();
      const tier = getQualityTier(width);
      const scaledCount =
        tier === 'lite' ? Math.round(count * 0.65) : tier === 'balanced' ? Math.round(count * 0.85) : count;

      for (let i = 0; i < scaledCount; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
        const speed = (210 + Math.random() * 410) * speedScale;
        const shapeIdx = (i & 3) as 0 | 1 | 2 | 3;
        particles.push({
          x: originX + (Math.random() - 0.5) * 32,
          y: originY + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60 * speedScale,
          size: shapeIdx === 3 ? 6 + Math.random() * 6 : 7 + Math.random() * 7,
          colorIdx: (Math.random() * PALETTE.length) | 0,
          shapeIdx,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 6,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 3 + Math.random() * 5,
          gravity: shapeIdx >= 2 ? 145 : 230,
          drag: shapeIdx === 2 ? 2.1 : 1.65,
          age: 0,
          life: 2.8 + Math.random() * 1.8,
        });
      }
      trimCap();
    };

    const spawnRainWave = (count: number) => {
      const { originX, stageTop } = getOrigin();
      const tier = getQualityTier(width);
      const scaledCount =
        tier === 'lite' ? Math.round(count * 0.65) : tier === 'balanced' ? Math.round(count * 0.85) : count;
      const spreadX = Math.min(width * 0.72, 920);
      const startTop = Math.max(-24, stageTop - 90);

      for (let i = 0; i < scaledCount; i++) {
        const shapeIdx = ((i + ((Math.random() * 4) | 0)) & 3) as 0 | 1 | 2 | 3;
        particles.push({
          x: originX + (Math.random() - 0.5) * spreadX,
          y: startTop - Math.random() * 60,
          vx: (Math.random() - 0.5) * 65,
          vy: 85 + Math.random() * 135,
          size: shapeIdx === 3 ? 6.5 + Math.random() * 5.5 : 7.5 + Math.random() * 7,
          colorIdx: (Math.random() * PALETTE.length) | 0,
          shapeIdx,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 4.5,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 2.6 + Math.random() * 4.2,
          gravity: shapeIdx >= 2 ? 75 : 115,
          drag: shapeIdx === 2 ? 1.8 : 1.35,
          age: 0,
          life: 4.1 + Math.random() * 1.8,
        });
      }
      trimCap();
    };

    const render = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        if (particles.length > 0) {
          rafId = requestAnimationFrame(render);
        } else {
          isLoopRunning = false;
        }
        return;
      }

      const frameMs = now - lastTime;
      recordFrameTiming(frameMs);
      const dt = Math.min(0.05, Math.max(0.001, frameMs * 0.001));
      lastTime = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life || p.y > height + 40) {
          swapRemove(particles, i);
          continue;
        }

        const dragFactor = Math.exp(-p.drag * dt);
        p.vx *= dragFactor;
        p.vy = p.vy * dragFactor + p.gravity * dt;

        const sway = Math.sin(p.age * 4.2 + p.tilt) * 34 * dt;
        p.x += p.vx * dt + sway;
        p.y += p.vy * dt;
        p.rotation += p.rotationSpeed * dt;
        p.tilt += p.tiltSpeed * dt;

        const lifeProgress = p.age / p.life;
        const alpha =
          lifeProgress < 0.08
            ? lifeProgress / 0.08
            : lifeProgress > 0.72
              ? Math.max(0, 1 - (lifeProgress - 0.72) / 0.28)
              : 1;

        const sprite = spriteBank[p.colorIdx][p.shapeIdx];
        const sizeScale = p.size / BASE_SPRITE_SIZE;
        const flutterScaleX =
          p.shapeIdx === 3
            ? sizeScale
            : sizeScale * (0.35 + 0.65 * Math.abs(Math.cos(p.tilt)));

        const cosR = Math.cos(p.rotation);
        const sinR = Math.sin(p.rotation);
        ctx.setTransform(
          cosR * flutterScaleX * dpr,
          sinR * flutterScaleX * dpr,
          -sinR * sizeScale * dpr,
          cosR * sizeScale * dpr,
          p.x * dpr,
          p.y * dpr
        );
        ctx.globalAlpha = alpha * 0.94;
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

      if (particles.length > 0) {
        rafId = requestAnimationFrame(render);
      } else {
        isLoopRunning = false;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const ensureLoopRunning = () => {
      if (isLoopRunning) return;
      isLoopRunning = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(render);
    };

    const scheduleTimer = (fn: () => void, delayMs: number) => {
      const id = window.setTimeout(() => {
        activeTimers.delete(id);
        fn();
      }, delayMs);
      activeTimers.add(id);
    };

    spawnRainRef.current = () => {
      spawnRainWave(40);
      ensureLoopRunning();
      scheduleTimer(() => {
        spawnRainWave(36);
        ensureLoopRunning();
      }, 280);
      scheduleTimer(() => {
        spawnRainWave(30);
        ensureLoopRunning();
      }, 580);
    };

    spawnBurstWave(60, 1.0);
    ensureLoopRunning();
    scheduleTimer(() => {
      spawnBurstWave(44, 0.88);
      ensureLoopRunning();
    }, 220);

    return () => {
      spawnRainRef.current = null;
      activeTimers.forEach((id) => window.clearTimeout(id));
      activeTimers.clear();
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, burstKey, originElementRef]);

  useEffect(() => {
    if (!active || rainKey <= 0) return;
    spawnRainRef.current?.();
  }, [active, rainKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ contain: 'layout style paint' }}
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
});
