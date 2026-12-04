import React, { useEffect, useRef } from 'react';
import {
  createHeartSprite,
  createRadialGlowSprite,
  createSparkleSprite,
  getOptimalCanvasDpr,
  getQualityTier,
  syncCanvasSize,
} from '../utils/performance';

interface GardenRiverProps {
  opacity: number;
  progress?: number;
  progressRef?: React.MutableRefObject<number>;
  lilySignal?: { side: 'left' | 'right'; key: number } | null;
  onBoatTap?: () => void;
}

interface Fish {
  x: number;
  yPct: number;
  dir: 1 | -1;
  baseSpeed: number;
  speedBoost: number;
  length: number;
  phase: number;
  bobAmp: number;
  bobFreq: number;
  depth: number;
  splashTimer: number;
  splashDuration: number;
  palette: 'kohaku' | 'goldfish' | 'silver' | 'amber';
}

interface SplashDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  landingY: number;
  r: number;
  alpha: number;
}

interface SplashCrown {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface Bubble {
  x: number;
  y: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface ReedFirefly {
  side: 'left' | 'right';
  xOffsetPct: number;
  yStartPct: number;
  riseSpan: number;
  driftAmp: number;
  speed: number;
  phase: number;
  threshold: number;
  radius: number;
}

interface PaperBoat {
  x: number;
  yPct: number;
  dir: 1 | -1;
  speed: number;
  speedBoost: number;
  rockBoost: number;
  bobBounce: number;
  bobPhase: number;
  trailUntil: number;
  lastTrailAt: number;
  scale: number;
  phase: number;
  hullLight: string;
  hullShadow: string;
  sailLight: string;
  sailShade: string;
  rimTint: string;
}

interface BoatTrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: 'heart' | 'sparkle';
  color: string;
  rot: number;
  rotSpeed: number;
}

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

function drawPaperBoat(
  ctx: CanvasRenderingContext2D,
  boat: PaperBoat,
  timeSec: number,
  yPx: number,
  reducedMotion: boolean
) {
  const s = boat.scale;
  const rockAmp = 0.055 + Math.min(0.14, boat.rockBoost * 0.12);
  const rock = reducedMotion ? 0 : Math.sin(timeSec * 2.1 + boat.phase) * rockAmp;
  const idleBob = reducedMotion ? 0 : Math.cos(timeSec * 1.65 + boat.phase) * 1.4;
  const tapBob = reducedMotion ? 0 : Math.sin(boat.bobPhase) * boat.bobBounce * 4.8;
  const bob = idleBob + tapBob;

  ctx.save();
  ctx.translate(boat.x, yPx + bob);
  if (boat.dir === -1) {
    ctx.scale(-1, 1);
  }

  // Soft trailing V-wake ripples behind stern
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.42)';
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  const wakeDrift = reducedMotion ? 0 : Math.sin(timeSec * 2.8 + boat.phase) * 1.6;
  ctx.beginPath();
  ctx.moveTo(-s * 1.05, 1.5);
  ctx.quadraticCurveTo(-s * 1.75, 0.5 + wakeDrift * 0.4, -s * 2.35, -1.8 + wakeDrift * 0.5);
  ctx.moveTo(-s * 1.0, 2.5);
  ctx.quadraticCurveTo(-s * 1.7, 3.8 + wakeDrift * 0.3, -s * 2.25, 5.4 + wakeDrift * 0.4);
  ctx.stroke();

