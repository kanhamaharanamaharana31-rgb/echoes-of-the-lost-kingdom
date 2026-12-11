import React, { useRef, useState } from 'react';
import { Backpack, Hand, Map as MapIcon, Shield, Sword, Wind, ArrowUp, Zap } from 'lucide-react';
import { ActiveModal } from '../game/types';

interface MobileControlsProps {
  hasNearbyInteract: boolean;
  onMove: (x: number, y: number) => void;
  onCameraDelta: (dx: number, dy: number) => void;
  onAction: (action: 'jump' | 'attack' | 'dodge' | 'interact') => void;
  onSprintChange: (active: boolean) => void;
  onBlockChange: (active: boolean) => void;
  onOpenModal: (modal: ActiveModal) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hasNearbyInteract,
  onMove,
  onCameraDelta,
  onAction,
  onSprintChange,
  onBlockChange,
  onOpenModal,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintOn, setSprintOn] = useState(false);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyTouchId = useRef<number | null>(null);
  const camTouchId = useRef<number | null>(null);
  const camLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Right-side invisible camera swipe pad */}
      <div
        className="absolute top-16 right-0 bottom-0 left-1/2 pointer-events-auto"
        onTouchStart={(e) => {
          if (camTouchId.current === null && e.changedTouches.length > 0) {
            const t = e.changedTouches[0];
            camTouchId.current = t.identifier;
            camLast.current = { x: t.clientX, y: t.clientY };
          }
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === camTouchId.current) {
              onCameraDelta(t.clientX - camLast.current.x, t.clientY - camLast.current.y);
              camLast.current = { x: t.clientX, y: t.clientY };
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === camTouchId.current) {
              camTouchId.current = null;
            }
          }
        }}
      />

      {/* Bottom-Left: Virtual Movement Joystick + Sprint stacked cleanly */}
      <div className="absolute bottom-4 left-4 flex flex-col items-start gap-2.5 pointer-events-auto">
        <button
          type="button"
          aria-label="Toggle Sprint"
          onClick={() => {
            const next = !sprintOn;
            setSprintOn(next);
            onSprintChange(next);
          }}
          className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
            sprintOn
              ? 'bg-[#d4a853] text-[#111510] border-[#fef3c7]'
              : 'bg-[#0d1410]/85 text-[#f3efe6] border-[#d4a853]/40'
          }`}
        >
          <Zap className="w-5 h-5" />
        </button>

        <div
          ref={joyRef}
          aria-label="Movement Joystick"
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0d1410]/70 border-2 border-[#d4a853]/45 relative flex items-center justify-center touch-none"
          onTouchStart={(e) => {
            e.preventDefault();
            if (joyTouchId.current === null && e.changedTouches.length > 0) {
              const t = e.changedTouches[0];
              joyTouchId.current = t.identifier;
              updateJoystick(t.clientX, t.clientY);
            }
          }}
          onTouchMove={(e) => {
            e.preventDefault();
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === joyTouchId.current) {
                updateJoystick(t.clientX, t.clientY);
              }
            }
          }}
          onTouchEnd={(e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === joyTouchId.current) {
                joyTouchId.current = null;
                setKnobOffset({ x: 0, y: 0 });
                onMove(0, 0);
              }
            }
          }}
        >
          <div
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#d4a853]/85 border border-[#fef3c7] shadow-md"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Bottom-Right: Action Buttons Cluster (2 compact rows so nothing collides with left joystick) */}
      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          {hasNearbyInteract && (
            <button
              type="button"
              aria-label="Interact"
              onClick={() => onAction('interact')}
              className="h-11 px-3.5 rounded-full bg-[#d4a853] text-[#111510] font-semibold text-xs flex items-center gap-1.5 shadow-lg"
            >
              <Hand className="w-4 h-4" />
              Use
            </button>
          )}
          <button
            type="button"
            aria-label="Mobile Inventory"
            onClick={() => onOpenModal('inventory')}
            className="w-11 h-11 rounded-full bg-[#0d1410]/85 border border-white/20 text-[#f3efe6] flex items-center justify-center"
          >
            <Backpack className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Mobile Map"
            onClick={() => onOpenModal('map')}
            className="w-11 h-11 rounded-full bg-[#0d1410]/85 border border-white/20 text-[#f3efe6] flex items-center justify-center"
          >
            <MapIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Block"
            onTouchStart={() => onBlockChange(true)}
            onTouchEnd={() => onBlockChange(false)}
            onMouseDown={() => onBlockChange(true)}
            onMouseUp={() => onBlockChange(false)}
            className="w-11 h-11 rounded-full bg-[#0d1410]/85 border border-sky-400/50 text-sky-200 flex items-center justify-center shadow-lg"
          >
            <Shield className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            aria-label="Dodge"
            onClick={() => onAction('dodge')}
            className="w-11 h-11 rounded-full bg-[#0d1410]/85 border border-emerald-400/50 text-emerald-200 flex items-center justify-center shadow-lg"
          >
            <Wind className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Jump"
            onClick={() => onAction('jump')}
            className="w-12 h-12 rounded-full bg-[#0d1410]/85 border border-[#d4a853]/60 text-[#f3efe6] flex items-center justify-center shadow-lg"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Attack"
            onClick={() => onAction('attack')}
            className="w-14 h-14 rounded-full bg-[#b91c1c] border-2 border-[#fca5a5] text-white flex items-center justify-center shadow-xl active:scale-95"
          >
            <Sword className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
