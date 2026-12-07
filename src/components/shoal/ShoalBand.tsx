import { useEffect, useRef } from 'react';
import { createShoal, type ShoalHandle } from './shoalEngine';
import { useIsMobile } from '../../hooks/useViewport';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * Persistent placement: a dedicated band below the character field, so
 * it never competes with the characters. The shoal forms once when the
 * band scrolls into view, holds the formation silently, and only
 * animates again when the pointer disturbs it (see shoalEngine).
 * The canvas is decorative; the real title is the page's <h1>.
 */
export function ShoalBand() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const isMobile = useIsMobile();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = wrap.current!, cv = canvas.current!;
    let h: ShoalHandle | null = null;
    let timer: number | undefined;
    const start = () => {
      h?.dispose();
      h = createShoal({
        canvas: cv,
        lines: isMobile ? ['NERO', 'SAMA'] : ['NERO SAMA'],
        count: isMobile ? 800 : 1500,
        mode: 'persistent',
        reduced,
      });
    };
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting && !h) start();
    }, { threshold: 0.25 });
    io.observe(el);
    const ro = new ResizeObserver(() => {
      if (!h) return;
      clearTimeout(timer);
      timer = window.setTimeout(start, 250);
    });
    ro.observe(el);
    return () => { io.disconnect(); ro.disconnect(); clearTimeout(timer); h?.dispose(); };
  }, [isMobile, reduced]);

  return (
    <div ref={wrap} className="relative mx-auto w-full max-w-[1150px] px-4" style={{ height: (isMobile ? 220 : 210) + 72, paddingBottom: 72 }}>
      <canvas ref={canvas} className="h-full w-full" aria-hidden="true" />
    </div>
  );
}
