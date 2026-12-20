import { useEffect, useRef, useState } from 'react';
import { BastionGameEngine } from './game/engine';
import {
  DEFAULT_SETTINGS,
  type AgentId,
  type HudSnapshot,
  type SettingsState,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { AgentSelectModal } from './components/AgentSelectModal';
import { LoadoutModal } from './components/LoadoutModal';
import { SettingsModal } from './components/SettingsModal';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { SummaryModal } from './components/SummaryModal';

const SETTINGS_KEY = 'bastion_zero_settings_v1';
const AGENT_KEY = 'bastion_zero_agent_v1';

function loadSettings(): SettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadAgent(): AgentId {
  try {
    const raw = localStorage.getItem(AGENT_KEY);
    if (raw === 'vex' || raw === 'kitsune' || raw === 'shade') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'vex';
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BastionGameEngine | null>(null);
  const prevMasterVolRef = useRef<number>(DEFAULT_SETTINGS.masterVolume);

  const [settings, setSettings] = useState<SettingsState>(loadSettings);
  const [selectedAgent, setSelectedAgent] = useState<AgentId>(loadAgent);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [overlay, setOverlay] = useState<'none' | 'agents' | 'loadout' | 'settings'>('none');

  // Mount WebGL renderer once; never tear down on UI state changes
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const initSettings = loadSettings();
    const initAgent = loadAgent();
    const engine = new BastionGameEngine(mount, initSettings, initAgent, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    // Support ?autostart=1 to jump directly into active gameplay
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewMatch(initAgent);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Enter / Space shortcut on Title screen to start match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud?.phase !== 'title' || overlay !== 'none') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.startNewMatch(selectedAgent);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud?.phase, overlay, selectedAgent]);

  const handleSettingsChange = (next: SettingsState) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleSelectAgent = (id: AgentId) => {
    setSelectedAgent(id);
    engineRef.current?.setAgent(id);
    try {
      localStorage.setItem(AGENT_KEY, id);
    } catch {
      // Ignore
    }
  };

  const handlePlay = () => {
    setOverlay('none');
    (document.activeElement as HTMLElement | null)?.blur?.();
    engineRef.current?.startNewMatch(selectedAgent);
  };

  const handleToggleMute = () => {
    if (settings.masterVolume > 0) {
      prevMasterVolRef.current = settings.masterVolume;
      handleSettingsChange({ ...settings, masterVolume: 0 });
    } else {
      handleSettingsChange({
        ...settings,
        masterVolume: prevMasterVolRef.current > 0 ? prevMasterVolRef.current : 0.75,
      });
    }
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0e151b]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="fixed inset-0 z-0"
      />

      {/* Title Screen */}
      {hud?.phase === 'title' && overlay === 'none' && (
        <TitleScreen
          selectedAgent={selectedAgent}
          onPlay={handlePlay}
          onOpenAgents={() => setOverlay('agents')}
          onOpenLoadout={() => setOverlay('loadout')}
          onOpenSettings={() => setOverlay('settings')}
        />
      )}

      {/* Active Playing / Round End HUD */}
      {hud &&
        (hud.phase === 'playing' || hud.phase === 'round_end') &&
        engineRef.current && (
          <HudOverlay
            hud={hud}
            settings={settings}
            input={engineRef.current.input}
            onPause={() => engineRef.current?.togglePause()}
            onToggleMute={handleToggleMute}
            isMuted={settings.masterVolume <= 0.01}
          />
        )}

      {/* Pause Modal */}
      {hud?.phase === 'paused' && overlay === 'none' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onOpenSettings={() => setOverlay('settings')}
          onRestart={handlePlay}
          onQuitToTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Match Summary Scoreboard */}
      {hud?.phase === 'gameover' && (
        <SummaryModal
          hud={hud}
          onPlayAgain={handlePlay}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Agent Selection Modal */}
      {overlay === 'agents' && (
        <AgentSelectModal
          selectedAgent={selectedAgent}
          onSelect={handleSelectAgent}
          onClose={() => setOverlay('none')}
          onDeploy={handlePlay}
        />
      )}

      {/* Loadout Preview Modal */}
      {overlay === 'loadout' && (
        <LoadoutModal onClose={() => setOverlay('none')} />
      )}

      {/* Settings Modal */}
      {overlay === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setOverlay('none')}
        />
      )}
    </main>
  );
}
