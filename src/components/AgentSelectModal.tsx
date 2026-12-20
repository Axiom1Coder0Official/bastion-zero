import { X } from 'lucide-react';
import { AGENT_LIST, type AgentId } from '../game/types';

interface AgentSelectModalProps {
  selectedAgent: AgentId;
  onSelect: (id: AgentId) => void;
  onClose: () => void;
  onDeploy: () => void;
}

export function AgentSelectModal({
  selectedAgent,
  onSelect,
  onClose,
  onDeploy,
}: AgentSelectModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#091016]/85 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Agent Selection"
    >
      <div className="w-full max-w-5xl bg-[#111921] border border-[#f2f0eb]/15 rounded-md overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f2f0eb]/10">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide uppercase text-[#f2f0eb]">
              Select Agent
            </h2>
            <p className="text-xs text-[#9cb0be]">
              Choose your operative loadout and tactical abilities before deploying.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close agent selection"
            className="p-2 rounded hover:bg-[#1e2c38] text-[#c9d6df] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 overflow-y-auto">
          {AGENT_LIST.map((agent) => {
            const active = agent.id === selectedAgent;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => onSelect(agent.id)}
                className={`text-left flex flex-col rounded overflow-hidden border transition-colors cursor-pointer bg-[#15202a] ${
                  active
                    ? 'border-[#35d49a] ring-1 ring-[#35d49a]/60'
                    : 'border-[#f2f0eb]/12 hover:border-[#f2f0eb]/30'
                }`}
              >
                <div className="relative h-56 w-full bg-[#0d141a] overflow-hidden">
                  <img
                    src={agent.portrait}
                    alt={agent.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 h-20"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(21,32,42,0.98) 0%, rgba(21,32,42,0) 100%)',
                    }}
                  />
                  <div className="absolute bottom-3 left-4 right-4 flex items-baseline justify-between">
                    <span className="font-display text-2xl font-bold tracking-wide text-[#f2f0eb]">
                      {agent.name}
                    </span>
                    <span className="text-xs font-medium text-[#35d49a]">
                      {agent.role}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex flex-col gap-3 flex-1">
                  {/* Stat Bars */}
                  <div className="space-y-1.5 text-[11px]">
                    {([
                      ['Mobility', agent.stats.mobility],
                      ['Control', agent.stats.control],
                      ['Intel', agent.stats.intel],
                    ] as const).map(([label, val]) => (
                      <div key={label} className="flex items-center gap-2">
                        <span className="w-16 text-[#9cb0be]">{label}</span>
                        <div className="flex-1 h-1.5 bg-[#0d141a] rounded-sm overflow-hidden">
                          <div
                            className="h-full bg-[#35d49a]"
                            style={{ width: `${val}%` }}
                          />
                        </div>
                        <span className="w-7 text-right font-mono-num text-[#f2f0eb]">
                          {val}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Passive */}
                  <div className="pt-2 border-t border-[#f2f0eb]/10">
                    <div className="text-[11px] font-semibold text-[#f2f0eb]">
                      Passive · {agent.passiveTitle}
                    </div>
                    <div className="text-[11px] text-[#9cb0be] leading-snug">
                      {agent.passiveDesc}
                    </div>
                  </div>

                  {/* Abilities */}
                  <div className="grid grid-cols-2 gap-2 pt-1 mt-auto text-[11px]">
                    <div className="bg-[#0e151b] rounded p-2">
                      <div className="font-semibold text-[#35d49a]">
                        E · {agent.ability1.name}
                      </div>
                      <div className="text-[#9cb0be] leading-tight mt-0.5">
                        {agent.ability1.shortDesc}
                      </div>
                    </div>
                    <div className="bg-[#0e151b] rounded p-2">
                      <div className="font-semibold text-[#67e8f9]">
                        F · {agent.ability2.name}
                      </div>
                      <div className="text-[#9cb0be] leading-tight mt-0.5">
                        {agent.ability2.shortDesc}
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-3.5 border-t border-[#f2f0eb]/10 bg-[#0d141a]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#c9d6df] hover:text-[#f2f0eb] cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onDeploy}
            className="px-6 py-2.5 bg-[#35d49a] hover:bg-[#48e0a9] text-[#091214] font-display font-bold text-base uppercase tracking-wider rounded cursor-pointer"
          >
            Deploy Now
          </button>
        </div>
      </div>
    </div>
  );
}
