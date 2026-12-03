import React, { useEffect, useMemo, useRef } from 'react';
import { getOptimalCanvasDpr } from '../utils/performance';

interface Part1InteractiveSkyProps {
  active: boolean;
  opacity: number;
  onCritterChime?: () => void;
  petalBurstSignal?: { x: number; y: number; key: number; mode?: 'cloud' | 'tree' } | null;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
  rotSpeed: number;
  kind: 'gold' | 'heart' | 'petal';
  color: string;
}

type CritterKind = 'butterfly' | 'dragonfly' | 'firefly';

interface CritterSeed {
  id: number;
  kind: CritterKind;
  variant: number;
  sizePx: number;
}

interface CritterBody {
  kind: CritterKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  svx: number;
  svy: number;
  headingDeg: number;
  wanderAngle: number;
  turnDir: number;
  cruiseSpeed: number;
  flapPhase: number;
  pulsePhase: number;
  startle: number;
  hoverTimer: number;
}

const CRITTER_SEEDS: CritterSeed[] = [
  // Realistic Butterflies (Monarch Gold, Rose Morpho, Swallowtail Ivory, Plum Copper)
  { id: 1, kind: 'butterfly', variant: 0, sizePx: 38 },
  { id: 2, kind: 'butterfly', variant: 1, sizePx: 34 },
  { id: 3, kind: 'butterfly', variant: 2, sizePx: 36 },
  { id: 4, kind: 'butterfly', variant: 3, sizePx: 32 },
  // Realistic Dragonflies (Iridescent Teal, Champagne Rose, Emerald Dusk)
  { id: 5, kind: 'dragonfly', variant: 0, sizePx: 44 },
  { id: 6, kind: 'dragonfly', variant: 1, sizePx: 40 },
  { id: 7, kind: 'dragonfly', variant: 2, sizePx: 42 },
  // Realistic Bioluminescent Fireflies
  { id: 8, kind: 'firefly', variant: 0, sizePx: 26 },
  { id: 9, kind: 'firefly', variant: 1, sizePx: 24 },
  { id: 10, kind: 'firefly', variant: 0, sizePx: 25 },
  { id: 11, kind: 'firefly', variant: 1, sizePx: 22 },
  { id: 12, kind: 'firefly', variant: 0, sizePx: 24 },
];

const BUTTERFLY_PALETTES = [
  { fore: '#F49D37', foreInner: '#FFD07B', hind: '#E27227', vein: '#3D2218', spot: '#FFF8EB' }, // Monarch Amber
  { fore: '#EC7A9A', foreInner: '#FAD0DC', hind: '#D45279', vein: '#5C1C32', spot: '#FFF5F8' }, // Blush Rose
  { fore: '#FAF3DF', foreInner: '#FFFDF7', hind: '#E8D5A7', vein: '#4D3B32', spot: '#C95D79' }, // Cream Swallowtail
  { fore: '#8FB9D8', foreInner: '#CDE4F5', hind: '#5B8FB9', vein: '#273A4A', spot: '#FFFFFF' }, // Sky Morpho
];

const DRAGONFLY_PALETTES = [
  { body: '#2E7E78', thorax: '#4BA69D', wing: 'rgba(218, 246, 244, 0.56)', wingStroke: 'rgba(104, 168, 162, 0.72)' },
  { body: '#8D4E63', thorax: '#B87289', wing: 'rgba(255, 232, 238, 0.58)', wingStroke: 'rgba(176, 114, 134, 0.72)' },
  { body: '#5D7A4C', thorax: '#83A370', wing: 'rgba(235, 248, 224, 0.56)', wingStroke: 'rgba(128, 158, 108, 0.72)' },
];

