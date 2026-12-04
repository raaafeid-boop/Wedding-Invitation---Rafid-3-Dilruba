import React, { useId } from 'react';
import { type LanternTheme } from '../utils/lanternThemes';

interface RealisticSkyLanternProps {
  theme: LanternTheme;
  className?: string;
  showHangingCord?: boolean;
  intenseGlow?: boolean;
}

export const RealisticSkyLantern: React.FC<RealisticSkyLanternProps> = React.memo(({
  theme,
  className = 'h-14 w-12',
  showHangingCord = false,
  intenseGlow = false,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  return (
    <svg
      viewBox={showHangingCord ? '0 0 80 106' : '0 0 80 90'}
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        {/* Colored translucent rice paper outer tone (warmest & brightest near bottom heat source) */}
        <linearGradient id={`${uid}-paper`} x1="40" y1="6" x2="40" y2="79" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={theme.bottom} stopOpacity={intenseGlow ? '0.94' : '0.84'} />
          <stop offset="48%" stopColor={theme.mid} stopOpacity={intenseGlow ? '0.9' : '0.74'} />
          <stop offset="86%" stopColor={theme.top} stopOpacity={intenseGlow ? '0.94' : '0.82'} />
          <stop offset="100%" stopColor="#FFE6AE" stopOpacity={intenseGlow ? '0.96' : '0.84'} />
        </linearGradient>

        {/* Internal subsurface candle illumination radiating upward from burner */}
        <radialGradient id={`${uid}-innerGlow`} cx="50%" cy="72%" r="64%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={intenseGlow ? '0.92' : '0.78'} />
          <stop offset="32%" stopColor="#FFE7A3" stopOpacity={intenseGlow ? '0.72' : '0.54'} />
          <stop offset="68%" stopColor={theme.top} stopOpacity="0.22" />
          <stop offset="100%" stopColor={theme.bottom} stopOpacity="0" />
        </radialGradient>

        {/* Left 3D curvature highlight & right warm depth shadow */}
        <linearGradient id={`${uid}-facet`} x1="14" y1="36" x2="66" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="65%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor={theme.rim} stopOpacity="0.24" />
        </linearGradient>

        {/* Soft downward light spill escaping open bamboo mouth */}
        <radialGradient id={`${uid}-mouthGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7D6" stopOpacity={intenseGlow ? '0.85' : '0.58'} />
          <stop offset="55%" stopColor="#FFB85C" stopOpacity={intenseGlow ? '0.35' : '0.2'} />
          <stop offset="100%" stopColor="#FFB85C" stopOpacity="0" />
        </radialGradient>

        {/* Layered inner open ring */}
        <radialGradient id={`${uid}-throat`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF4D0" stopOpacity="0.95" />
          <stop offset="58%" stopColor="#8C3D18" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#3B1A0D" stopOpacity="0.95" />
        </radialGradient>

        {/* Multi-layer realistic flame aura */}
        <radialGradient id={`${uid}-flameHalo`} cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="38%" stopColor="#FFE082" stopOpacity="0.72" />
          <stop offset="75%" stopColor="#FF9E3D" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FF9E3D" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft light spill illuminating the air directly below the open ring */}
      <ellipse cx="40" cy="80" rx="20" ry="7.5" fill={`url(#${uid}-mouthGlow)`} />

      {/* Main translucent rice-paper body */}
      <path
        d="M15 30C14 14 25 5 40 5C55 5 66 14 65 30L56 72C55.2 76 48.5 79 40 79C31.5 79 24.8 76 24 72L15 30Z"
        fill={`url(#${uid}-paper)`}
      />

      {/* Internal candle heat bloom glowing through the rice paper */}
      <path
        d="M15 30C14 14 25 5 40 5C55 5 66 14 65 30L56 72C55.2 76 48.5 79 40 79C31.5 79 24.8 76 24 72L15 30Z"
        fill={`url(#${uid}-innerGlow)`}
      />

      {/* Subtle 3D cylindrical/hexagonal paper panel shading */}
      <path
        d="M15 30C14 14 25 5 40 5C55 5 66 14 65 30L56 72C55.2 76 48.5 79 40 79C31.5 79 24.8 76 24 72L15 30Z"
        fill={`url(#${uid}-facet)`}
      />

      {/* Horizontal rice-paper glued panel seams */}
      <path
        d="M15.3 29.5C24 34 56 34 64.7 29.5"
        stroke={theme.rib}
        strokeOpacity="0.24"
        strokeWidth="0.9"
      />
      <path
        d="M19.8 51.5C28 55.2 52 55.2 60.2 51.5"
        stroke={theme.rib}
        strokeOpacity="0.22"
        strokeWidth="0.85"
      />

      {/* Vertical structural bamboo ribs beneath rice paper */}
      <path
        d="M27.5 7.6C24.4 27 25.4 53 29.2 77.6"
        stroke={theme.rib}
        strokeOpacity="0.46"
        strokeWidth="1.05"
      />
      <path
        d="M40 5.2L40 78.6"
        stroke={theme.rib}
        strokeOpacity="0.26"
        strokeWidth="0.9"
      />
      <path
        d="M52.5 7.6C55.6 27 54.6 53 50.8 77.6"
        stroke={theme.rib}
        strokeOpacity="0.46"
        strokeWidth="1.05"
      />

      {/* Left crisp paper fold highlight */}
      <path
        d="M19.2 22C17.8 29 19.8 46 23.8 64"
        stroke="rgba(255,255,255,0.62)"
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      {/* Outer silhouette seam */}
      <path
        d="M15 30C14 14 25 5 40 5C55 5 66 14 65 30L56 72C55.2 76 48.5 79 40 79C31.5 79 24.8 76 24 72L15 30Z"
        stroke={theme.stroke}
        strokeOpacity="0.58"
        strokeWidth="1.2"
      />

      {/* Darkened inner mouth / throat visible at bottom */}
      <ellipse
        cx="40"
        cy="75.8"
        rx="16"
        ry="4.2"
        fill={theme.rim}
      />
      <ellipse
        cx="40"
        cy="75.9"
        rx="13.6"
        ry="3.1"
        fill={`url(#${uid}-throat)`}
      />

      {/* Crossed thin metal wires holding the wax fuel cell */}
      <line x1="27.2" y1="75.2" x2="52.8" y2="76.7" stroke="#4D2918" strokeOpacity="0.82" strokeWidth="0.9" />
      <line x1="27.2" y1="76.7" x2="52.8" y2="75.2" stroke="#4D2918" strokeOpacity="0.82" strokeWidth="0.9" />

      {/* Fuel cell block at wire center */}
      <rect x="37.2" y="72.4" width="5.6" height="3.2" rx="1" fill="#462212" />

      {/* Inner radial flame bloom */}
      <circle cx="40" cy="63" r="14" fill={`url(#${uid}-flameHalo)`} />

      {/* Realistic Teardrop Flickering Candle Flame */}
      <g className="animate-candle-flicker">
        <path
          d="M40 54.5C43.8 60.5 45.2 66.8 44 70.6C43 73 41.6 73.8 40 73.8C38.4 73.8 37 73 36 70.6C34.8 66.8 36.2 60.5 40 54.5Z"
          fill="#FFAD3B"
          fillOpacity="0.72"
        />
        <path
          d="M40 57.5C42.6 62 43.4 66.8 42.6 69.8C41.9 71.8 41 72.6 40 72.6C39 72.6 38.1 71.8 37.4 69.8C36.6 66.8 37.4 62 40 57.5Z"
          fill="#FFE491"
          fillOpacity="0.94"
        />
        <ellipse cx="40" cy="67.5" rx="1.6" ry="3.4" fill="#FFFFFF" />
      </g>

      {/* Delicate silk suspension thread & gold bead when carrying a blessing card */}
      {showHangingCord && (
        <>
          <line
            x1="40"
            y1="79.8"
            x2="40"
            y2="99"
            stroke={theme.stroke}
            strokeOpacity="0.72"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <circle cx="40" cy="100.5" r="2.2" fill="#E8BA73" stroke={theme.rim} strokeWidth="0.7" />
        </>
      )}
    </svg>
  );
});
