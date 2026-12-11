import React from 'react';
import { Check, Circle, X } from 'lucide-react';
import { MISSIONS, REALMS } from '../game/catalog';
import { MissionId } from '../game/types';

interface MissionsModalProps {
  activeMissionIndex: number;
  completedMissions: MissionId[];
  activeProgress: number;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  activeMissionIndex,
  completedMissions,
  activeProgress,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
      <div
        role="dialog"
        aria-label="Missions Journal"
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#101813] border border-[#d4a853]/45 rounded-lg shadow-2xl p-5 sm:p-6 text-[#f3efe6]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f3d485]">
              Expedition Chronicles
            </h2>
            <p className="text-xs text-[#9fa99f] mt-0.5">
              Completed {completedMissions.length} of {MISSIONS.length} story chapters.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Missions"
            onClick={onClose}
            className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {MISSIONS.map((m, idx) => {
            const done = completedMissions.includes(m.id);
            const isCurrent = !done && idx === activeMissionIndex;
            const prog = done ? m.requiredCount : isCurrent ? activeProgress : 0;

            return (
              <div
                key={m.id}
                className={`p-4 rounded-md border ${
                  done
                    ? 'bg-[#122119] border-emerald-500/35'
                    : isCurrent
                      ? 'bg-[#1a251e] border-[#d4a853]/70'
                      : 'bg-[#121915] border-white/10 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 shrink-0">
                      {done ? (
                        <Check className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <Circle
                          className={`w-5 h-5 ${
                            isCurrent ? 'text-[#d4a853]' : 'text-white/30'
                          }`}
                        />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#f7f2e7]">
                          Mission {m.number}: {m.title}
                        </span>
                        <span className="text-xs text-[#9fa99f]">
                          · {REALMS[m.targetRealm].name}
                        </span>
                      </div>
                      <p className="text-xs text-[#c7cec5] mt-1 leading-relaxed">{m.summary}</p>
                      <div className="text-xs text-[#e5c782] mt-1.5">
                        Objective: {m.objectiveLabel}
                      </div>
                      <div className="text-[11px] text-[#9fa99f] mt-1">Reward: {m.rewardText}</div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#f3d485] whitespace-nowrap">
                    {prog}/{m.requiredCount}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
