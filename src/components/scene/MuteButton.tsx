import { useState } from 'react';
import { isMuted, setMuted } from '../../lib/mute';

export function MuteButton() {
  const [muted, set] = useState(isMuted);
  return (
    <button
      type="button"
      data-jf-avoid
      aria-pressed={muted}
      aria-label="Mute sounds"
      onClick={() => {
        setMuted(!muted);
        set(!muted);
      }}
      className="fixed bottom-4 left-4 z-50 cursor-pointer rounded-full bg-white/5 px-3 py-1.5 text-xs text-[var(--text-secondary)] backdrop-blur-sm transition-transform active:scale-95 sm:bottom-6 sm:left-6"
    >
      {muted ? '🔇 Sound off' : '🔊 Sound on'}
    </button>
  );
}
