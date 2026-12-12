import { useEffect, useRef } from 'react';
import { subscribeTicker } from '../../lib/ticker';
import { clearJelly, clearPixel, createJelly, createPixel, drawJelly, drawPixel, stepJelly, stepPixel, JAM, PIXEL, type Env, type Jelly, type SpriteSpec } from './Jellyfish';

/**
 * The water column's animals, on ONE canvas and ONE loop (the shared
 * ticker). Three procedural medusae of different species at different
 * depths, four copies of the supplied pixel-art jellyfish and two of the
 * blue/green "jam" jellyfish, the sprites drawn from their own sheets at
 * the GIFs' own frame timing. Everything is depth-sorted into one paint.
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

    // Every creature is {depth, step, clear, draw}; far ones (high depth) paint first.
    interface Creature { depth: number; step: (dt: number) => void; clear: () => void; draw: () => void; reset: () => void }
    const sheets = new Map<string, HTMLImageElement | null>();
    const loadSheet = (spec: SpriteSpec) => {
      sheets.set(spec.src, null);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { sheets.set(spec.src, img); if (reducedMotion) paint(); };
      img.src = spec.src;
    };
    loadSheet(PIXEL); loadSheet(JAM);

    const m = isMobile;
    const bodies: Jelly[] = []; // the procedural medusae, which a touch nudges as before
    const jelly = (depth: number, ...a: Parameters<typeof createJelly>): Creature => {
      const j = createJelly(...a);
      bodies.push(j);
      return { depth, step: (dt) => stepJelly(j, dt, env), clear: () => clearJelly(ctx, j), draw: () => drawJelly(ctx, j), reset: () => { j.box = null; } };
    };
    const sprite = (depth: number, spec: SpriteSpec, w: number, alpha: number, fx: number, fy: number): Creature => {
      const c = createPixel(spec, w, alpha, vw * fx, vh * fy);
      return { depth, step: (dt) => stepPixel(c, dt, env), clear: () => clearPixel(ctx, c), draw: () => drawPixel(ctx, c, sheets.get(spec.src) ?? null), reset: () => { c.box = null; } };
    };
    // Sizes/opacities fall off with depth so the sprites sit in the water, not on it.
    const creatures: Creature[] = [
      jelly(0.9, 'pelagia', m ? 46 : 62, 0.9, 0.34, vw * 0.6, vh * 0.35, 3),
      jelly(0.5, 'nettle', m ? 62 : 96, 0.5, 0.42, vw * 0.1, vh * 0.78, 11),
      jelly(0.1, 'moon', m ? 78 : 124, 0.1, 0.58, vw * 0.82, vh * 0.62, 7),
      // pixel jellyfish x4: the original (nearest the middle depth) plus three further/nearer copies
      sprite(0.85, PIXEL, m ? 40 : 58, 0.42, m ? 0.85 : 0.07, m ? 0.25 : 0.3),
      sprite(0.7, PIXEL, m ? 50 : 72, 0.58, m ? 0.1 : 0.93, m ? 0.45 : 0.55),
      sprite(0.4, PIXEL, m ? 72 : 96, 0.82, 0.3, 0.55),
      sprite(0.45, PIXEL, m ? 58 : 84, 0.68, m ? 0.9 : 0.78, m ? 0.8 : 0.82),
      // jam jellyfish x2: one nearer, one far
      sprite(0.3, JAM, m ? 64 : 88, 0.72, m ? 0.15 : 0.08, m ? 0.85 : 0.72),
      sprite(0.65, JAM, m ? 48 : 64, 0.55, m ? 0.88 : 0.9, m ? 0.55 : 0.2),
    ].sort((x, y) => y.depth - x.depth);

    const env: Env = { vw, vh, avoid: [], ptr: { x: -1e4, y: -1e4, vx: 0, vy: 0 } };
    const refreshAvoid = () => {
      env.vw = vw; env.vh = vh; env.avoid.length = 0;
      document.querySelectorAll('[data-jf-avoid]').forEach((n) => {
        const r = n.getBoundingClientRect();
        if (r.width) env.avoid.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.min(r.width, r.height) * 0.62 });
      });
    };
    const paint = () => {
      for (const c of creatures) c.clear(); // clear everything first, then draw: overlapping animals never erase each other
      for (const c of creatures) c.draw();
    };
    refreshAvoid();
    paint();
    if (reducedMotion) {
      const onResize = () => { fit(); refreshAvoid(); creatures.forEach((c) => c.reset()); paint(); };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    let avoidAt = 0;
    const unsub = subscribeTicker((now, dt) => {
      if (now - avoidAt > 600) { avoidAt = now; refreshAvoid(); }
      env.ptr.vx *= Math.exp(-dt * 8); env.ptr.vy *= Math.exp(-dt * 8);
      for (const c of creatures) c.step(dt);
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
      for (const j of bodies) {
        const dx = j.x - e.clientX, dy = j.y - e.clientY, d = Math.hypot(dx, dy);
        if (d < 170) { j.vx += (dx / (d || 1)) * 90; j.vy += (dy / (d || 1)) * 90; }
      }
    };
    let rz = 0;
    const onResize = () => {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(() => { fit(); refreshAvoid(); creatures.forEach((c) => c.reset()); });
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
