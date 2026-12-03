import React, { useEffect, useId, useState } from 'react';

interface WeddingStringLightsProps {
  opacity: number;
  lightsOff: boolean;
  onTouchFixture?: (index: number) => void;
}

type FixtureKind = 'translucent-bulb' | 'hanging-light' | 'actual-lantern';

interface SwagFixture {
  id: number;
  x: number;
  y: number;
  kind: FixtureKind;
  drop: number;
  delaySec: number;
}

interface RopeBead {
  x: number;
  y: number;
  delaySec: number;
}

interface SwagPinchNode {
  x: number;
  y: number;
  isEdge: boolean;
}

function evalQuad(
  x0: number,
  y0: number,
  xc: number,
  yc: number,
  x1: number,
  y1: number,
  t: number
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * xc + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * yc + t * t * y1,
  };
}

function buildCanopyGeometry(
  totalWidth: number,
  swagCount: number,
  anchorY: number,
  sagDepth: number,
  scaleFactor: number
) {
  const span = totalWidth / swagCount;
  const pathParts: string[] = [];
  const ropeHighlightParts: string[] = [];
  const accentPathParts: string[] = [];
  const fixtures: SwagFixture[] = [];
  const beads: RopeBead[] = [];
  const pinches: SwagPinchNode[] = [];

  const pattern: FixtureKind[] = [
    'translucent-bulb',
    'hanging-light',
    'actual-lantern',
    'translucent-bulb',
    'hanging-light',
  ];

  // Vary anchor points & catenary sag per swag so the canopy drapes organically & slopily
  const getSwagAnchorY = (idx: number): number => {
    if (idx === 0 || idx === swagCount) return anchorY - 1;
    const distFromCenter = Math.abs(idx - swagCount / 2) / Math.max(1, swagCount / 2);
    // Mid-side ties hang slightly lower & looser; center ties sit higher to frame the couple's names
    return anchorY + (1 - distFromCenter) * 4.5 + (idx % 2 === 0 ? 1.5 : -1);
  };

  let fixtureSeq = 0;

  for (let i = 0; i < swagCount; i++) {
    const x0 = i * span;
    const x1 = (i + 1) * span;
    const xc = (x0 + x1) * 0.5;
    const y0 = getSwagAnchorY(i);
    const y1 = getSwagAnchorY(i + 1);

    // Center swag frames the names softly, while outer & flanking swags droop extra deep & slopy
    const swagCenterNorm = (i + 0.5) / swagCount;
    const distCenter = Math.abs(swagCenterNorm - 0.5) * 2; // 0 center .. 1 edge
    const slopeMultiplier =
      distCenter < 0.25
        ? 0.72
        : distCenter < 0.65
          ? 1.18 + (i % 2) * 0.14
          : 1.08 + ((i + 1) % 2) * 0.12;

    const localSag = sagDepth * slopeMultiplier;
    const midAnchorY = (y0 + y1) * 0.5;
    // Slight horizontal asymmetry on quadratic control point for organic hand-strung slack
    const xControlShift = (i % 2 === 0 ? 1 : -1) * span * 0.04;
    const controlX = xc + xControlShift;
    const controlY = midAnchorY + localSag * 2;

    // Secondary slopy copper fairy-wire droops noticeably deeper beneath the main braided rope
    const wireControlX = xc - xControlShift * 1.4;
    const wireControlY = midAnchorY + localSag * 2.46;

    if (i === 0) {
      pathParts.push(`M ${x0.toFixed(1)} ${y0.toFixed(1)}`);
      ropeHighlightParts.push(`M ${x0.toFixed(1)} ${(y0 + 0.7).toFixed(1)}`);
      accentPathParts.push(`M ${x0.toFixed(1)} ${(y0 + 2).toFixed(1)}`);
      pinches.push({ x: x0, y: y0, isEdge: true });
    }
    pinches.push({ x: x1, y: y1, isEdge: i === swagCount - 1 });

    pathParts.push(`Q ${controlX.toFixed(1)} ${controlY.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    ropeHighlightParts.push(
      `Q ${controlX.toFixed(1)} ${(controlY + 1.1).toFixed(1)} ${x1.toFixed(1)} ${(y1 + 0.7).toFixed(1)}`
    );
    accentPathParts.push(
      `Q ${wireControlX.toFixed(1)} ${wireControlY.toFixed(1)} ${x1.toFixed(1)} ${(y1 + 2).toFixed(1)}`
    );

    const fixtureTs = [0.16, 0.34, 0.5, 0.67, 0.84];
    fixtureTs.forEach((t, j) => {
      const pt = evalQuad(x0, y0, controlX, controlY, x1, y1, t);
      const shiftedIdx = (i * 2 + j) % pattern.length;
      const kind = j === 2 ? (i % 2 === 0 ? 'actual-lantern' : 'hanging-light') : pattern[shiftedIdx];
      const baseDrop =
        kind === 'actual-lantern'
          ? 22 + (i % 2) * 7
          : kind === 'hanging-light'
            ? 16 + ((i + j) % 3) * 6
            : 4.5;

      fixtures.push({
        id: fixtureSeq++,
        x: pt.x,
        y: pt.y,
        kind,
        drop: baseDrop * scaleFactor,
        delaySec: ((i * 5 + j) % 7) * 0.48,
      });
    });

    // Dewdrop fairy beads along BOTH main rope and lower slopy fairy-wire
    const beadTs = [0.09, 0.24, 0.41, 0.58, 0.74, 0.91];
    beadTs.forEach((t, k) => {
      const pt = evalQuad(x0, y0, controlX, controlY, x1, y1, t);
      beads.push({
        x: pt.x,
        y: pt.y + 0.7,
        delaySec: ((i * 3 + k) % 8) * 0.42,
      });
      if (k % 2 === 1) {
        const wPt = evalQuad(x0, y0 + 2, wireControlX, wireControlY, x1, y1 + 2, t);
        beads.push({
          x: wPt.x,
          y: wPt.y,
          delaySec: ((i * 4 + k) % 9) * 0.37,
        });
      }
    });
  }

  return {
    ropePath: pathParts.join(' '),
    ropeHighlightPath: ropeHighlightParts.join(' '),
    wirePath: accentPathParts.join(' '),
    fixtures,
    beads,
    pinches,
  };
}

interface CanopySvgProps {
  idPrefix: string;
  viewWidth: number;
  viewHeight: number;
  swagCount: number;
  anchorY: number;
  sagDepth: number;
  scaleFactor: number;
  lightsOff: boolean;
  className: string;
  litMap: Record<number, number>;
  onActivateFixture: (id: number) => void;
}

const CanopySvg: React.FC<CanopySvgProps> = ({
  idPrefix,
  viewWidth,
  viewHeight,
  swagCount,
  anchorY,
  sagDepth,
  scaleFactor,
  lightsOff,
  className,
  litMap,
  onActivateFixture,
}) => {
  const { ropePath, ropeHighlightPath, wirePath, fixtures, beads, pinches } = React.useMemo(
    () => buildCanopyGeometry(viewWidth, swagCount, anchorY, sagDepth, scaleFactor),
    [viewWidth, swagCount, anchorY, sagDepth, scaleFactor]
  );

  const glowOpacity = lightsOff ? 0.95 : 0.54;
  const cordColor = lightsOff ? '#4A342C' : '#7A5747';
  const cordHighlight = lightsOff ? '#7E5E4F' : '#A9816A';
  const fairyWireColor = lightsOff ? '#DFAA66' : '#C99870';

  return (
    <svg
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      preserveAspectRatio="xMidYMin meet"
      className={`${className} pointer-events-none overflow-visible`}
      fill="none"
    >
      <defs>
        <radialGradient id={`${idPrefix}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF9E3" stopOpacity={lightsOff ? '0.84' : '0.48'} />
          <stop offset="40%" stopColor="#FFD280" stopOpacity={lightsOff ? '0.45' : '0.2'} />
          <stop offset="100%" stopColor="#FFB654" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${idPrefix}-sparkHalo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="35%" stopColor="#FFE196" stopOpacity="0.72" />
          <stop offset="72%" stopColor="#F59BB2" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FFB654" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${idPrefix}-frosted`} cx="45%" cy="42%" r="56%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.97" />
          <stop offset="52%" stopColor="#FFF0C8" stopOpacity="0.84" />
          <stop offset="100%" stopColor="#F5BD6E" stopOpacity="0.7" />
        </radialGradient>

        <radialGradient id={`${idPrefix}-edison`} cx="50%" cy="55%" r="52%">
          <stop offset="0%" stopColor="#FFFDF2" stopOpacity="0.96" />
          <stop offset="48%" stopColor="#FFE196" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#F2A94C" stopOpacity="0.3" />
        </radialGradient>

        <radialGradient id={`${idPrefix}-lanternGlow`} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.96" />
          <stop offset="55%" stopColor="#FFDC91" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#E69A4A" stopOpacity="0.34" />
        </radialGradient>
      </defs>

      {/* Main slopy braided festoon rope */}
      <path
        d={ropePath}
        stroke={cordColor}
        strokeWidth={2.2 * scaleFactor}
        strokeLinecap="round"
        opacity={lightsOff ? 0.92 : 0.82}
      />
      {/* Twisted fiber highlight */}
      <path
        d={ropeHighlightPath}
        stroke={cordHighlight}
        strokeWidth={0.9 * scaleFactor}
        strokeDasharray={`${4.5 * scaleFactor} ${3.5 * scaleFactor}`}
        strokeLinecap="round"
        opacity={lightsOff ? 0.52 : 0.58}
      />

      {/* Secondary slopier intertwined warm fairy-light copper wire */}
      <path
        d={wirePath}
        stroke={fairyWireColor}
        strokeWidth={0.95 * scaleFactor}
        strokeDasharray={`${3.2 * scaleFactor} ${2.4 * scaleFactor}`}
        opacity={lightsOff ? 0.72 : 0.55}
      />

      {/* Botanical silk bows, sage sprigs & rosebuds at swag tie points */}
      {pinches.map((node, idx) => {
        if (node.isEdge) return null;
        const s = scaleFactor;
        return (
          <g key={`pinch-${idx}`} transform={`translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})`}>
            {/* Twin sage leaves */}
            <path
              d={`M 0 0 Q ${(-9 * s).toFixed(1)} ${(4 * s).toFixed(1)} ${(-11 * s).toFixed(1)} ${(9 * s).toFixed(1)} Q ${(-4 * s).toFixed(1)} ${(8 * s).toFixed(1)} 0 0 Z`}
              fill={lightsOff ? '#58714B' : '#8BA472'}
              opacity="0.9"
            />
            <path
              d={`M 0 0 Q ${(9 * s).toFixed(1)} ${(4 * s).toFixed(1)} ${(11 * s).toFixed(1)} ${(9 * s).toFixed(1)} Q ${(4 * s).toFixed(1)} ${(8 * s).toFixed(1)} 0 0 Z`}
              fill={lightsOff ? '#4E6542' : '#7C9664'}
              opacity="0.9"
            />
            {/* Silk champagne ribbon knot & trailing tails */}
            <path
              d={`M 0 1 L ${(-4 * s).toFixed(1)} ${(11 * s).toFixed(1)} M 0 1 L ${(3.8 * s).toFixed(1)} ${(12 * s).toFixed(1)}`}
              stroke="#E7C298"
              strokeWidth={1.3 * s}
              strokeLinecap="round"
              opacity="0.88"
            />
            {/* Delicate rosebud */}
            <circle cx={0} cy={1.2 * s} r={3.2 * s} fill="#E66C88" />
            <circle cx={-0.6 * s} cy={0.5 * s} r={1.6 * s} fill="#F9B8C6" />
          </g>
        );
      })}

      {/* Tiny warm dewdrop rope lights along both ropes */}
      {beads.map((b, idx) => (
        <g key={`bead-${idx}`} transform={`translate(${b.x.toFixed(1)}, ${b.y.toFixed(1)})`}>
          <circle
            r={6.2 * scaleFactor}
            fill={`url(#${idPrefix}-halo)`}
            className="animate-string-twinkle"
            style={{ animationDelay: `${b.delaySec}s` }}
          />
          <circle r={1.8 * scaleFactor} fill="#FFF7DC" opacity={lightsOff ? 0.96 : 0.88} />
        </g>
      ))}

      {/* Mixed wedding lighting fixtures suspended gently from the slopy rope (interactive on hover/tap!) */}
      {fixtures.map((f) => {
        const s = scaleFactor;
        const isLit = Boolean(litMap[f.id]);

        if (f.kind === 'translucent-bulb') {
          const cy = f.drop + 7.2 * s;
          return (
            <g
              key={`fix-${f.id}`}
              transform={`translate(${f.x.toFixed(1)}, ${f.y.toFixed(1)})`}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') onActivateFixture(f.id);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onActivateFixture(f.id);
              }}
              className="pointer-events-auto cursor-pointer"
            >
              <circle cx={0} cy={cy} r={15 * s} fill="transparent" />
              <rect
                x={-2.3 * s}
                y={0}
                width={4.6 * s}
                height={4.2 * s}
                rx={1 * s}
                fill={lightsOff ? '#7C5D43' : '#9B7555'}
              />
              <circle
                cx={0}
                cy={cy}
                r={(isLit ? 28 : 20) * s}
                fill={isLit ? `url(#${idPrefix}-sparkHalo)` : `url(#${idPrefix}-halo)`}
                opacity={isLit ? 1 : glowOpacity}
                className="animate-string-twinkle transition-all duration-300"
                style={{ animationDelay: `${f.delaySec}s` }}
              />
              <circle
                cx={0}
                cy={cy}
                r={(isLit ? 7.2 : 6.2) * s}
                fill={`url(#${idPrefix}-frosted)`}
                stroke="rgba(255,255,255,0.72)"
                strokeWidth={0.75 * s}
              />
              <circle cx={0} cy={cy + 0.4 * s} r={2.3 * s} fill="#FFFDF7" opacity="0.9" />
              <path
                d={`M ${(-3.2 * s).toFixed(2)} ${(cy - 2.6 * s).toFixed(2)} A ${(3.8 * s).toFixed(2)} ${(3.8 * s).toFixed(2)} 0 0 1 ${(-0.5 * s).toFixed(2)} ${(cy - 4.4 * s).toFixed(2)}`}
                stroke="rgba(255,255,255,0.84)"
                strokeWidth={1 * s}
                strokeLinecap="round"
              />
            </g>
          );
        }

        if (f.kind === 'hanging-light') {
          const bulbTopY = f.drop;
          const cy = bulbTopY + 9 * s;
          return (
            <g
              key={`fix-${f.id}`}
              transform={`translate(${f.x.toFixed(1)}, ${f.y.toFixed(1)})`}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') onActivateFixture(f.id);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onActivateFixture(f.id);
              }}
              className="pointer-events-auto cursor-pointer"
            >
              <circle cx={0} cy={cy} r={16 * s} fill="transparent" />
              <g
                className={isLit ? 'animate-bell-ring' : 'animate-pendant-sway'}
                style={{
                  transformOrigin: '0px 0px',
                  animationDelay: isLit ? '0s' : `${f.delaySec}s`,
                }}
              >
                <line x1={0} y1={0} x2={0} y2={bulbTopY} stroke={cordColor} strokeWidth={1.05 * s} />
                <path
                  d={`M ${(-2.5 * s).toFixed(2)} ${bulbTopY.toFixed(2)} L ${(2.5 * s).toFixed(2)} ${bulbTopY.toFixed(2)} L ${(3.1 * s).toFixed(2)} ${(bulbTopY + 4.2 * s).toFixed(2)} L ${(-3.1 * s).toFixed(2)} ${(bulbTopY + 4.2 * s).toFixed(2)} Z`}
                  fill="#B48758"
                />
                <circle
                  cx={0}
                  cy={cy + 1.5 * s}
                  r={(isLit ? 31 : 22) * s}
                  fill={isLit ? `url(#${idPrefix}-sparkHalo)` : `url(#${idPrefix}-halo)`}
                  opacity={isLit ? 1 : glowOpacity}
                  className="animate-string-twinkle"
                  style={{ animationDelay: `${f.delaySec + 0.3}s` }}
                />
                <path
                  d={`M ${(-2.6 * s).toFixed(2)} ${(bulbTopY + 4.2 * s).toFixed(2)} C ${(-5.2 * s).toFixed(2)} ${(bulbTopY + 7.5 * s).toFixed(2)} ${(-5.6 * s).toFixed(2)} ${(bulbTopY + 13.8 * s).toFixed(2)} 0 ${(bulbTopY + 14.5 * s).toFixed(2)} C ${(5.6 * s).toFixed(2)} ${(bulbTopY + 13.8 * s).toFixed(2)} ${(5.2 * s).toFixed(2)} ${(bulbTopY + 7.5 * s).toFixed(2)} ${(2.6 * s).toFixed(2)} ${(bulbTopY + 4.2 * s).toFixed(2)} Z`}
                  fill={`url(#${idPrefix}-edison)`}
                  stroke="rgba(255,246,224,0.78)"
                  strokeWidth={0.75 * s}
                />
                <path
                  d={`M ${(-1.1 * s).toFixed(2)} ${(bulbTopY + 5.5 * s).toFixed(2)} L ${(-1.5 * s).toFixed(2)} ${(bulbTopY + 9.8 * s).toFixed(2)} Q 0 ${(bulbTopY + 12.2 * s).toFixed(2)} ${(1.5 * s).toFixed(2)} ${(bulbTopY + 9.8 * s).toFixed(2)} L ${(1.1 * s).toFixed(2)} ${(bulbTopY + 5.5 * s).toFixed(2)}`}
                  stroke="#FFFBE6"
                  strokeWidth={0.95 * s}
                  strokeLinecap="round"
                />
              </g>
            </g>
          );
        }

        // 'actual-lantern'
        const topY = f.drop;
        const bodyH = 14.5 * s;
        const midY = topY + bodyH * 0.56;
        return (
          <g
            key={`fix-${f.id}`}
            transform={`translate(${f.x.toFixed(1)}, ${f.y.toFixed(1)})`}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch') onActivateFixture(f.id);
            }}
            onClick={(e) => {
              e.stopPropagation();
              onActivateFixture(f.id);
            }}
            className="pointer-events-auto cursor-pointer"
          >
            <circle cx={0} cy={midY} r={17 * s} fill="transparent" />
            <g
              className={isLit ? 'animate-bell-ring' : 'animate-pendant-sway'}
              style={{
                transformOrigin: '0px 0px',
                animationDelay: isLit ? '0s' : `${f.delaySec}s`,
              }}
            >
              <line x1={0} y1={0} x2={0} y2={topY} stroke={cordColor} strokeWidth={1.05 * s} />
              <circle cx={0} cy={topY + 1.2 * s} r={1.6 * s} stroke="#B58654" strokeWidth={0.9 * s} />
              <circle
                cx={0}
                cy={midY}
                r={(isLit ? 33 : 24) * s}
                fill={isLit ? `url(#${idPrefix}-sparkHalo)` : `url(#${idPrefix}-halo)`}
                opacity={isLit ? 1 : glowOpacity}
                className="animate-string-twinkle"
                style={{ animationDelay: `${f.delaySec + 0.5}s` }}
              />
              <path
                d={`M 0 ${(topY + 2.4 * s).toFixed(2)} L ${(-5.6 * s).toFixed(2)} ${(topY + 5.4 * s).toFixed(2)} L ${(5.6 * s).toFixed(2)} ${(topY + 5.4 * s).toFixed(2)} Z`}
                fill="#9A6D44"
                stroke="#C99870"
                strokeWidth={0.55 * s}
              />
              <path
                d={`M ${(-5 * s).toFixed(2)} ${(topY + 5.4 * s).toFixed(2)} L ${(-3.9 * s).toFixed(2)} ${(topY + bodyH).toFixed(2)} L ${(3.9 * s).toFixed(2)} ${(topY + bodyH).toFixed(2)} L ${(5 * s).toFixed(2)} ${(topY + 5.4 * s).toFixed(2)} Z`}
                fill={`url(#${idPrefix}-lanternGlow)`}
                stroke="#A9794C"
                strokeWidth={0.85 * s}
              />
              <line
                x1={-1.6 * s}
                y1={topY + 5.4 * s}
                x2={-1.2 * s}
                y2={topY + bodyH}
                stroke="#9C6F47"
                strokeOpacity="0.6"
                strokeWidth={0.6 * s}
              />
              <line
                x1={1.6 * s}
                y1={topY + 5.4 * s}
                x2={1.2 * s}
                y2={topY + bodyH}
                stroke="#9C6F47"
                strokeOpacity="0.6"
                strokeWidth={0.6 * s}
              />
              <ellipse cx={0} cy={midY + 1.2 * s} rx={1.5 * s} ry={2.3 * s} fill="#FFFDF6" opacity="0.94" />
              <rect
                x={-4.5 * s}
                y={topY + bodyH}
                width={9 * s}
                height={1.8 * s}
                rx={0.7 * s}
                fill="#8B5F39"
              />
              <circle cx={0} cy={topY + bodyH + 2.9 * s} r={1 * s} fill="#C99870" />
            </g>
          </g>
        );
      })}
    </svg>
  );
};

