export type ShoalChoice = 'intro' | 'persistent' | 'off';

/**
 * PROTOTYPE-ONLY switcher so both Shoal placements can be compared in
 * the preview. Delete this file (and its use in CreditsScene) when a
 * placement has been chosen.
 */
export function ShoalLab({ value, onChange, onReplay }: { value: ShoalChoice; onChange: (v: ShoalChoice) => void; onReplay: () => void }) {
  const items: [ShoalChoice, string][] = [['off', 'No shoal'], ['persistent', 'Persistent'], ['intro', 'Intro']];
  return (
    <div
      className="fixed bottom-3 left-1/2 z-[140] flex -translate-x-1/2 items-center gap-1 rounded-full p-1 text-xs backdrop-blur-md"
      style={{ background: 'rgba(4,14,22,0.82)', border: '1px solid rgba(143,214,255,0.25)' }}
      role="group"
      aria-label="Shoal preview (prototype only)"
    >
      <span className="px-2 text-[var(--text-muted)]">Shoal</span>
      {items.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => (k === 'intro' ? onReplay() : onChange(k))}
          className="whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors sm:px-3"
          style={{ background: value === k ? 'rgba(127,226,255,0.2)' : 'transparent', color: value === k ? '#fff' : 'var(--text-secondary)' }}
        >
          {k === 'intro' ? (value === 'intro' ? 'Replay intro' : 'Intro') : label}
        </button>
      ))}
    </div>
  );
}
