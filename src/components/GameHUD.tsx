import React, { useEffect, useRef } from 'react';
import { Backpack, Compass, Map as MapIcon, Pause, ScrollText, Volume2, VolumeX } from 'lucide-react';
import { REALMS } from '../game/catalog';
import { getRealmLandmarks } from '../game/terrain';
import { ActiveModal, HUDState, WeaponType } from '../game/types';

interface GameHUDProps {
  hud: HUDState;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onSelectWeapon: (w: WeaponType) => void;
  onInteract: () => void;
}

function formatTimeOfDay(t: number): string {
  const totalHours = (t * 24 + 6) % 24;
  const h = Math.floor(totalHours);
  const m = Math.floor((totalHours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onOpenModal,
  onSelectWeapon,
  onInteract,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Draw live minimap projecting real realm landmarks, interactables & enemies
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = size / 116; // Maps ±58m playable area

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(11, 17, 14, 0.88)';
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.fill();

    // Cardinal ring
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half - 12, 0, Math.PI * 2);
    ctx.stroke();

    // Landmarks
    const landmarks = getRealmLandmarks(hud.realm);
    landmarks.forEach((lm) => {
      const mx = half + lm.x * scale;
      const mz = half + lm.z * scale;
      ctx.fillStyle =
        lm.kind === 'portal'
          ? '#a78bfa'
          : lm.kind === 'waterfall'
            ? '#38bdf8'
            : lm.kind === 'boss'
              ? '#f59e0b'
              : '#9ca3af';
      ctx.fillRect(mx - 2, mz - 2, 4, 4);
    });

    // Live blips
    hud.minimapBlips.forEach((b) => {
      const mx = half + b.x * scale;
      const mz = half + b.z * scale;
      ctx.beginPath();
      if (b.kind === 'enemy' || b.kind === 'boss') {
        ctx.fillStyle = b.kind === 'boss' ? '#fbbf24' : '#ef4444';
        ctx.arc(mx, mz, b.kind === 'boss' ? 4 : 2.6, 0, Math.PI * 2);
      } else if (b.kind === 'portal') {
        ctx.fillStyle = '#c084fc';
        ctx.arc(mx, mz, 3.2, 0, Math.PI * 2);
      } else if (b.kind === 'treasure') {
        ctx.fillStyle = '#fde047';
        ctx.arc(mx, mz, 2.8, 0, Math.PI * 2);
      } else {
        ctx.fillStyle = '#34d399';
        ctx.arc(mx, mz, 2, 0, Math.PI * 2);
      }
      ctx.fill();
    });

    // Player arrow
    const px = half + hud.playerX * scale;
    const pz = half + hud.playerZ * scale;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 4);
    ctx.lineTo(-3.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud]);

  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const hungerPct = Math.max(0, Math.min(100, hud.hunger));
  const thirstPct = Math.max(0, Math.min(100, hud.thirst));
  const realmDef = REALMS[hud.realm];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Peripheral Low-HP Vignette */}
      {hpPct < 30 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 90px rgba(220, 38, 38, ${((30 - hpPct) / 30) * 0.55})`,
          }}
        />
      )}

      {/* TOP ROW: Survival Vitals (Left) + Target Boss/Enemy + Utility/Minimap (Right) */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Survival Bars & Active Mission */}
        <div className="flex flex-col gap-2 w-[205px] sm:w-[270px] shrink-0">
          <div className="bg-[#0d1410]/88 border border-[#d4a853]/30 rounded-md px-2.5 sm:px-3 py-2 sm:py-2.5 shadow-lg">
            {/* Realm & Time header */}
            <div className="flex items-center justify-between gap-1 text-[11px] text-[#c7cec5] mb-2">
              <span className="font-display font-semibold text-[#e6c781] truncate">
                {realmDef.name}
              </span>
              <span className="font-mono-tabular text-[#9ca89e] whitespace-nowrap">
                {formatTimeOfDay(hud.timeOfDay)} · {hud.weather}
              </span>
            </div>

            {/* Health */}
            <MeterRow label="HP" value={hud.health} pct={hpPct} fill="#dc2626" track="#3b1616" />
            {/* Stamina */}
            <MeterRow label="STAM" value={hud.stamina} pct={stamPct} fill="#10b981" track="#133326" />

            {/* Hunger & Thirst compact twin row */}
            <div className="grid grid-cols-2 gap-2 mt-1.5">
              <MeterRow label="FOOD" value={hud.hunger} pct={hungerPct} fill="#f59e0b" track="#3b2912" compact />
              <MeterRow label="WATER" value={hud.thirst} pct={thirstPct} fill="#38bdf8" track="#122c3b" compact />
            </div>

            {/* Weapon & Status Line */}
            <div className="flex items-center justify-between gap-1.5 mt-2 pt-2 border-t border-white/10 pointer-events-auto">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectWeapon('blade');
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    hud.equippedWeapon === 'blade'
                      ? 'bg-[#d4a853] text-[#111510]'
                      : 'bg-white/10 text-[#cbd2c9] hover:bg-white/20'
                  }`}
                >
                  [1] Blade
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectWeapon('energy_staff');
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    hud.equippedWeapon === 'energy_staff'
                      ? 'bg-[#2dd4bf] text-[#0b1918]'
                      : hud.energyUnlocked
                        ? 'bg-white/10 text-[#cbd2c9] hover:bg-white/20'
                        : 'bg-white/5 text-white/35'
                  }`}
                >
                  [2] Staff
                </button>
              </div>
              <span className="text-[10px] sm:text-[11px] text-[#c7cec5] whitespace-nowrap hidden sm:inline">
                {hud.isSwimming
                  ? 'Swimming'
                  : hud.isClimbing
                    ? 'Climbing'
                    : hud.isBlocking
                      ? 'Blocking'
                      : hud.torchActive
                        ? 'Torch Lit'
                        : hud.isCrouching
                          ? 'Crouching'
                          : 'Exploring'}
              </span>
            </div>
          </div>

          {/* Current Mission Card */}
          <div className="bg-[#0d1410]/85 border border-[#d4a853]/25 rounded-md px-2.5 sm:px-3 py-2 shadow-md">
            <div className="flex items-center justify-between text-[11px] text-[#d4a853] font-semibold">
              <span className="truncate">
                Mission {hud.activeMission.number} · {hud.activeMission.title}
              </span>
              <span className="font-mono-tabular ml-1">
                {hud.activeMissionProgress}/{hud.activeMission.requiredCount}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#e5e8e1] mt-0.5 leading-snug">
              {hud.gameCompleted
                ? 'All 7 Story Missions Complete · Free Roam Unlocked'
                : hud.activeMission.objectiveLabel}
            </p>
          </div>
        </div>

        {/* Top-Center: Target Enemy Bar / Quest Banner */}
        <div className="hidden sm:flex flex-col items-center gap-2 max-w-md flex-1">
          {hud.targetEnemy && (
            <div className="w-72 bg-[#0d1410]/90 border border-red-400/40 rounded-md px-3 py-2 shadow-lg">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-semibold text-[#fde68a]">
                  {hud.targetEnemy.name}
                </span>
                <span className="font-mono-tabular text-red-200">
                  {hud.targetEnemy.hp}/{hud.targetEnemy.maxHp}
                </span>
              </div>
              <div className="h-2 bg-red-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all duration-150"
                  style={{ width: `${(hud.targetEnemy.hp / hud.targetEnemy.maxHp) * 100}%` }}
                />
              </div>
            </div>
          )}

          {hud.bannerNotification && (
            <div className="bg-[#111914]/95 border border-[#d4a853]/60 rounded-md px-5 py-2.5 text-center shadow-xl">
              <div className="font-display text-sm font-semibold text-[#f3d485]">
                {hud.bannerNotification.title}
              </div>
              <div className="text-xs text-[#dce1d9] mt-0.5">{hud.bannerNotification.subtitle}</div>
            </div>
          )}

          {hud.lockedNotice && (
            <div className="bg-[#281515]/95 border border-red-400/50 rounded-md px-4 py-2 text-xs text-red-100 shadow-lg">
              {hud.lockedNotice}
            </div>
          )}
        </div>

        {/* Top-Right: Utility Controls & Live Minimap */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end max-w-[138px] sm:max-w-none items-center gap-1.5 pointer-events-auto">
            <HudIconBtn
              label="Inventory (I)"
              onClick={() => onOpenModal('inventory')}
              icon={<Backpack className="w-4 h-4" />}
            />
            <HudIconBtn
              label="World Map (M)"
              onClick={() => onOpenModal('map')}
              icon={<MapIcon className="w-4 h-4" />}
            />
            <HudIconBtn
              label="Missions (J)"
              onClick={() => onOpenModal('missions')}
              icon={<ScrollText className="w-4 h-4" />}
            />
            <HudIconBtn
              label={muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={onToggleMute}
              icon={muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            />
            <HudIconBtn
              label="Pause (Esc)"
              onClick={onPause}
              icon={<Pause className="w-4 h-4" />}
            />
          </div>

          <div className="relative rounded-full border border-[#d4a853]/40 shadow-lg overflow-hidden hidden sm:block">
            <canvas ref={minimapRef} width={116} height={116} aria-label="Realm Minimap" />
            <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-[#d4a853]">
              N
            </div>
            <Compass className="w-3 h-3 text-[#d4a853]/70 absolute bottom-1.5 right-1.5 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* BOTTOM CENTER: Interact Prompt */}
      <div className="flex flex-col items-center gap-2 mb-2 sm:mb-4">
        {hud.nearbyPrompt && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="pointer-events-auto bg-[#0f1713]/92 border border-[#d4a853]/70 hover:bg-[#1a2820] text-[#f7f2e7] px-4 py-2 rounded-md shadow-xl flex items-center gap-2.5 text-sm cursor-pointer transition-colors"
          >
            <span className="font-mono-tabular text-xs font-bold px-1.5 py-0.5 bg-[#d4a853] text-[#111510] rounded">
              E
            </span>
            <span>
              {hud.nearbyPrompt.actionText}: <strong>{hud.nearbyPrompt.label}</strong>
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

const MeterRow: React.FC<{
  label: string;
  value: number;
  pct: number;
  fill: string;
  track: string;
  compact?: boolean;
}> = ({ label, value, pct, fill, track, compact }) => (
  <div className={compact ? '' : 'mb-1.5'}>
    <div className="flex items-center justify-between text-[10px] leading-none mb-1">
      <span className="font-semibold tracking-wider text-[#cfd6ce]">{label}</span>
      <span className="font-mono-tabular text-[#f3efe6]">{Math.round(value)}</span>
    </div>
    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: track }}>
      <div
        className="h-full rounded-full transition-all duration-150"
        style={{ width: `${pct}%`, backgroundColor: fill }}
      />
    </div>
  </div>
);

const HudIconBtn: React.FC<{
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}> = ({ label, onClick, icon }) => (
  <button
    type="button"
    tabIndex={-1}
    aria-label={label}
    title={label}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    className="w-10 h-10 flex items-center justify-center rounded-md bg-[#0d1410]/90 border border-[#d4a853]/35 text-[#f3efe6] hover:bg-[#19261f] hover:border-[#d4a853] transition-colors cursor-pointer"
  >
    {icon}
  </button>
);
