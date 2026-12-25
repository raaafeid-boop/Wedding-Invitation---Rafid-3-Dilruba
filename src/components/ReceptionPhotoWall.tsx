import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Film,
  HardDrive,
  Heart,
  ImageDown,
  ImagePlus,
  Play,
  QrCode,
  Share2,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  PHOTO_WALL_MAX_URL_LENGTH,
  PHOTO_WALL_MIN_URL_LENGTH,
  PHOTO_WALL_URL_PATTERN,
  RECEPTION_PHOTO_MAX_CAPTION_LENGTH,
  RECEPTION_PHOTO_MAX_NAME_LENGTH,
  RECEPTION_PHOTO_MAX_REASON_LENGTH,
} from '../firebase';
import {
  compressPhotoForGallery,
  isSafeStoredPhotoData,
} from '../utils/photoCompression';
import { isSafeDriveViewUrl } from '../utils/googleDrive';
import { PhotoWallQrModal } from './PhotoWallQrModal';
import { PhotoEditorModal } from './PhotoEditorModal';
import { FullAlbumModal } from './FullAlbumModal';
import {
  BatchMediaUploadModal,
  type BatchMediaItem,
} from './BatchMediaUploadModal';
import {
  buildDriveVideoPreviewUrl,
  extractVideoPosterAndMeta,
  formatVideoDuration,
  isImageFile,
  isVideoFile,
} from '../utils/videoMedia';
import type { AlbumMomentId, PhotoAiMetadata } from '../utils/albumCurator';

export interface ReceptionPhotoItem {
  id: string;
  imageData: string;
  caption: string;
  uploaderName: string;
  authorId: string;
  heartCount: number;
  createdAtMs: number;
  deleteRequestedAtMs?: number;
  deleteRequestedBy?: string;
  deleteRequestReason?: string;
  driveFileId?: string;
  driveViewUrl?: string;
  aiMoment?: AlbumMomentId;
  aiTitle?: string;
  aiMood?: string;
  aiDescription?: string;
  mediaType?: 'image' | 'video';
  videoDurationSec?: number;
  videoMimeType?: string;
}

interface ReceptionPhotoWallProps {
  isInteractive: boolean;
  sharedAlbumUrl: string;
  driveBridgeConfigured?: boolean;
  user: User | null;
  defaultGuestName?: string;
  photos: ReceptionPhotoItem[];
  photosLoaded: boolean;
  hasMorePhotos: boolean;
  onLoadMorePhotos: () => void;
  onUploadPhoto: (payload: {
    imageData: string;
    caption: string;
    uploaderName: string;
    moment?: AlbumMomentId | null;
    originalFile?: File | null;
    mediaType?: 'image' | 'video';
    videoDurationSec?: number;
    videoMimeType?: string;
  }) => Promise<{ uploadedOriginalToDrive?: boolean; driveViewUrl?: string; driveError?: string } | void>;
  onReactPhoto: (photoId: string) => Promise<void>;
  onDeletePhoto: (
    photoId: string,
    options?: { deleteFromDrive?: boolean }
  ) => Promise<string | void>;
  onRequestDeletePhoto: (photoId: string, reason: string) => Promise<void>;
  onDismissDeleteRequest: (photoId: string) => Promise<void>;
  onSavePhotoAiMeta?: (photoId: string, meta: PhotoAiMetadata) => Promise<void>;
  onSignIn: () => Promise<User | null>;
  onOpenTvMode?: () => void;
}

const MAX_SOURCE_FILE_BYTES = 25 * 1024 * 1024;
const MAX_BATCH_FILES = 20;

function isSafeHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.length >= PHOTO_WALL_MIN_URL_LENGTH &&
    trimmed.length <= PHOTO_WALL_MAX_URL_LENGTH &&
    PHOTO_WALL_URL_PATTERN.test(trimmed)
  );
}

function measureTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  spacingPx: number
): number {
  const chars = Array.from(text);
  if (chars.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) total += spacingPx;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchorX: number,
  y: number,
  spacingPx: number,
  align: 'left' | 'right'
): void {
  const chars = Array.from(text);
  const totalWidth = measureTrackedText(ctx, text, spacingPx);
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  let cursorX = align === 'right' ? anchorX - totalWidth : anchorX;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + spacingPx;
  }
  ctx.textAlign = prevAlign;
}

function drawVectorHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fillStyle: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.42);
  ctx.bezierCurveTo(-size * 0.14, size * 0.12, -size * 0.62, -size * 0.04, -size * 0.62, -size * 0.36);
  ctx.bezierCurveTo(-size * 0.62, -size * 0.64, -size * 0.24, -size * 0.72, 0, -size * 0.44);
  ctx.bezierCurveTo(size * 0.24, -size * 0.72, size * 0.62, -size * 0.64, size * 0.62, -size * 0.36);
  ctx.bezierCurveTo(size * 0.62, -size * 0.04, size * 0.14, size * 0.12, 0, size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const next = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        while (
          i + 1 < words.length &&
          ctx.measureText(`${current} ${words[i + 1]}…`).width <= maxWidth
        ) {
          i++;
          current = `${current} ${words[i]}`;
        }
        if (i < words.length - 1) current = `${current}…`;
        break;
      }
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = src;
  });
}

