import React, { useCallback, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { playAdventureDefeatSound, playAdventureVictoryFanfare } from '../utils/sound';

export type AdventureOutcomeType = 'VICTORY' | 'DEFEAT';

interface AdventureOutcomeTransitionProps {
  outcome: AdventureOutcomeType;
  clearedStages: number;
  totalStages: number;
  failuresCount?: number;
  totalRounds: number;
  failedStageName?: string;
  abortedMidBattle?: boolean;
  onComplete: () => void;
}

const EASE_CINEMATIC: [number, number, number, number] = [0.22, 1, 0.36, 1];

const VICTORY_SPARKS = [
  { x: '-36vw', y: '24vh', delay: 0.12, size: 6 },
  { x: '-26vw', y: '32vh', delay: 0.24, size: 5 },
  { x: '-18vw', y: '18vh', delay: 0.18, size: 7 },
  { x: '-8vw', y: '28vh', delay: 0.32, size: 4 },
  { x: '10vw', y: '26vh', delay: 0.16, size: 6 },
  { x: '20vw', y: '34vh', delay: 0.3, size: 5 },
  { x: '30vw', y: '20vh', delay: 0.22, size: 7 },
  { x: '38vw', y: '30vh', delay: 0.38, size: 4 },
  { x: '-30vw', y: '8vh', delay: 0.42, size: 5 },
  { x: '27vw', y: '10vh', delay: 0.46, size: 5 },
];

const DEFEAT_ASHES = [
  { x: '-34vw', y: '-22vh', delay: 0.12, size: 5 },
  { x: '-22vw', y: '-30vh', delay: 0.26, size: 4 },
  { x: '-12vw', y: '-18vh', delay: 0.18, size: 6 },
  { x: '6vw', y: '-28vh', delay: 0.3, size: 5 },
  { x: '18vw', y: '-20vh', delay: 0.14, size: 4 },
  { x: '28vw', y: '-32vh', delay: 0.36, size: 6 },
  { x: '-28vw', y: '-8vh', delay: 0.44, size: 4 },
  { x: '34vw', y: '-12vh', delay: 0.4, size: 5 },
];

export const AdventureOutcomeTransition: React.FC<AdventureOutcomeTransitionProps> = ({
  outcome,
  clearedStages,
  totalStages,
  failuresCount = 0,
  totalRounds,
  failedStageName,
  abortedMidBattle,
  onComplete,
}) => {
  const reducedMotion = useReducedMotion() ?? false;
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const isVictory = outcome === 'VICTORY';

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    completedRef.current = false;
    if (isVictory) {
      playAdventureVictoryFanfare();
    } else {
      playAdventureDefeatSound();
    }

    const durationMs = reducedMotion ? 950 : isVictory ? 2850 : 2650;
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
  }, [isVictory, reducedMotion, triggerComplete]);

  return (
    <motion.div
      role="status"
      aria-live="assertive"
      aria-label={isVictory ? '冒險模式全數通關勝利動畫' : '冒險模式挑戰止步過場動畫'}
      onClick={triggerComplete}
      initial={{ opacity: 0 }}
      animate={{
        opacity: 1,
        transition: { duration: reducedMotion ? 0.22 : 0.34, ease: EASE_CINEMATIC },
      }}
      exit={{
        opacity: 0,
        transition: {
          duration: reducedMotion ? 0.22 : 0.68,
          delay: reducedMotion ? 0 : 0.06,
          ease: EASE_CINEMATIC,
        },
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#05070B] cursor-pointer select-none px-6"
    >
      {/* Top & Bottom Cinema Letterbox Bars (Enter glide-in, Exit glide-out) */}
      {!reducedMotion && (
        <>
          <motion.div
            aria-hidden="true"
            initial={{ y: '-100%', opacity: 0.6 }}
            animate={{
              y: '0%',
              opacity: 1,
              transition: { duration: 0.45, ease: EASE_CINEMATIC },
            }}
            exit={{
              y: '-100%',
              opacity: 0,
              transition: { duration: 0.52, ease: EASE_CINEMATIC },
            }}
            className="pointer-events-none absolute top-0 inset-x-0 h-8 sm:h-12 bg-[#020306] border-b border-white/8 z-20"
          />
          <motion.div
            aria-hidden="true"
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{
              y: '0%',
              opacity: 1,
              transition: { duration: 0.45, ease: EASE_CINEMATIC },
            }}
            exit={{
              y: '100%',
              opacity: 0,
              transition: { duration: 0.52, ease: EASE_CINEMATIC },
            }}
            className="pointer-events-none absolute bottom-0 inset-x-0 h-8 sm:h-12 bg-[#020306] border-t border-white/8 z-20"
          />
        </>
      )}

      {/* Background Plane: Atmospheric Radial Wash (Slow Depth Parallax) */}
      <motion.div
        aria-hidden="true"
        initial={
          reducedMotion
            ? { opacity: 0.7 }
            : isVictory
              ? { opacity: 0, scale: 0.78, y: 24 }
              : { opacity: 0, scale: 1.12, y: -18 }
        }
        animate={
          reducedMotion
            ? { opacity: 0.78 }
            : isVictory
              ? { opacity: [0, 0.96, 0.84], scale: [0.78, 1.06, 1], y: 0 }
              : { opacity: [0, 0.92, 0.76], scale: [1.12, 1.02, 0.98], y: 0 }
        }
        exit={
          reducedMotion
            ? { opacity: 0, transition: { duration: 0.2 } }
            : isVictory
              ? {
                  opacity: 0,
                  scale: 1.16,
                  y: -26,
                  transition: { duration: 0.62, ease: EASE_CINEMATIC },
                }
              : {
                  opacity: 0,
                  scale: 0.92,
                  y: 26,
                  transition: { duration: 0.62, ease: EASE_CINEMATIC },
                }
        }
        transition={{ duration: reducedMotion ? 0.22 : 1.45, ease: EASE_CINEMATIC }}
        className="pointer-events-none absolute inset-0"
        style={{
          background: isVictory
            ? 'radial-gradient(circle at 50% 48%, rgba(212, 168, 83, 0.34) 0%, rgba(245, 197, 99, 0.13) 34%, rgba(5, 7, 11, 0.96) 75%)'
            : 'radial-gradient(circle at 50% 48%, rgba(200, 62, 55, 0.32) 0%, rgba(127, 29, 29, 0.15) 35%, rgba(5, 7, 11, 0.97) 75%)',
        }}
      />

      {/* Subtle Vignette Frame */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.45 } }}
        exit={{ opacity: 0, transition: { duration: 0.55, ease: EASE_CINEMATIC } }}
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow: isVictory
            ? 'inset 0 0 140px rgba(212, 168, 83, 0.20)'
            : 'inset 0 0 160px rgba(153, 27, 27, 0.26)',
        }}
      />

      {/* Particle Layer (GPU-composited transform + opacity only) */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          exit={{
            opacity: 0,
            y: isVictory ? -40 : 40,
            transition: { duration: 0.48, ease: EASE_CINEMATIC },
          }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          {isVictory
            ? VICTORY_SPARKS.map((spark, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: spark.x, y: spark.y, opacity: 0, scale: 0.4, rotate: 45 }}
                  animate={{
                    x: spark.x,
                    y: `calc(${spark.y} - 26vh)`,
                    opacity: [0, 0.95, 0],
                    scale: [0.4, 1.1, 0.3],
                  }}
                  transition={{
                    duration: 1.95,
                    delay: spark.delay,
                    ease: EASE_CINEMATIC,
                  }}
                  className="absolute bg-[#FDE68A]"
                  style={{
                    width: `${spark.size}px`,
                    height: `${spark.size}px`,
                    boxShadow: '0 0 12px rgba(250, 204, 21, 0.85)',
                  }}
                />
              ))
            : DEFEAT_ASHES.map((ash, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: ash.x, y: ash.y, opacity: 0, scale: 0.8 }}
                  animate={{
                    x: `calc(${ash.x} + 3vw)`,
                    y: `calc(${ash.y} + 30vh)`,
                    opacity: [0, 0.75, 0],
                    scale: [0.8, 0.5, 0.2],
                  }}
                  transition={{
                    duration: 2.05,
                    delay: ash.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute rounded-full bg-[#FCA5A5]/70"
                  style={{
                    width: `${ash.size}px`,
                    height: `${ash.size}px`,
                    boxShadow: '0 0 10px rgba(239, 68, 68, 0.65)',
                  }}
                />
              ))}
        </motion.div>
      )}

      {/* Midground Plane: Center Emblem SVG Choreography (Medium Parallax Layer) */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, y: isVictory ? 28 : -22, scale: isVictory ? 0.9 : 1.06 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            transition: { duration: 0.72, delay: 0.05, ease: EASE_CINEMATIC },
          }}
          exit={{
            opacity: 0,
            y: isVictory ? -36 : 32,
            scale: isVictory ? 1.12 : 0.92,
            transition: { duration: 0.54, ease: EASE_CINEMATIC },
          }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          {isVictory ? (
            <svg viewBox="0 0 420 420" className="w-[min(420px,86vw)] h-[min(420px,86vw)] opacity-85">
              {/* Outer Astrolabe Ring */}
              <motion.circle
                cx="210"
                cy="210"
                r="172"
                fill="none"
                stroke="#D4A853"
                strokeWidth="1.5"
                strokeDasharray="10 8"
                initial={{ scale: 0.6, opacity: 0, rotate: -35 }}
                animate={{ scale: 1, opacity: [0, 0.75, 0.55], rotate: 45 }}
                transition={{ duration: 2.2, ease: EASE_CINEMATIC }}
                style={{ transformOrigin: '210px 210px' }}
              />
              {/* Expanding Shockwave Halo */}
              <motion.circle
                cx="210"
                cy="210"
                r="138"
                fill="none"
                stroke="#FDE68A"
                strokeWidth="2.5"
                initial={{ scale: 0.4, opacity: 0.95 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 1.35, delay: 0.14, ease: 'easeOut' }}
                style={{ transformOrigin: '210px 210px' }}
              />
              {/* Inner Sacred Compass Ring */}
              <motion.circle
                cx="210"
                cy="210"
                r="128"
                fill="none"
                stroke="rgba(253, 230, 138, 0.45)"
                strokeWidth="1"
                initial={{ scale: 1.15, opacity: 0, rotate: 25 }}
                animate={{ scale: 1, opacity: 0.6, rotate: -25 }}
                transition={{ duration: 2.1, ease: EASE_CINEMATIC }}
                style={{ transformOrigin: '210px 210px' }}
              />
              {/* Vertical Starlight Axis */}
              <motion.line
                x1="210"
                y1="26"
                x2="210"
                y2="394"
                stroke="rgba(250, 204, 21, 0.35)"
                strokeWidth="1.2"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: [0, 0.85, 0.35] }}
                transition={{ duration: 0.9, delay: 0.1, ease: EASE_CINEMATIC }}
              />
            </svg>
          ) : (
            <svg viewBox="0 0 520 320" className="w-[min(560px,92vw)] h-[min(340px,56vw)] opacity-85">
              {/* Twin Diagonal Crimson Blade Slashes */}
              <motion.path
                d="M 55 48 L 465 272"
                fill="none"
                stroke="#C83E37"
                strokeWidth="10"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.95 }}
                animate={{ pathLength: 1, opacity: [0.95, 0.55, 0.25] }}
                transition={{ duration: 0.52, delay: 0.08, ease: EASE_CINEMATIC }}
              />
              <motion.path
                d="M 55 48 L 465 272"
                fill="none"
                stroke="#FECACA"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: 1, opacity: [1, 0.7, 0] }}
                transition={{ duration: 0.45, delay: 0.08, ease: EASE_CINEMATIC }}
              />
              <motion.path
                d="M 465 48 L 55 272"
                fill="none"
                stroke="#991B1B"
                strokeWidth="10"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.95 }}
                animate={{ pathLength: 1, opacity: [0.95, 0.55, 0.25] }}
                transition={{ duration: 0.52, delay: 0.22, ease: EASE_CINEMATIC }}
              />
              <motion.path
                d="M 465 48 L 55 272"
                fill="none"
                stroke="#FCA5A5"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: 1, opacity: [1, 0.7, 0] }}
                transition={{ duration: 0.45, delay: 0.22, ease: EASE_CINEMATIC }}
              />
              {/* Fractured Emblem Ring */}
              <motion.circle
                cx="260"
                cy="160"
                r="116"
                fill="none"
                stroke="rgba(248, 113, 113, 0.38)"
                strokeWidth="1.5"
                strokeDasharray="24 14"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1.05, opacity: [0, 0.7, 0.38] }}
                transition={{ duration: 1.2, delay: 0.24, ease: 'easeOut' }}
                style={{ transformOrigin: '260px 160px' }}
              />
            </svg>
          )}
        </motion.div>
      )}

      {/* Foreground Plane: Hero Title Block (Fastest Directional Sliding Parallax) */}
      <motion.div
        initial={
          reducedMotion
            ? { opacity: 0 }
            : { opacity: 0, y: isVictory ? 34 : -26, scale: 0.97 }
        }
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: reducedMotion ? 0.22 : 0.62, delay: reducedMotion ? 0 : 0.1, ease: EASE_CINEMATIC },
        }}
        exit={
          reducedMotion
            ? { opacity: 0, transition: { duration: 0.2 } }
            : {
                opacity: 0,
                y: isVictory ? -48 : 42,
                scale: isVictory ? 1.03 : 0.96,
                transition: { duration: 0.46, ease: EASE_CINEMATIC },
              }
        }
        className="relative z-10 max-w-2xl w-full flex flex-col items-center text-center"
      >
        {/* Clean Unboxed Kicker (Zero-Pill Discipline) */}
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: reducedMotion ? 0 : 0.18, ease: EASE_CINEMATIC }}
          className={`text-xs sm:text-sm font-semibold tracking-[0.28em] ${
            isVictory ? 'text-[#FDE68A]' : 'text-[#FCA5A5]'
          }`}
        >
          {isVictory
            ? '冒險征途 · 全數制霸'
            : abortedMidBattle
              ? '中途退出戰役 · 征途止步'
              : '冒險挑戰 · 試煉終止'}
        </motion.div>

        {/* Top Hairline Rule */}
        <motion.div
          aria-hidden="true"
          initial={reducedMotion ? { scaleX: 1, opacity: 0.7 } : { scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 0.85 }}
          transition={{ duration: 0.58, delay: reducedMotion ? 0 : 0.22, ease: EASE_CINEMATIC }}
          className="mt-4 h-[1px] w-64 sm:w-80 origin-center"
          style={{
            background: isVictory
              ? 'linear-gradient(90deg, transparent, #F5C563, transparent)'
              : 'linear-gradient(90deg, transparent, #EF4444, transparent)',
          }}
        />

        {/* Monumental Display Heading */}
        <motion.h1
          initial={
            reducedMotion
              ? { opacity: 0 }
              : isVictory
                ? { opacity: 0, scale: 0.88, y: 16 }
                : { opacity: 0, scale: 1.1, y: -10 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.56, delay: reducedMotion ? 0 : 0.26, ease: EASE_CINEMATIC }}
          className={`mt-4 font-display font-black tracking-[0.18em] leading-none text-5xl sm:text-7xl ${
            isVictory
              ? 'text-transparent bg-clip-text bg-gradient-to-b from-[#FEF9C3] via-[#F5C563] to-[#B45309] drop-shadow-[0_10px_36px_rgba(245,197,99,0.45)]'
              : 'text-transparent bg-clip-text bg-gradient-to-b from-[#FEE2E2] via-[#EF4444] to-[#7F1D1D] drop-shadow-[0_10px_36px_rgba(200,62,55,0.45)]'
          }`}
        >
          {isVictory ? 'VICTORY' : 'DEFEAT'}
        </motion.h1>

        {/* Chinese Sub-headline */}
        <motion.p
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: reducedMotion ? 0 : 0.44, ease: EASE_CINEMATIC }}
          className="mt-3 font-display text-lg sm:text-2xl font-bold text-[#F4F1EA] tracking-wide"
        >
          {isVictory
            ? `制霸全部 ${totalStages} 關 · 傳奇劍士凱旋`
            : `止步於「${failedStageName ?? '試煉戰場'}」`}
        </motion.p>

        {/* Bottom Hairline Rule */}
        <motion.div
          aria-hidden="true"
          initial={reducedMotion ? { scaleX: 1, opacity: 0.7 } : { scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 0.85 }}
          transition={{ duration: 0.58, delay: reducedMotion ? 0 : 0.34, ease: EASE_CINEMATIC }}
          className="mt-5 h-[1px] w-64 sm:w-80 origin-center"
          style={{
            background: isVictory
              ? 'linear-gradient(90deg, transparent, #F5C563, transparent)'
              : 'linear-gradient(90deg, transparent, #EF4444, transparent)',
          }}
        />

        {/* Tabular Summary Metadata */}
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.44, delay: reducedMotion ? 0 : 0.58, ease: EASE_CINEMATIC }}
          className="mt-4 flex items-center gap-3 text-xs sm:text-sm font-mono-num tabular-nums text-[#CBD5E1]"
        >
          <span>
            通關 {clearedStages}/{totalStages} 關
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span>失敗 {failuresCount} 次</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span>累計 {totalRounds} 回合</span>
        </motion.div>
      </motion.div>

      {/* Subtle Skip Hint */}
      <motion.span
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 0.65, y: 0 }}
        exit={{ opacity: 0, y: 8, transition: { duration: 0.25 } }}
        transition={{ duration: 0.4, delay: 0.68 }}
        className="relative z-10 mt-10 text-[11px] tracking-wider text-[#94A3B8]"
      >
        點擊畫面或按 ESC 立即前往結算
      </motion.span>
    </motion.div>
  );
};
