import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { playWaterCurtainSplashSound } from '../utils/sound';

interface WaterCurtainOverlayProps {
  /** Monotonic trigger sequence ID; changes whenever a new full-screen water curtain drop starts */
  triggerSeq: number;
  speedMultiplier?: 1 | 2;
  onHalfway?: () => void;
  onFinished?: () => void;
}

const CURTAIN_TOTAL_MS = 2150;
const CURTAIN_HALFWAY_MS = Math.round(CURTAIN_TOTAL_MS / 2);

interface StreamColumn {
  id: number;
  leftPct: number;
  widthPct: number;
  delaySec: number;
  durationSec: number;
  opacity: number;
  tier: 'bright' | 'azure' | 'deep';
}

const STREAM_COLUMNS: StreamColumn[] = [
  { id: 0, leftPct: -1, widthPct: 8, delaySec: 0.0, durationSec: 1.25, opacity: 0.88, tier: 'bright' },
  { id: 1, leftPct: 5, widthPct: 10, delaySec: 0.04, durationSec: 1.38, opacity: 0.72, tier: 'azure' },
  { id: 2, leftPct: 12, widthPct: 7, delaySec: 0.01, durationSec: 1.18, opacity: 0.92, tier: 'bright' },
  { id: 3, leftPct: 17, widthPct: 11, delaySec: 0.07, durationSec: 1.44, opacity: 0.68, tier: 'deep' },
  { id: 4, leftPct: 24, widthPct: 8, delaySec: 0.02, durationSec: 1.24, opacity: 0.9, tier: 'bright' },
  { id: 5, leftPct: 30, widthPct: 12, delaySec: 0.06, durationSec: 1.4, opacity: 0.76, tier: 'azure' },
  { id: 6, leftPct: 37, widthPct: 7, delaySec: 0.0, durationSec: 1.16, opacity: 0.95, tier: 'bright' },
  { id: 7, leftPct: 42, widthPct: 11, delaySec: 0.08, durationSec: 1.46, opacity: 0.7, tier: 'deep' },
  { id: 8, leftPct: 49, widthPct: 9, delaySec: 0.02, durationSec: 1.22, opacity: 0.94, tier: 'bright' },
  { id: 9, leftPct: 55, widthPct: 12, delaySec: 0.05, durationSec: 1.38, opacity: 0.78, tier: 'azure' },
  { id: 10, leftPct: 62, widthPct: 8, delaySec: 0.01, durationSec: 1.2, opacity: 0.92, tier: 'bright' },
  { id: 11, leftPct: 67, widthPct: 11, delaySec: 0.09, durationSec: 1.48, opacity: 0.7, tier: 'deep' },
  { id: 12, leftPct: 74, widthPct: 8, delaySec: 0.03, durationSec: 1.26, opacity: 0.9, tier: 'bright' },
  { id: 13, leftPct: 80, widthPct: 11, delaySec: 0.06, durationSec: 1.4, opacity: 0.75, tier: 'azure' },
  { id: 14, leftPct: 87, widthPct: 8, delaySec: 0.01, durationSec: 1.22, opacity: 0.92, tier: 'bright' },
  { id: 15, leftPct: 93, widthPct: 9, delaySec: 0.05, durationSec: 1.36, opacity: 0.8, tier: 'azure' },
];

interface WaterDroplet {
  id: number;
  leftPct: number;
  sizePx: number;
  streakHeightPx: number;
  delaySec: number;
  durationSec: number;
  opacity: number;
  driftPx: number;
}

const FALLING_DROPLETS: WaterDroplet[] = Array.from({ length: 52 }, (_, i) => ({
  id: i,
  leftPct: ((i * 29 + 5) % 98) + 1,
  sizePx: 4 + (i % 5) * 2.5,
  streakHeightPx: 22 + (i % 6) * 20,
  delaySec: 0.1 + (i % 10) * 0.075,
  durationSec: 0.85 + (i % 5) * 0.16,
  opacity: 0.62 + (i % 4) * 0.1,
  driftPx: ((i % 2 === 0 ? 1 : -1) * (6 + (i % 4) * 5)),
}));

interface BottomSpray {
  id: number;
  leftPct: number;
  widthPx: number;
  heightPx: number;
  delaySec: number;
  rotateDeg: number;
  scalePeak: number;
}

