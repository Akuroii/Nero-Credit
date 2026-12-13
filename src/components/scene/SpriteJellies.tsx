import { useEffect, useRef } from 'react';
import { subscribeTicker } from '../../lib/ticker';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * The two supplied GIF jellyfish, behind everything. Each frame sheet plays
 * at the GIF's own timing and the thrust is locked to that beat.
 *  - pixel-art: wanders (a push, a smaller relaxation push, now and then a
 *    glide), steers around the characters (`[data-jf-avoid]`) and eases away
 *    from a nearby cursor.
 *  - jam: swims straight up its own lane, pulse by pulse, and comes back in
 *    from the bottom. No steering; it passes behind whatever is in the way.
 * Scenery only, they never chase. One canvas, shared ticker, 30 fps.
 * Reduced motion: one still frame.
 */

interface Sheet {
  src: string;
  cols: number;
  frames: number;
  fw: number;
  fh: number;
  /** per-frame hold in ms (the GIF's own timing) */
  ms: readonly number[];
  /** body pivot as a fraction of frame height from its top */
  anchor: number;
}

const PIXEL: Sheet = {
  src: '/creatures/pixel-jelly.webp',
  cols: 7,
  frames: 7,
  fw: 204,
  fh: 222,
  ms: [100, 100, 100, 100, 100, 100, 100],
  anchor: 0.45,
};
const JAM: Sheet = {
  src: '/creatures/jellyfish-jam.webp',
  cols: 7,
  frames: 35,
  fw: 254,
  fh: 228,
  ms: [
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 60, 30, 30, 30, 30, 40, 30, 30, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  anchor: 0.4,
};

/** Width in px, opacity and start point (fractions of the viewport). Fainter = further away. */
interface Slot {
  sheet: Sheet;
  mode: 'wander' | 'rise';
  w: number;
  alpha: number;
  fx: number;
  fy: number;
}
const DESKTOP: Slot[] = [
  { sheet: PIXEL, mode: 'wander', w: 60, alpha: 0.45, fx: 0.07, fy: 0.3 },
  { sheet: PIXEL, mode: 'wander', w: 82, alpha: 0.62, fx: 0.93, fy: 0.55 },
  { sheet: JAM, mode: 'rise', w: 66, alpha: 0.55, fx: 0.93, fy: 0.2 },
  { sheet: JAM, mode: 'rise', w: 84, alpha: 0.72, fx: 0.07, fy: 0.78 },
];
const MOBILE: Slot[] = [
  { sheet: PIXEL, mode: 'wander', w: 42, alpha: 0.5, fx: 0.85, fy: 0.25 },
  { sheet: PIXEL, mode: 'wander', w: 60, alpha: 0.72, fx: 0.1, fy: 0.55 },
  { sheet: JAM, mode: 'rise', w: 48, alpha: 0.55, fx: 0.92, fy: 0.7 },
  { sheet: JAM, mode: 'rise', w: 62, alpha: 0.72, fx: 0.08, fy: 0.3 },
];

interface Swimmer extends Slot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** bell angle (0 = up) and its angular velocity */
  th: number;
  om: number;
  clock: number;
  beat: number;
  gain: number;
  acc: number;
  /** slowly drifting mood that picks the heading */
  p1: number;
  p2: number;
}

interface Env {
  vw: number;
  vh: number;
  avoid: { x: number; y: number; r: number }[];
  px: number;
  py: number;
}

const TAU = Math.PI * 2;
const STEP = 1 / 60; // fixed physics step
const GRAVITY = 16; // slightly negatively buoyant: a glide is a slow sink
const PUSH = 200; // px/s² at the peak of a stroke, for a 96 px wide body
const RISE = 100; // px/s at the peak of a stroke, for an 80 px wide body
const NO_POINTER = -1e4;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const loopMs = (s: Sheet) => s.ms.reduce((a, b) => a + b, 0);
const spriteH = (s: Swimmer) => (s.w * s.sheet.fh) / s.sheet.fw;

