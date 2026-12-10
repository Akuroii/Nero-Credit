import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SIZE_SCALE, type Character } from '../../data/characters';
import { CharacterOrb } from './CharacterOrb';
import { CurvedName } from './CurvedName';
import { TitleReveal } from './TitleReveal';
import { AquaSocialLinks } from './AquaSocialLinks';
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
  // Hovering Aqua's social bubbles calms her idle float so they are easy to hit.
  const [socialHover, setSocialHover] = useState(false);
  const hitRef = useRef<HTMLButtonElement>(null);
  const { activeId, setActiveId, registerPosition } = useEnergy();
  const isMobile = useIsMobile();

  const depthScale = 1 - character.depth * 0.26;
  const size = character.baseSize * SIZE_SCALE * depthScale;
  const hitSize = size * 1.32;
  const hasSocials = !!character.socials?.length;

  const { springX, springY, floatStyle } = useCharacterMotion({
    ref: hitRef,
    motionSeed: character.motionSeed,
    reducedMotion,
    isActive: active || socialHover,
    // Aqua's bubbles are always on screen and clickable, so her whole group
    // must not drift away from the pointer that is aiming at them.
    repelPaused: hasSocials,
  });

  const activate = () => setActive(true);
  const deactivate = () => setActive(false);

  const visuallyActive = active;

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
            style={{ width: hitSize, height: hitSize + 44, paddingTop: 14, zIndex: 1 }}
            aria-label={`${character.name}, ${character.role}`}
            onMouseEnter={activate}
            onMouseLeave={deactivate}
            onFocus={activate}
            onBlur={deactivate}
            onTouchStart={activate}
            onTouchEnd={deactivate}
            onTouchCancel={deactivate}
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
              {/* The WebGL canvas installs its own pointer system that can
                  swallow pointerenter/leave; keep it inert and use a
                  transparent overlay purely for the energy trigger. */}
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
              style={{ top: 14 + 0.7817 * size, width: 0, height: 0 }}
            >
              <div
                className="pointer-events-auto"
                onPointerEnter={() => setSocialHover(true)}
                onPointerLeave={() => setSocialHover(false)}
              >
                <AquaSocialLinks
                  id={`social-${character.id}`}
                  socials={character.socials!}
                  orbSize={size}
                  isMobile={isMobile}
                  reducedMotion={reducedMotion}
                />
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
