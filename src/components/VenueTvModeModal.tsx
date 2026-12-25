import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Film,
  Heart,
  Maximize2,
  Minimize2,
  Mic,
  Pause,
  Play,
  QrCode,
  Shuffle,
  Sparkles,
  Tv,
  MessageSquareHeart,
  X,
} from 'lucide-react';
import type { ReceptionPhotoItem } from './ReceptionPhotoWall';
import type { SharedBlessing } from './ShowerOfBlessings';
import { ALBUM_MOMENT_MAP } from '../utils/albumCurator';
import { isSafeStoredPhotoData } from '../utils/photoCompression';
import { formatVideoDuration } from '../utils/videoMedia';
import { formatAudioDuration, isSafeVoiceNoteDataUrl } from '../utils/voiceNote';

interface VenueTvModeModalProps {
  open: boolean;
  photos: ReceptionPhotoItem[];
  wishes: SharedBlessing[];
  onClose: () => void;
}

const PUBLIC_PHOTO_WALL_QR_URL =
  'https://raaafeid-boop.github.io/Wedding-Invitation---Rafid-3-Dilruba/#photo-wall';

interface SlideTransitionPreset {
  name: string;
  initial: Record<string, string | number>;
  animate: Record<string, string | number>;
  exit: Record<string, string | number>;
  duration: number;
}

