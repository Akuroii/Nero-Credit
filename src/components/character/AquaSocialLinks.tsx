import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { SocialLink } from '../../data/characters';
import { BRAND_PATHS, BRAND_TINT } from './BrandIcons';
import { useBubblePopSound } from '../../hooks/useBubblePopSound';
import { useTicker } from '../../lib/ticker';

interface AquaSocialLinksProps {
  id: string;
  socials: SocialLink[];
  /** Orb diameter in px; the orbit and bubble sizes scale with it */
  orbSize: number;
  isMobile: boolean;
  reducedMotion: boolean;
}

/**
 * Aqua's social bubbles: always visible, orbiting her orb on a shallow,
 * tilted ellipse (the Reef Frame idea, adapted so it never crosses her
 * curved name above or role badge below).
 *
 * - Movement is driven by the shared ticker (one rAF for the whole site):
 *   each bubble sits at an ANGLE on a tilted ring, so the projected motion
 *   is slow at the two ends and quick across the middle, exactly like a real
 *   ring seen at an angle. Only `translate`/`scale`/`opacity` are written
 *   (no layout, no style recalc of an offset-path). The far half of the ring
 *   is smaller, dimmer and behind the orb; the near half is in front.
 * - Hover/focus doesn't stop the ring dead: it eases to a halt in ~250 ms
 *   (and eases back up when you leave), so a bubble is easy to hit and the
 *   motion never lurches.
 * - Each bubble is a real <a>. A click pops THAT bubble only
 *   (idle -> pop -> hidden -> regrow -> idle) and plays the pop sound,
 *   while the browser navigates normally — nothing is prevented or
 *   delayed. While a bubble is popping/hidden, activation is ignored
 *   (and keyboard Enter is swallowed so it can't navigate twice).
 * - Reduced motion: static arrangement, no pop visuals, sound only.
 *
 * Geometry is authored for a 140px orb and scaled by orbSize/140.
 */
type Phase = 'enter' | 'idle' | 'pop' | 'hidden' | 'regrow';

const SIZES = [56, 46, 62, 44, 52];
const ORBIT = {
  desktop: { rx: 112, ry: 32, tilt: 16 },
  mobile: { rx: 104, ry: 30, tilt: -18 }, // right end rises, away from Akuroi (stacked below-right on mobile)
} as const;
const PERIOD_S = 44;
const POP_MS = 400; // shell gone at ~60ms; ring + droplets finish by 400ms
const REGROW_MS = 650;
const HIDDEN_MIN_MS = 1400;
const HIDDEN_JITTER_MS = 400;

const TAU = Math.PI * 2;

/** Bubble centre on the ring at angle `th` (0 = right end, increasing through the near/bottom side). */
function ringPoint(th: number, rx: number, ry: number, tiltDeg: number) {
  const t = (tiltDeg * Math.PI) / 180;
  const x = rx * Math.cos(th), y = ry * Math.sin(th);
  return { x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t), depth: Math.sin(th) };
}

