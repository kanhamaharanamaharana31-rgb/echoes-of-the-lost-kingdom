import React from 'react';

interface TitleScreenProps {
  hasSave: boolean;
  onNewAdventure: () => void;
  onContinueAdventure: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  onNewAdventure,
  onContinueAdventure,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-12">
      {/* Subtle left-side scrim for crisp typography legibility while leaving the 3D world tour open */}
      <div
        className="fixed inset-y-0 left-0 w-full md:w-[540px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,13,10,0.88) 0%, rgba(8,13,10,0.58) 65%, rgba(8,13,10,0) 100%)',
        }}
      />

      {/* Top/Middle Left Lockup */}
      <div className="relative z-10 max-w-md mt-4 md:mt-14 pointer-events-auto">
        {/* Bespoke SVG Title Emblem */}
        <svg
          viewBox="0 0 360 118"
          className="w-full max-w-[360px] mb-5 drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)]"
          role="img"
          aria-label="Echoes of the Lost Kingdom"
        >
          {/* Ornamental crest crown */}
          <g stroke="#d4a853" strokeWidth="1.6" fill="none">
            <path d="M24 22 H142 L154 10 L166 22 H194 L206 10 L218 22 H336" />
            <polygon points="180,4 188,16 180,28 172,16" fill="#d4a853" fillOpacity="0.25" />
            <circle cx="180" cy="16" r="2.5" fill="#fde68a" />
          </g>
          <text
            x="0"
            y="64"
            fill="#f7f2e7"
            fontFamily="Cinzel, Georgia, serif"
            fontWeight="700"
            fontSize="36"
            letterSpacing="3"
          >
            ECHOES
          </text>
          <text
            x="2"
            y="88"
            fill="#d4a853"
            fontFamily="Cinzel, Georgia, serif"
            fontWeight="600"
            fontSize="16"
            letterSpacing="4.5"
          >
            OF THE LOST KINGDOM
          </text>
          <line x1="0" y1="104" x2="260" y2="104" stroke="#d4a853" strokeOpacity="0.45" strokeWidth="1" />
        </svg>

        <p className="text-sm md:text-base text-[#d5d8d0] leading-relaxed mb-8 max-w-sm">
          Explore four untamed realms, gather ancient relics, survive the wilds, and awaken the forgotten crown.
        </p>

        {/* Primary Menu Actions (<= 3 actions) */}
        <div className="flex flex-col gap-3 w-full max-w-[270px]">
          {hasSave && (
            <button
              type="button"
              data-start="true"
              onClick={onContinueAdventure}
              className="w-full py-3 px-6 text-left font-display text-sm tracking-wider font-semibold bg-[#d4a853] text-[#111510] hover:bg-[#e5bc6a] active:scale-[0.99] transition-colors rounded-md shadow-lg cursor-pointer whitespace-nowrap"
            >
              Continue Adventure
            </button>
          )}

          <button
            type="button"
            data-start={hasSave ? undefined : 'true'}
            onClick={onNewAdventure}
            className={`w-full py-3 px-6 text-left font-display text-sm tracking-wider font-semibold transition-colors rounded-md cursor-pointer whitespace-nowrap ${
              hasSave
                ? 'bg-[#17201b] text-[#f3efe6] border border-[#d4a853]/45 hover:bg-[#212d26]'
                : 'bg-[#d4a853] text-[#111510] hover:bg-[#e5bc6a] shadow-lg'
            }`}
          >
            New Adventure
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-6 text-left text-sm font-medium bg-[#121915]/90 text-[#c9cec6] border border-white/15 hover:border-[#d4a853]/50 hover:text-white transition-colors rounded-md cursor-pointer whitespace-nowrap"
          >
            Settings &amp; Graphics
          </button>
        </div>
      </div>

      {/* Bottom flat borderless control hint line */}
      <div className="relative z-10 text-xs text-[#c7cbc2]/85 hud-text-shadow tracking-wide">
        WASD Move · Mouse Look · Space Jump · Shift Sprint · E Interact · Click Attack · Q Dodge · I Inventory · Esc Pause
      </div>
    </div>
  );
};
