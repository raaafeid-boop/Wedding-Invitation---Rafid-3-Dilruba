import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion, type TargetAndTransition, type Transition } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  HardDrive,
  Heart,
  ImageDown,
  Layers,
  LayoutGrid,
  Pause,
  Pencil,
  Play,
  Search,
  Share2,
  Tag,
  Tv,
  X,
} from 'lucide-react';
import type { ReceptionPhotoItem } from './ReceptionPhotoWall';
import { isSafeDriveViewUrl } from '../utils/googleDrive';
import {
  buildDriveVideoPreviewUrl,
  formatVideoDuration,
} from '../utils/videoMedia';
import {
  ALBUM_MOMENTS,
  ALBUM_MOMENT_MAP,
  formatAspectRatioLabel,
  getOrientationFromRatio,
  isValidAlbumMoment,
  loadLocalAiCache,
  resolveManualPhotoNote,
  saveLocalAiCache,
  type AlbumMomentId,
  type PhotoAiMetadata,
  type PhotoOrientation,
} from '../utils/albumCurator';
import {
  RECEPTION_PHOTO_AI_DESC_MAX_LENGTH,
  RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH,
} from '../firebase';

type AlbumViewMode = 'grid' | 'moments' | 'filmstrip' | 'slideshow';
type AlbumSortMode = 'newest' | 'loved' | 'oldest';

interface SlideshowTransitionDef {
  id: string;
  label: string;
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
  transition: Transition;
}

