interface PauseModalProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export function PauseModal({
  onResume,
  onOpenSettings,
  onRestart,
  onQuitToTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#091016]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-xs bg-[#111921] border border-[#f2f0eb]/15 rounded-md p-6 flex flex-col gap-3">
        <h2 className="font-display text-3xl font-bold tracking-wider uppercase text-center text-[#f2f0eb] mb-1">
          Paused
        </h2>
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 bg-[#35d49a] hover:bg-[#48e0a9] text-[#091214] font-display font-bold text-lg uppercase tracking-wider rounded cursor-pointer"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 bg-[#182430] hover:bg-[#223242] text-[#f2f0eb] border border-[#f2f0eb]/15 text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
        >
          Settings
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 bg-[#182430] hover:bg-[#223242] text-[#f2f0eb] border border-[#f2f0eb]/15 text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
        >
          Restart Match
        </button>
        <button
          type="button"
          onClick={onQuitToTitle}
          className="w-full py-2.5 text-[#9cb0be] hover:text-[#f2f0eb] text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Main Menu
        </button>
      </div>
    </div>
  );
}