export function AquaSocialLinks({ id, socials, orbSize, isMobile, reducedMotion }: AquaSocialLinksProps) {
  const k = orbSize / 140;
  const o = isMobile ? ORBIT.mobile : ORBIT.desktop;
  const playPop = useBubblePopSound();
  const n = socials.length;

  // Everything the ticker reads lives in refs, so a re-render never restarts the orbit.
  const rootEl = useRef<HTMLDivElement>(null);
  const geo = useRef({ rx: o.rx * k, ry: o.ry * k, tilt: o.tilt });
  geo.current = { rx: o.rx * k, ry: o.ry * k, tilt: o.tilt };
  const motion = useRef({ angle: 0, speed: 1, hover: 0, focus: 0, near: [] as boolean[] });

  const place = (nodes: HTMLElement[], angle: number, rest: boolean) => {
    const g = geo.current, m = motion.current;
    nodes.forEach((el, i) => {
      const bs = SIZES[i % SIZES.length]!; // same value as --bs; never read layout in the frame loop
      // rest: static arc along the near side (reduced motion); otherwise evenly spread, 3 on the near side to start
      const th = rest ? TAU * ((5 + i * (40 / Math.max(1, n - 1))) / 100) : TAU * (0.05 + i / n) + angle;
      const p = ringPoint(th, g.rx, g.ry, g.tilt);
      const near = p.depth > 0;
      const s = rest ? 1 : 0.87 + 0.17 * p.depth;
      el.style.translate = `${(p.x - bs / 2).toFixed(2)}px ${(p.y - bs / 2).toFixed(2)}px`;
      el.style.scale = s.toFixed(3);
      el.style.opacity = (rest ? 1 : 0.75 + 0.25 * p.depth).toFixed(3);
      if (m.near[i] !== near || rest) {
        m.near[i] = near || rest;
        el.style.zIndex = near || rest ? '2' : '0';
        el.style.pointerEvents = near || rest ? 'auto' : 'none'; // a bubble hidden behind her never eats a click meant for her
      }
    });
  };
  const nodes = () => Array.from(rootEl.current?.querySelectorAll<HTMLElement>('.so') ?? []);

  // Initial / geometry-change placement (also the whole story under reduced motion).
  useLayoutEffect(() => {
    place(nodes(), motion.current.angle, reducedMotion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.rx, o.ry, o.tilt, k, reducedMotion, n]);

  useTicker(
    (_, dt) => {
      const m = motion.current;
      const target = m.hover > 0 || m.focus > 0 ? 0 : 1;
      m.speed += (target - m.speed) * (1 - Math.exp(-dt * 9)); // ~250 ms ease to a stop / back up
      m.angle = (m.angle + (TAU / PERIOD_S) * m.speed * dt) % TAU;
      if (m.speed > 0.002) place(nodes(), m.angle, false);
    },
    { fps: 60, enabled: !reducedMotion },
  );

  const [phase, setPhase] = useState<Record<string, Phase>>({});
  const timers = useRef(new Map<string, number[]>());
  useEffect(() => {
    const all = timers.current;
    return () => {
      all.forEach((list) => list.forEach(clearTimeout));
      all.clear();
    };
  }, []);

  const set = (sid: string, p: Phase) => setPhase((cur) => ({ ...cur, [sid]: p }));
  const clearTimers = (sid: string) => {
    timers.current.get(sid)?.forEach(clearTimeout);
    timers.current.delete(sid);
  };
  const at = (sid: string, ms: number, fn: () => void) => {
    const t = window.setTimeout(fn, ms);
    timers.current.set(sid, [...(timers.current.get(sid) ?? []), t]);
  };

  const activate = (sid: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    const cur = phase[sid] ?? 'enter';
    if (cur === 'pop' || cur === 'hidden') {
      e.preventDefault(); // repeat activation while popping/hidden: ignored, no second navigation
      return;
    }
    // Never preventDefault here: the link opens exactly as a plain link would.
    playPop();
    if (reducedMotion) return; // sound only; the static arrangement stays put
    clearTimers(sid);
    set(sid, 'pop');
    const hiddenFor = HIDDEN_MIN_MS + Math.random() * HIDDEN_JITTER_MS;
    at(sid, POP_MS, () => set(sid, 'hidden'));
    at(sid, hiddenFor, () => set(sid, 'regrow'));
    at(sid, hiddenFor + REGROW_MS, () => set(sid, 'idle'));
  };

  return (
    <div
      id={id}
      ref={rootEl}
      className="sbm"
      role="group"
      aria-label="Aqua’s social links"
    >
      {socials.map((s, i) => {
        const ph = phase[s.id] ?? 'enter';
        const vars = {
          ['--bs' as string]: `${SIZES[i % SIZES.length]}px`,
          ['--i' as string]: i,
          ['--bc' as string]: BRAND_TINT[s.id] ?? '#7fe2ff',
        } as CSSProperties;
        return (
          <div
            key={s.id}
            className="so"
            style={vars}
            onPointerEnter={() => { motion.current.hover++; }}
            onPointerLeave={() => { motion.current.hover = Math.max(0, motion.current.hover - 1); }}
            onFocus={() => { motion.current.focus++; }}
            onBlur={() => { motion.current.focus = Math.max(0, motion.current.focus - 1); }}
          >
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              aria-disabled={ph === 'pop' || ph === 'hidden' ? true : undefined}
              className="sb"
              data-pop={ph}
              onClick={activate(s.id)}
              onAuxClick={(e) => {
                if (e.button === 1) activate(s.id)(e); // middle-click opens a tab natively
              }}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget && e.animationName === 'sbIn') set(s.id, 'idle');
              }}
            >
              <span className="sb-in">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={BRAND_PATHS[s.id]} />
                </svg>
                <span className="sb-tip">{s.label}</span>
              </span>
            </a>
            {ph === 'pop' && <span className="sb-fx" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}
