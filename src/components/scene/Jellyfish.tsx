/**
 * Medusae for the water column: anatomy, deformation and physics (pure
 * canvas 2D, no React). JellyfishSwarm owns the canvas, the loop and the
 * scene awareness; this file knows how one animal looks and moves.
 *
 * Swimming model, after Gemmell et al. 2013 (PNAS), Gemmell et al. 2018
 * (JEB) and Costello et al. 2021 (Annu. Rev. Mar. Sci. 13):
 *  - A stroke is a fast contraction, a slower elastic relaxation, then a
 *    pause of variable length. Contraction accelerates the animal; drag is
 *    highest while the bell is wide open (relaxation), so it decelerates
 *    there and glides.
 *  - Passive energy recapture: relaxation adds a second, smaller thrust.
 *  - Turns are asymmetric bell-margin contractions: one side squeezes
 *    harder, the body rotates while its centre keeps translating (a skid).
 *    No waypoints: heading is chosen once per stroke from a slowly drifting
 *    mood plus the edges, the cast and the pointer.
 *  - Tentacles and oral arms are rope chains in world space pinned to the
 *    bell margin, so they lag, stretch and whip with the bell, each with its
 *    own stiffness, damping and sway phase.
 */

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const STEP = 1 / 60; // fixed physics step (the swarm accumulates real time)
const GRAVITY = 16; // px/s²: slightly negatively buoyant, so a glide is a slow sink

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Env {
  vw: number;
  vh: number;
  avoid: { x: number; y: number; r: number }[];
  ptr: { x: number; y: number; vx: number; vy: number };
}

export type SpeciesId = 'moon' | 'nettle' | 'pelagia';
type RGB = [number, number, number];
interface Species {
  id: SpeciesId;
  aspect: number;
  tc: number;
  tr: number;
  pause: [number, number];
  thrust: number;
  mu: number;
  fringe: number;
  tent: { n: number; len: number; w: number; stiff: number; damp: number };
  arms: { n: number; len: number; w: number; frill: number };
  gonads: boolean;
  tint: RGB;
  gon: RGB;
  rise: number;
}

export const SPECIES: Record<SpeciesId, Species> = {
  moon: { id: 'moon', aspect: 0.46, tc: 0.78, tr: 1.25, pause: [0.35, 1.3], thrust: 3.1, mu: 1.15, fringe: 46, tent: { n: 0, len: 0, w: 1, stiff: 0, damp: 0 }, arms: { n: 4, len: 0.95, w: 0.17, frill: 0.35 }, gonads: true, tint: [172, 232, 255], gon: [255, 214, 238], rise: 0.35 },
  nettle: { id: 'nettle', aspect: 0.58, tc: 0.9, tr: 1.45, pause: [0.5, 1.8], thrust: 2.6, mu: 1.05, fringe: 26, tent: { n: 6, len: 1.9, w: 1.1, stiff: 0.05, damp: 2.4 }, arms: { n: 6, len: 1.3, w: 0.13, frill: 0.5 }, gonads: false, tint: [196, 208, 255], gon: [255, 224, 246], rise: 0.5 },
  pelagia: { id: 'pelagia', aspect: 0.66, tc: 0.62, tr: 0.98, pause: [0.2, 0.8], thrust: 3.6, mu: 1.25, fringe: 14, tent: { n: 4, len: 2.4, w: 0.9, stiff: 0.03, damp: 2.0 }, arms: { n: 4, len: 0.7, w: 0.12, frill: 0.3 }, gonads: false, tint: [188, 246, 230], gon: [230, 255, 245], rise: 0.12 },
};

interface Chain {
  kind: 'tent' | 'arm';
  n: number;
  seg: number;
  x: Float32Array;
  y: Float32Array;
  px: Float32Array;
  py: Float32Array;
  u: number;
  w: number;
  phase: number;
  sway: number;
  swayAmp: number;
  stiff: number;
  damp: number;
}

interface Mood { a0: number; f1: number; f2: number; p1: number; p2: number }