const BOTTOM_SPRAYS: BottomSpray[] = [
  { id: 0, leftPct: 2, widthPx: 290, heightPx: 260, delaySec: 0.34, rotateDeg: -14, scalePeak: 1.38 },
  { id: 1, leftPct: 12, widthPx: 340, heightPx: 310, delaySec: 0.3, rotateDeg: 8, scalePeak: 1.45 },
  { id: 2, leftPct: 24, widthPx: 380, heightPx: 350, delaySec: 0.27, rotateDeg: -6, scalePeak: 1.52 },
  { id: 3, leftPct: 36, widthPx: 420, heightPx: 390, delaySec: 0.25, rotateDeg: 5, scalePeak: 1.58 },
  { id: 4, leftPct: 49, widthPx: 460, heightPx: 410, delaySec: 0.24, rotateDeg: -3, scalePeak: 1.62 },
  { id: 5, leftPct: 62, widthPx: 410, heightPx: 380, delaySec: 0.26, rotateDeg: 7, scalePeak: 1.55 },
  { id: 6, leftPct: 75, widthPx: 370, heightPx: 340, delaySec: 0.28, rotateDeg: -9, scalePeak: 1.48 },
  { id: 7, leftPct: 87, widthPx: 330, heightPx: 300, delaySec: 0.31, rotateDeg: 11, scalePeak: 1.42 },
  { id: 8, leftPct: 97, widthPx: 280, heightPx: 250, delaySec: 0.35, rotateDeg: 15, scalePeak: 1.36 },
];

interface FlyingFoamOrb {
  id: number;
  leftPct: number;
  sizePx: number;
  peakYVh: number;
  driftX: number;
  delaySec: number;
}

const FLYING_FOAM_ORBS: FlyingFoamOrb[] = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  leftPct: 4 + ((i * 17) % 92),
  sizePx: 8 + (i % 5) * 6,
  peakYVh: 22 + (i % 6) * 9,
  driftX: (i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 18),
  delaySec: 0.28 + (i % 6) * 0.045,
}));

