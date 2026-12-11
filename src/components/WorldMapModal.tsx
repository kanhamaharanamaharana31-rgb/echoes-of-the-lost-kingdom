import React from 'react';
import { Compass, Lock, X } from 'lucide-react';
import { REALMS } from '../game/catalog';
import { getRealmLandmarks } from '../game/terrain';
import { RealmId } from '../game/types';

interface WorldMapModalProps {
  currentRealm: RealmId;
  unlockedRealms: RealmId[];
  playerX: number;
  playerZ: number;
  onTravel: (realm: RealmId) => void;
  onClose: () => void;
}

const REALM_ORDER: RealmId[] = ['forest', 'mountains', 'temple', 'cave'];

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  currentRealm,
  unlockedRealms,
  playerX,
  playerZ,
  onTravel,
  onClose,
}) => {
  const landmarks = getRealmLandmarks(currentRealm);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
      <div
        role="dialog"
        aria-label="World Map"
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto bg-[#101813] border border-[#d4a853]/45 rounded-lg shadow-2xl p-5 sm:p-6 text-[#f3efe6]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f3d485]">
              Atlas of the Lost Kingdom
            </h2>
            <p className="text-xs text-[#9fa99f] mt-0.5">
              Fast travel across unlocked realms or survey landmarks in {REALMS[currentRealm].name}.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close World Map"
            onClick={onClose}
            className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {REALM_ORDER.map((rid) => {
            const def = REALMS[rid];
            const unlocked = unlockedRealms.includes(rid);
            const isCurrent = currentRealm === rid;
            return (
              <div
                key={rid}
                className={`p-4 rounded-md border flex flex-col justify-between gap-3 ${
                  isCurrent
                    ? 'bg-[#19261e] border-[#d4a853]'
                    : unlocked
                      ? 'bg-[#141f19] border-white/15'
                      : 'bg-[#0e1410] border-white/10 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[#f7f2e7]">
                      {def.name}
                    </span>
                    <span className="text-xs text-[#c9cec6]">
                      {isCurrent ? 'Current Location' : unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                  <div className="text-xs text-[#d4a853] mt-0.5">{def.subtitle}</div>
                  <p className="text-xs text-[#b5bdb4] mt-2 leading-relaxed">{def.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="text-[11px] text-[#9fa99f]">{def.unlockRequirement}</span>
                  {unlocked ? (
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => onTravel(rid)}
                      className={`px-3.5 py-1.5 rounded text-xs font-semibold whitespace-nowrap ${
                        isCurrent
                          ? 'bg-white/10 text-white/50 cursor-default'
                          : 'bg-[#d4a853] text-[#111510] hover:bg-[#e5bc6a] cursor-pointer'
                      }`}
                    >
                      {isCurrent ? 'Here' : 'Fast Travel'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-white/45">
                      <Lock className="w-3.5 h-3.5" />
                      Sealed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Local Realm Survey Diagram */}
        <div className="p-4 rounded-md bg-[#0c130f] border border-white/10">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#d4a853] flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              {REALMS[currentRealm].name} Landmarks
            </span>
            <span className="font-mono-tabular text-xs text-[#9fa99f]">
              Position: ({Math.round(playerX)}, {Math.round(playerZ)})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {landmarks.map((lm) => (
              <div
                key={lm.id}
                className="px-3 py-2 rounded bg-[#141f19] border border-white/10 flex items-center justify-between text-xs"
              >
                <span className="text-[#e5e8e1] truncate">{lm.name}</span>
                <span className="font-mono-tabular text-[#9fa99f] ml-2">
                  ({lm.x}, {lm.z})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