export interface Jelly {
  sp: Species;
  s: number;
  depth: number;
  x: number; y: number; vx: number; vy: number; th: number; om: number;
  c: number; asym: number; tt: number; len: number; tcur: number; gain: number;
  clock: number; cooldown: number; acc: number;
  mood: Mood;
  chains: Chain[];
  hairPhase: Float32Array;
  hairLen: Float32Array;
  pal: ReturnType<typeof palette>;
  box: { x: number; y: number; r: number } | null;
  reach: number;
}

const WATER: RGB = [10, 42, 61];
function palette(tint: RGB, gon: RGB, alpha: number, depth: number) {
  const f = depth * 0.4; // far animals sink into the water colour
  const mix = (c: RGB) => c.map((v, i) => Math.round(v + (WATER[i]! - v) * f)) as RGB;
  const t = mix(tint), g = mix(gon), d = mix([90, 160, 215]);
  const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${(a * alpha).toFixed(3)})`;
  return {
    top: rgba(t, 0.34), mid: rgba(t, 0.17), bot: rgba(d, 0.12), inner: rgba(t, 0.1),
    rim: rgba(t, 0.5), rimSoft: rgba(t, 0.28), canal: rgba(t, 0.2), gon: rgba(g, 0.4),
    hi: rgba([255, 255, 255], 0.38 * (1 - depth * 0.6)),
    arm: rgba(t, 0.2), armEdge: rgba(t, 0.34), tent: rgba(t, 0.42), tentTip: rgba(t, 0.2), hair: rgba(t, 0.32),
  };
}

function makeChain(kind: 'tent' | 'arm', n: number, len: number, u: number, w: number, r: () => number, o: { stiff: number; damp: number; swayAmp: number }): Chain {
  return {
    kind, n, seg: len / (n - 1), x: new Float32Array(n), y: new Float32Array(n), px: new Float32Array(n), py: new Float32Array(n),
    u, w, phase: r() * TAU, sway: 0.5 + r() * 0.9, swayAmp: o.swayAmp * (0.6 + r() * 0.8), stiff: o.stiff * (0.7 + r() * 0.6), damp: o.damp * (0.85 + r() * 0.3),
  };
}

export function createJelly(id: SpeciesId, s: number, depth: number, alpha: number, x: number, y: number, seed: number): Jelly {
  const sp = SPECIES[id], r = rng(seed);
  const chains: Chain[] = [];
  for (let i = 0; i < sp.arms.n; i++) {
    const u = sp.arms.n === 1 ? 0 : -1 + (2 * i) / (sp.arms.n - 1);
    chains.push(makeChain('arm', 9, sp.arms.len * s * (0.85 + r() * 0.3), u, sp.arms.w * s, r, { stiff: 0.16, damp: 3.4, swayAmp: 70 }));
  }
  for (let i = 0; i < sp.tent.n; i++) {
    const u = sp.tent.n === 1 ? 0 : -0.82 + (1.64 * i) / (sp.tent.n - 1);
    chains.push(makeChain('tent', 12, sp.tent.len * s * (0.8 + r() * 0.4), u, sp.tent.w, r, { stiff: sp.tent.stiff, damp: sp.tent.damp, swayAmp: 120 }));
  }
  const j: Jelly = {
    sp, s, depth, x, y, vx: 0, vy: 0, th: (r() - 0.5) * 0.4, om: 0, c: 0, asym: 0,
    tt: 0, len: 2.6, tcur: sp.tc, gain: 1, clock: r() * 100, cooldown: 0, acc: 0,
    mood: { a0: (r() < 0.5 ? -1 : 1) * (0.9 + r() * 0.5), f1: 0.05 + r() * 0.05, f2: 0.02 + r() * 0.03, p1: r() * TAU, p2: r() * TAU },
    chains,
    hairPhase: Float32Array.from({ length: sp.fringe }, () => r() * TAU),
    hairLen: Float32Array.from({ length: sp.fringe }, () => 0.7 + r() * 0.6),
    pal: palette(sp.tint, sp.gon, alpha, depth), box: null,
    reach: s * (0.9 + Math.max(sp.tent.len, sp.arms.len) + 0.35),
  };
  newCycle(j, null);
  const g = shape(j);
  for (const ch of j.chains) {
    const [rx, ry] = rootOf(j, g, ch);
    for (let i = 0; i < ch.n; i++) { ch.x[i] = ch.px[i] = rx + (r() - 0.5) * 4; ch.y[i] = ch.py[i] = ry + i * ch.seg; }
  }
  for (let k = 0; k < 90; k++) stepChains(j); // hang the ropes before the first frame
  return j;
}

/* ---------------- bell shape ---------------- */
interface Shape { aL: number; aR: number; mL: number; mR: number; H: number; bow: number; cy: number; wf: number }

function shape(j: Jelly): Shape {
  const { s, c, asym, sp } = j;
  const cc = clamp(c, -0.1, 1), a = s / 2, wf = 1 - 0.22 * cc, hf = 1 + 0.12 * cc, lean = asym * cc;
  const aL = a * wf * (1 - 0.07 * lean), aR = a * wf * (1 + 0.07 * lean);
  const mL = -s * 0.075 * cc * (1 + 0.5 * lean), mR = -s * 0.075 * cc * (1 - 0.5 * lean);
  const bow = s * 0.085 * (1 - 0.55 * cc);
  return { aL, aR, mL, mR, H: sp.aspect * s * hf, bow, cy: (mL + mR) / 2 + 2 * bow, wf };
}

/** Point on the lower margin, τ∈[0,1] left→right, bell-local. */
function edge(g: Shape, tau: number): [number, number] {
  const q = 1 - tau;
  return [q * q * -g.aL + tau * tau * g.aR, q * q * g.mL + 2 * tau * q * g.cy + tau * tau * g.mR];
}

function toWorld(j: Jelly, lx: number, ly: number): [number, number] {
  const c = Math.cos(j.th), s = Math.sin(j.th);
  return [j.x + lx * c - ly * s, j.y + lx * s + ly * c];
}

function rootOf(j: Jelly, g: Shape, ch: Chain): [number, number] {
  if (ch.kind === 'tent') { const [lx, ly] = edge(g, (ch.u + 1) / 2); return toWorld(j, lx, ly); }
  return toWorld(j, ch.u * g.aL * 0.3, -g.H * 0.1 + g.bow * 0.3); // oral arms hang from the manubrium
}

/* ---------------- stroke cycle ---------------- */
function newCycle(j: Jelly, env: Env | null) {
  const sp = j.sp;
  j.tt = 0;
  j.tcur = sp.tc * (0.9 + Math.random() * 0.2);
  const long = env !== null && Math.random() < 0.14; // now and then it just drifts for a while
  j.len = j.tcur + sp.tr * (0.92 + Math.random() * 0.16) + rand(sp.pause[0], sp.pause[1]) + (long ? rand(1.2, 2.4) : 0);
  j.gain = env ? rand(0.62, 1.15) : 1;
  if (env) {
    const err = wrapPi(heading(j, env) - j.th);
    // A bell-up animal can only push along its axis. If where it wants to go is behind the bell,
    // it barely pushes: it sinks and turns first, then swims.
    j.gain *= err > 1.9 || err < -1.9 ? 0.15 : 0.65 + 0.35 * Math.max(0, Math.cos(err));
    j.asym = clamp(err + (Math.random() - 0.5) * 0.4, -1, 1);
    j.om += j.asym * 1.25; // margin asymmetry spins the body while its centre keeps going
  } else j.asym = 0;
}

type Pos = { x: number; y: number; clock: number; mood: Mood; rise: number };
function heading(j: Pos | Jelly, env: Env): number {
  const rise = 'sp' in j ? j.sp.rise : j.rise;
  const m = j.mood, t = j.clock;
  const a = m.a0 + 0.95 * Math.sin(t * m.f1 + m.p1) + 0.55 * Math.sin(t * m.f2 + m.p2);
  // a preferred depth band rather than a constant upward push: rise when low, ease off when high
  const ac = clamp(a, -1.35, 1.35); // a bell-up animal cruises sideways-and-up; going down is the sink/turn below
  let vx = Math.sin(ac), vy = -Math.cos(ac) * 0.45 - rise * 1.8 * clamp((j.y - env.vh * 0.55) / (env.vh * 0.3), -1, 1);
  const { vw, vh } = env, wall = vw * 0.2;
  if (j.x < wall) vx += 1.7 * (1 - j.x / wall) ** 1.4;
  if (j.x > vw - wall) vx -= 1.7 * (1 - (vw - j.x) / wall) ** 1.4;
  if (j.y < vh * 0.16) vy += 1.8 * (1 - j.y / (vh * 0.16)); // tires near the surface
  if (j.y > vh * 0.88) vy -= 1.4 * ((j.y - vh * 0.88) / (vh * 0.12));
  for (const o of env.avoid) {
    const dx = j.x - o.x, dy = j.y - o.y, d = Math.hypot(dx, dy), reach = o.r + 150;
    if (d < reach) { const w = (1 - d / reach) * 2.4; vx += (dx / (d || 1)) * w; vy += (dy / (d || 1)) * w; }
  }
  const pd = Math.hypot(j.x - env.ptr.x, j.y - env.ptr.y);
  if (pd < 240) { const w = (1 - pd / 240) * 1.2; vx += ((j.x - env.ptr.x) / (pd || 1)) * w; vy += ((j.y - env.ptr.y) / (pd || 1)) * w; }
  return Math.atan2(vx, -vy);
}

/** fast squeeze, slower elastic release, a hint of over-expansion in the pause */
function contraction(j: Jelly): number {
  const { tt, tcur } = j, relax = j.sp.tr;
  if (tt < tcur) return 1 - (1 - tt / tcur) ** 2.4;
  const y = (tt - tcur) / relax;
  if (y < 1) return (1 - y) ** 1.8;
  return -0.035 * Math.sin(Math.PI * Math.min(1, (tt - tcur - relax) / Math.max(0.2, j.len - tcur - relax)));
}

function thrustShape(j: Jelly): number {
  const { tt, tcur } = j, y = (tt - tcur) / j.sp.tr;
  if (tt < tcur) return Math.sin(Math.PI * (tt / tcur) ** 0.7) ** 1.3;
  if (y < 0.55) return 0.34 * Math.sin((Math.PI * y) / 0.55) ** 2; // passive energy recapture
  return 0;
}

/* ---------------- physics ---------------- */
export function stepJelly(j: Jelly, dt: number, env: Env) {
  j.acc += dt;
  let guard = 0;
  while (j.acc >= STEP && guard++ < 4) {
    j.acc -= STEP;
    stepBody(j, env);
    stepChains(j);
  }
}

function stepBody(j: Jelly, env: Env) {
  const dt = STEP;
  j.clock += dt; j.tt += dt; j.cooldown -= dt;
  if (j.tt >= j.len) newCycle(j, env);
  j.c = contraction(j);
  const T = thrustShape(j) * j.sp.thrust * j.s * j.gain * 1.25;
  const kd = j.sp.mu * (1 + 0.8 * (1 - clamp(j.c, 0, 1))); // widest bell = most drag
  let ax = Math.sin(j.th) * T - kd * j.vx;
  let ay = -Math.cos(j.th) * T - kd * j.vy + GRAVITY;
  for (const o of env.avoid) {
    const dx = j.x - o.x, dy = j.y - o.y, d = Math.hypot(dx, dy), reach = o.r + 60;
    if (d < reach) { const f = (1 - d / reach) * 90; ax += (dx / (d || 1)) * f; ay += (dy / (d || 1)) * f; }
  }
  const pd = Math.hypot(j.x - env.ptr.x, j.y - env.ptr.y);
  if (pd < 150) {
    const f = (1 - pd / 150) * 60;
    ax += ((j.x - env.ptr.x) / (pd || 1)) * f; ay += ((j.y - env.ptr.y) / (pd || 1)) * f;
    // a fast pointer close by startles it: one early stroke, away from it
    if (pd < 120 && Math.hypot(env.ptr.vx, env.ptr.vy) > 350 && j.cooldown <= 0 && j.tt > j.tcur + j.sp.tr * 0.9) {
      j.cooldown = 2.2; newCycle(j, env); j.gain = 1.2;
    }
  }
  j.vx += ax * dt; j.vy += ay * dt;
  j.x += j.vx * dt; j.y += j.vy * dt;
  j.om += (-1.6 * j.om - 0.35 * Math.sin(j.th)) * dt; // light angular drag + a faint preference for bell-up: a lean is held across strokes
  j.th = clamp(j.th + j.om * dt, -1.75, 1.75);
}

function stepChains(j: Jelly) {
  const g = shape(j), t = j.clock;
  for (const ch of j.chains) {
    const [rx, ry] = rootOf(j, g, ch);
    const { n, x, y, px, py } = ch;
    x[0] = px[0] = rx; y[0] = py[0] = ry;
    const damp = Math.exp(-ch.damp * STEP);
    for (let i = 1; i < n; i++) {
      const f = i / (n - 1);
      const vx = (x[i]! - px[i]!) * damp, vy = (y[i]! - py[i]!) * damp;
      px[i] = x[i]!; py[i] = y[i]!;
      const sw = Math.sin(t * ch.sway + ch.phase + i * 0.62) * ch.swayAmp * f;
      x[i] = x[i]! + vx + sw * STEP * STEP;
      y[i] = y[i]! + vy + GRAVITY * STEP * STEP * (ch.kind === 'arm' ? 0.5 : 1);
    }
    for (let i = 1; i < n; i++) {
      let dx = x[i]! - x[i - 1]!, dy = y[i]! - y[i - 1]!;
      if (i >= 2 && ch.stiff > 0) { // continuity of direction: arcs, not kinks
        const ex = x[i - 1]! - x[i - 2]!, ey = y[i - 1]! - y[i - 2]!, el = Math.hypot(ex, ey) || 1;
        dx += (x[i - 1]! + (ex / el) * ch.seg - x[i]!) * ch.stiff;
        dy += (y[i - 1]! + (ey / el) * ch.seg - y[i]!) * ch.stiff;
      }
      const k = ch.seg / (Math.hypot(dx, dy) || 1);
      x[i] = x[i - 1]! + dx * k; y[i] = y[i - 1]! + dy * k;
    }
  }
}

/* ---------------- drawing ---------------- */
function ropePath(ctx: CanvasRenderingContext2D, x: Float32Array, y: Float32Array, to: number) {
  ctx.moveTo(x[0]!, y[0]!);
  for (let i = 1; i < to; i++) ctx.quadraticCurveTo(x[i]!, y[i]!, (x[i]! + x[i + 1]!) / 2, (y[i]! + y[i + 1]!) / 2);
  ctx.lineTo(x[to]!, y[to]!);
}

function drawChains(ctx: CanvasRenderingContext2D, j: Jelly) {
  const sc = clamp(j.s / 110, 0.55, 1.1), p = j.pal, near = j.depth < 0.6;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const ch of j.chains) { // oral arms: frilled ribbons that taper and ruffle
    if (ch.kind !== 'arm') continue;
    const { n, x, y } = ch, L: number[] = [], R: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = x[b]! - x[a]!, ty = y[b]! - y[a]!; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const w = ch.w * 0.5 * (1 - 0.8 * (i / (n - 1))) * (1 + j.sp.arms.frill * Math.sin(i * 2.3 + j.clock * 1.4 + ch.phase));
      L.push(x[i]! - ty * w, y[i]! + tx * w); R.push(x[i]! + ty * w, y[i]! - tx * w);
    }
    ctx.beginPath(); ctx.moveTo(L[0]!, L[1]!);
    for (let i = 1; i < n; i++) ctx.lineTo(L[i * 2]!, L[i * 2 + 1]!);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i * 2]!, R[i * 2 + 1]!);
    ctx.closePath(); ctx.fillStyle = p.arm; ctx.fill();
    if (near) { ctx.strokeStyle = p.armEdge; ctx.lineWidth = 0.8 * sc; ctx.stroke(); }
  }
  for (const ch of j.chains) { // fine tentacles: two passes fade toward the tip, no joint dots
    if (ch.kind !== 'tent') continue;
    ctx.beginPath(); ropePath(ctx, ch.x, ch.y, ch.n - 1); ctx.strokeStyle = p.tentTip; ctx.lineWidth = 1.1 * ch.w * sc; ctx.stroke();
    ctx.beginPath(); ropePath(ctx, ch.x, ch.y, Math.floor((ch.n - 1) * 0.55)); ctx.strokeStyle = p.tent; ctx.lineWidth = 1.3 * ch.w * sc; ctx.stroke();
  }
}

function bellPath(ctx: CanvasRenderingContext2D, g: Shape, k = 1, hk = 1) {
  const aL = g.aL * k, aR = g.aR * k, H = g.H * hk;
  ctx.moveTo(-aL, g.mL);
  ctx.bezierCurveTo(-aL * 1.04, g.mL - H * 0.62, -aL * 0.58, -H, 0, -H);
  ctx.bezierCurveTo(aR * 0.58, -H, aR * 1.04, g.mR - H * 0.62, aR, g.mR);
}

function drawBell(ctx: CanvasRenderingContext2D, j: Jelly) {
  const g = shape(j), p = j.pal, sc = clamp(j.s / 110, 0.55, 1.1), near = j.depth < 0.6;
  ctx.save();
  ctx.translate(j.x, j.y);
  ctx.rotate(j.th);

  ctx.beginPath(); bellPath(ctx, g); ctx.quadraticCurveTo(0, g.cy, -g.aL, g.mL); ctx.closePath();
  const grad = ctx.createLinearGradient(0, -g.H, 0, g.bow + g.mL);
  grad.addColorStop(0, p.top); grad.addColorStop(0.55, p.mid); grad.addColorStop(1, p.bot);
  ctx.fillStyle = grad; ctx.fill();

  ctx.beginPath(); bellPath(ctx, g, 0.84, 0.74); ctx.quadraticCurveTo(0, g.cy * 0.7, -g.aL * 0.84, g.mL); ctx.closePath();
  ctx.fillStyle = p.inner; ctx.fill(); // subumbrella cavity: thickness

  if (near) {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { // radial canals
      const u = -0.88 + (i * 1.76) / 8, [ex, ey] = edge(g, (u + 1) / 2);
      ctx.moveTo(0, -g.H * 0.3); ctx.quadraticCurveTo(ex * 0.5, -g.H * 0.46 * (1 - Math.abs(u) * 0.6), ex * 0.97, ey);
    }
    ctx.strokeStyle = p.canal; ctx.lineWidth = 0.8 * sc; ctx.stroke();
    if (j.sp.gonads) { // four horseshoe gonads, near pair larger and lower
      ctx.strokeStyle = p.gon; ctx.lineWidth = 2.4 * sc;
      for (const [gx, gy, r] of [[-0.3, -0.34, 0.17], [0.3, -0.34, 0.17], [-0.14, -0.64, 0.12], [0.14, -0.64, 0.12]] as const) {
        ctx.beginPath();
        ctx.ellipse(gx * j.s * g.wf, gy * g.H, r * j.s * g.wf, r * j.s * 0.52, 0, 0.3 * Math.PI, 1.7 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.beginPath(); // specular crescent following the dome
    ctx.moveTo(-g.aL * 0.8, g.mL - g.H * 0.3);
    ctx.quadraticCurveTo(-g.aL * 0.7, -g.H * 0.92, -g.aL * 0.1, -g.H * 0.95);
    ctx.strokeStyle = p.hi; ctx.lineWidth = 2.2 * sc; ctx.stroke();
  }

  ctx.beginPath(); ctx.moveTo(-g.aL, g.mL); ctx.quadraticCurveTo(0, g.cy, g.aR, g.mR);
  ctx.strokeStyle = p.rim; ctx.lineWidth = 1.5 * sc; ctx.stroke();
  ctx.beginPath(); bellPath(ctx, g); ctx.strokeStyle = p.rimSoft; ctx.lineWidth = 1 * sc; ctx.stroke();

  const n = j.hairPhase.length;
  if (n) { // marginal fringe, streaming behind the motion
    const lat = clamp(-(j.vx * Math.cos(j.th) + j.vy * Math.sin(j.th)) * 0.0016, -0.22, 0.22);
    const down = j.s * 0.11 * (1 + 0.5 * clamp(j.c, 0, 1));
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [hx, hy] = edge(g, (i + 0.5) / n), l = down * j.hairLen[i]!;
      const sw = Math.sin(j.clock * 2.1 + j.hairPhase[i]!) * 0.05 * l + lat * l * 2;
      ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + sw * 0.6, hy + l * 0.55, hx + sw, hy + l);
    }
    ctx.strokeStyle = p.hair; ctx.lineWidth = 0.8 * sc; ctx.stroke();
  }
  ctx.restore();
}

/** Wipes only where this animal was and is. Run for every animal BEFORE any is drawn, so overlapping animals never erase each other. */
export function clearJelly(ctx: CanvasRenderingContext2D, j: Jelly) {
  const r = j.reach;
  if (j.box) ctx.clearRect(j.box.x - j.box.r, j.box.y - j.box.r, j.box.r * 2, j.box.r * 2);
  ctx.clearRect(j.x - r, j.y - r, r * 2, r * 2);
  j.box = { x: j.x, y: j.y, r };
}

export function drawJelly(ctx: CanvasRenderingContext2D, j: Jelly) {
  drawChains(ctx, j);
  drawBell(ctx, j);
}

/* ---------------- sprite creatures (supplied GIFs, kept frame-for-frame) ---------------- */
/** A sheet of equally sized frames read left→right, top→bottom, each held for its own duration. */
export interface SpriteSpec {
  src: string;
  cols: number;
  frames: number;
  fw: number;
  fh: number;
  /** per-frame hold, ms (the GIF's own timing) */
  ms: readonly number[];
  /** where the body pivots, as a fraction of the frame height from its top */
  anchor: number;
}

/** The pixel-art jellyfish: 7 frames x 100 ms. */
export const PIXEL: SpriteSpec = { src: '/creatures/pixel-jelly.webp', cols: 7, frames: 7, fw: 204, fh: 222, ms: [100, 100, 100, 100, 100, 100, 100], anchor: 0.45 };
/** The blue/green "jam" jellyfish: 35 frames, 30 ms each (a few held longer). */
export const JAM: SpriteSpec = {
  src: '/creatures/jellyfish-jam.webp', cols: 7, frames: 35, fw: 254, fh: 228,
  ms: [30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 60, 30, 30, 30, 30, 40, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  anchor: 0.4,
};
const loopMs = (sp: SpriteSpec) => sp.ms.reduce((a, b) => a + b, 0);

export interface Pixel {
  spec: SpriteSpec;
  x: number; y: number; vx: number; vy: number; th: number; om: number;
  w: number; alpha: number; clock: number; cyc: number; gain: number; acc: number;
  box: { x: number; y: number; r: number } | null;
  mood: Mood;
}

export function createPixel(spec: SpriteSpec, w: number, alpha: number, x: number, y: number): Pixel {
  return { spec, x, y, vx: 0, vy: 0, th: 0, om: 0, w, alpha, clock: Math.random() * 10, cyc: -1, gain: 1, acc: 0, box: null, mood: { a0: 0.9, f1: 0.07, f2: 0.031, p1: rand(0, TAU), p2: rand(0, TAU) } };
}

export function stepPixel(p: Pixel, dt: number, env: Env) {
  const period = loopMs(p.spec) / 1000; // one beat of the sprite, exactly as the GIF plays
  p.acc += dt;
  let guard = 0;
  while (p.acc >= STEP && guard++ < 4) {
    p.acc -= STEP;
    p.clock += STEP;
    const u = (p.clock % period) / period, cyc = Math.floor(p.clock / period);
    if (cyc !== p.cyc) { // a new beat of the sprite; now and then it skips the push and glides
      p.cyc = cyc;
      p.gain = Math.random() < 0.22 ? 0 : rand(0.6, 1.15);
      if (cyc % 2 === 0) {
        const err = wrapPi(heading({ x: p.x, y: p.y, clock: p.clock, mood: p.mood, rise: 0.3 }, env) - p.th);
        p.om += clamp(err + (Math.random() - 0.5) * 0.4, -1, 1) * 0.7;
        if (Math.abs(err) > 1.9) p.gain = 0; // wants to go behind the bell: glide and turn
      }
    }
    // thrust follows the sprite's own beat: a main push, then a smaller relaxation push
    let T = 0;
    if (u > 0.05 && u < 0.5) T = Math.sin((Math.PI * (u - 0.05)) / 0.45) ** 1.2;
    else if (u > 0.55 && u < 0.85) T = 0.3 * Math.sin((Math.PI * (u - 0.55)) / 0.3) ** 2;
    T *= 125 * p.gain * (p.w / 96);
    const kd = 1.5 * (1 + 0.6 * (u > 0.5 ? 1 - Math.abs(u - 0.75) * 2 : 0));
    let ax = Math.sin(p.th) * T - kd * p.vx, ay = -Math.cos(p.th) * T - kd * p.vy + GRAVITY;
    for (const o of env.avoid) {
      const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), reach = o.r + 60;
      if (d < reach) { const f = (1 - d / reach) * 80; ax += (dx / (d || 1)) * f; ay += (dy / (d || 1)) * f; }
    }
    const pd = Math.hypot(p.x - env.ptr.x, p.y - env.ptr.y);
    if (pd < 140) { const f = (1 - pd / 140) * 50; ax += ((p.x - env.ptr.x) / (pd || 1)) * f; ay += ((p.y - env.ptr.y) / (pd || 1)) * f; }
    p.vx += ax * STEP; p.vy += ay * STEP;
    p.x += p.vx * STEP; p.y += p.vy * STEP;
    p.om += (-1.8 * p.om - 0.4 * Math.sin(p.th)) * STEP;
    p.th = clamp(p.th + p.om * STEP, -1.2, 1.2);
  }
}

const spriteH = (p: Pixel) => (p.w * p.spec.fh) / p.spec.fw;

export function clearPixel(ctx: CanvasRenderingContext2D, p: Pixel) {
  const a = p.spec.anchor, r = Math.hypot(p.w / 2, spriteH(p) * Math.max(a, 1 - a)) + 4;
  if (p.box) ctx.clearRect(p.box.x - p.box.r, p.box.y - p.box.r, p.box.r * 2, p.box.r * 2);
  ctx.clearRect(p.x - r, p.y - r, r * 2, r * 2);
  p.box = { x: p.x, y: p.y, r };
}

export function drawPixel(ctx: CanvasRenderingContext2D, p: Pixel, img: HTMLImageElement | null) {
  if (!img) return;
  const sp = p.spec;
  let t = (p.clock * 1000) % loopMs(sp), frame = 0;
  while (frame < sp.frames - 1 && t >= sp.ms[frame]!) { t -= sp.ms[frame]!; frame++; }
  const dw = p.w, dh = spriteH(p);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.th);
  ctx.globalAlpha = p.alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (frame % sp.cols) * sp.fw, Math.floor(frame / sp.cols) * sp.fh, sp.fw, sp.fh, -dw / 2, -dh * sp.anchor, dw, dh);
  ctx.restore();
}
