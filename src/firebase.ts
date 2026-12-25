import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const ADMIN_EMAIL = 'raaafeid@gmail.com';
export const BLESSING_MAX_TEXT_LENGTH = 500;
export const BLESSING_MAX_SENDER_LENGTH = 24;
export const BLESSING_COLOR_COUNT = 6;
export const BLESSING_AUDIO_MIN_DATA_LENGTH = 100;
export const BLESSING_AUDIO_MAX_DATA_LENGTH = 240000;
export const BLESSING_AUDIO_MAX_DURATION_SEC = 60;
export const BLESSING_AUDIO_MIME_PATTERN =
  /^(audio\/webm|audio\/mp4|audio\/ogg|audio\/mpeg)$/;
export const BLESSING_AUDIO_DATA_PREFIXES = [
  'data:audio/webm;base64,',
  'data:audio/mp4;base64,',
  'data:audio/ogg;base64,',
  'data:audio/mpeg;base64,',
] as const;
export const GUEST_MAX_NAME_LENGTH = 60;
export const GUEST_MAX_EMAIL_LENGTH = 120;
export const GUEST_MAX_PHONE_LENGTH = 24;
export const GUEST_PHONE_PATTERN = /^[0-9+\-()\s.]{1,24}$/;
export const PHOTO_WALL_MIN_URL_LENGTH = 12;
export const PHOTO_WALL_MAX_URL_LENGTH = 400;
export const PHOTO_WALL_URL_PATTERN = /^https:\/\/[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}(\/.*)?$/;
export const RECEPTION_PHOTO_MAX_DATA_LENGTH = 240000;
export const RECEPTION_PHOTO_MIN_DATA_LENGTH = 100;
export const RECEPTION_PHOTO_MAX_CAPTION_LENGTH = 100;
export const RECEPTION_PHOTO_MAX_NAME_LENGTH = 40;
export const RECEPTION_PHOTO_MAX_REASON_LENGTH = 160;
export const RECEPTION_PHOTO_DRIVE_FILE_ID_MIN_LENGTH = 10;
export const RECEPTION_PHOTO_DRIVE_FILE_ID_MAX_LENGTH = 100;
export const RECEPTION_PHOTO_DRIVE_FILE_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const RECEPTION_PHOTO_DRIVE_URL_MIN_LENGTH = 25;
export const RECEPTION_PHOTO_DRIVE_URL_MAX_LENGTH = 260;
export const RECEPTION_PHOTO_DRIVE_URL_PATTERN =
  /^https:\/\/drive\.google\.com\/[a-zA-Z0-9_\-/?=&%.]+$/;
export const RECEPTION_PHOTO_DATA_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
] as const;
export const RECEPTION_PHOTO_AI_MOMENT_PATTERN =
  /^(couple|ceremony|family|celebration|details|candid)$/;
export const RECEPTION_PHOTO_AI_TITLE_MAX_LENGTH = 72;
export const RECEPTION_PHOTO_AI_MOOD_MAX_LENGTH = 24;
export const RECEPTION_PHOTO_AI_DESC_MAX_LENGTH = 240;
export const RECEPTION_MEDIA_TYPE_PATTERN = /^(image|video)$/;
export const RECEPTION_VIDEO_MIME_PATTERN =
  /^(video\/mp4|video\/webm|video\/quicktime|video\/x-m4v|video\/3gpp|video\/ogg)$/;
export const RECEPTION_VIDEO_MAX_DURATION_SEC = 600;

export const PREFERRED_DRIVE_EMAIL = 'Dilrubarafid@gmail.com';
export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    hint?: string;
    callback: (response: GisTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GisTokenClient;
  hasGrantedAllScopes?: (response: GisTokenResponse, ...scopes: string[]) => boolean;
  revoke?: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Short-lived, tab-scoped Google Drive session (survives page reloads until ~1 hr expiry;
// never persisted in localStorage, cleared immediately on sign-out, disconnect, or account switch)
const DRIVE_SESSION_STORAGE_KEY = 'rd_admin_drive_session_v1';

interface StoredDriveSession {
  token: string;
  ownerUid: string;
  expiresAt: number;
  email?: string | null;
  folderId?: string | null;
  folderUrl?: string | null;
}

let driveAccessToken: string | null = null;
let driveAccessTokenOwnerUid: string | null = null;
let driveAccessTokenExpiresAt = 0;
let driveSessionMeta: {
  email: string | null;
  folderId: string | null;
  folderUrl: string | null;
} = { email: null, folderId: null, folderUrl: null };
const driveTokenListeners = new Set<(connected: boolean) => void>();
let gisLoadPromise: Promise<void> | null = null;

function readStoredDriveSession(): StoredDriveSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DRIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDriveSession>;
    if (
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      typeof parsed.ownerUid !== 'string' ||
      !parsed.ownerUid ||
      typeof parsed.expiresAt !== 'number' ||
      Date.now() >= parsed.expiresAt
    ) {
      window.sessionStorage.removeItem(DRIVE_SESSION_STORAGE_KEY);
      return null;
    }
    return {
      token: parsed.token,
      ownerUid: parsed.ownerUid,
      expiresAt: parsed.expiresAt,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      folderId: typeof parsed.folderId === 'string' ? parsed.folderId : null,
      folderUrl: typeof parsed.folderUrl === 'string' ? parsed.folderUrl : null,
    };
  } catch {
    return null;
  }
}

