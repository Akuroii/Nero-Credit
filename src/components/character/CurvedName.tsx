interface CurvedNameProps {
  name: string;
  color: string;
  active?: boolean;
  /** Rendered width of the arc box, px. The SVG is drawn in real pixels, so `fontPx` IS the on-screen size. */
  width: number;
  /** On-screen glyph size in px (Bubble Boom). */
  fontPx: number;
  /** Halo painted behind the glyphs; the default dark one is right for every pastel accent. */
  halo?: string;
}

/**
 * A shallow arc (not a full semicircle: exaggerated curves hurt
 * legibility) sitting just above the ring. Drawn in real pixel units, so
 * the size you ask for is the size you get, whatever the orb size.
 * Bubble Boom is self-hosted (see index.css); the halo is a thin
 * outline behind the fill so the name stays crisp over glow, bubbles and
 * fish.
 */
export function CurvedName({ name, color, active, width, fontPx, halo }: CurvedNameProps) {
  const pathId = `name-arc-${name.replace(/\s+/g, '-').toLowerCase()}`;
  const h = Math.round(fontPx * 1.75);
  const chord = width * 0.84, x0 = (width - chord) / 2, y0 = h - 4;
  const light = !!halo;

  return (
    <svg
      width={width}
      height={h}
      viewBox={`0 0 ${width} ${h}`}
      className="pointer-events-none block overflow-visible"
      aria-hidden="true"
    >
      <path id={pathId} d={`M ${x0} ${y0} Q ${width / 2} ${y0 - chord * 0.12} ${x0 + chord} ${y0}`} fill="none" />
      <text
        className="name-halo"
        data-halo-custom={light ? '' : undefined}
        fontSize={fontPx}
        textAnchor="middle"
        style={{
          fill: color,
          fontFamily: '"Bubble Boom", "Inter", system-ui, sans-serif',
          fontWeight: 400, // the only weight shipped: asking for 600 would make the browser fake a bold
          letterSpacing: '0.03em',
          stroke: halo,
          filter: light
            ? `drop-shadow(0 0 ${active ? 7 : 4}px rgba(150,170,255,${active ? 0.55 : 0.3}))`
            : `drop-shadow(0 0 ${active ? 7 : 3}px ${active ? color : color + '88'})`,
          transition: 'filter 350ms cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      >
        <textPath href={`#${pathId}`} startOffset="50%">
          {name}
        </textPath>
      </text>
    </svg>
  );
}
