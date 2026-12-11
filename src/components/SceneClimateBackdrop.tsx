import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CloudLightning,
  CloudRain,
  Flame,
  Moon,
  MoonStar,
  Orbit,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import { SceneClimateState } from '../types/game';
import {
  getClimateHeadline,
  isBlazingSun,
  isDayClimate,
  isEternalNight,
  isFullMoon,
  isMeteorShower,
  isMoonlessNight,
  isNightClimate,
  isRainClimate,
  isStormClimate,
} from '../utils/climate';
import dayBackdrop from '../assets/images/arena_climate_day_1795577432702.jpg';
import blazingSunBackdrop from '../assets/images/arena_climate_blazing_sun_1795577433625.jpg';
import fullMoonBackdrop from '../assets/images/arena_climate_night_fullmoon_1795577435443.jpg';
import stormNightBackdrop from '../assets/images/arena_climate_storm_night_1795577435918.jpg';
import dojoNightBackdrop from '../assets/images/arena_dojo_backdrop_1795431341834.jpg';

interface SceneClimateBackdropProps {
  climate: SceneClimateState;
  suppressBanner?: boolean;
}

interface RainStreakSpec {
  id: number;
  leftPct: number;
  delaySec: number;
  durationSec: number;
  heightPx: number;
  widthPx: number;
  opacity: number;
}

interface WindStreakSpec {
  id: number;
  topPct: number;
  widthPx: number;
  heightPx: number;
  delaySec: number;
  durationSec: number;
  opacity: number;
}

interface FloatingParticleSpec {
  id: number;
  leftPct: number;
  topPct: number;
  sizePx: number;
  delaySec: number;
  durationSec: number;
  opacity: number;
}

interface RippleSpec {
  id: number;
  leftPct: number;
  bottomPct: number;
  sizePx: number;
  delaySec: number;
  durationSec: number;
}