function writeStoredDriveSession(): void {
  if (typeof window === 'undefined') return;
  try {
    if (!driveAccessToken || !driveAccessTokenOwnerUid || Date.now() >= driveAccessTokenExpiresAt) {
      window.sessionStorage.removeItem(DRIVE_SESSION_STORAGE_KEY);
      return;
    }
    const payload: StoredDriveSession = {
      token: driveAccessToken,
      ownerUid: driveAccessTokenOwnerUid,
      expiresAt: driveAccessTokenExpiresAt,
      email: driveSessionMeta.email,
      folderId: driveSessionMeta.folderId,
      folderUrl: driveSessionMeta.folderUrl,
    };
    window.sessionStorage.setItem(DRIVE_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy-mode errors
  }
}

// Rehydrate active tab session immediately on reload
const initialDriveSession = readStoredDriveSession();
if (initialDriveSession) {
  driveAccessToken = initialDriveSession.token;
  driveAccessTokenOwnerUid = initialDriveSession.ownerUid;
  driveAccessTokenExpiresAt = initialDriveSession.expiresAt;
  driveSessionMeta = {
    email: initialDriveSession.email ?? null,
    folderId: initialDriveSession.folderId ?? null,
    folderUrl: initialDriveSession.folderUrl ?? null,
  };
}

function setDriveAccessToken(
  token: string | null,
  ownerUid: string | null,
  expiresInSeconds?: number
): void {
  driveAccessToken = token;
  driveAccessTokenOwnerUid = token ? ownerUid : null;
  driveAccessTokenExpiresAt =
    token && typeof expiresInSeconds === 'number' && expiresInSeconds > 0
      ? Date.now() + Math.max(60, expiresInSeconds - 60) * 1000
      : token
      ? Date.now() + 55 * 60 * 1000
      : 0;
  if (!token) {
    driveSessionMeta = { email: null, folderId: null, folderUrl: null };
  }
  writeStoredDriveSession();
  const connected = Boolean(token);
  driveTokenListeners.forEach((listener) => listener(connected));
}

export function setGoogleDriveSessionMetadata(meta: {
  email?: string | null;
  folderId?: string | null;
  folderUrl?: string | null;
}): void {
  if (!driveAccessToken) return;
  driveSessionMeta = {
    email: meta.email !== undefined ? meta.email : driveSessionMeta.email,
    folderId: meta.folderId !== undefined ? meta.folderId : driveSessionMeta.folderId,
    folderUrl: meta.folderUrl !== undefined ? meta.folderUrl : driveSessionMeta.folderUrl,
  };
  writeStoredDriveSession();
}

export function getGoogleDriveSessionMetadata(): {
  email: string | null;
  folderId: string | null;
  folderUrl: string | null;
} {
  if (!getGoogleDriveAccessToken()) {
    return { email: null, folderId: null, folderUrl: null };
  }
  return { ...driveSessionMeta };
}

export function getGoogleDriveAccessToken(): string | null {
  if (!driveAccessToken) return null;
  if (driveAccessTokenExpiresAt > 0 && Date.now() >= driveAccessTokenExpiresAt) {
    setDriveAccessToken(null, null);
    return null;
  }
  if (
    auth.currentUser &&
    driveAccessTokenOwnerUid &&
    auth.currentUser.uid !== driveAccessTokenOwnerUid
  ) {
    setDriveAccessToken(null, null);
    return null;
  }
  return driveAccessToken;
}

export function clearGoogleDriveAccessToken(): void {
  setDriveAccessToken(null, null);
}

export function disconnectGoogleDrive(): void {
  const token = driveAccessToken;
  setDriveAccessToken(null, null);
  try {
    if (token && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(token, () => {});
    }
  } catch {
    // Ignore revoke errors on disconnect
  }
}

export function isGoogleDriveConnected(): boolean {
  return Boolean(getGoogleDriveAccessToken());
}

export function subscribeGoogleDriveConnection(
  listener: (connected: boolean) => void
): () => void {
  driveTokenListeners.add(listener);
  return () => {
    driveTokenListeners.delete(listener);
  };
}

// Clear tab Drive token whenever the Firebase user signs out, switches accounts, or is not the admin
onAuthStateChanged(auth, (currentUser) => {
  if (
    !currentUser ||
    currentUser.email !== ADMIN_EMAIL ||
    (driveAccessTokenOwnerUid && currentUser.uid !== driveAccessTokenOwnerUid)
  ) {
    if (driveAccessToken) {
      setDriveAccessToken(null, null);
    }
  }
});

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Drive sign-in requires a browser window.'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null;
          reject(new Error('Could not load Google sign-in script. Check your connection or ad blocker.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google sign-in script. Check your connection or ad blocker.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export function preloadGoogleIdentityScript(): void {
  if (typeof window === 'undefined') return;
  if (window.google?.accounts?.oauth2?.initTokenClient) return;
  void loadGoogleIdentityScript().catch(() => {});
}

export function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobi/i.test(ua)) {
    return true;
  }
  return /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|FBIOS|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat|LinkedInApp|Twitter|BytedanceWebview|musical_ly|TikTok|; wv\)/i.test(
    ua
  );
}

