import {
  RECEPTION_PHOTO_MAX_DATA_LENGTH,
  RECEPTION_PHOTO_MIN_DATA_LENGTH,
  RECEPTION_VIDEO_MAX_DURATION_SEC,
  RECEPTION_VIDEO_MIME_PATTERN,
} from '../firebase';
import { isSafeStoredPhotoData } from './photoCompression';

export const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif|gif|avif)$/i;
export const ALLOWED_VIDEO_EXTENSIONS = /\.(mp4|webm|mov|m4v|3gp|3gpp|ogv)$/i;

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || ALLOWED_IMAGE_EXTENSIONS.test(file.name || '');
}

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || ALLOWED_VIDEO_EXTENSIONS.test(file.name || '');
}

export function normalizeVideoMimeType(file: File): string {
  const lower = (file.type || '').toLowerCase();
  if (lower === 'video/mov') return 'video/quicktime';
  if (RECEPTION_VIDEO_MIME_PATTERN.test(lower)) return lower;
  const ext = (file.name || '').split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'webm') return 'video/webm';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'm4v') return 'video/x-m4v';
  if (ext === '3gp' || ext === '3gpp') return 'video/3gpp';
  if (ext === 'ogv') return 'video/ogg';
  return 'video/mp4';
}

export function formatVideoDuration(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function buildDriveVideoPreviewUrl(driveFileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/preview`;
}

function createFallbackVideoPoster(durationSec: number): string {
  const w = 640;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#3C0E20');
  grad.addColorStop(0.55, '#6B1834');
  grad.addColorStop(1, '#260A16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Delicate gold frame border
  ctx.strokeStyle = 'rgba(232, 198, 138, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Play emblem
  ctx.fillStyle = 'rgba(255, 244, 228, 0.16)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 - 14, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFE8B0';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FFE8B0';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 12, h / 2 - 34);
  ctx.lineTo(w / 2 + 24, h / 2 - 14);
  ctx.lineTo(w / 2 - 12, h / 2 + 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFF4E4';
  ctx.font = 'italic 600 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Reception Video', w / 2, h / 2 + 74);

  const label = durationSec > 0 ? formatVideoDuration(durationSec) : 'Tap to watch';
  ctx.fillStyle = 'rgba(255, 232, 176, 0.9)';
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillText(label, w / 2, h / 2 + 102);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  if (
    dataUrl.length <= RECEPTION_PHOTO_MAX_DATA_LENGTH &&
    dataUrl.length >= RECEPTION_PHOTO_MIN_DATA_LENGTH &&
    isSafeStoredPhotoData(dataUrl)
  ) {
    return dataUrl;
  }
  return canvas.toDataURL('image/jpeg', 0.55);
}

/**
 * Extracts a compressed JPEG/WebP poster frame and duration from a video file,
 * keeping exact natural aspect ratio. Falls back to a clean branded poster if
 * the browser cannot decode the video codec (e.g., HEVC .mov on desktop Chrome).
 */
export async function extractVideoPosterAndMeta(file: File): Promise<{
  posterDataUrl: string;
  durationSec: number;
  mimeType: string;
}> {
  const mimeType = normalizeVideoMimeType(file);
  const objectUrl = URL.createObjectURL(file);

  try {
    const result = await new Promise<{ posterDataUrl: string; durationSec: number }>(
      (resolve) => {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';

        let settled = false;
        let capturedDuration = 0;

        const finish = (posterDataUrl: string, durationSec: number) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          video.src = '';
          video.load();
          resolve({
            posterDataUrl,
            durationSec: Math.min(
              RECEPTION_VIDEO_MAX_DURATION_SEC,
              Math.max(0, Math.round(durationSec))
            ),
          });
        };

        const timer = window.setTimeout(() => {
          finish(createFallbackVideoPoster(capturedDuration), capturedDuration);
        }, 6500);

        const drawFrame = () => {
          const srcW = video.videoWidth;
          const srcH = video.videoHeight;
          if (!srcW || !srcH) {
            finish(createFallbackVideoPoster(capturedDuration), capturedDuration);
            return;
          }
          const maxDimAttempts = [820, 640, 480];
          const qualities = [0.76, 0.62, 0.48];
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(createFallbackVideoPoster(capturedDuration), capturedDuration);
            return;
          }
          for (const maxDim of maxDimAttempts) {
            const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
            canvas.width = Math.max(1, Math.round(srcW * scale));
            canvas.height = Math.max(1, Math.round(srcH * scale));
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            for (const q of qualities) {
              const dataUrl = canvas.toDataURL('image/jpeg', q);
              if (
                dataUrl.length <= RECEPTION_PHOTO_MAX_DATA_LENGTH - 12000 &&
                dataUrl.length >= RECEPTION_PHOTO_MIN_DATA_LENGTH &&
                isSafeStoredPhotoData(dataUrl)
              ) {
                finish(dataUrl, capturedDuration);
                return;
              }
            }
          }
          finish(createFallbackVideoPoster(capturedDuration), capturedDuration);
        };

        video.addEventListener('error', () => {
          finish(createFallbackVideoPoster(capturedDuration), capturedDuration);
        });

        video.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            capturedDuration = video.duration;
          }
          const targetTime =
            capturedDuration > 0.6 ? Math.min(0.4, capturedDuration * 0.15) : 0;
          try {
            if (targetTime > 0) {
              video.currentTime = targetTime;
            } else {
              drawFrame();
            }
          } catch {
            drawFrame();
          }
        });

        video.addEventListener('seeked', () => {
          drawFrame();
        });

        video.src = objectUrl;
        video.load();
      }
    );

    return {
      posterDataUrl: result.posterDataUrl,
      durationSec: result.durationSec,
      mimeType,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
