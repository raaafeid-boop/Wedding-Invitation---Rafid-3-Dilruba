import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface FloatingBlessing {
  id: number;
  pulseKey: number;
  text: string;
  sender?: string;
  colorIndex: number;
  enterDelayMs?: number;
}

interface BlessingLanternsProps {
  items: FloatingBlessing[];
  visible?: boolean;
  lightsOff?: boolean;
  onTouchLantern?: () => void;
}

interface LanternTheme {
  name: string;
  top: string;
  mid: string;
  bottom: string;
  stroke: string;
  rib: string;
  rim: string;
  halo: string;
}

const LANTERN_THEMES: LanternTheme[] = [
  {
    name: 'amber-gold',
    top: '#FFF9E2',
    mid: '#FAD28C',
    bottom: '#E38F4C',
    stroke: '#C8783A',
    rib: '#E8A55E',
    rim: '#A9612A',
    halo: 'rgba(255, 221, 150, 0.24)',
  },
  {
    name: 'blush-rose',
    top: '#FFF1F5',
    mid: '#F8B7C8',
    bottom: '#DF6D8B',
    stroke: '#C24D6C',
    rib: '#E88AA3',
    rim: '#9E3755',
    halo: 'rgba(248, 183, 200, 0.24)',
  },
  {
    name: 'peach-coral',
    top: '#FFF4EC',
    mid: '#FCC5A2',
    bottom: '#E6865E',
    stroke: '#C96943',
    rib: '#EE9E7A',
    rim: '#A34D2B',
    halo: 'rgba(252, 197, 162, 0.24)',
  },
  {
    name: 'soft-lavender',
    top: '#F9F3FF',
    mid: '#DBC3F5',
    bottom: '#A882D6',
    stroke: '#8963B8',
    rib: '#BC9CE3',
    rim: '#6D4A99',
    halo: 'rgba(219, 195, 245, 0.22)',
  },
  {
    name: 'sage-celadon',
    top: '#F2FBF4',
    mid: '#C5E3CB',
    bottom: '#84B591',
    stroke: '#649470',
    rib: '#9BC8A6',
    rim: '#4C7857',
    halo: 'rgba(197, 227, 203, 0.22)',
  },
  {
    name: 'ruby-crimson',
    top: '#FFEDF1',
    mid: '#F097AC',
    bottom: '#C74264',
    stroke: '#A32A4A',
    rib: '#D96483',
    rim: '#821B37',
    halo: 'rgba(240, 151, 172, 0.24)',
  },
];

interface AvoidRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface LanternBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  svx: number; // smoothed velocity to eliminate any high-frequency jitter
  svy: number;
  tilt: number;
  wanderAngle: number;
  turnDir: number;
  speed: number;
  phase: number;
  opacity: number;
  bloom: number;
  age: number;
  delaySec: number;
  pulseKey: number;
  width: number;
  lastRenderedWidth: number;
  height: number;
}

const MAX_LANTERN_WORDS = 18;

function getLanternDisplay(text: string): { preview: string; isLong: boolean } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= MAX_LANTERN_WORDS) {
    return { preview: text, isLong: false };
  }
  return {
    preview: words.slice(0, MAX_LANTERN_WORDS).join(' '),
    isLong: true,
  };
}

function getTagWidth(containerWidth: number): number {
  if (containerWidth >= 1800) return 216;
  if (containerWidth >= 1360) return 184;
  if (containerWidth >= 1040) return 168;
  if (containerWidth >= 700) return 146;
  return Math.max(96, Math.min(118, Math.floor(containerWidth / 2 - 86)));
}