/** Where it wants to go: a drifting mood, the edges, the characters and the cursor. */
function heading(s: Swimmer, env: Env): number {
  const { vw, vh } = env;
  const a = clamp(
    0.9 + 0.95 * Math.sin(s.clock * 0.07 + s.p1) + 0.55 * Math.sin(s.clock * 0.031 + s.p2),
    -1.35,
    1.35,
  );
  // prefers the middle depth band: rises when low, eases off when high
  let dx = Math.sin(a),
    dy = -Math.cos(a) * 0.45 - 0.54 * clamp((s.y - vh * 0.55) / (vh * 0.3), -1, 1);
  const wall = vw * 0.2;
  if (s.x < wall) dx += 1.7 * (1 - s.x / wall) ** 1.4;
  if (s.x > vw - wall) dx -= 1.7 * (1 - (vw - s.x) / wall) ** 1.4;
  if (s.y < vh * 0.16) dy += 1.8 * (1 - s.y / (vh * 0.16));
  if (s.y > vh * 0.88) dy -= 1.4 * ((s.y - vh * 0.88) / (vh * 0.12));
  for (const o of env.avoid) {
    const ox = s.x - o.x,
      oy = s.y - o.y,
      d = Math.hypot(ox, oy),
      reach = o.r + 150;
    if (d < reach) {
      const k = (1 - d / reach) * 2.4;
      dx += (ox / (d || 1)) * k;
      dy += (oy / (d || 1)) * k;
    }
  }
  const pd = Math.hypot(s.x - env.px, s.y - env.py);
  if (pd < 240) {
    const k = (1 - pd / 240) * 1.2;
    dx += ((s.x - env.px) / (pd || 1)) * k;
    dy += ((s.y - env.py) / (pd || 1)) * k;
  }
  return Math.atan2(dx, -dy);
}

function swim(s: Swimmer, dt: number, env: Env) {
  const period = loopMs(s.sheet) / 1000; // one beat, exactly as the GIF plays
  s.acc += dt;
  for (let guard = 0; s.acc >= STEP && guard < 4; guard++) {
    s.acc -= STEP;
    s.clock += STEP;
    const u = (s.clock % period) / period,
      beat = Math.floor(s.clock / period);
    if (beat !== s.beat) {
      s.beat = beat;
      s.gain = Math.random() < 0.22 ? 0 : rand(0.6, 1.15);
      if (beat % 2 === 0) {
        const err = wrapPi(heading(s, env) - s.th);
        s.om += clamp(err + (Math.random() - 0.5) * 0.4, -1, 1) * 0.7;
        if (Math.abs(err) > 1.9) s.gain = 0; // wants to go behind the bell: glide and turn
      }
    }
    // a main push, then a smaller relaxation push
    let thrust = 0;
    if (u > 0.05 && u < 0.5) thrust = Math.sin((Math.PI * (u - 0.05)) / 0.45) ** 1.2;
    else if (u > 0.55 && u < 0.85) thrust = 0.3 * Math.sin((Math.PI * (u - 0.55)) / 0.3) ** 2;
    thrust *= PUSH * s.gain * (s.w / 96);
    const drag = 1.5 * (1 + 0.6 * (u > 0.5 ? 1 - Math.abs(u - 0.75) * 2 : 0));
    let ax = Math.sin(s.th) * thrust - drag * s.vx,
      ay = -Math.cos(s.th) * thrust - drag * s.vy + GRAVITY;
    for (const o of env.avoid) {
      const ox = s.x - o.x,
        oy = s.y - o.y,
        d = Math.hypot(ox, oy),
        reach = o.r + 60;
      if (d < reach) {
        const k = (1 - d / reach) * 80;
        ax += (ox / (d || 1)) * k;
        ay += (oy / (d || 1)) * k;
      }
    }
    const pd = Math.hypot(s.x - env.px, s.y - env.py);
    if (pd < 140) {
      const k = (1 - pd / 140) * 50;
      ax += ((s.x - env.px) / (pd || 1)) * k;
      ay += ((s.y - env.py) / (pd || 1)) * k;
    }
    s.vx += ax * STEP;
    s.vy += ay * STEP;
    s.x += s.vx * STEP;
    s.y += s.vy * STEP;
    s.om += (-1.8 * s.om - 0.4 * Math.sin(s.th)) * STEP;
    s.th = clamp(s.th + s.om * STEP, -1.2, 1.2);
  }
}

