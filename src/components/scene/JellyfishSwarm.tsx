import { useEffect, useRef } from 'react';
import { subscribeTicker } from '../../lib/ticker';
import { clearJelly, clearPixel, createJelly, createPixel, drawJelly, drawPixel, stepJelly, stepPixel, PIXEL, type Env, type Jelly, type Pixel } from './Jellyfish';

/**
 * The water column's animals, on ONE canvas and ONE loop (the shared
 * ticker). Three procedural medusae of different species at different
 * depths, plus the supplied pixel-art jellyfish, drawn from its own
 * sprite sheet at the GIF's own frame timing.
 *
 * They are scenery: the canvas sits behind everything and ignores the
 * pointer. They steer around `[data-jf-avoid]` elements (characters,
 * links) and drift away from a nearby pointer; a fast pointer startles
 * one into an early stroke, a touch nudges them. They never chase.
 * Reduced motion: a single still frame, no loop.
 */
export function JellyfishSwarm({ isMobile, reducedMotion }: { isMobile: boolean; reducedMotion: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    let vw = window.innerWidth, vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
    const fit = () => {
      vw = window.innerWidth; vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();

    // far → near, so nearer animals paint over farther ones
    const jellies: Jelly[] = [
      createJelly('pelagia', isMobile ? 46 : 62, 0.9, 0.34, vw * 0.6, vh * 0.35, 3),
      createJelly('nettle', isMobile ? 62 : 96, 0.5, 0.42, vw * 0.1, vh * 0.78, 11),
      createJelly('moon', isMobile ? 78 : 124, 0.1, 0.58, vw * 0.82, vh * 0.62, 7),
    ];
    const pixel: Pixel = createPixel(isMobile ? 80 : 96, 0.82, vw * 0.3, vh * 0.55);

    let sprite: HTMLImageElement | null = null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { sprite = img; if (reducedMotion) paint(); };
    img.src = PIXEL.src;

    const env: Env = { vw, vh, avoid: [], ptr: { x: -1e4, y: -1e4, vx: 0, vy: 0 } };
    const refreshAvoid = () => {
      env.vw = vw; env.vh = vh; env.avoid.length = 0;
      document.querySelectorAll('[data-jf-avoid]').forEach((n) => {
        const r = n.getBoundingClientRect();
        if (r.width) env.avoid.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.min(r.width, r.height) * 0.62 });
      });
    };
    const paint = () => {
      clearPixel(ctx, pixel); // clear everything first, then draw: overlapping animals never erase each other
      for (const j of jellies) clearJelly(ctx, j);
      drawPixel(ctx, pixel, sprite);
      for (const j of jellies) drawJelly(ctx, j);
    };
    refreshAvoid();
    paint();
    if (reducedMotion) {
      const onResize = () => { fit(); refreshAvoid(); jellies.forEach((j) => (j.box = null)); pixel.box = null; paint(); };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    let avoidAt = 0;
    const unsub = subscribeTicker((now, dt) => {
      if (now - avoidAt > 600) { avoidAt = now; refreshAvoid(); }
      env.ptr.vx *= Math.exp(-dt * 8); env.ptr.vy *= Math.exp(-dt * 8);
      stepPixel(pixel, dt, env);
      for (const j of jellies) stepJelly(j, dt, env);
      paint();
    }, 60);

    let last = { x: -1e4, y: -1e4, t: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const t = performance.now(), dtp = Math.max(1, t - last.t) / 1000;
      if (last.x > -1e3) { env.ptr.vx = (e.clientX - last.x) / dtp; env.ptr.vy = (e.clientY - last.y) / dtp; }
      last = { x: e.clientX, y: e.clientY, t };
      env.ptr.x = e.clientX; env.ptr.y = e.clientY;
    };
    const onLeave = () => { env.ptr.x = env.ptr.y = -1e4; last = { x: -1e4, y: -1e4, t: 0 }; };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      for (const j of jellies) {
        const dx = j.x - e.clientX, dy = j.y - e.clientY, d = Math.hypot(dx, dy);
        if (d < 170) { j.vx += (dx / (d || 1)) * 90; j.vy += (dy / (d || 1)) * 90; }
      }
    };
    let rz = 0;
    const onResize = () => {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(() => { fit(); refreshAvoid(); jellies.forEach((j) => (j.box = null)); pixel.box = null; });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', refreshAvoid, { passive: true });
    return () => {
      unsub(); cancelAnimationFrame(rz);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave); window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', refreshAvoid);
    };
  }, [isMobile, reducedMotion]);

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}
