import React from 'react';
import { X } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const QUALITIES: { id: GraphicsQuality; label: string; note: string }[] = [
  { id: 'low', label: 'Low', note: 'Android & entry devices' },
  { id: 'medium', label: 'Medium', note: 'Standard laptops & mobile' },
  { id: 'high', label: 'High', note: 'Modern laptops & phones' },
  { id: 'ultra', label: 'Ultra', note: 'Desktop GPUs & full foliage' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-label="Game Settings"
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-[#101813] border border-[#d4a853]/45 rounded-lg shadow-2xl p-5 sm:p-6 text-[#f3efe6]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-5">
          <h2 className="font-display text-xl font-bold text-[#f3d485]">Settings</h2>
          <button
            type="button"
            aria-label="Close Settings"
            onClick={onClose}
            className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-semibold text-[#d4a853] mb-2">Graphics Preset</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUALITIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q.id })}
                  className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                    settings.graphicsQuality === q.id
                      ? 'bg-[#d4a853] text-[#111510] border-[#fde68a]'
                      : 'bg-[#141f19] text-[#e5e8e1] border-white/15 hover:border-white/35'
                  }`}
                >
                  <div className="text-xs font-bold">{q.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      settings.graphicsQuality === q.id ? 'text-[#2b2619]' : 'text-[#9fa99f]'
                    }`}
                  >
                    {q.note}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Audio Controls */}
          <div className="flex flex-col gap-3 p-3.5 rounded-md bg-[#141f19] border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#d4a853]">Audio</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                  settings.muted
                    ? 'bg-red-900/60 text-red-100 border border-red-400/40'
                    : 'bg-emerald-900/50 text-emerald-100 border border-emerald-400/35'
                }`}
              >
                {settings.muted ? 'Muted' : 'Sound On'}
              </button>
            </div>

            <SliderRow
              label="Master Volume"
              value={settings.masterVolume}
              onChange={(v) => onUpdateSettings({ masterVolume: v })}
            />
            <SliderRow
              label="Ambient Nature"
              value={settings.ambientVolume}
              onChange={(v) => onUpdateSettings({ ambientVolume: v })}
            />
            <SliderRow
              label="Combat & SFX"
              value={settings.sfxVolume}
              onChange={(v) => onUpdateSettings({ sfxVolume: v })}
            />
          </div>

          {/* Camera & Touch Controls */}
          <div className="flex flex-col gap-3 p-3.5 rounded-md bg-[#141f19] border border-white/10">
            <SliderRow
              label="Camera Distance"
              min={3.8}
              max={10}
              step={0.2}
              value={settings.cameraDistance}
              onChange={(v) => onUpdateSettings({ cameraDistance: v })}
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#cfd6ce]">On-Screen Touch Controls</span>
              <div className="flex items-center gap-1 bg-[#0c130f] p-1 rounded border border-white/10">
                {(['auto', 'on', 'off'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ showTouchControls: mode })}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                      settings.showTouchControls === mode
                        ? 'bg-[#d4a853] text-[#111510]'
                        : 'text-[#9fa99f] hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Reset Save */}
          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs text-[#9fa99f]">Erase saved progress in this browser</span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                onClose();
              }}
              className="px-3.5 py-2 rounded-md bg-red-950/80 hover:bg-red-900 border border-red-400/40 text-xs font-semibold text-red-100 cursor-pointer"
            >
              Reset Progress
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}> = ({ label, value, min = 0, max = 1, step = 0.05, onChange }) => (
  <label className="flex items-center justify-between gap-4 text-xs text-[#cfd6ce]">
    <span className="whitespace-nowrap">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-36 accent-[#d4a853] cursor-pointer"
    />
  </label>
);
