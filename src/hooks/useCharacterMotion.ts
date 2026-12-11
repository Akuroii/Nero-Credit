import { useEffect, useRef, type RefObject } from 'react';
import { useMotionValue, useSpring, useAnimationFrame } from 'framer-motion';
import { usePointerField } from '../components/scene/PointerFieldProvider';

interface UseCharacterMotionOptions {
  /** Element the repel distance is measured against */
  ref: RefObject<HTMLElement | null>;
  /** 0–1, gives every character its own drift so nothing ever syncs */
  motionSeed: number;
  /** Radius (px) at which repel starts */
  repelRadius?: number;
  /** Radius (px) at which repel fully relaxes — keeps the bubble easy to click */
  calmRadius?: number;
  /** Max repel displacement in px */
  repelStrength?: number;
  reducedMotion: boolean;
  /** True while hovered/focused — the drift eases down instead of freezing */
  isActive: boolean;
  /** Suspends repel (e.g. while Aqua's social menu is open) */
  repelPaused?: boolean;
}

/**
 * Idle drift + pointer repel.
 *
 * The drift is two incommensurate slow waves per axis (golden-ratio
 * apart), so it never visibly loops, unlike the old four-keyframe CSS
 * cycle. While a character is hovered/focused the drift eases to ~20%
 * (it used to freeze dead mid-float), then eases back. Everything goes
 * through the same spring as the repel, so it settles organically. It
 * runs in the one animation-frame callback that already existed; no
 * extra loop and no CSS animation.
 */
export function useCharacterMotion({
  ref,
  motionSeed,
  repelRadius = 140,
  calmRadius = 55,
  repelStrength = 22,
  reducedMotion,
  isActive,
  repelPaused = false,
}: UseCharacterMotionOptions) {
  const pointer = usePointerField();
  const pausedRef = useRef(repelPaused);
  pausedRef.current = repelPaused;
  const activeRef = useRef(isActive);
  activeRef.current = isActive;

  const repelX = useMotionValue(0);
  const repelY = useMotionValue(0);
  const springX = useSpring(repelX, { stiffness: 120, damping: 18, mass: 0.6 });
  const springY = useSpring(repelY, { stiffness: 120, damping: 18, mass: 0.6 });
  const rotate = useMotionValue(0);
  const calm = useRef(1);

  const rectRef = useRef<DOMRect | null>(null);
  useEffect(() => {
    const measure = () => {
      if (ref.current) rectRef.current = ref.current.getBoundingClientRect();
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  }, [ref]);

  const amp = 8 + motionSeed * 6; // 8–14px, as before
  const w1 = (Math.PI * 2) / (7 + motionSeed * 6); // 7–13 s base wave, as before
  const w2 = w1 * 1.618;
  const p = motionSeed * 40;

  useAnimationFrame((time, delta) => {
    if (reducedMotion) return;
    const t = time / 1000;
    calm.current += ((activeRef.current ? 0.2 : 1) - calm.current) * (1 - Math.exp(-(delta / 1000) * 3));
    const a = amp * calm.current;
    const dx = a * (0.6 * Math.sin(t * w1 + p) + 0.4 * Math.sin(t * w2 + p * 1.7));
    const dy = a * (0.62 * Math.sin(t * w1 * 0.93 + p * 2.3) + 0.38 * Math.sin(t * w2 * 1.07 + p * 0.6)) * 0.9;
    rotate.set(2 * calm.current * (motionSeed - 0.5 + 0.5 * Math.sin(t * w1 * 0.7 + p)) * 0.8);

    let rx = 0, ry = 0;
    const rect = rectRef.current;
    if (rect) {
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const ddx = cx - pointer.x.get(), ddy = cy - pointer.y.get();
      const dist = Math.hypot(ddx, ddy) || 1;
      if (pointer.active.get() && dist <= repelRadius && !pausedRef.current) {
        // Fade repel to ~0 as the cursor nears calmRadius so the bubble stays easy to hit.
        const force = Math.max(0, (dist - calmRadius) / (repelRadius - calmRadius)) * repelStrength;
        rx = (ddx / dist) * force;
        ry = (ddy / dist) * force;
      }
    }
    repelX.set(rx + dx);
    repelY.set(ry + dy);
  });

  return { springX, springY, rotate };
}
