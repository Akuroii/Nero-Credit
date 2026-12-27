import { SHOAL_TIMING } from './shoalConfig';

/**
 * One school of fish, one canvas, in PAGE space (the canvas covers the
 * whole scene root), so the same fish can spiral in during the intro and
 * then swim down into their permanent band without being destroyed.
 *
 *   vortex -> formed -> (click) swirl -> held -> migrate -> settled
 *
 * Intro phases: vortex, formed, swirl, held. After `migrate` the school
 * lives in the band: `settled` stops the frame loop entirely; the loop
 * only wakes for pointer disturbance, a click, or a layout change.
 * Fish sprites are adapted from the supplied Shoal reference (pre-drawn
 * sardine silhouettes, tail bend baked into FRAMES frames).
 */
export type Phase = 'vortex' | 'formed' | 'swirl' | 'held' | 'migrate' | 'settled';
export interface Rect { x: number; y: number; w: number; h: number }
export interface ShoalOptions {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  words: readonly string[];
  /** Initial value only; change it later with handle.setMobile(). */
  mobile: boolean;
  reduced: boolean;
  /** false = "quick arrival": skip the vortex/intro and pour straight into the band. Default true. */
  intro?: boolean;
  getBandRect: () => Rect | null; // in host (page) coordinates
  onPhase: (phase: Phase, word: number) => void;
}
export interface ShoalHandle {
  skip(): void;
  next(): boolean;
  relayout(): void;
  /** Breakpoint changed: update the flag and relayout in place (phase and fish are kept). */
  setMobile(mobile: boolean): void;
  dispose(): void;
}

interface Fish {
  x: number; y: number; vx: number; vy: number; heading: number; phase: number;
  size: number; col: number; shade: number; tx: number; ty: number;
  orbit: number; rad: number; r0: number; scare: number; alive: boolean; exit: boolean;
}

const FRAMES = 10, TAU = Math.PI * 2;
const COLORS = ['rgba(226,247,255,0.95)', 'rgba(127,226,255,0.92)'];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const FONT = '"Arial Black", "Helvetica Neue", Arial, system-ui, sans-serif';

function drawFish(ctx: CanvasRenderingContext2D, length: number, bend: number) {
  const pts = 16;
  const spine = Array.from({ length: pts + 1 }, (_, i) => {
    const s = i / pts;
    return { x: (0.5 - s) * length, y: bend * length * 0.16 * s ** 2.1, s };
  });
  const half = (s: number) => length * 0.082 * Math.sin(Math.PI * Math.min(1, s * 1.08 + 0.04)) ** 0.75 * (s > 0.82 ? 0.35 : 1);
  ctx.beginPath();
  spine.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y - half(p.s)) : ctx.moveTo(p.x, p.y - half(p.s))));
  const end = spine[pts]!, prev = spine[pts - 2]!;
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x), fork = length * 0.12;
  ctx.lineTo(end.x + Math.cos(ang - 0.65) * fork, end.y + Math.sin(ang - 0.65) * fork);
  ctx.lineTo(end.x + Math.cos(ang) * fork * 0.35, end.y + Math.sin(ang) * fork * 0.35);
  ctx.lineTo(end.x + Math.cos(ang + 0.65) * fork, end.y + Math.sin(ang + 0.65) * fork);
  for (let i = pts; i >= 0; i--) ctx.lineTo(spine[i]!.x, spine[i]!.y + half(spine[i]!.s));
  ctx.closePath(); ctx.fill();
  const f = spine[Math.round(pts * 0.42)]!;
  ctx.beginPath();
  ctx.moveTo(f.x + length * 0.05, f.y - half(0.42) * 0.9);
  ctx.lineTo(f.x - length * 0.02, f.y - half(0.42) * 1.9);
  ctx.lineTo(f.x - length * 0.07, f.y - half(0.42) * 0.9);
  ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';
  const e = spine[1]!;
  ctx.beginPath(); ctx.arc(e.x - length * 0.025, e.y - length * 0.012, length * 0.02, 0, TAU); ctx.fill();
  ctx.restore();
}

