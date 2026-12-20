import { calculateHeadshotPercentage, sortScoreboard } from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface SummaryModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function SummaryModal({ hud, onPlayAgain, onReturnTitle }: SummaryModalProps) {
  const victory = hud.matchWinner === 'ally';
  const sorted = sortScoreboard(hud.roster);
  const playerRow = hud.roster.find((r) => r.isPlayer);
  const hsPct = playerRow
    ? calculateHeadshotPercentage(playerRow.headshots, playerRow.shotsHit)
    : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#091016]/88 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Match Summary"
    >
      <div className="w-full max-w-3xl bg-[#111921] border border-[#f2f0eb]/15 rounded-md overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-5 border-b border-[#f2f0eb]/10 flex items-baseline justify-between">
          <div>
            <h2
              className={`font-display text-4xl font-bold tracking-wider uppercase ${
                victory ? 'text-[#35d49a]' : 'text-[#ff6062]'
              }`}
            >
              {victory ? 'Victory' : 'Defeat'}
            </h2>
            <p className="text-xs text-[#9cb0be] mt-0.5">
              Final Score · {hud.allyScore} — {hud.enemyScore}
            </p>
          </div>
          <div className="flex gap-5 font-mono-num text-right">
            <div>
              <div className="text-[10px] uppercase text-[#9cb0be]">Kills</div>
              <div className="text-xl font-bold text-[#f2f0eb]">
                {playerRow?.kills ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9cb0be]">Deaths</div>
              <div className="text-xl font-bold text-[#f2f0eb]">
                {playerRow?.deaths ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9cb0be]">HS %</div>
              <div className="text-xl font-bold text-[#facc15]">{hsPct}%</div>
            </div>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#9cb0be] border-b border-[#f2f0eb]/10 uppercase text-[10px] tracking-wider">
                <th className="py-2">Agent</th>
                <th className="py-2">Team</th>
                <th className="py-2 text-right">K</th>
                <th className="py-2 text-right">D</th>
                <th className="py-2 text-right">HS %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f0eb]/8 font-mono-num">
              {sorted.map((row) => (
                <tr
                  key={row.id}
                  className={row.isPlayer ? 'bg-[#35d49a]/10 text-[#f2f0eb]' : 'text-[#d6e0e6]'}
                >
                  <td className="py-2 font-sans font-semibold">{row.name}</td>
                  <td
                    className={`py-2 font-sans text-[11px] ${
                      row.team === 'ally' ? 'text-[#35d49a]' : 'text-[#ff6062]'
                    }`}
                  >
                    {row.team === 'ally' ? 'Defenders' : 'Attackers'}
                  </td>
                  <td className="py-2 text-right">{row.kills}</td>
                  <td className="py-2 text-right">{row.deaths}</td>
                  <td className="py-2 text-right">
                    {calculateHeadshotPercentage(row.headshots, row.shotsHit)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#f2f0eb]/10 bg-[#0d141a]">
          <button
            type="button"
            onClick={onReturnTitle}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#c9d6df] hover:text-[#f2f0eb] cursor-pointer"
          >
            Main Menu
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="px-6 py-2.5 bg-[#35d49a] hover:bg-[#48e0a9] text-[#091214] font-display font-bold uppercase tracking-wider text-base rounded cursor-pointer"
          >
            Next Match
          </button>
        </div>
      </div>
    </div>
  );
}
