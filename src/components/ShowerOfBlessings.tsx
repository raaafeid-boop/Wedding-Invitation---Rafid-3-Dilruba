import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Flame,
  LogIn,
  LogOut,
  Mail,
  Phone,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  BLESSING_MAX_SENDER_LENGTH,
  BLESSING_MAX_TEXT_LENGTH,
  GUEST_MAX_PHONE_LENGTH,
  GUEST_PHONE_PATTERN,
  isEmbeddedIframe,
  isInAppBrowser,
  isMobileDevice,
} from '../firebase';
import { LEGACY_BLESSINGS } from '../data/legacyBlessings';
import { primeWebAudio } from '../utils/sound';
import { type SentBlessingReceipt } from '../utils/lanternThemes';

export interface SharedBlessing {
  id: string;
  text: string;
  sender?: string;
  colorIndex: number;
  createdAtMs: number;
  heartCount?: number;
  lastHeartAtMs?: number;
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
  onSendWish: (text: string, sender: string, phone?: string) => Promise<SentBlessingReceipt | void>;
  onPreviewKeepsake: (blessing: SentBlessingReceipt) => void;
  onLaunchSkyLantern: (blessing: SentBlessingReceipt) => void;
  onDeleteWish: (blessingId: string) => Promise<void>;
  onDeleteGuest: (guestId: string) => Promise<void>;
  onImportLegacyBlessings: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignInRedirect: () => Promise<void>;
  onSignOut: () => Promise<void>;
  redirectAuthNote?: string | null;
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
}) => {
  const [senderName, setSenderName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [wishText, setWishText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [importingLegacy, setImportingLegacy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingGuestId, setDeletingGuestId] = useState<string | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [showNewTabHint, setShowNewTabHint] = useState(false);
  const [showRedirectOption, setShowRedirectOption] = useState(false);
  const [nameRequiredError, setNameRequiredError] = useState(false);
  const [lastSentBlessing, setLastSentBlessing] = useState<SentBlessingReceipt | null>(null);

  const isAdmin = Boolean(
    user?.emailVerified && user.email === ADMIN_EMAIL
  );
  const missingLegacyCount = isAdmin
    ? LEGACY_BLESSINGS.filter((item) => !wishes.some((w) => w.id === item.id)).length
    : 0;

  const prefilledUidRef = React.useRef<string | null>(null);
  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const inIframe = isEmbeddedIframe();
  const isMobile = isMobileDevice();
  const inAppWebView = isInAppBrowser();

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

  // Pre-fill name & optional phone from saved guest document once per signed-in user (never pre-fill from raw email prefix)
  useEffect(() => {
    if (!user) {
      prefilledUidRef.current = null;
      setPhoneNumber('');
      return;
    }
    setSigningIn(false);
    setShowRedirectOption(false);
    setShowNewTabHint(false);
    if (currentGuestProfile && prefilledUidRef.current !== user.uid) {
      prefilledUidRef.current = user.uid;
      const emailPrefix = user.email?.split('@')[0] ?? '';
      if (currentGuestProfile.name && currentGuestProfile.name !== emailPrefix) {
        setSenderName((prev) => prev || currentGuestProfile.name);
        setNameRequiredError(false);
      }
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

  const submitWish = async (rawText: string, clearInput = false) => {
    if (submitting || signingIn) return;

    const cleanSender = senderName.trim().slice(0, BLESSING_MAX_SENDER_LENGTH);
    if (!cleanSender) {
      setNameRequiredError(true);
      setStatusNote('Please enter your name before sending a blessing.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      nameInputRef.current?.focus();
      return;
    }

    const cleanText = rawText.trim().slice(0, BLESSING_MAX_TEXT_LENGTH);
    if (!cleanText) return;

    const cleanPhone = phoneNumber.trim().slice(0, GUEST_MAX_PHONE_LENGTH);

    if (cleanPhone && !GUEST_PHONE_PATTERN.test(cleanPhone)) {
      setStatusNote('Phone number can only include numbers, +, -, (), spaces, and dots.');
      setShowNewTabHint(false);
      setShowRedirectOption(false);
      return;
    }

    primeWebAudio();
    setNameRequiredError(false);
    setSubmitting(true);
    setStatusNote(null);
    setShowNewTabHint(false);
    setShowRedirectOption(false);

    try {
      const receipt = await onSendWish(cleanText, cleanSender, cleanPhone);
      if (clearInput) {
        setWishText('');
      }
      if (receipt) {
        setLastSentBlessing(receipt);
        onLaunchSkyLantern(receipt);
      }
    } catch (err) {
      handleAuthOrSendError(err, 'wish');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitWish(wishText, true);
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

      {/* One-Tap Preset Wish Buttons */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {PRESET_WISHES.map((wish) => (
          <button
            key={wish}
            type="button"
            disabled={submitting}
            tabIndex={isInteractive ? 0 : -1}
            onClick={() => void submitWish(wish, false)}
            className="min-h-[40px] cursor-pointer rounded-xl border border-[#D8B48A]/65 bg-white/85 px-3.5 py-2 font-sans text-xs sm:text-sm font-medium text-[#6B3B45] shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A6264B]/50 hover:bg-[#FFF9F3] hover:text-[#7A1C38] active:scale-95 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
          >
            {wish}
          </button>
        ))}
      </div>

      {/* Custom Short Blessing + Mandatory Name + Optional Phone Form */}
      <form
        noValidate
        onSubmit={handleFormSubmit}
        className="mx-auto mt-4 flex max-w-lg flex-col gap-2"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            ref={nameInputRef}
            type="text"
            required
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
            placeholder="Your name *"
            aria-label="Your name (required)"
            className={`min-h-[44px] flex-1 rounded-xl border px-3.5 py-2 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] transition-colors focus:outline-none ${
              nameRequiredError
                ? 'border-[#B92D49] bg-[#FFF5F7] ring-2 ring-[#B92D49]/20 focus:border-[#8B1E3F]'
                : 'border-[#D8B48A]/60 bg-white/90 focus:border-[#8B1E3F]'
            }`}
          />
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
          <textarea
            rows={2}
            tabIndex={isInteractive ? 0 : -1}
            value={wishText}
            onChange={(e) => setWishText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void submitWish(wishText, true);
              }
            }}
            maxLength={BLESSING_MAX_TEXT_LENGTH}
            placeholder="Write a warm wish..."
            aria-label="Write a warm wish for Rafid and Dilruba"
            className="min-h-[52px] flex-1 resize-none rounded-xl border border-[#D8B48A]/60 bg-white/90 px-3.5 py-2.5 text-base sm:text-sm text-[#3C262B] placeholder:text-[#9D7F84] focus:border-[#8B1E3F] focus:outline-none"
          />
          <button
            type="submit"
            tabIndex={isInteractive ? 0 : -1}
            disabled={!wishText.trim() || submitting}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform duration-150 hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{submitting ? 'Sending...' : 'Send'}</span>
          </button>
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
                href={window.location.href}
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
              <span>Admin · Guests ({guests.length}) &amp; Wishes ({wishes.length})</span>
            </span>
            {showAdminPanel ? (
              <ChevronUp className="h-4 w-4 text-[#8C646B]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#8C646B]" aria-hidden="true" />
            )}
          </button>

          {showAdminPanel && (
            <div className="mt-2 space-y-3">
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
    </div>
  );
};
