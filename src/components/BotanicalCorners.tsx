import React from 'react';

function RoseSpray({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Soft sage leaves */}
      <g opacity="0.88">
        <path
          d="M28 118C18 148 34 176 58 188C64 162 56 132 28 118Z"
          fill="#9EB27D"
        />
        <path
          d="M28 118C42 146 50 168 58 188"
          stroke="#7E945D"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M112 24C144 12 174 26 188 52C160 60 130 52 112 24Z"
          fill="#A9BC89"
        />
        <path
          d="M112 24C142 36 164 44 188 52"
          stroke="#849A64"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M148 64C182 54 206 72 214 96C188 100 162 88 148 64Z"
          fill="#8EA36E"
        />
        <path
          d="M66 154C56 184 72 208 94 220C102 194 90 168 66 154Z"
          fill="#AFC191"
        />
        <path
          d="M174 34C198 20 226 26 240 44C220 56 196 54 174 34Z"
          fill="#B6C79A"
        />
      </g>

      {/* Main Blush Rose */}
      <g transform="translate(38, 34)">
        <circle cx="48" cy="48" r="40" fill="#F294A5" />
        <path
          d="M48 12C68 12 84 28 84 48C84 68 68 84 48 84C28 84 12 68 12 48C12 28 28 12 48 12Z"
          fill="#F7AEB9"
        />
        <path
          d="M48 20C64 20 76 32 76 48C76 62 64 74 48 74C34 74 22 62 22 48C22 32 34 20 48 20Z"
          fill="#E56F86"
        />
        <path
          d="M48 26C59 26 68 35 68 46C68 57 59 66 48 66C37 66 28 57 28 46C28 35 37 26 48 26Z"
          fill="#F9C1CB"
        />
        <path
          d="M48 33C55 33 61 39 61 46C61 53 55 59 48 59C41 59 35 53 35 46C35 39 41 33 48 33Z"
          fill="#D6526E"
        />
        <path
          d="M44 40C48 37 54 39 54 44C54 49 49 52 44 50C40 48 40 42 44 40Z"
          fill="#B23552"
        />
      </g>

      {/* Secondary Deeper Rose */}
      <g transform="translate(8, 2)">
        <circle cx="30" cy="30" r="26" fill="#D94D68" />
        <circle cx="30" cy="30" r="19" fill="#E86A82" />
        <circle cx="30" cy="30" r="12" fill="#B92D49" />
        <circle cx="29" cy="29" r="6" fill="#8E1C35" />
      </g>

      {/* Cream Blossom 1 */}
      <g transform="translate(114, 72)">
        <circle cx="18" cy="8" r="8" fill="#FFFDF9" />
        <circle cx="28" cy="16" r="8" fill="#FFF9F0" />
        <circle cx="24" cy="28" r="8" fill="#FFFDF9" />
        <circle cx="12" cy="28" r="8" fill="#FFF6EA" />
        <circle cx="8" cy="16" r="8" fill="#FFFDF9" />
        <circle cx="18" cy="18" r="5.5" fill="#E7B778" />
      </g>

      {/* Cream Blossom 2 */}
      <g transform="translate(56, 114)">
        <circle cx="15" cy="7" r="7" fill="#FFFDF9" />
        <circle cx="23" cy="14" r="7" fill="#FFF7EC" />
        <circle cx="20" cy="23" r="7" fill="#FFFDF9" />
        <circle cx="10" cy="23" r="7" fill="#FFF7EC" />
        <circle cx="7" cy="14" r="7" fill="#FFFDF9" />
        <circle cx="15" cy="15" r="4.5" fill="#E7B778" />
      </g>

      {/* Tiny buds */}
      <circle cx="164" cy="48" r="5" fill="#F4A3B2" />
      <circle cx="94" cy="154" r="4.5" fill="#F4A3B2" />
      <circle cx="196" cy="82" r="3.5" fill="#FCEAD2" />
    </svg>
  );
}

export const BotanicalCorners: React.FC = React.memo(() => {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Bottom Left */}
      <RoseSpray className="absolute -bottom-5 -left-5 h-[clamp(88px,15vw,275px)] w-[clamp(88px,15vw,275px)] -scale-y-100 opacity-85 drop-shadow-sm" />
      {/* Bottom Right */}
      <RoseSpray className="absolute -bottom-5 -right-5 h-[clamp(88px,15vw,275px)] w-[clamp(88px,15vw,275px)] -scale-x-100 -scale-y-100 opacity-85 drop-shadow-sm" />
    </div>
  );
});