export function getSafeCurrentPageUrl(): string {
  if (typeof window === 'undefined') return '#';
  try {
    const parsed = new URL(window.location.href);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Fallback below
  }
  return '#';
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  await credential.user.getIdToken();
  return credential.user;
}

/**
 * Connects ANY chosen Google account solely for Google Drive storage,
 * without changing or signing out of the current Firebase Admin session.
 */
export async function connectGoogleDrive(options?: {
  forceConsent?: boolean;
  hint?: string;
}): Promise<{ accessToken: string }> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) {
    throw new Error('Google Drive client configuration is missing.');
  }
  if (isInAppBrowser()) {
    throw new Error(
      'In-app browsers (WhatsApp, Messenger, Instagram) block Google Drive popups. Tap the menu and choose "Open in Safari" or "Open in Chrome".'
    );
  }
  // Only await script loading when not yet ready; when preloaded, run
  // requestAccessToken() synchronously in the tap gesture so mobile Safari/Chrome allow it.
  if (!window.google?.accounts?.oauth2?.initTokenClient) {
    await loadGoogleIdentityScript();
  }
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google sign-in is unavailable in this browser.');
  }

  const prompt = options?.forceConsent ? 'select_account consent' : 'select_account';
  const hint = options?.hint ?? PREFERRED_DRIVE_EMAIL;

  const result = await new Promise<{ token: string; expiresIn?: number }>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_DRIVE_FILE_SCOPE,
      prompt,
      hint,
      callback: (response) => {
        if (response.error) {
          reject(
            new Error(
              response.error_description || 'Google Drive permission was cancelled or declined.'
            )
          );
          return;
        }
        if (!response.access_token) {
          reject(new Error('Google Drive permission was not granted.'));
          return;
        }
        const scopeGranted = oauth2.hasGrantedAllScopes
          ? oauth2.hasGrantedAllScopes(response, GOOGLE_DRIVE_FILE_SCOPE)
          : !response.scope || response.scope.includes(GOOGLE_DRIVE_FILE_SCOPE);
        if (!scopeGranted) {
          reject(
            new Error(
              'Google Drive checkbox was left unchecked. Reconnect and tick the permission box to allow uploading photos.'
            )
          );
          return;
        }
        resolve({ token: response.access_token, expiresIn: response.expires_in });
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Google account popup was closed before completing.'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error(
              isMobileDevice()
                ? 'Your phone browser blocked the Google popup. Allow popups for this site (Settings → Safari/Chrome) and tap again.'
                : 'Popup was blocked. Please allow popups or open the invitation in a new tab.'
            )
          );
        } else {
          reject(new Error(err?.message || 'Could not connect Google Drive right now.'));
        }
      },
    });
    tokenClient.requestAccessToken({ prompt, hint });
  });

  setDriveAccessToken(result.token, auth.currentUser?.uid ?? null, result.expiresIn);
  return { accessToken: result.token };
}

export async function signInWithGoogleRedirect(): Promise<never> {
  await signInWithRedirect(auth, googleProvider);
  // Navigation replaces the page; return a never-resolving promise until redirect completes
  return new Promise<never>(() => {});
}

export async function resolveGoogleRedirectResult(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  if (result?.user) {
    await result.user.getIdToken();
    return result.user;
  }
  await auth.authStateReady();
  return null;
}

export async function signOutUser(): Promise<void> {
  disconnectGoogleDrive();
  await signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
