import React from 'react';
import type { User } from 'firebase/auth';
import { Clock, ExternalLink, Heart, MapPin, RotateCcw } from 'lucide-react';
import { WeddingCountdown } from './WeddingCountdown';
import {
  ShowerOfBlessings,
  type GuestRecord,
  type SharedBlessing,
} from './ShowerOfBlessings';
import { type SentBlessingReceipt } from '../utils/lanternThemes';

const VENUE_MAPS_URL =
  'https://www.google.com/maps/place/26,+Baily+Road,+26+Bailey+Rd,+Dhaka+1000/@23.7425616,90.4044848,272m/data=!3m1!1e3!4m6!3m5!1s0x3755b88db25688dd:0x882f0bac363f9b01!8m2!3d23.7427367!4d90.4050927!16s%2Fg%2F11hb1th2wv?entry=ttu&g_ep=EgoyMDI2MTEzMC4wIKXMDSoASAFQAw%3D%3D';

interface WeddingAnnouncementProps {
  isInteractive: boolean;
  onReplay: () => void;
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

export const WeddingAnnouncement: React.FC<WeddingAnnouncementProps> = React.memo(({
  isInteractive,
  onReplay,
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
  return (
    <section
      aria-labelledby="wedding-announcement-heading"
      aria-hidden={!isInteractive}
      style={{
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      className="relative z-20 mx-auto w-full max-w-2xl xl:max-w-3xl 2xl:max-w-[52rem] px-4 pb-12 sm:px-6"
    >
      <div
        data-lantern-avoid="true"
        className="relative mx-auto overflow-hidden rounded-[28px] border border-[#D8B48A]/60 bg-gradient-to-b from-[#FFFDF9] via-[#FDF7F0] to-[#FBF1E8] p-6 sm:p-10 text-center shadow-[0_24px_60px_-16px_rgba(122,28,56,0.16)] select-none"
      >
        {/* Inner delicate champagne frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#D8B48A]/35"
        />

        {/* Delicate Top Crest */}
        <div className="relative flex items-center justify-center gap-3 text-[#C99870]" aria-hidden="true">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#C99870]/70" />
          <Heart className="h-4 w-4 fill-[#A6264B] text-[#A6264B]" />
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#C99870]/70" />
        </div>

        {/* Main Heading */}
        <h2
          id="wedding-announcement-heading"
          className="relative mt-4 font-serif text-3xl sm:text-5xl 2xl:text-[3.4rem] font-semibold tracking-tight text-[#7A1C38] text-balance"
        >
          We&apos;re Getting Married!
        </h2>

        {/* Main Invitation Message */}
        <div className="relative mx-auto mt-5 max-w-xl 2xl:max-w-2xl space-y-4 font-sans text-sm sm:text-base 2xl:text-lg leading-relaxed text-[#4E3439]">
          <p>
            Two hearts, two families, and one beautiful promise — to choose each
            other, every day, for a lifetime.
          </p>
          <p>
            With the love and blessings of our families, we would be honoured to
            have you celebrate this special beginning with us.
          </p>
        </div>

        {/* Prominent Champagne & Rose-Gold Wedding Date + Live Countdown */}
        <div className="relative my-7 flex flex-col items-center">
          <div className="flex w-full max-w-md items-center justify-center gap-3 sm:gap-4">
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C99870]/80 to-[#C99870]"
            />
            <div className="rounded-2xl border border-[#D8B48A]/70 bg-gradient-to-r from-[#F9EBD9] via-[#FFF9F0] to-[#F5E1CB] px-5 py-3 sm:px-7 sm:py-3.5 shadow-[0_8px_24px_-8px_rgba(180,126,76,0.3)]">
              <p className="font-serif text-xl sm:text-2xl md:text-[1.7rem] font-semibold tracking-wide text-[#7A1C38] whitespace-nowrap">
                <span aria-hidden="true" className="mr-2 text-[#B92D49]">♥</span>
                10 January 2027
                <span aria-hidden="true" className="ml-2 text-[#B92D49]">♥</span>
              </p>
            </div>
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C99870]/80 to-[#C99870]"
            />
          </div>

          <WeddingCountdown />

          {/* Time & Venue Details */}
          <div className="mt-6 w-full max-w-md border-t border-[#D8B48A]/40 pt-5 text-center">
            <div className="flex flex-col items-center gap-2.5 text-[#4E3439]">
              <p className="inline-flex items-center justify-center gap-2 font-sans text-sm sm:text-base font-medium text-[#692238]">
                <Clock className="h-4 w-4 shrink-0 text-[#A6264B]" aria-hidden="true" />
                <span>Time: 7:00 PM</span>
              </p>
              <p className="inline-flex items-start justify-center gap-2 font-sans text-sm sm:text-base leading-snug text-[#4E3439]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A6264B]" aria-hidden="true" />
                <span>
                  <span className="font-medium text-[#692238]">Venue:</span>{' '}
                  Officer&apos;s Club, Bailey Road (Ground Floor)
                </span>
              </p>
              <a
                href={VENUE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={isInteractive ? 0 : -1}
                className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#D8B48A]/75 bg-white/90 px-4 py-2 font-sans text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors duration-150 hover:border-[#A6264B]/55 hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
              >
                <MapPin className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3 text-[#8C646B]" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Additional Message */}
        <div className="relative mx-auto max-w-xl 2xl:max-w-2xl space-y-3.5 font-sans text-sm sm:text-base 2xl:text-lg leading-relaxed text-[#4E3439]">
          <p>
            May our days be filled with laughter, our home with warmth, and our
            journey together with endless love.
          </p>
          <p className="font-medium text-[#692238]">
            We can&apos;t wait to celebrate this beautiful day with you!
          </p>
        </div>

        {/* Final Emotional Closing Line */}
        <p className="relative mt-6 font-serif text-lg sm:text-xl 2xl:text-2xl italic font-medium text-[#8B1E3F]">
          Two people, two journeys, one destination — forever.
        </p>

        {/* Interactive Shower of Blessings (Connected to Firebase Firestore) */}
        <ShowerOfBlessings
          isInteractive={isInteractive}
          wishes={wishes}
          guests={guests}
          currentGuestProfile={currentGuestProfile}
          user={user}
          authReady={authReady}
          onSendWish={onSendWish}
          onPreviewKeepsake={onPreviewKeepsake}
          onLaunchSkyLantern={onLaunchSkyLantern}
          onDeleteWish={onDeleteWish}
          onDeleteGuest={onDeleteGuest}
          onImportLegacyBlessings={onImportLegacyBlessings}
          onSignIn={onSignIn}
          onSignInRedirect={onSignInRedirect}
          onSignOut={onSignOut}
          redirectAuthNote={redirectAuthNote}
        />

        {/* Functional Action: Replay */}
        <div className="relative mt-7 flex items-center justify-center">
          <button
            type="button"
            tabIndex={isInteractive ? 0 : -1}
            onClick={onReplay}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#D8B48A]/70 bg-white px-5 py-2.5 text-xs sm:text-sm font-medium text-[#6B4C52] transition-colors duration-150 hover:bg-[#FAF0E6] hover:text-[#7A1C38] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Replay Story</span>
          </button>
        </div>
      </div>
    </section>
  );
});

