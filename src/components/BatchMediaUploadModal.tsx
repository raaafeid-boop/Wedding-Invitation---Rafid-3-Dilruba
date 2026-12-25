import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  HardDrive,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  RECEPTION_PHOTO_MAX_CAPTION_LENGTH,
  RECEPTION_PHOTO_MAX_NAME_LENGTH,
} from '../firebase';
import { ALBUM_MOMENTS, type AlbumMomentId } from '../utils/albumCurator';
import { formatVideoDuration } from '../utils/videoMedia';
import { MAX_BRIDGE_VIDEO_BYTES } from '../utils/driveBridge';

export type BatchItemStatus = 'pending' | 'uploading' | 'done' | 'error';

export interface BatchMediaItem {
  id: string;
  file: File;
  mediaType: 'image' | 'video';
  previewUrl: string;
  caption: string;
  sizeMb: number;
  durationSec?: number;
  status: BatchItemStatus;
  error?: string;
  savedToDrive?: boolean;
}

interface BatchMediaUploadModalProps {
  open: boolean;
  items: BatchMediaItem[];
  guestName: string;
  nameError: boolean;
  sharedMoment: AlbumMomentId | null;
  uploading: boolean;
  isSignedIn: boolean;
  driveBridgeConfigured: boolean;
  safeAlbumUrl: string;
  feedback: string | null;
  maxBatchCount: number;
  onGuestNameChange: (val: string) => void;
  onSharedMomentChange: (val: AlbumMomentId | null) => void;
  onItemCaptionChange: (id: string, caption: string) => void;
  onRemoveItem: (id: string) => void;
  onAddMore: () => void;
  onStartUpload: (onlyFailed?: boolean) => Promise<void>;
  onClose: () => void;
}

