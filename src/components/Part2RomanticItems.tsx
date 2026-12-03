import React, { useEffect, useRef } from 'react';
import { getOptimalCanvasDpr } from '../utils/performance';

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
  kind: 'gold' | 'petal' | 'heart';
}

export const Part2RomanticItems: React.FC<Part2RomanticItemsProps> = React.memo(({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<DustParticle[]>([]);
  const lastTrailRef = useRef({ x: -999, y: -999, time: 0 });

  // Ambient 60fps Candlelight Stardust & Rose Petal canvas for Part 2 cursor/tap trails
  useEffect(() => {
    if (!active) {
      particlesRef.current = [];
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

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

    const spawnDust = (x: number, y: number, count: number, burst = false) => {
      const arr = particlesRef.current;
      const kinds: DustParticle['kind'][] = ['gold', 'petal', 'heart'];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = burst ? 18 + Math.random() * 48 : 6 + Math.random() * 16;
        const kind = kinds[i % kinds.length];
        arr.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (burst ? 22 : 12),
          size: kind === 'gold' ? 2 + Math.random() * 2 : 4.2 + Math.random() * 3.8,
          life: 0,
          maxLife: burst ? 1.15 + Math.random() * 0.55 : 0.85 + Math.random() * 0.45,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 2.5,
          kind,
        });
      }
      if (arr.length > 130) {
        arr.splice(0, arr.length - 130);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastTrailRef.current.x;
      const dy = e.clientY - lastTrailRef.current.y;
      if (Math.hypot(dx, dy) > 18 && now - lastTrailRef.current.time > 34) {
        lastTrailRef.current = { x: e.clientX, y: e.clientY, time: now };
        spawnDust(e.clientX, e.clientY, 1, false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea')) return;
      spawnDust(e.clientX, e.clientY, 6, true);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let rafId = 0;
    let isRunning = false;
    let lastTime = performance.now();

    const drawHeart = (size: number) => {
      const s = size * 0.52;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(s * 0.5, -s * 0.4, s * 1.35, s * 0.25, 0, s * 1.3);
      ctx.bezierCurveTo(-s * 1.35, s * 0.25, -s * 0.5, -s * 0.4, 0, s * 0.35);
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, vw, vh);

      const arr = particlesRef.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          arr.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 8 * dt;
        p.vx *= Math.exp(-1.5 * dt);
        p.rot += p.rotSpeed * dt;

        const alpha = (1 - p.life / p.maxLife) * 0.82;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle =
          p.kind === 'gold'
            ? '#F6CC82'
            : p.kind === 'petal'
              ? '#F3A1B4'
              : '#DF5A7A';

        if (p.kind === 'gold') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.45, p.size * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawHeart(p.size);
        }
        ctx.restore();
      }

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

    const onSpawnDust = (x: number, y: number, count: number, burst = false) => {
      spawnDust(x, y, count, burst);
      ensureLoopRunning();
    };

    const onMoveWrapped = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastTrailRef.current.x;
      const dy = e.clientY - lastTrailRef.current.y;
      if (Math.hypot(dx, dy) > 18 && now - lastTrailRef.current.time > 34) {
        lastTrailRef.current = { x: e.clientX, y: e.clientY, time: now };
        onSpawnDust(e.clientX, e.clientY, 1, false);
      }
    };

    const onDownWrapped = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea')) return;
      onSpawnDust(e.clientX, e.clientY, 6, true);
    };

    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onMoveWrapped, { passive: true });
    window.addEventListener('pointerdown', onDownWrapped, { passive: true });

    const onVisibilityChange = () => {
      if (!document.hidden && particlesRef.current.length > 0) {
        ensureLoopRunning();
      }
    };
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
      className="pointer-events-none fixed inset-0 z-[13] h-full w-full motion-reduce:hidden"
    />
  );
});
