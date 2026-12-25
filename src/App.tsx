import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Heart,
  Lightbulb,
  LightbulbOff,
  LogIn,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BlessingLanterns, type FloatingBlessing } from './components/BlessingLanterns';
import { BloomingPath } from './components/BloomingPath';
import { BotanicalCorners } from './components/BotanicalCorners';
import { BridgeFloralArch } from './components/BridgeFloralArch';
import { GardenBridgeBack, GardenBridgeFront } from './components/GardenBridge';
import { DancePetalSwirl } from './components/DancePetalSwirl';
import { GardenRiver } from './components/GardenRiver';
import { HeartButton } from './components/HeartButton';
import { NightFireworks } from './components/NightFireworks';
import { NightStarfield } from './components/NightStarfield';
import { PapercraftCharacter, type RunnerMotionSnapshot } from './components/PapercraftCharacter';
import { Part1CornerVines } from './components/Part1CornerVines';
import { PART1_CLOUDS, Part1GardenBackdrop } from './components/Part1GardenBackdrop';
import { Part1InteractiveSky } from './components/Part1InteractiveSky';
import { Part2RomanticItems } from './components/Part2RomanticItems';
import { Part2SilkDrapery } from './components/Part2SilkDrapery';
import { ReunionConfetti } from './components/ReunionConfetti';
import { RiverMist } from './components/RiverMist';
import { type GuestRecord, type SharedBlessing } from './components/ShowerOfBlessings';
import { type ReceptionPhotoItem } from './components/ReceptionPhotoWall';
import { SkyLanternLaunch, type SkyLanternLaunchRequest } from './components/SkyLanternLaunch';
import { BlessingKeepsakeModal } from './components/BlessingKeepsakeModal';
import { TreeBirds } from './components/TreeBirds';
import { WeatherLayer } from './components/WeatherLayer';
import { WeddingAnnouncement } from './components/WeddingAnnouncement';
import { WeddingStringLights } from './components/WeddingStringLights';
import { type SentBlessingReceipt } from './utils/lanternThemes';
import {
  compressPhotoHighQualityBlob,
  isSafeStoredPhotoData,
} from './utils/photoCompression';
import {
  dataUrlToBlob,
  deleteGoogleDriveFile,
  ensureReceptionDriveFolder,
  fetchGoogleDriveAccountEmail,
  GoogleDriveAuthError,
  isSafeDriveFileId,
  isSafeDriveViewUrl,
  makeDriveItemPublicReadable,
  uploadPhotoToGoogleDrive,
} from './utils/googleDrive';
import {
  deleteFileViaDriveBridge,
  fetchDriveBridgeStatus,
  listDriveBridgeLinks,
  testDriveBridgeInfo,
  uploadPhotoViaDriveBridge,
} from './utils/driveBridge';
import {
  ADMIN_EMAIL,
  auth,
  BLESSING_COLOR_COUNT,
  BLESSING_MAX_SENDER_LENGTH,
  BLESSING_MAX_TEXT_LENGTH,
  connectGoogleDrive,
  db,
  disconnectGoogleDrive,
  getGoogleDriveAccessToken,
  getGoogleDriveSessionMetadata,
  getSafeCurrentPageUrl,
  GUEST_MAX_EMAIL_LENGTH,
  GUEST_MAX_NAME_LENGTH,
  GUEST_MAX_PHONE_LENGTH,
  GUEST_PHONE_PATTERN,
  handleFirestoreError,
  isEmbeddedIframe,
  isGoogleDriveConnected,
  isInAppBrowser,
  isMobileDevice,
  OperationType,
  PHOTO_WALL_MAX_URL_LENGTH,
  PHOTO_WALL_MIN_URL_LENGTH,
  PHOTO_WALL_URL_PATTERN,
  PREFERRED_DRIVE_EMAIL,
  RECEPTION_MEDIA_TYPE_PATTERN,
  RECEPTION_PHOTO_AI_DESC_MAX_LENGTH,
  RECEPTION_PHOTO_AI_MOOD_MAX_LENGTH,
  RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH,
  RECEPTION_PHOTO_MAX_CAPTION_LENGTH,
  RECEPTION_PHOTO_MAX_NAME_LENGTH,
  RECEPTION_PHOTO_MAX_REASON_LENGTH,
  RECEPTION_VIDEO_MAX_DURATION_SEC,
  RECEPTION_VIDEO_MIME_PATTERN,
  resolveGoogleRedirectResult,
  setGoogleDriveSessionMetadata,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  subscribeGoogleDriveConnection,
} from './firebase';
import { LEGACY_BLESSINGS } from './data/legacyBlessings';
import {
  playBlessingChime,
  playFireworkBurstSound,
  playFireworkLaunchSound,
  playReunionChord,
  playRomanticSparkChime,
  playStepChime,
  primeWebAudio,
  setWebAudioMuted,
  setWebAudioVolume,
} from './utils/sound';
import { ALBUM_MOMENT_MAP, type AlbumMomentId } from './utils/albumCurator';
import {
  isSafeVoiceMimeType,
  isSafeVoiceNoteDataUrl,
  sanitizeVoiceDurationSec,
  type VoiceNoteDraft,
} from './utils/voiceNote';
import { VenueTvModeModal } from './components/VenueTvModeModal';

const MAX_FLOATING_LANTERNS = 14;
const INITIAL_VOLUME = 0.1;
const PART1_MAX_VOLUME = 1;
const REUNION_MAX_VOLUME = 1;

const HUGGING_COUPLE_SRC = `${import.meta.env.BASE_URL}assets/aistudio/cut-out-the-papercraft-couple-cutout-fro__kOB9RqzWd6gYTAGy3-QNA_PqWMST7YSL-rgJ29V5wLKQ_cover_ae5e7b09.png`;
const PART1_MUSIC_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Koi_Pond_Morning_eee814c5.mp3`;
const REUNION_MUSIC_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Moonlight_Pentatonic_39faa415.mp3`;

const GROOM_QUIPS = [
  'On my way to your arms!',
  'Wait for me, my Dilruba!',
  'Every heartbeat leads to you',
  'Almost in your embrace!',
];

const BRIDE_QUIPS = [
  'Hurry into my arms, Rafid!',
  'Counting every heartbeat!',
  'Right here, forever yours',
  'So close to my heart!',
];

