import {
  RECEPTION_PHOTO_AI_DESC_MAX_LENGTH,
  RECEPTION_PHOTO_AI_MOMENT_PATTERN,
  RECEPTION_PHOTO_AI_MOOD_MAX_LENGTH,
  RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH,
} from '../firebase';

export type AlbumMomentId =
  | 'couple'
  | 'ceremony'
  | 'family'
  | 'celebration'
  | 'details'
  | 'candid';

export interface AlbumMomentMeta {
  id: AlbumMomentId;
  label: string;
  shortLabel: string;
  subtitle: string;
  order: number;
}

export const ALBUM_MOMENTS: readonly AlbumMomentMeta[] = [
  {
    id: 'couple',
    label: 'Couple Portraits',
    shortLabel: 'Couple',
    subtitle: 'Intimate vertical portraits and timeless frames',
    order: 0,
  },
  {
    id: 'ceremony',
    label: 'Ceremony & Stage',
    shortLabel: 'Stage',
    subtitle: 'Stage blessings, floral arches, and grand moments',
    order: 1,
  },
  {
    id: 'family',
    label: 'Family & Group Shots',
    shortLabel: 'Family',
    subtitle: 'Wide gatherings, loved ones, and warm smiles together',
    order: 2,
  },
  {
    id: 'celebration',
    label: 'Joy & Celebration',
    shortLabel: 'Celebration',
    subtitle: 'Glowing lights, lively energy, and evening festivities',
    order: 3,
  },
  {
    id: 'details',
    label: 'Decor & Details',
    shortLabel: 'Details',
    subtitle: 'Rich colors, floral styling, attire, and heirloom craft',
    order: 4,
  },
  {
    id: 'candid',
    label: 'Candid Moments',
    shortLabel: 'Candid',
    subtitle: 'Unscripted warmth and spontaneous reception memories',
    order: 5,
  },
] as const;

export const ALBUM_MOMENT_MAP: Record<AlbumMomentId, AlbumMomentMeta> = {
  couple: ALBUM_MOMENTS[0],
  ceremony: ALBUM_MOMENTS[1],
  family: ALBUM_MOMENTS[2],
  celebration: ALBUM_MOMENTS[3],
  details: ALBUM_MOMENTS[4],
  candid: ALBUM_MOMENTS[5],
};

export interface PhotoAiMetadata {
  moment: AlbumMomentId;
  title: string;
  mood: string;
  description: string;
}

export type PhotoOrientation = 'portrait' | 'landscape' | 'square';

export function isValidAlbumMoment(value: unknown): value is AlbumMomentId {
  return typeof value === 'string' && RECEPTION_PHOTO_AI_MOMENT_PATTERN.test(value);
}

const LOCAL_CACHE_KEY = 'rafid_dilruba_album_tags_v3';

export function loadLocalAiCache(): Record<string, PhotoAiMetadata> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, PhotoAiMetadata> = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      if (!isValidAlbumMoment(rec.moment)) continue;
      const title =
        typeof rec.title === 'string'
          ? rec.title.trim().slice(0, RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH)
          : '';
      const mood =
        typeof rec.mood === 'string'
          ? rec.mood.trim().slice(0, RECEPTION_PHOTO_AI_MOOD_MAX_LENGTH)
          : '';
      const description =
        typeof rec.description === 'string'
          ? rec.description.trim().slice(0, RECEPTION_PHOTO_AI_DESC_MAX_LENGTH)
          : '';
      out[id] = {
        moment: rec.moment,
        title,
        mood: mood || 'Tagged',
        description,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalAiCache(map: Record<string, PhotoAiMetadata>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getOrientationFromRatio(ratio: number): PhotoOrientation {
  if (ratio > 1.12) return 'landscape';
  if (ratio < 0.89) return 'portrait';
  return 'square';
}

export function formatAspectRatioLabel(width: number, height: number): string {
  if (!width || !height) return '';
  const ratio = width / height;
  const presets: Array<[number, string]> = [
    [1, '1:1'],
    [4 / 5, '4:5'],
    [5 / 4, '5:4'],
    [3 / 4, '3:4'],
    [4 / 3, '4:3'],
    [2 / 3, '2:3'],
    [3 / 2, '3:2'],
    [9 / 16, '9:16'],
    [16 / 9, '16:9'],
  ];
  for (const [target, label] of presets) {
    if (Math.abs(ratio - target) / target < 0.06) {
      return label;
    }
  }
  return ratio >= 1 ? `${ratio.toFixed(1)}:1` : `1:${(1 / ratio).toFixed(1)}`;
}

/**
 * Returns the uploader's/admin's genuine manual note, ignoring legacy auto-generated
 * or moment-label placeholder strings so fake descriptions never display.
 */
export function resolveManualPhotoNote(
  caption: string,
  meta: PhotoAiMetadata | null
): string {
  const cleanCaption = caption.trim();
  if (!meta) return cleanCaption;
  if (meta.mood === 'Tagged') {
    const momentMeta = ALBUM_MOMENT_MAP[meta.moment];
    const rawDesc = meta.description.trim();
    if (
      !rawDesc ||
      rawDesc === momentMeta.shortLabel ||
      rawDesc === momentMeta.label
    ) {
      return cleanCaption;
    }
    return rawDesc;
  }
  // Ignore old auto-generated descriptions stored before manual-only pivot; fall back to real caption
  return cleanCaption;
}