/** Straight up: a stroke, then a coast, then the next stroke. Off the top, back in at the bottom. */
function ascend(s: Swimmer, dt: number, env: Env) {
  s.clock += dt;
  const period = loopMs(s.sheet) / 1000,
    u = (s.clock % period) / period,
    stroke = u > 0.05 && u < 0.5 ? Math.sin((Math.PI * (u - 0.05)) / 0.45) ** 1.2 : 0;
  s.y -= RISE * (s.w / 80) * (0.1 + 0.9 * stroke) * dt;
  if (s.y < -spriteH(s)) {
    s.y = env.vh + spriteH(s);
    s.x = env.vw * (s.fx + rand(-0.015, 0.015));
  }
}

function draw(ctx: CanvasRenderingContext2D, s: Swimmer, img: HTMLImageElement) {
  const { sheet } = s;
  let t = (s.clock * 1000) % loopMs(sheet),
    frame = 0;
  while (frame < sheet.frames - 1 && t >= sheet.ms[frame]!) t -= sheet.ms[frame++]!;
  const dh = spriteH(s);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.th);
  ctx.globalAlpha = s.alpha;
  ctx.drawImage(
    img,
    (frame % sheet.cols) * sheet.fw,
    Math.floor(frame / sheet.cols) * sheet.fh,
    sheet.fw,
    sheet.fh,
    -s.w / 2,
    -dh * sheet.anchor,
    s.w,
    dh,
  );
  ctx.restore();
}

export default function SpriteJellies({ isMobile }: { isMobile: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null),
    reduced = usePrefersReducedMotion();
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!;
    const env: Env = { vw: 0, vh: 0, avoid: [], px: NO_POINTER, py: NO_POINTER };
    const fit = () => {
      env.vw = innerWidth;
      env.vh = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(env.vw * dpr);
      canvas.height = Math.round(env.vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();

    // faint = far = painted first
    const swimmers: Swimmer[] = (isMobile ? MOBILE : DESKTOP)
      .slice()
      .sort((a, b) => a.alpha - b.alpha)
      .map((slot) => ({
        ...slot,
        x: env.vw * slot.fx,
        y: env.vh * slot.fy,
        vx: 0,
        vy: 0,
        th: 0,
        om: 0,
        clock: rand(0, 10),
        beat: -1,
        gain: 1,
        acc: 0,
        p1: rand(0, TAU),
        p2: rand(0, TAU),
      }));

    const images = new Map<string, HTMLImageElement>();
    const paint = () => {
      ctx.clearRect(0, 0, env.vw, env.vh);
      for (const s of swimmers) {
        const img = images.get(s.sheet.src);
        if (img) draw(ctx, s, img);
      }
    };
    for (const sheet of new Set(swimmers.map((s) => s.sheet))) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        images.set(sheet.src, img);
        if (reduced) paint();
      };
      img.src = sheet.src;
    }

    let avoidDirty = true;
    const refreshAvoid = () => {
      avoidDirty = false;
      env.avoid.length = 0;
      document.querySelectorAll('[data-jf-avoid]').forEach((n) => {
        const r = n.getBoundingClientRect();
        if (r.width)
          env.avoid.push({
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            r: Math.min(r.width, r.height) * 0.62,
          });
      });
    };
    const onResize = () => {
      fit();
      for (const s of swimmers) {
        s.x = s.mode === 'rise' ? env.vw * s.fx : clamp(s.x, 0, env.vw);
        s.y = clamp(s.y, 0, env.vh);
      }
      avoidDirty = true;
      if (reduced) {
        refreshAvoid();
        paint();
      }
    };
    const onScroll = () => {
      avoidDirty = true;
    };
    window.addEventListener('resize', onResize);
    refreshAvoid();
    if (reduced) {
      paint();
      return () => window.removeEventListener('resize', onResize);
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      env.px = e.clientX;
      env.py = e.clientY;
    };
    const onLeave = () => {
      env.px = env.py = NO_POINTER;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    let sinceAvoid = 0;
    const stop = subscribeTicker((_, dt) => {
      sinceAvoid += dt;
      if (avoidDirty || sinceAvoid > 0.6) {
        sinceAvoid = 0;
        refreshAvoid();
      }
      for (const s of swimmers) (s.mode === 'rise' ? ascend : swim)(s, dt, env);
      paint();
    }, 30);
    return () => {
      stop();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, [isMobile, reduced]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    />
  );
}
