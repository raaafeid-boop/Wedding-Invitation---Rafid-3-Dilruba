import {
  RECEPTION_PHOTO_DATA_PREFIXES,
  RECEPTION_PHOTO_MAX_DATA_LENGTH,
  RECEPTION_PHOTO_MIN_DATA_LENGTH,
} from '../firebase';

const SAFE_BASE64_BODY_RE = /^[A-Za-z0-9+/=]+$/;

export function isSafeStoredPhotoData(src: string): boolean {
  if (
    typeof src !== 'string' ||
    src.length < RECEPTION_PHOTO_MIN_DATA_LENGTH ||
    src.length > RECEPTION_PHOTO_MAX_DATA_LENGTH
  ) {
    return false;
  }
  const matchedPrefix = RECEPTION_PHOTO_DATA_PREFIXES.find((p) => src.startsWith(p));
  if (!matchedPrefix) return false;
  const body = src.slice(matchedPrefix.length);
  return body.length > 0 && SAFE_BASE64_BODY_RE.test(body);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode photo'));
    img.src = src;
  });
}

/**
 * Compresses an uploaded image on canvas (stripping EXIF/GPS metadata)
 * into a lightweight JPEG or WebP data URL guaranteed to stay comfortably
 * under Firestore's 240,000-char rule limit.
 */
export async function compressPhotoForGallery(sourceUrl: string): Promise<string> {
  const img = await loadImage(sourceUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions');
  }

  const maxDimAttempts = [900, 760, 640, 520];
  const qualityAttempts = [0.76, 0.66, 0.56, 0.46, 0.36];
  const formats: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }

  for (const maxDim of maxDimAttempts) {
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const format of formats) {
      for (const quality of qualityAttempts) {
        const dataUrl = canvas.toDataURL(format, quality);
        if (
          dataUrl.startsWith(`data:${format};base64,`) &&
          dataUrl.length <= RECEPTION_PHOTO_MAX_DATA_LENGTH - 12000 &&
          dataUrl.length >= RECEPTION_PHOTO_MIN_DATA_LENGTH
        ) {
          return dataUrl;
        }
      }
    }
  }

  // Final compact fallback
  canvas.width = Math.max(1, Math.round((srcW / Math.max(srcW, srcH)) * 420));
  canvas.height = Math.max(1, Math.round((srcH / Math.max(srcW, srcH)) * 420));
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const fallback = canvas.toDataURL('image/jpeg', 0.45);
  if (fallback.length <= RECEPTION_PHOTO_MAX_DATA_LENGTH && isSafeStoredPhotoData(fallback)) {
    return fallback;
  }

  throw new Error('Photo is too large to compress for upload');
}

/**
 * Produces a crisp high-resolution JPEG blob (up to 2048px) for Google Drive
 * backup when a raw original file exceeds upload proxy or Apps Script limits.
 */
export async function compressPhotoHighQualityBlob(file: Blob): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('Invalid image dimensions');
    }
    const maxDim = 2048;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
    );
    if (!blob || blob.size < 100) {
      throw new Error('Could not encode high-resolution JPEG.');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
