import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SocialLink } from '../../data/characters';
import { BRAND_PATHS, BRAND_TINT } from './BrandIcons';

export type SocialMenuState = 'closed' | 'open' | 'burst';
type BubblePhase = 'pop' | 'regrow';

interface AquaSocialLinksProps {
  id: string;
  socials: SocialLink[];
  state: SocialMenuState;
  /** Orb diameter in px; offsets and bubble sizes scale with it */
  orbSize: number;
  isMobile: boolean;
}

/**
 * Glass-bubble social menu, anchored at Aqua's orb centre. Rendered as a
 * SIBLING of Aqua's button (links are real <a>; they must not nest in a
 * <button>). The parent owns the group state (`closed` -> `open` on load,
 * `burst` when Aqua herself is clicked); each bubble also owns a tiny
 * per-bubble pop: click -> swell + ring + droplets -> gone -> regrows.
 *
 * The pop is purely cosmetic and runs ALONGSIDE the native anchor click
 * (no preventDefault, no delay, no window.open), so navigation, middle/
 * ctrl-click and keyboard Enter behave exactly like a plain link.
 *
 * Variants: 'arc' (default) is a fixed fan on Aqua's left, chosen because
 * an always-visible ring would sit on her curved name (top) and role pill
 * (bottom). 'orbit' / 'cluster' are kept as before.
 */
const MENU_VARIANT: 'arc' | 'orbit' | 'cluster' = 'arc';
const SIZES = [56, 46, 62, 44, 52];
const OFFSETS_DESKTOP: [number, number][] = [[-128, -34], [-156, 46], [-96, 104], [-18, 136], [64, 112]];
const OFFSETS_MOBILE: [number, number][] = [[104, -96], [146, -34], [140, 34], [100, 96], [14, -138]];
const POP_MS = 1500;
const REGROW_MS = 800;
const rad = (deg: number) => (deg * Math.PI) / 180;

function offsetsFor(n: number, isMobile: boolean, k: number): { offs: [number, number][]; R: number } {
  const R = (isMobile ? 100 : 116) * k;
  if (MENU_VARIANT === 'cluster') return { offs: isMobile ? OFFSETS_MOBILE : OFFSETS_DESKTOP, R };
  // orbit: full circle from the top. arc: fan from upper-left to lower-left.
  const start = MENU_VARIANT === 'orbit' ? -90 : 235;
  const step = MENU_VARIANT === 'orbit' ? 360 / n : -100 / Math.max(1, n - 1);
  const r = (MENU_VARIANT === 'arc' ? (isMobile ? 112 : 132) : isMobile ? 100 : 116);
  return {
    offs: Array.from({ length: n }, (_, i) => [r * Math.cos(rad(start + i * step)), r * Math.sin(rad(start + i * step))] as [number, number]),
    R,
  };
}

export function AquaSocialLinks({ id, socials, state, orbSize, isMobile }: AquaSocialLinksProps) {
  const k = orbSize / 140;
  const { offs } = offsetsFor(socials.length, isMobile, k);
  const [phase, setPhase] = useState<Record<string, BubblePhase>>({});
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const t = timers.current;
    return () => { t.forEach(clearTimeout); t.clear(); };
  }, []);

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  };
  const pop = (sid: string) => {
    if (phase[sid]) return;
    setPhase((p) => ({ ...p, [sid]: 'pop' }));
    later(() => setPhase((p) => ({ ...p, [sid]: 'regrow' })), POP_MS);
    later(() => setPhase((p) => { const { [sid]: _gone, ...rest } = p; return rest; }), POP_MS + REGROW_MS);
  };

  return (
    <div id={id} className="sbm" data-state={state} data-variant={MENU_VARIANT} role="group" aria-label="Aqua’s social links">
      <div className="sb-ring">
        {socials.map((s, i) => {
          const [x, y] = offs[i % offs.length]!;
          const size = SIZES[i % SIZES.length]! * (isMobile ? 0.92 : 1);
          const vars = {
            ['--bs' as string]: `${size}px`,
            ['--x' as string]: `${x * k}px`,
            ['--y' as string]: `${y * k}px`,
            ['--i' as string]: i,
            ['--bc' as string]: BRAND_TINT[s.id] ?? '#7fe2ff',
          } as CSSProperties;
          return (
            <span key={s.id} className="sb-slot">
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                className="sb"
                data-pop={phase[s.id]}
                tabIndex={state === 'open' ? 0 : -1}
                onClick={() => pop(s.id)}
                style={vars}
              >
                <span className="sb-in" style={{ animationDelay: `${-i * 0.9}s` }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={BRAND_PATHS[s.id]} />
                  </svg>
                  <span className="sb-tip">{s.label}</span>
                </span>
              </a>
              {phase[s.id] === 'pop' && <span className="sb-fx" aria-hidden="true" style={vars} />}
            </span>
          );
        })}
      </div>
    </div>
  );
}
