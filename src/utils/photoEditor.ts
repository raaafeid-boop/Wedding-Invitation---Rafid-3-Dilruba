export type CropAspect = 'original' | '1:1' | '4:5' | '4:3' | '16:9' | '9:16';

export type FilterPresetId =
  | 'original'
  | 'warm'
  | 'rose'
  | 'ivory'
  | 'vintage'
  | 'golden'
  | 'cool'
  | 'noir';

export interface PhotoEditState {
  rotation: number; // 0 | 90 | 180 | 270
  straighten: number; // -30 to 30 degrees
  flipX: boolean;
  flipY: boolean;
  aspect: CropAspect;
  zoom: number; // 1 to 3
  panX: number; // -1 to 1
  panY: number; // -1 to 1
  filter: FilterPresetId;
  filterIntensity: number; // 0 to 100
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -100 to 100
  warmth: number; // -50 to 50
  fade: number; // 0 to 60
  vignette: number; // 0 to 100
}

export const DEFAULT_PHOTO_EDIT_STATE: PhotoEditState = {
  rotation: 0,
  straighten: 0,
  flipX: false,
  flipY: false,
  aspect: 'original',
  zoom: 1,
  panX: 0,
  panY: 0,
  filter: 'original',
  filterIntensity: 100,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  fade: 0,
  vignette: 0,
};

export interface FilterPresetDefinition {
  id: FilterPresetId;
  label: string;
  brightness: number; // delta in %
  contrast: number; // delta in %
  saturate: number; // delta in %
  sepia: number; // 0..1
  grayscale: number; // 0..1
  tintColor?: string;
  tintAlpha?: number;
  fade?: number; // 0..0.35
}

export const PHOTO_FILTER_PRESETS: FilterPresetDefinition[] = [
  {
    id: 'original',
    label: 'Original',
    brightness: 0,
    contrast: 0,
    saturate: 0,
    sepia: 0,
    grayscale: 0,
  },
  {
    id: 'warm',
    label: 'Warm Glow',
    brightness: 5,
    contrast: 6,
    saturate: 12,
    sepia: 0.18,
    grayscale: 0,
    tintColor: '255, 198, 132',
    tintAlpha: 0.12,
  },
  {
    id: 'rose',
    label: 'Rose Film',
    brightness: 4,
    contrast: 4,
    saturate: 8,
    sepia: 0.08,
    grayscale: 0,
    tintColor: '232, 146, 168',
    tintAlpha: 0.14,
    fade: 0.08,
  },
  {
    id: 'ivory',
    label: 'Ivory Air',
    brightness: 11,
    contrast: -5,
    saturate: -10,
    sepia: 0.06,
    grayscale: 0,
    tintColor: '255, 248, 236',
    tintAlpha: 0.14,
    fade: 0.1,
  },
  {
    id: 'golden',
    label: 'Golden',
    brightness: 4,
    contrast: 12,
    saturate: 24,
    sepia: 0.24,
    grayscale: 0,
    tintColor: '240, 168, 72',
    tintAlpha: 0.15,
  },
  {
    id: 'vintage',
    label: 'Vintage',
    brightness: 2,
    contrast: -6,
    saturate: -28,
    sepia: 0.42,
    grayscale: 0,
    tintColor: '198, 152, 108',
    tintAlpha: 0.12,
    fade: 0.16,
  },
  {
    id: 'cool',
    label: 'Cool Mist',
    brightness: 3,
    contrast: 8,
    saturate: -14,
    sepia: 0,
    grayscale: 0,
    tintColor: '148, 186, 224',
    tintAlpha: 0.14,
  },
  {
    id: 'noir',
    label: 'Noir B&W',
    brightness: 2,
    contrast: 22,
    saturate: -100,
    sepia: 0,
    grayscale: 1,
    fade: 0.06,
  },
];

export const CROP_ASPECT_OPTIONS: Array<{ id: CropAspect; label: string; ratio: number | null }> = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

export function hasPhotoEdits(state: PhotoEditState): boolean {
  return (
    state.rotation % 360 !== 0 ||
    state.straighten !== 0 ||
    state.flipX ||
    state.flipY ||
    state.aspect !== 'original' ||
    Math.abs(state.zoom - 1) > 0.005 ||
    Math.abs(state.panX) > 0.005 ||
    Math.abs(state.panY) > 0.005 ||
    (state.filter !== 'original' && state.filterIntensity > 0) ||
    state.brightness !== 0 ||
    state.contrast !== 0 ||
    state.saturation !== 0 ||
    state.warmth !== 0 ||
    state.fade !== 0 ||
    state.vignette !== 0
  );
}

