import React, { useEffect, useRef } from 'react';
import { getOptimalCanvasDpr, isConstrainedViewportOrDevice } from '../utils/performance';

interface WeatherLayerProps {
  progress: number;
  isReuniting: boolean;
  lightsOff: boolean;
}

interface Petal {
  x: number;
  y: number;
  size: number;
  baseVx: number;
  baseVy: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  rot: number;
  rotSpeed: number;
  tumblePhase: number;
  tumbleSpeed: number;
  alpha: number;
  depth: number;
  paletteIndex: number;
}

interface WindWisp {
  x: number;
  yFrac: number;
  len: number;
  amp: number;
  speed: number;
  phase: number;
  thickness: number;
  alpha: number;
}

const DAY_PETAL_PALETTE = [
  { fill: '#F4A4B8', vein: '#E27D96' }, // Soft blush rose
  { fill: '#E36B88', vein: '#B84764' }, // Romantic rose
  { fill: '#FFF1E8', vein: '#F0C7BA' }, // Cream sakura
  { fill: '#F9C4B4', vein: '#E09784' }, // Warm peach blossom
  { fill: '#EB8CA4', vein: '#C6647E' }, // Mauve pink
];

const NIGHT_PETAL_PALETTE = [
  { fill: '#F6B8C8', vein: '#DC859E' }, // Moonlit rose
  { fill: '#FFE7CF', vein: '#E6B88B' }, // Warm champagne glow
  { fill: '#F39CB2', vein: '#C86D86' }, // Candlelit pink
  { fill: '#FBECE2', vein: '#D9B29E' }, // Ivory silk
  { fill: '#E8A5B8', vein: '#BD748B' }, // Soft dusk rose
];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function drawFlowerPetal(
  ctx: CanvasRenderingContext2D,
  p: Petal,
  darkMode: boolean,
  opacity: number
) {
  const pal = (darkMode ? NIGHT_PETAL_PALETTE : DAY_PETAL_PALETTE)[p.paletteIndex];
  const tumble = Math.cos(p.tumblePhase);
  const scaleY = 0.32 + 0.68 * Math.abs(tumble);
  const s = p.size;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(1, scaleY);
  ctx.globalAlpha = opacity;

  // Curved notched flower petal silhouette
  ctx.fillStyle = pal.fill;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, 0);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.78, s * 0.48, -s * 0.88, s * 0.96, -s * 0.16);
  ctx.quadraticCurveTo(s * 0.72, 0, s * 0.96, s * 0.16);
  ctx.bezierCurveTo(s * 0.48, s * 0.88, -s * 0.55, s * 0.78, -s * 0.9, 0);
  ctx.closePath();
  ctx.fill();

  // Delicate center petal vein / shading fold
  ctx.strokeStyle = pal.vein;
  ctx.lineWidth = Math.max(0.6, s * 0.11);
  ctx.lineCap = 'round';
  ctx.globalAlpha = opacity * 0.55;
  ctx.beginPath();
  ctx.moveTo(-s * 0.65, 0);
  ctx.quadraticCurveTo(0, s * 0.08, s * 0.62, 0);
  ctx.stroke();

  ctx.restore();
}

