import { useEffect, useRef } from 'react';
import { subscribeTicker } from '../../lib/ticker';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;
const tau = PI * 2;
function seed(i: number) {
  const n = sin(i * 473.21) * 9876;
  return n - Math.floor(n);
}
function light(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function stroke(c: Pen, color: string | CanvasGradient, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function dot(c: Pen, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}

// Project a turning, scalloped hemisphere. Front and rear margins have opposite depth.
function bell(c: Pen, t: number, charge: number) {
  const spin = t * 0.18;
  function surface(a: number, u: number) {
    const wave = cos(18 * (a + spin) + u * 0.6),
      radius = 100 * sin(u * 1.62) * (1 + 0.023 * wave * u * u);
    return {
      x: radius * cos(a),
      y: -93 * cos(u * 1.57) + sin(a) * radius * 0.19 + u ** 6 * wave * 3.5,
    };
  }
  c.beginPath();
  c.ellipse(0, 0, 99, 20, 0, 0, tau);
  c.fillStyle = '#661bf975';
  c.fill();
  stroke(c, '#cf9fff', 1);
  light(c, 0, -14, 90, '#c24affce');
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.ellipse(
      34 * cos((i * PI) / 4 + spin),
      -16,
      12,
      21,
      0.6 * cos((i * PI) / 4 + spin),
      0,
      tau,
    );
    c.fillStyle = '#f4a2ff40';
    c.fill();
    stroke(c, '#ffccff88', 1.3);
  }
  const shell = new Path2D();
  for (let i = 0; i <= 100; i++) {
    const p = surface(PI, i / 100);
    shell.lineTo(p.x, p.y);
  }
  for (let i = 1; i <= 180; i++) {
    const p = surface(PI - (i * PI) / 180, 1);
    shell.lineTo(p.x, p.y);
  }
  for (let i = 99; i >= 0; i--) {
    const p = surface(0, i / 100);
    shell.lineTo(p.x, p.y);
  }
  const glass = c.createRadialGradient(0, 5, 0, 0, 5, 101);
  ['#ffacff70', '#b325ff95', '#7023f2bc', '#9559ffde', '#e2dbff'].forEach(
    (s, i) => glass.addColorStop([0, 0.46, 0.79, 0.94, 1][i], s),
  );
  c.fillStyle = glass;
  c.fill(shell);
  c.save();
  c.clip(shell);
  light(c, -32, -69, 51, '#facaff9c');
  light(c, 0, -7, 65, '#ffbaff99');
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144 - spin;
    if (sin(a) < 0) continue;
    c.beginPath();
    for (let k = 0; k <= 32; k++) {
      const p = surface(a + 0.035 * sin(k * 0.19), k / 32);
      c.lineTo(p.x, p.y);
    }
    stroke(
      c,
      i % 8 === 0 ? '#edceff96' : i % 8 === 1 ? '#43059852' : '#f3ceff32',
      i % 8 === 1 ? 3 : 0.55,
    );
  }
  c.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= 1200; i++) {
    const a = seed(i) * tau - spin;
    if (sin(a) < 0) continue;
    const p = surface(a, 1 - seed(i + 1300) ** 3 * 0.96);
    c.fillStyle = i % 5 ? '#bc8cff70' : '#f5eaffdf';
    dot(c, p.x, p.y, 0.18 + seed(i + 2700) ** 5 * 1.24);
  }
  c.restore();
  c.strokeStyle = '#e2d6ff';
  c.lineWidth = 1.25;
  c.shadowColor = '#ad5bff';
  c.shadowBlur = 12;
  c.stroke(shell);
  c.shadowBlur = 0;
  if (charge)
    light(
      c,
      0,
      -22,
      115,
      `#e6cbff${Math.floor(charge * 155)
        .toString(16)
        .padStart(2, '0')}`,
    );
}

