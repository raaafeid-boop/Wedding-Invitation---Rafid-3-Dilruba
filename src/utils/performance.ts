/**
 * Game-engine style frame-budget, adaptive canvas DPR, quality tier,
 * and offscreen sprite bitmap caching for 60–120fps across Mobile, PC & TVs.
 */

export type QualityTier = 'ultra' | 'balanced' | 'lite';

let dynamicDowngradeLevel = 0;
let emaFrameMs = 16.6;
let slowStreak = 0;

export function isConstrainedViewportOrDevice(viewportWidth?: number): boolean {
  if (typeof window === 'undefined') return false;
  const vw = viewportWidth ?? window.innerWidth;
  const vh = window.innerHeight || 900;
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const area = vw * vh;
  return cores <= 4 || mem <= 4 || vw >= 2200 || area >= 2_400_000 || vw < 640;
}

export function getQualityTier(viewportWidth?: number): QualityTier {
  if (typeof window === 'undefined') return 'balanced';
  if (dynamicDowngradeLevel >= 2) return 'lite';

  const vw = viewportWidth ?? window.innerWidth;
  const vh = window.innerHeight || 900;
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const area = vw * vh;

  // Low-core / low-RAM mobile devices & Smart TVs or very large 4K+ backing areas
  if (cores <= 4 || mem <= 3 || dynamicDowngradeLevel === 1) {
    return 'lite';
  }
  if (vw < 640 || mem <= 4 || area >= 2_500_000 || vw >= 2200) {
    return 'balanced';
  }
  return 'ultra';
}

/**
 * Pixel-budget-aware backing DPR for 2D canvases:
 * keeps fill-rate crisp while strictly capping total pixel count on high-DPR phones and 4K/8K TVs.
 */
export function getOptimalCanvasDpr(viewportWidth?: number, viewportHeight?: number): number {
  if (typeof window === 'undefined') return 1;
  const rawDpr = Math.max(1, window.devicePixelRatio || 1);
  const vw = Math.max(320, viewportWidth ?? window.innerWidth);
  const vh = Math.max(120, viewportHeight ?? window.innerHeight);
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;

  // TVs / 4K+ large canvases (>= 2200px wide): 1x native density is already razor sharp from couch distance
  if (vw >= 2200) {
    return 1;
  }

  let maxDpr = 1.75;
  if (cores <= 4 || mem <= 4 || vw < 640 || dynamicDowngradeLevel > 0) {
    maxDpr = 1.35;
  } else if (vw >= 1600) {
    maxDpr = 1.5;
  }

  // Enforce a strict total pixel-fill budget per canvas layer (~2.6M pixels on constrained, ~3.8M on desktop)
  const pixelBudget = cores <= 4 || mem <= 4 || vw < 768 ? 2_400_000 : 3_800_000;
  const logicalPixels = vw * vh;
  const budgetCapDpr = Math.sqrt(pixelBudget / Math.max(1, logicalPixels));

  return Math.max(1, Math.min(rawDpr, maxDpr, budgetCapDpr));
}

/**
 * Tracks frame delta inside primary loops to silently adapt quality if a slow GPU falls behind.
 */
export function recordFrameTiming(frameDeltaMs: number): void {
  if (frameDeltaMs <= 0 || frameDeltaMs > 120) return;
  emaFrameMs = emaFrameMs * 0.9 + frameDeltaMs * 0.1;
  if (emaFrameMs > 28) {
    slowStreak += 1;
    if (slowStreak > 45 && dynamicDowngradeLevel < 2) {
      dynamicDowngradeLevel += 1;
      slowStreak = 0;
    }
  } else {
    slowStreak = Math.max(0, slowStreak - 1);
  }
}

/**
 * Resizes a canvas cleanly only when actual backing pixels change, avoiding GPU buffer churn.
 */
export function syncCanvasSize(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr = getOptimalCanvasDpr(width, height)
): number {
  const nextW = Math.max(1, Math.round(width * dpr));
  const nextH = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== nextW || canvas.height !== nextH) {
    canvas.width = nextW;
    canvas.height = nextH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return dpr;
}

export interface SpriteBitmap {
  canvas: HTMLCanvasElement;
  logicalW: number;
  logicalH: number;
  halfW: number;
  halfH: number;
}

/**
 * Pre-renders a custom vector shape onto an offscreen canvas bitmap for ultra-fast drawImage blitting.
 */
export function createOffscreenSprite(
  logicalW: number,
  logicalH: number,
  scale = 2,
  draw: (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void
): SpriteBitmap {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.ceil(logicalW * scale));
  canvas.height = Math.max(2, Math.ceil(logicalH * scale));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(ctx, logicalW * 0.5, logicalH * 0.5);
  }
  return {
    canvas,
    logicalW,
    logicalH,
    halfW: logicalW * 0.5,
    halfH: logicalH * 0.5,
  };
}

/**
 * Pre-bakes a circular or elliptical radial glow bitmap to eliminate per-frame createRadialGradient().
 */
export function createRadialGlowSprite(
  radius: number,
  stops: Array<[number, string]>,
  scale = 1
): SpriteBitmap {
  const diameter = radius * 2;
  return createOffscreenSprite(diameter, diameter, scale, (ctx, cx, cy) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, diameter, diameter);
  });
}

export function createFlowerPetalSprite(fill: string, vein: string, size = 12): SpriteBitmap {
  const box = size * 2.4;
  return createOffscreenSprite(box, box, 2, (ctx, cx, cy) => {
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-size * 0.9, 0);
    ctx.bezierCurveTo(-size * 0.55, -size * 0.78, size * 0.48, -size * 0.88, size * 0.96, -size * 0.16);
    ctx.quadraticCurveTo(size * 0.72, 0, size * 0.96, size * 0.16);
    ctx.bezierCurveTo(size * 0.48, size * 0.88, -size * 0.55, size * 0.78, -size * 0.9, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = vein;
    ctx.lineWidth = Math.max(0.7, size * 0.11);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(-size * 0.65, 0);
    ctx.quadraticCurveTo(0, size * 0.08, size * 0.62, 0);
    ctx.stroke();
  });
}

export function createHeartSprite(color: string, size = 12): SpriteBitmap {
  const box = size * 2.8;
  return createOffscreenSprite(box, box, 2, (ctx, cx, cy) => {
    const s = size * 0.55;
    ctx.translate(cx, cy - s * 0.4);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(0, -s * 0.35, -s, -s * 0.35, -s, s * 0.25);
    ctx.bezierCurveTo(-s, s * 0.75, 0, s * 1.05, 0, s * 1.25);
    ctx.bezierCurveTo(0, s * 1.05, s, s * 0.75, s, s * 0.25);
    ctx.bezierCurveTo(s, -s * 0.35, 0, -s * 0.35, 0, s * 0.35);
    ctx.closePath();
    ctx.fill();
  });
}

export function createSparkleSprite(color: string, size = 12): SpriteBitmap {
  const box = size * 2.4;
  return createOffscreenSprite(box, box, 2, (ctx, cx, cy) => {
    const outer = size * 0.65;
    const inner = size * 0.2;
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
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
  });
}
