import { motion, AnimatePresence } from 'framer-motion';

interface TitleRevealProps {
  role: string;
  accent: string;
  visible: boolean;
  /** Accent text on a light plate: for accents too dark to read on the water. */
  plate?: boolean;
}

export function TitleReveal({ role, accent, visible, plate }: TitleRevealProps) {
  return (
    <div className="pointer-events-none flex h-6 items-start justify-center">
      <AnimatePresence>
        {visible && (
          <motion.span
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.16, ease: 'easeIn' } }}
            transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            className="whitespace-nowrap rounded-full px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.18em]"
            style={{
              color: accent,
              background: plate ? 'rgba(214,222,255,0.55)' : `${accent}1a`,
              border: `1px solid ${plate ? 'rgba(255,255,255,0.35)' : accent + '40'}`,
              backdropFilter: plate ? 'blur(6px)' : undefined,
            }}
          >
            {role}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