function selectBackdropVisual(climate: SceneClimateState): {
  key: string;
  src: string;
  imageOpacity: number;
  overlayGradient: string;
  accentTint: string;
  edgeGlow: string;
  bottomWash: string;
  bannerBorder: string;
} {
  if (isMeteorShower(climate)) {
    return {
      key: 'meteor_shower',
      src: dojoNightBackdrop,
      imageOpacity: 0.64,
      overlayGradient:
        'linear-gradient(180deg, rgba(56,22,92,0.30) 0%, rgba(36,22,68,0.42) 55%, rgba(16,14,34,0.64) 100%)',
      accentTint: 'rgba(244, 114, 182, 0.42)',
      edgeGlow: 'inset 0 0 140px rgba(244, 114, 182, 0.30)',
      bottomWash: 'linear-gradient(0deg, rgba(126, 48, 178, 0.28) 0%, transparent 100%)',
      bannerBorder: 'border-pink-400/50',
    };
  }

  // Storm takes strong visual dominance for its dramatic tempest sky & gale winds
  if (isStormClimate(climate)) {
    return {
      key: isDayClimate(climate) ? 'storm_day' : 'storm_night',
      src: stormNightBackdrop,
      imageOpacity: isDayClimate(climate) ? 0.78 : 0.74,
      overlayGradient: isDayClimate(climate)
        ? 'linear-gradient(180deg, rgba(46,96,142,0.28) 0%, rgba(28,60,96,0.40) 55%, rgba(14,28,48,0.62) 100%)'
        : 'linear-gradient(180deg, rgba(28,58,104,0.34) 0%, rgba(20,38,72,0.46) 55%, rgba(12,20,40,0.66) 100%)',
      accentTint: isDayClimate(climate) ? 'rgba(103, 232, 249, 0.38)' : 'rgba(56, 189, 248, 0.34)',
      edgeGlow: 'inset 0 0 120px rgba(56, 189, 248, 0.28)',
      bottomWash: 'linear-gradient(0deg, rgba(14, 78, 118, 0.32) 0%, transparent 100%)',
      bannerBorder: 'border-cyan-400/45',
    };
  }

  if (isBlazingSun(climate)) {
    return {
      key: 'blazing_sun',
      src: blazingSunBackdrop,
      imageOpacity: 0.86,
      overlayGradient:
        'linear-gradient(180deg, rgba(146,64,18,0.18) 0%, rgba(92,40,14,0.32) 55%, rgba(44,22,12,0.54) 100%)',
      accentTint: 'rgba(253, 186, 116, 0.48)',
      edgeGlow: 'inset 0 0 130px rgba(251, 146, 60, 0.32)',
      bottomWash: 'linear-gradient(0deg, rgba(194, 78, 28, 0.28) 0%, transparent 100%)',
      bannerBorder: 'border-orange-400/50',
    };
  }

  if (isDayClimate(climate)) {
    return {
      key: isRainClimate(climate) ? 'day_rain' : 'day',
      src: dayBackdrop,
      imageOpacity: isRainClimate(climate) ? 0.72 : 0.84,
      overlayGradient: isRainClimate(climate)
        ? 'linear-gradient(180deg, rgba(44,86,124,0.26) 0%, rgba(30,56,88,0.38) 55%, rgba(16,30,48,0.60) 100%)'
        : 'linear-gradient(180deg, rgba(64,104,142,0.12) 0%, rgba(42,68,98,0.24) 55%, rgba(20,30,46,0.48) 100%)',
      accentTint: isRainClimate(climate)
        ? 'rgba(125, 211, 252, 0.34)'
        : 'rgba(254, 240, 138, 0.34)',
      edgeGlow: isRainClimate(climate)
        ? 'inset 0 0 110px rgba(56, 189, 248, 0.24)'
        : 'inset 0 0 110px rgba(253, 224, 71, 0.20)',
      bottomWash: isRainClimate(climate)
        ? 'linear-gradient(0deg, rgba(20, 96, 140, 0.26) 0%, transparent 100%)'
        : 'linear-gradient(0deg, rgba(180, 112, 36, 0.14) 0%, transparent 100%)',
      bannerBorder: isRainClimate(climate) ? 'border-sky-400/45' : 'border-amber-300/40',
    };
  }

  if (isFullMoon(climate)) {
    return {
      key: isEternalNight(climate) ? 'eternal_full_moon' : 'full_moon',
      src: fullMoonBackdrop,
      imageOpacity: isEternalNight(climate) ? 0.72 : 0.80,
      overlayGradient: isEternalNight(climate)
        ? 'linear-gradient(180deg, rgba(44,34,94,0.32) 0%, rgba(28,28,68,0.44) 55%, rgba(16,18,38,0.64) 100%)'
        : 'linear-gradient(180deg, rgba(34,58,104,0.24) 0%, rgba(24,40,74,0.38) 55%, rgba(14,22,42,0.60) 100%)',
      accentTint: 'rgba(224, 242, 254, 0.38)',
      edgeGlow: 'inset 0 0 120px rgba(165, 180, 252, 0.28)',
      bottomWash: 'linear-gradient(0deg, rgba(52, 72, 132, 0.28) 0%, transparent 100%)',
      bannerBorder: 'border-sky-300/45',
    };
  }

  if (isMoonlessNight(climate)) {
    return {
      key: isEternalNight(climate) ? 'eternal_moonless' : 'moonless',
      src: dojoNightBackdrop,
      imageOpacity: 0.50,
      overlayGradient:
        'linear-gradient(180deg, rgba(24,28,58,0.48) 0%, rgba(18,22,46,0.58) 55%, rgba(10,13,28,0.74) 100%)',
      accentTint: 'rgba(129, 140, 248, 0.30)',
      edgeGlow: 'inset 0 0 140px rgba(79, 70, 229, 0.28)',
      bottomWash: 'linear-gradient(0deg, rgba(30, 41, 82, 0.34) 0%, transparent 100%)',
      bannerBorder: 'border-indigo-400/40',
    };
  }

  if (isEternalNight(climate)) {
    return {
      key: 'eternal_night',
      src: dojoNightBackdrop,
      imageOpacity: 0.62,
      overlayGradient:
        'linear-gradient(180deg, rgba(56,28,104,0.36) 0%, rgba(34,22,68,0.48) 55%, rgba(16,14,38,0.68) 100%)',
      accentTint: 'rgba(192, 132, 252, 0.38)',
      edgeGlow: 'inset 0 0 125px rgba(168, 85, 247, 0.30)',
      bottomWash: 'linear-gradient(0deg, rgba(88, 28, 135, 0.28) 0%, transparent 100%)',
      bannerBorder: 'border-violet-400/45',
    };
  }

  return {
    key: isRainClimate(climate) ? 'night_rain' : 'night',
    src: dojoNightBackdrop,
    imageOpacity: isRainClimate(climate) ? 0.62 : 0.66,
    overlayGradient: isRainClimate(climate)
      ? 'linear-gradient(180deg, rgba(24,48,82,0.34) 0%, rgba(20,36,60,0.46) 55%, rgba(12,20,36,0.66) 100%)'
      : 'linear-gradient(180deg, rgba(28,40,68,0.32) 0%, rgba(22,30,52,0.44) 55%, rgba(14,19,34,0.64) 100%)',
    accentTint: isRainClimate(climate)
      ? 'rgba(103, 232, 249, 0.32)'
      : 'rgba(147, 197, 253, 0.28)',
    edgeGlow: isRainClimate(climate)
      ? 'inset 0 0 115px rgba(56, 189, 248, 0.24)'
      : 'inset 0 0 110px rgba(96, 165, 250, 0.20)',
    bottomWash: 'linear-gradient(0deg, rgba(30, 41, 68, 0.28) 0%, transparent 100%)',
    bannerBorder: isRainClimate(climate) ? 'border-sky-400/45' : 'border-indigo-300/35',
  };
}