export function createShoal(o: ShoalOptions): ShoalHandle {
  const { host, canvas, words, reduced } = o;
  let mobile = o.mobile; // read at call time, so a breakpoint change takes effect without a new engine
  const ctx = canvas.getContext('2d')!;
  let W = 0, H = 0, dpr = 1;
  let fish: Fish[] = [];
  let sprites: HTMLCanvasElement[][] = [];
  let spriteLen = 0;
  let phase: Phase = 'vortex';
  let word = 0, tPhase = 0, time = 0;
  let region: Rect = { x: 0, y: 0, w: 1, h: 1 };
  let spacing = 10;
  let hit: (x: number, y: number) => boolean = () => false;
  let C = { x: 0, y: 0 };
  let running = false, raf = 0, last = 0, disposed = false, alarm = 0, inIntro = true;
  const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, speed: 0, t: 0 };

  const setPhase = (p: Phase) => { phase = p; tPhase = 0; o.onPhase(p, word); };
  const lines = (w: string) => (mobile && w.includes(' ') ? w.split(' ') : [w]);

  function measure() {
    hostBox = null;
    const b = host.getBoundingClientRect();
    W = b.width; H = b.height;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    while (W * H * dpr * dpr > 5.5e6 && dpr > 0.6) dpr *= 0.85;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const introRect = (): Rect => ({ x: 0, y: window.scrollY, w: W, h: Math.min(H - window.scrollY, window.innerHeight) });

  function ensureSprites(len: number) {
    len = Math.round(Math.max(mobile ? 10 : 12, Math.min(mobile ? 20 : 26, len)));
    if (len === spriteLen) return;
    spriteLen = len;
    const pad = len * 0.3;
    sprites = COLORS.map((col) => Array.from({ length: FRAMES }, (_, i) => {
      const c = document.createElement('canvas');
      c.width = Math.ceil((len + pad * 2) * dpr); c.height = Math.ceil((len * 0.5 + pad * 2) * dpr);
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, c.width / 2, c.height / 2);
      g.fillStyle = col;
      drawFish(g, len, (i / (FRAMES - 1)) * 2 - 1);
      return c;
    }));
  }

  // Points spread evenly inside the letters of `text` within `r`.
  function targets(r: Rect, text: string, maxCount: number) {
    const mw = Math.max(1, Math.round(r.w / 2)), mh = Math.max(1, Math.round(r.h / 2));
    const c = document.createElement('canvas'); c.width = mw; c.height = mh;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    const ls = lines(text);
    g.font = `900 100px ${FONT}`;
    const widest = Math.max(...ls.map((l) => g.measureText(l).width));
    const size = Math.min((mw * 0.86 * 100) / widest, (mh * 0.7) / (ls.length * 0.95));
    g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    ls.forEach((l, k) => g.fillText(l, mw / 2, mh / 2 + (k - (ls.length - 1) / 2) * size * 0.95));
    const data = g.getImageData(0, 0, mw, mh).data;
    const at = (x: number, y: number) => {
      const xi = Math.round((x - r.x) / 2), yi = Math.round((y - r.y) / 2);
      return xi >= 0 && yi >= 0 && xi < mw && yi < mh && data[(yi * mw + xi) * 4 + 3]! > 130;
    };
    const sample = (sp: number) => {
      const out: { x: number; y: number }[] = [];
      for (let y = r.y + sp / 2; y < r.y + r.h; y += sp * 0.87)
        for (let x = r.x + sp / 2 + ((Math.round(y / sp) % 2) * sp) / 2; x < r.x + r.w; x += sp) {
          const jx = x + (Math.random() - 0.5) * sp * 0.4, jy = y + (Math.random() - 0.5) * sp * 0.4;
          if (at(jx, jy)) out.push({ x: jx, y: jy });
        }
      return out;
    };
    const minSp = mobile ? 5.6 : 6.6;
    let pts = sample(minSp), sp = minSp;
    if (pts.length > maxCount) {
      let lo = minSp, hi = 90;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (sample(mid).length > maxCount) lo = mid; else hi = mid; }
      sp = hi; pts = sample(sp);
    }
    const dil = 7;
    return { pts, sp, hit: (x: number, y: number) => at(x, y) || at(x + dil, y) || at(x - dil, y) || at(x, y + dil) || at(x, y - dil) };
  }

  const key = (x: number, y: number) => x + y * 0.25;
  // Give each live fish a point, left to right so the school pours in rather than crossing itself.
  function assign(pts: { x: number; y: number }[], allowExit: boolean) {
    if (!pts.length) return; // nothing to aim at (degenerate region): keep current targets instead of crashing the page
    const live = fish.filter((f) => f.alive).sort((a, b) => key(a.x, a.y) - key(b.x, b.y));
    pts.sort(() => Math.random() - 0.5);
    let use = pts.slice(0, live.length).sort((a, b) => key(a.x, a.y) - key(b.x, b.y));
    if (use.length < live.length) {
      if (allowExit) {
        // surplus fish leave the frame, down the nearest side
        const extra = live.length - use.length;
        const stride = live.length / extra;
        const leaving = new Set<Fish>();
        for (let i = 0; i < extra; i++) leaving.add(live[Math.min(live.length - 1, Math.floor(i * stride))]!);
        const stay = live.filter((f) => !leaving.has(f));
        leaving.forEach((f) => { f.exit = true; f.tx = f.x < W / 2 ? -80 : W + 80; f.ty = f.y; });
        stay.forEach((f, i) => { f.tx = use[i]!.x; f.ty = use[i]!.y; f.exit = false; });
        return;
      }
      while (use.length < live.length) { const p = use[Math.floor(Math.random() * use.length)]!; use.push({ x: p.x + (Math.random() - 0.5) * spacing, y: p.y + (Math.random() - 0.5) * spacing }); }
      use = use.sort((a, b) => key(a.x, a.y) - key(b.x, b.y));
    }
    live.forEach((f, i) => { f.tx = use[i]!.x; f.ty = use[i]!.y; f.exit = false; });
  }

  function aimAt(r: Rect, w: number, allowExit: boolean) {
    region = r; C = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    const t = targets(r, words[w]!, fish.filter((f) => f.alive).length);
    spacing = t.sp; hit = t.hit; ensureSprites(spacing * 2.05);
    assign(t.pts, allowExit);
  }

  function spawn(count: number) {
    const R = region;
    fish = Array.from({ length: count }, (_, i) => {
      const left = i % 2 === 0, u = Math.random();
      const x = left ? R.x - 30 - u * R.w * 0.55 : R.x + R.w + 30 + u * R.w * 0.55;
      const y = R.y + R.h * 0.5 + (Math.random() - 0.5) * R.h * (0.15 + u * 0.35);
      return {
        x, y, vx: (left ? 1 : -1) * (260 + Math.random() * 140), vy: 0, heading: left ? 0 : Math.PI, phase: Math.random() * TAU,
        size: 0.85 + Math.random() * 0.3, col: Math.random() < 0.35 ? 1 : 0, shade: 0.75 + Math.random() * 0.25, tx: x, ty: y,
        orbit: Math.random() * TAU, rad: 0.35 + Math.random() * 0.65, r0: 0, scare: 0, alive: true, exit: false,
      };
    });
  }

  const flow = (x: number, y: number, t: number) => 0.32 * Math.sin(x * 0.004 + t * 0.35) + 0.22 * Math.sin(y * 0.007 - t * 0.25);
  const ease = (u: number) => u * u * (3 - 2 * u);

  function startSwirl() {
    word = (word + 1) % words.length;
    C = { x: region.x + region.w / 2, y: region.y + region.h / 2 };
    fish.forEach((f) => { if (!f.alive) return; f.orbit = Math.atan2(f.y - C.y, f.x - C.x); f.r0 = Math.hypot(f.x - C.x, f.y - C.y); });
    setPhase('swirl');
  }
  function startMigrate() {
    const band = o.getBandRect();
    if (!band) return;
    inIntro = false;
    aimAt(band, word, true);
    setPhase('migrate');
  }

  function step(dt: number): boolean {
    time += dt; tPhase += dt;
    const T = SHOAL_TIMING;
    if (phase === 'vortex' && tPhase > T.vortexSeconds) { aimAt(introRect(), word, false); setPhase('formed'); }
    else if (phase === 'formed' && tPhase > T.waitForClickSeconds) startMigrate();
    else if (phase === 'swirl' && tPhase > T.swirlSeconds) {
      aimAt(inIntro ? introRect() : region, word, false);
      setPhase(inIntro ? 'held' : 'settled');
    } else if (phase === 'held' && tPhase > T.secondWordHoldSeconds) startMigrate();

    const orbiting = phase === 'vortex' || phase === 'swirl';
    const R0 = Math.min(region.w * 0.4, region.h * 0.36);
    const u = Math.min(1, tPhase / (phase === 'swirl' ? T.swirlSeconds : T.vortexSeconds));
    pt_decay(dt);
    const reach = 48 + Math.min(170, ptr.speed * 0.14);
    let moving = orbiting, calm = 0, live = 0;
    alarm = 0;
    for (const f of fish) {
      if (!f.alive) continue;
      live++;
      let gx: number, gy: number, k: number, c: number;
      if (phase === 'vortex') {
        f.orbit += dt * ((1.5 + 1.9 * u) / Math.sqrt(f.rad));
        const r = R0 * f.rad * (1 - 0.45 * ease(u));
        gx = C.x + Math.cos(f.orbit) * r * 1.3; gy = C.y + Math.sin(f.orbit) * r * 0.82; k = 5; c = 3.4;
      } else if (phase === 'swirl') {
        f.orbit += dt * (4.2 + 2.2 * u);
        const r = f.r0 * (1 - 0.72 * ease(u));
        gx = C.x + Math.cos(f.orbit) * r; gy = C.y + Math.sin(f.orbit) * r; k = 9; c = 4.2;
      } else {
        const hold = phase !== 'migrate';
        gx = f.tx + (hold ? Math.sin(time * 0.8 + f.phase) * spacing * 0.2 : 0);
        gy = f.ty + (hold ? Math.cos(time * 0.65 + f.phase * 1.3) * spacing * 0.16 : 0);
        k = phase === 'migrate' ? 6 : tPhase < 2.2 ? 7 : 10; c = phase === 'migrate' ? 4.2 : 5.2;
      }
      let ax = 0, ay = 0;
      if (!orbiting && !reduced) {
        const dx = f.x - ptr.x, dy = f.y - ptr.y, d = Math.hypot(dx, dy);
        if (d < reach) {
          const p = (1 - d / reach) ** 1.5, nx = dx / (d || 1), ny = dy / (d || 1);
          const side = Math.sign(nx * ptr.vy - ny * ptr.vx) || 1;
          ax += (nx - ny * side * 0.7) * p * 5200; ay += (ny + nx * side * 0.7) * p * 5200;
          f.scare = Math.max(f.scare, p);
        }
      }
      f.scare *= Math.exp(-dt * 1.4);
      if (f.scare > alarm) alarm = f.scare;
      const holdK = 1 - Math.min(0.85, f.scare);
      ax += (gx - f.x) * k * k * 0.25 * holdK - f.vx * c; ay += (gy - f.y) * k * k * 0.25 * holdK - f.vy * c;
      f.vx += ax * dt; f.vy += ay * dt;
      const sp = Math.hypot(f.vx, f.vy), max = (orbiting ? 640 : 520) + f.scare * 500;
      if (sp > max) { f.vx *= max / sp; f.vy *= max / sp; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.exit && (f.x < -40 || f.x > W + 40)) f.alive = false;
      const want = sp > 45 ? Math.atan2(f.vy, f.vx) : flow(f.x, f.y, time);
      f.heading += wrap(want - f.heading) * (1 - Math.exp(-dt * (sp > 45 ? 9 : 2.5)));
      f.phase += dt * (5 + Math.min(18, sp * 0.045));
      if (!orbiting) {
        const settledFish = Math.hypot(f.tx - f.x, f.ty - f.y) < spacing * 0.9 && sp < 22;
        if (settledFish) calm++;
      }
    }
    if (phase === 'migrate') {
      const stillExiting = fish.some((f) => f.alive && f.exit);
      if (!stillExiting && calm > live * 0.96) setPhase('settled');
      moving = true;
    } else if (!orbiting) {
      moving = alarm > 0.02 || calm < live * 0.97 || phase === 'formed' || phase === 'held' || phase === 'swirl';
      if (phase === 'settled' && alarm < 0.02 && calm >= live * 0.97) moving = false;
    }
    return moving;
  }
  function pt_decay(dt: number) { ptr.speed *= Math.exp(-dt * 4); }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sw = sprites[0]?.[0]?.width ?? 0, sh = sprites[0]?.[0]?.height ?? 0;
    for (const f of fish) {
      if (!f.alive) continue;
      const speed = Math.hypot(f.vx, f.vy), amp = 0.35 + Math.min(0.65, speed / 500);
      const img = sprites[f.col]![Math.round(((Math.sin(f.phase) * amp + 1) / 2) * (FRAMES - 1))];
      if (!img) continue;
      const cs = Math.cos(f.heading) * f.size, sn = Math.sin(f.heading) * f.size;
      ctx.setTransform(cs, sn, -sn, cs, f.x * dpr, f.y * dpr);
      ctx.globalAlpha = f.shade;
      ctx.drawImage(img, -sw / 2, -sh / 2);
    }
    ctx.globalAlpha = 1;
  }

  function frame(now: number) {
    raf = 0;
    if (disposed) return;
    let total = (now - last) / 1000;
    if (!(total > 0)) total = 0.016;
    total = Math.min(0.12, total); last = now;
    const n = Math.max(2, Math.ceil(total / 0.016));
    let moving = false;
    for (let i = 0; i < n; i++) moving = step(total / n) || moving;
    draw();
    if (!moving || document.hidden) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (disposed || running || reduced) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }

  // ---- reduced motion: no frames at all; text is formed instantly in the band
  function placeStatic() {
    const band = o.getBandRect();
    if (!band) return;
    aimAt(band, word, true);
    fish.forEach((f) => { if (!f.alive) return; f.x = f.tx; f.y = f.ty; f.vx = f.vy = 0; f.heading = 0; });
    fish = fish.filter((f) => !f.exit); draw();
  }

  // ---- input
  // the host's position only changes on scroll or resize, so don't re-read it on every pointer move
  let hostBox: DOMRect | null = null;
  const forgetBox = () => { hostBox = null; };
  const pageXY = (e: { clientX: number; clientY: number }) => { const b = (hostBox ??= host.getBoundingClientRect()); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const interactive = (t: EventTarget | null) => t instanceof Element && !!t.closest('a,button,[role=button],input,label,select,textarea');
  const canClick = () => phase === 'formed' || phase === 'held' || phase === 'settled';
  const onMove = (e: PointerEvent) => {
    const { x, y } = pageXY(e);
    const now = performance.now(), dt = Math.max(1, now - ptr.t) / 1000;
    if (ptr.x > -1e3 && e.pointerType !== 'touch') { ptr.vx = (x - ptr.x) / dt; ptr.vy = (y - ptr.y) / dt; ptr.speed = Math.max(ptr.speed, Math.hypot(ptr.vx, ptr.vy)); }
    ptr.x = x; ptr.y = y; ptr.t = now;
    const over = canClick() && hit(x, y) && !interactive(e.target);
    document.documentElement.style.cursor = over ? 'pointer' : '';
    if (e.pointerType !== 'touch' && !reduced && (phase === 'settled' || canClick())) {
      const m = 170;
      if (x > region.x - m && x < region.x + region.w + m && y > region.y - m && y < region.y + region.h + m) wake();
    }
  };
  const onClick = (e: MouseEvent) => {
    if (!canClick()) return;
    const { x, y } = pageXY(e);
    if (hit(x, y) && !interactive(e.target)) trigger();
  };
  function trigger(): boolean {
    if (!canClick()) return false;
    if (reduced) { word = (word + 1) % words.length; aimAt(region, word, false); fish.forEach((f) => { if (f.alive) { f.x = f.tx; f.y = f.ty; } }); draw(); o.onPhase(phase, word); return true; }
    startSwirl(); wake(); return true;
  }
  const onVis = () => { if (!document.hidden) wake(); };
  window.addEventListener('scroll', forgetBox, { passive: true, capture: true });
  window.addEventListener('resize', forgetBox);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', onVis);

  let ro: ResizeObserver | null = null, timer = 0;
  function relayout() {
    measure(); ensureSpritesDirty();
    if (reduced) { placeStatic(); return; }
    // Intro phases that orbit the intro region keep doing so; everything else re-aims at its own target.
    if (phase === 'vortex' || (phase === 'swirl' && inIntro)) {
      region = introRect(); C = { x: region.x + region.w / 2, y: region.y + region.h / 2 };
    } else if (phase === 'formed' || phase === 'held') {
      aimAt(introRect(), word, false);
    } else {
      const band = o.getBandRect();
      if (band) aimAt(band, word, false);
    }
    wake();
  }
  function ensureSpritesDirty() { spriteLen = 0; if (fish.length) ensureSprites(spacing * 2.05); }

  // ---- boot (after fonts, so the mask uses the real heavy face)
  const boot = () => {
    if (disposed) return;
    measure();
    const count = Math.round(Math.min(mobile ? 900 : 1700, Math.max(500, (W * Math.min(H, 1000)) / 1000 * (mobile ? 1.5 : 1.15))));
    const band = o.getBandRect();
    const quick = o.intro === false && !reduced && !!band;
    region = quick ? band! : introRect(); C = { x: region.x + region.w / 2, y: region.y + region.h / 2 };
    spawn(count);
    if (reduced) { placeStatic(); setPhase('settled'); inIntro = false; return; }
    ensureSprites(14);
    if (quick) { // returning visitor: the school swims in from the sides straight into the band
      inIntro = false;
      aimAt(band!, word, true);
      setPhase('migrate');
      wake();
      return;
    }
    setPhase('vortex');
    wake();
  };
  void (document.fonts?.load?.('900 40px "Arial Black"') ?? Promise.resolve()).catch(() => undefined).then(boot);
  ro = new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(() => { if (fish.length) relayout(); }, 200); });
  ro.observe(host);

  return {
    skip() { if (phase === 'vortex' || phase === 'formed' || phase === 'swirl' || phase === 'held') { if (reduced) return; startMigrate(); wake(); } },
    next: trigger,
    relayout,
    setMobile(m: boolean) { if (m === mobile) return; mobile = m; if (fish.length) relayout(); },
    dispose() {
      disposed = true; running = false; cancelAnimationFrame(raf); clearTimeout(timer); ro?.disconnect();
      window.removeEventListener('pointermove', onMove); window.removeEventListener('scroll', forgetBox, { capture: true }); window.removeEventListener('resize', forgetBox); document.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVis); document.documentElement.style.cursor = '';
    },
  };
}
