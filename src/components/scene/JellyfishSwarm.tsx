import { useEffect, useMemo, useRef } from 'react';
import { Jellyfish } from './Jellyfish';

/**
 * Jellyfish that actually travel. One shared loop moves 2-3 of them:
 *  - each swims bell-first along its own waypoint route (a mix of rising,
 *    sideways and diagonal legs), thrusting once per bell contraction, so
 *    speed surges and coasts instead of gliding at a constant rate;
 *  - the body tilts toward its heading and the tentacles trail behind;
 *  - they bend round characters (and Aqua's menu) and gently drift away
 *    from a nearby pointer; a tap nudges them. They never chase.
 * Pointer events are only read (passive listeners); the jellyfish are
 * pointer-events: none, so nothing can ever be blocked by them.
 */
interface Spec { width: number; opacity: number; blur: number; tint: string; speed: number; period: number; start: [number, number] }
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function JellyfishSwarm({ isMobile, reducedMotion }: { isMobile: boolean; reducedMotion: boolean }) {
  const specs = useMemo<Spec[]>(() => {
    const all: Spec[] = [
      { width: isMobile ? 78 : 124, opacity: 0.55, blur: 0.5, tint: '#9fe8ff', speed: 150, period: 4.2, start: [0.82, 0.62] },
      { width: isMobile ? 62 : 96, opacity: 0.38, blur: 1.3, tint: '#b9d4ff', speed: 120, period: 4.9, start: [0.1, 0.78] },
      { width: 70, opacity: 0.26, blur: 2, tint: '#bff5ea', speed: 90, period: 5.4, start: [0.6, 0.35] },
    ];
    return isMobile ? all.slice(0, 2) : all;
  }, [isMobile]);
  const els = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const nodes = els.current.filter((e): e is HTMLDivElement => !!e);
    let vw = window.innerWidth, vh = window.innerHeight;
    const J = nodes.map((el, i) => {
      const sp = specs[i]!;
      return {
        el, bell: el.querySelector<SVGGElement>('.jf-bell')!, drag: el.querySelector<SVGGElement>('.jf-drag')!,
        x: sp.start[0] * vw, y: sp.start[1] * vh, vx: 0, vy: 0, ang: -Math.PI / 2, tilt: 0, phase: Math.random(),
        wx: 0, wy: 0, leg: 0, sp,
      };
    });
    const avoid: { x: number; y: number; r: number }[] = [];
    const refreshAvoid = () => {
      avoid.length = 0;
      document.querySelectorAll('[data-jf-avoid]').forEach((n) => {
        const r = n.getBoundingClientRect();
        if (r.width) avoid.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.min(r.width, r.height) * 0.62 });
      });
    };
    const blocked = (x: number, y: number) => avoid.some((a) => Math.hypot(x - a.x, y - a.y) < a.r + 40);
    const pickWaypoint = (j: (typeof J)[number]) => {
      for (let tries = 0; tries < 10; tries++) {
        const kind = j.leg++ % 4; // rise, sideways, diagonal up, slow diagonal sink
        let dx = 0, dy = 0;
        if (kind === 0) { dx = rand(-0.06, 0.06) * vw; dy = -rand(0.3, 0.5) * vh; }
        else if (kind === 1) { dx = (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 0.6) * vw; dy = rand(-0.06, 0.06) * vh; }
        else if (kind === 2) { dx = (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.4) * vw; dy = -rand(0.2, 0.35) * vh; }
        else { dx = (Math.random() < 0.5 ? -1 : 1) * rand(0.15, 0.3) * vw; dy = rand(0.15, 0.3) * vh; }
        let wx = j.x + dx, wy = j.y + dy;
        if (wy < vh * 0.1) wy = vh * rand(0.75, 0.92); // surfaced: swim back down
        wx = Math.max(-0.04 * vw, Math.min(1.04 * vw, wx)); wy = Math.max(0.08 * vh, Math.min(0.94 * vh, wy));
        if (!blocked(wx, wy)) { j.wx = wx; j.wy = wy; return; }
      }
      j.wx = rand(0.1, 0.9) * vw; j.wy = rand(0.4, 0.9) * vh;
    };
    const ptr = { x: -1e4, y: -1e4 };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch') { ptr.x = e.clientX; ptr.y = e.clientY; } };
    const onLeave = () => { ptr.x = ptr.y = -1e4; };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      for (const j of J) {
        const dx = j.x - e.clientX, dy = j.y - e.clientY, d = Math.hypot(dx, dy);
        if (d < 170) { j.vx += (dx / (d || 1)) * 120; j.vy += (dy / (d || 1)) * 120; } // a small nudge, then it carries on
      }
    };
    const place = (j: (typeof J)[number], c: number) => {
      j.el.style.transform = `translate3d(${j.x - j.el.offsetWidth / 2}px,${j.y - j.el.offsetHeight * 0.3}px,0) rotate(${j.tilt}rad)`;
      j.bell.style.transform = `scale(${1 + 0.1 * c},${1 - 0.18 * c})`;
      j.drag.style.transform = `rotate(${Math.max(-0.22, Math.min(0.22, -j.vx * 0.0035))}rad) scaleY(${1 + 0.07 * (1 - c)})`;
    };
    refreshAvoid();
    J.forEach((j) => { pickWaypoint(j); place(j, 0); });
    if (reducedMotion) return;

    let raf = 0, last = performance.now(), avoidTimer = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (now - last) / 1000); // real time even on slow frames
      last = now;
      if (now - avoidTimer > 600) { avoidTimer = now; refreshAvoid(); }
      for (const j of J) {
        j.phase = (j.phase + dt / j.sp.period) % 1;
        const p = j.phase;
        const c = p < 0.3 ? Math.sin((p / 0.3) * Math.PI) : 0; // contraction: quick; relaxation: slow
        const toX = j.wx - j.x, toY = j.wy - j.y, dist = Math.hypot(toX, toY);
        if (dist < 90) pickWaypoint(j);
        const want = Math.atan2(toY, toX);
        let da = want - j.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
        j.ang += Math.max(-0.7 * dt, Math.min(0.7 * dt, da)); // limited turn rate
        // thrust surges with the pulse; coasting in between
        const surge = 0.25 + 1.3 * c ** 1.3;
        const tx = Math.cos(j.ang) * j.sp.speed * surge, ty = Math.sin(j.ang) * j.sp.speed * surge;
        const k = 1 - Math.exp(-dt * 1.8);
        j.vx += (tx - j.vx) * k; j.vy += (ty - j.vy) * k;
        // bend round characters and the pointer
        for (const a of avoid) {
          const dx = j.x - a.x, dy = j.y - a.y, d = Math.hypot(dx, dy), reach = a.r + 70;
          if (d < reach) { const f = (1 - d / reach) * 200 * dt; j.vx += (dx / (d || 1)) * f; j.vy += (dy / (d || 1)) * f; }
        }
        const pdx = j.x - ptr.x, pdy = j.y - ptr.y, pd = Math.hypot(pdx, pdy);
        if (pd < 160) { const f = (1 - pd / 160) * 110 * dt; j.vx += (pdx / (pd || 1)) * f; j.vy += (pdy / (pd || 1)) * f; }
        j.x += j.vx * dt; j.y += j.vy * dt;
        // orientation: bell leads, tilt follows the direction of travel
        const sp = Math.hypot(j.vx, j.vy);
        if (sp > 6) {
          let t = Math.atan2(j.vx, -j.vy);
          t = Math.max(-1.1, Math.min(1.1, t));
          j.tilt += (t - j.tilt) * (1 - Math.exp(-dt * 1.4));
        }
        place(j, c);
      }
    };
    const onResize = () => { vw = window.innerWidth; vh = window.innerHeight; refreshAvoid(); };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', refreshAvoid, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave); window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', refreshAvoid);
    };
  }, [specs, reducedMotion]);

  return (
    <>
      {specs.map((s, i) => (
        <div key={i} ref={(n) => { els.current[i] = n; }} className="absolute left-0 top-0 will-change-transform">
          <Jellyfish width={s.width} opacity={s.opacity} blur={s.blur} tint={s.tint} />
        </div>
      ))}
    </>
  );
}
