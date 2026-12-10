import { useCallback, useEffect, useRef, useState } from 'react';
import { createShoal, type Phase, type Rect, type ShoalHandle } from './shoalEngine';
import { SHOAL_WORDS } from './shoalConfig';
import { decideIntroMode, markIntroStarted } from './introPolicy';
import { useIsMobile } from '../../hooks/useViewport';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * The Shoal: one canvas over the whole scene root (behind the characters,
 * above the water), a dim layer for the full intro, a keyboard-reachable
 * "next word" control, and the permanent band at the foot of the page the
 * school settles into. The visible text is only ever drawn by fish, so the
 * real words live in this band's aria text.
 *
 * Intro lifecycle: see introPolicy.ts (full on first visit / after 7 days /
 * with ?intro, otherwise a quick arrival). Escape skips a running intro; an
 * un-clicked `NERO SAMA` moves on by itself (SHOAL_TIMING). The engine is
 * created once: a breakpoint change calls setMobile() instead of rebuilding
 * it, so resizing never restarts the intro.
 */
export function ShoalSystem() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const band = useRef<HTMLElement>(null);
  const handle = useRef<ShoalHandle | null>(null);
  const isMobile = useIsMobile();
  const reduced = usePrefersReducedMotion();
  // Read once per page load (pure: the timestamp is written in the effect below).
  const [mode] = useState(() => decideIntroMode());
  const [phase, setPhase] = useState<Phase>(reduced || mode === 'quick' ? 'migrate' : 'vortex');
  const [word, setWord] = useState(0);
  const inIntro = phase === 'vortex' || phase === 'formed' || phase === 'swirl' || phase === 'held';

  const getBandRect = useCallback((): Rect | null => {
    const b = band.current, host = canvas.current?.parentElement;
    if (!b || !host) return null;
    const br = b.getBoundingClientRect(), hr = host.getBoundingClientRect();
    return { x: br.left - hr.left, y: br.top - hr.top, w: br.width, h: br.height - 56 };
  }, []);

  const mobileRef = useRef(isMobile);
  mobileRef.current = isMobile;

  useEffect(() => {
    const cv = canvas.current!;
    const full = mode === 'full' && !reduced;
    const h = createShoal({
      host: cv.parentElement!, canvas: cv, words: SHOAL_WORDS, mobile: mobileRef.current, reduced, getBandRect,
      intro: full,
      onPhase: (p, w) => { setPhase(p); setWord(w); },
    });
    handle.current = h;
    if (full) markIntroStarted();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') h.skip(); };
    document.addEventListener('keydown', onKey);
    return () => { h.dispose(); document.removeEventListener('keydown', onKey); handle.current = null; };
  }, [mode, reduced, getBandRect]);

  // Breakpoint change: relayout in place — same engine, same phase, same fish.
  useEffect(() => { handle.current?.setMobile(isMobile); }, [isMobile]);

  // Lets CSS (index.css .name-halo) keep character names legible over the fish during the intro only.
  useEffect(() => {
    const root = document.documentElement;
    if (inIntro) root.dataset.shoalIntro = '';
    else delete root.dataset.shoalIntro;
    return () => { delete root.dataset.shoalIntro; };
  }, [inIntro]);

  const nextWord = SHOAL_WORDS[(word + 1) % SHOAL_WORDS.length]!;
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[24] transition-opacity duration-1000"
        style={{ opacity: inIntro ? 1 : 0, background: 'radial-gradient(ellipse at 50% 48%, rgba(4,14,22,0.72), rgba(4,14,22,0.38))' }}
      />
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[25] h-full w-full" />
      <section ref={band} data-phase={phase} aria-label="The shoal" className="relative mx-auto w-full max-w-[1150px] px-4" style={{ height: (isMobile ? 280 : 175) + 56 }}>
        {/* a single soft shaft of surface light falling on the school; behind the fish canvas */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 -top-16 bottom-0 overflow-hidden">
          <div
            className="absolute left-1/2 top-0 h-full w-[44%]"
            style={{
              transform: 'translateX(-50%) skewX(-9deg)',
              background: 'linear-gradient(180deg, rgba(190,240,255,0) 0%, rgba(190,240,255,0.1) 38%, rgba(190,240,255,0.05) 78%, rgba(190,240,255,0) 100%)',
              filter: 'blur(20px)',
              mixBlendMode: 'screen',
            }}
          />
        </div>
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
