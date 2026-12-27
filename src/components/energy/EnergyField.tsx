import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEnergy } from './EnergyProvider';
import { getCharacter, type CharacterId } from '../../data/characters';

/** Deterministic bow direction/amount per pair so it doesn't jitter frame to frame */
function pairSeed(a: string, b: string) {
  const s = [a, b].sort().join('|');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

function buildPath(x1: number, y1: number, x2: number, y2: number, seed: number) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  // perpendicular offset, bounded so the bow stays gentle
  const bow = Math.min(60, dist * 0.22) * (seed > 0.5 ? 1 : -1);
  const cx = mx + (-dy / dist) * bow;
  const cy = my + (dx / dist) * bow;
  return { d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`, dist };
}

interface EnergyFieldProps {
  reducedMotion: boolean;
}

/**
 * Relationship energy — only ever rendered while a character is
 * actively engaged (`activeId` set by hover/touch on that character).
 *
 * Lifecycle, made deliberately unambiguous:
 *  - The list of links is empty whenever nothing is active, so there is
 *    nothing here for React to keep alive or for the browser to keep
 *    ticking — no interaction, no elements, no animation frames.
 *  - Each relationship is exactly one `motion.g` — the single, direct
 *    AnimatePresence child — so enter/exit is unambiguous: it fades in
 *    on mount and fades out on removal via its own explicit, short
 *    (‑0.3s) transition, fully decoupled from the looping travel
 *    animation inside it. There's no way for the loop's `repeat:
 *    Infinity` timing to leak into (or stall) the exit.
 *  - The traveling dots themselves are driven by a plain CSS
 *    `@keyframes` animation (`energyTravel`, in index.css) rather than
 *    a JS-ticked Framer Motion loop — cheaper while running, and when
 *    the parent unmounts the animation simply stops existing with it.
 *    Nothing keeps generating once the group is gone.
 */
export function EnergyField({ reducedMotion }: EnergyFieldProps) {
  const { activeId, getPosition } = useEnergy();

  // characters drift and the page scrolls, so redraw each frame while a link is showing
  const [, setFrame] = useState(0);
  useEffect(() => {
    if (!activeId || reducedMotion) return;
    let id = requestAnimationFrame(function tick() {
      setFrame((n) => n + 1);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [activeId, reducedMotion]);

  const links = (() => {
    if (!activeId || reducedMotion) return [];
    const from = getPosition(activeId);
    if (!from) return [];
    const character = getCharacter(activeId);
    if (!character) return [];
    return character.connections
      .map((targetId: CharacterId) => {
        const to = getPosition(targetId);
        const target = getCharacter(targetId);
        if (!to || !target) return null;
        const seed = pairSeed(activeId, targetId);
        const { d } = buildPath(from.x, from.y, to.x, to.y, seed);
        return { id: `${activeId}-${targetId}`, d, accent: target.energy ?? target.accent, seed };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);
  })();

  return (
    <svg className="pointer-events-none fixed inset-0 z-40 h-full w-full" aria-hidden="true">
      <AnimatePresence>
        {links.map((link) => (
          <motion.g
            key={link.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            <defs>
              {/* a cheap radial glow instead of an SVG blur filter per dot */}
              <radialGradient id={`eg-${link.id}`}>
                <stop offset="0" stopColor={link.accent} stopOpacity="0.95" />
                <stop offset="0.35" stopColor={link.accent} stopOpacity="0.45" />
                <stop offset="1" stopColor={link.accent} stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* the line is drawn from the active character toward the other once, then the dots carry the effect */}
            <path
              d={link.d}
              fill="none"
              stroke={link.accent}
              strokeWidth={1}
              strokeOpacity={0.2}
              pathLength={1}
              style={{ strokeDasharray: 1, animation: 'energyDraw 0.55s cubic-bezier(0.23, 1, 0.32, 1) both' }}
            />
            {[0, 0.55].map((phase) => (
              <g
                key={phase}
                style={{
                  offsetPath: `path("${link.d}")`,
                  // each link breathes at its own pace, so five lines never pulse in lockstep
                  animation: `energyTravel ${(1.15 + link.seed * 0.7).toFixed(2)}s cubic-bezier(0.4, 0.1, 0.5, 0.9) infinite`,
                  animationDelay: `${(phase * (1.15 + link.seed * 0.7)).toFixed(2)}s`,
                }}
              >
                <circle r={7} fill={`url(#eg-${link.id})`} />
                <circle r={2.2} fill={link.accent} />
              </g>
            ))}
          </motion.g>
        ))}
      </AnimatePresence>
    </svg>
  );
}
