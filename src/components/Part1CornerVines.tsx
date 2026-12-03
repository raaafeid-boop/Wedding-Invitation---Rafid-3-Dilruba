import React from 'react';

function CornerVineCluster({ mirror = false }: { mirror?: boolean }) {
  return (
    <svg
      viewBox="0 0 240 230"
      fill="none"
      className={`h-full w-full overflow-visible ${mirror ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`vineStem-${mirror ? 'r' : 'l'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#89A077" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#B89B74" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#C99870" stopOpacity="0.58" />
        </linearGradient>
      </defs>

      {/* Delicate arching rose-gold & sage vine tendrils */}
      <g
        className="animate-pendant-sway"
        style={{
          transformOrigin: '10px 6px',
          animationDuration: mirror ? '6.6s' : '5.9s',
          animationDelay: mirror ? '-1.8s' : '0s',
        }}
      >
        {/* Outer long weeping willow strand */}
        <path
          d="M -6 -4 Q 24 44, 18 112 Q 14 162, 34 206"
          stroke={`url(#vineStem-${mirror ? 'r' : 'l'})`}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Mid sweeping tendril */}
        <path
          d="M 4 -6 Q 58 26, 74 78 Q 84 114, 108 148"
          stroke={`url(#vineStem-${mirror ? 'r' : 'l'})`}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Upper horizontal delicate curl */}
        <path
          d="M 16 -4 Q 92 14, 152 10 Q 186 8, 212 24"
          stroke={`url(#vineStem-${mirror ? 'r' : 'l'})`}
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        {/* Fine rose-gold spiral accent tendril */}
        <path
          d="M 44 26 Q 58 34, 52 46 Q 46 54, 38 48"
          stroke="#C99870"
          strokeOpacity="0.62"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d="M 118 14 Q 128 24, 120 33 Q 112 38, 108 30"
          stroke="#C99870"
          strokeOpacity="0.58"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Slender olive & sage willow leaves along outer strand */}
        <path d="M 14 42 Q 2 54, 4 70 Q 18 58, 14 42 Z" fill="#9CB289" fillOpacity="0.82" />
        <path d="M 20 74 Q 32 88, 28 106 Q 15 92, 20 74 Z" fill="#8DA67A" fillOpacity="0.78" />
        <path d="M 17 110 Q 5 124, 9 140 Q 22 126, 17 110 Z" fill="#AFC29D" fillOpacity="0.8" />
        <path d="M 20 142 Q 34 156, 32 174 Q 18 160, 20 142 Z" fill="#9BB188" fillOpacity="0.76" />
        <path d="M 28 176 Q 18 190, 24 206 Q 35 192, 28 176 Z" fill="#8FA87C" fillOpacity="0.72" />

        {/* Airy willow leaves along mid strand */}
        <path d="M 46 28 Q 34 40, 38 56 Q 50 44, 46 28 Z" fill="#A7BC95" fillOpacity="0.8" />
        <path d="M 65 56 Q 80 62, 82 78 Q 68 72, 65 56 Z" fill="#93AC80" fillOpacity="0.76" />
        <path d="M 76 90 Q 64 102, 70 118 Q 82 104, 76 90 Z" fill="#B2C5A0" fillOpacity="0.74" />
        <path d="M 92 122 Q 108 128, 108 144 Q 94 138, 92 122 Z" fill="#9AB087" fillOpacity="0.7" />

        {/* Upper horizontal willow leaves */}
        <path d="M 72 8 Q 84 22, 100 18 Q 88 6, 72 8 Z" fill="#9EB48B" fillOpacity="0.78" />
        <path d="M 122 10 Q 134 22, 150 18 Q 138 6, 122 10 Z" fill="#B0C39E" fillOpacity="0.74" />
        <path d="M 172 13 Q 184 26, 200 24 Q 188 10, 172 13 Z" fill="#97AE84" fillOpacity="0.68" />

        {/* Tiny dainty cream & blush buds */}
        <circle cx="34" cy="206" r="2.6" fill="#F4B2C2" fillOpacity="0.9" />
        <circle cx="108" cy="148" r="2.4" fill="#FFF4E8" fillOpacity="0.92" />
        <circle cx="212" cy="24" r="2.3" fill="#F4B2C2" fillOpacity="0.85" />
        <circle cx="56" cy="40" r="2" fill="#FFE8C2" fillOpacity="0.88" />
        <circle cx="144" cy="18" r="2" fill="#FFF4E8" fillOpacity="0.86" />
      </g>
    </svg>
  );
}

export const Part1CornerVines: React.FC = React.memo(() => {
  return (
    <div className="pointer-events-none fixed inset-0 z-[17] overflow-hidden select-none" aria-hidden="true">
      {/* Top-Left Delicate Willow & Rose-Gold Vines */}
      <div className="absolute -left-2 -top-2 h-[clamp(140px,19vw,350px)] w-[clamp(140px,19vw,350px)]">
        <CornerVineCluster mirror={false} />
      </div>
      {/* Top-Right Delicate Willow & Rose-Gold Vines */}
      <div className="absolute -right-2 -top-2 h-[clamp(140px,19vw,350px)] w-[clamp(140px,19vw,350px)]">
        <CornerVineCluster mirror />
      </div>
    </div>
  );
});
