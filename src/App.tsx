import React, { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { MissionsModal } from './components/MissionsModal';
import { MobileControls } from './components/MobileControls';
import { OutcomeModal, PauseModal } from './components/PauseAndOutcomeModals';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMapModal } from './components/WorldMapModal';
import { GameEngine } from './game/GameEngine';
import { GameSettings, HUDState } from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HUDState | null>(null);
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [hasSave, setHasSave] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 920;
      setIsTouchViewport(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    try {
      const engine = new GameEngine(
        mount,
        (nextHud) => setHud(nextHud),
        (nextSettings) => setSettings(nextSettings),
        autostart
      );
      engineRef.current = engine;
      setHasSave(engine.hasExistingSave());

      const canvas = mount.querySelector('canvas');
      const onLost = (e: Event) => {
        e.preventDefault();
        setWebglError('Graphics context paused. Please reload to resume.');
      };
      const onRestored = () => setWebglError(null);
      canvas?.addEventListener('webglcontextlost', onLost);
      canvas?.addEventListener('webglcontextrestored', onRestored);

      return () => {
        canvas?.removeEventListener('webglcontextlost', onLost);
        canvas?.removeEventListener('webglcontextrestored', onRestored);
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed.');
    }
  }, []);

  const engine = engineRef.current;
  const showTouch =
    settings?.showTouchControls === 'on' ||
    (settings?.showTouchControls !== 'off' && isTouchViewport);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090d0b]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="absolute inset-0 w-full h-full"
      />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d0b]/95 p-6 text-center">
          <div className="max-w-md bg-[#121915] border border-[#d4a853]/40 rounded-lg p-6">
            <h1 className="font-display text-xl text-[#f3d485] mb-2">Graphics Context Unavailable</h1>
            <p className="text-sm text-[#cbd2c9]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {hud && hud.screenState === 'title' && hud.activeModal === 'none' && (
        <TitleScreen
          hasSave={hasSave}
          onNewAdventure={() => {
            engine?.startNewOrContinue(false);
            setHasSave(true);
          }}
          onContinueAdventure={() => engine?.startNewOrContinue(true)}
          onOpenSettings={() => engine?.setModal('settings')}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && settings && hud.screenState === 'playing' && (
        <>
          <GameHUD
            hud={hud}
            muted={settings.muted}
            onToggleMute={() => engine?.updateSettings({ muted: !settings.muted })}
            onPause={() => engine?.setScreenState('paused')}
            onOpenModal={(m) => engine?.setModal(m)}
            onSelectWeapon={(w) => engine?.selectWeapon(w)}
            onInteract={() => engine?.triggerTouchAction('interact')}
          />

          {showTouch && hud.activeModal === 'none' && (
            <MobileControls
              hasNearbyInteract={Boolean(hud.nearbyPrompt)}
              onMove={(x, y) => engine?.setTouchMove(x, y)}
              onCameraDelta={(dx, dy) => engine?.addCameraLookDelta(dx, dy)}
              onAction={(a) => engine?.triggerTouchAction(a)}
              onSprintChange={(s) => engine?.setTouchSprint(s)}
              onBlockChange={(b) => engine?.setTouchBlock(b)}
              onOpenModal={(m) => engine?.setModal(m)}
            />
          )}
        </>
      )}

      {/* In-Game Modals */}
      {hud && hud.activeModal === 'inventory' && (
        <InventoryModal
          inventory={hud.inventory}
          onUseItem={(id) => engine?.useItem(id) ?? { ok: false, message: 'Unavailable' }}
          onCraft={(id) => engine?.craftItem(id) ?? { ok: false, message: 'Unavailable' }}
          onClose={() => engine?.setModal('none')}
        />
      )}

      {hud && hud.activeModal === 'map' && (
        <WorldMapModal
          currentRealm={hud.realm}
          unlockedRealms={hud.unlockedRealms}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          onTravel={(r) => engine?.travelToRealm(r)}
          onClose={() => engine?.setModal('none')}
        />
      )}

      {hud && hud.activeModal === 'missions' && (
        <MissionsModal
          activeMissionIndex={hud.activeMission.number - 1}
          completedMissions={hud.completedMissions}
          activeProgress={hud.activeMissionProgress}
          onClose={() => engine?.setModal('none')}
        />
      )}

      {hud && settings && hud.activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={(p) => engine?.updateSettings(p)}
          onResetProgress={() => {
            engine?.resetProgress();
            setHasSave(false);
          }}
          onClose={() => engine?.setModal('none')}
        />
      )}

      {/* Pause Modal */}
      {hud && hud.screenState === 'paused' && hud.activeModal === 'none' && (
        <PauseModal
          onResume={() => engine?.setScreenState('playing')}
          onSave={() => engine?.saveProgress()}
          onOpenSettings={() => engine?.setModal('settings')}
          onExitToMenu={() => {
            engine?.saveProgress();
            setHasSave(true);
            engine?.setScreenState('title');
          }}
        />
      )}

      {/* Victory / Game Over Modal */}
      {hud && hud.screenState === 'gameover' && (
        <OutcomeModal
          hud={hud}
          onRetryOrContinue={() => {
            if (hud.outcome === 'victory') {
              engine?.startNewOrContinue(false);
            } else {
              engine?.startNewOrContinue(true);
            }
          }}
          onExitToMenu={() => engine?.setScreenState('title')}
        />
      )}
    </div>
  );
}
