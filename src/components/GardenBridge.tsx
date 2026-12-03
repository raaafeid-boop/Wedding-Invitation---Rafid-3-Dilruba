import React from 'react';

/**
 * Layer 1 (z-[8], BEHIND couple & blooming path):
 * Seamless garden land & winding stone paths matching the bridge deck
 * at exact 1:1 elevation (y=58 crest, y=62..76 road/plank lane, y=112 river bank edge)
 * with zero vertical step seams at x=0, x=120, x=880, or x=1000.
 */
export const GardenBridgeBack: React.FC = React.memo(() => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[8] select-none"
    >
      {/* Left Garden Land & Winding Footpath Wing (exact 1:1 edge alignment at x=0) */}
      <div className="pointer-events-none absolute right-[99.85%] bottom-[calc(var(--bridge-h)*-0.5625)] h-[calc(var(--bridge-h)*1.5625)] w-[58vw]">
        <svg
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          className="h-full w-full"
          fill="none"
        >
          <defs>
            <linearGradient id="leftMeadowTurf" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#AEC4A2" />
              <stop offset="55%" stopColor="#94AE87" />
              <stop offset="100%" stopColor="#819E74" />
            </linearGradient>
            <linearGradient id="leftGardenRoad" x1="0" y1="0" x2="1" y2="0.08">
              <stop offset="0%" stopColor="#E6D5CA" />
              <stop offset="60%" stopColor="#DFCABD" />
              <stop offset="100%" stopColor="#DBC4B6" />
            </linearGradient>
          </defs>

          {/* Left garden bank sloping organically at exact y=58..112 at x=600 */}
          <path
            d="M0 52 Q185 40 370 54 Q500 62 600 58 L600 112 Q470 114 340 124 Q190 138 0 132 Z"
            fill="url(#leftMeadowTurf)"
          />
          <path
            d="M0 52 Q185 40 370 54 Q500 62 600 58"
            stroke="rgba(255,252,246,0.72)"
            strokeWidth="2.2"
          />

          {/* Winding stone garden footpath matching y=62..77 at x=600 */}
          <path
            d="M0 71 Q190 58 390 66 Q508 69 600 62 L600 77 Q508 82 390 80 Q190 75 0 92 Z"
            fill="url(#leftGardenRoad)"
          />
          <path
            d="M0 71 Q190 58 390 66 Q508 69 600 62"
            stroke="rgba(255,250,242,0.76)"
            strokeWidth="1.5"
          />
          <path
            d="M0 92 Q190 75 390 80 Q508 82 600 77"
            stroke="rgba(148,118,102,0.28)"
            strokeWidth="1.5"
          />

          {/* Natural garden flagstones leading into the bridge approach */}
          <ellipse cx="566" cy="70" rx="16" ry="3.6" fill="#EFE3DA" fillOpacity="0.62" />
          <ellipse cx="514" cy="73" rx="15" ry="3.4" fill="#E8D7CC" fillOpacity="0.58" />
          <ellipse cx="456" cy="73" rx="18" ry="3.6" fill="#EFE3DA" fillOpacity="0.56" />
          <ellipse cx="394" cy="72" rx="16" ry="3.4" fill="#E8D7CC" fillOpacity="0.52" />
          <ellipse cx="324" cy="71" rx="18" ry="3.6" fill="#EFE3DA" fillOpacity="0.52" />
          <ellipse cx="248" cy="71" rx="16" ry="3.4" fill="#E8D7CC" fillOpacity="0.48" />

          {/* Far roadside garden shrubs & wildflowers */}
          <circle cx="536" cy="52" r="14" fill="#A1B996" fillOpacity="0.9" />
          <circle cx="514" cy="55" r="11" fill="#B2C7A8" fillOpacity="0.9" />
          <circle cx="538" cy="47" r="3.1" fill="#E88AA3" />
          <circle cx="520" cy="51" r="2.5" fill="#FFF3C6" />

          <circle cx="386" cy="50" r="17" fill="#99B28D" fillOpacity="0.85" />
          <circle cx="358" cy="54" r="12.5" fill="#ACC2A2" fillOpacity="0.85" />
          <circle cx="383" cy="45" r="3.1" fill="#F2AEBE" />

          <circle cx="220" cy="46" r="18" fill="#A1B996" fillOpacity="0.82" />
          <circle cx="192" cy="51" r="13" fill="#B5C9AB" fillOpacity="0.82" />
          <circle cx="218" cy="41" r="3.3" fill="#E88AA3" />

          {/* Matching lower front meadow band exact y=77..112 at x=600 */}
          <path
            d="M0 92 Q190 75 390 80 Q508 82 600 77 L600 112 Q470 114 340 124 Q190 138 0 132 Z"
            fill="#8EA981"
          />
          <circle cx="572" cy="87" r="11" fill="#9AB58D" />
          <circle cx="550" cy="91" r="9" fill="#A9C29D" />
          <circle cx="570" cy="82" r="2.7" fill="#E88AA3" />
        </svg>
      </div>

      {/* Right Garden Land & Winding Footpath Wing (exact 1:1 edge alignment at x=1000) */}
      <div className="pointer-events-none absolute left-[99.85%] bottom-[calc(var(--bridge-h)*-0.5625)] h-[calc(var(--bridge-h)*1.5625)] w-[58vw]">
        <svg
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          className="h-full w-full"
          fill="none"
        >
          <defs>
            <linearGradient id="rightMeadowTurf" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#AEC4A2" />
              <stop offset="55%" stopColor="#94AE87" />
              <stop offset="100%" stopColor="#819E74" />
            </linearGradient>
            <linearGradient id="rightGardenRoad" x1="0" y1="0.08" x2="1" y2="0">
              <stop offset="0%" stopColor="#DBC4B6" />
              <stop offset="40%" stopColor="#DFCABD" />
              <stop offset="100%" stopColor="#E6D5CA" />
            </linearGradient>
          </defs>

          {/* Right garden bank sloping organically at exact y=58..112 at x=0 */}
          <path
            d="M0 58 Q100 62 230 54 Q415 40 600 52 L600 132 Q410 138 260 124 Q130 114 0 112 Z"
            fill="url(#rightMeadowTurf)"
          />
          <path
            d="M0 58 Q100 62 230 54 Q415 40 600 52"
            stroke="rgba(255,252,246,0.72)"
            strokeWidth="2.2"
          />

          {/* Winding stone garden footpath matching y=62..77 at x=0 */}
          <path
            d="M0 62 Q92 69 210 66 Q410 58 600 71 L600 92 Q410 75 210 80 Q92 82 0 77 Z"
            fill="url(#rightGardenRoad)"
          />
          <path
            d="M0 62 Q92 69 210 66 Q410 58 600 71"
            stroke="rgba(255,250,242,0.76)"
            strokeWidth="1.5"
          />
          <path
            d="M0 77 Q92 82 210 80 Q410 75 600 92"
            stroke="rgba(148,118,102,0.28)"
            strokeWidth="1.5"
          />

          {/* Natural garden flagstones leading out from the bridge exit */}
          <ellipse cx="34" cy="70" rx="16" ry="3.6" fill="#EFE3DA" fillOpacity="0.62" />
          <ellipse cx="86" cy="73" rx="15" ry="3.4" fill="#E8D7CC" fillOpacity="0.58" />
          <ellipse cx="144" cy="73" rx="18" ry="3.6" fill="#EFE3DA" fillOpacity="0.56" />
          <ellipse cx="206" cy="72" rx="16" ry="3.4" fill="#E8D7CC" fillOpacity="0.52" />
          <ellipse cx="276" cy="71" rx="18" ry="3.6" fill="#EFE3DA" fillOpacity="0.52" />
          <ellipse cx="352" cy="71" rx="16" ry="3.4" fill="#E8D7CC" fillOpacity="0.48" />

          {/* Far roadside garden shrubs & wildflowers */}
          <circle cx="64" cy="52" r="14" fill="#A1B996" fillOpacity="0.9" />
          <circle cx="86" cy="55" r="11" fill="#B2C7A8" fillOpacity="0.9" />
          <circle cx="62" cy="47" r="3.1" fill="#E88AA3" />
          <circle cx="80" cy="51" r="2.5" fill="#FFF3C6" />

          <circle cx="214" cy="50" r="17" fill="#99B28D" fillOpacity="0.85" />
          <circle cx="242" cy="54" r="12.5" fill="#ACC2A2" fillOpacity="0.85" />
          <circle cx="217" cy="45" r="3.1" fill="#F2AEBE" />

          <circle cx="380" cy="46" r="18" fill="#A1B996" fillOpacity="0.82" />
          <circle cx="408" cy="51" r="13" fill="#B5C9AB" fillOpacity="0.82" />
          <circle cx="382" cy="41" r="3.3" fill="#E88AA3" />

          {/* Matching lower front meadow band exact y=77..112 at x=0 */}
          <path
            d="M0 77 Q92 82 210 80 Q410 75 600 92 L600 132 Q410 138 260 124 Q130 114 0 112 Z"
            fill="#8EA981"
          />
          <circle cx="28" cy="87" r="11" fill="#9AB58D" />
          <circle cx="50" cy="91" r="9" fill="#A9C29D" />
          <circle cx="30" cy="82" r="2.7" fill="#E88AA3" />
        </svg>
      </div>

      {/* Main Bridge Back Layer: Smooth Earth-to-Bridge Road Transition, Far Rail & Plank Walkway */}
      <svg
        viewBox="0 0 1000 128"
        preserveAspectRatio="none"
        className="relative block h-[var(--bridge-h)] w-full"
        fill="none"
      >
        <defs>
          <linearGradient id="bridgeWalkwayGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6C39E" />
            <stop offset="55%" stopColor="#D3A276" />
            <stop offset="100%" stopColor="#BC8558" />
          </linearGradient>
          <linearGradient id="bridgeBackRailGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DCB389" />
            <stop offset="100%" stopColor="#AD774E" />
          </linearGradient>
          <linearGradient id="entryBankBackGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#AEC4A2" />
            <stop offset="55%" stopColor="#94AE87" />
            <stop offset="100%" stopColor="#819E74" />
          </linearGradient>
          <linearGradient id="entryRoadLeftGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#DBC4B6" />
            <stop offset="68%" stopColor="#DFC9BA" />
            <stop offset="100%" stopColor="#D8AD83" />
          </linearGradient>
          <linearGradient id="entryRoadRightGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D8AD83" />
            <stop offset="32%" stopColor="#DFC9BA" />
            <stop offset="100%" stopColor="#DBC4B6" />
          </linearGradient>
        </defs>

        {/* Left & Right Garden Bank Land matching Wings seamlessly (y=58..112 at x=0/1000) and tapering cleanly into arch underside */}
        <path
          d="M0 58 Q68 54 134 59 Q142 75 130 92 Q90 98 48 106 Q22 112 0 112 Z"
          fill="url(#entryBankBackGrad)"
        />
        <path
          d="M0 58 Q64 55 128 59"
          stroke="rgba(255,252,246,0.7)"
          strokeWidth="2"
        />

        <path
          d="M1000 58 Q932 54 866 59 Q858 75 870 92 Q910 98 952 106 Q978 112 1000 112 Z"
          fill="url(#entryBankBackGrad)"
        />
        <path
          d="M1000 58 Q936 55 872 59"
          stroke="rgba(255,252,246,0.7)"
          strokeWidth="2"
        />

        {/* Roadside garden shrubs tucked softly behind the bridge opening & exit */}
        <circle cx="84" cy="55" r="12" fill="#9BB48F" fillOpacity="0.92" />
        <circle cx="104" cy="57" r="9.5" fill="#ACC3A1" fillOpacity="0.92" />
        <circle cx="88" cy="51" r="2.8" fill="#E88AA3" />

        <circle cx="916" cy="55" r="12" fill="#9BB48F" fillOpacity="0.92" />
        <circle cx="896" cy="57" r="9.5" fill="#ACC3A1" fillOpacity="0.92" />
        <circle cx="912" cy="51" r="2.8" fill="#E88AA3" />

        {/* Far / Back Wooden Balustrade Posts */}
        <g fill="#A8744B">
          <rect x="136" y="34" width="7.5" height="30" rx="2" />
          <rect x="226" y="30.5" width="7" height="30" rx="2" />
          <rect x="317" y="28" width="7" height="30" rx="2" />
          <rect x="408" y="26.5" width="7" height="30" rx="2" />
          <rect x="496" y="26" width="8" height="30" rx="2" />
          <rect x="585" y="26.5" width="7" height="30" rx="2" />
          <rect x="676" y="28" width="7" height="30" rx="2" />
          <rect x="767" y="30.5" width="7" height="30" rx="2" />
          <rect x="856.5" y="34" width="7.5" height="30" rx="2" />
        </g>

        {/* Delicate Far Spindles */}
        <g stroke="#B8845A" strokeWidth="2.3" strokeLinecap="round" strokeOpacity="0.82">
          <line x1="167" y1="36.5" x2="167" y2="61" />
          <line x1="196" y1="35.2" x2="196" y2="60.5" />
          <line x1="258" y1="34" x2="258" y2="59" />
          <line x1="288" y1="33" x2="288" y2="58.5" />
          <line x1="349" y1="32" x2="349" y2="57.5" />
          <line x1="379" y1="31.5" x2="379" y2="57" />
          <line x1="440" y1="31" x2="440" y2="56.5" />
          <line x1="468" y1="30.8" x2="468" y2="56.2" />
          <line x1="530" y1="30.8" x2="530" y2="56.2" />
          <line x1="558" y1="31" x2="558" y2="56.5" />
          <line x1="619" y1="31.5" x2="619" y2="57" />
          <line x1="648" y1="32" x2="648" y2="57.5" />
          <line x1="710" y1="33" x2="710" y2="58.5" />
          <line x1="740" y1="34" x2="740" y2="59" />
          <line x1="802" y1="35.2" x2="802" y2="60.5" />
          <line x1="831" y1="36.5" x2="831" y2="61" />
        </g>

        {/* Smooth S-Curved Far Handrail & Mid Rail gently flaring into Garden Banks */}
        <path
          d="M114 44 Q138 35 200 32 Q500 18 800 32 Q862 35 886 44"
          stroke="url(#bridgeBackRailGrad)"
          strokeWidth="4.8"
          strokeLinecap="round"
        />
        <path
          d="M118 54 Q500 32 882 54"
          stroke="#AD7950"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeOpacity="0.86"
        />

        {/* Sunlit Arched Wooden Plank Walking Surface */}
        <path
          d="M116 61 Q500 42 884 61 L888 76 Q500 58 112 76 Z"
          fill="url(#bridgeWalkwayGrad)"
        />

        {/* Smooth Continuous Stone-to-Wood Footpath Blending right into the Bridge Opening & Exit */}
        <path
          d="M0 62 Q64 59 130 60.5 L126 75.5 Q62 76 0 77 Z"
          fill="url(#entryRoadLeftGrad)"
        />
        <path
          d="M1000 62 Q936 59 870 60.5 L874 75.5 Q938 76 1000 77 Z"
          fill="url(#entryRoadRightGrad)"
        />
        {/* Flush recessed stepping stones blending earth road onto timber deck */}
        <ellipse cx="42" cy="69" rx="16" ry="3.4" fill="#EFE3DA" fillOpacity="0.65" />
        <ellipse cx="86" cy="67.5" rx="14" ry="3.1" fill="#EFE3DA" fillOpacity="0.58" />
        <ellipse cx="117" cy="67" rx="10" ry="2.6" fill="#E9D6C8" fillOpacity="0.48" />
        <ellipse cx="958" cy="69" rx="16" ry="3.4" fill="#EFE3DA" fillOpacity="0.65" />
        <ellipse cx="914" cy="67.5" rx="14" ry="3.1" fill="#EFE3DA" fillOpacity="0.58" />
        <ellipse cx="883" cy="67" rx="10" ry="2.6" fill="#E9D6C8" fillOpacity="0.48" />

        {/* Far plank edge shadow & sunlit wood grain joints */}
        <path
          d="M126 61.2 Q500 42.5 874 61.2"
          stroke="rgba(128, 78, 46, 0.42)"
          strokeWidth="1.6"
        />
        <path
          d="M120 67.5 Q500 49.5 880 67.5"
          stroke="rgba(255, 245, 232, 0.42)"
          strokeWidth="1.2"
        />
        <g stroke="#9F6943" strokeOpacity="0.38" strokeWidth="1.4" strokeLinecap="round">
          <line x1="154" y1="60" x2="146" y2="73.5" />
          <line x1="196" y1="58" x2="189" y2="71.5" />
          <line x1="238" y1="56.5" x2="232" y2="70" />
          <line x1="280" y1="55" x2="275" y2="68.5" />
          <line x1="322" y1="53.8" x2="318" y2="67.2" />
          <line x1="364" y1="52.8" x2="361" y2="66.2" />
          <line x1="406" y1="52" x2="404" y2="65.4" />
          <line x1="448" y1="51.4" x2="447" y2="64.8" />
          <line x1="490" y1="51.1" x2="490" y2="64.5" />
          <line x1="532" y1="51.1" x2="533" y2="64.5" />
          <line x1="574" y1="51.4" x2="576" y2="64.8" />
          <line x1="616" y1="52" x2="619" y2="65.4" />
          <line x1="658" y1="52.8" x2="662" y2="66.2" />
          <line x1="700" y1="53.8" x2="705" y2="67.2" />
          <line x1="742" y1="55" x2="748" y2="68.5" />
          <line x1="784" y1="56.5" x2="791" y2="70" />
          <line x1="826" y1="58" x2="834" y2="71.5" />
          <line x1="864" y1="60" x2="872" y2="73.5" />
        </g>
      </svg>
    </div>
  );
});