function smoothstep01(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function lerpAngleDeg(current: number, target: number, alpha: number): number {
  let diff = ((target - current + 540) % 360) - 180;
  return current + diff * alpha;
}

export const Part1InteractiveSky: React.FC<Part1InteractiveSkyProps> = React.memo(({
  active,
  opacity,
  onCritterChime,
  petalBurstSignal = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<TrailParticle[]>([]);
  const lastSpawnRef = useRef<{ x: number; y: number; time: number }>({
    x: -999,
    y: -999,
    time: 0,
  });

  const critterElMapRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const leftWingMapRef = useRef<Map<number, SVGGElement>>(new Map());
  const rightWingMapRef = useRef<Map<number, SVGGElement>>(new Map());
  const fireflyGlowMapRef = useRef<Map<number, HTMLSpanElement>>(new Map());
  const bodiesRef = useRef<Map<number, CritterBody>>(new Map());

  const pointerRef = useRef({
    active: false,
    x: -999,
    y: -999,
    lastTime: 0,
  });

  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;

  const onChimeRef = useRef(onCritterChime);
  onChimeRef.current = onCritterChime;

  const seeds = useMemo(() => CRITTER_SEEDS, []);

  // Gentle cloud-tap scatter or richer tree-canopy falling sakura blossom flurry
  useEffect(() => {
    if (!active || !petalBurstSignal) return;
    const isTree = petalBurstSignal.mode === 'tree';
    const petalColors = isTree
      ? ['#F9C5D1', '#F49CB2', '#FFF2F4', '#F6B4C4', '#E97E9A']
      : ['#F4A4B8', '#E8738E', '#FFF1E8', '#F9C4B4', '#EB8CA4'];
    const count = isTree ? 30 : 18;
    const arr = particlesRef.current;

    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * (isTree ? 175 : 140);
      arr.push({
        x: petalBurstSignal.x + (Math.random() - 0.5) * (isTree ? 64 : 44),
        y: petalBurstSignal.y + (Math.random() - 0.5) * (isTree ? 32 : 18),
        vx: spreadX,
        vy: isTree ? 34 + Math.random() * 68 : 16 + Math.random() * 44,
        size: isTree ? 4.8 + Math.random() * 4.4 : 5.2 + Math.random() * 4.2,
        life: 0,
        maxLife: isTree ? 2.25 + Math.random() * 1.25 : 1.55 + Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * (isTree ? 3.8 : 3.2),
        kind: 'petal',
        color: petalColors[i % petalColors.length],
      });
    }
    if (arr.length > 220) {
      arr.splice(0, arr.length - 220);
    }
  }, [active, petalBurstSignal]);

  const spawnTrail = (x: number, y: number, count: number, burst = false) => {
    const arr = particlesRef.current;
    const kinds: TrailParticle['kind'][] = ['gold', 'heart', 'petal'];
    const palette = {
      gold: '#E5B46C',
      heart: '#D95375',
      petal: '#F29EB0',
    };

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = burst ? 26 + Math.random() * 68 : 10 + Math.random() * 24;
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      arr.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (burst ? 18 : 8),
        size: kind === 'gold' ? 2.4 + Math.random() * 2.4 : 4.8 + Math.random() * 4.2,
        life: 0,
        maxLife: burst ? 0.8 + Math.random() * 0.45 : 0.65 + Math.random() * 0.4,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3.5,
        kind,
        color: palette[kind],
      });
    }

    if (arr.length > 180) {
      arr.splice(0, arr.length - 180);
    }
  };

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

    // Initialize free-roaming bodies across the whole viewport once
    seeds.forEach((seed, idx) => {
      if (bodiesRef.current.has(seed.id)) return;
      const x = ((idx * 173 + 80) % Math.max(240, vw - 80)) + 40;
      const y = ((idx * 131 + 70) % Math.max(240, vh - 100)) + 50;
      const angle = ((idx * 137.5) % 360) * (Math.PI / 180);
      const cruiseSpeed =
        seed.kind === 'dragonfly'
          ? 74 + (idx % 3) * 14
          : seed.kind === 'butterfly'
            ? 42 + (idx % 4) * 7
            : 26 + (idx % 3) * 6;

      bodiesRef.current.set(seed.id, {
        kind: seed.kind,
        x,
        y,
        vx: Math.cos(angle) * cruiseSpeed,
        vy: Math.sin(angle) * cruiseSpeed,
        svx: Math.cos(angle) * cruiseSpeed,
        svy: Math.sin(angle) * cruiseSpeed,
        headingDeg: (angle * 180) / Math.PI + 90,
        wanderAngle: angle,
        turnDir: idx % 2 === 0 ? 1 : -1,
        cruiseSpeed,
        flapPhase: idx * 1.3,
        pulsePhase: idx * 1.9,
        startle: 0,
        hoverTimer: idx % 2 === 0 ? 1.5 : 0,
      });
    });

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      pointerRef.current = {
        active: true,
        x: e.clientX,
        y: e.clientY,
        lastTime: now,
      };

      const dx = e.clientX - lastSpawnRef.current.x;
      const dy = e.clientY - lastSpawnRef.current.y;
      if (Math.hypot(dx, dy) > 14 && now - lastSpawnRef.current.time > 26) {
        lastSpawnRef.current = { x: e.clientX, y: e.clientY, time: now };
        spawnTrail(e.clientX, e.clientY, 2, false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const px = e.clientX;
      const py = e.clientY;
      pointerRef.current = {
        active: true,
        x: px,
        y: py,
        lastTime: performance.now(),
      };
      spawnTrail(px, py, 7, true);

      let touchedCritter = false;
      bodiesRef.current.forEach((b) => {
        const dx = b.x - px;
        const dy = b.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 165) {
          const strength = smoothstep01(1 - dist / 165);
          const nx = dist > 1 ? dx / dist : Math.cos(b.wanderAngle);
          const ny = dist > 1 ? dy / dist : Math.sin(b.wanderAngle);
          const impulse = (b.kind === 'dragonfly' ? 240 : 175) * strength;
          b.vx += nx * impulse;
          b.vy += ny * impulse - 35 * strength;
          b.wanderAngle = Math.atan2(b.vy, b.vx);
          b.startle = Math.max(b.startle, strength);
          b.hoverTimer = 0;
          if (dist < 72) {
            touchedCritter = true;
          }
        }
      });

      if (touchedCritter) {
        spawnTrail(px, py, 9, true);
        onChimeRef.current?.();
      }
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('blur', onPointerLeave);
    document.addEventListener('mouseleave', onPointerLeave);

    let rafId = 0;
    let lastTime = performance.now();

    const drawHeart = (size: number) => {
      const s = size * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(s * 0.5, -s * 0.4, s * 1.4, s * 0.25, 0, s * 1.35);
      ctx.bezierCurveTo(-s * 1.4, s * 0.25, -s * 0.5, -s * 0.4, 0, s * 0.35);
      ctx.fill();
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const tick = (now: number) => {
      if (document.hidden || opacityRef.current <= 0.01) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now * 0.001;

      // 1. Render cursor/tap trail on canvas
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
        p.vy += 18 * dt;
        p.vx *= Math.exp(-1.8 * dt);
        p.rot += p.rotSpeed * dt;

        const alpha = (1 - p.life / p.maxLife) * opacityRef.current;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = p.color;

        if (p.kind === 'gold') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'petal') {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(-s * 0.85, 0);
          ctx.bezierCurveTo(-s * 0.5, -s * 0.72, s * 0.45, -s * 0.82, s * 0.9, -s * 0.14);
          ctx.quadraticCurveTo(s * 0.66, 0, s * 0.9, s * 0.14);
          ctx.bezierCurveTo(s * 0.45, s * 0.82, -s * 0.5, s * 0.72, -s * 0.85, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          drawHeart(p.size);
        }
        ctx.restore();
      }

      // 2. Step realistic screen-wide butterfly, dragonfly, and firefly flight physics
      const ptr = pointerRef.current;
      const pointerFresh = ptr.active && now - ptr.lastTime < 2000;
      const padX = 28;
      const padY = 28;

      bodiesRef.current.forEach((b, id) => {
        if (b.startle > 0.002) {
          b.startle *= Math.exp(-2.8 * dt);
        } else {
          b.startle = 0;
        }

        // Species-specific natural flight patterns
        let desiredSpeed = b.cruiseSpeed * (1 + b.startle * 1.45);
        if (b.kind === 'dragonfly') {
          // Dragonflies dart swiftly, then briefly hover mid-air before zipping away
          b.hoverTimer -= dt;
          if (b.hoverTimer < -2.4) {
            b.hoverTimer = 1.1 + ((id * 7) % 10) * 0.14;
            b.wanderAngle += (b.turnDir * 1.4 + Math.sin(t * 2 + id) * 0.9);
          }
          if (b.hoverTimer > 0 && b.startle < 0.15) {
            desiredSpeed *= 0.18;
          }
          b.wanderAngle += (Math.sin(t * 1.4 + b.pulsePhase) * 0.65) * dt;
        } else if (b.kind === 'butterfly') {
          // Butterflies flutter along graceful weaving arcs
          b.wanderAngle +=
            (b.turnDir * 0.32 + Math.sin(t * 1.75 + b.pulsePhase) * 1.15) * dt;
        } else {
          // Fireflies drift gently in soft twilight loops
          b.wanderAngle +=
            (b.turnDir * 0.24 + Math.cos(t * 0.9 + b.pulsePhase) * 0.7) * dt;
        }

        let ax = Math.cos(b.wanderAngle) * desiredSpeed * 2.1;
        let ay = Math.sin(b.wanderAngle) * desiredSpeed * 2.1;

        // Smooth edge turn-back across entire screen
        const edgeMargin = 84;
        if (b.x < padX + edgeMargin) {
          ax += smoothstep01((padX + edgeMargin - b.x) / edgeMargin) * 180;
        } else if (b.x > vw - padX - edgeMargin) {
          ax -= smoothstep01((b.x - (vw - padX - edgeMargin)) / edgeMargin) * 180;
        }
        if (b.y < padY + edgeMargin) {
          ay += smoothstep01((padY + edgeMargin - b.y) / edgeMargin) * 180;
        } else if (b.y > vh - padY - edgeMargin) {
          ay -= smoothstep01((b.y - (vh - padY - edgeMargin)) / edgeMargin) * 180;
        }

        // Responsive avoidance / startled flutter on hover/touch move
        if (pointerFresh) {
          const pdx = b.x - ptr.x;
          const pdy = b.y - ptr.y;
          const pDist = Math.hypot(pdx, pdy);
          const reactRadius = b.kind === 'dragonfly' ? 140 : 120;
          if (pDist < reactRadius) {
            const u = smoothstep01(1 - pDist / reactRadius);
            const nx = pDist > 1 ? pdx / pDist : 0.7;
            const ny = pDist > 1 ? pdy / pDist : -0.7;
            ax += nx * u * 340;
            ay += ny * u * 340;
            b.startle = Math.max(b.startle, u * 0.85);
            b.hoverTimer = 0;
          }
        }

        const drag = b.kind === 'dragonfly' ? 2.4 : 2.1;
        b.vx = (b.vx + ax * dt) * Math.exp(-drag * dt);
        b.vy = (b.vy + ay * dt) * Math.exp(-drag * dt);

        const maxSpd = b.kind === 'dragonfly' ? 260 : b.kind === 'butterfly' ? 155 : 110;
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > maxSpd) {
          b.vx = (b.vx / spd) * maxSpd;
          b.vy = (b.vy / spd) * maxSpd;
        }

        const velLerp = 1 - Math.exp(-9.0 * dt);
        b.svx += (b.vx - b.svx) * velLerp;
        b.svy += (b.vy - b.svy) * velLerp;

        b.x = Math.max(padX, Math.min(vw - padX, b.x + b.svx * dt));
        b.y = Math.max(padY, Math.min(vh - padY, b.y + b.svy * dt));

        // Bank & orient smoothly toward velocity vector
        const smoothSpd = Math.hypot(b.svx, b.svy);
        if (smoothSpd > 6) {
          const targetHeading = (Math.atan2(b.svy, b.svx) * 180) / Math.PI + 90;
          b.headingDeg = lerpAngleDeg(b.headingDeg, targetHeading, 1 - Math.exp(-7.5 * dt));
        }

        // Species wing-beat frequencies & subtle bobbing
        const flapHz =
          b.kind === 'dragonfly'
            ? 22 + b.startle * 10
            : b.kind === 'butterfly'
              ? 4.8 + b.startle * 4.5
              : 14 + b.startle * 6;
        b.flapPhase += dt * flapHz * Math.PI * 2;

        const wingScale =
          b.kind === 'butterfly'
            ? 0.34 + 0.66 * (0.5 + 0.5 * Math.sin(b.flapPhase))
            : b.kind === 'dragonfly'
              ? 0.72 + 0.28 * Math.sin(b.flapPhase)
              : 0.65 + 0.35 * Math.sin(b.flapPhase);

        const viewportCritterScale = vw >= 2200 ? 1.38 : vw >= 1600 ? 1.15 : 1;
        const bobScale =
          (b.kind === 'butterfly'
            ? 1 + Math.sin(b.flapPhase) * 0.045
            : 1 + b.startle * 0.08) * viewportCritterScale;

        const el = critterElMapRef.current.get(id);
        if (el) {
          el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${b.headingDeg.toFixed(1)}deg) scale(${bobScale.toFixed(3)})`;
          el.style.opacity = opacityRef.current.toFixed(3);
        }

        const lw = leftWingMapRef.current.get(id);
        if (lw) {
          lw.style.transform = `scaleX(${wingScale.toFixed(3)})`;
        }
        const rw = rightWingMapRef.current.get(id);
        if (rw) {
          rw.style.transform = `scaleX(${wingScale.toFixed(3)})`;
        }

        if (b.kind === 'firefly') {
          const glowEl = fireflyGlowMapRef.current.get(id);
          if (glowEl) {
            const pulse = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(t * 2.3 + b.pulsePhase));
            const boost = Math.min(1, pulse + b.startle * 0.5);
            glowEl.style.opacity = (boost * opacityRef.current).toFixed(3);
            glowEl.style.transform = `scale(${(0.85 + boost * 0.45).toFixed(2)})`;
          }
        }
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onPointerLeave);
      document.removeEventListener('mouseleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [active, seeds]);

  if (!active || opacity <= 0.01) return null;

  return (
    <>
      {/* 60fps Gold Dust, Mini Hearts & Petal Cursor / Tap Trail */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[15] motion-reduce:hidden"
      />

      {/* Free-Roaming Realistic Butterflies, Dragonflies & Fireflies across full screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[24] overflow-hidden motion-reduce:hidden"
      >
        {seeds.map((c) => {
          if (c.kind === 'butterfly') {
            const pal = BUTTERFLY_PALETTES[c.variant % BUTTERFLY_PALETTES.length];
            return (
              <div
                key={c.id}
                ref={(el) => {
                  if (el) critterElMapRef.current.set(c.id, el);
                  else critterElMapRef.current.delete(c.id);
                }}
                style={{ left: 0, top: 0, width: c.sizePx, height: c.sizePx, opacity: 0 }}
                className="pointer-events-none absolute will-change-[opacity,transform]"
              >
                <svg
                  viewBox="0 0 48 48"
                  className="h-full w-full"
                  fill="none"
                >
                  {/* Left Forewing + Hindwing */}
                  <g
                    ref={(el) => {
                      if (el) leftWingMapRef.current.set(c.id, el);
                      else leftWingMapRef.current.delete(c.id);
                    }}
                    style={{ transformOrigin: '24px 23px' }}
                  >
                    <path
                      d="M23 22 C16 8, 3 9, 5 20 C6.5 26.5, 16 25.5, 23 23.5 Z"
                      fill={pal.fore}
                      fillOpacity="0.9"
                      stroke={pal.vein}
                      strokeWidth="1"
                    />
                    <path
                      d="M21 22 C16 14, 8.5 14.5, 9.5 20.5 C10.5 23.5, 16.5 23.5, 21 22.5 Z"
                      fill={pal.foreInner}
                      fillOpacity="0.72"
                    />
                    <path
                      d="M23 24.5 C16.5 25.5, 8 31, 11.5 37.5 C15 43, 21.5 34.5, 23 26.5 Z"
                      fill={pal.hind}
                      fillOpacity="0.88"
                      stroke={pal.vein}
                      strokeWidth="0.95"
                    />
                    {/* Fine natural wing veins & marginal dots */}
                    <path d="M22 22.5 L9 14 M22 23 L7.5 19 M22 25.5 L12.5 35" stroke={pal.vein} strokeOpacity="0.48" strokeWidth="0.7" />
                    <circle cx="8" cy="14" r="1.1" fill={pal.spot} />
                    <circle cx="7.5" cy="18.5" r="1" fill={pal.spot} />
                    <circle cx="13" cy="36.5" r="1" fill={pal.spot} />
                  </g>

                  {/* Right Forewing + Hindwing */}
                  <g
                    ref={(el) => {
                      if (el) rightWingMapRef.current.set(c.id, el);
                      else rightWingMapRef.current.delete(c.id);
                    }}
                    style={{ transformOrigin: '24px 23px' }}
                  >
                    <path
                      d="M25 22 C32 8, 45 9, 43 20 C41.5 26.5, 32 25.5, 25 23.5 Z"
                      fill={pal.fore}
                      fillOpacity="0.9"
                      stroke={pal.vein}
                      strokeWidth="1"
                    />
                    <path
                      d="M27 22 C32 14, 39.5 14.5, 38.5 20.5 C37.5 23.5, 31.5 23.5, 27 22.5 Z"
                      fill={pal.foreInner}
                      fillOpacity="0.72"
                    />
                    <path
                      d="M25 24.5 C31.5 25.5, 40 31, 36.5 37.5 C33 43, 26.5 34.5, 25 26.5 Z"
                      fill={pal.hind}
                      fillOpacity="0.88"
                      stroke={pal.vein}
                      strokeWidth="0.95"
                    />
                    <path d="M26 22.5 L39 14 M26 23 L40.5 19 M26 25.5 L35.5 35" stroke={pal.vein} strokeOpacity="0.48" strokeWidth="0.7" />
                    <circle cx="40" cy="14" r="1.1" fill={pal.spot} />
                    <circle cx="40.5" cy="18.5" r="1" fill={pal.spot} />
                    <circle cx="35" cy="36.5" r="1" fill={pal.spot} />
                  </g>

                  {/* Segmented Body & Delicate Curved Antennae */}
                  <ellipse cx="24" cy="22" rx="1.6" ry="3.2" fill="#3B231E" />
                  <ellipse cx="24" cy="29" rx="1.25" ry="5.2" fill="#4E312B" />
                  <circle cx="24" cy="17.8" r="1.5" fill="#2E1B17" />
                  <path d="M23.2 16.8 Q20.5 11.5 18 11" stroke="#3B231E" strokeWidth="0.8" strokeLinecap="round" />
                  <path d="M24.8 16.8 Q27.5 11.5 30 11" stroke="#3B231E" strokeWidth="0.8" strokeLinecap="round" />
                </svg>
              </div>
            );
          }

          if (c.kind === 'dragonfly') {
            const pal = DRAGONFLY_PALETTES[c.variant % DRAGONFLY_PALETTES.length];
            return (
              <div
                key={c.id}
                ref={(el) => {
                  if (el) critterElMapRef.current.set(c.id, el);
                  else critterElMapRef.current.delete(c.id);
                }}
                style={{ left: 0, top: 0, width: c.sizePx, height: c.sizePx, opacity: 0 }}
                className="pointer-events-none absolute will-change-[opacity,transform]"
              >
                <svg
                  viewBox="0 0 52 52"
                  className="h-full w-full"
                  fill="none"
                >
                  {/* Left Double Gossamer Wings */}
                  <g
                    ref={(el) => {
                      if (el) leftWingMapRef.current.set(c.id, el);
                      else leftWingMapRef.current.delete(c.id);
                    }}
                    style={{ transformOrigin: '26px 20px' }}
                  >
                    <path
                      d="M25 18.5 C16 14, 3 13.5, 2.5 17.5 C2.2 21, 14 21, 25 20 Z"
                      fill={pal.wing}
                      stroke={pal.wingStroke}
                      strokeWidth="0.75"
                    />
                    <path
                      d="M25 21 C16 20.5, 4.5 23.5, 5.5 26.8 C6.5 29.5, 16.5 25.5, 25 22.5 Z"
                      fill={pal.wing}
                      stroke={pal.wingStroke}
                      strokeWidth="0.75"
                    />
                    <line x1="23" y1="18.5" x2="6" y2="17" stroke={pal.wingStroke} strokeOpacity="0.55" strokeWidth="0.5" />
                    <line x1="23" y1="21.5" x2="8" y2="25.5" stroke={pal.wingStroke} strokeOpacity="0.55" strokeWidth="0.5" />
                  </g>

                  {/* Right Double Gossamer Wings */}
                  <g
                    ref={(el) => {
                      if (el) rightWingMapRef.current.set(c.id, el);
                      else rightWingMapRef.current.delete(c.id);
                    }}
                    style={{ transformOrigin: '26px 20px' }}
                  >
                    <path
                      d="M27 18.5 C36 14, 49 13.5, 49.5 17.5 C49.8 21, 38 21, 27 20 Z"
                      fill={pal.wing}
                      stroke={pal.wingStroke}
                      strokeWidth="0.75"
                    />
                    <path
                      d="M27 21 C36 20.5, 47.5 23.5, 46.5 26.8 C45.5 29.5, 35.5 25.5, 27 22.5 Z"
                      fill={pal.wing}
                      stroke={pal.wingStroke}
                      strokeWidth="0.75"
                    />
                    <line x1="29" y1="18.5" x2="46" y2="17" stroke={pal.wingStroke} strokeOpacity="0.55" strokeWidth="0.5" />
                    <line x1="29" y1="21.5" x2="44" y2="25.5" stroke={pal.wingStroke} strokeOpacity="0.55" strokeWidth="0.5" />
                  </g>

                  {/* Slender Segmented Iridescent Dragonfly Body & Compound Eyes */}
                  <ellipse cx="26" cy="19.5" rx="2.1" ry="3.2" fill={pal.thorax} />
                  <path
                    d="M26 22.5 L26 44"
                    stroke={pal.body}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <line x1="25.2" y1="27" x2="26.8" y2="27" stroke="#FFFDF9" strokeOpacity="0.4" strokeWidth="0.6" />
                  <line x1="25.2" y1="31" x2="26.8" y2="31" stroke="#FFFDF9" strokeOpacity="0.4" strokeWidth="0.6" />
                  <line x1="25.2" y1="35" x2="26.8" y2="35" stroke="#FFFDF9" strokeOpacity="0.4" strokeWidth="0.6" />
                  <line x1="25.2" y1="39" x2="26.8" y2="39" stroke="#FFFDF9" strokeOpacity="0.4" strokeWidth="0.6" />
                  <circle cx="24.6" cy="15.4" r="1.45" fill={pal.body} />
                  <circle cx="27.4" cy="15.4" r="1.45" fill={pal.body} />
                </svg>
              </div>
            );
          }

          // Realistic Bioluminescent Firefly
          return (
            <div
              key={c.id}
              ref={(el) => {
                if (el) critterElMapRef.current.set(c.id, el);
                else critterElMapRef.current.delete(c.id);
              }}
              style={{ left: 0, top: 0, width: c.sizePx, height: c.sizePx, opacity: 0 }}
              className="pointer-events-none absolute flex items-center justify-center will-change-[opacity,transform]"
            >
              {/* Pulsing golden twilight abdomen glow */}
              <span
                ref={(el) => {
                  if (el) fireflyGlowMapRef.current.set(c.id, el);
                  else fireflyGlowMapRef.current.delete(c.id);
                }}
                className="pointer-events-none absolute bottom-0 h-5 w-5 rounded-full bg-[radial-gradient(circle,rgba(255,250,210,0.95)_0%,rgba(255,208,92,0.58)_45%,transparent_76%)] blur-[2px]"
              />
              <svg viewBox="0 0 28 28" className="relative h-full w-full" fill="none">
                {/* Tiny fluttering translucent firefly wings */}
                <g
                  ref={(el) => {
                    if (el) leftWingMapRef.current.set(c.id, el);
                    else leftWingMapRef.current.delete(c.id);
                  }}
                  style={{ transformOrigin: '14px 12px' }}
                >
                  <path
                    d="M13.5 11.5 C9 8, 4.5 10.5, 6.5 14.5 C8 17, 11.5 15.5, 13.5 13 Z"
                    fill="rgba(255,248,225,0.62)"
                    stroke="#7D6256"
                    strokeWidth="0.6"
                  />
                </g>
                <g
                  ref={(el) => {
                    if (el) rightWingMapRef.current.set(c.id, el);
                    else rightWingMapRef.current.delete(c.id);
                  }}
                  style={{ transformOrigin: '14px 12px' }}
                >
                  <path
                    d="M14.5 11.5 C19 8, 23.5 10.5, 21.5 14.5 C20 17, 16.5 15.5, 14.5 13 Z"
                    fill="rgba(255,248,225,0.62)"
                    stroke="#7D6256"
                    strokeWidth="0.6"
                  />
                </g>
                {/* Head, thorax, fine antennae & glowing lantern tail */}
                <circle cx="14" cy="9.2" r="1.4" fill="#46322B" />
                <ellipse cx="14" cy="13" rx="1.6" ry="2.6" fill="#5A4038" />
                <ellipse cx="14" cy="17.2" rx="1.7" ry="2.3" fill="#FFE78A" />
                <path d="M13.2 8.2 L11.5 5.5 M14.8 8.2 L16.5 5.5" stroke="#46322B" strokeWidth="0.65" strokeLinecap="round" />
              </svg>
            </div>
          );
        })}
      </div>
    </>
  );
});