export const SceneClimateBackdrop: React.FC<SceneClimateBackdropProps> = ({
  climate,
  suppressBanner = false,
}) => {
  const visual = useMemo(() => selectBackdropVisual(climate), [climate]);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const lastSeqRef = useRef<number>(climate.transitionSeq);

  // Show a crisp non-blocking transition banner whenever climate changes after opening
  useEffect(() => {
    if (suppressBanner) {
      lastSeqRef.current = climate.transitionSeq;
      setBannerText(null);
      return;
    }
    if (climate.transitionSeq !== lastSeqRef.current) {
      lastSeqRef.current = climate.transitionSeq;
      setBannerText(climate.lastTransitionSummary || getClimateHeadline(climate));
      const timer = window.setTimeout(() => setBannerText(null), 2700);
      return () => window.clearTimeout(timer);
    }
  }, [climate.transitionSeq, climate.lastTransitionSummary, climate, suppressBanner]);

  const isMeteor = isMeteorShower(climate);
  const isStorm = isStormClimate(climate);
  const isRain = isRainClimate(climate);
  const isBlazing = isBlazingSun(climate);
  const isDay = isDayClimate(climate);
  const isNight = isNightClimate(climate);
  const isFull = isFullMoon(climate);
  const isMoonless = isMoonlessNight(climate);
  const isEternal = isEternalNight(climate);

  const meteorStreaks = useMemo(() => {
    if (!isMeteor) return [];
    const list: Array<{
      id: number;
      leftPct: number;
      delaySec: number;
      durationSec: number;
      lengthPx: number;
      thicknessPx: number;
      tint: 'pink' | 'amber' | 'cyan';
    }> = [];
    for (let i = 0; i < 24; i++) {
      const seed = (i * 47 + 19) % 100;
      list.push({
        id: i,
        leftPct: 12 + ((i * 73 + seed) % 108),
        delaySec: -((seed / 100) * 3.2),
        durationSec: 1.05 + (seed % 7) * 0.2,
        lengthPx: 70 + (seed % 90),
        thicknessPx: i % 4 === 0 ? 3 : 2,
        tint: i % 3 === 0 ? 'pink' : i % 3 === 1 ? 'amber' : 'cyan',
      });
    }
    return list;
  }, [isMeteor]);

  // Dual-layer rain streaks (background fine + foreground dense)
  const rainStreaks = useMemo<RainStreakSpec[]>(() => {
    const count = isStorm ? 62 : isRain ? 34 : 0;
    const list: RainStreakSpec[] = [];
    for (let i = 0; i < count; i++) {
      const seed = (i * 37 + 13) % 100;
      const isForeground = i % 3 === 0;
      list.push({
        id: i,
        leftPct: (i / Math.max(1, count)) * 114 - 6 + ((seed % 7) - 3) * 0.65,
        delaySec: -((seed / 100) * (isStorm ? 0.85 : 1.45)),
        durationSec: isStorm
          ? (isForeground ? 0.42 : 0.62) + (seed % 5) * 0.06
          : (isForeground ? 0.78 : 1.08) + (seed % 6) * 0.1,
        heightPx: isStorm
          ? (isForeground ? 86 : 56) + (seed % 34)
          : (isForeground ? 56 : 36) + (seed % 24),
        widthPx: isForeground ? 2 : 1.25,
        opacity: isStorm
          ? (isForeground ? 0.42 : 0.22) + (seed % 4) * 0.04
          : (isForeground ? 0.3 : 0.16) + (seed % 4) * 0.03,
      });
    }
    return list;
  }, [isStorm, isRain]);

  // Strong gale wind streaks during Storm, plus gentle wind gusts during Rain / Day / Night
  const windStreaks = useMemo<WindStreakSpec[]>(() => {
    const count = isStorm ? 18 : isRain ? 8 : 6;
    const list: WindStreakSpec[] = [];
    for (let i = 0; i < count; i++) {
      const seed = (i * 53 + 19) % 100;
      list.push({
        id: i,
        topPct: 8 + ((i * 83 + seed) % 82),
        widthPx: isStorm ? 180 + (seed % 190) : 130 + (seed % 140),
        heightPx: isStorm ? (i % 3 === 0 ? 2.5 : 1.5) : 1.5,
        delaySec: -((seed / 100) * (isStorm ? 2.4 : 6.5)),
        durationSec: isStorm
          ? 1.15 + (seed % 6) * 0.22
          : isRain
            ? 3.2 + (seed % 5) * 0.45
            : 5.8 + (seed % 5) * 0.9,
        opacity: isStorm
          ? 0.34 + (seed % 4) * 0.09
          : isRain
            ? 0.2 + (seed % 3) * 0.06
            : 0.16 + (seed % 3) * 0.05,
      });
    }
    return list;
  }, [isStorm, isRain]);

  // Rising solar embers in Blazing Sun or floating dust/moonlit motes in Day / Full Moon / Eternal Night
  const floatingParticles = useMemo<FloatingParticleSpec[]>(() => {
    const count = isBlazing ? 24 : isEternal || isFull ? 20 : isDay ? 14 : 16;
    const list: FloatingParticleSpec[] = [];
    for (let i = 0; i < count; i++) {
      const seed = (i * 43 + 29) % 100;
      list.push({
        id: i,
        leftPct: 4 + ((i * 71 + seed) % 92),
        topPct: 6 + ((i * 47 + seed) % 84),
        sizePx: isBlazing ? 2.5 + (seed % 4) : 2 + (seed % 3),
        delaySec: -((seed / 100) * 6.0),
        durationSec: isBlazing ? 3.2 + (seed % 6) * 0.55 : 2.8 + (seed % 5) * 0.65,
        opacity: isBlazing ? 0.55 + (seed % 4) * 0.1 : 0.35 + (seed % 5) * 0.1,
      });
    }
    return list;
  }, [isBlazing, isEternal, isFull, isDay]);

  // Rain ground ripples along the lower edge
  const rainRipples = useMemo<RippleSpec[]>(() => {
    if (!isRain) return [];
    const count = isStorm ? 12 : 7;
    const list: RippleSpec[] = [];
    for (let i = 0; i < count; i++) {
      const seed = (i * 61 + 11) % 100;
      list.push({
        id: i,
        leftPct: 8 + ((i * 89 + seed) % 84),
        bottomPct: 2 + (seed % 14),
        sizePx: 26 + (seed % 26),
        delaySec: -((seed / 100) * 2.2),
        durationSec: isStorm ? 1.1 + (seed % 4) * 0.2 : 1.7 + (seed % 4) * 0.25,
      });
    }
    return list;
  }, [isRain, isStorm]);

  const bannerIcon = isMeteor ? (
    <Sparkles className="w-4 h-4 text-pink-300" />
  ) : isStorm ? (
    <CloudLightning className="w-4 h-4 text-cyan-300" />
  ) : isBlazing ? (
    <Flame className="w-4 h-4 text-orange-300" />
  ) : isRain ? (
    <CloudRain className="w-4 h-4 text-sky-300" />
  ) : isFull ? (
    <MoonStar className="w-4 h-4 text-sky-200" />
  ) : isDay ? (
    <Sun className="w-4 h-4 text-amber-200" />
  ) : (
    <Moon className="w-4 h-4 text-indigo-300" />
  );

  return (
    <>
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#151d2b]">
        {/* Animated crossfade between climate dojo backdrops */}
        <AnimatePresence mode="sync">
          <motion.div
            key={visual.key}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.15, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <img
              src={visual.src}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              style={{
                opacity: visual.imageOpacity,
                filter: 'brightness(1.26) contrast(1.03) saturate(1.08)',
              }}
            />
            <div
              className="absolute inset-0 transition-all duration-1000"
              style={{ background: visual.overlayGradient }}
            />
          </motion.div>
        </AnimatePresence>

        {/* Ambient Zenith Color Bloom & Viewport Atmospheric Rim */}
        <motion.div
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9 }}
          className="absolute inset-0 transition-all duration-1000"
          style={{
            background: `radial-gradient(ellipse 82% 52% at 50% 6%, ${visual.accentTint}, transparent 74%)`,
            boxShadow: visual.edgeGlow,
          }}
        />

        {/* Lower Ground Atmospheric Tint Wash */}
        <div
          className="absolute inset-x-0 bottom-0 h-56 transition-all duration-1000"
          style={{ background: visual.bottomWash }}
        />

        {/* === BLAZING SUN (烈陽): Corona, Sweeping Sunbeams, Heat Shimmer & Rising Embers === */}
        {isBlazing && (
          <>
            <div
              className="absolute -top-28 left-1/2 -translate-x-1/2 w-[84vw] max-w-[980px] h-[400px] rounded-full blur-3xl climate-sun-glow"
              style={{
                background:
                  'radial-gradient(circle, rgba(253,224,71,0.42) 0%, rgba(249,115,22,0.24) 44%, transparent 72%)',
              }}
            />
            {/* Diagonal Golden Solar Shafts */}
            <div className="absolute inset-0 overflow-hidden">
              {[18, 42, 66, 84].map((left, idx) => (
                <div
                  key={left}
                  className="absolute -top-24 h-[78vh] w-36 sm:w-48 blur-2xl climate-solar-ray"
                  style={{
                    left: `${left}%`,
                    animationDelay: `${idx * -1.4}s`,
                    background:
                      'linear-gradient(180deg, rgba(253,186,116,0.34) 0%, rgba(234,88,12,0.12) 55%, transparent 100%)',
                  }}
                />
              ))}
            </div>
            {/* Bottom Rising Heat-Haze Shimmer */}
            <div
              className="absolute inset-x-0 bottom-0 h-44 blur-2xl climate-heat-shimmer"
              style={{
                background:
                  'linear-gradient(0deg, rgba(234,88,12,0.28) 0%, rgba(251,146,60,0.12) 48%, transparent 100%)',
              }}
            />
            {/* Rising Solar Embers */}
            <div className="absolute inset-0 overflow-hidden">
              {floatingParticles.map((p) => (
                <span
                  key={`ember-${p.id}`}
                  className="absolute bottom-0 rounded-full climate-ember-particle"
                  style={{
                    left: `${p.leftPct}%`,
                    width: `${p.sizePx}px`,
                    height: `${p.sizePx}px`,
                    opacity: p.opacity,
                    animationDelay: `${p.delaySec}s`,
                    animationDuration: `${p.durationSec}s`,
                    background:
                      p.id % 2 === 0
                        ? 'radial-gradient(circle, #FEF08A 0%, #F97316 70%, transparent 100%)'
                        : 'radial-gradient(circle, #FED7AA 0%, #EF4444 75%, transparent 100%)',
                    boxShadow: '0 0 8px rgba(251, 146, 60, 0.7)',
                  }}
                />
              ))}
            </div>
          </>
        )}

        {/* === STANDARD DAY (白晝): Soft Sunlit Beams & Warm Floating Dust === */}
        {isDay && !isBlazing && !isStorm && (
          <>
            <div className="absolute inset-0 overflow-hidden">
              {[24, 56, 78].map((left, idx) => (
                <div
                  key={`dayray-${left}`}
                  className="absolute -top-20 h-[62vh] w-32 blur-2xl climate-solar-ray"
                  style={{
                    left: `${left}%`,
                    animationDelay: `${idx * -2.1}s`,
                    opacity: isRain ? 0.08 : 0.2,
                    background:
                      'linear-gradient(180deg, rgba(254,240,138,0.26) 0%, rgba(186,230,253,0.08) 60%, transparent 100%)',
                  }}
                />
              ))}
            </div>
            {!isRain && (
              <div className="absolute inset-0 overflow-hidden">
                {floatingParticles.map((p) => (
                  <span
                    key={`daymote-${p.id}`}
                    className="absolute rounded-full climate-star-dot bg-amber-100"
                    style={{
                      left: `${p.leftPct}%`,
                      top: `${p.topPct}%`,
                      width: `${p.sizePx}px`,
                      height: `${p.sizePx}px`,
                      animationDelay: `${p.delaySec}s`,
                      animationDuration: `${p.durationSec + 1.5}s`,
                      boxShadow: '0 0 6px rgba(254, 240, 138, 0.5)',
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* === FULL MOON (滿月): Breathing Silver Zenith Halo & Moonbeams === */}
        {isFull && (
          <>
            <div
              className="absolute -top-24 left-1/2 -translate-x-1/2 w-[580px] h-[320px] rounded-full blur-3xl climate-moon-glow"
              style={{
                background:
                  'radial-gradient(circle, rgba(224,242,254,0.36) 0%, rgba(129,140,248,0.16) 50%, transparent 75%)',
              }}
            />
            <div
              className="absolute -top-12 left-1/2 -translate-x-1/2 w-[42vw] max-w-[540px] h-[55vh] blur-2xl climate-solar-ray"
              style={{
                background:
                  'linear-gradient(180deg, rgba(224,242,254,0.18) 0%, rgba(165,180,252,0.06) 60%, transparent 100%)',
              }}
            />
          </>
        )}

        {/* === NIGHT / ETERNAL NIGHT (黑夜 / 永夜): Twinkling Stars & Abyssal Aurora === */}
        {isNight && !isStorm && !isMoonless && (
          <div className="absolute inset-0 overflow-hidden">
            {floatingParticles.map((p) => (
              <span
                key={`star-${p.id}`}
                className={`absolute rounded-full climate-star-dot ${
                  isEternal ? 'bg-violet-200' : 'bg-sky-100'
                }`}
                style={{
                  left: `${p.leftPct}%`,
                  top: `${Math.min(58, p.topPct)}%`,
                  width: `${p.sizePx}px`,
                  height: `${p.sizePx}px`,
                  animationDelay: `${p.delaySec}s`,
                  animationDuration: `${p.durationSec}s`,
                  boxShadow: isEternal
                    ? '0 0 8px rgba(192, 132, 252, 0.65)'
                    : '0 0 6px rgba(186, 230, 253, 0.55)',
                }}
              />
            ))}
          </div>
        )}

        {isEternal && (
          <div
            className="absolute inset-x-0 top-0 h-64 blur-3xl climate-aurora-ribbon"
            style={{
              background:
                'linear-gradient(90deg, rgba(88,28,135,0.22) 0%, rgba(168,85,247,0.3) 38%, rgba(79,70,229,0.24) 70%, rgba(56,189,248,0.16) 100%)',
            }}
          />
        )}

        {/* === MOONLESS NIGHT (無月暗夜): Breathing Deep Eclipse Vignette === */}
        {isMoonless && (
          <div
            className="absolute inset-0 climate-eclipse-layer"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, transparent 28%, rgba(12,16,36,0.48) 100%)',
            }}
          />
        )}

        {/* === CHAOS DAY/NIGHT (晝夜紊亂): Twilight Rift Shimmer === */}
        {climate.isChaos && !isMeteor && (
          <div
            className="absolute inset-x-0 top-0 h-52 blur-2xl climate-chaos-aura"
            style={{
              background:
                'linear-gradient(90deg, rgba(245,158,11,0.26) 0%, rgba(168,85,247,0.3) 50%, rgba(34,211,238,0.26) 100%)',
            }}
          />
        )}

        {/* === METEOR SHOWER (流星雨): Starfall Cosmic Streaks === */}
        {isMeteor && (
          <>
            <div
              className="absolute inset-x-0 top-0 h-64 blur-3xl climate-aurora-ribbon"
              style={{
                background:
                  'linear-gradient(90deg, rgba(236,72,153,0.24) 0%, rgba(168,85,247,0.3) 45%, rgba(251,191,36,0.18) 100%)',
              }}
            />
            <div className="absolute inset-0 overflow-hidden">
              {meteorStreaks.map((m) => (
                <span
                  key={`meteor-${m.id}`}
                  className="absolute top-0 rounded-full climate-meteor-streak"
                  style={{
                    left: `${m.leftPct}%`,
                    width: `${m.lengthPx}px`,
                    height: `${m.thicknessPx}px`,
                    animationDelay: `${m.delaySec}s`,
                    animationDuration: `${m.durationSec}s`,
                    background:
                      m.tint === 'pink'
                        ? 'linear-gradient(90deg, #FDF2F8 0%, #F472B6 38%, transparent 100%)'
                        : m.tint === 'amber'
                          ? 'linear-gradient(90deg, #FEFCE8 0%, #FBBF24 38%, transparent 100%)'
                          : 'linear-gradient(90deg, #ECFEFF 0%, #38BDF8 38%, transparent 100%)',
                    boxShadow:
                      m.tint === 'pink'
                        ? '0 0 10px rgba(244,114,182,0.75)'
                        : m.tint === 'amber'
                          ? '0 0 10px rgba(251,191,36,0.75)'
                          : '0 0 10px rgba(56,189,248,0.7)',
                  }}
                />
              ))}
            </div>
          </>
        )}

        {/* === WIND / STRONG GALE LAYER (強風 & 微風氣流) === */}
        <div className="absolute inset-0 overflow-hidden">
          {windStreaks.map((w) => (
            <span
              key={`wind-${w.id}`}
              className={`absolute rounded-full ${
                isStorm ? 'climate-gale-streak' : 'climate-breeze-ribbon'
              }`}
              style={{
                top: `${w.topPct}%`,
                width: `${w.widthPx}px`,
                height: `${w.heightPx}px`,
                opacity: w.opacity,
                animationDelay: `${w.delaySec}s`,
                animationDuration: `${w.durationSec}s`,
                background: isStorm
                  ? 'linear-gradient(90deg, transparent 0%, rgba(186,230,253,0.75) 35%, rgba(224,242,254,0.9) 55%, transparent 100%)'
                  : isBlazing
                    ? 'linear-gradient(90deg, transparent 0%, rgba(253,186,116,0.5) 50%, transparent 100%)'
                    : isRain
                      ? 'linear-gradient(90deg, transparent 0%, rgba(125,211,252,0.5) 50%, transparent 100%)'
                      : isDay
                        ? 'linear-gradient(90deg, transparent 0%, rgba(254,243,199,0.36) 50%, transparent 100%)'
                        : 'linear-gradient(90deg, transparent 0%, rgba(165,180,252,0.34) 50%, transparent 100%)',
              }}
            />
          ))}
        </div>

        {/* === STORM / RAIN DRIFTING MIST BANDS === */}
        {isRain && (
          <div
            className="absolute inset-x-0 bottom-0 h-60 blur-3xl climate-mist-band"
            style={{
              background: isStorm
                ? 'radial-gradient(ellipse 70% 60% at 35% 80%, rgba(56,189,248,0.22) 0%, rgba(14,116,144,0.16) 45%, transparent 78%)'
                : 'radial-gradient(ellipse 70% 55% at 50% 85%, rgba(125,211,252,0.15) 0%, transparent 75%)',
            }}
          />
        )}

        {/* === RAIN / STORM ANIMATED PRECIPITATION STREAKS === */}
        {rainStreaks.length > 0 && (
          <div className="absolute inset-0 overflow-hidden">
            {rainStreaks.map((s) => (
              <span
                key={s.id}
                className={`absolute top-0 rounded-full ${
                  isStorm
                    ? 'climate-storm-streak bg-gradient-to-b from-transparent via-sky-200/85 to-cyan-100/25'
                    : 'climate-rain-streak bg-gradient-to-b from-transparent via-sky-300/75 to-sky-100/15'
                }`}
                style={{
                  left: `${s.leftPct}%`,
                  width: `${s.widthPx}px`,
                  height: `${s.heightPx}px`,
                  opacity: s.opacity,
                  animationDelay: `${s.delaySec}s`,
                  animationDuration: `${s.durationSec}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* === RAIN / STORM GROUND SPLASH RIPPLES === */}
        {rainRipples.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-32 overflow-hidden">
            {rainRipples.map((r) => (
              <span
                key={`ripple-${r.id}`}
                className="absolute rounded-full border border-sky-200/45 climate-rain-ripple"
                style={{
                  left: `${r.leftPct}%`,
                  bottom: `${r.bottomPct}%`,
                  width: `${r.sizePx}px`,
                  height: `${Math.round(r.sizePx * 0.34)}px`,
                  animationDelay: `${r.delaySec}s`,
                  animationDuration: `${r.durationSec}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* === STORM PERIODIC ATMOSPHERIC LIGHTNING FLASH === */}
        {isStorm && (
          <div
            className="absolute inset-0 climate-lightning-layer"
            style={{
              background:
                'radial-gradient(circle at 60% 12%, rgba(224,242,254,0.82) 0%, rgba(56,189,248,0.28) 38%, transparent 72%)',
            }}
          />
        )}
      </div>

      {/* Transient climate change announcement banner */}
      <AnimatePresence>
        {bannerText && (
          <motion.div
            key={`climate-banner-${climate.transitionSeq}`}
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
          >
            <div
              className={`flex items-center gap-2.5 px-5 py-2 rounded-lg border ${visual.bannerBorder} bg-[#0c111a]/92 backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.65)]`}
            >
              {isMeteor ? (
                <Sparkles className="w-4 h-4 text-pink-300" />
              ) : climate.isChaos ? (
                <Orbit className="w-4 h-4 text-fuchsia-300" />
              ) : isStorm ? (
                <span className="inline-flex items-center gap-1">
                  <CloudLightning className="w-4 h-4 text-cyan-300" />
                  <Wind className="w-3.5 h-3.5 text-sky-200" />
                </span>
              ) : (
                bannerIcon
              )}
              <span className="text-[11px] uppercase tracking-[0.2em] text-amber-200/80 font-medium">
                場景氣候
              </span>
              <span className="h-3 w-px bg-white/15" />
              <span className="font-display text-sm sm:text-base font-bold tracking-wider text-[#f7f4ec]">
                {bannerText}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