const SLIDESHOW_TRANSITIONS: readonly SlideshowTransitionDef[] = [
  {
    id: 'crossfade',
    label: 'Crossfade',
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'slide-left',
    label: 'Slide Left',
    initial: { opacity: 0.15, x: '18%' },
    animate: { opacity: 1, x: '0%' },
    exit: { opacity: 0, x: '-16%' },
    transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'slide-right',
    label: 'Slide Right',
    initial: { opacity: 0.15, x: '-18%' },
    animate: { opacity: 1, x: '0%' },
    exit: { opacity: 0, x: '16%' },
    transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'rise-up',
    label: 'Rise Up',
    initial: { opacity: 0, y: '14%', scale: 0.98 },
    animate: { opacity: 1, y: '0%', scale: 1 },
    exit: { opacity: 0, y: '-12%', scale: 1.02 },
    transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'drop-down',
    label: 'Drop Down',
    initial: { opacity: 0, y: '-14%', scale: 0.98 },
    animate: { opacity: 1, y: '0%', scale: 1 },
    exit: { opacity: 0, y: '12%', scale: 1.02 },
    transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'zoom-bloom',
    label: 'Zoom Bloom',
    initial: { opacity: 0, scale: 0.78 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 1.14 },
    transition: { duration: 0.95, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'pull-back',
    label: 'Pull Back',
    initial: { opacity: 0, scale: 1.2 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.88 },
    transition: { duration: 0.95, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'soft-focus',
    label: 'Soft Focus',
    initial: { opacity: 0, scale: 1.05, filter: 'blur(18px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 0.97, filter: 'blur(14px)' },
    transition: { duration: 0.95, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'iris-reveal',
    label: 'Iris Reveal',
    initial: { opacity: 0.35, scale: 1.06, clipPath: 'circle(0% at 50% 50%)' },
    animate: { opacity: 1, scale: 1, clipPath: 'circle(85% at 50% 50%)' },
    exit: { opacity: 0, scale: 0.98, clipPath: 'circle(85% at 50% 50%)' },
    transition: { duration: 0.95, ease: [0.25, 0.8, 0.25, 1] },
  },
  {
    id: 'horizontal-curtain',
    label: 'Curtain Open',
    initial: { opacity: 0.35, clipPath: 'inset(0% 50% 0% 50%)' },
    animate: { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' },
    exit: { opacity: 0, clipPath: 'inset(0% 0% 0% 0%)' },
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'vertical-curtain',
    label: 'Shutter Reveal',
    initial: { opacity: 0.35, clipPath: 'inset(50% 0% 50% 0%)' },
    animate: { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' },
    exit: { opacity: 0, clipPath: 'inset(0% 0% 0% 0%)' },
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'diagonal-sweep',
    label: 'Diagonal Sweep',
    initial: { opacity: 0.25, clipPath: 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)' },
    animate: { opacity: 1, clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' },
    exit: { opacity: 0, x: '-6%' },
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'gentle-tilt',
    label: 'Tilt & Settle',
    initial: { opacity: 0, rotate: -6, scale: 0.9, y: '5%' },
    animate: { opacity: 1, rotate: 0, scale: 1, y: '0%' },
    exit: { opacity: 0, rotate: 5, scale: 0.94, y: '-4%' },
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'page-flip',
    label: 'Page Flip',
    initial: { opacity: 0, rotateY: 72, scale: 0.92 },
    animate: { opacity: 1, rotateY: 0, scale: 1 },
    exit: { opacity: 0, rotateY: -65, scale: 0.92 },
    transition: { duration: 0.92, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'card-flip',
    label: 'Horizon Flip',
    initial: { opacity: 0, rotateX: -62, scale: 0.9 },
    animate: { opacity: 1, rotateX: 0, scale: 1 },
    exit: { opacity: 0, rotateX: 54, scale: 0.92 },
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'diamond-reveal',
    label: 'Diamond Reveal',
    initial: {
      opacity: 0.3,
      scale: 1.04,
      clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      clipPath: 'polygon(50% -40%, 140% 50%, 50% 140%, -40% 50%)',
    },
    exit: { opacity: 0, scale: 0.96 },
    transition: { duration: 0.95, ease: [0.25, 0.8, 0.25, 1] },
  },
] as const;

const SLIDE_VARIANTS = {
  enter: (def: SlideshowTransitionDef) => def.initial,
  center: (def: SlideshowTransitionDef) => ({
    ...def.animate,
    transition: def.transition,
  }),
  exit: (def: SlideshowTransitionDef) => ({
    ...def.exit,
    transition: def.transition,
  }),
};

function pickRandomTransitionIndex(current: number): number {
  if (SLIDESHOW_TRANSITIONS.length <= 1) return 0;
  let next = Math.floor(Math.random() * SLIDESHOW_TRANSITIONS.length);
  if (next === current) {
    next = (next + 1 + Math.floor(Math.random() * (SLIDESHOW_TRANSITIONS.length - 1))) % SLIDESHOW_TRANSITIONS.length;
  }
  return next;
}

interface FullAlbumModalProps {
  open: boolean;
  photos: ReceptionPhotoItem[];
  hasMorePhotos: boolean;
  safeAlbumUrl: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  user: User | null;
  exporting: boolean;
  onClose: () => void;
  onLoadMorePhotos: () => void;
  onLikePhoto: (photoId: string, e: React.MouseEvent) => Promise<void>;
  onSavePhotoAiMeta?: (photoId: string, meta: PhotoAiMetadata) => Promise<void>;
  onDownloadOriginal: (photo: ReceptionPhotoItem) => void;
  onSaveFramed: (photo: ReceptionPhotoItem) => Promise<void>;
  onShareFramed: (photo: ReceptionPhotoItem) => Promise<void>;
  onSignIn: () => Promise<User | null>;
  onSignInForDrive: () => Promise<void>;
  onOpenTvMode?: () => void;
}

function formatAlbumTime(ts: number): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const FullAlbumModal: React.FC<FullAlbumModalProps> = ({
  open,
  photos,
  hasMorePhotos,
  safeAlbumUrl,
  isSignedIn,
  isAdmin,
  user,
  exporting,
  onClose,
  onLoadMorePhotos,
  onLikePhoto,
  onSavePhotoAiMeta,
  onDownloadOriginal,
  onSaveFramed,
  onShareFramed,
  onSignInForDrive,
  onOpenTvMode,
}) => {
  const [viewMode, setViewMode] = useState<AlbumViewMode>('grid');
  const [sortMode, setSortMode] = useState<AlbumSortMode>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAuthor, setSelectedAuthor] = useState<string>('all');
  const [selectedMoment, setSelectedMoment] = useState<'all' | AlbumMomentId | 'untagged'>('all');
  const [selectedOrientation, setSelectedOrientation] = useState<'all' | PhotoOrientation>('all');
  const [videosOnly, setVideosOnly] = useState(false);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideshowPlaying, setSlideshowPlaying] = useState(true);
  const [slideshowIntervalSec, setSlideshowIntervalSec] = useState<4 | 7>(4);
  const [slideProgress, setSlideProgress] = useState(0);
  const [transitionIndex, setTransitionIndex] = useState(() =>
    Math.floor(Math.random() * SLIDESHOW_TRANSITIONS.length)
  );
  const [slideStepSeq, setSlideStepSeq] = useState(0);

  // Local cache of manual moment tags & notes (works offline + GitHub Pages; persists to Firestore for admin/owner)
  const [localMetaMap, setLocalMetaMap] = useState<Record<string, PhotoAiMetadata>>(() =>
    loadLocalAiCache()
  );
  const [naturalDims, setNaturalDims] = useState<Record<string, { w: number; h: number }>>({});

  // Manual tag & description editor state
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editMoment, setEditMoment] = useState<AlbumMomentId>('candid');
  const [editNote, setEditNote] = useState('');

  useEffect(() => {
    setPlayingVideoId(null);
  }, [activeIndex, viewMode, open]);

  const previousGridViewRef = useRef<'grid' | 'moments'>('grid');
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const activeTransition = SLIDESHOW_TRANSITIONS[transitionIndex];

  // Persist local manual tag cache
  useEffect(() => {
    saveLocalAiCache(localMetaMap);
  }, [localMetaMap]);

  // Clear edit state when closing
  useEffect(() => {
    if (!open) {
      setEditingPhotoId(null);
    }
  }, [open]);

  // Clear edit drawer when switching photo or view
  useEffect(() => {
    setEditingPhotoId(null);
  }, [activeIndex, viewMode]);

  const recordNaturalDims = useCallback((photoId: string, img: HTMLImageElement) => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return;
    setNaturalDims((prev) => {
      const existing = prev[photoId];
      if (existing && existing.w === w && existing.h === h) return prev;
      return { ...prev, [photoId]: { w, h } };
    });
  }, []);

  const getPhotoMeta = useCallback(
    (p: ReceptionPhotoItem): PhotoAiMetadata | null => {
      if (localMetaMap[p.id]) return localMetaMap[p.id];
      if (p.aiMoment && isValidAlbumMoment(p.aiMoment) && p.aiMood === 'Tagged') {
        return {
          moment: p.aiMoment,
          title: p.aiTitle || '',
          mood: 'Tagged',
          description: p.aiDescription || '',
        };
      }
      return null;
    },
    [localMetaMap]
  );

  const metaById = useMemo(() => {
    const map: Record<string, PhotoAiMetadata> = {};
    for (const p of photos) {
      const meta = getPhotoMeta(p);
      if (meta) map[p.id] = meta;
    }
    return map;
  }, [photos, getPhotoMeta]);

  const noteById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of photos) {
      map[p.id] = resolveManualPhotoNote(p.caption, metaById[p.id] ?? null);
    }
    return map;
  }, [photos, metaById]);

  const taggedCount = useMemo(() => Object.keys(metaById).length, [metaById]);
  const untaggedPhotos = useMemo(
    () => photos.filter((p) => !metaById[p.id]),
    [photos, metaById]
  );

  const contributors = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of photos) {
      const name = p.uploaderName.trim() || 'Guest';
      map.set(name, (map.get(name) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [photos]);

  const momentCounts = useMemo(() => {
    const counts: Record<AlbumMomentId, number> = {
      couple: 0,
      ceremony: 0,
      family: 0,
      celebration: 0,
      details: 0,
      candid: 0,
    };
    for (const p of photos) {
      const meta = metaById[p.id];
      if (meta) counts[meta.moment] += 1;
    }
    return counts;
  }, [photos, metaById]);

  const totalHearts = useMemo(
    () => photos.reduce((sum, p) => sum + (p.heartCount || 0), 0),
    [photos]
  );

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = photos.filter((p) => {
      if (selectedAuthor !== 'all' && (p.uploaderName.trim() || 'Guest') !== selectedAuthor) {
        return false;
      }
      const meta = metaById[p.id];
      if (selectedMoment === 'untagged') {
        if (meta) return false;
      } else if (selectedMoment !== 'all') {
        if (!meta || meta.moment !== selectedMoment) return false;
      }
      if (videosOnly && p.mediaType !== 'video') {
        return false;
      }
      if (selectedOrientation !== 'all') {
        const dims = naturalDims[p.id];
        if (!dims) return true;
        if (getOrientationFromRatio(dims.w / dims.h) !== selectedOrientation) return false;
      }
      if (!q) return true;
      const note = noteById[p.id] || '';
      return (
        p.uploaderName.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        note.toLowerCase().includes(q) ||
        (meta ? ALBUM_MOMENT_MAP[meta.moment].label.toLowerCase().includes(q) : false)
      );
    });

    const sorted = [...list];
    if (sortMode === 'loved') {
      sorted.sort((a, b) => b.heartCount - a.heartCount || b.createdAtMs - a.createdAtMs);
    } else if (sortMode === 'oldest') {
      sorted.sort((a, b) => a.createdAtMs - b.createdAtMs);
    } else {
      sorted.sort((a, b) => b.createdAtMs - a.createdAtMs);
    }
    return sorted;
  }, [photos, searchQuery, selectedAuthor, selectedMoment, selectedOrientation, videosOnly, sortMode, metaById, noteById, naturalDims]);

  const videoCount = useMemo(
    () => photos.filter((p) => p.mediaType === 'video').length,
    [photos]
  );

  const photoIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    filteredPhotos.forEach((p, idx) => map.set(p.id, idx));
    return map;
  }, [filteredPhotos]);

  const momentChapters = useMemo(() => {
    const groups: Array<{
      id: AlbumMomentId | 'untagged';
      label: string;
      subtitle: string;
      items: ReceptionPhotoItem[];
    }> = [];

    for (const m of ALBUM_MOMENTS) {
      const items = filteredPhotos.filter((p) => metaById[p.id]?.moment === m.id);
      if (items.length > 0) {
        groups.push({ id: m.id, label: m.label, subtitle: m.subtitle, items });
      }
    }

    const pending = filteredPhotos.filter((p) => !metaById[p.id]);
    if (pending.length > 0) {
      groups.push({
        id: 'untagged',
        label: 'Untagged Moments',
        subtitle: 'Open any photo to add a moment tag or note manually',
        items: pending,
      });
    }
    return groups;
  }, [filteredPhotos, metaById]);

  const safeIndex =
    filteredPhotos.length === 0 ? 0 : Math.min(activeIndex, filteredPhotos.length - 1);
  const currentPhoto = filteredPhotos[safeIndex] ?? null;
  const currentMeta = currentPhoto ? metaById[currentPhoto.id] ?? null : null;
  const currentNote = currentPhoto ? noteById[currentPhoto.id] ?? '' : '';
  const currentDims = currentPhoto ? naturalDims[currentPhoto.id] : undefined;
  const currentRatioLabel = currentDims ? formatAspectRatioLabel(currentDims.w, currentDims.h) : '';

  const stepPhoto = useCallback(
    (delta: number) => {
      if (filteredPhotos.length <= 1) return;
      setTransitionIndex((prev) => pickRandomTransitionIndex(prev));
      setSlideStepSeq((s) => s + 1);
      setActiveIndex((prev) => (prev + delta + filteredPhotos.length) % filteredPhotos.length);
      setSlideProgress(0);
    },
    [filteredPhotos.length]
  );

  const returnToAlbum = useCallback(() => {
    setEditingPhotoId(null);
    setViewMode(previousGridViewRef.current);
  }, []);

  const openPhotoInViewer = useCallback(
    (index: number) => {
      if (viewMode === 'grid' || viewMode === 'moments') {
        previousGridViewRef.current = viewMode;
      }
      setActiveIndex(index);
      setViewMode('filmstrip');
    },
    [viewMode]
  );

  const switchViewMode = useCallback(
    (next: AlbumViewMode) => {
      if (next === 'grid' || next === 'moments') {
        previousGridViewRef.current = next;
      } else if (viewMode === 'grid' || viewMode === 'moments') {
        previousGridViewRef.current = viewMode;
      }
      if (next === 'slideshow') {
        setTransitionIndex((prev) => pickRandomTransitionIndex(prev));
        setSlideStepSeq((s) => s + 1);
        setSlideshowPlaying(true);
      }
      setViewMode(next);
    },
    [viewMode]
  );

  // Lock page scroll while album is open
  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
    };
  }, [open]);

  // Reset scroll cleanly when changing between grid/moments
  useEffect(() => {
    if (viewMode === 'grid' || viewMode === 'moments') {
      scrollContainerRef.current?.scrollTo({ top: 0 });
    }
  }, [viewMode]);

  useEffect(() => {
    setSlideProgress(0);
  }, [safeIndex, viewMode, slideshowPlaying]);

  // Auto-advance slideshow timer + progress bar with a fresh random transition every slide
  useEffect(() => {
    if (!open || viewMode !== 'slideshow' || !slideshowPlaying || filteredPhotos.length <= 1) {
      return;
    }
    const durationMs = slideshowIntervalSec * 1000;
    const startedAt = Date.now();
    const tickId = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= durationMs) {
        setTransitionIndex((prev) => pickRandomTransitionIndex(prev));
        setSlideStepSeq((s) => s + 1);
        setActiveIndex((prev) => (prev + 1) % filteredPhotos.length);
        setSlideProgress(0);
      } else {
        setSlideProgress(Math.min(100, (elapsed / durationMs) * 100));
      }
    }, 80);
    return () => window.clearInterval(tickId);
  }, [open, viewMode, slideshowPlaying, filteredPhotos.length, slideshowIntervalSec, safeIndex]);

  // Keep active filmstrip thumbnail centered
  useEffect(() => {
    if (viewMode !== 'filmstrip' || !thumbsRef.current) return;
    const activeThumb = thumbsRef.current.querySelector<HTMLButtonElement>(
      `[data-thumb-index="${safeIndex}"]`
    );
    activeThumb?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [safeIndex, viewMode]);

  // Keyboard shortcuts (Escape / Backspace goes back to album first, then closes)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (e.key === 'Escape') {
        if (editingPhotoId) {
          setEditingPhotoId(null);
        } else if (viewMode === 'filmstrip' || viewMode === 'slideshow') {
          returnToAlbum();
        } else {
          onClose();
        }
        return;
      }
      if (isTyping) return;
      if (e.key === 'Backspace' && (viewMode === 'filmstrip' || viewMode === 'slideshow')) {
        e.preventDefault();
        returnToAlbum();
      } else if (viewMode === 'filmstrip' || viewMode === 'slideshow') {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepPhoto(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepPhoto(-1);
        } else if (e.key === ' ' && viewMode === 'slideshow') {
          e.preventDefault();
          setSlideshowPlaying((p) => !p);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, viewMode, editingPhotoId, onClose, returnToAlbum, stepPhoto]);

  const persistMetaIfAllowed = useCallback(
    (photo: ReceptionPhotoItem, meta: PhotoAiMetadata) => {
      if (onSavePhotoAiMeta && user?.emailVerified && (isAdmin || user.uid === photo.authorId)) {
        void onSavePhotoAiMeta(photo.id, meta);
      }
    },
    [onSavePhotoAiMeta, user, isAdmin]
  );

  const startEditingPhoto = (photo: ReceptionPhotoItem) => {
    const existing = metaById[photo.id];
    const existingNote = noteById[photo.id] || '';
    setEditMoment(existing?.moment ?? 'candid');
    setEditNote(existingNote.slice(0, RECEPTION_PHOTO_AI_DESC_MAX_LENGTH));
    setEditingPhotoId(photo.id);
  };

  const saveEditedPhotoMeta = (photo: ReceptionPhotoItem, e: React.FormEvent) => {
    e.preventDefault();
    const momentMeta = ALBUM_MOMENT_MAP[editMoment];
    const cleanNote = editNote.trim().slice(0, RECEPTION_PHOTO_AI_DESC_MAX_LENGTH);
    const meta: PhotoAiMetadata = {
      moment: editMoment,
      title: (cleanNote || momentMeta.label).slice(0, RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH),
      mood: 'Tagged',
      description: cleanNote || momentMeta.shortLabel,
    };
    setLocalMetaMap((prev) => ({ ...prev, [photo.id]: meta }));
    persistMetaIfAllowed(photo, meta);
    setEditingPhotoId(null);
  };

  // Horizontal-only swipe detection so vertical scrolling stays 100% native
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepPhoto(dx < 0 ? 1 : -1);
    }
  };

  if (!open) return null;

  const isSlideshow = viewMode === 'slideshow';
  const isViewer = viewMode === 'filmstrip';
  const isFullScreenStage = isViewer || isSlideshow;
  const isScrollableView = !isFullScreenStage;
  const activeDriveUrl =
    currentPhoto && isSafeDriveViewUrl(currentPhoto.driveViewUrl)
      ? currentPhoto.driveViewUrl
      : safeAlbumUrl;
  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (selectedAuthor !== 'all' ? 1 : 0) +
    (selectedMoment !== 'all' ? 1 : 0) +
    (selectedOrientation !== 'all' ? 1 : 0) +
    (videosOnly ? 1 : 0);

  // Masonry card preserving exact natural aspect ratio — ZERO cropping, ZERO fake descriptions
  const renderPhotoCard = (item: ReceptionPhotoItem, realIndex: number) => {
    const meta = metaById[item.id];
    const manualNote = noteById[item.id] || '';
    const dims = naturalDims[item.id];
    const ratioBadge = dims ? formatAspectRatioLabel(dims.w, dims.h) : '';
    return (
      <article
        key={item.id}
        onClick={() => openPhotoInViewer(realIndex)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openPhotoInViewer(realIndex);
          }
        }}
        className="group mb-3 sm:mb-4 flex break-inside-avoid cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#D8B48A]/55 bg-[#FFFDF9] p-1.5 pb-2.5 text-left shadow-xs transition-colors duration-150 hover:border-[#A6264B]/45"
      >
        <div className="relative w-full overflow-hidden rounded-xl bg-[#24111D]">
          <img
            src={item.imageData}
            alt={manualNote || `Reception ${item.mediaType === 'video' ? 'video' : 'memory'} by ${item.uploaderName}`}
            loading="lazy"
            decoding="async"
            onLoad={(e) => recordNaturalDims(item.id, e.currentTarget)}
            className="block h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
          />
          {item.mediaType === 'video' && (
            <>
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#FFE8B0]/85 bg-[#1C0B15]/70 text-[#FFE8B0] shadow-md">
                  <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                </span>
              </span>
              <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-[#1C0B15]/82 px-2 py-0.5 font-sans text-[10px] font-semibold tabular-nums text-[#FFE8B0]">
                <Film className="h-2.5 w-2.5" aria-hidden="true" />
                <span>{item.videoDurationSec ? formatVideoDuration(item.videoDurationSec) : 'Video'}</span>
              </span>
            </>
          )}
          {meta && (
            <span className="absolute left-1.5 top-1.5 max-w-[82%] truncate rounded-md bg-[#1C0B15]/80 px-2 py-0.5 font-sans text-[10px] font-medium text-[#FFE8B0]">
              {ALBUM_MOMENT_MAP[meta.moment].shortLabel}
            </span>
          )}
          {isSafeDriveViewUrl(item.driveViewUrl) && (
            <span
              title="Saved in Google Drive"
              className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1C0B15]/78 text-[#FFE8B0]"
            >
              <HardDrive className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="mt-2 flex items-start justify-between gap-1.5 px-1">
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-sm font-semibold leading-tight text-[#5E1128]">
              {item.uploaderName}
            </p>
            {(manualNote || ratioBadge) && (
              <p className="truncate font-sans text-[11px] text-[#7E5D63]">
                {manualNote || `${ratioBadge}`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void onLikePhoto(item.id, e);
            }}
            aria-label={`Heart photo by ${item.uploaderName}`}
            className="inline-flex min-h-[28px] shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 font-sans text-[11px] font-medium tabular-nums text-[#7A1C38] hover:bg-[#FAF0E6]"
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                item.heartCount > 0 ? 'fill-[#A6264B] text-[#A6264B]' : 'text-[#8C646B]'
              }`}
              aria-hidden="true"
            />
            <span>{item.heartCount}</span>
          </button>
        </div>

        {manualNote && (
          <p className="mt-1 line-clamp-2 px-1 font-sans text-[11px] leading-snug text-[#5D4247]">
            {manualNote}
          </p>
        )}
      </article>
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rafid and Dilruba Reception Photo Album"
      className={`fixed inset-0 z-[105] flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden ${
        isSlideshow
          ? 'bg-[#12060E] text-[#FFF4E8]'
          : 'bg-[#FDF7F0] text-[#4E3439]'
      }`}
    >
      {/* Top Album Progress Line (Slideshow mode) */}
      {isSlideshow && (
        <div className="h-1 w-full shrink-0 bg-white/10" aria-hidden="true">
          <div
            className="h-full bg-gradient-to-r from-[#D8B48A] to-[#E67B96] transition-[width] duration-75 ease-linear"
            style={{ width: `${slideProgress}%` }}
          />
        </div>
      )}

      {/* Compact Single-Row Responsive Header (shows clear Back button whenever viewing full screen) */}
      <header
        className={`flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2 sm:px-5 sm:py-2.5 ${
          isSlideshow
            ? 'border-white/12 bg-[#180A14]'
            : 'border-[#D8B48A]/45 bg-[#FFFDF9]'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isFullScreenStage && (
            <button
              type="button"
              onClick={returnToAlbum}
              aria-label="Back to album grid"
              className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 font-sans text-xs font-semibold transition-colors whitespace-nowrap ${
                isSlideshow
                  ? 'border-white/25 bg-white/12 text-[#FFF4E4] hover:bg-white/22'
                  : 'border-[#8B1E3F]/30 bg-[#FFF5EB] text-[#7A1C38] hover:bg-[#F7E4D4]'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Album</span>
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2
                className={`truncate font-serif text-lg sm:text-2xl font-semibold italic leading-tight ${
                  isSlideshow ? 'text-[#FFF4E4]' : 'text-[#7A1C38]'
                } ${isFullScreenStage ? 'hidden sm:block' : ''}`}
              >
                Rafid <span className="text-[#A6264B]">♥</span> Dilruba
              </h2>
              <span
                className={`hidden truncate font-sans text-xs font-medium md:inline ${
                  isSlideshow ? 'text-[#EBD8C8]' : 'text-[#692238]'
                }`}
              >
                · Reception Album
              </span>
            </div>
            <p
              className={`truncate font-sans text-[10px] sm:text-[11px] tabular-nums ${
                isSlideshow ? 'text-[#D6BFC8]' : 'text-[#7E5D63]'
              } ${isFullScreenStage ? 'hidden sm:block' : ''}`}
            >
              {photos.length} photo{photos.length === 1 ? '' : 's'} · {totalHearts} heart{totalHearts === 1 ? '' : 's'}
              {taggedCount > 0 ? ` · ${taggedCount} tagged` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Compact View Mode Switcher */}
          <div
            className={`flex items-center gap-0.5 rounded-xl p-0.5 sm:p-1 ${
              isSlideshow ? 'bg-white/10' : 'bg-[#F3E6D8]'
            }`}
          >
            {(
              [
                { id: 'grid', label: 'Album', icon: LayoutGrid },
                { id: 'moments', label: 'Moments', icon: Layers },
                { id: 'filmstrip', label: 'Viewer', icon: Film },
                { id: 'slideshow', label: 'Show', icon: Play },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => switchViewMode(id)}
                  className={`inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 sm:px-2.5 font-sans text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? isSlideshow
                        ? 'bg-[#8B1E3F] text-white'
                        : 'bg-white text-[#7A1C38] shadow-xs'
                      : isSlideshow
                      ? 'text-[#EEDFD3] hover:bg-white/10'
                      : 'text-[#6B4C52] hover:bg-white/70 hover:text-[#7A1C38]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden lg:inline">{label}</span>
                </button>
              );
            })}
          </div>

          {onOpenTvMode && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTvMode();
              }}
              aria-label="Open Live Venue TV Mode"
              title="Live Venue TV / Projector Mode"
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 font-sans text-xs font-semibold whitespace-nowrap transition-colors ${
                isSlideshow
                  ? 'border-[#F3D5A6]/45 bg-[#F3D5A6]/15 text-[#FFE8BC] hover:bg-[#F3D5A6]/25'
                  : 'border-[#8B1E3F]/30 bg-gradient-to-b from-[#FFFDF9] to-[#F7E8D8] text-[#691630] hover:border-[#8B1E3F]/55'
              }`}
            >
              <Tv className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span className="hidden sm:inline">TV Mode</span>
            </button>
          )}

          {safeAlbumUrl && (
            isSignedIn ? (
              <a
                href={safeAlbumUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open Google Drive Folder"
                className={`hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 font-sans text-xs font-medium whitespace-nowrap ${
                  isSlideshow
                    ? 'border-white/20 bg-white/5 text-[#FFF4E4] hover:bg-white/15'
                    : 'border-[#D8B48A]/70 bg-white text-[#7A1C38] hover:bg-[#FAF0E6]'
                }`}
              >
                <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Drive</span>
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void onSignInForDrive()}
                className="hidden md:inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8B48A]/70 bg-white px-3 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] whitespace-nowrap"
              >
                <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Drive</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close album"
            title="Close album"
            className={`flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-full border transition-colors ${
              isSlideshow
                ? 'border-white/20 bg-white/10 text-[#FFF4E4] hover:bg-white/20'
                : 'border-[#D8B48A]/70 bg-white text-[#7A1C38] hover:bg-[#FAF0E6]'
            }`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {isScrollableView ? (
          /* ================= SINGLE NATIVE SMOOTH SCROLL CONTAINER ================= */
          <div
            ref={scrollContainerRef}
            className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] px-3 py-4 sm:px-6 sm:py-5"
          >
            <div className="mx-auto max-w-6xl space-y-4 sm:space-y-5">
              {/* Search, Sort & Filter Controls */}
              <section
                aria-label="Album search, sorting, and filters"
                className="space-y-2.5 rounded-2xl border border-[#D8B48A]/50 bg-[#FFFDF9] p-3 sm:p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9D7F84]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setActiveIndex(0);
                      }}
                      placeholder="Search guest, caption, or moment..."
                      aria-label="Search album photos"
                      className="min-h-[40px] w-full rounded-xl border border-[#D8B48A]/65 bg-white pl-9 pr-3 font-sans text-sm sm:text-xs text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-0.5 rounded-xl bg-[#F3E6D8] p-1">
                      {(
                        [
                          { id: 'newest', label: 'Newest' },
                          { id: 'loved', label: 'Loved' },
                          { id: 'oldest', label: 'Oldest' },
                        ] as const
                      ).map((opt) => {
                        const active = sortMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSortMode(opt.id);
                              setActiveIndex(0);
                            }}
                            className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 font-sans text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-white text-[#7A1C38] shadow-xs'
                                : 'text-[#6B4C52] hover:text-[#7A1C38]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {photos.length > 1 && (
                      <button
                        type="button"
                        onClick={() => switchViewMode('slideshow')}
                        className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3.5 py-1.5 font-sans text-xs font-semibold text-white shadow-xs transition-transform active:scale-95 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                        <span>Play Slideshow</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Orientation Filter Row */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Shapes' },
                      { id: 'portrait', label: 'Portrait' },
                      { id: 'landscape', label: 'Landscape' },
                      { id: 'square', label: 'Square' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrientation(opt.id);
                        setActiveIndex(0);
                      }}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap ${
                        selectedOrientation === opt.id
                          ? 'border-[#8B1E3F]/60 bg-[#F7E8D8] text-[#5E1128]'
                          : 'border-[#D8B48A]/45 bg-white text-[#7E5D63] hover:bg-[#FAF0E6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {videoCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideosOnly((v) => !v);
                        setActiveIndex(0);
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-sans text-[11px] font-semibold whitespace-nowrap ${
                        videosOnly
                          ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                          : 'border-[#D8B48A]/55 bg-white text-[#7A1C38] hover:bg-[#FAF0E6]'
                      }`}
                    >
                      <Film className="h-3 w-3" aria-hidden="true" />
                      <span>Videos ({videoCount})</span>
                    </button>
                  )}
                </div>

                {/* Moment Filter Row (only shown once photos have manual moment tags) */}
                {taggedCount > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 touch-pan-x [scrollbar-width:thin]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMoment('all');
                        setActiveIndex(0);
                      }}
                      className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap ${
                        selectedMoment === 'all'
                          ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                          : 'border-[#D8B48A]/60 bg-white text-[#692238] hover:bg-[#FAF0E6]'
                      }`}
                    >
                      All Moments ({photos.length})
                    </button>
                    {ALBUM_MOMENTS.filter((m) => momentCounts[m.id] > 0).map((m) => {
                      const active = selectedMoment === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMoment(m.id);
                            setActiveIndex(0);
                          }}
                          className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap ${
                            active
                              ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                              : 'border-[#D8B48A]/60 bg-white text-[#692238] hover:bg-[#FAF0E6]'
                          }`}
                        >
                          {m.label} ({momentCounts[m.id]})
                        </button>
                      );
                    })}
                    {untaggedPhotos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMoment('untagged');
                          setActiveIndex(0);
                        }}
                        className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap ${
                          selectedMoment === 'untagged'
                            ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                            : 'border-[#D8B48A]/60 bg-white text-[#7E5D63] hover:bg-[#FAF0E6]'
                        }`}
                      >
                        Untagged ({untaggedPhotos.length})
                      </button>
                    )}
                  </div>
                )}

                {/* Guest Filter Row */}
                {contributors.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 touch-pan-x [scrollbar-width:thin]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAuthor('all');
                        setActiveIndex(0);
                      }}
                      className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap ${
                        selectedAuthor === 'all'
                          ? 'border-[#7A1C38]/50 bg-[#F7E8D8] text-[#5E1128]'
                          : 'border-[#D8B48A]/45 bg-white text-[#7E5D63] hover:bg-[#FAF0E6]'
                      }`}
                    >
                      All Guests
                    </button>
                    {contributors.map(([name, count]) => {
                      const active = selectedAuthor === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            setSelectedAuthor(name);
                            setActiveIndex(0);
                          }}
                          className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap ${
                            active
                              ? 'border-[#7A1C38]/50 bg-[#F7E8D8] text-[#5E1128]'
                              : 'border-[#D8B48A]/45 bg-white text-[#7E5D63] hover:bg-[#FAF0E6]'
                          }`}
                        >
                          {name} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Empty / Filtered State */}
              {filteredPhotos.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#D8B48A]/70 bg-[#FFFDF9] px-6 py-14 text-center">
                  <p className="font-serif text-2xl font-medium text-[#7A1C38]">
                    {photos.length === 0 ? 'Your wedding album is waiting' : 'No matching memories'}
                  </p>
                  <p className="mt-1.5 max-w-sm font-sans text-xs sm:text-sm text-[#6B4C52]">
                    {photos.length === 0
                      ? 'Photos snapped or uploaded during the reception will gather right here.'
                      : 'Try clearing your search or resetting the active filters.'}
                  </p>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedAuthor('all');
                        setSelectedMoment('all');
                        setSelectedOrientation('all');
                        setVideosOnly(false);
                      }}
                      className="mt-4 min-h-[40px] cursor-pointer rounded-xl bg-[#8B1E3F] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#7A1C38]"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              ) : viewMode === 'moments' ? (
                /* ================= MOMENT CHAPTERS (Exact Aspect Ratio Masonry) ================= */
                <div className="space-y-7 pb-8">
                  {momentChapters.map((chapter) => (
                    <section key={chapter.id} className="space-y-3">
                      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#D8B48A]/45 pb-2">
                        <div className="min-w-0">
                          <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#7A1C38]">
                            {chapter.label}
                          </h3>
                          <p className="font-sans text-xs text-[#7E5D63]">
                            {chapter.subtitle}
                          </p>
                        </div>
                        <span className="font-sans text-xs font-medium tabular-nums text-[#8C646B]">
                          {chapter.items.length} photo{chapter.items.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="columns-1 gap-3 min-[420px]:columns-2 md:columns-3 lg:columns-4 sm:gap-4">
                        {chapter.items.map((item) =>
                          renderPhotoCard(item, photoIndexMap.get(item.id) ?? 0)
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                /* ================= EDITORIAL ALBUM (Exact Aspect Ratio) ================= */
                <div className="space-y-5 pb-8">
                  {/* Featured Hero Spread — uncropped object-contain */}
                  {filteredPhotos[0] && (() => {
                    const hero = filteredPhotos[0];
                    const heroMeta = metaById[hero.id];
                    const heroNote = noteById[hero.id] || '';
                    const heroDims = naturalDims[hero.id];
                    const heroRatio = heroDims ? formatAspectRatioLabel(heroDims.w, heroDims.h) : '';
                    return (
                      <button
                        type="button"
                        onClick={() => openPhotoInViewer(0)}
                        className="group grid w-full cursor-pointer overflow-hidden rounded-3xl border border-[#D8B48A]/65 bg-[#FFFDF9] text-left shadow-sm transition-colors hover:border-[#A6264B]/50 md:grid-cols-[1.3fr_1fr]"
                      >
                        <div className="relative flex max-h-[420px] w-full items-center justify-center bg-[#1C0B15] p-2 sm:p-3">
                          <img
                            src={hero.imageData}
                            alt={heroNote || `Featured memory by ${hero.uploaderName}`}
                            decoding="async"
                            onLoad={(e) => recordNaturalDims(hero.id, e.currentTarget)}
                            className="max-h-[396px] w-auto max-w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-[1.015]"
                          />
                          {heroMeta && (
                            <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-lg bg-[#1C0B15]/85 px-2.5 py-1 font-sans text-[11px] font-medium text-[#FFE8B0]">
                              <Tag className="h-3 w-3" aria-hidden="true" />
                              <span>{ALBUM_MOMENT_MAP[heroMeta.moment].label}</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col justify-between p-4 sm:p-6">
                          <div>
                            <p className="font-sans text-[11px] font-semibold text-[#A6264B]">
                              {heroMeta
                                ? `${ALBUM_MOMENT_MAP[heroMeta.moment].shortLabel}${heroRatio ? ` · ${heroRatio}` : ''}`
                                : sortMode === 'loved'
                                ? `Most Loved${heroRatio ? ` · ${heroRatio}` : ''}`
                                : `Featured${heroRatio ? ` · ${heroRatio}` : ''}`}
                            </p>
                            {heroNote ? (
                              <p className="mt-1.5 font-serif text-2xl sm:text-3xl italic font-semibold leading-snug text-[#5E1128] break-words">
                                &ldquo;{heroNote}&rdquo;
                              </p>
                            ) : (
                              <p className="mt-1.5 font-serif text-2xl sm:text-3xl italic font-semibold leading-snug text-[#5E1128] break-words">
                                {hero.uploaderName}
                              </p>
                            )}
                            <p className="mt-3 font-sans text-xs text-[#6B4C52]">
                              {heroNote ? (
                                <>
                                  Shared by{' '}
                                  <strong className="font-semibold text-[#692238]">
                                    {hero.uploaderName}
                                  </strong>
                                  {hero.createdAtMs ? ` · ${formatAlbumTime(hero.createdAtMs)}` : ''}
                                </>
                              ) : (
                                hero.createdAtMs ? formatAlbumTime(hero.createdAtMs) : 'Reception photo'
                              )}
                            </p>
                          </div>
                          <div className="mt-4 flex items-center justify-between border-t border-[#D8B48A]/40 pt-3 text-xs text-[#7A1C38]">
                            <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                              <Heart
                                className={`h-4 w-4 ${
                                  hero.heartCount > 0
                                    ? 'fill-[#A6264B] text-[#A6264B]'
                                    : 'text-[#8C646B]'
                                }`}
                                aria-hidden="true"
                              />
                              <span>{hero.heartCount}</span>
                            </span>
                            <span className="font-medium underline decoration-[#D8B48A] underline-offset-4">
                              Open full screen
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })()}

                  {/* Natural Aspect-Ratio Masonry Grid */}
                  <div className="columns-1 gap-3 min-[420px]:columns-2 md:columns-3 lg:columns-4 sm:gap-4">
                    {filteredPhotos.slice(1).map((item, idx) => renderPhotoCard(item, idx + 1))}
                  </div>
                </div>
              )}

              {hasMorePhotos && (
                <div className="flex justify-center pb-8">
                  <button
                    type="button"
                    onClick={onLoadMorePhotos}
                    className="min-h-[44px] cursor-pointer rounded-xl border border-[#D8B48A]/75 bg-white px-6 py-2.5 font-sans text-xs sm:text-sm font-semibold text-[#7A1C38] shadow-xs hover:bg-[#FAF0E6]"
                  >
                    Load More Photos
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : viewMode === 'filmstrip' && currentPhoto ? (
          /* ================= FULL-SCREEN FOCUS VIEWER (Exact Aspect Ratio + Redundant Back) ================= */
          <div className="flex h-full min-h-0 flex-col">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative flex min-h-0 flex-1 items-center justify-center bg-[#180A14] px-2 py-2 sm:px-12 sm:py-4"
            >
              {/* Redundant on-stage Back button for effortless mobile thumb reach */}
              <button
                type="button"
                onClick={returnToAlbum}
                aria-label="Return to album grid"
                className="absolute left-2.5 top-2.5 z-20 inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-black/60 px-3 font-sans text-xs font-semibold text-white hover:bg-black/85"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>

              {currentRatioLabel && (
                <span className="pointer-events-none absolute right-2.5 top-2.5 z-10 rounded-full bg-black/55 px-2.5 py-1 font-sans text-[10px] font-medium tabular-nums text-[#FFE8B0]">
                  {currentRatioLabel}
                </span>
              )}

              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPhoto(-1)}
                  aria-label="Previous photo"
                  className="absolute left-2 sm:left-3 top-1/2 z-10 flex h-10 w-10 sm:h-11 sm:w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition-colors hover:bg-black/80"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              )}

              {currentPhoto.mediaType === 'video' &&
              currentPhoto.driveFileId &&
              playingVideoId === currentPhoto.id ? (
                <iframe
                  src={buildDriveVideoPreviewUrl(currentPhoto.driveFileId)}
                  title={currentNote || `Video by ${currentPhoto.uploaderName}`}
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  allow="autoplay; fullscreen"
                  allowFullScreen
                  className="h-full max-h-[60vh] w-full max-w-4xl rounded-xl border-0 bg-black"
                />
              ) : (
                <div className="relative flex max-h-full max-w-full items-center justify-center">
                  <img
                    key={currentPhoto.id}
                    src={currentPhoto.imageData}
                    alt={
                      currentNote ||
                      `Reception ${currentPhoto.mediaType === 'video' ? 'video' : 'memory'} by ${currentPhoto.uploaderName}`
                    }
                    decoding="async"
                    onLoad={(e) => recordNaturalDims(currentPhoto.id, e.currentTarget)}
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                  {currentPhoto.mediaType === 'video' && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      {currentPhoto.driveFileId ? (
                        <button
                          type="button"
                          onClick={() => setPlayingVideoId(currentPhoto.id)}
                          className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 rounded-full border border-[#FFE8B0]/85 bg-[#1C0B15]/85 px-6 font-sans text-sm font-semibold text-[#FFE8B0] shadow-xl transition-transform hover:scale-105"
                        >
                          <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                          <span>
                            Play Video
                            {currentPhoto.videoDurationSec
                              ? ` · ${formatVideoDuration(currentPhoto.videoDurationSec)}`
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

              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPhoto(1)}
                  aria-label="Next photo"
                  className="absolute right-2 sm:right-3 top-1/2 z-10 flex h-10 w-10 sm:h-11 sm:w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition-colors hover:bg-black/80"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Responsive Manual Tag / Note & Action Dock */}
            <div className="max-h-[44dvh] shrink-0 overflow-y-auto overscroll-y-contain border-t border-[#D8B48A]/45 bg-[#FFFDF9] px-3 py-2.5 sm:px-5 sm:py-3">
              <div className="mx-auto max-w-5xl space-y-2.5">
                {editingPhotoId === currentPhoto.id ? (
                  <form
                    onSubmit={(e) => saveEditedPhotoMeta(currentPhoto, e)}
                    className="space-y-2 rounded-2xl border border-[#D8B48A]/65 bg-[#FFF9F2] p-3 text-left"
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {ALBUM_MOMENTS.map((m) => {
                        const selected = editMoment === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setEditMoment(m.id)}
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap transition-colors ${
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
                    <textarea
                      rows={2}
                      value={editNote}
                      maxLength={RECEPTION_PHOTO_AI_DESC_MAX_LENGTH}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Write your own description for this photo (optional)..."
                      aria-label="Your description for this photo"
                      className="w-full resize-none rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-2 font-sans text-xs text-[#3C262B] focus:border-[#8B1E3F] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPhotoId(null)}
                        className="min-h-[34px] cursor-pointer rounded-lg border border-[#D8B48A]/70 bg-white px-3 font-sans text-xs font-medium text-[#6B4C52]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-[#8B1E3F] px-3.5 font-sans text-xs font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {currentMeta && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#F7E8D8] px-2 py-0.5 font-sans text-[10px] font-semibold text-[#7A1C38]">
                          <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{ALBUM_MOMENT_MAP[currentMeta.moment].label}</span>
                        </span>
                      )}
                      {currentNote && (
                        <p className="mt-1 font-serif text-base sm:text-lg italic font-semibold leading-snug text-[#5E1128]">
                          &ldquo;{currentNote}&rdquo;
                        </p>
                      )}
                      <p className="mt-0.5 font-sans text-[11px] tabular-nums text-[#6B4C52]">
                        {safeIndex + 1} / {filteredPhotos.length} · Shared by{' '}
                        <strong className="font-semibold text-[#692238]">
                          {currentPhoto.uploaderName}
                        </strong>
                        {currentPhoto.createdAtMs ? ` · ${formatAlbumTime(currentPhoto.createdAtMs)}` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditingPhoto(currentPhoto)}
                        aria-label="Tag moment or edit description"
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-2.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                        <span>{currentMeta || currentNote ? 'Edit' : 'Tag'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => void onLikePhoto(currentPhoto.id, e)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-2.5 font-sans text-xs font-semibold tabular-nums text-[#7A1C38] hover:bg-[#FAF0E6]"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            currentPhoto.heartCount > 0
                              ? 'fill-[#A6264B] text-[#A6264B]'
                              : 'text-[#8C646B]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{currentPhoto.heartCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownloadOriginal(currentPhoto)}
                        title="Download exact photo with original aspect ratio"
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8B48A]/80 bg-[#FFF9F0] px-3 font-sans text-xs font-semibold text-[#7A1C38] hover:bg-[#F7E8D8]"
                      >
                        <ImageDown className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                        <span>{currentPhoto.mediaType === 'video' ? 'Cover' : 'Download'}</span>
                      </button>
                      {currentPhoto.mediaType !== 'video' && (
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={() => void onSaveFramed(currentPhoto)}
                          title="Save keepsake Polaroid with exact aspect ratio"
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3 font-sans text-xs font-semibold text-white disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                          <span>Polaroid</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => void onShareFramed(currentPhoto)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-2.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-60"
                      >
                        <Share2 className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                        <span className="hidden sm:inline">Share</span>
                      </button>
                      {activeDriveUrl && isSignedIn && (
                        <a
                          href={activeDriveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-[#FFF9F0] px-2.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#F7E8D8]"
                        >
                          <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                          <span className="hidden sm:inline">Drive</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Filmstrip Thumbnails — uncropped object-contain */}
                <div
                  ref={thumbsRef}
                  className="flex gap-1.5 overflow-x-auto pb-0.5 touch-pan-x [scrollbar-width:thin]"
                >
                  {filteredPhotos.map((thumb, idx) => {
                    const selected = idx === safeIndex;
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        data-thumb-index={idx}
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Jump to photo ${idx + 1} by ${thumb.uploaderName}`}
                        className={`flex h-11 w-14 sm:h-12 sm:w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 bg-[#1C0B15] transition-opacity ${
                          selected
                            ? 'border-[#8B1E3F] opacity-100'
                            : 'border-transparent opacity-55 hover:opacity-95'
                        }`}
                      >
                        <img
                          src={thumb.imageData}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="max-h-full max-w-full object-contain"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : currentPhoto ? (
          /* ================= CINEMATIC SLIDESHOW (Random Transitions + Exact Aspect Ratio) ================= */
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative flex h-full min-h-0 flex-col bg-[#12060E] px-3 py-3 sm:px-6 sm:py-5"
          >
            <button
              type="button"
              onClick={returnToAlbum}
              aria-label="Back to album grid"
              className="absolute left-3 top-3 z-20 inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-black/60 px-3 font-sans text-xs font-semibold text-white hover:bg-black/85"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden [perspective:1200px]">
              <AnimatePresence mode="sync" custom={activeTransition}>
                <motion.div
                  key={`${currentPhoto.id}-${slideStepSeq}`}
                  custom={activeTransition}
                  variants={SLIDE_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="absolute inset-0 flex items-center justify-center p-1 sm:p-2 [transform-style:preserve-3d]"
                >
                  <div className="relative flex max-h-full max-w-full items-center justify-center">
                    <img
                      src={currentPhoto.imageData}
                      alt={currentNote || `Reception ${currentPhoto.mediaType === 'video' ? 'video' : 'memory'} by ${currentPhoto.uploaderName}`}
                      decoding="async"
                      onLoad={(e) => recordNaturalDims(currentPhoto.id, e.currentTarget)}
                      className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
                    />
                    {currentPhoto.mediaType === 'video' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSlideshowPlaying(false);
                          setViewMode('filmstrip');
                          if (currentPhoto.driveFileId) {
                            setPlayingVideoId(currentPhoto.id);
                          }
                        }}
                        className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-[#FFE8B0]/85 bg-[#1C0B15]/82 px-5 font-sans text-xs font-semibold text-[#FFE8B0] shadow-lg absolute"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>
                          Watch Video
                          {currentPhoto.videoDurationSec
                            ? ` · ${formatVideoDuration(currentPhoto.videoDurationSec)}`
                            : ''}
                        </span>
                      </button>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mx-auto mt-3 flex w-full max-w-4xl shrink-0 flex-col items-center gap-2.5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1 text-center sm:text-left">
                {currentMeta && (
                  <p className="font-sans text-[11px] font-medium text-[#E5C59A]">
                    {ALBUM_MOMENT_MAP[currentMeta.moment].label}
                  </p>
                )}
                {currentNote && (
                  <p className="truncate font-serif text-xl sm:text-2xl italic font-medium text-[#FFF4E4]">
                    &ldquo;{currentNote}&rdquo;
                  </p>
                )}
                <p className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-sans text-[11px] tabular-nums text-[#DEC6CE] sm:justify-start">
                  <span>
                    {safeIndex + 1} / {filteredPhotos.length} · {currentPhoto.uploaderName}
                    {currentPhoto.createdAtMs ? ` · ${formatAlbumTime(currentPhoto.createdAtMs)}` : ''}
                  </span>
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepPhoto(-1)}
                  aria-label="Previous slide"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideshowPlaying((p) => !p)}
                  aria-label={slideshowPlaying ? 'Pause slideshow' : 'Play slideshow'}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#8B1E3F] px-4 font-sans text-xs font-semibold text-white hover:bg-[#A6264B]"
                >
                  {slideshowPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideshowIntervalSec((s) => (s === 4 ? 7 : 4))}
                  className="h-10 cursor-pointer rounded-full border border-white/20 bg-white/10 px-3 font-sans text-xs font-medium tabular-nums text-[#FFF4E4] hover:bg-white/20"
                >
                  {slideshowIntervalSec}s
                </button>
                <button
                  type="button"
                  onClick={() => stepPhoto(1)}
                  aria-label="Next slide"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
};