export const BatchMediaUploadModal: React.FC<BatchMediaUploadModalProps> = ({
  open,
  items,
  guestName,
  nameError,
  sharedMoment,
  uploading,
  isSignedIn,
  driveBridgeConfigured,
  feedback,
  maxBatchCount,
  onGuestNameChange,
  onSharedMomentChange,
  onItemCaptionChange,
  onRemoveItem,
  onAddMore,
  onStartUpload,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open || items.length === 0) return null;

  const doneCount = items.filter((i) => i.status === 'done').length;
  const errorCount = items.filter((i) => i.status === 'error').length;
  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const videoCount = items.filter((i) => i.mediaType === 'video').length;
  const imageCount = items.length - videoCount;
  const allFinished = !uploading && doneCount > 0 && pendingCount === 0 && errorCount === 0;
  const progressPct =
    items.length > 0 ? Math.round(((doneCount + errorCount) / items.length) * 100) : 0;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upload multiple photos and videos"
      className="fixed inset-0 z-[108] flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#FDF7F0] text-[#4E3439]"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#D8B48A]/50 bg-[#FFFDF9] px-3.5 py-2.5 sm:px-5">
        <div className="min-w-0">
          <h3 className="truncate font-serif text-lg sm:text-xl font-semibold text-[#7A1C38]">
            Upload Photos &amp; Videos
          </h3>
          <p className="truncate font-sans text-[11px] tabular-nums text-[#7E5D63]">
            {imageCount > 0 ? `${imageCount} photo${imageCount === 1 ? '' : 's'}` : ''}
            {imageCount > 0 && videoCount > 0 ? ' · ' : ''}
            {videoCount > 0 ? `${videoCount} video${videoCount === 1 ? '' : 's'}` : ''}
            {uploading ? ` · ${doneCount + errorCount}/${items.length} processed` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!uploading && items.length < maxBatchCount && !allFinished && (
            <button
              type="button"
              onClick={onAddMore}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-[#D8B48A]/75 bg-white px-3 font-sans text-xs font-semibold text-[#7A1C38] hover:bg-[#FAF0E6] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span>Add More</span>
            </button>
          )}
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close batch upload"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/70 bg-white text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-45"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Progress Bar when uploading or finished */}
      {(uploading || doneCount > 0 || errorCount > 0) && (
        <div className="h-1.5 w-full shrink-0 bg-[#EFE2D4]" aria-hidden="true">
          <div
            className="h-full bg-gradient-to-r from-[#8B1E3F] to-[#D8B48A] transition-[width] duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Single Smooth Scrollable Body */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] px-3 py-4 sm:px-6"
      >
        <div className="mx-auto max-w-4xl space-y-4 pb-6">
          {/* Shared Uploader Details */}
          <section className="space-y-3 rounded-2xl border border-[#D8B48A]/55 bg-[#FFFDF9] p-3.5 sm:p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="text-left">
                <label
                  htmlFor="batch-guest-name"
                  className="block font-sans text-xs font-semibold text-[#7A1C38]"
                >
                  Your name <span className="text-[#A6264B]">*</span>
                </label>
                <input
                  id="batch-guest-name"
                  type="text"
                  maxLength={RECEPTION_PHOTO_MAX_NAME_LENGTH}
                  value={guestName}
                  disabled={uploading}
                  onChange={(e) => onGuestNameChange(e.target.value)}
                  placeholder="Enter your name"
                  className={`mt-1 min-h-[40px] w-full rounded-xl border bg-white px-3 font-sans text-sm sm:text-xs text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none disabled:opacity-60 ${
                    nameError ? 'border-[#B92D49]' : 'border-[#D8B48A]/70'
                  }`}
                />
                {nameError && (
                  <p className="mt-1 font-sans text-[11px] font-medium text-[#B92D49]">
                    Please enter your name to post.
                  </p>
                )}
              </div>

              <div className="text-left">
                <p className="font-sans text-xs font-semibold text-[#7A1C38]">
                  Album moment <span className="font-normal text-[#8C646B]">(optional, applies to all)</span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ALBUM_MOMENTS.map((m) => {
                    const active = sharedMoment === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={uploading}
                        onClick={() => onSharedMomentChange(active ? null : m.id)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium transition-colors disabled:opacity-60 ${
                          active
                            ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                            : 'border-[#D8B48A]/65 bg-white text-[#692238] hover:bg-[#FAF0E6]'
                        }`}
                      >
                        {m.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {driveBridgeConfigured && (
              <p className="flex items-center gap-1.5 font-sans text-[11px] text-[#6B4C52]">
                <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#A6264B]" aria-hidden="true" />
                <span>
                  Photos and videos (up to 18 MB per video) save automatically to Google Drive.
                </span>
              </p>
            )}

            {!isSignedIn && (
              <p className="font-sans text-[11px] font-medium text-[#7A1C38]">
                You will be prompted to sign in with Google when you tap Upload All.
              </p>
            )}

            {feedback && (
              <p
                role="status"
                className="rounded-xl border border-[#D8B48A]/65 bg-[#FFF8EE] px-3 py-2 font-sans text-xs font-medium text-[#692238]"
              >
                {feedback}
              </p>
            )}
          </section>

          {/* Media Queue Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const isVideo = item.mediaType === 'video';
              const oversizedVideo = isVideo && item.file.size > MAX_BRIDGE_VIDEO_BYTES;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-[#FFFDF9] p-2 text-left transition-colors ${
                    item.status === 'done'
                      ? 'border-[#5D8054]/55'
                      : item.status === 'error'
                      ? 'border-[#B92D49]/60'
                      : 'border-[#D8B48A]/55'
                  }`}
                >
                  <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl bg-[#1F0D18]">
                    {isVideo ? (
                      <video
                        src={item.previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    )}

                    {/* Type & duration badge */}
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 font-sans text-[10px] font-medium text-[#FFE8B0]">
                      {isVideo ? (
                        <>
                          <Film className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>
                            {item.durationSec ? formatVideoDuration(item.durationSec) : 'Video'}
                          </span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>Photo</span>
                        </>
                      )}
                    </span>

                    {/* Remove button (when not uploading / not done) */}
                    {!uploading && item.status !== 'done' && (
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="absolute right-1.5 top-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white hover:bg-[#8B1E3F]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {/* Status overlay */}
                    {item.status !== 'pending' && (
                      <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-sans text-[10px] font-semibold shadow-sm ${
                            item.status === 'done'
                              ? 'bg-[#2E5E28]/92 text-white'
                              : item.status === 'error'
                              ? 'bg-[#8B1E3F]/95 text-white'
                              : 'bg-black/80 text-[#FFE8B0]'
                          }`}
                        >
                          {item.status === 'uploading' && (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              <span>Uploading...</span>
                            </>
                          )}
                          {item.status === 'done' && (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>{item.savedToDrive ? 'Posted & in Drive' : 'Posted'}</span>
                            </>
                          )}
                          {item.status === 'error' && (
                            <>
                              <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              <span>Failed</span>
                            </>
                          )}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-2 space-y-1 px-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate font-sans text-[11px] font-medium text-[#5D4247]">
                        {item.file.name}
                      </p>
                      <span className="shrink-0 font-sans text-[10px] tabular-nums text-[#8C646B]">
                        {item.sizeMb.toFixed(1)} MB
                      </span>
                    </div>

                    {oversizedVideo && item.status === 'pending' && (
                      <p className="font-sans text-[10px] font-medium text-[#B92D49]">
                        Exceeds 18 MB Drive limit — consider trimming or removing.
                      </p>
                    )}

                    {item.error && (
                      <p className="font-sans text-[10px] leading-snug text-[#B92D49]">
                        {item.error}
                      </p>
                    )}

                    <input
                      type="text"
                      maxLength={RECEPTION_PHOTO_MAX_CAPTION_LENGTH}
                      value={item.caption}
                      disabled={uploading || item.status === 'done'}
                      onChange={(e) => onItemCaptionChange(item.id, e.target.value)}
                      placeholder="Optional caption..."
                      aria-label={`Caption for ${item.file.name}`}
                      className="min-h-[34px] w-full rounded-lg border border-[#D8B48A]/55 bg-white px-2.5 font-sans text-xs text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action Footer */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#D8B48A]/50 bg-[#FFFDF9] px-3.5 py-3 sm:px-5">
        <p className="font-sans text-xs tabular-nums text-[#6B4C52]">
          {allFinished
            ? `All ${doneCount} uploaded!`
            : uploading
            ? `Uploading ${doneCount + errorCount + 1} of ${items.length}...`
            : `${items.length} / ${maxBatchCount} selected`}
        </p>

        <div className="flex items-center gap-2">
          {!uploading && !allFinished && errorCount > 0 && pendingCount === 0 && (
            <button
              type="button"
              onClick={() => void onStartUpload(true)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#8B1E3F]/40 bg-white px-4 font-sans text-xs font-semibold text-[#7A1C38] hover:bg-[#FAF0E6]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry Failed ({errorCount})</span>
            </button>
          )}

          {allFinished ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-6 font-sans text-xs sm:text-sm font-semibold text-white"
            >
              <CheckCircle2 className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
              <span>Done</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={uploading || pendingCount === 0}
              onClick={() => void onStartUpload(false)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-5 font-sans text-xs sm:text-sm font-semibold text-white shadow-sm transition-transform active:scale-95 disabled:opacity-55"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#FFE8B0]" aria-hidden="true" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
                  <span>Upload All ({pendingCount})</span>
                </>
              )}
            </button>
          )}
        </div>
      </footer>
    </div>,
    document.body
  );
};
