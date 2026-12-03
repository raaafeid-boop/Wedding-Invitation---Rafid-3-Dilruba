import React from 'react';

interface RiverMistProps {
  progress: number;
  opacity?: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export const RiverMist: React.FC<RiverMistProps> = React.memo(({
  progress,
  opacity = 1,
}) => {
  if (opacity <= 0.01) return null;

  const p = clamp01(progress);
  // Subtle baseline river fog that gently thickens & warms as the couple nears bridge midpoint
  const mistIntensity = 0.34 + p * 0.44;
  const centerWarmth = 0.14 + p * 0.42;

  return (
    <div
      aria-hidden="true"
      style={{ opacity: (opacity * mistIntensity).toFixed(3) }}
      className="pointer-events-none absolute inset-0 z-[9] overflow-hidden select-none will-change-[opacity]"
    >
      {/* Vertical feathered mask so the fog hugs the water surface seamlessly with zero hard edges */}
      <div
        className="relative h-full w-full"
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent 2%, rgba(0,0,0,0.72) 18%, rgba(0,0,0,0.95) 45%, rgba(0,0,0,0.6) 76%, transparent 98%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 2%, rgba(0,0,0,0.72) 18%, rgba(0,0,0,0.95) 45%, rgba(0,0,0,0.6) 76%, transparent 98%)',
        }}
      >
        {/* Layer 1: Low-lying shoreline morning fog band drifting gently left-to-right */}
        <div className="animate-mist-drift-slow absolute -left-[22%] top-[8%] h-[46%] w-[144%] will-change-transform">
          <div className="h-full w-full rounded-[100%] bg-[radial-gradient(ellipse_at_28%_50%,rgba(255,253,249,0.68)_0%,rgba(244,250,252,0.34)_38%,transparent_72%),radial-gradient(ellipse_at_74%_55%,rgba(255,252,246,0.62)_0%,rgba(242,248,250,0.3)_40%,transparent_74%)] blur-md" />
        </div>

        {/* Layer 2: Mid-water wispy vapor ribbons drifting softly in opposite counter-current */}
        <div className="animate-mist-drift-reverse absolute -left-[20%] top-[24%] h-[52%] w-[140%] will-change-transform">
          <div className="h-full w-full rounded-[100%] bg-[radial-gradient(ellipse_at_18%_48%,rgba(255,252,248,0.52)_0%,transparent_58%),radial-gradient(ellipse_at_52%_52%,rgba(255,248,242,0.58)_0%,rgba(255,244,238,0.22)_44%,transparent_72%),radial-gradient(ellipse_at_84%_46%,rgba(255,253,249,0.48)_0%,transparent_56%)] blur-lg" />
        </div>

        {/* Layer 3: Soft sunlit haze pooling beneath the bridge center as the couple draws closer */}
        <div
          style={{ opacity: centerWarmth.toFixed(3) }}
          className="animate-river-drift absolute left-1/2 top-[12%] h-[54%] w-[78%] max-w-3xl -translate-x-1/2 will-change-[opacity,transform]"
        >
          <div className="h-full w-full rounded-[100%] bg-[radial-gradient(ellipse_at_50%_52%,rgba(255,250,238,0.78)_0%,rgba(255,235,214,0.36)_46%,transparent_76%)] blur-md" />
        </div>
      </div>
    </div>
  );
});