  // Waterline contact ring
  ctx.strokeStyle = 'rgba(255, 253, 246, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.28, s * 0.92, s * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle translucent water reflection beneath hull
  ctx.save();
  ctx.translate(0, 4.5);
  ctx.scale(1, -0.42);
  ctx.rotate(-rock * 0.5);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = boat.hullShadow;
  ctx.beginPath();
  ctx.moveTo(-s * 1.15, -s * 0.14);
  ctx.lineTo(s * 1.15, -s * 0.14);
  ctx.lineTo(s * 0.72, s * 0.34);
  ctx.lineTo(-s * 0.72, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.rotate(rock);

  ctx.fillStyle = 'rgba(35, 76, 88, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.3, s * 0.85, s * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = boat.sailShade;
  ctx.beginPath();
  ctx.moveTo(-s * 1.05, -s * 0.18);
  ctx.lineTo(0, -s * 0.08);
  ctx.lineTo(s * 1.05, -s * 0.18);
  ctx.lineTo(s * 0.7, s * 0.22);
  ctx.lineTo(-s * 0.7, s * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = boat.sailLight;
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, -s * 0.08);
  ctx.lineTo(s * 0.04, -s * 0.86);
  ctx.lineTo(0, s * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = boat.sailShade;
  ctx.beginPath();
  ctx.moveTo(s * 0.04, -s * 0.86);
  ctx.lineTo(s * 0.46, -s * 0.08);
  ctx.lineTo(0, s * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = boat.hullLight;
  ctx.beginPath();
  ctx.moveTo(-s * 1.12, -s * 0.2);
  ctx.lineTo(0, s * 0.05);
  ctx.lineTo(0, s * 0.34);
  ctx.lineTo(-s * 0.72, s * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = boat.hullShadow;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.05);
  ctx.lineTo(s * 1.12, -s * 0.2);
  ctx.lineTo(s * 0.72, s * 0.3);
  ctx.lineTo(0, s * 0.34);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = boat.rimTint;
  ctx.lineWidth = 0.85;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 1.12, -s * 0.2);
  ctx.lineTo(0, s * 0.05);
  ctx.lineTo(s * 1.12, -s * 0.2);
  ctx.moveTo(-s * 0.72, s * 0.3);
  ctx.lineTo(s * 0.72, s * 0.3);
  ctx.stroke();

  ctx.fillStyle = boat.rimTint;
  const hx = -s * 0.14;
  const hy = -s * 0.26;
  const hs = s * 0.075;
  ctx.beginPath();
  ctx.moveTo(hx, hy + hs * 0.7);
  ctx.bezierCurveTo(hx - hs * 1.2, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.1, hx, hy - hs * 0.35);
  ctx.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.1, hx + hs * 1.2, hy - hs * 0.2, hx, hy + hs * 0.7);
  ctx.fill();

  ctx.restore();
}

function drawFish(ctx: CanvasRenderingContext2D, fish: Fish, timeSec: number, yPx: number) {
  const len = fish.length;
  const swimFreq = 5.2 + fish.speedBoost * 0.07;

  const headSway = Math.sin(timeSec * swimFreq + fish.phase) * 0.9;
  const midSway = Math.sin(timeSec * swimFreq + fish.phase - 0.9) * 2.1;
  const tailSway = Math.sin(timeSec * swimFreq + fish.phase - 1.95) * 3.4;

  const isSplashing = fish.splashTimer > 0 && fish.splashDuration > 0;
  const splashU = isSplashing ? 1 - fish.splashTimer / fish.splashDuration : 0;
  const surfaceBreak = isSplashing ? Math.sin(splashU * Math.PI) : 0;
  const leapOffsetY = -surfaceBreak * 12;
  const pitchRad = isSplashing ? -Math.cos(splashU * Math.PI) * 0.3 : 0;

  const depthScale = 0.88 + fish.depth * 0.16;
  const underwaterVisibility = Math.min(0.98, 0.56 + fish.depth * 0.26 + surfaceBreak * 0.22);

  ctx.save();
  ctx.translate(fish.x, yPx + leapOffsetY);
  if (fish.dir === -1) {
    ctx.scale(-1, 1);
  }
  ctx.rotate(pitchRad);
  ctx.scale(depthScale, depthScale);

  // Soft riverbed shadow offset downward
  ctx.fillStyle = `rgba(30, 74, 88, ${(0.18 * (0.65 + fish.depth * 0.35)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(-2, 7 + surfaceBreak * 11 + midSway * 0.3, len * 0.54, len * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = underwaterVisibility;

  let bodyFill = '#F68D5B';
  let bellyFill = '#FFF6EC';
  let finFill = 'rgba(255, 224, 198, 0.65)';
  let dorsalFill = 'rgba(245, 200, 170, 0.72)';
  let spotFill: string | null = '#D84E3F';
  let accentSpot: string | null = null;

  if (fish.palette === 'kohaku') {
    bodyFill = '#FAF7F0';
    bellyFill = '#FFFFFF';
    finFill = 'rgba(246, 242, 236, 0.64)';
    dorsalFill = 'rgba(232, 114, 96, 0.62)';
    spotFill = '#DF5540';
    accentSpot = '#373236';
  } else if (fish.palette === 'goldfish') {
    bodyFill = '#EE8F4B';
    bellyFill = '#FFE2B6';
    finFill = 'rgba(255, 212, 162, 0.64)';
    dorsalFill = 'rgba(222, 108, 54, 0.65)';
    spotFill = '#DC5B2E';
  } else if (fish.palette === 'silver') {
    bodyFill = '#DFE7EC';
    bellyFill = '#F8FCFF';
    finFill = 'rgba(230, 242, 248, 0.66)';
    dorsalFill = 'rgba(182, 206, 218, 0.65)';
    spotFill = '#D98E9E';
  } else {
    bodyFill = '#E8AE52';
    bellyFill = '#FFF2C2';
    finFill = 'rgba(255, 232, 172, 0.65)';
    dorsalFill = 'rgba(208, 138, 58, 0.65)';
    spotFill = '#C46838';
  }

  const tailTipY = tailSway * 1.45;
  ctx.fillStyle = finFill;
  ctx.beginPath();
  ctx.moveTo(-len * 0.44, tailSway * 0.7);
  ctx.quadraticCurveTo(-len * 0.78, -len * 0.34 + tailTipY, -len * 0.98, -len * 0.23 + tailTipY);
  ctx.quadraticCurveTo(-len * 0.74, tailTipY * 0.55, -len * 0.94, len * 0.28 + tailTipY);
  ctx.quadraticCurveTo(-len * 0.74, len * 0.34 + tailTipY, -len * 0.44, tailSway * 0.7);
  ctx.closePath();
  ctx.fill();

  const finSweep = Math.sin(timeSec * swimFreq * 0.8 + fish.phase) * 0.26;
  ctx.fillStyle = finFill;
  ctx.beginPath();
  ctx.ellipse(len * 0.02, -len * 0.24 + headSway * 0.35, len * 0.19, len * 0.085, -0.52 + finSweep, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.02, len * 0.24 + headSway * 0.35, len * 0.19, len * 0.085, 0.52 - finSweep, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(len * 0.55, headSway * 0.3);
  ctx.bezierCurveTo(
    len * 0.35,
    -len * 0.26 + headSway * 0.5,
    -len * 0.08,
    -len * 0.21 + midSway,
    -len * 0.48,
    tailSway * 0.65
  );
  ctx.bezierCurveTo(
    -len * 0.08,
    len * 0.21 + midSway,
    len * 0.35,
    len * 0.26 + headSway * 0.5,
    len * 0.55,
    headSway * 0.3
  );
  ctx.closePath();
  ctx.fill();

  if (spotFill) {
    ctx.fillStyle = spotFill;
    ctx.beginPath();
    ctx.ellipse(len * 0.18, -len * 0.04 + midSway * 0.35, len * 0.14, len * 0.09, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-len * 0.14, len * 0.03 + midSway * 0.85, len * 0.11, len * 0.07, -0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  if (accentSpot) {
    ctx.fillStyle = accentSpot;
    ctx.beginPath();
    ctx.ellipse(-len * 0.02, -len * 0.06 + midSway * 0.65, len * 0.065, len * 0.045, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = dorsalFill;
  ctx.lineWidth = Math.max(1.2, len * 0.065);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(len * 0.14, headSway * 0.35);
  ctx.quadraticCurveTo(-len * 0.1, midSway * 0.78, -len * 0.34, tailSway * 0.58);
  ctx.stroke();

  ctx.fillStyle = bellyFill;
  ctx.globalAlpha = underwaterVisibility * 0.36;
  ctx.beginPath();
  ctx.ellipse(len * 0.12, midSway * 0.4, len * 0.24, len * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = underwaterVisibility;

  ctx.strokeStyle = bellyFill;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(len * 0.51, headSway * 0.3 - len * 0.04);
  ctx.quadraticCurveTo(len * 0.59, headSway * 0.3 - len * 0.1, len * 0.62, headSway * 0.3 - len * 0.07);
  ctx.moveTo(len * 0.51, headSway * 0.3 + len * 0.04);
  ctx.quadraticCurveTo(len * 0.59, headSway * 0.3 + len * 0.1, len * 0.62, headSway * 0.3 + len * 0.07);
  ctx.stroke();

  ctx.fillStyle = '#251D20';
  ctx.beginPath();
  ctx.arc(len * 0.38, -len * 0.065 + headSway * 0.3, Math.max(1.15, len * 0.052), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(len * 0.39, -len * 0.08 + headSway * 0.3, Math.max(0.45, len * 0.02), 0, Math.PI * 2);
  ctx.fill();

  if (surfaceBreak < 0.85) {
    const veilAlpha = (1 - surfaceBreak) * (0.34 - fish.depth * 0.16);
    ctx.fillStyle = `rgba(116, 186, 198, ${Math.max(0.06, veilAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(len * 0.56, headSway * 0.3);
    ctx.bezierCurveTo(
      len * 0.35,
      -len * 0.27 + headSway * 0.5,
      -len * 0.08,
      -len * 0.22 + midSway,
      -len * 0.49,
      tailSway * 0.65
    );
    ctx.bezierCurveTo(
      -len * 0.08,
      len * 0.22 + midSway,
      len * 0.35,
      len * 0.27 + headSway * 0.5,
      len * 0.56,
      headSway * 0.3
    );
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export const GardenRiver: React.FC<GardenRiverProps> = React.memo(({
  opacity,
  progress = 0,
  progressRef: externalProgressRef,
  lilySignal = null,
  onBoatTap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;

  const fallbackProgressRef = useRef(progress);
  fallbackProgressRef.current = progress;
  const activeProgressRef = externalProgressRef ?? fallbackProgressRef;

  const onBoatTapRef = useRef(onBoatTap);
  onBoatTapRef.current = onBoatTap;
  const lilyAttractRef = useRef<{ xFrac: number; yFrac: number; until: number; spawnPending: boolean } | null>(null);

  useEffect(() => {
    if (!lilySignal) return;
    lilyAttractRef.current = {
      xFrac: lilySignal.side === 'left' ? 0.115 : 0.87,
      yFrac: lilySignal.side === 'left' ? 0.37 : 0.39,
      until: performance.now() + 4000,
      spawnPending: true,
    };
  }, [lilySignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(320, container.clientWidth);
    let height = Math.max(76, container.clientHeight);
    let dpr = getOptimalCanvasDpr(width, height);
    let cachedSurfaceGlaze: CanvasGradient | null = null;
    let lastMeasuredW = 0;
    let lastMeasuredH = 0;

    const resize = () => {
      if (!container) return;
      const nextW = Math.max(320, container.clientWidth);
      const nextH = Math.max(76, container.clientHeight);
      if (nextW === lastMeasuredW && nextH === lastMeasuredH && cachedSurfaceGlaze) {
        return;
      }
      lastMeasuredW = nextW;
      lastMeasuredH = nextH;
      width = nextW;
      height = nextH;
      dpr = syncCanvasSize(canvas, ctx, width, height);

      const glaze = ctx.createLinearGradient(0, height * 0.24, 0, height);
      glaze.addColorStop(0, 'rgba(176, 224, 232, 0.07)');
      glaze.addColorStop(0.55, 'rgba(128, 196, 208, 0.05)');
      glaze.addColorStop(1, 'rgba(98, 168, 184, 0.09)');
      cachedSurfaceGlaze = glaze;
    };
    resize();

    // Pre-baked offscreen radial glow & trail particle sprites (zero per-frame gradient allocations)
    const causticGlow = createRadialGlowSprite(64, [
      [0, 'rgba(222, 248, 252, 0.17)'],
      [0.6, 'rgba(186, 232, 240, 0.07)'],
      [1, 'rgba(186, 232, 240, 0)'],
    ]);
    const sunPoolGlow = createRadialGlowSprite(128, [
      [0, 'rgba(255, 249, 214, 0.56)'],
      [0.45, 'rgba(255, 224, 168, 0.30)'],
      [1, 'rgba(255, 224, 168, 0)'],
    ]);
    const mistWispGlow = createRadialGlowSprite(96, [
      [0, 'rgba(255, 248, 232, 0.34)'],
      [0.6, 'rgba(255, 234, 205, 0.14)'],
      [1, 'rgba(255, 234, 205, 0)'],
    ]);
    const fireflyGlow = createRadialGlowSprite(24, [
      [0, 'rgba(255, 252, 224, 1)'],
      [0.35, 'rgba(255, 218, 118, 0.62)'],
      [1, 'rgba(255, 200, 96, 0)'],
    ]);
    const sparkleHaloGlow = createRadialGlowSprite(20, [
      [0, 'rgba(255, 244, 194, 0.8)'],
      [1, 'rgba(255, 244, 194, 0)'],
    ]);
    const heartHaloGlow = createRadialGlowSprite(20, [
      [0, 'rgba(255, 224, 232, 0.72)'],
      [1, 'rgba(255, 244, 194, 0)'],
    ]);
    const sparkleStarSprite = createSparkleSprite('#FFE28A', 8);
    const heartSpriteCache = new Map<string, ReturnType<typeof createHeartSprite>>();

    // Pre-sorted deepest -> shallowest once at initialization (zero per-frame sort GC!)
    const fishes: Fish[] = [
      { x: width * 0.45, yPct: 0.82, dir: 1, baseSpeed: 20, speedBoost: 0, length: 16, phase: 3.4, bobAmp: 2, bobFreq: 1.35, depth: 0.32, splashTimer: 0, splashDuration: 0.75, palette: 'goldfish' },
      { x: width * 0.34, yPct: 0.68, dir: 1, baseSpeed: 22, speedBoost: 0, length: 20, phase: 1.9, bobAmp: 2.5, bobFreq: 1.1, depth: 0.42, splashTimer: 0, splashDuration: 0.8, palette: 'goldfish' },
      { x: width * 0.76, yPct: 0.74, dir: -1, baseSpeed: 31, speedBoost: 0, length: 19, phase: 4.1, bobAmp: 2.4, bobFreq: 1.2, depth: 0.52, splashTimer: 0, splashDuration: 0.75, palette: 'silver' },
      { x: width * 0.67, yPct: 0.62, dir: -1, baseSpeed: 27, speedBoost: 0, length: 23, phase: 2.1, bobAmp: 3.1, bobFreq: 1.05, depth: 0.6, splashTimer: 0, splashDuration: 0.85, palette: 'amber' },
      { x: width * 0.88, yPct: 0.4, dir: -1, baseSpeed: 24, speedBoost: 0, length: 22, phase: 5.2, bobAmp: 3, bobFreq: 1.0, depth: 0.68, splashTimer: 0, splashDuration: 0.82, palette: 'kohaku' },
      { x: width * 0.24, yPct: 0.36, dir: 1, baseSpeed: 25, speedBoost: 0, length: 21, phase: 0.9, bobAmp: 2.8, bobFreq: 0.95, depth: 0.72, splashTimer: 0, splashDuration: 0.8, palette: 'silver' },
      { x: width * 0.16, yPct: 0.44, dir: 1, baseSpeed: 28, speedBoost: 0, length: 25, phase: 0.4, bobAmp: 3.5, bobFreq: 0.9, depth: 0.78, splashTimer: 0, splashDuration: 0.85, palette: 'kohaku' },
      { x: width * 0.58, yPct: 0.5, dir: -1, baseSpeed: 26, speedBoost: 0, length: 24, phase: 2.8, bobAmp: 3.2, bobFreq: 0.85, depth: 0.84, splashTimer: 0, splashDuration: 0.85, palette: 'amber' },
    ];

    const ripples: WaterRipple[] = [];
    const bubbles: Bubble[] = [];
    const splashDroplets: SplashDroplet[] = [];
    const splashCrowns: SplashCrown[] = [];
    const boatTrailParticles: BoatTrailParticle[] = [];
    let lastHoverRippleAt = 0;
    let nextAutoSplashAt = performance.now() + 3400;

    const triggerKoiSplash = (fish: Fish, intensity = 1) => {
      const fy = fish.yPct * height;
      fish.splashDuration = 0.78 + Math.random() * 0.16;
      fish.splashTimer = fish.splashDuration;
      fish.speedBoost = Math.max(fish.speedBoost, 54 * intensity);

      splashCrowns.push({
        x: fish.x,
        y: fy,
        life: 0,
        maxLife: 0.56,
        scale: (0.85 + fish.length / 40) * intensity,
      });

      const dropCount = Math.round((8 + Math.random() * 5) * intensity);
      for (let d = 0; d < dropCount; d++) {
        const spreadAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
        const speed = (58 + Math.random() * 68) * intensity;
        splashDroplets.push({
          x: fish.x + (Math.random() - 0.5) * 10,
          y: fy - 2,
          vx: Math.cos(spreadAngle) * speed + fish.dir * 12,
          vy: Math.sin(spreadAngle) * speed,
          landingY: fy + (Math.random() - 0.3) * 8,
          r: 1.15 + Math.random() * 1.45,
          alpha: 0.72 + Math.random() * 0.25,
        });
      }

      ripples.push(
        { x: fish.x, y: fy, radius: 4, maxRadius: 48 * intensity, life: 0, maxLife: 1.15 },
        { x: fish.x, y: fy, radius: 2, maxRadius: 30 * intensity, life: -0.14, maxLife: 0.95 }
      );
    };

    const paperBoats: PaperBoat[] = [
      { x: width * 0.14, yPct: 0.36, dir: 1, speed: 9.2, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 12.2, phase: 0.4, hullLight: '#FFFDF8', hullShadow: '#F4D8DF', sailLight: '#FFFFFF', sailShade: '#F8E3E8', rimTint: '#D97B93' },
      { x: width * 0.78, yPct: 0.44, dir: -1, speed: 8.6, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 13.5, phase: 1.7, hullLight: '#FFFBF2', hullShadow: '#F0D9BE', sailLight: '#FFFEFA', sailShade: '#F5E4CE', rimTint: '#C89265' },
      { x: width * 0.38, yPct: 0.54, dir: 1, speed: 10.2, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 14.5, phase: 2.9, hullLight: '#FAFDF9', hullShadow: '#D5E5D6', sailLight: '#FFFFFF', sailShade: '#E2EFE3', rimTint: '#7FA982' },
      { x: width * 0.61, yPct: 0.64, dir: -1, speed: 7.8, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 11.5, phase: 3.8, hullLight: '#FCF9FF', hullShadow: '#E3D7F0', sailLight: '#FFFFFF', sailShade: '#ECE3F6', rimTint: '#9C82B8' },
      { x: width * 0.25, yPct: 0.72, dir: 1, speed: 8.4, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 13, phase: 4.9, hullLight: '#FFF8F3', hullShadow: '#F8D4C2', sailLight: '#FFFDFB', sailShade: '#FCE2D5', rimTint: '#DC8669' },
      { x: width * 0.87, yPct: 0.79, dir: -1, speed: 9.0, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 12.5, phase: 5.7, hullLight: '#F7FBFE', hullShadow: '#CFE3F2', sailLight: '#FFFFFF', sailShade: '#DFEDF7', rimTint: '#6D9CC0' },
      { x: width * 0.51, yPct: 0.86, dir: 1, speed: 7.2, speedBoost: 0, rockBoost: 0, bobBounce: 0, bobPhase: 0, trailUntil: 0, lastTrailAt: 0, scale: 11, phase: 1.1, hullLight: '#FFFDF8', hullShadow: '#F7CED8', sailLight: '#FFFFFF', sailShade: '#FBDFE6', rimTint: '#D86E89' },
    ];

    paperBoats.forEach((b) => {
      heartSpriteCache.set(b.rimTint, createHeartSprite(b.rimTint, 9));
    });

    const reedFireflies: ReedFirefly[] = Array.from({ length: 18 }, (_, idx) => ({
      side: idx % 2 === 0 ? 'left' : 'right',
      xOffsetPct: 0.02 + ((idx * 17) % 15) * 0.008,
      yStartPct: 0.24 - ((idx * 7) % 5) * 0.02,
      riseSpan: 34 + (idx % 4) * 14,
      driftAmp: 12 + (idx % 5) * 7,
      speed: 0.22 + (idx % 4) * 0.055,
      phase: idx * 0.85,
      threshold: 0.2 + (idx / 18) * 0.62,
      radius: 1.8 + (idx % 3) * 0.55,
    }));

    const triggerWaterInteraction = (clientX: number, clientY: number, strong: boolean) => {
      if (opacityRef.current <= 0.05) return;
      const rect = container.getBoundingClientRect();
      if (clientY < rect.top + 8 || clientY > rect.bottom) return;

      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      ripples.push({
        x: localX,
        y: localY,
        radius: 3,
        maxRadius: strong ? 44 : 26,
        life: 0,
        maxLife: strong ? 1.15 : 0.85,
      });

      if (ripples.length > 18) {
        ripples.shift();
      }

      let splashed = false;
      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        const fy = f.yPct * height;
        const dist = Math.hypot(f.x - localX, fy - localY);
        if (dist < (strong ? 160 : 95)) {
          f.speedBoost = Math.max(f.speedBoost, strong ? 72 : 42);
          if (strong && !splashed && dist < 110 && f.splashTimer <= 0) {
            triggerKoiSplash(f, 1.05);
            splashed = true;
          }
          if (strong && dist < 80) {
            f.dir = f.x >= localX ? 1 : -1;
          }
        }
      }

      let tappedBoat = false;
      const nowMs = performance.now();
      for (let i = 0; i < paperBoats.length; i++) {
        const boat = paperBoats[i];
        const by = boat.yPct * height;
        const dist = Math.hypot(boat.x - localX, by - localY);
        const directHitRadius = Math.max(28, boat.scale * 2.4);
        if (strong && dist < directHitRadius) {
          tappedBoat = true;
          boat.bobBounce = 1.0;
          boat.bobPhase = 0;
          boat.rockBoost = Math.max(boat.rockBoost, 1.4);
          boat.speedBoost = Math.max(boat.speedBoost, 24);
          boat.trailUntil = nowMs + 2800;
          boat.lastTrailAt = 0;

          ripples.push({
            x: boat.x,
            y: by + 2,
            radius: 5,
            maxRadius: 34,
            life: 0,
            maxLife: 0.95,
          });

          for (let k = 0; k < 6; k++) {
            const kind = k % 2 === 0 ? 'heart' : 'sparkle';
            boatTrailParticles.push({
              x: boat.x - boat.dir * (boat.scale * (0.65 + k * 0.18)),
              y: by + (Math.random() - 0.5) * 6,
              vx: -boat.dir * (10 + Math.random() * 14) + (Math.random() - 0.5) * 10,
              vy: -14 - Math.random() * 18,
              size: kind === 'heart' ? 4.4 + Math.random() * 2.2 : 3.4 + Math.random() * 2.2,
              life: 0,
              maxLife: 0.95 + Math.random() * 0.45,
              kind,
              color: kind === 'heart' ? boat.rimTint : '#FFE392',
              rot: (Math.random() - 0.5) * 0.5,
              rotSpeed: (Math.random() - 0.5) * 2.4,
            });
          }
        } else if (dist < (strong ? 150 : 85)) {
          boat.rockBoost = Math.max(boat.rockBoost, strong ? 1.0 : 0.45);
          boat.speedBoost = Math.max(boat.speedBoost, strong ? 14 : 6);
        }
      }
      if (tappedBoat) {
        onBoatTapRef.current?.();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverRippleAt < 140) return;
      lastHoverRippleAt = now;
      triggerWaterInteraction(e.clientX, e.clientY, false);
    };

    const onPointerDown = (e: PointerEvent) => {
      triggerWaterInteraction(e.clientX, e.clientY, true);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(container);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      if (document.hidden || opacityRef.current <= 0.01) {
        lastTime = now;
        if (!reducedMotion) {
          rafId = requestAnimationFrame(renderFrame);
        }
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeSec = now / 1000;
      const tier = getQualityTier(width);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (opacityRef.current > 0.01) {
        // 1. Pre-baked underwater caustic glows (zero per-frame gradient allocations)
        const causticCount = tier === 'lite' ? 3 : 5;
        for (let c = 0; c < causticCount; c++) {
          const cx = ((c * 290 + (reducedMotion ? 0 : timeSec * 12)) % (width + 240)) - 120;
          const cy = height * (0.42 + (c % 3) * 0.16);
          const rx = 95 + (c % 2) * 45;
          const ry = 16 + (c % 2) * 8;
          ctx.drawImage(causticGlow.canvas, cx - rx, cy - ry, rx * 2, ry * 2);
        }

        const attract = lilyAttractRef.current;
        if (attract && attract.spawnPending) {
          attract.spawnPending = false;
          const ax = attract.xFrac * width;
          const ay = attract.yFrac * height;
          ripples.push(
            { x: ax, y: ay, radius: 5, maxRadius: 58, life: 0, maxLife: 1.35 },
            { x: ax, y: ay, radius: 2, maxRadius: 40, life: -0.14, maxLife: 1.2 },
            { x: ax, y: ay, radius: 1, maxRadius: 24, life: -0.28, maxLife: 1.0 }
          );
          const leadKoi = fishes[fishes.length - 2];
          if (leadKoi && leadKoi.splashTimer <= 0) {
            triggerKoiSplash(leadKoi, 0.85);
          }
        }
        const attractActive = Boolean(attract && now < attract.until);
        const attractX = attract ? attract.xFrac * width : 0;
        const attractYFrac = attract ? attract.yFrac : 0.45;

        if (!reducedMotion && now >= nextAutoSplashAt) {
          nextAutoSplashAt = now + 6200 + Math.random() * 4200;
          const chosen = fishes[Math.floor(4 + Math.random() * 4)];
          if (chosen && chosen.x > 40 && chosen.x < width - 40) {
            triggerKoiSplash(chosen, 0.92);
          }
        }

        // 2. Underwater Koi (array is already sorted deep -> shallow at init)
        for (let fIdx = 0; fIdx < fishes.length; fIdx++) {
          const fish = fishes[fIdx];
          if (!reducedMotion) {
            if (fish.splashTimer > 0) {
              fish.splashTimer = Math.max(0, fish.splashTimer - dt);
            }

            if (attractActive && fIdx >= 3) {
              const dx = attractX - fish.x;
              const distX = Math.abs(dx);
              if (distX > 18) {
                fish.dir = dx >= 0 ? 1 : -1;
                fish.speedBoost = Math.max(fish.speedBoost, Math.min(82, 34 + distX * 0.14));
              } else {
                fish.speedBoost *= 0.92;
              }
              const targetYPct = Math.max(0.3, Math.min(0.84, attractYFrac + ((fIdx % 3) - 1) * 0.08));
              fish.yPct += (targetYPct - fish.yPct) * Math.min(1, dt * 1.8);
            }

            const speed = fish.baseSpeed + fish.speedBoost;
            fish.x += fish.dir * speed * dt;
            fish.speedBoost *= Math.pow(0.18, dt);
            if (fish.speedBoost < 0.3) fish.speedBoost = 0;

            if (fish.dir === 1 && fish.x > width + fish.length * 1.4) {
              fish.x = -fish.length * 1.4;
            } else if (fish.dir === -1 && fish.x < -fish.length * 1.4) {
              fish.x = width + fish.length * 1.4;
            }

            if (bubbles.length < 24 && Math.random() < dt * 0.9) {
              bubbles.push({
                x: fish.x + fish.dir * (fish.length * 0.45),
                y: fish.yPct * height - 2,
                vy: 11 + Math.random() * 10,
                r: 1.1 + Math.random() * 1.4,
                life: 0,
                maxLife: 0.9 + Math.random() * 0.6,
              });
            }
          }

          const bob = reducedMotion
            ? 0
            : Math.sin(timeSec * fish.bobFreq + fish.phase) * fish.bobAmp;
          drawFish(ctx, fish, reducedMotion ? 0 : timeSec, fish.yPct * height + bob);
        }

        // Tiny rising underwater bubbles
        ctx.lineWidth = 1;
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.life += dt;
          if (b.life >= b.maxLife) {
            swapRemove(bubbles, i);
            continue;
          }
          b.y -= b.vy * dt;
          const alpha = (1 - b.life / b.maxLife) * 0.5;
          ctx.strokeStyle = `rgba(240, 252, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 3. Cached Surface Glaze & Gentle Sunlit Surface Ripples
        if (cachedSurfaceGlaze) {
          ctx.fillStyle = cachedSurfaceGlaze;
          ctx.fillRect(0, height * 0.24, width, height * 0.76);
        }

        ctx.strokeStyle = 'rgba(255, 253, 248, 0.36)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        const strandCount = Math.min(10, Math.max(5, Math.floor(width / 190)));
        ctx.beginPath();
        for (let i = 0; i < strandCount; i++) {
          const baseX = ((i * 195 + (reducedMotion ? 0 : timeSec * (16 + (i % 3) * 5))) % (width + 140)) - 70;
          const baseY = height * (0.34 + ((i * 19) % 52) / 100);
          const span = 34 + (i % 3) * 16;
          ctx.moveTo(baseX, baseY);
          ctx.quadraticCurveTo(baseX + span * 0.5, baseY - 2.2, baseX + span, baseY);
        }
        ctx.stroke();

        // Shimmering Golden Mist & Sunlit Water Reflection past 70% progress
        const mistRaw = Math.max(0, Math.min(1, (activeProgressRef.current - 0.7) / 0.26));
        const mistAlpha = mistRaw * mistRaw * (3 - 2 * mistRaw);
        if (mistAlpha > 0.01) {
          const poolW = Math.min(width * 0.42, 420);
          const poolH = height * 0.42;
          ctx.globalAlpha = mistAlpha;
          ctx.drawImage(
            sunPoolGlow.canvas,
            width * 0.5 - poolW,
            height * 0.44 - poolH,
            poolW * 2,
            poolH * 2
          );

          ctx.lineCap = 'round';
          ctx.lineWidth = 1.6;
          for (let g = 0; g < 11; g++) {
            const fracY = 0.24 + g * 0.056;
            const waveX = reducedMotion ? 0 : Math.sin(timeSec * 1.6 + g * 1.1) * 18;
            const shimmerW = (46 + (g % 3) * 26) * (0.85 + 0.15 * Math.sin(timeSec * 2.1 + g));
            const gx = width * 0.5 + waveX + ((g % 2 === 0 ? -1 : 1) * (g * 7));
            const gy = height * fracY;
            const gAlpha = (0.48 - g * 0.025) * mistAlpha;
            ctx.strokeStyle = `rgba(255, 250, 216, ${Math.max(0.08, gAlpha).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(gx - shimmerW * 0.5, gy);
            ctx.lineTo(gx + shimmerW * 0.5, gy);
            ctx.stroke();
          }

          ctx.globalAlpha = mistAlpha;
          for (let m = 0; m < 3; m++) {
            const drift = reducedMotion ? 0 : Math.sin(timeSec * 0.45 + m * 2.1) * (width * 0.08);
            const mx = width * (0.36 + m * 0.14) + drift;
            const my = height * (0.28 + (m % 2) * 0.08);
            const mr = Math.min(width * 0.18, 165);
            const mry = mr * 0.28;
            ctx.drawImage(mistWispGlow.canvas, mx - mr, my - mry, mr * 2, mry * 2);
          }
          ctx.globalAlpha = 1;
        }

        // 4. Koi Splash Foam Crowns
        for (let i = splashCrowns.length - 1; i >= 0; i--) {
          const c = splashCrowns[i];
          c.life += dt;
          if (c.life >= c.maxLife) {
            swapRemove(splashCrowns, i);
            continue;
          }
          const u = c.life / c.maxLife;
          const alpha = (1 - u) * 0.85;
          const rx = (8 + u * 22) * c.scale;
          const ry = (3 + u * 7) * c.scale;
          ctx.strokeStyle = `rgba(255, 254, 250, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.6 * (1 - u * 0.5);
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.78).toFixed(3)})`;
          ctx.beginPath();
          const pr = 1.3 * (1 - u * 0.4);
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            const px = c.x + Math.cos(ang) * rx * 0.88;
            const py = c.y + Math.sin(ang) * ry * 0.88 - Math.sin(u * Math.PI) * (7 * c.scale);
            ctx.moveTo(px + pr, py);
            ctx.arc(px, py, pr, 0, Math.PI * 2);
          }
          ctx.fill();
        }

        // 5. Miniature Origami Paper Boats
        for (let i = 0; i < paperBoats.length; i++) {
          const boat = paperBoats[i];
          if (!reducedMotion) {
            boat.x += boat.dir * (boat.speed + boat.speedBoost) * dt;
            boat.speedBoost *= Math.pow(0.25, dt);
            boat.rockBoost *= Math.pow(0.28, dt);
            boat.bobBounce *= Math.pow(0.18, dt);
            boat.bobPhase += dt * 13;
            if (boat.speedBoost < 0.1) boat.speedBoost = 0;
            if (boat.rockBoost < 0.02) boat.rockBoost = 0;
            if (boat.bobBounce < 0.01) boat.bobBounce = 0;

            if (boat.dir === 1 && boat.x > width + boat.scale * 2.4) {
              boat.x = -boat.scale * 2.4;
            } else if (boat.dir === -1 && boat.x < -boat.scale * 2.4) {
              boat.x = width + boat.scale * 2.4;
            }

            if (now < boat.trailUntil && now - boat.lastTrailAt >= 95) {
              boat.lastTrailAt = now;
              const kind = Math.random() > 0.45 ? 'heart' : 'sparkle';
              boatTrailParticles.push({
                x: boat.x - boat.dir * boat.scale * 1.05,
                y: boat.yPct * height + (Math.random() - 0.5) * 4,
                vx: -boat.dir * (7 + Math.random() * 8),
                vy: -12 - Math.random() * 14,
                size: kind === 'heart' ? 3.8 + Math.random() * 2 : 3.2 + Math.random() * 2,
                life: 0,
                maxLife: 1.0 + Math.random() * 0.45,
                kind,
                color: kind === 'heart' ? boat.rimTint : '#FFE28A',
                rot: (Math.random() - 0.5) * 0.4,
                rotSpeed: (Math.random() - 0.5) * 2.0,
              });
              if (boatTrailParticles.length > 64) {
                boatTrailParticles.shift();
              }
            }
          }
          drawPaperBoat(ctx, boat, timeSec, boat.yPct * height, reducedMotion);
        }

        // Boat trail hearts & sparkles via cached sprites + setTransform
        for (let i = boatTrailParticles.length - 1; i >= 0; i--) {
          const tp = boatTrailParticles[i];
          tp.life += dt;
          if (tp.life >= tp.maxLife) {
            swapRemove(boatTrailParticles, i);
            continue;
          }
          tp.x += tp.vx * dt;
          tp.y += tp.vy * dt;
          tp.vy *= Math.exp(-0.9 * dt);
          tp.rot += tp.rotSpeed * dt;

          const u = tp.life / tp.maxLife;
          const alpha = Math.max(0, Math.min(1, (u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82) * 0.92));
          const s = tp.size * (0.85 + 0.25 * Math.sin(u * Math.PI));

          ctx.globalAlpha = alpha;
          const halo = tp.kind === 'heart' ? heartHaloGlow : sparkleHaloGlow;
          const hr = s * 2.3;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.drawImage(halo.canvas, tp.x - hr, tp.y - hr, hr * 2, hr * 2);

          const sprite =
            tp.kind === 'heart'
              ? heartSpriteCache.get(tp.color) ?? sparkleStarSprite
              : sparkleStarSprite;
          const scale = tp.kind === 'heart' ? s / 7 : s / 5;
          const cosR = Math.cos(tp.rot) * scale;
          const sinR = Math.sin(tp.rot) * scale;
          ctx.setTransform(dpr * cosR, dpr * sinR, -dpr * sinR, dpr * cosR, dpr * tp.x, dpr * tp.y);
          ctx.drawImage(sprite.canvas, -sprite.halfW, -sprite.halfH, sprite.logicalW, sprite.logicalH);
        }
        ctx.globalAlpha = 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 6. Ballistic Koi Splash Droplets
        for (let i = splashDroplets.length - 1; i >= 0; i--) {
          const d = splashDroplets[i];
          d.vy += 240 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;

          if (d.y >= d.landingY && d.vy > 0) {
            ripples.push({
              x: d.x,
              y: d.landingY,
              radius: 1.5,
              maxRadius: 11,
              life: 0,
              maxLife: 0.45,
            });
            swapRemove(splashDroplets, i);
            continue;
          }

          ctx.fillStyle = `rgba(255, 254, 250, ${d.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 7. Soft Golden Reed Fireflies via pre-baked glow bitmap
        const prog = activeProgressRef.current;
        if (prog > 0.2) {
          for (let i = 0; i < reedFireflies.length; i++) {
            const ff = reedFireflies[i];
            if (prog < ff.threshold) continue;
            const emerge = Math.min(1, (prog - ff.threshold) / 0.18);
            const cycle = (timeSec * ff.speed + ff.phase) % 1;
            const env = Math.sin(cycle * Math.PI);
            const shimmer = 0.55 + 0.45 * Math.sin(timeSec * 3.8 + ff.phase * 2.1);
            const alpha = emerge * env * shimmer * 0.92;
            if (alpha <= 0.02) continue;

            const baseX = ff.side === 'left' ? width * ff.xOffsetPct : width * (1 - ff.xOffsetPct);
            const dir = ff.side === 'left' ? 1 : -1;
            const fx =
              baseX +
              dir * (cycle * ff.driftAmp * 1.4) +
              Math.sin(timeSec * 1.9 + ff.phase) * 9;
            const fy = height * ff.yStartPct - cycle * ff.riseSpan;
            const gr = ff.radius * 5.2;

            ctx.globalAlpha = alpha;
            ctx.drawImage(fireflyGlow.canvas, fx - gr, fy - gr, gr * 2, gr * 2);
          }
          ctx.globalAlpha = 1;
        }

        // 8. Concentric Water Ripples
        ctx.lineWidth = 1.3;
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.life += dt;
          if (r.life < 0) continue;
          if (r.life >= r.maxLife) {
            swapRemove(ripples, i);
            continue;
          }
          const t = r.life / r.maxLife;
          const radius = r.radius + (r.maxRadius - r.radius) * t;
          const alpha = (1 - t) * 0.55;

          ctx.strokeStyle = `rgba(255, 253, 246, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, radius, radius * 0.38, 0, 0, Math.PI * 2);
          ctx.stroke();

          if (t > 0.16) {
            const innerT = (t - 0.16) / 0.84;
            const innerR = r.radius + (r.maxRadius * 0.62 - r.radius) * innerT;
            ctx.strokeStyle = `rgba(255, 253, 246, ${((1 - innerT) * 0.35).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(r.x, r.y, innerR, innerR * 0.38, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (opacity <= 0.01) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{ opacity, contain: 'layout style paint' }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[6] h-[var(--river-h)] overflow-hidden select-none will-change-[opacity]"
    >
      <svg
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <defs>
          <linearGradient id="gardenRiverWater" x1="0" y1="0.12" x2="0" y2="1">
            <stop offset="0%" stopColor="#B8DCE0" stopOpacity="0.84" />
            <stop offset="35%" stopColor="#8EC8D2" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#65A5B5" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="gardenRiverSunlight" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFF7E2" stopOpacity="0" />
            <stop offset="48%" stopColor="#FFF5D9" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FFF7E2" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mossShoreGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B8CCA9" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#9AB48C" stopOpacity="0.88" />
          </linearGradient>
          <radialGradient id="bridgeWaterShadow" cx="50%" cy="22%" r="45%">
            <stop offset="0%" stopColor="#467E8D" stopOpacity="0.28" />
            <stop offset="70%" stopColor="#467E8D" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#467E8D" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path
          d="M0 24 Q240 6 520 26 T1040 19 T1440 27 L1440 58 L0 58 Z"
          fill="url(#mossShoreGrad)"
        />
        <path
          d="M0 36 Q220 20 480 39 T980 30 T1440 38 L1440 220 L0 220 Z"
          fill="url(#gardenRiverWater)"
        />
        <ellipse cx="720" cy="52" rx="340" ry="26" fill="url(#bridgeWaterShadow)" />
        <path
          d="M0 36 Q220 20 480 39 T980 30 T1440 38 L1440 220 L0 220 Z"
          fill="url(#gardenRiverSunlight)"
        />
        <path
          d="M0 36 Q220 20 480 39 T980 30 T1440 38"
          stroke="rgba(255, 253, 246, 0.74)"
          strokeWidth="2.4"
        />

        <g stroke="#7CA371" strokeWidth="2.2" strokeLinecap="round" opacity="0.82">
          <path d="M44 36 Q40 14 33 6" />
          <path d="M51 35 Q54 12 60 5" />
          <path d="M58 37 Q64 20 71 14" />
          <path d="M1382 37 Q1376 16 1370 7" />
          <path d="M1390 36 Q1394 13 1401 6" />
          <path d="M1398 38 Q1405 21 1412 15" />
        </g>

        <ellipse cx="96" cy="34" rx="9" ry="4" fill="#D5C8BE" fillOpacity="0.9" />
        <ellipse cx="111" cy="36" rx="5.5" ry="2.8" fill="#C4B6AC" fillOpacity="0.86" />
        <circle cx="185" cy="21" r="3.4" fill="#E88AA3" fillOpacity="0.92" />
        <circle cx="197" cy="24" r="2.6" fill="#FFF4CC" fillOpacity="0.95" />

        <ellipse cx="1318" cy="34" rx="9.5" ry="4" fill="#D5C8BE" fillOpacity="0.9" />
        <ellipse cx="1334" cy="36" rx="6" ry="2.8" fill="#C4B6AC" fillOpacity="0.86" />
        <circle cx="1238" cy="22" r="3.4" fill="#E88AA3" fillOpacity="0.92" />
        <circle cx="1225" cy="25" r="2.6" fill="#FFF4CC" fillOpacity="0.95" />

        <g
          key={lilySignal?.side === 'left' ? `ll-${lilySignal.key}` : 'll-idle'}
          transform="translate(152, 74)"
          className={lilySignal?.side === 'left' ? 'animate-lily-rock' : undefined}
          style={{ transformOrigin: '0px 0px', transformBox: 'fill-box' }}
        >
          <ellipse cx="0" cy="0" rx="22" ry="7.8" fill="#7DA874" fillOpacity="0.86" />
          <path d="M0 0 L18 -3.5 L15 3.5 Z" fill="#8EC8D2" />
          <circle cx="-5" cy="-4" r="5" fill="#F6B8C6" />
          <circle cx="-5" cy="-4.5" r="2.1" fill="#FFF3B8" />
        </g>
        <g transform="translate(204, 88)">
          <ellipse cx="0" cy="0" rx="14" ry="5.2" fill="#89B37F" fillOpacity="0.84" />
        </g>
        <g transform="translate(116, 134)">
          <ellipse cx="0" cy="0" rx="16" ry="5.8" fill="#78A36F" fillOpacity="0.8" />
        </g>

        <g
          key={lilySignal?.side === 'right' ? `lr-${lilySignal.key}` : 'lr-idle'}
          transform="translate(1264, 78)"
          className={lilySignal?.side === 'right' ? 'animate-lily-rock' : undefined}
          style={{ transformOrigin: '0px 0px', transformBox: 'fill-box' }}
        >
          <ellipse cx="0" cy="0" rx="21" ry="7.5" fill="#7DA874" fillOpacity="0.86" />
          <path d="M0 0 L-17 -3.5 L-14 3.5 Z" fill="#8EC8D2" />
          <circle cx="4" cy="-4" r="4.8" fill="#F6B8C6" />
          <circle cx="4" cy="-4.5" r="2" fill="#FFF3B8" />
        </g>
        <g transform="translate(1214, 92)">
          <ellipse cx="0" cy="0" rx="13" ry="5" fill="#89B37F" fillOpacity="0.84" />
        </g>
        <g transform="translate(1312, 138)">
          <ellipse cx="0" cy="0" rx="15" ry="5.4" fill="#78A36F" fillOpacity="0.8" />
        </g>
      </svg>

      <div className="animate-river-drift absolute inset-x-[-10%] top-[24%] h-[20%] bg-[radial-gradient(ellipse_at_50%_50%,rgba(255,253,245,0.28)_0%,transparent_70%)]" />

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});