// Integrate the tangent along each filament so turns travel down its length without stretching.
function strands(c: Pen, t: number, flow: number, squeeze: number) {
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const arm = i >= 32,
      a = i * 2.4 - t * 0.18,
      phase = i * 1.72;
    let x = cos(a) * (arm ? 28 : 94) * (1 - squeeze * 0.17),
      y = sin(a) * 16 - 6;
    const length = (arm ? 205 : 340) * (0.6 + 0.4 * seed(i + 1));
    const dye = c.createLinearGradient(0, y, 0, y + length);
    dye.addColorStop(0, '#c898ffb0');
    dye.addColorStop(0.55, i % 2 ? '#a155ff95' : '#db78ffc2');
    dye.addColorStop(1, '#997eff00');
    const edge = [];
    c.beginPath();
    for (let k = 0; k <= 100; k++) {
      const u = k / 100,
        angle =
          flow * (1 - Math.exp(-u * 5)) +
          0.32 * sin(7 * u - t * 1.6) +
          0.24 * sin(11 * u - t * 2 + phase) +
          0.13 * cos(a) +
          (arm ? 0.38 * sin(u * 23 + phase - t * 2) : 0);
      x += sin(angle) * length * 0.01;
      y += cos(angle) * length * 0.01;
      const w =
        (1 - u ** 1.5) *
        (arm
          ? 5 + 3 * sin(u * 27 + phase - t) + 1.6 * cos(u * 101 + phase)
          : 0.38 + seed(i + 17) * 0.58);
      c.lineTo(x - w, y);
      edge.push(x + w, y);
    }
    if (arm) {
      c.globalAlpha = 0.48;
      stroke(c, dye, 0.9);
      c.globalAlpha = 0.26;
    }
    for (let j = edge.length - 2; j >= 0; j -= 2)
      c.lineTo(edge[j], edge[j + 1]);
    c.fillStyle = dye;
    c.fill();
    c.globalAlpha = 1;
  }
  c.globalCompositeOperation = 'source-over';
}
function arc(c: Pen, x: number, y: number, tx: number, ty: number, t: number) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = 'round';
  for (let b = 0; b < 3; b++) {
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 1; j <= 24; j++) {
      const u = j / 24,
        noise = Math.floor(t * 21) * 113 + j + b * 47;
      const offset = sin(u * PI) * (b ? 32 : 17);
      c.lineTo(
        x + (tx - x) * u + offset * (seed(noise) - 0.5),
        y + (ty - y) * u + offset * (seed(noise + 25) - 0.5),
      );
    }
    stroke(c, '#7740ff45', b ? 3 : 10);
    stroke(c, '#69bfff80', b ? 1 : 4);
    stroke(c, '#eeffff', b ? 0.55 : 1.65);
  }
  light(c, tx, ty, 42, '#609affad');
  light(c, tx, ty, 12, '#ffffff');
  c.restore();
}

