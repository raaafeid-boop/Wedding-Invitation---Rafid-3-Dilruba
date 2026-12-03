import React from 'react';

interface BloomingPathProps {
  progress: number;
  fadeOutOpacity: number;
}

interface BloomPoint {
  pct: number; // 0..1 along that side's half (0 = outer start, 1 = near center)
  kind: 'flower' | 'petal' | 'sparkle';
  offsetY: number;
  scale: number;
  color: string;
}

const LEFT_BLOOMS: BloomPoint[] = [
  { pct: 0.08, kind: 'flower', offsetY: 5, scale: 0.9, color: '#E88AA3' },
  { pct: 0.19, kind: 'petal', offsetY: -4, scale: 0.85, color: '#F4B6C2' },
  { pct: 0.31, kind: 'sparkle', offsetY: 6, scale: 0.95, color: '#DFB178' },
  { pct: 0.43, kind: 'flower', offsetY: -3, scale: 1.05, color: '#D86382' },
  { pct: 0.56, kind: 'petal', offsetY: 6, scale: 0.9, color: '#F29EB0' },
  { pct: 0.68, kind: 'flower', offsetY: -5, scale: 1.0, color: '#E88AA3' },
  { pct: 0.79, kind: 'sparkle', offsetY: 5, scale: 1.05, color: '#E6BD82' },
  { pct: 0.9, kind: 'flower', offsetY: -3, scale: 1.12, color: '#C9425F' },
];

const RIGHT_BLOOMS: BloomPoint[] = [
  { pct: 0.08, kind: 'flower', offsetY: -4, scale: 0.92, color: '#E88AA3' },
  { pct: 0.2, kind: 'sparkle', offsetY: 6, scale: 0.9, color: '#DFB178' },
  { pct: 0.32, kind: 'petal', offsetY: -5, scale: 0.95, color: '#F4B6C2' },
  { pct: 0.44, kind: 'flower', offsetY: 5, scale: 1.04, color: '#D86382' },
  { pct: 0.56, kind: 'sparkle', offsetY: -4, scale: 0.92, color: '#E6BD82' },
  { pct: 0.69, kind: 'flower', offsetY: 6, scale: 1.02, color: '#E88AA3' },
  { pct: 0.8, kind: 'petal', offsetY: -4, scale: 0.98, color: '#F29EB0' },
  { pct: 0.91, kind: 'flower', offsetY: 4, scale: 1.12, color: '#C9425F' },
];

function BloomGlyph({ kind, color }: { kind: BloomPoint['kind']; color: string }) {
  if (kind === 'flower') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px] 2xl:h-6 2xl:w-6 drop-shadow-[0_2px_4px_rgba(122,28,56,0.18)]" fill="none">
        <circle cx="12" cy="6.2" r="3.6" fill={color} />
        <circle cx="17.5" cy="10.2" r="3.6" fill={color} />
        <circle cx="15.4" cy="16.6" r="3.6" fill={color} />
        <circle cx="8.6" cy="16.6" r="3.6" fill={color} />
        <circle cx="6.5" cy="10.2" r="3.6" fill={color} />
        <circle cx="12" cy="12" r="2.6" fill="#FFF4D1" />
      </svg>
    );
  }
  if (kind === 'petal') {
    return (
      <svg viewBox="0 0 20 20" className="h-3 w-3 sm:h-3.5 sm:w-3.5 2xl:h-4.5 2xl:w-4.5" fill="none">
        <path
          d="M10 2C14 5.5 16.5 9.8 15 14C13.8 17.2 10 18 10 18C10 18 6.2 17.2 5 14C3.5 9.8 6 5.5 10 2Z"
          fill={color}
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className="h-3 w-3 sm:h-3.5 sm:w-3.5 2xl:h-4.5 2xl:w-4.5" fill="none">
      <path d="M10 1L12.2 7.8L19 10L12.2 12.2L10 19L7.8 12.2L1 10L7.8 7.8L10 1Z" fill={color} />
    </svg>
  );
}

export const BloomingPath: React.FC<BloomingPathProps> = React.memo(({
  progress,
  fadeOutOpacity,
}) => {
  if (fadeOutOpacity <= 0.01) return null;

  return (
    <div
      aria-hidden="true"
      style={{ opacity: fadeOutOpacity }}
      className="pointer-events-none absolute inset-x-[9%] bottom-[calc(var(--bridge-h)*0.47)] z-[11] flex items-center justify-center"
    >
      {/* Left blooming flowers, rose petals & sparkles trailing Rafid */}
      {LEFT_BLOOMS.map((b, idx) => {
        const revealed = progress >= b.pct * 0.92;
        const leftPct = b.pct * 46; // 0..46% from left edge toward center
        return (
          <div
            key={`l-${idx}`}
            style={{
              left: `${leftPct}%`,
              transform: `translate3d(-50%, ${b.offsetY}px, 0) scale(${revealed ? b.scale : 0.15}) rotate(${revealed ? idx * 14 - 16 : -35}deg)`,
              opacity: revealed ? 0.95 : 0,
            }}
            className="absolute bottom-0 transition-all duration-500 ease-out will-change-[opacity,transform]"
          >
            <BloomGlyph kind={b.kind} color={b.color} />
          </div>
        );
      })}

      {/* Right blooming flowers, rose petals & sparkles trailing Dilruba */}
      {RIGHT_BLOOMS.map((b, idx) => {
        const revealed = progress >= b.pct * 0.92;
        const rightPct = b.pct * 46; // 0..46% from right edge toward center
        return (
          <div
            key={`r-${idx}`}
            style={{
              right: `${rightPct}%`,
              transform: `translate3d(50%, ${b.offsetY}px, 0) scale(${revealed ? b.scale : 0.15}) rotate(${revealed ? 16 - idx * 14 : 35}deg)`,
              opacity: revealed ? 0.95 : 0,
            }}
            className="absolute bottom-0 transition-all duration-500 ease-out will-change-[opacity,transform]"
          >
            <BloomGlyph kind={b.kind} color={b.color} />
          </div>
        );
      })}
    </div>
  );
});

