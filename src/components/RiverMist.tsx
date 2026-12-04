import React, { useEffect, useRef } from 'react';

interface RiverMistProps {
  progress?: number;
  opacity?: number;
  progressRef?: React.MutableRefObject<number>;
  progressSubscribersRef?: React.MutableRefObject<Set<() => void>>;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export const RiverMist: React.FC<RiverMistProps> = React.memo(({
  progress = 0,
  opacity = 1,
  progressRef,
  progressSubscribersRef,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const warmthRef = useRef<HTMLDivElement>(null);
  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;

  useEffect(() => {
    const syncMist = (pRaw: number) => {
      const p = clamp01(pRaw);
      const mistIntensity = 0.34 + p * 0.44;
      const centerWarmth = 0.14 + p * 0.42;
      if (rootRef.current) {
        rootRef.current.style.opacity = (opacityRef.current * mistIntensity).toFixed(3);
      }
      if (warmthRef.current) {
        warmthRef.current.style.opacity = centerWarmth.toFixed(3);
      }
    };

    if (progressRef && progressSubscribersRef) {
      const onProgress = () => syncMist(progressRef.current);
      onProgress();
      const subs = progressSubscribersRef.current;
      subs.add(onProgress);
      return () => {
        subs.delete(onProgress);
      };
    }

    syncMist(progress);
  }, [progress, opacity, progressRef, progressSubscribersRef]);

  if (opacity <= 0.01) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      style={{ opacity: (opacity * 0.34).toFixed(3), contain: 'layout style paint' }}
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
        {/* Layer 1: Low-lying shoreline morning fog band drifting gently left-to-right (pre-feathered radial gradients, zero blur filter) */}
        <div className="animate-mist-drift-slow absolute -left-[22%] top-[8%] h-[46%] w-[144%] will-change-transform">
          <div className="h-full w-full rounded-[100%] bg-[radial-gradient(ellipse_at_28%_50%,rgba(255,253,249,0.58)_0%,rgba(244,250,252,0.28)_42%,rgba(244,250,252,0.08)_64%,transparent_80%),radial-gradient(ellipse_at_74%_55%,rgba(255,252,246,0.52)_0%,rgba(242,248,250,0.24)_44%,rgba(242,248,250,0.06)_66%,transparent_82%)]" />
        </div>

        {/* Layer 2: Mid-water wispy vapor ribbons drifting softly in opposite counter-current */}
        <div className="animate-mist-drift-reverse absolute -left-[20%] top-[24%] h-[52%] w-[140%] will-change-transform">
          <div className="h-full w-full rounded-[100%] bg-[radial-gradient(ellipse_at_18%_48%,rgba(255,252,248,0.44)_0%,rgba(255,252,248,0.16)_38%,transparent_72%),radial-gradient(ellipse_at_52%_52%,rgba(255,248,242,0.48)_0%,rgba(255,244,238,0.18)_46%,transparent_78%),radial-gradient(ellipse_at_84%_46%,rgba(255,253,249,0.4)_0%,rgba(255,253,249,0.14)_38%,transparent_70%)]" />
        </div>

        {/* Layer 3: Soft sunlit haze pooling beneath the bridge center as the couple draws closer */}
        <div
          ref={warmthRef}
          style={{ opacity: 0.14 }}
          className="animate-river-drift absolute left-1/2 top-[12%] h-[54%] w-[78%] max-w-3xl -translate-x-1/2 will-change-[opacity,transform]"
        >
          <div className="h-full w-full rounded-[100%] bg-[radial-gradient(ellipse_at_50%_52%,rgba(255,250,238,0.68)_0%,rgba(255,235,214,0.3)_48%,rgba(255,235,214,0.08)_68%,transparent_84%)]" />
        </div>
      </div>
    </div>
  );
});
