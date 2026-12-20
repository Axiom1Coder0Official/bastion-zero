import { X } from 'lucide-react';
import type { GraphicsQuality, SettingsState } from '../game/types';

interface SettingsModalProps {
  settings: SettingsState;
  onChange: (next: SettingsState) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const update = <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#091016]/88 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-3xl bg-[#111921] border border-[#f2f0eb]/15 rounded-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f2f0eb]/10">
          <h2 className="font-display text-2xl font-bold tracking-wide uppercase text-[#f2f0eb]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded hover:bg-[#1e2c38] text-[#c9d6df] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 overflow-y-auto text-xs">
          {/* Controls */}
          <section className="space-y-4">
            <h3 className="font-display text-base font-bold uppercase tracking-wider text-[#35d49a] pb-1 border-b border-[#f2f0eb]/10">
              Controls
            </h3>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#c9d6df]">Look Sensitivity</span>
                <span className="font-mono-num text-[#f2f0eb]">
                  {settings.lookSensitivity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={settings.lookSensitivity}
                onChange={(e) => update('lookSensitivity', Number(e.target.value))}
                className="w-full tactical-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#c9d6df]">ADS Sensitivity</span>
                <span className="font-mono-num text-[#f2f0eb]">
                  {settings.adsSensitivity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.5}
                step={0.05}
                value={settings.adsSensitivity}
                onChange={(e) => update('adsSensitivity', Number(e.target.value))}
                className="w-full tactical-slider"
              />
            </label>

            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-[#c9d6df]">Aim Assist</span>
              <input
                type="checkbox"
                checked={settings.aimAssist}
                onChange={(e) => update('aimAssist', e.target.checked)}
                className="w-4 h-4 accent-[#35d49a]"
              />
            </label>

            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-[#c9d6df]">Left-Handed HUD</span>
              <input
                type="checkbox"
                checked={settings.leftHandedHud}
                onChange={(e) => update('leftHandedHud', e.target.checked)}
                className="w-4 h-4 accent-[#35d49a]"
              />
            </label>
          </section>

          {/* Graphics */}
          <section className="space-y-4">
            <h3 className="font-display text-base font-bold uppercase tracking-wider text-[#35d49a] pb-1 border-b border-[#f2f0eb]/10">
              Graphics
            </h3>

            <div className="space-y-1.5">
              <span className="text-[#c9d6df]">Quality Preset</span>
              <div className="grid grid-cols-3 gap-1 bg-[#0b1116] p-1 rounded">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => update('graphicsQuality', q)}
                    className={`py-1.5 rounded text-[11px] font-semibold uppercase cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-[#35d49a] text-[#091214]'
                        : 'text-[#9cb0be] hover:text-[#f2f0eb]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#c9d6df]">Field of View</span>
                <span className="font-mono-num text-[#f2f0eb]">{settings.fov}°</span>
              </div>
              <input
                type="range"
                min={70}
                max={105}
                step={1}
                value={settings.fov}
                onChange={(e) => update('fov', Number(e.target.value))}
                className="w-full tactical-slider"
              />
            </label>

            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-[#c9d6df]">Dynamic Shadows</span>
              <input
                type="checkbox"
                checked={settings.dynamicShadows}
                onChange={(e) => update('dynamicShadows', e.target.checked)}
                className="w-4 h-4 accent-[#35d49a]"
              />
            </label>

            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-[#c9d6df]">Show FPS Counter</span>
              <input
                type="checkbox"
                checked={settings.showFps}
                onChange={(e) => update('showFps', e.target.checked)}
                className="w-4 h-4 accent-[#35d49a]"
              />
            </label>
          </section>

          {/* Audio */}
          <section className="space-y-4">
            <h3 className="font-display text-base font-bold uppercase tracking-wider text-[#35d49a] pb-1 border-b border-[#f2f0eb]/10">
              Audio
            </h3>

            {([
              ['masterVolume', 'Master Volume'],
              ['sfxVolume', 'SFX Volume'],
              ['ambientVolume', 'Ambient Volume'],
            ] as const).map(([key, label]) => (
              <label key={key} className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#c9d6df]">{label}</span>
                  <span className="font-mono-num text-[#f2f0eb]">
                    {Math.round(settings[key] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings[key]}
                  onChange={(e) => update(key, Number(e.target.value))}
                  className="w-full tactical-slider"
                />
              </label>
            ))}
          </section>
        </div>

        <div className="flex justify-end px-6 py-3.5 border-t border-[#f2f0eb]/10 bg-[#0d141a]">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-[#35d49a] hover:bg-[#48e0a9] text-[#091214] font-display font-bold uppercase tracking-wider text-sm rounded cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
