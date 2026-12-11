import React, { useCallback, useEffect, useState } from 'react';
import type { SceneClimateState } from '../types/game';
import { SceneClimateBackdrop } from './SceneClimateBackdrop';

export interface AmbientClimatePreset {
  id: string;
  label: string;
  sublabel: string;
  accentClass: string;
  glowColor: string;
  climate: SceneClimateState;
}

export const AMBIENT_CLIMATE_PRESETS: AmbientClimatePreset[] = [
  {
    id: 'day',
    label: '清朗白晝',
    sublabel: '日光微風 · 刃影清明',
    accentClass: 'text-[#FDE68A]',
    glowColor: 'rgba(245, 197, 99, 0.28)',
    climate: {
      dayPhase: 'day',
      rain: 'none',
      moon: 'none',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 0,
      lastTransitionSummary: '白晝',
    },
  },
  {
    id: 'blazing_sun',
    label: '赤日烈陽',
    sublabel: '金焰照臨 · 劍勢熾盛',
    accentClass: 'text-[#FDBA74]',
    glowColor: 'rgba(249, 115, 22, 0.3)',
    climate: {
      dayPhase: 'blazing_sun',
      rain: 'none',
      moon: 'none',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 1,
      lastTransitionSummary: '烈陽',
    },
  },
  {
    id: 'day_rain',
    label: '暮雨落劍',
    sublabel: '細雨洗塵 · 銀刃凝露',
    accentClass: 'text-[#7DD3FC]',
    glowColor: 'rgba(56, 189, 248, 0.26)',
    climate: {
      dayPhase: 'day',
      rain: 'rain',
      moon: 'none',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 2,
      lastTransitionSummary: '白晝 · 降雨',
    },
  },
  {
    id: 'night_storm',
    label: '雷霆暴風雨',
    sublabel: '疾風驟雨 · 電光破夜',
    accentClass: 'text-[#67E8F9]',
    glowColor: 'rgba(34, 211, 238, 0.28)',
    climate: {
      dayPhase: 'night',
      rain: 'storm',
      moon: 'none',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 3,
      lastTransitionSummary: '黑夜 · 暴風雨',
    },
  },
  {
    id: 'full_moon',
    label: '銀華滿月',
    sublabel: '冷月高懸 · 宿命對決',
    accentClass: 'text-[#BAE6FD]',
    glowColor: 'rgba(186, 230, 253, 0.26)',
    climate: {
      dayPhase: 'night',
      rain: 'none',
      moon: 'full_moon',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 4,
      lastTransitionSummary: '黑夜 · 滿月',
    },
  },
  {
    id: 'eternal_night',
    label: '永夜極光',
    sublabel: '極光幽映 · 萬籟俱寂',
    accentClass: 'text-[#C4B5FD]',
    glowColor: 'rgba(139, 92, 246, 0.28)',
    climate: {
      dayPhase: 'eternal_night',
      rain: 'none',
      moon: 'none',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 5,
      lastTransitionSummary: '永夜',
    },
  },
  {
    id: 'moonless_night',
    label: '無月暗夜',
    sublabel: '冥淵無光 · 暗影潛行',
    accentClass: 'text-[#D8B4FE]',
    glowColor: 'rgba(168, 85, 247, 0.26)',
    climate: {
      dayPhase: 'night',
      rain: 'none',
      moon: 'moonless_night',
      isChaos: false,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 6,
      lastTransitionSummary: '黑夜 · 無月暗夜',
    },
  },
  {
    id: 'meteor_shower',
    label: '星穹流星雨',
    sublabel: '碎星劃空 · 絢爛決戰',
    accentClass: 'text-[#F9A8D4]',
    glowColor: 'rgba(244, 114, 182, 0.3)',
    climate: {
      dayPhase: 'night',
      rain: 'none',
      moon: 'full_moon',
      isChaos: false,
      meteorShower: true,
      phaseRoundsRemaining: 3,
      transitionSeq: 7,
      lastTransitionSummary: '流星雨',
    },
  },
  {
    id: 'chaos_rift',
    label: '晝夜紊亂',
    sublabel: '時序崩解 · 天象交錯',
    accentClass: 'text-[#F0ABFC]',
    glowColor: 'rgba(217, 70, 239, 0.28)',
    climate: {
      dayPhase: 'eternal_night',
      rain: 'storm',
      moon: 'none',
      isChaos: true,
      meteorShower: false,
      phaseRoundsRemaining: 3,
      transitionSeq: 8,
      lastTransitionSummary: '晝夜紊亂',
    },
  },
];

const INITIAL_PRESET_INDEX = (() => {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 11) return 0; // day
  if (hour >= 11 && hour < 15) return 1; // blazing_sun
  if (hour >= 15 && hour < 18) return 2; // day_rain
  if (hour >= 18 && hour < 21) return 4; // full_moon
  return 5; // eternal_night
})();

export function useAmbientClimate(intervalMs = 8500) {
  const [presetIdx, setPresetIdx] = useState<number>(INITIAL_PRESET_INDEX);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPresetIdx((prev) => (prev + 1) % AMBIENT_CLIMATE_PRESETS.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  const cycleClimate = useCallback(() => {
    setPresetIdx((prev) => (prev + 1) % AMBIENT_CLIMATE_PRESETS.length);
  }, []);

  return {
    preset: AMBIENT_CLIMATE_PRESETS[presetIdx],
    presetIdx,
    cycleClimate,
  };
}

interface AmbientClimateBackgroundProps {
  preset: AmbientClimatePreset;
  scrimClassName?: string;
}

export const AmbientClimateBackground: React.FC<AmbientClimateBackgroundProps> = ({
  preset,
  scrimClassName = 'bg-gradient-to-b from-[#0b101b]/28 via-[#0c1220]/16 to-[#090d16]/52',
}) => {
  return (
    <>
      <SceneClimateBackdrop climate={preset.climate} suppressBanner />
      <div className={`fixed inset-0 -z-10 pointer-events-none ${scrimClassName}`} />
    </>
  );
};