const TV_TRANSITIONS: SlideTransitionPreset[] = [
  {
    name: 'crossfade',
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    duration: 1.0,
  },
  {
    name: 'ken-burns-in',
    initial: { opacity: 0, scale: 1.08 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.96 },
    duration: 1.15,
  },
  {
    name: 'ken-burns-out',
    initial: { opacity: 0, scale: 0.9 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 1.08 },
    duration: 1.15,
  },
  {
    name: 'silk-left',
    initial: { opacity: 0, x: 90 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -90 },
    duration: 0.95,
  },
  {
    name: 'silk-right',
    initial: { opacity: 0, x: -90 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 90 },
    duration: 0.95,
  },
  {
    name: 'float-up',
    initial: { opacity: 0, y: 72, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -56, scale: 1.02 },
    duration: 1.0,
  },
  {
    name: 'float-down',
    initial: { opacity: 0, y: -72, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: 56, scale: 1.02 },
    duration: 1.0,
  },
  {
    name: 'iris-bloom',
    initial: { opacity: 0, clipPath: 'circle(0% at 50% 50%)', scale: 1.05 },
    animate: { opacity: 1, clipPath: 'circle(100% at 50% 50%)', scale: 1 },
    exit: { opacity: 0, clipPath: 'circle(0% at 50% 50%)', scale: 0.97 },
    duration: 1.05,
  },
  {
    name: 'curtain-horizontal',
    initial: { opacity: 0, clipPath: 'inset(0% 50% 0% 50%)' },
    animate: { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' },
    exit: { opacity: 0, clipPath: 'inset(0% 50% 0% 50%)' },
    duration: 0.95,
  },
  {
    name: 'curtain-vertical',
    initial: { opacity: 0, clipPath: 'inset(50% 0% 50% 0%)' },
    animate: { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' },
    exit: { opacity: 0, clipPath: 'inset(50% 0% 50% 0%)' },
    duration: 0.95,
  },
  {
    name: 'wipe-left',
    initial: { opacity: 0.25, clipPath: 'inset(0% 0% 0% 100%)' },
    animate: { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' },
    exit: { opacity: 0, clipPath: 'inset(0% 100% 0% 0%)' },
    duration: 0.95,
  },
  {
    name: 'diagonal-reveal',
    initial: { opacity: 0, clipPath: 'polygon(0 0, 0 0, 0 100%, 0 100%)' },
    animate: { opacity: 1, clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)' },
    exit: { opacity: 0, scale: 0.97 },
    duration: 1.0,
  },
  {
    name: 'polaroid-tilt',
    initial: { opacity: 0, rotate: -4, scale: 0.9, y: 24 },
    animate: { opacity: 1, rotate: 0, scale: 1, y: 0 },
    exit: { opacity: 0, rotate: 4, scale: 0.9, y: -24 },
    duration: 1.0,
  },
  {
    name: 'soft-blur',
    initial: { opacity: 0, filter: 'blur(18px)', scale: 1.06 },
    animate: { opacity: 1, filter: 'blur(0px)', scale: 1 },
    exit: { opacity: 0, filter: 'blur(18px)', scale: 0.96 },
    duration: 1.05,
  },
  {
    name: 'golden-swirl',
    initial: { opacity: 0, rotate: 3, scale: 1.08 },
    animate: { opacity: 1, rotate: 0, scale: 1 },
    exit: { opacity: 0, rotate: -3, scale: 0.94 },
    duration: 1.05,
  },
  {
    name: 'diamond-expand',
    initial: { opacity: 0, clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)' },
    animate: { opacity: 1, clipPath: 'polygon(50% -25%, 125% 50%, 50% 125%, -25% 50%)' },
    exit: { opacity: 0, scale: 1.05 },
    duration: 1.05,
  },
];

function pickNextTransition(prevIndex: number): number {
  if (TV_TRANSITIONS.length <= 1) return 0;
  let next = Math.floor(Math.random() * TV_TRANSITIONS.length);
  if (next === prevIndex) {
    next = (next + 1 + Math.floor(Math.random() * (TV_TRANSITIONS.length - 1))) % TV_TRANSITIONS.length;
  }
  return next;
}

interface LiveToast {
  id: string;
  kind: 'blessing' | 'voice' | 'photo';
  title: string;
  subtitle: string;
}

const SLIDE_INTERVAL_OPTIONS = [5000, 8000, 12000] as const;

export const VenueTvModeModal: React.FC<VenueTvModeModalProps> = ({
  open,
  photos,
  wishes,
  onClose,
}) => {
  const safePhotos = useMemo(
    () => photos.filter((p) => isSafeStoredPhotoData(p.imageData)),
    [photos]
  );

  const [isPlaying, setIsPlaying] = useState(true);
  const [shuffled, setShuffled] = useState(false);
  const [intervalMs, setIntervalMs] = useState<number>(8000);
  const [slideIndex, setSlideIndex] = useState(0);
  const [transitionIndex, setTransitionIndex] = useState(() =>
    Math.floor(Math.random() * TV_TRANSITIONS.length)
  );
  const [showQr, setShowQr] = useState(true);
  const [showTicker, setShowTicker] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [clockText, setClockText] = useState<string>('');
  const [liveToast, setLiveToast] = useState<LiveToast | null>(null);
  const [featuredWishIdx, setFeaturedWishIdx] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);
  const seenWishIdsRef = useRef<Set<string>>(new Set());
  const seenPhotoIdsRef = useRef<Set<string>>(new Set());

  const deck = useMemo(() => {
    if (!shuffled || safePhotos.length <= 1) return safePhotos;
    const copy = [...safePhotos];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 2654435761) % (i + 1);
      const swap = Math.abs(j);
      const tmp = copy[i];
      copy[i] = copy[swap];
      copy[swap] = tmp;
    }
    return copy;
  }, [safePhotos, shuffled]);

  useEffect(() => {
    if (deck.length > 0 && slideIndex >= deck.length) {
      setSlideIndex(0);
    }
  }, [deck.length, slideIndex]);

  // Body scroll lock when TV Mode is active
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Generate crisp QR code for table scanning
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(PUBLIC_PHOTO_WALL_QR_URL, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#5E1128',
        light: '#FFFDF9',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Live venue clock
  useEffect(() => {
    if (!open) return;
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(id);
  }, [open]);

  // Track fullscreen changes
  useEffect(() => {
    if (!open) return;
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [open]);

  // Auto-fade controls for clean projector view
  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3200);
  }, []);

  useEffect(() => {
    if (!open) return;
    wakeControls();
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, [open, wakeControls]);

  const queueToast = useCallback((toast: LiveToast) => {
    setLiveToast(toast);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setLiveToast(null);
      toastTimerRef.current = null;
    }, 6000);
  }, []);

  // Detect brand-new live blessings & photos arriving while TV Mode is open
  useEffect(() => {
    if (!open) {
      hydratedRef.current = false;
      seenWishIdsRef.current.clear();
      seenPhotoIdsRef.current.clear();
      setLiveToast(null);
      return;
    }

    if (!hydratedRef.current) {
      hydratedRef.current = true;
      wishes.forEach((w) => seenWishIdsRef.current.add(w.id));
      safePhotos.forEach((p) => seenPhotoIdsRef.current.add(p.id));
      return;
    }

    const newWish = wishes.find((w) => !seenWishIdsRef.current.has(w.id));
    wishes.forEach((w) => seenWishIdsRef.current.add(w.id));
    if (newWish) {
      const hasVoice = isSafeVoiceNoteDataUrl(newWish.audioData);
      queueToast({
        id: `wish-${newWish.id}`,
        kind: hasVoice ? 'voice' : 'blessing',
        title: hasVoice
          ? `New Voice Wish from ${newWish.sender || 'Guest'}`
          : `New Blessing from ${newWish.sender || 'Guest'}`,
        subtitle: newWish.text,
      });
    }

    const newPhoto = safePhotos.find((p) => !seenPhotoIdsRef.current.has(p.id));
    safePhotos.forEach((p) => seenPhotoIdsRef.current.add(p.id));
    if (newPhoto) {
      queueToast({
        id: `photo-${newPhoto.id}`,
        kind: 'photo',
        title: `New ${newPhoto.mediaType === 'video' ? 'Video' : 'Photo'} by ${newPhoto.uploaderName}`,
        subtitle: newPhoto.caption || 'Just added to the live wedding wall',
      });
      // Jump slideshow gently to newly uploaded photo if playing
      const newIdx = deck.findIndex((p) => p.id === newPhoto.id);
      if (newIdx >= 0 && isPlaying) {
        setTransitionIndex((prev) => pickNextTransition(prev));
        setSlideIndex(newIdx);
      }
    }
  }, [open, wishes, safePhotos, deck, isPlaying, queueToast]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const stepNext = useCallback(() => {
    if (deck.length <= 1) return;
    setTransitionIndex((prev) => pickNextTransition(prev));
    setSlideIndex((prev) => (prev + 1) % deck.length);
  }, [deck.length]);

  const stepPrev = useCallback(() => {
    if (deck.length <= 1) return;
    setTransitionIndex((prev) => pickNextTransition(prev));
    setSlideIndex((prev) => (prev - 1 + deck.length) % deck.length);
  }, [deck.length]);

  // Automatic slideshow playback
  useEffect(() => {
    if (!open || !isPlaying || deck.length <= 1) return;
    const timer = window.setInterval(stepNext, intervalMs);
    return () => window.clearInterval(timer);
  }, [open, isPlaying, deck.length, intervalMs, stepNext]);

  // Ambient blessing cycling when no photos uploaded yet
  useEffect(() => {
    if (!open || deck.length > 0 || wishes.length <= 1) return;
    const timer = window.setInterval(() => {
      setFeaturedWishIdx((prev) => (prev + 1) % wishes.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [open, deck.length, wishes.length]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (rootRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted browsers/iframes
    }
  }, []);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      wakeControls();
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight') {
        stepNext();
      } else if (e.key === 'ArrowLeft') {
        stepPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, stepNext, stepPrev, toggleFullscreen, wakeControls]);

  if (!open || typeof document === 'undefined') return null;

  const activePhoto = deck[slideIndex] ?? null;
  const activeTransition = TV_TRANSITIONS[transitionIndex] ?? TV_TRANSITIONS[0];
  const isVideo = activePhoto?.mediaType === 'video';
  const activeMoment = activePhoto?.aiMoment
    ? ALBUM_MOMENT_MAP[activePhoto.aiMoment]
    : null;
  const tickerWishes = wishes.slice(0, 20);
  const tickerDurationSec = Math.max(26, tickerWishes.length * 8);
  const featuredWish =
    wishes.length > 0 ? wishes[featuredWishIdx % wishes.length] : null;

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Live Venue TV and Projector Mode"
      onMouseMove={wakeControls}
      onTouchStart={wakeControls}
      onClick={wakeControls}
      className="fixed inset-0 z-[70] flex h-[100dvh] w-full flex-col overflow-hidden bg-[#13060C] text-[#FFF7EE] select-none"
    >
      {/* Static marquee animation keyframes */}
      <style>{`
        @keyframes rd-tv-marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .rd-tv-marquee-track {
          display: flex;
          width: max-content;
          animation-name: rd-tv-marquee;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        .rd-tv-marquee-wrap:hover .rd-tv-marquee-track {
          animation-play-state: paused;
        }
      `}</style>

      {/* Soft Ambient Velvet Glow & Blurred Backdrop matching current photo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {activePhoto ? (
          <motion.img
            key={`bg-${activePhoto.id}`}
            src={activePhoto.imageData}
            alt=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.28 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            className="h-full w-full scale-110 object-cover blur-3xl saturate-125"
          />
        ) : (
          <div
            style={{
              background:
                'radial-gradient(circle at 25% 30%, rgba(166,38,75,0.34), transparent 55%), radial-gradient(circle at 75% 70%, rgba(216,180,138,0.22), transparent 55%)',
            }}
            className="h-full w-full"
          />
        )}
        <div
          style={{
            background:
              'linear-gradient(180deg, rgba(19,6,12,0.72) 0%, rgba(19,6,12,0.28) 28%, rgba(19,6,12,0.36) 72%, rgba(19,6,12,0.92) 100%)',
          }}
          className="absolute inset-0"
        />
      </div>

      {/* Top Auto-Hiding Control Bar */}
      <header
        onClick={(e) => e.stopPropagation()}
        className={`relative z-30 flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 transition-opacity duration-500 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 hover:opacity-100'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Exit TV Mode"
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#F3D5A6]/35 bg-[#2A101C]/85 px-3.5 py-2 font-sans text-xs sm:text-sm font-medium text-[#FFF6EA] backdrop-blur-md transition-colors hover:border-[#F3D5A6]/70 hover:bg-[#40182B]"
          >
            <ArrowLeft className="h-4 w-4 text-[#F3D5A6]" aria-hidden="true" />
            <span>Exit TV</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#F3D5A6]/25 bg-[#210D16]/75 px-3.5 py-1.5 backdrop-blur-md">
            <Tv className="h-3.5 w-3.5 text-[#F3D5A6]" aria-hidden="true" />
            <span className="font-serif text-sm font-semibold tracking-wide text-[#FFF6EA]">
              Rafid &amp; Dilruba
            </span>
            <span className="text-[#F3D5A6]/45" aria-hidden="true">·</span>
            <span className="font-sans text-[11px] font-medium text-[#E9CFC0] tabular-nums">
              {clockText}
            </span>
          </div>
        </div>

        {/* Center / Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {deck.length > 1 && (
            <>
              <button
                type="button"
                onClick={stepPrev}
                aria-label="Previous photo"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#F3D5A6]/30 bg-[#2A101C]/85 text-[#FFF6EA] backdrop-blur-md hover:border-[#F3D5A6]/70"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#F3D5A6]/40 bg-[#A6264B]/90 px-3.5 font-sans text-xs font-semibold text-white backdrop-blur-md hover:bg-[#B93259]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span className="hidden sm:inline">Play</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={stepNext}
                aria-label="Next photo"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#F3D5A6]/30 bg-[#2A101C]/85 text-[#FFF6EA] backdrop-blur-md hover:border-[#F3D5A6]/70"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setShuffled((s) => !s)}
                aria-label="Toggle shuffle"
                className={`inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border px-3 font-sans text-xs font-medium backdrop-blur-md transition-colors ${
                  shuffled
                    ? 'border-[#F3D5A6]/70 bg-[#F3D5A6]/20 text-[#FFE8BC]'
                    : 'border-[#F3D5A6]/25 bg-[#2A101C]/80 text-[#E6CBC0] hover:text-white'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Shuffle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const idx = SLIDE_INTERVAL_OPTIONS.indexOf(
                    intervalMs as (typeof SLIDE_INTERVAL_OPTIONS)[number]
                  );
                  const next =
                    SLIDE_INTERVAL_OPTIONS[(idx + 1) % SLIDE_INTERVAL_OPTIONS.length];
                  setIntervalMs(next);
                }}
                aria-label="Change slide speed"
                className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[#F3D5A6]/25 bg-[#2A101C]/80 px-3 font-sans text-xs font-medium tabular-nums text-[#F3D5A6] backdrop-blur-md hover:border-[#F3D5A6]/60"
              >
                {intervalMs / 1000}s
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowTicker((v) => !v)}
            aria-label={showTicker ? 'Hide blessings ticker' : 'Show blessings ticker'}
            className={`inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border px-3 font-sans text-xs font-medium backdrop-blur-md ${
              showTicker
                ? 'border-[#F3D5A6]/60 bg-[#F3D5A6]/18 text-[#FFE8BC]'
                : 'border-[#F3D5A6]/25 bg-[#2A101C]/80 text-[#C9ABA1]'
            }`}
          >
            <MessageSquareHeart className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Ticker</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            aria-label={showQr ? 'Hide corner QR code' : 'Show corner QR code'}
            className={`inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border px-3 font-sans text-xs font-medium backdrop-blur-md ${
              showQr
                ? 'border-[#F3D5A6]/60 bg-[#F3D5A6]/18 text-[#FFE8BC]'
                : 'border-[#F3D5A6]/25 bg-[#2A101C]/80 text-[#C9ABA1]'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">QR</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border border-[#F3D5A6]/30 bg-[#2A101C]/85 px-3 font-sans text-xs font-medium text-[#FFF6EA] backdrop-blur-md hover:border-[#F3D5A6]/70"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-[#F3D5A6]" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-[#F3D5A6]" aria-hidden="true" />
            )}
            <span className="hidden md:inline">{isFullscreen ? 'Window' : 'Fullscreen'}</span>
          </button>
        </div>
      </header>

      {/* Subtle Always-Present Top-Right Live Count Pill */}
      <div
        className={`pointer-events-none absolute right-5 top-4 z-20 flex items-center gap-2 rounded-full border border-[#F3D5A6]/25 bg-[#1B0A12]/65 px-3.5 py-1.5 backdrop-blur-md transition-opacity duration-500 ${
          controlsVisible ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#F3D5A6]" aria-hidden="true" />
        <span className="font-serif text-sm font-semibold tracking-wide text-[#FFF6EA]">
          Rafid &amp; Dilruba
        </span>
        {clockText && (
          <>
            <span className="text-[#F3D5A6]/45" aria-hidden="true">·</span>
            <span className="font-sans text-xs tabular-nums text-[#E9CFC0]">{clockText}</span>
          </>
        )}
      </div>

      {/* Live Arrival Celebration Toast */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            key={liveToast.id}
            initial={{ opacity: 0, y: -28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.94 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="pointer-events-none absolute left-1/2 top-16 sm:top-20 z-40 w-[min(92vw,34rem)] -translate-x-1/2 rounded-2xl border border-[#F3D5A6]/75 bg-gradient-to-r from-[#3D1224]/95 via-[#521831]/95 to-[#3D1224]/95 px-5 py-3.5 text-center shadow-[0_20px_50px_-10px_rgba(0,0,0,0.65),0_0_24px_rgba(243,213,166,0.28)] backdrop-blur-md"
          >
            <p className="inline-flex items-center justify-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-[#F3D5A6]">
              {liveToast.kind === 'voice' ? (
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              ) : liveToast.kind === 'photo' ? (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Heart className="h-3.5 w-3.5 fill-[#F3D5A6]" aria-hidden="true" />
              )}
              <span>{liveToast.title}</span>
            </p>
            <p className="mt-1 line-clamp-2 font-serif text-base sm:text-lg text-[#FFF9F2]">
              {liveToast.subtitle}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Stage: Full-Viewport Slideshow OR Ambient Reception Welcome */}
      <main
        className={`relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 sm:px-10 ${
          showTicker ? 'pb-20 sm:pb-24' : 'pb-6 sm:pb-10'
        } ${showQr ? 'pr-4 sm:pr-44 md:pr-52' : ''}`}
      >
        {activePhoto ? (
          <div className="relative flex h-full w-full flex-col items-center justify-center">
            <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activePhoto.id}-${transitionIndex}`}
                  initial={activeTransition.initial}
                  animate={activeTransition.animate}
                  exit={activeTransition.exit}
                  transition={{
                    duration: activeTransition.duration,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="relative flex h-full w-full items-center justify-center"
                >
                  <img
                    src={activePhoto.imageData}
                    alt={activePhoto.caption || `Wedding photo by ${activePhoto.uploaderName}`}
                    className="max-h-[calc(100dvh-13rem)] max-w-full rounded-2xl object-contain shadow-[0_28px_80px_-20px_rgba(0,0,0,0.78)] ring-1 ring-[#F3D5A6]/25"
                  />
                  {isVideo && (
                    <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-[#F3D5A6]/50 bg-[#1B0912]/80 px-3 py-1 font-sans text-xs font-semibold text-[#FFE8BC] backdrop-blur-md">
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Video
                        {typeof activePhoto.videoDurationSec === 'number' &&
                        activePhoto.videoDurationSec > 0
                          ? ` · ${formatVideoDuration(activePhoto.videoDurationSec)}`
                          : ''}
                      </span>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Subtle Caption Strip Below Photo */}
            <div className="mt-3 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              {activePhoto.caption && (
                <p className="font-serif text-lg sm:text-2xl font-medium text-[#FFF7EC] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                  &ldquo;{activePhoto.caption}&rdquo;
                </p>
              )}
              <p className="inline-flex items-center gap-2 font-sans text-xs sm:text-sm text-[#E9CFC0]">
                <span>Shared by <strong className="font-semibold text-[#FFE8BC]">{activePhoto.uploaderName}</strong></span>
                {activeMoment && (
                  <>
                    <span aria-hidden="true" className="text-[#F3D5A6]/45">·</span>
                    <span>{activeMoment.label}</span>
                  </>
                )}
                {activePhoto.heartCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#F3D5A6]/45">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-[#FF9AB2]">
                      <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      {activePhoto.heartCount}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#F3D5A6]/45">·</span>
                <span className="tabular-nums text-[#F3D5A6]/80">
                  {slideIndex + 1} / {deck.length}
                </span>
              </p>
            </div>
          </div>
        ) : (
          /* Ambient Welcome Display when no photos have been uploaded yet */
          <div className="mx-auto max-w-2xl text-center">
            <div className="flex items-center justify-center gap-3 text-[#F3D5A6]">
              <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#F3D5A6]/70" />
              <Heart className="h-5 w-5 fill-[#E15B78] text-[#E15B78]" aria-hidden="true" />
              <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#F3D5A6]/70" />
            </div>
            <h2 className="mt-4 font-serif text-4xl sm:text-6xl font-semibold tracking-tight text-[#FFF8EE]">
              Rafid &amp; Dilruba
            </h2>
            <p className="mt-2 font-sans text-sm sm:text-base uppercase tracking-[0.22em] text-[#F3D5A6]">
              10 January 2027 · Officer&apos;s Club
            </p>
            <p className="mt-5 font-sans text-sm sm:text-lg text-[#EBD3C6]">
              Scan the QR code to share your favorite moments &amp; wedding wishes on the big screen!
            </p>

            {featuredWish && (
              <AnimatePresence mode="wait">
                <motion.div
                  key={featuredWish.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.65 }}
                  className="mt-8 rounded-3xl border border-[#F3D5A6]/35 bg-[#2A101C]/70 px-7 py-6 backdrop-blur-md"
                >
                  <p className="font-serif text-xl sm:text-3xl leading-relaxed text-[#FFF9F2]">
                    &ldquo;{featuredWish.text}&rdquo;
                  </p>
                  {featuredWish.sender && (
                    <p className="mt-3 font-sans text-sm font-medium text-[#F3D5A6]">
                      — {featuredWish.sender}
                    </p>
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        )}
      </main>

      {/* Corner QR Code Card */}
      {showQr && qrDataUrl && (
        <aside
          onClick={(e) => e.stopPropagation()}
          aria-label="Scan QR code to share photos and wishes"
          className={`fixed right-4 sm:right-6 z-30 flex flex-col items-center rounded-2xl border border-[#E6BF85]/80 bg-[#FFFDF9] p-2.5 sm:p-3 text-center shadow-[0_18px_46px_-10px_rgba(0,0,0,0.72)] ${
            showTicker ? 'bottom-16 sm:bottom-20' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <img
            src={qrDataUrl}
            alt="Scan to open wedding photo wall and blessings"
            className="h-24 w-24 sm:h-32 sm:w-32 md:h-36 md:w-36 rounded-lg object-contain"
          />
          <p className="mt-1.5 font-serif text-[11px] sm:text-xs font-semibold leading-tight text-[#691630]">
            Scan to Share
          </p>
          <p className="font-sans text-[10px] font-medium leading-tight text-[#7A545C]">
            Photos &amp; Wishes
          </p>
        </aside>
      )}

      {/* Bottom Live Ticker of New Blessings */}
      {showTicker && (
        <footer
          onClick={(e) => e.stopPropagation()}
          aria-label="Live ticker of wedding blessings"
          className="rd-tv-marquee-wrap fixed inset-x-0 bottom-0 z-20 flex h-12 sm:h-14 items-center overflow-hidden border-t border-[#F3D5A6]/35 bg-[#1B0810]/90 backdrop-blur-md"
        >
          <div className="relative z-10 flex h-full shrink-0 items-center gap-1.5 border-r border-[#F3D5A6]/30 bg-gradient-to-r from-[#6E1733] to-[#8B1E3F] px-3.5 sm:px-5 font-sans text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-[#FFE8BC]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FFE8BC]" aria-hidden="true" />
            <span className="whitespace-nowrap">Live Wishes</span>
          </div>

          <div className="relative flex-1 overflow-hidden">
            {tickerWishes.length > 0 ? (
              <div
                style={{ animationDuration: `${tickerDurationSec}s` }}
                className="rd-tv-marquee-track items-center gap-10 pl-8"
              >
                {[...tickerWishes, ...tickerWishes].map((w, idx) => {
                  const hasVoice = isSafeVoiceNoteDataUrl(w.audioData);
                  return (
                    <div
                      key={`${w.id}-${idx}`}
                      className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap"
                    >
                      <Heart
                        className="h-3.5 w-3.5 shrink-0 fill-[#E15B78] text-[#E15B78]"
                        aria-hidden="true"
                      />
                      {hasVoice && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#F3D5A6]/40 bg-[#F3D5A6]/15 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#FFE8BC]">
                          <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                          {typeof w.audioDurationSec === 'number'
                            ? formatAudioDuration(w.audioDurationSec)
                            : 'Voice'}
                        </span>
                      )}
                      <span className="font-serif text-sm sm:text-base text-[#FFF7EC]">
                        &ldquo;{w.text}&rdquo;
                      </span>
                      {w.sender && (
                        <span className="font-sans text-xs sm:text-sm font-semibold text-[#F3D5A6]">
                          — {w.sender}
                        </span>
                      )}
                      {(w.heartCount ?? 0) > 0 && (
                        <span className="font-sans text-xs tabular-nums text-[#FF9AB2]">
                          ♥ {w.heartCount}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center px-6 font-serif text-sm sm:text-base text-[#F3D5A6]/90">
                Be the first to send a glowing wish for Rafid &amp; Dilruba — scan the QR code!
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Keyboard Hint when controls are shown on desktop */}
      {controlsVisible && (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close TV mode"
          className="sm:hidden fixed right-3 top-3 z-40 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#F3D5A6]/40 bg-[#2A101C]/90 text-[#FFF6EA]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>,
    document.body
  );
};
