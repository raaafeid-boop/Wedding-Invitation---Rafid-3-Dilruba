import React, { useEffect, useRef } from 'react';
import { getOptimalCanvasDpr } from '../utils/performance';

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
  color: string;
  shape: 'ribbon' | 'heart' | 'petal' | 'sparkle';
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

const MAX_ACTIVE_PARTICLES = 520;

function drawHeart(ctx: CanvasRenderingContext2D, size: number) {
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(0, -s * 0.35, -s, -s * 0.35, -s, s * 0.25);
  ctx.bezierCurveTo(-s, s * 0.75, 0, s * 1.05, 0, s * 1.25);
  ctx.bezierCurveTo(0, s * 1.05, s, s * 0.75, s, s * 0.25);
  ctx.bezierCurveTo(s, -s * 0.35, 0, -s * 0.35, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

function drawSparkle(ctx: CanvasRenderingContext2D, size: number) {
  const outer = size * 0.65;
  const inner = size * 0.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, size: number) {
  const r = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.85, -r * 0.4, r * 0.85, r * 0.65, 0, r);
  ctx.bezierCurveTo(-r * 0.85, r * 0.65, -r * 0.85, -r * 0.4, 0, -r);
  ctx.closePath();
  ctx.fill();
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = getOptimalCanvasDpr(width);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = getOptimalCanvasDpr(width);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: ConfettiParticle[] = [];
    const activeTimers = new Set<number>();
    let rafId = 0;
    let lastTime = performance.now();
    let isLoopRunning = false;

    const getOrigin = () => {
      const rect = originElementRef.current?.getBoundingClientRect();
      return {
        originX: rect ? rect.left + rect.width * 0.5 : width * 0.5,
        originY: rect ? rect.top + rect.height * 0.55 : height * 0.42,
        stageTop: rect ? rect.top : height * 0.14,
      };
    };

    const trimCap = () => {
      if (particles.length > MAX_ACTIVE_PARTICLES) {
        particles.splice(0, particles.length - MAX_ACTIVE_PARTICLES);
      }
    };

    const spawnBurstWave = (count: number, speedScale: number) => {
      const { originX, originY } = getOrigin();
      const shapes: ConfettiParticle['shape'][] = ['ribbon', 'heart', 'petal', 'sparkle'];
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
        const speed = (210 + Math.random() * 410) * speedScale;
        const shape = shapes[i % shapes.length];
        particles.push({
          x: originX + (Math.random() - 0.5) * 32,
          y: originY + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60 * speedScale,
          size: shape === 'sparkle' ? 6 + Math.random() * 6 : 7 + Math.random() * 7,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          shape,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 6,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 3 + Math.random() * 5,
          gravity: shape === 'petal' || shape === 'sparkle' ? 145 : 230,
          drag: shape === 'petal' ? 2.1 : 1.65,
          age: 0,
          life: 2.8 + Math.random() * 1.8,
        });
      }
      trimCap();
    };

    const spawnRainWave = (count: number) => {
      const { originX, stageTop } = getOrigin();
      const shapes: ConfettiParticle['shape'][] = ['ribbon', 'heart', 'petal', 'sparkle'];
      const spreadX = Math.min(width * 0.72, 920);
      const startTop = Math.max(-24, stageTop - 90);

      for (let i = 0; i < count; i++) {
        const shape = shapes[(i + Math.floor(Math.random() * 4)) % shapes.length];
        particles.push({
          x: originX + (Math.random() - 0.5) * spreadX,
          y: startTop - Math.random() * 60,
          vx: (Math.random() - 0.5) * 65,
          vy: 85 + Math.random() * 135,
          size: shape === 'sparkle' ? 6.5 + Math.random() * 5.5 : 7.5 + Math.random() * 7,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          shape,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 4.5,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 2.6 + Math.random() * 4.2,
          gravity: shape === 'petal' || shape === 'sparkle' ? 75 : 115,
          drag: shape === 'petal' ? 1.8 : 1.35,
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

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life || p.y > height + 40) {
          particles.splice(i, 1);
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

        ctx.save();
        ctx.globalAlpha = alpha * 0.94;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const flutterScaleX = p.shape === 'sparkle' ? 1 : 0.35 + 0.65 * Math.abs(Math.cos(p.tilt));
        ctx.scale(flutterScaleX, 1);
        ctx.fillStyle = p.color;

        if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
        } else if (p.shape === 'heart') {
          drawHeart(ctx, p.size);
        } else if (p.shape === 'petal') {
          drawPetal(ctx, p.size);
        } else {
          drawSparkle(ctx, p.size);
        }

        ctx.restore();
      }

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

    // Initial celebratory reunion burst (staggered gently so frame budget stays smooth)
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
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
});

