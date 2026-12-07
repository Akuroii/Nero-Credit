import { useId } from 'react';

interface JellyfishProps {
  /** Position of the jellyfish' start point, % of the viewport */
  left: string;
  top: string;
  /** Rendered width in px */
  width: number;
  opacity: number;
  /** Depth blur in px (far = blurrier) */
  blur?: number;
  tint?: string;
  /** Which slow drift path to follow */
  path: 'a' | 'b' | 'c';
  /** Seconds for one drift leg (alternates) */
  drift: number;
  /** Negative offset so jellyfish never start in sync */
  delay?: number;
  reducedMotion: boolean;
}

/**
 * A single moon-jelly style jellyfish: translucent bell with a frilled
 * rim and four gonad rings, four oral arms, and ten fine tentacles.
 * Motion is layered so no two parts move in lock-step:
 *  - drift: one very slow path across the viewport (wrapper)
 *  - lift + pulse: the bell contracts quickly and relaxes slowly, and
 *    the whole body rises slightly on each contraction (same period)
 *  - arms and tentacles: independent sway, different periods/phases
 * It is environmental only: pointer-events none, aria-hidden.
 */
export function Jellyfish({
  left, top, width, opacity, blur = 0, tint = '#9fe8ff', path, drift, delay = 0, reducedMotion,
}: JellyfishProps) {
  const gid = useId().replace(/:/g, '');
  const tentacles = Array.from({ length: 10 }, (_, i) => {
    const x = 26 + i * 7.6;
    const len = 70 + ((i * 37) % 5) * 12;
    const bend = i % 2 ? -5 : 5;
    return (
      <path
        key={i}
        className="jf-t"
        style={{ animationDuration: `${3.6 + (i % 4) * 0.9}s`, animationDelay: `${-i * 0.55}s` }}
        d={`M${x} 98 q${bend} ${len * 0.35} 0 ${len * 0.55} t0 ${len * 0.45}`}
        stroke={tint}
        strokeOpacity={0.5}
        strokeWidth={1.3}
        strokeLinecap="round"
        fill="none"
      />
    );
  });
  const arms = [40, 54, 66, 80].map((x, i) => (
    <path
      key={i}
      className="jf-a"
      style={{ animationDuration: `${5 + i * 1.3}s`, animationDelay: `${-i * 1.7}s` }}
      d={`M${x} 96 q${i % 2 ? -9 : 9} 22 0 40 t2 32 t-3 22`}
      stroke="#eaffff"
      strokeOpacity={0.3}
      strokeWidth={6}
      strokeLinecap="round"
      fill="none"
    />
  ));

  return (
    <div
      aria-hidden="true"
      className={`jf jf-path-${path}`}
      style={{
        left, top, width, opacity,
        filter: blur ? `blur(${blur}px)` : undefined,
        animationDuration: `${drift}s`,
        animationDelay: `${-delay}s`,
        animationPlayState: reducedMotion ? 'paused' : 'running',
      }}
    >
      <svg viewBox="0 0 120 230" width="100%" style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <radialGradient id={`bell-${gid}`} cx="50%" cy="30%" r="72%">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.62" />
            <stop offset="0.5" stopColor={tint} stopOpacity="0.24" />
            <stop offset="1" stopColor="#5fb8e8" stopOpacity="0.1" />
          </radialGradient>
        </defs>
        <g className="jf-body">
          <g className="jf-bell">
            <path
              d="M8 92C8 22 112 22 112 92C106 102 93 94 85 103C75 95 63 105 60 97C57 105 45 95 35 103C27 94 14 102 8 92Z"
              fill={`url(#bell-${gid})`}
              stroke="#e6fdff"
              strokeOpacity="0.5"
              strokeWidth="1.2"
            />
            <g fill="none" stroke="#ffe0f2" strokeOpacity="0.45" strokeWidth="2.2">
              <circle cx="47" cy="66" r="9" />
              <circle cx="73" cy="66" r="9" />
              <circle cx="60" cy="52" r="8" />
              <circle cx="60" cy="78" r="8" />
            </g>
            <path d="M20 66C25 40 44 28 64 30" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
          </g>
          {arms}
          {tentacles}
        </g>
      </svg>
    </div>
  );
}