/**
 * Layer 2 (z-[14], IN FRONT OF couple's ankles/shoes):
 * Smoothly arched front wooden balustrade, toe-curb, low mossy curb stones
 * tucked neatly BELOW the walkway (never blocking the road opening/exit),
 * arched timber fascia, river pilings, warm lanterns & blended garden verges.
 */
export const GardenBridgeFront: React.FC = React.memo(() => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[14] select-none"
    >
      <svg
        viewBox="0 0 1000 128"
        preserveAspectRatio="none"
        className="block h-[var(--bridge-h)] w-full"
        fill="none"
      >
        <defs>
          <linearGradient id="frontFasciaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#BA8358" />
            <stop offset="50%" stopColor="#945E3B" />
            <stop offset="100%" stopColor="#704327" />
          </linearGradient>
          <linearGradient id="frontRailTopGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ECCAA6" />
            <stop offset="50%" stopColor="#C99468" />
            <stop offset="100%" stopColor="#9F6A42" />
          </linearGradient>
          <linearGradient id="frontCurbGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D7A77D" />
            <stop offset="100%" stopColor="#A67049" />
          </linearGradient>
          <linearGradient id="archAbutmentStoneGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DDD2CA" />
            <stop offset="60%" stopColor="#BEB0A6" />
            <stop offset="100%" stopColor="#96877E" />
          </linearGradient>
          <linearGradient id="submergedPilingGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4F7980" stopOpacity="0.72" />
            <stop offset="55%" stopColor="#4C828E" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#4A8694" stopOpacity="0.1" />
          </linearGradient>
          <radialGradient id="frontLanternGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF9DB" stopOpacity="0.95" />
            <stop offset="52%" stopColor="#F8C775" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#F8C775" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Left & Right Wooden Support Pilings above waterline (y <= 94) */}
        <rect x="214" y="70" width="14" height="24.5" rx="2" fill="#6D4126" />
        <rect x="378" y="65" width="14" height="29.5" rx="2" fill="#6D4126" />
        <rect x="608" y="65" width="14" height="29.5" rx="2" fill="#6D4126" />
        <rect x="772" y="70" width="14" height="24.5" rx="2" fill="#6D4126" />

        <rect x="216.5" y="72" width="3" height="22" rx="1.5" fill="#9E6B47" fillOpacity="0.58" />
        <rect x="380.5" y="67" width="3" height="27" rx="1.5" fill="#9E6B47" fillOpacity="0.58" />
        <rect x="610.5" y="67" width="3" height="27" rx="1.5" fill="#9E6B47" fillOpacity="0.58" />
        <rect x="774.5" y="72" width="3" height="22" rx="1.5" fill="#9E6B47" fillOpacity="0.58" />

        {/* Submerged Piling Legs extending under river water (y = 94..128) */}
        <rect x="214" y="94" width="14" height="33" rx="2" fill="url(#submergedPilingGrad)" />
        <rect x="378" y="94" width="14" height="34" rx="2" fill="url(#submergedPilingGrad)" />
        <rect x="608" y="94" width="14" height="34" rx="2" fill="url(#submergedPilingGrad)" />
        <rect x="772" y="94" width="14" height="33" rx="2" fill="url(#submergedPilingGrad)" />

        {/* Horizontal timber cross-braces above water */}
        <path d="M226 91 L381 80" stroke="#7E4F31" strokeWidth="3.6" strokeLinecap="round" opacity="0.88" />
        <path d="M619 80 L774 91" stroke="#7E4F31" strokeWidth="3.6" strokeLinecap="round" opacity="0.88" />

        {/* Waterline foam rings & gentle river ripples lapping around each submerged leg (y=94) */}
        <g stroke="rgba(255, 253, 248, 0.78)" strokeLinecap="round" fill="none">
          <ellipse cx="221" cy="94" rx="13" ry="2.6" strokeWidth="1.4" />
          <ellipse cx="221" cy="94.5" rx="19" ry="3.6" strokeWidth="0.9" strokeOpacity="0.48" />
          <ellipse cx="385" cy="94" rx="13" ry="2.6" strokeWidth="1.4" />
          <ellipse cx="385" cy="94.5" rx="19" ry="3.6" strokeWidth="0.9" strokeOpacity="0.48" />
          <ellipse cx="615" cy="94" rx="13" ry="2.6" strokeWidth="1.4" />
          <ellipse cx="615" cy="94.5" rx="19" ry="3.6" strokeWidth="0.9" strokeOpacity="0.48" />
          <ellipse cx="779" cy="94" rx="13" ry="2.6" strokeWidth="1.4" />
          <ellipse cx="779" cy="94.5" rx="19" ry="3.6" strokeWidth="0.9" strokeOpacity="0.48" />
        </g>

        {/* Graceful Continuous Arched Under-Bridge Timber Fascia Beam */}
        <path
          d="M104 75 Q500 54 896 75 L896 90 Q500 71 104 90 Z"
          fill="url(#frontFasciaGrad)"
        />
        <path
          d="M104 76 Q500 55 896 76"
          stroke="#E0B58B"
          strokeOpacity="0.48"
          strokeWidth="1.4"
        />

        {/* Brass Timber Bolt Rivets along arched fascia */}
        <g fill="#E5C08D" fillOpacity="0.8">
          <circle cx="164" cy="78" r="1.7" />
          <circle cx="220" cy="75" r="1.7" />
          <circle cx="300" cy="72" r="1.7" />
          <circle cx="385" cy="70" r="1.7" />
          <circle cx="468" cy="69" r="1.7" />
          <circle cx="532" cy="69" r="1.7" />
          <circle cx="615" cy="70" r="1.7" />
          <circle cx="700" cy="72" r="1.7" />
          <circle cx="780" cy="75" r="1.7" />
          <circle cx="836" cy="78" r="1.7" />
        </g>

        {/* Smoothly Arched Front Timber Toe-Curb flaring out softly onto roadside edges */}
        <path
          d="M114 70 Q500 50 886 70 L886 77 Q500 57 114 77 Z"
          fill="url(#frontCurbGrad)"
        />
        <path
          d="M114 70 Q500 50 886 70"
          stroke="#FFF2DF"
          strokeOpacity="0.72"
          strokeWidth="1.4"
        />

        {/* Open Front Wooden Balusters (couple runs behind these open railings) */}
        <g stroke="#B88257" strokeWidth="2.3" strokeLinecap="round">
          <line x1="170" y1="46.5" x2="170" y2="69" />
          <line x1="202" y1="45" x2="202" y2="68" />
          <line x1="270" y1="42" x2="270" y2="65.5" />
          <line x1="304" y1="41" x2="304" y2="64.5" />
          <line x1="372" y1="39.5" x2="372" y2="63" />
          <line x1="406" y1="39" x2="406" y2="62.5" />
          <line x1="474" y1="38.5" x2="474" y2="62" />
          <line x1="526" y1="38.5" x2="526" y2="62" />
          <line x1="594" y1="39" x2="594" y2="62.5" />
          <line x1="628" y1="39.5" x2="628" y2="63" />
          <line x1="696" y1="41" x2="696" y2="64.5" />
          <line x1="730" y1="42" x2="730" y2="65.5" />
          <line x1="798" y1="45" x2="798" y2="68" />
          <line x1="830" y1="46.5" x2="830" y2="69" />
        </g>

        {/* Front Structural Rail Posts */}
        <g fill="#A97349">
          <rect x="232" y="40" width="7.5" height="29" rx="2" />
          <rect x="334" y="37.5" width="7.5" height="29" rx="2" />
          <rect x="436" y="35.5" width="7.5" height="29" rx="2" />
          <rect x="496" y="35" width="8" height="29" rx="2" />
          <rect x="556.5" y="35.5" width="7.5" height="29" rx="2" />
          <rect x="658.5" y="37.5" width="7.5" height="29" rx="2" />
          <rect x="760.5" y="40" width="7.5" height="29" rx="2" />
        </g>

        {/* Smooth S-Curved Front Handrail flaring naturally down into Entry Posts */}
        <path
          d="M112 52 Q134 42 200 39 Q500 24 800 39 Q866 42 888 52"
          stroke="url(#frontRailTopGrad)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M112 50.3 Q134 40.3 200 37.3 Q500 22.3 800 37.3 Q866 40.3 888 50.3"
          stroke="#FFF7EA"
          strokeOpacity="0.68"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M116 61 Q500 39 884 61"
          stroke="#BC865B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Subtle Stone Retaining Stones tucked neatly BELOW the road curb (zero road blockage!) */}
        <path
          d="M72 78 Q108 75 138 77 Q152 84 148 96 Q116 96 86 92 Q66 86 72 78 Z"
          fill="url(#archAbutmentStoneGrad)"
        />
        <path
          d="M928 78 Q892 75 862 77 Q848 84 852 96 Q884 96 914 92 Q934 86 928 78 Z"
          fill="url(#archAbutmentStoneGrad)"
        />

        {/* Rounded Entry Timber Posts flanking front edge of Opening & Exit */}
        <rect x="116" y="43" width="12" height="31" rx="4" fill="#9A643D" />
        <rect x="114" y="41" width="16" height="4.5" rx="2" fill="#BA8358" />
        <g transform="translate(122, 34)">
          <circle cx="0" cy="0" r="15" fill="url(#frontLanternGlow)" />
          <rect x="-4.5" y="3.5" width="9" height="2.8" rx="1.2" fill="#7D4E30" />
          <rect x="-3.5" y="-3" width="7" height="6.8" rx="1.8" fill="#FFF4C9" stroke="#7D4E30" strokeWidth="1.2" />
          <path d="M-5.2 -3 L0 -7 L5.2 -3 Z" fill="#6F4327" />
        </g>

        <rect x="872" y="43" width="12" height="31" rx="4" fill="#9A643D" />
        <rect x="870" y="41" width="16" height="4.5" rx="2" fill="#BA8358" />
        <g transform="translate(878, 34)">
          <circle cx="0" cy="0" r="15" fill="url(#frontLanternGlow)" />
          <rect x="-4.5" y="3.5" width="9" height="2.8" rx="1.2" fill="#7D4E30" />
          <rect x="-3.5" y="-3" width="7" height="6.8" rx="1.8" fill="#FFF4C9" stroke="#7D4E30" strokeWidth="1.2" />
          <path d="M-5.2 -3 L0 -7 L5.2 -3 Z" fill="#6F4327" />
        </g>

        {/* Continuous Front Grass Verge & Rose Bushes matching Outer Wings cleanly (y=77..112 at x=0/1000) */}
        <g>
          <path d="M0 77 Q66 75 118 82 Q128 91 114 98 Q62 104 0 112 Z" fill="#8EA981" />
          <circle cx="78" cy="84" r="12" fill="#9AB58D" />
          <circle cx="99" cy="88" r="9.5" fill="#A9C29D" />
          <circle cx="42" cy="85" r="13" fill="#93AE85" />
          <circle cx="16" cy="86" r="10.5" fill="#A5BF99" />
          <circle cx="75" cy="79" r="2.9" fill="#E88AA3" />
          <circle cx="90" cy="85" r="2.4" fill="#FFF4CB" />
          <circle cx="40" cy="80" r="2.9" fill="#F29EB0" />
          <circle cx="22" cy="82" r="2.3" fill="#FFF4CB" />

          <path d="M1000 77 Q934 75 882 82 Q872 91 886 98 Q938 104 1000 112 Z" fill="#8EA981" />
          <circle cx="922" cy="84" r="12" fill="#9AB58D" />
          <circle cx="901" cy="88" r="9.5" fill="#A9C29D" />
          <circle cx="958" cy="85" r="13" fill="#93AE85" />
          <circle cx="984" cy="86" r="10.5" fill="#A5BF99" />
          <circle cx="925" cy="79" r="2.9" fill="#E88AA3" />
          <circle cx="910" cy="85" r="2.4" fill="#FFF4CB" />
          <circle cx="960" cy="80" r="2.9" fill="#F29EB0" />
          <circle cx="978" cy="82" r="2.3" fill="#FFF4CB" />
        </g>
      </svg>
    </div>
  );
});
