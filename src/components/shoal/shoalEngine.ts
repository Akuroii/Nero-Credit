/**
 * Shoal: a school of small fish that swims in and forms readable text.
 * Own compact implementation (the reference component paints an opaque
 * paper background and is built for a full-page headline). Two modes:
 *  - intro: gather -> hold -> disperse off-screen, then onDone().
 *  - persistent: gather once, then hold. The loop only runs while the
 *    shoal is moving (gathering, or disturbed by the pointer). Once all
 *    fish are settled the loop stops and the final frame stays painted,
 *    so a settled shoal costs nothing.
 * Text is never only in the canvas: callers keep real HTML text.
 */
export type ShoalMode = 'intro' | 'persistent';

export interface ShoalOptions {
  canvas: HTMLCanvasElement;
  lines: string[];
  count: number;
  mode: ShoalMode;
  reduced: boolean;
  onPhase?: (phase: 'hold' | 'disperse') => void;
  onDone?: () => void;
}
export interface ShoalHandle { skip(): void; dispose(): void }

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function createShoal(o: ShoalOptions): ShoalHandle {
  const { canvas, mode, reduced } = o;
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let disposed = false, raf = 0, running = false, phase: 'gather' | 'hold' | 'disperse' = 'gather';
  let t = 0, last = 0, holdSince = -1, started = false;
  let px = -1e4, py = -1e4;
  const scale = Math.max(0.55, Math.min(1.2, W / 1000));
  const FLEE_R = 90 * scale;

  // ---- targets from rendered text mask
  let n = 0;
  let X: Float32Array, Y: Float32Array, VX: Float32Array, VY: Float32Array, TX: Float32Array, TY: Float32Array;
  let HD: Float32Array, PH: Float32Array, B: Uint8Array, EX: Float32Array, EY: Float32Array;

  function buildTargets(): { x: number; y: number }[] {
    const m = document.createElement('canvas'); m.width = W; m.height = H;
    const c = m.getContext('2d')!;
    // A heavy plain sans reads better in dots than the decorative
    // Dynamo Shadow (its inner shadow shapes blur the letter forms).
    const fam = '"Arial Black", "Helvetica Neue", Arial, system-ui, sans-serif';
    let fs = Math.min(H / (o.lines.length * 1.25), W * 0.34);
    c.font = `900 ${fs}px ${fam}`;
    const widest = () => Math.max(...o.lines.map((l) => c.measureText(l).width));
    while (widest() > W * 0.88 && fs > 12) { fs *= 0.95; c.font = `900 ${fs}px ${fam}`; }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    o.lines.forEach((l, i) => c.fillText(l, W / 2, H / 2 + (i - (o.lines.length - 1) / 2) * fs * 1.12));
    const data = c.getImageData(0, 0, W, H).data;
    let area = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 128) area++;
    let step = Math.max(3, Math.sqrt(area / o.count));
    let pts: { x: number; y: number }[] = [];
    for (let it = 0; it < 6; it++) {
      pts = [];
      for (let y = step / 2; y < H; y += step)
        for (let x = step / 2; x < W; x += step)
          if (data[(Math.floor(y) * W + Math.floor(x)) * 4 + 3]! > 128) pts.push({ x: x + rand(-0.8, 0.8), y: y + rand(-0.8, 0.8) });
      if (Math.abs(pts.length - o.count) / o.count < 0.08) break;
      step *= Math.sqrt(pts.length / o.count);
    }
    for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j]!, pts[i]!]; }
    return pts;
  }

  function init(pts: { x: number; y: number }[]) {
    n = pts.length;
    X = new Float32Array(n); Y = new Float32Array(n); VX = new Float32Array(n); VY = new Float32Array(n);
    TX = new Float32Array(n); TY = new Float32Array(n); HD = new Float32Array(n); PH = new Float32Array(n);
    B = new Uint8Array(n); EX = new Float32Array(n); EY = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      TX[i] = pts[i]!.x; TY[i] = pts[i]!.y; PH[i] = rand(0, 6.28); B[i] = Math.random() < 0.35 ? 1 : 0;
      if (reduced) { X[i] = TX[i]!; Y[i] = TY[i]!; HD[i] = 0; continue; }
      // enter from outside the frame, from a random side
      const side = (Math.random() * 4) | 0, m = 30;
      if (side === 0) { X[i] = -m; Y[i] = rand(0, H); } else if (side === 1) { X[i] = W + m; Y[i] = rand(0, H); }
      else if (side === 2) { X[i] = rand(0, W); Y[i] = -m; } else { X[i] = rand(0, W); Y[i] = H + m; }
      HD[i] = Math.atan2(TY[i]! - Y[i]!, TX[i]! - X[i]!);
      const sp = rand(60, 160) * scale; VX[i] = Math.cos(HD[i]!) * sp; VY[i] = Math.sin(HD[i]!) * sp;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const L = 5.4 * scale, w = 2 * scale;
    for (let bucket = 0; bucket < 2; bucket++) {
      ctx.fillStyle = bucket ? 'rgba(127,226,255,0.9)' : 'rgba(226,247,255,0.92)';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (B[i] !== bucket) continue;
        const sp = Math.hypot(VX[i]!, VY[i]!);
        const a = HD[i]!, c = Math.cos(a), s = Math.sin(a);
        const x = X[i]!, y = Y[i]!;
        const wig = Math.sin(t * 13 + PH[i]!) * 0.55 * Math.min(1, sp / 120);
        const tx = x - Math.cos(a + wig) * L * 1.05, ty = y - Math.sin(a + wig) * L * 1.05;
        ctx.moveTo(x + c * L * 0.7, y + s * L * 0.7);
        ctx.lineTo(x - c * L * 0.1 + s * w, y - s * L * 0.1 - c * w);
        ctx.lineTo(tx, ty);
        ctx.lineTo(x - c * L * 0.1 - s * w, y - s * L * 0.1 + c * w);
        ctx.closePath();
      }
      ctx.fill();
    }
  }

  function step(dt: number): boolean {
    t += dt;
    let moving = false, arrived = 0; 
    for (let i = 0; i < n; i++) {
      let dvx: number, dvy: number;
      if (phase === 'disperse') {
        dvx = EX[i]!; dvy = EY[i]!;
        if (X[i]! > -40 && X[i]! < W + 40 && Y[i]! > -40 && Y[i]! < H + 40) moving = true;
      } else {
        const tx = TX[i]! + (phase === 'hold' ? Math.sin(t * 1.3 + PH[i]!) * 0.9 : 0);
        const ty = TY[i]! + (phase === 'hold' ? Math.cos(t * 1.1 + PH[i]!) * 0.7 : 0);
        const dx = tx - X[i]!, dy = ty - Y[i]!, d = Math.hypot(dx, dy) || 1;
        const maxS = 420 * scale, sp = Math.min(maxS, d * 4.6);
        const curl = Math.min(d, 220) / 220 * 70 * scale * Math.sin(t * 2 + PH[i]!);
        dvx = (dx / d) * sp + (-dy / d) * curl; dvy = (dy / d) * sp + (dx / d) * curl;
        if (mode === 'persistent' && phase === 'hold') {
          const fx = X[i]! - px, fy = Y[i]! - py, fd = Math.hypot(fx, fy);
          if (fd < FLEE_R) { moving = true; const k = (1 - fd / FLEE_R) * 520 * scale; dvx += (fx / (fd || 1)) * k; dvy += (fy / (fd || 1)) * k; }
        }
        if (d < 1.6 && Math.hypot(VX[i]!, VY[i]!) < 6) arrived++; else moving = true;
      }
      const k = Math.min(1, dt * (phase === 'disperse' ? 2.6 : 6));
      VX[i]! += (dvx - VX[i]!) * k; VY[i]! += (dvy - VY[i]!) * k;
      X[i]! += VX[i]! * dt; Y[i]! += VY[i]! * dt;
      const spd = Math.hypot(VX[i]!, VY[i]!);
      const target = spd > 26 ? Math.atan2(VY[i]!, VX[i]!) : 0;
      let da = target - HD[i]!; da = Math.atan2(Math.sin(da), Math.cos(da));
      HD[i]! += da * Math.min(1, dt * 9);
    }
    if (phase === 'gather' && arrived > n * 0.93) { phase = 'hold'; holdSince = t; o.onPhase?.('hold'); }
    return moving;
  }

  let fast = 1, finished = false;
  function finish() {
    if (finished) return; finished = true; running = false;
    if (raf) cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, W, H); o.onDone?.();
  }
  function beginDisperse(speedUp = 1) {
    fast = speedUp;
    if (phase === 'disperse') return;
    phase = 'disperse'; o.onPhase?.('disperse');
    for (let i = 0; i < n; i++) {
      const dir = X[i]! < W / 2 ? -1 : 1, a = rand(-0.5, 0.35);
      const sp = rand(260, 460) * scale * fast;
      EX[i] = Math.cos(a) * dir * sp; EY[i] = Math.sin(a) * sp - 40 * scale;
    }
    wake();
  }

  function frame(now: number) {
    raf = 0;
    if (disposed) return;
    // Real-time simulation even on slow frames: split big dt into small steps.
    // rAF timestamps can precede the performance.now() taken in wake(), so guard dt <= 0.
    let total = (now - last) / 1000;
    if (!(total > 0)) total = 0.016;
    total = Math.min(0.25, total); last = now;
    const sub = Math.ceil(total / 0.04);
    let moving = false;
    for (let i = 0; i < sub; i++) moving = step(total / sub) || moving;
    draw();
    if (mode === 'intro' && phase === 'hold' && t - holdSince > 1.9) beginDisperse();
    if (mode === 'intro' && phase === 'disperse' && !moving) { finish(); return; }
    if (finished) return;
    // persistent + settled: stop the loop and leave the final frame painted
    if (mode === 'persistent' && phase === 'hold' && !moving) { running = false; return; }
    if (document.hidden) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (disposed || running || !started) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }

  // ---- pointer disturbance (persistent only)
  const onMove = (e: PointerEvent) => {
    if (mode !== 'persistent' || phase !== 'hold' || e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
    if (px > -FLEE_R && px < W + FLEE_R && py > -FLEE_R && py < H + FLEE_R) wake(); else { px = -1e4; py = -1e4; }
  };
  const onVis = () => { if (!document.hidden) wake(); };
  if (mode === 'persistent' && !reduced) window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', onVis);

  const fontReady = (document.fonts?.load?.('900 40px "Arial Black"') ?? Promise.resolve()).catch(() => undefined);
  void fontReady.then(() => {
    if (disposed) return;
    init(buildTargets());
    started = true;
    if (reduced) {
      phase = 'hold'; draw();
      if (mode === 'intro') finish();
      return;
    }
    wake();
  });

  return {
    skip() {
      if (mode !== 'intro' || !started || finished) return;
      // Fast exit, and a hard stop so Skip always ends within ~1s.
      beginDisperse(2.2);
      for (let i = 0; i < n; i++) { EX[i]! *= 1; }
      window.setTimeout(finish, 950);
    },
    dispose() {
      disposed = true; running = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
