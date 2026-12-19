import React, { useEffect, useRef } from 'react';
import {
  createRadialGlowSprite,
  getQualityTier,
  recordFrameTiming,
  syncCanvasSize,
  type SpriteBitmap,
} from '../utils/performance';

type ShellType = 'brocade' | 'chrysanthemum' | 'heart' | 'doubleRing' | 'glitter';

interface NightFireworksProps {
  active: boolean;
  finaleKey: number;
  onBurstSound?: (pitchOffset: number, intensity?: number) => void;
  onLaunchSound?: () => void;
}

interface FireworkRocket {
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  age: number;
  duration: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  colorIdx: number;
  scale: number;
  shellType: ShellType;
  trail: Array<{ x: number; y: number }>;
  emberTimer: number;
}

interface FireworkSpark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  drag: number;
  gravity: number;
  size: number;
  colorIdx: number;
  twinklePhase: number;
  strobeRate: number;
  willow: boolean;
  secondaryCrackle: boolean;
  emberTrail: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface FireworkFlash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
  colorIdx: number;
  skyWash: boolean;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  colorIdx: number;
}

const PALETTES: Array<{ core: string; glow: string; hex: string; tail: string }> = [
  { core: '#FFFDF7', glow: 'rgba(255, 226, 168, 0.78)', hex: '#FFE4B0', tail: '#F7C97E' }, // Champagne Gold
  { core: '#FFF8FA', glow: 'rgba(246, 174, 194, 0.80)', hex: '#F6B2C5', tail: '#E68BA6' }, // Soft Rose Gold
  { core: '#FFF9F2', glow: 'rgba(255, 206, 172, 0.76)', hex: '#FFD0B0', tail: '#F2A97F' }, // Warm Peach Blush
  { core: '#FFFEF9', glow: 'rgba(248, 208, 126, 0.84)', hex: '#F9CF82', tail: '#DFA650' }, // Liquid Antique Gold
  { core: '#FFFFFF', glow: 'rgba(255, 240, 232, 0.78)', hex: '#FFECE4', tail: '#EED0C8' }, // Pearl Ivory
];

const SHELL_SEQUENCE: ShellType[] = ['brocade', 'chrysanthemum', 'heart', 'doubleRing', 'glitter'];

let sparkSpriteCache: SpriteBitmap[] | null = null;
let flashSpriteCache: SpriteBitmap[] | null = null;
let smokeSpriteCache: SpriteBitmap[] | null = null;

function getCaches(): {
  sparks: SpriteBitmap[];
  flashes: SpriteBitmap[];
  smokes: SpriteBitmap[];
} {
  if (!sparkSpriteCache) {
    sparkSpriteCache = PALETTES.map((p) =>
      createRadialGlowSprite(
        14,
        [
          [0, '#FFFFFF'],
          [0.18, p.core],
          [0.42, p.hex],
          [0.72, p.glow.replace(/0\.\d+\)/, '0.28)')],
          [1, 'rgba(255,255,255,0)'],
        ],
        1
      )
    );
  }
  if (!flashSpriteCache) {
    flashSpriteCache = PALETTES.map((p) =>
      createRadialGlowSprite(
        96,
        [
          [0, 'rgba(255, 253, 246, 0.92)'],
          [0.18, p.glow],
          [0.48, p.glow.replace(/0\.\d+\)/, '0.26)')],
          [0.78, p.glow.replace(/0\.\d+\)/, '0.07)')],
          [1, 'rgba(255,255,255,0)'],
        ],
        1
      )
    );
  }
  if (!smokeSpriteCache) {
    smokeSpriteCache = PALETTES.map((p) =>
      createRadialGlowSprite(
        56,
        [
          [0, p.glow.replace(/0\.\d+\)/, '0.22)')],
          [0.45, p.glow.replace(/0\.\d+\)/, '0.09)')],
          [1, 'rgba(255,255,255,0)'],
        ],
        1
      )
    );
  }
  return { sparks: sparkSpriteCache, flashes: flashSpriteCache, smokes: smokeSpriteCache };
}

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

