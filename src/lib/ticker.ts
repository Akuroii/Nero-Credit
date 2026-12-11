import { useEffect, useRef } from 'react';

/**
 * One requestAnimationFrame loop for everything that animates through JS.
 *
 * Subscribers ask for a frame rate (a 30 fps orb and a 60 fps creature share
 * the same loop and the same vsync), receive a clamped dt in seconds, and the
 * loop stops by itself when nobody is subscribed. Hidden tabs are handled by
 * the browser (no rAF while hidden); the dt clamp makes the first frame back
 * a normal step instead of a jump.
 */
type Tick = (now: number, dt: number) => void;
interface Sub { cb: Tick; minMs: number; last: number }

const subs = new Set<Sub>();
let raf = 0;

function loop(now: number) {
  raf = subs.size ? requestAnimationFrame(loop) : 0;
  for (const s of subs) {
    const elapsed = now - s.last;
    if (elapsed < s.minMs - 2) continue; // 2ms slack so a 30 fps cap lands on every 2nd 60 Hz frame
    s.last = now;
    s.cb(now, Math.min(elapsed, 100) / 1000);
  }
}

export function subscribeTicker(cb: Tick, fps = 60): () => void {
  const sub: Sub = { cb, minMs: 1000 / fps, last: performance.now() };
  subs.add(sub);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => {
    subs.delete(sub);
    if (!subs.size && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
}

/** React wrapper: `cb` may change every render; the subscription only follows `enabled`/`fps`. */
export function useTicker(cb: Tick, { fps = 60, enabled = true } = {}) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    if (!enabled) return;
    return subscribeTicker((n, dt) => ref.current(n, dt), fps);
  }, [enabled, fps]);
}