export function loadEditableImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode photo'));
    img.src = src;
  });
}

function getPreset(id: FilterPresetId): FilterPresetDefinition {
  return PHOTO_FILTER_PRESETS.find((p) => p.id === id) ?? PHOTO_FILTER_PRESETS[0];
}

function computeTargetDimensions(
  srcW: number,
  srcH: number,
  rotation: number,
  aspect: CropAspect,
  maxSide: number
): { outW: number; outH: number; rotW: number; rotH: number } {
  const quarter = ((rotation % 360) + 360) % 360;
  const swapped = quarter === 90 || quarter === 270;
  const rotW = swapped ? srcH : srcW;
  const rotH = swapped ? srcW : srcH;

  const option = CROP_ASPECT_OPTIONS.find((o) => o.id === aspect);
  const ratio = option?.ratio ?? rotW / rotH;

  let outW: number;
  let outH: number;
  if (ratio >= 1) {
    outW = maxSide;
    outH = Math.max(1, Math.round(maxSide / ratio));
  } else {
    outH = maxSide;
    outW = Math.max(1, Math.round(maxSide * ratio));
  }

  return { outW, outH, rotW, rotH };
}

function buildFilterString(state: PhotoEditState, preset: FilterPresetDefinition, intensity: number): string {
  const brightness = Math.max(0.25, 1 + (state.brightness + preset.brightness * intensity) / 100);
  const contrast = Math.max(0.35, 1 + (state.contrast + preset.contrast * intensity) / 100);
  const saturate = Math.max(0, 1 + (state.saturation + preset.saturate * intensity) / 100);
  const sepia = Math.min(1, Math.max(0, preset.sepia * intensity + (state.warmth > 0 ? (state.warmth / 100) * 0.35 : 0)));
  const grayscale = Math.min(1, Math.max(0, preset.grayscale * intensity));
  return `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) sepia(${sepia.toFixed(3)}) grayscale(${grayscale.toFixed(3)})`;
}

/**
 * Draws the edited photo onto the given canvas context, sizing the canvas to
 * fit within maxSide while preserving the chosen aspect ratio.
 */
