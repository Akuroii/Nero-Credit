import { useCallback, useEffect, useRef, useState } from 'react';
import { createShoal, type Phase, type Rect, type ShoalHandle } from './shoalEngine';
import { SHOAL_WORDS } from './shoalConfig';
import { useIsMobile } from '../../hooks/useViewport';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * The Shoal: one canvas over the whole scene root (behind the characters,
 * above the water), a dim layer for the intro, the Skip control, a
 * keyboard-reachable "next word" control, and the permanent band at the
 * foot of the page the school settles into. The visible text is only
 * ever drawn by fish, so the real words live in this band's aria text.
 */
export function ShoalSystem() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const band = useRef<HTMLElement>(null);
  const handle = useRef<ShoalHandle | null>(null);
  const isMobile = useIsMobile();
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = useState<Phase>('vortex');
  const [word, setWord] = useState(0);
  const inIntro = phase === 'vortex' || phase === 'formed' || phase === 'swirl' || phase === 'held';

  const getBandRect = useCallback((): Rect | null => {
    const b = band.current, host = canvas.current?.parentElement;
    if (!b || !host) return null;
    const br = b.getBoundingClientRect(), hr = host.getBoundingClientRect();
    return { x: br.left - hr.left, y: br.top - hr.top, w: br.width, h: br.height - 56 };
  }, []);

  useEffect(() => {
    const cv = canvas.current!;
    const h = createShoal({
      host: cv.parentElement!, canvas: cv, words: SHOAL_WORDS, mobile: isMobile, reduced, getBandRect,
      onPhase: (p, w) => { setPhase(p); setWord(w); },
    });
    handle.current = h;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') h.skip(); };
    document.addEventListener('keydown', onKey);
    return () => { h.dispose(); document.removeEventListener('keydown', onKey); handle.current = null; };
  }, [isMobile, reduced, getBandRect]);

  const nextWord = SHOAL_WORDS[(word + 1) % SHOAL_WORDS.length]!;
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[24] transition-opacity duration-1000"
        style={{ opacity: inIntro ? 1 : 0, background: 'radial-gradient(ellipse at 50% 48%, rgba(4,14,22,0.72), rgba(4,14,22,0.38))' }}
      />
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[25] h-full w-full" />
      {inIntro && (
        <button
          type="button"
          onClick={() => handle.current?.skip()}
          className="fixed bottom-6 left-1/2 z-[150] -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium tracking-wide text-[var(--text-secondary)] backdrop-blur-sm"
          style={{ background: 'rgba(6,15,24,0.7)', border: '1px solid rgba(143,214,255,0.25)' }}
        >
          Skip intro
        </button>
      )}
      <section ref={band} data-phase={phase} aria-label="The shoal" className="relative mx-auto w-full max-w-[1150px] px-4" style={{ height: (isMobile ? 280 : 175) + 56 }}>
        <p className="sr-only" aria-live="polite">{SHOAL_WORDS[word]}</p>
        {!inIntro && (
          <button
            type="button"
            onClick={() => handle.current?.next()}
            className="sr-only z-[60] focus:not-sr-only focus:absolute focus:bottom-2 focus:left-1/2 focus:-translate-x-1/2 focus:rounded-full focus:px-4 focus:py-2 focus:text-xs focus:text-[var(--text-primary)]"
            style={{ background: 'rgba(6,15,24,0.85)', border: '1px solid rgba(143,214,255,0.4)' }}
          >
            Shift the shoal to {nextWord}
          </button>
        )}
      </section>
    </>
  );
}
