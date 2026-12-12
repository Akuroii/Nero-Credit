import { useEffect, useRef } from 'react';
import { subscribeTicker } from '../../lib/ticker';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * The one jellyfish. Wanders the whole viewport on its own; when the pointer
 * comes inside its sense range it turns, chases and zaps; when the pointer
 * leaves (a little further out than it came in, so it never flickers at the
 * edge) it goes back to wandering. One canvas, shared ticker, no per-frame
 * allocation. Sits behind the characters (it lives in AtmosphericBackground).
 */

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
function surface(a: number, u: number, spin: number, squeeze: number) {
  const wave = cos(18 * (a + spin) + u * 0.6),
    radius =
      (100 - 19 * squeeze * u ** 3) *
      sin(u * 1.62) *
      (1 + 0.023 * wave * u * u);
  return {
    x: radius * cos(a),
    y:
      -(93 + 10 * squeeze) * cos(u * 1.57) +
      sin(a) * radius * 0.19 +
      u ** 6 * wave * 3.5 +
      squeeze * 7 * u ** 4,
  };
}
function bell(c: Pen, t: number, charge: number, squeeze: number) {
  const spin = t * 0.18;
  const project = (a: number, u: number) => surface(a, u, spin, squeeze);
  c.beginPath();
  c.ellipse(0, 7 * squeeze, 99 - 19 * squeeze, 20 - 4 * squeeze, 0, 0, tau);
  c.fillStyle = '#26b6ee75';
  c.fill();
  stroke(c, '#a4e0fa', 1);
  light(c, 0, -14, 90, '#53c1f6ce');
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
    c.fillStyle = '#a7dcfa40';
    c.fill();
    stroke(c, '#cfebfc88', 1.3);
  }
  const shell = new Path2D();
  for (let i = 0; i <= 100; i++) {
    const p = project(PI, i / 100);
    shell.lineTo(p.x, p.y);
  }
  for (let i = 1; i <= 180; i++) {
    const p = project(PI - (i * PI) / 180, 1);
    shell.lineTo(p.x, p.y);
  }
  for (let i = 99; i >= 0; i--) {
    const p = project(0, i / 100);
    shell.lineTo(p.x, p.y);
  }
  c.save();
  c.clip(shell);
  // Stretch the lighting with the dome so the apex never clips to white.
  c.save();
  c.scale(1 - 0.12 * squeeze, 1 + 0.11 * squeeze);
  const glass = c.createRadialGradient(0, 5, 0, 0, 5, 102);
  ['#b0dffb70', '#30b4f495', '#1f98c6cb', '#5ac9f6ee', '#c3edff'].forEach(
    (s, i) => glass.addColorStop([0, 0.46, 0.79, 0.94, 1][i], s),
  );
  c.fillStyle = glass;
  c.fillRect(-125, -110, 250, 150);
  c.restore();
  light(c, -32, -69, 51, '#cdebfc9c');
  light(c, 0, -7, 65, '#9bd4fa88');
  for (let i = 0; i < 96; i++) {
    const a = (i * tau) / 96 - spin;
    if (sin(a) < 0) continue;
    c.beginPath();
    for (let k = 0; k <= 32; k++) {
      const p = project(a + 0.019 * sin(k * 0.19), k / 32);
      c.lineTo(p.x, p.y);
    }
    stroke(
      c,
      i % 8 === 0 ? '#d0eefd96' : i % 8 === 1 ? '#0c6a9152' : '#d0eefd32',
      i % 8 === 1 ? 3 : 0.55,
    );
  }
  c.globalCompositeOperation = 'lighter';
  // Forking canals and beads follow the same surface coordinates as the rim.
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18 - spin;
    if (sin(a) < 0) continue;
    for (const side of [-1, 1]) {
      c.beginPath();
      for (let j = 0; j <= 26; j++) {
        const u = j / 26,
          p = project(
            a + side * 0.158 * u * u + 0.012 * sin(12 * u),
            0.53 + 0.47 * u,
          );
        c.lineTo(p.x, p.y);
      }
      stroke(c, '#86dcf998', 0.65);
    }
  }
  for (let i = 0; i <= 185; i++) {
    const a = (PI * i) / 185,
      p = project(a, 0.974 + 0.009 * sin(108 * (a + spin)));
    c.fillStyle = i % 3 ? '#9bddffbd' : '#ddf2fd';
    dot(c, p.x, p.y, 0.48 + 0.5 * seed(i));
  }
  light(c, -55, -65, 31, '#74caff85');
  light(c, 74, -26, 32, '#5dc2f66a');

  for (let i = 1; i <= 520; i++) {
    const a = seed(i) * tau - spin;
    if (sin(a) < 0) continue;
    const p = project(a, 1 - seed(i + 1300) ** 3 * 0.96);
    c.fillStyle = i % 5 ? '#92dbf970' : '#ebf8fedf';
    dot(c, p.x, p.y, 0.18 + seed(i + 2700) ** 5 * 1.24);
  }
  c.restore();
  c.strokeStyle = '#d8f3fd';
  c.lineWidth = 1.25;
  c.shadowColor = '#63caf7';
  c.shadowBlur = 12;
  c.stroke(shell);
  c.shadowBlur = 0;
  if (charge)
    light(
      c,
      0,
      -22,
      115,
      `#ceeefc${Math.floor(charge * 82)
        .toString(16)
        .padStart(2, '0')}`,
    );
}