export function renderEditedPhotoToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  state: PhotoEditState,
  maxSide = 1280,
  showOriginal = false
): { outW: number; outH: number; maxPanX: number; maxPanY: number } {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions');
  }

  const effectiveState = showOriginal
    ? {
        ...DEFAULT_PHOTO_EDIT_STATE,
        aspect: state.aspect,
        rotation: state.rotation,
        flipX: state.flipX,
        flipY: state.flipY,
        straighten: state.straighten,
        zoom: state.zoom,
        panX: state.panX,
        panY: state.panY,
      }
    : state;

  const { outW, outH, rotW, rotH } = computeTargetDimensions(
    srcW,
    srcH,
    effectiveState.rotation,
    effectiveState.aspect,
    maxSide
  );

  if (canvas.width !== outW || canvas.height !== outH) {
    canvas.width = outW;
    canvas.height = outH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, outW, outH);
  ctx.fillStyle = '#1E0E18';
  ctx.fillRect(0, 0, outW, outH);

  // Base cover scale for the quarter-turn image inside the crop box
  const baseScale = Math.max(outW / rotW, outH / rotH);
  const straightRad = (Math.abs(effectiveState.straighten) * Math.PI) / 180;
  const cosS = Math.cos(straightRad);
  const sinS = Math.sin(straightRad);

  // Ensure the straightened frame covers every corner of the crop rect
  const neededW = outW * cosS + outH * sinS;
  const neededH = outW * sinS + outH * cosS;
  const straightenScale = Math.max(
    1,
    neededW / (rotW * baseScale),
    neededH / (rotH * baseScale)
  );

  const zoom = Math.max(1, Math.min(3, effectiveState.zoom));
  const totalScale = baseScale * straightenScale * zoom;

  // Slack available for user panning without exposing background corners
  const effectiveW = Math.max(outW, (rotW * totalScale - outW * sinS) / Math.max(cosS, 0.5));
  const effectiveH = Math.max(outH, (rotH * totalScale - outH * sinS) / Math.max(cosS, 0.5));
  const maxPanX = effectiveState.straighten === 0
    ? Math.max(0, (rotW * totalScale - outW) / 2)
    : Math.max(0, (effectiveW - outW) / 2) * 0.65;
  const maxPanY = effectiveState.straighten === 0
    ? Math.max(0, (rotH * totalScale - outH) / 2)
    : Math.max(0, (effectiveH - outH) / 2) * 0.65;

  const offsetX = Math.max(-1, Math.min(1, effectiveState.panX)) * maxPanX;
  const offsetY = Math.max(-1, Math.min(1, effectiveState.panY)) * maxPanY;

  const preset = getPreset(effectiveState.filter);
  const intensity = Math.max(0, Math.min(1, effectiveState.filterIntensity / 100));

  if ('filter' in ctx) {
    ctx.filter = buildFilterString(effectiveState, preset, intensity);
  }

  ctx.translate(outW / 2 + offsetX, outH / 2 + offsetY);
  const totalAngleRad = ((effectiveState.rotation + effectiveState.straighten) * Math.PI) / 180;
  ctx.rotate(totalAngleRad);
  ctx.scale(
    (effectiveState.flipX ? -1 : 1) * totalScale,
    (effectiveState.flipY ? -1 : 1) * totalScale
  );
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  if (!showOriginal) {
    // Filter tint overlay (works cleanly on every browser including mobile Safari)
    if (preset.tintColor && preset.tintAlpha && intensity > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(${preset.tintColor}, ${(preset.tintAlpha * intensity).toFixed(3)})`;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillRect(0, 0, outW, outH);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(${preset.tintColor}, ${(preset.tintAlpha * intensity * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, outW, outH);
      ctx.restore();
    }

    // Manual warmth slider (warm amber > 0, cool evening blue < 0)
    if (effectiveState.warmth !== 0) {
      const amount = Math.abs(effectiveState.warmth) / 50;
      ctx.save();
      if (effectiveState.warmth > 0) {
        ctx.fillStyle = `rgba(255, 168, 76, ${(amount * 0.16).toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(110, 168, 232, ${(amount * 0.16).toFixed(3)})`;
      }
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillRect(0, 0, outW, outH);
      ctx.restore();
    }

    // Matte film fade lift in shadows
    const totalFade = Math.min(
      0.42,
      (preset.fade ?? 0) * intensity + (effectiveState.fade / 60) * 0.28
    );
    if (totalFade > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(248, 240, 232, ${totalFade.toFixed(3)})`;
      ctx.globalCompositeOperation = 'lighten';
      ctx.fillRect(0, 0, outW, outH);
      ctx.restore();
    }

    // Soft lens vignette
    if (effectiveState.vignette > 0) {
      const v = Math.min(1, effectiveState.vignette / 100);
      const cx = outW / 2;
      const cy = outH / 2;
      const innerR = Math.min(outW, outH) * (0.46 - v * 0.12);
      const outerR = Math.hypot(cx, cy) * 1.04;
      const grad = ctx.createRadialGradient(cx, cy, Math.max(0, innerR), cx, cy, outerR);
      grad.addColorStop(0, 'rgba(20, 8, 16, 0)');
      grad.addColorStop(0.65, `rgba(20, 8, 16, ${(v * 0.22).toFixed(3)})`);
      grad.addColorStop(1, `rgba(18, 6, 14, ${(v * 0.68).toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
      ctx.restore();
    }
  }

  return { outW, outH, maxPanX, maxPanY };
}

/**
 * Exports the edited photo as a high-resolution JPEG blob for Google Drive & gallery preview.
 */
export async function renderEditedPhotoBlob(
  img: HTMLImageElement,
  state: PhotoEditState,
  maxSide = 2048,
  quality = 0.9
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  renderEditedPhotoToCanvas(canvas, img, state, maxSide, false);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
  );
  if (!blob || blob.size < 100) {
    throw new Error('Could not export edited photo.');
  }
  return blob;
}

/**
 * Generates compact square preview thumbnails for every filter preset.
 */
export function generateFilterThumbnails(
  img: HTMLImageElement,
  baseState: PhotoEditState
): Record<FilterPresetId, string> {
  const canvas = document.createElement('canvas');
  const thumbs = {} as Record<FilterPresetId, string>;
  for (const preset of PHOTO_FILTER_PRESETS) {
    renderEditedPhotoToCanvas(
      canvas,
      img,
      {
        ...baseState,
        aspect: '1:1',
        filter: preset.id,
        filterIntensity: 100,
      },
      112,
      false
    );
    thumbs[preset.id] = canvas.toDataURL('image/jpeg', 0.72);
  }
  return thumbs;
}
