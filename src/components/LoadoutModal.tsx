import { X } from 'lucide-react';
import { ASSETS, WEAPONS } from '../game/types';

interface LoadoutModalProps {
  onClose: () => void;
}

export function LoadoutModal({ onClose }: LoadoutModalProps) {
  const slots = [
    {
      def: WEAPONS[0],
      slotLabel: 'Primary · Slot 1',
      img: ASSETS.arsenalRef,
      stats: `DMG ${WEAPONS[0].damage} · MAG ${WEAPONS[0].magSize}/${WEAPONS[0].reserveAmmo} · 3.5x HS`,
    },
    {
      def: WEAPONS[1],
      slotLabel: 'Secondary · Slot 2',
      img: ASSETS.gauntletRef,
      stats: `DMG ${WEAPONS[1].damage} · MAG ${WEAPONS[1].magSize}/${WEAPONS[1].reserveAmmo} · Semi-Auto`,
    },
    {
      def: WEAPONS[2],
      slotLabel: 'Melee · Slot 3',
      img: ASSETS.karambitRef,
      stats: `DMG ${WEAPONS[2].damage} · +20% Move Speed`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#091016]/85 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Loadout Preview"
    >
      <div className="w-full max-w-5xl bg-[#111921] border border-[#f2f0eb]/15 rounded-md overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f2f0eb]/10">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide uppercase text-[#f2f0eb]">
              Tactical Loadout
            </h2>
            <p className="text-xs text-[#9cb0be]">
              Three-slot arsenal equipped in every 5v5 Coastal Fortress round.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close loadout"
            className="p-2 rounded hover:bg-[#1e2c38] text-[#c9d6df] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 overflow-y-auto">
          {slots.map(({ def, slotLabel, img, stats }) => (
            <div
              key={def.id}
              className="bg-[#15202a] border border-[#f2f0eb]/12 rounded overflow-hidden flex flex-col"
            >
              <div className="h-44 bg-[#0d141a] overflow-hidden">
                <img
                  src={img}
                  alt={def.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex flex-col gap-1.5">
                <div className="text-[11px] text-[#35d49a]">{slotLabel}</div>
                <div className="font-display text-xl font-bold text-[#f2f0eb]">
                  {def.name}
                </div>
                <p className="text-xs text-[#9cb0be] leading-snug">{def.summary}</p>
                <div className="pt-2 mt-1 border-t border-[#f2f0eb]/10 font-mono-num text-[11px] text-[#d6e0e6]">
                  {stats}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Utility & Environment Reference Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 px-5 pb-5">
          <div className="flex items-center gap-3 bg-[#0e151b] p-2.5 rounded border border-[#f2f0eb]/10">
            <img
              src={ASSETS.smokeEmitterRef}
              alt="Smoke Emitter"
              referrerPolicy="no-referrer"
              className="w-16 h-12 rounded object-cover"
            />
            <div className="text-xs">
              <div className="font-semibold text-[#f2f0eb]">Smoke Emitter</div>
              <div className="text-[#9cb0be]">12s vision block</div>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-[#0e151b] p-2.5 rounded border border-[#f2f0eb]/10">
            <img
              src={ASSETS.dualClawsRef}
              alt="Frost Claws"
              referrerPolicy="no-referrer"
              className="w-16 h-12 rounded object-cover"
            />
            <div className="text-xs">
              <div className="font-semibold text-[#f2f0eb]">Blade Motif</div>
              <div className="text-[#9cb0be]">Curved combat edge</div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3 bg-[#0e151b] p-2.5 rounded border border-[#f2f0eb]/10">
            <img
              src={ASSETS.mapRef}
              alt="Coastal Fortress Arena"
              referrerPolicy="no-referrer"
              className="w-16 h-12 rounded object-cover"
            />
            <div className="text-xs">
              <div className="font-semibold text-[#f2f0eb]">Fortress Map</div>
              <div className="text-[#9cb0be]">3-lane coastal arena</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
