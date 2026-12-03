import React from 'react';

interface Part2SilkDraperyProps {
  lightsOff?: boolean;
}

function SilkSwag({
  mirror = false,
  lightsOff = false,
}: {
  mirror?: boolean;
  lightsOff?: boolean;
}) {
  const idSuffix = mirror ? 'r' : 'l';
  return (
    <svg
      viewBox="0 0 320 240"
      fill="none"
      className={`h-full w-full overflow-visible ${mirror ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`silkIvory-${idSuffix}`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={lightsOff ? '#FBE8DC' : '#FFFDF9'} stopOpacity={lightsOff ? '0.46' : '0.82'} />
          <stop offset="52%" stopColor={lightsOff ? '#E8BFB9' : '#FBEAE6'} stopOpacity={lightsOff ? '0.32' : '0.62'} />
          <stop offset="100%" stopColor={lightsOff ? '#C98A95' : '#F3CBD3'} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`silkBlush-${idSuffix}`} x1="0.1" y1="0" x2="0.9" y2="0.9">
          <stop offset="0%" stopColor={lightsOff ? '#F6D3D8' : '#FCE4E8'} stopOpacity={lightsOff ? '0.42' : '0.74'} />
          <stop offset="55%" stopColor={lightsOff ? '#D89AA8' : '#F4C1CC'} stopOpacity={lightsOff ? '0.26' : '0.5'} />
          <stop offset="100%" stopColor={lightsOff ? '#9A5B6E' : '#E7A3B2'} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`silkCrease-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={lightsOff ? '0.35' : '0.78'} />
          <stop offset="60%" stopColor="#F8D9DF" stopOpacity={lightsOff ? '0.18' : '0.38'} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

      </defs>

      {/* Ambient feathered organza swags (gradient-feathered, zero SVG filter cost) */}
      <g>
        {/* Wide sheer blush organza upper swag draping softly across corner */}
        <path
          d="M -12 -10 L 296 -10 C 236 42, 148 76, 62 114 C 32 146, 14 188, -10 226 Z"
          fill={`url(#silkBlush-${idSuffix})`}
        />

        {/* Luminous translucent ivory chiffon fold */}
        <path
          d="M -10 -10 L 252 -10 C 194 34, 118 66, 48 98 C 22 130, 8 168, -10 202 Z"
          fill={`url(#silkIvory-${idSuffix})`}
        />
      </g>

      {/* Delicate crisp silk pleat highlights & cascading side veil */}
      <path
        d="M -4 -6 C 12 48, 22 104, 14 188 C 28 164, 42 128, 46 86 C 98 54, 174 28, 232 -4"
        fill={`url(#silkIvory-${idSuffix})`}
        opacity="0.72"
      />
      <path
        d="M -4 8 C 36 42, 76 48, 128 30 C 168 16, 206 4, 248 -6"
        stroke={`url(#silkCrease-${idSuffix})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M -4 26 C 28 60, 62 66, 108 48 C 146 34, 184 16, 220 -4"
        stroke={`url(#silkCrease-${idSuffix})`}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M 10 18 C 26 76, 28 134, 20 198"
        stroke={`url(#silkCrease-${idSuffix})`}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 24 22 C 42 74, 46 122, 34 174"
        stroke={`url(#silkCrease-${idSuffix})`}
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Tiny champagne-gold silk gather tieback clasp tucked neatly in corner */}
      <ellipse
        cx="22"
        cy="20"
        rx="11"
        ry="5.5"
        transform="rotate(-38 22 20)"
        fill={lightsOff ? '#E8C082' : '#D9AE7E'}
        fillOpacity={lightsOff ? '0.68' : '0.78'}
      />
      <ellipse
        cx="22"
        cy="20"
        rx="8"
        ry="3"
        transform="rotate(-38 22 20)"
        fill="#FFF5DE"
        fillOpacity={lightsOff ? '0.42' : '0.62'}
      />
    </svg>
  );
}

export const Part2SilkDrapery: React.FC<Part2SilkDraperyProps> = React.memo(({ lightsOff = false }) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[18] overflow-hidden select-none"
    >
      {/* Top-Left Translucent Ivory & Blush Organza Swag */}
      <div className="animate-pendant-sway absolute -left-2 -top-2 h-[clamp(124px,18vw,340px)] w-[clamp(168px,24vw,450px)] origin-top-left">
        <SilkSwag mirror={false} lightsOff={lightsOff} />
      </div>

      {/* Top-Right Translucent Ivory & Blush Organza Swag */}
      <div
        className="animate-pendant-sway absolute -right-2 -top-2 h-[clamp(124px,18vw,340px)] w-[clamp(168px,24vw,450px)] origin-top-right"
        style={{ animationDelay: '-2.4s' }}
      >
        <SilkSwag mirror lightsOff={lightsOff} />
      </div>
    </div>
  );
});
