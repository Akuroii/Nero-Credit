import { useEffect, useRef, useState } from 'react';
import { createShoal, type ShoalHandle } from './shoalEngine';
import { useIsMobile } from '../../hooks/useViewport';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface ShoalIntroProps {
  /** Changing this key replays the intro. */
  runKey: number;
  onFinish: () => void;
}

/**
 * Fixed overlay above the scene. pointer-events: none, so the page
 * underneath stays fully usable while it plays; only the Skip button
 * and Escape are interactive. Skipped entirely for reduced motion.
 */
export function ShoalIntro({ runKey, onFinish }: ShoalIntroProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<ShoalHandle | null>(null);
  const isMobile = useIsMobile();
  const reduced = usePrefersReducedMotion();
  const [dim, setDim] = useState(true);

  useEffect(() => {
    if (reduced) { onFinish(); return; }
    const canvas = ref.current!;
    setDim(true);
    const h = createShoal({
      canvas,
      lines: isMobile ? ['NERO', 'SAMA'] : ['NERO SAMA'],
      count: isMobile ? 1000 : 2300,
      mode: 'intro',
      reduced: false,
      onPhase: (p) => { if (p === 'disperse') setDim(false); },
      onDone: onFinish,
    });
    handle.current = h;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') h.skip(); };
    document.addEventListener('keydown', onKey);
    return () => { h.dispose(); document.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, isMobile, reduced]);

  if (reduced) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[120]" data-testid="shoal-intro">
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{ opacity: dim ? 1 : 0, background: 'radial-gradient(ellipse at 50% 50%, rgba(4,14,22,0.74), rgba(4,14,22,0.5))' }}
      />
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <button
        type="button"
        onClick={() => handle.current?.skip()}
        className="pointer-events-auto absolute bottom-16 left-1/2 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium tracking-wide text-[var(--text-secondary)] backdrop-blur-sm"
        style={{ background: 'rgba(6,15,24,0.7)', border: '1px solid rgba(143,214,255,0.25)' }}
      >
        Skip intro
      </button>
    </div>
  );
}
