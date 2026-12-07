import { useMemo } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useIsMobile } from '../../hooks/useViewport';
import { Jellyfish } from './Jellyfish';

/**
 * Tidewater: a sunlit-to-deep water column. Kept from the original:
 * the deep-water base wash (re-tinted lighter at the surface), the
 * three drifting glow fields, rising bubbles (refined into glass),
 * vignette and grain. Replaced: the diagonal streak "caustics" (they
 * read as rain/meteors) with soft tiled caustics + slow light shafts.
 * Added, sparingly: marine snow, faint kelp silhouettes, and a few
 * jellyfish far behind the characters.
 */

interface Bubble { id: number; x: number; size: number; duration: number; delay: number; opacity: number; wobble: number }

function seeded(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

function generateBubbles(count: number): Bubble[] {
  const rand = seeded(7);
  return Array.from({ length: count }, (_, i) => {
    // mostly small, a few larger ones so depth reads
    const big = rand() > 0.78;
    return {
      id: i,
      x: rand() * 100,
      size: big ? 14 + rand() * 12 : 4 + rand() * 7,
      duration: 18 + rand() * 22,
      delay: -rand() * 36,
      opacity: 0.18 + rand() * 0.3,
      wobble: 6 + rand() * 12,
    };
  });
}

function generateSnow(count: number) {
  const rand = seeded(31);
  return Array.from({ length: count }, (_, i) => ({
    id: i, x: rand() * 100, y: rand() * 100, size: 1 + rand() * 2.2,
    duration: 60 + rand() * 70, delay: -rand() * 100, opacity: 0.1 + rand() * 0.22,
  }));
}

export function AtmosphericBackground() {
  const reducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const bubbles = useMemo(() => generateBubbles(reducedMotion ? 0 : isMobile ? 14 : 24), [reducedMotion, isMobile]);
  const snow = useMemo(() => generateSnow(reducedMotion ? 0 : isMobile ? 14 : 26), [reducedMotion, isMobile]);
  const anim = (v: string) => (reducedMotion ? 'none' : v);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--void-950)]">
      {/* water column: lit surface at the top, abyss at the bottom */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, #1a6485 0%, #0f3c55 30%, #0a2536 58%, #050f18 100%)' }}
      />
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 85% 60% at 50% 0%, rgba(127,226,255,0.22) 0%, transparent 70%)' }}
      />

      {/* original drifting glow fields, kept */}
      <div
        className="absolute -left-1/4 top-[-8%] h-[68vh] w-[68vh] rounded-full opacity-[0.14] blur-[120px]"
        style={{ background: 'radial-gradient(circle, var(--glow-cyan) 0%, transparent 70%)', animation: anim('driftA 50s ease-in-out infinite') }}
      />
      <div
        className="absolute right-[-15%] top-[22%] h-[58vh] w-[58vh] rounded-full opacity-[0.12] blur-[130px]"
        style={{ background: 'radial-gradient(circle, var(--glow-teal) 0%, transparent 70%)', animation: anim('driftB 58s ease-in-out infinite') }}
      />
      <div
        className="absolute bottom-[-18%] left-[22%] h-[52vh] w-[52vh] rounded-full opacity-[0.1] blur-[110px]"
        style={{ background: 'radial-gradient(circle, var(--glow-violet) 0%, transparent 70%)', animation: anim('driftC 64s ease-in-out infinite') }}
      />

      {/* surface light shafts */}
      {[
        { l: '10%', w: 110, o: 0.1, d: 16, dl: 0 },
        { l: '32%', w: 150, o: 0.085, d: 20, dl: -6 },
        { l: '55%', w: 90, o: 0.1, d: 17, dl: -3 },
        { l: '76%', w: 140, o: 0.08, d: 22, dl: -9 },
      ].map((s, i) => (
        <div
          key={i}
          className="absolute"
          style={{
            left: s.l, top: '-10%', width: s.w, height: '85%',
            background: 'linear-gradient(180deg, rgba(210,250,255,0.85), transparent 85%)',
            opacity: s.o, filter: 'blur(14px)', transformOrigin: '50% 0',
            transform: 'rotate(11deg)', mixBlendMode: 'screen',
            animation: anim(`tideSway ${s.d}s ease-in-out ${s.dl}s infinite alternate`),
          }}
        />
      ))}

      {/* soft tiled caustics, strongest near the surface */}
      <div
        className="absolute opacity-[0.07] mix-blend-screen"
        style={{
          inset: -200,
          backgroundImage:
            'radial-gradient(ellipse 70px 26px at 30% 40%, #bff, transparent 70%), radial-gradient(ellipse 50px 20px at 75% 70%, #bff, transparent 70%)',
          backgroundSize: '180px 100px',
          WebkitMaskImage: 'linear-gradient(#000, transparent 60%)',
          maskImage: 'linear-gradient(#000, transparent 60%)',
          animation: anim('tideCaustic 34s linear infinite'),
        }}
      />

      {/* faint kelp silhouettes along the floor */}
      <svg className="absolute bottom-0 left-0 h-[34%] w-full opacity-[0.55]" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
        {[60, 150, 330, 520, 760, 930, 1060, 1150].map((x, i) => {
          const h = 110 + ((i * 53) % 5) * 28;
          const w = 12 + (i % 3) * 5;
          return (
            <path
              key={x}
              d={`M${x} 300C${x - w} ${300 - h * 0.35} ${x + w} ${300 - h * 0.7} ${x} ${300 - h}C${x + w * 1.6} ${300 - h * 0.7} ${x - w * 0.4} ${300 - h * 0.3} ${x + w} 300Z`}
              fill="#02121a" fillOpacity="0.9"
              style={{ transformOrigin: `${x}px 300px`, animation: anim(`tideKelp ${7 + (i % 4)}s ease-in-out ${-i}s infinite alternate`) }}
            />
          );
        })}
      </svg>

      {/* jellyfish: far behind the characters, clear of Aqua's menu zone */}
      <Jellyfish left="80%" top="34%" width={isMobile ? 70 : 118} opacity={0.5} blur={0.6} path="a" drift={90} delay={20} reducedMotion={reducedMotion} />
      <Jellyfish left="4%" top="70%" width={isMobile ? 60 : 92} opacity={0.34} blur={1.4} tint="#b9d4ff" path="b" drift={110} delay={55} reducedMotion={reducedMotion} />
      {!isMobile && (
        <Jellyfish left="62%" top="84%" width={64} opacity={0.24} blur={2} tint="#bff5ea" path="c" drift={100} delay={10} reducedMotion={reducedMotion} />
      )}

      {/* vignette to keep focus centred */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 90% at 50% 45%, transparent 45%, #050f18 100%)' }} />

      {/* grain */}
      <div
        className="absolute inset-0 opacity-[0.03] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* marine snow */}
      {snow.map((d) => (
        <span
          key={d.id}
          className="absolute rounded-full"
          style={{
            left: `${d.x}%`, top: `${d.y}%`, width: d.size, height: d.size,
            background: '#dff', opacity: d.opacity, filter: 'blur(0.5px)',
            animation: anim(`tideSnow ${d.duration}s linear ${d.delay}s infinite`),
          }}
        />
      ))}

      {/* rising bubbles: glass-like, mostly small with a few larger */}
      {bubbles.map((b) => (
        <span
          key={b.id}
          className="absolute rounded-full will-transform"
          style={{
            left: `${b.x}%`, bottom: '-5%', width: b.size, height: b.size, opacity: b.opacity,
            border: '1px solid rgba(255,255,255,0.3)',
            background: 'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.75), rgba(255,255,255,0.05) 42%, rgba(127,226,255,0.1))',
            animation: `bubbleRise ${b.duration}s linear ${b.delay}s infinite`,
            ['--wobble' as string]: `${b.wobble}px`,
          }}
        />
      ))}

      <style>{`
        @keyframes driftA { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(4%,5%) scale(1.07)} }
        @keyframes driftB { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(-5%,4%) scale(1.05)} }
        @keyframes driftC { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(3%,-4%) scale(1.08)} }
        @keyframes tideSway { from{transform:rotate(9deg)} to{transform:rotate(14deg) translateX(28px)} }
        @keyframes tideCaustic { to{transform:translate(180px,100px)} }
        @keyframes tideSnow { from{transform:translate(0,-4vh)} to{transform:translate(-50px,108vh)} }
        @keyframes tideKelp { to{transform:skewX(5deg)} }
        @keyframes bubbleRise {
          0% { transform: translate(0, 0); opacity: 0; }
          10% { opacity: 1; }
          50% { transform: translate(var(--wobble), -55vh); }
          90% { opacity: 0.6; }
          100% { transform: translate(0, -110vh); opacity: 0; }
        }
        .jf { position: absolute; will-change: transform; animation: jfPathA 90s ease-in-out infinite alternate; }
        .jf-path-a { animation-name: jfPathA; } .jf-path-b { animation-name: jfPathB; } .jf-path-c { animation-name: jfPathC; }
        @keyframes jfPathA { 0%{transform:translate(0,0)} 50%{transform:translate(-9vw,-14vh)} 100%{transform:translate(-3vw,-30vh)} }
        @keyframes jfPathB { 0%{transform:translate(0,0)} 50%{transform:translate(7vw,-12vh)} 100%{transform:translate(14vw,-24vh)} }
        @keyframes jfPathC { 0%{transform:translate(0,0)} 50%{transform:translate(-6vw,-9vh)} 100%{transform:translate(4vw,-18vh)} }
        .jf-body { animation: jfLift 4.4s ease-in-out infinite; }
        .jf-bell { transform-box: fill-box; transform-origin: 50% 12%; animation: jfPulse 4.4s ease-in-out infinite; }
        .jf-t, .jf-a { transform-box: fill-box; transform-origin: 50% 0; animation: jfSway 4s ease-in-out infinite alternate; }
        @keyframes jfPulse { 0%{transform:scale(1,1)} 22%{transform:scale(1.09,.84)} 100%{transform:scale(1,1)} }
        @keyframes jfLift { 0%{transform:translateY(0)} 22%{transform:translateY(-9px)} 100%{transform:translateY(0)} }
        @keyframes jfSway { from{transform:rotate(-5deg) skewX(-3deg)} to{transform:rotate(5deg) skewX(3deg)} }
        @media (prefers-reduced-motion: reduce) { .jf, .jf-body, .jf-bell, .jf-t, .jf-a { animation: none !important; } }
      `}</style>
    </div>
  );
}