// A chain of damped joints carries bell steering down the skirt. Distances are
// fixed; the delayed bend, not the length, changes when the animal reverses.
const joints = 48;
function makeWake() {
  const bends = new Float32Array(joints + 1);
  return (speed: number, dt: number) => {
    const steps = Math.ceil(dt * 120);
    for (let s = 0; s < steps; s++) {
      bends[0] = -1.22 * Math.tanh(speed / 2.75);
      for (let j = 1; j <= joints; j++) {
        const rate = 134 - (65 * j) / joints;
        bends[j] +=
          (bends[j - 1] - bends[j]) * (1 - Math.exp((-rate * dt) / steps));
      }
    }
    return bends;
  };
}

function strands(
  c: Pen,
  t: number,
  bends: Float32Array,
  tilt: number,
  squeeze: number,
  charge: number,
) {
  c.globalCompositeOperation = 'lighter';
  const edge = new Float32Array(2 * (joints + 1));
  for (let i = 0; i < 26; i++) {
    const arm = i >= 20,
      phase = i * 2.4,
      a = phase - t * 0.18;
    const root = surface(a, 1, t * 0.18, squeeze);
    let x = arm ? 30 * cos(a) : root.x * 0.985,
      y = arm ? -12 : root.y - 1;
    const startX = x,
      startY = y;
    const length = (arm ? 225 : 351) * (0.64 + 0.36 * seed(i + 1));
    const depth = 0.73 + 0.27 * sin(a);
    const width = arm ? 8.2 : 0.51 + seed(i + 17) * 0.46;
    const travel = (t * 0.36 + seed(75 + i)) % 1;
    let pulseX = x,
      pulseY = y;
    c.beginPath();
    for (let k = 0; k <= joints; k++) {
      const u = k / joints,
        flex = 1 - Math.exp(-u * 5);
      const steer = bends[Math.round((k * length) / 351)];
      const angle =
        flex * (steer + tilt) +
        0.21 * sin(8 * u - t * 1.85) +
        0.22 * sin(12 * u - t * 1.4 + phase) +
        cos(a) * (0.16 + 0.28 * squeeze * (1 - u)) +
        (arm ? 0.42 * sin(19 * u + phase - t * 2) : 0);
      const nx = cos(angle),
        ny = sin(angle);
      if (k) {
        x += (ny * length) / joints;
        y += (nx * length) / joints;
      }
      const fold = arm
        ? 0.8 +
          0.38 * cos(u * 24 + phase - t * 2) +
          0.24 * sin(u * 116 + phase - t * 3)
        : 1;
      const w = width * fold * (1 - u ** 1.6);
      c.lineTo(x - w * nx, y + w * ny);
      edge[2 * k] = x + w * nx;
      edge[2 * k + 1] = y - w * ny;
      if (k === Math.round(travel * joints)) {
        pulseX = x;
        pulseY = y;
      }
    }
    const dye = c.createLinearGradient(startX, startY, x, y);
    dye.addColorStop(0, '#bfe7fcbb');
    dye.addColorStop(0.4, i % 2 ? '#63cdf7bc' : '#78caf8aa');
    dye.addColorStop(0.82, '#639eff90');
    dye.addColorStop(1, '#76d7f800');
    c.globalAlpha = depth * (arm ? 0.82 : 0.45);
    stroke(c, dye, arm ? 0.94 : 0.35);
    for (let k = joints; k >= 0; k--) c.lineTo(edge[2 * k], edge[2 * k + 1]);
    c.globalAlpha = depth * (arm ? 0.43 : 0.92);
    c.fillStyle = dye;
    c.fill();
    c.globalAlpha = sin(travel * PI) * depth * (0.5 + 0.5 * charge);
    light(c, pulseX, pulseY, 6, '#62d0f7aa');
    c.fillStyle = '#eafaff';
    dot(c, pulseX, pulseY, 0.9 + charge * 0.55);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}
const strikeDuration = 0.42;
function arc(c: Pen, x: number, y: number, tx: number, ty: number, t: number) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = 'round';
  // Displace the bolt normal to its axis, keeping both endpoints fixed.
  const heading = Math.atan2(ty - y, tx - x),
    nx = -sin(heading),
    ny = cos(heading);
  const frame = Math.floor(t * 19) * 113;
  const reach = Math.min(1, Math.hypot(tx - x, ty - y) / 100);
  c.beginPath();
  c.moveTo(x, y);
  for (let j = 1; j <= 28; j++) {
    const u = j / 28;
    const kink =
      (seed(frame + j) - 0.5) * 14 +
      12 * sin(11 * u + frame) +
      6 * sin(23 * u + frame);
    const bend = kink * sin(PI * u) * reach;
    const bx = x + (tx - x) * u + nx * bend,
      by = y + (ty - y) * u + ny * bend;
    c.lineTo(bx, by);
    if (j % 5 === 0) {
      const side = j % 2 ? 1 : -1;
      for (let k = 1; k <= 7; k++) {
        const spread = side * (k * 3 + seed(frame + j + k) * 7) * reach;
        c.lineTo(bx + nx * spread + ny * k * 2, by + ny * spread - nx * k * 2);
      }
      c.moveTo(bx, by);
    }
  }
  stroke(c, '#3bc3f536', 12);
  stroke(c, '#629dff87', 3.6);
  stroke(c, '#e6ffff', 1.1);
  const age = 1 - t / strikeDuration;
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4,
      dist = (18 + seed(i) * 55) * Math.sqrt(age);
    c.beginPath();
    c.moveTo(tx + dist * cos(a), ty + dist * sin(a));
    c.lineTo(tx + dist * 0.83 * cos(a), ty + dist * 0.83 * sin(a));
    stroke(c, '#c6efffbe', 1.4 * (1 - age));
  }
  c.beginPath();
  c.arc(tx, ty, 50 * age, 0, tau);
  stroke(c, '#96deff7c', 1.6 * (1 - age));
  light(c, tx, ty, 42, '#609affad');
  light(c, tx, ty, 12, '#ffffff');
  c.restore();
}

