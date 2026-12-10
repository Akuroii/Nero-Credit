import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { SocialLink } from '../../data/characters';
import { BRAND_PATHS, BRAND_TINT } from './BrandIcons';
import { useBubblePopSound } from '../../hooks/useBubblePopSound';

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
 * - Movement is pure CSS (`offset-path` + two keyframe tracks in
 *   index.css): no per-frame JS. The far half of the orbit is smaller,
 *   dimmer and behind the orb; the near half is in front.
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

/** Closed ellipse as an SVG path, centred on the origin, rotated by `tilt`.
 *  Starts at the right end of the major axis and runs clockwise: through the
 *  bottom (near side), then back over the top (far side). */
function orbitPath(rx: number, ry: number, tiltDeg: number) {
  const t = (tiltDeg * Math.PI) / 180;
  const f = (n: number) => n.toFixed(2);
  const px = rx * Math.cos(t), py = rx * Math.sin(t);
  return `path("M ${f(px)} ${f(py)} A ${f(rx)} ${f(ry)} ${tiltDeg} 0 1 ${f(-px)} ${f(-py)} A ${f(rx)} ${f(ry)} ${tiltDeg} 0 1 ${f(px)} ${f(py)} Z")`;
}

export function AquaSocialLinks({ id, socials, orbSize, isMobile, reducedMotion }: AquaSocialLinksProps) {
  const k = orbSize / 140;
  const o = isMobile ? ORBIT.mobile : ORBIT.desktop;
  const path = useMemo(() => orbitPath(o.rx * k, o.ry * k, o.tilt), [o.rx, o.ry, o.tilt, k]);
  const playPop = useBubblePopSound();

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

  const n = socials.length;
  return (
    <div
      id={id}
      className="sbm"
      role="group"
      aria-label="Aqua’s social links"
      style={{ ['--orbit' as string]: path, ['--period' as string]: `${PERIOD_S}s` } as CSSProperties}
    >
      {socials.map((s, i) => {
        const ph = phase[s.id] ?? 'enter';
        const vars = {
          ['--bs' as string]: `${SIZES[i % SIZES.length]}px`,
          ['--i' as string]: i,
          ['--bc' as string]: BRAND_TINT[s.id] ?? '#7fe2ff',
          // evenly spread around the orbit, starting with three bubbles on the near side
          ['--delay' as string]: `${-(0.05 + i / n) * PERIOD_S}s`,
          // reduced motion: static arc along the near side
          ['--rest' as string]: `${5 + i * (40 / Math.max(1, n - 1))}%`,
        } as CSSProperties;
        return (
          <div key={s.id} className="so" style={vars}>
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
