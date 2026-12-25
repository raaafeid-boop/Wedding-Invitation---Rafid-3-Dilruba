import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Flame,
  HardDrive,
  LogIn,
  LogOut,
  Mail,
  Mic,
  PenLine,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  BLESSING_MAX_SENDER_LENGTH,
  BLESSING_MAX_TEXT_LENGTH,
  getSafeCurrentPageUrl,
  GUEST_MAX_PHONE_LENGTH,
  GUEST_PHONE_PATTERN,
  isEmbeddedIframe,
  isInAppBrowser,
  isMobileDevice,
  PHOTO_WALL_MAX_URL_LENGTH,
  PHOTO_WALL_MIN_URL_LENGTH,
  PHOTO_WALL_URL_PATTERN,
  PREFERRED_DRIVE_EMAIL,
  preloadGoogleIdentityScript,
} from '../firebase';
import { isSafeDriveViewUrl } from '../utils/googleDrive';
import { GOOGLE_APPS_SCRIPT_CODE } from '../utils/driveBridge';
import { isSafeStoredPhotoData } from '../utils/photoCompression';
import { LEGACY_BLESSINGS } from '../data/legacyBlessings';
import { primeWebAudio } from '../utils/sound';
import { type SentBlessingReceipt } from '../utils/lanternThemes';
import {
  blobToNormalizedAudioDataUrl,
  formatAudioDuration,
  isSafeVoiceNoteDataUrl,
  normalizeVoiceMimeType,
  pickSupportedRecorderMimeType,
  readAudioDurationFromBlob,
  VOICE_NOTE_BITRATE_BPS,
  VOICE_NOTE_MAX_RECORD_SEC,
  type VoiceNoteDraft,
} from '../utils/voiceNote';
import { VoiceNotePlayer } from './VoiceNotePlayer';

export interface SharedBlessing {
  id: string;
  text: string;
  sender?: string;
  colorIndex: number;
  createdAtMs: number;
  heartCount?: number;
  lastHeartAtMs?: number;
  audioData?: string;
  audioDurationSec?: number;
  audioMimeType?: string;
}

export interface GuestRecord {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  createdAtMs: number;
}

interface ShowerOfBlessingsProps {
  isInteractive: boolean;
  wishes: SharedBlessing[];
  guests: GuestRecord[];
  currentGuestProfile: GuestRecord | null;
  user: User | null;
  authReady: boolean;
  onSendWish: (
    text: string,
    sender: string,
    phone?: string,
    voiceNote?: VoiceNoteDraft | null
  ) => Promise<SentBlessingReceipt | void>;
  onPreviewKeepsake: (blessing: SentBlessingReceipt) => void;
  onLaunchSkyLantern: (blessing: SentBlessingReceipt) => void;
  onDeleteWish: (blessingId: string) => Promise<void>;
  onDeleteGuest: (guestId: string) => Promise<void>;
  onImportLegacyBlessings: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignInRedirect: () => Promise<void>;
  onSignOut: () => Promise<void>;
  redirectAuthNote?: string | null;
  sharedAlbumUrl: string;
  onSaveSharedAlbumUrl: (url: string) => Promise<void>;
  onClearSharedAlbumUrl: () => Promise<void>;
  photoDeleteRequests: Array<{
    id: string;
    imageData: string;
    caption: string;
    uploaderName: string;
    deleteRequestReason?: string;
    driveFileId?: string;
  }>;
  onApproveDeletePhoto: (
    photoId: string,
    options?: { deleteFromDrive?: boolean }
  ) => Promise<string | void>;
  onDismissDeleteRequest: (photoId: string) => Promise<void>;
  driveConnected: boolean;
  driveBridgeConfigured: boolean;
  driveAccountEmail: string | null;
  driveFolderUrl: string;
  drivePendingBackupCount: number;
  driveBackupStatus: string | null;
  driveAutoSync: boolean;
  onToggleDriveAutoSync: (enabled: boolean) => void;
  onConnectDrive: () => Promise<void>;
  onDisconnectDrive: () => void;
  onBackupPhotosToDrive: () => Promise<string>;
  onTestDriveBridge: () => Promise<string>;
  onSyncDriveBridgeLinks: () => Promise<string>;
}

const PRESET_WISHES = [
  'Endless love & laughter',
  'Happily ever after',
  'Two hearts, one home',
  'Blessings always',
];