async function renderFramedPhotoPngBlob(
  previewUrl: string,
  caption: string,
  guestName: string
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const img = await loadImageElement(previewUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions');
  }

  const srcRatio = srcW / srcH;
  const width = 1080;
  const sidePad = 82;
  const topPad = 82;
  const maxPhotoW = width - sidePad * 2; // 916px
  const maxPhotoH = 1900; // stays comfortably under mobile canvas limits

  // Preserve the photo's EXACT natural aspect ratio inside the keepsake frame — zero cropping!
  let photoW = maxPhotoW;
  let photoH = Math.round(photoW / srcRatio);
  if (photoH > maxPhotoH) {
    photoH = maxPhotoH;
    photoW = Math.round(photoH * srcRatio);
  }
  const photoX = Math.round((width - photoW) / 2);
  const photoY = topPad;

  const cleanCaption = caption.trim();
  const cleanGuest = guestName.trim();

  // Measure footer dynamically so Polaroid padding stays balanced for landscape, square & portrait
  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  let captionLines: string[] = [];
  if (cleanCaption && tempCtx) {
    tempCtx.font = 'italic 600 36px "Cormorant Garamond", Georgia, serif';
    captionLines = wrapLines(tempCtx, `“${cleanCaption}”`, width - 190, 2);
  }

  const footerTop = photoY + photoH;
  const titleBaselineY = footerTop + 104;
  let metaCursorY = titleBaselineY + 52;
  const captionStartY = metaCursorY;
  if (captionLines.length > 0) {
    metaCursorY += captionLines.length * 44 + 10;
  }
  const guestY = cleanGuest ? metaCursorY : null;
  if (cleanGuest) {
    metaCursorY += 40;
  }
  const dividerY = metaCursorY + 18;
  const dateY = dividerY + 46;
  const venueY = dateY + 36;
  const height = venueY + 72;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.22,
    80,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.85
  );
  bg.addColorStop(0, '#FFFDF9');
  bg.addColorStop(0.6, '#FDF5ED');
  bg.addColorStop(1, '#F6E4DC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(201, 152, 112, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(38, 38, width - 76, height - 76);

  ctx.strokeStyle = 'rgba(201, 152, 112, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, width - 104, height - 104);

  const photoRadius = 18;

  ctx.save();
  traceRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.fillStyle = '#2A1424';
  ctx.fill();
  ctx.clip();

  // Exact 1:1 uncropped draw — keeps the original aspect ratio intact
  ctx.drawImage(img, photoX, photoY, photoW, photoH);
  ctx.restore();

  ctx.save();
  traceRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.strokeStyle = 'rgba(201, 152, 112, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#7A1C38';
  ctx.font = 'italic 600 66px "Cormorant Garamond", Georgia, serif';
  const dilrubaTracking = 1.4;
  const dilrubaW = measureTrackedText(ctx, 'Dilruba', dilrubaTracking);
  const rafidRawW = measureTrackedText(ctx, 'Rafid', 0);
  const rafidTracking = Math.min(12.5, Math.max(7, ((dilrubaW - rafidRawW) / 4) * 0.85));
  const heartGap = 28;

  drawVectorHeart(ctx, width / 2, titleBaselineY - 18, 21, '#A6264B');
  drawTrackedText(ctx, 'Rafid', width / 2 - heartGap, titleBaselineY, rafidTracking, 'right');
  drawTrackedText(ctx, 'Dilruba', width / 2 + heartGap, titleBaselineY, dilrubaTracking, 'left');

  if (captionLines.length > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5E1128';
    ctx.font = 'italic 600 36px "Cormorant Garamond", Georgia, serif';
    captionLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, captionStartY + idx * 44);
    });
  }

  if (guestY !== null && cleanGuest) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8C5B62';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Captured by ${cleanGuest}`, width / 2, guestY);
  }

  ctx.strokeStyle = 'rgba(201, 152, 112, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 220, dividerY);
  ctx.lineTo(width / 2 + 220, dividerY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A1C38';
  ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Wedding Reception  ·  10 January 2027', width / 2, dateY);

  ctx.fillStyle = '#5D4247';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Officer's Club, Bailey Road (Ground Floor)", width / 2, venueY);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export photo'));
    }, 'image/png');
  });
}

function buildPhotoDownloadName(guest: string, caption: string, ext: string): string {
  const base = (caption.trim() || guest.trim() || 'memory')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return `rafid-dilruba-${base || 'memory'}.${ext}`;
}

function formatPhotoTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export const ReceptionPhotoWall: React.FC<ReceptionPhotoWallProps> = ({
  isInteractive,
  sharedAlbumUrl,
  driveBridgeConfigured = false,
  user,
  defaultGuestName = '',
  photos,
  photosLoaded,
  hasMorePhotos,
  onLoadMorePhotos,
  onUploadPhoto,
  onReactPhoto,
  onDeletePhoto,
  onRequestDeletePhoto,
  onDismissDeleteRequest,
  onSavePhotoAiMeta,
  onSignIn,
  onOpenTvMode,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const selectedFileRef = useRef<File | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFileSizeMb, setSelectedFileSizeMb] = useState<number | null>(null);
  const [copiedDriveLink, setCopiedDriveLink] = useState(false);
  const [caption, setCaption] = useState('');
  const [selectedMoment, setSelectedMoment] = useState<AlbumMomentId | null>(null);
  const [guestName, setGuestName] = useState(
    defaultGuestName.slice(0, RECEPTION_PHOTO_MAX_NAME_LENGTH)
  );
  const [exporting, setExporting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [galleryToast, setGalleryToast] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [confirmDriveDeletePhoto, setConfirmDriveDeletePhoto] =
    useState<ReceptionPhotoItem | null>(null);
  const [requestFormOpen, setRequestFormOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [likingMap, setLikingMap] = useState<Record<string, boolean>>({});
  const [nameError, setNameError] = useState(false);

  // Batch photo & video upload queue state
  const [batchItems, setBatchItems] = useState<BatchMediaItem[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);
  const [batchSharedMoment, setBatchSharedMoment] = useState<AlbumMomentId | null>(null);
  const [batchNameError, setBatchNameError] = useState(false);
  const [playingLightboxVideoId, setPlayingLightboxVideoId] = useState<string | null>(null);
  const batchAddMoreInputRef = useRef<HTMLInputElement>(null);
  const batchItemsRef = useRef<BatchMediaItem[]>([]);
  batchItemsRef.current = batchItems;

  const safeAlbumUrl = isSafeHttpsUrl(sharedAlbumUrl) ? sharedAlbumUrl.trim() : '';
  const isSignedIn = Boolean(user?.emailVerified);
  const isAdmin = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);
  const safePhotos = photos.filter((p) => isSafeStoredPhotoData(p.imageData));
  const activeLightboxPhoto = lightboxPhotoId
    ? safePhotos.find((p) => p.id === lightboxPhotoId) ?? null
    : null;
  const activeLightboxDriveUrl =
    activeLightboxPhoto && isSafeDriveViewUrl(activeLightboxPhoto.driveViewUrl)
      ? activeLightboxPhoto.driveViewUrl
      : safeAlbumUrl;

  useEffect(() => {
    if (defaultGuestName && !guestName) {
      setGuestName(defaultGuestName.slice(0, RECEPTION_PHOTO_MAX_NAME_LENGTH));
    }
  }, [defaultGuestName, guestName]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      batchItemsRef.current.forEach((item) => {
        try {
          URL.revokeObjectURL(item.previewUrl);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  useEffect(() => {
    setPlayingLightboxVideoId(null);
  }, [lightboxPhotoId]);

  useEffect(() => {
    if (!previewUrl && !lightboxPhotoId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxPhotoId) setLightboxPhotoId(null);
        else {
          setPreviewUrl(null);
          setFeedback(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewUrl, lightboxPhotoId]);

  useEffect(() => {
    if (!lightboxPhotoId && !confirmDriveDeletePhoto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxPhotoId, confirmDriveDeletePhoto]);

  const [toastHasDriveLink, setToastHasDriveLink] = useState(false);
  const [toastIsError, setToastIsError] = useState(false);

  const showToast = (msg: string, withDriveLink = false, isError = false) => {
    setGalleryToast(msg);
    setToastHasDriveLink(withDriveLink);
    setToastIsError(isError);
    const duration = isError ? 9000 : withDriveLink ? 5200 : 3200;
    window.setTimeout(() => {
      setGalleryToast((prev) => {
        if (prev === msg) {
          setToastHasDriveLink(false);
          setToastIsError(false);
          return null;
        }
        return prev;
      });
    }, duration);
  };

  const [isDragOverWall, setIsDragOverWall] = useState(false);

  const createBatchItem = (file: File): BatchMediaItem => {
    const mediaType: 'image' | 'video' = isVideoFile(file) ? 'video' : 'image';
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      mediaType,
      previewUrl: URL.createObjectURL(file),
      caption: '',
      sizeMb: Math.round((file.size / (1024 * 1024)) * 10) / 10,
      status: 'pending',
    };
  };

  const openSelectedFiles = (rawFiles: File[], forceAppendToBatch = false) => {
    if (rawFiles.length === 0) return;

    const valid: File[] = [];
    let skippedUnsupported = 0;
    let skippedTooLarge = 0;

    for (const file of rawFiles) {
      if (!isImageFile(file) && !isVideoFile(file)) {
        skippedUnsupported += 1;
        continue;
      }
      if (file.size > MAX_SOURCE_FILE_BYTES) {
        skippedTooLarge += 1;
        continue;
      }
      valid.push(file);
    }

    if (valid.length === 0) {
      setSelectionError(
        skippedTooLarge > 0
          ? 'Selected files must be smaller than 25 MB each.'
          : 'Please choose valid image or video files.'
      );
      return;
    }

    const warnings: string[] = [];
    if (skippedUnsupported > 0) warnings.push(`${skippedUnsupported} unsupported file skipped`);
    if (skippedTooLarge > 0) warnings.push(`${skippedTooLarge} file over 25 MB skipped`);

    // Single image (when not appending to an existing batch) -> open full PhotoEditorModal studio
    if (!forceAppendToBatch && !batchOpen && valid.length === 1 && isImageFile(valid[0]) && !isVideoFile(valid[0])) {
      const file = valid[0];
      setSelectionError(warnings.length > 0 ? warnings.join(' · ') : null);
      setFeedback(null);
      setNameError(false);
      selectedFileRef.current = file;
      setSelectedFileSizeMb(Math.round((file.size / (1024 * 1024)) * 10) / 10);
      setPreviewUrl(URL.createObjectURL(file));
      return;
    }

    // Multiple files or any video -> open BatchMediaUploadModal
    const room = Math.max(0, MAX_BATCH_FILES - (forceAppendToBatch || batchOpen ? batchItems.length : 0));
    if (room === 0) {
      setBatchFeedback(`You can upload up to ${MAX_BATCH_FILES} files in one batch.`);
      return;
    }
    const accepted = valid.slice(0, room);
    if (valid.length > room) {
      warnings.push(`Added first ${room} (max ${MAX_BATCH_FILES} per batch)`);
    }

    const nextBatchItems = accepted.map(createBatchItem);
    setSelectionError(null);
    setBatchNameError(false);
    setBatchFeedback(warnings.length > 0 ? warnings.join(' · ') : null);
    if (forceAppendToBatch || batchOpen) {
      setBatchItems((prev) => [...prev, ...nextBatchItems]);
    } else {
      setBatchItems(nextBatchItems);
    }
    setBatchOpen(true);

    // Probe video durations asynchronously for crisp badges inside the queue
    nextBatchItems.forEach((entry) => {
      if (entry.mediaType !== 'video') return;
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.muted = true;
      vid.onloadedmetadata = () => {
        if (Number.isFinite(vid.duration) && vid.duration > 0) {
          const dur = Math.round(vid.duration);
          setBatchItems((prev) =>
            prev.map((it) => (it.id === entry.id ? { ...it, durationSec: dur } : it))
          );
        }
        vid.src = '';
      };
      vid.onerror = () => {
        vid.src = '';
      };
      vid.src = entry.previewUrl;
    });
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;
    openSelectedFiles(files, false);
  };

  const handleAddMoreSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;
    openSelectedFiles(files, true);
  };

  const handleRemoveBatchItem = (id: string) => {
    setBatchItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // ignore
        }
      }
      const next = prev.filter((i) => i.id !== id);
      if (next.length === 0) {
        setBatchOpen(false);
        setBatchFeedback(null);
      }
      return next;
    });
  };

  const handleCloseBatch = () => {
    if (batchUploading) return;
    batchItems.forEach((item) => {
      try {
        URL.revokeObjectURL(item.previewUrl);
      } catch {
        // ignore
      }
    });
    setBatchItems([]);
    setBatchSharedMoment(null);
    setBatchFeedback(null);
    setBatchNameError(false);
    setBatchOpen(false);
  };

  const handleStartBatchUpload = async (onlyFailed = false) => {
    if (batchUploading) return;
    setBatchFeedback(null);
    setBatchNameError(false);

    let activeUser = user;
    if (!activeUser || !activeUser.emailVerified) {
      setBatchUploading(true);
      try {
        activeUser = await onSignIn();
      } catch {
        setBatchFeedback('Sign-in was cancelled or blocked. Please try again.');
        setBatchUploading(false);
        return;
      }
      if (!activeUser || !activeUser.emailVerified) {
        setBatchFeedback('Please verify your Google account to upload photos and videos.');
        setBatchUploading(false);
        return;
      }
    }

    const finalName = (
      guestName.trim() ||
      defaultGuestName.trim() ||
      activeUser.displayName?.trim() ||
      activeUser.email?.split('@')[0] ||
      ''
    ).slice(0, RECEPTION_PHOTO_MAX_NAME_LENGTH);

    if (!finalName) {
      setBatchNameError(true);
      setBatchUploading(false);
      return;
    }
    setGuestName(finalName);

    const queue = batchItems.filter((item) =>
      onlyFailed ? item.status === 'error' : item.status === 'pending'
    );
    if (queue.length === 0) return;

    setBatchUploading(true);
    let posted = 0;
    let driveOk = 0;
    let failed = 0;

    for (const item of queue) {
      setBatchItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, status: 'uploading', error: undefined } : it
        )
      );

      try {
        if (item.mediaType === 'video') {
          const { posterDataUrl, durationSec, mimeType } = await extractVideoPosterAndMeta(
            item.file
          );
          const result = await onUploadPhoto({
            imageData: posterDataUrl,
            caption: item.caption.trim().slice(0, RECEPTION_PHOTO_MAX_CAPTION_LENGTH),
            uploaderName: finalName,
            moment: batchSharedMoment,
            originalFile: item.file,
            mediaType: 'video',
            videoDurationSec: durationSec,
            videoMimeType: mimeType,
          });
          const hasDrive = Boolean(result && result.driveViewUrl && !result.driveError);
          if (result?.driveError) {
            setBatchItems((prev) =>
              prev.map((it) =>
                it.id === item.id
                  ? {
                      ...it,
                      status: 'done',
                      savedToDrive: false,
                      error: `Posted cover; Drive upload failed: ${result.driveError}`,
                    }
                  : it
              )
            );
          } else {
            if (hasDrive) driveOk += 1;
            setBatchItems((prev) =>
              prev.map((it) =>
                it.id === item.id
                  ? { ...it, status: 'done', savedToDrive: hasDrive, durationSec }
                  : it
              )
            );
          }
          posted += 1;
        } else {
          const compressed = await compressPhotoForGallery(item.previewUrl);
          const result = await onUploadPhoto({
            imageData: compressed,
            caption: item.caption.trim().slice(0, RECEPTION_PHOTO_MAX_CAPTION_LENGTH),
            uploaderName: finalName,
            moment: batchSharedMoment,
            originalFile: item.file,
            mediaType: 'image',
          });
          const hasDrive = Boolean(result && (result.driveViewUrl || result.uploadedOriginalToDrive));
          if (hasDrive) driveOk += 1;
          setBatchItems((prev) =>
            prev.map((it) =>
              it.id === item.id
                ? {
                    ...it,
                    status: 'done',
                    savedToDrive: hasDrive,
                    error: result?.driveError ? `Drive: ${result.driveError}` : undefined,
                  }
                : it
            )
          );
          posted += 1;
        }
      } catch (err) {
        failed += 1;
        const msg =
          err instanceof Error && err.message
            ? err.message.slice(0, 120)
            : 'Could not upload this file.';
        setBatchItems((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, status: 'error', error: msg } : it
          )
        );
      }
    }

    setBatchUploading(false);
    const parts = [`${posted} uploaded`];
    if (driveOk > 0) parts.push(`${driveOk} saved to Drive`);
    if (failed > 0) parts.push(`${failed} failed`);
    const summary = parts.join(' · ');
    setBatchFeedback(summary);
    showToast(summary, driveOk > 0, failed > 0 && posted === 0);
  };

  const handleCloseComposer = () => {
    if (uploading) return;
    selectedFileRef.current = null;
    setSelectedFileSizeMb(null);
    setSelectedMoment(null);
    setPreviewUrl(null);
    setFeedback(null);
    setNameError(false);
  };

  const handlePostToGallery = async (editedBlob: Blob | null = null, edited = false) => {
    if (!previewUrl || uploading) return;
    setFeedback(null);
    setNameError(false);

    let activeUser = user;
    if (!activeUser || !activeUser.emailVerified) {
      setUploading(true);
      try {
        activeUser = await onSignIn();
      } catch {
        setFeedback('Sign-in was cancelled or blocked. You can still save your framed photo below.');
        setUploading(false);
        return;
      }
      if (!activeUser || !activeUser.emailVerified) {
        setFeedback('Please verify your Google account to post to the gallery.');
        setUploading(false);
        return;
      }
    }

    const finalName = (
      guestName.trim() ||
      defaultGuestName.trim() ||
      activeUser.displayName?.trim() ||
      activeUser.email?.split('@')[0] ||
      'Guest'
    ).slice(0, RECEPTION_PHOTO_MAX_NAME_LENGTH);

    if (!finalName) {
      setNameError(true);
      setUploading(false);
      return;
    }

    setUploading(true);
    let tempEditedUrl: string | null = null;
    try {
      let sourceForGallery = previewUrl;
      let fileForDrive: File | null = selectedFileRef.current;

      if (edited && editedBlob) {
        tempEditedUrl = URL.createObjectURL(editedBlob);
        sourceForGallery = tempEditedUrl;
        const baseName = (selectedFileRef.current?.name || 'reception-photo').replace(/\.[^.]+$/, '');
        fileForDrive = new File([editedBlob], `${baseName}-edited.jpg`, {
          type: 'image/jpeg',
        });
      }

      const compressed = await compressPhotoForGallery(sourceForGallery);
      const result = await onUploadPhoto({
        imageData: compressed,
        caption: caption.trim().slice(0, RECEPTION_PHOTO_MAX_CAPTION_LENGTH),
        uploaderName: finalName,
        moment: selectedMoment,
        originalFile: fileForDrive,
      });
      selectedFileRef.current = null;
      setSelectedFileSizeMb(null);
      setGuestName(finalName);
      setCaption('');
      setSelectedMoment(null);
      setPreviewUrl(null);
      setFeedback(null);
      if (result && result.driveError) {
        showToast(
          `Photo posted on wall, but Drive upload failed: ${result.driveError}`,
          false,
          true
        );
      } else if (result && result.uploadedOriginalToDrive) {
        showToast(
          edited
            ? 'Edited photo saved to Google Drive & posted live!'
            : 'Full-quality photo saved to Google Drive & posted!',
          true
        );
      } else if (result && result.driveViewUrl) {
        showToast('Photo saved to Google Drive & posted on the wall!', true);
      } else {
        showToast('Your photo is live on the Reception Photo Wall!', Boolean(safeAlbumUrl));
      }
    } catch {
      setFeedback('Could not upload photo right now. Please try JPG or PNG, or try again.');
    } finally {
      if (tempEditedUrl) {
        URL.revokeObjectURL(tempEditedUrl);
      }
      setUploading(false);
    }
  };

  const handleDownloadOriginal = (
    src: string,
    photoCaption: string,
    photoGuest: string
  ) => {
    try {
      const ext = src.startsWith('data:image/webp')
        ? 'webp'
        : src.startsWith('data:image/png')
        ? 'png'
        : 'jpg';
      const a = document.createElement('a');
      a.href = src;
      a.download = buildPhotoDownloadName(photoGuest, photoCaption, ext);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Photo downloaded in its exact original aspect ratio.');
    } catch {
      showToast('Could not download this photo right now.');
    }
  };

  const handleDownloadFramed = async (
    src: string,
    photoCaption: string,
    photoGuest: string
  ) => {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const blob = await renderFramedPhotoPngBlob(src, photoCaption, photoGuest);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = buildPhotoDownloadName(photoGuest, photoCaption, 'png').replace(
        /\.png$/,
        '-polaroid.png'
      );
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setFeedback('Framed keepsake photo saved (exact aspect ratio).');
      showToast('Polaroid keepsake saved with exact aspect ratio.');
    } catch {
      setFeedback('Could not frame this photo format in your browser. Try JPG or PNG.');
    } finally {
      setExporting(false);
    }
  };

  const handleShareFramed = async (
    src: string,
    photoCaption: string,
    photoGuest: string
  ) => {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const blob = await renderFramedPhotoPngBlob(src, photoCaption, photoGuest);
      const file = new File([blob], 'rafid-dilruba-reception-photo.png', {
        type: 'image/png',
      });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function') {
        const shareData: ShareData = {
          title: 'Rafid & Dilruba — Reception Night Photo',
          text: photoCaption.trim()
            ? `${photoCaption.trim()} · 10 January 2027`
            : 'Celebrating Rafid & Dilruba · 10 January 2027',
          files: [file],
        };
        if (typeof nav.canShare === 'function' && nav.canShare(shareData)) {
          await nav.share(shareData);
          setFeedback('Shared framed keepsake photo.');
          return;
        }
      }
      await handleDownloadFramed(src, photoCaption, photoGuest);
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        await handleDownloadFramed(src, photoCaption, photoGuest);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleLikePhoto = async (photoId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!user || !user.emailVerified) {
      try {
        await onSignIn();
      } catch {
        showToast('Sign in with Google to send a heart.');
        return;
      }
    }
    if (likingMap[photoId]) return;
    setLikingMap((prev) => ({ ...prev, [photoId]: true }));
    try {
      await onReactPhoto(photoId);
    } catch {
      showToast('Could not send heart right now.');
    } finally {
      setLikingMap((prev) => {
        const next = { ...prev };
        delete next[photoId];
        return next;
      });
    }
  };

  const executeDelete = async (photoId: string, deleteFromDrive: boolean) => {
    if (!isAdmin || deletingPhotoId) return;
    setDeletingPhotoId(photoId);
    setConfirmDriveDeletePhoto(null);
    try {
      const note = await onDeletePhoto(photoId, { deleteFromDrive });
      if (lightboxPhotoId === photoId) {
        setLightboxPhotoId(null);
      }
      showToast(typeof note === 'string' && note ? note : 'Photo removed.');
    } catch {
      showToast('Could not remove photo.');
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleDelete = (photo: ReceptionPhotoItem) => {
    if (!isAdmin || deletingPhotoId) return;
    if (photo.driveFileId) {
      setConfirmDriveDeletePhoto(photo);
      return;
    }
    void executeDelete(photo.id, false);
  };

  const handleSubmitDeleteRequest = async (photoId: string) => {
    if (submittingRequest) return;
    setSubmittingRequest(true);
    try {
      await onRequestDeletePhoto(
        photoId,
        deleteReason.trim().slice(0, RECEPTION_PHOTO_MAX_REASON_LENGTH)
      );
      setRequestFormOpen(false);
      setDeleteReason('');
      showToast('Deletion request sent for admin approval.');
    } catch {
      showToast('Could not send deletion request right now.');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleDismissRequest = async (photoId: string) => {
    if (!isAdmin || deletingPhotoId) return;
    setDeletingPhotoId(photoId);
    try {
      await onDismissDeleteRequest(photoId);
      showToast('Photo kept on the wall.');
    } catch {
      showToast('Could not update request right now.');
    } finally {
      setDeletingPhotoId(null);
    }
  };

  return (
    <div
      id="photo-wall"
      onDragOver={(e) => {
        if (!isInteractive) return;
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDragOverWall(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDragOverWall(false);
        }
      }}
      onDrop={(e) => {
        if (!isInteractive) return;
        e.preventDefault();
        setIsDragOverWall(false);
        const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
        if (files.length > 0) openSelectedFiles(files, false);
      }}
      className={`relative mt-8 scroll-mt-16 rounded-2xl border-t border-[#D8B48A]/40 pt-7 text-center transition-colors ${
        isDragOverWall ? 'bg-[#FFF3E8]/90 outline-2 outline-dashed outline-[#A6264B]/60' : ''
      }`}
    >
      <div className="flex items-center justify-center gap-2 text-[#A6264B]" aria-hidden="true">
        <Camera className="h-4 w-4" />
      </div>
      <h3 className="mt-1.5 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#7A1C38]">
        Live Reception Photo Wall
      </h3>
      <p className="mx-auto mt-1.5 max-w-md font-sans text-xs sm:text-sm leading-relaxed text-[#5D4247]">
        Snap a photo or upload multiple photos &amp; videos at once—everyone can view, play, heart, and save keepsakes live.
      </p>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleFileSelected}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
      <input
        ref={batchAddMoreInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleAddMoreSelected}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Primary Action Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          tabIndex={isInteractive ? 0 : -1}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-5 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(139,30,63,0.55)] transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
        >
          <Camera className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
          <span>Snap Photo</span>
        </button>

        <button
          type="button"
          tabIndex={isInteractive ? 0 : -1}
          onClick={() => uploadInputRef.current?.click()}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white/90 px-4 py-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors duration-150 hover:border-[#A6264B]/55 hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
        >
          <ImagePlus className="h-4 w-4 text-[#A6264B]" aria-hidden="true" />
          <span>Upload Photos / Videos</span>
        </button>

        <button
          type="button"
          tabIndex={isInteractive ? 0 : -1}
          onClick={() => setAlbumOpen(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#8B1E3F]/30 bg-gradient-to-b from-[#FFFDF9] to-[#F7E8D8] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-[#691630] shadow-[0_6px_16px_-10px_rgba(122,28,56,0.45)] transition-all duration-150 hover:border-[#8B1E3F]/55 hover:from-[#FFF8EE] hover:to-[#F3DEC7] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-4 w-4 text-[#A6264B]" aria-hidden="true" />
          <span>
            View Full Album{safePhotos.length > 0 ? ` (${safePhotos.length})` : ''}
          </span>
        </button>

        <button
          type="button"
          tabIndex={isInteractive ? 0 : -1}
          onClick={() => setQrOpen(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-[#FFF9F0] px-4 py-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors duration-150 hover:border-[#A6264B]/55 hover:bg-[#F7E8D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
        >
          <QrCode className="h-4 w-4 text-[#A6264B]" aria-hidden="true" />
          <span>QR Code</span>
        </button>

        {onOpenTvMode && (
          <button
            type="button"
            tabIndex={isInteractive ? 0 : -1}
            onClick={onOpenTvMode}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#691630]/30 bg-gradient-to-r from-[#2D0E1B] to-[#56162E] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-[#FFEED8] shadow-[0_8px_18px_-8px_rgba(45,14,27,0.55)] transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <Tv className="h-4 w-4 text-[#F3D5A6]" aria-hidden="true" />
            <span>Live TV Mode</span>
          </button>
        )}

        {safeAlbumUrl && (
          isSignedIn ? (
            <a
              href={safeAlbumUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={isInteractive ? 0 : -1}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#D8B48A]/80 bg-[#FFF9F0] px-4 py-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors duration-150 hover:border-[#A6264B]/55 hover:bg-[#F7E8D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
            >
              <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span>Open Google Drive</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#8C646B]" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              tabIndex={isInteractive ? 0 : -1}
              onClick={async () => {
                try {
                  await onSignIn();
                } catch {
                  showToast('Sign in with Google to open the Drive folder.');
                }
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#D8B48A]/80 bg-[#FFF9F0] px-4 py-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors duration-150 hover:border-[#A6264B]/55 hover:bg-[#F7E8D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
            >
              <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span>Google Drive</span>
            </button>
          )
        )}
      </div>

      {safeAlbumUrl && isSignedIn && (
        <div className="mx-auto mt-3 flex max-w-md items-center gap-2 rounded-full border border-[#D8B48A]/65 bg-[#FFFDF9]/90 px-3.5 py-1.5 text-left shadow-2xs">
          <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#A6264B]" aria-hidden="true" />
          <a
            href={safeAlbumUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 truncate font-sans text-[11px] font-medium text-[#7A1C38] underline decoration-[#D8B48A] underline-offset-2 hover:text-[#A6264B]"
          >
            {safeAlbumUrl.replace(/^https:\/\//, '')}
          </a>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(safeAlbumUrl);
                setCopiedDriveLink(true);
                window.setTimeout(() => setCopiedDriveLink(false), 2000);
              } catch {
                showToast('Could not copy link — tap the Drive link directly.');
              }
            }}
            aria-label="Copy Google Drive folder link"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#D8B48A]/65 bg-white px-2.5 py-0.5 font-sans text-[10px] font-semibold text-[#7A1C38] hover:bg-[#FAF0E6]"
          >
            {copiedDriveLink ? (
              <>
                <Check className="h-3 w-3 text-[#4F6B46]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-[#A6264B]" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      )}

      {selectionError && (
        <p role="alert" className="mt-2 font-sans text-xs font-medium text-[#A6264B]">
          {selectionError}
        </p>
      )}

      {galleryToast && (
        <div
          role={toastIsError ? 'alert' : 'status'}
          aria-live={toastIsError ? 'assertive' : 'polite'}
          className={`mx-auto mt-3 inline-flex max-w-lg flex-wrap items-center justify-center gap-2 rounded-2xl border px-4 py-2 font-sans text-xs font-medium ${
            toastIsError
              ? 'border-[#B92D49]/55 bg-[#FFF5F7] text-[#8B1E3F]'
              : 'border-[#D8B48A]/70 bg-[#FFF9F0] text-[#7A1C38]'
          }`}
        >
          {toastIsError ? (
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#B92D49]" aria-hidden="true" />
          ) : (
            <Heart className="h-3.5 w-3.5 shrink-0 fill-[#A6264B] text-[#A6264B]" aria-hidden="true" />
          )}
          <span className="break-words">{galleryToast}</span>
          {toastHasDriveLink && safeAlbumUrl && isSignedIn && (
            <a
              href={safeAlbumUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline decoration-[#D8B48A] underline-offset-2 hover:text-[#A6264B]"
            >
              <span>Open Drive</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {/* Public Live Photo Gallery Grid */}
      <div className="mt-6">
        {!photosLoaded ? (
          <p className="py-6 font-sans text-xs text-[#8C646B]">
            Loading reception photos...
          </p>
        ) : safePhotos.length === 0 ? (
          <div className="mx-auto max-w-sm rounded-2xl border border-dashed border-[#D8B48A]/70 bg-[#FFFDF9]/75 px-5 py-6">
            <p className="font-serif text-lg font-medium text-[#7A1C38]">
              No photos yet
            </p>
            <p className="mt-1 font-sans text-xs text-[#6B4C52]">
              Be the first to snap a reception memory for everyone to see!
            </p>
          </div>
        ) : (
          <>
            <div className="columns-2 gap-3 sm:columns-3 sm:gap-3.5">
              {safePhotos.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={isInteractive ? 0 : -1}
                  onClick={() => setLightboxPhotoId(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setLightboxPhotoId(item.id);
                    }
                  }}
                  aria-label={`View photo by ${item.uploaderName}${item.caption ? `: ${item.caption}` : ''}`}
                  className="group mb-3 sm:mb-3.5 flex break-inside-avoid cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#D8B48A]/55 bg-[#FFFDF9] p-1.5 pb-2.5 text-left shadow-xs transition-colors duration-150 hover:border-[#A6264B]/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
                >
                  <div className="relative w-full overflow-hidden rounded-xl bg-[#2A1424]">
                    <img
                      src={item.imageData}
                      alt={
                        item.caption ||
                        `Reception ${item.mediaType === 'video' ? 'video' : 'memory'} captured by ${item.uploaderName}`
                      }
                      loading="lazy"
                      decoding="async"
                      className="block h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    {item.mediaType === 'video' && (
                      <>
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#FFE8B0]/85 bg-[#1C0B15]/70 text-[#FFE8B0] shadow-md">
                            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                          </span>
                        </span>
                        <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-full bg-[#1C0B15]/82 px-2 py-0.5 font-sans text-[10px] font-semibold tabular-nums text-[#FFE8B0]">
                          <Film className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>
                            {item.videoDurationSec
                              ? formatVideoDuration(item.videoDurationSec)
                              : 'Video'}
                          </span>
                        </span>
                      </>
                    )}
                    {item.deleteRequestedBy && (isAdmin || user?.uid === item.authorId) && (
                      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-[#2B1220]/85 px-2 py-0.5 font-sans text-[10px] font-medium text-[#FFE6B8]">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>{isAdmin ? 'Review delete' : 'Pending'}</span>
                      </span>
                    )}
                    {isSafeDriveViewUrl(item.driveViewUrl) && (
                      <span
                        title="Full-quality copy available on Google Drive"
                        className="absolute bottom-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2B1220]/75 text-[#FFE8B0]"
                      >
                        <HardDrive className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1.5 px-1">
                    <p className="min-w-0 truncate font-sans text-[11px] font-semibold text-[#692238]">
                      {item.uploaderName}
                    </p>
                    <button
                      type="button"
                      tabIndex={isInteractive ? 0 : -1}
                      onClick={(e) => void handleLikePhoto(item.id, e)}
                      aria-label={`Send a heart to ${item.uploaderName}'s photo (${item.heartCount} hearts)`}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 font-sans text-[11px] font-medium text-[#7A1C38] transition-colors hover:bg-[#FAF0E6]"
                    >
                      <Heart
                        className={`h-3 w-3 ${
                          item.heartCount > 0
                            ? 'fill-[#A6264B] text-[#A6264B]'
                            : 'text-[#8C646B]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.heartCount}</span>
                    </button>
                  </div>
                  {item.caption && (
                    <p className="mt-0.5 line-clamp-1 px-1 font-serif text-xs italic text-[#5D4247]">
                      {item.caption}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {hasMorePhotos && (
              <div className="mt-4">
                <button
                  type="button"
                  tabIndex={isInteractive ? 0 : -1}
                  onClick={onLoadMorePhotos}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/70 bg-white px-5 py-2 font-sans text-xs font-medium text-[#7A1C38] transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
                >
                  Show more photos
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Responsive Full-Viewport Photo Editor & Upload Studio (portaled to body) */}
      {previewUrl && (
        <PhotoEditorModal
          sourceUrl={previewUrl}
          originalFileSizeMb={selectedFileSizeMb}
          caption={caption}
          onCaptionChange={setCaption}
          moment={selectedMoment}
          onMomentChange={setSelectedMoment}
          guestName={guestName}
          onGuestNameChange={(val) => {
            setGuestName(val);
            setNameError(false);
          }}
          nameError={nameError}
          isSignedIn={isSignedIn}
          driveBridgeConfigured={Boolean(driveBridgeConfigured)}
          safeAlbumUrl={safeAlbumUrl}
          uploading={uploading}
          exporting={exporting}
          feedback={feedback}
          onClose={handleCloseComposer}
          onChooseAnother={() => uploadInputRef.current?.click()}
          onPost={handlePostToGallery}
          onSaveFramed={(src) => handleDownloadFramed(src, caption, guestName)}
          onShareFramed={(src) => handleShareFramed(src, caption, guestName)}
        />
      )}

      {/* Full-Size Gallery Lightbox Modal (portaled to body so it always centers in viewport) */}
      {activeLightboxPhoto &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo shared by ${activeLightboxPhoto.uploaderName}`}
          onClick={() => {
            setLightboxPhotoId(null);
            setRequestFormOpen(false);
            setDeleteReason('');
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#180A14]/82 p-4 backdrop-blur-sm select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#D8B48A]/75 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-4 sm:p-6 text-center shadow-[0_32px_80px_-14px_rgba(0,0,0,0.65)]"
          >
            <button
              type="button"
              onClick={() => {
                setLightboxPhotoId(null);
                setRequestFormOpen(false);
                setDeleteReason('');
              }}
              aria-label="Close photo view"
              className="absolute right-3.5 top-3.5 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white/95 text-[#7A1C38] shadow-xs hover:bg-white focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="mx-auto overflow-hidden rounded-2xl border border-[#D8B48A]/60 bg-[#2A1424]">
              {activeLightboxPhoto.mediaType === 'video' &&
              activeLightboxPhoto.driveFileId &&
              playingLightboxVideoId === activeLightboxPhoto.id ? (
                <iframe
                  src={buildDriveVideoPreviewUrl(activeLightboxPhoto.driveFileId)}
                  title={activeLightboxPhoto.caption || `Video by ${activeLightboxPhoto.uploaderName}`}
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  allow="autoplay; fullscreen"
                  allowFullScreen
                  className="aspect-video w-full border-0 bg-black"
                />
              ) : (
                <div className="relative">
                  <img
                    src={activeLightboxPhoto.imageData}
                    alt={
                      activeLightboxPhoto.caption ||
                      `${activeLightboxPhoto.mediaType === 'video' ? 'Video' : 'Photo'} shared by ${activeLightboxPhoto.uploaderName}`
                    }
                    className="mx-auto max-h-[58svh] w-full object-contain"
                  />
                  {activeLightboxPhoto.mediaType === 'video' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/28">
                      {activeLightboxPhoto.driveFileId ? (
                        <button
                          type="button"
                          onClick={() => setPlayingLightboxVideoId(activeLightboxPhoto.id)}
                          aria-label="Play video"
                          className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 rounded-full border border-[#FFE8B0]/85 bg-[#1C0B15]/85 px-6 font-sans text-sm font-semibold text-[#FFE8B0] shadow-lg transition-transform hover:scale-105"
                        >
                          <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                          <span>
                            Play Video
                            {activeLightboxPhoto.videoDurationSec
                              ? ` · ${formatVideoDuration(activeLightboxPhoto.videoDurationSec)}`
                              : ''}
                          </span>
                        </button>
                      ) : (
                        <span className="rounded-full bg-[#1C0B15]/82 px-4 py-2 font-sans text-xs font-medium text-[#FFE8B0]">
                          Video preview pending Drive link
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {activeLightboxPhoto.caption && (
              <p className="mt-3.5 font-serif text-xl italic font-semibold text-[#5E1128] break-words">
                &ldquo;{activeLightboxPhoto.caption}&rdquo;
              </p>
            )}
            <p className="mt-1 font-sans text-xs font-medium text-[#7A1C38]">
              Shared by {activeLightboxPhoto.uploaderName}
              {activeLightboxPhoto.createdAtMs ? (
                <span className="font-normal text-[#8C646B]">
                  {' '}· {formatPhotoTime(activeLightboxPhoto.createdAtMs)}
                </span>
              ) : null}
            </p>

            {/* Deletion Request Status Notice */}
            {activeLightboxPhoto.deleteRequestedBy &&
              (isAdmin || user?.uid === activeLightboxPhoto.authorId) && (
                <div className="mx-auto mt-3 max-w-sm rounded-2xl border border-[#D8B48A]/70 bg-[#FFF8EB] px-3.5 py-2.5 text-left font-sans text-xs text-[#692238]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#7A1C38]">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#B46E2F]" aria-hidden="true" />
                    <span>
                      {isAdmin
                        ? 'Uploader requested deletion of this photo'
                        : 'Deletion request pending admin approval'}
                    </span>
                  </p>
                  {activeLightboxPhoto.deleteRequestReason && (
                    <p className="mt-1 text-[11px] text-[#5D4247] break-words">
                      Reason: {activeLightboxPhoto.deleteRequestReason}
                    </p>
                  )}
                </div>
              )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => void handleLikePhoto(activeLightboxPhoto.id, e)}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white px-4 py-2 font-sans text-xs font-semibold text-[#7A1C38] hover:bg-[#FAF0E6]"
              >
                <Heart
                  className={`h-4 w-4 ${
                    activeLightboxPhoto.heartCount > 0
                      ? 'fill-[#A6264B] text-[#A6264B]'
                      : 'text-[#8C646B]'
                  }`}
                  aria-hidden="true"
                />
                <span>{activeLightboxPhoto.heartCount}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadOriginal(
                    activeLightboxPhoto.imageData,
                    activeLightboxPhoto.caption,
                    activeLightboxPhoto.uploaderName
                  )
                }
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white px-4 py-2 font-sans text-xs font-semibold text-[#7A1C38] hover:bg-[#FAF0E6]"
              >
                <ImageDown className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>{activeLightboxPhoto.mediaType === 'video' ? 'Save Cover' : 'Download Photo'}</span>
              </button>

              {activeLightboxPhoto.mediaType !== 'video' && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() =>
                    void handleDownloadFramed(
                      activeLightboxPhoto.imageData,
                      activeLightboxPhoto.caption,
                      activeLightboxPhoto.uploaderName
                    )
                  }
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2 font-sans text-xs font-semibold text-white shadow-xs hover:scale-[1.01] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                  <span>{exporting ? 'Framing...' : 'Save Polaroid'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={exporting}
                onClick={() =>
                  void handleShareFramed(
                    activeLightboxPhoto.imageData,
                    activeLightboxPhoto.caption,
                    activeLightboxPhoto.uploaderName
                  )
                }
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white px-4 py-2 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-60"
              >
                <Share2 className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Share</span>
              </button>

              {activeLightboxDriveUrl && (
                isSignedIn ? (
                  <a
                    href={activeLightboxDriveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-[#FFF9F0] px-4 py-2 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#F7E8D8]"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span>
                      {isSafeDriveViewUrl(activeLightboxPhoto.driveViewUrl)
                        ? 'Open in Drive'
                        : 'Drive Folder'}
                    </span>
                    <ExternalLink className="h-3 w-3 text-[#8C646B]" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onSignIn();
                      } catch {
                        showToast('Sign in with Google to open the Drive folder.');
                      }
                    }}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-[#FFF9F0] px-4 py-2 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#F7E8D8]"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span>Sign in for Drive</span>
                  </button>
                )
              )}

              {isAdmin && (
                <button
                  type="button"
                  disabled={deletingPhotoId === activeLightboxPhoto.id}
                  onClick={() => handleDelete(activeLightboxPhoto)}
                  aria-label="Delete photo"
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white px-3.5 py-2 font-sans text-xs font-medium text-[#A6264B] hover:bg-[#FDF0F3] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {activeLightboxPhoto.deleteRequestedBy ? 'Approve & Delete' : 'Delete'}
                  </span>
                </button>
              )}

              {isAdmin && activeLightboxPhoto.deleteRequestedBy && (
                <button
                  type="button"
                  disabled={deletingPhotoId === activeLightboxPhoto.id}
                  onClick={() => void handleDismissRequest(activeLightboxPhoto.id)}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white px-3.5 py-2 font-sans text-xs font-medium text-[#5D4247] hover:bg-[#FAF0E6] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5 text-[#7A1C38]" aria-hidden="true" />
                  <span>Keep Photo</span>
                </button>
              )}

              {!isAdmin &&
                user?.emailVerified &&
                user.uid === activeLightboxPhoto.authorId &&
                !activeLightboxPhoto.deleteRequestedBy &&
                !requestFormOpen && (
                  <button
                    type="button"
                    onClick={() => setRequestFormOpen(true)}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white px-3.5 py-2 font-sans text-xs font-medium text-[#A6264B] hover:bg-[#FDF0F3]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Request Delete</span>
                  </button>
                )}
            </div>

            {/* Inline Uploader Deletion Request Form (Requires Admin Approval) */}
            {!isAdmin &&
              user?.emailVerified &&
              user.uid === activeLightboxPhoto.authorId &&
              !activeLightboxPhoto.deleteRequestedBy &&
              requestFormOpen && (
                <div className="mx-auto mt-3.5 max-w-sm rounded-2xl border border-[#D8B48A]/65 bg-white/95 p-3.5 text-left">
                  <label
                    htmlFor="photo-delete-reason"
                    className="block font-sans text-xs font-semibold text-[#7A1C38]"
                  >
                    Request deletion (admin approval required)
                  </label>
                  <input
                    id="photo-delete-reason"
                    type="text"
                    maxLength={RECEPTION_PHOTO_MAX_REASON_LENGTH}
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    placeholder="Optional note (e.g. uploaded wrong photo)"
                    className="mt-1.5 w-full select-text rounded-xl border border-[#D8B48A]/65 bg-white px-3 py-2 font-sans text-xs text-[#4E3439] placeholder:text-[#9C7D83] focus:border-[#A6264B] focus:outline-none focus:ring-2 focus:ring-[#A6264B]/20"
                  />
                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={submittingRequest}
                      onClick={() => {
                        setRequestFormOpen(false);
                        setDeleteReason('');
                      }}
                      className="cursor-pointer rounded-xl px-3 py-1.5 font-sans text-xs font-medium text-[#6B4C52] hover:bg-[#FAF0E6]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submittingRequest}
                      onClick={() => void handleSubmitDeleteRequest(activeLightboxPhoto.id)}
                      className="cursor-pointer rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3.5 py-1.5 font-sans text-xs font-semibold text-white hover:scale-[1.01] disabled:opacity-60"
                    >
                      {submittingRequest ? 'Sending...' : 'Send Request'}
                    </button>
                  </div>
                </div>
              )}
          </div>
        </div>,
        document.body
      )}

      {/* Explicit Admin Confirmation Modal for Deleting a Google Drive-Linked Photo */}
      {confirmDriveDeletePhoto &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm removing photo from wall and Google Drive"
          onClick={() => setConfirmDriveDeletePhoto(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#180A14]/78 p-4 backdrop-blur-xs select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-[#D8B48A]/80 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-5 text-center shadow-[0_28px_70px_-14px_rgba(0,0,0,0.62)]"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FDF0F3] text-[#A6264B]">
              <HardDrive className="h-5 w-5" aria-hidden="true" />
            </div>
            <h4 className="mt-3 font-serif text-xl font-semibold text-[#7A1C38]">
              Also delete from Google Drive?
            </h4>
            <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#5D4247]">
              This photo has a copy linked on Google Drive. Choose whether to remove it from the Photo Wall only or also delete the file from Google Drive.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={Boolean(deletingPhotoId)}
                onClick={() => void executeDelete(confirmDriveDeletePhoto.id, true)}
                className="min-h-[42px] w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2 font-sans text-xs font-semibold text-white hover:scale-[1.01] disabled:opacity-60"
              >
                Remove from Wall &amp; Google Drive
              </button>
              <button
                type="button"
                disabled={Boolean(deletingPhotoId)}
                onClick={() => void executeDelete(confirmDriveDeletePhoto.id, false)}
                className="min-h-[40px] w-full cursor-pointer rounded-xl border border-[#D8B48A]/75 bg-white px-4 py-2 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-60"
              >
                Remove from Wall Only
              </button>
              <button
                type="button"
                onClick={() => setConfirmDriveDeletePhoto(null)}
                className="min-h-[38px] w-full cursor-pointer rounded-xl px-4 py-1.5 font-sans text-xs font-medium text-[#6B4C52] hover:bg-[#FAF0E6]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Batch Multi-Photo & Video Upload Studio */}
      <BatchMediaUploadModal
        open={batchOpen}
        items={batchItems}
        guestName={guestName}
        nameError={batchNameError}
        sharedMoment={batchSharedMoment}
        uploading={batchUploading}
        isSignedIn={isSignedIn}
        driveBridgeConfigured={Boolean(driveBridgeConfigured)}
        safeAlbumUrl={safeAlbumUrl}
        feedback={batchFeedback}
        maxBatchCount={MAX_BATCH_FILES}
        onGuestNameChange={(val) => {
          setGuestName(val);
          setBatchNameError(false);
        }}
        onSharedMomentChange={setBatchSharedMoment}
        onItemCaptionChange={(id, cap) =>
          setBatchItems((prev) =>
            prev.map((it) => (it.id === id ? { ...it, caption: cap } : it))
          )
        }
        onRemoveItem={handleRemoveBatchItem}
        onAddMore={() => batchAddMoreInputRef.current?.click()}
        onStartUpload={handleStartBatchUpload}
        onClose={handleCloseBatch}
      />

      {/* Offline QR Code & Printable Table Card Modal */}
      <PhotoWallQrModal open={qrOpen} onClose={() => setQrOpen(false)} />

      {/* Editorial Full Wedding Album Modal */}
      <FullAlbumModal
        open={albumOpen}
        photos={safePhotos}
        hasMorePhotos={hasMorePhotos}
        safeAlbumUrl={safeAlbumUrl}
        isSignedIn={isSignedIn}
        isAdmin={isAdmin}
        user={user}
        exporting={exporting}
        onClose={() => setAlbumOpen(false)}
        onLoadMorePhotos={onLoadMorePhotos}
        onLikePhoto={handleLikePhoto}
        onSavePhotoAiMeta={onSavePhotoAiMeta}
        onDownloadOriginal={(photo) =>
          handleDownloadOriginal(photo.imageData, photo.caption, photo.uploaderName)
        }
        onSaveFramed={(photo) =>
          handleDownloadFramed(photo.imageData, photo.caption, photo.uploaderName)
        }
        onShareFramed={(photo) =>
          handleShareFramed(photo.imageData, photo.caption, photo.uploaderName)
        }
        onSignIn={onSignIn}
        onOpenTvMode={onOpenTvMode}
        onSignInForDrive={async () => {
          try {
            await onSignIn();
          } catch {
            showToast('Sign in with Google to open the Drive folder.');
          }
        }}
      />
    </div>
  );
};
