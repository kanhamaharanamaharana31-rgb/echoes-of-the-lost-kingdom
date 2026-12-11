import React from 'react';
import { HUDState } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onSave: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onSave,
  onOpenSettings,
  onExitToMenu,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
    <div
      role="dialog"
      aria-label="Game Paused"
      className="w-full max-w-sm bg-[#101813] border border-[#d4a853]/50 rounded-lg shadow-2xl p-6 text-[#f3efe6]"
    >
      <h2 className="font-display text-2xl font-bold text-[#f3d485] text-center mb-1">
        Expedition Paused
      </h2>
      <p className="text-xs text-[#9fa99f] text-center mb-6">
        Take a breath before returning to the wilds.
      </p>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-2.5 px-4 rounded-md bg-[#d4a853] hover:bg-[#e5bc6a] text-[#111510] font-semibold text-sm cursor-pointer"
        >
          Resume Adventure
        </button>
        <button
          type="button"
          onClick={() => {
            onSave();
            onResume();
          }}
          className="w-full py-2.5 px-4 rounded-md bg-[#18241d] hover:bg-[#223228] border border-white/15 text-sm font-medium cursor-pointer"
        >
          Save Progress
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 px-4 rounded-md bg-[#18241d] hover:bg-[#223228] border border-white/15 text-sm font-medium cursor-pointer"
        >
          Settings
        </button>
        <button
          type="button"
          onClick={onExitToMenu}
          className="w-full py-2.5 px-4 rounded-md bg-transparent hover:bg-white/10 border border-white/15 text-sm font-medium text-[#cfd6ce] cursor-pointer"
        >
          Exit to Menu
        </button>
      </div>
    </div>
  </div>
);

interface OutcomeModalProps {
  hud: HUDState;
  onRetryOrContinue: () => void;
  onExitToMenu: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  hud,
  onRetryOrContinue,
  onExitToMenu,
}) => {
  const isVictory = hud.outcome === 'victory';
  const mins = Math.floor(hud.stats.playTimeSeconds / 60);
  const secs = Math.floor(hud.stats.playTimeSeconds % 60);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-label={isVictory ? 'Victory' : 'Expedition Fallen'}
        className="w-full max-w-md bg-[#101813] border border-[#d4a853]/55 rounded-lg shadow-2xl p-6 text-[#f3efe6]"
      >
        <h2
          className={`font-display text-2xl font-bold text-center mb-1 ${
            isVictory ? 'text-[#fde047]' : 'text-red-400'
          }`}
        >
          {isVictory ? 'The Lost Kingdom Awakens' : 'Fallen in the Wilds'}
        </h2>
        <p className="text-xs text-[#c2c9c0] text-center mb-5 leading-relaxed">
          {isVictory
            ? 'You conquered all four realms, solved the ancient trials, and restored the Crown of Aethelgard.'
            : 'Your strength gave out before the realm yielded its secrets. Rise again from your last checkpoint.'}
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-6">
          <StatTile label="Missions" value={`${hud.completedMissions.length}/7`} />
          <StatTile label="Enemies" value={String(hud.stats.enemiesDefeated)} />
          <StatTile label="Time" value={`${mins}m ${secs}s`} />
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetryOrContinue}
            className="w-full py-2.5 px-4 rounded-md bg-[#d4a853] hover:bg-[#e5bc6a] text-[#111510] font-semibold text-sm cursor-pointer"
          >
            {isVictory ? 'Play New Adventure' : 'Continue From Last Save'}
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="w-full py-2.5 px-4 rounded-md bg-[#18241d] hover:bg-[#223228] border border-white/15 text-sm font-medium cursor-pointer"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="p-3 rounded-md bg-[#141f19] border border-white/10 text-center">
    <div className="text-[11px] text-[#9fa99f]">{label}</div>
    <div className="font-mono-tabular text-base font-bold text-[#f3d485] mt-0.5">{value}</div>
  </div>
);