export const WeddingStringLights: React.FC<WeddingStringLightsProps> = React.memo(({
  opacity,
  lightsOff,
  onTouchFixture,
}) => {
  const uid = useId().replace(/:/g, '');
  const [litMap, setLitMap] = useState<Record<number, number>>({});
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window === 'undefined' ? 1440 : Math.max(320, window.innerWidth)
  );

  useEffect(() => {
    const updateWidth = () => {
      const next = Math.max(320, window.innerWidth);
      setViewportWidth((prev) => (Math.abs(prev - next) <= 1 ? prev : next));
    };
    updateWidth();
    window.addEventListener('resize', updateWidth, { passive: true });
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const handleActivateFixture = (id: number) => {
    onTouchFixture?.(id);
    setLitMap((prev) => ({ ...prev, [id]: Date.now() }));
    window.setTimeout(() => {
      setLitMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 950);
  };

  if (opacity <= 0.01) return null;

  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;
  const swagCount = isMobile
    ? 3
    : isTablet
      ? 4
      : Math.min(8, Math.max(5, Math.round(viewportWidth / 270)));
  const viewHeight = isMobile
    ? 136
    : isTablet
      ? 166
      : Math.round(Math.min(280, Math.max(185, viewportWidth * 0.115)));
  const anchorY = isMobile || isTablet ? 4 : Math.round(6 + (viewportWidth > 1920 ? 3 : 0));
  const sagDepth = isMobile
    ? 28
    : isTablet
      ? 38
      : Math.round(Math.min(68, Math.max(44, viewportWidth * 0.028)));
  const scaleFactor = isMobile
    ? 0.78
    : isTablet
      ? 0.92
      : Number(Math.min(1.52, Math.max(0.96, viewportWidth / 1360)).toFixed(2));

  return (
    <div
      style={{ opacity }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[19] select-none will-change-[opacity]"
    >
      <CanopySvg
        idPrefix={`${uid}-canopy`}
        viewWidth={viewportWidth}
        viewHeight={viewHeight}
        swagCount={swagCount}
        anchorY={anchorY}
        sagDepth={sagDepth}
        scaleFactor={scaleFactor}
        lightsOff={lightsOff}
        className="block w-full"
        litMap={litMap}
        onActivateFixture={handleActivateFixture}
      />
    </div>
  );
});