export const WaterCurtainOverlay: React.FC<WaterCurtainOverlayProps> = ({
  triggerSeq,
  speedMultiplier = 1,
  onHalfway,
  onFinished,
}) => {
  const [activeSeq, setActiveSeq] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const onHalfwayRef = useRef(onHalfway);
  const onFinishedRef = useRef(onFinished);
  onHalfwayRef.current = onHalfway;
  onFinishedRef.current = onFinished;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    if (triggerSeq <= 0) return;
    setActiveSeq(triggerSeq);
    playWaterCurtainSplashSound();

    const baseDuration = reducedMotion ? 700 : CURTAIN_TOTAL_MS;
    const baseHalfway = reducedMotion ? 350 : CURTAIN_HALFWAY_MS;
    const duration = speedMultiplier === 2 ? Math.round(baseDuration / 2) : baseDuration;
    const halfwayDelay = speedMultiplier === 2 ? Math.round(baseHalfway / 2) : baseHalfway;
    const halfwayTimer = window.setTimeout(() => {
      onHalfwayRef.current?.();
    }, halfwayDelay);
    const timer = window.setTimeout(() => {
      setActiveSeq((cur) => (cur === triggerSeq ? 0 : cur));
      onFinishedRef.current?.();
    }, duration);

    return () => {
      window.clearTimeout(halfwayTimer);
      window.clearTimeout(timer);
    };
  }, [triggerSeq, reducedMotion, speedMultiplier]);

  return (
    <AnimatePresence>
      {activeSeq > 0 && (
        <motion.div
          key={activeSeq}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          aria-hidden="true"
          className="fixed inset-0 z-[98] pointer-events-none overflow-hidden select-none"
        >
          {reducedMotion ? (
            <motion.div
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.68, ease: 'easeOut' }}
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(224,242,254,0.92) 0%, rgba(56,189,248,0.7) 50%, rgba(14,165,233,0.45) 100%)',
              }}
            />
          ) : (
            <>
              {/* 1. Ambient Surging Turquoise Mist & Screen-Wide Cool Sheen */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.92, 0.62, 0] }}
                transition={{ duration: 1.95, times: [0, 0.24, 0.56, 1], ease: 'easeOut' }}
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(224,242,254,0.72) 0%, rgba(56,189,248,0.48) 45%, rgba(14,165,233,0.58) 78%, rgba(255,255,255,0.78) 100%)',
                }}
              />

              {/* 2. Primary Colossal Leading Waterfall Curtain Sheet (Covers 100% of screen right at ~0.42s) */}
              <motion.div
                initial={{ y: '-128%' }}
                animate={{ y: ['-128%', '-8%', '124%'] }}
                transition={{
                  duration: 1.38,
                  times: [0, 0.34, 1],
                  ease: [0.18, 0.82, 0.32, 1],
                }}
                className="absolute inset-x-0 top-0 h-[138vh] will-change-transform"
              >
                {/* Dense refracting aquamarine-silver waterfall body */}
                <div
                  className="absolute inset-0 backdrop-blur-[4px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(2,132,199,0) 0%, rgba(14,165,233,0.68) 12%, rgba(56,189,248,0.88) 38%, rgba(186,230,253,0.96) 72%, rgba(255,255,255,0.99) 90%, rgba(255,255,255,0) 100%)',
                  }}
                />

                {/* Dramatic vertical anime caustic light bands */}
                <div
                  className="absolute inset-0 opacity-80"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, rgba(255,255,255,0.52) 0px, rgba(255,255,255,0.52) 5px, rgba(14,165,233,0.12) 5px, rgba(14,165,233,0.12) 22px, rgba(224,242,254,0.65) 22px, rgba(224,242,254,0.65) 31px, transparent 31px, transparent 62px)',
                  }}
                />

                {/* Double-Layered Sculpted Anime Leading Wave-Foam Crest */}
                <svg
                  viewBox="0 0 1440 240"
                  preserveAspectRatio="none"
                  className="absolute bottom-[-36px] left-0 w-full h-36 sm:h-48"
                >
                  <defs>
                    <linearGradient id="li-grand-crest-a" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                      <stop offset="48%" stopColor="#BAE6FD" stopOpacity="0.96" />
                      <stop offset="82%" stopColor="#38BDF8" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0,0 L1440,0 L1440,128 Q1360,224 1265,134 Q1165,238 1060,124 Q950,232 840,138 Q730,240 610,122 Q495,234 385,132 Q275,236 165,126 Q80,210 0,142 Z"
                    fill="url(#li-grand-crest-a)"
                  />
                  <path
                    d="M0,36 Q115,138 235,62 Q360,162 490,68 Q620,174 750,74 Q880,168 1010,64 Q1140,158 1270,70 Q1365,146 1440,56"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="10"
                    strokeOpacity="0.96"
                  />
                  <path
                    d="M0,76 Q140,164 285,96 Q430,184 580,104 Q730,192 880,106 Q1030,186 1180,98 Q1310,166 1440,88"
                    fill="none"
                    stroke="#E0F7FF"
                    strokeWidth="6"
                    strokeOpacity="0.88"
                  />
                </svg>
              </motion.div>

              {/* 3. Secondary Trailing Deep-Azure Torrent Curtain for Layered Deluge Volume */}
              <motion.div
                initial={{ y: '-132%' }}
                animate={{ y: '128%' }}
                transition={{
                  duration: 1.45,
                  delay: 0.14,
                  ease: [0.22, 0.72, 0.36, 1],
                }}
                className="absolute inset-x-0 top-0 h-[126vh] will-change-transform opacity-85"
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(14,165,233,0) 0%, rgba(3,105,161,0.45) 18%, rgba(56,189,248,0.62) 56%, rgba(224,242,254,0.8) 86%, rgba(255,255,255,0) 100%)',
                  }}
                />
              </motion.div>

              {/* 4. 16 High-Speed Vertical Waterfall Torrent Columns Across Full Width */}
              {STREAM_COLUMNS.map((col) => (
                <motion.div
                  key={col.id}
                  initial={{ y: '-122%', opacity: 0 }}
                  animate={{ y: '125%', opacity: [0, col.opacity, col.opacity, 0] }}
                  transition={{
                    duration: col.durationSec,
                    delay: col.delaySec,
                    times: [0, 0.14, 0.72, 1],
                    ease: [0.16, 0.75, 0.35, 1],
                  }}
                  className="absolute top-0 h-[120vh] will-change-transform"
                  style={{
                    left: `${col.leftPct}%`,
                    width: `${col.widthPct}%`,
                    background:
                      col.tier === 'bright'
                        ? 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(224,242,254,0.72) 22%, rgba(255,255,255,0.96) 62%, rgba(186,230,253,0.6) 86%, rgba(255,255,255,0) 100%)'
                        : col.tier === 'azure'
                          ? 'linear-gradient(180deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.58) 20%, rgba(186,230,253,0.82) 58%, rgba(255,255,255,0.62) 84%, rgba(56,189,248,0) 100%)'
                          : 'linear-gradient(180deg, rgba(2,132,199,0) 0%, rgba(3,105,161,0.52) 24%, rgba(56,189,248,0.68) 62%, rgba(186,230,253,0.45) 86%, rgba(2,132,199,0) 100%)',
                  }}
                />
              ))}

              {/* 5. Radiant Aqua-White Impact Flash Burst on Waterfall Landing */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.68, 0] }}
                transition={{ duration: 0.46, delay: 0.32, times: [0, 0.28, 1], ease: 'easeOut' }}
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 88%, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.72) 45%, rgba(14,165,233,0.18) 100%)',
                }}
              />

              {/* 6. Towering Bottom Tidal Surge Wall & Rolling White Mist */}
              <motion.div
                initial={{ opacity: 0, scaleY: 0.25 }}
                animate={{ opacity: [0, 1, 0.82, 0], scaleY: [0.25, 1.32, 1.08, 0.78] }}
                transition={{ duration: 1.32, delay: 0.24, times: [0, 0.24, 0.58, 1], ease: 'easeOut' }}
                className="absolute inset-x-0 bottom-0 h-[44vh] origin-bottom will-change-transform"
                style={{
                  background:
                    'linear-gradient(0deg, rgba(255,255,255,0.98) 0%, rgba(224,242,254,0.88) 28%, rgba(125,211,252,0.54) 58%, rgba(56,189,248,0.16) 82%, rgba(56,189,248,0) 100%)',
                }}
              />

              {/* 7. 9 Colossal Overlapping Bottom Anime Splash Crowns & Curling Wave Plumes */}
              {BOTTOM_SPRAYS.map((spray) => (
                <motion.svg
                  key={spray.id}
                  viewBox="0 0 260 220"
                  initial={{ opacity: 0, y: 110, scale: 0.5 }}
                  animate={{
                    opacity: [0, 1, 0.85, 0],
                    y: [110, -28, -58, 18],
                    scale: [0.5, spray.scalePeak, spray.scalePeak * 1.12, spray.scalePeak * 1.18],
                  }}
                  transition={{
                    duration: 1.24,
                    delay: spray.delaySec,
                    times: [0, 0.24, 0.58, 1],
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute bottom-[-24px] -translate-x-1/2 will-change-transform"
                  style={{
                    left: `${spray.leftPct}%`,
                    width: `${spray.widthPx}px`,
                    height: `${spray.heightPx}px`,
                    rotate: `${spray.rotateDeg}deg`,
                  }}
                >
                  <path
                    d="M10,220 Q36,118 76,46 Q92,102 128,14 Q158,98 188,36 Q226,112 250,220 Z"
                    fill="#7DD3FC"
                    fillOpacity="0.82"
                  />
                  <path
                    d="M28,220 Q58,128 92,64 Q112,118 134,36 Q158,112 184,58 Q214,132 232,220 Z"
                    fill="#E0F7FF"
                    fillOpacity="0.94"
                  />
                  <path
                    d="M52,220 Q82,152 110,98 Q128,142 146,82 Q170,148 208,220 Z"
                    fill="#FFFFFF"
                    fillOpacity="0.98"
                  />
                  {/* Bursting anime foam droplets at plume tips */}
                  <circle cx="62" cy="48" r="7" fill="#FFFFFF" />
                  <circle cx="128" cy="12" r="9" fill="#FFFFFF" />
                  <circle cx="192" cy="36" r="7.5" fill="#E0F2FE" />
                  <circle cx="94" cy="24" r="5" fill="#BAE6FD" />
                  <circle cx="164" cy="20" r="5.5" fill="#FFFFFF" />
                </motion.svg>
              ))}

              {/* 8. Left & Right Inward-Curling Tidal Side Waves */}
              <motion.svg
                viewBox="0 0 260 520"
                initial={{ opacity: 0, x: -120, scale: 0.7 }}
                animate={{ opacity: [0, 0.92, 0.65, 0], x: [-120, 12, 34, -20], scale: [0.7, 1.15, 1.24, 1.1] }}
                transition={{ duration: 1.22, delay: 0.3, times: [0, 0.26, 0.62, 1], ease: 'easeOut' }}
                className="absolute left-0 bottom-0 w-44 sm:w-64 h-[58vh] will-change-transform"
              >
                <path
                  d="M0,520 L0,40 Q140,140 220,250 Q120,290 190,410 Q110,450 240,520 Z"
                  fill="rgba(186,230,253,0.82)"
                />
                <path
                  d="M0,520 L0,110 Q105,190 165,270 Q92,315 148,420 Q88,460 190,520 Z"
                  fill="rgba(255,255,255,0.9)"
                />
              </motion.svg>

              <motion.svg
                viewBox="0 0 260 520"
                initial={{ opacity: 0, x: 120, scale: 0.7 }}
                animate={{ opacity: [0, 0.92, 0.65, 0], x: [120, -12, -34, 20], scale: [0.7, 1.15, 1.24, 1.1] }}
                transition={{ duration: 1.22, delay: 0.3, times: [0, 0.26, 0.62, 1], ease: 'easeOut' }}
                className="absolute right-0 bottom-0 w-44 sm:w-64 h-[58vh] will-change-transform"
              >
                <path
                  d="M260,520 L260,40 Q120,140 40,250 Q140,290 70,410 Q150,450 20,520 Z"
                  fill="rgba(186,230,253,0.82)"
                />
                <path
                  d="M260,520 L260,110 Q155,190 95,270 Q168,315 112,420 Q172,460 70,520 Z"
                  fill="rgba(255,255,255,0.9)"
                />
              </motion.svg>

              {/* 9. Leaping White Foam Orbs Erupting Upward from Bottom Impact */}
              {FLYING_FOAM_ORBS.map((orb) => (
                <motion.div
                  key={orb.id}
                  initial={{ y: '4vh', x: 0, opacity: 0, scale: 0.4 }}
                  animate={{
                    y: ['4vh', `-${orb.peakYVh}vh`, `-${orb.peakYVh * 0.45}vh`],
                    x: [0, orb.driftX * 0.6, orb.driftX],
                    opacity: [0, 0.95, 0],
                    scale: [0.4, 1.2, 0.5],
                  }}
                  transition={{
                    duration: 1.05,
                    delay: orb.delaySec,
                    times: [0, 0.45, 1],
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute bottom-0 rounded-full will-change-transform"
                  style={{
                    left: `${orb.leftPct}%`,
                    width: `${orb.sizePx}px`,
                    height: `${orb.sizePx}px`,
                    background:
                      'radial-gradient(circle at 32% 32%, #FFFFFF 0%, #BAE6FD 62%, rgba(56,189,248,0) 100%)',
                    boxShadow: '0 0 14px rgba(186,230,253,0.95)',
                  }}
                />
              ))}

              {/* 10. 52 Sparkling Falling Water Droplets & Shimmering Glass Trails */}
              {FALLING_DROPLETS.map((d) => (
                <motion.div
                  key={d.id}
                  initial={{ y: '-12vh', x: 0, opacity: 0 }}
                  animate={{ y: '112vh', x: d.driftPx, opacity: [0, d.opacity, d.opacity, 0] }}
                  transition={{
                    duration: d.durationSec,
                    delay: d.delaySec,
                    times: [0, 0.14, 0.78, 1],
                    ease: 'easeIn',
                  }}
                  className="absolute top-0 rounded-full will-change-transform"
                  style={{
                    left: `${d.leftPct}%`,
                    width: `${d.sizePx}px`,
                    height: `${d.streakHeightPx}px`,
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(186,230,253,0.82) 50%, rgba(255,255,255,1) 100%)',
                    boxShadow: '0 0 12px rgba(186,230,253,0.92)',
                  }}
                />
              ))}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