function smoothstep01(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function overlapsRect(
  x: number,
  y: number,
  w: number,
  h: number,
  r: AvoidRect,
  pad: number
): boolean {
  return (
    x + w > r.left - pad &&
    x < r.right + pad &&
    y + h > r.top - pad &&
    y < r.bottom + pad
  );
}

function findOpenSpawn(
  indexHint: number,
  tagW: number,
  tagH: number,
  cw: number,
  ch: number,
  avoidRects: AvoidRect[],
  existingBodies: LanternBody[],
  preferViewportCenter: boolean
): { x: number; y: number } {
  const minX = 14;
  const maxX = Math.max(minX, cw - tagW - 14);
  const minY = 24;
  const maxY = Math.max(minY + 40, ch - tagH - 28);

  const sideLeft = indexHint % 2 === 0;
  const scrollTargetY =
    typeof window !== 'undefined'
      ? Math.min(maxY, Math.max(minY, window.scrollY + window.innerHeight * 0.45 - tagH / 2))
      : ch * 0.45;

  const candidates: Array<{ x: number; y: number }> = [];
  const baseY = preferViewportCenter
    ? scrollTargetY
    : minY + ((indexHint * 173) % Math.max(120, maxY - minY));

  for (let attempt = 0; attempt < 32; attempt++) {
    const useLeft = attempt % 2 === 0 ? sideLeft : !sideLeft;
    const laneSpread = Math.max(24, (cw - tagW) * 0.34);
    const randFactor = ((indexHint * 37 + attempt * 53) % 100) / 100;
    const x = useLeft
      ? minX + randFactor * laneSpread
      : maxX - randFactor * laneSpread;

    const yOffset = ((attempt % 7) - 3) * 82;
    const y = Math.min(maxY, Math.max(minY, baseY + yOffset));
    candidates.push({ x: Math.min(maxX, Math.max(minX, x)), y });
  }

  for (const cand of candidates) {
    const hitsAvoid = avoidRects.some((r) => overlapsRect(cand.x, cand.y, tagW, tagH, r, 18));
    if (hitsAvoid) continue;
    const tooClose = existingBodies.some(
      (b) => Math.abs(b.x - cand.x) < tagW * 0.85 && Math.abs(b.y - cand.y) < tagH * 0.85
    );
    if (!tooClose) return cand;
  }

  return {
    x: sideLeft ? minX + 10 : Math.max(minX, maxX - 10),
    y: Math.min(maxY, Math.max(minY, 96 + (indexHint % 4) * 74)),
  };
}

export const BlessingLanterns: React.FC<BlessingLanternsProps> = React.memo(({
  items,
  visible = true,
  lightsOff = false,
  onTouchLantern,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const elMapRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const bodiesRef = useRef<Map<number, LanternBody>>(new Map());
  const itemsRef = useRef<FloatingBlessing[]>(items);
  itemsRef.current = items;
  const [expandedItem, setExpandedItem] = useState<FloatingBlessing | null>(null);

  useEffect(() => {
    if (!visible) {
      setExpandedItem(null);
    }
  }, [visible]);

  useEffect(() => {
    if (!expandedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedItem]);

  const onTouchLanternRef = useRef(onTouchLantern);
  onTouchLanternRef.current = onTouchLantern;

  const pointerRef = useRef({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lastClientX: 0,
    lastClientY: 0,
    lastMoveTime: 0,
  });

  const setItemRef = (id: number) => (el: HTMLDivElement | null) => {
    if (el) {
      elMapRef.current.set(id, el);
    } else {
      elMapRef.current.delete(id);
    }
  };

  useEffect(() => {
    if (items.length === 0) {
      bodiesRef.current.clear();
      return;
    }
    if (!visible) {
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const measureAvoidRects = (): { cw: number; ch: number; rects: AvoidRect[] } => {
      const cRect = container.getBoundingClientRect();
      const avoidEls = document.querySelectorAll<HTMLElement>('[data-lantern-avoid="true"]');
      const rects: AvoidRect[] = [];
      avoidEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 10 && r.height > 10) {
          rects.push({
            left: r.left - cRect.left,
            top: r.top - cRect.top,
            right: r.right - cRect.left,
            bottom: r.bottom - cRect.top,
          });
        }
      });
      return {
        cw: Math.max(320, cRect.width),
        ch: Math.max(600, cRect.height),
        rects,
      };
    };

    let { cw, ch, rects: avoidRects } = measureAvoidRects();
    let tagW = getTagWidth(cw);
    const tagH = 114;

    const activeIds = new Set(items.map((it) => it.id));
    for (const key of bodiesRef.current.keys()) {
      if (!activeIds.has(key)) {
        bodiesRef.current.delete(key);
      }
    }

    items.forEach((item, idx) => {
      const existing = bodiesRef.current.get(item.id);
      if (existing) {
        if (existing.pulseKey !== item.pulseKey) {
          existing.pulseKey = item.pulseKey;
          existing.bloom = 1;
          existing.vy -= 18;
        }
        existing.width = tagW;
        return;
      }

      const spawn = findOpenSpawn(
        item.id + idx,
        tagW,
        tagH,
        cw,
        ch,
        avoidRects,
        Array.from(bodiesRef.current.values()),
        (item.enterDelayMs ?? 0) === 0
      );
      const initialAngle = ((item.id * 137.5) % 360) * (Math.PI / 180);
      const speed = 18 + (item.id % 5) * 2.8;
      const vx = Math.cos(initialAngle) * speed;
      const vy = Math.sin(initialAngle) * speed * 0.7 - 5;

      bodiesRef.current.set(item.id, {
        x: spawn.x,
        y: spawn.y,
        vx,
        vy,
        svx: vx,
        svy: vy,
        tilt: 0,
        wanderAngle: initialAngle,
        turnDir: item.id % 2 === 0 ? 1 : -1,
        speed,
        phase: (item.id * 1.73) % (Math.PI * 2),
        opacity: reducedMotion ? 1 : 0,
        bloom: 0,
        age: 0,
        delaySec: (item.enterDelayMs ?? 0) / 1000,
        pulseKey: item.pulseKey,
        width: tagW,
        lastRenderedWidth: tagW,
        height: tagH,
      });
    });

    bodiesRef.current.forEach((b, id) => {
      const el = elMapRef.current.get(id);
      if (el) {
        el.style.width = `${b.width}px`;
        b.lastRenderedWidth = b.width;
        el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0)`;
        el.style.opacity = b.opacity.toFixed(3);
      }
    });

    if (reducedMotion) return;

    // Pointer hover & touch/click responsiveness
    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const cRect = container.getBoundingClientRect();
      const now = performance.now();
      const dtMove = Math.max(0.008, (now - pointerRef.current.lastMoveTime) / 1000);
      const dx = clientX - pointerRef.current.lastClientX;
      const dy = clientY - pointerRef.current.lastClientY;

      pointerRef.current.x = clientX - cRect.left;
      pointerRef.current.y = clientY - cRect.top;
      pointerRef.current.vx = pointerRef.current.lastMoveTime ? Math.max(-450, Math.min(450, dx / dtMove)) : 0;
      pointerRef.current.vy = pointerRef.current.lastMoveTime ? Math.max(-450, Math.min(450, dy / dtMove)) : 0;
      pointerRef.current.lastClientX = clientX;
      pointerRef.current.lastClientY = clientY;
      pointerRef.current.lastMoveTime = now;
      pointerRef.current.active = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      const targetEl = e.target as HTMLElement | null;
      const clickedInteractiveControl = Boolean(targetEl?.closest('button, input, a, form'));

      let hitDirectLantern = false;
      bodiesRef.current.forEach((b) => {
        const cx = b.x + b.width * 0.5;
        const cy = b.y + b.height * 0.45;
        const dx = cx - px;
        const dy = cy - py;
        const dist = Math.hypot(dx, dy);

        if (dist < 210) {
          const strength = smoothstep01(1 - dist / 210);
          const nx = dist > 1 ? dx / dist : 0;
          const ny = dist > 1 ? dy / dist : -1;
          b.vx += nx * strength * 95;
          b.vy += ny * strength * 95 - strength * 32;
          b.bloom = Math.max(b.bloom, strength);
          if (dist < 85) {
            hitDirectLantern = true;
          }
        }
      });

      if (hitDirectLantern && !clickedInteractiveControl) {
        onTouchLanternRef.current?.();
      }
    };

    const onResize = () => {
      const measured = measureAvoidRects();
      cw = measured.cw;
      ch = measured.ch;
      avoidRects = measured.rects;
      tagW = getTagWidth(cw);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('blur', onPointerLeave);
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('resize', onResize);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    let lastTime = performance.now();
    let frameCount = 0;

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      frameCount++;

      // Refresh document measurements occasionally to reflect card height updates smoothly
      if (frameCount % 45 === 0) {
        onResize();
      }

      const bodies = Array.from(bodiesRef.current.entries());
      const minX = 12;
      const maxX = Math.max(minX + 12, cw - tagW - 12);
      const minY = 20;
      const maxY = Math.max(minY + 40, ch - tagH - 24);
      const t = now * 0.001;

      const ptr = pointerRef.current;
      const pointerFresh = ptr.active && now - ptr.lastMoveTime < 2200;

      for (let i = 0; i < bodies.length; i++) {
        const [id, b] = bodies[i];
        b.width = tagW;
        b.age += dt;

        if (b.age < b.delaySec) {
          const el = elMapRef.current.get(id);
          if (el) el.style.opacity = '0';
          continue;
        }

        if (b.opacity < 1) {
          b.opacity = Math.min(1, b.opacity + dt * 1.15);
        }
        if (b.bloom > 0.002) {
          b.bloom *= Math.exp(-3.2 * dt);
        } else {
          b.bloom = 0;
        }

        // Smooth organic wind wandering across the entire sky
        const angleWave =
          Math.sin(t * 0.42 + b.phase) * 0.45 +
          Math.cos(t * 0.19 + b.phase * 1.6) * 0.28;
        b.wanderAngle += (b.turnDir * 0.16 + angleWave) * dt;

        let ax = Math.cos(b.wanderAngle) * b.speed * 1.5;
        let ay = Math.sin(b.wanderAngle) * b.speed * 1.35;

        // Soft vertical circulation so lanterns travel all over the window
        if (b.y > ch * 0.78) ay -= 8;
        if (b.y < ch * 0.12) ay += 7;

        // Smooth C1 boundary cushioning
        const wallPad = 56;
        if (b.x < minX + wallPad) {
          const u = smoothstep01((minX + wallPad - b.x) / wallPad);
          ax += u * 52;
        }
        if (b.x > maxX - wallPad) {
          const u = smoothstep01((b.x - (maxX - wallPad)) / wallPad);
          ax -= u * 52;
        }
        if (b.y < minY + wallPad) {
          const u = smoothstep01((minY + wallPad - b.y) / wallPad);
          ay += u * 52;
        }
        if (b.y > maxY - wallPad) {
          const u = smoothstep01((b.y - (maxY - wallPad)) / wallPad);
          ay -= u * 52;
        }

        // Smooth C1 halo repulsion around text blocks ONLY (Header, Crest, Wedding Card)
        // Hugging Couple is NOT in avoidRects, so lanterns glide gracefully right behind them!
        const halo = 48;
        const cx = b.x + b.width * 0.5;
        const cy = b.y + b.height * 0.5;
        const halfW = b.width * 0.5;
        const halfH = b.height * 0.5;

        for (const r of avoidRects) {
          const exLeft = r.left - halfW - halo;
          const exRight = r.right + halfW + halo;
          const exTop = r.top - halfH - halo;
          const exBottom = r.bottom + halfH + halo;

          if (cx > exLeft && cx < exRight && cy > exTop && cy < exBottom) {
            const dLeft = cx - exLeft;
            const dRight = exRight - cx;
            const dTop = cy - exTop;
            const dBottom = exBottom - cy;

            const leftFits = r.left - 12 - minX >= b.width * 0.85;
            const rightFits = maxX + b.width - (r.right + 12) >= b.width * 0.85;

            const candidates: Array<{ pen: number; fx: number; fy: number }> = [
              { pen: dTop, fx: 0, fy: -1 },
              { pen: dBottom, fx: 0, fy: 1 },
            ];
            if (leftFits) candidates.push({ pen: dLeft, fx: -1, fy: 0 });
            if (rightFits) candidates.push({ pen: dRight, fx: 1, fy: 0 });

            candidates.sort((a, c) => a.pen - c.pen);
            const best = candidates[0];
            const u = smoothstep01(best.pen / halo);
            const force = u * 64;
            ax += best.fx * force;
            ay += best.fy * force;
          }
        }

        // Smooth continuous pairwise lantern separation (zero step discontinuities)
        const sepRadius = Math.max(b.width, 136);
        for (let j = i + 1; j < bodies.length; j++) {
          const [, other] = bodies[j];
          const ocx = other.x + other.width * 0.5;
          const ocy = other.y + other.height * 0.5;
          const dx = cx - ocx;
          const dy = cy - ocy;
          const dist = Math.hypot(dx, dy);

          if (dist < sepRadius) {
            const u = smoothstep01(1 - dist / sepRadius);
            const nx = dist > 0.5 ? dx / dist : Math.cos(b.phase);
            const ny = dist > 0.5 ? dy / dist : Math.sin(b.phase);
            const force = u * 34;
            ax += nx * force;
            ay += ny * force;
            other.vx -= nx * force * dt * 0.5;
            other.vy -= ny * force * dt * 0.5;
          }
        }

        // Smooth mouse / touch hover breeze push-away
        if (pointerFresh) {
          const pdx = cx - ptr.x;
          const pdy = cy - ptr.y;
          const pDist = Math.hypot(pdx, pdy);
          const hoverRadius = 155;

          if (pDist < hoverRadius) {
            const u = smoothstep01(1 - pDist / hoverRadius);
            const nx = pDist > 1 ? pdx / pDist : 0.7;
            const ny = pDist > 1 ? pdy / pDist : -0.7;
            const push = u * 165;
            ax += nx * push + ptr.vx * u * 0.14;
            ay += ny * push + ptr.vy * u * 0.14;
          }
        }

        // Air damping + velocity clamp
        b.vx = (b.vx + ax * dt) * Math.exp(-1.55 * dt);
        b.vy = (b.vy + ay * dt) * Math.exp(-1.55 * dt);

        const speedNow = Math.hypot(b.vx, b.vy);
        const maxSpeed = 140;
        if (speedNow > maxSpeed) {
          b.vx = (b.vx / speedNow) * maxSpeed;
          b.vy = (b.vy / speedNow) * maxSpeed;
        }

        // Low-pass filter velocity so movement is silky smooth with zero jitter
        const velLerp = 1 - Math.exp(-7.5 * dt);
        b.svx += (b.vx - b.svx) * velLerp;
        b.svy += (b.vy - b.svy) * velLerp;

        b.x += b.svx * dt;
        b.y += b.svy * dt;

        // Soft boundary reflection if pushed cleanly to the edge
        if (b.x < minX) {
          b.x = minX;
          if (b.vx < 0) b.vx *= -0.35;
          if (b.svx < 0) b.svx *= -0.35;
        } else if (b.x > maxX) {
          b.x = maxX;
          if (b.vx > 0) b.vx *= -0.35;
          if (b.svx > 0) b.svx *= -0.35;
        }

        if (b.y < minY) {
          b.y = minY;
          if (b.vy < 0) b.vy *= -0.35;
          if (b.svy < 0) b.svy *= -0.35;
        } else if (b.y > maxY) {
          b.y = maxY;
          if (b.vy > 0) b.vy *= -0.35;
          if (b.svy > 0) b.svy *= -0.35;
        }

        // Smoothly damped tilt leaning gently with horizontal motion
        const targetTilt = Math.max(
          -5.5,
          Math.min(5.5, b.svx * 0.12 + Math.sin(t * 1.15 + b.phase) * 1.2)
        );
        b.tilt += (targetTilt - b.tilt) * (1 - Math.exp(-5.0 * dt));

        const scale = 1 + b.bloom * 0.12;
        const el = elMapRef.current.get(id);
        if (el) {
          if (b.lastRenderedWidth !== b.width) {
            el.style.width = `${b.width}px`;
            b.lastRenderedWidth = b.width;
          }
          el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0) scale(${scale.toFixed(3)}) rotate(${b.tilt.toFixed(2)}deg)`;
          el.style.opacity = b.opacity.toFixed(3);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onPointerLeave);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [items, visible]);

  if (items.length === 0) return null;

  const modalTheme = expandedItem
    ? LANTERN_THEMES[expandedItem.colorIndex % LANTERN_THEMES.length]
    : null;

  return (
    <>
      <div
        ref={containerRef}
        className={`pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-300 ${
          visible ? 'opacity-100 visible' : 'opacity-0 invisible'
        }`}
        aria-hidden={!visible}
      >
        {items.map((item) => {
          const theme = LANTERN_THEMES[item.colorIndex % LANTERN_THEMES.length];
          const { preview, isLong } = getLanternDisplay(item.text);

          return (
            <div
              key={item.id}
              ref={setItemRef(item.id)}
              style={{ left: 0, top: 0, opacity: 0 }}
              className="absolute flex flex-col items-center gap-1.5 will-change-[opacity,transform]"
            >
              {/* Translucent Liquid-Glass Sky Lantern */}
              <div className="relative flex items-center justify-center">
                <span
                  style={{
                    background: `radial-gradient(circle, ${theme.halo} 0%, transparent 72%)`,
                  }}
                  className="absolute inset-0 -m-2.5 rounded-full opacity-75"
                />
                <svg
                  viewBox="0 0 40 48"
                  className="relative h-9 w-8 sm:h-10 sm:w-9 2xl:h-12 2xl:w-11"
                  fill="none"
                >
                  <defs>
                    <linearGradient
                      id={`lanternPaper-${item.id}`}
                      x1="20"
                      y1="3"
                      x2="20"
                      y2="38"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor={theme.top} stopOpacity="0.76" />
                      <stop offset="55%" stopColor={theme.mid} stopOpacity="0.58" />
                      <stop offset="100%" stopColor={theme.bottom} stopOpacity="0.72" />
                    </linearGradient>
                    <radialGradient
                      id={`lanternFlame-${item.id}`}
                      cx="50%"
                      cy="50%"
                      r="50%"
                    >
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                      <stop offset="55%" stopColor="#FFF5C8" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#FFF5C8" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* Translucent Lantern Glass Body */}
                  <path
                    d="M7 13C7 6.8 12.6 3 20 3C27.4 3 33 6.8 33 13L29.2 34.5C28.7 37.1 24.8 39 20 39C15.2 39 11.3 37.1 10.8 34.5L7 13Z"
                    fill={`url(#lanternPaper-${item.id})`}
                    stroke="rgba(255,255,255,0.68)"
                    strokeWidth="1.25"
                  />
                  <path
                    d="M7 13C7 6.8 12.6 3 20 3C27.4 3 33 6.8 33 13L29.2 34.5C28.7 37.1 24.8 39 20 39C15.2 39 11.3 37.1 10.8 34.5L7 13Z"
                    stroke={theme.stroke}
                    strokeOpacity="0.52"
                    strokeWidth="0.9"
                  />

                  {/* Curved Liquid-Glass Specular Highlight */}
                  <path
                    d="M11 10.5C9.7 13.5 10.4 22.5 12 31"
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />

                  {/* Delicate Inner Rib Lines */}
                  <path
                    d="M14.5 4.2C13 14 13.4 26 15.2 38"
                    stroke={theme.rib}
                    strokeOpacity="0.42"
                    strokeWidth="0.85"
                  />
                  <path
                    d="M25.5 4.2C27 14 26.6 26 24.8 38"
                    stroke={theme.rib}
                    strokeOpacity="0.42"
                    strokeWidth="0.85"
                  />

                  {/* Soft Inner Candle Radiance */}
                  <circle cx="20" cy="24" r="8" fill={`url(#lanternFlame-${item.id})`} />
                  <ellipse cx="20" cy="26.5" rx="2.3" ry="3.4" fill="#FFFDF8" opacity="0.72" />

                  {/* Bottom Wooden Rim & Tiny Gold Tassel */}
                  <ellipse cx="20" cy="37.2" rx="7.2" ry="2.1" fill={theme.rim} fillOpacity="0.88" />
                  <line
                    x1="20"
                    y1="39.2"
                    x2="20"
                    y2="44.5"
                    stroke={theme.stroke}
                    strokeOpacity="0.75"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  <circle cx="20" cy="45.2" r="1.4" fill="#E3B36C" fillOpacity="0.88" />
                </svg>
              </div>

              {/* Translucent Liquid-Glass Wish Message Tag */}
              <div
                className={`w-full rounded-2xl px-2.5 py-1.5 text-center backdrop-blur-[2px] transition-colors duration-700 ${
                  lightsOff
                    ? 'border border-white/25 bg-[#1B1019]/48 bg-gradient-to-b from-white/16 via-white/8 to-transparent shadow-[inset_0_1px_1px_rgba(255,255,255,0.34),inset_0_-1px_1px_rgba(255,255,255,0.06),0_10px_26px_-8px_rgba(0,0,0,0.55)]'
                    : 'border border-white/75 bg-white/52 bg-gradient-to-b from-white/62 via-white/40 to-[#FFF6EE]/34 shadow-[inset_0_1px_1px_rgba(255,255,255,0.88),inset_0_-1px_1px_rgba(216,180,138,0.18),0_8px_22px_-8px_rgba(92,48,58,0.15)]'
                }`}
              >
                <p
                  className={`break-words font-serif text-xs sm:text-sm 2xl:text-base font-semibold leading-snug transition-colors duration-700 ${
                    lightsOff ? 'text-[#FFF5EC]' : 'text-[#6B1630]'
                  }`}
                >
                  {preview}
                  {isLong && (
                    <button
                      type="button"
                      tabIndex={visible ? 0 : -1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onTouchLanternRef.current?.();
                        setExpandedItem(item);
                      }}
                      className={`pointer-events-auto ml-1 inline cursor-pointer font-sans text-[11px] font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[#8B1E3F] ${
                        lightsOff
                          ? 'text-[#F8B4C4] decoration-[#F8B4C4]/70 hover:text-white'
                          : 'text-[#9C2144] decoration-[#C99870]/80 hover:text-[#6B1630]'
                      }`}
                    >
                      - See more
                    </button>
                  )}
                </p>
                {item.sender && (
                  <p
                    className={`mt-0.5 truncate font-sans text-[10px] font-medium transition-colors duration-700 ${
                      lightsOff ? 'text-[#E4C7BA]' : 'text-[#7A545C]'
                    }`}
                  >
                    — {item.sender}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Blessing Reader Modal when "- See more" is clicked */}
      {expandedItem && modalTheme && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full wedding blessing"
          onClick={() => setExpandedItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3C262B]/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border border-[#D8B48A]/75 bg-gradient-to-b from-[#FFFDF9] via-[#FDF7F0] to-[#FBF1E8] p-6 sm:p-8 text-center shadow-[0_24px_60px_-16px_rgba(60,38,43,0.45)]"
          >
            <button
              type="button"
              onClick={() => setExpandedItem(null)}
              aria-label="Close blessing"
              className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/50 bg-white/85 text-[#7A1C38] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="mx-auto mb-3 flex items-center justify-center">
              <span
                style={{ backgroundColor: modalTheme.halo }}
                className="inline-flex h-12 w-12 items-center justify-center rounded-full"
              >
                <svg viewBox="0 0 40 48" className="h-9 w-8" fill="none" aria-hidden="true">
                  <path
                    d="M7 13C7 6.8 12.6 3 20 3C27.4 3 33 6.8 33 13L29.2 34.5C28.7 37.1 24.8 39 20 39C15.2 39 11.3 37.1 10.8 34.5L7 13Z"
                    fill={modalTheme.mid}
                    stroke={modalTheme.stroke}
                    strokeWidth="1.4"
                  />
                  <ellipse cx="20" cy="25" rx="3" ry="4" fill="#FFFDF8" opacity="0.95" />
                  <ellipse cx="20" cy="37.2" rx="7.2" ry="2.1" fill={modalTheme.rim} />
                </svg>
              </span>
            </div>

            <p className="font-serif text-xl sm:text-2xl font-semibold leading-relaxed text-[#7A1C38] break-words">
              &ldquo;{expandedItem.text}&rdquo;
            </p>
            {expandedItem.sender && (
              <p className="mt-3 font-sans text-sm font-medium text-[#8C646B]">
                — {expandedItem.sender}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
});

