import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  Heart,
  ImagePlus,
  QrCode,
  Share2,
  Trash2,
  Upload,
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
}

interface ReceptionPhotoWallProps {
  isInteractive: boolean;
  sharedAlbumUrl: string;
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
    originalFile?: File | null;
  }) => Promise<{ uploadedOriginalToDrive?: boolean; driveViewUrl?: string; driveError?: string } | void>;
  onReactPhoto: (photoId: string) => Promise<void>;
  onDeletePhoto: (
    photoId: string,
    options?: { deleteFromDrive?: boolean }
  ) => Promise<string | void>;
  onRequestDeletePhoto: (photoId: string, reason: string) => Promise<void>;
  onDismissDeleteRequest: (photoId: string) => Promise<void>;
  onSignIn: () => Promise<User | null>;
}

const MAX_SOURCE_FILE_BYTES = 25 * 1024 * 1024;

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

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.25,
    80,
    width * 0.5,
    height * 0.5,
    width * 0.95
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

  const photoX = 82;
  const photoY = 82;
  const photoW = width - 164;
  const photoH = 858;
  const photoRadius = 20;

  ctx.save();
  traceRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.fillStyle = '#2A1424';
  ctx.fill();
  ctx.clip();

  const targetRatio = photoW / photoH;
  const srcRatio = srcW / srcH;
  let drawW = photoW;
  let drawH = photoH;
  let drawX = photoX;
  let drawY = photoY;

  if (srcRatio > targetRatio) {
    drawH = photoH;
    drawW = photoH * srcRatio;
    drawX = photoX - (drawW - photoW) / 2;
  } else {
    drawW = photoW;
    drawH = photoW / srcRatio;
    drawY = photoY - (drawH - photoH) / 2;
  }
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  const edgeWash = ctx.createLinearGradient(0, photoY + photoH - 120, 0, photoY + photoH);
  edgeWash.addColorStop(0, 'rgba(28, 12, 22, 0)');
  edgeWash.addColorStop(1, 'rgba(28, 12, 22, 0.22)');
  ctx.fillStyle = edgeWash;
  ctx.fillRect(photoX, photoY + photoH - 120, photoW, 120);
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

  drawVectorHeart(ctx, width / 2, 1004, 21, '#A6264B');
  drawTrackedText(ctx, 'Rafid', width / 2 - heartGap, 1022, rafidTracking, 'right');
  drawTrackedText(ctx, 'Dilruba', width / 2 + heartGap, 1022, dilrubaTracking, 'left');

  const cleanCaption = caption.trim();
  const cleanGuest = guestName.trim();
  let nextY = 1072;

  if (cleanCaption) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5E1128';
    ctx.font = 'italic 600 36px "Cormorant Garamond", Georgia, serif';
    const captionLines = wrapLines(ctx, `“${cleanCaption}”`, width - 190, 2);
    captionLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, nextY + idx * 44);
    });
    nextY += captionLines.length * 44 + 8;
  }

  if (cleanGuest) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8C5B62';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Captured by ${cleanGuest}`, width / 2, Math.max(nextY, 1110));
  }

  ctx.strokeStyle = 'rgba(201, 152, 112, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 220, 1202);
  ctx.lineTo(width / 2 + 220, 1202);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A1C38';
  ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Wedding Reception  ·  10 January 2027', width / 2, 1244);

  ctx.fillStyle = '#5D4247';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Officer's Club, Bailey Road (Ground Floor)", width / 2, 1280);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export photo'));
    }, 'image/png');
  });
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
  onSignIn,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const selectedFileRef = useRef<File | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFileSizeMb, setSelectedFileSizeMb] = useState<number | null>(null);
  const [copiedDriveLink, setCopiedDriveLink] = useState(false);
  const [caption, setCaption] = useState('');
  const [guestName, setGuestName] = useState(
    defaultGuestName.slice(0, RECEPTION_PHOTO_MAX_NAME_LENGTH)
  );
  const [exporting, setExporting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [galleryToast, setGalleryToast] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [confirmDriveDeletePhoto, setConfirmDriveDeletePhoto] =
    useState<ReceptionPhotoItem | null>(null);
  const [requestFormOpen, setRequestFormOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [likingMap, setLikingMap] = useState<Record<string, boolean>>({});
  const [nameError, setNameError] = useState(false);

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

  const [toastHasDriveLink, setToastHasDriveLink] = useState(false);

  const showToast = (msg: string, withDriveLink = false) => {
    setGalleryToast(msg);
    setToastHasDriveLink(withDriveLink);
    window.setTimeout(() => {
      setGalleryToast((prev) => {
        if (prev === msg) {
          setToastHasDriveLink(false);
          return null;
        }
        return prev;
      });
    }, withDriveLink ? 5200 : 3200);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setSelectionError('Please choose an image file.');
      return;
    }
    if (file.size > MAX_SOURCE_FILE_BYTES) {
      setSelectionError('Please choose a photo smaller than 25 MB.');
      return;
    }

    setSelectionError(null);
    setFeedback(null);
    setNameError(false);
    selectedFileRef.current = file;
    setSelectedFileSizeMb(Math.round((file.size / (1024 * 1024)) * 10) / 10);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
  };

  const handleCloseComposer = () => {
    if (uploading) return;
    selectedFileRef.current = null;
    setSelectedFileSizeMb(null);
    setPreviewUrl(null);
    setFeedback(null);
    setNameError(false);
  };

  const handlePostToGallery = async () => {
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
    try {
      const compressed = await compressPhotoForGallery(previewUrl);
      const originalFile = selectedFileRef.current;
      const result = await onUploadPhoto({
        imageData: compressed,
        caption: caption.trim().slice(0, RECEPTION_PHOTO_MAX_CAPTION_LENGTH),
        uploaderName: finalName,
        originalFile,
      });
      selectedFileRef.current = null;
      setSelectedFileSizeMb(null);
      setGuestName(finalName);
      setCaption('');
      setPreviewUrl(null);
      setFeedback(null);
      if (result && result.uploadedOriginalToDrive) {
        showToast('Full-quality original saved to Google Drive & preview posted!', true);
      } else {
        showToast('Your photo is live on the Reception Photo Wall!', Boolean(safeAlbumUrl));
      }
    } catch {
      setFeedback('Could not upload photo right now. Please try JPG or PNG, or try again.');
    } finally {
      setUploading(false);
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
      a.download = 'rafid-dilruba-reception-photo.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setFeedback('Framed keepsake photo saved.');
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
      className="relative mt-8 scroll-mt-16 border-t border-[#D8B48A]/40 pt-7 text-center"
    >
      <div className="flex items-center justify-center gap-2 text-[#A6264B]" aria-hidden="true">
        <Camera className="h-4 w-4" />
      </div>
      <h3 className="mt-1.5 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#7A1C38]">
        Live Reception Photo Wall
      </h3>
      <p className="mx-auto mt-1.5 max-w-md font-sans text-xs sm:text-sm leading-relaxed text-[#5D4247]">
        Snap a moment or upload from your gallery—everyone can view, heart, and download framed keepsakes live.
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
        accept="image/*"
        onChange={handleFileSelected}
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
          <span>Upload Photo</span>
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
          role="status"
          aria-live="polite"
          className="mx-auto mt-3 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#D8B48A]/70 bg-[#FFF9F0] px-4 py-1.5 font-sans text-xs font-medium text-[#7A1C38]"
        >
          <Heart className="h-3.5 w-3.5 shrink-0 fill-[#A6264B] text-[#A6264B]" aria-hidden="true" />
          <span>{galleryToast}</span>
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5">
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
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#D8B48A]/55 bg-[#FFFDF9] p-1.5 pb-2.5 text-left shadow-[0_8px_22px_-12px_rgba(122,28,56,0.22)] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#A6264B]/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#2A1424]">
                    <img
                      src={item.imageData}
                      alt={item.caption || `Reception memory captured by ${item.uploaderName}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {item.deleteRequestedBy && (isAdmin || user?.uid === item.authorId) && (
                      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-[#2B1220]/85 px-2 py-0.5 font-sans text-[10px] font-medium text-[#FFE6B8] backdrop-blur-xs">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>{isAdmin ? 'Review delete' : 'Pending'}</span>
                      </span>
                    )}
                    {isSafeDriveViewUrl(item.driveViewUrl) && (
                      <span
                        title="Full-quality copy available on Google Drive"
                        className="absolute bottom-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2B1220]/75 text-[#FFE8B0] backdrop-blur-xs"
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

      {/* Polaroid Composer Modal (Post Live + Save/Share Locally) */}
      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preview and post reception photo"
          onClick={handleCloseComposer}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#23101C]/72 p-4 backdrop-blur-xs select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92svh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D8B48A]/80 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-5 sm:p-6 text-center shadow-[0_28px_70px_-14px_rgba(32,10,20,0.62)]"
          >
            <button
              type="button"
              disabled={uploading}
              onClick={handleCloseComposer}
              aria-label="Close photo preview"
              className="absolute right-3.5 top-3.5 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white/95 text-[#7A1C38] shadow-xs transition-colors hover:bg-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <p className="font-sans text-xs font-semibold tracking-[0.12em] text-[#A6264B]">
              Share to Reception Photo Wall
            </p>

            {/* Polaroid Preview Card */}
            <div className="mx-auto mt-3 rounded-2xl border border-[#D8B48A]/70 bg-[#FFFDF9] p-3 pb-4 shadow-[0_14px_32px_-14px_rgba(122,28,56,0.28)]">
              <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-xl border border-[#D8B48A]/50 bg-[#2A1424]">
                <img
                  src={previewUrl}
                  alt="Your reception night photo preview"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="mt-3 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 font-serif text-2xl sm:text-[1.75rem] italic font-semibold leading-tight text-[#7A1C38]">
                <span className="text-right tracking-[0.14em] mr-[-0.12em]">
                  Rafid
                </span>
                <span className="inline-flex items-center justify-center pt-0.5">
                  <Heart
                    className="h-4 w-4 fill-[#A6264B] text-[#A6264B]"
                    aria-hidden="true"
                  />
                </span>
                <span className="text-left tracking-[0.02em]">
                  Dilruba
                </span>
              </div>

              {caption.trim() && (
                <p className="mt-1.5 font-serif text-base italic font-medium text-[#5E1128] break-words">
                  &ldquo;{caption.trim()}&rdquo;
                </p>
              )}
              {guestName.trim() && (
                <p className="mt-1 font-sans text-[11px] font-medium text-[#8C5B62]">
                  Captured by {guestName.trim()}
                </p>
              )}
            </div>

            {/* Editable Caption & Name */}
            <div className="mt-4 space-y-2.5 text-left">
              <div>
                <label
                  htmlFor="photo-wall-caption"
                  className="block font-sans text-[11px] font-medium text-[#692238]"
                >
                  Caption (optional)
                </label>
                <input
                  id="photo-wall-caption"
                  type="text"
                  maxLength={RECEPTION_PHOTO_MAX_CAPTION_LENGTH}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="A favorite moment from tonight..."
                  className="mt-1 w-full select-text rounded-xl border border-[#D8B48A]/65 bg-white px-3 py-2 font-sans text-xs sm:text-sm text-[#4E3439] placeholder:text-[#9C7D83] focus:border-[#A6264B] focus:outline-none focus:ring-2 focus:ring-[#A6264B]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="photo-wall-guest"
                  className="block font-sans text-[11px] font-medium text-[#692238]"
                >
                  Your name
                </label>
                <input
                  id="photo-wall-guest"
                  type="text"
                  maxLength={RECEPTION_PHOTO_MAX_NAME_LENGTH}
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    setNameError(false);
                  }}
                  placeholder="e.g. Nadia & Tariq"
                  className="mt-1 w-full select-text rounded-xl border border-[#D8B48A]/65 bg-white px-3 py-2 font-sans text-xs sm:text-sm text-[#4E3439] placeholder:text-[#9C7D83] focus:border-[#A6264B] focus:outline-none focus:ring-2 focus:ring-[#A6264B]/20"
                />
                {nameError && (
                  <p className="mt-1 font-sans text-[11px] font-medium text-[#A6264B]">
                    Please enter your name before posting.
                  </p>
                )}
              </div>
            </div>

            {/* Primary Upload Button (Seamless 1-tap sign-in + post for guests!) */}
            <button
              type="button"
              disabled={uploading || exporting}
              onClick={() => void handlePostToGallery()}
              className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-[0_10px_22px_-8px_rgba(139,30,63,0.5)] transition-transform hover:scale-[1.01] active:scale-95 disabled:cursor-wait disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
            >
              <Upload className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
              <span>
                {uploading
                  ? 'Posting photo...'
                  : user?.emailVerified
                  ? 'Post to Public Photo Wall'
                  : 'Sign in with Google & Post'}
              </span>
            </button>
            <p className="mt-1.5 font-sans text-[11px] leading-snug text-[#6B4C52]">
              {isAdmin
                ? `Website shows a fast compressed preview${
                    selectedFileSizeMb ? ` · original (${selectedFileSizeMb} MB) uploads full quality when Drive is connected.` : ' · full original goes straight to Drive when connected.'
                  }`
                : 'A fast compressed preview appears live on the gallery wall.'}
              {safeAlbumUrl && isSignedIn && (
                <>
                  {' '}
                  <a
                    href={safeAlbumUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#7A1C38] underline decoration-[#D8B48A] underline-offset-2 hover:text-[#A6264B]"
                  >
                    Open Google Drive
                  </a>
                </>
              )}
            </p>

            {/* Secondary Keepsake Download & Share */}
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={exporting || uploading}
                onClick={() => void handleDownloadFramed(previewUrl, caption, guestName)}
                className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-3 py-2 font-sans text-xs font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>{exporting ? 'Framing...' : 'Save Framed'}</span>
              </button>
              <button
                type="button"
                disabled={exporting || uploading}
                onClick={() => void handleShareFramed(previewUrl, caption, guestName)}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-3.5 py-2 font-sans text-xs font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] disabled:opacity-60 whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Share</span>
              </button>
            </div>

            <button
              type="button"
              disabled={uploading}
              onClick={() => uploadInputRef.current?.click()}
              className="mt-2.5 cursor-pointer font-sans text-xs font-medium text-[#7A1C38] underline decoration-[#D8B48A] underline-offset-4 hover:text-[#A6264B]"
            >
              Choose another photo
            </button>

            {feedback && (
              <p role="status" aria-live="polite" className="mt-2 font-sans text-xs font-medium text-[#7A1C38]">
                {feedback}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Full-Size Gallery Lightbox Modal */}
      {activeLightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo shared by ${activeLightboxPhoto.uploaderName}`}
          onClick={() => {
            setLightboxPhotoId(null);
            setRequestFormOpen(false);
            setDeleteReason('');
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180A14]/82 p-4 backdrop-blur-sm select-none"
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
              <img
                src={activeLightboxPhoto.imageData}
                alt={
                  activeLightboxPhoto.caption ||
                  `Photo shared by ${activeLightboxPhoto.uploaderName}`
                }
                className="mx-auto max-h-[58svh] w-full object-contain"
              />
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
        </div>
      )}

      {/* Explicit Admin Confirmation Modal for Deleting a Google Drive-Linked Photo */}
      {confirmDriveDeletePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm removing photo from wall and Google Drive"
          onClick={() => setConfirmDriveDeletePhoto(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#180A14]/78 p-4 backdrop-blur-xs select-none"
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
        </div>
      )}

      {/* Offline QR Code & Printable Table Card Modal */}
      <PhotoWallQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};
