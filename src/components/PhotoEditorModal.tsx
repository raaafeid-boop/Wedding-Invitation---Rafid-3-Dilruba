import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Crop,
  Download,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  RECEPTION_PHOTO_MAX_CAPTION_LENGTH,
  RECEPTION_PHOTO_MAX_NAME_LENGTH,
} from '../firebase';
import {
  CROP_ASPECT_OPTIONS,
  DEFAULT_PHOTO_EDIT_STATE,
  PHOTO_FILTER_PRESETS,
  generateFilterThumbnails,
  hasPhotoEdits,
  loadEditableImage,
  renderEditedPhotoBlob,
  renderEditedPhotoToCanvas,
  type FilterPresetId,
  type PhotoEditState,
} from '../utils/photoEditor';
import { ALBUM_MOMENTS, type AlbumMomentId } from '../utils/albumCurator';

type EditorTab = 'post' | 'crop' | 'filters' | 'adjust';

interface PhotoEditorModalProps {
  sourceUrl: string;
  originalFileSizeMb: number | null;
  caption: string;
  onCaptionChange: (value: string) => void;
  moment?: AlbumMomentId | null;
  onMomentChange?: (value: AlbumMomentId | null) => void;
  guestName: string;
  onGuestNameChange: (value: string) => void;
  nameError: boolean;
  isSignedIn: boolean;
  driveBridgeConfigured: boolean;
  safeAlbumUrl: string;
  uploading: boolean;
  exporting: boolean;
  feedback: string | null;
  onClose: () => void;
  onChooseAnother: () => void;
  onPost: (editedBlob: Blob | null, edited: boolean) => Promise<void>;
  onSaveFramed: (sourceForFrame: string) => Promise<void>;
  onShareFramed: (sourceForFrame: string) => Promise<void>;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  onReset: () => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  onReset,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between gap-2 text-xs">
      <button
        type="button"
        onClick={onReset}
        title={`Reset ${label}`}
        className="cursor-pointer font-sans font-medium text-[#5D4247] hover:text-[#7A1C38]"
      >
        {label}
      </button>
      <span className="font-sans text-[11px] font-medium tabular-nums text-[#7A1C38]">
        {value > 0 && min < 0 ? `+${value}` : value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#EBD9C8] accent-[#8B1E3F]"
    />
  </div>
);

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  sourceUrl,
  originalFileSizeMb,
  caption,
  onCaptionChange,
  moment = null,
  onMomentChange,
  guestName,
  onGuestNameChange,
  nameError,
  isSignedIn,
  driveBridgeConfigured,
  safeAlbumUrl,
  uploading,
  exporting,
  feedback,
  onClose,
  onChooseAnother,
  onPost,
  onSaveFramed,
  onShareFramed,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('post');
  const [desktopTab, setDesktopTab] = useState<'crop' | 'filters' | 'adjust'>('crop');
  const [editState, setEditState] = useState<PhotoEditState>(DEFAULT_PHOTO_EDIT_STATE);
  const [history, setHistory] = useState<PhotoEditState[]>([]);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filterThumbs, setFilterThumbs] = useState<Record<FilterPresetId, string> | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewFrameRef = useRef<HTMLDivElement>(null);
  const panMetaRef = useRef<{ outW: number; outH: number; maxPanX: number; maxPanY: number }>({
    outW: 1,
    outH: 1,
    maxPanX: 0,
    maxPanY: 0,
  });
  const dragStartRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const lastStateSnapshotRef = useRef<PhotoEditState>(DEFAULT_PHOTO_EDIT_STATE);

  const isEdited = useMemo(() => hasPhotoEdits(editState), [editState]);

  // Reset editor state cleanly when a different photo is selected
  useEffect(() => {
    setEditState(DEFAULT_PHOTO_EDIT_STATE);
    setHistory([]);
    setShowOriginal(false);
    setLoadError(null);
    setLoadedImg(null);
    setFilterThumbs(null);
    lastStateSnapshotRef.current = DEFAULT_PHOTO_EDIT_STATE;

    let cancelled = false;
    loadEditableImage(sourceUrl)
      .then((img) => {
        if (cancelled) return;
        setLoadedImg(img);
        try {
          setFilterThumbs(generateFilterThumbnails(img, DEFAULT_PHOTO_EDIT_STATE));
        } catch {
          // Filter thumbnails are optional; main editor still works
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Could not load this image format in your browser. Try JPG or PNG.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceUrl]);

  // Lock background page scroll while modal is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, uploading]);

  // Re-render live preview canvas whenever image or edit state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg) return;
    try {
      const meta = renderEditedPhotoToCanvas(canvas, loadedImg, editState, 1080, showOriginal);
      panMetaRef.current = meta;
    } catch {
      // Ignore transient canvas errors
    }
  }, [loadedImg, editState, showOriginal]);

  const commitChange = useCallback(
    (updater: (prev: PhotoEditState) => PhotoEditState, recordUndo = true) => {
      setEditState((prev) => {
        const next = updater(prev);
        if (recordUndo && JSON.stringify(prev) !== JSON.stringify(next)) {
          setHistory((h) => [...h.slice(-19), prev]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((prevHistory) => {
      if (prevHistory.length === 0) return prevHistory;
      const previous = prevHistory[prevHistory.length - 1];
      setEditState(previous);
      return prevHistory.slice(0, -1);
    });
  }, []);

  const handleReset = useCallback(() => {
    if (!hasPhotoEdits(editState)) return;
    setHistory((h) => [...h.slice(-19), editState]);
    setEditState(DEFAULT_PHOTO_EDIT_STATE);
    setShowOriginal(false);
  }, [editState]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImg || uploading) return;
    const { maxPanX, maxPanY } = panMetaRef.current;
    if (maxPanX < 2 && maxPanY < 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastStateSnapshotRef.current = editState;
    dragStartRef.current = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      startPanX: editState.panX,
      startPanY: editState.panY,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    const canvas = canvasRef.current;
    if (!start || start.pointerId !== e.pointerId || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const { outW, outH, maxPanX, maxPanY } = panMetaRef.current;
    const dxCanvas = (e.clientX - start.clientX) * (outW / rect.width);
    const dyCanvas = (e.clientY - start.clientY) * (outH / rect.height);

    const nextPanX =
      maxPanX > 0.5 ? Math.max(-1, Math.min(1, start.startPanX + dxCanvas / maxPanX)) : 0;
    const nextPanY =
      maxPanY > 0.5 ? Math.max(-1, Math.min(1, start.startPanY + dyCanvas / maxPanY)) : 0;

    setEditState((prev) => ({
      ...prev,
      panX: nextPanX,
      panY: nextPanY,
    }));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    dragStartRef.current = null;
    setIsDragging(false);
    if (
      Math.abs(lastStateSnapshotRef.current.panX - editState.panX) > 0.01 ||
      Math.abs(lastStateSnapshotRef.current.panY - editState.panY) > 0.01
    ) {
      setHistory((h) => [...h.slice(-19), lastStateSnapshotRef.current]);
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!loadedImg || uploading) return;
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setEditState((prev) => {
      const nextZoom = Math.max(1, Math.min(3, Math.round((prev.zoom + delta) * 20) / 20));
      if (nextZoom === prev.zoom) return prev;
      return {
        ...prev,
        zoom: nextZoom,
        panX: nextZoom === 1 ? 0 : prev.panX,
        panY: nextZoom === 1 ? 0 : prev.panY,
      };
    });
  };

  const handlePrimaryPost = async () => {
    if (uploading || exporting) return;
    if (!loadedImg || !isEdited) {
      await onPost(null, false);
      return;
    }
    const editedBlob = await renderEditedPhotoBlob(loadedImg, editState, 2048, 0.9);
    await onPost(editedBlob, true);
  };

  const buildCurrentPreviewDataUrl = async (): Promise<string> => {
    if (!loadedImg || !isEdited) return sourceUrl;
    const blob = await renderEditedPhotoBlob(loadedImg, editState, 1440, 0.92);
    return URL.createObjectURL(blob);
  };

  const handleSaveClick = async () => {
    if (exporting || uploading) return;
    const url = await buildCurrentPreviewDataUrl();
    try {
      await onSaveFramed(url);
    } finally {
      if (url !== sourceUrl) URL.revokeObjectURL(url);
    }
  };

  const handleShareClick = async () => {
    if (exporting || uploading) return;
    const url = await buildCurrentPreviewDataUrl();
    try {
      await onShareFramed(url);
    } finally {
      if (url !== sourceUrl) URL.revokeObjectURL(url);
    }
  };

  const showCropGrid = isDragging || activeTab === 'crop' || desktopTab === 'crop';
  const activeFilterDef = PHOTO_FILTER_PRESETS.find((p) => p.id === editState.filter);

  const renderCropPanel = () => (
    <div className="space-y-3.5 text-left">
      <div>
        <p className="mb-1.5 font-sans text-[11px] font-semibold text-[#692238]">
          Rotate &amp; Flip
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() =>
              commitChange((s) => ({
                ...s,
                rotation: (s.rotation + 270) % 360,
                panX: 0,
                panY: 0,
              }))
            }
            className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-[#D8B48A]/65 bg-white text-[10px] font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Left</span>
          </button>
          <button
            type="button"
            onClick={() =>
              commitChange((s) => ({
                ...s,
                rotation: (s.rotation + 90) % 360,
                panX: 0,
                panY: 0,
              }))
            }
            className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-[#D8B48A]/65 bg-white text-[10px] font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Right</span>
          </button>
          <button
            type="button"
            onClick={() => commitChange((s) => ({ ...s, flipX: !s.flipX }))}
            aria-pressed={editState.flipX}
            className={`flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border text-[10px] font-medium transition-colors ${
              editState.flipX
                ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                : 'border-[#D8B48A]/65 bg-white text-[#7A1C38] hover:bg-[#FAF0E6]'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Flip H</span>
          </button>
          <button
            type="button"
            onClick={() => commitChange((s) => ({ ...s, flipY: !s.flipY }))}
            aria-pressed={editState.flipY}
            className={`flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border text-[10px] font-medium transition-colors ${
              editState.flipY
                ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                : 'border-[#D8B48A]/65 bg-white text-[#7A1C38] hover:bg-[#FAF0E6]'
            }`}
          >
            <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Flip V</span>
          </button>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="font-sans text-[11px] font-semibold text-[#692238]">
            Crop Ratio
          </p>
          {(Math.abs(editState.panX) > 0.02 || Math.abs(editState.panY) > 0.02) && (
            <button
              type="button"
              onClick={() => commitChange((s) => ({ ...s, panX: 0, panY: 0 }))}
              className="cursor-pointer font-sans text-[11px] font-medium text-[#A6264B] underline underline-offset-2"
            >
              Center
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {CROP_ASPECT_OPTIONS.map((opt) => {
            const active = editState.aspect === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  commitChange((s) => ({
                    ...s,
                    aspect: opt.id,
                    panX: 0,
                    panY: 0,
                  }))
                }
                className={`min-h-[38px] cursor-pointer rounded-xl border px-2 font-sans text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                    : 'border-[#D8B48A]/65 bg-white text-[#7A1C38] hover:bg-[#FAF0E6]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <SliderRow
        label="Zoom"
        value={Math.round(editState.zoom * 100)}
        min={100}
        max={300}
        step={5}
        unit="%"
        onChange={(v) =>
          commitChange(
            (s) => ({
              ...s,
              zoom: v / 100,
              panX: v === 100 ? 0 : s.panX,
              panY: v === 100 ? 0 : s.panY,
            }),
            false
          )
        }
        onReset={() => commitChange((s) => ({ ...s, zoom: 1, panX: 0, panY: 0 }))}
      />

      <SliderRow
        label="Straighten"
        value={editState.straighten}
        min={-30}
        max={30}
        step={1}
        unit="°"
        onChange={(v) => commitChange((s) => ({ ...s, straighten: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, straighten: 0 }))}
      />
    </div>
  );

  const renderFiltersPanel = () => (
    <div className="space-y-3 text-left">
      <div className="flex gap-2 overflow-x-auto pb-1.5 [scrollbar-width:thin]">
        {PHOTO_FILTER_PRESETS.map((preset) => {
          const active = editState.filter === preset.id;
          const thumbSrc = filterThumbs?.[preset.id];
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() =>
                commitChange((s) => ({
                  ...s,
                  filter: preset.id,
                  filterIntensity: preset.id === 'original' ? 100 : s.filterIntensity || 100,
                }))
              }
              className="group flex shrink-0 cursor-pointer flex-col items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
            >
              <div
                className={`h-16 w-16 overflow-hidden rounded-xl border-2 bg-[#23101C] transition-transform group-hover:scale-[1.03] ${
                  active ? 'border-[#8B1E3F] shadow-sm' : 'border-transparent'
                }`}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={preset.label}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-[#E6D0C0]">
                    {preset.label.slice(0, 2)}
                  </div>
                )}
              </div>
              <span
                className={`font-sans text-[11px] whitespace-nowrap ${
                  active ? 'font-semibold text-[#7A1C38]' : 'font-medium text-[#6B4C52]'
                }`}
              >
                {preset.label}
              </span>
            </button>
          );
        })}
      </div>

      {editState.filter !== 'original' && activeFilterDef && (
        <SliderRow
          label={`${activeFilterDef.label} Strength`}
          value={editState.filterIntensity}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => commitChange((s) => ({ ...s, filterIntensity: v }), false)}
          onReset={() => commitChange((s) => ({ ...s, filterIntensity: 100 }))}
        />
      )}
    </div>
  );

  const renderAdjustPanel = () => (
    <div className="space-y-2.5 text-left">
      <SliderRow
        label="Brightness"
        value={editState.brightness}
        min={-50}
        max={50}
        onChange={(v) => commitChange((s) => ({ ...s, brightness: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, brightness: 0 }))}
      />
      <SliderRow
        label="Contrast"
        value={editState.contrast}
        min={-50}
        max={50}
        onChange={(v) => commitChange((s) => ({ ...s, contrast: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, contrast: 0 }))}
      />
      <SliderRow
        label="Saturation"
        value={editState.saturation}
        min={-100}
        max={100}
        onChange={(v) => commitChange((s) => ({ ...s, saturation: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, saturation: 0 }))}
      />
      <SliderRow
        label="Warmth"
        value={editState.warmth}
        min={-50}
        max={50}
        onChange={(v) => commitChange((s) => ({ ...s, warmth: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, warmth: 0 }))}
      />
      <SliderRow
        label="Fade"
        value={editState.fade}
        min={0}
        max={60}
        onChange={(v) => commitChange((s) => ({ ...s, fade: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, fade: 0 }))}
      />
      <SliderRow
        label="Vignette"
        value={editState.vignette}
        min={0}
        max={100}
        onChange={(v) => commitChange((s) => ({ ...s, vignette: v }), false)}
        onReset={() => commitChange((s) => ({ ...s, vignette: 0 }))}
      />
    </div>
  );

  const renderDetailsInputs = () => (
    <div className="space-y-2 text-left">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <label
            htmlFor="editor-photo-caption"
            className="block font-sans text-[11px] font-medium text-[#692238]"
          >
            Your description / caption (optional)
          </label>
          <input
            id="editor-photo-caption"
            type="text"
            maxLength={RECEPTION_PHOTO_MAX_CAPTION_LENGTH}
            value={caption}
            onChange={(e) => onCaptionChange(e.target.value)}
            placeholder="Describe this moment in your own words..."
            className="mt-1 w-full select-text rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-2 font-sans text-sm sm:text-xs text-[#4E3439] placeholder:text-[#9C7D83] focus:border-[#A6264B] focus:outline-none focus:ring-2 focus:ring-[#A6264B]/20"
          />
        </div>
        <div>
          <label
            htmlFor="editor-photo-name"
            className="block font-sans text-[11px] font-medium text-[#692238]"
          >
            Your name
          </label>
          <input
            id="editor-photo-name"
            type="text"
            maxLength={RECEPTION_PHOTO_MAX_NAME_LENGTH}
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
            placeholder="e.g. Nadia & Tariq"
            className="mt-1 w-full select-text rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-2 font-sans text-sm sm:text-xs text-[#4E3439] placeholder:text-[#9C7D83] focus:border-[#A6264B] focus:outline-none focus:ring-2 focus:ring-[#A6264B]/20"
          />
          {nameError && (
            <p className="mt-0.5 font-sans text-[11px] font-medium text-[#A6264B]">
              Please enter your name before posting.
            </p>
          )}
        </div>
      </div>

      {onMomentChange && (
        <div>
          <span className="block font-sans text-[11px] font-medium text-[#692238]">
            Album moment (optional)
          </span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ALBUM_MOMENTS.map((m) => {
              const selected = moment === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onMomentChange(selected ? null : m.id)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium transition-colors ${
                    selected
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
      )}
    </div>
  );

  const renderPrimaryActions = () => (
    <div className="space-y-2">
      <button
        type="button"
        disabled={uploading || exporting || Boolean(loadError)}
        onClick={() => void handlePrimaryPost()}
        className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2.5 font-sans text-sm font-semibold text-white shadow-[0_10px_22px_-8px_rgba(139,30,63,0.48)] transition-transform hover:scale-[1.01] active:scale-[0.98] disabled:cursor-wait disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
      >
        <Upload className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
        <span>
          {uploading
            ? driveBridgeConfigured
              ? 'Uploading to Wall & Drive...'
              : 'Posting photo...'
            : isSignedIn
            ? driveBridgeConfigured
              ? 'Post & Save to Drive'
              : 'Post to Photo Wall'
            : 'Sign in with Google & Post'}
        </span>
      </button>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={exporting || uploading || Boolean(loadError)}
          onClick={() => void handleSaveClick()}
          className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D8B48A]/70 bg-white px-2.5 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-55 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
          <span>{exporting ? 'Framing...' : 'Save Framed'}</span>
        </button>
        <button
          type="button"
          disabled={exporting || uploading || Boolean(loadError)}
          onClick={() => void handleShareClick()}
          className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-55 whitespace-nowrap"
        >
          <Share2 className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
          <span>Share</span>
        </button>
        <button
          type="button"
          disabled={uploading}
          onClick={onChooseAnother}
          aria-label="Choose another photo"
          className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-2.5 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-55 whitespace-nowrap"
        >
          <ImagePlus className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
          <span>Replace</span>
        </button>
      </div>

      <p className="text-center font-sans text-[11px] leading-snug text-[#6B4C52]">
        {driveBridgeConfigured
          ? isEdited
            ? 'Your edited photo posts live & automatically saves to Google Drive.'
            : `Posts live & automatically saves${originalFileSizeMb ? ` (${originalFileSizeMb} MB)` : ''} to Google Drive.`
          : 'Posts live on the Photo Wall.'}
        {safeAlbumUrl && isSignedIn && (
          <>
            {' '}
            <a
              href={safeAlbumUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#7A1C38] underline decoration-[#D8B48A] underline-offset-2 hover:text-[#A6264B]"
            >
              Drive folder
            </a>
          </>
        )}
      </p>

      {feedback && (
        <p role="status" aria-live="polite" className="text-center font-sans text-xs font-medium text-[#A6264B]">
          {feedback}
        </p>
      )}
    </div>
  );

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit and share reception photo"
      onClick={() => {
        if (!uploading) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#180A14]/82 backdrop-blur-xs select-none sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FFFDF9] text-[#4E3439] shadow-[0_32px_80px_-14px_rgba(0,0,0,0.68)] sm:h-[min(92dvh,820px)] sm:max-w-5xl sm:rounded-3xl sm:border sm:border-[#D8B48A]/75"
      >
        {/* Top Bar */}
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#D8B48A]/45 bg-[#FDF7F0] px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              aria-label="Close photo editor"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <h3 className="truncate font-serif text-lg sm:text-xl font-semibold text-[#7A1C38]">
              Edit &amp; Share Photo
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isEdited && (
              <button
                type="button"
                onPointerDown={() => setShowOriginal(true)}
                onPointerUp={() => setShowOriginal(false)}
                onPointerLeave={() => setShowOriginal(false)}
                onPointerCancel={() => setShowOriginal(false)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full border border-[#D8B48A]/70 bg-white px-3 py-1 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                title="Hold to compare with original"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{showOriginal ? 'Original' : 'Compare'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={history.length === 0 || uploading}
              onClick={handleUndo}
              aria-label="Undo last edit"
              className="inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center gap-1 rounded-full border border-[#D8B48A]/70 bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              disabled={!isEdited || uploading}
              onClick={handleReset}
              className="inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-[#D8B48A]/70 bg-white px-3 py-1 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Main Studio Area */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Interactive Live Preview Canvas */}
          <div
            ref={previewFrameRef}
            onWheel={handleWheelZoom}
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#1D0C16] p-3 sm:p-5"
          >
            {loadError ? (
              <p className="max-w-xs text-center font-sans text-sm text-[#FFE6EE]">
                {loadError}
              </p>
            ) : (
              <div className="relative flex max-h-full max-w-full items-center justify-center">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className={`max-h-[42dvh] max-w-full rounded-xl shadow-[0_18px_50px_-10px_rgba(0,0,0,0.65)] lg:max-h-[calc(min(92dvh,820px)-120px)] ${
                    panMetaRef.current.maxPanX > 2 || panMetaRef.current.maxPanY > 2
                      ? isDragging
                        ? 'cursor-grabbing touch-none'
                        : 'cursor-grab touch-none'
                      : ''
                  }`}
                />
                {/* Crisp Rule-of-Thirds Overlay while Cropping / Dragging */}
                {showCropGrid && loadedImg && !showOriginal && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border border-white/45"
                  >
                    <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
                    <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
                    <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
                    <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
                  </div>
                )}
              </div>
            )}

            {showOriginal && (
              <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 font-sans text-xs font-medium text-white backdrop-blur-xs">
                Original
              </span>
            )}

            {loadedImg && (editState.zoom > 1.02 || editState.aspect !== 'original') && (
              <span className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 font-sans text-[11px] text-white/90 backdrop-blur-xs sm:inline">
                Drag photo to reposition · Scroll to zoom
              </span>
            )}
          </div>

          {/* DESKTOP Right Studio Column (always-visible posting dock + editing tabs) */}
          <aside className="hidden lg:flex lg:w-[372px] lg:shrink-0 lg:flex-col lg:border-l lg:border-[#D8B48A]/45 lg:bg-[#FFFDF9]">
            <div className="grid shrink-0 grid-cols-3 border-b border-[#D8B48A]/40 bg-[#FDF7F0] p-1.5 gap-1">
              {(
                [
                  { id: 'crop', label: 'Crop', icon: Crop },
                  { id: 'filters', label: 'Filters', icon: Sparkles },
                  { id: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = desktopTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDesktopTab(id)}
                    className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl font-sans text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#7A1C38] shadow-xs'
                        : 'text-[#6B4C52] hover:bg-white/60 hover:text-[#7A1C38]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {desktopTab === 'crop' && renderCropPanel()}
              {desktopTab === 'filters' && renderFiltersPanel()}
              {desktopTab === 'adjust' && renderAdjustPanel()}
            </div>

            <div className="shrink-0 space-y-3 border-t border-[#D8B48A]/45 bg-[#FDF7F0] p-4">
              {renderDetailsInputs()}
              {renderPrimaryActions()}
            </div>
          </aside>

          {/* MOBILE / TABLET Bottom Studio Sheet */}
          <div className="flex shrink-0 flex-col border-t border-[#D8B48A]/50 bg-[#FFFDF9] lg:hidden">
            {/* Compact Tab Selector */}
            <div className="grid shrink-0 grid-cols-4 gap-1 border-b border-[#D8B48A]/35 bg-[#FDF7F0] px-2 py-1.5">
              {(
                [
                  { id: 'post', label: 'Post', icon: Upload },
                  { id: 'crop', label: 'Crop', icon: Crop },
                  { id: 'filters', label: 'Filters', icon: Sparkles },
                  { id: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex min-h-[42px] cursor-pointer items-center justify-center gap-1 rounded-xl font-sans text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#7A1C38] shadow-xs'
                        : 'text-[#6B4C52] hover:bg-white/60'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Tab Body */}
            <div className="max-h-[28dvh] overflow-y-auto px-3.5 py-3">
              {activeTab === 'post' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        commitChange((s) => ({
                          ...s,
                          rotation: (s.rotation + 270) % 360,
                          panX: 0,
                          panY: 0,
                        }))
                      }
                      className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#D8B48A]/65 bg-white text-xs font-medium text-[#7A1C38]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Rotate L</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitChange((s) => ({
                          ...s,
                          rotation: (s.rotation + 90) % 360,
                          panX: 0,
                          panY: 0,
                        }))
                      }
                      className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#D8B48A]/65 bg-white text-xs font-medium text-[#7A1C38]"
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Rotate R</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => commitChange((s) => ({ ...s, flipX: !s.flipX }))}
                      className={`inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border text-xs font-medium ${
                        editState.flipX
                          ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                          : 'border-[#D8B48A]/65 bg-white text-[#7A1C38]'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Flip</span>
                    </button>
                  </div>
                  {renderDetailsInputs()}
                </div>
              )}
              {activeTab === 'crop' && renderCropPanel()}
              {activeTab === 'filters' && renderFiltersPanel()}
              {activeTab === 'adjust' && renderAdjustPanel()}
            </div>

            {/* Pinned Mobile Thumb CTA */}
            <div className="shrink-0 border-t border-[#D8B48A]/45 bg-[#FDF7F0] px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
              {renderPrimaryActions()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