export const ShowerOfBlessings: React.FC<ShowerOfBlessingsProps> = ({
  isInteractive,
  wishes,
  guests,
  currentGuestProfile,
  user,
  authReady,
  onSendWish,
  onPreviewKeepsake,
  onLaunchSkyLantern,
  onDeleteWish,
  onDeleteGuest,
  onImportLegacyBlessings,
  onSignIn,
  onSignInRedirect,
  onSignOut,
  redirectAuthNote,
  sharedAlbumUrl,
  onSaveSharedAlbumUrl,
  onClearSharedAlbumUrl,
  photoDeleteRequests,
  onApproveDeletePhoto,
  onDismissDeleteRequest,
  driveConnected,
  driveBridgeConfigured,
  driveAccountEmail,
  driveFolderUrl,
  drivePendingBackupCount,
  driveBackupStatus,
  driveAutoSync,
  onToggleDriveAutoSync,
  onConnectDrive,
  onDisconnectDrive,
  onBackupPhotosToDrive,
  onTestDriveBridge,
  onSyncDriveBridgeLinks,
}) => {
  const [senderName, setSenderName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [wishText, setWishText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [importingLegacy, setImportingLegacy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingGuestId, setDeletingGuestId] = useState<string | null>(null);
  const [reviewingPhotoId, setReviewingPhotoId] = useState<string | null>(null);
  const [confirmingDriveReqId, setConfirmingDriveReqId] = useState<string | null>(null);
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [backingUpDrive, setBackingUpDrive] = useState(false);
  const [testingBridge, setTestingBridge] = useState(false);
  const [syncingBridgeLinks, setSyncingBridgeLinks] = useState(false);
  const [showBridgeSetup, setShowBridgeSetup] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [driveNote, setDriveNote] = useState<string | null>(null);
  const [copiedDriveUrl, setCopiedDriveUrl] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [albumUrlDraft, setAlbumUrlDraft] = useState(sharedAlbumUrl);
  const [savingAlbumUrl, setSavingAlbumUrl] = useState(false);
  const [albumUrlNote, setAlbumUrlNote] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [showNewTabHint, setShowNewTabHint] = useState(false);
  const [showRedirectOption, setShowRedirectOption] = useState(false);
  const [nameRequiredError, setNameRequiredError] = useState(false);
  const [lastSentBlessing, setLastSentBlessing] = useState<SentBlessingReceipt | null>(null);
  const [pendingPresetWish, setPendingPresetWish] = useState<string | null>(null);
  const [draftPresetText, setDraftPresetText] = useState('');
  const [confirmNameError, setConfirmNameError] = useState(false);
  const [confirmMessageError, setConfirmMessageError] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState<VoiceNoteDraft | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [processingVoice, setProcessingVoice] = useState(false);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const mediaStreamRef = React.useRef<MediaStream | null>(null);
  const voiceFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const recordedChunksRef = React.useRef<Blob[]>([]);
  const recordTimerRef = React.useRef<number | null>(null);
  const recordStartMsRef = React.useRef<number>(0);

  const stopMediaTracks = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop error
        }
      }
      stopMediaTracks();
    };
  }, []);

  const stopVoiceRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        stopMediaTracks();
        setIsRecordingVoice(false);
      }
    } else {
      stopMediaTracks();
      setIsRecordingVoice(false);
    }
  };

  const handleVoiceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVoiceError(null);
    setProcessingVoice(true);
    try {
      const lowerName = file.name.toLowerCase();
      const rawType = (file.type || '').toLowerCase();
      const isAllowedType =
        rawType.startsWith('audio/') ||
        /\.(m4a|mp4|mp3|mpeg|webm|ogg|oga)$/.test(lowerName);
      if (!isAllowedType) {
        setVoiceError('Please choose an audio clip (MP3, M4A, WebM, or OGG).');
        return;
      }
      const normalizedMime = normalizeVoiceMimeType(rawType || lowerName);
      const audioData = await blobToNormalizedAudioDataUrl(file, normalizedMime);
      const measuredSec = await readAudioDurationFromBlob(file);
      setVoiceDraft({
        audioData,
        audioDurationSec: measuredSec,
        audioMimeType: normalizedMime,
        byteSize: file.size,
      });
    } catch (err) {
      setVoiceError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not attach that audio clip. Please keep it short (under 180 KB).'
      );
    } finally {
      setProcessingVoice(false);
    }
  };

  const closeVoiceModal = () => {
    if (isRecordingVoice) {
      stopVoiceRecording();
    } else {
      stopMediaTracks();
    }
    setVoiceModalOpen(false);
  };

  const openVoiceModal = () => {
    setVoiceError(null);
    setStatusNote(null);
    setVoiceModalOpen(true);
  };

  useEffect(() => {
    if (!voiceModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !processingVoice) {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            stopMediaTracks();
            setIsRecordingVoice(false);
          }
        }
        setVoiceModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [voiceModalOpen, processingVoice]);

  const startVoiceRecording = async () => {
    if (isRecordingVoice || processingVoice || submitting) return;
    setVoiceError(null);
    setStatusNote(null);

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setVoiceError('Microphone recording requires a secure HTTPS page. You can upload an audio clip instead.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError('Live recording is unavailable in this browser. Try Safari/Chrome or upload a short audio clip.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      const supportedMime = pickSupportedRecorderMimeType();
      const recorderOptions: MediaRecorderOptions = {
        audioBitsPerSecond: VOICE_NOTE_BITRATE_BPS,
      };
      if (supportedMime) {
        recorderOptions.mimeType = supportedMime;
      }

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, recorderOptions);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      setRecordingSec(0);
      setVoiceDraft(null);
      setIsRecordingVoice(true);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const elapsedSec = Math.max(
          1,
          Math.round((Date.now() - recordStartMsRef.current) / 1000)
        );
        stopMediaTracks();
        setIsRecordingVoice(false);
        const chunks = recordedChunksRef.current;
        recordedChunksRef.current = [];
        if (chunks.length === 0) {
          setVoiceError('No audio captured. Please try recording again.');
          return;
        }

        setProcessingVoice(true);
        try {
          const normalizedMime = normalizeVoiceMimeType(recorder.mimeType || supportedMime);
          const blob = new Blob(chunks, { type: normalizedMime });
          const audioData = await blobToNormalizedAudioDataUrl(blob, normalizedMime);
          const measuredSec = await readAudioDurationFromBlob(blob);
          const finalDuration = Math.min(
            VOICE_NOTE_MAX_RECORD_SEC,
            Math.max(elapsedSec, measuredSec, 1)
          );
          setVoiceDraft({
            audioData,
            audioDurationSec: finalDuration,
            audioMimeType: normalizedMime,
            byteSize: blob.size,
          });
        } catch (err) {
          setVoiceError(
            err instanceof Error && err.message
              ? err.message
              : 'Could not save your voice note. Please try a shorter recording.'
          );
        } finally {
          setProcessingVoice(false);
        }
      };

      recorder.onerror = () => {
        stopMediaTracks();
        setIsRecordingVoice(false);
        setVoiceError('Microphone recording stopped unexpectedly. Please try again.');
      };

      recorder.start(250);
      recordTimerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordingSec(Math.min(VOICE_NOTE_MAX_RECORD_SEC, sec));
        if (sec >= VOICE_NOTE_MAX_RECORD_SEC) {
          stopVoiceRecording();
        }
      }, 250);
    } catch (err) {
      stopMediaTracks();
      setIsRecordingVoice(false);
      const errName = (err as { name?: string })?.name ?? '';
      const errMsg = (err as { message?: string })?.message?.toLowerCase() ?? '';

      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setVoiceError('No microphone was found on this device. Connect a mic or upload an audio clip below.');
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setVoiceError('Your microphone is currently busy in another app or tab. Close it and tap Try Again.');
      } else if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError' ||
        errMsg.includes('policy') ||
        errMsg.includes('permission')
      ) {
        setVoiceError(
          inIframe
            ? 'This embedded preview blocks the microphone so it does not ask for permission on Part 1. On the live wedding site, clicking Allow Microphone & Record prompts right here in place — or tap Upload Audio below to attach a voice clip now.'
            : 'Microphone permission is blocked. Click the lock / site-settings icon in your browser address bar, set Microphone to Allow, then tap Try Again below (or upload an audio clip).'
        );
      } else {
        setVoiceError(
          'Could not start microphone recording right now. Tap Try Again or upload a short audio clip below.'
        );
      }
    }
  };

  useEffect(() => {
    setAlbumUrlDraft(sharedAlbumUrl);
  }, [sharedAlbumUrl]);

  const isAdmin = Boolean(
    user?.emailVerified && user.email === ADMIN_EMAIL
  );
  const missingLegacyCount = isAdmin
    ? LEGACY_BLESSINGS.filter((item) => !wishes.some((w) => w.id === item.id)).length
    : 0;

  // Preload Google Identity script ahead of time so mobile Safari/Chrome
  // allow the Drive OAuth popup synchronously on tap.
  useEffect(() => {
    if (isAdmin && !driveBridgeConfigured) {
      preloadGoogleIdentityScript();
    }
  }, [isAdmin, driveBridgeConfigured]);

  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const confirmNameInputRef = React.useRef<HTMLInputElement>(null);
  const confirmMessageInputRef = React.useRef<HTMLTextAreaElement>(null);
  const inIframe = isEmbeddedIframe();
  const isMobile = isMobileDevice();
  const inAppWebView = isInAppBrowser();

  const closePresetConfirmModal = () => {
    setPendingPresetWish(null);
    setDraftPresetText('');
    setConfirmNameError(false);
    setConfirmMessageError(false);
  };

  useEffect(() => {
    if (!pendingPresetWish) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      confirmNameInputRef.current?.focus();
    }, 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setPendingPresetWish(null);
        setDraftPresetText('');
        setConfirmNameError(false);
        setConfirmMessageError(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pendingPresetWish, submitting]);

  // Restore draft wish if returning from a mobile redirect sign-in
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem('wedding_draft_wish_v1');
      if (!raw) return;
      window.sessionStorage.removeItem('wedding_draft_wish_v1');
      const parsed = JSON.parse(raw) as { sender?: string; phone?: string; text?: string };
      if (parsed.sender) setSenderName(parsed.sender.slice(0, BLESSING_MAX_SENDER_LENGTH));
      if (parsed.phone) setPhoneNumber(parsed.phone.slice(0, GUEST_MAX_PHONE_LENGTH));
      if (parsed.text) setWishText(parsed.text.slice(0, BLESSING_MAX_TEXT_LENGTH));
    } catch {
      // Ignore invalid or blocked sessionStorage
    }
  }, []);

  useEffect(() => {
    if (redirectAuthNote && !user) {
      setStatusNote(redirectAuthNote);
      setShowRedirectOption(!inIframe && isMobile);
    }
  }, [redirectAuthNote, user, inIframe, isMobile]);

  // Recover gracefully if a mobile browser drops window.opener and hangs signInWithPopup
  useEffect(() => {
    const authAttemptActive = signingIn || (submitting && !user);
    if (!authAttemptActive || user) return;

    let recoveryTimer: number | null = null;
    const armRecovery = (delayMs: number) => {
      if (recoveryTimer !== null) window.clearTimeout(recoveryTimer);
      recoveryTimer = window.setTimeout(() => {
        setSigningIn(false);
        setSubmitting(false);
        if (inAppWebView) {
          setStatusNote(
            'In-app browsers often block Google sign-in. Tap the menu (••• / Share) and choose "Open in Safari" or "Open in Chrome".'
          );
          setShowRedirectOption(false);
          setShowNewTabHint(false);
        } else {
          setStatusNote(
            !inIframe && isMobile
              ? 'Google sign-in popup did not return to this tab. Tap "Use redirect sign-in" below to sign in directly.'
              : 'Google sign-in did not complete. Please allow popups or open the invitation in a new tab.'
          );
          setShowRedirectOption(!inIframe && isMobile);
          setShowNewTabHint(inIframe);
        }
      }, delayMs);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        armRecovery(2200);
      }
    };

    armRecovery(45000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);
    return () => {
      if (recoveryTimer !== null) window.clearTimeout(recoveryTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [signingIn, submitting, user, inIframe, isMobile, inAppWebView]);

  // Never auto-fill sender name — guests must always enter their name manually before sending
  useEffect(() => {
    if (!user) {
      setPhoneNumber('');
      return;
    }
    setSigningIn(false);
    setShowRedirectOption(false);
    setShowNewTabHint(false);
    if (currentGuestProfile?.phone) {
      setPhoneNumber((prev) => prev || currentGuestProfile.phone || '');
    }
  }, [currentGuestProfile, user]);

  const handleAuthOrSendError = (err: unknown, context: 'signin' | 'wish') => {
    const code = (err as { code?: string })?.code ?? '';
    const msg = err instanceof Error ? err.message : '';

    if (code === 'auth/missing-sender') {
      setNameRequiredError(true);
      setStatusNote('Please enter your name before sending a blessing.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      nameInputRef.current?.focus();
      return;
    }
    if (
      code === 'auth/in-app-browser' ||
      (inAppWebView &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/popup-closed-by-user' ||
          code === 'auth/cancelled-popup-request' ||
          code === 'auth/web-storage-unsupported' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/internal-error'))
    ) {
      setStatusNote(
        'In-app browsers (like WhatsApp, Messenger, or Instagram) block Google sign-in. Please tap the menu (••• / Share) and choose "Open in Safari" or "Open in Chrome".'
      );
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      setStatusNote(
        inIframe && isMobile
          ? 'Google sign-in cannot open inside this embedded mobile view. Tap "Open invitation in a new tab" below to sign in.'
          : !inIframe && isMobile
            ? 'Sign-in popup closed. Try again or tap "Use redirect sign-in" below.'
            : inIframe
              ? 'Sign-in popup was closed before completing. Try again, or open the invitation in a new tab if your browser restricts preview popups.'
              : context === 'signin'
                ? 'Sign-in was cancelled. Click the button again whenever you are ready.'
                : 'Sign-in was cancelled. Sign in with Google anytime to share your blessing.'
      );
      setShowNewTabHint(inIframe);
      setShowRedirectOption(!inIframe && isMobile);
      return;
    }
    if (code === 'auth/popup-blocked') {
      setStatusNote(
        inIframe
          ? 'Your browser blocked the Google sign-in popup inside this preview. Tap "Open invitation in a new tab" below to sign in.'
          : isMobile
            ? 'Your mobile browser blocked popups. Tap "Use redirect sign-in" below or allow popups in browser settings.'
            : 'Please allow popups in your browser to sign in with Google.'
      );
      setShowNewTabHint(inIframe);
      setShowRedirectOption(!inIframe && isMobile);
      return;
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      setStatusNote(
        `Google sign-in is not authorized on ${host}. Please add this domain in Firebase Authentication settings or open the hosted invitation link.`
      );
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }
    if (code === 'auth/operation-not-allowed') {
      setStatusNote('Google sign-in is not enabled on this Firebase project.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }
    if (code === 'auth/web-storage-unsupported' || code === 'auth/internal-error') {
      setStatusNote(
        inIframe
          ? 'Browser privacy settings blocked sign-in inside the embedded preview. Try opening the invitation in a new tab.'
          : isMobile
            ? 'Mobile browser storage or popup settings interrupted sign-in. Try "Use redirect sign-in" below or open in Chrome/Safari.'
            : 'Browser storage is restricted, which prevented Google sign-in. Please enable cookies/storage and try again.'
      );
      setShowNewTabHint(inIframe);
      setShowRedirectOption(!inIframe && isMobile);
      return;
    }
    if (code === 'auth/network-request-failed') {
      setStatusNote('Network error while connecting to Google sign-in. Please check your connection and try again.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }
    if (code === 'auth/email-unverified') {
      setStatusNote('Please verify your Google account email before posting a blessing.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }
    if (msg.includes('Quota exceeded')) {
      setStatusNote('Daily database quota reached. Please try again tomorrow.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }

    console.warn(`Blessing ${context} fallback notice:`, err);
    setStatusNote(
      msg && !msg.startsWith('{')
        ? `Unable to sign in right now: ${msg}`
        : 'Unable to complete Google sign-in right now. Please allow popups or try opening the invitation in a new tab.'
    );
    setShowNewTabHint(inIframe);
    setShowRedirectOption(!inIframe && isMobile);
  };

  const submitWish = async (
    rawText: string,
    clearInput = false,
    attachedVoice?: VoiceNoteDraft | null
  ): Promise<boolean> => {
    if (submitting || signingIn || isRecordingVoice || processingVoice) return false;

    const cleanSender = senderName.trim().slice(0, BLESSING_MAX_SENDER_LENGTH);
    if (!cleanSender) {
      setNameRequiredError(true);
      setStatusNote('Please enter your name before sending a blessing.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      nameInputRef.current?.focus();
      return false;
    }

    const effectiveText =
      rawText.trim() || (attachedVoice ? 'Voice wish for Rafid & Dilruba' : '');
    const cleanText = effectiveText.slice(0, BLESSING_MAX_TEXT_LENGTH);
    if (!cleanText) return false;

    const cleanPhone = phoneNumber.trim().slice(0, GUEST_MAX_PHONE_LENGTH);

    if (cleanPhone && !GUEST_PHONE_PATTERN.test(cleanPhone)) {
      setStatusNote('Phone number can only include numbers, +, -, (), spaces, and dots.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return false;
    }

    primeWebAudio();
    setNameRequiredError(false);
    setConfirmNameError(false);
    setSubmitting(true);
    setStatusNote(null);
    setShowNewTabHint(false);
    setShowRedirectOption(false);

    try {
      const receipt = await onSendWish(cleanText, cleanSender, cleanPhone, attachedVoice);
      // Always clear sender name after posting so each blessing requires entering a name manually
      setSenderName('');
      if (clearInput) {
        setWishText('');
        setVoiceDraft(null);
        setVoiceError(null);
      }
      if (receipt) {
        setLastSentBlessing(receipt);
        onLaunchSkyLantern(receipt);
      }
      return true;
    } catch (err) {
      handleAuthOrSendError(err, 'wish');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPresetWish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pendingPresetWish || submitting || signingIn) return;
    const cleanText = draftPresetText.trim().slice(0, BLESSING_MAX_TEXT_LENGTH);
    const cleanSender = senderName.trim().slice(0, BLESSING_MAX_SENDER_LENGTH);
    let hasError = false;
    if (!cleanText) {
      setConfirmMessageError(true);
      hasError = true;
    }
    if (!cleanSender) {
      setConfirmNameError(true);
      hasError = true;
    }
    if (hasError) {
      if (!cleanText) {
        confirmMessageInputRef.current?.focus();
      } else {
        confirmNameInputRef.current?.focus();
      }
      return;
    }
    const ok = await submitWish(cleanText, false);
    if (ok) {
      closePresetConfirmModal();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitWish(wishText, true, voiceDraft);
  };

  const handleSignInClick = async () => {
    if (signingIn || submitting) return;
    setStatusNote(null);
    setShowNewTabHint(false);
    setShowRedirectOption(false);
    setSigningIn(true);
    try {
      await onSignIn();
    } catch (err) {
      handleAuthOrSendError(err, 'signin');
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectSignInClick = async () => {
    if (signingIn || submitting) return;
    setStatusNote(null);
    setSigningIn(true);
    try {
      try {
        window.sessionStorage.setItem(
          'wedding_draft_wish_v1',
          JSON.stringify({
            sender: senderName.trim().slice(0, BLESSING_MAX_SENDER_LENGTH),
            phone: phoneNumber.trim().slice(0, GUEST_MAX_PHONE_LENGTH),
            text: wishText.slice(0, BLESSING_MAX_TEXT_LENGTH),
          })
        );
      } catch {
        // Ignore storage errors
      }
      await onSignInRedirect();
    } catch (err) {
      setSigningIn(false);
      handleAuthOrSendError(err, 'signin');
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await onDeleteWish(id);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteGuestRecord = async (guestId: string) => {
    if (deletingGuestId) return;
    setDeletingGuestId(guestId);
    try {
      await onDeleteGuest(guestId);
    } finally {
      setDeletingGuestId(null);
    }
  };

  const handleCopyLegacyBlessings = async () => {
    if (importingLegacy) return;
    setImportingLegacy(true);
    try {
      await onImportLegacyBlessings();
    } finally {
      setImportingLegacy(false);
    }
  };

  return (
    <div
      id="shower-of-blessings"
      className="relative mt-8 scroll-mt-6 border-t border-[#D8B48A]/40 pt-7 text-center"
    >
      <div className="flex items-center justify-center gap-2 text-[#7A1C38]">
        <Sparkles className="h-4 w-4 text-[#C99870]" aria-hidden="true" />
        <h3 className="font-serif text-2xl font-semibold tracking-tight">
          Shower of Blessings
        </h3>
      </div>
      <p className="mt-1 font-sans text-xs sm:text-sm text-[#6B4C52]">
        Tap a wish or write your own to send a glowing lantern for Rafid &amp; Dilruba
      </p>

      {/* Google Sign-In / Signed-In Bar */}
      {authReady && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-[#7E5D63]">
          {user ? (
            <>
              <span>
                Signed in as{' '}
                <strong className="font-medium text-[#692238]">
                  {user.displayName || user.email || 'Guest'}
                </strong>
                {user.email ? ` (${user.email})` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                tabIndex={isInteractive ? 0 : -1}
                onClick={() => void onSignOut()}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#A6264B] hover:underline focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={signingIn || submitting}
              tabIndex={isInteractive ? 0 : -1}
              onClick={() => void handleSignInClick()}
              className="inline-flex min-h-[44px] touch-manipulation cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/70 bg-white px-4 py-2 text-xs font-medium text-[#6B3B45] shadow-2xs transition-colors hover:bg-[#FAF0E6] hover:text-[#7A1C38] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
            >
              <LogIn className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google to send a blessing'}</span>
            </button>
          )}
          {!user && inAppWebView && (
            <p className="w-full text-[11px] text-[#8C646B]">
              Opened inside an in-app browser? Use the menu (••• / Share) to open in Safari or Chrome for Google sign-in.
            </p>
          )}
        </div>
      )}

      {/* Quick Wish Buttons (Always asks for confirmation + manual name before sending) */}
      <p className="mt-4 font-sans text-[11px] font-medium text-[#8C646B]">
        Tap a quick wish to preview &amp; confirm, or write your own below
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {PRESET_WISHES.map((wish) => (
          <button
            key={wish}
            type="button"
            disabled={submitting}
            tabIndex={isInteractive ? 0 : -1}
            onClick={() => {
              setConfirmNameError(false);
              setConfirmMessageError(false);
              setStatusNote(null);
              setDraftPresetText(wish);
              setPendingPresetWish(wish);
            }}
            className="min-h-[40px] cursor-pointer rounded-xl border border-[#D8B48A]/65 bg-white/85 px-3.5 py-2 font-sans text-xs sm:text-sm font-medium text-[#6B3B45] shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A6264B]/50 hover:bg-[#FFF9F3] hover:text-[#7A1C38] active:scale-95 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
          >
            {wish}
          </button>
        ))}
      </div>

      {/* Custom Short Blessing + Mandatory Manual Name + Optional Phone Form */}
      <form
        noValidate
        onSubmit={handleFormSubmit}
        className="mx-auto mt-4 flex max-w-lg flex-col gap-2 text-left"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <input
              ref={nameInputRef}
              type="text"
              required
              autoComplete="off"
              aria-required="true"
              aria-invalid={nameRequiredError}
              tabIndex={isInteractive ? 0 : -1}
              value={senderName}
              onChange={(e) => {
                const val = e.target.value;
                setSenderName(val);
                if (val.trim()) {
                  setNameRequiredError(false);
                  if (statusNote === 'Please enter your name before sending a blessing.') {
                    setStatusNote(null);
                  }
                }
              }}
              maxLength={BLESSING_MAX_SENDER_LENGTH}
              placeholder="Your name * (required)"
              aria-label="Your name (required)"
              className={`min-h-[44px] w-full rounded-xl border px-3.5 py-2 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] transition-colors focus:outline-none ${
                nameRequiredError
                  ? 'border-[#B92D49] bg-[#FFF5F7] ring-2 ring-[#B92D49]/20 focus:border-[#8B1E3F]'
                  : 'border-[#D8B48A]/60 bg-white/90 focus:border-[#8B1E3F]'
              }`}
            />
            {nameRequiredError && (
              <p className="mt-1 px-1 font-sans text-[11px] font-medium text-[#A6264B]">
                Please type your name before sending.
              </p>
            )}
          </div>
          <input
            type="tel"
            tabIndex={isInteractive ? 0 : -1}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            maxLength={GUEST_MAX_PHONE_LENGTH}
            placeholder="Phone number (optional)"
            aria-label="Phone number (optional)"
            className="min-h-[44px] flex-1 rounded-xl border border-[#D8B48A]/60 bg-white/90 px-3.5 py-2 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <div className="relative flex-1">
            <textarea
              rows={2}
              tabIndex={isInteractive ? 0 : -1}
              value={wishText}
              onChange={(e) => setWishText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitWish(wishText, true, voiceDraft);
                }
              }}
              maxLength={BLESSING_MAX_TEXT_LENGTH}
              placeholder={
                voiceDraft
                  ? 'Add a short written note (optional)...'
                  : 'Write a warm wish...'
              }
              aria-label="Write a warm wish for Rafid and Dilruba"
              className="min-h-[58px] w-full resize-none rounded-xl border border-[#D8B48A]/60 bg-white/90 px-3.5 py-2.5 pb-5 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none"
            />
            {wishText.length > 0 && (
              <span className="pointer-events-none absolute bottom-1.5 right-3 font-sans text-[10px] tabular-nums text-[#9D7F84]">
                {wishText.length}/{BLESSING_MAX_TEXT_LENGTH}
              </span>
            )}
          </div>
          <button
            type="submit"
            tabIndex={isInteractive ? 0 : -1}
            disabled={(!wishText.trim() && !voiceDraft) || submitting || isRecordingVoice || processingVoice}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform duration-150 hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {submitting
                ? 'Sending...'
                : voiceDraft && !wishText.trim()
                ? 'Send Voice Wish'
                : 'Send'}
            </span>
          </button>
        </div>

        {/* Guest Voice Note Recorder */}
        <input
          ref={voiceFileInputRef}
          type="file"
          accept="audio/*"
          onChange={(e) => void handleVoiceFileSelected(e)}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className="rounded-xl border border-[#D8B48A]/55 bg-[#FFF9F3]/85 px-3 py-2.5">
          {!isRecordingVoice && !voiceDraft && !processingVoice && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-left">
                <Mic className="h-4 w-4 shrink-0 text-[#A6264B]" aria-hidden="true" />
                <div>
                  <p className="font-sans text-xs font-semibold text-[#692238]">
                    Leave a Voice Wish (optional)
                  </p>
                  <p className="font-sans text-[11px] text-[#7E5D63]">
                    Record up to {VOICE_NOTE_MAX_RECORD_SEC}s or upload a short voice clip
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={isInteractive ? 0 : -1}
                  disabled={submitting}
                  onClick={openVoiceModal}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#A6264B]/35 bg-white px-3.5 py-1.5 font-sans text-xs font-semibold text-[#7A1C38] shadow-2xs transition-colors hover:border-[#8B1E3F] hover:bg-[#FAF0E6] disabled:opacity-50"
                >
                  <Mic className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                  <span>Record</span>
                </button>
                <button
                  type="button"
                  tabIndex={isInteractive ? 0 : -1}
                  disabled={submitting}
                  onClick={() => voiceFileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white/90 px-3 py-1.5 font-sans text-xs font-medium text-[#6B3B45] shadow-2xs transition-colors hover:border-[#A6264B]/45 hover:bg-[#FAF0E6] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                  <span>Upload</span>
                </button>
              </div>
            </div>
          )}

          {isRecordingVoice && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-[#C92A47] shadow-[0_0_10px_rgba(201,42,71,0.75)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 font-sans text-xs font-semibold text-[#7A1C38]">
                    <span>Recording voice wish...</span>
                    <span className="tabular-nums">
                      {formatAudioDuration(recordingSec)} / {formatAudioDuration(VOICE_NOTE_MAX_RECORD_SEC)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E8CEB8]">
                    <div
                      style={{
                        width: `${Math.min(100, (recordingSec / VOICE_NOTE_MAX_RECORD_SEC) * 100)}%`,
                      }}
                      className="h-full rounded-full bg-gradient-to-r from-[#A6264B] to-[#C8783A] transition-all duration-200"
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                tabIndex={isInteractive ? 0 : -1}
                onClick={stopVoiceRecording}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-[#8B1E3F] px-3.5 py-1.5 font-sans text-xs font-semibold text-white shadow-xs hover:bg-[#731833]"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Stop &amp; Preview</span>
              </button>
            </div>
          )}

          {processingVoice && (
            <p className="py-1 text-center font-sans text-xs font-medium text-[#7A1C38]">
              Preparing your voice note...
            </p>
          )}

          {voiceDraft && !isRecordingVoice && (
            <div className="space-y-2">
              <VoiceNotePlayer
                src={voiceDraft.audioData}
                durationSec={voiceDraft.audioDurationSec}
                variant="compact"
                label="Preview your voice wish"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={openVoiceModal}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#D8B48A]/70 bg-white px-2.5 py-1 font-sans text-[11px] font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Re-record</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setVoiceDraft(null);
                    setVoiceError(null);
                  }}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#D8B48A]/70 bg-white px-2.5 py-1 font-sans text-[11px] font-medium text-[#A6264B] hover:bg-[#FFF1F3] disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}

          {voiceError && !voiceModalOpen && (
            <p role="alert" className="mt-1.5 font-sans text-[11px] font-medium text-[#A6264B]">
              {voiceError}
            </p>
          )}
        </div>
      </form>

      {statusNote && (
        <div className="mt-2.5 flex flex-col items-center gap-2" role="status">
          <p className="text-xs font-medium text-[#9B2C4B]">
            {statusNote}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {showRedirectOption && !inIframe && (
              <button
                type="button"
                disabled={signingIn || submitting}
                tabIndex={isInteractive ? 0 : -1}
                onClick={() => void handleRedirectSignInClick()}
                className="inline-flex min-h-[40px] touch-manipulation cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/70 bg-white px-4 py-1.5 text-xs font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
              >
                <LogIn className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Use redirect sign-in instead</span>
              </button>
            )}
            {showNewTabHint && typeof window !== 'undefined' && (
              <a
                href={getSafeCurrentPageUrl()}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={isInteractive ? 0 : -1}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#D8B48A]/70 bg-white px-4 py-1.5 text-xs font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
              >
                <span>Open invitation in a new tab</span>
                <ExternalLink className="h-3 w-3 text-[#A6264B]" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}

      {lastSentBlessing && (
        <div className="mx-auto mt-4 max-w-lg rounded-2xl border border-[#D8B48A]/65 bg-gradient-to-b from-[#FFFDF9] to-[#FDF3E8] px-4 py-3.5 text-center shadow-2xs select-none">
          <p className="font-serif text-base font-semibold text-[#7A1C38]">
            Your blessing is glowing in the sky!
          </p>
          <p className="mt-0.5 font-sans text-xs text-[#6B4C52]">
            Save a celebratory keepsake card or light your lantern across the night sky again.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              tabIndex={isInteractive ? 0 : -1}
              onClick={() => onPreviewKeepsake(lastSentBlessing)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
            >
              <Award className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
              <span>Preview Keepsake Card</span>
            </button>
            <button
              type="button"
              tabIndex={isInteractive ? 0 : -1}
              onClick={() => onLaunchSkyLantern(lastSentBlessing)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
            >
              <Flame className="h-3.5 w-3.5 text-[#C8783A]" aria-hidden="true" />
              <span>Light Sky Lantern</span>
            </button>
          </div>
        </div>
      )}

      {/* Admin-Only Management Panel (Guests never see any list box) */}
      {isAdmin && (
        <div className="mx-auto mt-6 max-w-lg text-left">
          <button
            type="button"
            tabIndex={isInteractive ? 0 : -1}
            onClick={() => setShowAdminPanel((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[#D8B48A]/55 bg-[#FFF9F2] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#7A1C38] transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-[#A6264B]" aria-hidden="true" />
              <span>
                Admin · Guests ({guests.length}) &amp; Wishes ({wishes.length})
                {photoDeleteRequests.length > 0
                  ? ` · ${photoDeleteRequests.length} Delete Req`
                  : ''}
                {!driveBridgeConfigured && !driveConnected ? ' · Drive Off' : ''}
              </span>
            </span>
            {showAdminPanel ? (
              <ChevronUp className="h-4 w-4 text-[#8C646B]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#8C646B]" aria-hidden="true" />
            )}
          </button>

          {showAdminPanel && (
            <div className="mt-2 space-y-3">
              {/* Pending Photo Deletion Requests (Admin Approval Required) */}
              {photoDeleteRequests.length > 0 && (
                <div className="rounded-2xl border border-[#D8B48A]/70 bg-[#FFF8EB] p-3.5">
                  <p className="font-sans text-xs font-semibold text-[#7A1C38]">
                    Photo Deletion Requests ({photoDeleteRequests.length})
                  </p>
                  <div className="mt-2 divide-y divide-[#D8B48A]/35">
                    {photoDeleteRequests.map((req) => (
                      <div
                        key={req.id}
                        className="py-2.5 first:pt-1 last:pb-0.5"
                      >
                        <div className="flex items-center gap-3">
                          {isSafeStoredPhotoData(req.imageData) && (
                            <img
                              src={req.imageData}
                              alt={`Photo by ${req.uploaderName}`}
                              className="h-12 w-12 shrink-0 rounded-lg border border-[#D8B48A]/50 object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="truncate font-semibold text-[#7A1C38]">
                              {req.uploaderName}
                            </p>
                            {req.deleteRequestReason && (
                              <p className="truncate text-[11px] text-[#5D4247]">
                                {req.deleteRequestReason}
                              </p>
                            )}
                            {!req.deleteRequestReason && req.caption && (
                              <p className="truncate font-serif italic text-[11px] text-[#5D4247]">
                                {req.caption}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={reviewingPhotoId === req.id}
                              onClick={async () => {
                                if (req.driveFileId && confirmingDriveReqId !== req.id) {
                                  setConfirmingDriveReqId(req.id);
                                  return;
                                }
                                setReviewingPhotoId(req.id);
                                try {
                                  await onApproveDeletePhoto(req.id, { deleteFromDrive: false });
                                } finally {
                                  setReviewingPhotoId(null);
                                  setConfirmingDriveReqId(null);
                                }
                              }}
                              className="cursor-pointer rounded-lg bg-[#A6264B] px-2.5 py-1.5 font-sans text-[11px] font-semibold text-white hover:bg-[#8B1E3F] disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewingPhotoId === req.id}
                              onClick={async () => {
                                setReviewingPhotoId(req.id);
                                try {
                                  await onDismissDeleteRequest(req.id);
                                } finally {
                                  setReviewingPhotoId(null);
                                  setConfirmingDriveReqId(null);
                                }
                              }}
                              className="cursor-pointer rounded-lg border border-[#D8B48A]/70 bg-white px-2.5 py-1.5 font-sans text-[11px] font-medium text-[#5D4247] hover:bg-[#FAF0E6] disabled:opacity-50"
                            >
                              Keep
                            </button>
                          </div>
                        </div>
                        {confirmingDriveReqId === req.id && (
                          <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5 rounded-xl border border-[#D8B48A]/60 bg-white/90 px-3 py-2 text-[11px]">
                            <span className="mr-auto font-medium text-[#692238]">
                              Also delete from Drive?
                            </span>
                            <button
                              type="button"
                              disabled={reviewingPhotoId === req.id}
                              onClick={async () => {
                                setReviewingPhotoId(req.id);
                                try {
                                  await onApproveDeletePhoto(req.id, { deleteFromDrive: true });
                                } finally {
                                  setReviewingPhotoId(null);
                                  setConfirmingDriveReqId(null);
                                }
                              }}
                              className="cursor-pointer rounded-lg bg-[#A6264B] px-2.5 py-1 font-semibold text-white hover:bg-[#8B1E3F] disabled:opacity-50"
                            >
                              Wall &amp; Drive
                            </button>
                            <button
                              type="button"
                              disabled={reviewingPhotoId === req.id}
                              onClick={async () => {
                                setReviewingPhotoId(req.id);
                                try {
                                  await onApproveDeletePhoto(req.id, { deleteFromDrive: false });
                                } finally {
                                  setReviewingPhotoId(null);
                                  setConfirmingDriveReqId(null);
                                }
                              }}
                              className="cursor-pointer rounded-lg border border-[#D8B48A]/70 bg-white px-2.5 py-1 font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-50"
                            >
                              Wall Only
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingDriveReqId(null)}
                              className="cursor-pointer rounded-lg px-2 py-1 text-[#6B4C52] hover:bg-[#FAF0E6]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Dedicated Google Drive Account & Single-Folder Storage Panel */}
              <div className="rounded-2xl border border-[#D8B48A]/65 bg-gradient-to-b from-[#FFFDF9] to-[#FFF6EB] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-[#7A1C38]">
                    <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span>Google Drive Storage</span>
                  </p>
                  <span
                    className={`truncate font-sans text-[11px] font-medium ${
                      driveBridgeConfigured ? 'text-[#4F6B46]' : 'text-[#6B4C52]'
                    }`}
                  >
                    {driveBridgeConfigured
                      ? `Always Connected (24/7)${driveAccountEmail ? ` · ${driveAccountEmail}` : ''}`
                      : driveConnected
                      ? driveAccountEmail || 'Connected'
                      : 'Not connected'}
                  </span>
                </div>
                {driveBridgeConfigured ? (
                  <>
                    <p className="mt-1 font-sans text-[11px] leading-relaxed text-[#4F6B46]">
                      Permanent bridge is live. Every signed-in guest&apos;s full-quality original photo uploads straight to <strong className="font-semibold">{PREFERRED_DRIVE_EMAIL}</strong> automatically—no reconnecting ever needed.
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={testingBridge}
                        onClick={async () => {
                          setTestingBridge(true);
                          setDriveNote(null);
                          try {
                            const msg = await onTestDriveBridge();
                            setDriveNote(msg);
                          } catch (err) {
                            setDriveNote(
                              err instanceof Error && err.message
                                ? err.message
                                : 'Could not reach the Drive bridge.'
                            );
                          } finally {
                            setTestingBridge(false);
                          }
                        }}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3.5 py-1.5 font-sans text-xs font-semibold text-white transition-transform hover:scale-[1.01] disabled:opacity-60"
                      >
                        <HardDrive className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                        <span>{testingBridge ? 'Testing...' : 'Test Connection'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={syncingBridgeLinks}
                        onClick={async () => {
                          setSyncingBridgeLinks(true);
                          setDriveNote(null);
                          try {
                            const msg = await onSyncDriveBridgeLinks();
                            setDriveNote(msg);
                          } catch (err) {
                            setDriveNote(
                              err instanceof Error && err.message
                                ? err.message
                                : 'Could not sync photo links.'
                            );
                          } finally {
                            setSyncingBridgeLinks(false);
                          }
                        }}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-60"
                      >
                        {syncingBridgeLinks ? 'Syncing...' : 'Sync Photo Links'}
                      </button>
                      {drivePendingBackupCount > 0 && (
                        <button
                          type="button"
                          disabled={backingUpDrive}
                          onClick={async () => {
                            setBackingUpDrive(true);
                            setDriveNote(null);
                            try {
                              const summary = await onBackupPhotosToDrive();
                              setDriveNote(summary);
                            } catch (err) {
                              setDriveNote(
                                err instanceof Error && err.message
                                  ? err.message
                                  : 'Could not upload photos to Google Drive.'
                              );
                            } finally {
                              setBackingUpDrive(false);
                            }
                          }}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#A6264B]/40 bg-[#FFF5F7] px-3 py-1.5 font-sans text-xs font-semibold text-[#7A1C38] hover:bg-[#FCE8EE] disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                          <span>
                            {backingUpDrive
                              ? 'Uploading...'
                              : `Upload ${drivePendingBackupCount} to Drive`}
                          </span>
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-1 font-sans text-[11px] leading-relaxed text-[#6B4C52]">
                      Connect <strong className="font-semibold text-[#692238]">{PREFERRED_DRIVE_EMAIL}</strong> to store all reception photos inside one <strong className="font-semibold text-[#692238]">public</strong> <strong className="font-semibold text-[#692238]">&ldquo;Rafid &amp; Dilruba Reception Photos&rdquo;</strong> folder (anyone with the link can view).
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowBridgeSetup((v) => !v)}
                      className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-3 py-1.5 font-sans text-[11px] font-semibold text-[#7A1C38] hover:bg-[#FAF0E6]"
                    >
                      <HardDrive className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                      <span>
                        {showBridgeSetup
                          ? 'Hide Permanent 24/7 Setup'
                          : 'Set Up Permanent 24/7 Connection (No Reconnect)'}
                      </span>
                    </button>
                    {showBridgeSetup && (
                      <div className="mt-2 rounded-xl border border-[#D8B48A]/65 bg-white/95 p-3 font-sans text-[11px] leading-relaxed text-[#5D4247]">
                        <ol className="list-decimal space-y-1 pl-4">
                          <li>
                            Signed in as <strong className="text-[#692238]">{PREFERRED_DRIVE_EMAIL}</strong>, open <a href="https://script.google.com/home/start" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#7A1C38] underline">script.google.com</a> and click <strong className="text-[#692238]">New project</strong>.
                          </li>
                          <li>
                            Copy the script below, paste it into <code className="rounded bg-[#FAF0E6] px-1">Code.gs</code>, and replace <code className="rounded bg-[#FAF0E6] px-1">PASTE_A_STRONG_SECRET_HERE</code> with a secret phrase.
                          </li>
                          <li>
                            Click <strong className="text-[#692238]">Deploy → New deployment → Web app</strong>, set <strong className="text-[#692238]">Execute as: Me</strong> and <strong className="text-[#692238]">Who has access: Anyone</strong>, then authorize &amp; deploy.
                          </li>
                          <li>
                            In AI Studio <strong className="text-[#692238]">Settings → Secrets</strong>, save <code className="rounded bg-[#FAF0E6] px-1">DRIVE_WEBHOOK_URL</code> (the <code className="rounded bg-[#FAF0E6] px-1">script.google.com/macros/s/.../exec</code> URL) and <code className="rounded bg-[#FAF0E6] px-1">DRIVE_WEBHOOK_SECRET</code> (your matching secret phrase).
                          </li>
                        </ol>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
                              setCopiedScript(true);
                              window.setTimeout(() => setCopiedScript(false), 2500);
                            } catch {
                              setDriveNote('Could not copy automatically — please copy from src/utils/driveBridge.ts.');
                            }
                          }}
                          className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3 py-1.5 font-sans text-[11px] font-semibold text-white hover:scale-[1.01]"
                        >
                          {copiedScript ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                              <span>Apps Script Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                              <span>Copy Apps Script Code</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </>
                )}
                {driveConnected &&
                  driveAccountEmail &&
                  driveAccountEmail.toLowerCase() !== PREFERRED_DRIVE_EMAIL.toLowerCase() && (
                    <p className="mt-1.5 rounded-xl border border-[#D8B48A]/70 bg-[#FFF8EB] px-2.5 py-1.5 font-sans text-[11px] font-medium text-[#8B1E3F]">
                      Connected to {driveAccountEmail}. Click Switch Account to use {PREFERRED_DRIVE_EMAIL}.
                    </p>
                  )}
                {driveConnected && isSafeDriveViewUrl(driveFolderUrl) && sharedAlbumUrl === driveFolderUrl && (
                  <p className="mt-1.5 font-sans text-[11px] font-medium text-[#4F6B46]">
                    Public Drive link is live for logged-in users on the Photo Wall.
                  </p>
                )}
                {drivePendingBackupCount > 0 && (
                  <p className="mt-1 font-sans text-[11px] font-medium text-[#7A1C38]">
                    {drivePendingBackupCount} photo{drivePendingBackupCount === 1 ? '' : 's'} still waiting to upload to Drive.
                  </p>
                )}

                {!driveBridgeConfigured && driveConnected && (
                  <label className="mt-2.5 flex cursor-pointer items-center gap-2 rounded-xl border border-[#D8B48A]/55 bg-white/85 px-3 py-2 text-[11px] text-[#5D4247]">
                    <input
                      type="checkbox"
                      checked={driveAutoSync}
                      onChange={(e) => onToggleDriveAutoSync(e.target.checked)}
                      className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#8B1E3F]"
                    />
                    <span>
                      Auto-save new guest photos into this folder while this tab stays open
                    </span>
                  </label>
                )}

                {!driveBridgeConfigured && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {!driveConnected ? (
                    <button
                      type="button"
                      disabled={connectingDrive}
                      tabIndex={isInteractive ? 0 : -1}
                      onClick={async () => {
                        setConnectingDrive(true);
                        setDriveNote(null);
                        try {
                          await onConnectDrive();
                          setDriveNote('Google Drive connected! Public folder link saved for logged-in users.');
                        } catch (err) {
                          setDriveNote(
                            err instanceof Error && err.message
                              ? err.message
                              : 'Could not connect Google Drive.'
                          );
                        } finally {
                          setConnectingDrive(false);
                        }
                      }}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3.5 py-1.5 font-sans text-xs font-semibold text-white transition-transform hover:scale-[1.01] disabled:cursor-wait disabled:opacity-60"
                    >
                      <HardDrive className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                      <span>
                        {connectingDrive
                          ? 'Opening Google...'
                          : isSafeDriveViewUrl(sharedAlbumUrl)
                          ? `Reconnect ${PREFERRED_DRIVE_EMAIL}`
                          : `Connect ${PREFERRED_DRIVE_EMAIL}`}
                      </span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={backingUpDrive}
                        tabIndex={isInteractive ? 0 : -1}
                        onClick={async () => {
                          setBackingUpDrive(true);
                          setDriveNote(null);
                          try {
                            const summary = await onBackupPhotosToDrive();
                            setDriveNote(summary);
                          } catch (err) {
                            setDriveNote(
                              err instanceof Error && err.message
                                ? err.message
                                : 'Could not save photos right now.'
                            );
                          } finally {
                            setBackingUpDrive(false);
                          }
                        }}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3.5 py-1.5 font-sans text-xs font-semibold text-white transition-transform hover:scale-[1.01] disabled:cursor-wait disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5 text-[#FFE8B0]" aria-hidden="true" />
                        <span>
                          {backingUpDrive
                            ? 'Saving to folder...'
                            : drivePendingBackupCount > 0
                            ? `Upload ${drivePendingBackupCount} photo${drivePendingBackupCount === 1 ? '' : 's'} to Drive`
                            : 'Sync All Photos to Drive'}
                        </span>
                      </button>
                      {isSafeDriveViewUrl(driveFolderUrl) && (
                        <>
                          <a
                            href={driveFolderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                          >
                            <span>Open Folder</span>
                            <ExternalLink className="h-3 w-3 text-[#8C646B]" aria-hidden="true" />
                          </a>
                          {sharedAlbumUrl !== driveFolderUrl && (
                            <button
                              type="button"
                              disabled={savingAlbumUrl}
                              onClick={async () => {
                                setSavingAlbumUrl(true);
                                setDriveNote(null);
                                try {
                                  await onSaveSharedAlbumUrl(driveFolderUrl);
                                  setDriveNote('Shared Album button now points to your Drive folder.');
                                } catch {
                                  setDriveNote('Could not save folder link.');
                                } finally {
                                  setSavingAlbumUrl(false);
                                }
                              }}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-60"
                            >
                              Use as Shared Album
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        disabled={connectingDrive || backingUpDrive}
                        onClick={async () => {
                          setConnectingDrive(true);
                          setDriveNote(null);
                          try {
                            await onConnectDrive();
                            setDriveNote('Switched Google Drive account.');
                          } catch (err) {
                            setDriveNote(
                              err instanceof Error && err.message
                                ? err.message
                                : 'Could not switch Drive account.'
                            );
                          } finally {
                            setConnectingDrive(false);
                          }
                        }}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-60"
                      >
                        {connectingDrive ? 'Switching...' : 'Switch Account'}
                      </button>
                      <button
                        type="button"
                        disabled={backingUpDrive}
                        onClick={() => {
                          onDisconnectDrive();
                          setDriveNote('Disconnected Google Drive.');
                        }}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 font-sans text-xs font-medium text-[#6B4C52] hover:bg-[#FAF0E6] disabled:opacity-60"
                      >
                        Disconnect
                      </button>
                    </>
                  )}
                </div>
                )}
                {(isSafeDriveViewUrl(driveFolderUrl) || isSafeDriveViewUrl(sharedAlbumUrl)) && (() => {
                  const activeDriveLink = isSafeDriveViewUrl(driveFolderUrl)
                    ? driveFolderUrl
                    : sharedAlbumUrl;
                  return (
                    <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#D8B48A]/60 bg-white/90 px-3 py-1.5">
                      <a
                        href={activeDriveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 flex-1 truncate font-sans text-[11px] font-medium text-[#7A1C38] underline decoration-[#D8B48A] underline-offset-2 hover:text-[#A6264B]"
                      >
                        {activeDriveLink}
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(activeDriveLink);
                            setCopiedDriveUrl(true);
                            window.setTimeout(() => setCopiedDriveUrl(false), 2000);
                          } catch {
                            setDriveNote('Could not copy link automatically.');
                          }
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#D8B48A]/70 bg-white px-2.5 py-1 font-sans text-[10px] font-semibold text-[#7A1C38] hover:bg-[#FAF0E6]"
                      >
                        {copiedDriveUrl ? (
                          <>
                            <Check className="h-3 w-3 text-[#4F6B46]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-[#A6264B]" aria-hidden="true" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })()}
                {(driveNote || driveBackupStatus) && (
                  <p role="status" aria-live="polite" className="mt-1.5 font-sans text-[11px] font-medium text-[#7A1C38]">
                    {driveNote || driveBackupStatus}
                  </p>
                )}
              </div>

              {/* Shared Photo Album Link Editor */}
              <div className="rounded-2xl border border-[#D8B48A]/50 bg-white/85 p-3.5">
                <label
                  htmlFor="admin-shared-album-url"
                  className="block font-sans text-xs font-semibold text-[#7A1C38]"
                >
                  Shared Photo Album Link
                </label>
                <p className="mt-0.5 font-sans text-[11px] text-[#6B4C52]">
                  Paste your Google Photos or Google Drive HTTPS link so guests can open and upload reception photos.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    id="admin-shared-album-url"
                    type="url"
                    maxLength={PHOTO_WALL_MAX_URL_LENGTH}
                    value={albumUrlDraft}
                    onChange={(e) => {
                      setAlbumUrlDraft(e.target.value);
                      setAlbumUrlNote(null);
                    }}
                    placeholder="https://photos.app.goo.gl/..."
                    className="min-w-0 flex-1 select-text rounded-xl border border-[#D8B48A]/65 bg-white px-3 py-2 font-sans text-xs text-[#4E3439] placeholder:text-[#9C7D83] focus:border-[#A6264B] focus:outline-none focus:ring-2 focus:ring-[#A6264B]/20"
                  />
                  <button
                    type="button"
                    disabled={savingAlbumUrl}
                    tabIndex={isInteractive ? 0 : -1}
                    onClick={async () => {
                      const trimmed = albumUrlDraft.trim();
                      if (
                        trimmed.length < PHOTO_WALL_MIN_URL_LENGTH ||
                        trimmed.length > PHOTO_WALL_MAX_URL_LENGTH ||
                        !PHOTO_WALL_URL_PATTERN.test(trimmed)
                      ) {
                        setAlbumUrlNote('Enter a valid https:// link (12–400 characters).');
                        return;
                      }
                      setSavingAlbumUrl(true);
                      setAlbumUrlNote(null);
                      try {
                        await onSaveSharedAlbumUrl(trimmed);
                        setAlbumUrlNote('Shared album link saved.');
                      } catch {
                        setAlbumUrlNote('Could not save link right now.');
                      } finally {
                        setSavingAlbumUrl(false);
                      }
                    }}
                    className="min-h-[36px] shrink-0 cursor-pointer rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3.5 py-1.5 font-sans text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap"
                  >
                    {savingAlbumUrl ? 'Saving...' : 'Save Link'}
                  </button>
                  {sharedAlbumUrl && (
                    <button
                      type="button"
                      disabled={savingAlbumUrl}
                      tabIndex={isInteractive ? 0 : -1}
                      onClick={async () => {
                        setSavingAlbumUrl(true);
                        setAlbumUrlNote(null);
                        try {
                          await onClearSharedAlbumUrl();
                          setAlbumUrlDraft('');
                          setAlbumUrlNote('Shared album link removed.');
                        } catch {
                          setAlbumUrlNote('Could not remove link right now.');
                        } finally {
                          setSavingAlbumUrl(false);
                        }
                      }}
                      className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-[#D8B48A]/70 bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {albumUrlNote && (
                  <p role="status" aria-live="polite" className="mt-1.5 font-sans text-[11px] font-medium text-[#7A1C38]">
                    {albumUrlNote}
                  </p>
                )}
              </div>

              {missingLegacyCount > 0 && (
                <button
                  type="button"
                  disabled={importingLegacy}
                  tabIndex={isInteractive ? 0 : -1}
                  onClick={() => void handleCopyLegacyBlessings()}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#D8B48A]/65 bg-white px-4 py-2 text-xs font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
                >
                  <Download className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                  <span>
                    {importingLegacy
                      ? 'Copying blessings from previous database...'
                      : `Copy ${missingLegacyCount} remaining blessing${missingLegacyCount === 1 ? '' : 's'} from previous database`}
                  </span>
                </button>
              )}
              <div className="max-h-52 divide-y divide-[#D8B48A]/30 overflow-y-auto rounded-2xl border border-[#D8B48A]/45 bg-white/80 px-4 py-1">
                {guests.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[#8C646B]">
                    No documented guests yet.
                  </p>
                ) : (
                  guests.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-start justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-semibold text-[#7A1C38] truncate">
                          {g.name}
                        </p>
                        <p className="flex items-center gap-1.5 text-[#5D4247] truncate">
                          <Mail className="h-3 w-3 shrink-0 text-[#C99870]" aria-hidden="true" />
                          <span className="truncate">{g.email}</span>
                        </p>
                        {g.phone && (
                          <p className="flex items-center gap-1.5 text-[#5D4247] truncate">
                            <Phone className="h-3 w-3 shrink-0 text-[#C99870]" aria-hidden="true" />
                            <span className="truncate">{g.phone}</span>
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={deletingGuestId === g.id}
                        tabIndex={isInteractive ? 0 : -1}
                        onClick={() => void handleDeleteGuestRecord(g.id)}
                        aria-label={`Delete guest record for ${g.name}`}
                        className="mt-1 shrink-0 cursor-pointer text-[#8C646B] transition-colors hover:text-[#A6264B] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {wishes.length > 0 && (
                <div className="max-h-52 divide-y divide-[#D8B48A]/30 overflow-y-auto rounded-2xl border border-[#D8B48A]/45 bg-white/80 px-4 py-1">
                  {wishes.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2 text-xs"
                    >
                      <p className="min-w-0 flex-1 text-[#4E3439]">
                        {isSafeVoiceNoteDataUrl(item.audioData) && (
                          <span className="mr-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#F7E5D5] px-1.5 py-0.5 align-middle font-sans text-[10px] font-semibold text-[#8B1E3F]">
                            <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                            {typeof item.audioDurationSec === 'number'
                              ? formatAudioDuration(item.audioDurationSec)
                              : 'Voice'}
                          </span>
                        )}
                        <span className="font-serif text-sm font-medium text-[#7A1C38] break-words">
                          &ldquo;{item.text}&rdquo;
                        </span>
                        {item.sender && (
                          <span className="ml-1.5 text-[#8C646B]">
                            · {item.sender}
                          </span>
                        )}
                      </p>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        tabIndex={isInteractive ? 0 : -1}
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`Delete wish "${item.text}"`}
                        className="shrink-0 cursor-pointer text-[#8C646B] transition-colors hover:text-[#A6264B] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {/* Confirmation Modal for Instant Preset Wishes (portaled to body so it always centers cleanly) */}
      {pendingPresetWish &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm sending blessing"
            onClick={() => {
              if (!submitting) {
                closePresetConfirmModal();
              }
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1E0C16]/75 p-4 backdrop-blur-xs select-none"
          >
            <form
              noValidate
              onSubmit={(e) => void handleConfirmPresetWish(e)}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[92svh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D8B48A]/80 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-5 sm:p-6 text-center shadow-[0_28px_70px_-14px_rgba(32,10,20,0.62)]"
            >
              <button
                type="button"
                disabled={submitting}
                onClick={closePresetConfirmModal}
                aria-label="Close confirmation dialog"
                className="absolute right-3.5 top-3.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white/95 text-[#7A1C38] hover:bg-white disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF0E6] text-[#A6264B]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>

              <h4 className="mt-2 font-serif text-2xl font-semibold text-[#7A1C38]">
                Customize &amp; Send Blessing
              </h4>
              <p className="mt-0.5 font-sans text-[11px] text-[#7E5D63]">
                Edit this message, pick another wish, or write your own
              </p>

              <div className="mt-3.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="confirm-blessing-message"
                    className="block font-sans text-[11px] font-semibold text-[#692238]"
                  >
                    Your blessing *
                  </label>
                  <span className="font-sans text-[10px] tabular-nums text-[#8C646B]">
                    {draftPresetText.length}/{BLESSING_MAX_TEXT_LENGTH}
                  </span>
                </div>
                <textarea
                  ref={confirmMessageInputRef}
                  id="confirm-blessing-message"
                  rows={3}
                  required
                  aria-required="true"
                  aria-invalid={confirmMessageError}
                  maxLength={BLESSING_MAX_TEXT_LENGTH}
                  value={draftPresetText}
                  onChange={(e) => {
                    setDraftPresetText(e.target.value);
                    if (e.target.value.trim()) {
                      setConfirmMessageError(false);
                    }
                  }}
                  placeholder="Write your own blessing for Rafid & Dilruba..."
                  className={`mt-1 w-full resize-none select-text rounded-2xl border px-3.5 py-2.5 font-serif text-base sm:text-lg leading-snug text-[#5E1128] placeholder:font-sans placeholder:text-sm placeholder:text-[#9D7F84] focus:outline-none ${
                    confirmMessageError
                      ? 'border-[#B92D49] bg-[#FFF5F7] ring-2 ring-[#B92D49]/20 focus:border-[#8B1E3F]'
                      : 'border-[#D8B48A]/70 bg-white focus:border-[#8B1E3F]'
                  }`}
                />
                {confirmMessageError && (
                  <p className="mt-1 font-sans text-[11px] font-medium text-[#A6264B]">
                    Please write or choose a blessing before sending.
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {PRESET_WISHES.map((preset) => {
                    const isActive = draftPresetText.trim() === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setDraftPresetText(preset);
                          setConfirmMessageError(false);
                        }}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 font-sans text-[11px] font-medium transition-colors disabled:opacity-50 ${
                          isActive
                            ? 'border-[#8B1E3F] bg-[#8B1E3F] text-white'
                            : 'border-[#D8B48A]/65 bg-white/85 text-[#6B3B45] hover:border-[#A6264B]/55 hover:bg-[#FAF0E6]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setDraftPresetText('');
                      setConfirmMessageError(false);
                      window.setTimeout(() => {
                        confirmMessageInputRef.current?.focus();
                      }, 10);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-dashed border-[#A6264B]/50 bg-[#FFF9F3] px-2.5 py-1 font-sans text-[11px] font-semibold text-[#7A1C38] hover:border-[#8B1E3F] hover:bg-[#FAF0E6] disabled:opacity-50"
                  >
                    <PenLine className="h-3 w-3" aria-hidden="true" />
                    <span>Write my own</span>
                  </button>
                </div>
              </div>

              <div className="mt-3.5 space-y-2.5 text-left">
                <div>
                  <label
                    htmlFor="confirm-blessing-name"
                    className="block font-sans text-[11px] font-semibold text-[#692238]"
                  >
                    Your name * (required)
                  </label>
                  <input
                    ref={confirmNameInputRef}
                    id="confirm-blessing-name"
                    type="text"
                    required
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={confirmNameError}
                    maxLength={BLESSING_MAX_SENDER_LENGTH}
                    value={senderName}
                    onChange={(e) => {
                      setSenderName(e.target.value);
                      if (e.target.value.trim()) {
                        setConfirmNameError(false);
                        setNameRequiredError(false);
                      }
                    }}
                    placeholder="Type your name"
                    className={`mt-1 min-h-[44px] w-full select-text rounded-xl border px-3.5 py-2 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] focus:outline-none ${
                      confirmNameError
                        ? 'border-[#B92D49] bg-[#FFF5F7] ring-2 ring-[#B92D49]/20 focus:border-[#8B1E3F]'
                        : 'border-[#D8B48A]/70 bg-white focus:border-[#8B1E3F]'
                    }`}
                  />
                  {confirmNameError && (
                    <p className="mt-1 font-sans text-[11px] font-medium text-[#A6264B]">
                      Please enter your name before sending this blessing.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="confirm-blessing-phone"
                    className="block font-sans text-[11px] font-medium text-[#692238]"
                  >
                    Phone number (optional)
                  </label>
                  <input
                    id="confirm-blessing-phone"
                    type="tel"
                    maxLength={GUEST_MAX_PHONE_LENGTH}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 min-h-[42px] w-full select-text rounded-xl border border-[#D8B48A]/70 bg-white px-3.5 py-2 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closePresetConfirmModal}
                  className="min-h-[44px] flex-1 cursor-pointer rounded-xl border border-[#D8B48A]/75 bg-white px-3 py-2 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] hover:bg-[#FAF0E6] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-3 py-2 font-sans text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform hover:scale-[1.01] disabled:cursor-wait disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Sending...' : 'Confirm & Send'}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* In-App Microphone Permission & Voice Wish Recorder Popup (no new tab redirect) */}
      {voiceModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Record a voice wish"
            onClick={() => {
              if (!processingVoice) {
                closeVoiceModal();
              }
            }}
            className="fixed inset-0 z-[105] flex items-center justify-center bg-[#1E0C16]/75 p-4 backdrop-blur-xs select-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-3xl border border-[#D8B48A]/80 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-5 sm:p-6 text-center shadow-[0_28px_70px_-14px_rgba(32,10,20,0.62)]"
            >
              <button
                type="button"
                disabled={processingVoice}
                onClick={closeVoiceModal}
                aria-label="Close voice recorder"
                className="absolute right-3.5 top-3.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white/95 text-[#7A1C38] hover:bg-white disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                  isRecordingVoice
                    ? 'bg-[#FFE5EB] text-[#C92A47] ring-4 ring-[#C92A47]/20'
                    : 'bg-[#FAF0E6] text-[#A6264B]'
                }`}
              >
                <Mic
                  className={`h-6 w-6 ${isRecordingVoice ? 'animate-pulse' : ''}`}
                  aria-hidden="true"
                />
              </div>

              <h4 className="mt-3 font-serif text-2xl font-semibold text-[#7A1C38]">
                {isRecordingVoice
                  ? 'Recording Voice Wish'
                  : voiceDraft
                  ? 'Preview Your Voice Wish'
                  : 'Allow Microphone Access'}
              </h4>

              {!isRecordingVoice && !voiceDraft && !processingVoice && (
                <>
                  <p className="mt-1.5 font-sans text-xs sm:text-sm leading-relaxed text-[#5D4247]">
                    Grant microphone access when prompted so you can record a personal voice wish for Rafid &amp; Dilruba (up to {VOICE_NOTE_MAX_RECORD_SEC} seconds).
                  </p>
                  <p className="mt-1 font-sans text-[11px] text-[#8C646B]">
                    Your microphone is only used while recording and stops automatically when finished.
                  </p>
                </>
              )}

              {isRecordingVoice && (
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between font-sans text-xs font-semibold text-[#7A1C38]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#C92A47]" aria-hidden="true" />
                      <span>Listening...</span>
                    </span>
                    <span className="tabular-nums">
                      {formatAudioDuration(recordingSec)} / {formatAudioDuration(VOICE_NOTE_MAX_RECORD_SEC)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8CEB8]">
                    <div
                      style={{
                        width: `${Math.min(100, (recordingSec / VOICE_NOTE_MAX_RECORD_SEC) * 100)}%`,
                      }}
                      className="h-full rounded-full bg-gradient-to-r from-[#A6264B] to-[#C8783A] transition-all duration-200"
                    />
                  </div>
                </div>
              )}

              {processingVoice && (
                <p className="mt-4 font-sans text-xs font-medium text-[#7A1C38]">
                  Preparing your voice note...
                </p>
              )}

              {voiceDraft && !isRecordingVoice && !processingVoice && (
                <div className="mt-4">
                  <VoiceNotePlayer
                    src={voiceDraft.audioData}
                    durationSec={voiceDraft.audioDurationSec}
                    variant="light"
                    label="Your voice wish"
                  />
                </div>
              )}

              {voiceError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-[#C92A47]/25 bg-[#FFF3F5] px-3 py-2 font-sans text-xs leading-relaxed text-[#9C1F3E]"
                >
                  {voiceError}
                </p>
              )}

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                {!isRecordingVoice && !voiceDraft && !processingVoice && (
                  <>
                    <button
                      type="button"
                      onClick={() => void startVoiceRecording()}
                      className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform hover:scale-[1.01] active:scale-95"
                    >
                      <Mic className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
                      <span>{voiceError ? 'Try Again' : 'Allow Microphone & Record'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => voiceFileInputRef.current?.click()}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-4 py-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                      <span>Upload Audio</span>
                    </button>
                  </>
                )}

                {isRecordingVoice && (
                  <button
                    type="button"
                    onClick={stopVoiceRecording}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#8B1E3F] px-4 py-2.5 font-sans text-sm font-semibold text-white shadow-xs hover:bg-[#731833]"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Stop &amp; Preview</span>
                  </button>
                )}

                {voiceDraft && !isRecordingVoice && !processingVoice && (
                  <>
                    <button
                      type="button"
                      onClick={() => void startVoiceRecording()}
                      className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-4 py-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Re-record</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceModalOpen(false)}
                      className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-xs hover:scale-[1.01]"
                    >
                      <Check className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
                      <span>Use Voice Wish</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