// Chase tuning, in units of the bell radius r (so it scales with the screen).
const senseRange = 3.9; // pointer inside this distance: turn and chase
const senseRelease = 1.3; // ...and it only gives up past range * this
const strikeRange = 1.76; // close enough to zap
const cruise = 4; // wander top speed (it surges with each bell contraction)
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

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
      wake = makeWake(),
      t = 0,
      phase = 0,
      charge = 0,
      burst = 0,
      cooldown = 0,
      goalX = 0,
      goalY = 0,
      hunting = false,
      placed = false;
    let pointer: { x: number; y: number } | null = null;

    // A fresh open-water goal, far enough away to be a real swim, never hugging the edge.
    function newGoal() {
      const m = r * 1.6;
      for (let tries = 0; tries < 8; tries++) {
        goalX = m + Math.random() * Math.max(1, w - 2 * m);
        goalY = m + Math.random() * Math.max(1, h - 2 * m);
        if (Math.hypot(goalX - x, goalY - y) > Math.min(w, h) * 0.35) break;
      }
    }

    function draw(dt: number) {
      t += dt;
      const margin = r * 1.08;
      const gap = pointer ? Math.hypot(pointer.x - x, pointer.y - y) : Infinity;
      hunting = gap < r * senseRange * (hunting ? senseRelease : 1);
      if (!hunting && Math.hypot(goalX - x, goalY - y) < r * 1.4) newGoal();
      const targetX =
        hunting && pointer ? clamp(pointer.x, margin, w - margin) : goalX;
      const targetY =
        hunting && pointer
          ? clamp(pointer.y - r * 0.93, margin, h - margin)
          : goalY;
      const dx = targetX - x,
        dy = targetY - y,
        distance = Math.hypot(dx, dy);
      phase = (phase + dt * (0.46 + 0.5 * Math.min(1, distance / r))) % 1;
      const squeeze = sin(Math.min(1, phase / 0.84) ** 0.65 * PI) ** 2;
      // Short jet along the bell axis, then drag and a longer elastic recovery.
      const force = (hunting ? 16 : 6) * (1 + 1.45 * squeeze),
        drag = Math.exp(-(hunting ? 7 : 3.6) * dt),
        jet = r * 3.8 * squeeze * dt;
      vx = (vx + dx * force * dt + sin(tilt) * jet) * drag;
      vy = (vy + dy * force * dt - cos(tilt) * jet) * drag;
      const cap = r * (hunting ? 9 : cruise * (0.55 + 0.45 * squeeze)),
        speed = Math.hypot(vx, vy);
      if (speed > cap) {
        vx *= cap / speed;
        vy *= cap / speed;
      }
      x = clamp(x + vx * dt, r, w - r);
      y = clamp(y + vy * dt, r, h - r);
      // Lean into the swim; when hunting, also swing the bell toward the pointer.
      const lean =
        0.76 * Math.tanh(vx / (r * 2)) +
        (hunting && pointer ? 0.4 * Math.tanh((pointer.x - x) / r) : 0) +
        0.1 * sin(t);
      tilt += (lean - tilt) * (1 - Math.exp(-5 * dt));
      charge +=
        (Math.max(0, Math.min(1, 2.45 - gap / r)) - charge) *
        (1 - Math.exp(-7 * dt));
      cooldown -= dt;
      burst -= dt;
      if (hunting && gap < r * strikeRange && cooldown <= 0) {
        burst = strikeDuration;
        cooldown = 1.44;
        vy -= r * 1.1;
      }
      c.clearRect(0, 0, w, h);
      c.save();
      c.translate(x, y);
      c.scale(r / 100, r / 100);
      c.rotate(tilt);
      light(c, 0, -10, 252, '#2390bc66');
      light(c, 0, 106, 188, '#2390bc44');
      strands(c, t, wake(vx / r, dt), tilt, squeeze, charge);
      bell(c, t, charge, squeeze);
      if (pointer && burst > 0 && gap < r * 2.3) {
        const px = ((pointer.x - x) * 100) / r,
          py = ((pointer.y - y) * 100) / r;
        c.globalAlpha = Math.min(1, burst * 7);
        arc(
          c,
          -35,
          7,
          px * cos(tilt) + py * sin(tilt),
          py * cos(tilt) - px * sin(tilt),
          burst,
        );
      }
      c.restore();
    }
    function resize() {
      w = innerWidth;
      h = innerHeight;
      const dpr = Math.min(1.5, devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      r = clamp(Math.min(w, h) * 0.1, 44, 84);
      // Keep swimming where it was: phones fire resize whenever the URL bar moves.
      if (!placed) {
        x = w * 0.5;
        y = h * 0.33;
        placed = true;
        newGoal();
      }
      x = clamp(x, r, w - r);
      y = clamp(y, r, h - r);
      goalX = clamp(goalX, r, w - r);
      goalY = clamp(goalY, r, h - r);
      draw(0);
    }
    function move(e: PointerEvent) {
      clearTimeout(release);
      if (reduced) return;
      if (pointer) {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
      } else pointer = { x: e.clientX, y: e.clientY };
      // A finger has no hover: a tap counts for a moment, then the pointer is gone.
      if (e.pointerType === 'touch') release = window.setTimeout(reset, 1300);
    }
    let release = 0;
    function reset() {
      clearTimeout(release);
      pointer = null;
      hunting = false;
      burst = 0;
      cooldown = 0;
    }
    resize();
    const stop = reduced
      ? null
      : subscribeTicker(
          (_, dt) => draw(Math.min(dt, 0.05)),
          innerWidth < 900 ? 30 : 60,
        );
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });
    document.documentElement.addEventListener('mouseleave', reset);
    window.addEventListener('blur', reset);
    return () => {
      stop?.();
      clearTimeout(release);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
      document.documentElement.removeEventListener('mouseleave', reset);
      window.removeEventListener('blur', reset);
    };
  }, [reduced]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    />
  );
}
