import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export type ColdMoonOutcome = 'damage' | 'slow' | 'shield';

export interface ActiveColdMoonOverlay {
  id: string;
  outcome: ColdMoonOutcome;
  casterName: string;
  detail: string;
}

const OUTCOME_THEME: Record<
  ColdMoonOutcome,
  {
    word: string;
    borderClass: string;
    wordClass: string;
    kickerClass: string;
    beamTint: string;
    washTint: string;
    ringColor: string;
  }
> = {
  damage: {
    word: '傷害',
    borderClass: 'border-[#C4B5FD]/55',
    wordClass: 'text-[#F8FAFC]',
    kickerClass: 'text-[#DDD6FE]',
    beamTint:
      'linear-gradient(180deg, rgba(224,231,255,0.42) 0%, rgba(196,181,253,0.18) 54%, rgba(167,139,250,0) 100%)',
    washTint:
      'radial-gradient(ellipse at 50% 16%, rgba(224,231,255,0.44) 0%, rgba(139,92,246,0.22) 48%, rgba(15,23,42,0.18) 85%, transparent 100%)',
    ringColor: 'rgba(221,214,254,0.85)',
  },
  slow: {
    word: '緩速',
    borderClass: 'border-[#7DD3FC]/55',
    wordClass: 'text-[#E0F2FE]',
    kickerClass: 'text-[#BAE6FD]',
    beamTint:
      'linear-gradient(180deg, rgba(224,242,254,0.44) 0%, rgba(125,211,252,0.2) 54%, rgba(56,189,248,0) 100%)',
    washTint:
      'radial-gradient(ellipse at 50% 16%, rgba(224,242,254,0.44) 0%, rgba(56,189,248,0.22) 48%, rgba(12,74,110,0.18) 85%, transparent 100%)',
    ringColor: 'rgba(186,230,253,0.85)',
  },
  shield: {
    word: '護盾',
    borderClass: 'border-[#CBD5E1]/60',
    wordClass: 'text-[#F8FAFC]',
    kickerClass: 'text-[#E2E8F0]',
    beamTint:
      'linear-gradient(180deg, rgba(248,250,252,0.46) 0%, rgba(203,213,225,0.22) 54%, rgba(148,163,184,0) 100%)',
    washTint:
      'radial-gradient(ellipse at 50% 16%, rgba(248,250,252,0.44) 0%, rgba(203,213,225,0.22) 48%, rgba(51,65,85,0.18) 85%, transparent 100%)',
    ringColor: 'rgba(241,245,249,0.9)',
  },
};

export const ColdMoonFieldOverlay: React.FC<{ active: ActiveColdMoonOverlay | null }> = ({
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {active && (() => {
        const theme = OUTCOME_THEME[active.outcome];
        return (
          <motion.div
            key={active.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          >
            {/* Full-arena silver-moonlight wash descending over the entire stage */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.85, 0.68, 0] }}
              transition={{ duration: 1.5, times: [0, 0.2, 0.65, 1], ease: 'easeOut' }}
              className="absolute inset-0"
              style={{ background: theme.washTint }}
            />

            {/* Soft silver-blue screen veil */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.28, 0.2, 0] }}
              transition={{ duration: 1.5, times: [0, 0.22, 0.68, 1], ease: 'easeOut' }}
              className="absolute inset-0 bg-[#E2E8F0]/18"
            />

            {!prefersReducedMotion && (
              <>
                {/* Central descending moonbeam column from upper Moon Magic Circle */}
                <motion.div
                  initial={{ opacity: 0, scaleX: 0.65, scaleY: 0.72 }}
                  animate={{
                    opacity: [0, 0.88, 0.56, 0],
                    scaleX: [0.65, 1.08, 1.24, 1.3],
                    scaleY: [0.72, 1, 1.05, 1.08],
                  }}
                  transition={{ duration: 1.45, times: [0, 0.22, 0.62, 1], ease: 'easeOut' }}
                  style={{
                    transformOrigin: '50% 0%',
                    background: theme.beamTint,
                  }}
                  className="absolute left-1/2 -translate-x-1/2 top-0 w-[68vw] max-w-[820px] h-[88vh] blur-2xl"
                />

                {/* Expanding silver lunar ripple around center stage */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.45 }}
                  animate={{ opacity: [0, 0.78, 0], scale: [0.45, 1.28, 1.65] }}
                  transition={{ duration: 1.3, times: [0, 0.35, 1], ease: 'easeOut' }}
                  style={{
                    borderColor: theme.ringColor,
                    boxShadow: `0 0 36px ${theme.ringColor}`,
                  }}
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 sm:w-72 sm:h-72 rounded-full border"
                />
              </>
            )}

            {/* Centered Judgment Word Banner */}
            <div className="absolute inset-0 flex items-center justify-center px-4">
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.86, y: 10 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: [0, 1, 1, 0] }
                    : { opacity: [0, 1, 1, 0], scale: [0.86, 1.02, 1, 0.96], y: [10, 0, 0, -6] }
                }
                transition={{ duration: 1.48, times: [0, 0.16, 0.72, 1], ease: [0.16, 1, 0.3, 1] }}
                className={`min-w-[210px] sm:min-w-[260px] px-7 py-4 rounded-xl bg-[#0B1120]/84 border ${theme.borderClass} backdrop-blur-md text-center shadow-[0_18px_52px_rgba(15,23,42,0.82)]`}
              >
                <div
                  className={`text-[11px] font-medium tracking-[0.2em] ${theme.kickerClass}`}
                >
                  {active.casterName} · 冷月長明判定
                </div>
                <div
                  className={`mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-[0.18em] ${theme.wordClass}`}
                  style={{
                    textShadow: '0 0 24px rgba(226,232,240,0.68)',
                  }}
                >
                  {theme.word}
                </div>
                <div className="mt-1.5 font-mono-num text-xs text-[#CBD5E1] whitespace-nowrap">
                  {active.detail}
                </div>
              </motion.div>
            </div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
  );
};
