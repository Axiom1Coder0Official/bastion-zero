import { AGENTS, type AgentId } from '../game/types';

interface TitleScreenProps {
  selectedAgent: AgentId;
  onPlay: () => void;
  onOpenAgents: () => void;
  onOpenLoadout: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  selectedAgent,
  onPlay,
  onOpenAgents,
  onOpenLoadout,
  onOpenSettings,
}: TitleScreenProps) {
  const agent = AGENTS[selectedAgent];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Subtle directional gradient scrim on left for razor-sharp typography over the sunlit 3D fortress */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(96deg, rgba(11,17,22,0.82) 0%, rgba(11,17,22,0.44) 44%, rgba(11,17,22,0.06) 78%)',
        }}
        aria-hidden="true"
      />

      {/* Top minimal wordmark accent / active agent readout */}
      <div className="relative flex items-start justify-between">
        <div className="text-xs font-medium tracking-wider uppercase text-[#c9d6df]/85 hud-text-shadow">
          5v5 Coastal Fortress
        </div>
        <div className="flex items-center gap-3 pointer-events-auto bg-[#0e151b]/80 border border-[#f2f0eb]/15 px-3 py-1.5 rounded">
          <img
            src={agent.portrait}
            alt={agent.name}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded object-cover object-top border border-[#35d49a]/60"
          />
          <div className="leading-tight">
            <div className="font-display text-sm font-bold tracking-wide text-[#f2f0eb]">
              {agent.name}
            </div>
            <div className="text-[11px] text-[#35d49a]">{agent.role}</div>
          </div>
        </div>
      </div>

      {/* Main Title Lockup & Actions in left negative space */}
      <div className="relative max-w-md flex flex-col gap-6 pointer-events-auto">
        <div>
          {/* Bespoke inline SVG crest & title emblem */}
          <svg
            viewBox="0 0 380 86"
            className="w-full max-w-[360px] h-auto"
            role="img"
            aria-label="Bastion Zero"
          >
            <g fill="none">
              <polygon
                points="22,12 40,22 40,48 22,60 4,48 4,22"
                fill="#0e151b"
                stroke="#35d49a"
                strokeWidth="2.5"
              />
              <polygon points="22,20 32,26 22,42 12,26" fill="#35d49a" />
              <line x1="22" y1="42" x2="22" y2="54" stroke="#f2f0eb" strokeWidth="2.5" />
            </g>
            <text
              x="54"
              y="46"
              fill="#f2f0eb"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="48"
              letterSpacing="2"
            >
              BASTION ZERO
            </text>
            <line x1="56" y1="56" x2="210" y2="56" stroke="#35d49a" strokeWidth="2" />
            <text
              x="56"
              y="74"
              fill="#c9d6df"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="12"
              letterSpacing="2.4"
            >
              TACTICAL ARENA
            </text>
          </svg>
        </div>

        <div className="flex flex-col gap-2.5 max-w-[260px]">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="w-full py-3.5 px-6 bg-[#35d49a] hover:bg-[#48e0a9] active:scale-[0.98] text-[#091214] font-display font-bold text-xl tracking-wider uppercase rounded transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2f0eb]"
          >
            Play Match
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onOpenAgents}
              className="py-2.5 px-2 bg-[#131d26]/90 hover:bg-[#1e2c38] text-[#f2f0eb] border border-[#f2f0eb]/20 text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              Agents
            </button>
            <button
              type="button"
              onClick={onOpenLoadout}
              className="py-2.5 px-2 bg-[#131d26]/90 hover:bg-[#1e2c38] text-[#f2f0eb] border border-[#f2f0eb]/20 text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              Loadout
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2.5 px-2 bg-[#131d26]/90 hover:bg-[#1e2c38] text-[#f2f0eb] border border-[#f2f0eb]/20 text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              Settings
            </button>
          </div>
        </div>
      </div>

      {/* Flat borderless inline control hint */}
      <div className="relative text-xs text-[#d6e0e6]/85 hud-text-shadow tracking-wide">
        WASD Move · Mouse / Touch Look · LMB Fire · RMB Aim · 1-3 Weapons · E Smoke · F Pulse · P Pause
      </div>
    </div>
  );
}
