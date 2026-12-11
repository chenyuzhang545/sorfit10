import React, { useCallback, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { BattleFormat } from '../types/game';
import { playBattleEntryTransitionSound } from '../utils/sound';

export interface BattleEntryFighterPreview {
  id: string;
  name: string;
  title: string;
  characterClass: string;
  portraitUrl: string;
  accentColor: string;
  slot: number;
}

interface BattleEntryTransitionProps {
  format: BattleFormat;
  leftFighters: BattleEntryFighterPreview[];
  rightFighters: BattleEntryFighterPreview[];
  modeLabel: string;
  stageTitle: string;
  climateHeadline: string;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
}

const EASE_CINEMATIC: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const BattleEntryTransition: React.FC<BattleEntryTransitionProps> = ({
  format,
  leftFighters,
  rightFighters,
  modeLabel,
  stageTitle,
  climateHeadline,
  speedMultiplier = 1,
  onComplete,
}) => {
  const reducedMotion = useReducedMotion() ?? false;
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    completedRef.current = false;
    playBattleEntryTransitionSound();

    const baseDurationMs = reducedMotion ? 800 : 2150;
    const durationMs = speedMultiplier === 2 ? Math.round(baseDurationMs / 2) : baseDurationMs;
    const timer = window.setTimeout(triggerComplete, durationMs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [reducedMotion, speedMultiplier, triggerComplete]);

  const isTwoVTwo = format === '2v2';

  return (
    <motion.div
      role="status"
      aria-live="assertive"
      aria-label={`${stageTitle} 開戰過場動畫`}
      onClick={triggerComplete}
      initial={{ opacity: 0 }}
      animate={{
        opacity: 1,
        transition: { duration: reducedMotion ? 0.18 : 0.24, ease: EASE_CINEMATIC },
      }}
      exit={{
        opacity: 0,
        transition: {
          duration: reducedMotion ? 0.2 : 0.56,
          delay: reducedMotion ? 0 : 0.08,
          ease: EASE_CINEMATIC,
        },
      }}
      className="fixed inset-0 z-[65] flex flex-col items-center justify-between overflow-hidden bg-[#05070B] cursor-pointer select-none px-4 sm:px-8 py-6 sm:py-10 phone-landscape:py-3"
    >
      {/* Cinema Letterbox Bars */}
      {!reducedMotion && (
        <>
          <motion.div
            aria-hidden="true"
            initial={{ y: '-100%', opacity: 0.7 }}
            animate={{
              y: '0%',
              opacity: 1,
              transition: { duration: 0.38, ease: EASE_CINEMATIC },
            }}
            exit={{
              y: '-100%',
              opacity: 0,
              transition: { duration: 0.48, ease: EASE_CINEMATIC },
            }}
            className="pointer-events-none absolute top-0 inset-x-0 h-7 sm:h-11 phone-landscape:h-5 bg-[#020306] border-b border-white/10 z-20"
          />
          <motion.div
            aria-hidden="true"
            initial={{ y: '100%', opacity: 0.7 }}
            animate={{
              y: '0%',
              opacity: 1,
              transition: { duration: 0.38, ease: EASE_CINEMATIC },
            }}
            exit={{
              y: '100%',
              opacity: 0,
              transition: { duration: 0.48, ease: EASE_CINEMATIC },
            }}
            className="pointer-events-none absolute bottom-0 inset-x-0 h-7 sm:h-11 phone-landscape:h-5 bg-[#020306] border-t border-white/10 z-20"
          />
        </>
      )}

      {/* Atmospheric Dual-Hue Backdrop Glow */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{
          opacity: 1,
          transition: { duration: reducedMotion ? 0.2 : 0.6, ease: EASE_CINEMATIC },
        }}
        exit={{
          opacity: 0,
          scale: reducedMotion ? 1 : 1.06,
          transition: { duration: reducedMotion ? 0.2 : 0.5, ease: EASE_CINEMATIC },
        }}
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 22% 52%, rgba(37, 99, 235, 0.24) 0%, transparent 46%), radial-gradient(circle at 78% 52%, rgba(220, 38, 38, 0.24) 0%, transparent 46%), radial-gradient(circle at 50% 50%, rgba(212, 168, 83, 0.14) 0%, rgba(5, 7, 11, 0.96) 68%)',
        }}
      />

      {/* Central Diagonal Blade Clash SVG Overlay */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.3 } }}
          exit={{
            opacity: 0,
            scale: 1.12,
            transition: { duration: 0.45, ease: EASE_CINEMATIC },
          }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <svg
            viewBox="0 0 800 420"
            className="w-[min(820px,96vw)] h-[min(420px,62vh)] opacity-85"
          >
            {/* Left Cobalt Blade Slash */}
            <motion.path
              d="M 110 72 L 430 230"
              fill="none"
              stroke="#60A5FA"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.95 }}
              animate={{ pathLength: 1, opacity: [0.95, 0.75, 0.22] }}
              transition={{ duration: 0.48, delay: 0.14, ease: EASE_CINEMATIC }}
            />
            {/* Right Crimson Blade Slash */}
            <motion.path
              d="M 690 72 L 370 230"
              fill="none"
              stroke="#F87171"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.95 }}
              animate={{ pathLength: 1, opacity: [0.95, 0.75, 0.22] }}
              transition={{ duration: 0.48, delay: 0.18, ease: EASE_CINEMATIC }}
            />
            {/* Golden Astrolabe Ring */}
            <motion.circle
              cx="400"
              cy="210"
              r="96"
              fill="none"
              stroke="#D4A853"
              strokeWidth="1.4"
              strokeDasharray="8 7"
              initial={{ scale: 0.55, opacity: 0, rotate: -30 }}
              animate={{ scale: 1, opacity: [0, 0.8, 0.55], rotate: 35 }}
              transition={{ duration: 1.6, delay: 0.16, ease: EASE_CINEMATIC }}
              style={{ transformOrigin: '400px 210px' }}
            />
            {/* Center Impact Halo */}
            <motion.circle
              cx="400"
              cy="210"
              r="72"
              fill="none"
              stroke="#FDE68A"
              strokeWidth="2.5"
              initial={{ scale: 0.45, opacity: 0.95 }}
              animate={{ scale: 1.75, opacity: 0 }}
              transition={{ duration: 1.05, delay: 0.28, ease: 'easeOut' }}
              style={{ transformOrigin: '400px 210px' }}
            />
          </svg>
        </motion.div>
      )}

      {/* Top Ceremonial Header */}
      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: { duration: reducedMotion ? 0.2 : 0.45, delay: 0.08, ease: EASE_CINEMATIC },
        }}
        exit={{
          opacity: 0,
          y: reducedMotion ? 0 : -18,
          transition: { duration: reducedMotion ? 0.2 : 0.36, ease: EASE_CINEMATIC },
        }}
        className="relative z-10 pt-5 sm:pt-8 phone-landscape:pt-3 text-center max-w-3xl w-full space-y-1.5 phone-landscape:space-y-0.5"
      >
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold tracking-widest text-[#CBD5E1]">
          <span className="text-[#F5C563]">{modeLabel}</span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span>{isTwoVTwo ? '二對二團隊決鬥' : '一對一單挑決鬥'}</span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span>初始天象：{climateHeadline}</span>
        </div>
        <h2 className="font-display text-xl sm:text-3xl phone-landscape:text-lg font-black tracking-wide text-[#F4F1EA]">
          {stageTitle}
        </h2>
      </motion.div>

      {/* Center Duel Showcase: Left Wing vs Center VS vs Right Wing */}
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] phone-landscape:grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-6 phone-landscape:gap-3 my-auto py-2">
        {/* Left Team Wing */}
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: '-14vw' }}
          animate={{
            opacity: 1,
            x: 0,
            transition: { duration: reducedMotion ? 0.2 : 0.56, delay: 0.1, ease: EASE_CINEMATIC },
          }}
          exit={{
            opacity: 0,
            x: reducedMotion ? 0 : '-16vw',
            transition: { duration: reducedMotion ? 0.2 : 0.44, ease: EASE_CINEMATIC },
          }}
          className="flex flex-col items-center md:items-end phone-landscape:items-end gap-2.5 phone-landscape:gap-1.5"
        >
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.2em] text-[#93C5FD]">
            左方出戰陣容
          </span>
          <div className="flex items-stretch justify-center md:justify-end gap-3 sm:gap-4 phone-landscape:gap-2">
            {leftFighters.map((fighter) => (
              <div key={fighter.id} className="flex flex-col items-center text-center">
                <div
                  className={`relative overflow-hidden rounded-xl border bg-[#0B0F17] shadow-[0_14px_34px_rgba(37,99,235,0.22)] ${
                    isTwoVTwo
                      ? 'w-24 h-32 sm:w-32 sm:h-44 phone-landscape:w-20 phone-landscape:h-28'
                      : 'w-32 h-44 sm:w-44 sm:h-60 phone-landscape:w-24 phone-landscape:h-32'
                  }`}
                  style={{ borderColor: `${fighter.accentColor}88` }}
                >
                  <img
                    src={fighter.portraitUrl}
                    alt={fighter.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#050811]/90 via-[#050811]/35 to-transparent"
                  />
                  <div className="absolute inset-x-1.5 bottom-1.5 text-center">
                    <div className="font-display text-xs sm:text-sm phone-landscape:text-[11px] font-black text-[#F4F1EA] truncate drop-shadow">
                      {fighter.name}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-[10px] sm:text-[11px] text-[#94A3B8] whitespace-nowrap">
                  {isTwoVTwo && (
                    <>
                      <span className="text-[#93C5FD] font-semibold">
                        {fighter.slot === 0 ? '先鋒' : '副將'}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{fighter.characterClass}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Center VS Crest */}
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72 }}
          animate={{
            opacity: 1,
            scale: 1,
            transition: { duration: reducedMotion ? 0.2 : 0.48, delay: 0.22, ease: EASE_CINEMATIC },
          }}
          exit={{
            opacity: 0,
            scale: reducedMotion ? 1 : 1.15,
            transition: { duration: reducedMotion ? 0.2 : 0.4, ease: EASE_CINEMATIC },
          }}
          className="flex flex-col items-center justify-center px-2 sm:px-4 phone-landscape:px-2"
        >
          <div className="font-display font-black italic tracking-[0.12em] leading-none text-4xl sm:text-6xl phone-landscape:text-3xl text-transparent bg-clip-text bg-gradient-to-b from-[#FEF9C3] via-[#F5C563] to-[#B45309] drop-shadow-[0_8px_28px_rgba(245,197,99,0.5)]">
            VS
          </div>
          <span className="mt-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.26em] text-[#FDE68A]/90 whitespace-nowrap">
            劍拔弩張
          </span>
        </motion.div>

        {/* Right Team Wing */}
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: '14vw' }}
          animate={{
            opacity: 1,
            x: 0,
            transition: { duration: reducedMotion ? 0.2 : 0.56, delay: 0.1, ease: EASE_CINEMATIC },
          }}
          exit={{
            opacity: 0,
            x: reducedMotion ? 0 : '16vw',
            transition: { duration: reducedMotion ? 0.2 : 0.44, ease: EASE_CINEMATIC },
          }}
          className="flex flex-col items-center md:items-start phone-landscape:items-start gap-2.5 phone-landscape:gap-1.5"
        >
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.2em] text-[#FCA5A5]">
            右方迎戰陣容
          </span>
          <div className="flex items-stretch justify-center md:justify-start gap-3 sm:gap-4 phone-landscape:gap-2">
            {rightFighters.map((fighter) => (
              <div key={fighter.id} className="flex flex-col items-center text-center">
                <div
                  className={`relative overflow-hidden rounded-xl border bg-[#0B0F17] shadow-[0_14px_34px_rgba(220,38,38,0.22)] ${
                    isTwoVTwo
                      ? 'w-24 h-32 sm:w-32 sm:h-44 phone-landscape:w-20 phone-landscape:h-28'
                      : 'w-32 h-44 sm:w-44 sm:h-60 phone-landscape:w-24 phone-landscape:h-32'
                  }`}
                  style={{ borderColor: `${fighter.accentColor}88` }}
                >
                  <img
                    src={fighter.portraitUrl}
                    alt={fighter.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#050811]/90 via-[#050811]/35 to-transparent"
                  />
                  <div className="absolute inset-x-1.5 bottom-1.5 text-center">
                    <div className="font-display text-xs sm:text-sm phone-landscape:text-[11px] font-black text-[#F4F1EA] truncate drop-shadow">
                      {fighter.name}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-[10px] sm:text-[11px] text-[#94A3B8] whitespace-nowrap">
                  {isTwoVTwo && (
                    <>
                      <span className="text-[#FCA5A5] font-semibold">
                        {fighter.slot === 0 ? '先鋒' : '副將'}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{fighter.characterClass}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Bottom Ceremonial Rule & Skip Hint */}
      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: { duration: reducedMotion ? 0.2 : 0.42, delay: 0.34, ease: EASE_CINEMATIC },
        }}
        exit={{
          opacity: 0,
          y: reducedMotion ? 0 : 12,
          transition: { duration: reducedMotion ? 0.2 : 0.3, ease: EASE_CINEMATIC },
        }}
        className="relative z-10 pb-4 sm:pb-6 phone-landscape:pb-2 flex flex-col items-center gap-2 text-center"
      >
        <div
          aria-hidden="true"
          className="h-[1px] w-56 sm:w-80"
          style={{
            background: 'linear-gradient(90deg, transparent, #F5C563, transparent)',
          }}
        />
        <span className="text-[11px] tracking-wider text-[#94A3B8] opacity-75">
          點擊畫面或按 ESC 立即進入戰前準備
        </span>
      </motion.div>
    </motion.div>
  );
};