export default function ElectricJelly() {
  const ref = useRef<HTMLCanvasElement>(null),
    reduced = usePrefersReducedMotion();
  useEffect(() => {
    const canvas = ref.current!,
      c = canvas.getContext('2d')!;
    let w = 0,
      h = 0,
      r = 0,
      x = 0,
      y = 0,
      vx = 0,
      vy = 0,
      tilt = 0,
      flow = 0,
      t = 0,
      phase = 0,
      charge = 0,
      burst = 0,
      cooldown = 0;
    let pointer: { x: number; y: number } | null = null;
    function draw(dt: number) {
      t += dt;
      const margin = r * 1.08;
      const targetX = pointer
        ? Math.max(margin, Math.min(w - margin, pointer.x))
        : w * 0.5 + r * 0.32 * sin(t * 0.64);
      const targetY = pointer
        ? Math.max(margin, Math.min(h - margin, pointer.y - r * 0.93))
        : h * 0.33 + r * 0.1 * cos(t * 0.82);
      const dx = targetX - x,
        dy = targetY - y,
        distance = Math.hypot(dx, dy);
      phase = (phase + dt * (0.49 + 0.45 * Math.min(1, distance / r))) % 1;
      const squeeze = sin(Math.min(1, phase / 0.84) ** 0.65 * PI) ** 2;
      // Short jet followed by drag and a longer elastic recovery.
      const force = (pointer ? 16 : 3) * (1 + 1.45 * squeeze),
        drag = Math.exp(-(pointer ? 7 : 3) * dt);
      vx = (vx + dx * force * dt) * drag;
      vy = (vy + (dy * force - r * 2 * squeeze) * dt) * drag;
      x = Math.max(r, Math.min(w - r, x + vx * dt));
      y = Math.max(r, Math.min(h - r, y + vy * dt));
      tilt +=
        (0.6 * Math.tanh(vx / (r * 2)) + 0.1 * sin(t) - tilt) *
        (1 - Math.exp(-5 * dt));
      flow +=
        (-0.9 * Math.tanh(vx / (r * 1.7)) - flow) * (1 - Math.exp(-2.6 * dt));
      const gap = pointer ? Math.hypot(pointer.x - x, pointer.y - y) : Infinity;
      charge +=
        (Math.max(0, Math.min(1, 2.45 - gap / r)) - charge) *
        (1 - Math.exp(-7 * dt));
      cooldown -= dt;
      burst -= dt;
      if (gap < r * 1.76 && cooldown <= 0) {
        burst = 0.38;
        cooldown = 1.44;
        vy -= r * 0.77;
      }
      c.clearRect(0, 0, w, h);
      for (let i = 1; i <= 300; i++) {
        c.fillStyle = i % 4 ? '#b09cff48' : '#ceeaff94';
        dot(
          c,
          seed(i) * w + sin(t * 0.4 + i) * 9,
          h - ((seed(i + 300) * h + t * (4 + (i % 10))) % h),
          0.35 + seed(i + 600) ** 4 * 1.6,
        );
      }
      c.save();
      c.translate(x, y);
      c.scale(r / 100, r / 100);
      c.rotate(tilt);
      light(c, 0, -10, 252, '#7330fa66');
      light(c, 0, 106, 188, '#5f1ac544');
      strands(c, t, flow, squeeze);
      c.save();
      c.scale(1 - 0.17 * squeeze, 1 + 0.11 * squeeze);
      bell(c, t, charge);
      c.restore();
      if (pointer && burst > 0 && gap < r * 2.3) {
        const px = ((pointer.x - x) * 100) / r,
          py = ((pointer.y - y) * 100) / r;
        c.globalAlpha = Math.min(1, burst * 7);
        arc(
          c,
          px > 0 ? -36 : 36,
          7,
          px * cos(tilt) + py * sin(tilt),
          py * cos(tilt) - px * sin(tilt),
          t,
        );
      }
      c.restore();
    }
    function resize() {
      w = innerWidth;
      h = innerHeight;
      const dpr = Math.min(2, devicePixelRatio);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      r = Math.min(w * 0.3, h * 0.176);
      x = w / 2;
      y = h * 0.33;
      vx = vy = 0;
      draw(0);
    }
    function move(e: PointerEvent) {
      if (!reduced) pointer = { x: e.clientX, y: e.clientY };
    }
    function reset() {
      pointer = null;
      burst = 0;
      cooldown = 0;
    }
    resize();
    const stop = reduced
      ? null
      : subscribeTicker((_, dt) => draw(Math.min(dt, 0.05)));
    window.addEventListener('resize', resize);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointerleave', reset);
    window.addEventListener('blur', reset);
    return () => {
      stop?.();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', move);
      canvas.removeEventListener('pointerleave', reset);
      window.removeEventListener('blur', reset);
    };
  }, [reduced]);
  return (
    <canvas
      ref={ref}
      aria-label="Electric purple jellyfish"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        touchAction: 'none',
        background:
          'radial-gradient(ellipse at 46% 0%,#142359, #080c2b 48%,#020315 90%)',
      }}
    />
  );
}
