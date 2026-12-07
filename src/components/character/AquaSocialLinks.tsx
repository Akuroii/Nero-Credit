import type { SocialLink } from '../../data/characters';
import { BRAND_PATHS, BRAND_TINT } from './BrandIcons';

export type SocialMenuState = 'closed' | 'open' | 'burst';

interface AquaSocialLinksProps {
  id: string;
  socials: SocialLink[];
  state: SocialMenuState;
  /** Orb diameter in px; offsets and bubble sizes scale with it */
  orbSize: number;
  isMobile: boolean;
}

/**
 * Glass-bubble social menu. Rendered as a SIBLING of Aqua's button
 * (links are real <a> elements and must not nest inside a <button>).
 * Anchored at the orb centre by the parent. Opens on click; a second
 * click bursts the bubbles outward and downward; both exits end in the
 * closed state. Closed bubbles are `visibility: hidden`, so they are
 * neither focusable nor clickable.
 *
 * Offsets are authored for a 140px orb and scaled by orbSize/140.
 * Desktop: cluster to the lower-left (away from Nero and the energy
 * lines). Mobile: cluster to the right/up, where the zigzag leaves room.
 */
const SIZES = [56, 46, 62, 44, 52];
const OFFSETS_DESKTOP: [number, number][] = [[-128, -34], [-156, 46], [-96, 104], [-18, 136], [64, 112]];
const OFFSETS_MOBILE: [number, number][] = [[104, -96], [146, -34], [140, 34], [100, 96], [14, -138]];

export function AquaSocialLinks({ id, socials, state, orbSize, isMobile }: AquaSocialLinksProps) {
  const k = orbSize / 140;
  const offs = isMobile ? OFFSETS_MOBILE : OFFSETS_DESKTOP;
  return (
    <div id={id} className="sbm" data-state={state} role="group" aria-label="Aqua’s social links">
      {socials.map((s, i) => {
        const [x, y] = offs[i % offs.length]!;
        const size = SIZES[i % SIZES.length]! * (isMobile ? 0.92 : 1);
        return (
          <a
            key={s.id}
            href={s.url}
            target="_blank"
            rel="noreferrer"
            aria-label={s.label}
            className="sb"
            tabIndex={state === 'open' ? 0 : -1}
            style={{
              ['--bs' as string]: `${size}px`,
              ['--x' as string]: `${x * k}px`,
              ['--y' as string]: `${y * k}px`,
              ['--i' as string]: i,
              ['--bc' as string]: BRAND_TINT[s.id] ?? '#7fe2ff',
            }}
          >
            <span className="sb-in" style={{ animationDelay: `${-i * 0.9}s` }}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={BRAND_PATHS[s.id]} />
              </svg>
            </span>
            <span className="sb-tip">{s.label}</span>
          </a>
        );
      })}
    </div>
  );
}
