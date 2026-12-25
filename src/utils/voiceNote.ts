import {
  BLESSING_AUDIO_DATA_PREFIXES,
  BLESSING_AUDIO_MAX_DATA_LENGTH,
  BLESSING_AUDIO_MAX_DURATION_SEC,
  BLESSING_AUDIO_MIME_PATTERN,
  BLESSING_AUDIO_MIN_DATA_LENGTH,
} from '../firebase';

export const VOICE_NOTE_MAX_RECORD_SEC = 30;
export const VOICE_NOTE_BITRATE_BPS = 24000;

export type AllowedVoiceMimeType =
  | 'audio/webm'
  | 'audio/mp4'
  | 'audio/ogg'
  | 'audio/mpeg';

export interface VoiceNoteDraft {
  audioData: string;
  audioDurationSec: number;
  audioMimeType: AllowedVoiceMimeType;
  byteSize: number;
}

export function normalizeVoiceMimeType(rawType?: string | null): AllowedVoiceMimeType {
  const lower = (rawType || '').toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) {
    return 'audio/mp4';
  }
  if (lower.includes('ogg')) {
    return 'audio/ogg';
  }
  if (lower.includes('mpeg') || lower.includes('mp3')) {
    return 'audio/mpeg';
  }
  return 'audio/webm';
}

export function pickSupportedRecorderMimeType(): string | undefined {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Continue trying next candidate
    }
  }
  return undefined;
}

export function formatAudioDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function isSafeVoiceNoteDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (
    value.length < BLESSING_AUDIO_MIN_DATA_LENGTH ||
    value.length > BLESSING_AUDIO_MAX_DATA_LENGTH
  ) {
    return false;
  }
  return BLESSING_AUDIO_DATA_PREFIXES.some((prefix) => value.startsWith(prefix));
}

export function isSafeVoiceMimeType(value: unknown): value is AllowedVoiceMimeType {
  return typeof value === 'string' && BLESSING_AUDIO_MIME_PATTERN.test(value);
}

export function sanitizeVoiceDurationSec(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > BLESSING_AUDIO_MAX_DURATION_SEC) return undefined;
  return rounded;
}

export function blobToNormalizedAudioDataUrl(
  blob: Blob,
  mimeType: AllowedVoiceMimeType
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read recorded voice note.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      const base64Body = commaIdx >= 0 ? result.slice(commaIdx + 1).trim() : '';
      if (!base64Body) {
        reject(new Error('Voice recording was empty. Please try again.'));
        return;
      }
      const normalized = `data:${mimeType};base64,${base64Body}`;
      if (normalized.length > BLESSING_AUDIO_MAX_DATA_LENGTH) {
        reject(
          new Error(
            'Voice note is a little too large. Please keep it shorter (under 30 seconds).'
          )
        );
        return;
      }
      resolve(normalized);
    };
    reader.onerror = () => reject(new Error('Could not process your voice recording.'));
    reader.readAsDataURL(blob);
  });
}

export async function readAudioDurationFromBlob(blob: Blob): Promise<number> {
  if (typeof document === 'undefined') return 1;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const duration = await new Promise<number>((resolve) => {
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      const done = (val: number) => {
        audio.onloadedmetadata = null;
        audio.onerror = null;
        resolve(val);
      };
      const timer = window.setTimeout(() => done(1), 1500);
      audio.onloadedmetadata = () => {
        window.clearTimeout(timer);
        done(
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : 1
        );
      };
      audio.onerror = () => {
        window.clearTimeout(timer);
        done(1);
      };
      audio.src = objectUrl;
    });
    return Math.min(BLESSING_AUDIO_MAX_DURATION_SEC, Math.max(1, Math.round(duration)));
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