const REUNION_COUPLE_NOTES = [
  'Forever in your arms ♥',
  'My favorite place in the world',
  '10.01.2027 — Always yours',
  'Two hearts, one quiet forever',
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function computePart1TargetVolume(
  audio: HTMLAudioElement,
  masterVol: number,
  coupleProgress: number
): number {
  const baseMax = PART1_MAX_VOLUME * masterVol;

  // Smooth loop boundary fade-in (first 1.8s) and fade-out (last 2.6s)
  let loopEnv = 1;
  const dur = audio.duration;
  if (Number.isFinite(dur) && dur > 6) {
    const pos = audio.currentTime;
    if (pos < 1.8) {
      loopEnv = 0.1 + 0.9 * (pos / 1.8);
    } else if (dur - pos < 2.6) {
      loopEnv = Math.max(0.02, (dur - pos) / 2.6);
    }
  }

  // Begin fading out smoothly once both couples reach 85% distance
  const distanceEnv =
    coupleProgress >= 0.85
      ? Math.max(0.05, 1 - smoothstep(0.85, 0.992, coupleProgress) * 0.95)
      : 1;

  return Math.max(0, Math.min(1, baseMax * loopEnv * distanceEnv));
}

interface RunnerMotionSlotProps {
  role: 'groom' | 'bride';
  motionRef: React.MutableRefObject<RunnerMotionSnapshot>;
  subscribersRef: React.MutableRefObject<Set<() => void>>;
  phaseOffset?: number;
  isReuniting: boolean;
  speechBubble?: string | null;
  onTap?: () => void;
  isReflection?: boolean;
}

const RunnerMotionSlot: React.FC<RunnerMotionSlotProps> = React.memo(
  ({
    role,
    motionRef,
    subscribersRef,
    phaseOffset = 0,
    isReuniting,
    speechBubble,
    onTap,
    isReflection = false,
  }) => {
    return (
      <PapercraftCharacter
        role={role}
        motionRef={motionRef}
        subscribersRef={subscribersRef}
        phaseOffset={phaseOffset}
        isReuniting={isReuniting}
        speechBubble={speechBubble}
        onTap={onTap}
        isReflection={isReflection}
      />
    );
  }
);

export default function App() {
  const [isReuniting, setIsReuniting] = useState(false);
  const [showStringLights, setShowStringLights] = useState(false);
  const [showAnnouncementSlot, setShowAnnouncementSlot] = useState(false);
  const [showLanternsStage, setShowLanternsStage] = useState(false);
  const [part1SkyMounted, setPart1SkyMounted] = useState(true);
  const [announcementInteractive, setAnnouncementInteractive] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [masterVolume, setMasterVolume] = useState(INITIAL_VOLUME);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [blessingSentPopup, setBlessingSentPopup] = useState<{ key: number; text: string } | null>(
    null
  );
  const [lanternsVisible, setLanternsVisible] = useState(true);
  const [lightsOff, setLightsOff] = useState(false);
  const [tvModeOpen, setTvModeOpen] = useState(false);
  const [likedBlessingIds, setLikedBlessingIds] = useState<Set<string>>(() => new Set());
  const checkedLikeDocIdsRef = useRef<Set<string>>(new Set());
  const [fireworksFinaleKey, setFireworksFinaleKey] = useState(0);
  const [rainConfettiKey, setRainConfettiKey] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [groomSpeech, setGroomSpeech] = useState<string | null>(null);
  const [brideSpeech, setBrideSpeech] = useState<string | null>(null);
  const [reunionNote, setReunionNote] = useState<string | null>(null);
  const [reunionNoteKey, setReunionNoteKey] = useState(0);
  const [heartCtaVisible, setHeartCtaVisible] = useState(true);
  const [huggingImgError, setHuggingImgError] = useState(false);
  const [runSessionId, setRunSessionId] = useState(0);
  const [cloudPuff, setCloudPuff] = useState<{ id: number; key: number } | null>(null);
  const [treeRustle, setTreeRustle] = useState<{ side: 'left' | 'right'; key: number } | null>(null);
  const [petalBurstSignal, setPetalBurstSignal] = useState<{
    x: number;
    y: number;
    key: number;
    mode?: 'cloud' | 'tree';
  } | null>(null);
  const [lilySignal, setLilySignal] = useState<{ side: 'left' | 'right'; key: number } | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [redirectAuthNote, setRedirectAuthNote] = useState<string | null>(null);
  const [part1SigningIn, setPart1SigningIn] = useState(false);
  const [part1AuthNote, setPart1AuthNote] = useState<{
    message: string;
    showRedirect?: boolean;
    showNewTab?: boolean;
  } | null>(null);
  const [scrollToBlessingsRequest, setScrollToBlessingsRequest] = useState(0);
  const [sharedWishes, setSharedWishes] = useState<SharedBlessing[]>([]);
  const [blessingsLoaded, setBlessingsLoaded] = useState(false);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [currentGuestProfile, setCurrentGuestProfile] = useState<GuestRecord | null>(null);
  const [sharedAlbumUrl, setSharedAlbumUrl] = useState('');
  const [driveConnected, setDriveConnected] = useState(() => isGoogleDriveConnected());
  const [driveAccountEmail, setDriveAccountEmail] = useState<string | null>(
    () => getGoogleDriveSessionMetadata().email
  );
  const [driveFolderUrl, setDriveFolderUrl] = useState(
    () => getGoogleDriveSessionMetadata().folderUrl ?? ''
  );
  const [driveBackupStatus, setDriveBackupStatus] = useState<string | null>(null);
  const [driveBridgeConfigured, setDriveBridgeConfigured] = useState(false);
  const [driveAutoSync, setDriveAutoSync] = useState(true);
  const driveBridgeInitCheckedRef = useRef(false);
  const driveBridgeLinkSyncInFlightRef = useRef(false);
  const driveSyncInFlightIdsRef = useRef<Set<string>>(new Set());
  const driveSyncFailedIdsRef = useRef<Set<string>>(new Set());
  const driveFolderCacheRef = useRef<{ folderId: string; folderUrl: string } | null>(
    (() => {
      const meta = getGoogleDriveSessionMetadata();
      return meta.folderId && meta.folderUrl
        ? { folderId: meta.folderId, folderUrl: meta.folderUrl }
        : null;
    })()
  );
  const driveFolderPublicCheckedRef = useRef<string | null>(null);
  const [photos, setPhotos] = useState<ReceptionPhotoItem[]>([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [photoLimit, setPhotoLimit] = useState(12);
  const [hasMorePhotos, setHasMorePhotos] = useState(false);
  const [scrollToPhotoWallRequest, setScrollToPhotoWallRequest] = useState(0);
  const pendingScrollToPhotoWallRef = useRef(false);
  const [firestoreAsyncError, setFirestoreAsyncError] = useState<Error | null>(null);
  const [floatingBlessings, setFloatingBlessings] = useState<FloatingBlessing[]>([]);
  const [activeKeepsake, setActiveKeepsake] = useState<SentBlessingReceipt | null>(null);
  const [skyLaunchRequest, setSkyLaunchRequest] = useState<SkyLanternLaunchRequest | null>(null);
  const authReadyRef = useRef(false);
  const prevAuthUidRef = useRef<string | null>(null);
  const pendingScrollToBlessingsRef = useRef(false);
  const resolvingRedirectAuthRef = useRef<boolean>(false);
  const directToPart2MessagesRef = useRef<
    (options?: { scrollToBlessings?: boolean; playChime?: boolean }) => void
  >(() => {});
  const upsertGuestRecordRef = useRef<
    (signedInUser: User, nameInput?: string, phoneInput?: string, explicitPhoneUpdate?: boolean) => Promise<void>
  >(async () => {});
  const skyLaunchCounterRef = useRef(0);
  const lastReactionMapRef = useRef<Map<string, { heartCount: number; lastHeartAtMs: number }>>(
    new Map()
  );
  const lastReactionChimeAtRef = useRef(0);
  const legacyMigrationInFlightRef = useRef(false);
  const blessingIdRef = useRef(0);
  const docNumericIdMapRef = useRef<Map<string, number>>(new Map());
  const seenDocIdsRef = useRef<Set<string>>(new Set());
  const reunionHydratedRef = useRef(false);
  const groomSpeechIdxRef = useRef(0);
  const brideSpeechIdxRef = useRef(0);
  const reunionNoteIdxRef = useRef(0);
  const groomSpeechTimerRef = useRef<number | null>(null);
  const brideSpeechTimerRef = useRef<number | null>(null);
  const reunionNoteTimerRef = useRef<number | null>(null);
  const blessingSentTimerRef = useRef<number | null>(null);
  const lastBlessingChimeAtRef = useRef(0);

  if (firestoreAsyncError) {
    throw firestoreAsyncError;
  }

  // Measure stage & character widths for GPU-composited translate3d movement
  const stageRef = useRef<HTMLDivElement>(null);
  const part1StageRef = useRef<HTMLDivElement>(null);
  const groomBoxRef = useRef<HTMLDivElement>(null);
  const brideBoxRef = useRef<HTMLDivElement>(null);
  const groomReflBoxRef = useRef<HTMLDivElement>(null);
  const brideReflBoxRef = useRef<HTMLDivElement>(null);
  const part1WarmthBgRef = useRef<HTMLDivElement>(null);
  const reunionBgRef = useRef<HTMLDivElement>(null);
  const ambientBloomRef = useRef<HTMLDivElement>(null);
  const part1BackdropWrapRef = useRef<HTMLDivElement>(null);
  const part1VinesWrapRef = useRef<HTMLDivElement>(null);
  const part1RiverWrapRef = useRef<HTMLDivElement>(null);
  const part1SkyWrapRef = useRef<HTMLDivElement>(null);
  const part1TreeBirdsWrapRef = useRef<HTMLDivElement>(null);
  const draperyWrapRef = useRef<HTMLDivElement>(null);
  const stringLightsWrapRef = useRef<HTMLDivElement>(null);
  const headerWrapRef = useRef<HTMLElement>(null);
  const bridgeBackWrapRef = useRef<HTMLDivElement>(null);
  const archWrapRef = useRef<HTMLDivElement>(null);
  const bloomingPathWrapRef = useRef<HTMLDivElement>(null);
  const bridgeFrontWrapRef = useRef<HTMLDivElement>(null);
  const heartAuraWrapRef = useRef<HTMLDivElement>(null);
  const centerHeartWrapRef = useRef<HTMLDivElement>(null);
  const crestWrapRef = useRef<HTMLDivElement>(null);
  const huggingLayerRef = useRef<HTMLDivElement>(null);
  const huggingBloomWrapRef = useRef<HTMLDivElement>(null);
  const controlsFadeRef = useRef<HTMLDivElement>(null);
  const announcementWrapRef = useRef<HTMLDivElement>(null);
  const leftSpotAnchorRef = useRef<HTMLDivElement>(null);
  const leftSpotBeamRef = useRef<HTMLDivElement>(null);
  const rightSpotAnchorRef = useRef<HTMLDivElement>(null);
  const rightSpotBeamRef = useRef<HTMLDivElement>(null);

  const runnerMotionRef = useRef<RunnerMotionSnapshot>({
    stridePhase: 0,
    runIntensity: 0,
    isDriftingBack: false,
  });
  const runnerSubscribersRef = useRef<Set<() => void>>(new Set());
  const progressValueRef = useRef(0);
  const progressSubscribersRef = useRef<Set<() => void>>(new Set());
  const lastSyncedProgressRef = useRef(0);
  const lastRunnerNotifyRef = useRef(0);

  const [layoutMetrics, setLayoutMetrics] = useState({
    stageWidth: 896,
    groomWidth: 185,
    brideWidth: 200,
  });
  const layoutMetricsRef = useRef(layoutMetrics);
  layoutMetricsRef.current = layoutMetrics;

  useEffect(() => {
    const measure = () => {
      const stageWidth = part1StageRef.current?.clientWidth ?? stageRef.current?.clientWidth ?? 896;
      const groomWidth = groomBoxRef.current?.offsetWidth ?? 185;
      const brideWidth = brideBoxRef.current?.offsetWidth ?? 200;
      setLayoutMetrics((prev) => {
        if (
          prev.stageWidth === stageWidth &&
          prev.groomWidth === groomWidth &&
          prev.brideWidth === brideWidth
        ) {
          return prev;
        }
        return { stageWidth, groomWidth, brideWidth };
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    if (part1StageRef.current) observer.observe(part1StageRef.current);
    if (stageRef.current) observer.observe(stageRef.current);
    if (groomBoxRef.current) observer.observe(groomBoxRef.current);
    if (brideBoxRef.current) observer.observe(brideBoxRef.current);
    window.addEventListener('resize', measure, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [part1SkyMounted]);

  // Aim twin top-corner window spotlights straight at Rafid & Dilruba across any screen size (Mobile, PC, TV)
  const syncCornerSpotlights = useCallback(() => {
    const leftAnchor = leftSpotAnchorRef.current;
    const leftBeam = leftSpotBeamRef.current;
    const rightAnchor = rightSpotAnchorRef.current;
    const rightBeam = rightSpotBeamRef.current;
    if (!leftAnchor || !leftBeam || !rightAnchor || !rightBeam) return;

    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(320, window.innerHeight);
    const cornerPad = vw < 640 ? 8 : vw >= 2200 ? 20 : 12;
    const lampBackOffset = vw < 640 ? 38 : vw >= 2200 ? 68 : 52;

    const coupleRect = huggingLayerRef.current?.getBoundingClientRect();
    const tx = coupleRect && coupleRect.width > 0 ? coupleRect.left + coupleRect.width / 2 : vw / 2;
    const rawTy = coupleRect && coupleRect.height > 0 ? coupleRect.top + coupleRect.height * 0.66 : vh * 0.45;
    const ty = Math.max(cornerPad + 140, Math.min(vh * 0.92, rawTy));

    // Top-left window corner fixture -> couple center
    const estAxL = cornerPad + lampBackOffset * 0.6;
    const estAyL = cornerPad + lampBackOffset * 0.6;
    const estThetaL = Math.atan2(Math.max(40, tx - estAxL), Math.max(120, ty - estAyL));
    const axL = cornerPad + lampBackOffset * Math.sin(estThetaL);
    const ayL = cornerPad + lampBackOffset * Math.cos(estThetaL);
    const dxL = tx - axL;
    const dyL = Math.max(100, ty - ayL);
    const distL = Math.hypot(dxL, dyL);
    const degL = -Math.atan2(dxL, dyL) * (180 / Math.PI);
    const lenL = Math.round(distL * 1.24);
    const widthL = Math.max(340, Math.round(lenL * 0.88));

    leftAnchor.style.transform = `translate3d(${axL.toFixed(1)}px, ${ayL.toFixed(1)}px, 0)`;
    leftBeam.style.left = `${(-widthL / 2).toFixed(1)}px`;
    leftBeam.style.width = `${widthL}px`;
    leftBeam.style.height = `${lenL}px`;
    leftBeam.style.transform = `rotate(${degL.toFixed(2)}deg)`;

    // Top-right window corner fixture -> couple center
    const estAxR = vw - cornerPad - lampBackOffset * 0.6;
    const estThetaR = Math.atan2(Math.max(40, estAxR - tx), Math.max(120, ty - estAyL));
    const axR = vw - cornerPad - lampBackOffset * Math.sin(estThetaR);
    const ayR = cornerPad + lampBackOffset * Math.cos(estThetaR);
    const dxR = tx - axR;
    const dyR = Math.max(100, ty - ayR);
    const distR = Math.hypot(dxR, dyR);
    const degR = -Math.atan2(dxR, dyR) * (180 / Math.PI);
    const lenR = Math.round(distR * 1.24);
    const widthR = Math.max(340, Math.round(lenR * 0.88));

    rightAnchor.style.transform = `translate3d(${axR.toFixed(1)}px, ${ayR.toFixed(1)}px, 0)`;
    rightBeam.style.left = `${(-widthR / 2).toFixed(1)}px`;
    rightBeam.style.width = `${widthR}px`;
    rightBeam.style.height = `${lenR}px`;
    rightBeam.style.transform = `rotate(${degR.toFixed(2)}deg)`;
  }, []);

  useLayoutEffect(() => {
    if (!showStringLights) return;
    syncCornerSpotlights();

    let scrollRaf = 0;
    const onScrollOrResize = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        syncCornerSpotlights();
      });
    };

    const observer = new ResizeObserver(onScrollOrResize);
    if (stageRef.current) observer.observe(stageRef.current);
    if (huggingLayerRef.current) observer.observe(huggingLayerRef.current);
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('scroll', onScrollOrResize, { passive: true });

    return () => {
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      observer.disconnect();
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize);
    };
  }, [showStringLights, lightsOff, syncCornerSpotlights]);

  // Prevent text selection, context menu, and copy/cut shortcuts everywhere except form inputs (Part 1 & Part 2)
  useEffect(() => {
    const isEditableField = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(el && el.closest('input, textarea, [contenteditable="true"]'));
    };

    const preventNonEditable = (e: Event) => {
      if (isEditableField(e.target)) return;
      e.preventDefault();
    };

    const onKeyDownBlockCopy = (e: KeyboardEvent) => {
      if (isEditableField(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };

    document.addEventListener('selectstart', preventNonEditable);
    document.addEventListener('copy', preventNonEditable);
    document.addEventListener('cut', preventNonEditable);
    document.addEventListener('contextmenu', preventNonEditable);
    document.addEventListener('keydown', onKeyDownBlockCopy);

    return () => {
      document.removeEventListener('selectstart', preventNonEditable);
      document.removeEventListener('copy', preventNonEditable);
      document.removeEventListener('cut', preventNonEditable);
      document.removeEventListener('contextmenu', preventNonEditable);
      document.removeEventListener('keydown', onKeyDownBlockCopy);
    };
  }, []);

  // Pre-decode all cutout character assets eagerly on mount so zero frame drops occur during movement or cross-fade
  useEffect(() => {
    const sources = [
      `${import.meta.env.BASE_URL}assets/aistudio/Analysis_output_1_08831f0a.png`,
      `${import.meta.env.BASE_URL}assets/aistudio/Analysis_output_2_f77b4a55.png`,
      HUGGING_COUPLE_SRC,
    ];
    for (const src of sources) {
      const img = new Image();
      img.src = src;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    }
  }, []);

  // Single mutable physics & lerp state ref driven by 60fps requestAnimationFrame
  const physicsRef = useRef({
    progress: 0,
    velocity: 0,
    boostEnergy: 0,
    holdBlend: 0,
    stridePhase: 0,
    runIntensity: 0,
    reunionBlend: 0,
    announcementBlend: 0,
    isHolding: false,
    hasStarted: false,
    reunitedTriggered: false,
    stringLightsShown: false,
    announcementSlotShown: false,
    lanternsStageShown: false,
    part1Unmounted: false,
    announcementInteractiveShown: false,
    lastInteractAt: 0,
  });

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const masterVolumeRef = useRef(masterVolume);
  masterVolumeRef.current = masterVolume;

  // Dual-stage music controllers:
  // Part 1: starts right away on page load & loops during running stage (fades in at start, fades out at end / hug)
  // Part 2: Moonlight Pentatonic fades in softly on hug & loops until Replay/Refresh
  const part1AudioRef = useRef<HTMLAudioElement | null>(null);
  const part1StartedRef = useRef(false);
  const part1TargetActiveRef = useRef(false);
  const part1FadeRafRef = useRef<number>(0);

  const reunionAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicPrimedRef = useRef(false);
  const musicTargetActiveRef = useRef(false);
  const musicFadeRafRef = useRef<number>(0);

  const soundControlsRef = useRef<HTMLDivElement | null>(null);
  const controlsHideTimerRef = useRef<number | null>(null);
  const isControlsHoveredRef = useRef(false);
  const isControlsFocusedRef = useRef(false);

  const [riverHintVisible, setRiverHintVisible] = useState(true);
  const riverHintTimerRef = useRef<number | null>(null);
  const isRiverHoveredRef = useRef(false);

  const clearControlsHideTimer = useCallback(() => {
    if (controlsHideTimerRef.current !== null) {
      window.clearTimeout(controlsHideTimerRef.current);
      controlsHideTimerRef.current = null;
    }
  }, []);

  const clearRiverHintTimer = useCallback(() => {
    if (riverHintTimerRef.current !== null) {
      window.clearTimeout(riverHintTimerRef.current);
      riverHintTimerRef.current = null;
    }
  }, []);

  const scheduleRiverHintHide = useCallback(
    (delayMs = 3800) => {
      clearRiverHintTimer();
      riverHintTimerRef.current = window.setTimeout(() => {
        riverHintTimerRef.current = null;
        if (!isRiverHoveredRef.current) {
          setRiverHintVisible(false);
        }
      }, delayMs);
    },
    [clearRiverHintTimer]
  );

  useEffect(() => {
    scheduleRiverHintHide(3800);
    return () => clearRiverHintTimer();
  }, [scheduleRiverHintHide, clearRiverHintTimer]);

  // Part 1 "Bring Us Together" periodic cue: visible for 1.5s, hidden for 10s, repeating
  useEffect(() => {
    if (isReuniting || showAnnouncementSlot) {
      setHeartCtaVisible(false);
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;

    const scheduleShowCycle = () => {
      if (cancelled) return;
      setHeartCtaVisible(true);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        setHeartCtaVisible(false);
        timerId = window.setTimeout(() => {
          scheduleShowCycle();
        }, 10000);
      }, 1500);
    };

    scheduleShowCycle();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isReuniting, showAnnouncementSlot, runSessionId]);

  const scheduleControlsHide = useCallback(() => {
    clearControlsHideTimer();
    if (isControlsHoveredRef.current || isControlsFocusedRef.current) return;
    controlsHideTimerRef.current = window.setTimeout(() => {
      controlsHideTimerRef.current = null;
      if (!isControlsHoveredRef.current && !isControlsFocusedRef.current) {
        setControlsVisible(false);
      }
    }, 2000);
  }, [clearControlsHideTimer]);

  const revealControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    scheduleControlsHide();
  }, [scheduleControlsHide]);

  const fadeAudioElement = useCallback(
    (
      audio: HTMLAudioElement | null,
      rafRef: React.MutableRefObject<number>,
      targetVol: number,
      durationMs: number,
      options?: {
        pauseOnFinish?: boolean;
        resetTimeOnFinish?: boolean;
        muteOnFinish?: boolean;
        easeIn?: boolean;
      }
    ) => {
      if (!audio) return;

      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }

      const startVol = audio.volume;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const linearT = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
        const shapedT =
          options?.easeIn && targetVol > startVol
            ? linearT * linearT * (3 - 2 * linearT)
            : linearT;
        audio.volume = Math.max(0, Math.min(1, lerp(startVol, targetVol, shapedT)));
        if (linearT < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = 0;
          if (options?.muteOnFinish) {
            audio.muted = true;
          }
          if (options?.pauseOnFinish) {
            audio.pause();
          }
          if (options?.resetTimeOnFinish) {
            audio.currentTime = 0;
          }
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
    []
  );

  // Connect pre-rendered <audio> elements & start Part 1 immediately on website load
  useEffect(() => {
    setWebAudioVolume(masterVolumeRef.current);

    const p1 = part1AudioRef.current;
    const p2 = reunionAudioRef.current;
    if (!p1 || !p2) return;

    p1.loop = true;
    p1.preload = 'auto';
    p1.muted = false;
    p1.volume = PART1_MAX_VOLUME * masterVolumeRef.current;

    p2.loop = true;
    p2.preload = 'auto';
    p2.volume = 0;

    const onPart1TimeUpdate = () => {
      if (!part1TargetActiveRef.current || part1FadeRafRef.current !== 0) return;
      const targetVol = computePart1TargetVolume(
        p1,
        masterVolumeRef.current,
        physicsRef.current.progress
      );
      if (Math.abs(p1.volume - targetVol) > 0.015) {
        p1.volume = targetVol;
      }
    };
    p1.addEventListener('timeupdate', onPart1TimeUpdate);

    try {
      if (window.sessionStorage.getItem('wedding_auth_redirect_pending')) {
        resolvingRedirectAuthRef.current = true;
      }
    } catch {
      resolvingRedirectAuthRef.current = false;
    }

    const tryAutoplayPart1 = () => {
      if (
        !soundEnabledRef.current ||
        physicsRef.current.reunitedTriggered ||
        resolvingRedirectAuthRef.current ||
        (part1StartedRef.current && !p1.paused)
      ) {
        return;
      }

      part1TargetActiveRef.current = true;
      p1.muted = false;
      p1.volume = PART1_MAX_VOLUME * masterVolumeRef.current;
      const playPromise = p1.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            part1StartedRef.current = true;
            setAutoplayBlocked(false);
          })
          .catch(() => {
            part1StartedRef.current = false;
            setAutoplayBlocked(true);
          });
      }
    };

    const onCanPlay = () => {
      if (!part1StartedRef.current || p1.paused) {
        tryAutoplayPart1();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && (!part1StartedRef.current || p1.paused)) {
        tryAutoplayPart1();
      }
    };

    const onPlaying = () => {
      part1StartedRef.current = true;
      part1TargetActiveRef.current = true;
      setAutoplayBlocked(false);
    };

    p1.addEventListener('playing', onPlaying);
    p1.addEventListener('canplay', onCanPlay);
    p1.addEventListener('canplaythrough', onCanPlay);
    document.addEventListener('visibilitychange', onVisibility);
    tryAutoplayPart1();

    return () => {
      p1.removeEventListener('timeupdate', onPart1TimeUpdate);
      p1.removeEventListener('playing', onPlaying);
      p1.removeEventListener('canplay', onCanPlay);
      p1.removeEventListener('canplaythrough', onCanPlay);
      document.removeEventListener('visibilitychange', onVisibility);
      if (part1FadeRafRef.current) cancelAnimationFrame(part1FadeRafRef.current);
      if (musicFadeRafRef.current) cancelAnimationFrame(musicFadeRafRef.current);
      if (blessingSentTimerRef.current !== null) {
        window.clearTimeout(blessingSentTimerRef.current);
      }
      p1.pause();
      p2.pause();
    };
  }, []);

  // Fallback instant-unlock if browser blocked mount autoplay + prime Part 2 MP3 for Safari/iOS
  const primeAllAudio = useCallback(() => {
    primeWebAudio();

    const p1 = part1AudioRef.current;
    if (
      p1 &&
      !physicsRef.current.reunitedTriggered &&
      soundEnabledRef.current &&
      (!part1StartedRef.current || p1.paused)
    ) {
      part1StartedRef.current = true;
      part1TargetActiveRef.current = true;
      p1.loop = true;
      p1.muted = false;
      if (p1.currentTime === 0) {
        p1.volume = Math.min(PART1_MAX_VOLUME * masterVolumeRef.current, 0.08);
      }
      p1.play()
        .then(() => {
          setAutoplayBlocked(false);
          if (!physicsRef.current.reunitedTriggered && soundEnabledRef.current) {
            fadeAudioElement(
              p1,
              part1FadeRafRef,
              PART1_MAX_VOLUME * masterVolumeRef.current,
              500,
              { easeIn: true }
            );
          }
        })
        .catch(() => {
          part1StartedRef.current = false;
        });
    }

    const p2 = reunionAudioRef.current;
    if (
      p2 &&
      physicsRef.current.reunitedTriggered &&
      soundEnabledRef.current &&
      musicTargetActiveRef.current &&
      p2.paused
    ) {
      musicPrimedRef.current = true;
      p2.loop = true;
      p2.muted = false;
      p2.play()
        .then(() => {
          setAutoplayBlocked(false);
          fadeAudioElement(
            p2,
            musicFadeRafRef,
            REUNION_MAX_VOLUME * masterVolumeRef.current,
            1200,
            { easeIn: true }
          );
        })
        .catch(() => {});
    } else if (p2 && !musicPrimedRef.current) {
      musicPrimedRef.current = true;
      p2.muted = true;
      const playPromise = p2.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!musicTargetActiveRef.current) {
              p2.pause();
              p2.currentTime = 0;
              p2.muted = false;
            } else {
              p2.muted = false;
            }
          })
          .catch(() => {
            musicPrimedRef.current = false;
            p2.muted = false;
          });
      } else {
        p2.muted = false;
      }
    }
  }, [fadeAudioElement]);

  useEffect(() => {
    const onEarlyInteraction = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && soundControlsRef.current?.contains(target)) {
        primeWebAudio();
        return;
      }
      primeAllAudio();
    };
    window.addEventListener('pointerdown', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('mousedown', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('click', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('pointermove', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('touchstart', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('touchend', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('keydown', onEarlyInteraction, { capture: true, passive: true });
    window.addEventListener('wheel', onEarlyInteraction, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onEarlyInteraction, { capture: true });
      window.removeEventListener('mousedown', onEarlyInteraction, { capture: true });
      window.removeEventListener('click', onEarlyInteraction, { capture: true });
      window.removeEventListener('pointermove', onEarlyInteraction, { capture: true });
      window.removeEventListener('touchstart', onEarlyInteraction, { capture: true });
      window.removeEventListener('touchend', onEarlyInteraction, { capture: true });
      window.removeEventListener('keydown', onEarlyInteraction, { capture: true });
      window.removeEventListener('wheel', onEarlyInteraction, { capture: true });
    };
  }, [primeAllAudio]);

  // Mute/Unmute strictly preserves exact playback position (never restarts the song!)
  const soundInitMountRef = useRef(true);
  useEffect(() => {
    if (soundInitMountRef.current) {
      soundInitMountRef.current = false;
      return;
    }

    setWebAudioMuted(!soundEnabled);
    const p1 = part1AudioRef.current;
    const p2 = reunionAudioRef.current;

    if (physicsRef.current.reunitedTriggered) {
      musicTargetActiveRef.current = soundEnabled;
      if (!p2) return;
      if (soundEnabled) {
        p2.loop = true;
        p2.muted = false;
        p2.play().catch(() => {});
        fadeAudioElement(p2, musicFadeRafRef, REUNION_MAX_VOLUME * masterVolumeRef.current, 650, {
          easeIn: true,
        });
      } else {
        fadeAudioElement(p2, musicFadeRafRef, 0, 240, {
          pauseOnFinish: true,
          muteOnFinish: true,
          resetTimeOnFinish: false,
        });
      }
    } else {
      part1TargetActiveRef.current = soundEnabled;
      if (!p1) return;
      if (soundEnabled) {
        part1StartedRef.current = true;
        p1.loop = true;
        p1.muted = false;
        p1.play().catch(() => {});
        fadeAudioElement(p1, part1FadeRafRef, PART1_MAX_VOLUME * masterVolumeRef.current, 650, {
          easeIn: true,
        });
      } else {
        fadeAudioElement(p1, part1FadeRafRef, 0, 240, {
          pauseOnFinish: true,
          muteOnFinish: true,
          resetTimeOnFinish: false,
        });
      }
    }
  }, [soundEnabled, fadeAudioElement]);

  const handleToggleMute = useCallback(() => {
    primeWebAudio();
    if (!soundEnabled && masterVolumeRef.current <= 0.02) {
      const restored = INITIAL_VOLUME;
      masterVolumeRef.current = restored;
      setMasterVolume(restored);
      setWebAudioVolume(restored);
    }
    setSoundEnabled((v) => !v);
  }, [soundEnabled]);

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(1, nextVol));
      masterVolumeRef.current = clamped;
      setMasterVolume(clamped);
      setWebAudioVolume(clamped);

      if (clamped <= 0.005) {
        if (soundEnabled) setSoundEnabled(false);
        return;
      }

      if (!soundEnabled) {
        setSoundEnabled(true);
        return;
      }

      const p1 = part1AudioRef.current;
      const p2 = reunionAudioRef.current;

      if (physicsRef.current.reunitedTriggered && p2) {
        if (musicFadeRafRef.current) {
          cancelAnimationFrame(musicFadeRafRef.current);
          musicFadeRafRef.current = 0;
        }
        p2.volume = REUNION_MAX_VOLUME * clamped;
      } else if (p1) {
        if (part1FadeRafRef.current) {
          cancelAnimationFrame(part1FadeRafRef.current);
          part1FadeRafRef.current = 0;
        }
        p1.volume = computePart1TargetVolume(p1, clamped, physicsRef.current.progress);
      }
    },
    [soundEnabled]
  );

  // Check whether the permanent 24/7 Google Apps Script Drive bridge is configured on the server
  useEffect(() => {
    let active = true;
    void fetchDriveBridgeStatus().then((status) => {
      if (active) setDriveBridgeConfigured(status.configured);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep React state synced with the in-memory/tab Google Drive access token
  useEffect(() => {
    setDriveConnected(isGoogleDriveConnected());
    return subscribeGoogleDriveConnection((connected) => {
      setDriveConnected(connected);
      if (!connected) {
        setDriveAccountEmail(null);
        setDriveFolderUrl('');
        driveFolderCacheRef.current = null;
        driveFolderPublicCheckedRef.current = null;
        driveSyncInFlightIdsRef.current.clear();
        driveSyncFailedIdsRef.current.clear();
      }
    });
  }, []);

  // Listen for Google Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      const nextUid = nextUser?.uid ?? null;
      const wasReady = authReadyRef.current;
      const prevUid = prevAuthUidRef.current;
      authReadyRef.current = true;
      prevAuthUidRef.current = nextUid;

      setUser(nextUser);
      setAuthReady(true);

      // Direct to Part 2's blessing composer whenever a user logs in during this session
      if (wasReady && !prevUid && nextUser && !physicsRef.current.reunitedTriggered) {
        setPart1AuthNote(null);
        void upsertGuestRecordRef.current(nextUser).catch(() => {});
        directToPart2MessagesRef.current({ scrollToBlessings: true });
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen to signed-in guest's own /guests/{uid} profile (requires verified email)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCurrentGuestProfile(null);
      return;
    }

    const guestPath = `guests/${user.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'guests', user.uid),
      (docSnap) => {
        if (!docSnap.exists()) {
          setCurrentGuestProfile(null);
          return;
        }
        const data = docSnap.data() as {
          uid?: string;
          name?: string;
          email?: string;
          phone?: string;
          createdAt?: { toMillis?: () => number } | null;
        };
        setCurrentGuestProfile({
          id: docSnap.id,
          uid: data.uid ?? user.uid,
          name: data.name ?? '',
          email: data.email ?? '',
          phone: data.phone,
          createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, guestPath);
        } catch (wrapped) {
          setFirestoreAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Admin-only real-time listener for all documented guests (Email, Name, Optional Phone)
  useEffect(() => {
    const isAdmin = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);
    if (!authReady || !isAdmin) {
      setGuests([]);
      return;
    }

    const guestsQuery = query(
      collection(db, 'guests'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      guestsQuery,
      (snapshot) => {
        setGuests(
          snapshot.docs.map((docSnap) => {
            const data = docSnap.data() as {
              uid?: string;
              name?: string;
              email?: string;
              phone?: string;
              createdAt?: { toMillis?: () => number } | null;
            };
            return {
              id: docSnap.id,
              uid: data.uid ?? docSnap.id,
              name: data.name ?? '',
              email: data.email ?? '',
              phone: data.phone,
              createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            };
          })
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'guests');
        } catch (wrapped) {
          setFirestoreAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Real-time Firestore listener for shared wedding blessings
  useEffect(() => {
    const path = 'blessings';
    const blessingsQuery = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(25)
    );

    const unsubscribe = onSnapshot(
      blessingsQuery,
      (snapshot) => {
        const docs: SharedBlessing[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as {
            text?: string;
            sender?: string;
            colorIndex?: number;
            heartCount?: number;
            lastHeartAt?: { toMillis?: () => number } | null;
            audioData?: unknown;
            audioDurationSec?: unknown;
            audioMimeType?: unknown;
            createdAt?: { toMillis?: () => number } | null;
          };
          const safeHeartCount =
            typeof data.heartCount === 'number' && Number.isFinite(data.heartCount)
              ? Math.max(0, Math.floor(data.heartCount))
              : 0;
          const safeAudioData = isSafeVoiceNoteDataUrl(data.audioData)
            ? data.audioData
            : undefined;
          const safeAudioDurationSec = safeAudioData
            ? sanitizeVoiceDurationSec(data.audioDurationSec)
            : undefined;
          const safeAudioMimeType =
            safeAudioData && isSafeVoiceMimeType(data.audioMimeType)
              ? data.audioMimeType
              : undefined;
          return {
            id: docSnap.id,
            text: data.text ?? '',
            sender: data.sender,
            colorIndex:
              typeof data.colorIndex === 'number'
                ? data.colorIndex % BLESSING_COLOR_COUNT
                : 0,
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            heartCount: safeHeartCount,
            lastHeartAtMs: data.lastHeartAt?.toMillis ? data.lastHeartAt.toMillis() : 0,
            audioData: safeAudioData,
            audioDurationSec: safeAudioDurationSec,
            audioMimeType: safeAudioMimeType,
          };
        });

        setSharedWishes(docs);
        setBlessingsLoaded(true);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          setFirestoreAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => unsubscribe();
  }, []);

  // Real-time Firestore listener for admin-managed shared photo album link
  useEffect(() => {
    const path = 'settings/photoWall';
    const settingsRef = doc(db, 'settings', 'photoWall');
    const unsubscribe = onSnapshot(
      settingsRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          setSharedAlbumUrl('');
          return;
        }
        const data = docSnap.data() as { albumUrl?: unknown };
        const candidate = typeof data.albumUrl === 'string' ? data.albumUrl.trim() : '';
        if (
          candidate.length >= PHOTO_WALL_MIN_URL_LENGTH &&
          candidate.length <= PHOTO_WALL_MAX_URL_LENGTH &&
          PHOTO_WALL_URL_PATTERN.test(candidate)
        ) {
          setSharedAlbumUrl(candidate);
        } else {
          setSharedAlbumUrl('');
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          console.error('Could not load shared photo album link:', wrapped);
        }
      }
    );

    return () => unsubscribe();
  }, []);

  // Real-time public Firestore listener for Reception Photo Wall gallery (zero PII, paginated)
  useEffect(() => {
    const path = 'photos';
    const photosQuery = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(photoLimit + 1)
    );

    const unsubscribe = onSnapshot(
      photosQuery,
      (snapshot) => {
        const docs = snapshot.docs;
        setHasMorePhotos(docs.length > photoLimit);
        const mapped: ReceptionPhotoItem[] = docs
          .slice(0, photoLimit)
          .map((docSnap) => {
            const data = docSnap.data() as {
              imageData?: unknown;
              caption?: unknown;
              uploaderName?: unknown;
              authorId?: unknown;
              heartCount?: unknown;
              deleteRequestedAt?: { toMillis?: () => number } | null;
              deleteRequestedBy?: unknown;
              deleteRequestReason?: unknown;
              driveFileId?: unknown;
              driveViewUrl?: unknown;
              aiMoment?: unknown;
              aiTitle?: unknown;
              aiMood?: unknown;
              aiDescription?: unknown;
              mediaType?: unknown;
              videoDurationSec?: unknown;
              videoMimeType?: unknown;
              createdAt?: { toMillis?: () => number } | null;
            };
            const rawImage = typeof data.imageData === 'string' ? data.imageData : '';
            const safeHearts =
              typeof data.heartCount === 'number' && Number.isFinite(data.heartCount)
                ? Math.max(0, Math.floor(data.heartCount))
                : 0;
            const rawAiMoment =
              typeof data.aiMoment === 'string' &&
              /^(couple|ceremony|family|celebration|details|candid)$/.test(data.aiMoment)
                ? (data.aiMoment as ReceptionPhotoItem['aiMoment'])
                : undefined;
            const rawAiTitle =
              typeof data.aiTitle === 'string' && data.aiTitle.trim()
                ? data.aiTitle.trim().slice(0, RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH)
                : undefined;
            const rawAiMood =
              typeof data.aiMood === 'string' && data.aiMood.trim()
                ? data.aiMood.trim().slice(0, RECEPTION_PHOTO_AI_MOOD_MAX_LENGTH)
                : undefined;
            const rawAiDescription =
              typeof data.aiDescription === 'string' && data.aiDescription.trim()
                ? data.aiDescription.trim().slice(0, RECEPTION_PHOTO_AI_DESC_MAX_LENGTH)
                : undefined;
            const rawMediaType =
              typeof data.mediaType === 'string' && RECEPTION_MEDIA_TYPE_PATTERN.test(data.mediaType)
                ? (data.mediaType as 'image' | 'video')
                : undefined;
            const rawVideoDurationSec =
              typeof data.videoDurationSec === 'number' &&
              Number.isInteger(data.videoDurationSec) &&
              data.videoDurationSec >= 0 &&
              data.videoDurationSec <= RECEPTION_VIDEO_MAX_DURATION_SEC
                ? data.videoDurationSec
                : undefined;
            const rawVideoMimeType =
              typeof data.videoMimeType === 'string' &&
              RECEPTION_VIDEO_MIME_PATTERN.test(data.videoMimeType)
                ? data.videoMimeType
                : undefined;
            return {
              id: docSnap.id,
              imageData: rawImage,
              caption: typeof data.caption === 'string' ? data.caption : '',
              uploaderName:
                typeof data.uploaderName === 'string' ? data.uploaderName : 'Guest',
              authorId: typeof data.authorId === 'string' ? data.authorId : '',
              heartCount: safeHearts,
              createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : 0,
              deleteRequestedAtMs: data.deleteRequestedAt?.toMillis
                ? data.deleteRequestedAt.toMillis()
                : undefined,
              deleteRequestedBy:
                typeof data.deleteRequestedBy === 'string'
                  ? data.deleteRequestedBy
                  : undefined,
              deleteRequestReason:
                typeof data.deleteRequestReason === 'string'
                  ? data.deleteRequestReason
                  : undefined,
              driveFileId: isSafeDriveFileId(data.driveFileId)
                ? data.driveFileId
                : undefined,
              driveViewUrl: isSafeDriveViewUrl(data.driveViewUrl)
                ? data.driveViewUrl
                : undefined,
              aiMoment: rawAiMoment,
              aiTitle: rawAiTitle,
              aiMood: rawAiMood,
              aiDescription: rawAiDescription,
              mediaType: rawMediaType,
              videoDurationSec: rawVideoDurationSec,
              videoMimeType: rawVideoMimeType,
            };
          })
          .filter((item) => isSafeStoredPhotoData(item.imageData));

        setPhotos(mapped);
        setPhotosLoaded(true);
      },
      (error) => {
        setPhotosLoaded(true);
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          console.error('Could not load reception photos:', wrapped);
        }
      }
    );

    return () => unsubscribe();
  }, [photoLimit]);

  const getStableNumericId = useCallback((docId: string): number => {
    const existing = docNumericIdMapRef.current.get(docId);
    if (existing !== undefined) return existing;
    const next = ++blessingIdRef.current;
    docNumericIdMapRef.current.set(docId, next);
    return next;
  }, []);

  const showAnnouncementSlotForLanterns = showLanternsStage;

  useEffect(() => {
    revealControlsTemporarily();
    return clearControlsHideTimer;
  }, [showAnnouncementSlot, revealControlsTemporarily, clearControlsHideTimer]);

  // Sync Firestore wishes & live heart shimmer reactions into floating lanterns once reunited
  useEffect(() => {
    if (!showAnnouncementSlotForLanterns) {
      reunionHydratedRef.current = false;
      return;
    }

    const activeWishMap = new Map(sharedWishes.map((w) => [w.id, w]));

    if (!reunionHydratedRef.current) {
      reunionHydratedRef.current = true;
      lastReactionMapRef.current.clear();
      sharedWishes.forEach((w) => {
        seenDocIdsRef.current.add(w.id);
        lastReactionMapRef.current.set(w.id, {
          heartCount: w.heartCount ?? 0,
          lastHeartAtMs: w.lastHeartAtMs ?? 0,
        });
      });
      const initialWishes = sharedWishes.slice(0, MAX_FLOATING_LANTERNS);

      setFloatingBlessings(
        initialWishes.map((w, idx) => ({
          id: getStableNumericId(w.id),
          docId: w.id,
          pulseKey: 1,
          text: w.text,
          sender: w.sender,
          colorIndex: w.colorIndex,
          heartCount: w.heartCount ?? 0,
          lastHeartAtMs: w.lastHeartAtMs ?? 0,
          audioData: w.audioData,
          audioDurationSec: w.audioDurationSec,
          audioMimeType: w.audioMimeType,
          enterDelayMs: idx * 120,
        }))
      );
      return;
    }

    // Reconcile additions, deletions & cross-screen heart reactions in real time
    const newlyArrived = sharedWishes.filter((w) => !seenDocIdsRef.current.has(w.id));
    if (newlyArrived.length > 0) {
      newlyArrived.forEach((w) => {
        seenDocIdsRef.current.add(w.id);
        lastReactionMapRef.current.set(w.id, {
          heartCount: w.heartCount ?? 0,
          lastHeartAtMs: w.lastHeartAtMs ?? 0,
        });
      });
      const nowMs = Date.now();
      if (nowMs - lastBlessingChimeAtRef.current > 700) {
        lastBlessingChimeAtRef.current = nowMs;
        playBlessingChime(soundEnabledRef.current);
      }
    }

    const pulsedDocIds = new Set<string>();
    for (const w of sharedWishes) {
      const nextCount = w.heartCount ?? 0;
      const nextHeartAt = w.lastHeartAtMs ?? 0;
      const prevMeta = lastReactionMapRef.current.get(w.id);
      if (
        prevMeta &&
        (nextCount > prevMeta.heartCount || nextHeartAt > prevMeta.lastHeartAtMs)
      ) {
        pulsedDocIds.add(w.id);
      }
      lastReactionMapRef.current.set(w.id, {
        heartCount: nextCount,
        lastHeartAtMs: nextHeartAt,
      });
    }

    if (pulsedDocIds.size > 0) {
      const nowMs = Date.now();
      if (nowMs - lastReactionChimeAtRef.current > 450) {
        lastReactionChimeAtRef.current = nowMs;
        playRomanticSparkChime(soundEnabledRef.current, Math.floor(Math.random() * 5));
      }
    }

    const activeNumericIds = new Set(
      sharedWishes.map((w) => docNumericIdMapRef.current.get(w.id)).filter((n): n is number => n !== undefined)
    );

    setFloatingBlessings((prev) => {
      // Drop lanterns whose Firestore document was deleted
      let next = prev.filter((b) => activeNumericIds.has(b.id));

      // Sync text/color/heartCount and trigger shimmer pulse on heart reactions
      next = next.map((b) => {
        const match = activeWishMap.get(b.docId);
        if (!match) return b;
        const nextCount = match.heartCount ?? 0;
        const nextHeartAt = match.lastHeartAtMs ?? 0;
        const shouldPulse = pulsedDocIds.has(match.id);
        return {
          ...b,
          text: match.text,
          sender: match.sender,
          colorIndex: match.colorIndex,
          heartCount: nextCount,
          lastHeartAtMs: nextHeartAt,
          audioData: match.audioData,
          audioDurationSec: match.audioDurationSec,
          audioMimeType: match.audioMimeType,
          pulseKey: shouldPulse ? b.pulseKey + 1 : b.pulseKey,
        };
      });

      // Append brand-new wishes arriving live
      for (const w of newlyArrived) {
        const numId = getStableNumericId(w.id);
        if (!next.some((b) => b.id === numId)) {
          next = [
            ...next,
            {
              id: numId,
              docId: w.id,
              pulseKey: 1,
              text: w.text,
              sender: w.sender,
              colorIndex: w.colorIndex,
              heartCount: w.heartCount ?? 0,
              lastHeartAtMs: w.lastHeartAtMs ?? 0,
              audioData: w.audioData,
              audioDurationSec: w.audioDurationSec,
              audioMimeType: w.audioMimeType,
              enterDelayMs: 0,
            },
          ];
        }
      }

      // If somehow fewer than cap & deletions left room, backfill from top wishes
      if (next.length === 0 && activeWishMap.size > 0) {
        return sharedWishes.slice(0, MAX_FLOATING_LANTERNS).map((w, idx) => ({
          id: getStableNumericId(w.id),
          docId: w.id,
          pulseKey: 1,
          text: w.text,
          sender: w.sender,
          colorIndex: w.colorIndex,
          heartCount: w.heartCount ?? 0,
          lastHeartAtMs: w.lastHeartAtMs ?? 0,
          audioData: w.audioData,
          audioDurationSec: w.audioDurationSec,
          audioMimeType: w.audioMimeType,
          enterDelayMs: idx * 90,
        }));
      }

      return next.slice(-MAX_FLOATING_LANTERNS);
    });
  }, [sharedWishes, showAnnouncementSlotForLanterns, getStableNumericId]);

  const upsertGuestRecord = useCallback(
    async (
      signedInUser: User,
      nameInput?: string,
      phoneInput?: string,
      explicitPhoneUpdate = false
    ) => {
      const email = (signedInUser.email ?? '').trim().slice(0, GUEST_MAX_EMAIL_LENGTH);
      if (!email || !signedInUser.emailVerified) return;

      const guestPath = `guests/${signedInUser.uid}`;
      const guestRef = doc(db, 'guests', signedInUser.uid);

      let existingData: { name?: string; phone?: string } | null = null;
      try {
        const snap = await getDoc(guestRef);
        if (snap.exists()) {
          existingData = snap.data() as { name?: string; phone?: string };
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, guestPath);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }

      const fallbackName = (
        signedInUser.displayName?.trim() ||
        email.split('@')[0] ||
        'Guest'
      ).slice(0, GUEST_MAX_NAME_LENGTH);
      const resolvedName = (
        nameInput?.trim() ||
        existingData?.name ||
        fallbackName
      ).slice(0, GUEST_MAX_NAME_LENGTH);

      const trimmedPhone = (phoneInput ?? '').trim().slice(0, GUEST_MAX_PHONE_LENGTH);
      const validPhone =
        trimmedPhone && GUEST_PHONE_PATTERN.test(trimmedPhone) ? trimmedPhone : '';

      if (!existingData) {
        const createPayload: Record<string, unknown> = {
          uid: signedInUser.uid,
          name: resolvedName,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (validPhone) {
          createPayload.phone = validPhone;
        }

        try {
          await setDoc(guestRef, createPayload);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.CREATE, guestPath);
          } catch (wrapped) {
            const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
            setFirestoreAsyncError(errObj);
            throw errObj;
          }
        }
        return;
      }

      const updatePayload: Record<string, unknown> = {
        name: resolvedName,
        updatedAt: serverTimestamp(),
      };
      if (explicitPhoneUpdate) {
        if (validPhone) {
          updatePayload.phone = validPhone;
        } else if (existingData.phone) {
          updatePayload.phone = deleteField();
        }
      }

      try {
        await updateDoc(guestRef, updatePayload);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, guestPath);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }
    },
    []
  );

  // Clear per-user liked-blessing cache when signed-in account changes
  useEffect(() => {
    checkedLikeDocIdsRef.current.clear();
    setLikedBlessingIds(new Set());
  }, [user?.uid]);

  const handleCheckBlessingLiked = useCallback(async (blessingDocId: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || !blessingDocId) return;
    if (checkedLikeDocIdsRef.current.has(blessingDocId)) return;
    checkedLikeDocIdsRef.current.add(blessingDocId);
    try {
      const likeSnap = await getDoc(
        doc(db, 'blessings', blessingDocId, 'likes', currentUser.uid)
      );
      if (likeSnap.exists()) {
        setLikedBlessingIds((prev) => {
          if (prev.has(blessingDocId)) return prev;
          const next = new Set(prev);
          next.add(blessingDocId);
          return next;
        });
      }
    } catch {
      checkedLikeDocIdsRef.current.delete(blessingDocId);
    }
  }, []);

  const handleSendWish = useCallback(
    async (
      text: string,
      sender: string,
      phone?: string,
      voiceNote?: VoiceNoteDraft | null
    ): Promise<SentBlessingReceipt | void> => {
      const cleanSender = sender.trim().slice(0, BLESSING_MAX_SENDER_LENGTH);
      if (!cleanSender) {
        const missingSenderErr = new Error('Please enter your name before sending a blessing.') as Error & {
          code?: string;
        };
        missingSenderErr.code = 'auth/missing-sender';
        throw missingSenderErr;
      }

      let currentUser = auth.currentUser;
      if (!currentUser) {
        try {
          currentUser = await signInWithGoogle();
        } catch (err) {
          const code = (err as { code?: string })?.code ?? '';
          if (
            !isEmbeddedIframe() &&
            isMobileDevice() &&
            !isInAppBrowser() &&
            (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
          ) {
            try {
              window.sessionStorage.setItem('wedding_auth_redirect_pending', '1');
              window.sessionStorage.setItem(
                'wedding_draft_wish_v1',
                JSON.stringify({ sender: cleanSender, phone: phone ?? '', text })
              );
            } catch {
              // Ignore storage quota/privacy errors
            }
            await signInWithGoogleRedirect();
          }
          throw err;
        }
      }

      if (!currentUser.emailVerified) {
        const unverifiedErr = new Error('Verified email required.') as Error & { code?: string };
        unverifiedErr.code = 'auth/email-unverified';
        throw unverifiedErr;
      }

      const cleanText = text.trim().slice(0, BLESSING_MAX_TEXT_LENGTH);
      if (!cleanText) return;

      await upsertGuestRecord(currentUser, cleanSender, phone, true);

      const colorIndex = Math.floor(Math.random() * BLESSING_COLOR_COUNT);
      const payload: Record<string, unknown> = {
        text: cleanText,
        sender: cleanSender,
        colorIndex,
        heartCount: 0,
        authorId: currentUser.uid,
        createdAt: serverTimestamp(),
      };
      if (
        voiceNote &&
        isSafeVoiceNoteDataUrl(voiceNote.audioData) &&
        isSafeVoiceMimeType(voiceNote.audioMimeType)
      ) {
        const safeDuration = sanitizeVoiceDurationSec(voiceNote.audioDurationSec) ?? 1;
        payload.audioData = voiceNote.audioData;
        payload.audioDurationSec = safeDuration;
        payload.audioMimeType = voiceNote.audioMimeType;
      }

      try {
        const docRef = await addDoc(collection(db, 'blessings'), payload);
        const nowMs = Date.now();
        lastBlessingChimeAtRef.current = nowMs;
        playBlessingChime(soundEnabledRef.current);
        setBlessingSentPopup({ key: nowMs, text: 'Blessing sent!' });
        if (blessingSentTimerRef.current !== null) {
          window.clearTimeout(blessingSentTimerRef.current);
        }
        blessingSentTimerRef.current = window.setTimeout(() => {
          setBlessingSentPopup(null);
          blessingSentTimerRef.current = null;
        }, 2000);
        return {
          id: docRef.id,
          text: cleanText,
          sender: cleanSender,
          colorIndex,
          createdAtMs: nowMs,
        };
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, 'blessings');
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }
    },
    [upsertGuestRecord]
  );

  const handleReactToBlessing = useCallback(async (blessingDocId: string) => {
    let currentUser = auth.currentUser;
    if (!currentUser) {
      if (isInAppBrowser()) {
        const inAppErr = new Error('In-app browser blocks sign-in.') as Error & { code?: string };
        inAppErr.code = 'auth/in-app-browser';
        throw inAppErr;
      }
      currentUser = await signInWithGoogle();
    }

    if (!currentUser.emailVerified) {
      const unverifiedErr = new Error('Verified email required.') as Error & { code?: string };
      unverifiedErr.code = 'auth/email-unverified';
      throw unverifiedErr;
    }

    const path = `blessings/${blessingDocId}`;
    const blessingRef = doc(db, 'blessings', blessingDocId);
    const likeRef = doc(db, 'blessings', blessingDocId, 'likes', currentUser.uid);

    try {
      await runTransaction(db, async (transaction) => {
        const [snap, likeSnap] = await Promise.all([
          transaction.get(blessingRef),
          transaction.get(likeRef),
        ]);
        if (!snap.exists()) {
          throw new Error('Blessing lantern is no longer available.');
        }
        if (likeSnap.exists()) {
          const alreadyErr = new Error(
            'You already sent a heart shimmer to this blessing.'
          ) as Error & { code?: string };
          alreadyErr.code = 'blessing/already-liked';
          throw alreadyErr;
        }
        const data = snap.data() as { heartCount?: unknown };
        const currentCount =
          typeof data.heartCount === 'number' &&
          Number.isInteger(data.heartCount) &&
          data.heartCount >= 0
            ? data.heartCount
            : 0;
        transaction.set(likeRef, {
          userId: currentUser.uid,
          createdAt: serverTimestamp(),
        });
        transaction.update(blessingRef, {
          heartCount: currentCount + 1,
          lastHeartAt: serverTimestamp(),
        });
      });

      checkedLikeDocIdsRef.current.add(blessingDocId);
      setLikedBlessingIds((prev) => {
        const next = new Set(prev);
        next.add(blessingDocId);
        return next;
      });
      primeWebAudio();
      playRomanticSparkChime(soundEnabledRef.current, Math.floor(Math.random() * 5));
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'blessing/already-liked') {
        checkedLikeDocIdsRef.current.add(blessingDocId);
        setLikedBlessingIds((prev) => {
          const next = new Set(prev);
          next.add(blessingDocId);
          return next;
        });
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const handleLaunchSkyLantern = useCallback((blessing: SentBlessingReceipt) => {
    primeWebAudio();
    playBlessingChime(soundEnabledRef.current);
    const launchId = ++skyLaunchCounterRef.current;
    setSkyLaunchRequest({ launchId, blessing });
  }, []);

  const handleCompleteSkyLantern = useCallback(() => {
    setSkyLaunchRequest(null);
  }, []);

  const handlePreviewKeepsake = useCallback((blessing: SentBlessingReceipt) => {
    setActiveKeepsake(blessing);
  }, []);

  const handleCloseKeepsake = useCallback(() => {
    setActiveKeepsake(null);
  }, []);

  const handleDeleteWish = useCallback(async (blessingId: string) => {
    const path = `blessings/${blessingId}`;
    try {
      await deleteDoc(doc(db, 'blessings', blessingId));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleDeleteGuest = useCallback(async (guestId: string) => {
    const path = `guests/${guestId}`;
    try {
      await deleteDoc(doc(db, 'guests', guestId));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleSaveSharedAlbumUrl = useCallback(
    async (rawUrl: string) => {
      if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
        throw new Error('Only the host admin can update the shared album link.');
      }
      const trimmed = rawUrl.trim();
      if (
        trimmed.length < PHOTO_WALL_MIN_URL_LENGTH ||
        trimmed.length > PHOTO_WALL_MAX_URL_LENGTH ||
        !PHOTO_WALL_URL_PATTERN.test(trimmed)
      ) {
        throw new Error('Please enter a valid https:// album URL.');
      }
      const path = 'settings/photoWall';
      try {
        await setDoc(doc(db, 'settings', 'photoWall'), {
          albumUrl: trimmed,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, path);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }
    },
    [user]
  );

  const handleClearSharedAlbumUrl = useCallback(async () => {
    if (!user || !user.emailVerified || user.email === null || user.email !== ADMIN_EMAIL) {
      throw new Error('Only the host admin can remove the shared album link.');
    }
    const path = 'settings/photoWall';
    try {
      await deleteDoc(doc(db, 'settings', 'photoWall'));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, [user]);

  const handleFireworkSound = useCallback((pitchOffset: number, intensity = 1) => {
    playFireworkBurstSound(soundEnabledRef.current, pitchOffset, intensity);
  }, []);

  const handleFireworkLaunchSound = useCallback(() => {
    playFireworkLaunchSound(soundEnabledRef.current);
  }, []);

  const handleConnectGoogleDrive = useCallback(async () => {
    const { accessToken } = await connectGoogleDrive();
    driveFolderCacheRef.current = null;
    driveFolderPublicCheckedRef.current = null;
    driveSyncInFlightIdsRef.current.clear();
    driveSyncFailedIdsRef.current.clear();
    setDriveBackupStatus('Preparing Google Drive folder...');

    try {
      const [folder, email] = await Promise.all([
        ensureReceptionDriveFolder(accessToken),
        fetchGoogleDriveAccountEmail(accessToken),
      ]);
      const isPublic = await makeDriveItemPublicReadable(accessToken, folder.folderId);
      driveFolderCacheRef.current = folder;
      if (isPublic) {
        driveFolderPublicCheckedRef.current = folder.folderId;
      }
      setDriveAccountEmail(email);
      setDriveFolderUrl(folder.folderUrl);
      setDriveAutoSync(true);
      setGoogleDriveSessionMetadata({
        email,
        folderId: folder.folderId,
        folderUrl: folder.folderUrl,
      });

      const currentUser = auth.currentUser;
      let savedAlbumLink = false;
      if (
        currentUser?.emailVerified &&
        currentUser.email === ADMIN_EMAIL &&
        isSafeDriveViewUrl(folder.folderUrl) &&
        sharedAlbumUrl.trim() !== folder.folderUrl.trim()
      ) {
        try {
          await setDoc(doc(db, 'settings', 'photoWall'), {
            albumUrl: folder.folderUrl.trim(),
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
          savedAlbumLink = true;
        } catch {
          // Leave existing shared album link untouched if Firestore write fails
        }
      }

      const mismatchNote =
        email && email.toLowerCase() !== PREFERRED_DRIVE_EMAIL.toLowerCase()
          ? ` Note: connected as ${email} instead of ${PREFERRED_DRIVE_EMAIL}.`
          : '';
      const publicNote = isPublic
        ? 'Public link sharing enabled.'
        : 'Folder ready (make sure link sharing is set to "Anyone with the link" in Drive).';
      const albumNote = savedAlbumLink ? ' Photo Wall now directs logged-in users here.' : '';
      setDriveBackupStatus(`${publicNote}${albumNote}${mismatchNote}`);
    } catch (err) {
      setDriveBackupStatus(
        err instanceof Error && err.message ? err.message : 'Could not prepare Google Drive folder.'
      );
      throw err;
    }
  }, [sharedAlbumUrl]);

  const handleDisconnectGoogleDrive = useCallback(() => {
    disconnectGoogleDrive();
    setDriveAccountEmail(null);
    setDriveFolderUrl('');
    setDriveBackupStatus(null);
    driveFolderCacheRef.current = null;
    driveFolderPublicCheckedRef.current = null;
    driveSyncInFlightIdsRef.current.clear();
    driveSyncFailedIdsRef.current.clear();
  }, []);

  const handleBackupPhotosToDrive = useCallback(async (): Promise<string> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || currentUser.email !== ADMIN_EMAIL) {
      throw new Error('Only the host admin can save photos to Google Drive.');
    }

    if (driveBridgeConfigured) {
      setDriveBackupStatus('Checking Google Drive folder for existing links...');
      try {
        const snapshot = await getDocs(
          query(collection(db, 'photos'), orderBy('createdAt', 'desc'), limit(100))
        );
        const unlinkedDocs = snapshot.docs.filter((docSnap) => {
          const data = docSnap.data() as {
            driveFileId?: unknown;
            imageData?: unknown;
            mediaType?: unknown;
          };
          return (
            data.mediaType !== 'video' &&
            !isSafeDriveFileId(data.driveFileId) &&
            typeof data.imageData === 'string' &&
            isSafeStoredPhotoData(data.imageData)
          );
        });

        if (unlinkedDocs.length === 0) {
          const doneMsg = 'All gallery photos are already uploaded in Google Drive.';
          setDriveBackupStatus(doneMsg);
          return doneMsg;
        }

        const unlinkedIds = unlinkedDocs.map((d) => d.id);
        const linkedMap = new Map<string, { fileId: string; webViewLink: string }>();
        try {
          const listed = await listDriveBridgeLinks(currentUser, unlinkedIds);
          if (listed.folderUrl) {
            setDriveFolderUrl(listed.folderUrl);
            if (sharedAlbumUrl.trim() !== listed.folderUrl.trim()) {
              try {
                await setDoc(doc(db, 'settings', 'photoWall'), {
                  albumUrl: listed.folderUrl.trim(),
                  updatedBy: currentUser.uid,
                  updatedAt: serverTimestamp(),
                });
              } catch {
                // Non-fatal
              }
            }
          }
          for (const item of listed.items) {
            linkedMap.set(item.photoId, {
              fileId: item.fileId,
              webViewLink: item.webViewLink,
            });
          }
        } catch (listErr) {
          const msg =
            listErr instanceof Error && listErr.message
              ? listErr.message
              : 'Could not reach Google Drive bridge.';
          setDriveBackupStatus(`Drive check failed: ${msg}`);
          throw new Error(msg);
        }

        let linkedCount = 0;
        let uploadedCount = 0;
        let failedCount = 0;
        let lastErrorMsg = '';

        for (let i = 0; i < unlinkedDocs.length; i++) {
          const docSnap = unlinkedDocs[i];
          const existing = linkedMap.get(docSnap.id);
          if (existing) {
            try {
              await updateDoc(doc(db, 'photos', docSnap.id), {
                driveFileId: existing.fileId,
                driveViewUrl: existing.webViewLink,
              });
              linkedCount++;
            } catch {
              failedCount++;
            }
            continue;
          }

          if (driveSyncInFlightIdsRef.current.has(docSnap.id)) continue;
          driveSyncInFlightIdsRef.current.add(docSnap.id);
          try {
            const data = docSnap.data() as {
              imageData: string;
              caption?: string;
              uploaderName?: string;
            };
            setDriveBackupStatus(
              `Uploading photo ${i + 1} of ${unlinkedDocs.length} to Google Drive...`
            );
            const blob = dataUrlToBlob(data.imageData);
            const uploaded = await uploadPhotoViaDriveBridge(currentUser, blob, {
              photoId: docSnap.id,
              uploaderName: typeof data.uploaderName === 'string' ? data.uploaderName : 'Guest',
              caption: typeof data.caption === 'string' ? data.caption : '',
              quality: 'preview',
            });
            if (uploaded.folderUrl) {
              setDriveFolderUrl(uploaded.folderUrl);
            }
            await updateDoc(doc(db, 'photos', docSnap.id), {
              driveFileId: uploaded.fileId,
              driveViewUrl: uploaded.webViewLink,
            });
            uploadedCount++;
          } catch (itemErr) {
            failedCount++;
            lastErrorMsg =
              itemErr instanceof Error && itemErr.message
                ? itemErr.message
                : 'Upload failed.';
          } finally {
            driveSyncInFlightIdsRef.current.delete(docSnap.id);
          }
        }

        const parts: string[] = [];
        if (uploadedCount > 0) {
          parts.push(`Uploaded ${uploadedCount} photo${uploadedCount === 1 ? '' : 's'} to Google Drive`);
        }
        if (linkedCount > 0) {
          parts.push(`linked ${linkedCount} existing`);
        }
        if (failedCount > 0) {
          parts.push(`${failedCount} failed: ${lastErrorMsg}`);
        }
        const summary =
          parts.length > 0
            ? `${parts.join(' · ')}.`
            : 'All gallery photos are already synced with Google Drive.';
        setDriveBackupStatus(summary);
        return summary;
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Could not upload photos to Google Drive.';
        setDriveBackupStatus(msg);
        throw new Error(msg);
      }
    }

    let token = getGoogleDriveAccessToken();
    if (!token) {
      const connected = await connectGoogleDrive();
      token = connected.accessToken;
      const email = await fetchGoogleDriveAccountEmail(token);
      setDriveAccountEmail(email);
      setGoogleDriveSessionMetadata({ email });
    }

    driveSyncFailedIdsRef.current.clear();
    setDriveBackupStatus('Preparing public Google Drive folder...');
    try {
      const folder = await ensureReceptionDriveFolder(token);
      const isPublic = await makeDriveItemPublicReadable(token, folder.folderId);
      driveFolderCacheRef.current = folder;
      if (isPublic) {
        driveFolderPublicCheckedRef.current = folder.folderId;
      }
      setDriveFolderUrl(folder.folderUrl);
      setGoogleDriveSessionMetadata({
        folderId: folder.folderId,
        folderUrl: folder.folderUrl,
      });

      if (
        isSafeDriveViewUrl(folder.folderUrl) &&
        sharedAlbumUrl.trim() !== folder.folderUrl.trim()
      ) {
        try {
          await setDoc(doc(db, 'settings', 'photoWall'), {
            albumUrl: folder.folderUrl.trim(),
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore non-fatal album URL sync error here
        }
      }

      const snapshot = await getDocs(
        query(collection(db, 'photos'), orderBy('createdAt', 'desc'), limit(100))
      );
      const pending = snapshot.docs.filter((docSnap) => {
        const data = docSnap.data() as {
          driveFileId?: unknown;
          imageData?: unknown;
          mediaType?: unknown;
        };
        return (
          data.mediaType !== 'video' &&
          !isSafeDriveFileId(data.driveFileId) &&
          typeof data.imageData === 'string' &&
          isSafeStoredPhotoData(data.imageData)
        );
      });

      if (pending.length === 0) {
        const doneMsg = isPublic
          ? 'All gallery photos are already uploaded in the public Google Drive folder.'
          : 'All gallery photos are already uploaded in the Google Drive folder.';
        setDriveBackupStatus(doneMsg);
        return doneMsg;
      }

      let savedCount = 0;
      let failedCount = 0;
      let lastErrorMsg = '';
      for (let i = 0; i < pending.length; i++) {
        const docSnap = pending[i];
        if (driveSyncInFlightIdsRef.current.has(docSnap.id)) continue;
        driveSyncInFlightIdsRef.current.add(docSnap.id);
        try {
          const data = docSnap.data() as {
            imageData: string;
            caption?: string;
            uploaderName?: string;
          };
          setDriveBackupStatus(`Uploading photo ${i + 1} of ${pending.length} to Drive...`);
          const blob = dataUrlToBlob(data.imageData);
          const uploaded = await uploadPhotoToGoogleDrive(token, blob, {
            uploaderName: typeof data.uploaderName === 'string' ? data.uploaderName : 'Guest',
            caption: typeof data.caption === 'string' ? data.caption : '',
            folderId: folder.folderId,
            folderUrl: folder.folderUrl,
            makePublic: true,
            photoId: docSnap.id,
            quality: 'preview',
          });
          await updateDoc(doc(db, 'photos', docSnap.id), {
            driveFileId: uploaded.fileId,
            driveViewUrl: uploaded.webViewLink,
          });
          savedCount++;
        } catch (itemErr) {
          if (itemErr instanceof GoogleDriveAuthError) {
            throw itemErr;
          }
          failedCount++;
          driveSyncFailedIdsRef.current.add(docSnap.id);
          lastErrorMsg =
            itemErr instanceof Error && itemErr.message
              ? itemErr.message
              : 'Upload failed.';
        } finally {
          driveSyncInFlightIdsRef.current.delete(docSnap.id);
        }
      }

      const targetLabel = driveAccountEmail || PREFERRED_DRIVE_EMAIL;
      const summary =
        failedCount > 0
          ? `Uploaded ${savedCount} of ${pending.length} photo${pending.length === 1 ? '' : 's'} to ${targetLabel}. ${failedCount} failed: ${lastErrorMsg}`
          : `Uploaded ${savedCount} photo${savedCount === 1 ? '' : 's'} to ${targetLabel}${isPublic ? ' (public folder active).' : '.'}`;
      setDriveBackupStatus(summary);
      return summary;
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not save photos to Google Drive.';
      setDriveBackupStatus(msg);
      if (err instanceof GoogleDriveAuthError) {
        throw err;
      }
      throw new Error(msg);
    }
  }, [driveAccountEmail, sharedAlbumUrl, driveBridgeConfigured]);

  const handleTestDriveBridge = useCallback(async (): Promise<string> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || currentUser.email !== ADMIN_EMAIL) {
      throw new Error('Only the host admin can test the permanent Drive bridge.');
    }
    const info = await testDriveBridgeInfo(currentUser);
    if (info.accountEmail) {
      setDriveAccountEmail(info.accountEmail);
    }
    if (info.folderUrl) {
      setDriveFolderUrl(info.folderUrl);
      if (sharedAlbumUrl.trim() !== info.folderUrl.trim()) {
        try {
          await setDoc(doc(db, 'settings', 'photoWall'), {
            albumUrl: info.folderUrl.trim(),
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Leave existing link intact if Firestore write fails
        }
      }
    }
    const acct = info.accountEmail || PREFERRED_DRIVE_EMAIL;
    const msg = `Permanent 24/7 Drive bridge active (${acct}).`;
    setDriveBackupStatus(msg);
    return msg;
  }, [sharedAlbumUrl]);

  const handleSyncDriveBridgeLinks = useCallback(async (): Promise<string> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || currentUser.email !== ADMIN_EMAIL) {
      throw new Error('Only the host admin can sync Drive photo links.');
    }
    const snapshot = await getDocs(
      query(collection(db, 'photos'), orderBy('createdAt', 'desc'), limit(100))
    );
    const unlinkedIds = snapshot.docs
      .filter((docSnap) => {
        const data = docSnap.data() as { driveFileId?: unknown };
        return !isSafeDriveFileId(data.driveFileId);
      })
      .map((docSnap) => docSnap.id);

    const { items, folderUrl } = await listDriveBridgeLinks(currentUser, unlinkedIds);
    if (folderUrl) {
      setDriveFolderUrl(folderUrl);
      if (sharedAlbumUrl.trim() !== folderUrl.trim()) {
        try {
          await setDoc(doc(db, 'settings', 'photoWall'), {
            albumUrl: folderUrl.trim(),
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal
        }
      }
    }

    let linkedCount = 0;
    for (const item of items) {
      if (!unlinkedIds.includes(item.photoId)) continue;
      try {
        await updateDoc(doc(db, 'photos', item.photoId), {
          driveFileId: item.fileId,
          driveViewUrl: item.webViewLink,
        });
        linkedCount++;
      } catch {
        // Continue linking remaining items
      }
    }
    const summary =
      linkedCount > 0
        ? `Linked ${linkedCount} full-quality photo${linkedCount === 1 ? '' : 's'} from Google Drive.`
        : 'All Drive photo links are already up to date.';
    setDriveBackupStatus(summary);
    return summary;
  }, [sharedAlbumUrl]);

  // Automatically fetch the permanent Drive folder link & link any guest uploads when the admin opens the app
  useEffect(() => {
    const isAdminUser = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);
    if (!isAdminUser || !driveBridgeConfigured) return;
    if (!driveBridgeInitCheckedRef.current) {
      driveBridgeInitCheckedRef.current = true;
      void handleTestDriveBridge().catch((err) => {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Could not reach the Google Drive bridge.';
        setDriveBackupStatus(`Drive bridge issue: ${msg}`);
      });
    }
    if (!photosLoaded || driveBridgeLinkSyncInFlightRef.current) return;
    const unlinkedIds = photos
      .filter((p) => !isSafeDriveFileId(p.driveFileId))
      .map((p) => p.id);
    if (unlinkedIds.length === 0) return;

    driveBridgeLinkSyncInFlightRef.current = true;
    void listDriveBridgeLinks(user!, unlinkedIds)
      .then(async ({ items, folderUrl }) => {
        if (folderUrl) {
          setDriveFolderUrl(folderUrl);
        }
        for (const item of items) {
          try {
            await updateDoc(doc(db, 'photos', item.photoId), {
              driveFileId: item.fileId,
              driveViewUrl: item.webViewLink,
            });
          } catch {
            // Skip individual update error
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        driveBridgeLinkSyncInFlightRef.current = false;
      });
  }, [user, driveBridgeConfigured, photosLoaded, photos, handleTestDriveBridge]);

  // Automatically save any newly uploaded guest photo into the connected dedicated Drive folder
  // while the host admin keeps this tab open during the reception (fallback when permanent bridge is not set).
  useEffect(() => {
    const isAdminUser = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);
    if (driveBridgeConfigured || !isAdminUser || !driveConnected || !driveAutoSync || !photosLoaded) return;
    const token = getGoogleDriveAccessToken();
    if (!token) return;

    const unsynced = photos.filter(
      (p) =>
        p.mediaType !== 'video' &&
        !isSafeDriveFileId(p.driveFileId) &&
        isSafeStoredPhotoData(p.imageData) &&
        !driveSyncInFlightIdsRef.current.has(p.id) &&
        !driveSyncFailedIdsRef.current.has(p.id)
    );
    if (unsynced.length === 0) return;

    let cancelled = false;
    const syncIncoming = async () => {
      try {
        let folder = driveFolderCacheRef.current;
        if (!folder) {
          folder = await ensureReceptionDriveFolder(token);
          driveFolderCacheRef.current = folder;
          setGoogleDriveSessionMetadata({
            folderId: folder.folderId,
            folderUrl: folder.folderUrl,
          });
          if (!cancelled) setDriveFolderUrl(folder.folderUrl);
        }
        if (driveFolderPublicCheckedRef.current !== folder.folderId) {
          const isPublic = await makeDriveItemPublicReadable(token, folder.folderId);
          if (isPublic) {
            driveFolderPublicCheckedRef.current = folder.folderId;
          }
        }

        let uploadedCount = 0;
        let lastError = '';
        for (const item of unsynced) {
          if (cancelled || !getGoogleDriveAccessToken()) break;
          if (driveSyncInFlightIdsRef.current.has(item.id)) continue;
          driveSyncInFlightIdsRef.current.add(item.id);
          try {
            if (!cancelled) {
              setDriveBackupStatus(`Auto-uploading photo by ${item.uploaderName} to Drive...`);
            }
            const blob = dataUrlToBlob(item.imageData);
            const uploaded = await uploadPhotoToGoogleDrive(token, blob, {
              uploaderName: item.uploaderName,
              caption: item.caption,
              folderId: folder.folderId,
              folderUrl: folder.folderUrl,
              makePublic: true,
              photoId: item.id,
              quality: 'preview',
            });
            await updateDoc(doc(db, 'photos', item.id), {
              driveFileId: uploaded.fileId,
              driveViewUrl: uploaded.webViewLink,
            });
            uploadedCount++;
          } catch (itemErr) {
            if (itemErr instanceof GoogleDriveAuthError) {
              throw itemErr;
            }
            driveSyncFailedIdsRef.current.add(item.id);
            lastError =
              itemErr instanceof Error && itemErr.message
                ? itemErr.message
                : 'Auto-upload failed.';
          } finally {
            driveSyncInFlightIdsRef.current.delete(item.id);
          }
        }
        if (!cancelled) {
          if (lastError) {
            setDriveBackupStatus(`Auto-upload issue: ${lastError}`);
          } else if (uploadedCount > 0) {
            setDriveBackupStatus(
              `Synced ${uploadedCount} photo${uploadedCount === 1 ? '' : 's'} to public Google Drive folder.`
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setDriveBackupStatus(
            err instanceof Error && err.message
              ? err.message
              : 'Auto-upload paused. Reconnect Google Drive to continue.'
          );
        }
      }
    };

    void syncIncoming();
    return () => {
      cancelled = true;
    };
  }, [user, driveConnected, driveAutoSync, photosLoaded, photos]);

  const handleUploadPhoto = useCallback(
    async (payload: {
      imageData: string;
      caption: string;
      uploaderName: string;
      moment?: AlbumMomentId | null;
      originalFile?: File | null;
      mediaType?: 'image' | 'video';
      videoDurationSec?: number;
      videoMimeType?: string;
    }): Promise<{ uploadedOriginalToDrive?: boolean; driveViewUrl?: string; driveError?: string }> => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified) {
        throw new Error('Please sign in with Google to post photos or videos.');
      }
      if (!isSafeStoredPhotoData(payload.imageData)) {
        throw new Error('Invalid or oversized preview data.');
      }
      const cleanName = payload.uploaderName.trim().slice(0, RECEPTION_PHOTO_MAX_NAME_LENGTH);
      if (!cleanName) {
        throw new Error('Display name is required.');
      }
      const cleanCaption = payload.caption.trim().slice(0, RECEPTION_PHOTO_MAX_CAPTION_LENGTH);
      const isVideo = payload.mediaType === 'video';
      const safeDurationSec =
        isVideo &&
        typeof payload.videoDurationSec === 'number' &&
        Number.isFinite(payload.videoDurationSec)
          ? Math.min(
              RECEPTION_VIDEO_MAX_DURATION_SEC,
              Math.max(0, Math.round(payload.videoDurationSec))
            )
          : undefined;
      const safeVideoMime =
        isVideo &&
        typeof payload.videoMimeType === 'string' &&
        RECEPTION_VIDEO_MIME_PATTERN.test(payload.videoMimeType)
          ? payload.videoMimeType
          : undefined;

      const path = 'photos';
      const photoRef = doc(collection(db, path));
      const driveToken = getGoogleDriveAccessToken();
      const usePermanentBridge = driveBridgeConfigured;
      const canUploadOriginalViaOAuth = Boolean(
        !usePermanentBridge &&
          driveToken &&
          currentUser.email === ADMIN_EMAIL &&
          payload.originalFile &&
          payload.originalFile.size > 0
      );

      if (usePermanentBridge || canUploadOriginalViaOAuth) {
        driveSyncInFlightIdsRef.current.add(photoRef.id);
      }

      const createPayload: Record<string, unknown> = {
        imageData: payload.imageData,
        caption: cleanCaption,
        uploaderName: cleanName,
        authorId: currentUser.uid,
        heartCount: 0,
        createdAt: serverTimestamp(),
      };
      if (isVideo) {
        createPayload.mediaType = 'video';
        if (safeDurationSec !== undefined) {
          createPayload.videoDurationSec = safeDurationSec;
        }
        if (safeVideoMime) {
          createPayload.videoMimeType = safeVideoMime;
        }
      }

      try {
        await setDoc(photoRef, createPayload);
      } catch (error) {
        if (usePermanentBridge || canUploadOriginalViaOAuth) {
          driveSyncInFlightIdsRef.current.delete(photoRef.id);
        }
        try {
          handleFirestoreError(error, OperationType.CREATE, path);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }

      // Save uploader's optional manual moment tag (never auto-generated text)
      if (payload.moment && /^(couple|ceremony|family|celebration|details|candid)$/.test(payload.moment)) {
        const momentMeta = ALBUM_MOMENT_MAP[payload.moment];
        try {
          await updateDoc(photoRef, {
            aiMoment: payload.moment,
            aiTitle: (cleanCaption || momentMeta.label).slice(0, RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH),
            aiMood: 'Tagged',
            aiDescription: (cleanCaption || momentMeta.shortLabel).slice(0, RECEPTION_PHOTO_AI_DESC_MAX_LENGTH),
            aiUpdatedAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal: photo/video is already live
        }
      }

      // Priority 1: Permanent 24/7 Google Apps Script bridge (works for EVERY guest & admin, no reconnect!)
      if (usePermanentBridge) {
        try {
          setDriveBackupStatus(
            isVideo ? 'Uploading video to Google Drive...' : 'Uploading photo to Google Drive...'
          );
          const hasOriginal = Boolean(payload.originalFile && payload.originalFile.size > 0);
          const MAX_DIRECT_ORIGINAL_BYTES = isVideo ? 18 * 1024 * 1024 : 5 * 1024 * 1024;
          let uploadBlob: Blob;
          let uploadQuality: 'original' | 'preview';
          let uploadName = payload.originalFile?.name;

          if (isVideo) {
            if (!hasOriginal || !payload.originalFile) {
              throw new Error('Missing video file for Google Drive upload.');
            }
            if (payload.originalFile.size > MAX_DIRECT_ORIGINAL_BYTES) {
              throw new Error('Video exceeds the 18 MB permanent Drive upload limit.');
            }
            uploadBlob = payload.originalFile;
            uploadQuality = 'original';
          } else if (
            hasOriginal &&
            payload.originalFile &&
            payload.originalFile.size <= MAX_DIRECT_ORIGINAL_BYTES
          ) {
            uploadBlob = payload.originalFile;
            uploadQuality = 'original';
          } else if (hasOriginal && payload.originalFile) {
            try {
              uploadBlob = await compressPhotoHighQualityBlob(payload.originalFile);
              uploadName =
                (payload.originalFile.name || 'reception-photo').replace(/\.[^.]+$/, '') + '.jpg';
              uploadQuality = 'original';
            } catch {
              uploadBlob = dataUrlToBlob(payload.imageData);
              uploadQuality = 'preview';
            }
          } else {
            uploadBlob = dataUrlToBlob(payload.imageData);
            uploadQuality = 'preview';
          }

          let uploaded;
          try {
            uploaded = await uploadPhotoViaDriveBridge(currentUser, uploadBlob, {
              photoId: photoRef.id,
              uploaderName: cleanName,
              caption: cleanCaption,
              originalFileName: uploadName,
              quality: uploadQuality,
            });
          } catch (firstErr) {
            const firstMsg = firstErr instanceof Error ? firstErr.message : '';
            const isSizeIssue =
              !isVideo &&
              /413|too large|oversized|payload/i.test(firstMsg) &&
              uploadQuality === 'original';
            if (!isSizeIssue) {
              throw firstErr;
            }
            const fallbackBlob = dataUrlToBlob(payload.imageData);
            uploaded = await uploadPhotoViaDriveBridge(currentUser, fallbackBlob, {
              photoId: photoRef.id,
              uploaderName: cleanName,
              caption: cleanCaption,
              quality: 'preview',
            });
            uploadQuality = 'preview';
          }

          if (uploaded.folderUrl) {
            setDriveFolderUrl(uploaded.folderUrl);
            if (
              currentUser.email === ADMIN_EMAIL &&
              sharedAlbumUrl.trim() !== uploaded.folderUrl.trim()
            ) {
              try {
                await setDoc(doc(db, 'settings', 'photoWall'), {
                  albumUrl: uploaded.folderUrl.trim(),
                  updatedBy: currentUser.uid,
                  updatedAt: serverTimestamp(),
                });
              } catch {
                // Non-fatal
              }
            }
          }

          // Attach verified Drive link (Admin via Tier 4, Original Uploader once via Tier 4b)
          try {
            await updateDoc(photoRef, {
              driveFileId: uploaded.fileId,
              driveViewUrl: uploaded.webViewLink,
            });
          } catch {
            // Non-fatal: link can still be synced later from Drive
          }

          setDriveBackupStatus(
            isVideo
              ? 'Video uploaded to public Google Drive folder.'
              : uploadQuality === 'original'
              ? 'Full-quality photo uploaded to public Google Drive folder.'
              : 'Photo uploaded to public Google Drive folder.'
          );
          return {
            uploadedOriginalToDrive: uploadQuality === 'original',
            driveViewUrl: uploaded.webViewLink,
          };
        } catch (bridgeErr) {
          const msg =
            bridgeErr instanceof Error && bridgeErr.message
              ? bridgeErr.message
              : isVideo
              ? 'Could not upload video to Google Drive.'
              : 'Could not upload photo to Google Drive.';
          setDriveBackupStatus(`Drive upload failed: ${msg}`);
          return {
            uploadedOriginalToDrive: false,
            driveError: msg,
          };
        } finally {
          driveSyncInFlightIdsRef.current.delete(photoRef.id);
        }
      }

      // Priority 2: Admin browser OAuth fallback when permanent bridge is not yet configured
      if (!canUploadOriginalViaOAuth || !driveToken || !payload.originalFile) {
        return { uploadedOriginalToDrive: false };
      }

      try {
        setDriveBackupStatus('Uploading full-quality original photo to Google Drive...');
        let folder = driveFolderCacheRef.current;
        if (!folder) {
          folder = await ensureReceptionDriveFolder(driveToken);
          driveFolderCacheRef.current = folder;
          setDriveFolderUrl(folder.folderUrl);
        }
        if (driveFolderPublicCheckedRef.current !== folder.folderId) {
          const isPublic = await makeDriveItemPublicReadable(driveToken, folder.folderId);
          if (isPublic) {
            driveFolderPublicCheckedRef.current = folder.folderId;
          }
        }
        const uploaded = await uploadPhotoToGoogleDrive(driveToken, payload.originalFile, {
          uploaderName: cleanName,
          caption: cleanCaption,
          folderId: folder.folderId,
          folderUrl: folder.folderUrl,
          makePublic: true,
          photoId: photoRef.id,
          originalFileName: payload.originalFile.name,
          quality: 'original',
        });
        await updateDoc(photoRef, {
          driveFileId: uploaded.fileId,
          driveViewUrl: uploaded.webViewLink,
        });
        setDriveBackupStatus('Full-quality original uploaded to public Google Drive folder.');
        return {
          uploadedOriginalToDrive: true,
          driveViewUrl: uploaded.webViewLink,
        };
      } catch (driveErr) {
        const msg =
          driveErr instanceof Error && driveErr.message
            ? driveErr.message
            : 'Could not upload original file to Google Drive.';
        driveSyncFailedIdsRef.current.add(photoRef.id);
        setDriveBackupStatus(`Preview saved on wall; full-quality Drive upload failed: ${msg}`);
        return {
          uploadedOriginalToDrive: false,
          driveError: msg,
        };
      } finally {
        driveSyncInFlightIdsRef.current.delete(photoRef.id);
      }
    },
    [driveBridgeConfigured, sharedAlbumUrl]
  );

  const handleReactPhoto = useCallback(async (photoId: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      throw new Error('Please sign in with Google to heart photos.');
    }
    const path = `photos/${photoId}`;
    const photoRef = doc(db, 'photos', photoId);
    try {
      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(photoRef);
        if (!snap.exists()) {
          throw new Error('Photo is no longer available.');
        }
        const data = snap.data() as { heartCount?: unknown };
        const currentCount =
          typeof data.heartCount === 'number' &&
          Number.isInteger(data.heartCount) &&
          data.heartCount >= 0
            ? data.heartCount
            : 0;
        transaction.update(photoRef, {
          heartCount: currentCount + 1,
          lastHeartAt: serverTimestamp(),
        });
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleDeletePhoto = useCallback(
    async (
      photoId: string,
      options?: { deleteFromDrive?: boolean }
    ): Promise<string | void> => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified || currentUser.email !== ADMIN_EMAIL) {
        throw new Error('Only the host admin can delete photos.');
      }

      let driveNote: string | undefined;
      if (options?.deleteFromDrive) {
        const target = photos.find((p) => p.id === photoId);
        if (target?.driveFileId) {
          try {
            let outcome: 'deleted' | 'unavailable';
            if (driveBridgeConfigured) {
              outcome = await deleteFileViaDriveBridge(currentUser, target.driveFileId);
            } else {
              let token = getGoogleDriveAccessToken();
              if (!token) {
                const connected = await connectGoogleDrive();
                token = connected.accessToken;
              }
              outcome = await deleteGoogleDriveFile(token, target.driveFileId);
            }
            driveNote =
              outcome === 'deleted'
                ? 'Photo removed from Photo Wall & Google Drive.'
                : 'Removed from Photo Wall. (The Google Drive copy belongs to another account or was already removed.)';
          } catch {
            driveNote =
              'Removed from Photo Wall. (Could not delete the Google Drive copy right now.)';
          }
        }
      }

      const path = `photos/${photoId}`;
      try {
        await deleteDoc(doc(db, 'photos', photoId));
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.DELETE, path);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }
      return driveNote;
    },
    [photos, driveBridgeConfigured]
  );

  const handleRequestDeletePhoto = useCallback(async (photoId: string, reason: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      throw new Error('Please sign in with Google to request deletion.');
    }
    const cleanReason = reason.trim().slice(0, RECEPTION_PHOTO_MAX_REASON_LENGTH);
    const path = `photos/${photoId}`;
    try {
      await updateDoc(doc(db, 'photos', photoId), {
        deleteRequestedAt: serverTimestamp(),
        deleteRequestedBy: currentUser.uid,
        deleteRequestReason: cleanReason,
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleDismissDeleteRequest = useCallback(async (photoId: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || currentUser.email !== ADMIN_EMAIL) {
      throw new Error('Only the host admin can dismiss deletion requests.');
    }
    const path = `photos/${photoId}`;
    try {
      await updateDoc(doc(db, 'photos', photoId), {
        deleteRequestedAt: deleteField(),
        deleteRequestedBy: deleteField(),
        deleteRequestReason: deleteField(),
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleSavePhotoAiMeta = useCallback(
    async (
      photoId: string,
      meta: {
        moment: string;
        title: string;
        mood: string;
        description: string;
      }
    ) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified) return;
      const target = photos.find((p) => p.id === photoId);
      const canPersist =
        currentUser.email === ADMIN_EMAIL ||
        (target && target.authorId === currentUser.uid);
      if (!canPersist) return;

      const cleanTitle = meta.title.trim().slice(0, RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH) || 'Reception Memory';
      const cleanMood = meta.mood.trim().slice(0, RECEPTION_PHOTO_AI_MOOD_MAX_LENGTH) || 'Warm';
      const cleanDesc = meta.description.trim().slice(0, RECEPTION_PHOTO_AI_DESC_MAX_LENGTH);
      if (!cleanDesc || !/^(couple|ceremony|family|celebration|details|candid)$/.test(meta.moment)) {
        return;
      }

      const path = `photos/${photoId}`;
      try {
        await updateDoc(doc(db, 'photos', photoId), {
          aiMoment: meta.moment,
          aiTitle: cleanTitle,
          aiMood: cleanMood,
          aiDescription: cleanDesc,
          aiUpdatedAt: serverTimestamp(),
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, path);
        } catch (wrapped) {
          console.error('Could not save AI album notes:', wrapped);
        }
      }
    },
    [photos]
  );

  const handleSignInForPhoto = useCallback(async (): Promise<User | null> => {
    const signedInUser = await signInWithGoogle();
    await upsertGuestRecord(signedInUser);
    return signedInUser;
  }, [upsertGuestRecord]);

  const handleLoadMorePhotos = useCallback(() => {
    setPhotoLimit((prev) => prev + 12);
  }, []);

  upsertGuestRecordRef.current = upsertGuestRecord;

  const handleSignInWithRedirect = useCallback(async (source: 'part1' | 'part2' = 'part2') => {
    try {
      window.sessionStorage.setItem('wedding_auth_redirect_pending', source);
    } catch {
      // Ignore storage quota/privacy errors
    }
    await signInWithGoogleRedirect();
  }, []);

  const handleSignIn = useCallback(
    async (source: 'part1' | 'part2' = 'part2') => {
      try {
        const signedInUser = await signInWithGoogle();
        setPart1AuthNote(null);
        await upsertGuestRecord(signedInUser);
        if (!physicsRef.current.reunitedTriggered) {
          directToPart2MessagesRef.current({ scrollToBlessings: true });
        }
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (
          !isEmbeddedIframe() &&
          isMobileDevice() &&
          !isInAppBrowser() &&
          (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
        ) {
          await handleSignInWithRedirect(source);
          return;
        }
        throw err;
      }
    },
    [upsertGuestRecord, handleSignInWithRedirect]
  );

  const handlePart1SignInClick = useCallback(async () => {
    if (part1SigningIn) return;
    primeWebAudio();
    setPart1AuthNote(null);
    setPart1SigningIn(true);
    try {
      await handleSignIn('part1');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const msg = err instanceof Error ? err.message : '';
      const inIframe = isEmbeddedIframe();
      const isMobile = isMobileDevice();
      const inAppWebView = isInAppBrowser();

      if (
        inAppWebView &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/popup-closed-by-user' ||
          code === 'auth/cancelled-popup-request' ||
          code === 'auth/web-storage-unsupported' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/internal-error')
      ) {
        setPart1AuthNote({
          message:
            'In-app browsers block Google sign-in. Open in Safari or Chrome from the menu (••• / Share).',
        });
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setPart1AuthNote({
          message: inIframe
            ? 'Sign-in popup was closed. Try again or open the invitation in a new tab.'
            : 'Sign-in was cancelled. Tap Sign in whenever you are ready.',
          showRedirect: !inIframe && isMobile,
          showNewTab: inIframe,
        });
      } else if (code === 'auth/popup-blocked') {
        setPart1AuthNote({
          message: inIframe
            ? 'Popup blocked inside preview. Open the invitation in a new tab to sign in.'
            : 'Popup blocked by browser. Use redirect sign-in below or allow popups.',
          showRedirect: !inIframe && isMobile,
          showNewTab: inIframe,
        });
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setPart1AuthNote({
          message: `Google sign-in is not authorized on ${host}.`,
        });
      } else {
        setPart1AuthNote({
          message:
            msg && !msg.startsWith('{')
              ? `Sign-in failed: ${msg}`
              : 'Could not complete Google sign-in right now.',
          showRedirect: !inIframe && isMobile,
          showNewTab: inIframe,
        });
      }
    } finally {
      setPart1SigningIn(false);
    }
  }, [part1SigningIn, handleSignIn]);

  const handlePart1RedirectSignInClick = useCallback(async () => {
    if (part1SigningIn) return;
    setPart1AuthNote(null);
    setPart1SigningIn(true);
    try {
      await handleSignInWithRedirect('part1');
    } catch (err) {
      setPart1SigningIn(false);
      const msg = err instanceof Error ? err.message : '';
      setPart1AuthNote({
        message: msg || 'Could not start redirect sign-in on this browser.',
      });
    }
  }, [part1SigningIn, handleSignInWithRedirect]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const handleImportLegacyBlessings = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser?.emailVerified || currentUser.email !== ADMIN_EMAIL) return;
    if (legacyMigrationInFlightRef.current) return;

    legacyMigrationInFlightRef.current = true;
    try {
      for (const item of LEGACY_BLESSINGS) {
        const blessingPath = `blessings/${item.id}`;
        const blessingRef = doc(db, 'blessings', item.id);

        let alreadyExists = false;
        try {
          const snap = await getDoc(blessingRef);
          alreadyExists = snap.exists();
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.GET, blessingPath);
          } catch (wrapped) {
            const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
            setFirestoreAsyncError(errObj);
            throw errObj;
          }
        }

        if (alreadyExists) continue;

        const cleanText = item.text.trim().slice(0, BLESSING_MAX_TEXT_LENGTH);
        const cleanSender = item.sender.trim().slice(0, BLESSING_MAX_SENDER_LENGTH);
        const cleanColorIndex = Math.max(0, Math.min(BLESSING_COLOR_COUNT - 1, Math.floor(item.colorIndex)));
        if (!cleanText || !cleanSender) continue;

        try {
          await setDoc(blessingRef, {
            text: cleanText,
            sender: cleanSender,
            colorIndex: cleanColorIndex,
            authorId: currentUser.uid,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.CREATE, blessingPath);
          } catch (wrapped) {
            const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
            setFirestoreAsyncError(errObj);
            throw errObj;
          }
        }

        await new Promise((resolve) => window.setTimeout(resolve, 25));
      }

      try {
        window.localStorage.setItem('legacy_blessings_copied_v1', '1');
      } catch {
        // Ignore storage quota/privacy mode errors
      }
    } finally {
      legacyMigrationInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    const isAdmin = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);
    if (!authReady || !blessingsLoaded || !isAdmin || sharedWishes.length > 0) {
      return;
    }

    let alreadyMigrated = false;
    try {
      alreadyMigrated = window.localStorage.getItem('legacy_blessings_copied_v1') === '1';
    } catch {
      alreadyMigrated = false;
    }
    if (alreadyMigrated) return;

    void handleImportLegacyBlessings();
  }, [authReady, blessingsLoaded, user, sharedWishes.length, handleImportLegacyBlessings]);

  const beginReunion = useCallback(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) return;
    st.reunitedTriggered = true;
    st.isHolding = false;
    setIsHolding(false);
    runnerMotionRef.current = {
      ...runnerMotionRef.current,
      isDriftingBack: false,
    };
    runnerSubscribersRef.current.forEach((fn) => fn());
    setIsReuniting(true);

    // Finish fading Part 1 (already tapering from 85% distance) into silence as Moonlight Pentatonic blooms
    part1TargetActiveRef.current = false;
    fadeAudioElement(part1AudioRef.current, part1FadeRafRef, 0, 750, {
      pauseOnFinish: true,
      resetTimeOnFinish: true,
    });

    playReunionChord(soundEnabledRef.current);

    musicTargetActiveRef.current = soundEnabledRef.current;
    const p2 = reunionAudioRef.current;
    if (p2) {
      p2.loop = true;
      p2.currentTime = 0;
      p2.volume = 0;
      if (soundEnabledRef.current) {
        p2.muted = false;
        p2.play().catch(() => {});
        fadeAudioElement(p2, musicFadeRafRef, REUNION_MAX_VOLUME * masterVolumeRef.current, 2600, {
          easeIn: true,
        });
      } else {
        p2.muted = true;
      }
    }
  }, [fadeAudioElement]);

  const handleCritterChime = useCallback(() => {
    playBlessingChime(soundEnabledRef.current);
  }, []);

  const handleTouchLantern = useCallback(() => {
    playBlessingChime(soundEnabledRef.current);
  }, []);

  const handleSparkItem = useCallback((pitchOffset = 0) => {
    playRomanticSparkChime(soundEnabledRef.current, pitchOffset);
  }, []);

  const handleTapHuggingCouple = useCallback(() => {
    playRomanticSparkChime(soundEnabledRef.current, reunionNoteIdxRef.current);
    const msg = REUNION_COUPLE_NOTES[reunionNoteIdxRef.current % REUNION_COUPLE_NOTES.length];
    reunionNoteIdxRef.current += 1;
    setReunionNote(msg);
    setReunionNoteKey((k) => k + 1);
    if (reunionNoteTimerRef.current) window.clearTimeout(reunionNoteTimerRef.current);
    reunionNoteTimerRef.current = window.setTimeout(() => setReunionNote(null), 2900);
  }, []);

  // Apply continuous Part 1 -> Part 2 transition directly to GPU compositor DOM styles (0 React re-renders, 0 layout reflow)
  const applyReunionVisuals = useCallback(
    (rb: number, ab: number, prog: number) => {
      const lm = layoutMetricsRef.current;
      const coupleFadeOut = smoothstep(0.1, 0.58, rb);
      const coupleOpacity = 1 - coupleFadeOut;
      const coupleScale = lerp(1, 0.96, coupleFadeOut);

      const heartIn = smoothstep(0.0, 0.32, rb);
      const heartOut = smoothstep(0.45, 0.82, rb);
      const centerHeartOpacity = heartIn * (1 - heartOut);
      const centerHeartScale = lerp(0.75, 1.18, heartIn);

      const auraOpacity = clamp01(Math.max(0.2, prog * 0.65) + rb * 0.35);

      const huggingBlend = smoothstep(0.22, 0.84, rb);
      const huggingScale = lerp(0.9, 1, huggingBlend);
      const huggingOffsetY = lerp(8, 0, huggingBlend);

      const crestBlend = smoothstep(0.3, 0.82, rb);
      const controlsOpacity = 1 - smoothstep(0.0, 0.38, rb);
      const controlsOffsetY = lerp(0, -10, 1 - controlsOpacity);
      const part1Fade = 1 - smoothstep(0.05, 0.72, rb);
      const headerFade = 1 - smoothstep(0.0, 0.38, rb);
      const headerY = lerp(0, -14, smoothstep(0.0, 0.42, rb));
      const stringOpacity = smoothstep(0.34, 0.9, rb);

      const groomMaxTravel = Math.max(0, lm.stageWidth / 2 - lm.groomWidth * 0.85);
      const brideMaxTravel = Math.max(0, lm.stageWidth / 2 - lm.brideWidth * 0.85);
      const groomX = prog * groomMaxTravel;
      const brideX = -prog * brideMaxTravel;

      if (part1WarmthBgRef.current) {
        part1WarmthBgRef.current.style.opacity = (clamp01(prog) * (1 - rb)).toFixed(4);
      }
      if (reunionBgRef.current) {
        reunionBgRef.current.style.opacity = rb.toFixed(4);
      }
      if (ambientBloomRef.current) {
        ambientBloomRef.current.style.opacity = lerp(0.55, 1, rb).toFixed(4);
        ambientBloomRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${lerp(0.85, 1.15, rb).toFixed(4)})`;
      }
      if (part1BackdropWrapRef.current) {
        part1BackdropWrapRef.current.style.opacity = part1Fade.toFixed(4);
      }
      if (part1VinesWrapRef.current) {
        part1VinesWrapRef.current.style.opacity = part1Fade.toFixed(4);
      }
      if (part1RiverWrapRef.current) {
        part1RiverWrapRef.current.style.opacity = part1Fade.toFixed(4);
      }
      if (part1SkyWrapRef.current) {
        part1SkyWrapRef.current.style.opacity = part1Fade.toFixed(4);
      }
      if (part1TreeBirdsWrapRef.current) {
        part1TreeBirdsWrapRef.current.style.opacity = part1Fade.toFixed(4);
      }
      if (draperyWrapRef.current) {
        draperyWrapRef.current.style.opacity = stringOpacity.toFixed(4);
      }
      if (stringLightsWrapRef.current) {
        stringLightsWrapRef.current.style.opacity = stringOpacity.toFixed(4);
      }
      if (headerWrapRef.current) {
        headerWrapRef.current.style.opacity = headerFade.toFixed(4);
        headerWrapRef.current.style.transform = `translate3d(0, ${headerY.toFixed(2)}px, 0)`;
      }
      const pathBridgeFade = (1 - smoothstep(0.0, 0.45, rb)).toFixed(4);
      if (bridgeBackWrapRef.current) {
        bridgeBackWrapRef.current.style.opacity = pathBridgeFade;
      }
      if (archWrapRef.current) {
        archWrapRef.current.style.opacity = pathBridgeFade;
      }
      if (bloomingPathWrapRef.current) {
        bloomingPathWrapRef.current.style.opacity = pathBridgeFade;
      }
      if (bridgeFrontWrapRef.current) {
        bridgeFrontWrapRef.current.style.opacity = pathBridgeFade;
      }
      if (heartAuraWrapRef.current) {
        heartAuraWrapRef.current.style.opacity = auraOpacity.toFixed(4);
      }
      if (centerHeartWrapRef.current) {
        centerHeartWrapRef.current.style.opacity = centerHeartOpacity.toFixed(4);
        centerHeartWrapRef.current.style.transform = `scale(${centerHeartScale.toFixed(4)})`;
      }
      if (groomBoxRef.current) {
        groomBoxRef.current.style.opacity = coupleOpacity.toFixed(4);
        groomBoxRef.current.style.transform = `translate3d(${groomX.toFixed(2)}px, 0, 0) scale(${coupleScale.toFixed(4)})`;
        groomBoxRef.current.style.pointerEvents = coupleOpacity > 0.05 ? 'auto' : 'none';
      }
      if (brideBoxRef.current) {
        brideBoxRef.current.style.opacity = coupleOpacity.toFixed(4);
        brideBoxRef.current.style.transform = `translate3d(${brideX.toFixed(2)}px, 0, 0) scale(${coupleScale.toFixed(4)})`;
        brideBoxRef.current.style.pointerEvents = coupleOpacity > 0.05 ? 'auto' : 'none';
      }
      if (groomReflBoxRef.current) {
        groomReflBoxRef.current.style.opacity = coupleOpacity.toFixed(4);
        groomReflBoxRef.current.style.transform = `translate3d(${groomX.toFixed(2)}px, 0, 0) scale(${coupleScale.toFixed(4)})`;
      }
      if (brideReflBoxRef.current) {
        brideReflBoxRef.current.style.opacity = coupleOpacity.toFixed(4);
        brideReflBoxRef.current.style.transform = `translate3d(${brideX.toFixed(2)}px, 0, 0) scale(${coupleScale.toFixed(4)})`;
      }
      if (crestWrapRef.current) {
        crestWrapRef.current.style.opacity = crestBlend.toFixed(4);
        crestWrapRef.current.style.transform = `translate3d(0, ${lerp(12, 0, crestBlend).toFixed(2)}px, 0) scale(${lerp(0.93, 1, crestBlend).toFixed(4)})`;
      }
      if (huggingLayerRef.current) {
        huggingLayerRef.current.style.opacity = huggingBlend.toFixed(4);
        huggingLayerRef.current.style.transform = `translate3d(0, ${huggingOffsetY.toFixed(2)}px, 0) scale(${huggingScale.toFixed(4)})`;
      }
      if (huggingBloomWrapRef.current) {
        huggingBloomWrapRef.current.style.opacity = huggingBlend.toFixed(4);
        huggingBloomWrapRef.current.style.transform = `scale(${lerp(0.82, 1.08, huggingBlend).toFixed(4)})`;
      }
      if (controlsFadeRef.current) {
        controlsFadeRef.current.style.opacity = controlsOpacity.toFixed(4);
        controlsFadeRef.current.style.transform = `translate3d(0, ${controlsOffsetY.toFixed(2)}px, 0)`;
        controlsFadeRef.current.style.pointerEvents = controlsOpacity > 0.2 ? 'auto' : 'none';
      }
      if (announcementWrapRef.current) {
        const ty = (1 - ab) * 18;
        const sc = 0.97 + ab * 0.03;
        announcementWrapRef.current.style.opacity = ab.toFixed(4);
        announcementWrapRef.current.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      }
    },
    []
  );

  // Sync direct DOM styles synchronously before paint on any milestone mount/re-render
  useLayoutEffect(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) {
      applyReunionVisuals(st.reunionBlend, st.announcementBlend, st.progress);
    }
  }, [
    isReuniting,
    showStringLights,
    showAnnouncementSlot,
    showLanternsStage,
    part1SkyMounted,
    announcementInteractive,
    applyReunionVisuals,
  ]);

  const directToPart2Messages = useCallback(
    (options?: { scrollToBlessings?: boolean; playChime?: boolean }) => {
      const st = physicsRef.current;
      const wasReunited = st.reunitedTriggered;

      if (!wasReunited) {
        st.progress = 1;
        st.velocity = 0;
        st.boostEnergy = 0;
        st.holdBlend = 0;
        st.runIntensity = 0;
        st.reunionBlend = 1;
        st.announcementBlend = 1;
        st.isHolding = false;
        st.hasStarted = true;
        st.reunitedTriggered = true;
        st.stringLightsShown = true;
        st.announcementSlotShown = true;
        st.lanternsStageShown = true;
        st.part1Unmounted = true;
        st.announcementInteractiveShown = true;

        setIsHolding(false);
        runnerMotionRef.current = {
          stridePhase: st.stridePhase,
          runIntensity: 0,
          isDriftingBack: false,
        };
        runnerSubscribersRef.current.forEach((fn) => fn());
        progressValueRef.current = 1;
        lastSyncedProgressRef.current = 1;
        progressSubscribersRef.current.forEach((fn) => fn());

        setIsReuniting(true);
        setShowStringLights(true);
        setShowAnnouncementSlot(true);
        setShowLanternsStage(true);
        setPart1SkyMounted(false);
        setAnnouncementInteractive(true);
        applyReunionVisuals(1, 1, 1);

        // Stop Part 1 music cleanly and transition to Part 2 music
        part1TargetActiveRef.current = false;
        part1StartedRef.current = false;
        const p1 = part1AudioRef.current;
        if (p1) {
          if (p1.currentTime < 0.35 || p1.paused) {
            if (part1FadeRafRef.current) {
              cancelAnimationFrame(part1FadeRafRef.current);
              part1FadeRafRef.current = 0;
            }
            p1.pause();
            p1.currentTime = 0;
            p1.volume = 0;
          } else {
            fadeAudioElement(p1, part1FadeRafRef, 0, 550, {
              pauseOnFinish: true,
              resetTimeOnFinish: true,
            });
          }
        }

        if (options?.playChime !== false) {
          playReunionChord(soundEnabledRef.current);
        }

        musicTargetActiveRef.current = soundEnabledRef.current;
        const p2 = reunionAudioRef.current;
        if (p2) {
          p2.loop = true;
          if (p2.paused) {
            p2.currentTime = 0;
            p2.volume = 0;
          }
          if (soundEnabledRef.current) {
            p2.muted = false;
            p2.play()
              .then(() => {
                setAutoplayBlocked(false);
                fadeAudioElement(
                  p2,
                  musicFadeRafRef,
                  REUNION_MAX_VOLUME * masterVolumeRef.current,
                  1800,
                  { easeIn: true }
                );
              })
              .catch(() => {
                setAutoplayBlocked(true);
              });
          } else {
            p2.muted = true;
          }
        }
      }

      if (options?.scrollToBlessings) {
        pendingScrollToBlessingsRef.current = true;
        setScrollToBlessingsRequest((n) => n + 1);
      }
    },
    [applyReunionVisuals, fadeAudioElement]
  );

  directToPart2MessagesRef.current = directToPart2Messages;

  // Smoothly scroll directly to the Part 2 Shower of Blessings message composer once mounted & interactive
  useEffect(() => {
    if (!pendingScrollToBlessingsRef.current || !showAnnouncementSlot || !announcementInteractive) {
      return;
    }

    let raf1 = 0;
    let raf2 = 0;
    let timerId = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        timerId = window.setTimeout(() => {
          pendingScrollToBlessingsRef.current = false;
          const el = document.getElementById('shower-of-blessings');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 140);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [showAnnouncementSlot, announcementInteractive, scrollToBlessingsRequest]);

  // Direct QR deep-link: #photo-wall jumps guests right past Part 1 to the live Reception Photo Wall
  useEffect(() => {
    const shouldJumpToPhotos = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#photo-wall' || hash === '#photos') return true;
      try {
        const params = new URLSearchParams(window.location.search);
        return params.get('goto')?.toLowerCase() === 'photo-wall';
      } catch {
        return false;
      }
    };
    const jumpIfPhotoWallHash = () => {
      if (!shouldJumpToPhotos()) return;
      pendingScrollToPhotoWallRef.current = true;
      directToPart2MessagesRef.current({ scrollToBlessings: false, playChime: false });
      setScrollToPhotoWallRequest((n) => n + 1);
    };
    jumpIfPhotoWallHash();
    window.addEventListener('hashchange', jumpIfPhotoWallHash);
    return () => window.removeEventListener('hashchange', jumpIfPhotoWallHash);
  }, []);

  useEffect(() => {
    if (!pendingScrollToPhotoWallRef.current || !showAnnouncementSlot || !announcementInteractive) {
      return;
    }
    let raf1 = 0;
    let raf2 = 0;
    let timerId = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        timerId = window.setTimeout(() => {
          pendingScrollToPhotoWallRef.current = false;
          const el = document.getElementById('photo-wall');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 220);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [showAnnouncementSlot, announcementInteractive, scrollToPhotoWallRequest]);

  // Complete Google redirect sign-in on return (regardless of storage state) & direct to Part 2 messages
  useEffect(() => {
    let pendingSource: 'part1' | 'part2' | null = null;
    try {
      const rawPending = window.sessionStorage.getItem('wedding_auth_redirect_pending');
      if (rawPending) {
        pendingSource = rawPending === 'part1' ? 'part1' : 'part2';
        window.sessionStorage.removeItem('wedding_auth_redirect_pending');
      }
    } catch {
      pendingSource = null;
    }
    const hadPendingRedirect = pendingSource !== null;

    let cancelled = false;
    void resolveGoogleRedirectResult()
      .then(async (redirectUser) => {
        if (cancelled) return;
        resolvingRedirectAuthRef.current = false;
        const resolvedUser = redirectUser ?? (hadPendingRedirect ? auth.currentUser : null);
        if (resolvedUser) {
          setRedirectAuthNote(null);
          setPart1AuthNote(null);
          await upsertGuestRecord(resolvedUser);
          directToPart2Messages({ scrollToBlessings: true });
        } else if (hadPendingRedirect) {
          const fallbackMsg =
            'Browser privacy settings prevented automatic redirect sign-in. Please allow popups in your browser settings and tap Sign in again.';
          if (pendingSource === 'part2') {
            directToPart2Messages({ scrollToBlessings: true, playChime: false });
            setRedirectAuthNote(fallbackMsg);
          } else {
            setPart1AuthNote({ message: fallbackMsg });
            if (soundEnabledRef.current && part1AudioRef.current?.paused) {
              part1TargetActiveRef.current = true;
              part1AudioRef.current.volume = PART1_MAX_VOLUME * masterVolumeRef.current;
              part1AudioRef.current.play().catch(() => setAutoplayBlocked(true));
            }
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        resolvingRedirectAuthRef.current = false;
        console.warn('Redirect sign-in notice:', err);
        const msg = err instanceof Error ? err.message : '';
        if (hadPendingRedirect) {
          const errMsg =
            msg || 'Could not complete Google redirect sign-in on this browser. Please try popup sign-in or Chrome.';
          if (pendingSource === 'part2') {
            directToPart2Messages({ scrollToBlessings: true, playChime: false });
            setRedirectAuthNote(errMsg);
          } else {
            setPart1AuthNote({ message: errMsg });
            if (soundEnabledRef.current && part1AudioRef.current?.paused) {
              part1TargetActiveRef.current = true;
              part1AudioRef.current.volume = PART1_MAX_VOLUME * masterVolumeRef.current;
              part1AudioRef.current.play().catch(() => setAutoplayBlocked(true));
            }
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [directToPart2Messages, upsertGuestRecord]);

  // Unified 60fps requestAnimationFrame physics + lerp loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const notifyRunners = () => {
      runnerSubscribersRef.current.forEach((fn) => fn());
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = physicsRef.current;

      if (st.reunitedTriggered) {
        const progressAlpha = 1 - Math.exp(-8.5 * dt);
        const settleAlpha = 1 - Math.exp(-5.0 * dt);
        const blendAlpha = 1 - Math.exp(-2.6 * dt);
        const cardAlpha = 1 - Math.exp(-3.4 * dt);

        st.progress = lerp(st.progress, 1, progressAlpha);
        st.runIntensity = lerp(st.runIntensity, 0, settleAlpha);
        st.stridePhase += dt * (4.5 * st.runIntensity);

        st.reunionBlend = lerp(st.reunionBlend, 1, blendAlpha);
        if (st.reunionBlend > 0.999) st.reunionBlend = 1;

        if (st.reunionBlend >= 0.56) {
          st.announcementBlend = lerp(st.announcementBlend, 1, cardAlpha);
          if (st.announcementBlend > 0.999) st.announcementBlend = 1;
        }

        // Only update running limb stride briefly while runners are still visible & moving
        if (st.runIntensity > 0.015 && st.reunionBlend < 0.58) {
          runnerMotionRef.current = {
            stridePhase: st.stridePhase,
            runIntensity: st.runIntensity,
            isDriftingBack: false,
          };
          notifyRunners();
        } else if (st.runIntensity !== 0 && st.runIntensity <= 0.015) {
          st.runIntensity = 0;
          runnerMotionRef.current = {
            stridePhase: st.stridePhase,
            runIntensity: 0,
            isDriftingBack: false,
          };
          notifyRunners();
        }

        // Staggered one-shot milestone mounts so heavy layers never collide on the same frame
        if (st.reunionBlend >= 0.34 && !st.stringLightsShown) {
          st.stringLightsShown = true;
          setShowStringLights(true);
        }
        if (st.reunionBlend >= 0.44 && !st.announcementSlotShown) {
          st.announcementSlotShown = true;
          setShowAnnouncementSlot(true);
        }
        if (st.reunionBlend >= 0.64 && !st.lanternsStageShown) {
          st.lanternsStageShown = true;
          setShowLanternsStage(true);
        }
        if (st.reunionBlend >= 0.78 && !st.part1Unmounted) {
          st.part1Unmounted = true;
          setPart1SkyMounted(false);
        }
        if (st.announcementBlend >= 0.75 && !st.announcementInteractiveShown) {
          st.announcementInteractiveShown = true;
          setAnnouncementInteractive(true);
        }

        applyReunionVisuals(st.reunionBlend, st.announcementBlend, st.progress);

        if (
          st.reunionBlend < 1 ||
          st.announcementBlend < 1 ||
          st.runIntensity > 0.002
        ) {
          rafId = requestAnimationFrame(tick);
        }
        return;
      }

      // Smoothly interpolate hold engagement & tap boost energy (eliminates step transitions)
      const holdAlpha = 1 - Math.exp(-(st.isHolding ? 9.0 : 5.5) * dt);
      st.holdBlend = lerp(st.holdBlend, st.isHolding ? 1 : 0, holdAlpha);
      st.boostEnergy *= Math.exp(-3.3 * dt);
      if (st.boostEnergy < 0.001) st.boostEnergy = 0;

      // Forward attraction smoothly fights growing central resistance
      const holdSpeed = st.holdBlend * (0.31 - st.progress * 0.06);
      const tapSpeed = st.boostEnergy * (0.42 - st.progress * 0.09);
      const forwardDrive = holdSpeed + tapSpeed;

      // Continuous elastic de-attraction glides in smoothly as attraction fades
      const engagement = clamp01(st.holdBlend * 1.45 + st.boostEnergy * 1.55);
      const pullWeight = st.progress > 0 ? 1 - engagement : 0;
      const deattractDrive = -(0.12 + st.progress * 0.25) * pullWeight;

      const targetVelocity = forwardDrive + deattractDrive;
      const velocityAlpha = 1 - Math.exp(-7.2 * dt);
      st.velocity = lerp(st.velocity, targetVelocity, velocityAlpha);

      st.progress = clamp01(st.progress + st.velocity * dt);

      if (st.progress <= 0.0005 && engagement < 0.05) {
        st.progress = 0;
        if (st.velocity < 0) st.velocity = 0;
      }

      const speedMag = Math.abs(st.velocity);
      const movingForward = st.velocity > 0.012 || st.holdBlend > 0.15;
      const movingBack = st.velocity < -0.018 && st.progress > 0.002;

      const targetIntensity = movingForward
        ? Math.min(1, 0.55 + speedMag * 1.7)
        : movingBack
          ? Math.min(0.72, 0.15 + speedMag * 2.2)
          : 0;

      st.runIntensity = lerp(st.runIntensity, targetIntensity, 1 - Math.exp(-10 * dt));
      if (st.runIntensity < 0.002 && targetIntensity === 0) {
        st.runIntensity = 0;
      }

      if (st.runIntensity > 0.03) {
        const cadence = 10.5 + speedMag * 16;
        st.stridePhase += dt * cadence;
      } else {
        st.stridePhase += dt * 3.0;
      }

      // Direct 60fps GPU-composited transforms (eliminates App-level React re-renders every frame)
      const lm = layoutMetricsRef.current;
      const groomMaxTravel = Math.max(0, lm.stageWidth / 2 - lm.groomWidth * 0.85);
      const brideMaxTravel = Math.max(0, lm.stageWidth / 2 - lm.brideWidth * 0.85);
      const groomX = st.progress * groomMaxTravel;
      const brideX = -st.progress * brideMaxTravel;
      const auraOpacity = clamp01(Math.max(0.2, st.progress * 0.65));

      if (groomBoxRef.current) {
        groomBoxRef.current.style.transform = `translate3d(${groomX.toFixed(2)}px, 0, 0)`;
      }
      if (brideBoxRef.current) {
        brideBoxRef.current.style.transform = `translate3d(${brideX.toFixed(2)}px, 0, 0)`;
      }
      if (groomReflBoxRef.current) {
        groomReflBoxRef.current.style.transform = `translate3d(${groomX.toFixed(2)}px, 0, 0)`;
      }
      if (brideReflBoxRef.current) {
        brideReflBoxRef.current.style.transform = `translate3d(${brideX.toFixed(2)}px, 0, 0)`;
      }
      if (part1WarmthBgRef.current) {
        part1WarmthBgRef.current.style.opacity = st.progress.toFixed(4);
      }
      if (heartAuraWrapRef.current) {
        heartAuraWrapRef.current.style.opacity = auraOpacity.toFixed(4);
      }

      // Update runner articulation via isolated subscription (throttled ~18fps when idle breathing)
      runnerMotionRef.current = {
        stridePhase: st.stridePhase,
        runIntensity: st.runIntensity,
        isDriftingBack: movingBack,
      };
      if (st.runIntensity > 0.005 || now - lastRunnerNotifyRef.current >= 55) {
        lastRunnerNotifyRef.current = now;
        notifyRunners();
      }

      // Quantize imperative progress subscribers cleanly with zero App React re-renders
      if (
        Math.abs(st.progress - lastSyncedProgressRef.current) >= 0.004 ||
        (st.progress === 0 && lastSyncedProgressRef.current !== 0) ||
        (st.progress >= 0.992 && lastSyncedProgressRef.current < 0.992)
      ) {
        lastSyncedProgressRef.current = st.progress;
        progressValueRef.current = st.progress;
        progressSubscribersRef.current.forEach((fn) => fn());
      }

      const p1 = part1AudioRef.current;
      if (
        p1 &&
        part1TargetActiveRef.current &&
        soundEnabledRef.current &&
        part1FadeRafRef.current === 0
      ) {
        const targetPart1Vol = computePart1TargetVolume(p1, masterVolumeRef.current, st.progress);
        if (Math.abs(p1.volume - targetPart1Vol) > 0.005) {
          p1.volume = targetPart1Vol;
        }
      }

      if (st.progress >= 0.992) {
        beginReunion();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [runSessionId, beginReunion, applyReunionVisuals]);

  const applyTapImpulse = useCallback(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) return;

    primeAllAudio();

    if (!st.hasStarted) {
      st.hasStarted = true;
    }

    st.lastInteractAt = performance.now();
    // Smooth energy boost instead of instant velocity snap
    st.boostEnergy = Math.min(1, st.boostEnergy + 0.52);

    playStepChime(st.progress, soundEnabledRef.current);

    if (st.progress >= 0.992) {
      beginReunion();
    }
  }, [beginReunion, primeAllAudio]);

  const triggerCharacterReaction = useCallback(
    (role: 'groom' | 'bride') => {
      if (physicsRef.current.reunitedTriggered) return;
      applyTapImpulse();

      if (role === 'groom') {
        const msg = GROOM_QUIPS[groomSpeechIdxRef.current % GROOM_QUIPS.length];
        groomSpeechIdxRef.current += 1;
        setGroomSpeech(msg);
        if (groomSpeechTimerRef.current !== null) {
          window.clearTimeout(groomSpeechTimerRef.current);
        }
        groomSpeechTimerRef.current = window.setTimeout(() => {
          setGroomSpeech(null);
          groomSpeechTimerRef.current = null;
        }, 1900);
      } else {
        const msg = BRIDE_QUIPS[brideSpeechIdxRef.current % BRIDE_QUIPS.length];
        brideSpeechIdxRef.current += 1;
        setBrideSpeech(msg);
        if (brideSpeechTimerRef.current !== null) {
          window.clearTimeout(brideSpeechTimerRef.current);
        }
        brideSpeechTimerRef.current = window.setTimeout(() => {
          setBrideSpeech(null);
          brideSpeechTimerRef.current = null;
        }, 1900);
      }
    },
    [applyTapImpulse]
  );

  const handlePressStart = useCallback(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) return;

    primeAllAudio();
    st.isHolding = true;
    setIsHolding(true);
    applyTapImpulse();
  }, [applyTapImpulse, primeAllAudio]);

  const handlePressEnd = useCallback(() => {
    physicsRef.current.isHolding = false;
    setIsHolding(false);
  }, []);

  useEffect(() => {
    const release = () => {
      if (physicsRef.current.isHolding) {
        physicsRef.current.isHolding = false;
        setIsHolding(false);
      }
    };
    const isActionKey = (code: string) =>
      code === 'Space' || code === 'Enter' || code === 'ArrowRight' || code === 'ArrowLeft';

    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (isActionKey(e.code) && !physicsRef.current.reunitedTriggered) {
        const activeTag = document.activeElement?.tagName;
        if (
          activeTag === 'BUTTON' ||
          activeTag === 'A' ||
          activeTag === 'INPUT' ||
          activeTag === 'TEXTAREA' ||
          activeTag === 'SELECT'
        ) {
          return;
        }
        e.preventDefault();
        if (!e.repeat) {
          handlePressStart();
        } else {
          applyTapImpulse();
        }
      }
    };
    const onGlobalKeyUp = (e: KeyboardEvent) => {
      if (isActionKey(e.code)) {
        const activeTag = document.activeElement?.tagName;
        if (
          activeTag === 'BUTTON' ||
          activeTag === 'A' ||
          activeTag === 'INPUT' ||
          activeTag === 'TEXTAREA' ||
          activeTag === 'SELECT'
        ) {
          return;
        }
        handlePressEnd();
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('keydown', onGlobalKeyDown);
    window.addEventListener('keyup', onGlobalKeyUp);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('keydown', onGlobalKeyDown);
      window.removeEventListener('keyup', onGlobalKeyUp);
    };
  }, [applyTapImpulse, handlePressEnd, handlePressStart]);

  const handleReplay = useCallback(() => {
    const st = physicsRef.current;
    st.progress = 0;
    st.velocity = 0;
    st.boostEnergy = 0;
    st.holdBlend = 0;
    st.stridePhase = 0;
    st.runIntensity = 0;
    st.reunionBlend = 0;
    st.announcementBlend = 0;
    st.isHolding = false;
    st.hasStarted = false;
    st.reunitedTriggered = false;
    st.stringLightsShown = false;
    st.announcementSlotShown = false;
    st.lanternsStageShown = false;
    st.part1Unmounted = false;
    st.announcementInteractiveShown = false;
    st.lastInteractAt = 0;

    musicTargetActiveRef.current = false;
    fadeAudioElement(reunionAudioRef.current, musicFadeRafRef, 0, 380, {
      pauseOnFinish: true,
      resetTimeOnFinish: true,
    });

    const p1 = part1AudioRef.current;
    if (p1 && soundEnabledRef.current) {
      part1StartedRef.current = true;
      part1TargetActiveRef.current = true;
      p1.loop = true;
      p1.muted = false;
      p1.currentTime = 0;
      p1.volume = 0;
      p1.play().catch(() => {});
      fadeAudioElement(p1, part1FadeRafRef, PART1_MAX_VOLUME * masterVolumeRef.current, 1400, {
        easeIn: true,
      });
    }

    setLightsOff(false);
    setFireworksFinaleKey(0);
    setRainConfettiKey(0);
    setCloudPuff(null);
    setTreeRustle(null);
    setPetalBurstSignal(null);
    setLilySignal(null);
    setGroomSpeech(null);
    setBrideSpeech(null);
    setReunionNote(null);
    setIsReuniting(false);
    setRiverHintVisible(true);
    scheduleRiverHintHide(3800);
    progressValueRef.current = 0;
    lastSyncedProgressRef.current = 0;
    progressSubscribersRef.current.forEach((fn) => fn());
    lastRunnerNotifyRef.current = 0;
    runnerMotionRef.current = {
      stridePhase: 0,
      runIntensity: 0,
      isDriftingBack: false,
    };
    runnerSubscribersRef.current.forEach((fn) => fn());
    setShowStringLights(false);
    setShowAnnouncementSlot(false);
    setShowLanternsStage(false);
    setPart1SkyMounted(true);
    setAnnouncementInteractive(false);
    setIsHolding(false);
    reunionHydratedRef.current = false;
    seenDocIdsRef.current.clear();
    lastReactionMapRef.current.clear();
    setFloatingBlessings([]);
    setActiveKeepsake(null);
    setSkyLaunchRequest(null);
    setRunSessionId((id) => id + 1);
    applyReunionVisuals(0, 0, 0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [fadeAudioElement, applyReunionVisuals, scheduleRiverHintHide]);

  // Initial Part 1 GPU-composited horizontal travel distances (edges -> center meeting point)
  const initialProg = progressValueRef.current;
  const groomMaxTravel = Math.max(
    0,
    layoutMetrics.stageWidth / 2 - layoutMetrics.groomWidth * 0.85
  );
  const brideMaxTravel = Math.max(
    0,
    layoutMetrics.stageWidth / 2 - layoutMetrics.brideWidth * 0.85
  );
  const groomX = initialProg * groomMaxTravel;
  const brideX = -initialProg * brideMaxTravel;
  const part1Aura = clamp01(Math.max(0.2, initialProg * 0.65));

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[radial-gradient(ellipse_at_50%_38%,#F5EFF8_0%,#FAF0EA_56%,#F2E1DF_100%)]">
      {/* Dynamic Sky Warmth (twilight/dawn lavender-ivory at 0% -> golden-hour rose & amber at 100%) */}
      <div
        ref={part1WarmthBgRef}
        aria-hidden="true"
        style={{ opacity: isReuniting ? undefined : initialProg }}
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_42%,#FFF8EC_0%,#FDE8DA_52%,#F6D4CA_100%)] will-change-[opacity]"
      />

      {/* Brighter reunion background layer smoothly lerped in via opacity (zero class-switch repaint) */}
      <div
        ref={reunionBgRef}
        aria-hidden="true"
        style={{ opacity: isReuniting ? undefined : 0 }}
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_38%,#FFFDF9_0%,#FDECE8_48%,#F7DDD6_100%)] will-change-[opacity]"
      />

      {/* Subtle warm ambient light bloom in center (feathered closest-side radial gradient, zero hard edge) */}
      <div
        ref={ambientBloomRef}
        aria-hidden="true"
        style={{
          opacity: isReuniting ? undefined : 0.55,
          transform: isReuniting ? undefined : 'translate3d(-50%, -50%, 0) scale(0.85)',
        }}
        className="pointer-events-none fixed left-1/2 top-1/2 h-[clamp(420px,60vw,1200px)] w-[clamp(420px,60vw,1200px)] will-change-[opacity,transform]"
      >
        <div
          className={`h-full w-full bg-[radial-gradient(closest-side,rgba(255,228,206,0.72)_0%,rgba(255,228,206,0.34)_40%,rgba(255,228,206,0.1)_72%,transparent_100%)] transition-opacity duration-700 ${
            lightsOff ? 'opacity-0' : 'opacity-100'
          }`}
        />
      </div>

      {/* Part 1 Layered Papercraft Garden, Parallax Clouds, River & Interactive Sky (faded smoothly via GPU ref) */}
      {part1SkyMounted && (
        <>
          <div
            ref={part1BackdropWrapRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[4] will-change-[opacity]"
          >
            <Part1GardenBackdrop
              progressRef={progressValueRef}
              progressSubscribersRef={progressSubscribersRef}
              opacity={1}
              cloudPuff={cloudPuff}
              treeRustle={treeRustle}
            />
          </div>
          <div
            ref={part1RiverWrapRef}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-[16] will-change-[opacity]"
          >
            <GardenRiver
              opacity={1}
              progressRef={progressValueRef}
              lilySignal={lilySignal}
              onBoatTap={() => {
                primeAllAudio();
                playRomanticSparkChime(soundEnabledRef.current, Math.floor(Math.random() * 5));
              }}
            />
            <RiverMist
              progressRef={progressValueRef}
              progressSubscribersRef={progressSubscribersRef}
            />

            {/* Soft Water Reflection of Running Couple on River Surface */}
            <div
              aria-hidden="true"
              style={{
                maskImage:
                  'linear-gradient(to bottom, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.42) 40%, rgba(0,0,0,0.07) 75%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.42) 40%, rgba(0,0,0,0.07) 75%, transparent 100%)',
              }}
              className="pointer-events-none absolute inset-x-0 top-[clamp(16px,2.8dvh,48px)] bottom-0 z-[7] mx-auto w-full max-w-[var(--stage-w)] overflow-hidden"
            >
              <div
                ref={groomReflBoxRef}
                className="absolute top-0 left-0 will-change-[opacity,transform]"
                style={{
                  opacity: isReuniting ? undefined : 1,
                  transform: isReuniting ? undefined : `translate3d(${groomX}px, 0, 0)`,
                }}
              >
                <div className="mt-2 -translate-y-full sm:mt-2.5 md:mt-3">
                  <div className="animate-water-reflection origin-bottom opacity-[0.19] blur-[1.5px] saturate-75 brightness-95">
                    <RunnerMotionSlot
                      role="groom"
                      motionRef={runnerMotionRef}
                      subscribersRef={runnerSubscribersRef}
                      isReuniting={isReuniting}
                      isReflection
                    />
                  </div>
                </div>
              </div>

              <div
                ref={brideReflBoxRef}
                className="absolute top-0 right-0 will-change-[opacity,transform]"
                style={{
                  opacity: isReuniting ? undefined : 1,
                  transform: isReuniting ? undefined : `translate3d(${brideX}px, 0, 0)`,
                }}
              >
                <div className="mt-2 -translate-y-full sm:mt-2.5 md:mt-3">
                  <div className="animate-water-reflection origin-bottom opacity-[0.19] blur-[1.5px] saturate-75 brightness-95">
                    <RunnerMotionSlot
                      role="bride"
                      motionRef={runnerMotionRef}
                      subscribersRef={runnerSubscribersRef}
                      phaseOffset={0.45}
                      isReuniting={isReuniting}
                      isReflection
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* River Hover Hotzone + Interactive Lily Pads + Disappearing Hint */}
            <div
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') {
                  isRiverHoveredRef.current = true;
                  clearRiverHintTimer();
                  setRiverHintVisible(true);
                }
              }}
              onPointerMove={(e) => {
                if (e.pointerType !== 'touch' && !riverHintVisible) {
                  isRiverHoveredRef.current = true;
                  clearRiverHintTimer();
                  setRiverHintVisible(true);
                }
              }}
              onPointerLeave={() => {
                isRiverHoveredRef.current = false;
                scheduleRiverHintHide(900);
              }}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                if (!isReuniting) {
                  handlePressStart();
                }
              }}
              onPointerUp={handlePressEnd}
              onPointerCancel={handlePressEnd}
              className="pointer-events-auto relative flex h-[var(--river-h)] w-full cursor-pointer items-end justify-center pb-1.5 sm:pb-2.5 md:pb-3 2xl:pb-5"
            >
              {/* Left & Right Interactive River Lily Pad Hotspots (rock pad, spawn lotus ripples & attract koi) */}
              {!isReuniting && (
                <>
                  <button
                    type="button"
                    aria-label="Tap the left river lily pad to send ripples and call the koi fish"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      primeAllAudio();
                      setLilySignal({ side: 'left', key: Date.now() });
                      playBlessingChime(soundEnabledRef.current);
                    }}
                    className="pointer-events-auto absolute left-[10.55%] top-[33.6%] z-[17] h-[clamp(36px,4.5vh,68px)] w-[clamp(56px,5.2vw,110px)] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-transparent transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
                  />
                  <button
                    type="button"
                    aria-label="Tap the right river lily pad to send ripples and call the koi fish"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      primeAllAudio();
                      setLilySignal({ side: 'right', key: Date.now() });
                      playBlessingChime(soundEnabledRef.current);
                    }}
                    className="pointer-events-auto absolute left-[87.78%] top-[35.45%] z-[17] h-[clamp(36px,4.5vh,68px)] w-[clamp(56px,5.2vw,110px)] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-transparent transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
                  />
                </>
              )}

              <p
                className={`pointer-events-none max-w-md xl:max-w-xl bg-[radial-gradient(closest-side,rgba(255,250,244,0.86)_0%,rgba(255,250,244,0.58)_58%,transparent_100%)] px-4 sm:px-7 py-1 text-center font-serif text-[10.5px] sm:text-xs 2xl:text-sm italic font-medium text-[#5A172D] transition-all duration-500 ease-out ${
                  riverHintVisible && !isReuniting
                    ? 'translate-y-0 opacity-100'
                    : 'translate-y-2 opacity-0'
                }`}
              >
                Tap or click anywhere to bring Rafid &amp; Dilruba together
              </p>
            </div>
          </div>
          <div
            ref={part1SkyWrapRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[15] will-change-[opacity]"
          >
            <Part1InteractiveSky
              active={part1SkyMounted}
              opacity={1}
              onCritterChime={handleCritterChime}
              petalBurstSignal={petalBurstSignal}
            />
          </div>

          {/* Part 1 Upper Corner Botanical Vines & Willow Leaves */}
          <div
            ref={part1VinesWrapRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[17] will-change-[opacity]"
          >
            <Part1CornerVines />
          </div>

          {/* Interactive Tree-Perched Birds: fly away around sky when clicked, return later as a new batch */}
          <div
            ref={part1TreeBirdsWrapRef}
            className="pointer-events-none fixed inset-0 z-[22] will-change-[opacity]"
          >
            <TreeBirds
              key={`tb-${runSessionId}`}
              active={part1SkyMounted}
              isReuniting={isReuniting}
              onBirdTap={(x, y) => {
                primeAllAudio();
                setPetalBurstSignal({ x, y, key: Date.now(), mode: 'cloud' });
                playBlessingChime(soundEnabledRef.current);
              }}
            />
          </div>

          {/* Interactive Part 1 Sky & Tree Canopy Hotspots */}
          {!isReuniting && (
            <div className="pointer-events-none fixed inset-0 z-[21]">
              {/* Left & Right Blossoming Tree Canopy Hotspots (sway canopy & shower sakura blossoms) */}
              {(['left', 'right'] as const).map((side) => (
                <button
                  key={`tree-canopy-${side}`}
                  type="button"
                  aria-label={`Tap the ${side} blossoming tree to rustle its branches and shower sakura petals`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    primeAllAudio();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const now = Date.now();
                    setTreeRustle({ side, key: now });
                    setPetalBurstSignal({
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height * 0.42,
                      key: now,
                      mode: 'tree',
                    });
                    playBlessingChime(soundEnabledRef.current);
                  }}
                  className={`pointer-events-auto absolute bottom-[34%] sm:bottom-[36%] ${
                    side === 'left' ? 'left-[0.8%] sm:left-[1.4%]' : 'right-[0.8%] sm:right-[1.4%]'
                  } h-[clamp(76px,10vw,180px)] w-[clamp(90px,12vw,210px)] cursor-pointer rounded-full bg-transparent transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]`}
                />
              ))}

              {/* Synchronized Free-Moving Cloud Hotspots */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[46%] overflow-hidden">
                {PART1_CLOUDS.map((cloud) => (
                  <div
                    key={cloud.id}
                    style={{
                      top: `${cloud.topPct}%`,
                      left: 0,
                      animationDuration: `${cloud.durationSec}s`,
                      animationDelay: `${cloud.delaySec}s`,
                    }}
                    className={`${
                      cloud.direction === 'left'
                        ? 'animate-cloud-drift-left'
                        : 'animate-cloud-drift-right'
                    } pointer-events-none absolute ${cloud.widthClass}`}
                  >
                    <div
                      className="animate-cloud-bob pointer-events-none"
                      style={{
                        animationDuration: `${cloud.bobSec}s`,
                        animationDelay: `${(cloud.delaySec * 0.4).toFixed(1)}s`,
                      }}
                    >
                      <button
                        type="button"
                        aria-label="Tap drifting cloud to scatter rose petals"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          primeAllAudio();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const now = Date.now();
                          setCloudPuff({ id: cloud.id, key: now });
                          setPetalBurstSignal({
                            x: rect.left + rect.width / 2,
                            y: rect.top + rect.height / 2,
                            key: now,
                          });
                          playBlessingChime(soundEnabledRef.current);
                        }}
                        className="pointer-events-auto h-[56px] w-full cursor-pointer rounded-full bg-transparent transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98A3A] sm:h-[88px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Autonomous Flowy Wind & Flower Petals Layer (no manual toggle) */}
      <WeatherLayer
        progressRef={progressValueRef}
        isReuniting={isReuniting}
        lightsOff={lightsOff}
      />

      {/* Lights-Off Theater Dimmer Backdrop (window goes dark so twin top spotlights + lanterns shine) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[5] bg-[radial-gradient(ellipse_at_50%_34%,rgba(28,12,26,0.78)_0%,rgba(12,6,16,0.92)_56%,rgba(5,2,9,0.98)_100%)] transition-opacity duration-700 ${
          lightsOff ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Lights-Off Twinkling Starfield, Constellations & Slow Shooting Stars */}
      {showStringLights && <NightStarfield active={lightsOff} />}

      {/* Lights-Off Interactive Rose-Gold & Champagne Fireworks (behind the couple) */}
      {showStringLights && (
        <NightFireworks
          active={lightsOff}
          finaleKey={fireworksFinaleKey}
          onBurstSound={handleFireworkSound}
          onLaunchSound={handleFireworkLaunchSound}
        />
      )}

      <BotanicalCorners />
      <ReunionConfetti
        active={isReuniting}
        burstKey={runSessionId}
        rainKey={rainConfettiKey}
        originElementRef={stageRef}
      />
      {showLanternsStage && (
        <BlessingLanterns
          items={floatingBlessings}
          visible={lanternsVisible}
          lightsOff={lightsOff}
          likedDocIds={likedBlessingIds}
          onCheckLiked={handleCheckBlessingLiked}
          onTouchLantern={handleTouchLantern}
          onReactLantern={handleReactToBlessing}
        />
      )}
      {showStringLights && (
        <>
          <div
            ref={draperyWrapRef}
            className="pointer-events-none fixed inset-x-0 top-0 z-[18] will-change-[opacity]"
          >
            <Part2SilkDrapery lightsOff={lightsOff} />
          </div>
          <div
            ref={stringLightsWrapRef}
            className="pointer-events-none fixed inset-x-0 top-0 z-[19] will-change-[opacity]"
          >
            <WeddingStringLights
              opacity={1}
              lightsOff={lightsOff}
              onTouchFixture={handleSparkItem}
            />
          </div>
          {/* Twin Realistic Stage Spotlights Mounted at Exact Top Opposite Corners of Window (active in Lights Off mode) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-[19] overflow-hidden transition-opacity duration-700 ${
              lightsOff ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {/* Top-Left Window Corner Spotlight Fixture + Soft Volumetric Beam */}
            <div ref={leftSpotAnchorRef} className="pointer-events-none fixed left-0 top-0">
              <div
                ref={leftSpotBeamRef}
                style={{ transformOrigin: '50% 0%' }}
                className="pointer-events-none absolute top-0 will-change-transform"
              >
                <svg
                  viewBox="0 0 64 76"
                  className="pointer-events-none absolute left-1/2 top-0 z-10 h-12 w-10 sm:h-16 sm:w-14 2xl:h-20 2xl:w-18 -translate-x-1/2 -translate-y-[84%]"
                >
                  <defs>
                    <linearGradient id="spotBodyLeft" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#140F13" />
                      <stop offset="32%" stopColor="#3B2E36" />
                      <stop offset="68%" stopColor="#261D22" />
                      <stop offset="100%" stopColor="#0E0A0D" />
                    </linearGradient>
                    <radialGradient id="spotLensLeft" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFDF8" />
                      <stop offset="55%" stopColor="#FFE9BC" />
                      <stop offset="100%" stopColor="#E6B26B" />
                    </radialGradient>
                  </defs>
                  <rect x="29" y="2" width="6" height="8" rx="1.5" fill="#2A2025" />
                  <path
                    d="M14 34 L14 16 Q14 10 20 10 L44 10 Q50 10 50 16 L50 34"
                    fill="none"
                    stroke="#463840"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle cx="14" cy="34" r="3" fill="#6D5763" />
                  <circle cx="50" cy="34" r="3" fill="#6D5763" />
                  <path d="M21 15 L43 15 L47 54 L17 54 Z" fill="url(#spotBodyLeft)" stroke="#4C3B44" strokeWidth="1" />
                  <line x1="20" y1="22" x2="44" y2="22" stroke="#130D11" strokeWidth="1.6" />
                  <line x1="19.5" y1="27" x2="44.5" y2="27" stroke="#130D11" strokeWidth="1.6" />
                  <line x1="19" y1="32" x2="45" y2="32" stroke="#130D11" strokeWidth="1.6" />
                  <path d="M16 53 L48 53 L53 66 L11 66 Z" fill="#171115" stroke="#524049" strokeWidth="1" />
                  <ellipse cx="32" cy="65.5" rx="17.5" ry="4.5" fill="url(#spotLensLeft)" />
                </svg>

                <div
                  className="pointer-events-none absolute inset-0 mix-blend-screen"
                  style={{
                    maskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.98) 32%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0.36) 90%, transparent 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.98) 32%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0.36) 90%, transparent 100%)',
                  }}
                >
                  <div className="absolute left-1/2 top-0 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,254,248,0.95)_0%,rgba(255,236,196,0.45)_38%,transparent_72%)] blur-sm" />
                  <div
                    className="absolute inset-0 blur-2xl"
                    style={{
                      background:
                        'conic-gradient(from 162deg at 50% 0%, transparent 0deg, rgba(255,222,175,0.2) 10deg, rgba(255,236,198,0.34) 18deg, rgba(255,222,175,0.2) 26deg, transparent 36deg)',
                    }}
                  />
                  <div
                    className="absolute inset-0 blur-md"
                    style={{
                      background:
                        'conic-gradient(from 168deg at 50% 0%, transparent 0deg, rgba(255,235,198,0.24) 6deg, rgba(255,248,230,0.44) 12deg, rgba(255,235,198,0.24) 18deg, transparent 24deg)',
                    }}
                  />
                  <div
                    className="absolute inset-0 blur-sm"
                    style={{
                      background:
                        'conic-gradient(from 173deg at 50% 0%, transparent 0deg, rgba(255,248,230,0.32) 3.5deg, rgba(255,254,248,0.6) 7deg, rgba(255,248,230,0.32) 10.5deg, transparent 14deg)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Top-Right Window Corner Spotlight Fixture + Soft Volumetric Beam */}
            <div ref={rightSpotAnchorRef} className="pointer-events-none fixed left-0 top-0">
              <div
                ref={rightSpotBeamRef}
                style={{ transformOrigin: '50% 0%' }}
                className="pointer-events-none absolute top-0 will-change-transform"
              >
                <svg
                  viewBox="0 0 64 76"
                  className="pointer-events-none absolute left-1/2 top-0 z-10 h-12 w-10 sm:h-16 sm:w-14 2xl:h-20 2xl:w-18 -translate-x-1/2 -translate-y-[84%]"
                >
                  <defs>
                    <linearGradient id="spotBodyRight" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#0E0A0D" />
                      <stop offset="32%" stopColor="#261D22" />
                      <stop offset="68%" stopColor="#3B2E36" />
                      <stop offset="100%" stopColor="#140F13" />
                    </linearGradient>
                    <radialGradient id="spotLensRight" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFDF8" />
                      <stop offset="55%" stopColor="#FFE9BC" />
                      <stop offset="100%" stopColor="#E6B26B" />
                    </radialGradient>
                  </defs>
                  <rect x="29" y="2" width="6" height="8" rx="1.5" fill="#2A2025" />
                  <path
                    d="M14 34 L14 16 Q14 10 20 10 L44 10 Q50 10 50 16 L50 34"
                    fill="none"
                    stroke="#463840"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle cx="14" cy="34" r="3" fill="#6D5763" />
                  <circle cx="50" cy="34" r="3" fill="#6D5763" />
                  <path d="M21 15 L43 15 L47 54 L17 54 Z" fill="url(#spotBodyRight)" stroke="#4C3B44" strokeWidth="1" />
                  <line x1="20" y1="22" x2="44" y2="22" stroke="#130D11" strokeWidth="1.6" />
                  <line x1="19.5" y1="27" x2="44.5" y2="27" stroke="#130D11" strokeWidth="1.6" />
                  <line x1="19" y1="32" x2="45" y2="32" stroke="#130D11" strokeWidth="1.6" />
                  <path d="M16 53 L48 53 L53 66 L11 66 Z" fill="#171115" stroke="#524049" strokeWidth="1" />
                  <ellipse cx="32" cy="65.5" rx="17.5" ry="4.5" fill="url(#spotLensRight)" />
                </svg>

                <div
                  className="pointer-events-none absolute inset-0 mix-blend-screen"
                  style={{
                    maskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.98) 32%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0.36) 90%, transparent 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.98) 32%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0.36) 90%, transparent 100%)',
                  }}
                >
                  <div className="absolute left-1/2 top-0 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,254,248,0.95)_0%,rgba(255,236,196,0.45)_38%,transparent_72%)] blur-sm" />
                  <div
                    className="absolute inset-0 blur-2xl"
                    style={{
                      background:
                        'conic-gradient(from 162deg at 50% 0%, transparent 0deg, rgba(255,222,175,0.2) 10deg, rgba(255,236,198,0.34) 18deg, rgba(255,222,175,0.2) 26deg, transparent 36deg)',
                    }}
                  />
                  <div
                    className="absolute inset-0 blur-md"
                    style={{
                      background:
                        'conic-gradient(from 168deg at 50% 0%, transparent 0deg, rgba(255,235,198,0.24) 6deg, rgba(255,248,230,0.44) 12deg, rgba(255,235,198,0.24) 18deg, transparent 24deg)',
                    }}
                  />
                  <div
                    className="absolute inset-0 blur-sm"
                    style={{
                      background:
                        'conic-gradient(from 173deg at 50% 0%, transparent 0deg, rgba(255,248,230,0.32) 3.5deg, rgba(255,254,248,0.6) 7deg, rgba(255,248,230,0.32) 10.5deg, transparent 14deg)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Top-Left Part 1 Firebase Google Sign-In Entry (directs straight to Part 2 messages on success) */}
      {authReady && !user && !isReuniting && !showAnnouncementSlot && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="fixed left-0 top-0 z-40 flex max-w-[calc(100vw-8.5rem)] flex-col items-start gap-1.5 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:max-w-sm sm:pt-4 sm:pl-4"
        >
          <button
            type="button"
            disabled={part1SigningIn}
            onClick={() => void handlePart1SignInClick()}
            className="inline-flex h-9 sm:h-10 touch-manipulation cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/70 bg-white/92 px-3 sm:px-3.5 text-[11px] sm:text-xs font-medium text-[#7A1C38] shadow-xs backdrop-blur-xs transition-all hover:bg-[#FAF0E6] active:scale-95 disabled:cursor-wait disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0 text-[#A6264B]" aria-hidden="true" />
            <span className="sm:hidden">{part1SigningIn ? 'Signing in...' : 'Sign in'}</span>
            <span className="hidden sm:inline">
              {part1SigningIn ? 'Signing in...' : 'Sign in with Google'}
            </span>
          </button>

          {part1AuthNote && (
            <div
              role="status"
              className="flex max-w-xs flex-col gap-1.5 rounded-2xl border border-[#D8B48A]/75 bg-white/96 p-2.5 text-left text-[11px] text-[#6B3B45] shadow-md backdrop-blur-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="leading-snug text-[#8B1E3F]">{part1AuthNote.message}</p>
                <button
                  type="button"
                  aria-label="Dismiss sign-in notice"
                  onClick={() => setPart1AuthNote(null)}
                  className="shrink-0 cursor-pointer rounded-full p-0.5 text-[#8C646B] hover:bg-[#FAF0E6] hover:text-[#7A1C38]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {part1AuthNote.showRedirect && (
                <button
                  type="button"
                  disabled={part1SigningIn}
                  onClick={() => void handlePart1RedirectSignInClick()}
                  className="inline-flex min-h-[34px] w-fit cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-[#FFF9F2] px-3 py-1 text-[11px] font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                >
                  <LogIn className="h-3 w-3 text-[#A6264B]" aria-hidden="true" />
                  <span>Use redirect sign-in</span>
                </button>
              )}
              {part1AuthNote.showNewTab && typeof window !== 'undefined' && (
                <a
                  href={getSafeCurrentPageUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] w-fit items-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-[#FFF9F2] px-3 py-1 text-[11px] font-medium text-[#7A1C38] hover:bg-[#FAF0E6]"
                >
                  <span>Open in a new tab</span>
                  <ExternalLink className="h-3 w-3 text-[#A6264B]" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Top-Right Utility Controls Hotzone (auto-hides after 2s unattendance; reveals on top-right hover/focus/tap) */}
      <div
        onPointerEnter={(e) => {
          if (e.pointerType !== 'touch') {
            isControlsHoveredRef.current = true;
            clearControlsHideTimer();
            setControlsVisible(true);
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'touch') {
            isControlsHoveredRef.current = true;
            clearControlsHideTimer();
            if (!controlsVisible) {
              setControlsVisible(true);
            }
          }
        }}
        onPointerLeave={() => {
          isControlsHoveredRef.current = false;
          scheduleControlsHide();
        }}
        onPointerDown={() => {
          revealControlsTemporarily();
        }}
        onFocusCapture={() => {
          isControlsFocusedRef.current = true;
          clearControlsHideTimer();
          setControlsVisible(true);
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            isControlsFocusedRef.current = false;
            scheduleControlsHide();
          }
        }}
        className="fixed right-0 top-0 z-40 flex min-h-[52px] min-w-[148px] items-start justify-end pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-4 pl-4 sm:min-h-[60px] sm:min-w-[180px] sm:pt-4 sm:pr-4 sm:pb-6 sm:pl-10"
      >
        <div
          className={`flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-end gap-1.5 sm:gap-2 transition-all duration-500 ease-out will-change-[opacity,transform] ${
            controlsVisible || (autoplayBlocked && soundEnabled)
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none -translate-y-1.5 opacity-0'
          }`}
        >
          {autoplayBlocked && soundEnabled && (
            <button
              type="button"
              onClick={() => primeAllAudio()}
              className="inline-flex h-9 sm:h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/70 bg-white/95 px-3 text-[11px] sm:text-xs font-medium text-[#7A1C38] shadow-xs backdrop-blur-xs transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span>Play music</span>
            </button>
          )}
          {showAnnouncementSlot && (
            <>
              <button
                type="button"
                onClick={() => {
                  setRainConfettiKey((k) => k + 1);
                  playBlessingChime(soundEnabledRef.current);
                }}
                aria-label="Rain confetti over the couple"
                className={`inline-flex h-9 sm:h-10 cursor-pointer items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-medium shadow-xs backdrop-blur-xs transition-transform transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] ${
                  lightsOff
                    ? 'border-[#F3D5A6]/65 bg-[#2A1424]/85 text-[#FFF2DE] hover:bg-[#3A1C32]'
                    : 'border-[#D8B48A]/50 bg-white/88 text-[#7A1C38] hover:bg-white'
                }`}
              >
                <Sparkles
                  className={`h-3.5 w-3.5 ${lightsOff ? 'text-[#F6C87A]' : 'text-[#A6264B]'}`}
                  aria-hidden="true"
                />
                <span className="hidden xs:inline sm:inline">Rain confetti</span>
                <span className="xs:hidden sm:hidden">Confetti</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  primeWebAudio();
                  if (!lightsOff) {
                    setLightsOff(true);
                  }
                  setFireworksFinaleKey((k) => k + 1);
                }}
                aria-label="Launch rose-gold fireworks finale; tap the night sky for more"
                title="Launch a rose-gold fireworks finale — tap anywhere in the night sky for more"
                className={`inline-flex h-9 sm:h-10 cursor-pointer items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-medium shadow-xs backdrop-blur-xs transition-transform transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] ${
                  lightsOff
                    ? 'border-[#F3D5A6]/75 bg-[#3A192D]/90 text-[#FFE9C2] hover:bg-[#4B213A]'
                    : 'border-[#D8B48A]/50 bg-white/88 text-[#7A1C38] hover:bg-white'
                }`}
              >
                <Flame
                  className={`h-3.5 w-3.5 ${lightsOff ? 'text-[#F6C87A]' : 'text-[#A6264B]'}`}
                  aria-hidden="true"
                />
                <span>Fireworks</span>
              </button>

              <button
                type="button"
                onClick={() => setLightsOff((v) => !v)}
                aria-pressed={lightsOff}
                aria-label={lightsOff ? 'Turn lights back on' : 'Turn lights off for spotlights'}
                className={`inline-flex h-9 sm:h-10 cursor-pointer items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-medium shadow-xs backdrop-blur-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] ${
                  lightsOff
                    ? 'border-[#F3D5A6]/65 bg-[#2A1424]/85 text-[#FFF2DE] hover:bg-[#3A1C32]'
                    : 'border-[#D8B48A]/50 bg-white/88 text-[#7A1C38] hover:bg-white'
                }`}
              >
                {lightsOff ? (
                  <>
                    <Lightbulb className="h-3.5 w-3.5 text-[#F6C87A]" aria-hidden="true" />
                    <span>Lights on</span>
                  </>
                ) : (
                  <>
                    <LightbulbOff className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span>Lights off</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setLanternsVisible((v) => !v)}
                aria-pressed={!lanternsVisible}
                aria-label={lanternsVisible ? 'Hide floating lanterns' : 'Show floating lanterns'}
                className="inline-flex h-9 sm:h-10 cursor-pointer items-center gap-1 sm:gap-1.5 rounded-full border border-[#D8B48A]/50 bg-white/88 px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-medium text-[#7A1C38] shadow-xs backdrop-blur-xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
              >
                {lanternsVisible ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span className="hidden xs:inline sm:inline">Hide lanterns</span>
                    <span className="xs:hidden sm:hidden">Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                    <span className="hidden xs:inline sm:inline">Show lanterns</span>
                    <span className="xs:hidden sm:hidden">Show</span>
                  </>
                )}
              </button>
            </>
          )}

          {/* Audio Volume Slider + Mute Toggle */}
          <div
            ref={soundControlsRef}
            className="flex h-9 sm:h-10 items-center gap-1.5 sm:gap-2 rounded-full border border-[#D8B48A]/55 bg-white/90 pl-2 pr-1 sm:pl-2.5 sm:pr-1.5 shadow-xs backdrop-blur-xs"
          >
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={soundEnabled ? masterVolume : 0}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              aria-label="Master volume"
              className="h-1.5 w-14 sm:w-22 cursor-pointer accent-[#8B1E3F]"
            />
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={soundEnabled ? 'Mute all audio' : 'Unmute all audio'}
              className="flex h-7 w-7 sm:h-8 sm:w-8 cursor-pointer items-center justify-center rounded-full text-[#7A1C38] transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
            >
              {soundEnabled && masterVolume > 0 ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#8E6F74]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Centered Invitation Canvas (constant top spacing & stage box eliminates Part 1 -> Part 2 layout reflow) */}
      <main className="pointer-events-none relative z-20 mx-auto flex min-h-[100dvh] w-full max-w-[var(--stage-w)] flex-col items-center justify-start px-3 pt-12 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-16 md:pt-20 2xl:pt-24">
        {/* Interactive Stage + Controls */}
        <section
          aria-label="Interactive couple reunion stage"
          onPointerDown={(e) => {
            if (!isReuniting) {
              if ((e.target as HTMLElement).closest('button')) return;
              handlePressStart();
            }
          }}
          onPointerUp={handlePressEnd}
          onPointerCancel={handlePressEnd}
          style={{ touchAction: !isReuniting ? 'manipulation' : 'auto' }}
          className={`relative mt-1 sm:mt-2 flex w-full flex-col items-center justify-center select-none ${
            !isReuniting ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          }`}
        >
          {/* Part 1 Header Title & Subtitle in upper sky above bridge & couple (pure GPU opacity/transform fade-out, unmounts once faded) */}
          {part1SkyMounted && (
            <header
              ref={headerWrapRef}
              data-lantern-avoid="true"
              className="part1-header pointer-events-auto fixed inset-x-0 top-11 sm:top-14 md:top-16 2xl:top-20 z-20 mx-auto flex w-full max-w-2xl xl:max-w-3xl 2xl:max-w-4xl flex-col items-center px-4 text-center will-change-[opacity,transform]"
            >
              <h1 className="font-serif text-[clamp(1.7rem,4.2vw,4.75rem)] leading-[1.1] font-semibold tracking-tight text-balance text-[#7A1C38] drop-shadow-[0_2px_10px_rgba(255,255,255,0.8)]">
                Our Journey to Forever
              </h1>

              <div className="mx-auto mt-1.5 sm:mt-3 2xl:mt-4 flex items-center justify-center gap-2.5 sm:gap-3" aria-hidden="true">
                <span className="h-px w-12 sm:w-28 2xl:w-36 bg-gradient-to-r from-transparent to-[#A6264B]/60" />
                <Heart className="h-3.5 w-3.5 2xl:h-4.5 2xl:w-4.5 fill-[#A6264B] text-[#A6264B]" />
                <span className="h-px w-12 sm:w-28 2xl:w-36 bg-gradient-to-l from-transparent to-[#A6264B]/60" />
              </div>

              <p className="mt-1.5 sm:mt-3 font-serif text-[clamp(0.9rem,1.65vw,1.85rem)] leading-snug italic font-medium text-balance text-[#6B3B45]">
                Two hearts. Two journeys. One beautiful forever.
              </p>
            </header>
          )}

          {/* Part 1 Lowered Stage Anchored Directly Over the River Waterline (bridge legs submerged underwater!) */}
          {part1SkyMounted && (
            <div
              ref={part1StageRef}
              className={`fixed inset-x-0 bottom-[calc(var(--river-h)*0.695)] z-20 mx-auto h-[clamp(160px,36dvh,640px)] w-full max-w-[var(--stage-w)] select-none ${
                !isReuniting ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
              }`}
            >
              {/* Layer 1 (z-[8], behind couple): Connected Garden Land & Roads + Bridge Planks & Far Rail */}
              <div
                ref={bridgeBackWrapRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[8] will-change-[opacity]"
              >
                <GardenBridgeBack />
              </div>

              {/* Layer 1.5 (z-[10], behind couple): Blooming Rose Archway rising above bridge midpoint */}
              <div
                ref={archWrapRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[10] will-change-[opacity]"
              >
                <BridgeFloralArch
                  progressRef={progressValueRef}
                  progressSubscribersRef={progressSubscribersRef}
                />
              </div>

              {/* Layer 2 (z-[11], on plank walkway behind couple's feet): Blooming Path */}
              <div
                ref={bloomingPathWrapRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[11] will-change-[opacity]"
              >
                <BloomingPath
                  progressRef={progressValueRef}
                  progressSubscribersRef={progressSubscribersRef}
                  fadeOutOpacity={1}
                />
              </div>

              {/* GROOM (Left -> Center, behind bridge front rail, feet resting right on bridge walkway) */}
              <div
                ref={groomBoxRef}
                className="absolute bottom-[calc(var(--bridge-h)*0.40)] left-0 flex items-end will-change-[opacity,transform]"
                style={{
                  opacity: isReuniting ? undefined : 1,
                  transform: isReuniting ? undefined : `translate3d(${groomX}px, 0, 0)`,
                  zIndex: 12,
                }}
              >
                <RunnerMotionSlot
                  role="groom"
                  motionRef={runnerMotionRef}
                  subscribersRef={runnerSubscribersRef}
                  isReuniting={isReuniting}
                  speechBubble={groomSpeech}
                  onTap={() => triggerCharacterReaction('groom')}
                />
              </div>

              {/* BRIDE (Right -> Center, behind bridge front rail, feet resting right on bridge walkway) */}
              <div
                ref={brideBoxRef}
                className="absolute bottom-[calc(var(--bridge-h)*0.40)] right-0 flex items-end will-change-[opacity,transform]"
                style={{
                  opacity: isReuniting ? undefined : 1,
                  transform: isReuniting ? undefined : `translate3d(${brideX}px, 0, 0)`,
                  zIndex: 13,
                }}
              >
                <RunnerMotionSlot
                  role="bride"
                  motionRef={runnerMotionRef}
                  subscribersRef={runnerSubscribersRef}
                  phaseOffset={0.45}
                  isReuniting={isReuniting}
                  speechBubble={brideSpeech}
                  onTap={() => triggerCharacterReaction('bride')}
                />
              </div>

              {/* Layer 3 (z-[14], in FRONT of couple): Front Railing, Curb, Submerged Pilings & Ripples */}
              <div
                ref={bridgeFrontWrapRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[14] will-change-[opacity]"
              >
                <GardenBridgeFront />
              </div>
            </div>
          )}

          {/* Unified Part 2 Center Stage: Spotlights, Names, Heart Aura & Hugging Couple */}
          <div
            ref={stageRef}
            className="relative mx-auto h-[clamp(260px,54dvh,780px)] w-full max-w-[var(--stage-w)]"
          >

            {/* Center Glowing Heart & Warm Aura (100% rAF lerped, fades off when Lights Off) */}
            <div
              ref={heartAuraWrapRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-9 sm:bottom-11 2xl:bottom-14 z-10 -translate-x-1/2 will-change-[opacity]"
              style={{ opacity: isReuniting ? undefined : part1Aura }}
            >
              <div
                className={`flex h-56 w-56 sm:h-80 sm:w-80 2xl:h-[420px] 2xl:w-[420px] items-center justify-center bg-[radial-gradient(closest-side,rgba(255,214,221,0.9)_0%,rgba(235,215,190,0.45)_52%,rgba(235,215,190,0.12)_78%,transparent_100%)] transition-opacity duration-700 ${
                  lightsOff ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <div
                  ref={centerHeartWrapRef}
                  style={{ opacity: isReuniting ? undefined : 0, transform: isReuniting ? undefined : 'scale(0.75)' }}
                  className="will-change-[opacity,transform]"
                >
                  <Heart className="h-16 w-16 sm:h-20 sm:w-20 2xl:h-24 2xl:w-24 fill-[#C93B5B]/85 text-[#C93B5B]" />
                </div>
              </div>
            </div>

            {/* ================= GROOM / BRIDE / FRONT RAILING MOVED TO part1StageRef ABOVE ================= */}

            {/* ================= TOP "Rafid ♥ Dilruba" REVEAL CREST ABOVE HUGGING COUPLE ================= */}
            <div
              ref={crestWrapRef}
              aria-hidden={!isReuniting}
              style={{
                opacity: isReuniting ? undefined : 0,
                transform: isReuniting ? undefined : 'translate3d(0, 12px, 0) scale(0.93)',
              }}
              className="pointer-events-none absolute inset-x-0 top-6 sm:top-10 md:top-12 2xl:top-14 z-30 mx-auto flex w-full max-w-xl xl:max-w-2xl 2xl:max-w-3xl flex-col items-center justify-center px-3 sm:px-4 text-center will-change-[opacity,transform]"
            >
              {/* 1fr - auto - 1fr locks Heart dead-center; optical tracking balances Rafid (5) vs Dilruba (7) */}
              <div
                data-lantern-avoid="true"
                className="relative grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4"
              >
                <span
                  className={`font-serif italic text-right text-[clamp(1.75rem,3.8vw,4.35rem)] leading-[1.1] font-semibold tracking-[0.1em] sm:tracking-[0.15em] mr-[-0.08em] sm:mr-[-0.11em] transition-colors duration-700 ${
                    lightsOff
                      ? 'text-[#FFF4E4] [text-shadow:0_2px_12px_rgba(12,4,14,0.95),0_0_18px_rgba(255,214,170,0.22)]'
                      : 'text-[#5E1128] [text-shadow:0_1px_1px_rgba(255,255,255,0.95),0_2px_10px_rgba(255,250,245,0.88)]'
                  }`}
                >
                  Rafid
                </span>

                <span className="relative inline-flex items-center justify-center px-0.5 pt-0.5">
                  <Heart
                    aria-label="loves"
                    className={`relative h-4 w-4 sm:h-6 sm:w-6 2xl:h-7 2xl:w-7 transition-colors duration-700 ${
                      lightsOff
                        ? 'fill-[#F06D8A] text-[#F06D8A] drop-shadow-[0_2px_8px_rgba(12,4,14,0.9)]'
                        : 'fill-[#9E1F3F] text-[#9E1F3F] drop-shadow-[0_1px_3px_rgba(255,255,255,0.9)]'
                    }`}
                  />
                </span>

                <span
                  className={`font-serif italic text-left text-[clamp(1.75rem,3.8vw,4.35rem)] leading-[1.1] font-semibold tracking-[0.02em] sm:tracking-[0.03em] transition-colors duration-700 ${
                    lightsOff
                      ? 'text-[#FFF4E4] [text-shadow:0_2px_12px_rgba(12,4,14,0.95),0_0_18px_rgba(255,214,170,0.22)]'
                      : 'text-[#5E1128] [text-shadow:0_1px_1px_rgba(255,255,255,0.95),0_2px_10px_rgba(255,250,245,0.88)]'
                  }`}
                >
                  Dilruba
                </span>
              </div>

              {/* Delicate centered champagne underline flourish */}
              <div
                aria-hidden="true"
                className="relative mt-1 sm:mt-1.5 flex w-40 sm:w-60 2xl:w-80 items-center justify-center gap-2"
              >
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C99870]/90" />
                <span className="h-1.5 w-1.5 rotate-45 bg-[#C99870]" />
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C99870]/90" />
              </div>
            </div>

            {/* ================= FINAL ORIGINAL HUGGING ILLUSTRATION (100% rAF lerp) ================= */}
            <div
              ref={huggingLayerRef}
              className="pointer-events-none absolute inset-x-0 bottom-0 sm:-bottom-1 z-20 flex items-end justify-center origin-[50%_82%] will-change-[opacity,transform]"
              style={
                isReuniting
                  ? undefined
                  : {
                      opacity: 0,
                      transform: 'translate3d(0, 8px, 0) scale(0.9)',
                    }
              }
            >
              <div className="relative flex flex-col items-center">
                {/* Overlapping Stage Floor Light Hot Spots directly beneath Couple's Feet (active in Lights Off mode) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 flex justify-center transition-opacity duration-700 ${
                    lightsOff ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div className="pointer-events-none absolute bottom-3 sm:bottom-4 md:bottom-5 left-1/2 mix-blend-screen">
                    <div className="absolute bottom-0 left-0 h-16 w-60 sm:h-20 sm:w-76 -translate-x-[62%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,244,216,0.34)_0%,rgba(255,222,176,0.14)_52%,transparent_80%)] blur-md" />
                    <div className="absolute bottom-0 left-0 h-16 w-60 sm:h-20 sm:w-76 -translate-x-[38%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,244,216,0.34)_0%,rgba(255,222,176,0.14)_52%,transparent_80%)] blur-md" />
                    <div className="absolute -bottom-0.5 left-0 h-18 w-52 sm:h-22 sm:w-68 -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,252,238,0.66)_0%,rgba(255,232,196,0.26)_48%,transparent_78%)] blur-sm" />
                  </div>
                </div>

                {/* Elevated Grounded Contact Shadow tracking Couple's Slow-Dance Sway */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-[5.5%] sm:bottom-[6%] left-1/2 z-[9] -translate-x-1/2 transition-opacity duration-700 ${
                    lightsOff ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div className="animate-couple-shadow h-5 w-36 sm:h-6 sm:w-48 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.78)_0%,rgba(0,0,0,0.38)_50%,transparent_78%)] will-change-transform" />
                </div>

                {/* Intensified Backlit "Fog Light" Bloom behind Hugging Couple (closest-side feathering, zero harsh circular edges) */}
                <div
                  ref={huggingBloomWrapRef}
                  aria-hidden="true"
                  style={{
                    opacity: isReuniting ? undefined : 0,
                    transform: isReuniting ? undefined : 'scale(0.82)',
                  }}
                  className="pointer-events-none absolute left-1/2 top-[48%] z-0 h-[clamp(300px,46vw,920px)] w-[clamp(300px,46vw,920px)] -translate-x-1/2 -translate-y-1/2 will-change-[opacity,transform]"
                >
                  <div
                    className={`relative h-full w-full transition-opacity duration-700 ${
                      lightsOff ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <div className="animate-reunion-halo absolute inset-0 bg-[radial-gradient(closest-side,rgba(255,251,240,0.88)_0%,rgba(255,232,204,0.6)_30%,rgba(246,196,208,0.26)_56%,rgba(252,226,216,0.07)_80%,transparent_100%)]" />
                    <div
                      className="absolute inset-0 opacity-50"
                      style={{
                        background:
                          'repeating-conic-gradient(from 0deg, rgba(255,248,230,0.72) 0deg 14deg, transparent 14deg 30deg)',
                        maskImage:
                          'radial-gradient(closest-side, rgba(0,0,0,0.95) 14%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,0.1) 76%, transparent 100%)',
                        WebkitMaskImage:
                          'radial-gradient(closest-side, rgba(0,0,0,0.95) 14%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,0.1) 76%, transparent 100%)',
                      }}
                    />
                    <div className="absolute left-1/2 top-[45%] h-64 w-64 sm:h-96 sm:w-96 2xl:h-[520px] 2xl:w-[520px] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(255,253,248,0.92)_0%,rgba(255,248,235,0.48)_42%,rgba(255,245,230,0.12)_74%,transparent_100%)]" />
                    <div className="absolute left-1/2 bottom-0 h-32 w-72 sm:h-48 sm:w-[440px] 2xl:h-64 2xl:w-[600px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(255,248,232,0.74)_0%,rgba(255,232,208,0.32)_48%,rgba(255,232,208,0.08)_78%,transparent_100%)]" />
                  </div>
                </div>

                {/* Hugging Couple with gentle, smooth slow-dance sway (interactive in Part 2!) */}
                <div className="animate-couple-dance relative z-10 will-change-transform">
                  {reunionNote && (
                    <div
                      key={reunionNoteKey}
                      role="status"
                      className={`animate-reunion-note pointer-events-none absolute bottom-[calc(100%+10px)] sm:bottom-[calc(100%+12px)] left-1/2 z-30 flex max-w-[88vw] items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border px-3.5 sm:px-4.5 py-1.5 font-serif text-xs sm:text-sm 2xl:text-base italic backdrop-blur-md ${
                        lightsOff
                          ? 'border-[#F3D5A6]/65 bg-gradient-to-r from-[#2D1426]/92 via-[#3C1B32]/92 to-[#2D1426]/92 text-[#FFF4E4] shadow-[0_10px_28px_-4px_rgba(243,213,166,0.45),0_0_18px_rgba(242,155,176,0.28)]'
                          : 'border-[#D8A878]/85 bg-gradient-to-r from-[#FFF9F2]/94 via-white/96 to-[#FFF6EC]/94 text-[#7A1C38] shadow-[0_10px_28px_-6px_rgba(122,28,56,0.32),0_0_20px_rgba(232,188,122,0.38)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="animate-reunion-note-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                      />
                      <Sparkles
                        aria-hidden="true"
                        className={`relative z-10 h-3 w-3 shrink-0 ${
                          lightsOff ? 'text-[#F3D5A6]' : 'text-[#C8894B]'
                        }`}
                      />
                      <span className="relative z-10 truncate">{reunionNote}</span>
                      <Sparkles
                        aria-hidden="true"
                        className={`relative z-10 h-3 w-3 shrink-0 ${
                          lightsOff ? 'text-[#F3D5A6]' : 'text-[#C8894B]'
                        }`}
                      />
                    </div>
                  )}

                  {!huggingImgError ? (
                    <button
                      type="button"
                      tabIndex={isReuniting ? 0 : -1}
                      onClick={(e) => {
                        if (!isReuniting) return;
                        e.stopPropagation();
                        handleTapHuggingCouple();
                      }}
                      aria-label="Tap Rafid and Dilruba to view a sweet note"
                      className={`relative block border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B1E3F] ${
                        isReuniting ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
                      }`}
                    >
                      <img
                        src={HUGGING_COUPLE_SRC}
                        alt="Rafid and Dilruba warmly hugging together"
                        referrerPolicy="no-referrer"
                        decoding="sync"
                        fetchPriority="high"
                        onError={() => setHuggingImgError(true)}
                        className={`h-[clamp(155px,35dvh,500px)] w-auto object-contain transition-[filter] duration-700 ${
                          lightsOff
                            ? 'brightness-[1.06] contrast-[1.04] drop-shadow-[0_14px_22px_rgba(0,0,0,0.84)]'
                            : 'drop-shadow-[0_12px_20px_rgba(122,28,56,0.2)]'
                        }`}
                        draggable={false}
                      />
                    </button>
                  ) : (
                    <div className="flex h-[clamp(155px,35dvh,500px)] w-[clamp(140px,28dvh,380px)] flex-col items-center justify-center rounded-3xl border border-[#D8B48A]/60 bg-[#FFFDF9] p-6 text-center shadow-lg">
                      <Heart className="h-12 w-12 fill-[#A6264B] text-[#A6264B]" />
                      <p className="mt-3 font-serif text-2xl font-semibold text-[#7A1C38]">
                        Together Forever
                      </p>
                    </div>
                  )}
                </div>

                {/* Subtle slow-dance rose petal ring swirling occasionally around the couple's feet */}
                <DancePetalSwirl active={showAnnouncementSlot} lightsOff={lightsOff} />
              </div>
            </div>

            {/* Clean Part 2 Ambient Stardust & Petal Trail */}
            <Part2RomanticItems active={showAnnouncementSlot} />
          </div>

          {/* Part 1 Compact Transparent CTA positioned at the river semi-bottom */}
          {!showAnnouncementSlot && (
            <div
              ref={controlsFadeRef}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') {
                  isRiverHoveredRef.current = true;
                  clearRiverHintTimer();
                  setRiverHintVisible(true);
                }
              }}
              onPointerLeave={() => {
                isRiverHoveredRef.current = false;
                scheduleRiverHintHide(900);
              }}
              className="pointer-events-none fixed inset-x-0 bottom-[clamp(24px,5.2dvh,76px)] z-30 mx-auto flex w-fit justify-center will-change-[opacity,transform]"
            >
              <div
                className={`transition-all duration-500 ease-out ${
                  heartCtaVisible
                    ? 'pointer-events-auto opacity-60 hover:opacity-80 scale-100'
                    : 'pointer-events-none opacity-0 scale-95'
                }`}
              >
                <HeartButton
                  isHolding={isHolding}
                  onPressStart={handlePressStart}
                  onPressEnd={handlePressEnd}
                  onKeyTap={applyTapImpulse}
                />
              </div>
            </div>
          )}

          {/* Lower Centered Area: Part 2 Announcement card slides in smoothly on reunion */}
          <div className="relative mt-4 flex w-full flex-col items-center justify-start">
            {showAnnouncementSlot && (
              <div
                ref={announcementWrapRef}
                className="w-full will-change-[opacity,transform]"
              >
                <WeddingAnnouncement
                  isInteractive={announcementInteractive}
                  onReplay={handleReplay}
                  wishes={sharedWishes}
                  guests={guests}
                  currentGuestProfile={currentGuestProfile}
                  user={user}
                  authReady={authReady}
                  onSendWish={handleSendWish}
                  onOpenTvMode={() => setTvModeOpen(true)}
                  onPreviewKeepsake={handlePreviewKeepsake}
                  onLaunchSkyLantern={handleLaunchSkyLantern}
                  onDeleteWish={handleDeleteWish}
                  onDeleteGuest={handleDeleteGuest}
                  onImportLegacyBlessings={handleImportLegacyBlessings}
                  onSignIn={handleSignIn}
                  onSignInRedirect={handleSignInWithRedirect}
                  onSignOut={handleSignOut}
                  redirectAuthNote={redirectAuthNote}
                  sharedAlbumUrl={sharedAlbumUrl}
                  onSaveSharedAlbumUrl={handleSaveSharedAlbumUrl}
                  onClearSharedAlbumUrl={handleClearSharedAlbumUrl}
                  photos={photos}
                  photosLoaded={photosLoaded}
                  hasMorePhotos={hasMorePhotos}
                  onLoadMorePhotos={handleLoadMorePhotos}
                  onUploadPhoto={handleUploadPhoto}
                  onReactPhoto={handleReactPhoto}
                  onDeletePhoto={handleDeletePhoto}
                  onRequestDeletePhoto={handleRequestDeletePhoto}
                  onDismissDeleteRequest={handleDismissDeleteRequest}
                  onSavePhotoAiMeta={handleSavePhotoAiMeta}
                  onSignInForPhoto={handleSignInForPhoto}
                  driveConnected={driveConnected}
                  driveBridgeConfigured={driveBridgeConfigured}
                  driveAccountEmail={driveAccountEmail}
                  driveFolderUrl={driveFolderUrl}
                  driveBackupStatus={driveBackupStatus}
                  driveAutoSync={driveAutoSync}
                  onToggleDriveAutoSync={setDriveAutoSync}
                  onConnectDrive={handleConnectGoogleDrive}
                  onDisconnectDrive={handleDisconnectGoogleDrive}
                  onBackupPhotosToDrive={handleBackupPhotosToDrive}
                  onTestDriveBridge={handleTestDriveBridge}
                  onSyncDriveBridgeLinks={handleSyncDriveBridgeLinks}
                />
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 2-Second Blessing Sent Confirmation Popup */}
      {blessingSentPopup && (
        <div
          key={blessingSentPopup.key}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 sm:bottom-8 left-1/2 z-50 -translate-x-1/2"
        >
          <div
            className={`flex items-center gap-2 rounded-full border px-5 py-2.5 shadow-[0_14px_34px_-6px_rgba(122,28,56,0.34)] backdrop-blur-md transition-all duration-200 ${
              lightsOff
                ? 'border-[#F3D5A6]/70 bg-[#2D1426]/95 text-[#FFF4E4]'
                : 'border-[#D8B48A]/85 bg-gradient-to-r from-[#FFFDF9]/96 via-[#FFF6EC]/96 to-[#FFFDF9]/96 text-[#7A1C38]'
            }`}
          >
            <Sparkles
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 ${lightsOff ? 'text-[#F3D5A6]' : 'text-[#A6264B]'}`}
            />
            <span className="font-serif text-base sm:text-lg font-semibold whitespace-nowrap">
              {blessingSentPopup.text}
            </span>
            <Heart
              aria-hidden="true"
              className={`h-3.5 w-3.5 shrink-0 ${
                lightsOff ? 'fill-[#F06D8A] text-[#F06D8A]' : 'fill-[#A6264B] text-[#A6264B]'
              }`}
            />
          </div>
        </div>
      )}

      {/* Celebratory Rising Sky Lantern & Shareable Keepsake Modal */}
      <SkyLanternLaunch
        request={skyLaunchRequest}
        lightsOff={lightsOff}
        onComplete={handleCompleteSkyLantern}
      />
      <BlessingKeepsakeModal
        blessing={activeKeepsake}
        onClose={handleCloseKeepsake}
        onLaunchLantern={handleLaunchSkyLantern}
      />
      <VenueTvModeModal
        open={tvModeOpen}
        photos={photos}
        wishes={sharedWishes}
        onClose={() => setTvModeOpen(false)}
      />

      {/* Pre-mounted background music tracks for fastest autoplay & mobile unlock */}
      <audio
        ref={part1AudioRef}
        src={PART1_MUSIC_SRC}
        autoPlay
        loop
        playsInline
        preload="auto"
        className="hidden"
      />
      <audio
        ref={reunionAudioRef}
        src={REUNION_MUSIC_SRC}
        loop
        playsInline
        preload="auto"
        className="hidden"
      />
    </div>
  );
}
