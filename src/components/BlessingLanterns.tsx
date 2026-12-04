import React, { useEffect, useRef, useState } from 'react';
import { Heart, Sparkles, X } from 'lucide-react';
import { LANTERN_THEMES } from '../utils/lanternThemes';

export interface FloatingBlessing {
  id: number;
  docId: string;
  pulseKey: number;
  text: string;
  sender?: string;
  colorIndex: number;
  heartCount: number;
  lastHeartAtMs: number;
  enterDelayMs?: number;
}

interface BlessingLanternsProps {
  items: FloatingBlessing[];
  visible?: boolean;
  lightsOff?: boolean;
  onTouchLantern?: () => void;
  onReactLantern?: (docId: string) => Promise<void>;
}

interface AvoidRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface LanternBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  svx: number;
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
  if (containerWidth >= 2200) return 244;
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

  const baseY = preferViewportCenter
    ? scrollTargetY
    : minY + ((indexHint * 173) % Math.max(120, maxY - minY));

  for (let attempt = 0; attempt < 32; attempt++) {
    const useLeft = attempt % 2 === 0 ? sideLeft : !sideLeft;
    const laneSpread = Math.max(24, (cw - tagW) * 0.34);
    const randFactor = ((indexHint * 37 + attempt * 53) % 100) / 100;
    const x = Math.min(
      maxX,
      Math.max(minX, useLeft ? minX + randFactor * laneSpread : maxX - randFactor * laneSpread)
    );
    const yOffset = ((attempt % 7) - 3) * 82;
    const y = Math.min(maxY, Math.max(minY, baseY + yOffset));

    if (avoidRects.some((r) => overlapsRect(x, y, tagW, tagH, r, 18))) continue;
    if (
      existingBodies.some(
        (b) => Math.abs(b.x - x) < tagW * 0.85 && Math.abs(b.y - y) < tagH * 0.85
      )
    ) {
      continue;
    }
    return { x, y };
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
  onReactLantern,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const elMapRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const bodiesRef = useRef<Map<number, LanternBody>>(new Map());
  const itemsRef = useRef<FloatingBlessing[]>(items);
  itemsRef.current = items;
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [reacting, setReacting] = useState(false);
  const [reactNotice, setReactNotice] = useState<string | null>(null);

  const expandedItem = expandedDocId
    ? items.find((it) => it.docId === expandedDocId) ?? null
    : null;

  useEffect(() => {
    if (!visible) {
      setExpandedDocId(null);
    }
  }, [visible]);

  useEffect(() => {
    setReacting(false);
    setReactNotice(null);
  }, [expandedDocId]);

  useEffect(() => {
    if (!expandedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedDocId(null);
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

    let cRectCache = container.getBoundingClientRect();

    const measureAvoidRects = (): { cw: number; ch: number; rects: AvoidRect[] } => {
      cRectCache = container.getBoundingClientRect();
      const avoidEls = document.querySelectorAll<HTMLElement>('[data-lantern-avoid="true"]');
      const rects: AvoidRect[] = [];
      avoidEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 10 && r.height > 10) {
          rects.push({
            left: r.left - cRectCache.left,
            top: r.top - cRectCache.top,
            right: r.right - cRectCache.left,
            bottom: r.bottom - cRectCache.top,
          });
        }
      });
      return {
        cw: Math.max(320, cRectCache.width),
        ch: Math.max(600, cRectCache.height),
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
        id: item.id,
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

    // Pre-allocated flat body list for zero-GC 60fps iteration
    const bodyList = Array.from(bodiesRef.current.values());

    for (let i = 0; i < bodyList.length; i++) {
      const b = bodyList[i];
      const el = elMapRef.current.get(b.id);
      if (el) {
        el.style.width = `${b.width}px`;
        b.lastRenderedWidth = b.width;
        el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0)`;
        el.style.opacity = b.opacity.toFixed(3);
      }
    }

    if (reducedMotion) return;

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const now = performance.now();
      const dtMove = Math.max(0.008, (now - pointerRef.current.lastMoveTime) / 1000);
      const dx = clientX - pointerRef.current.lastClientX;
      const dy = clientY - pointerRef.current.lastClientY;

      pointerRef.current.x = clientX - cRectCache.left;
      pointerRef.current.y = clientY - cRectCache.top;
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
      cRectCache = container.getBoundingClientRect();
      updatePointerFromClient(e.clientX, e.clientY);
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      const targetEl = e.target as HTMLElement | null;
      const clickedInteractiveControl = Boolean(targetEl?.closest('button, input, a, form'));

      let hitDirectLantern = false;
      for (let i = 0; i < bodyList.length; i++) {
        const b = bodyList[i];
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
      }

      if (hitDirectLantern && !clickedInteractiveControl) {
        onTouchLanternRef.current?.();
      }
    };

    let measurePending = false;
    const scheduleMeasure = () => {
      if (measurePending) return;
      measurePending = true;
      requestAnimationFrame(() => {
        measurePending = false;
        if (!containerRef.current) return;
        const measured = measureAvoidRects();
        cw = measured.cw;
        ch = measured.ch;
        avoidRects = measured.rects;
        tagW = getTagWidth(cw);
      });
    };

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null;
    ro?.observe(container);
    document.querySelectorAll<HTMLElement>('[data-lantern-avoid="true"]').forEach((el) => {
      ro?.observe(el);
    });

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('blur', onPointerLeave);
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('resize', scheduleMeasure, { passive: true });

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
        scheduleMeasure();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const minX = 12;
      const maxX = Math.max(minX + 12, cw - tagW - 12);
      const minY = 20;
      const maxY = Math.max(minY + 40, ch - tagH - 24);
      const t = now * 0.001;

      const ptr = pointerRef.current;
      const pointerFresh = ptr.active && now - ptr.lastMoveTime < 2200;

      for (let i = 0; i < bodyList.length; i++) {
        const b = bodyList[i];
        b.width = tagW;
        b.age += dt;

        if (b.age < b.delaySec) {
          const el = elMapRef.current.get(b.id);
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

        const angleWave =
          Math.sin(t * 0.42 + b.phase) * 0.45 +
          Math.cos(t * 0.19 + b.phase * 1.6) * 0.28;
        b.wanderAngle += (b.turnDir * 0.16 + angleWave) * dt;

        let ax = Math.cos(b.wanderAngle) * b.speed * 1.5;
        let ay = Math.sin(b.wanderAngle) * b.speed * 1.35;

        if (b.y > ch * 0.78) ay -= 8;
        if (b.y < ch * 0.12) ay += 7;

        const wallPad = 56;
        if (b.x < minX + wallPad) {
          ax += smoothstep01((minX + wallPad - b.x) / wallPad) * 52;
        }
        if (b.x > maxX - wallPad) {
          ax -= smoothstep01((b.x - (maxX - wallPad)) / wallPad) * 52;
        }
        if (b.y < minY + wallPad) {
          ay += smoothstep01((minY + wallPad - b.y) / wallPad) * 52;
        }
        if (b.y > maxY - wallPad) {
          ay -= smoothstep01((b.y - (maxY - wallPad)) / wallPad) * 52;
        }

        const halo = 48;
        const cx = b.x + b.width * 0.5;
        const cy = b.y + b.height * 0.5;
        const halfW = b.width * 0.5;
        const halfH = b.height * 0.5;

        for (let rIdx = 0; rIdx < avoidRects.length; rIdx++) {
          const r = avoidRects[rIdx];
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

            let bestPen = dTop;
            let bestFx = 0;
            let bestFy = -1;
            if (dBottom < bestPen) {
              bestPen = dBottom;
              bestFx = 0;
              bestFy = 1;
            }
            if (leftFits && dLeft < bestPen) {
              bestPen = dLeft;
              bestFx = -1;
              bestFy = 0;
            }
            if (rightFits && dRight < bestPen) {
              bestPen = dRight;
              bestFx = 1;
              bestFy = 0;
            }

            const force = smoothstep01(bestPen / halo) * 64;
            ax += bestFx * force;
            ay += bestFy * force;
          }
        }

        const sepRadius = Math.max(b.width, 136);
        for (let j = i + 1; j < bodyList.length; j++) {
          const other = bodyList[j];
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

        const damp = Math.exp(-1.55 * dt);
        b.vx = (b.vx + ax * dt) * damp;
        b.vy = (b.vy + ay * dt) * damp;

        const speedNow = Math.hypot(b.vx, b.vy);
        const maxSpeed = 140;
        if (speedNow > maxSpeed) {
          const ratio = maxSpeed / speedNow;
          b.vx *= ratio;
          b.vy *= ratio;
        }

        const velLerp = 1 - Math.exp(-7.5 * dt);
        b.svx += (b.vx - b.svx) * velLerp;
        b.svy += (b.vy - b.svy) * velLerp;

        b.x += b.svx * dt;
        b.y += b.svy * dt;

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

        const targetTilt = Math.max(
          -5.5,
          Math.min(5.5, b.svx * 0.12 + Math.sin(t * 1.15 + b.phase) * 1.2)
        );
        b.tilt += (targetTilt - b.tilt) * (1 - Math.exp(-5.0 * dt));

        const scale = 1 + b.bloom * 0.12;
        const el = elMapRef.current.get(b.id);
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
      ro?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onPointerLeave);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('resize', scheduleMeasure);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [items, visible]);

  if (items.length === 0) return null;

  const modalTheme = expandedItem
    ? LANTERN_THEMES[expandedItem.colorIndex % LANTERN_THEMES.length]
    : null;

  const handleReactClick = async () => {
    if (!expandedItem || !onReactLantern || reacting) return;
    setReacting(true);
    setReactNotice(null);
    try {
      await onReactLantern(expandedItem.docId);
      setReactNotice('Golden shimmer sent across everyone’s sky!');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setReactNotice('Sign-in was cancelled. Sign in with Google to send a heart shimmer.');
      } else if (code === 'auth/popup-blocked') {
        setReactNotice('Popup blocked by your browser. Please allow popups or sign in below first.');
      } else if (code === 'auth/email-unverified') {
        setReactNotice('Please verify your Google account email to send a heart shimmer.');
      } else if (code === 'auth/in-app-browser') {
        setReactNotice('Open this invitation in Safari or Chrome to sign in and send hearts.');
      } else {
        setReactNotice('Could not send shimmer right now. Please try again.');
      }
    } finally {
      setReacting(false);
    }
  };

  return (
    <>
      <div
        ref={containerRef}
        style={{ contain: 'layout style paint' }}
        className={`pointer-events-none absolute inset-0 z-10 overflow-hidden select-none transition-opacity duration-300 ${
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
              style={{ left: 0, top: 0, opacity: 0, contain: 'layout style' }}
              className="absolute will-change-[opacity,transform]"
            >
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                aria-label={`Open blessing lantern${item.sender ? ` from ${item.sender}` : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onTouchLanternRef.current?.();
                  setExpandedDocId(item.docId);
                }}
                className="pointer-events-auto group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
              >
                <div className="relative flex items-center justify-center">
                  <span
                    style={{
                      background: `radial-gradient(circle, ${theme.halo} 0%, transparent 72%)`,
                    }}
                    className="absolute inset-0 -m-2.5 rounded-full opacity-75 transition-opacity duration-300 group-hover:opacity-100"
                  />

                  {/* Cross-screen real-time golden shimmer & rising hearts on heart reaction */}
                  {item.pulseKey > 1 && (
                    <span
                      key={`shimmer-${item.id}-${item.pulseKey}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <span
                        style={{
                          background:
                            'radial-gradient(circle, rgba(255,232,165,0.92) 0%, rgba(255,196,120,0.45) 55%, transparent 78%)',
                          boxShadow: '0 0 18px 4px rgba(255,214,132,0.75)',
                        }}
                        className="animate-lantern-shimmer-ring absolute -inset-3 rounded-full"
                      />
                      <span
                        style={{ '--hx': '-14px', '--hy': '-34px' } as React.CSSProperties}
                        className="animate-lantern-heart-burst absolute -top-1 text-xs text-[#F26B8A] drop-shadow-[0_0_6px_rgba(255,220,160,0.9)]"
                      >
                        ♥
                      </span>
                      <span
                        style={{
                          '--hx': '15px',
                          '--hy': '-40px',
                          animationDelay: '0.12s',
                        } as React.CSSProperties}
                        className="animate-lantern-heart-burst absolute -top-1 text-[11px] text-[#FFD98E] drop-shadow-[0_0_6px_rgba(255,220,160,0.9)]"
                      >
                        ♥
                      </span>
                      <span
                        style={{
                          '--hx': '2px',
                          '--hy': '-48px',
                          animationDelay: '0.24s',
                        } as React.CSSProperties}
                        className="animate-lantern-heart-burst absolute -top-2 text-sm text-[#FF9AB2] drop-shadow-[0_0_6px_rgba(255,220,160,0.9)]"
                      >
                        ♥
                      </span>
                    </span>
                  )}

                  <svg
                    viewBox="0 0 40 48"
                    className="relative h-9 w-8 sm:h-10 sm:w-9 2xl:h-12 2xl:w-11 transition-transform duration-200 group-hover:scale-105"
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
                      <radialGradient id={`lanternFlame-${item.id}`} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                        <stop offset="55%" stopColor="#FFF5C8" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#FFF5C8" stopOpacity="0" />
                      </radialGradient>
                    </defs>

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
                    <path
                      d="M11 10.5C9.7 13.5 10.4 22.5 12 31"
                      stroke="rgba(255,255,255,0.72)"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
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
                    <circle cx="20" cy="24" r="8" fill={`url(#lanternFlame-${item.id})`} />
                    <ellipse cx="20" cy="26.5" rx="2.3" ry="3.4" fill="#FFFDF8" opacity="0.72" />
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

                {/* Frosted gradient glass tag without expensive moving backdrop-filter */}
                <div
                  className={`w-full rounded-2xl px-2.5 py-1.5 text-center transition-colors duration-700 ${
                    lightsOff
                      ? 'border border-white/25 bg-[#1B1019]/78 bg-gradient-to-b from-white/14 via-white/6 to-transparent shadow-[inset_0_1px_1px_rgba(255,255,255,0.3),0_10px_24px_-8px_rgba(0,0,0,0.5)] group-hover:border-[#F3D5A6]/60'
                      : 'border border-white/80 bg-[#FFFDF9]/82 bg-gradient-to-b from-white/90 via-white/75 to-[#FFF6EE]/68 shadow-[inset_0_1px_1px_rgba(255,255,255,0.92),0_8px_20px_-8px_rgba(92,48,58,0.14)] group-hover:border-[#D8B48A]'
                  }`}
                >
                  <p
                    className={`break-words font-serif text-xs sm:text-sm 2xl:text-base font-semibold leading-snug transition-colors duration-700 ${
                      lightsOff ? 'text-[#FFF5EC]' : 'text-[#6B1630]'
                    }`}
                  >
                    {preview}
                    {isLong && (
                      <span
                        className={`ml-1 inline font-sans text-[11px] font-semibold underline underline-offset-2 ${
                          lightsOff
                            ? 'text-[#F8B4C4] decoration-[#F8B4C4]/70'
                            : 'text-[#9C2144] decoration-[#C99870]/80'
                        }`}
                      >
                        - See more
                      </span>
                    )}
                  </p>
                  {(item.sender || item.heartCount > 0) && (
                    <p
                      className={`mt-0.5 truncate font-sans text-[10px] font-medium transition-colors duration-700 tabular-nums ${
                        lightsOff ? 'text-[#E4C7BA]' : 'text-[#7A545C]'
                      }`}
                    >
                      {item.sender ? `— ${item.sender}` : ''}
                      {item.sender && item.heartCount > 0 ? ' · ' : ''}
                      {item.heartCount > 0 ? (
                        <span className={lightsOff ? 'text-[#FF9AB2]' : 'text-[#B92D49]'}>
                          ♥ {item.heartCount}
                        </span>
                      ) : null}
                    </p>
                  )}
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {expandedItem && modalTheme && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full wedding blessing lantern"
          onClick={() => setExpandedDocId(null)}
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(255, 210, 128, 0.22) 0%, rgba(35, 16, 28, 0.72) 68%)',
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E6BF85]/85 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5EA] to-[#FAECD8] p-6 sm:p-8 text-center shadow-[0_0_65px_-8px_rgba(255,214,132,0.58),0_26px_65px_-16px_rgba(40,18,28,0.65)]"
          >
            {/* Warm inner golden illumination */}
            <div
              aria-hidden="true"
              style={{
                background:
                  'radial-gradient(circle at 50% 18%, rgba(255,226,154,0.45) 0%, transparent 62%)',
              }}
              className="pointer-events-none absolute inset-0"
            />

            <button
              type="button"
              onClick={() => setExpandedDocId(null)}
              aria-label="Close blessing"
              className="relative z-10 ml-auto -mr-2 -mt-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white/90 text-[#7A1C38] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="relative mx-auto -mt-4 mb-3 flex items-center justify-center">
              <span
                style={{
                  background: `radial-gradient(circle, rgba(255,235,175,0.85) 0%, ${modalTheme.halo} 55%, transparent 78%)`,
                }}
                className="relative inline-flex h-20 w-20 items-center justify-center rounded-full"
              >
                {expandedItem.pulseKey > 1 && (
                  <span
                    key={`modal-shimmer-${expandedItem.pulseKey}`}
                    aria-hidden="true"
                    style={{
                      boxShadow: '0 0 24px 6px rgba(255,208,118,0.82)',
                    }}
                    className="animate-lantern-shimmer-ring pointer-events-none absolute -inset-1 rounded-full"
                  />
                )}
                <svg viewBox="0 0 40 48" className="relative h-14 w-12 drop-shadow-[0_6px_14px_rgba(227,143,76,0.42)]" fill="none" aria-hidden="true">
                  <path
                    d="M7 13C7 6.8 12.6 3 20 3C27.4 3 33 6.8 33 13L29.2 34.5C28.7 37.1 24.8 39 20 39C15.2 39 11.3 37.1 10.8 34.5L7 13Z"
                    fill={modalTheme.mid}
                    stroke={modalTheme.stroke}
                    strokeWidth="1.4"
                  />
                  <ellipse cx="20" cy="25" rx="3" ry="4.2" fill="#FFFDF8" opacity="0.95" className="animate-candle-flicker" />
                  <ellipse cx="20" cy="37.2" rx="7.2" ry="2.1" fill={modalTheme.rim} />
                </svg>
              </span>
            </div>

            <p className="relative font-serif text-xl sm:text-2xl font-semibold leading-relaxed text-[#6B1630] break-words">
              &ldquo;{expandedItem.text}&rdquo;
            </p>
            {expandedItem.sender && (
              <p className="relative mt-3 font-sans text-sm font-medium text-[#7A545C]">
                — {expandedItem.sender}
              </p>
            )}

            <div className="relative mt-5 flex flex-col items-center gap-3 border-t border-[#D8B48A]/45 pt-4">
              <p className="inline-flex items-center gap-1.5 font-sans text-xs font-medium text-[#8C646B] tabular-nums">
                <Heart className="h-3.5 w-3.5 fill-[#C93B5B] text-[#C93B5B]" aria-hidden="true" />
                <span>
                  {expandedItem.heartCount}{' '}
                  {expandedItem.heartCount === 1 ? 'heart shimmer' : 'heart shimmers'}
                </span>
              </p>

              {onReactLantern && (
                <button
                  type="button"
                  disabled={reacting}
                  onClick={() => void handleReactClick()}
                  className="inline-flex min-h-[44px] touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#A6264B] via-[#B93259] to-[#C8783A] px-5 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(166,38,75,0.55)] transition-transform hover:scale-[1.02] active:scale-95 disabled:cursor-wait disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
                >
                  <Sparkles className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
                  <span>{reacting ? 'Sending Shimmer...' : 'Send Heart Shimmer'}</span>
                  <Heart className="h-3.5 w-3.5 fill-white text-white" aria-hidden="true" />
                </button>
              )}

              {reactNotice && (
                <p role="status" className="font-sans text-xs font-medium text-[#8B1E3F]">
                  {reactNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
});
