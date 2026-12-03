import React from 'react';

interface BridgeFloralArchProps {
  progress: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface RoseSpec {
  cx: number;
  cy: number;
  r: number;
  startAt: number;
  petal: string;
  inner: string;
}

const ARCH_ROSES: RoseSpec[] = [
  { cx: 56, cy: 192, r: 9.5, startAt: 0.14, petal: '#E8738E', inner: '#F9B8C7' },
  { cx: 64, cy: 138, r: 10.5, startAt: 0.28, petal: '#F29AB0', inner: '#FFD4DE' },
  { cx: 88, cy: 86, r: 11.5, startAt: 0.42, petal: '#DF5D7B', inner: '#F6A5B8' },
  { cx: 132, cy: 48, r: 12.5, startAt: 0.56, petal: '#FFF4EA', inner: '#F6CBD3' },
  { cx: 180, cy: 36, r: 14.5, startAt: 0.68, petal: '#D84E6F', inner: '#F89EB3' },
  { cx: 228, cy: 48, r: 12.5, startAt: 0.56, petal: '#FFF4EA', inner: '#F6CBD3' },
  { cx: 272, cy: 86, r: 11.5, startAt: 0.42, petal: '#DF5D7B', inner: '#F6A5B8' },
  { cx: 296, cy: 138, r: 10.5, startAt: 0.28, petal: '#F29AB0', inner: '#FFD4DE' },
  { cx: 304, cy: 192, r: 9.5, startAt: 0.14, petal: '#E8738E', inner: '#F9B8C7' },
];

const ARCH_LEAVES = [
  { x: 52, y: 215, deg: -38, startAt: 0.08, fill: '#7D9E6E' },
  { x: 64, y: 164, deg: 26, startAt: 0.2, fill: '#90B080' },
  { x: 74, y: 112, deg: -32, startAt: 0.34, fill: '#7D9E6E' },
  { x: 108, y: 66, deg: -18, startAt: 0.48, fill: '#9BB98C' },
  { x: 155, y: 40, deg: -8, startAt: 0.62, fill: '#7D9E6E' },
  { x: 205, y: 40, deg: 8, startAt: 0.62, fill: '#7D9E6E' },
  { x: 252, y: 66, deg: 18, startAt: 0.48, fill: '#9BB98C' },
  { x: 286, y: 112, deg: 32, startAt: 0.34, fill: '#7D9E6E' },
  { x: 296, y: 164, deg: -26, startAt: 0.2, fill: '#90B080' },
  { x: 308, y: 215, deg: 38, startAt: 0.08, fill: '#7D9E6E' },
];

export const BridgeFloralArch: React.FC<BridgeFloralArchProps> = React.memo(({ progress }) => {
  // Arch starts growing at 24% journey and reaches full bloom by 94%
  const bloom = smoothstep(0.24, 0.94, progress);
  if (bloom <= 0.005) return null;

  const vineReveal = smoothstep(0, 0.72, bloom);
  const crownGlow = smoothstep(0.55, 1, bloom);
  const vineLength = 290;
  const dashOffset = vineLength * (1 - vineReveal);

  return (
    <div
      aria-hidden="true"
      style={{ opacity: smoothstep(0, 0.16, bloom) }}
      className="pointer-events-none absolute left-1/2 bottom-[calc(var(--bridge-h)*0.47)] z-[10] w-[clamp(172px,24vw,430px)] -translate-x-1/2 will-change-[opacity,transform]"
    >
      <svg viewBox="0 0 360 280" className="block h-auto w-full overflow-visible" fill="none">
        <defs>
          <radialGradient id="bridgeArchCrownHalo" cx="50%" cy="30%" r="52%">
            <stop offset="0%" stopColor="#FFF7DC" stopOpacity={0.85 * crownGlow} />
            <stop offset="55%" stopColor="#F8C8D4" stopOpacity={0.34 * crownGlow} />
            <stop offset="100%" stopColor="#F8C8D4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Warm golden-rose crown radiance once the arch finishes blooming */}
        <ellipse cx="180" cy="72" rx="126" ry="74" fill="url(#bridgeArchCrownHalo)" />

        {/* Left & Right Climbing Rosewood / Sage Arch Stems growing smoothly upward */}
        <path
          d="M 52 268 C 48 160, 74 42, 180 36"
          stroke="#759467"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeDasharray={vineLength}
          strokeDashoffset={dashOffset}
        />
        <path
          d="M 58 268 C 56 164, 82 52, 180 42"
          stroke="#98B589"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={vineLength}
          strokeDashoffset={dashOffset}
          opacity="0.82"
        />

        <path
          d="M 308 268 C 312 160, 286 42, 180 36"
          stroke="#759467"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeDasharray={vineLength}
          strokeDashoffset={dashOffset}
        />
        <path
          d="M 302 268 C 304 164, 278 52, 180 42"
          stroke="#98B589"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={vineLength}
          strokeDashoffset={dashOffset}
          opacity="0.82"
        />

        {/* Sage Leaves unfurling along the trellis */}
        {ARCH_LEAVES.map((leaf, idx) => {
          const s = smoothstep(leaf.startAt, Math.min(1, leaf.startAt + 0.25), bloom);
          if (s <= 0.01) return null;
          return (
            <g
              key={`arch-leaf-${idx}`}
              transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.deg}) scale(${s.toFixed(3)})`}
            >
              <path
                d="M 0 0 Q -9 -6 -16 0 Q -9 6 0 0 Z"
                fill={leaf.fill}
                opacity="0.92"
              />
              <path
                d="M 0 0 Q 9 -6 16 0 Q 9 6 0 0 Z"
                fill={leaf.fill}
                opacity="0.84"
              />
            </g>
          );
        })}

        {/* Papercraft Roses blooming open sequentially from bridge rails up to the center crown */}
        {ARCH_ROSES.map((rose, idx) => {
          const s = smoothstep(rose.startAt, Math.min(1, rose.startAt + 0.28), bloom);
          if (s <= 0.01) return null;
          const r = rose.r * s;
          return (
            <g key={`arch-rose-${idx}`} transform={`translate(${rose.cx}, ${rose.cy})`}>
              {/* Soft petal shadow */}
              <circle cx="0" cy="2" r={r * 1.06} fill="rgba(110, 38, 56, 0.14)" />
              {/* Outer layered petals */}
              <circle cx={-r * 0.36} cy={-r * 0.16} r={r * 0.72} fill={rose.petal} />
              <circle cx={r * 0.36} cy={-r * 0.14} r={r * 0.7} fill={rose.petal} />
              <circle cx="0" cy={r * 0.28} r={r * 0.72} fill={rose.petal} />
              {/* Inner luminous swirl */}
              <circle cx="0" cy="0" r={r * 0.56} fill={rose.inner} />
              <path
                d={`M ${(-r * 0.25).toFixed(2)} ${(-r * 0.1).toFixed(2)} C ${(r * 0.12).toFixed(2)} ${(-r * 0.34).toFixed(2)}, ${(r * 0.32).toFixed(2)} ${(r * 0.16).toFixed(2)}, 0 ${(r * 0.22).toFixed(2)}`}
                stroke="#FFFDF9"
                strokeOpacity="0.65"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Delicate golden fairy-sparks twinkling around the blooming arch crown */}
        {crownGlow > 0.05 && (
          <g opacity={crownGlow}>
            <circle cx="152" cy="54" r="2.2" fill="#FFF7D4" />
            <circle cx="208" cy="54" r="2.2" fill="#FFF7D4" />
            <circle cx="180" cy="18" r="2.6" fill="#FFE79E" />
            <circle cx="114" cy="68" r="1.9" fill="#FFF7D4" />
            <circle cx="246" cy="68" r="1.9" fill="#FFF7D4" />
          </g>
        )}
      </svg>
    </div>
  );
});