export const WeatherLayer: React.FC<WeatherLayerProps> = React.memo(({
  progress,
  isReuniting,
  lightsOff,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mistWrapRef = useRef<HTMLDivElement | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const isReunitingRef = useRef(isReuniting);
  isReunitingRef.current = isReuniting;
  const lightsOffRef = useRef(lightsOff);
  lightsOffRef.current = lightsOff;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(320, window.innerWidth);
    let height = Math.max(320, window.innerHeight);

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(320, window.innerHeight);
      const dpr = getOptimalCanvasDpr(width);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const constrained = isConstrainedViewportOrDevice(width);

    // Gentle pool of tumbling flower petals driven by calm breeze + occasional short wind gusts
    const MAX_PETALS = constrained ? 38 : 54;
    const petals: Petal[] = Array.from({ length: MAX_PETALS }, (_, idx) => {
      const depth = 0.25 + ((idx * 37) % 75) / 100;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: 3.1 + depth * 3.8,
        baseVx: 6 + depth * 10,
        baseVy: 8 + depth * 11,
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 0.55 + Math.random() * 0.65,
        swayAmp: 6 + depth * 9,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.15,
        tumblePhase: Math.random() * Math.PI * 2,
        tumbleSpeed: 1.0 + Math.random() * 1.15,
        alpha: 0.34 + depth * 0.38,
        depth,
        paletteIndex: idx % DAY_PETAL_PALETTE.length,
      };
    });

    // Delicate wind-stream ribbons (subtle during calm, brisk during brief gusts)
    const MAX_WISPS = constrained ? 6 : 10;
    const wisps: WindWisp[] = Array.from({ length: MAX_WISPS }, (_, idx) => ({
      x: Math.random() * width,
      yFrac: 0.1 + ((idx * 0.081) % 0.8),
      len: 95 + (idx % 4) * 52,
      amp: 7 + (idx % 3) * 6,
      speed: 44 + (idx % 5) * 20,
      phase: idx * 1.19,
      thickness: 0.75 + (idx % 3) * 0.45,
      alpha: 0.1 + (idx % 4) * 0.04,
    }));

    let currentIntensity = 0.24;
    let currentWindStrength = 0.09;
    let gustStartedAt = performance.now() + 6500;
    let gustDurationMs = 3200;
    let gustStrength = 0.82;
    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        if (!reducedMotion) {
          rafId = requestAnimationFrame(drawFrame);
        }
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now * 0.001;

      const prox = isReunitingRef.current ? 1 : clamp01(progressRef.current);

      // Schedule occasional sudden short wind gusts (~3s burst every 12-20s)
      if (now > gustStartedAt + gustDurationMs) {
        gustStartedAt = now + 12000 + Math.random() * 8000;
        gustDurationMs = 2800 + Math.random() * 1100;
        gustStrength = 0.75 + Math.random() * 0.25;
      }

      let gustPulse = 0;
      if (now >= gustStartedAt && now <= gustStartedAt + gustDurationMs) {
        const u = (now - gustStartedAt) / gustDurationMs;
        // Quick sudden ramp-in (first 22%), brief peak, smooth tail fade
        const shape = u < 0.22 ? Math.sin((u / 0.22) * (Math.PI / 2)) : Math.cos(((u - 0.22) / 0.78) * (Math.PI / 2));
        gustPulse = Math.pow(Math.max(0, shape), 1.35) * gustStrength;
      }

      const gentleBreath = 0.5 + 0.5 * Math.sin(t * 0.16);
      const targetIntensity = clamp01(0.2 + prox * 0.08 + gentleBreath * 0.06 + gustPulse * 0.66);
      const targetWind = clamp01(0.06 + gentleBreath * 0.06 + gustPulse * 0.88);

      // Fast response when a sudden gust arrives, gentle settle back to calm
      const rate = targetWind > currentWindStrength ? 3.8 : 1.15;
      const smooth = 1 - Math.exp(-rate * dt);
      currentIntensity += (targetIntensity - currentIntensity) * smooth;
      currentWindStrength += (targetWind - currentWindStrength) * smooth;

      if (mistWrapRef.current) {
        const mistOpacity = clamp01(0.08 + prox * 0.1 + currentWindStrength * 0.26);
        mistWrapRef.current.style.opacity = mistOpacity.toFixed(3);
      }

      ctx.clearRect(0, 0, width, height);

      const darkMode = lightsOffRef.current;
      const windSweepDir = Math.cos(t * 0.08) * 0.16 + 0.92;
      const globalWindVx = windSweepDir * (10 + currentWindStrength * 145);
      const globalUpdraft = Math.sin(t * 0.45) * (3 + currentWindStrength * 16);

      // 1. Flowy wind ribbons (whisper-soft normally, sweeping briskly only during brief gusts)
      if (!reducedMotion && currentWindStrength > 0.1) {
        const wispCount = Math.max(2, Math.round(wisps.length * clamp01(0.18 + currentWindStrength * 0.95)));
        for (let i = 0; i < wispCount; i++) {
          const w = wisps[i];
          const flowVx = (w.speed * 0.55 + globalWindVx * 0.78) * (0.55 + currentWindStrength * 0.9);
          w.x += flowVx * dt;
          if (w.x - w.len > width + 60) {
            w.x = -w.len - 40;
          } else if (w.x + w.len < -60) {
            w.x = width + w.len + 40;
          }

          const baseY =
            w.yFrac * height +
            Math.sin(t * 0.65 + w.phase) * w.amp * (0.65 + currentWindStrength * 0.6);
          const waveY1 = baseY - Math.sin(t * 1.1 + w.phase) * (w.amp * 0.75);
          const waveY2 = baseY + Math.cos(t * 0.95 + w.phase) * (w.amp * 0.75);

          const wispAlpha =
            w.alpha * clamp01(0.2 + currentWindStrength * 1.05) * (darkMode ? 0.5 : 0.78);
          if (wispAlpha <= 0.01) continue;

          const grad = ctx.createLinearGradient(w.x, baseY, w.x + w.len, baseY);
          const rgb = darkMode ? '255, 232, 214' : '255, 250, 246';
          grad.addColorStop(0, `rgba(${rgb}, 0)`);
          grad.addColorStop(0.28, `rgba(${rgb}, ${(wispAlpha * 0.75).toFixed(3)})`);
          grad.addColorStop(0.65, `rgba(${rgb}, ${wispAlpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = w.thickness + currentWindStrength * 0.75;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(w.x, baseY);
          ctx.bezierCurveTo(
            w.x + w.len * 0.34,
            waveY1,
            w.x + w.len * 0.68,
            waveY2,
            w.x + w.len,
            baseY + Math.sin(t * 0.8 + w.phase) * 4
          );
          ctx.stroke();
        }
      }

      // 2. Calmly drifting flower petals (accelerated briefly during gusts)
      const activeCount = Math.max(10, Math.round(MAX_PETALS * currentIntensity));
      for (let i = 0; i < activeCount; i++) {
        const p = petals[i];
        if (!reducedMotion) {
          const spatialWave = Math.sin(p.y * 0.006 - t * 1.05 + p.x * 0.003 + p.swayPhase);
          const swirlX = Math.cos(t * p.swayFreq + p.swayPhase) * (p.swayAmp + currentWindStrength * 14);
          const swirlY = spatialWave * (4 + currentWindStrength * 14);

          const vx = (p.baseVx * 0.6 + globalWindVx) * (0.45 + p.depth * 0.75) + swirlX;
          const vy =
            p.baseVy * (0.8 + currentIntensity * 0.22) +
            globalUpdraft * (0.35 + p.depth * 0.55) +
            swirlY;

          p.x += vx * dt;
          p.y += vy * dt;
          p.rot += (p.rotSpeed + currentWindStrength * 1.35) * dt;
          p.tumblePhase += (p.tumbleSpeed + currentWindStrength * 1.5) * dt;

          if (p.y > height + 20) {
            p.y = -16;
            p.x = Math.random() * width;
          } else if (p.y < -22) {
            p.y = height + 16;
          }
          if (p.x > width + 22) {
            p.x = -18;
            p.y = Math.random() * height;
          } else if (p.x < -22) {
            p.x = width + 18;
            p.y = Math.random() * height;
          }
        }

        const tailFade = i > activeCount - 6 ? clamp01((activeCount - i) / 6) : 1;
        const opacity = p.alpha * tailFade * clamp01(0.45 + currentIntensity * 0.45);
        if (opacity <= 0.015) continue;

        drawFlowerPetal(ctx, p, darkMode, Math.min(0.82, opacity));
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[7] overflow-hidden select-none"
    >
      {/* Subtle breezy atmospheric wisps synced with wind gusts */}
      <div
        ref={mistWrapRef}
        style={{ opacity: 0.22 }}
        className="absolute inset-0 will-change-[opacity]"
      >
        <div
          className={`animate-river-drift absolute -left-[16%] bottom-[16%] h-40 w-[132%] sm:h-56 ${
            lightsOff
              ? 'bg-[radial-gradient(closest-side,rgba(255,228,208,0.1)_0%,rgba(210,188,224,0.05)_52%,transparent_100%)]'
              : 'bg-[radial-gradient(closest-side,rgba(255,250,245,0.42)_0%,rgba(255,232,226,0.16)_54%,transparent_100%)]'
          }`}
          style={{ animationDuration: '16s' }}
        />
      </div>

      {/* 60fps Flowy Wind Ribbons & Tumbling Flower Petals */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});
