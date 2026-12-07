import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SIZE_SCALE, type Character } from '../../data/characters';
import { CharacterOrb } from './CharacterOrb';
import { CurvedName } from './CurvedName';
import { TitleReveal } from './TitleReveal';
import { AquaSocialLinks, type SocialMenuState } from './AquaSocialLinks';
import { useCharacterMotion } from '../../hooks/useCharacterMotion';
import { useEnergy } from '../energy/EnergyProvider';
import { useIsMobile } from '../../hooks/useViewport';

interface CreditCharacterProps {
  character: Character;
  position: { x: number; y: number };
  reducedMotion: boolean;
}

export function CreditCharacter({ character, position, reducedMotion }: CreditCharacterProps) {
  const [active, setActive] = useState(false);
  const [menu, setMenu] = useState<SocialMenuState>('closed'); // Aqua-only social menu
  const hitRef = useRef<HTMLButtonElement>(null);
  const { activeId, setActiveId, registerPosition } = useEnergy();
  const isMobile = useIsMobile();
  const wrapRef = useRef<HTMLDivElement>(null);
  const burstTimer = useRef<number | null>(null);

  const depthScale = 1 - character.depth * 0.26;
  const size = character.baseSize * SIZE_SCALE * depthScale;
  const hitSize = size * 1.32;
  const hasSocials = !!character.socials?.length;

  const { springX, springY, floatStyle } = useCharacterMotion({
    ref: hitRef,
    motionSeed: character.motionSeed,
    reducedMotion,
    isActive: active || menu !== 'closed',
    repelPaused: menu !== 'closed',
  });

  // Large hit area: this is the character's main clickable/interactive
  // area (title reveal, orb glow, floating pause). Kept generous —
  // never shrunk for the sake of the relationship effect.
  const activate = () => setActive(true);
  const deactivate = () => setActive(false);

  // Aqua's menu: click opens, a second click bursts, both end closed.
  // Outside press and Escape close quietly (no burst).
  const handleClick = () => {
    if (!hasSocials) return;
    if (menu === 'closed') setMenu('open');
    else if (menu === 'open') {
      setMenu('burst');
      burstTimer.current = window.setTimeout(() => setMenu('closed'), reducedMotion ? 120 : 1250);
    }
  };
  useEffect(() => {
    if (menu !== 'open') return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setMenu('closed');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu('closed');
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);
  useEffect(() => () => { if (burstTimer.current) clearTimeout(burstTimer.current); }, []);

  // The "engaged" look follows hover/focus, or the menu being open.
  const visuallyActive = active || menu === 'open';

  // Relationship energy trigger: deliberately a *tighter* area (roughly
  // the orb itself, via energyRef below) so hovering the padded margin
  // around a character doesn't light up connections — only actually
  // engaging the character does. Uses Pointer Events so mouse hover and
  // touch press/release are both handled by the same, reliable pair of
  // handlers instead of separate mouse/touch listeners that can miss
  // each other when the element is mid-float/repel.
  const activateEnergy = () => {
    if (hitRef.current) {
      const r = hitRef.current.getBoundingClientRect();
      registerPosition(character.id, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    }
    setActiveId(character.id);
  };
  const deactivateEnergy = () => {
    if (activeId === character.id) setActiveId(null);
  };

  // Keep this character's position registered for the energy system even
  // when it isn't the active one (so it can be a valid *target*).
  useEffect(() => {
    const measure = () => {
      if (!hitRef.current) return;
      const r = hitRef.current.getBoundingClientRect();
      registerPosition(character.id, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [character.id, registerPosition, position]);

  return (
    <div
      ref={wrapRef}
      className="absolute"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: Math.round((1 - character.depth) * 100),
      }}
    >
      <motion.div style={{ x: springX, y: springY }}>
        <div style={{ ...floatStyle, position: 'relative' }} className="float-layer">
          <button
            ref={hitRef}
            type="button"
            data-jf-avoid
            className="group relative flex cursor-pointer flex-col items-center rounded-full outline-none"
            style={{
              width: hitSize,
              height: hitSize + 44,
              paddingTop: 14,
            }}
            aria-label={`${character.name}, ${character.role}`}
            aria-expanded={hasSocials ? menu === 'open' : undefined}
            aria-controls={hasSocials ? `social-${character.id}` : undefined}
            onMouseEnter={activate}
            onMouseLeave={deactivate}
            onFocus={activate}
            onBlur={deactivate}
            onTouchStart={activate}
            onTouchEnd={deactivate}
            onTouchCancel={deactivate}
            onClick={handleClick}
          >
            <div style={{ width: size * 1.18, marginBottom: size * 0.035 }}>
              <CurvedName
                name={character.name}
                color={character.accent}
                active={visuallyActive}
                fontScale={character.nameFontScale}
              />
            </div>

            <div className="relative" style={{ width: size, height: size }}>
              {/* The WebGL canvas inside CharacterOrb installs its own
                  internal pointer-event system (for raycasting support),
                  which can swallow/intercept pointerenter/leave before
                  they reach our handlers — the likely cause of energy
                  sometimes failing to deactivate. Fix: make the orb
                  itself inert to pointer events and use a transparent
                  overlay on top purely for the energy trigger, so the
                  canvas never sees pointer events at all. */}
              <div style={{ pointerEvents: 'none' }}>
                <CharacterOrb
                  character={character}
                  size={size}
                  active={visuallyActive}
                  reducedMotion={reducedMotion}
                />
              </div>
              <div
                className="absolute inset-0 rounded-full"
                style={{ pointerEvents: 'auto' }}
                onPointerEnter={activateEnergy}
                onPointerLeave={deactivateEnergy}
                onPointerDown={activateEnergy}
                onPointerUp={deactivateEnergy}
                onPointerCancel={deactivateEnergy}
              />
            </div>

            <div className="mt-2">
              <TitleReveal role={character.role} accent={character.accent} visible={visuallyActive} />
            </div>

          </button>
          {hasSocials && (
            <div
              className="pointer-events-none absolute left-1/2"
              style={{ top: 14 + 0.7817 * size, width: 0, height: 0, zIndex: 5 }}
            >
              <div className="pointer-events-auto">
                <AquaSocialLinks
                  id={`social-${character.id}`}
                  socials={character.socials!}
                  state={menu}
                  orbSize={size}
                  isMobile={isMobile}
                />
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