export const NightFireworks: React.FC<NightFireworksProps> = React.memo(
  ({ active, finaleKey, onBurstSound, onLaunchSound }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const activeRef = useRef(active);
    activeRef.current = active;
    const onBurstSoundRef = useRef(onBurstSound);
    onBurstSoundRef.current = onBurstSound;
    const onLaunchSoundRef = useRef(onLaunchSound);
    onLaunchSoundRef.current = onLaunchSound;

    const launchFnRef = useRef<
      ((
        x: number,
        y: number,
        opts?: {
          instant?: boolean;
          scale?: number;
          colorIdx?: number;
          shellType?: ShellType;
        }
      ) => void) | null
    >(null);
    const pitchCounterRef = useRef(0);
    const tapCounterRef = useRef(0);

    // Sweeping 8-shell luxury wedding finale choreography
    useEffect(() => {
      if (!finaleKey || !active) return;

      const timers: number[] = [];
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

      const volley: Array<{
        delayMs: number;
        xFrac: number;
        yFrac: number;
        scale: number;
        colorIdx: number;
        shellType: ShellType;
      }> = [
        // Opening symmetrical pair
        { delayMs: 40, xFrac: 0.2, yFrac: 0.28, scale: 1.02, colorIdx: 0, shellType: 'chrysanthemum' },
        { delayMs: 180, xFrac: 0.8, yFrac: 0.27, scale: 1.04, colorIdx: 1, shellType: 'chrysanthemum' },
        // Center romantic heart burst behind couple
        { delayMs: 560, xFrac: 0.5, yFrac: 0.22, scale: 1.18, colorIdx: 1, shellType: 'heart' },
        // Sweeping double-ring halo duo
        { delayMs: 960, xFrac: 0.31, yFrac: 0.33, scale: 1.08, colorIdx: 2, shellType: 'doubleRing' },
        { delayMs: 1120, xFrac: 0.69, yFrac: 0.31, scale: 1.08, colorIdx: 0, shellType: 'doubleRing' },
        // Shimmering glitter crackle accent
        { delayMs: 1520, xFrac: 0.42, yFrac: 0.24, scale: 1.02, colorIdx: 4, shellType: 'glitter' },
        // Golden triple brocade climax crown
        { delayMs: 1860, xFrac: 0.25, yFrac: 0.23, scale: 1.12, colorIdx: 3, shellType: 'brocade' },
        { delayMs: 1960, xFrac: 0.75, yFrac: 0.22, scale: 1.14, colorIdx: 3, shellType: 'brocade' },
        { delayMs: 2180, xFrac: 0.5, yFrac: 0.17, scale: 1.38, colorIdx: 0, shellType: 'brocade' },
      ];

      volley.forEach((shell) => {
        const id = window.setTimeout(() => {
          if (!activeRef.current) return;
          launchFnRef.current?.(vw * shell.xFrac, vh * shell.yFrac, {
            scale: shell.scale,
            colorIdx: shell.colorIdx,
            shellType: shell.shellType,
          });
        }, shell.delayMs);
        timers.push(id);
      });

      return () => {
        timers.forEach((id) => window.clearTimeout(id));
      };
    }, [finaleKey, active]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      const { sparks: sparkSprites, flashes: flashSprites, smokes: smokeSprites } = getCaches();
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

      const rockets: FireworkRocket[] = [];
      const sparks: FireworkSpark[] = [];
      const flashes: FireworkFlash[] = [];
      const smokes: SmokePuff[] = [];
      let rafId = 0;
      let lastTime = performance.now();

      const pushSpark = (spark: FireworkSpark, maxActiveSparks: number) => {
        if (sparks.length >= maxActiveSparks) return;
        sparks.push(spark);
      };

      const detonate = (
        x: number,
        y: number,
        colorIdx: number,
        scale = 1,
        shellType: ShellType = 'brocade'
      ) => {
        const tier = getQualityTier(vw);
        const maxActiveSparks = tier === 'lite' ? 280 : tier === 'balanced' ? 460 : 680;
        const baseCount = tier === 'lite' ? 42 : tier === 'balanced' ? 68 : 96;
        const count = Math.max(
          20,
          Math.round(baseCount * (reducedMotion ? 0.42 : 1) * scale)
        );
        const secondaryColor =
          colorIdx === 1 ? 0 : colorIdx === 0 ? 1 : (colorIdx + 1) % PALETTES.length;
        const burstPower = (vw < 640 ? 132 : 185) * scale;

        // Primary core flash + wide atmospheric night-sky glow wash
        flashes.push({
          x,
          y,
          life: 0,
          maxLife: reducedMotion ? 0.55 : 0.42,
          radius: (vw < 640 ? 95 : 145) * scale,
          colorIdx: 4,
          skyWash: false,
        });
        flashes.push({
          x,
          y,
          life: 0,
          maxLife: reducedMotion ? 1.1 : 1.05,
          radius: (vw < 640 ? 220 : 340) * scale,
          colorIdx,
          skyWash: true,
        });

        // Illuminated soft smoke halo drifting gently upward
        if (smokes.length < 28) {
          smokes.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 10,
            vy: -8 - Math.random() * 6,
            radius: (vw < 640 ? 80 : 125) * scale,
            life: 0,
            maxLife: 2.3 + Math.random() * 0.7,
            colorIdx,
          });
        }

        if (shellType === 'heart') {
          // Parametric heart silhouette in rose-gold & pearl-blush
          const heartCount = Math.round(count * 0.85);
          const heartScale = (vw < 640 ? 6.8 : 9.6) * scale;
          const tilt = (Math.random() - 0.5) * 0.16;
          const cosT = Math.cos(tilt);
          const sinT = Math.sin(tilt);
          for (let i = 0; i < heartCount; i++) {
            const t = (Math.PI * 2 * i) / heartCount;
            const hx = 16 * Math.pow(Math.sin(t), 3);
            const hy = -(
              13 * Math.cos(t) -
              5 * Math.cos(2 * t) -
              2 * Math.cos(3 * t) -
              Math.cos(4 * t)
            );
            const rx = hx * cosT - hy * sinT;
            const ry = hx * sinT + hy * cosT;
            const jitter = 0.94 + Math.random() * 0.12;
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: rx * heartScale * jitter,
                vy: ry * heartScale * jitter,
                life: 0,
                maxLife: 1.85 + Math.random() * 0.45,
                drag: 0.945,
                gravity: 22,
                size: 2.8 + Math.random() * 0.8,
                colorIdx: i % 5 === 0 ? 4 : colorIdx,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.022 + Math.random() * 0.014,
                willow: false,
                secondaryCrackle: false,
                emberTrail: true,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
          // Soft champagne inner shimmer dust inside the heart
          const dust = reducedMotion ? 6 : 16;
          for (let i = 0; i < dust; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = burstPower * (0.14 + Math.random() * 0.24);
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 6,
                life: 0,
                maxLife: 1.2 + Math.random() * 0.5,
                drag: 0.935,
                gravity: 26,
                size: 1.9 + Math.random() * 0.6,
                colorIdx: 0,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.032,
                willow: false,
                secondaryCrackle: false,
                emberTrail: false,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
        } else if (shellType === 'brocade') {
          // Luxury drooping liquid-gold brocade crown with long lingering silk trails
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.1;
            const speedBand = 0.42 + Math.pow(Math.random(), 0.72) * 0.72;
            const speed = burstPower * speedBand * 1.06;
            const isGoldTip = i % 3 !== 0;
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 18,
                life: 0,
                maxLife: 2.05 + Math.random() * 0.72,
                drag: 0.962,
                gravity: 54,
                size: (isGoldTip ? 2.6 : 2.1) + Math.random() * 0.9,
                colorIdx: i % 6 === 0 ? 4 : i % 3 === 0 ? secondaryColor : 3,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.025 + Math.random() * 0.015,
                willow: true,
                secondaryCrackle: false,
                emberTrail: true,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
        } else if (shellType === 'doubleRing') {
          // Crisp outer champagne halo + smaller rose-gold concentric ring
          const outer = Math.round(count * 0.65);
          const inner = Math.round(count * 0.35);
          for (let i = 0; i < outer; i++) {
            const angle = (Math.PI * 2 * i) / outer + (Math.random() - 0.5) * 0.06;
            const speed = burstPower * (0.94 + Math.random() * 0.14);
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 10,
                life: 0,
                maxLife: 1.5 + Math.random() * 0.35,
                drag: 0.955,
                gravity: 48,
                size: 2.6 + Math.random() * 0.8,
                colorIdx,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.028,
                willow: false,
                secondaryCrackle: i % 9 === 0,
                emberTrail: true,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
          for (let i = 0; i < inner; i++) {
            const angle = (Math.PI * 2 * i) / inner + 0.08;
            const speed = burstPower * (0.48 + Math.random() * 0.08);
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 6,
                life: 0,
                maxLife: 1.35 + Math.random() * 0.3,
                drag: 0.95,
                gravity: 38,
                size: 2.3 + Math.random() * 0.6,
                colorIdx: secondaryColor,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.036,
                willow: false,
                secondaryCrackle: false,
                emberTrail: true,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
        } else if (shellType === 'glitter') {
          // Crossette / secondary glitter burst where parent stars pop into twinkling clusters
          const parents = Math.round(count * 0.55);
          for (let i = 0; i < parents; i++) {
            const angle = (Math.PI * 2 * i) / parents + (Math.random() - 0.5) * 0.14;
            const speed = burstPower * (0.62 + Math.random() * 0.42);
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 12,
                life: 0,
                maxLife: 0.62 + Math.random() * 0.22,
                drag: 0.96,
                gravity: 48,
                size: 2.7 + Math.random() * 0.8,
                colorIdx: i % 3 === 0 ? 4 : colorIdx,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.04,
                willow: false,
                secondaryCrackle: !reducedMotion && i % 3 === 0,
                emberTrail: true,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
        } else {
          // Classic dense layered chrysanthemum sphere with inner pearl pistil
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
            const shellLayer = i % 3 === 0 ? 0.68 : 1.0;
            const speed = burstPower * shellLayer * (0.78 + Math.random() * 0.34);
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 14,
                life: 0,
                maxLife: (shellLayer < 1 ? 1.35 : 1.65) + Math.random() * 0.45,
                drag: 0.956,
                gravity: 58,
                size: 2.5 + Math.random() * 0.9,
                colorIdx: i % 5 === 0 ? 4 : i % 4 === 0 ? secondaryColor : colorIdx,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.02 + Math.random() * 0.015,
                willow: i % 4 === 0,
                secondaryCrackle: false,
                emberTrail: true,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
          // Glowing pearl inner core ring
          const innerCount = reducedMotion ? 8 : 16;
          for (let i = 0; i < innerCount; i++) {
            const angle = (Math.PI * 2 * i) / innerCount + 0.15;
            const speed = burstPower * (0.3 + Math.random() * 0.14);
            pushSpark(
              {
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 8,
                life: 0,
                maxLife: 0.95 + Math.random() * 0.25,
                drag: 0.94,
                gravity: 38,
                size: 2.1 + Math.random() * 0.5,
                colorIdx: 4,
                twinklePhase: Math.random() * Math.PI * 2,
                strobeRate: 0.03,
                willow: false,
                secondaryCrackle: false,
                emberTrail: false,
                trail: [{ x, y }],
              },
              maxActiveSparks
            );
          }
        }

        const pitch = pitchCounterRef.current++;
        onBurstSoundRef.current?.(pitch, scale);
      };

      const startLoop = () => {
        if (rafId !== 0) return;
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      };

      const launchAt = (
        x: number,
        y: number,
        opts?: {
          instant?: boolean;
          scale?: number;
          colorIdx?: number;
          shellType?: ShellType;
        }
      ) => {
        if (!activeRef.current) return;
        const clampedX = Math.max(28, Math.min(vw - 28, x));
        const clampedY = Math.max(40, Math.min(vh * 0.72, y));
        const colorIdx =
          typeof opts?.colorIdx === 'number'
            ? opts.colorIdx % PALETTES.length
            : Math.floor(Math.random() * 4);
        const scale = opts?.scale ?? (0.94 + Math.random() * 0.26);
        const shellType =
          opts?.shellType ?? SHELL_SEQUENCE[tapCounterRef.current % SHELL_SEQUENCE.length];

        if (opts?.instant || reducedMotion) {
          detonate(clampedX, clampedY, colorIdx, scale, shellType);
          startLoop();
          return;
        }

        const startY = Math.min(vh * 0.96, clampedY + Math.max(150, vh * 0.34));
        const driftX = (Math.random() - 0.5) * 68;
        const startX = Math.max(24, Math.min(vw - 24, clampedX - driftX));
        const duration = 0.48 + Math.random() * 0.16;

        rockets.push({
          x: startX,
          y: startY,
          startX,
          startY,
          targetX: clampedX,
          targetY: clampedY,
          age: 0,
          duration,
          swayAmp: 3 + Math.random() * 5,
          swayFreq: 9 + Math.random() * 5,
          swayPhase: Math.random() * Math.PI * 2,
          colorIdx,
          scale,
          shellType,
          trail: [{ x: startX, y: startY }],
          emberTimer: 0,
        });
        onLaunchSoundRef.current?.();
        startLoop();
      };

      launchFnRef.current = launchAt;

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

        const tier = getQualityTier(vw);
        const maxActiveSparks = tier === 'lite' ? 280 : tier === 'balanced' ? 460 : 680;
        const wind = Math.sin(now * 0.0005) * 6;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, vw, vh);

        // 1. Soft illuminated smoke halo behind bursts
        ctx.globalCompositeOperation = 'lighter';
        for (let i = smokes.length - 1; i >= 0; i--) {
          const sm = smokes[i];
          sm.life += dt;
          if (sm.life >= sm.maxLife) {
            swapRemove(smokes, i);
            continue;
          }
          sm.x += (sm.vx + wind * 0.5) * dt;
          sm.y += sm.vy * dt;
          const t = sm.life / sm.maxLife;
          const alpha = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * Math.pow(1 - t, 1.55) * 0.72;
          const r = sm.radius * (0.85 + t * 0.55);
          ctx.globalAlpha = alpha;
          ctx.drawImage(smokeSprites[sm.colorIdx].canvas, sm.x - r, sm.y - r, r * 2, r * 2);
        }

        // 2. Rising rockets with eased ballistic deceleration & shedding amber embers
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.age += dt;
          const progress = Math.min(1, r.age / r.duration);
          // Ease-out cubic simulates upward velocity decelerating gracefully near apex
          const eased = 1 - Math.pow(1 - progress, 2.35);
          const sway = Math.sin(r.age * r.swayFreq + r.swayPhase) * r.swayAmp * (1 - progress);
          r.x = r.startX + (r.targetX - r.startX) * progress + sway;
          r.y = r.startY + (r.targetY - r.startY) * eased;

          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 14) r.trail.shift();

          // Shed tiny warm embers along ascent tail
          r.emberTimer += dt;
          if (!reducedMotion && r.emberTimer >= 0.028 && sparks.length < maxActiveSparks) {
            r.emberTimer = 0;
            sparks.push({
              x: r.x + (Math.random() - 0.5) * 3,
              y: r.y + 4,
              px: r.x,
              py: r.y,
              vx: (Math.random() - 0.5) * 18,
              vy: 28 + Math.random() * 24,
              life: 0,
              maxLife: 0.28 + Math.random() * 0.16,
              drag: 0.94,
              gravity: 40,
              size: 1.4,
              colorIdx: 0,
              twinklePhase: Math.random() * Math.PI * 2,
              strobeRate: 0.02,
              willow: false,
              secondaryCrackle: false,
              emberTrail: false,
              trail: [],
            });
          }

          if (r.trail.length > 1) {
            ctx.lineCap = 'round';
            for (let t = 1; t < r.trail.length; t++) {
              const frac = t / r.trail.length;
              ctx.globalAlpha = frac * 0.72;
              ctx.strokeStyle = PALETTES[r.colorIdx].tail;
              ctx.lineWidth = 1.1 + frac * 1.9;
              ctx.beginPath();
              ctx.moveTo(r.trail[t - 1].x, r.trail[t - 1].y);
              ctx.lineTo(r.trail[t].x, r.trail[t].y);
              ctx.stroke();
            }
          }

          const head = sparkSprites[4];
          ctx.globalAlpha = 0.96;
          ctx.drawImage(head.canvas, r.x - 10, r.y - 10, 20, 20);

          if (progress >= 1) {
            detonate(r.targetX, r.targetY, r.colorIdx, r.scale, r.shellType);
            swapRemove(rockets, i);
          }
        }

        // 3. Burst core flashes & sky ambient glow washes
        for (let i = flashes.length - 1; i >= 0; i--) {
          const f = flashes[i];
          f.life += dt;
          if (f.life >= f.maxLife) {
            swapRemove(flashes, i);
            continue;
          }
          const t = f.life / f.maxLife;
          const alpha = f.skyWash
            ? Math.pow(1 - t, 2.0) * 0.24
            : Math.pow(1 - t, 2.2) * 0.72;
          const rad = f.radius * (f.skyWash ? 0.78 + t * 0.42 : 0.35 + t * 0.85);
          ctx.globalAlpha = alpha;
          ctx.drawImage(flashSprites[f.colorIdx].canvas, f.x - rad, f.y - rad, rad * 2, rad * 2);
        }

        // 4. Falling multi-stage stars with curved silk trails, cooling, strobe & secondary crackle
        ctx.lineCap = 'round';
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.life += dt;
          if (s.life >= s.maxLife) {
            // Spawn delicate secondary crossette/glitter crackle cluster
            if (s.secondaryCrackle && sparks.length < maxActiveSparks - 5) {
              const children = 5;
              for (let c = 0; c < children; c++) {
                const ang = (Math.PI * 2 * c) / children + Math.random() * 0.5;
                const spd = 28 + Math.random() * 34;
                sparks.push({
                  x: s.x,
                  y: s.y,
                  px: s.x,
                  py: s.y,
                  vx: s.vx * 0.22 + Math.cos(ang) * spd,
                  vy: s.vy * 0.22 + Math.sin(ang) * spd,
                  life: 0,
                  maxLife: 0.48 + Math.random() * 0.26,
                  drag: 0.92,
                  gravity: 34,
                  size: 1.7 + Math.random() * 0.5,
                  colorIdx: 4,
                  twinklePhase: Math.random() * Math.PI * 2,
                  strobeRate: 0.045,
                  willow: false,
                  secondaryCrackle: false,
                  emberTrail: false,
                  trail: [{ x: s.x, y: s.y }],
                });
              }
            }
            swapRemove(sparks, i);
            continue;
          }

          s.px = s.x;
          s.py = s.y;
          const dragFactor = Math.pow(s.drag, dt * 60);
          s.vx = s.vx * dragFactor + wind * dt * (s.willow ? 1.0 : 0.45);
          s.vy = s.vy * dragFactor + s.gravity * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;

          if (s.emberTrail && !reducedMotion) {
            s.trail.push({ x: s.x, y: s.y });
            const maxTrail = s.willow ? 9 : 5;
            if (s.trail.length > maxTrail) s.trail.shift();
          }

          const t = s.life / s.maxLife;
          const fade = Math.pow(1 - t, s.willow ? 1.38 : 1.6);
          const strobe =
            t > 0.28
              ? 0.52 + 0.48 * Math.sin(now * s.strobeRate + s.twinklePhase)
              : 1;
          const alpha = Math.min(1, fade * strobe);

          // Draw curved luminous silk tail
          if (!reducedMotion && s.trail.length > 1) {
            ctx.strokeStyle = t > 0.65 ? PALETTES[s.colorIdx].tail : PALETTES[s.colorIdx].hex;
            for (let k = 1; k < s.trail.length; k++) {
              const frac = k / s.trail.length;
              ctx.globalAlpha = alpha * frac * (s.willow ? 0.56 : 0.44);
              ctx.lineWidth = s.size * (s.willow ? 0.72 : 0.56) * frac;
              ctx.beginPath();
              ctx.moveTo(s.trail[k - 1].x, s.trail[k - 1].y);
              ctx.lineTo(s.trail[k].x, s.trail[k].y);
              ctx.stroke();
            }
          }

          // White-hot core transitioning gracefully to palette tint
          const spriteIdx = t < 0.16 ? 4 : s.colorIdx;
          const sprite = sparkSprites[spriteIdx];
          const d = s.size * (s.willow ? 5.2 : 4.5) * (0.7 + (1 - t) * 0.45);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite.canvas, s.x - d * 0.5, s.y - d * 0.5, d, d);
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;

        if (
          rockets.length > 0 ||
          sparks.length > 0 ||
          flashes.length > 0 ||
          smokes.length > 0
        ) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = 0;
        }
      };

      // Tapping anywhere in the open night sky bursts a choreographed firework behind the couple
      const handlePointerDown = (e: PointerEvent) => {
        if (!activeRef.current) return;
        const target = e.target as HTMLElement | null;
        if (
          target?.closest(
            'button, a, input, textarea, select, [role="dialog"], [role="menu"], [data-lantern-avoid="true"]'
          )
        ) {
          return;
        }
        tapCounterRef.current += 1;
        const shellType = SHELL_SEQUENCE[tapCounterRef.current % SHELL_SEQUENCE.length];
        launchAt(e.clientX, e.clientY, {
          instant: true,
          shellType,
          colorIdx: shellType === 'heart' ? 1 : undefined,
        });
      };

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointerdown', handlePointerDown);

      return () => {
        launchFnRef.current = null;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointerdown', handlePointerDown);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
      };
    }, []);

    // Clear canvas cleanly when turning lights back on
    useEffect(() => {
      if (!active) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }, [active]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ contain: 'layout style paint' }}
        className={`pointer-events-none fixed inset-0 z-[7] h-full w-full transition-opacity duration-500 will-change-[opacity] ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
      />
    );
  }
);
