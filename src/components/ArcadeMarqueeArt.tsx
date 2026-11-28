import React from 'react';

export const ArcadeMarqueeArt: React.FC = () => {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B1120] via-[#131C35] to-[#080B14]">
      {/* Spotlight cone */}
      <svg
        viewBox="0 0 600 320"
        className="h-full w-full object-cover"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="spotBeam" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FACC15" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FACC15" stopOpacity="0.03" />
          </linearGradient>
          <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FACC15" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Skyline silhouettes */}
        <rect x="0" y="120" width="90" height="200" fill="#0A0F1E" />
        <rect x="95" y="80" width="75" height="240" fill="#0F172A" />
        <rect x="440" y="70" width="85" height="250" fill="#0F172A" />
        <rect x="530" y="110" width="70" height="210" fill="#0A0F1E" />

        {/* Spotlight */}
        <polygon points="260,0 340,0 440,300 160,300" fill="url(#spotBeam)" />
        <ellipse cx="300" cy="276" rx="135" ry="26" fill="url(#floorGlow)" />

        {/* Iconic Smooth Criminal 45-degree Anti-Gravity Lean Silhouette */}
        <g transform="translate(275, 272) rotate(32)">
          {/* Trousers & Spats */}
          <rect x="-12" y="-75" width="12" height="72" fill="#E2E8F0" />
          <rect x="2" y="-75" width="12" height="72" fill="#F8FAFC" />
          <rect x="-13" y="-6" width="18" height="8" rx="2" fill="#0F172A" />
          <rect x="2" y="-6" width="18" height="8" rx="2" fill="#0F172A" />

          {/* White Pinstripe Jacket */}
          <rect x="-17" y="-142" width="36" height="70" rx="5" fill="#F8FAFC" />
          <line x1="-10" y1="-140" x2="-10" y2="-74" stroke="#334155" strokeWidth="1.2" opacity="0.3" />
          <line x1="0" y1="-140" x2="0" y2="-74" stroke="#334155" strokeWidth="1.2" opacity="0.3" />
          <line x1="10" y1="-140" x2="10" y2="-74" stroke="#334155" strokeWidth="1.2" opacity="0.3" />

          {/* Blue Shirt & White Tie */}
          <polygon points="-6,-142 10,-142 2,-112" fill="#1D4ED8" />
          <polygon points="0,-139 4,-139 5,-112 2,-107 -1,-112" fill="#FFFFFF" />

          {/* Blue Armband */}
          <rect x="-18" y="-122" width="9" height="6" fill="#1D4ED8" />

          {/* Head */}
          <circle cx="2" cy="-157" r="14" fill="#D99B72" />
          {/* Tilted White Fedora */}
          <g transform="translate(4, -168) rotate(-14)">
            <polygon points="-16,0 -11,-18 11,-18 16,0" fill="#F8FAFC" />
            <rect x="-15" y="-5" width="30" height="5" fill="#0F172A" />
            <ellipse cx="3" cy="0" rx="27" ry="6" fill="#FFFFFF" />
          </g>
        </g>

        {/* Gold Sparkles */}
        <path d="M430 92 L434 104 L446 108 L434 112 L430 124 L426 112 L414 108 L426 104 Z" fill="#FDE047" />
        <path d="M170 152 L173 160 L181 163 L173 166 L170 174 L167 166 L159 163 L167 160 Z" fill="#F8FAFC" />
      </svg>
    </div>
  );
};
