import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Crosshair, Shield, Swords, Zap } from 'lucide-react';
import { ACTION_IMAGES } from '../data/actionPortraits';
import { getEffectiveCharacterDefinition } from '../data/difficultyRules';
import {
  getWetFailChance,
  getWetStacks,
  isFighterAlive,
  isFighterImprisoned,
} from '../engine/combatEngine';
import {
  CharacterId,
  FighterStance,
  FloatingEffect,
  GameDifficulty,
  PlayerState,
  SceneClimateState,
} from '../types/game';
import { getCharacterClimateEffects, getClimateHeadline, isFullMoon, isRainClimate } from '../utils/climate';
import { FighterEmotionBadge } from './FighterEmotionBadge';

export type FighterActionAnim = 'idle' | 'attack' | 'heavyAttack' | 'buff' | 'parry' | 'discard';

export interface FighterCombatVfx {
  damageSeq: number;
  healSeq: number;
  speedUpSeq: number;
  speedDownSeq: number;
  massiveDealSeq: number;
  debuffSeq: number;
  parrySeq: number;
}

interface TooltipItem {
  label: string;
  detail: string;
  tone: 'debuff' | 'buff' | 'armor' | 'passive';
}

interface FighterStageCardProps {
  player: PlayerState;
  opponent: PlayerState;
  currentRound?: number;
  slotLabel: string;
  isActiveTurn: boolean;
  actionsRemaining: number;
  actionsTotal: number;
  floatingEffects: FloatingEffect[];
  combatVfx?: FighterCombatVfx;
  actionAnim: FighterActionAnim;
  actionCardDefId?: string;
  isHitAnimating: boolean;
  hitIsParry: boolean;
  animSeq: number;
  controlLabel: string;
  isTargetSelected?: boolean;
  canSelectAsTarget?: boolean;
  onSelectTarget?: () => void;
  isAllyTargetSelected?: boolean;
  canSelectAsAllyTarget?: boolean;
  onSelectAllyTarget?: () => void;
  climate?: SceneClimateState;
  isLiUltimateCharging?: boolean;
  akatsukiEdgePhase?: 'charging' | 'converging' | null;
  akatsukiCinematicVariant?: 'edge' | 'shiniten' | null;
  yuyuchenInfinitePhase?: 'charging' | 'converging' | null;
  vaChaosTransformPhase?: 'charging' | 'converging' | null;
  vaOrderReturnPhase?: 'charging' | 'converging' | null;
  sotetsuMountainCharging?: boolean;
  luoluoweiDelusionPhase?: 'flash' | 'halo' | null;
  authorRockingHorsePhase?: 'joyOut' | 'joyIn' | null;
  daioshukeFloodPhase?: 'electricOut' | 'electricIn' | null;
  haileyUltimatePhase?: 'charging' | 'beam' | null;
  isHaileyBeamHit?: boolean;
  lushadelaPrayerPhase?: 'charging' | 'converging' | null;
  celesaBeaconPhase?: 'charging' | 'converging' | null;
  ineStarPhase?: 'charging' | 'strike' | null;
  isIneStarHit?: boolean;
  kagetsukiHellGateCharging?: boolean;
  isKagetsukiHellGateTarget?: boolean;
  manasBreezeCharging?: boolean;
  endaratFallCharging?: boolean;
  calawayLuckyShotPhase?: 'gallop' | 'sparkles' | null;
  hasLivingTeammate?: boolean;
  ailanDaylilyPhase?: 'ghost' | 'whiteLink' | null;
  isAilanDaylilyTarget?: boolean;
  isBattleWinner?: boolean;
  isProtectedBySummons?: boolean;
  nitonaPendingEntombTriggers?: number;
  difficulty?: GameDifficulty;
}

const LI_SPIRAL_SPLASHES = Array.from({ length: 28 }, (_, i) => {
  const phase = (i / 28) * Math.PI * 2;
  const radius = 58 + (i % 5) * 22;
  const spinDir = i % 2 === 0 ? 1 : -1;
  const x0 = Math.round(Math.cos(phase) * radius * 0.72);
  const x1 = Math.round(Math.cos(phase + spinDir * 1.6) * radius);
  const x2 = Math.round(Math.cos(phase + spinDir * 3.2) * radius * 1.12);
  const x3 = Math.round(Math.cos(phase + spinDir * 4.8) * radius * 0.94);
  const x4 = Math.round(Math.cos(phase + spinDir * 6.4) * radius * 1.25);
  return {
    id: i,
    xKeyframes: [x0, x1, x2, x3, x4],
    startY: 88 + (i % 6) * 18,
    endY: -135 - (i % 5) * 24,
    size: 10 + (i % 4) * 5,
    delay: (i % 14) * 0.048,
    duration: 0.92 + (i % 4) * 0.14,
    isCrescent: i % 3 !== 0,
    rotateStart: (i * 37) % 360,
    rotateEnd: ((i * 37) % 360) + spinDir * 420,
    tint: i % 4 === 0 ? '#FFFFFF' : i % 3 === 0 ? '#A5F3FC' : '#38BDF8',
  };
});

const LI_SPIRAL_RINGS = [
  { id: 0, delay: 0.0, size: 220, duration: 1.05, spin: 540 },
  { id: 1, delay: 0.24, size: 250, duration: 1.0, spin: -600 },
  { id: 2, delay: 0.48, size: 235, duration: 0.95, spin: 640 },
  { id: 3, delay: 0.72, size: 270, duration: 0.88, spin: -700 },
];

const AKI_EDGE_SHARDS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const innerR = 46 + (i % 4) * 14;
  const outerR = 118 + (i % 5) * 18;
  const spinDir = i % 2 === 0 ? 1 : -1;
  return {
    id: i,
    innerX: Math.round(Math.cos(angle) * innerR),
    innerY: Math.round(Math.sin(angle) * innerR * 1.15),
    midX: Math.round(Math.cos(angle + spinDir * 0.75) * ((innerR + outerR) * 0.56)),
    midY: Math.round(Math.sin(angle + spinDir * 0.75) * ((innerR + outerR) * 0.62)),
    outerX: Math.round(Math.cos(angle + spinDir * 1.25) * outerR),
    outerY: Math.round(Math.sin(angle + spinDir * 1.25) * outerR * 1.15),
    length: 16 + (i % 4) * 7,
    delay: (i % 12) * 0.045,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 4 === 0 ? '#FFFFFF' : i % 3 === 0 ? '#FECACA' : i % 2 === 0 ? '#FCA5A5' : '#EF4444',
  };
});

const AKI_EDGE_RINGS = [
  { id: 0, delay: 0.0, size: 215, spin: 210, duration: 1.18 },
  { id: 1, delay: 0.22, size: 255, spin: -260, duration: 1.12 },
  { id: 2, delay: 0.46, size: 240, spin: 310, duration: 1.02 },
];

const AKI_SHINITEN_DOMAIN_RINGS = [
  { id: 0, delay: 0.0, size: 260, duration: 1.15 },
  { id: 1, delay: 0.16, size: 320, duration: 1.12 },
  { id: 2, delay: 0.34, size: 380, duration: 1.08 },
  { id: 3, delay: 0.52, size: 440, duration: 1.02 },
];

const AKI_SHINITEN_MOTES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2;
  const radius = 58 + (i % 5) * 32;
  return {
    id: i,
    startX: Math.round(Math.cos(angle) * radius * 0.42),
    startY: Math.round(Math.sin(angle) * radius * 0.24) + 32,
    endX: Math.round(Math.cos(angle) * radius * 1.18),
    endY: Math.round(Math.sin(angle) * radius * 0.65) - 72 - (i % 4) * 18,
    size: 4 + (i % 3) * 2.5,
    delay: (i % 11) * 0.055,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#E0F2FE' : '#7DD3FC',
  };
});

const KAG_HELL_GATE_CLOUDS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.14);
  const outerR = 128 + (i % 4) * 22;
  const innerR = 46 + (i % 3) * 18;
  const driftDir = i % 2 === 0 ? 1 : -1;
  return {
    id: i,
    startX: Math.round(Math.cos(angle) * outerR),
    startY: Math.round(Math.sin(angle) * outerR * 0.85),
    midX: Math.round(Math.cos(angle + driftDir * 0.55) * ((outerR + innerR) * 0.55)),
    midY: Math.round(Math.sin(angle + driftDir * 0.55) * ((outerR + innerR) * 0.52)),
    endX: Math.round(Math.cos(angle + driftDir * 1.05) * innerR),
    endY: Math.round(Math.sin(angle + driftDir * 1.05) * innerR * 0.82),
    width: 92 + (i % 4) * 26,
    height: 54 + (i % 3) * 18,
    delay: (i % 7) * 0.065,
    shade:
      i % 3 === 0
        ? 'rgba(15, 23, 42, 0.94)'
        : i % 3 === 1
          ? 'rgba(30, 41, 59, 0.9)'
          : 'rgba(17, 17, 27, 0.95)',
    rim: i % 4 === 0 ? 'rgba(220, 38, 38, 0.34)' : 'rgba(148, 163, 184, 0.22)',
  };
});

const KAG_HELL_GATE_BLOOD_BURST = Array.from({ length: 26 }, (_, i) => {
  const angle = (i / 26) * Math.PI * 2 + ((i * 19) % 7) * 0.04;
  const speedR = 72 + (i % 5) * 30;
  const isStreak = i % 3 !== 0;
  return {
    id: i,
    endX: Math.round(Math.cos(angle) * speedR),
    endY: Math.round(Math.sin(angle) * speedR * 1.12) + (i % 4) * 10,
    width: isStreak ? 5 + (i % 3) * 3 : 9 + (i % 4) * 4,
    height: isStreak ? 20 + (i % 4) * 11 : 9 + (i % 4) * 4,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    delay: (i % 6) * 0.022,
    duration: 0.58 + (i % 4) * 0.1,
    color:
      i % 4 === 0
        ? '#7F1D1D'
        : i % 3 === 0
          ? '#991B1B'
          : i % 2 === 0
            ? '#DC2626'
            : '#EF4444',
  };
});

const MANAS_LUSH_LEAVES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const startR = 64 + (i % 4) * 16;
  const endR = 96 + (i % 5) * 18;
  return {
    id: i,
    startX: Math.round(Math.cos(angle) * startR),
    startY: Math.round(Math.sin(angle) * startR * 0.85) + 26,
    midX: Math.round(Math.cos(angle + 0.65) * ((startR + endR) * 0.52)),
    midY: Math.round(Math.sin(angle + 0.65) * ((startR + endR) * 0.45)) - 12,
    endX: Math.round(Math.cos(angle + 1.25) * endR),
    endY: Math.round(Math.sin(angle + 1.25) * endR * 0.8) - 48,
    size: 11 + (i % 4) * 3,
    delay: (i % 6) * 0.08,
    rotateStart: (i * 37) % 360,
    rotateEnd: ((i * 37) % 360) + (i % 2 === 0 ? 150 : -150),
    fill:
      i % 3 === 0
        ? '#86EFAC'
        : i % 3 === 1
          ? '#4ADE80'
          : '#A7F3D0',
  };
});

const MANAS_LUSH_MOTES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + 0.18;
  const r = 42 + (i % 5) * 18;
  return {
    id: i,
    x: Math.round(Math.cos(angle) * r),
    startY: 54 + (i % 4) * 14,
    endY: -78 - (i % 5) * 16,
    size: 5 + (i % 3) * 3,
    delay: (i % 7) * 0.09,
    tint: i % 3 === 0 ? '#D9F99D' : i % 2 === 0 ? '#A7F3D0' : '#6EE7B7',
  };
});

const CAL_GALLOP_DUST_CLOUDS = Array.from({ length: 14 }, (_, i) => {
  const spread = (i % 7) - 3;
  return {
    id: i,
    startX: -48 + spread * 14,
    endX: -128 + spread * 18 - (i % 3) * 20,
    startY: 56 + (i % 3) * 10,
    endY: 16 - (i % 4) * 14,
    width: 34 + (i % 4) * 14,
    height: 22 + (i % 3) * 10,
    delay: (i % 6) * 0.14,
    tint: i % 3 === 0 ? 'rgba(251, 191, 36, 0.68)' : i % 2 === 0 ? 'rgba(217, 119, 6, 0.72)' : 'rgba(180, 83, 9, 0.76)',
  };
});

const CAL_GALLOP_STREAKS = Array.from({ length: 16 }, (_, i) => {
  return {
    id: i,
    y: -86 + i * 12,
    width: 58 + (i % 4) * 26,
    delay: (i % 5) * 0.16,
    duration: 0.42 + (i % 3) * 0.1,
    color: i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#FBBF24' : '#F97316',
  };
});

const CAL_LUCKY_SPARKLES = Array.from({ length: 24 }, (_, i) => {
  const x = -84 + ((i * 23) % 168);
  return {
    id: i,
    x,
    startY: -138 - (i % 5) * 20,
    endY: 74 + (i % 4) * 18,
    size: 6 + (i % 4) * 3,
    delay: (i % 8) * 0.075,
    duration: 0.88 + (i % 3) * 0.12,
    isStar: i % 3 === 0,
    tint: i % 3 === 0 ? '#FEF9C3' : i % 2 === 0 ? '#FDE047' : '#FBBF24',
  };
});

const ENDARAT_GHOST_FLAMES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const rx = 74 + (i % 3) * 18;
  const ry = 66 + (i % 4) * 16;
  return {
    id: i,
    x0: Math.round(Math.cos(angle) * rx),
    y0: Math.round(Math.sin(angle) * ry) + 18,
    x1: Math.round(Math.cos(angle + 0.72) * (rx * 0.9)),
    y1: Math.round(Math.sin(angle + 0.72) * (ry * 0.86)) - 12,
    x2: Math.round(Math.cos(angle + 1.45) * (rx * 1.06)),
    y2: Math.round(Math.sin(angle + 1.45) * (ry * 0.92)) - 42,
    width: 18 + (i % 4) * 5,
    height: 28 + (i % 4) * 7,
    delay: (i % 7) * 0.075,
    tint: i % 3 === 0 ? '#7DD3FC' : i % 2 === 0 ? '#38BDF8' : '#3B82F6',
    core: i % 2 === 0 ? '#F0F9FF' : '#BAE6FD',
  };
});

const ENDARAT_GHOST_EMBERS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + 0.14;
  const r = 40 + (i % 5) * 19;
  return {
    id: i,
    x: Math.round(Math.cos(angle) * r),
    startY: 64 + (i % 4) * 14,
    endY: -92 - (i % 5) * 16,
    size: 5 + (i % 3) * 3,
    delay: (i % 6) * 0.085,
    tint: i % 3 === 0 ? '#E0F2FE' : i % 2 === 0 ? '#67E8F9' : '#38BDF8',
  };
});

const YUY_RAINBOW_COLORS = [
  '#EF4444', // 紅
  '#F97316', // 橙
  '#FACC15', // 黃
  '#22C55E', // 綠
  '#06B6D4', // 青
  '#3B82F6', // 藍
  '#A855F7', // 紫
];

const YUY_RAINBOW_BEAMS = Array.from({ length: 28 }, (_, i) => {
  const wave = Math.floor(i / 7);
  const angle = (i / 28) * Math.PI * 2 + wave * 0.22;
  const innerR = 44 + (i % 3) * 14;
  const outerR = 170 + (i % 4) * 20;
  const color = YUY_RAINBOW_COLORS[i % YUY_RAINBOW_COLORS.length];
  return {
    id: i,
    innerX: Math.round(Math.cos(angle) * innerR),
    innerY: Math.round(Math.sin(angle) * innerR * 1.15),
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.15),
    width: 5 + (i % 3) * 2,
    length: 76 + (i % 4) * 18,
    delay: wave * 0.19 + (i % 7) * 0.032,
    duration: 0.78 + (i % 3) * 0.08,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    color,
  };
});

const YUY_RAINBOW_RINGS = [
  { id: 0, delay: 0.0, size: 230, spin: 180, duration: 1.05 },
  { id: 1, delay: 0.26, size: 270, spin: -220, duration: 1.0 },
  { id: 2, delay: 0.52, size: 250, spin: 260, duration: 0.92 },
];

const YUY_WHITE_CONVERGE_RAYS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const outerR = 168 + (i % 4) * 18;
  const midR = 76 + (i % 3) * 12;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.15),
    midX: Math.round(Math.cos(angle) * midR),
    midY: Math.round(Math.sin(angle) * midR * 1.15),
    width: 3 + (i % 3) * 1.5,
    length: 56 + (i % 4) * 16,
    delay: (i % 8) * 0.035,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
  };
});

const YUY_WHITE_CONVERGE_MOTES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + 0.14;
  const outerR = 152 + (i % 5) * 20;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.18),
    size: 4 + (i % 3) * 2.5,
    delay: (i % 6) * 0.045,
  };
});

const VA_WHITE_RADIATE_RAYS = Array.from({ length: 28 }, (_, i) => {
  const wave = Math.floor(i / 7);
  const angle = (i / 28) * Math.PI * 2 + wave * 0.18;
  const innerR = 32 + (i % 3) * 12;
  const outerR = 178 + (i % 4) * 22;
  return {
    id: i,
    innerX: Math.round(Math.cos(angle) * innerR),
    innerY: Math.round(Math.sin(angle) * innerR * 1.16),
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    width: 4 + (i % 3) * 2,
    length: 70 + (i % 4) * 20,
    delay: wave * 0.18 + (i % 7) * 0.03,
    duration: 0.78 + (i % 3) * 0.08,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#F8FAFC' : '#E2E8F0',
  };
});

const VA_WHITE_RADIATE_RINGS = [
  { id: 0, delay: 0.0, size: 220, duration: 1.05 },
  { id: 1, delay: 0.28, size: 265, duration: 1.02 },
  { id: 2, delay: 0.56, size: 245, duration: 0.92 },
];

const VA_DARK_CONVERGE_TENDRILS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const outerR = 178 + (i % 4) * 20;
  const midR = 76 + (i % 3) * 14;
  const swirl = i % 2 === 0 ? 0.42 : -0.36;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle + swirl) * midR),
    midY: Math.round(Math.sin(angle + swirl) * midR * 1.14),
    width: 4 + (i % 3) * 2,
    length: 62 + (i % 4) * 18,
    delay: (i % 8) * 0.034,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 4 === 0 ? '#09090B' : i % 3 === 0 ? '#3B0764' : i % 2 === 0 ? '#6B21A8' : '#A855F7',
  };
});

const VA_DARK_CONVERGE_MOTES = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + 0.15;
  const outerR = 160 + (i % 5) * 22;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.18),
    size: 5 + (i % 3) * 3,
    delay: (i % 7) * 0.042,
    tint: i % 3 === 0 ? '#09090B' : i % 2 === 0 ? '#7E22CE' : '#C084FC',
  };
});

const VA_DARK_RADIATE_RAYS = Array.from({ length: 28 }, (_, i) => {
  const wave = Math.floor(i / 7);
  const angle = (i / 28) * Math.PI * 2 + wave * 0.19;
  const innerR = 32 + (i % 3) * 12;
  const outerR = 178 + (i % 4) * 22;
  return {
    id: i,
    innerX: Math.round(Math.cos(angle) * innerR),
    innerY: Math.round(Math.sin(angle) * innerR * 1.16),
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    width: 4 + (i % 3) * 2,
    length: 70 + (i % 4) * 20,
    delay: wave * 0.18 + (i % 7) * 0.03,
    duration: 0.78 + (i % 3) * 0.08,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 4 === 0 ? '#09090B' : i % 3 === 0 ? '#3B0764' : i % 2 === 0 ? '#6B21A8' : '#A855F7',
  };
});

const VA_DARK_RADIATE_RINGS = [
  { id: 0, delay: 0.0, size: 220, duration: 1.05 },
  { id: 1, delay: 0.28, size: 265, duration: 1.02 },
  { id: 2, delay: 0.56, size: 245, duration: 0.92 },
];

const VA_WHITE_CONVERGE_TENDRILS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const outerR = 178 + (i % 4) * 20;
  const midR = 76 + (i % 3) * 14;
  const swirl = i % 2 === 0 ? 0.42 : -0.36;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle + swirl) * midR),
    midY: Math.round(Math.sin(angle + swirl) * midR * 1.14),
    width: 4 + (i % 3) * 2,
    length: 62 + (i % 4) * 18,
    delay: (i % 8) * 0.034,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#F8FAFC' : '#E2E8F0',
  };
});

const VA_WHITE_CONVERGE_MOTES = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + 0.15;
  const outerR = 160 + (i % 5) * 22;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.18),
    size: 5 + (i % 3) * 3,
    delay: (i % 7) * 0.042,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#F8FAFC' : '#E0F2FE',
  };
});

const SOT_STORM_CYCLONE_RINGS = [
  { id: 0, inset: -16, duration: 0.72, dir: 1, border: 'rgba(186,230,253,0.75)' },
  { id: 1, inset: -30, duration: 0.94, dir: -1, border: 'rgba(125,211,252,0.62)' },
  { id: 2, inset: -46, duration: 1.12, dir: 1, border: 'rgba(226,232,240,0.48)' },
];

const SOT_STORM_WHIRL_PARTICLES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const rStart = 158 + (i % 4) * 18;
  const rMid = 96 + (i % 3) * 14;
  const rEnd = 62 + (i % 4) * 10;
  const spin = 2.6 + (i % 3) * 0.45;
  return {
    id: i,
    xKeys: [
      Math.round(Math.cos(angle) * rStart),
      Math.round(Math.cos(angle + spin * 0.5) * rMid),
      Math.round(Math.cos(angle + spin) * rEnd),
    ],
    yKeys: [
      Math.round(Math.sin(angle) * rStart * 1.18 + 20),
      Math.round(Math.sin(angle + spin * 0.5) * rMid * 1.12 - 12),
      Math.round(Math.sin(angle + spin) * rEnd * 1.05 - 38),
    ],
    width: 3 + (i % 3) * 1.5,
    height: 18 + (i % 4) * 8,
    rotateStart: Math.round((angle * 180) / Math.PI) + 90,
    delay: (i % 8) * 0.055,
    tint: i % 3 === 0 ? '#E0F2FE' : i % 2 === 0 ? '#7DD3FC' : '#CBD5E1',
  };
});

const LUO_FLASH_MOTES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 36 + (i % 4) * 16;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    size: 4 + (i % 3) * 2.5,
    delay: (i % 5) * 0.08,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#FEF08A' : '#FDE047',
  };
});

const LUO_HALO_ORBS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const rx = 148 + (i % 3) * 18;
  const ry = 172 + (i % 2) * 18;
  const sweep = Math.PI * 1.4;
  return {
    id: i,
    xKeys: [
      Math.round(Math.cos(angle) * rx),
      Math.round(Math.cos(angle + sweep * 0.5) * rx * 0.94),
      Math.round(Math.cos(angle + sweep) * rx * 0.88),
    ],
    yKeys: [
      Math.round(Math.sin(angle) * ry),
      Math.round(Math.sin(angle + sweep * 0.5) * ry * 0.94),
      Math.round(Math.sin(angle + sweep) * ry * 0.88),
    ],
    size: 5 + (i % 3) * 3,
    delay: (i % 6) * 0.04,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#FEF08A' : '#FDE68A',
  };
});

const AUTHOR_JOY_CONFETTI = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const dist = 76 + (i % 4) * 26;
  const tints = ['#FDE047', '#FB7185', '#38BDF8', '#34D399', '#C084FC', '#FBBF24'];
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist * 1.15 - 10),
    width: i % 3 === 0 ? 9 : 7,
    height: i % 2 === 0 ? 14 : 9,
    rotStart: (i * 35) % 360,
    rotEnd: ((i * 35) % 360) + (i % 2 === 0 ? 180 : -180),
    delay: (i % 6) * 0.06,
    tint: tints[i % tints.length],
    isStar: i % 4 === 0,
  };
});

const AUTHOR_JOY_CONVERGE_MOTES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const rOuter = 148 + (i % 4) * 22;
  const tints = ['#FDE047', '#FB7185', '#38BDF8', '#34D399', '#F472B6', '#FFFFFF'];
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * rOuter),
    outerY: Math.round(Math.sin(angle) * rOuter * 1.16),
    size: 7 + (i % 3) * 3,
    delay: (i % 6) * 0.035,
    tint: tints[i % tints.length],
  };
});

const DAI_ELECTRIC_BOLTS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 104 + (i % 4) * 24;
  return {
    id: i,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist * 1.15),
    length: 44 + (i % 3) * 18,
    delay: (i % 6) * 0.08,
    tint: i % 3 === 0 ? '#E0F2FE' : i % 2 === 0 ? '#38BDF8' : '#0EA5E9',
  };
});

const DAI_ELECTRIC_CONVERGE_BOLTS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2;
  const outerR = 160 + (i % 4) * 20;
  return {
    id: i,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    size: 6 + (i % 3) * 3,
    length: 34 + (i % 3) * 14,
    delay: (i % 5) * 0.04,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#7DD3FC' : '#38BDF8',
  };
});

const HAILEY_GOLD_GATHER_RAYS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const outerR = 175 + (i % 4) * 20;
  const midR = 78 + (i % 3) * 14;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle) * midR),
    midY: Math.round(Math.sin(angle) * midR * 1.16),
    width: 3 + (i % 3) * 1.5,
    length: 54 + (i % 4) * 16,
    delay: (i % 8) * 0.075,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 3 === 0 ? '#FEF9C3' : i % 2 === 0 ? '#FDE047' : '#FACC15',
  };
});

const HAILEY_GOLD_MOTES = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + 0.12;
  const outerR = 158 + (i % 5) * 22;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.18),
    size: 4 + (i % 3) * 2.5,
    delay: (i % 10) * 0.085,
  };
});

const LUSH_SILVER_CONVERGE_RAYS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const outerR = 178 + (i % 4) * 20;
  const midR = 76 + (i % 3) * 14;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle) * midR),
    midY: Math.round(Math.sin(angle) * midR * 1.16),
    width: 3 + (i % 3) * 1.5,
    length: 54 + (i % 4) * 16,
    delay: (i % 8) * 0.036,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#E0E7FF' : '#BAE6FD',
  };
});

const LUSH_SILVER_MOTES = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + 0.14;
  const outerR = 156 + (i % 5) * 22;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.18),
    size: 4 + (i % 3) * 2.5,
    delay: (i % 7) * 0.044,
    tint: i % 2 === 0 ? '#F8FAFC' : '#BAE6FD',
  };
});

const AILAN_GHOST_SPIRITS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2) * 0.16;
  const outerR = 148 + (i % 4) * 24;
  const midR = 72 + (i % 3) * 14;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle + 0.55) * midR),
    midY: Math.round(Math.sin(angle + 0.55) * midR * 1.12),
    scale: 0.78 + (i % 3) * 0.2,
    delay: (i % 7) * 0.085,
    duration: 1.02 + (i % 3) * 0.12,
    tint: i % 3 === 0 ? '#F8FAFC' : i % 2 === 0 ? '#CBD5E1' : '#94A3B8',
  };
});

const CELESA_CANNON_SHELLS = Array.from({ length: 18 }, (_, i) => {
  const isLeftMuzzle = i % 2 === 0;
  const baseAngle = isLeftMuzzle ? Math.PI * (0.72 + ((i % 6) - 2.5) * 0.14) : Math.PI * (0.28 - ((i % 6) - 2.5) * 0.14);
  const startX = isLeftMuzzle ? -54 : 54;
  const startY = -12 + (i % 3) * 18;
  const dist = 105 + (i % 4) * 24;
  return {
    id: i,
    startX,
    startY,
    endX: Math.round(startX + Math.cos(baseAngle) * dist),
    endY: Math.round(startY - Math.abs(Math.sin(baseAngle)) * dist * 0.85),
    angleDeg: Math.round((-baseAngle * 180) / Math.PI) + 90,
    length: 18 + (i % 4) * 7,
    delay: (i % 9) * 0.12,
    duration: 0.56 + (i % 3) * 0.1,
    tint: i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#FB923C' : '#EF4444',
  };
});

const CELESA_FLAME_ARCS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2;
  const outerR = 175 + (i % 4) * 20;
  const midR = 72 + (i % 3) * 14;
  const swirl = 0.55;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle + swirl) * midR),
    midY: Math.round(Math.sin(angle + swirl) * midR * 1.14),
    size: 10 + (i % 4) * 4,
    angleDeg: Math.round((angle * 180) / Math.PI) + 90,
    delay: (i % 11) * 0.032,
    tint: i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#F97316' : '#DC2626',
  };
});

const INE_STAR_SHARDS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const outerR = 164 + (i % 4) * 22;
  const midR = 76 + (i % 3) * 14;
  const swirl = i % 2 === 0 ? 0.55 : -0.45;
  return {
    id: i,
    outerX: Math.round(Math.cos(angle) * outerR),
    outerY: Math.round(Math.sin(angle) * outerR * 1.16),
    midX: Math.round(Math.cos(angle + swirl) * midR),
    midY: Math.round(Math.sin(angle + swirl) * midR * 1.14),
    size: 10 + (i % 4) * 4,
    delay: (i % 12) * 0.048,
    spinEnd: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 60),
    tint: i % 4 === 0 ? '#FFFFFF' : i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#BAE6FD' : '#FDE047',
  };
});

const INE_STAR_MOTES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + 0.17;
  const radius = 64 + (i % 5) * 22;
  return {
    id: i,
    x: Math.round(Math.cos(angle) * radius),
    y: Math.round(Math.sin(angle) * radius * 1.14),
    size: 5 + (i % 3) * 3,
    delay: (i % 9) * 0.085,
    tint: i % 2 === 0 ? '#FEF9C3' : '#7DD3FC',
  };
});

function getCharacterActionPortraitMotion(
  charId: CharacterId,
  stance: FighterStance | undefined,
  actionAnim: FighterActionAnim,
  dir: number
) {
  const isHeavy = actionAnim === 'heavyAttack';
  if (actionAnim === 'discard') {
    return {
      x: [0, -dir * 10, dir * 5, 0],
      y: [0, -4, 0, 0],
      rotate: [0, -dir * 6, dir * 3, 0],
      scale: [1, 0.96, 1.03, 1],
    };
  }
  if (actionAnim === 'parry') {
    switch (charId) {
      case 'akatsuki':
        return {
          x: [0, -dir * 10, dir * 14, 0],
          skewX: [0, dir * 8, -dir * 8, 0],
          scale: [1, 0.96, 1.06, 1],
        };
      case 'sotetsu':
        return {
          y: [0, 5, -2, 0],
          scale: [1, 1.1, 1.04, 1],
          rotate: [0, -dir * 3, 0, 0],
        };
      case 'kagetsuki':
        return {
          x: [0, -dir * 16, dir * 10, 0],
          opacity: [1, 0.35, 0.85, 1],
          skewX: [0, -dir * 10, 0, 0],
        };
      case 'li':
        return {
          x: [0, -dir * 8, dir * 10, 0],
          y: [0, -6, 2, 0],
          rotate: [0, -dir * 7, dir * 5, 0],
          scale: [1, 1.06, 1.02, 1],
        };
      case 'karma':
        return {
          y: [0, -10, -4, 0],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.08, 1.03, 1],
        };
      case 'manas':
        return {
          y: [0, -8, -2, 0],
          rotate: [0, -dir * 5, dir * 4, 0],
          scale: [1, 1.07, 1.02, 1],
        };
      case 'lushadela':
        return {
          y: [0, -10, -4, 0],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.08, 1.02, 1],
        };
      case 'ailan':
        return {
          x: [0, -dir * 8, dir * 10, 0],
          rotate: [0, -dir * 6, dir * 4, 0],
          scale: [1, 1.05, 1],
        };
      case 'ine':
        return {
          x: [0, dir * 10, -dir * 4, 0],
          y: [0, -3, 0, 0],
          rotate: [0, -dir * 6, dir * 4, 0],
          scale: [1, 1.07, 1],
        };
      case 'luoluowei':
        return {
          x: [0, -dir * 6, dir * 6, 0],
          y: [0, -5, 0, 0],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.05, 1],
        };
      case 'nitona':
        return {
          x: [0, -dir * 4, dir * 4, 0],
          y: [0, -8, -3, 0],
          rotate: [0, -dir * 3, dir * 3, 0],
          scale: [1, 1.06, 1],
        };
      case 'daioshuke':
        return {
          x: [0, -dir * 5, dir * 6, 0],
          y: [0, 3, -2, 0],
          scale: [1, 1.08, 1.02, 1],
        };
      case 'vivian_anastasia':
        return {
          x: [0, -dir * 5, dir * 5, 0],
          y: [0, -7, -2, 0],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.06, 1],
        };
      case 'author':
        return {
          y: [0, -6, 0],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.06, 1],
        };
      default:
        return {
          x: [0, -dir * 8, dir * 9, 0],
          scale: [1, 1.06, 1],
          rotate: [0, -dir * 4, dir * 2, 0],
        };
    }
  }
  if (actionAnim === 'buff') {
    switch (charId) {
      case 'akatsuki':
        return { y: [0, -7, 0], rotate: [0, -dir * 5, dir * 4, 0], scale: [1, 1.08, 1] };
      case 'sotetsu':
        return { y: [0, -5, 4, 0], scale: [1, 1.12, 1.05, 1] };
      case 'kagetsuki':
        return { x: [0, -dir * 12, dir * 12, 0], opacity: [1, 0.45, 1, 1], scale: [1, 1.06, 1] };
      case 'idiyas':
        return { y: [0, -12, -6, 0], scale: [1, 1.1, 1.04, 1] };
      case 'endarat':
        return { y: [0, -8, 2, 0], scale: [1, 1.11, 1], rotate: [0, dir * 5, -dir * 4, 0] };
      case 'calaway':
        return { x: [0, -dir * 6, dir * 6, 0], rotate: [0, -dir * 8, dir * 5, 0], scale: [1, 1.06, 1] };
      case 'yuyuchen':
        return { y: [0, -14, -9, 0], rotate: [0, -dir * 8, dir * 8, 0], scale: [1, 1.09, 1] };
      case 'shulk':
        return { y: [0, -10, -4, 0], rotate: [0, -dir * 6, dir * 6, 0], scale: [1, 1.11, 1] };
      case 'li':
        return { x: [0, -dir * 7, dir * 7, 0], y: [0, -10, -3, 0], rotate: [0, -dir * 5, dir * 5, 0], scale: [1, 1.07, 1] };
      case 'karma':
        return { y: [0, -14, -7, 0], x: [0, -dir * 3, dir * 3, 0], scale: [1, 1.11, 1.04, 1] };
      case 'manas':
        return { y: [0, -12, -5, 0], rotate: [0, -dir * 4, dir * 5, 0], scale: [1, 1.09, 1.03, 1] };
      case 'lushadela':
        return { y: [0, -14, -7, 0], rotate: [0, -dir * 4, dir * 4, 0], scale: [1, 1.1, 1.04, 1] };
      case 'ailan':
        return { y: [0, -12, -5, 0], rotate: [0, -dir * 5, dir * 4, 0], scale: [1, 1.09, 1.03, 1] };
      case 'ine':
        return { x: [0, -dir * 6, dir * 6, 0], y: [0, -7, -2, 0], rotate: [0, -dir * 4, dir * 4, 0], scale: [1, 1.07, 1] };
      case 'luoluowei':
        return { y: [0, -10, -4, 0], rotate: [0, -dir * 5, dir * 5, 0], scale: [1, 1.08, 1] };
      case 'nitona':
        return { y: [0, -14, -8, 0], rotate: [0, -dir * 4, dir * 4, 0], scale: [1, 1.09, 1.03, 1] };
      case 'daioshuke':
        return { y: [0, -6, 0], scale: [1, 1.1, 1.03, 1] };
      case 'vivian_anastasia':
        return { y: [0, -10, -4, 0], rotate: [0, -dir * 5, dir * 5, 0], scale: [1, 1.09, 1] };
      case 'author':
        return { y: [0, -10, -3, 0], rotate: [0, -dir * 4, dir * 4, 0], scale: [1, 1.1, 1] };
    }
  }

  // Attack & Heavy Attack: distinct signature choreography per character
  switch (charId) {
    case 'akatsuki':
      // Coiled iaijutsu flash-draw
      return {
        x: [0, -dir * 10, dir * (isHeavy ? 40 : 30), dir * 10, 0],
        y: [0, 3, -3, 0, 0],
        skewX: [0, dir * 7, -dir * (isHeavy ? 14 : 10), 0, 0],
        scale: [1, 0.95, isHeavy ? 1.12 : 1.07, 1.02, 1],
      };
    case 'sotetsu':
      // Armored leap & earthshaker slam
      return {
        x: [0, dir * 6, dir * (isHeavy ? 32 : 22), dir * 16, 0],
        y: [0, -14, -8, 7, 0],
        rotate: [0, -dir * 6, dir * (isHeavy ? 9 : 6), dir * 3, 0],
        scale: [1, 1.12, isHeavy ? 1.18 : 1.11, 0.97, 1],
      };
    case 'kagetsuki':
      // Phantom double-blink zig-zag
      return {
        x: [0, -dir * 14, dir * (isHeavy ? 34 : 26), -dir * 8, dir * 20, 0],
        y: [0, -6, 3, -8, 0, 0],
        opacity: [1, 0.35, 1, 0.42, 1, 1],
        skewX: [0, -dir * 11, dir * 11, -dir * 8, 0, 0],
        scale: [1, 1.04, isHeavy ? 1.11 : 1.06, 1.05, 1.02, 1],
      };
    case 'idiyas':
      // Regal imperial spear thrust
      return {
        x: [0, -dir * 8, dir * (isHeavy ? 42 : 34), dir * 16, 0],
        y: [0, -4, -7, -2, 0],
        rotate: [0, -dir * 3, dir * 4, 0, 0],
        scale: [1, 1.03, isHeavy ? 1.14 : 1.09, 1.03, 1],
      };
    case 'endarat':
      // Knight galloping charge vs Hell towering demonic cleave
      return stance === 'hell'
        ? {
            x: [0, -dir * 6, dir * (isHeavy ? 36 : 26), dir * 12, 0],
            y: [0, -14, 6, 2, 0],
            rotate: [0, -dir * 11, dir * 12, dir * 4, 0],
            scale: [1, 1.16, isHeavy ? 1.18 : 1.1, 1.03, 1],
          }
        : {
            x: [0, dir * 14, dir * (isHeavy ? 40 : 30), dir * 18, 0],
            y: [0, -9, 3, -6, 0],
            rotate: [0, -dir * 5, dir * 8, dir * 3, 0],
            scale: [1, 1.06, isHeavy ? 1.12 : 1.08, 1.02, 1],
          };
    case 'calaway':
      // Quick-draw dual recoil kickback
      return {
        x: [0, dir * 8, -dir * 15, dir * 6, -dir * 12, 0],
        y: [0, -2, -4, -1, -3, 0],
        rotate: [0, dir * 3, -dir * 10, -dir * 3, -dir * 9, 0],
        scale: [1, 1.07, 1.02, 1.08, 1.02, 1],
      };
    case 'yuyuchen':
      // Timeless levitation & spatial pendulum twist
      return {
        x: [0, dir * 10, -dir * 6, dir * (isHeavy ? 24 : 16), 0],
        y: [0, -14, -10, -12, 0],
        rotate: [0, -dir * 9, dir * 9, -dir * 4, 0],
        scale: [1, 1.1, isHeavy ? 1.14 : 1.07, 1.04, 1],
      };
    case 'shulk':
      // Monado diagonal arc swing
      return {
        x: [0, -dir * 9, dir * (isHeavy ? 34 : 26), dir * 8, 0],
        y: [0, -11, 5, 0, 0],
        rotate: [0, -dir * 11, dir * 10, dir * 2, 0],
        scale: [1, 1.06, isHeavy ? 1.13 : 1.08, 1.02, 1],
      };
    case 'li':
      // Flowing S-curve water-odachi sweep
      return {
        x: [0, -dir * 10, dir * (isHeavy ? 34 : 26), dir * 12, 0],
        y: [0, -10, 4, -6, 0],
        rotate: [0, -dir * 7, dir * 8, -dir * 3, 0],
        scale: [1, 1.05, isHeavy ? 1.12 : 1.07, 1.03, 1],
      };
    case 'karma':
      // Eerie cursed obsidian geometric levitation & trembling pulse
      return {
        x: [0, -dir * 4, dir * 6, -dir * 4, 0],
        y: [0, -14, -10, -16, 0],
        rotate: [0, -dir * 6, dir * 6, -dir * 3, 0],
        scale: [1, 1.09, isHeavy ? 1.18 : 1.11, 1.04, 1],
      };
      case 'manas':
        // Gentle forest breeze sway & blooming nature staff lift
        return {
          x: [0, -dir * 5, dir * (isHeavy ? 18 : 12), dir * 4, 0],
          y: [0, -11, -7, -3, 0],
          rotate: [0, -dir * 5, dir * 6, -dir * 2, 0],
          scale: [1, 1.07, isHeavy ? 1.14 : 1.08, 1.03, 1],
        };
      case 'lushadela':
        // Serene silver moonlight levitation & celestial invocation
        return {
          x: [0, -dir * 4, dir * (isHeavy ? 14 : 10), 0],
          y: [0, -14, -9, 0],
          rotate: [0, -dir * 4, dir * 5, 0],
          scale: [1, 1.09, isHeavy ? 1.15 : 1.09, 1],
        };
      case 'ailan':
        // Abyssal swordswoman swift shadow lunge
        return {
          x: [0, -dir * 11, dir * (isHeavy ? 36 : 28), dir * 10, 0],
          y: [0, -4, 2, 0, 0],
          skewX: [0, dir * 6, -dir * (isHeavy ? 12 : 8), 0, 0],
          scale: [1, 0.96, isHeavy ? 1.13 : 1.08, 1.02, 1],
        };
      case 'celesa':
        // Tactical commander surge / heavy artillery recoil
        return {
          x: [0, -dir * 6, dir * (isHeavy ? 20 : 12), dir * 4, 0],
          y: [0, -5, -2, 0, 0],
          scale: [1, 1.04, isHeavy ? 1.12 : 1.07, 1.02, 1],
        };
      case 'ine':
        // Lightning-fast rapier fleche thrust
        return {
          x: [0, -dir * 10, dir * (isHeavy ? 44 : 34), dir * 12, 0],
          y: [0, -2, -5, 0, 0],
          skewX: [0, dir * 6, -dir * (isHeavy ? 12 : 8), 0, 0],
          scale: [1, 0.96, isHeavy ? 1.13 : 1.08, 1.02, 1],
        };
      case 'luoluowei':
        // Blindfolded sensory reach & mirror ripple
        return {
          x: [0, -dir * 5, dir * (isHeavy ? 22 : 15), 0],
          y: [0, -8, -4, 0],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.05, isHeavy ? 1.11 : 1.07, 1],
        };
      case 'nitona':
        // Spectral pharaoh float & pyramid curse invocation
        return {
          x: [0, -dir * 5, dir * (isHeavy ? 20 : 14), 0],
          y: [0, -14, -9, -12, 0],
          opacity: [1, 0.72, 1, 0.84, 1],
          rotate: [0, -dir * 4, dir * 4, 0],
          scale: [1, 1.07, isHeavy ? 1.14 : 1.08, 1],
        };
      case 'daioshuke':
        // Mechanical servo overdrive lunge & heavy gear strike
        return {
          x: [0, -dir * 8, dir * (isHeavy ? 36 : 26), dir * 10, 0],
          y: [0, -5, 3, 0, 0],
          rotate: [0, -dir * 6, dir * 7, 0, 0],
          scale: [1, 1.06, isHeavy ? 1.15 : 1.09, 1.02, 1],
        };
      case 'author':
      default:
        return {
          x: [0, -dir * 6, dir * (isHeavy ? 26 : 18), dir * 8, 0],
          y: [0, -8, -3, 0, 0],
          rotate: [0, -dir * 4, dir * 5, 0, 0],
          scale: [1, 1.06, isHeavy ? 1.12 : 1.08, 1.01, 1],
        };
  }
}

export const FighterStageCard: React.FC<FighterStageCardProps> = ({
  player,
  opponent,
  currentRound = 1,
  slotLabel,
  isActiveTurn,
  actionsRemaining,
  actionsTotal,
  floatingEffects,
  combatVfx,
  actionAnim,
  actionCardDefId,
  isHitAnimating,
  hitIsParry,
  animSeq,
  controlLabel,
  isTargetSelected = false,
  canSelectAsTarget = false,
  onSelectTarget,
  isAllyTargetSelected = false,
  canSelectAsAllyTarget = false,
  onSelectAllyTarget,
  climate,
  isLiUltimateCharging = false,
  akatsukiEdgePhase = null,
  akatsukiCinematicVariant = null,
  yuyuchenInfinitePhase = null,
  vaChaosTransformPhase = null,
  vaOrderReturnPhase = null,
  sotetsuMountainCharging = false,
  luoluoweiDelusionPhase = null,
  authorRockingHorsePhase = null,
  daioshukeFloodPhase = null,
  haileyUltimatePhase = null,
  isHaileyBeamHit = false,
  lushadelaPrayerPhase = null,
  celesaBeaconPhase = null,
  ineStarPhase = null,
  isIneStarHit = false,
  kagetsukiHellGateCharging = false,
  isKagetsukiHellGateTarget = false,
  manasBreezeCharging = false,
  endaratFallCharging = false,
  calawayLuckyShotPhase = null,
  hasLivingTeammate = false,
  ailanDaylilyPhase = null,
  isAilanDaylilyTarget = false,
  isBattleWinner = false,
  isProtectedBySummons = false,
  nitonaPendingEntombTriggers = 0,
  difficulty = 'normal',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const [hpTooltipPos, setHpTooltipPos] = useState<{
    left: number;
    top: number;
    placement: 'above' | 'below';
  } | null>(null);
  const hpBarAreaRef = useRef<HTMLDivElement | null>(null);

  const openHpTooltip = useCallback(() => {
    const el = hpBarAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 296;
    const margin = 12;
    const centeredLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - tooltipWidth - margin, centeredLeft));
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'above' | 'below' = spaceBelow < 320 && rect.top > spaceBelow ? 'above' : 'below';
    const top = placement === 'below' ? rect.bottom + 8 : rect.top - 8;
    setHpTooltipPos({ left, top, placement });
  }, []);

  const closeHpTooltip = useCallback(() => {
    setHpTooltipPos(null);
  }, []);

  useEffect(() => {
    if (!hpTooltipPos) return;
    const handleDismiss = () => setHpTooltipPos(null);
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);
    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
    };
  }, [hpTooltipPos]);
  const charDef = getEffectiveCharacterDefinition(player.charId, difficulty);
  const alive = isFighterAlive(player);
  const isImprisoned = isFighterImprisoned(player);
  const isAilanSleeping = player.charId === 'ailan' && !alive && player.ailanPendingReviveRounds > 0;
  const ailanDrPct = Math.min(30, player.ailanDeathErosionStacks * 3);
  const ailanSpdGain = Math.min(5, player.ailanDeathErosionStacks);
  const ailanReviveForecastText = !alive
    ? player.ailanPendingReviveRounds > 0
      ? `預計 ${player.ailanPendingReviveRounds} 回合後復活`
      : '無法復活'
    : player.ailanRevivesRemaining <= 0
      ? '已無復活次數'
      : !hasLivingTeammate
        ? '無存活隊友(不復活)'
        : `預計 ${player.ailanNextReviveCoffin ? 2 : 1} 回合後`;
  const hpPercent = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const isRight = player.side === 'right';
  const dir = isRight ? -1 : 1;
  const wetStacks = getWetStacks(player);
  const liWetBonusPct = Math.round(wetStacks * 2.5 * 10) / 10;
  const totalAtkPctBuff = Math.round(
    player.timedModifiers
      .filter((m) => m.type === 'atk_pct_buff')
      .reduce((sum, m) => sum + m.amount, 0) * 10
  ) / 10;
  const totalFlatAtkBuff = Math.round(
    player.timedModifiers
      .filter((m) => m.type === 'atk_buff')
      .reduce((sum, m) => sum + m.amount, 0) * 10
  ) / 10;
  const hasDamageVfx = Boolean(combatVfx && combatVfx.damageSeq > 0);
  const hasHealVfx = Boolean(combatVfx && combatVfx.healSeq > 0);
  const hasSpeedUpVfx = Boolean(combatVfx && combatVfx.speedUpSeq > 0);
  const hasSpeedDownVfx = Boolean(combatVfx && combatVfx.speedDownSeq > 0);
  const pendingMonadoArts = [
    player.shulkPendingDoubleSpeed && '突',
    player.shulkPendingFreeSwap && '襲',
    player.shulkPendingShield && '守',
    player.shulkPendingSlashBoost && '殺',
    player.shulkPendingStun && '鎮',
  ].filter(Boolean) as string[];

  const armorDrPct = Math.min(100, Math.round(player.armor * 0.7 * 10) / 10);
  const isTwin = !player.isSummon && player.charId === 'vivian_anastasia';
  const vivianHpVal = Math.max(0, player.vivianHp ?? (isTwin ? Math.min(450, player.hp) : 0));
  const anastasiaHpVal = Math.max(0, player.anastasiaHp ?? (isTwin ? Math.max(0, player.hp - vivianHpVal) : 0));
  const isAnastasiaFront = isTwin && player.twinMode === 'anastasia' && anastasiaHpVal > 0;
  const isNegativeMirror = Boolean(player.isNegativeMirror);
  const isCriticalHp = alive && !isNegativeMirror && hpPercent < 25;

  // Build structured tooltip entries for HP bar hover inspection
  const tooltipDebuffs: TooltipItem[] = [];
  if (wetStacks > 0) {
    const wetMods = player.timedModifiers.filter((m) => m.type === 'wet');
    const maxRounds = wetMods.reduce((m, cur) => Math.max(m, cur.roundsRemaining), 0);
    const failPct = Math.round(getWetFailChance(player) * 100);
    tooltipDebuffs.push({
      label: `潮濕 ×${wetStacks}`,
      detail: `出牌失手 ${failPct}%（${player.charId === 'li' ? `璃免疫失手 · 傷害 +${liWetBonusPct}%` : '上限 60%'}）· 最長剩 ${maxRounds}T`,
      tone: 'debuff',
    });
  }
  if (player.bleedStacks > 0) {
    tooltipDebuffs.push({
      label: `流血 ×${player.bleedStacks}`,
      detail: `回合末受到 ${player.bleedStacks * 4} 破甲傷害`,
      tone: 'debuff',
    });
  }
  if (player.poisonStacks > 0) {
    tooltipDebuffs.push({
      label: `劇毒 ×${player.poisonStacks}`,
      detail: `回合初 -${player.poisonStacks * 5} 命 · 攻擊 -${player.poisonStacks * 2}`,
      tone: 'debuff',
    });
  }
  if (player.stunSkipActions > 0) {
    tooltipDebuffs.push({
      label: `暈眩 ×${player.stunSkipActions}`,
      detail: `將錯過 ${player.stunSkipActions} 次出牌機會`,
      tone: 'debuff',
    });
  }
  for (const m of player.timedModifiers) {
    if (m.type === 'heal_reduction') {
      tooltipDebuffs.push({
        label: `降療 ${m.amount}%`,
        detail: `回復效果降低 · 剩 ${m.roundsRemaining}T`,
        tone: 'debuff',
      });
    } else if (m.type === 'demon_grasp') {
      tooltipDebuffs.push({
        label: '惡魔之握',
        detail: `已累計降速 -${m.amount}（上限 8）`,
        tone: 'debuff',
      });
    } else if (m.type === 'speed_debuff') {
      tooltipDebuffs.push({
        label: `${m.label} -${m.amount}速`,
        detail: `速度降低 · 剩 ${m.roundsRemaining}T`,
        tone: 'debuff',
      });
    }
  }
  for (const fu of player.pendingFollowUps) {
    tooltipDebuffs.push({
      label: fu.label || '逐烈追擊',
      detail: `下次出牌後受到 ${fu.damage} 傷害`,
      tone: 'debuff',
    });
  }
  if (player.karmaCurseVulnStacks > 0) {
    tooltipDebuffs.push({
      label: `詛咒易傷 +${+(player.karmaCurseVulnStacks * 1.5).toFixed(1)}%`,
      detail: `詛咒儀式永久增傷（${player.karmaCurseVulnStacks} 層，不可清除）`,
      tone: 'debuff',
    });
  }
  if (player.karmaAttackCurseActive) {
    tooltipDebuffs.push({
      label: '業之詛咒 -20%傷',
      detail: '攻擊業所受反噬，下一次攻擊傷害降低 20%',
      tone: 'debuff',
    });
  }
  if (player.charId !== 'ailan' && player.ailanDeathErosionStacks > 0) {
    tooltipDebuffs.push({
      label: `死亡侵蝕 ${player.ailanDeathErosionStacks}/8`,
      detail: `艾蘭深淵侵蝕，疊滿 8 層時直接死亡（尚差 ${Math.max(0, 8 - player.ailanDeathErosionStacks)} 層）`,
      tone: 'debuff',
    });
  }
  if (isImprisoned) {
    tooltipDebuffs.push({
      label: '日光蘭禁錮',
      detail: '在艾蘭．希耶妲復活前無法行動、無法被指定為目標，且無法觸發被動',
      tone: 'debuff',
    });
  }
  if ((player.luoNextDmgHalvedStacks ?? 0) > 0) {
    const timers = player.luoDmgHalvedTimers ?? [];
    const maxRem = timers.length > 0 ? Math.max(...timers) : 2;
    tooltipDebuffs.push({
      label: `盲人指物 -50%傷 ×${player.luoNextDmgHalvedStacks}`,
      detail: `接下來 ${player.luoNextDmgHalvedStacks} 次造成的傷害降低 50%（最長剩 ${maxRem} 回合後消失）`,
      tone: 'debuff',
    });
  }
  if (player.nextPlayFumble) {
    tooltipDebuffs.push({
      label: '下次出牌失手',
      detail: '下次出牌時必定失手，本次出牌無效',
      tone: 'debuff',
    });
  }
  const pyramidSealedHandCount = player.hand.filter(
    (c) => (c.pyramidSealedRounds ?? 0) > 0
  ).length;
  if (pyramidSealedHandCount > 0) {
    tooltipDebuffs.push({
      label: `金字塔封印手牌 ×${pyramidSealedHandCount}`,
      detail: `手牌中有 ${pyramidSealedHandCount} 張被封入金字塔，無法打出也無法丟棄（不影響「白影流光萬破敵」）`,
      tone: 'debuff',
    });
  }
  if (player.nitonaTombAppliedThisRound) {
    tooltipDebuffs.push({
      label: '三角陵墓已作用（本回合）',
      detail: '本回合已承受「三角陵墓」，同回合不可再次疊加三角陵墓',
      tone: 'debuff',
    });
  }

  const tooltipBuffs: TooltipItem[] = [];
  if (totalAtkPctBuff > 0) {
    const atkMods = player.timedModifiers.filter((m) => m.type === 'atk_pct_buff');
    const maxAtkT = atkMods.reduce((m, cur) => Math.max(m, cur.roundsRemaining), 0);
    const atkGain = player.atk - player.baseAtk;
    tooltipBuffs.push({
      label: `攻擊力增益 +${totalAtkPctBuff}%`,
      detail: `目前攻擊 ${player.atk}（基礎 ${player.baseAtk}${atkGain >= 0 ? `，+${atkGain}` : `，${atkGain}`}）· 最長剩 ${maxAtkT}T`,
      tone: 'buff',
    });
  }
  if (totalFlatAtkBuff > 0) {
    const flatAtkMods = player.timedModifiers.filter((m) => m.type === 'atk_buff');
    const maxFlatAtkT = flatAtkMods.reduce((m, cur) => Math.max(m, cur.roundsRemaining), 0);
    tooltipBuffs.push({
      label: `攻擊力提升 +${totalFlatAtkBuff}`,
      detail: `目前攻擊 ${player.atk}（含 +${totalFlatAtkBuff} 固定攻擊）· 最長剩 ${maxFlatAtkT}T`,
      tone: 'buff',
    });
  }
  const liHealBoostMods = player.timedModifiers.filter((m) => m.type === 'li_heal_boost');
  if (liHealBoostMods.length > 0) {
    const totalBoost = liHealBoostMods.reduce((s, m) => s + m.amount, 0);
    const maxBoostT = liHealBoostMods.reduce((m, cur) => Math.max(m, cur.roundsRemaining), 0);
    tooltipBuffs.push({
      label: `被動回復增幅 +${totalBoost}%`,
      detail: `${liHealBoostMods.map((m) => `${m.label}+${m.amount}%(${m.roundsRemaining}T)`).join('、')} · 最長剩 ${maxBoostT}T`,
      tone: 'buff',
    });
  }
  if (player.liWaterShieldCharges > 0) {
    tooltipBuffs.push({
      label: `水袖護盾 ×${player.liWaterShieldCharges}`,
      detail: `接下來 ${player.liWaterShieldCharges} 次受擊減傷 40%`,
      tone: 'buff',
    });
  }
  if (player.iaiParryStacks > 0) {
    tooltipBuffs.push({
      label: `居合閃 ×${player.iaiParryStacks}`,
      detail: '格擋並反彈 75% 原始傷害',
      tone: 'buff',
    });
  }
  if (player.halfDamageShieldStacks > 0) {
    tooltipBuffs.push({
      label: `剛盾減半 ×${player.halfDamageShieldStacks}`,
      detail: '下次受擊傷害減半',
      tone: 'buff',
    });
  }
  if (player.dodgeStacks > 0) {
    tooltipBuffs.push({
      label: `霧隱閃避 ×${player.dodgeStacks}`,
      detail: '必定閃避下一次直接攻擊',
      tone: 'buff',
    });
  }
  if (player.weigoStacks > 0) {
    tooltipBuffs.push({
      label: `威合 ×${player.weigoStacks}`,
      detail: `下次拔刀斬傷害 ${Math.pow(2, player.weigoStacks)} 倍`,
      tone: 'buff',
    });
  }
  if (player.marchStacks > 0) {
    tooltipBuffs.push({
      label: `行軍 ×${player.marchStacks}`,
      detail: '下次造成傷害後 +3 速（2T）',
      tone: 'buff',
    });
  }
  if (player.rememberPlayedCardsThisRound) {
    tooltipBuffs.push({
      label: '從長計議',
      detail: `已鎖定 ${player.rememberedCardUids.length} 張牌，下回合必抽`,
      tone: 'buff',
    });
  }
  if (player.discardSpeedBoostActive) {
    tooltipBuffs.push({
      label: '棄牌加速 +2速',
      detail: '持續至下次出牌後解除（不可疊加）',
      tone: 'buff',
    });
  }
  if (player.shulkDoubleSpeedActive) {
    tooltipBuffs.push({ label: '秘式·突', detail: '本回合速度翻倍生效中', tone: 'buff' });
  }
  if (player.shulkFreeSwapActive) {
    tooltipBuffs.push({ label: '秘式·襲', detail: '本回合換位不耗行動次數', tone: 'buff' });
  }
  if (player.shulkJumpDeputyCharges > 0) {
    tooltipBuffs.push({
      label: `襲·副將強襲 ×${player.shulkJumpDeputyCharges}`,
      detail: '接下來打敵方副將傷害 +20%',
      tone: 'buff',
    });
  }
  if (player.shulkJumpDodgeCharges > 0) {
    tooltipBuffs.push({
      label: `秘式·襲閃 ×${player.shulkJumpDodgeCharges}`,
      detail: '受擊有 30% 機率閃避',
      tone: 'buff',
    });
  }
  if (player.shulkShieldCharges > 0) {
    tooltipBuffs.push({
      label: `秘式·守 ×${player.shulkShieldCharges}`,
      detail: '受擊傷害減免 65%',
      tone: 'buff',
    });
  }
  if (player.shulkSlashBoostActive) {
    tooltipBuffs.push({ label: '秘式·殺', detail: '本回合制裁 +35% 傷', tone: 'buff' });
  }
  if (player.shulkStunCharges > 0) {
    tooltipBuffs.push({
      label: `秘式·鎮 ×${player.shulkStunCharges}`,
      detail: '制裁命中附加暈眩',
      tone: 'buff',
    });
  }
  if (pendingMonadoArts.length > 0) {
    tooltipBuffs.push({
      label: `秘式蓄勢 [${pendingMonadoArts.join('/')}]`,
      detail: '將於下回合開始時啟用',
      tone: 'buff',
    });
  }
  if (player.pendingSpeedBuffs.length > 0) {
    const pendingSpd = player.pendingSpeedBuffs.reduce((s, b) => s + b.amount, 0);
    tooltipBuffs.push({
      label: `下回合加速 +${pendingSpd}`,
      detail: '下回合開始生效（持續 2T）',
      tone: 'buff',
    });
  }
  for (const m of player.timedModifiers) {
    if (m.type === 'speed_buff') {
      tooltipBuffs.push({
        label: `${m.label} +${m.amount}速`,
        detail: `速度提升 · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'damage_reduction') {
      tooltipBuffs.push({
        label: `${m.label} 減傷${m.amount}%`,
        detail: `傷害減免 · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'maneuver') {
      tooltipBuffs.push({
        label: '縱橫戰場',
        detail: `每次出牌吸取生命 · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'claim_life') {
      tooltipBuffs.push({
        label: '索命反彈 65%',
        detail: `反彈 65% 傷害 · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'karma_descent') {
      tooltipBuffs.push({
        label: `惡神降臨 +${+(m.amount).toFixed(1)}%最大命`,
        detail: `造成傷害額外附加對手最大生命 ${+(m.amount).toFixed(1)}% · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    }
  }
  if (player.karmaBloodDebtBonus > 0) {
    tooltipBuffs.push({
      label: `血債血償 +${player.karmaBloodDebtBonus}傷`,
      detail: `下次攻擊額外附加 ${player.karmaBloodDebtBonus} 點傷害`,
      tone: 'buff',
    });
  }
  if (player.karmaEyeForEyeCharges > 0) {
    tooltipBuffs.push({
      label: `以眼還眼 ×${player.karmaEyeForEyeCharges}`,
      detail: '被附加負面狀態時，立即反附相同狀態給隨機對手',
      tone: 'buff',
    });
  }
  if (player.karmaBoneArmor > 0) {
    tooltipBuffs.push({
      label: `不祥遺骨 +${player.karmaBoneArmor}甲`,
      detail: '提供護甲直至下次被直接攻擊後消散',
      tone: 'buff',
    });
  }
  for (const rec of player.tenkoRecords) {
    tooltipBuffs.push({
      label: `天合蓄力 [${rec.totalDamage}]`,
      detail: `尚可紀錄 ${rec.hitsRemaining} 次圓月斬`,
      tone: 'buff',
    });
  }
  for (const rec of player.bladeRecords) {
    const sum = rec.recordedHits.reduce((a, b) => a + b, 0);
    tooltipBuffs.push({
      label: `刃閃無涯 [${sum}]`,
      detail: `已紀錄 ${rec.recordedHits.length}/${rec.maxHits} 次 · 剩 ${rec.roundsRemaining}T`,
      tone: 'buff',
    });
  }

  const karmaBoneAtkPct =
    player.karmaBoneAtkPct > 0 ? player.karmaBoneAtkPct : player.karmaBoneAtkStacks * 9;
  if (player.karmaBoneAtkStacks > 0) {
    tooltipBuffs.push({
      label: `不祥遺骨 攻擊+${+karmaBoneAtkPct.toFixed(1)}%`,
      detail: `持續至下次出牌後解除（${player.karmaBoneAtkStacks} 層）`,
      tone: 'buff',
    });
  }
  if (player.manasStreamArmor > 0) {
    tooltipBuffs.push({
      label: `沿溪護甲 +${player.manasStreamArmor}`,
      detail: '持續至瑪娜絲下次出牌為止',
      tone: 'buff',
    });
  }
  if (player.lushadelaMoonBoostCount > 0) {
    tooltipBuffs.push({
      label: `祭月奉神 +${player.lushadelaMoonBoostCount * 80}%`,
      detail: `下次「冷月長明」判定效果提升 ${player.lushadelaMoonBoostCount * 80}%（可疊加）`,
      tone: 'buff',
    });
  }
  if (player.lushadelaPrayerActive) {
    tooltipBuffs.push({
      label: '月神祈求（80%連判）',
      detail: '本回合每有任一角色出牌，立即觸發 80%（滿月 100%）效果的「冷月長明」',
      tone: 'buff',
    });
  }
  if (player.charId === 'ailan' && player.ailanDeathErosionStacks > 0) {
    const ailanDr = Math.min(30, player.ailanDeathErosionStacks * 3);
    const ailanSpd = Math.min(5, player.ailanDeathErosionStacks);
    tooltipBuffs.push({
      label: `死亡侵蝕 ×${player.ailanDeathErosionStacks}`,
      detail: `提供 ${ailanDr}% 傷害減免（上限 30%）與 +${ailanSpd} 速度（上限 +5）`,
      tone: 'buff',
    });
  }
  if (player.ailanNextReviveReincarnation) {
    tooltipBuffs.push({
      label: '輪迴再戰蓄勢',
      detail: '下次復活時獲得 2 層「死亡侵蝕」',
      tone: 'buff',
    });
  }
  if (player.ailanNextReviveCoffin) {
    tooltipBuffs.push({
      label: '鐵棺入墳蓄勢',
      detail: '下次復活延後至 2 回合後，並為對手全體附加 1 層「死亡侵蝕」',
      tone: 'buff',
    });
  }
  if (player.ailanDaylilyPrimed) {
    tooltipBuffs.push({
      label: '日光蘭之境蓄勢',
      detail: '下次死亡進入沉眠時，為對方全體附加 1 層「死亡侵蝕」，並指定禁錮 1 名對手至艾蘭復活為止',
      tone: 'buff',
    });
  }
  if (player.ailanDeathPriceAtkBoostPct > 0) {
    tooltipBuffs.push({
      label: `死亡代償 +${+player.ailanDeathPriceAtkBoostPct.toFixed(1)}%傷`,
      detail: `艾蘭深淵代償賜福，下次直接攻擊傷害提升 ${+player.ailanDeathPriceAtkBoostPct.toFixed(1)}%`,
      tone: 'buff',
    });
  }
  if (player.charId === 'celesa' && !player.isSummon) {
    tooltipBuffs.push({
      label: `兵權戰術 ${player.celesaTacticsStacks}/10`,
      detail: `每層提升 4% 攻擊力（目前 +${player.celesaTacticsStacks * 4}%）· 每次棄牌額外 +1 層${
        player.celesaTacticsStacks >= 8
          ? ' · 已達 8 層，每次出牌可多出一張'
          : ' · 達 8 層後每次出牌可多出一張'
      }`,
      tone: 'buff',
    });
  }
  if (player.celesaRetreatDrCharges > 0) {
    tooltipBuffs.push({
      label: `掩護撤退 ×${player.celesaRetreatDrCharges}`,
      detail: `接下來 ${player.celesaRetreatDrCharges} 次受擊獲得 75% 傷害減免`,
      tone: 'buff',
    });
  }
  if (isProtectedBySummons) {
    tooltipBuffs.push({
      label: '召喚物護主',
      detail: '場上最多 3 隻召喚物；存活時雖可指定瑟蕾莎為目標，但傷害將由召喚物承擔並可溢出鏈接',
      tone: 'buff',
    });
  }
  if ((player.ineOpeningStacks ?? 0) > 0) {
    tooltipBuffs.push({
      label: '起手',
      detail: '強化下次「突刺」傷害翻倍並附加「入陣」（下次出牌後消失，無法被對手解除）',
      tone: 'buff',
    });
  }
  if ((player.ineIntoArrayStacks ?? 0) > 0) {
    tooltipBuffs.push({
      label: '入陣',
      detail: '強化下次「上挑」傷害 ×4 並附加「流星」（下次出牌後消失，無法被對手解除）',
      tone: 'buff',
    });
  }
  if ((player.ineMeteorRounds ?? 0) > 0) {
    tooltipBuffs.push({
      label: `流星 (${player.ineMeteorRounds}T)`,
      detail: `強化「碎星」傷害 ×8（剩 ${player.ineMeteorRounds} 回合，施放碎星後將清除自身所有效果）`,
      tone: 'buff',
    });
  }
  if ((player.luoDelusionCharges ?? 0) > 0) {
    tooltipBuffs.push({
      label: `妄想成真 ×${player.luoDelusionCharges}`,
      detail: `接下來 ${player.luoDelusionCharges} 次出牌強制判定猜對並化為猜測牌面`,
      tone: 'buff',
    });
  }
  if (player.luoDoubleGuessNext) {
    tooltipBuffs.push({
      label: '心如明鏡 · 下次猜對雙倍',
      detail: '下次猜測正確時獲得雙倍效果（不可疊加；猜錯將直接消失）',
      tone: 'buff',
    });
  }
  if (player.luoFreeSwapActive) {
    tooltipBuffs.push({
      label: '心如明鏡 · 本回合免費換位',
      detail: '本回合可不消耗出牌機會任意交換前鋒與副將',
      tone: 'buff',
    });
  }
  if (player.luoFreeSwapPending) {
    tooltipBuffs.push({
      label: '下回合心如明鏡免費換位',
      detail: '將於下回合獲得不消耗出牌次數的換位能力',
      tone: 'buff',
    });
  }
  if (player.nitonaNextTombDoubleDuration) {
    tooltipBuffs.push({
      label: '聖棺審判蓄勢（陵墓時間×2）',
      detail: '下次「三角陵墓」的封印作用時間翻倍',
      tone: 'buff',
    });
  }
  if (player.nitonaSunBlessingActive) {
    tooltipBuffs.push({
      label: '太陽庇佑生效中',
      detail: '本回合每有角色打出一張牌，妮托娜立即恢復 2% 日光能量',
      tone: 'buff',
    });
  }
  if (nitonaPendingEntombTriggers > 0) {
    tooltipBuffs.push({
      label: `神封待發 ×${nitonaPendingEntombTriggers}`,
      detail: '下回合開始時隨機將場上 8 張牌封入金字塔至該回合結束',
      tone: 'buff',
    });
  }
  if ((player.daioshukeSignalFloodRounds ?? 0) > 0) {
    tooltipBuffs.push({
      label: `洪流全符號啟動 (${player.daioshukeSignalFloodRounds}T)`,
      detail: '套用速度+4、反彈 50% 傷、每次多出 1 張、每出牌回 1% 命、+30 護甲、攻擊翻倍、下回可無限換位',
      tone: 'buff',
    });
  }
  if (player.daioshukeFreeSwapActive) {
    tooltipBuffs.push({
      label: '＆＊＃ · 本回合無限換位',
      detail: '本回合可不消耗出牌次數無限制調換己方前鋒與副將',
      tone: 'buff',
    });
  }
  if (player.daioshukeFreeSwapPending) {
    tooltipBuffs.push({
      label: '下回合＆＊＃無限換位',
      detail: '將於下回合獲得不消耗出牌次數、無限制調換己方前鋒與副將的能力',
      tone: 'buff',
    });
  }
  if (player.daioshukeExtraPlayNext) {
    tooltipBuffs.push({
      label: '電容＃＊＊蓄勢（下次多出 1 張）',
      detail: '下次輪到戴奧修克出牌時，行動次數額外 +1',
      tone: 'buff',
    });
  }
  if ((player.vaAnastasiaGuardCharges ?? 0) > 0) {
    const rounds = player.vaAnastasiaGuardRounds ?? 0;
    tooltipBuffs.push({
      label: `異世庇佑 ×${player.vaAnastasiaGuardCharges}${rounds > 0 ? ` (${rounds}T)` : ''}`,
      detail: `接下來 ${player.vaAnastasiaGuardCharges} 次受到的傷害由 Vivian 與 Anastasia 共同承擔${rounds > 0 ? `（剩餘 ${rounds} 回合消散）` : ''}`,
      tone: 'buff',
    });
  }
  if (
    isTwin &&
    !isNegativeMirror &&
    player.twinMode === 'anastasia' &&
    (player.vaChaosAtkBuffs?.length ?? 0) > 0
  ) {
    const totalChaosAtk = (player.vaChaosAtkBuffs ?? []).reduce(
      (s, b) => s + (b.remainingPlays > 0 ? b.amount : 0),
      0
    );
    const maxRemPlays = (player.vaChaosAtkBuffs ?? []).reduce(
      (m, b) => Math.max(m, b.remainingPlays),
      0
    );
    if (totalChaosAtk > 0) {
      tooltipBuffs.push({
        label: `天紊地滅 攻+${totalChaosAtk} (剩${maxRemPlays}次出牌)`,
        detail: '僅作用於 Anastasia 後續出牌，切換為 Vivian 時不保留',
        tone: 'buff',
      });
    }
  }
  if (isTwin && !isNegativeMirror && (player.vaOrderEnergy ?? 0) > 0) {
    tooltipBuffs.push({
      label: `秩序能量 ${player.vaOrderEnergy ?? 0}/10`,
      detail: 'Anastasia 出牌累積；Vivian 使用「守恆之箭／本源律法」時自動消耗至多 3 層強化',
      tone: 'buff',
    });
  }
  if (isTwin && !isNegativeMirror && (player.vaChaosEnergy ?? 0) > 0) {
    tooltipBuffs.push({
      label: `渾沌能量 ${player.vaChaosEnergy ?? 0}/10`,
      detail: 'Vivian 出牌累積；Anastasia 使用「亂流斥候／天紊地滅」時自動消耗至多 3 層強化',
      tone: 'buff',
    });
  }
  const barrierMods = player.timedModifiers.filter((m) => m.type === 'barrier' && m.amount > 0);
  const totalBarrier = barrierMods.reduce((sum, m) => sum + m.amount, 0);
  const barrierMaxRounds = barrierMods.reduce((max, m) => Math.max(max, m.roundsRemaining), 0);
  if (totalBarrier > 0) {
    tooltipBuffs.push({
      label: `屏障 ${totalBarrier}`,
      detail: `每 1 點屏障抵擋 1 點傷害 · 最長剩 ${barrierMaxRounds}T`,
      tone: 'buff',
    });
  }
  for (const m of player.timedModifiers) {
    if (m.type === 'manas_vitality') {
      tooltipBuffs.push({
        label: '生機 6%/T',
        detail: `每回合初回復 6% 已損生命（滿血溢出 50% 轉屏障）· 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'heal_boost') {
      tooltipBuffs.push({
        label: `落葉歸根 治療+${m.amount}%`,
        detail: `受到的治療效果提升 ${m.amount}% · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'debuff_immunity') {
      tooltipBuffs.push({
        label: '希望之種 免疫負面',
        detail: `免疫任何負面效果 · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'manas_breeze') {
      tooltipBuffs.push({
        label: '森意徐風 5.5%',
        detail: `自己與隊友每次出牌皆為對方回復 5.5% 已損生命（滿血溢出 50% 轉屏障）· 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'daioshuke_reflect') {
      tooltipBuffs.push({
        label: '電容＃＆＆ 反彈 50% 傷害',
        detail: `反彈所受攻擊傷害的 50% · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'daioshuke_play_heal') {
      tooltipBuffs.push({
        label: '電容＆＆＆ 每出牌回 1%',
        detail: `每有角色打出一張牌，恢復 1% 最大生命 · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    } else if (m.type === 'daioshuke_double_atk') {
      tooltipBuffs.push({
        label: '電容＊＊＊ 攻擊力翻倍',
        detail: `攻擊力提升為 200% · 剩 ${m.roundsRemaining}T`,
        tone: 'buff',
      });
    }
  }

  // Armor breakdown
  const armorMods = player.timedModifiers.filter((m) => m.type === 'armor');
  const armorBreakdownParts: string[] = [];
  if (charDef.baseArmor > 0) {
    armorBreakdownParts.push(
      player.baseArmorClearedThisRound
        ? `基礎 ${charDef.baseArmor}（本回合已清空，下回恢復）`
        : `基礎 ${charDef.baseArmor}`
    );
  }
  if (player.karmaBoneArmor > 0) {
    armorBreakdownParts.push(`不祥遺骨 +${player.karmaBoneArmor}(至下次受擊)`);
  }
  if (player.manasStreamArmor > 0) {
    armorBreakdownParts.push(`沿溪而行 +${player.manasStreamArmor}(至瑪娜絲下次出牌)`);
  }
  for (const m of armorMods) {
    armorBreakdownParts.push(`${m.label} +${m.amount}(${m.roundsRemaining}T)`);
  }

  // Passive cooldown / trigger status (never reveals Shulk's secret choice)
  const passiveCooldownLines: string[] = [];
  if (player.isSummon) {
    passiveCooldownLines.push(
      player.summonPendingActivation
        ? '召喚物待命：將於下回合開始時啟動並可出牌（手牌上限 4 張）'
        : player.summonRoundsRemaining == null
          ? '召喚物駐場中：究極兵器不會自行消失（手牌上限 4 張）'
          : `召喚物駐場中：剩餘 ${player.summonRoundsRemaining} 回合後自動消失（手牌上限 4 張）`
    );
  } else if (player.charId === 'shulk') {
    const nextVisionRound = currentRound % 2 === 1 ? currentRound + 2 : currentRound + 1;
    passiveCooldownLines.push(
      `本源窺探：每兩回合開始時發動（不可連選相同屬性 · 第 ${nextVisionRound} 回合再次窺探）`
    );
  } else if (player.charId === 'kagetsuki') {
    passiveCooldownLines.push(
      player.shadowPassiveUsedThisRound
        ? '影隱：本回合首擊閃避已觸發（下回合重置）'
        : '影隱：本回合首擊閃避就緒（30% 機率閃避）'
    );
  } else if (player.charId === 'sotetsu') {
    passiveCooldownLines.push(
      player.baseArmorClearedThisRound
        ? '重鎧：基礎 12 甲本回合已消耗（下回合重置）'
        : difficulty === 'simple'
          ? '重鎧：每回合基礎 12 甲生效中'
          : '重鎧：每回合基礎 12 甲生效中（每損 2 甲回 1% 已損命）'
    );
    if (difficulty !== 'simple') {
      passiveCooldownLines.push(
        player.sotetsuHealRecorded > 0
          ? `百戰盔甲：本回合已紀錄 ${Math.min(150, player.sotetsuHealRecorded)} / 150 傷（下回合初觸發）`
          : '百戰盔甲：尚無紀錄回復傷害（每回合結算，上限 150）'
      );
    }
  } else if (player.charId === 'yuyuchen') {
    passiveCooldownLines.push(
      `無窮大使：輪轉時空 ${player.timeRotationStacks} 層（+${Math.min(8, player.timeRotationStacks)} 速 · ${Math.min(40, player.timeRotationStacks * 2)}% 減傷 · +${Math.min(30, +(player.timeRotationStacks * 2.5).toFixed(1))}% 傷，不可清除）`
    );
  } else if (player.charId === 'li') {
    const missingHp = Math.max(0, player.maxHp - player.hp);
    const totalHealBoost = liHealBoostMods.reduce((s, m) => s + m.amount, 0);
    const estNextHeal = Math.round(missingHp * 0.08 * (1 + totalHealBoost / 100));
    passiveCooldownLines.push(
      `流水銀刀：下回合初預估回復 ${estNextHeal} 命（單擊上限 ${Math.round(player.maxHp * 0.17)} · 獲潮濕回 1% 已損命 · 免疫潮濕失手／流血／劇毒）`
    );
  } else if (player.charId === 'idiyas') {
    const wsCount = player.hand.filter((c) => c.defId === 'idy_white_shadow').length;
    passiveCooldownLines.push(
      `白影流光：手牌含 ${wsCount}/4 張白影（常駐減傷 ${wsCount * 13}%）`
    );
  } else if (player.charId === 'calaway') {
    passiveCooldownLines.push(
      `西部槍手：鷹眼 ${player.eagleEyeStacks}/3 · 連射 ${player.rapidFireStacks}/3`
    );
  } else if (player.charId === 'akatsuki') {
    passiveCooldownLines.push(
      `劍道形態：目前為「${player.stance === 'edge' ? '鋒刃' : '心合'}」牌組`
    );
  } else if (player.charId === 'endarat') {
    passiveCooldownLines.push(
      player.stance === 'hell'
        ? '地獄形態：已下馬（基礎速度 16）'
        : difficulty === 'simple'
          ? '騎士形態：320 命 / 100 攻 / 37 速（倒地後進入地獄形態）'
          : '騎士形態：每回合開始自動觸發「踐踏」'
    );
  } else if (player.charId === 'karma') {
    passiveCooldownLines.push(
      '惡神指引：無法主動行動 · 隊友受敵卡牌攻擊時可反擊出 1 張牌 · 攻擊業的敵人下擊降傷 20%（陣亡回隊友 50% 已損命 / +70攻 / +12速）'
    );
    passiveCooldownLines.push(
      '晝夜氣候：白晝牌效 -20%（烈陽 -40%）· 黑夜牌效 +20%（永夜 +40%）'
    );
    if (player.karmaDescentLockPlays > 0) {
      passiveCooldownLines.push(
        `惡神降臨封牌：剩餘 ${player.karmaDescentLockPlays} 次出牌機會必不出手`
      );
    }
  } else if (player.charId === 'manas') {
    if (difficulty === 'simple') {
      passiveCooldownLines.push(
        player.manasReviveUsed
          ? '森隱命息：已觸發（每場對戰限 1 次）'
          : '森隱命息：復活就緒（自己或隊友陣亡時以 35% 最大生命復活，每場限 1 次；無法復活 8 層死亡侵蝕即死者）'
      );
      const guidePct = 100 - (player.manasForestGuideUses % 5) * 10;
      passiveCooldownLines.push(
        `牌效輪迴：森命為引 ${guidePct}%（第 ${(player.manasForestGuideUses % 5) + 1}/5 次）`
      );
    } else {
      passiveCooldownLines.push(
        player.manasReviveRainCooldown > 0
          ? `森隱命息：冷卻中（需再經 ${player.manasReviveRainCooldown} 次降雨氣候重置，進度 ${5 - player.manasReviveRainCooldown}/5）`
          : '森隱命息：復活就緒（自己或隊友陣亡時立即以 35% 最大生命復活；無法復活 8 層死亡侵蝕即死者）'
      );
      const guidePct = 100 - (player.manasForestGuideUses % 5) * 10;
      const streamPct = 100 - (player.manasStreamUses % 5) * 10;
      passiveCooldownLines.push(
        `牌效輪迴：森命為引 ${guidePct}%（第 ${(player.manasForestGuideUses % 5) + 1}/5 次）· 沿溪而行 ${streamPct}%（第 ${(player.manasStreamUses % 5) + 1}/5 次）`
      );
    }
    passiveCooldownLines.push(
      '自然屏障與雨候：全技能可選自身或隊友，滿血溢出回復 50% 轉屏障(2T) · 降雨出牌自回 0.5% 最大命 · 暴風雨速 +7 / 受傷 +20%'
    );
  } else if (player.charId === 'lushadela') {
    const fullMoonActiveHere = Boolean(climate && isFullMoon(climate));
    const rainActiveHere = Boolean(climate && isRainClimate(climate));
    const curBasePct = Math.round(100 * (fullMoonActiveHere ? 1.25 : 1) * (rainActiveHere ? 0.5 : 1) * 10) / 10;
    const prayerPctHere = Math.round(80 * (fullMoonActiveHere ? 1.25 : 1) * (rainActiveHere ? 0.5 : 1) * 10) / 10;
    passiveCooldownLines.push(
      `冷月長明：場上月之魔法陣持續判定中（當前基礎 ${curBasePct}% · 傷害至少 15 · 減速上限 6，滿限改回自 ${
        Math.round(3 * (fullMoonActiveHere ? 1.25 : 1) * (rainActiveHere ? 0.5 : 1) * 100) / 100
      }% · 手牌上限 5${fullMoonActiveHere ? ' · 滿月效果增強 25%' : ''}${
        rainActiveHere ? ' · 降雨系只發揮 50% 效果' : ''
      }）`
    );
    if (player.lushadelaMoonBoostCount > 0) {
      passiveCooldownLines.push(
        `祭月奉神增幅：下次判定效果 +${player.lushadelaMoonBoostCount * 80}%`
      );
    }
    if (player.lushadelaPrayerActive) {
      passiveCooldownLines.push(`月神，吾向您祈求：本回合每次出牌追加 ${prayerPctHere}% 效果判定`);
    }
  } else if (player.charId === 'ailan') {
    passiveCooldownLines.push(
      player.ailanPendingReviveRounds > 0
        ? `死亡共鳴：深淵沉眠中（尚餘 ${player.ailanPendingReviveRounds} 回合後滿血復活 · 剩餘重生 ${player.ailanRevivesRemaining} 次）`
        : `死亡共鳴：剩餘重生 ${player.ailanRevivesRemaining} 次（死亡後 1 回合滿血復活；隊友皆亡時不再復活）`
    );
    passiveCooldownLines.push(
      `黑夜共鳴：黑夜系氣候累計 ${player.ailanNightClimateCount % 3}/3 次（每滿 3 次重置 +1 重生）`
    );
    passiveCooldownLines.push(
      `死亡侵蝕：目前 ${player.ailanDeathErosionStacks} 層（減傷 ${Math.min(
        30,
        player.ailanDeathErosionStacks * 3
      )}%/上限 30% · 速度 +${Math.min(5, player.ailanDeathErosionStacks)}/上限 +5）`
    );
  } else if (player.charId === 'celesa') {
    passiveCooldownLines.push(
      `兵權：戰術 ${player.celesaTacticsStacks}/10（攻 +${player.celesaTacticsStacks * 4}% · 棄牌 +1 層${
        player.celesaTacticsStacks >= 8
          ? ' · ≥8層每次出牌多出一張'
          : ' · 達 8 層每次出牌可多出一張'
      }）`
    );
    if (isProtectedBySummons) {
      passiveCooldownLines.push(
        '召喚物護主：場上最多 3 隻召喚物；存活時雖可指定瑟蕾莎為目標，但傷害由召喚物承擔並可溢出鏈接'
      );
    }
  } else if (player.charId === 'ine') {
    passiveCooldownLines.push(
      '看破：攻擊有 50% 機率無視護甲、屏障與任何減傷；每次棄牌額外抽 1 張牌，且可一次棄 2 張牌'
    );
    passiveCooldownLines.push(
      player.ineFreeDiscardUsedThisAction
        ? '靈巧棄牌：本次出牌機會免耗次已觸發（下次出牌或換回合重置）'
        : '靈巧棄牌：棄牌有 50% 機率不消耗出牌次數（每次出牌機會至多生效一次）'
    );
  } else if (player.charId === 'luoluowei') {
    passiveCooldownLines.push(
      '心盲妄想：手牌除「妄想成真」外皆背面朝上，出牌須選定後猜測牌面；手牌為零時可跳過回合；黑夜系氣候受到傷害減少 10%'
    );
    passiveCooldownLines.push(
      '盲手棄牌：棄牌將消耗 1 次出牌輪次，且每丟棄 1 張手牌獲得 15 護甲（持續 2 回合）'
    );
    if (player.luoEliminateWrongNext) {
      passiveCooldownLines.push('直覺排除：下次猜測將自動刪去一個錯誤選項');
    }
    if ((player.luoDelusionCharges ?? 0) > 0) {
      passiveCooldownLines.push(
        `妄想成真：剩餘 ${player.luoDelusionCharges} 次出牌機會必定強制判定猜對`
      );
    }
    if (player.luoDoubleGuessNext) {
      passiveCooldownLines.push('心如明鏡：下次猜測正確效果翻倍（不可疊加；猜錯即消失）');
    }
  } else if (player.charId === 'nitona') {
    passiveCooldownLines.push(
      `曜日幽魂：生命值為「日光能量」(${player.hp}% / ${player.maxHp}%)，受到傷害改為扣減固定％數（0–15→1%、16–40→3%、41–90→8%、91–150→15%、>150→25%），且無法被先鋒分擔`
    );
    passiveCooldownLines.push(
      '日夜流轉：白晝類回合恢復 5% 日光能量（烈陽 10%）；黑夜類回合失去 5% 日光能量（無月暗夜 10%）'
    );
    if (player.nitonaNextTombDoubleDuration) {
      passiveCooldownLines.push('聖棺審判：下次「三角陵墓」封印時間翻倍');
    }
    if (player.nitonaSunBlessingActive) {
      passiveCooldownLines.push('太陽庇佑：本回合每有角色打出 1 張牌，恢復 2% 日光能量');
    }
    if (nitonaPendingEntombTriggers > 0) {
      passiveCooldownLines.push(
        `神封預備：下回合開始時隨機將場上 8 張牌封入金字塔（×${nitonaPendingEntombTriggers}）`
      );
    }
  } else if (player.charId === 'daioshuke') {
    const slots = player.capacitorSlots ?? [];
    passiveCooldownLines.push(
      '機械授軀：生命下方 3 格電容空位由左往右填入 ＃/＊/＆/！；填滿依序觸發對應組合效果後清空（無對應則移除全數符號）'
    );
    passiveCooldownLines.push(
      slots.length > 0
        ? `目前電容空位：【${slots.join(' ')}】（${slots.length}/3）`
        : '目前電容空位：空（0/3）'
    );
    if ((player.daioshukeSignalFloodRounds ?? 0) > 0) {
      passiveCooldownLines.push(
        `洪流啟動中（剩 ${player.daioshukeSignalFloodRounds} 回合）：同步套用全部電容符號效果並發散藍光`
      );
    }
  } else if (player.charId === 'vivian_anastasia') {
    passiveCooldownLines.push(
      `秩序＆渾沌：目前由「${isAnastasiaFront ? 'Anastasia（渾沌 · 反世界）' : 'Vivian（秩序 · 正戰場）'}」主導`
    );
    passiveCooldownLines.push(
      `雙子生命：Vivian（白）${vivianHpVal}/450 · Anastasia（灰）${anastasiaHpVal}/450`
    );
    passiveCooldownLines.push(
      `秩序能量 ${player.vaOrderEnergy ?? 0}/10 · 渾沌能量 ${player.vaChaosEnergy ?? 0}/10（出牌交錯累積，技能至多消耗 3 層）`
    );
    passiveCooldownLines.push(
      anastasiaHpVal <= 0
        ? 'Anastasia 已陣亡：反世界消散，渾沌轉化／秩序再臨已離場、混沌真理無法作用，所有傷害由 Vivian 承擔'
        : vivianHpVal <= 0
          ? 'Vivian 已陣亡：渾沌轉化／秩序再臨已離場、混沌真理無法作用；Anastasia 僅於反世界選目標出牌'
          : isAnastasiaFront
            ? '當前為 Anastasia 出牌：受到的所有傷害由 Anastasia 承擔（異世庇佑期間由雙方共擔）；Anastasia 僅於反世界選目標出牌'
            : '當前為 Vivian 出牌：傷害由 Vivian 承擔（異世庇佑期間共擔）；反世界交互時對手於主戰場高於反世界則於反世界恢復差距一半'
    );
  } else if (player.charId === 'author') {
    const moodPct = Math.max(0, Math.min(100, player.authorMood ?? 0));
    passiveCooldownLines.push(
      `作者說的算：好心情 ${moodPct}% / 100%（達到 100% 直接獲得本場勝利）`
    );
    passiveCooldownLines.push(
      '降雨影響：降雨／暴風雨類型氣候每回合開始時損失 2% 好心情'
    );
  }
  if (isNegativeMirror) {
    tooltipDebuffs.length = 0;
    tooltipBuffs.length = 0;
    passiveCooldownLines.length = 0;
    passiveCooldownLines.push('反世界鏡像：不複製任何角色效果、護甲、屏障或天氣效果');
    passiveCooldownLines.push('每回合開始交互（第 2、3、4… 回合）：若當前為 Vivian 出牌且對手主戰場血量高於反世界，反世界對手恢復該差距 50%');
  }

  const getPortraitAnimate = () => {
    if (!alive) return { x: 0, y: 0, scale: 0.96, rotate: 0, skewX: 0, opacity: 1 };
    if (prefersReducedMotion) {
      if (actionAnim !== 'idle') return { scale: 1.04 };
      return { x: 0, y: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1 };
    }
    if (actionAnim !== 'idle') {
      return getCharacterActionPortraitMotion(player.charId, player.stance, actionAnim, dir);
    }
    if (isHitAnimating) {
      return hitIsParry
        ? {
            x: [0, -dir * 5, dir * 4, 0],
            scale: [1, 1.03, 1],
          }
        : {
            x: [0, -dir * 10, dir * 8, -dir * 5, dir * 3, 0],
            scale: [1, 0.94, 0.98, 1],
          };
    }
    if (isActiveTurn) {
      return {
        y: [0, -2, 0],
      };
    }
    return { x: 0, y: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1 };
  };

  const getPortraitTransition = () => {
    if (actionAnim !== 'idle') {
      return {
        duration: actionAnim === 'heavyAttack' ? 0.5 : 0.44,
        ease: [0.16, 1, 0.3, 1] as const,
      };
    }
    if (isHitAnimating) {
      return { duration: 0.34, ease: [0.16, 1, 0.3, 1] as const };
    }
    if (isActiveTurn && alive && !prefersReducedMotion) {
      return { duration: 1.8, repeat: Infinity, ease: 'easeInOut' as const };
    }
    return { duration: 0.2 };
  };

  const renderCharacterActionOverlay = () => {
    if (actionAnim === 'idle' || prefersReducedMotion) return null;
    const isAttackLike = actionAnim === 'attack' || actionAnim === 'heavyAttack';
    const shulkColor =
      actionCardDefId === 'shulk_speed'
        ? '#38BDF8'
        : actionCardDefId === 'shulk_jump'
          ? '#2DD4BF'
          : actionCardDefId === 'shulk_shield'
            ? '#FACC15'
            : actionCardDefId === 'shulk_buster'
              ? '#C084FC'
              : '#EF4444';

    switch (player.charId) {
      case 'akatsuki':
        if (actionCardDefId === 'aki_shiniten') {
          return (
            <motion.div
              key={`char-fx-aki-shiniten-${animSeq}`}
              initial={{ opacity: 0.95, scale: 0.55 }}
              animate={{ opacity: 0, scale: 1.4 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#BAE6FD] bg-gradient-to-t from-[#38BDF8]/30 via-[#7DD3FC]/20 to-[#F0F9FF]/15 flex items-center justify-center"
            >
              <div className="w-12 h-12 rounded-full border-2 border-[#E0F2FE] shadow-[0_0_16px_rgba(125,211,252,0.9)]" />
            </motion.div>
          );
        }
        return (
          <motion.div
            key={`char-fx-aki-${animSeq}`}
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0"
          >
            <svg viewBox="0 0 100 120" className="w-full h-full">
              <motion.path
                d={isRight ? 'M 94 46 Q 48 56 6 66' : 'M 6 66 Q 52 56 94 46'}
                fill="none"
                stroke={isAttackLike ? '#FFFFFF' : '#F43F5E'}
                strokeWidth={actionAnim === 'heavyAttack' ? '7' : '5'}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: 1, opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
              />
              <motion.path
                d={isRight ? 'M 96 50 Q 48 60 4 70' : 'M 4 70 Q 52 60 96 50'}
                fill="none"
                stroke="#C83E37"
                strokeWidth="10"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.7 }}
                animate={{ pathLength: 1, opacity: 0 }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
              />
            </svg>
          </motion.div>
        );
      case 'sotetsu':
        return (
          <motion.div
            key={`char-fx-sot-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.65 }}
            animate={{ opacity: 0, scale: 1.4 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.46, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#60A5FA] bg-gradient-to-b from-transparent via-[#3B82F6]/25 to-[#1D4ED8]/45"
          />
        );
      case 'kagetsuki':
        return (
          <motion.div
            key={`char-fx-kag-${animSeq}`}
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 bg-[#7E22CE]/20"
          >
            <svg viewBox="0 0 100 120" className="w-full h-full">
              <motion.path
                d="M 14 22 L 86 98 M 86 22 L 14 98"
                fill="none"
                stroke="#E9D5FF"
                strokeWidth="5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: 1, opacity: 0 }}
                transition={{ duration: 0.34, ease: 'easeOut' }}
              />
            </svg>
          </motion.div>
        );
      case 'idiyas':
        return (
          <motion.div
            key={`char-fx-idy-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.8 }}
            animate={{ opacity: 0, scale: 1.28 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#FDE047] bg-gradient-to-r from-[#EAB308]/10 via-[#FEF08A]/35 to-[#FDE047]/15"
          />
        );
      case 'endarat':
        return (
          <motion.div
            key={`char-fx-end-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.85 }}
            animate={{ opacity: 0, scale: 1.3 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.46, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#FB7185] bg-gradient-to-t from-[#E11D48]/45 via-[#9F1239]/25 to-transparent"
          />
        );
      case 'calaway':
        return (
          <motion.div
            key={`char-fx-cal-${animSeq}`}
            initial={{ opacity: 1, scale: 0.5 }}
            animate={{ opacity: 0, scale: 1.45 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.36, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div
              className={`w-10 h-10 rounded-full bg-gradient-to-r from-[#FEF3C7] via-[#F59E0B] to-transparent blur-[1px] ${
                isRight ? '-translate-x-3' : 'translate-x-3'
              }`}
            />
          </motion.div>
        );
      case 'yuyuchen':
        if (actionCardDefId === 'yuy_infinite_realm') return null;
        return (
          <motion.div
            key={`char-fx-yuy-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.55, rotate: 0 }}
            animate={{ opacity: 0, scale: 1.35, rotate: dir * 65 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="w-14 h-14 rounded-full border-2 border-dashed border-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.6)]" />
          </motion.div>
        );
      case 'shulk':
        return (
          <motion.div
            key={`char-fx-shk-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.7 }}
            animate={{ opacity: 0, scale: 1.32 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.46, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 flex items-center justify-center"
            style={{ borderColor: shulkColor, backgroundColor: `${shulkColor}26` }}
          >
            <div
              className="w-11 h-11 rounded-full border-2"
              style={{ borderColor: shulkColor, boxShadow: `0 0 14px ${shulkColor}` }}
            />
          </motion.div>
        );
      case 'li':
        return (
          <motion.div
            key={`char-fx-li-${animSeq}`}
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 bg-[#0284C7]/20"
          >
            <svg viewBox="0 0 100 120" className="w-full h-full">
              <motion.path
                d={isRight ? 'M 92 24 C 65 44, 35 76, 8 96' : 'M 8 96 C 35 76, 65 44, 92 24'}
                fill="none"
                stroke="#7DD3FC"
                strokeWidth="7"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: 1, opacity: 0 }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
              />
            </svg>
          </motion.div>
        );
      case 'karma':
        return (
          <motion.div
            key={`char-fx-kar-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.58, rotate: 0 }}
            animate={{ opacity: 0, scale: 1.4, rotate: dir * 60 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#DC2626] bg-[#450A0A]/35 flex items-center justify-center"
          >
            <div className="w-12 h-12 rotate-45 border-2 border-[#FCA5A5] shadow-[0_0_16px_rgba(220,38,38,0.8)]" />
          </motion.div>
        );
      case 'manas':
        return (
          <motion.div
            key={`char-fx-man-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.7 }}
            animate={{ opacity: 0, scale: 1.32 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#4ADE80] bg-gradient-to-t from-[#166534]/35 via-[#22C55E]/20 to-[#ECFDF5]/15 flex items-center justify-center"
          >
            <div className="w-12 h-12 rounded-full border-2 border-[#86EFAC] shadow-[0_0_16px_rgba(34,197,94,0.7)]" />
          </motion.div>
        );
      case 'lushadela':
        return (
          <motion.div
            key={`char-fx-lus-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.7 }}
            animate={{ opacity: 0, scale: 1.34 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#E0E7FF] bg-gradient-to-t from-[#312E81]/35 via-[#818CF8]/20 to-[#F8FAFC]/15 flex items-center justify-center"
          >
            <div className="w-12 h-12 rounded-full border-2 border-[#F8FAFC] shadow-[0_0_18px_rgba(224,231,255,0.85)]" />
          </motion.div>
        );
      case 'ailan':
        return (
          <motion.div
            key={`char-fx-ail-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.65 }}
            animate={{ opacity: 0, scale: 1.36 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#CBD5E1] bg-gradient-to-t from-[#09090B]/55 via-[#27272A]/30 to-[#F8FAFC]/15 flex items-center justify-center"
          >
            <div className="w-12 h-12 rotate-45 border-2 border-[#E2E8F0] shadow-[0_0_16px_rgba(248,250,252,0.72)]" />
          </motion.div>
        );
      case 'celesa':
        return (
          <motion.div
            key={`char-fx-cel-${animSeq}`}
            initial={{ opacity: 0.95, scale: 0.6 }}
            animate={{ opacity: 0, scale: 1.38 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.46, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#F59E0B] bg-gradient-to-t from-[#78350F]/45 via-[#D97706]/25 to-[#FEF3C7]/15 flex items-center justify-center"
          >
            <div className="w-12 h-12 rounded-full border-2 border-dashed border-[#FEF3C7] shadow-[0_0_16px_rgba(245,158,11,0.8)]" />
          </motion.div>
        );
      case 'ine':
        return (
          <motion.div
            key={`char-fx-ine-${animSeq}`}
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0"
          >
            <svg viewBox="0 0 100 120" className="w-full h-full">
              <motion.path
                d={isRight ? 'M 94 58 L 6 42' : 'M 6 58 L 94 42'}
                fill="none"
                stroke="#FBCFE8"
                strokeWidth={actionCardDefId === 'ine_starbreaker' ? '6.5' : '4.5'}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: 1, opacity: 0 }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
              />
              <motion.path
                d={isRight ? 'M 94 70 L 14 58' : 'M 6 70 L 86 58'}
                fill="none"
                stroke="#EC4899"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.85 }}
                animate={{ pathLength: 1, opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
              />
            </svg>
          </motion.div>
        );
      case 'luoluowei':
        return (
          <motion.div
            key={`char-fx-luo-${animSeq}`}
            initial={{ opacity: 0.9, scale: 0.72 }}
            animate={{ opacity: 0, scale: 1.32 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#CBD5E1] bg-gradient-to-t from-[#1E1B4B]/45 via-[#64748B]/25 to-[#F1F5F9]/20 flex items-center justify-center"
          >
            <div className="w-12 h-12 rounded-full border-2 border-[#E2E8F0] shadow-[0_0_16px_rgba(226,232,240,0.65)]" />
          </motion.div>
        );
      case 'vivian_anastasia': {
        const anastasiaCast =
          actionCardDefId?.startsWith('va_turbulent') ||
          actionCardDefId?.startsWith('va_chaos_truth') ||
          actionCardDefId?.startsWith('va_heaven_chaos') ||
          actionCardDefId === 'va_order_return';
        return (
          <motion.div
            key={`char-fx-va-${animSeq}`}
            initial={{ opacity: 0.92, scale: 0.78 }}
            animate={{ opacity: 0, scale: 1.3 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.46, ease: 'easeOut' }}
            className={`pointer-events-none absolute inset-0 rounded-lg border-2 flex items-center justify-center ${
              anastasiaCast
                ? 'border-[#71717A] bg-gradient-to-t from-black/55 via-[#52525B]/35 to-[#D4D4D8]/20'
                : 'border-[#F8FAFC] bg-gradient-to-t from-[#CBD5E1]/25 via-white/30 to-white/45'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-full border-2 ${
                anastasiaCast
                  ? 'border-[#A1A1AA] shadow-[0_0_18px_rgba(161,161,170,0.75)]'
                  : 'border-white shadow-[0_0_18px_rgba(255,255,255,0.85)]'
              }`}
            />
          </motion.div>
        );
      }
      case 'author':
        return (
          <motion.div
            key={`char-fx-auth-${animSeq}`}
            initial={{ opacity: 0.94, scale: 0.72 }}
            animate={{ opacity: 0, scale: 1.32 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#FDE047] bg-gradient-to-t from-[#F59E0B]/35 via-[#FACC15]/20 to-[#FEF9C3]/20 flex items-center justify-center"
          >
            <div className="w-12 h-12 rounded-full border-2 border-[#FEF08A] shadow-[0_0_16px_rgba(250,204,21,0.85)]" />
          </motion.div>
        );
    }
  };

  const isTargetable = alive && !isImprisoned;
  const isClickableCard =
    isTargetable &&
    ((canSelectAsTarget && onSelectTarget) || (canSelectAsAllyTarget && onSelectAllyTarget));
  const handleCardClick = () => {
    if (!isTargetable) return;
    if (canSelectAsTarget && onSelectTarget) onSelectTarget();
    else if (canSelectAsAllyTarget && onSelectAllyTarget) onSelectAllyTarget();
  };

  const isAkiShinitenDomain =
    akatsukiCinematicVariant === 'shiniten' &&
    (akatsukiEdgePhase === 'charging' || akatsukiEdgePhase === 'converging');
  const isAkiEdgeCharging = akatsukiEdgePhase === 'charging' && !isAkiShinitenDomain;
  const isAkiEdgeConverging = akatsukiEdgePhase === 'converging' && !isAkiShinitenDomain;
  const isYuyInfiniteCharging = yuyuchenInfinitePhase === 'charging';
  const isYuyInfiniteConverging = yuyuchenInfinitePhase === 'converging';
  const isVaChaosCharging = vaChaosTransformPhase === 'charging';
  const isVaChaosConverging = vaChaosTransformPhase === 'converging';
  const isVaOrderCharging = vaOrderReturnPhase === 'charging';
  const isVaOrderConverging = vaOrderReturnPhase === 'converging';
  const isSotetsuStormCharging = Boolean(sotetsuMountainCharging);
  const isLuoDelusionFlashing = luoluoweiDelusionPhase === 'flash';
  const isLuoDelusionHalo = luoluoweiDelusionPhase === 'halo';
  const isAuthorJoyOut = authorRockingHorsePhase === 'joyOut';
  const isAuthorJoyIn = authorRockingHorsePhase === 'joyIn';
  const isDaiFloodCharging = daioshukeFloodPhase === 'electricOut';
  const isDaiFloodConverging = daioshukeFloodPhase === 'electricIn';
  const isDaiFloodActiveGlow = Boolean(
    alive &&
      !isNegativeMirror &&
      !player.isSummon &&
      player.charId === 'daioshuke' &&
      (player.daioshukeSignalFloodRounds ?? 0) > 0
  );
  const isHaileyCharging = haileyUltimatePhase === 'charging';
  const isHaileyBeaming = haileyUltimatePhase === 'beam';
  const isLushPrayerCharging = lushadelaPrayerPhase === 'charging';
  const isLushPrayerConverging = lushadelaPrayerPhase === 'converging';
  const isCelesaBeaconCharging = celesaBeaconPhase === 'charging';
  const isCelesaBeaconConverging = celesaBeaconPhase === 'converging';
  const isIneStarCharging = ineStarPhase === 'charging';
  const isIneStarStriking = ineStarPhase === 'strike';
  const isCalGalloping = calawayLuckyShotPhase === 'gallop';
  const isCalSparkling = calawayLuckyShotPhase === 'sparkles';
  const isAilanGhostCharging = ailanDaylilyPhase === 'ghost';
  const isAilanWhiteLinking = ailanDaylilyPhase === 'whiteLink';
  const showVictoryGlow = Boolean(
    isBattleWinner &&
      alive &&
      !isLiUltimateCharging &&
      !isYuyInfiniteCharging &&
      !isYuyInfiniteConverging &&
      !isVaChaosCharging &&
      !isVaChaosConverging &&
      !isVaOrderCharging &&
      !isVaOrderConverging &&
      !isSotetsuStormCharging &&
      !isLuoDelusionFlashing &&
      !isLuoDelusionHalo &&
      !isAuthorJoyOut &&
      !isAuthorJoyIn &&
      !isDaiFloodCharging &&
      !isDaiFloodConverging &&
      !isHaileyCharging &&
      !isHaileyBeaming &&
      !isLushPrayerCharging &&
      !isLushPrayerConverging &&
      !isCelesaBeaconCharging &&
      !isCelesaBeaconConverging &&
      !isIneStarCharging &&
      !isIneStarStriking &&
      !isIneStarHit &&
      !kagetsukiHellGateCharging &&
      !isKagetsukiHellGateTarget &&
      !manasBreezeCharging &&
      !endaratFallCharging &&
      !isCalGalloping &&
      !isCalSparkling &&
      !isAilanGhostCharging &&
      !isAilanWhiteLinking &&
      !isAilanDaylilyTarget &&
      !isAkiShinitenDomain &&
      !isAkiEdgeCharging &&
      !isAkiEdgeConverging
  );

  const borderClasses = isNegativeMirror
    ? !alive
      ? 'bg-[#09090B]/70 border-zinc-800 opacity-45 grayscale'
      : isTargetSelected
        ? 'bg-[#17171A]/95 border-white shadow-[0_0_20px_rgba(255,255,255,0.45)] grayscale'
        : canSelectAsTarget
          ? 'bg-[#121215]/92 border-zinc-500/50 hover:border-white/80 grayscale'
          : 'bg-[#101012]/90 border-zinc-700/60 grayscale'
    : isAilanSleeping
    ? 'bg-[#121318]/92 border-[#CBD5E1]/70 opacity-92 shadow-[0_0_20px_rgba(226,232,240,0.22)]'
    : !alive
      ? 'bg-[#0F131B]/65 border-white/5 opacity-50 grayscale'
      : isImprisoned
        ? 'bg-[#171920]/90 border-[#E2E8F0]/65 opacity-88 shadow-[0_0_18px_rgba(248,250,252,0.22)]'
        : isLiUltimateCharging
          ? 'bg-[#082238]/95 border-[#67E8F9] shadow-[0_0_34px_rgba(56,189,248,0.85),0_0_72px_rgba(34,211,238,0.45)] z-30'
          : isHaileyCharging || isHaileyBeaming
            ? 'bg-[#261D09]/95 border-[#FEF08A] shadow-[0_0_38px_rgba(250,204,21,0.92),0_0_82px_rgba(253,224,71,0.52)] z-30'
            : isHaileyBeamHit
              ? 'bg-[#2B1F0A]/95 border-[#FDE047] shadow-[0_0_34px_rgba(250,204,21,0.9),0_0_72px_rgba(254,240,138,0.55)] z-30'
              : isIneStarCharging || isIneStarStriking
                ? 'bg-[#181B2C]/95 border-[#FEF08A] shadow-[0_0_38px_rgba(253,224,71,0.92),0_0_84px_rgba(125,211,252,0.54)] z-30'
                : isIneStarHit
                  ? 'bg-[#241E0E]/95 border-[#FDE047] shadow-[0_0_36px_rgba(254,240,138,0.94),0_0_78px_rgba(125,211,252,0.55)] z-30'
                  : kagetsukiHellGateCharging
                    ? 'bg-[#090D16]/96 border-[#475569] shadow-[0_0_40px_rgba(15,23,42,0.96),0_0_78px_rgba(185,28,28,0.52)] z-30'
                    : isKagetsukiHellGateTarget
                      ? 'bg-[#2A080C]/96 border-[#EF4444] shadow-[0_0_42px_rgba(220,38,38,0.96),0_0_84px_rgba(127,29,29,0.72)] z-30'
                      : manasBreezeCharging
                        ? 'bg-[#0B2216]/95 border-[#6EE7B7] shadow-[0_0_40px_rgba(52,211,153,0.92),0_0_84px_rgba(167,243,208,0.55)] z-30'
                        : endaratFallCharging
                          ? 'bg-[#051022]/96 border-[#38BDF8] shadow-[0_0_42px_rgba(37,99,235,0.95),0_0_88px_rgba(56,189,248,0.62)] z-30'
                          : isCalGalloping
                          ? 'bg-[#231409]/96 border-[#F59E0B] shadow-[0_0_40px_rgba(245,158,11,0.95),0_0_84px_rgba(217,119,6,0.58)] z-30'
                          : isCalSparkling
                            ? 'bg-[#251D0A]/95 border-[#FEF08A] shadow-[0_0_40px_rgba(250,204,21,0.95),0_0_86px_rgba(254,240,138,0.62)] z-30'
                            : isLushPrayerCharging || isLushPrayerConverging
                ? 'bg-[#12162B]/95 border-[#E0E7FF] shadow-[0_0_38px_rgba(224,231,255,0.95),0_0_84px_rgba(186,230,253,0.56)] z-30'
                : isCelesaBeaconCharging || isCelesaBeaconConverging
                  ? 'bg-[#261108]/95 border-[#FDBA74] shadow-[0_0_38px_rgba(249,115,22,0.92),0_0_84px_rgba(245,158,11,0.52)] z-30'
                  : isAilanGhostCharging || isAilanWhiteLinking || isAilanDaylilyTarget
                  ? 'bg-[#14161D]/95 border-[#FFFFFF] shadow-[0_0_38px_rgba(255,255,255,0.92),0_0_84px_rgba(226,232,240,0.54)] z-30'
                  : isVaChaosCharging || isVaOrderConverging
                    ? 'bg-[#1E2430]/95 border-white shadow-[0_0_40px_rgba(255,255,255,0.95),0_0_88px_rgba(248,250,252,0.68)] z-30'
                    : isVaChaosConverging || isVaOrderCharging
                      ? 'bg-[#0C0714]/95 border-[#A855F7] shadow-[0_0_40px_rgba(88,28,135,0.92),0_0_84px_rgba(15,23,42,0.88)] z-30'
                      : isYuyInfiniteCharging || isYuyInfiniteConverging
                    ? 'bg-[#121826]/95 border-white shadow-[0_0_36px_rgba(255,255,255,0.92),0_0_76px_rgba(186,230,253,0.52)] z-30'
                    : isAkiShinitenDomain
                      ? 'bg-[#071D30]/95 border-[#BAE6FD] shadow-[0_0_38px_rgba(125,211,252,0.9),0_0_84px_rgba(56,189,248,0.48)] z-30'
                      : isSotetsuStormCharging
                        ? 'bg-[#0C1B2E]/95 border-[#93C5FD] shadow-[0_0_38px_rgba(147,197,253,0.9),0_0_84px_rgba(56,189,248,0.5)] z-30'
                        : isLuoDelusionFlashing || isLuoDelusionHalo
                          ? 'bg-[#221B0D]/95 border-[#FEF08A] shadow-[0_0_38px_rgba(253,224,71,0.92),0_0_84px_rgba(254,249,195,0.56)] z-30'
                          : isAuthorJoyOut || isAuthorJoyIn
                            ? 'bg-[#261B0A]/95 border-[#FDE047] shadow-[0_0_38px_rgba(251,191,36,0.92),0_0_84px_rgba(244,114,182,0.5)] z-30'
                            : isDaiFloodCharging || isDaiFloodConverging
                              ? 'bg-[#081C2E]/95 border-[#38BDF8] shadow-[0_0_40px_rgba(56,189,248,0.95),0_0_86px_rgba(14,165,233,0.58)] z-30'
                              : isAkiEdgeCharging || isAkiEdgeConverging
                        ? 'bg-[#260D12]/95 border-[#FCA5A5] shadow-[0_0_34px_rgba(239,68,68,0.88),0_0_74px_rgba(248,113,113,0.48)] z-30'
                        : isDaiFloodActiveGlow
                          ? 'bg-[#0D1A2B]/95 border-[#38BDF8] shadow-[0_0_26px_rgba(56,189,248,0.55),0_0_56px_rgba(14,165,233,0.28)]'
                          : showVictoryGlow
                          ? 'bg-[#1A1610]/95 border-[#F5C563] shadow-[0_0_30px_rgba(245,197,99,0.55),0_0_68px_rgba(212,168,83,0.28)] z-20'
                          : isTargetSelected
                            ? 'bg-[#1B1620]/95 border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.28)]'
                            : isAllyTargetSelected
                              ? 'bg-[#12201C]/95 border-[#34D399] shadow-[0_0_18px_rgba(52,211,153,0.25)]'
                              : isActiveTurn
                                ? 'bg-[#161C26]/95 border-[#D4A853]/85 shadow-xl'
                                : canSelectAsTarget
                                  ? 'bg-[#121720]/90 border-white/15 hover:border-[#EF4444]/65'
                                  : canSelectAsAllyTarget
                                    ? 'bg-[#121720]/90 border-white/15 hover:border-[#34D399]/65'
                                    : 'bg-[#121720]/85 border-white/10';

  return (
    <motion.div
      data-fighter-card={player.id}
      animate={
        isLiUltimateCharging && !prefersReducedMotion
          ? {
              x: [0, -3, 3, -4, 4, -2, 2, 0],
              y: [0, -4, -3, -7, -6, -10, -13],
              scale: [1, 1.02, 1.03, 1.045, 1.06],
            }
          : isHaileyCharging && !prefersReducedMotion
            ? {
                y: [0, -3, -6, -9],
                scale: [1, 1.02, 1.038, 1.055],
              }
            : isHaileyBeaming && !prefersReducedMotion
              ? {
                  x: [0, dir * 10, dir * 4, 0],
                  scale: [1.05, 1.03, 1.0],
                }
              : isHaileyBeamHit && !prefersReducedMotion
                ? {
                    x: [0, -dir * 9, dir * 7, -dir * 4, 0],
                    scale: [1, 0.96, 1.02, 1],
                  }
                : isIneStarCharging && !prefersReducedMotion
                  ? {
                      y: [0, -3, -6, -9],
                      scale: [1, 1.02, 1.04, 1.06],
                    }
                  : isIneStarStriking && !prefersReducedMotion
                    ? {
                        x: [0, dir * 12, dir * 4, 0],
                        scale: [1.06, 1.03, 1.0],
                      }
                    : isIneStarHit && !prefersReducedMotion
                      ? {
                          x: [0, -dir * 10, dir * 8, -dir * 4, 0],
                          scale: [1, 0.95, 1.03, 1],
                        }
                      : kagetsukiHellGateCharging && !prefersReducedMotion
                        ? {
                            x: [0, -2, 2, -3, 3, -1, 0],
                            y: [0, -3, -5, -7, -9],
                            scale: [1, 1.015, 1.03, 1.05],
                          }
                        : isKagetsukiHellGateTarget && !prefersReducedMotion
                          ? {
                              x: [0, -dir * 14, dir * 11, -dir * 8, dir * 5, 0],
                              y: [0, 3, -4, 2, 0],
                              rotate: [0, -dir * 3.5, dir * 2.5, -dir * 1.5, 0],
                              scale: [1, 0.93, 1.04, 0.98, 1],
                            }
                          : manasBreezeCharging && !prefersReducedMotion
                            ? {
                                y: [0, -4, -7, -10],
                                scale: [1, 1.02, 1.04, 1.06],
                              }
                            : endaratFallCharging && !prefersReducedMotion
                              ? {
                                  x: [0, -2, 2, -2, 2, 0],
                                  y: [0, -4, -8, -12],
                                  scale: [1, 1.02, 1.045, 1.06],
                                }
                              : isCalGalloping && !prefersReducedMotion
                              ? {
                                  x: [0, dir * 10, -dir * 4, dir * 12, -dir * 3, dir * 8, 0],
                                  y: [0, -8, 2, -10, 1, -7, 0],
                                  scale: [1, 1.03, 1.04, 1.06],
                                }
                              : isCalSparkling && !prefersReducedMotion
                                ? {
                                    y: [-4, -1, 0],
                                    scale: [1.05, 1.02, 1.0],
                                  }
                                : isLushPrayerCharging && !prefersReducedMotion
                  ? {
                      y: [0, -4, -7, -10],
                      scale: [1, 1.02, 1.04, 1.06],
                    }
                  : isLushPrayerConverging && !prefersReducedMotion
                    ? {
                        scale: [1.06, 1.025, 1.0],
                        y: [-6, -2, 0],
                      }
                    : isCelesaBeaconCharging && !prefersReducedMotion
                      ? {
                          x: [0, -4, 4, -3, 3, -2, 0],
                          y: [0, -3, 1, -4, 0, -3],
                          scale: [1, 1.025, 1.045, 1.06],
                        }
                      : isCelesaBeaconConverging && !prefersReducedMotion
                        ? {
                            scale: [1.06, 1.025, 1.0],
                            y: [-4, -1, 0],
                          }
                        : isAilanGhostCharging && !prefersReducedMotion
                      ? {
                          x: [0, -2, 2, -2, 2, 0],
                          y: [0, -3, -5, -8],
                          scale: [1, 1.018, 1.035, 1.05],
                        }
                      : isAilanWhiteLinking && !prefersReducedMotion
                        ? {
                            x: [0, dir * 6, 0],
                            scale: [1.05, 1.02, 1.0],
                          }
                        : isAilanDaylilyTarget && !prefersReducedMotion
                          ? {
                              x: [0, -dir * 6, dir * 5, -dir * 3, 0],
                              scale: [1, 0.97, 1.02, 1],
                            }
                          : (isVaChaosCharging || isVaOrderCharging) && !prefersReducedMotion
                            ? {
                                y: [0, -3, -6, -9],
                                scale: [1, 1.02, 1.04, 1.055],
                              }
                            : (isVaChaosConverging || isVaOrderConverging) && !prefersReducedMotion
                              ? {
                                  scale: [1.055, 1.02, 1.0],
                                  y: [-5, -2, 0],
                                }
                              : isYuyInfiniteCharging && !prefersReducedMotion
                            ? {
                                y: [0, -3, -5, -8],
                                scale: [1, 1.02, 1.035, 1.05],
                              }
                            : isYuyInfiniteConverging && !prefersReducedMotion
                              ? {
                                  scale: [1.05, 1.02, 1.0],
                                  y: [-5, -2, 0],
                                }
                              : isAkiShinitenDomain && !prefersReducedMotion
                                ? {
                                    y: [0, -4, -3, 0],
                                    scale: [1, 1.025, 1.035, 1.01],
                                  }
                                : isSotetsuStormCharging && !prefersReducedMotion
                                  ? {
                                      x: [0, -2, 3, -3, 2, -2, 0],
                                      y: [0, -3, -6, -9, -12],
                                      scale: [1, 1.02, 1.04, 1.06],
                                    }
                                  : isLuoDelusionFlashing && !prefersReducedMotion
                                    ? {
                                        y: [0, -2, -4, -6],
                                        scale: [1, 1.018, 1.035, 1.045],
                                      }
                                    : isLuoDelusionHalo && !prefersReducedMotion
                                      ? {
                                          scale: [1.045, 1.02, 1.0],
                                          y: [-5, -2, 0],
                                        }
                                      : isAuthorJoyOut && !prefersReducedMotion
                                        ? {
                                            rotate: [0, -3, 3, -2.5, 2.5, 0],
                                            y: [0, -4, -2, -5, -3, -6],
                                            scale: [1, 1.025, 1.04, 1.05],
                                          }
                                        : isAuthorJoyIn && !prefersReducedMotion
                                          ? {
                                              scale: [1.05, 1.02, 1.0],
                                              y: [-5, -2, 0],
                                            }
                                          : isDaiFloodCharging && !prefersReducedMotion
                                            ? {
                                                x: [0, -2.5, 2.5, -2.5, 2.5, 0],
                                                y: [0, -3, -2, -5, -4, -6],
                                                scale: [1, 1.025, 1.04, 1.055],
                                              }
                                            : isDaiFloodConverging && !prefersReducedMotion
                                              ? {
                                                  scale: [1.055, 1.025, 1.0],
                                                  y: [-5, -2, 0],
                                                }
                                              : isAkiEdgeCharging && !prefersReducedMotion
                                        ? {
                                            x: [0, -3, 3, -3, 3, -2, 0],
                                            y: [0, -2, -4, -6, -7, -8],
                                            scale: [1, 1.02, 1.035, 1.05],
                                          }
                                        : isAkiEdgeConverging && !prefersReducedMotion
                                          ? {
                                              scale: [1.06, 1.03, 1.0],
                                              y: [-6, -2, 0],
                                            }
                                          : showVictoryGlow
                                      ? {
                                          x: 0,
                                          y: prefersReducedMotion ? 0 : -4,
                                          scale: prefersReducedMotion ? 1.02 : 1.055,
                                        }
                                      : isHitAnimating && !hitIsParry
                                        ? { x: [0, -dir * 5, dir * 4, 0] }
                                        : actionAnim === 'heavyAttack'
                                          ? { x: [0, dir * 7, 0] }
                                          : { x: 0, y: 0, scale: 1 }
      }
      transition={
        isLiUltimateCharging
          ? { duration: 1.48, ease: 'easeInOut' }
          : isHaileyCharging
            ? { duration: 1.48, ease: 'easeInOut' }
            : isHaileyBeaming
              ? { duration: 0.72, ease: 'easeOut' }
              : isHaileyBeamHit
                ? { duration: 0.55, ease: 'easeOut' }
                : isIneStarCharging
                  ? { duration: 1.48, ease: 'easeInOut' }
                  : isIneStarStriking
                    ? { duration: 0.7, ease: 'easeOut' }
                    : isIneStarHit
                      ? { duration: 0.58, ease: 'easeOut' }
                      : kagetsukiHellGateCharging
                        ? { duration: 1.48, ease: 'easeInOut' }
                        : isKagetsukiHellGateTarget
                          ? { duration: 0.68, ease: 'easeOut' }
                          : manasBreezeCharging
                            ? { duration: 1.48, ease: 'easeInOut' }
                            : endaratFallCharging
                              ? { duration: 1.48, ease: 'easeInOut' }
                              : isCalGalloping
                              ? { duration: 1.48, ease: 'easeInOut' }
                              : isCalSparkling
                                ? { duration: 1.05, ease: 'easeOut' }
                                : isLushPrayerCharging
                  ? { duration: 1.48, ease: 'easeInOut' }
                  : isLushPrayerConverging
                    ? { duration: 0.92, ease: 'easeOut' }
                    : isCelesaBeaconCharging
                      ? { duration: 1.48, ease: 'easeInOut' }
                      : isCelesaBeaconConverging
                        ? { duration: 0.92, ease: 'easeOut' }
                        : isAilanGhostCharging
                      ? { duration: 1.48, ease: 'easeInOut' }
                      : isAilanWhiteLinking
                        ? { duration: 0.9, ease: 'easeOut' }
                        : isAilanDaylilyTarget
                          ? { duration: 0.72, ease: 'easeOut' }
                          : isVaChaosCharging || isVaOrderCharging
                            ? { duration: 1.48, ease: 'easeInOut' }
                            : isVaChaosConverging || isVaOrderConverging
                              ? { duration: 0.92, ease: 'easeOut' }
                              : isYuyInfiniteCharging
                            ? { duration: 1.48, ease: 'easeInOut' }
                            : isYuyInfiniteConverging
                              ? { duration: 0.9, ease: 'easeOut' }
                              : isAkiShinitenDomain
                                ? { duration: akatsukiEdgePhase === 'charging' ? 1.45 : 1.12, ease: 'easeInOut' }
                                : isSotetsuStormCharging
                                  ? { duration: 1.48, ease: 'easeInOut' }
                                  : isLuoDelusionFlashing
                                    ? { duration: 1.48, ease: 'easeInOut' }
                                    : isLuoDelusionHalo
                                      ? { duration: 1.05, ease: 'easeOut' }
                                      : isAuthorJoyOut
                                        ? { duration: 1.48, ease: 'easeInOut' }
                                        : isAuthorJoyIn
                                          ? { duration: 1.04, ease: 'easeOut' }
                                          : isDaiFloodCharging
                                            ? { duration: 1.48, ease: 'easeInOut' }
                                            : isDaiFloodConverging
                                              ? { duration: 1.04, ease: 'easeOut' }
                                              : isAkiEdgeCharging
                                    ? { duration: 1.48, ease: 'easeInOut' }
                                    : isAkiEdgeConverging
                                      ? { duration: 0.9, ease: 'easeOut' }
                                      : showVictoryGlow
                                      ? { duration: 0.65, ease: [0.16, 1, 0.3, 1] }
                                      : { duration: 0.25 }
      }
      onClick={isClickableCard ? handleCardClick : undefined}
      role={isClickableCard ? 'button' : undefined}
      tabIndex={isClickableCard ? 0 : undefined}
      onKeyDown={
        isClickableCard
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCardClick();
              }
            }
          : undefined
      }
      className={`relative flex ${
        isNegativeMirror ? 'flex-col-reverse' : 'flex-col'
      } gap-2 phone-landscape:gap-1 w-full max-w-[330px] phone-landscape:max-w-none rounded-xl border p-2.5 phone-landscape:p-1.5 transition-all duration-150 ${borderClasses} ${
        isClickableCard ? 'cursor-pointer' : ''
      }`}
    >
      {/* Victory Team Golden Glow Halo */}
      <AnimatePresence>
        {showVictoryGlow && (
          <motion.div
            key="victory-card-glow"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{
              opacity: prefersReducedMotion ? 0.75 : [0, 0.95, 0.72],
              scale: prefersReducedMotion ? 1 : [0.88, 1.04, 1.02],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 -z-10 rounded-2xl"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, rgba(245,197,99,0.42) 0%, rgba(212,168,83,0.2) 52%, transparent 78%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Li Pre-Ultimate 1.5s Rising Spiral Water Splashes VFX */}
      <AnimatePresence>
        {isLiUltimateCharging && (
          <motion.div
            key="li-spiral-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-16 -inset-y-16 z-40 flex items-center justify-center"
          >
            {/* Expanding luminous ocean vortex aura */}
            <motion.div
              initial={{ opacity: 0.15, scale: 0.72 }}
              animate={{ opacity: [0.25, 0.78, 0.96], scale: [0.76, 1.06, 1.24] }}
              transition={{ duration: 1.48, ease: 'easeIn' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 62%, rgba(224,242,254,0.85) 0%, rgba(56,189,248,0.62) 34%, rgba(2,132,199,0.28) 62%, transparent 82%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 4 Rising Tilted 3D Water Vortex Rings */}
                {LI_SPIRAL_RINGS.map((ring) => (
                  <motion.div
                    key={`li-ring-${ring.id}`}
                    initial={{ opacity: 0, y: 118, scale: 0.45, rotate: 0 }}
                    animate={{
                      opacity: [0, 0.95, 0.85, 0],
                      y: [118, 20, -68, -148],
                      scale: [0.45, 0.96, 1.18, 1.38],
                      rotate: [0, ring.spin],
                    }}
                    transition={{
                      duration: ring.duration,
                      delay: ring.delay,
                      ease: [0.2, 0.8, 0.35, 1],
                    }}
                    className="absolute left-1/2 top-1/2"
                    style={{
                      width: `${ring.size}px`,
                      height: `${Math.round(ring.size * 0.34)}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-Math.round(ring.size * 0.17)}px`,
                      borderRadius: '9999px',
                      border: '3px solid rgba(186,230,253,0.92)',
                      borderTopColor: 'rgba(255,255,255,0.98)',
                      borderBottomColor: 'rgba(14,165,233,0.35)',
                      boxShadow:
                        '0 0 18px rgba(56,189,248,0.85), inset 0 0 12px rgba(224,242,254,0.65)',
                    }}
                  />
                ))}

                {/* Interlocking Helical Water Streams Spiraling Upward */}
                <motion.svg
                  viewBox="0 0 260 320"
                  fill="none"
                  initial={{ opacity: 0, y: 34, scale: 0.92 }}
                  animate={{ opacity: [0, 1, 1, 0.95], y: [34, -8, -44], scale: [0.92, 1.04, 1.12] }}
                  transition={{ duration: 1.46, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 w-full h-full drop-shadow-[0_0_16px_rgba(56,189,248,0.9)]"
                >
                  {/* Primary cyan helix ribbon */}
                  <motion.path
                    d="M 130 308 C 228 286, 232 232, 130 210 C 28 188, 24 134, 130 112 C 232 90, 224 38, 130 14"
                    stroke="#38BDF8"
                    strokeWidth="12"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.2 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0.35, 0.95, 0.85] }}
                    transition={{ duration: 1.32, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 130 308 C 228 286, 232 232, 130 210 C 28 188, 24 134, 130 112 C 232 90, 224 38, 130 14"
                    stroke="#F0F9FF"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.28, ease: 'easeOut' }}
                  />
                  {/* Counter-twisting aqua helix ribbon */}
                  <motion.path
                    d="M 130 314 C 32 290, 28 236, 130 212 C 232 188, 236 132, 130 108 C 28 84, 34 34, 130 10"
                    stroke="#22D3EE"
                    strokeWidth="10"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.2 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0.3, 0.92, 0.82] }}
                    transition={{ duration: 1.38, delay: 0.08, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 130 314 C 32 290, 28 236, 130 212 C 232 188, 236 132, 130 108 C 28 84, 34 34, 130 10"
                    stroke="#FFFFFF"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.32, delay: 0.08, ease: 'easeOut' }}
                  />
                  {/* Third outer high-velocity splash ribbon */}
                  <motion.path
                    d="M 192 302 C 254 256, 44 218, 42 162 C 40 106, 238 82, 178 16"
                    stroke="#7DD3FC"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeDasharray="18 10"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: [0, 0.95, 0.9] }}
                    transition={{ duration: 1.18, delay: 0.2, ease: 'easeOut' }}
                  />
                </motion.svg>

                {/* 28 Corkscrewing Rising Spiral Water Splashes & Droplets */}
                {LI_SPIRAL_SPLASHES.map((sp) => (
                  <motion.div
                    key={`li-sp-${sp.id}`}
                    initial={{
                      opacity: 0,
                      x: sp.xKeyframes[0],
                      y: sp.startY,
                      scale: 0.4,
                      rotate: sp.rotateStart,
                    }}
                    animate={{
                      opacity: [0, 1, 1, 0.85, 0],
                      x: sp.xKeyframes,
                      y: [
                        sp.startY,
                        sp.startY * 0.45 + sp.endY * 0.55,
                        sp.startY * 0.15 + sp.endY * 0.85,
                        sp.endY,
                      ],
                      scale: [0.45, 1.18, 1.05, 0.72],
                      rotate: [sp.rotateStart, sp.rotateEnd],
                    }}
                    transition={{
                      duration: sp.duration,
                      delay: sp.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2"
                    style={{
                      width: `${sp.size}px`,
                      height: `${sp.isCrescent ? sp.size * 1.55 : sp.size}px`,
                      marginLeft: `${-sp.size / 2}px`,
                      marginTop: `${-sp.size / 2}px`,
                    }}
                  >
                    {sp.isCrescent ? (
                      <svg viewBox="0 0 24 36" className="w-full h-full overflow-visible">
                        <path
                          d="M12 1 C17 10, 22 18, 19 27 C17 33, 8 34, 5 28 C2 21, 7 11, 12 1 Z"
                          fill={sp.tint}
                          style={{ filter: 'drop-shadow(0 0 8px rgba(125,211,252,0.95))' }}
                        />
                        <path
                          d="M11 7 C14 14, 15 20, 13 26"
                          stroke="#FFFFFF"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          fill="none"
                        />
                      </svg>
                    ) : (
                      <div
                        className="w-full h-full rounded-full"
                        style={{
                          background: `radial-gradient(circle at 35% 35%, #FFFFFF 0%, ${sp.tint} 65%, rgba(14,165,233,0.3) 100%)`,
                          boxShadow: '0 0 12px rgba(186,230,253,0.95)',
                        }}
                      />
                    )}
                  </motion.div>
                ))}
              </>
            )}

            {/* Crescendo aqua-white bloom just before the fullscreen video cuts in */}
            <motion.div
              initial={{ opacity: 0, scale: 0.45 }}
              animate={{ opacity: [0, 0, 0.92], scale: [0.45, 0.85, 1.65] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.96) 0%, rgba(125,211,252,0.75) 42%, transparent 74%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Akatsuki Edge Release Stage 1: ~1.5s Forming Red Blade-Light VFX */}
      <AnimatePresence>
        {isAkiEdgeCharging && (
          <motion.div
            key="aki-edge-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-16 -inset-y-16 z-40 flex items-center justify-center"
          >
            {/* Expanding crimson-rose blade aura */}
            <motion.div
              initial={{ opacity: 0.15, scale: 0.65 }}
              animate={{ opacity: [0.22, 0.78, 0.96], scale: [0.68, 1.05, 1.28] }}
              transition={{ duration: 1.48, ease: 'easeIn' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(254,226,226,0.82) 0%, rgba(248,113,113,0.62) 36%, rgba(220,38,38,0.32) 64%, transparent 84%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Expanding Scarlet Blade-Light Orbit Rings */}
                {AKI_EDGE_RINGS.map((ring) => (
                  <motion.div
                    key={`aki-ring-${ring.id}`}
                    initial={{ opacity: 0, scale: 0.42, rotate: 0 }}
                    animate={{
                      opacity: [0, 0.94, 0.85, 0],
                      scale: [0.42, 0.95, 1.18, 1.38],
                      rotate: [0, ring.spin],
                    }}
                    transition={{
                      duration: ring.duration,
                      delay: ring.delay,
                      ease: [0.18, 0.8, 0.35, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ring.size}px`,
                      height: `${Math.round(ring.size * 0.42)}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-Math.round(ring.size * 0.21)}px`,
                      border: '2.5px solid rgba(252,165,165,0.9)',
                      borderTopColor: 'rgba(255,255,255,0.96)',
                      borderBottomColor: 'rgba(220,38,38,0.35)',
                      boxShadow:
                        '0 0 18px rgba(248,113,113,0.85), inset 0 0 12px rgba(254,202,202,0.55)',
                    }}
                  />
                ))}

                {/* Sweeping Crescent Red Blade-Light Arcs Forming Around Akatsuki */}
                <motion.svg
                  viewBox="0 0 280 320"
                  fill="none"
                  initial={{ opacity: 0, scale: 0.84 }}
                  animate={{ opacity: [0, 1, 1, 0.95], scale: [0.84, 1.04, 1.15] }}
                  transition={{ duration: 1.46, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 w-full h-full drop-shadow-[0_0_16px_rgba(248,113,113,0.92)]"
                >
                  <motion.path
                    d="M 40 278 C 14 196, 26 98, 128 24 C 194 10, 250 48, 254 114"
                    stroke="#F87171"
                    strokeWidth="9"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.2 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0.4, 0.96, 0.88] }}
                    transition={{ duration: 1.24, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 40 278 C 14 196, 26 98, 128 24 C 194 10, 250 48, 254 114"
                    stroke="#FEF2F2"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.2, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 242 288 C 272 204, 256 112, 152 34 C 90 14, 34 52, 26 122"
                    stroke="#EF4444"
                    strokeWidth="8"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.2 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0.35, 0.95, 0.85] }}
                    transition={{ duration: 1.28, delay: 0.1, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 242 288 C 272 204, 256 112, 152 34 C 90 14, 34 52, 26 122"
                    stroke="#FFFFFF"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.24, delay: 0.1, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 22 184 Q 140 120 258 176"
                    stroke="#FCA5A5"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="16 8"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: [0, 0.95, 0.88] }}
                    transition={{ duration: 1.02, delay: 0.28, ease: 'easeOut' }}
                  />
                </motion.svg>

                {/* 24 Radiating Red Blade-Light Glints Swirling Outward */}
                {AKI_EDGE_SHARDS.map((sp) => (
                  <motion.div
                    key={`aki-charge-sp-${sp.id}`}
                    initial={{
                      opacity: 0,
                      x: sp.innerX * 0.55,
                      y: sp.innerY * 0.55,
                      scale: 0.4,
                      rotate: sp.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.95, 0],
                      x: [sp.innerX * 0.55, sp.midX, sp.outerX],
                      y: [sp.innerY * 0.55, sp.midY, sp.outerY],
                      scale: [0.45, 1.2, 0.8],
                      rotate: [sp.angleDeg, sp.angleDeg + 45],
                    }}
                    transition={{
                      duration: 1.05,
                      delay: sp.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: '4px',
                      height: `${sp.length}px`,
                      marginLeft: '-2px',
                      marginTop: `${-sp.length / 2}px`,
                      background: `linear-gradient(180deg, #FFFFFF 0%, ${sp.tint} 55%, rgba(220,38,38,0) 100%)`,
                      boxShadow: '0 0 12px rgba(248,113,113,0.92)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Crescendo crimson-white flash right before animation plays */}
            <motion.div
              initial={{ opacity: 0, scale: 0.45 }}
              animate={{ opacity: [0, 0, 0.94], scale: [0.45, 0.85, 1.65] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(252,165,165,0.78) 42%, transparent 74%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Akatsuki Edge Release Stage 3: Post-Animation Red Blade-Light Converging Back Around Character */}
      <AnimatePresence>
        {isAkiEdgeConverging && (
          <motion.div
            key="aki-edge-converge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-16 -inset-y-16 z-40 flex items-center justify-center"
          >
            {/* Outer crimson blade aura contracting smoothly back into Akatsuki */}
            <motion.div
              initial={{ opacity: 0.9, scale: 1.5 }}
              animate={{ opacity: [0.88, 0.72, 0], scale: [1.5, 0.88, 0.34] }}
              transition={{ duration: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(254,226,226,0.88) 0%, rgba(248,113,113,0.68) 38%, rgba(220,38,38,0.34) 68%, transparent 86%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Contracting Scarlet Blade-Light Rings */}
                {AKI_EDGE_RINGS.map((ring) => (
                  <motion.div
                    key={`aki-conv-ring-${ring.id}`}
                    initial={{ opacity: 0.85, scale: 1.48, rotate: ring.spin }}
                    animate={{
                      opacity: [0.85, 0.96, 0],
                      scale: [1.48, 0.78, 0.25],
                      rotate: [ring.spin, 0],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: ring.id * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ring.size}px`,
                      height: `${Math.round(ring.size * 0.42)}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-Math.round(ring.size * 0.21)}px`,
                      border: '2.5px solid rgba(254,202,202,0.92)',
                      borderTopColor: '#FFFFFF',
                      borderBottomColor: 'rgba(239,68,68,0.45)',
                      boxShadow:
                        '0 0 16px rgba(248,113,113,0.88), inset 0 0 10px rgba(254,226,226,0.6)',
                    }}
                  />
                ))}

                {/* 24 Red Blade-Light Shards Sweeping Inward Back Around Card */}
                {AKI_EDGE_SHARDS.map((sp) => (
                  <motion.div
                    key={`aki-conv-sp-${sp.id}`}
                    initial={{
                      opacity: 0.95,
                      x: sp.outerX,
                      y: sp.outerY,
                      scale: 1.15,
                      rotate: sp.angleDeg + 45,
                    }}
                    animate={{
                      opacity: [0.95, 1, 0],
                      x: [sp.outerX, sp.midX, sp.innerX * 0.35],
                      y: [sp.outerY, sp.midY, sp.innerY * 0.35],
                      scale: [1.15, 0.92, 0.25],
                      rotate: [sp.angleDeg + 45, sp.angleDeg],
                    }}
                    transition={{
                      duration: 0.72,
                      delay: sp.delay * 0.45,
                      ease: [0.2, 0.9, 0.3, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: '4px',
                      height: `${sp.length}px`,
                      marginLeft: '-2px',
                      marginTop: `${-sp.length / 2}px`,
                      background: `linear-gradient(180deg, #FFFFFF 0%, ${sp.tint} 55%, rgba(220,38,38,0) 100%)`,
                      boxShadow: '0 0 12px rgba(252,165,165,0.95)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Final scarlet-white blade lock gleam on Akatsuki's card */}
            <motion.div
              initial={{ opacity: 0, scale: 1.25 }}
              animate={{ opacity: [0, 0.92, 0], scale: [1.25, 0.52, 0.22] }}
              transition={{ duration: 0.88, times: [0, 0.65, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.96) 0%, rgba(248,113,113,0.82) 48%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Akatsuki Shiniten (心一合天) Pre- & Post-Animation VFX: Expanding Light-Blue Glowing Domain */}
      <AnimatePresence>
        {isAkiShinitenDomain && (
          <motion.div
            key={`aki-shiniten-domain-${akatsukiEdgePhase}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-28 -inset-y-24 z-40 flex items-center justify-center"
          >
            {/* Expansive Soft Light-Blue Domain Halo */}
            <motion.div
              initial={{ opacity: 0.15, scale: 0.3 }}
              animate={
                akatsukiEdgePhase === 'charging'
                  ? { opacity: [0.22, 0.82, 0.94], scale: [0.32, 1.05, 1.38] }
                  : { opacity: [0.28, 0.88, 0.72, 0], scale: [0.35, 1.12, 1.45, 1.62] }
              }
              transition={{
                duration: akatsukiEdgePhase === 'charging' ? 1.44 : 1.1,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="absolute inset-2 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 54%, rgba(240,249,255,0.78) 0%, rgba(186,230,253,0.58) 36%, rgba(125,211,252,0.34) 64%, rgba(56,189,248,0.16) 80%, transparent 92%)',
              }}
            />

            {/* Primary Luminous Elliptical Light-Blue Ground Domain Disc */}
            <motion.div
              initial={{ opacity: 0, scale: 0.22 }}
              animate={
                akatsukiEdgePhase === 'charging'
                  ? { opacity: [0, 0.92, 0.98], scale: [0.22, 1.02, 1.36] }
                  : { opacity: [0, 0.95, 0.85, 0], scale: [0.25, 1.08, 1.42, 1.56] }
              }
              transition={{
                duration: akatsukiEdgePhase === 'charging' ? 1.42 : 1.1,
                ease: [0.18, 0.9, 0.32, 1],
              }}
              className="absolute left-1/2 top-1/2 rounded-full"
              style={{
                width: '400px',
                height: '240px',
                marginLeft: '-200px',
                marginTop: '-100px',
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(224,242,254,0.45) 0%, rgba(125,211,252,0.36) 54%, rgba(186,230,253,0.55) 86%, rgba(240,249,255,0.88) 98%, transparent 100%)',
                border: '2.5px solid rgba(224,242,254,0.92)',
                boxShadow:
                  '0 0 38px rgba(125,211,252,0.85), inset 0 0 28px rgba(186,230,253,0.6)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* Concentric Expanding Light-Blue Domain Boundary Rings */}
                {AKI_SHINITEN_DOMAIN_RINGS.map((ring) => (
                  <motion.div
                    key={`aki-shiniten-ring-${akatsukiEdgePhase}-${ring.id}`}
                    initial={{ opacity: 0, scale: 0.2 }}
                    animate={{
                      opacity: [0, 0.92, 0.72, 0],
                      scale: [0.2, 0.88, 1.24, 1.52],
                    }}
                    transition={{
                      duration: akatsukiEdgePhase === 'charging' ? ring.duration : ring.duration * 0.82,
                      delay: akatsukiEdgePhase === 'charging' ? ring.delay : ring.delay * 0.65,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ring.size}px`,
                      height: `${Math.round(ring.size * 0.56)}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-Math.round(ring.size * 0.28) + 20}px`,
                      border: '2px solid rgba(186,230,253,0.92)',
                      boxShadow:
                        '0 0 20px rgba(125,211,252,0.82), inset 0 0 14px rgba(224,242,254,0.55)',
                    }}
                  />
                ))}

                {/* Expanding Serene Inner Light-Blue Ring Aura SVG */}
                <motion.svg
                  viewBox="0 0 360 280"
                  fill="none"
                  initial={{ opacity: 0, scale: 0.35 }}
                  animate={
                    akatsukiEdgePhase === 'charging'
                      ? { opacity: [0, 0.9, 0.85], scale: [0.35, 1.05, 1.3] }
                      : { opacity: [0, 0.92, 0.65, 0], scale: [0.4, 1.12, 1.4] }
                  }
                  transition={{
                    duration: akatsukiEdgePhase === 'charging' ? 1.38 : 1.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute inset-0 w-full h-full drop-shadow-[0_0_16px_rgba(125,211,252,0.9)]"
                >
                  <motion.ellipse
                    cx="180"
                    cy="158"
                    rx="145"
                    ry="86"
                    stroke="#BAE6FD"
                    strokeWidth="2.4"
                    strokeDasharray="10 6"
                    initial={{ rotate: 0 }}
                    animate={{ rotate: 24 }}
                    transition={{ duration: 1.4, ease: 'easeOut' }}
                    style={{ transformOrigin: '180px 158px' }}
                  />
                  <ellipse
                    cx="180"
                    cy="158"
                    rx="112"
                    ry="64"
                    stroke="#E0F2FE"
                    strokeOpacity="0.82"
                    strokeWidth="1.6"
                  />
                </motion.svg>

                {/* Floating Pale Light-Blue Spiritual Motes Rising in the Domain */}
                {AKI_SHINITEN_MOTES.map((mote) => (
                  <motion.div
                    key={`aki-mote-${akatsukiEdgePhase}-${mote.id}`}
                    initial={{
                      opacity: 0,
                      x: mote.startX,
                      y: mote.startY,
                      scale: 0.4,
                    }}
                    animate={{
                      opacity: [0, 0.95, 0.85, 0],
                      x: [mote.startX, (mote.startX + mote.endX) * 0.55, mote.endX],
                      y: [mote.startY, (mote.startY + mote.endY) * 0.55, mote.endY],
                      scale: [0.4, 1.15, 0.7],
                    }}
                    transition={{
                      duration: akatsukiEdgePhase === 'charging' ? 1.18 : 0.95,
                      delay: mote.delay * (akatsukiEdgePhase === 'charging' ? 1 : 0.7),
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      backgroundColor: mote.tint,
                      boxShadow: '0 0 12px rgba(125,211,252,0.95)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Pre-Video Crescendo vs Post-Video Serene Light-Blue Bloom */}
            <motion.div
              initial={{ opacity: 0, scale: 0.45 }}
              animate={
                akatsukiEdgePhase === 'charging'
                  ? { opacity: [0, 0.15, 0.9], scale: [0.45, 0.95, 1.55] }
                  : { opacity: [0.75, 0.45, 0], scale: [0.65, 1.35, 1.75] }
              }
              transition={{
                duration: akatsukiEdgePhase === 'charging' ? 1.45 : 1.05,
                times: akatsukiEdgePhase === 'charging' ? [0, 0.74, 1] : [0, 0.45, 1],
                ease: 'easeOut',
              }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(240,249,255,0.92) 0%, rgba(125,211,252,0.68) 44%, transparent 76%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Yuyuchen Infinite Realm Stage 1: ~1.5s Seven-Color Rainbow Light Beams Burst Around Character */}
      <AnimatePresence>
        {isYuyInfiniteCharging && (
          <motion.div
            key="yuy-rainbow-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Expanding iridescent rainbow-white aura */}
            <motion.div
              initial={{ opacity: 0.18, scale: 0.55, rotate: 0 }}
              animate={{
                opacity: [0.24, 0.78, 0.94],
                scale: [0.58, 1.06, 1.32],
                rotate: prefersReducedMotion ? 0 : [0, 90],
              }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(239,68,68,0.58), rgba(249,115,22,0.56), rgba(250,204,21,0.58), rgba(34,197,94,0.56), rgba(6,182,212,0.58), rgba(59,130,246,0.58), rgba(168,85,247,0.58), rgba(239,68,68,0.58))',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Expanding Prismatic Orbit Rings */}
                {YUY_RAINBOW_RINGS.map((ring) => (
                  <motion.div
                    key={`yuy-rainbow-ring-${ring.id}`}
                    initial={{ opacity: 0, scale: 0.36, rotate: 0 }}
                    animate={{
                      opacity: [0, 0.92, 0.84, 0],
                      scale: [0.36, 0.96, 1.24, 1.46],
                      rotate: [0, ring.spin],
                    }}
                    transition={{
                      duration: ring.duration,
                      delay: ring.delay,
                      ease: [0.18, 0.85, 0.35, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ring.size}px`,
                      height: `${ring.size}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-ring.size / 2}px`,
                      padding: '2.5px',
                      background:
                        'conic-gradient(from 0deg, #EF4444, #F97316, #FACC15, #22C55E, #06B6D4, #3B82F6, #A855F7, #EF4444)',
                      WebkitMask:
                        'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                      WebkitMaskComposite: 'xor',
                      maskComposite: 'exclude',
                      boxShadow: '0 0 20px rgba(255,255,255,0.65)',
                    }}
                  />
                ))}

                {/* 28 Seven-Color Light Beams Bursting Outward Around Yuyuchen */}
                {YUY_RAINBOW_BEAMS.map((beam) => (
                  <motion.div
                    key={`yuy-rainbow-beam-${beam.id}`}
                    initial={{
                      opacity: 0,
                      x: beam.innerX * 0.55,
                      y: beam.innerY * 0.55,
                      scaleY: 0.35,
                      scaleX: 0.8,
                      rotate: beam.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.95, 0],
                      x: [
                        beam.innerX * 0.55,
                        (beam.innerX + beam.outerX) * 0.48,
                        beam.outerX,
                      ],
                      y: [
                        beam.innerY * 0.55,
                        (beam.innerY + beam.outerY) * 0.48,
                        beam.outerY,
                      ],
                      scaleY: [0.4, 1.32, 0.9],
                      scaleX: [0.85, 1.15, 0.55],
                    }}
                    transition={{
                      duration: beam.duration,
                      delay: beam.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${beam.width}px`,
                      height: `${beam.length}px`,
                      marginLeft: `${-beam.width / 2}px`,
                      marginTop: `${-beam.length / 2}px`,
                      background: `linear-gradient(180deg, rgba(255,255,255,0.98) 0%, ${beam.color} 46%, rgba(255,255,255,0) 100%)`,
                      boxShadow: `0 0 16px ${beam.color}, 0 0 28px ${beam.color}88`,
                    }}
                  />
                ))}
              </>
            )}

            {/* Crescendo prismatic-white flash just before fullscreen animation plays */}
            <motion.div
              initial={{ opacity: 0, scale: 0.42 }}
              animate={{ opacity: [0, 0.12, 0.96], scale: [0.42, 0.9, 1.65] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(224,242,254,0.78) 42%, transparent 74%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Yuyuchen Infinite Realm Stage 3: Post-Animation Pure White Light Converging Toward Character */}
      <AnimatePresence>
        {isYuyInfiniteConverging && (
          <motion.div
            key="yuy-white-converge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Outer white luminous aura contracting inward into Yuyuchen */}
            <motion.div
              initial={{ opacity: 0.92, scale: 1.56 }}
              animate={{ opacity: [0.9, 0.78, 0], scale: [1.56, 0.84, 0.24] }}
              transition={{ duration: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.96) 0%, rgba(241,245,249,0.74) 38%, rgba(226,232,240,0.34) 68%, transparent 86%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Contracting Pure-White Halo Rings */}
                {[0, 1, 2].map((idx) => {
                  const ringSize = 235 + idx * 32;
                  return (
                    <motion.div
                      key={`yuy-conv-ring-${idx}`}
                      initial={{ opacity: 0.85, scale: 1.54 }}
                      animate={{
                        opacity: [0.85, 0.96, 0],
                        scale: [1.54, 0.72, 0.18],
                      }}
                      transition={{
                        duration: 0.82,
                        delay: idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '2.5px solid rgba(255,255,255,0.95)',
                        boxShadow:
                          '0 0 20px rgba(255,255,255,0.95), inset 0 0 14px rgba(255,255,255,0.68)',
                      }}
                    />
                  );
                })}

                {/* 24 White Light Streaks Converging Straight Inward Toward Yuyuchen */}
                {YUY_WHITE_CONVERGE_RAYS.map((ray) => (
                  <motion.div
                    key={`yuy-conv-ray-${ray.id}`}
                    initial={{
                      opacity: 0,
                      x: ray.outerX,
                      y: ray.outerY,
                      scaleY: 1.24,
                      scaleX: 1,
                      rotate: ray.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.96, 0],
                      x: [ray.outerX, ray.midX, 0],
                      y: [ray.outerY, ray.midY, 0],
                      scaleY: [1.24, 0.95, 0.2],
                      scaleX: [1, 0.85, 0.3],
                    }}
                    transition={{
                      duration: 0.76,
                      delay: ray.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ray.width}px`,
                      height: `${ray.length}px`,
                      marginLeft: `${-ray.width / 2}px`,
                      marginTop: `${-ray.length / 2}px`,
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.98) 52%, #FFFFFF 100%)',
                      boxShadow: '0 0 16px rgba(255,255,255,0.98), 0 0 28px rgba(226,232,240,0.72)',
                    }}
                  />
                ))}

                {/* 18 Fine White Light Sparks Pulling Inward Into Core */}
                {YUY_WHITE_CONVERGE_MOTES.map((mote) => (
                  <motion.div
                    key={`yuy-conv-mote-${mote.id}`}
                    initial={{
                      opacity: 0,
                      x: mote.outerX,
                      y: mote.outerY,
                      scale: 1.1,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.92, 0],
                      x: [mote.outerX, mote.outerX * 0.42, 0],
                      y: [mote.outerY, mote.outerY * 0.42, 0],
                      scale: [1.1, 0.85, 0.25],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: mote.delay,
                      ease: 'easeIn',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full bg-white"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      boxShadow: '0 0 14px rgba(255,255,255,0.98)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Final pure-white absorption gleam at center of Yuyuchen's card */}
            <motion.div
              initial={{ opacity: 0, scale: 1.2 }}
              animate={{ opacity: [0, 0.96, 0], scale: [1.2, 0.46, 0.18] }}
              transition={{ duration: 0.9, times: [0, 0.62, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(248,250,252,0.88) 46%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vivian Chaos Transform Stage 1: ~1.5s Pure White Light Radiating Outward Around Character */}
      <AnimatePresence>
        {isVaChaosCharging && (
          <motion.div
            key="va-white-radiate-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Expanding pure white radiant halo */}
            <motion.div
              initial={{ opacity: 0.2, scale: 0.45 }}
              animate={{
                opacity: [0.28, 0.85, 0.98],
                scale: [0.48, 1.08, 1.42],
              }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.96) 0%, rgba(248,250,252,0.72) 45%, rgba(226,232,240,0.28) 74%, transparent 92%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Expanding Pure White Halo Rings */}
                {VA_WHITE_RADIATE_RINGS.map((ring) => (
                  <motion.div
                    key={`va-white-ring-${ring.id}`}
                    initial={{ opacity: 0, scale: 0.28 }}
                    animate={{
                      opacity: [0, 0.96, 0.86, 0],
                      scale: [0.28, 0.94, 1.28, 1.54],
                    }}
                    transition={{
                      duration: ring.duration,
                      delay: ring.delay,
                      ease: [0.18, 0.85, 0.35, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ring.size}px`,
                      height: `${ring.size}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-ring.size / 2}px`,
                      border: '2.5px solid rgba(255,255,255,0.96)',
                      boxShadow:
                        '0 0 22px rgba(255,255,255,0.96), inset 0 0 14px rgba(248,250,252,0.72)',
                    }}
                  />
                ))}

                {/* 28 Radiating White Light Beams Shooting Outward Around Vivian */}
                {VA_WHITE_RADIATE_RAYS.map((beam) => (
                  <motion.div
                    key={`va-white-beam-${beam.id}`}
                    initial={{
                      opacity: 0,
                      x: beam.innerX * 0.48,
                      y: beam.innerY * 0.48,
                      scaleY: 0.32,
                      scaleX: 0.8,
                      rotate: beam.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.96, 0],
                      x: [
                        beam.innerX * 0.48,
                        (beam.innerX + beam.outerX) * 0.5,
                        beam.outerX,
                      ],
                      y: [
                        beam.innerY * 0.48,
                        (beam.innerY + beam.outerY) * 0.5,
                        beam.outerY,
                      ],
                      scaleY: [0.35, 1.34, 0.92],
                      scaleX: [0.85, 1.15, 0.55],
                    }}
                    transition={{
                      duration: beam.duration,
                      delay: beam.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${beam.width}px`,
                      height: `${beam.length}px`,
                      marginLeft: `${-beam.width / 2}px`,
                      marginTop: `${-beam.length / 2}px`,
                      background: `linear-gradient(180deg, rgba(255,255,255,1) 0%, ${beam.tint} 52%, rgba(255,255,255,0) 100%)`,
                      boxShadow: '0 0 16px rgba(255,255,255,0.96), 0 0 28px rgba(226,232,240,0.75)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Crescendo pure-white flash seamlessly bridging into fullscreen animation */}
            <motion.div
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.16, 0.98], scale: [0.4, 0.92, 1.7] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(248,250,252,0.84) 44%, transparent 76%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vivian Chaos Transform Stage 3: Seamless Dark Chaos Aura Converging Inward Into Anastasia */}
      <AnimatePresence>
        {isVaChaosConverging && (
          <motion.div
            key="va-dark-converge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Abyssal dark-violet chaos veil contracting inward into Anastasia */}
            <motion.div
              initial={{ opacity: 0.95, scale: 1.62 }}
              animate={{ opacity: [0.94, 0.84, 0], scale: [1.62, 0.82, 0.22] }}
              transition={{ duration: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-3 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(9,9,11,0.94) 0%, rgba(88,28,135,0.72) 42%, rgba(168,85,247,0.28) 68%, transparent 88%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Contracting Obsidian-Violet Shadow Rings */}
                {[0, 1, 2].map((idx) => {
                  const ringSize = 240 + idx * 34;
                  return (
                    <motion.div
                      key={`va-dark-conv-ring-${idx}`}
                      initial={{ opacity: 0.88, scale: 1.58, rotate: 0 }}
                      animate={{
                        opacity: [0.88, 0.96, 0],
                        scale: [1.58, 0.72, 0.18],
                        rotate: [0, (idx % 2 === 0 ? -1 : 1) * 110],
                      }}
                      transition={{
                        duration: 0.84,
                        delay: idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: idx === 0 ? '2.5px solid rgba(168,85,247,0.92)' : '2.5px solid rgba(15,23,42,0.95)',
                        boxShadow:
                          '0 0 22px rgba(147,51,234,0.88), inset 0 0 18px rgba(9,9,11,0.86)',
                      }}
                    />
                  );
                })}

                {/* 24 Swirling Dark Chaos Tendrils Pulling Inward Into Anastasia */}
                {VA_DARK_CONVERGE_TENDRILS.map((tendril) => (
                  <motion.div
                    key={`va-dark-tendril-${tendril.id}`}
                    initial={{
                      opacity: 0,
                      x: tendril.outerX,
                      y: tendril.outerY,
                      scaleY: 1.28,
                      scaleX: 1,
                      rotate: tendril.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.94, 0],
                      x: [tendril.outerX, tendril.midX, 0],
                      y: [tendril.outerY, tendril.midY, 0],
                      scaleY: [1.28, 0.96, 0.2],
                      scaleX: [1, 0.88, 0.28],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: tendril.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${tendril.width}px`,
                      height: `${tendril.length}px`,
                      marginLeft: `${-tendril.width / 2}px`,
                      marginTop: `${-tendril.length / 2}px`,
                      background: `linear-gradient(180deg, rgba(9,9,11,0) 0%, ${tendril.tint} 52%, #09090B 100%)`,
                      boxShadow: '0 0 16px rgba(147,51,234,0.88), 0 0 28px rgba(9,9,11,0.92)',
                    }}
                  />
                ))}

                {/* 20 Dark Shadow & Violet Motes Collapsing Into Core */}
                {VA_DARK_CONVERGE_MOTES.map((mote) => (
                  <motion.div
                    key={`va-dark-mote-${mote.id}`}
                    initial={{
                      opacity: 0,
                      x: mote.outerX,
                      y: mote.outerY,
                      scale: 1.15,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.92, 0],
                      x: [mote.outerX, mote.outerX * 0.4, 0],
                      y: [mote.outerY, mote.outerY * 0.4, 0],
                      scale: [1.15, 0.85, 0.24],
                    }}
                    transition={{
                      duration: 0.8,
                      delay: mote.delay,
                      ease: 'easeIn',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      backgroundColor: mote.tint,
                      boxShadow: '0 0 14px rgba(168,85,247,0.92), 0 0 22px rgba(9,9,11,0.95)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Final dark-violet chaos implosion lock-in at center of Anastasia's card */}
            <motion.div
              initial={{ opacity: 0, scale: 1.24 }}
              animate={{ opacity: [0, 0.95, 0], scale: [1.24, 0.46, 0.16] }}
              transition={{ duration: 0.9, times: [0, 0.64, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(192,132,252,0.95) 0%, rgba(88,28,135,0.9) 42%, rgba(9,9,11,0.85) 68%, transparent 84%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Anastasia Order Return Stage 1: ~1.5s Dark Chaos Aura Radiating Outward Around Character */}
      <AnimatePresence>
        {isVaOrderCharging && (
          <motion.div
            key="va-dark-radiate-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Expanding dark obsidian-violet aura */}
            <motion.div
              initial={{ opacity: 0.24, scale: 0.45 }}
              animate={{
                opacity: [0.32, 0.88, 0.98],
                scale: [0.48, 1.08, 1.44],
              }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(9,9,11,0.96) 0%, rgba(88,28,135,0.78) 44%, rgba(168,85,247,0.34) 72%, transparent 92%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Expanding Obsidian-Violet Shadow Rings */}
                {VA_DARK_RADIATE_RINGS.map((ring) => (
                  <motion.div
                    key={`va-dark-rad-ring-${ring.id}`}
                    initial={{ opacity: 0, scale: 0.28 }}
                    animate={{
                      opacity: [0, 0.95, 0.85, 0],
                      scale: [0.28, 0.94, 1.28, 1.54],
                    }}
                    transition={{
                      duration: ring.duration,
                      delay: ring.delay,
                      ease: [0.18, 0.85, 0.35, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ring.size}px`,
                      height: `${ring.size}px`,
                      marginLeft: `${-ring.size / 2}px`,
                      marginTop: `${-ring.size / 2}px`,
                      border: ring.id % 2 === 0 ? '2.5px solid rgba(168,85,247,0.92)' : '2.5px solid rgba(15,23,42,0.96)',
                      boxShadow:
                        '0 0 22px rgba(147,51,234,0.88), inset 0 0 18px rgba(9,9,11,0.88)',
                    }}
                  />
                ))}

                {/* 28 Dark Chaos Energy Beams Shooting Outward Around Anastasia */}
                {VA_DARK_RADIATE_RAYS.map((beam) => (
                  <motion.div
                    key={`va-dark-rad-beam-${beam.id}`}
                    initial={{
                      opacity: 0,
                      x: beam.innerX * 0.48,
                      y: beam.innerY * 0.48,
                      scaleY: 0.32,
                      scaleX: 0.8,
                      rotate: beam.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.95, 0],
                      x: [
                        beam.innerX * 0.48,
                        (beam.innerX + beam.outerX) * 0.5,
                        beam.outerX,
                      ],
                      y: [
                        beam.innerY * 0.48,
                        (beam.innerY + beam.outerY) * 0.5,
                        beam.outerY,
                      ],
                      scaleY: [0.35, 1.34, 0.92],
                      scaleX: [0.85, 1.15, 0.55],
                    }}
                    transition={{
                      duration: beam.duration,
                      delay: beam.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${beam.width}px`,
                      height: `${beam.length}px`,
                      marginLeft: `${-beam.width / 2}px`,
                      marginTop: `${-beam.length / 2}px`,
                      background: `linear-gradient(180deg, #09090B 0%, ${beam.tint} 52%, rgba(9,9,11,0) 100%)`,
                      boxShadow: '0 0 16px rgba(147,51,234,0.88), 0 0 28px rgba(9,9,11,0.92)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Crescendo abyssal shadow-violet surge bridging into fullscreen animation */}
            <motion.div
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.25, 0.96], scale: [0.4, 0.95, 1.7] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(9,9,11,1) 0%, rgba(88,28,135,0.88) 44%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Anastasia Order Return Stage 3: Seamless Pure White Light Converging Inward Into Vivian */}
      <AnimatePresence>
        {isVaOrderConverging && (
          <motion.div
            key="va-white-converge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Radiant pure white aura contracting inward into Vivian */}
            <motion.div
              initial={{ opacity: 0.96, scale: 1.62 }}
              animate={{ opacity: [0.95, 0.85, 0], scale: [1.62, 0.82, 0.22] }}
              transition={{ duration: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-3 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.96) 0%, rgba(248,250,252,0.78) 42%, rgba(224,242,254,0.34) 68%, transparent 88%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Contracting Pure White Halo Rings */}
                {[0, 1, 2].map((idx) => {
                  const ringSize = 240 + idx * 34;
                  return (
                    <motion.div
                      key={`va-white-conv-ring-${idx}`}
                      initial={{ opacity: 0.88, scale: 1.58, rotate: 0 }}
                      animate={{
                        opacity: [0.88, 0.96, 0],
                        scale: [1.58, 0.72, 0.18],
                        rotate: [0, (idx % 2 === 0 ? -1 : 1) * 110],
                      }}
                      transition={{
                        duration: 0.84,
                        delay: idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '2.5px solid rgba(255,255,255,0.96)',
                        boxShadow:
                          '0 0 22px rgba(255,255,255,0.95), inset 0 0 18px rgba(248,250,252,0.82)',
                      }}
                    />
                  );
                })}

                {/* 24 Swirling Pure White Light Streams Pulling Inward Into Vivian */}
                {VA_WHITE_CONVERGE_TENDRILS.map((tendril) => (
                  <motion.div
                    key={`va-white-tendril-${tendril.id}`}
                    initial={{
                      opacity: 0,
                      x: tendril.outerX,
                      y: tendril.outerY,
                      scaleY: 1.28,
                      scaleX: 1,
                      rotate: tendril.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.94, 0],
                      x: [tendril.outerX, tendril.midX, 0],
                      y: [tendril.outerY, tendril.midY, 0],
                      scaleY: [1.28, 0.96, 0.2],
                      scaleX: [1, 0.88, 0.28],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: tendril.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${tendril.width}px`,
                      height: `${tendril.length}px`,
                      marginLeft: `${-tendril.width / 2}px`,
                      marginTop: `${-tendril.length / 2}px`,
                      background: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${tendril.tint} 52%, #FFFFFF 100%)`,
                      boxShadow: '0 0 16px rgba(255,255,255,0.95), 0 0 28px rgba(226,232,240,0.82)',
                    }}
                  />
                ))}

                {/* 20 Luminous White Motes Collapsing Into Core */}
                {VA_WHITE_CONVERGE_MOTES.map((mote) => (
                  <motion.div
                    key={`va-white-mote-${mote.id}`}
                    initial={{
                      opacity: 0,
                      x: mote.outerX,
                      y: mote.outerY,
                      scale: 1.15,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.92, 0],
                      x: [mote.outerX, mote.outerX * 0.4, 0],
                      y: [mote.outerY, mote.outerY * 0.4, 0],
                      scale: [1.15, 0.85, 0.24],
                    }}
                    transition={{
                      duration: 0.8,
                      delay: mote.delay,
                      ease: 'easeIn',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      backgroundColor: mote.tint,
                      boxShadow: '0 0 14px rgba(255,255,255,0.96), 0 0 22px rgba(248,250,252,0.88)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Final pure white order light lock-in at center of Vivian's card */}
            <motion.div
              initial={{ opacity: 0, scale: 1.24 }}
              animate={{ opacity: [0, 0.96, 0], scale: [1.24, 0.46, 0.16] }}
              transition={{ duration: 0.9, times: [0, 0.64, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(248,250,252,0.9) 42%, rgba(226,232,240,0.4) 68%, transparent 84%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sotetsu Mountain Stage 1: ~1.5s Swirling Tempest / Wind Storm Around Character */}
      <AnimatePresence>
        {isSotetsuStormCharging && (
          <motion.div
            key="sot-storm-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Gathering slate-cyan storm aura */}
            <motion.div
              initial={{ opacity: 0.22, scale: 1.25, rotate: 0 }}
              animate={{
                opacity: [0.24, 0.72, 0.96],
                scale: [1.25, 0.98, 0.86],
                rotate: prefersReducedMotion ? 0 : [0, 140],
              }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(224,242,254,0.58) 0%, rgba(125,211,252,0.46) 44%, rgba(71,85,105,0.28) 76%, transparent 92%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* Concentric high-speed swirling gale rings */}
                {SOT_STORM_CYCLONE_RINGS.map((ring) => (
                  <motion.div
                    key={`sot-storm-ring-${ring.id}`}
                    initial={{ opacity: 0, scale: 1.22, rotate: 0 }}
                    animate={{
                      opacity: [0, 0.88, 0.95],
                      scale: [1.22, 0.96, 0.88],
                      rotate: [0, ring.dir * 360],
                    }}
                    transition={{
                      opacity: { duration: 1.46, ease: 'easeInOut' },
                      scale: { duration: 1.46, ease: 'easeInOut' },
                      rotate: { duration: ring.duration, repeat: Infinity, ease: 'linear' },
                    }}
                    className="absolute rounded-full"
                    style={{
                      inset: `${ring.inset}px`,
                      borderWidth: '3px',
                      borderStyle: 'dashed',
                      borderColor: `${ring.border} transparent ${ring.border} rgba(255,255,255,0.22)`,
                      boxShadow: '0 0 18px rgba(125,211,252,0.55)',
                    }}
                  />
                ))}

                {/* 24 Swirling Gale Blades & Dust Motes Whipping Around Sotetsu */}
                {SOT_STORM_WHIRL_PARTICLES.map((p) => (
                  <motion.div
                    key={`sot-storm-blade-${p.id}`}
                    initial={{
                      opacity: 0,
                      x: p.xKeys[0],
                      y: p.yKeys[0],
                      rotate: p.rotateStart,
                      scale: 0.75,
                    }}
                    animate={{
                      opacity: [0, 0.92, 1, 0],
                      x: p.xKeys,
                      y: p.yKeys,
                      rotate: [p.rotateStart, p.rotateStart + 140, p.rotateStart + 280],
                      scale: [0.75, 1.12, 0.92],
                    }}
                    transition={{
                      duration: 1.05,
                      delay: p.delay,
                      repeat: 1,
                      ease: 'easeInOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${p.width}px`,
                      height: `${p.height}px`,
                      marginLeft: `${-p.width / 2}px`,
                      marginTop: `${-p.height / 2}px`,
                      background: `linear-gradient(180deg, transparent 0%, ${p.tint} 55%, #FFFFFF 100%)`,
                      boxShadow: '0 0 12px rgba(186,230,253,0.9)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Final swirling storm surge flash right before fullscreen cut */}
            <motion.div
              initial={{ opacity: 0, scale: 0.76 }}
              animate={{ opacity: [0, 0.52, 0.96], scale: [0.76, 1.0, 1.18] }}
              transition={{ duration: 1.48, times: [0, 0.72, 1], ease: 'easeIn' }}
              className="absolute inset-8 rounded-full blur-md"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(186,230,253,0.72) 48%, transparent 80%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Luoluowei 「妄想成真」 Stage 1: ~1.5s Inspiration Flash (靈光一閃) Beside Character */}
      <AnimatePresence>
        {isLuoDelusionFlashing && (
          <motion.div
            key="luo-inspiration-flash-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-40 overflow-visible"
          >
            {/* Warm golden inspiration glow beside portrait */}
            <div
              className={`absolute -top-6 ${
                isRight ? '-left-8' : '-right-8'
              } w-32 h-32 flex items-center justify-center`}
            >
              {/* Soft golden outer halo bloom */}
              <motion.div
                initial={{ opacity: 0, scale: 0.25 }}
                animate={{
                  opacity: [0, 0.96, 0.72, 1],
                  scale: [0.25, 1.28, 0.95, 1.38],
                }}
                transition={{ duration: 1.46, times: [0, 0.24, 0.58, 1], ease: 'easeOut' }}
                className="absolute inset-0 rounded-full blur-xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(254,240,138,0.88) 38%, rgba(250,204,21,0.35) 68%, transparent 86%)',
                }}
              />

              {/* Concentric expanding inspiration pulse rings */}
              {[0, 1].map((ringIdx) => (
                <motion.div
                  key={`luo-flash-ring-${ringIdx}`}
                  initial={{ opacity: 0.92, scale: 0.18 }}
                  animate={{ opacity: [0.92, 0.55, 0], scale: [0.18, 1.18, 1.65] }}
                  transition={{
                    duration: 0.85,
                    delay: ringIdx * 0.42,
                    ease: 'easeOut',
                  }}
                  className="absolute w-24 h-24 rounded-full border-2 border-[#FEF08A]"
                  style={{ boxShadow: '0 0 18px rgba(254,240,138,0.85)' }}
                />
              ))}

              {/* Crisp 4-point star flare (靈光一閃) */}
              <motion.div
                initial={{ opacity: 0, scale: 0.1, rotate: -18 }}
                animate={{
                  opacity: [0, 1, 0.85, 1],
                  scale: [0.1, 1.35, 0.96, 1.24],
                  rotate: prefersReducedMotion ? 0 : [-18, 8, -4, 12],
                }}
                transition={{ duration: 1.46, times: [0, 0.2, 0.6, 1], ease: 'easeOut' }}
                className="relative w-24 h-24 flex items-center justify-center"
              >
                <div
                  className="absolute w-1.5 h-24 rounded-full"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 0%, #FEF08A 32%, #FFFFFF 50%, #FEF08A 68%, transparent 100%)',
                    boxShadow: '0 0 18px rgba(254,240,138,0.96)',
                  }}
                />
                <div
                  className="absolute h-1.5 w-24 rounded-full"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, #FEF08A 32%, #FFFFFF 50%, #FEF08A 68%, transparent 100%)',
                    boxShadow: '0 0 18px rgba(254,240,138,0.96)',
                  }}
                />
                <div
                  className="w-6 h-6 rounded-full"
                  style={{
                    background: 'radial-gradient(circle, #FFFFFF 0%, #FEF08A 58%, transparent 100%)',
                    boxShadow: '0 0 24px rgba(255,255,255,0.98), 0 0 42px rgba(250,204,21,0.9)',
                  }}
                />
              </motion.div>

              {/* Radiating sparkle motes */}
              {!prefersReducedMotion &&
                LUO_FLASH_MOTES.map((m) => (
                  <motion.div
                    key={`luo-flash-mote-${m.id}`}
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
                    animate={{
                      opacity: [0, 1, 0.9, 0],
                      x: [0, m.tx * 0.55, m.tx],
                      y: [0, m.ty * 0.55, m.ty],
                      scale: [0.3, 1.15, 0.25],
                    }}
                    transition={{
                      duration: 0.95,
                      delay: m.delay,
                      repeat: 1,
                      ease: 'easeOut',
                    }}
                    className="absolute rounded-full"
                    style={{
                      width: `${m.size}px`,
                      height: `${m.size}px`,
                      backgroundColor: m.tint,
                      boxShadow: '0 0 10px rgba(254,240,138,0.95)',
                    }}
                  />
                ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Luoluowei 「妄想成真」 Stage 3: Luminous Halo Rings Encircling Character */}
      <AnimatePresence>
        {isLuoDelusionHalo && (
          <motion.div
            key="luo-halo-surround-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Radiant golden-white aureole enveloping Luoluowei */}
            <motion.div
              initial={{ opacity: 0.92, scale: 0.84 }}
              animate={{ opacity: [0.92, 0.68, 0], scale: [0.84, 1.12, 1.28] }}
              transition={{ duration: 1.05, ease: 'easeOut' }}
              className="absolute inset-6 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.75) 0%, rgba(254,240,138,0.52) 45%, rgba(250,204,21,0.22) 74%, transparent 90%)',
              }}
            />

            {/* Twin tilted rotating halo rings surrounding character card */}
            <motion.div
              initial={{ opacity: 0.95, scale: 0.72, rotate: -18 }}
              animate={{
                opacity: [0.95, 0.88, 0],
                scale: [0.72, 1.04, 1.18],
                rotate: prefersReducedMotion ? -18 : [-18, 162],
              }}
              transition={{ duration: 1.05, ease: 'easeOut' }}
              className="absolute w-[310px] h-[160px] rounded-full border-[3px] border-[#FEF08A]"
              style={{
                boxShadow:
                  '0 0 24px rgba(254,240,138,0.95), inset 0 0 18px rgba(255,255,255,0.65)',
              }}
            />
            <motion.div
              initial={{ opacity: 0.9, scale: 0.76, rotate: 24 }}
              animate={{
                opacity: [0.9, 0.82, 0],
                scale: [0.76, 1.08, 1.24],
                rotate: prefersReducedMotion ? 24 : [24, -156],
              }}
              transition={{ duration: 1.05, ease: 'easeOut' }}
              className="absolute w-[320px] h-[155px] rounded-full border-2 border-white/90"
              style={{
                boxShadow: '0 0 22px rgba(253,224,71,0.88)',
              }}
            />

            {/* Expanding upright circular halo aura */}
            <motion.div
              initial={{ opacity: 0.94, scale: 0.65 }}
              animate={{ opacity: [0.94, 0.72, 0], scale: [0.65, 1.06, 1.26] }}
              transition={{ duration: 1.02, ease: 'easeOut' }}
              className="absolute inset-8 rounded-full border-[3px] border-[#FDE68A]/90"
              style={{
                boxShadow:
                  '0 0 30px rgba(254,240,138,0.85), inset 0 0 24px rgba(255,255,255,0.45)',
              }}
            />

            {/* 18 Orbiting Luminous Golden Halo Orbs */}
            {!prefersReducedMotion &&
              LUO_HALO_ORBS.map((orb) => (
                <motion.div
                  key={`luo-halo-orb-${orb.id}`}
                  initial={{
                    opacity: 0.95,
                    x: orb.xKeys[0],
                    y: orb.yKeys[0],
                    scale: 0.9,
                  }}
                  animate={{
                    opacity: [0.95, 0.9, 0],
                    x: orb.xKeys,
                    y: orb.yKeys,
                    scale: [0.9, 1.25, 0.45],
                  }}
                  transition={{
                    duration: 0.98,
                    delay: orb.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    width: `${orb.size}px`,
                    height: `${orb.size}px`,
                    marginLeft: `${-orb.size / 2}px`,
                    marginTop: `${-orb.size / 2}px`,
                    backgroundColor: orb.tint,
                    boxShadow: '0 0 14px rgba(254,240,138,0.96), 0 0 24px rgba(255,255,255,0.88)',
                  }}
                />
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Author 「作者玩搖搖馬」 Stage 1: ~1.5s Joyful Celebration Burst Around Character */}
      <AnimatePresence>
        {isAuthorJoyOut && (
          <motion.div
            key="author-joy-out-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Warm sunny golden-pink festive glow */}
            <motion.div
              initial={{ opacity: 0.2, scale: 0.52 }}
              animate={{
                opacity: [0.3, 0.9, 0.96],
                scale: [0.55, 1.08, 1.32],
              }}
              transition={{ duration: 1.46, ease: 'easeOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(254,240,138,0.88) 0%, rgba(251,191,36,0.62) 40%, rgba(244,114,182,0.34) 72%, transparent 90%)',
              }}
            />

            {/* Twin cheerful expanding golden & pastel rings */}
            {[0, 1].map((ringIdx) => (
              <motion.div
                key={`author-joy-ring-${ringIdx}`}
                initial={{ opacity: 0.9, scale: 0.35 }}
                animate={{ opacity: [0.9, 0.65, 0], scale: [0.35, 1.12, 1.5] }}
                transition={{
                  duration: 0.9,
                  delay: ringIdx * 0.45,
                  ease: 'easeOut',
                }}
                className={`absolute inset-6 rounded-full border-[3px] ${
                  ringIdx === 0 ? 'border-[#FDE047]' : 'border-[#FB7185]'
                }`}
                style={{
                  boxShadow:
                    ringIdx === 0
                      ? '0 0 22px rgba(253,224,71,0.9)'
                      : '0 0 22px rgba(251,113,133,0.85)',
                }}
              />
            ))}

            {/* 24 Joyful Confetti & Star Sparkles Bursting Around Character */}
            {!prefersReducedMotion &&
              AUTHOR_JOY_CONFETTI.map((c) => (
                <motion.div
                  key={`author-joy-confetti-${c.id}`}
                  initial={{ opacity: 0, x: 0, y: 8, scale: 0.3, rotate: c.rotStart }}
                  animate={{
                    opacity: [0, 1, 0.95, 0],
                    x: [0, c.tx * 0.62, c.tx],
                    y: [8, c.ty * 0.65 - 12, c.ty + 6],
                    scale: [0.3, 1.18, 0.72],
                    rotate: [c.rotStart, c.rotEnd],
                  }}
                  transition={{
                    duration: 1.05,
                    delay: c.delay,
                    repeat: 1,
                    repeatDelay: 0.05,
                    ease: 'easeOut',
                  }}
                  className={c.isStar ? 'absolute left-1/2 top-1/2 font-bold text-base leading-none' : 'absolute left-1/2 top-1/2 rounded-sm'}
                  style={
                    c.isStar
                      ? {
                          color: c.tint,
                          textShadow: '0 0 12px rgba(255,255,255,0.95)',
                          marginLeft: '-8px',
                          marginTop: '-8px',
                        }
                      : {
                          width: `${c.width}px`,
                          height: `${c.height}px`,
                          marginLeft: `${-c.width / 2}px`,
                          marginTop: `${-c.height / 2}px`,
                          backgroundColor: c.tint,
                          boxShadow: `0 0 10px ${c.tint}`,
                        }
                  }
                >
                  {c.isStar ? '✦' : null}
                </motion.div>
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Author 「作者玩搖搖馬」 Stage 3: Seamless Joyful Light & Confetti Converging Into Character */}
      <AnimatePresence>
        {isAuthorJoyIn && (
          <motion.div
            key="author-joy-in-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Outer warm joyful halo collapsing smoothly inward */}
            <motion.div
              initial={{ opacity: 0.9, scale: 1.38 }}
              animate={{ opacity: [0.9, 0.78, 0], scale: [1.38, 0.72, 0.22] }}
              transition={{ duration: 1.0, ease: 'easeInOut' }}
              className="absolute inset-6 rounded-full border-[3px] border-[#FDE047]"
              style={{
                boxShadow:
                  '0 0 28px rgba(251,191,36,0.92), inset 0 0 22px rgba(244,114,182,0.55)',
              }}
            />
            <motion.div
              initial={{ opacity: 0.85, scale: 1.25 }}
              animate={{ opacity: [0.85, 0.75, 0], scale: [1.25, 0.56, 0.15] }}
              transition={{ duration: 0.96, delay: 0.08, ease: 'easeInOut' }}
              className="absolute inset-8 rounded-full border-2 border-[#FB7185]/90"
              style={{
                boxShadow: '0 0 22px rgba(251,113,133,0.88)',
              }}
            />

            {/* 24 Joyful Colorful Motes Converging Straight Into Author */}
            {!prefersReducedMotion &&
              AUTHOR_JOY_CONVERGE_MOTES.map((mote) => (
                <motion.div
                  key={`author-joy-conv-mote-${mote.id}`}
                  initial={{
                    opacity: 0,
                    x: mote.outerX,
                    y: mote.outerY,
                    scale: 1.15,
                  }}
                  animate={{
                    opacity: [0, 1, 0.94, 0],
                    x: [mote.outerX, mote.outerX * 0.42, 0],
                    y: [mote.outerY, mote.outerY * 0.42, 0],
                    scale: [1.15, 0.9, 0.25],
                  }}
                  transition={{
                    duration: 0.86,
                    delay: mote.delay,
                    ease: 'easeIn',
                  }}
                  className="absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    width: `${mote.size}px`,
                    height: `${mote.size}px`,
                    marginLeft: `${-mote.size / 2}px`,
                    marginTop: `${-mote.size / 2}px`,
                    backgroundColor: mote.tint,
                    boxShadow: `0 0 14px ${mote.tint}, 0 0 22px rgba(254,240,138,0.9)`,
                  }}
                />
              ))}

            {/* Final warm golden-rose joyful absorption bloom at center */}
            <motion.div
              initial={{ opacity: 0, scale: 1.2 }}
              animate={{ opacity: [0, 0.98, 0], scale: [1.2, 0.48, 0.14] }}
              transition={{ duration: 0.98, times: [0, 0.62, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(254,240,138,0.92) 40%, rgba(244,114,182,0.48) 72%, transparent 88%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Daioshuke Flood Stage 1: ~1.5s Electric Current Surge Around Character */}
      <AnimatePresence>
        {isDaiFloodCharging && (
          <motion.div
            key="dai-flood-electric-out-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Electric cyan-blue arc core */}
            <motion.div
              initial={{ opacity: 0.25, scale: 0.68 }}
              animate={{ opacity: [0.3, 0.9, 1], scale: [0.68, 1.08, 1.28] }}
              transition={{ duration: 1.48, ease: 'easeOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(224,242,254,0.88) 0%, rgba(56,189,248,0.68) 46%, rgba(14,165,233,0.22) 76%, transparent 92%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {[0, 1, 2].map((idx) => {
                  const ringSize = 152 + idx * 42;
                  return (
                    <motion.div
                      key={`dai-elec-ring-${idx}`}
                      initial={{ opacity: 0, scale: 0.45, rotate: 0 }}
                      animate={{
                        opacity: [0, 0.95, 0.72, 0],
                        scale: [0.45, 0.98, 1.38, 1.54],
                        rotate: [0, (idx % 2 === 0 ? 1 : -1) * 165],
                      }}
                      transition={{
                        duration: 1.12,
                        delay: idx * 0.16,
                        ease: 'easeOut',
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '2px dashed rgba(125,211,252,0.95)',
                        boxShadow:
                          '0 0 22px rgba(56,189,248,0.95), inset 0 0 14px rgba(14,165,233,0.6)',
                      }}
                    />
                  );
                })}

                {DAI_ELECTRIC_BOLTS.map((b) => (
                  <motion.div
                    key={`dai-elec-bolt-${b.id}`}
                    initial={{ opacity: 0, x: 0, y: 0, scaleY: 0.35, rotate: b.angleDeg }}
                    animate={{
                      opacity: [0, 1, 0.9, 0],
                      x: [0, b.tx * 0.45, b.tx],
                      y: [0, b.ty * 0.45, b.ty],
                      scaleY: [0.35, 1.2, 0.45],
                    }}
                    transition={{
                      duration: 0.92,
                      delay: b.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: '3px',
                      height: `${b.length}px`,
                      marginLeft: '-1.5px',
                      marginTop: `${-b.length / 2}px`,
                      background: `linear-gradient(180deg, #FFFFFF 0%, ${b.tint} 60%, transparent 100%)`,
                      boxShadow: `0 0 14px ${b.tint}, 0 0 24px rgba(56,189,248,0.9)`,
                    }}
                  />
                ))}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Daioshuke Flood Stage 3: Electric Current Converging Into Character */}
      <AnimatePresence>
        {isDaiFloodConverging && (
          <motion.div
            key="dai-flood-electric-in-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0.35, scale: 1.48 }}
              animate={{ opacity: [0.35, 0.92, 0], scale: [1.48, 0.72, 0.16] }}
              transition={{ duration: 0.96, ease: 'easeIn' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(56,189,248,0.82) 45%, rgba(14,165,233,0.28) 76%, transparent 90%)',
              }}
            />

            {!prefersReducedMotion &&
              DAI_ELECTRIC_CONVERGE_BOLTS.map((b) => (
                <motion.div
                  key={`dai-elec-in-bolt-${b.id}`}
                  initial={{
                    opacity: 0,
                    x: b.outerX,
                    y: b.outerY,
                    scaleY: 1.15,
                    rotate: b.angleDeg,
                  }}
                  animate={{
                    opacity: [0, 1, 0.95, 0],
                    x: [b.outerX, b.outerX * 0.4, 0],
                    y: [b.outerY, b.outerY * 0.4, 0],
                    scaleY: [1.15, 0.85, 0.2],
                  }}
                  transition={{
                    duration: 0.86,
                    delay: b.delay,
                    ease: 'easeIn',
                  }}
                  className="absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    width: '3px',
                    height: `${b.length}px`,
                    marginLeft: '-1.5px',
                    marginTop: `${-b.length / 2}px`,
                    background: `linear-gradient(180deg, transparent 0%, ${b.tint} 52%, #FFFFFF 100%)`,
                    boxShadow: `0 0 14px ${b.tint}, 0 0 24px rgba(56,189,248,0.95)`,
                  }}
                />
              ))}

            <motion.div
              initial={{ opacity: 0, scale: 1.22 }}
              animate={{ opacity: [0, 0.98, 0], scale: [1.22, 0.45, 0.12] }}
              transition={{ duration: 0.98, times: [0, 0.62, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(125,211,252,0.94) 40%, rgba(14,165,233,0.48) 74%, transparent 90%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hailey White Shadow Stage 1: ~1.5s Golden Holy Light Gathering Around Character */}
      <AnimatePresence>
        {isHaileyCharging && (
          <motion.div
            key="hailey-gold-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Golden holy aura pulling inward */}
            <motion.div
              initial={{ opacity: 0.25, scale: 1.38, rotate: 0 }}
              animate={{
                opacity: [0.28, 0.78, 0.98],
                scale: [1.38, 0.94, 0.72],
                rotate: prefersReducedMotion ? 0 : [0, 75],
              }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(254,249,195,0.72) 0%, rgba(250,204,21,0.58) 46%, rgba(234,179,8,0.18) 76%, transparent 90%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Contracting Golden Halo Rings */}
                {[0, 1, 2].map((idx) => {
                  const ringSize = 230 + idx * 36;
                  return (
                    <motion.div
                      key={`hailey-gold-ring-${idx}`}
                      initial={{ opacity: 0, scale: 1.46, rotate: 0 }}
                      animate={{
                        opacity: [0, 0.92, 0.85, 0],
                        scale: [1.46, 0.88, 0.42, 0.2],
                        rotate: [0, (idx % 2 === 0 ? 1 : -1) * 140],
                      }}
                      transition={{
                        duration: 1.15,
                        delay: idx * 0.16,
                        ease: [0.18, 0.85, 0.35, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '2.5px solid rgba(253,224,71,0.94)',
                        boxShadow:
                          '0 0 22px rgba(250,204,21,0.92), inset 0 0 14px rgba(254,240,138,0.65)',
                      }}
                    />
                  );
                })}

                {/* 24 Golden Light Rays Converging Inward Into Hailey */}
                {HAILEY_GOLD_GATHER_RAYS.map((ray) => (
                  <motion.div
                    key={`hailey-gather-ray-${ray.id}`}
                    initial={{
                      opacity: 0,
                      x: ray.outerX,
                      y: ray.outerY,
                      scaleY: 1.2,
                      scaleX: 1,
                      rotate: ray.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.92, 0],
                      x: [ray.outerX, ray.midX, 0],
                      y: [ray.outerY, ray.midY, 0],
                      scaleY: [1.2, 0.96, 0.22],
                      scaleX: [1, 0.88, 0.35],
                    }}
                    transition={{
                      duration: 0.96,
                      delay: ray.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ray.width}px`,
                      height: `${ray.length}px`,
                      marginLeft: `${-ray.width / 2}px`,
                      marginTop: `${-ray.length / 2}px`,
                      background: `linear-gradient(180deg, rgba(254,249,195,0) 0%, ${ray.tint} 52%, #FFFFFF 100%)`,
                      boxShadow: `0 0 16px ${ray.tint}, 0 0 28px rgba(250,204,21,0.72)`,
                    }}
                  />
                ))}

                {/* 20 Golden Holy Motes Spiraling Inward */}
                {HAILEY_GOLD_MOTES.map((mote) => (
                  <motion.div
                    key={`hailey-gold-mote-${mote.id}`}
                    initial={{
                      opacity: 0,
                      x: mote.outerX,
                      y: mote.outerY,
                      scale: 1.15,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.94, 0],
                      x: [mote.outerX, mote.outerX * 0.44, 0],
                      y: [mote.outerY, mote.outerY * 0.44, 0],
                      scale: [1.15, 0.88, 0.24],
                    }}
                    transition={{
                      duration: 0.92,
                      delay: mote.delay,
                      ease: 'easeIn',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full bg-[#FEF08A]"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      boxShadow: '0 0 14px rgba(253,224,71,0.98)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Golden flash crescendo right before video */}
            <motion.div
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.18, 0.98], scale: [0.4, 0.92, 1.65] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(253,224,71,0.82) 44%, transparent 76%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hailey White Shadow Stage 3 Caster Lance Discharge */}
      <AnimatePresence>
        {isHaileyBeaming && (
          <motion.div
            key="hailey-beam-caster-vfx"
            initial={{ opacity: 0.95, scale: 0.8 }}
            animate={{ opacity: [0.95, 1, 0], scale: [0.8, 1.32, 1.5] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.78, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 z-40 rounded-2xl"
            style={{
              background:
                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(253,224,71,0.7) 42%, transparent 74%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Hailey White Shadow Stage 3 Target Direct Beam Impact */}
      <AnimatePresence>
        {isHaileyBeamHit && (
          <motion.div
            key="hailey-beam-hit-vfx"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 z-40 flex items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0.98, scale: 0.45 }}
              animate={{ opacity: [0.98, 0.9, 0], scale: [0.45, 1.38, 1.75] }}
              transition={{ duration: 0.68, ease: 'easeOut' }}
              className="w-full h-full rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(253,224,71,0.84) 40%, rgba(250,204,21,0.28) 70%, transparent 86%)',
              }}
            />
            {!prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 1, scale: 0.35 }}
                animate={{ opacity: [1, 0.92, 0], scale: [0.35, 1.55, 1.95] }}
                transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-48 h-48 rounded-full border-2 border-[#FEF08A]"
                style={{
                  boxShadow:
                    '0 0 28px rgba(250,204,21,0.96), inset 0 0 18px rgba(255,255,255,0.85)',
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lushadela Prayer Stage 1: ~1.5s Silver Moonlight Link Aura Building Up on Caster */}
      <AnimatePresence>
        {isLushPrayerCharging && (
          <motion.div
            key="lush-prayer-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Silver moonlight aura brightening progressively over 1.5s */}
            <motion.div
              initial={{ opacity: 0.14, scale: 0.72 }}
              animate={{ opacity: [0.18, 0.72, 0.98], scale: [0.74, 1.08, 1.3] }}
              transition={{ duration: 1.48, ease: 'easeIn' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(224,231,255,0.68) 44%, rgba(186,230,253,0.28) 74%, transparent 90%)',
              }}
            />

            {!prefersReducedMotion &&
              [0, 1, 2].map((idx) => {
                const ringSize = 210 + idx * 34;
                return (
                  <motion.div
                    key={`lush-charge-ring-${idx}`}
                    initial={{ opacity: 0, scale: 0.55, rotate: 0 }}
                    animate={{
                      opacity: [0, 0.78, 0.95, 0],
                      scale: [0.55, 0.96, 1.24, 1.4],
                      rotate: [0, (idx % 2 === 0 ? 1 : -1) * 140],
                    }}
                    transition={{
                      duration: 1.18,
                      delay: idx * 0.18,
                      ease: 'easeInOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ringSize}px`,
                      height: `${ringSize}px`,
                      marginLeft: `${-ringSize / 2}px`,
                      marginTop: `${-ringSize / 2}px`,
                      border: '2px solid rgba(224,231,255,0.92)',
                      boxShadow:
                        '0 0 22px rgba(224,231,255,0.88), inset 0 0 14px rgba(186,230,253,0.62)',
                    }}
                  />
                );
              })}

            {/* Final silver-white brilliance peak */}
            <motion.div
              initial={{ opacity: 0, scale: 0.45 }}
              animate={{ opacity: [0, 0.22, 0.96], scale: [0.45, 0.95, 1.6] }}
              transition={{ duration: 1.48, times: [0, 0.76, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(224,231,255,0.82) 45%, transparent 76%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lushadela Prayer Stage 3: Seamless Post-Video Silver Moonlight Converging Around Caster */}
      <AnimatePresence>
        {isLushPrayerConverging && (
          <motion.div
            key="lush-prayer-converge-vfx"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Outer silver moonlight cocoon contracting inward around Lushadela */}
            <motion.div
              initial={{ opacity: 0.92, scale: 1.58 }}
              animate={{ opacity: [0.92, 0.82, 0], scale: [1.58, 0.84, 0.24] }}
              transition={{ duration: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.96) 0%, rgba(224,231,255,0.78) 40%, rgba(186,230,253,0.34) 68%, transparent 88%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {[0, 1, 2].map((idx) => {
                  const ringSize = 236 + idx * 34;
                  return (
                    <motion.div
                      key={`lush-conv-ring-${idx}`}
                      initial={{ opacity: 0.88, scale: 1.54, rotate: 0 }}
                      animate={{
                        opacity: [0.88, 0.98, 0],
                        scale: [1.54, 0.72, 0.18],
                        rotate: [0, (idx % 2 === 0 ? 1 : -1) * 110],
                      }}
                      transition={{
                        duration: 0.84,
                        delay: idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '2.5px solid rgba(224,231,255,0.96)',
                        boxShadow:
                          '0 0 22px rgba(224,231,255,0.94), inset 0 0 14px rgba(186,230,253,0.68)',
                      }}
                    />
                  );
                })}

                {LUSH_SILVER_CONVERGE_RAYS.map((ray) => (
                  <motion.div
                    key={`lush-conv-ray-${ray.id}`}
                    initial={{
                      opacity: 0,
                      x: ray.outerX,
                      y: ray.outerY,
                      scaleY: 1.24,
                      scaleX: 1,
                      rotate: ray.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.96, 0],
                      x: [ray.outerX, ray.midX, 0],
                      y: [ray.outerY, ray.midY, 0],
                      scaleY: [1.24, 0.96, 0.2],
                      scaleX: [1, 0.86, 0.32],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: ray.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${ray.width}px`,
                      height: `${ray.length}px`,
                      marginLeft: `${-ray.width / 2}px`,
                      marginTop: `${-ray.length / 2}px`,
                      background: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${ray.tint} 52%, #FFFFFF 100%)`,
                      boxShadow: `0 0 16px ${ray.tint}, 0 0 28px rgba(224,231,255,0.78)`,
                    }}
                  />
                ))}

                {LUSH_SILVER_MOTES.map((mote) => (
                  <motion.div
                    key={`lush-conv-mote-${mote.id}`}
                    initial={{
                      opacity: 0,
                      x: mote.outerX,
                      y: mote.outerY,
                      scale: 1.12,
                    }}
                    animate={{
                      opacity: [0, 0.98, 0.92, 0],
                      x: [mote.outerX, mote.outerX * 0.42, 0],
                      y: [mote.outerY, mote.outerY * 0.42, 0],
                      scale: [1.12, 0.85, 0.25],
                    }}
                    transition={{
                      duration: 0.8,
                      delay: mote.delay,
                      ease: 'easeIn',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      backgroundColor: mote.tint,
                      boxShadow: '0 0 14px rgba(224,231,255,0.98)',
                    }}
                  />
                ))}
              </>
            )}

            {/* Final silver lunar absorption gleam at center of Lushadela's card */}
            <motion.div
              initial={{ opacity: 0, scale: 1.2 }}
              animate={{ opacity: [0, 0.98, 0], scale: [1.2, 0.46, 0.18] }}
              transition={{ duration: 0.9, times: [0, 0.62, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(224,231,255,0.88) 46%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Celesa Beacon Fire Stage 1: 1.5s Artillery Cannonfire Around Character */}
      <AnimatePresence>
        {isCelesaBeaconCharging && (
          <motion.div
            key="celesa-cannon-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Fiery artillery aura */}
            <motion.div
              initial={{ opacity: 0.2, scale: 0.65 }}
              animate={{ opacity: [0.25, 0.85, 0.96], scale: [0.65, 1.08, 1.28] }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 52%, rgba(254,240,138,0.85) 0%, rgba(249,115,22,0.68) 38%, rgba(220,38,38,0.34) 68%, transparent 88%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Artillery Muzzle Shockwave Rings */}
                {[0, 1, 2].map((idx) => (
                  <motion.div
                    key={`celesa-muzzle-ring-${idx}`}
                    initial={{ opacity: 0, scale: 0.35 }}
                    animate={{
                      opacity: [0, 0.95, 0],
                      scale: [0.35, 1.15, 1.55],
                    }}
                    transition={{
                      duration: 0.68,
                      delay: idx * 0.34,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${196 + idx * 30}px`,
                      height: `${196 + idx * 30}px`,
                      marginLeft: `${-(196 + idx * 30) / 2}px`,
                      marginTop: `${-(196 + idx * 30) / 2}px`,
                      border: '2.5px solid rgba(253,186,116,0.92)',
                      boxShadow: '0 0 20px rgba(249,115,22,0.88)',
                    }}
                  />
                ))}

                {/* Twin Artillery Muzzle Flash Blasts Flanking Celesa */}
                {[-1, 1].map((sideMult) => (
                  <motion.div
                    key={`celesa-cannon-blast-${sideMult}`}
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{
                      opacity: [0, 1, 0.35, 1, 0.4, 1],
                      scale: [0.4, 1.25, 0.72, 1.32, 0.8, 1.4],
                    }}
                    transition={{ duration: 1.4, ease: 'easeInOut' }}
                    className="absolute top-1/2 -translate-y-1/2 w-16 h-16 rounded-full blur-md"
                    style={{
                      left: sideMult < 0 ? '8%' : 'auto',
                      right: sideMult > 0 ? '8%' : 'auto',
                      background:
                        'radial-gradient(circle, #FFFFFF 0%, #FEF08A 35%, #F97316 68%, transparent 100%)',
                    }}
                  />
                ))}

                {/* 18 Cannon Shell Fireballs & Artillery Tracers Launching Around Celesa */}
                {CELESA_CANNON_SHELLS.map((sh) => (
                  <motion.div
                    key={`celesa-shell-${sh.id}`}
                    initial={{
                      opacity: 0,
                      x: sh.startX,
                      y: sh.startY,
                      scale: 0.45,
                      rotate: sh.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.95, 0],
                      x: [sh.startX, (sh.startX + sh.endX) * 0.52, sh.endX],
                      y: [sh.startY, (sh.startY + sh.endY) * 0.52, sh.endY],
                      scale: [0.45, 1.2, 0.75],
                    }}
                    transition={{
                      duration: sh.duration,
                      delay: sh.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: '5px',
                      height: `${sh.length}px`,
                      marginLeft: '-2.5px',
                      marginTop: `${-sh.length / 2}px`,
                      background: `linear-gradient(180deg, #FFFFFF 0%, ${sh.tint} 58%, rgba(220,38,38,0) 100%)`,
                      boxShadow: `0 0 14px ${sh.tint}`,
                    }}
                  />
                ))}
              </>
            )}

            {/* Pre-Video Crimson-Gold Cannon Surge Bloom */}
            <motion.div
              initial={{ opacity: 0, scale: 0.48 }}
              animate={{ opacity: [0, 0.25, 0.96], scale: [0.48, 0.95, 1.65] }}
              transition={{ duration: 1.48, times: [0, 0.76, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,251,235,0.96) 0%, rgba(251,146,60,0.82) 44%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Celesa Beacon Fire Stage 3: Post-Animation Flame Convergence Around Character */}
      <AnimatePresence>
        {isCelesaBeaconConverging && (
          <motion.div
            key="celesa-flame-converge-vfx"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Outer fiery corona contracting smoothly around Celesa */}
            <motion.div
              initial={{ opacity: 0.92, scale: 1.56 }}
              animate={{ opacity: [0.92, 0.82, 0], scale: [1.56, 0.82, 0.22] }}
              transition={{ duration: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(254,240,138,0.95) 0%, rgba(249,115,22,0.78) 42%, rgba(220,38,38,0.36) 68%, transparent 88%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {[0, 1, 2].map((idx) => {
                  const ringSize = 232 + idx * 34;
                  return (
                    <motion.div
                      key={`celesa-conv-ring-${idx}`}
                      initial={{ opacity: 0.88, scale: 1.52, rotate: 0 }}
                      animate={{
                        opacity: [0.88, 0.96, 0],
                        scale: [1.52, 0.72, 0.18],
                        rotate: [0, (idx % 2 === 0 ? 1 : -1) * 125],
                      }}
                      transition={{
                        duration: 0.84,
                        delay: idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '2.5px solid rgba(253,186,116,0.96)',
                        boxShadow:
                          '0 0 22px rgba(249,115,22,0.92), inset 0 0 14px rgba(254,240,138,0.68)',
                      }}
                    />
                  );
                })}

                {CELESA_FLAME_ARCS.map((arc) => (
                  <motion.div
                    key={`celesa-conv-flame-${arc.id}`}
                    initial={{
                      opacity: 0,
                      x: arc.outerX,
                      y: arc.outerY,
                      scale: 1.25,
                      rotate: arc.angleDeg,
                    }}
                    animate={{
                      opacity: [0, 1, 0.95, 0],
                      x: [arc.outerX, arc.midX, 0],
                      y: [arc.outerY, arc.midY, 0],
                      scale: [1.25, 0.92, 0.22],
                      rotate: [arc.angleDeg, arc.angleDeg + 42],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: arc.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${arc.size * 0.65}px`,
                      height: `${arc.size * 2.2}px`,
                      marginLeft: `${-(arc.size * 0.65) / 2}px`,
                      marginTop: `${-arc.size * 1.1}px`,
                      background: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${arc.tint} 52%, #FEF08A 100%)`,
                      boxShadow: `0 0 16px ${arc.tint}`,
                    }}
                  />
                ))}
              </>
            )}

            {/* Final ember seal flash at center of Celesa's card */}
            <motion.div
              initial={{ opacity: 0, scale: 1.2 }}
              animate={{ opacity: [0, 0.98, 0], scale: [1.2, 0.45, 0.16] }}
              transition={{ duration: 0.9, times: [0, 0.62, 1], ease: 'easeOut' }}
              className="absolute inset-8 rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,251,235,1) 0%, rgba(249,115,22,0.88) 46%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ailan Daylily Stage 1: ~1.5s Swirling Pale Spectral Ghosts Gathering Around Caster */}
      <AnimatePresence>
        {isAilanGhostCharging && (
          <motion.div
            key="ailan-ghost-gather-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Dark smoky abyssal haze rising behind Ailan */}
            <motion.div
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: [0, 0.85, 0.96], scale: [0.72, 1.08, 1.24] }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-3 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 52%, rgba(24,24,27,0.88) 0%, rgba(63,63,70,0.58) 45%, rgba(226,232,240,0.22) 72%, transparent 90%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {[0, 1].map((idx) => {
                  const ringSize = 216 + idx * 42;
                  return (
                    <motion.div
                      key={`ailan-ghost-ring-${idx}`}
                      initial={{ opacity: 0, scale: 1.34, rotate: 0 }}
                      animate={{
                        opacity: [0, 0.72, 0.92, 0],
                        scale: [1.34, 0.92, 0.42],
                        rotate: [0, (idx === 0 ? 1 : -1) * 145],
                      }}
                      transition={{
                        duration: 1.32,
                        delay: idx * 0.14,
                        ease: 'easeInOut',
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: '1.8px dashed rgba(226,232,240,0.78)',
                        boxShadow: '0 0 18px rgba(203,213,225,0.55)',
                      }}
                    />
                  );
                })}

                {/* 14 Pale Spectral Ghost Wisps Spiraling Inward Into Ailan */}
                {AILAN_GHOST_SPIRITS.map((ghost) => (
                  <motion.div
                    key={`ailan-ghost-wisp-${ghost.id}`}
                    initial={{
                      opacity: 0,
                      x: ghost.outerX,
                      y: ghost.outerY,
                      scale: ghost.scale,
                    }}
                    animate={{
                      opacity: [0, 0.92, 0.88, 0],
                      x: [ghost.outerX, ghost.midX, 0],
                      y: [ghost.outerY, ghost.midY, 0],
                      scale: [ghost.scale, ghost.scale * 0.88, 0.25],
                    }}
                    transition={{
                      duration: ghost.duration,
                      delay: ghost.delay,
                      ease: 'easeInOut',
                    }}
                    className="absolute left-1/2 top-1/2 -ml-4 -mt-5 w-8 h-10"
                  >
                    <svg viewBox="0 0 32 42" className="w-full h-full overflow-visible">
                      <path
                        d="M 16 2 C 8 2 4 9 5 18 C 5 26 2 33 7 39 C 11 35 13 38 16 40 C 19 37 22 35 25 39 C 29 33 27 25 27 18 C 28 9 24 2 16 2 Z"
                        fill={ghost.tint}
                        fillOpacity="0.82"
                        style={{ filter: 'drop-shadow(0 0 6px rgba(248,250,252,0.85))' }}
                      />
                      <circle cx="12.5" cy="14" r="1.6" fill="#09090B" />
                      <circle cx="19.5" cy="14" r="1.6" fill="#09090B" />
                    </svg>
                  </motion.div>
                ))}
              </>
            )}

            {/* White doorway threshold flash right before fullscreen animation */}
            <motion.div
              initial={{ opacity: 0, scale: 0.45 }}
              animate={{ opacity: [0, 0.26, 0.98], scale: [0.45, 0.95, 1.55] }}
              transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(226,232,240,0.8) 46%, transparent 78%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ailan Daylily Stage 3: Pure-White Light Anchor Corona on Caster & Selected Enemy */}
      <AnimatePresence>
        {(isAilanWhiteLinking || isAilanDaylilyTarget) && (
          <motion.div
            key={`ailan-white-corona-${isAilanWhiteLinking ? 'caster' : 'target'}`}
            initial={{ opacity: 0.95, scale: 0.78 }}
            animate={{ opacity: [0.95, 0.88, 0], scale: [0.78, 1.18, 1.36] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.96, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 z-40 rounded-2xl"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.92) 0%, rgba(241,245,249,0.58) 48%, rgba(255,255,255,0.18) 76%, transparent 92%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Ine Meteor Starbreaker Stage 1: ~1.5s Celestial Starlight Gathering Around Caster */}
      <AnimatePresence>
        {isIneStarCharging && (
          <motion.div
            key="ine-star-charge-vfx"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-20 -inset-y-20 z-40 flex items-center justify-center"
          >
            {/* Golden-white starlight halo condensing around Ine */}
            <motion.div
              initial={{ opacity: 0.2, scale: 1.36, rotate: 0 }}
              animate={{
                opacity: [0.24, 0.8, 0.98],
                scale: [1.36, 0.94, 0.72],
                rotate: prefersReducedMotion ? 0 : [0, 90],
              }}
              transition={{ duration: 1.48, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(254,240,138,0.68) 40%, rgba(125,211,252,0.34) 72%, transparent 90%)',
              }}
            />

            {!prefersReducedMotion && (
              <>
                {/* 3 Rotating Astrolabe Starlight Rings */}
                {[0, 1, 2].map((idx) => {
                  const ringSize = 224 + idx * 34;
                  return (
                    <motion.div
                      key={`ine-star-ring-${idx}`}
                      initial={{ opacity: 0, scale: 1.44, rotate: 0 }}
                      animate={{
                        opacity: [0, 0.92, 0.86, 0],
                        scale: [1.44, 0.88, 0.42, 0.2],
                        rotate: [0, (idx % 2 === 0 ? 1 : -1) * 165],
                      }}
                      transition={{
                        duration: 1.15,
                        delay: idx * 0.16,
                        ease: [0.18, 0.85, 0.35, 1],
                      }}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        marginLeft: `${-ringSize / 2}px`,
                        marginTop: `${-ringSize / 2}px`,
                        border: idx === 1 ? '2px dashed rgba(186,230,253,0.92)' : '2.2px solid rgba(254,240,138,0.94)',
                        boxShadow:
                          '0 0 22px rgba(250,204,21,0.88), inset 0 0 14px rgba(125,211,252,0.65)',
                      }}
                    />
                  );
                })}

                {/* 24 Spiraling 4-Point Star Shards Pulling Into Ine */}
                {INE_STAR_SHARDS.map((shard) => (
                  <motion.div
                    key={`ine-star-shard-${shard.id}`}
                    initial={{
                      opacity: 0,
                      x: shard.outerX,
                      y: shard.outerY,
                      scale: 0.45,
                      rotate: 0,
                    }}
                    animate={{
                      opacity: [0, 1, 0.94, 0],
                      x: [shard.outerX, shard.midX, 0],
                      y: [shard.outerY, shard.midY, 0],
                      scale: [0.45, 1.15, 0.25],
                      rotate: [0, shard.spinEnd],
                    }}
                    transition={{
                      duration: 0.96,
                      delay: shard.delay,
                      ease: [0.22, 0.9, 0.32, 1],
                    }}
                    className="absolute left-1/2 top-1/2"
                    style={{
                      width: `${shard.size}px`,
                      height: `${shard.size}px`,
                      marginLeft: `${-shard.size / 2}px`,
                      marginTop: `${-shard.size / 2}px`,
                    }}
                  >
                    <svg viewBox="0 0 24 24" className="w-full h-full overflow-visible">
                      <path
                        d="M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z"
                        fill={shard.tint}
                        style={{ filter: `drop-shadow(0 0 8px ${shard.tint})` }}
                      />
                    </svg>
                  </motion.div>
                ))}

                {/* 18 Twinkling Star Motes Orbiting Close to Card */}
                {INE_STAR_MOTES.map((mote) => (
                  <motion.div
                    key={`ine-star-mote-${mote.id}`}
                    initial={{ opacity: 0, x: mote.x, y: mote.y, scale: 0.3 }}
                    animate={{
                      opacity: [0, 1, 0.85, 0],
                      x: [mote.x, mote.x * 0.45, 0],
                      y: [mote.y, mote.y * 0.45, 0],
                      scale: [0.3, 1.3, 0.2],
                    }}
                    transition={{
                      duration: 0.88,
                      delay: mote.delay,
                      ease: 'easeInOut',
                    }}
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      marginLeft: `${-mote.size / 2}px`,
                      marginTop: `${-mote.size / 2}px`,
                      backgroundColor: mote.tint,
                      boxShadow: `0 0 12px ${mote.tint}`,
                    }}
                  />
                ))}
              </>
            )}

            {/* Pre-Video Starburst Crescendo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.42 }}
              animate={{ opacity: [0, 0.24, 0.98], scale: [0.42, 0.95, 1.65] }}
              transition={{ duration: 1.48, times: [0, 0.76, 1], ease: 'easeIn' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(254,240,138,0.85) 42%, rgba(125,211,252,0.35) 72%, transparent 86%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ine Meteor Starbreaker Stage 3: Caster Starlight Launch Flash */}
      <AnimatePresence>
        {isIneStarStriking && (
          <motion.div
            key="ine-star-caster-vfx"
            initial={{ opacity: 0.95, scale: 0.8 }}
            animate={{ opacity: [0.95, 1, 0], scale: [0.8, 1.32, 1.52] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.72, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 z-40 rounded-2xl"
            style={{
              background:
                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(254,240,138,0.72) 40%, rgba(125,211,252,0.3) 68%, transparent 82%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Ine Meteor Starbreaker Stage 3: Target Starlight Direct Hit Impact */}
      <AnimatePresence>
        {isIneStarHit && (
          <motion.div
            key="ine-star-hit-vfx"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 z-40 flex items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0.98, scale: 0.45 }}
              animate={{ opacity: [0.98, 0.92, 0], scale: [0.45, 1.4, 1.78] }}
              transition={{ duration: 0.68, ease: 'easeOut' }}
              className="w-full h-full rounded-full blur-lg"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(254,240,138,0.88) 40%, rgba(125,211,252,0.38) 70%, transparent 86%)',
              }}
            />
            {!prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 1, scale: 0.35, rotate: 0 }}
                animate={{ opacity: [1, 0.92, 0], scale: [0.35, 1.55, 1.98], rotate: [0, 45] }}
                transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-48 h-48 rounded-full border-2 border-[#FEF08A]"
                style={{
                  boxShadow:
                    '0 0 28px rgba(250,204,21,0.96), inset 0 0 18px rgba(186,230,253,0.85)',
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kagetsuki Hell Gate (地獄門) Stage 1: Swirling Dark Storm Clouds (烏雲特效 1.5s) */}
      <AnimatePresence>
        {kagetsukiHellGateCharging && (
          <motion.div
            key="kag-hell-gate-clouds"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 z-40 flex items-center justify-center overflow-visible"
          >
            {/* Dark overcast storm shroud */}
            <motion.div
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: [0, 0.88, 0.96], scale: [0.72, 1.08, 1.18] }}
              transition={{ duration: 1.45, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(2,6,23,0.92) 0%, rgba(15,23,42,0.82) 48%, rgba(127,29,29,0.28) 72%, transparent 88%)',
              }}
            />

            {/* Billowing swirling dark cloud clusters */}
            {!prefersReducedMotion &&
              KAG_HELL_GATE_CLOUDS.map((cloud) => (
                <motion.div
                  key={cloud.id}
                  initial={{
                    x: cloud.startX,
                    y: cloud.startY,
                    opacity: 0,
                    scale: 0.65,
                  }}
                  animate={{
                    x: [cloud.startX, cloud.midX, cloud.endX],
                    y: [cloud.startY, cloud.midY, cloud.endY],
                    opacity: [0, 0.94, 0.98, 0.86],
                    scale: [0.65, 1.12, 1.24],
                  }}
                  transition={{
                    duration: 1.38,
                    delay: cloud.delay,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute rounded-full blur-md"
                  style={{
                    width: cloud.width,
                    height: cloud.height,
                    background: `radial-gradient(ellipse at 45% 40%, ${cloud.shade} 0%, rgba(15, 23, 42, 0.84) 62%, transparent 100%)`,
                    boxShadow: `0 0 22px ${cloud.rim}, inset 0 2px 10px ${cloud.rim}`,
                  }}
                />
              ))}

            {/* Subtle ominous moonlit crimson storm flash right before Hell Gate opens */}
            {!prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{
                  opacity: [0, 0.12, 0.52, 0.16, 0.78],
                  scale: [0.6, 0.96, 1.08, 1.02, 1.26],
                }}
                transition={{ duration: 1.46, times: [0, 0.35, 0.62, 0.82, 1], ease: 'easeInOut' }}
                className="absolute w-52 h-52 rounded-full border border-[#DC2626]/65 blur-[1px]"
                style={{
                  boxShadow:
                    '0 0 34px rgba(185,28,28,0.68), inset 0 0 26px rgba(15,23,42,0.9)',
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kagetsuki Hell Gate (地獄門) Stage 3: Seamless Blood-Burst Splatter Explosion on Target */}
      <AnimatePresence>
        {isKagetsukiHellGateTarget && (
          <motion.div
            key="kag-hell-gate-blood-burst"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-10 z-40 flex items-center justify-center overflow-visible"
          >
            {/* Central crimson impact bloom */}
            <motion.div
              initial={{ opacity: 0.98, scale: 0.28 }}
              animate={{ opacity: [0.98, 0.92, 0], scale: [0.28, 1.35, 1.72] }}
              transition={{ duration: 0.78, ease: 'easeOut' }}
              className="absolute w-56 h-56 rounded-full blur-md"
              style={{
                background:
                  'radial-gradient(circle, rgba(254,202,202,0.92) 0%, rgba(220,38,38,0.92) 28%, rgba(127,29,29,0.78) 58%, transparent 82%)',
              }}
            />

            {/* Fatal diagonal laceration flash */}
            <motion.div
              initial={{ opacity: 1, scaleX: 0.2, scaleY: 1.4, rotate: -34 }}
              animate={{ opacity: [1, 0.95, 0], scaleX: [0.2, 1.45, 1.75], scaleY: [1.4, 0.7, 0.15] }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              className="absolute w-72 h-2.5 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, #DC2626 20%, #FFFFFF 50%, #DC2626 80%, transparent 100%)',
                boxShadow: '0 0 24px rgba(239,68,68,0.98)',
              }}
            />

            {/* High-velocity blood splatter droplets & crimson streaks bursting outward */}
            {!prefersReducedMotion &&
              KAG_HELL_GATE_BLOOD_BURST.map((drop) => (
                <motion.div
                  key={drop.id}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.45, rotate: drop.angleDeg }}
                  animate={{
                    x: [0, Math.round(drop.endX * 0.72), drop.endX],
                    y: [0, Math.round(drop.endY * 0.68), drop.endY + 14],
                    opacity: [1, 0.96, 0],
                    scale: [0.45, 1.18, 0.78],
                  }}
                  transition={{
                    duration: drop.duration,
                    delay: drop.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute rounded-full"
                  style={{
                    width: drop.width,
                    height: drop.height,
                    backgroundColor: drop.color,
                    boxShadow: '0 0 10px rgba(185,28,28,0.85)',
                  }}
                />
              ))}

            {/* Lingering blood-mist splatter ring */}
            {!prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 0.95, scale: 0.35 }}
                animate={{ opacity: [0.95, 0.65, 0], scale: [0.35, 1.48, 1.86] }}
                transition={{ duration: 0.74, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-48 h-48 rounded-full border-2 border-[#DC2626]/90"
                style={{
                  boxShadow:
                    '0 0 28px rgba(220,38,38,0.9), inset 0 0 24px rgba(127,29,29,0.85)',
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manas 「森意徐風吹盡天涯」 Stage 1: Lush Vibrant Life-Force Buildup (生機盎然特效 1.5s) */}
      <AnimatePresence>
        {manasBreezeCharging && (
          <motion.div
            key="manas-lush-life-charge"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 z-40 flex items-center justify-center overflow-visible"
          >
            {/* Sunlit verdant forest aura */}
            <motion.div
              initial={{ opacity: 0, scale: 0.65 }}
              animate={{ opacity: [0, 0.85, 1], scale: [0.65, 1.12, 1.32] }}
              transition={{ duration: 1.45, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(236,253,245,0.88) 0%, rgba(167,243,208,0.72) 34%, rgba(74,222,128,0.42) 64%, transparent 86%)',
              }}
            />

            {/* Blooming emerald-mint resonance halo */}
            {!prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 0.25, scale: 0.45, rotate: 0 }}
                animate={{
                  opacity: [0.25, 0.92, 0.78],
                  scale: [0.45, 1.12, 1.36],
                  rotate: [0, 120, 240],
                }}
                transition={{ duration: 1.46, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-48 h-48 rounded-full border-2 border-[#A7F3D0]/85"
                style={{
                  boxShadow:
                    '0 0 28px rgba(110,231,183,0.85), inset 0 0 24px rgba(134,239,172,0.55)',
                }}
              />
            )}

            {/* Swirling emerald leaves blooming outward & upward */}
            {!prefersReducedMotion &&
              MANAS_LUSH_LEAVES.map((leaf) => (
                <motion.svg
                  key={leaf.id}
                  viewBox="0 0 24 14"
                  initial={{
                    x: leaf.startX,
                    y: leaf.startY,
                    opacity: 0,
                    scale: 0.5,
                    rotate: leaf.rotateStart,
                  }}
                  animate={{
                    x: [leaf.startX, leaf.midX, leaf.endX],
                    y: [leaf.startY, leaf.midY, leaf.endY],
                    opacity: [0, 0.95, 0.9, 0],
                    scale: [0.5, 1.18, 0.95],
                    rotate: [leaf.rotateStart, leaf.rotateEnd],
                  }}
                  transition={{
                    duration: 1.36,
                    delay: leaf.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute drop-shadow-[0_0_8px_rgba(134,239,172,0.85)]"
                  style={{ width: leaf.size * 1.4, height: leaf.size }}
                >
                  <path
                    d="M2,7 C7,1 16,1 22,7 C16,13 7,13 2,7 Z"
                    fill={leaf.fill}
                  />
                </motion.svg>
              ))}

            {/* Rising glowing life-force spores */}
            {!prefersReducedMotion &&
              MANAS_LUSH_MOTES.map((mote) => (
                <motion.div
                  key={mote.id}
                  initial={{ x: mote.x, y: mote.startY, opacity: 0, scale: 0.4 }}
                  animate={{
                    x: [mote.x, mote.x + (mote.id % 2 === 0 ? 12 : -12), mote.x],
                    y: [mote.startY, Math.round((mote.startY + mote.endY) * 0.45), mote.endY],
                    opacity: [0, 0.98, 0.85, 0],
                    scale: [0.4, 1.25, 0.85],
                  }}
                  transition={{
                    duration: 1.32,
                    delay: mote.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute rounded-full"
                  style={{
                    width: mote.size,
                    height: mote.size,
                    backgroundColor: mote.tint,
                    boxShadow: `0 0 12px ${mote.tint}`,
                  }}
                />
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Endarat 「地獄」切換 Stage 1: Eerie Blue Ghost-Fire Aura & Will-o'-the-Wisps (藍色鬼火特效 1.5s) */}
      <AnimatePresence>
        {endaratFallCharging && (
          <motion.div
            key="endarat-ghost-fire-charge"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 z-40 flex items-center justify-center overflow-visible"
          >
            {/* Deep spectral azure ghost-fire halo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 0.88, 1], scale: [0.6, 1.12, 1.32] }}
              transition={{ duration: 1.45, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(224,242,254,0.85) 0%, rgba(56,189,248,0.72) 32%, rgba(37,99,235,0.48) 64%, transparent 86%)',
              }}
            />

            {/* Swirling netherworld cobalt resonance ring */}
            {!prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 0.25, scale: 0.45, rotate: 0 }}
                animate={{
                  opacity: [0.25, 0.94, 0.8],
                  scale: [0.45, 1.15, 1.38],
                  rotate: [0, -140, -280],
                }}
                transition={{ duration: 1.46, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-48 h-48 rounded-full border-2 border-[#7DD3FC]/90"
                style={{
                  boxShadow:
                    '0 0 30px rgba(56,189,248,0.9), inset 0 0 24px rgba(37,99,235,0.65)',
                }}
              />
            )}

            {/* Orbiting & flickering teardrop blue ghost-fire wisps */}
            {!prefersReducedMotion &&
              ENDARAT_GHOST_FLAMES.map((wisp) => (
                <motion.svg
                  key={wisp.id}
                  viewBox="0 0 24 36"
                  initial={{
                    x: wisp.x0,
                    y: wisp.y0,
                    opacity: 0,
                    scale: 0.55,
                  }}
                  animate={{
                    x: [wisp.x0, wisp.x1, wisp.x2],
                    y: [wisp.y0, wisp.y1, wisp.y2],
                    opacity: [0, 0.98, 0.9, 0],
                    scale: [0.55, 1.24, 0.82],
                  }}
                  transition={{
                    duration: 1.36,
                    delay: wisp.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute"
                  style={{
                    width: wisp.width,
                    height: wisp.height,
                    filter: `drop-shadow(0 0 12px ${wisp.tint})`,
                  }}
                >
                  <path
                    d="M12,2 C15,10 21,16 21,23 C21,29 17,34 12,34 C7,34 3,29 3,23 C3,16 9,10 12,2 Z"
                    fill={wisp.tint}
                  />
                  <path
                    d="M12,11 C14,16 17,19 17,24 C17,28 14.8,31 12,31 C9.2,31 7,28 7,24 C7,19 10,16 12,11 Z"
                    fill={wisp.core}
                  />
                </motion.svg>
              ))}

            {/* Ascending azure soul-fire embers */}
            {!prefersReducedMotion &&
              ENDARAT_GHOST_EMBERS.map((ember) => (
                <motion.div
                  key={ember.id}
                  initial={{ x: ember.x, y: ember.startY, opacity: 0, scale: 0.4 }}
                  animate={{
                    x: [ember.x, ember.x + (ember.id % 2 === 0 ? 14 : -14), ember.x],
                    y: [ember.startY, Math.round((ember.startY + ember.endY) * 0.45), ember.endY],
                    opacity: [0, 1, 0.85, 0],
                    scale: [0.4, 1.3, 0.75],
                  }}
                  transition={{
                    duration: 1.32,
                    delay: ember.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute rounded-full"
                  style={{
                    width: ember.size,
                    height: ember.size,
                    backgroundColor: ember.tint,
                    boxShadow: `0 0 14px ${ember.tint}, 0 0 24px rgba(56,189,248,0.8)`,
                  }}
                />
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Calaway 「傳奇槍手的好運」 Stage 1: Galloping Horse & Desert Dust Rush (策馬奔騰特效 1.5s) */}
      <AnimatePresence>
        {isCalGalloping && (
          <motion.div
            key="calaway-gallop-charge"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 z-40 flex items-center justify-center overflow-visible"
          >
            {/* Warm sunset western horizon aura */}
            <motion.div
              initial={{ opacity: 0, scale: 0.68 }}
              animate={{ opacity: [0, 0.86, 0.98], scale: [0.68, 1.1, 1.26] }}
              transition={{ duration: 1.45, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(254,243,199,0.75) 0%, rgba(245,158,11,0.68) 38%, rgba(180,83,9,0.45) 68%, transparent 88%)',
              }}
            />

            {/* High-speed western gallop rush wind streaks */}
            {!prefersReducedMotion &&
              CAL_GALLOP_STREAKS.map((streak) => (
                <motion.div
                  key={streak.id}
                  initial={{ x: -dir * 96, y: streak.y, opacity: 0, scaleX: 0.4 }}
                  animate={{
                    x: [-dir * 96, dir * 18, dir * 132],
                    opacity: [0, 0.95, 0],
                    scaleX: [0.4, 1.25, 0.6],
                  }}
                  transition={{
                    duration: streak.duration,
                    delay: streak.delay,
                    repeat: 2,
                    ease: 'linear',
                  }}
                  className="absolute h-[2.5px] rounded-full"
                  style={{
                    width: streak.width,
                    background: `linear-gradient(90deg, transparent 0%, ${streak.color} 55%, #FFFFFF 100%)`,
                    boxShadow: `0 0 10px ${streak.color}`,
                  }}
                />
              ))}

            {/* Rhythmic hoofbeat ground shockwave rings */}
            {!prefersReducedMotion &&
              [0, 1, 2].map((beat) => (
                <motion.div
                  key={beat}
                  initial={{ opacity: 0, scale: 0.45, y: 42 }}
                  animate={{ opacity: [0, 0.9, 0], scale: [0.45, 1.45, 1.85], y: 42 }}
                  transition={{
                    duration: 0.52,
                    delay: beat * 0.42,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute w-44 h-12 rounded-full border-2 border-[#FBBF24]/90"
                  style={{
                    boxShadow: '0 0 22px rgba(245,158,11,0.75)',
                  }}
                />
              ))}

            {/* Kicked-up sunset desert dust plumes */}
            {!prefersReducedMotion &&
              CAL_GALLOP_DUST_CLOUDS.map((dust) => (
                <motion.div
                  key={dust.id}
                  initial={{ x: dir * dust.startX, y: dust.startY, opacity: 0, scale: 0.55 }}
                  animate={{
                    x: [dir * dust.startX, dir * dust.endX],
                    y: [dust.startY, dust.endY],
                    opacity: [0, 0.9, 0],
                    scale: [0.55, 1.25, 1.55],
                  }}
                  transition={{
                    duration: 0.85,
                    delay: dust.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute rounded-full blur-sm"
                  style={{
                    width: dust.width,
                    height: dust.height,
                    background: `radial-gradient(circle, ${dust.tint} 0%, transparent 78%)`,
                  }}
                />
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Calaway 「傳奇槍手的好運」 Stage 3: Golden Lucky Sparkles Showering on Calaway */}
      <AnimatePresence>
        {isCalSparkling && (
          <motion.div
            key="calaway-lucky-sparkles"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 z-40 flex items-center justify-center overflow-visible"
          >
            {/* Radiant golden luck blessing aura */}
            <motion.div
              initial={{ opacity: 0.95, scale: 0.85 }}
              animate={{ opacity: [0.95, 0.85, 0], scale: [0.85, 1.25, 1.5] }}
              transition={{ duration: 1.05, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full blur-xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(254,249,195,0.85) 0%, rgba(250,204,21,0.62) 44%, transparent 80%)',
              }}
            />

            {/* Showering golden lucky starlight motes */}
            {!prefersReducedMotion &&
              CAL_LUCKY_SPARKLES.map((sp) => (
                <motion.div
                  key={sp.id}
                  initial={{ x: sp.x, y: sp.startY, opacity: 0, scale: 0.4, rotate: 0 }}
                  animate={{
                    x: [sp.x, sp.x + (sp.id % 2 === 0 ? 10 : -10), sp.x],
                    y: [sp.startY, Math.round((sp.startY + sp.endY) * 0.45), sp.endY],
                    opacity: [0, 1, 0.95, 0],
                    scale: [0.4, 1.35, 0.7],
                    rotate: sp.isStar ? [0, 90, 180] : 0,
                  }}
                  transition={{
                    duration: sp.duration,
                    delay: sp.delay,
                    ease: 'easeOut',
                  }}
                  className={sp.isStar ? 'absolute rotate-45' : 'absolute rounded-full'}
                  style={{
                    width: sp.size,
                    height: sp.size,
                    backgroundColor: sp.tint,
                    boxShadow: `0 0 14px ${sp.tint}, 0 0 24px rgba(250,204,21,0.75)`,
                  }}
                />
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Prominent >=1.5s Floating combat numbers overlay */}
      <div className="pointer-events-none absolute -top-4 inset-x-0 flex flex-col items-center z-30 gap-1">
        <AnimatePresence>
          {floatingEffects.map((fx) => {
            const toneStyle =
              fx.tone === 'damage'
                ? 'bg-[#7F1D1D]/92 border-[#F87171] text-[#FEE2E2] shadow-[0_0_16px_rgba(239,68,68,0.75)] text-base sm:text-lg'
                : fx.tone === 'trueDamage'
                  ? 'bg-[#713F12]/92 border-[#FACC15] text-[#FEF08A] shadow-[0_0_16px_rgba(250,204,21,0.75)] text-base sm:text-lg'
                  : fx.tone === 'heal'
                    ? 'bg-[#064E3B]/92 border-[#34D399] text-[#A7F3D0] shadow-[0_0_16px_rgba(52,211,153,0.75)] text-base sm:text-lg'
                    : fx.tone === 'speedUp'
                      ? 'bg-[#0C4A6E]/92 border-[#38BDF8] text-[#E0F2FE] shadow-[0_0_16px_rgba(56,189,248,0.8)] text-sm sm:text-base'
                      : fx.tone === 'speedDown'
                        ? 'bg-[#4C1D95]/92 border-[#A855F7] text-[#F3E8FF] shadow-[0_0_16px_rgba(168,85,247,0.8)] text-sm sm:text-base'
                        : fx.tone === 'parry'
                          ? 'bg-[#1E3A8A]/90 border-[#60A5FA] text-[#DBEAFE] shadow-[0_0_12px_rgba(96,165,250,0.65)] text-sm'
                          : fx.tone === 'debuff'
                            ? 'bg-[#3B0764]/90 border-[#C084FC] text-[#F3E8FF] shadow-[0_0_12px_rgba(192,132,252,0.55)] text-xs sm:text-sm'
                            : 'bg-[#78350F]/88 border-[#F5C563] text-[#FEF3C7] shadow-[0_0_12px_rgba(245,197,99,0.55)] text-xs sm:text-sm';
            const prefix =
              fx.tone === 'speedUp' ? '▲ ' : fx.tone === 'speedDown' ? '▼ ' : '';
            return (
              <motion.div
                key={fx.id}
                initial={{ opacity: 0, y: 14, scale: 0.72 }}
                animate={{
                  opacity: [0, 1, 1, 1, 0],
                  y: [14, -10, -18, -26, -38],
                  scale: [0.72, 1.18, 1.06, 1.02, 0.94],
                }}
                exit={{ opacity: 0, y: -42, scale: 0.9 }}
                transition={{
                  duration: 1.65,
                  times: [0, 0.14, 0.45, 0.82, 1],
                  ease: 'easeOut',
                }}
                className={`font-mono-num font-extrabold px-2.5 py-0.5 rounded-md border whitespace-nowrap ${toneStyle}`}
              >
                {prefix}
                {fx.text}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-mono-num text-[10px] font-bold shrink-0 ${
                slotLabel === '前鋒'
                  ? 'text-[#F5C563]'
                  : slotLabel === '召喚物'
                    ? 'text-[#F59E0B]'
                    : 'text-[#94A3B8]'
              }`}
            >
              {slotLabel}
            </span>
            <h3 className="font-display font-bold text-base phone-landscape:text-xs text-[#F4F1EA] truncate">
              {player.name}
            </h3>
            <span className="text-[11px] text-[#9CA3AF] truncate hidden sm:inline">
              {controlLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!alive ? (
            isAilanSleeping ? (
              <span className="font-mono-num text-[11px] font-bold text-[#E2E8F0] whitespace-nowrap">
                沉眠待復({player.ailanPendingReviveRounds}T)
              </span>
            ) : (
              <span className="text-[11px] font-bold text-[#EF4444] whitespace-nowrap">已戰敗</span>
            )
          ) : isImprisoned ? (
            <span className="text-[11px] font-bold text-[#F8FAFC] whitespace-nowrap">
              日光蘭禁錮中
            </span>
          ) : (
            <>
              {isTargetSelected && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F87171] whitespace-nowrap">
                  <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                  目標
                </span>
              )}
              {isAllyTargetSelected && !isTargetSelected && (
                <span className="text-[11px] font-bold text-[#34D399] whitespace-nowrap">
                  聖光目標
                </span>
              )}
              {canSelectAsTarget && !isTargetSelected && (
                <span className="text-[10px] text-[#94A3B8] hover:text-[#F87171] whitespace-nowrap">
                  點擊鎖定
                </span>
              )}
              {canSelectAsAllyTarget && !isAllyTargetSelected && !isActiveTurn && (
                <span className="text-[10px] text-[#94A3B8] hover:text-[#34D399] whitespace-nowrap">
                  點擊指定支援
                </span>
              )}
              {isActiveTurn && (
                <div className="text-right">
                  <span className="text-[11px] font-bold text-[#F5C563] whitespace-nowrap">
                    行動中 {actionsRemaining}/{actionsTotal}
                  </span>
                </div>
              )}
              {!isActiveTurn && !isTargetSelected && !canSelectAsTarget && !isAllyTargetSelected && !canSelectAsAllyTarget && (
                <span className="text-[11px] text-[#64748B] whitespace-nowrap">
                  手牌 {player.hand.length}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Portrait + Core Stats */}
      <div className={`flex items-stretch gap-2.5 phone-landscape:gap-1.5 ${isRight ? 'flex-row-reverse' : 'flex-row'}`}>
        <div className="relative shrink-0 z-10">
          <motion.div
            animate={getPortraitAnimate()}
            transition={getPortraitTransition()}
            className={`relative w-16 h-22 sm:w-20 sm:h-24 phone-landscape:w-11 phone-landscape:h-14 rounded-lg overflow-hidden bg-[#0D1017] ${
              isDaiFloodActiveGlow || isDaiFloodCharging || isDaiFloodConverging
                ? 'border-2 border-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.95),0_0_48px_rgba(14,165,233,0.72)]'
                : 'border border-white/15'
            }`}
          >
          {!imgFailed ? (
            <img
              src={
                actionAnim !== 'idle' && actionCardDefId === 'author_smile'
                  ? ACTION_IMAGES.author.smile
                  : actionAnim !== 'idle' &&
                      (actionCardDefId === 'author_laugh' || actionCardDefId === 'author_rocking_horse')
                    ? ACTION_IMAGES.author.laugh
                    : player.portraitUrl
              }
              alt={`${player.name} 角色立繪`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${
                actionAnim !== 'idle' && actionCardDefId === 'author_smile'
                  ? 'object-[50%_34%]'
                  : actionAnim !== 'idle' && actionCardDefId === 'author_laugh'
                    ? 'object-[50%_56%]'
                    : actionAnim !== 'idle' && actionCardDefId === 'author_rocking_horse'
                      ? 'object-[50%_42%]'
                      : 'object-top'
              } ${isRight ? '-scale-x-100' : ''} ${
                isNegativeMirror ? 'rotate-180 grayscale' : ''
              } ${
                isDaiFloodActiveGlow || isDaiFloodCharging || isDaiFloodConverging
                  ? 'brightness-110 saturate-125 drop-shadow-[0_0_12px_rgba(56,189,248,0.9)]'
                  : ''
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#1E2533] to-[#11151E] text-[#D4A853]">
              <Swords className="w-5 h-5 mb-0.5" aria-hidden="true" />
              <span className="font-display text-xs font-bold">{player.name}</span>
            </div>
          )}

          {(isDaiFloodActiveGlow || isDaiFloodCharging || isDaiFloodConverging) && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(186,230,253,0.52),rgba(56,189,248,0.28)_58%,transparent_84%)] animate-pulse mix-blend-screen"
            />
          )}

          {/* Action Aura / Character Signature / Slash / Parry Visual FX Overlays */}
          <AnimatePresence>
            {renderCharacterActionOverlay()}

            {actionAnim === 'buff' && (
              <motion.div
                key={`buff-${animSeq}`}
                initial={{ opacity: 0.9, scale: 0.75 }}
                animate={{ opacity: 0, scale: 1.35 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#F5C563] bg-[#F5C563]/20"
              />
            )}

            {(actionAnim === 'parry' || (isHitAnimating && hitIsParry)) && (
              <motion.div
                key={`parry-${animSeq}`}
                initial={{ opacity: 0.95, scale: 0.8 }}
                animate={{ opacity: 0, scale: 1.25 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.38, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#60A5FA]/25 border-2 border-[#93C5FD] rounded-lg"
              >
                <Shield className="w-7 h-7 text-[#BFDBFE] drop-shadow" aria-hidden="true" />
              </motion.div>
            )}

            {isHitAnimating && !hitIsParry && (
              <motion.div
                key={`slash-${animSeq}`}
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 bg-[#EF4444]/25 flex items-center justify-center"
              >
                <svg viewBox="0 0 100 120" className="w-full h-full">
                  <motion.path
                    d="M 12 18 Q 52 54 88 102"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 1 }}
                    animate={{ pathLength: 1, opacity: 0 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 18 14 Q 55 52 84 106"
                    fill="none"
                    stroke="#FCA5A5"
                    strokeWidth="9"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.7 }}
                    animate={{ pathLength: 1, opacity: 0 }}
                    transition={{ duration: 0.32, ease: 'easeOut' }}
                  />
                </svg>
              </motion.div>
            )}
            {hasDamageVfx && combatVfx && (
              <motion.div
                key={`dmg-vfx-${combatVfx.damageSeq}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.95, 0.55, 0.85, 0.35, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#EF4444] bg-[#EF4444]/30 flex items-center justify-center"
              >
                <svg viewBox="0 0 100 120" className="w-full h-full">
                  <motion.path
                    d="M 10 16 Q 52 54 90 104"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="6"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 1 }}
                    animate={{ pathLength: 1, opacity: [1, 1, 0.6, 0] }}
                    transition={{ duration: 1.55, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 88 18 Q 48 60 12 104"
                    fill="none"
                    stroke="#FCA5A5"
                    strokeWidth="6"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.9 }}
                    animate={{ pathLength: 1, opacity: [0.9, 0.8, 0.4, 0] }}
                    transition={{ duration: 1.55, delay: 0.08, ease: 'easeOut' }}
                  />
                </svg>
              </motion.div>
            )}

            {hasHealVfx && combatVfx && (
              <motion.div
                key={`heal-vfx-${combatVfx.healSeq}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.95, 0.75, 0.5, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#34D399] bg-gradient-to-t from-[#10B981]/45 via-[#34D399]/20 to-transparent overflow-hidden"
              >
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    initial={{ y: 72, opacity: 0, scale: 0.7 }}
                    animate={{ y: -8, opacity: [0, 1, 0.9, 0], scale: [0.7, 1.2, 1] }}
                    transition={{ duration: 1.45, delay: i * 0.16, ease: 'easeOut' }}
                    style={{ left: `${18 + i * 28}%` }}
                    className="absolute font-mono-num font-black text-base text-[#A7F3D0] drop-shadow-[0_0_8px_#10B981]"
                  >
                    +
                  </motion.span>
                ))}
              </motion.div>
            )}

            {hasSpeedUpVfx && combatVfx && (
              <motion.div
                key={`spdup-vfx-${combatVfx.speedUpSeq}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.95, 0.7, 0.45, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#38BDF8] bg-gradient-to-t from-[#0284C7]/40 via-[#38BDF8]/20 to-transparent flex flex-col items-center justify-center overflow-hidden"
              >
                {[0, 1].map((i) => (
                  <motion.span
                    key={i}
                    initial={{ y: 26, opacity: 0 }}
                    animate={{ y: -24, opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 1.45, delay: i * 0.22, ease: 'easeOut' }}
                    className="font-mono-num font-black text-lg leading-none text-[#7DD3FC] drop-shadow-[0_0_8px_#38BDF8]"
                  >
                    ▲
                  </motion.span>
                ))}
              </motion.div>
            )}

            {hasSpeedDownVfx && combatVfx && (
              <motion.div
                key={`spddown-vfx-${combatVfx.speedDownSeq}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.95, 0.7, 0.45, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#A855F7] bg-gradient-to-b from-[#6D28D9]/45 via-[#A855F7]/20 to-transparent flex flex-col items-center justify-center overflow-hidden"
              >
                {[0, 1].map((i) => (
                  <motion.span
                    key={i}
                    initial={{ y: -24, opacity: 0 }}
                    animate={{ y: 26, opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 1.45, delay: i * 0.22, ease: 'easeOut' }}
                    className="font-mono-num font-black text-lg leading-none text-[#E9D5FF] drop-shadow-[0_0_8px_#A855F7]"
                  >
                    ▼
                  </motion.span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
          {isAilanSleeping && (
            <div className="pointer-events-none absolute inset-0 bg-[#09090B]/76 border border-[#CBD5E1]/70 flex flex-col items-center justify-center text-center px-1">
              <span className="text-[10px] font-bold tracking-wide text-[#E2E8F0]">深淵沉眠</span>
              <span className="font-mono-num text-[10px] text-[#F59E0B]">
                {player.ailanPendingReviveRounds}T復生
              </span>
            </div>
          )}
          {alive && isImprisoned && (
            <div className="pointer-events-none absolute inset-0 bg-[#18181B]/72 border border-[#F8FAFC]/75 flex flex-col items-center justify-center text-center px-1">
              <span className="text-[10px] font-bold tracking-wide text-[#FFFFFF]">日光蘭</span>
              <span className="text-[10px] font-bold text-[#CBD5E1]">禁錮中</span>
            </div>
          )}
          </motion.div>

          {/* Dynamic character emotion icon anchored at top-outer portrait corner */}
          <div
            className={`pointer-events-none absolute -top-2.5 z-30 ${
              isRight ? '-left-2.5' : '-right-2.5'
            }`}
          >
            <FighterEmotionBadge
              player={player}
              combatVfx={combatVfx}
              side={player.side}
              size="sm"
            />
          </div>
        </div>

        {/* Stats & HP */}
        <div className="flex-1 flex flex-col justify-between min-w-0">
          <div
            ref={hpBarAreaRef}
            tabIndex={0}
            onMouseEnter={openHpTooltip}
            onMouseLeave={closeHpTooltip}
            onFocus={openHpTooltip}
            onBlur={closeHpTooltip}
            aria-label={`${player.name} ${player.charId === 'nitona' ? '日光能量' : '生命值'} ${player.hp}${player.charId === 'nitona' ? '%' : ''}/${player.maxHp}${player.charId === 'nitona' ? '%' : ''}，懸停檢視護甲、異常狀態與被動冷卻`}
            className="group/hp cursor-help rounded-md -mx-1 px-1 py-0.5 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#7DD3FC]"
          >
            <div className="flex items-baseline justify-between text-[11px] phone-landscape:text-[10px] mb-1 phone-landscape:mb-0.5">
              <span
                className={`font-medium transition-colors inline-flex items-center gap-1.5 ${
                  isCriticalHp
                    ? 'text-[#FCA5A5] font-bold'
                    : 'text-[#CBD5E1] group-hover/hp:text-[#F4F1EA]'
                }`}
              >
                <span>
                  {player.charId === 'nitona'
                    ? '日光能量'
                    : isTwin && !isNegativeMirror
                      ? '秩序 / 渾沌'
                      : '生命'}
                </span>
                {isCriticalHp && (
                  <span className="text-[10px] font-bold text-[#F87171]">危急</span>
                )}
              </span>
              <motion.span
                key={`hp-${combatVfx?.damageSeq ?? 0}-${combatVfx?.healSeq ?? 0}`}
                animate={
                  hasDamageVfx
                    ? { scale: [1, 1.18, 1.05, 1], color: ['#F4F1EA', '#FCA5A5', '#EF4444', '#F4F1EA'] }
                    : hasHealVfx
                      ? { scale: [1, 1.18, 1.05, 1], color: ['#F4F1EA', '#6EE7B7', '#34D399', '#F4F1EA'] }
                      : { scale: 1 }
                }
                transition={{ duration: 1.55 }}
                className="font-mono-num font-bold text-[#F4F1EA] inline-block origin-right"
              >
                {isTwin && !isNegativeMirror ? (
                  <>
                    <span className="text-white">V {vivianHpVal}</span>
                    <span className="text-[#64748B] mx-0.5">/</span>
                    <span className="text-zinc-400">A {anastasiaHpVal}</span>
                  </>
                ) : (
                  <>
                    {player.hp}
                    {player.charId === 'nitona' ? '%' : ''}{' '}
                    <span className="text-[#64748B] font-normal">
                      / {player.maxHp}
                      {player.charId === 'nitona' ? '%' : ''}
                    </span>
                  </>
                )}
                {!isNegativeMirror && totalBarrier > 0 && (
                  <span className="ml-1 text-[#2DD4BF] font-bold">+{totalBarrier}屏障</span>
                )}
              </motion.span>
            </div>
            {isTwin && !isNegativeMirror ? (
              <div className="relative">
                {isCriticalHp && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[3px] rounded-[5px] border-[1.5px] border-[#EF4444] critical-hp-bar-flash"
                  />
                )}
                <div
                  className={`relative h-2.5 phone-landscape:h-1.5 w-full rounded-sm bg-[#0A0D12] overflow-hidden border flex transition-shadow duration-300 ${
                    isCriticalHp
                      ? 'border-[#EF4444]'
                      : hasDamageVfx
                        ? 'border-[#EF4444] shadow-[0_0_12px_rgba(239,68,68,0.85)]'
                        : hasHealVfx
                          ? 'border-[#34D399] shadow-[0_0_12px_rgba(52,211,153,0.85)]'
                          : 'border-white/30'
                  }`}
                >
                  {/* Left joined segment: Vivian pure white */}
                  <div className="w-1/2 h-full bg-[#111317] border-r border-black/70 overflow-hidden flex justify-end">
                    <div
                      className="h-full bg-white transition-all duration-500 ease-out shadow-[0_0_8px_rgba(255,255,255,0.7)]"
                      style={{ width: `${Math.max(0, Math.min(100, (vivianHpVal / 450) * 100))}%` }}
                    />
                  </div>
                  {/* Right joined segment: Anastasia murky gray */}
                  <div className="w-1/2 h-full bg-[#111317] overflow-hidden flex justify-start">
                    <div
                      className="h-full bg-[#6E737D] transition-all duration-500 ease-out"
                      style={{ width: `${Math.max(0, Math.min(100, (anastasiaHpVal / 450) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="relative">
                {isCriticalHp && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[3px] rounded-[5px] border-[1.5px] border-[#EF4444] critical-hp-bar-flash"
                  />
                )}
                <div
                  className={`relative h-2.5 phone-landscape:h-1.5 w-full rounded-sm bg-[#0A0D12] overflow-hidden border transition-shadow duration-300 ${
                    isNegativeMirror
                      ? 'border-zinc-500/60'
                      : isCriticalHp
                        ? 'border-[#EF4444]'
                        : hasDamageVfx
                          ? 'border-[#EF4444] shadow-[0_0_12px_rgba(239,68,68,0.85)]'
                          : hasHealVfx
                            ? 'border-[#34D399] shadow-[0_0_12px_rgba(52,211,153,0.85)]'
                            : player.charId === 'nitona'
                              ? 'border-[#FACC15]/60 shadow-[0_0_10px_rgba(250,204,21,0.38)]'
                              : totalBarrier > 0
                                ? 'border-[#2DD4BF]/70 shadow-[0_0_8px_rgba(45,212,191,0.35)]'
                                : 'border-white/10 group-hover/hp:border-white/30'
                  }`}
                >
                  <div
                    className="h-full transition-all duration-500 ease-out"
                    style={{
                      width: `${hpPercent}%`,
                      background:
                        isNegativeMirror
                          ? '#D4D4D8'
                          : player.charId === 'nitona'
                            ? hasHealVfx
                              ? 'linear-gradient(90deg, #FACC15 0%, #34D399 100%)'
                              : hpPercent > 35
                                ? 'linear-gradient(90deg, #F59E0B 0%, #FACC15 55%, #FEF08A 100%)'
                                : 'linear-gradient(90deg, #D97706 0%, #FACC15 100%)'
                            : undefined,
                      backgroundColor:
                        isNegativeMirror || player.charId === 'nitona'
                          ? undefined
                          : hasHealVfx
                            ? '#10B981'
                            : hpPercent > 35
                              ? '#C83E37'
                              : '#EF4444',
                      boxShadow:
                        !isNegativeMirror && player.charId === 'nitona' && !hasHealVfx
                          ? '0 0 10px rgba(250, 204, 21, 0.7)'
                          : undefined,
                    }}
                  />
                  {!isNegativeMirror && totalBarrier > 0 && (
                    <div
                      className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#2DD4BF]/90 to-[#0EA5E9]/70 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(4, (totalBarrier / Math.max(1, player.maxHp)) * 100))}%`,
                      }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {!isNegativeMirror && !player.isSummon && player.charId === 'daioshuke' && (
            <div
              className="rounded-md bg-[#090E18]/95 border border-[#38BDF8]/30 px-2 py-1.5 phone-landscape:px-1.5 phone-landscape:py-1"
              title="機械授軀：由左往右填入 ＃/＊/＆/！，滿 3 格觸發對應電容組合效果後清空（無對應則移除全數符號）"
            >
              <div className="flex items-center justify-between text-[10px] mb-1 phone-landscape:mb-0.5">
                <span className="font-bold text-[#7DD3FC]">電容空位</span>
                <span className="font-mono-num text-[#94A3B8]">
                  {(player.daioshukeSignalFloodRounds ?? 0) > 0 ? (
                    <span className="text-[#FDE047] font-bold">
                      洪流 {player.daioshukeSignalFloodRounds}T
                    </span>
                  ) : (
                    `${(player.capacitorSlots ?? []).length}/3`
                  )}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 phone-landscape:gap-1">
                {[0, 1, 2].map((slotIdx) => {
                  const sym = player.capacitorSlots?.[slotIdx];
                  const symStyle =
                    sym === '#'
                      ? 'bg-[#0284C7]/35 border-[#38BDF8] text-[#E0F2FE] shadow-[0_0_8px_rgba(56,189,248,0.35)]'
                      : sym === '*'
                        ? 'bg-[#DC2626]/35 border-[#F87171] text-[#FEE2E2] shadow-[0_0_8px_rgba(248,113,113,0.35)]'
                        : sym === '&'
                          ? 'bg-[#059669]/35 border-[#34D399] text-[#D1FAE5] shadow-[0_0_8px_rgba(52,211,153,0.35)]'
                          : sym === '!'
                            ? 'bg-[#7C3AED]/40 border-[#C4B5FD] text-[#FDE68A] shadow-[0_0_8px_rgba(196,181,253,0.4)]'
                            : 'bg-[#0D1320] border-dashed border-white/20 text-[#475569]';
                  return (
                    <div
                      key={slotIdx}
                      className={`h-6 phone-landscape:h-4 rounded border flex items-center justify-center font-mono-num text-xs phone-landscape:text-[10px] font-black transition-all ${symStyle}`}
                    >
                      {sym ?? '空'}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!isNegativeMirror && !player.isSummon && player.charId === 'author' && (() => {
            const moodPct = Math.max(0, Math.min(100, player.authorMood ?? 0));
            return (
              <div
                className="rounded-md bg-[#161209]/95 border border-[#FBBF24]/45 px-2 py-1.5 phone-landscape:px-1.5 phone-landscape:py-1 shadow-[0_0_10px_rgba(251,191,36,0.16)]"
                title="作者說的算：好心情達到 100% 時直接獲得本場遊戲勝利；降雨／暴風雨每回合開始損失 2%"
              >
                <div className="flex items-center justify-between text-[10px] mb-1 phone-landscape:mb-0.5">
                  <span className="font-bold text-[#FDE68A]">好心情</span>
                  <span className="font-mono-num tabular-nums font-bold text-[#FACC15]">
                    {moodPct}% <span className="text-[#94A3B8] font-normal">/ 100%</span>
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="作者好心情計量條"
                  aria-valuenow={moodPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="relative h-2 w-full rounded-sm bg-[#090B10] border border-[#FBBF24]/35 overflow-hidden"
                >
                  <div
                    className="h-full transition-all duration-500 ease-out"
                    style={{
                      width: `${moodPct}%`,
                      background:
                        'linear-gradient(90deg, #F59E0B 0%, #FACC15 60%, #FEF08A 100%)',
                      boxShadow: moodPct > 0 ? '0 0 10px rgba(250, 204, 21, 0.7)' : undefined,
                    }}
                  />
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-3 gap-1 pt-1 phone-landscape:pt-0.5 text-center">
            <div className="rounded bg-[#0D1118]/90 border border-white/5 py-1 phone-landscape:py-0.5 px-1">
              <div className="text-[10px] phone-landscape:text-[9px] text-[#94A3B8] flex items-center justify-center gap-0.5">
                <Swords className="w-2.5 h-2.5" aria-hidden="true" />
                攻
              </div>
              <div className="font-mono-num text-xs phone-landscape:text-[11px] font-bold text-[#F4F1EA]">
                {player.atk}
              </div>
            </div>

            <motion.div
              key={`spdbox-${combatVfx?.speedUpSeq ?? 0}-${combatVfx?.speedDownSeq ?? 0}`}
              animate={
                hasSpeedUpVfx
                  ? { scale: [1, 1.12, 1.04, 1] }
                  : hasSpeedDownVfx
                    ? { scale: [1, 0.92, 1.03, 1] }
                    : { scale: 1 }
              }
              transition={{ duration: 1.55 }}
              className={`rounded py-1 phone-landscape:py-0.5 px-1 border transition-colors duration-300 ${
                hasSpeedUpVfx
                  ? 'bg-[#0C4A6E]/80 border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.8)]'
                  : hasSpeedDownVfx
                    ? 'bg-[#4C1D95]/80 border-[#A855F7] shadow-[0_0_12px_rgba(168,85,247,0.8)]'
                    : 'bg-[#0D1118]/90 border-white/5'
              }`}
            >
              <div className="text-[10px] phone-landscape:text-[9px] text-[#94A3B8] flex items-center justify-center gap-0.5">
                <Zap className="w-2.5 h-2.5" aria-hidden="true" />
                速
                {hasSpeedUpVfx && <span className="text-[#38BDF8] font-bold">▲</span>}
                {hasSpeedDownVfx && <span className="text-[#D8B4FE] font-bold">▼</span>}
              </div>
              <div className="font-mono-num text-xs phone-landscape:text-[11px] font-bold text-[#F5C563]">
                {player.speed}
                {player.pendingSpeedBuffs.length > 0 && (
                  <span className="text-[10px] text-[#34D399] ml-0.5">
                    +{player.pendingSpeedBuffs.reduce((s, b) => s + b.amount, 0)}
                  </span>
                )}
              </div>
            </motion.div>

            <div className="rounded bg-[#0D1118]/90 border border-white/5 py-1 phone-landscape:py-0.5 px-1">
              <div className="text-[10px] phone-landscape:text-[9px] text-[#94A3B8] flex items-center justify-center gap-0.5">
                <Shield className="w-2.5 h-2.5" aria-hidden="true" />
                甲
              </div>
              <div className="font-mono-num text-xs phone-landscape:text-[11px] font-bold text-[#60A5FA]">
                {player.armor}
                {player.armor > 0 && (
                  <span className="text-[9px] text-[#93C5FD] font-normal ml-0.5">
                    ({armorDrPct}%)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            className="text-[10px] phone-landscape:text-[9px] text-[#94A3B8] truncate"
            title={
              isNegativeMirror
                ? '反世界鏡像：無角色被動、無護甲增益、無天氣影響'
                : player.isSummon
                  ? `${player.name}：瑟蕾莎召喚物（手牌上限 4 張）`
                  : `${charDef.passiveName}：${charDef.passiveDescription}`
            }
          >
            {isNegativeMirror ? '反世界鏡像 · 無效果' : player.isSummon ? '召喚單位' : charDef.passiveName}
            {!isNegativeMirror && player.isSummon && (
              <span className="text-[#F59E0B] font-mono-num ml-1">
                ·{' '}
                {player.summonPendingActivation
                  ? '下回合啟動'
                  : player.summonRoundsRemaining == null
                    ? '永久駐場'
                    : `剩${player.summonRoundsRemaining}T`}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'akatsuki' && (
              <span className="text-[#FCA5A5] font-mono-num ml-1">
                · {player.stance === 'edge' ? '鋒刃' : '心合'}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'endarat' && (
              <span className="text-[#FB7185] font-mono-num ml-1">
                · {player.stance === 'hell' ? '地獄' : '騎士'}
              </span>
            )}
            {!isNegativeMirror && player.armor > 0 && (
              <span className="text-[#60A5FA] font-mono-num ml-1">
                · 護甲減傷{armorDrPct}%
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'idiyas' && (
              <span className="text-[#F5C563] font-mono-num ml-1">
                · 減傷
                {Math.min(
                  100,
                  player.hand.filter((c) => c.defId === 'idy_white_shadow').length * 13 +
                    player.timedModifiers
                      .filter((m) => m.type === 'damage_reduction')
                      .reduce((s, m) => s + m.amount, 0)
                )}
                %
              </span>
            )}
            {!isNegativeMirror &&
              !player.isSummon &&
              player.charId === 'kagetsuki' &&
              alive &&
              isFighterAlive(opponent) &&
              opponent.charId !== 'karma' &&
              opponent.speed > 0 &&
              player.speed > opponent.speed && (
              <span className="text-[#C084FC] font-mono-num ml-1">
                · 掠隙+{difficulty === 'simple' ? 35 : Math.round((player.speed - opponent.speed) * 15 * 0.7)}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'yuyuchen' && (
              <span className="text-[#22D3EE] font-mono-num ml-1">
                · 減傷{Math.min(40, player.timeRotationStacks * 2)}% · +{Math.min(8, player.timeRotationStacks)}速 · +{Math.min(30, +(player.timeRotationStacks * 2.5).toFixed(1))}%傷
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'shulk' && (
              <span className="text-[#38BDF8] font-mono-num ml-1">
                · 窺探隱藏
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'li' && (
              <span className="text-[#7DD3FC] font-mono-num ml-1">
                · 單擊上限{Math.round(player.maxHp * 0.17)} · 免疫潮濕失手
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'manas' && (
              <span className="text-[#4ADE80] font-mono-num ml-1">
                · {difficulty === 'simple'
                  ? player.manasReviveUsed
                    ? '命息已觸發'
                    : '森隱命息就緒'
                  : player.manasReviveRainCooldown > 0
                    ? `命息充能${5 - player.manasReviveRainCooldown}/5`
                    : '森隱命息就緒'}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'celesa' && (
              <span className="text-[#F59E0B] font-mono-num ml-1">
                · 戰術{player.celesaTacticsStacks}/10 · 攻+{player.celesaTacticsStacks * 4}%
                {player.celesaTacticsStacks >= 8 ? ' · 連出+1' : ''}
                {isProtectedBySummons ? ' · 召喚物護主' : ''}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'ine' && (
              <span className="text-[#F472B6] font-mono-num ml-1">
                · 看破50%穿甲 · 可棄2張+抽1
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'luoluowei' && (
              <span className="text-[#CBD5E1] font-mono-num ml-1">
                · 心盲臆測 · 棄牌耗輪次+15甲
                {(player.luoDelusionCharges ?? 0) > 0
                  ? ` · 妄想×${player.luoDelusionCharges}`
                  : ''}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'nitona' && (
              <span className="text-[#F59E0B] font-mono-num ml-1">
                · 日光{player.hp}% · 免疫分傷 · 晝+5%/夜-5%
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'daioshuke' && (
              <span className="text-[#38BDF8] font-mono-num ml-1">
                · 電容[{(player.capacitorSlots ?? []).join('') || '空'}]
                {(player.daioshukeSignalFloodRounds ?? 0) > 0
                  ? ` · 洪流${player.daioshukeSignalFloodRounds}T`
                  : ''}
              </span>
            )}
            {!isNegativeMirror && isTwin && (
              <span
                className={`font-mono-num ml-1 ${
                  isAnastasiaFront ? 'text-zinc-300 font-bold' : 'text-white font-bold'
                }`}
              >
                · {isAnastasiaFront ? 'Anastasia·渾沌(反世界)' : 'Vivian·秩序'}
                {anastasiaHpVal <= 0 ? ' · 反世界消散' : ''}
              </span>
            )}
            {!isNegativeMirror && !player.isSummon && player.charId === 'author' && (
              <span className="text-[#FACC15] font-mono-num ml-1">
                · 好心情{Math.max(0, Math.min(100, player.authorMood ?? 0))}% · 100%直勝
              </span>
            )}
            {!isNegativeMirror &&
              alive &&
              isFighterAlive(opponent) &&
              player.speed > 0 &&
              opponent.charId !== 'karma' &&
              opponent.speed > 0 &&
              player.speed >= opponent.speed * 1.5 && (
              <span className="text-[#F5C563] font-mono-num ml-1">
                · {(player.speed / opponent.speed).toFixed(1)}×速
              </span>
            )}
          </div>
        </div>
      </div>

      {player.charId === 'ailan' && (
        <div className="border-t border-white/10 pt-1.5 phone-landscape:pt-1 grid grid-cols-3 gap-1 text-center">
          <div className="rounded bg-[#0D1118]/90 border border-white/8 px-1 py-1 phone-landscape:py-0.5">
            <div className="text-[9px] text-[#94A3B8] whitespace-nowrap">死亡共鳴</div>
            <div className="font-mono-num tabular-nums text-[11px] phone-landscape:text-[10px] font-bold text-[#F8FAFC] whitespace-nowrap">
              剩 {player.ailanRevivesRemaining} 次
            </div>
          </div>
          <div className="rounded bg-[#0D1118]/90 border border-white/8 px-1 py-1 phone-landscape:py-0.5">
            <div className="text-[9px] text-[#94A3B8] whitespace-nowrap">死亡侵蝕</div>
            <div className="font-mono-num tabular-nums text-[11px] phone-landscape:text-[10px] font-bold text-[#F59E0B] whitespace-nowrap">
              {player.ailanDeathErosionStacks} 層
              {player.ailanDeathErosionStacks > 0 && (
                <span className="block text-[9px] font-normal text-[#CBD5E1]">
                  -{ailanDrPct}%傷 / +{ailanSpdGain}速
                </span>
              )}
            </div>
          </div>
          <div className="rounded bg-[#0D1118]/90 border border-white/8 px-1 py-1 phone-landscape:py-0.5">
            <div className="text-[9px] text-[#94A3B8] whitespace-nowrap">下次復活</div>
            <div className="font-mono-num tabular-nums text-[10px] phone-landscape:text-[9px] font-bold text-[#E2E8F0] whitespace-nowrap">
              {ailanReviveForecastText}
            </div>
          </div>
        </div>
      )}

      {/* Active Buffs / Recorders / Debuffs line */}
      <div className="min-h-[20px] phone-landscape:min-h-0 phone-landscape:max-h-9 phone-landscape:overflow-y-auto arena-scroll border-t border-white/10 pt-1.5 phone-landscape:pt-1 text-[10px] phone-landscape:text-[9px] flex flex-wrap items-center gap-x-2 phone-landscape:gap-x-1.5 gap-y-0.5 text-[#CBD5E1]">
        {player.iaiParryStacks > 0 && (
          <span className="font-mono-num text-[#60A5FA] font-medium">
            居合閃×{player.iaiParryStacks}
          </span>
        )}
        {player.halfDamageShieldStacks > 0 && (
          <span className="font-mono-num text-[#F5C563] font-medium">
            剛盾×{player.halfDamageShieldStacks}
          </span>
        )}
        {player.sotetsuHealRecorded > 0 && (
          <span className="font-mono-num text-[#38BDF8] font-medium">
            百戰蓄傷[{player.sotetsuHealRecorded}]
          </span>
        )}
        {player.weigoStacks > 0 && (
          <span className="font-mono-num text-[#F5C563] font-medium">
            威合×{player.weigoStacks}
          </span>
        )}
        {player.marchStacks > 0 && (
          <span className="font-mono-num text-[#FB7185] font-medium">
            行軍×{player.marchStacks}
          </span>
        )}
        {player.dodgeStacks > 0 && (
          <span className="font-mono-num text-[#34D399] font-medium">
            閃避×{player.dodgeStacks}
          </span>
        )}
        {player.eagleEyeStacks > 0 && (
          <span className="font-mono-num text-[#F59E0B] font-medium">
            鷹眼{player.eagleEyeStacks}/3
          </span>
        )}
        {player.rapidFireStacks > 0 && (
          <span className="font-mono-num text-[#FBBF24] font-medium">
            連射{player.rapidFireStacks}/3
            {player.eagleEyeStacks > 0 && `(${player.eagleEyeStacks * player.rapidFireStacks * 50})`}
          </span>
        )}
        {player.timeRotationStacks > 0 && (
          <span className="font-mono-num text-[#22D3EE] font-medium">
            輪轉時空×{player.timeRotationStacks}
          </span>
        )}
        {player.rememberPlayedCardsThisRound && (
          <span className="font-mono-num text-[#2DD4BF] font-medium">
            從長計議({player.rememberedCardUids.length}張)
          </span>
        )}
        {player.shulkDoubleSpeedActive && (
          <span className="font-mono-num text-[#38BDF8] font-medium">突·2×速</span>
        )}
        {player.shulkFreeSwapActive && (
          <span className="font-mono-num text-[#2DD4BF] font-medium">襲·免耗換位</span>
        )}
        {player.shulkJumpDeputyCharges > 0 && (
          <span className="font-mono-num text-[#2DD4BF] font-medium">
            襲·副將×{player.shulkJumpDeputyCharges}(+20%)
          </span>
        )}
        {player.shulkJumpDodgeCharges > 0 && (
          <span className="font-mono-num text-[#2DD4BF] font-medium">
            襲·閃避×{player.shulkJumpDodgeCharges}(30%)
          </span>
        )}
        {player.discardSpeedBoostActive && (
          <span className="font-mono-num text-[#38BDF8] font-medium">棄牌+2速</span>
        )}
        {player.shulkShieldCharges > 0 && (
          <span className="font-mono-num text-[#FACC15] font-medium">
            守×{player.shulkShieldCharges}(-65%)
          </span>
        )}
        {player.shulkSlashBoostActive && (
          <span className="font-mono-num text-[#C084FC] font-medium">殺·+35%</span>
        )}
        {player.shulkStunCharges > 0 && (
          <span className="font-mono-num text-[#F87171] font-medium">
            鎮·暈×{player.shulkStunCharges}
          </span>
        )}
        {pendingMonadoArts.length > 0 && (
          <span className="font-mono-num text-[#94A3B8] font-medium">
            蓄勢[{pendingMonadoArts.join('/')}]
          </span>
        )}
        {player.stunSkipActions > 0 && (
          <span className="font-mono-num text-[#FB7185] font-medium">
            暈眩×{player.stunSkipActions}
          </span>
        )}
        {player.tenkoRecords.map((rec, idx) => (
          <span key={rec.id} className="font-mono-num text-[#F5C563] font-medium">
            天合{player.tenkoRecords.length > 1 ? `#${idx + 1}` : ''}[{rec.totalDamage}]
          </span>
        ))}
        {player.pendingFollowUps.map((fu) => (
          <span key={fu.id} className="font-mono-num text-[#F87171] font-medium">
            逐烈({fu.damage})
          </span>
        ))}
        {player.bladeRecords.map((rec, idx) => {
          const sum = rec.recordedHits.reduce((a, b) => a + b, 0);
          return (
            <span key={rec.id} className="font-mono-num text-[#C084FC] font-medium">
              刃閃{player.bladeRecords.length > 1 ? `#${idx + 1}` : ''}[{sum}]
            </span>
          );
        })}
        {player.timedModifiers
          .filter((m) => m.type === 'claim_life')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#FB7185] font-medium">
              索命65%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'maneuver')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#F5C563] font-medium">
              縱橫({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'damage_reduction')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#FDE047]">
              減傷{m.amount}%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'speed_buff')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#34D399]">
              +{m.amount}速({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'armor')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#60A5FA]">
              +{m.amount}甲({m.roundsRemaining}T)
            </span>
          ))}
        {player.bleedStacks > 0 && (
          <span className="font-mono-num text-[#F87171]">流血{player.bleedStacks}</span>
        )}
        {player.poisonStacks > 0 && (
          <span className="font-mono-num text-[#A3E635]">劇毒{player.poisonStacks}</span>
        )}
        {player.timedModifiers
          .filter((m) => m.type === 'heal_reduction')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#FB7185]">
              降療{m.amount}%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'demon_grasp')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#E11D48]">
              惡魔之握(-{m.amount}速)
            </span>
          ))}
        {player.liWaterShieldCharges > 0 && (
          <span className="font-mono-num text-[#38BDF8] font-medium">
            水袖×{player.liWaterShieldCharges}(-40%)
          </span>
        )}
        {player.timedModifiers
          .filter((m) => m.type === 'li_heal_boost')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#34D399] font-medium">
              {m.label}+{m.amount}%({m.roundsRemaining}T)
            </span>
          ))}
        {totalAtkPctBuff > 0 && (
          <span className="font-mono-num text-[#7DD3FC] font-medium">
            瀑流攻+{totalAtkPctBuff}%
          </span>
        )}
        {player.timedModifiers
          .filter((m) => m.type === 'atk_buff')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#FBBF24] font-bold">
              +{m.amount}攻({m.roundsRemaining}T)
            </span>
          ))}
        {wetStacks > 0 && (
          <span className="font-mono-num text-[#38BDF8] font-bold">
            潮濕×{wetStacks}({Math.round(getWetFailChance(player) * 100)}%失手{player.charId === 'li' ? `/+${liWetBonusPct}%傷` : ''})
          </span>
        )}
        {player.timedModifiers
          .filter((m) => m.type === 'speed_debuff')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#F87171]">
              -{m.amount}速({m.roundsRemaining}T)
            </span>
          ))}
        {player.karmaBloodDebtBonus > 0 && (
          <span className="font-mono-num text-[#F87171] font-bold">
            血債+{player.karmaBloodDebtBonus}傷
          </span>
        )}
        {player.karmaEyeForEyeCharges > 0 && (
          <span className="font-mono-num text-[#C084FC] font-bold">
            反咒×{player.karmaEyeForEyeCharges}
          </span>
        )}
        {player.karmaBoneArmor > 0 && (
          <span className="font-mono-num text-[#CBD5E1] font-bold">
            遺骨+{player.karmaBoneArmor}甲
          </span>
        )}
        {player.karmaBoneAtkStacks > 0 && (
          <span className="font-mono-num text-[#FCA5A5] font-bold">
            遺骨+{+karmaBoneAtkPct.toFixed(1)}%攻
          </span>
        )}
        {player.karmaAttackCurseActive && (
          <span className="font-mono-num text-[#EF4444] font-bold">
            業咒-20%傷
          </span>
        )}
        {totalBarrier > 0 && (
          <span className="font-mono-num text-[#2DD4BF] font-bold">
            屏障{totalBarrier}({barrierMaxRounds}T)
          </span>
        )}
        {player.manasStreamArmor > 0 && (
          <span className="font-mono-num text-[#4ADE80] font-bold">
            沿溪+{player.manasStreamArmor}甲
          </span>
        )}
        {player.timedModifiers
          .filter((m) => m.type === 'manas_vitality')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#86EFAC] font-medium">
              生機6%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'heal_boost')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#34D399] font-medium">
              增療+{m.amount}%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'debuff_immunity')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#BEF264] font-bold">
              免疫負面({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'manas_breeze')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#4ADE80] font-bold">
              森意徐風({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'karma_descent')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#FB7185] font-bold">
              惡神降臨+{+(m.amount).toFixed(1)}%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'daioshuke_reflect')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#7DD3FC] font-bold">
              反彈50%傷({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'daioshuke_play_heal')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#6EE7B7] font-bold">
              出牌回1%({m.roundsRemaining}T)
            </span>
          ))}
        {player.timedModifiers
          .filter((m) => m.type === 'daioshuke_double_atk')
          .map((m) => (
            <span key={m.id} className="font-mono-num text-[#FCA5A5] font-bold">
              攻×2({m.roundsRemaining}T)
            </span>
          ))}
        {player.karmaCurseVulnStacks > 0 && (
          <span className="font-mono-num text-[#FDA4AF] font-medium">
            詛咒易傷+{+(player.karmaCurseVulnStacks * 1.5).toFixed(1)}%
          </span>
        )}
        {player.karmaDescentLockPlays > 0 && (
          <span className="font-mono-num text-[#94A3B8]">
            降臨封牌({player.karmaDescentLockPlays})
          </span>
        )}
        {player.lushadelaMoonBoostCount > 0 && (
          <span className="font-mono-num text-[#BAE6FD] font-bold">
            祭月+{player.lushadelaMoonBoostCount * 80}%
          </span>
        )}
        {player.lushadelaPrayerActive && (
          <span className="font-mono-num text-[#E0E7FF] font-bold">
            {climate && isFullMoon(climate) ? '月神祈求(滿月80%)' : '月神祈求(64%)'}
          </span>
        )}
        {player.charId !== 'ailan' && player.ailanDeathErosionStacks > 0 && (
          <span className="font-mono-num text-[#E2E8F0] font-bold">
            死亡侵蝕{player.ailanDeathErosionStacks}/8
          </span>
        )}
        {player.ailanDeathPriceAtkBoostPct > 0 && (
          <span className="font-mono-num text-[#FCA5A5] font-bold">
            死亡代償+{+player.ailanDeathPriceAtkBoostPct.toFixed(1)}%傷
          </span>
        )}
        {player.charId === 'celesa' && !player.isSummon && (
          <span className="font-mono-num text-[#F59E0B] font-bold">
            戰術{player.celesaTacticsStacks}/10(+{player.celesaTacticsStacks * 4}%攻
            {player.celesaTacticsStacks >= 8 ? '/連出+1' : ''})
          </span>
        )}
        {player.celesaRetreatDrCharges > 0 && (
          <span className="font-mono-num text-[#FCD34D] font-bold">
            掩護撤退×{player.celesaRetreatDrCharges}(-75%)
          </span>
        )}
        {isProtectedBySummons && (
          <span className="font-mono-num text-[#FDBA74] font-bold">召喚物護主</span>
        )}
        {player.isSummon && (
          <span className="font-mono-num text-[#F59E0B] font-medium">
            {player.summonPendingActivation
              ? '下回合啟動'
              : player.summonRoundsRemaining == null
                ? '永久駐場'
                : `存續${player.summonRoundsRemaining}T`}
          </span>
        )}
        {player.ailanNextReviveReincarnation && (
          <span className="font-mono-num text-[#CBD5E1] font-medium">輪迴待發</span>
        )}
        {player.ailanNextReviveCoffin && (
          <span className="font-mono-num text-[#F59E0B] font-medium">鐵棺待發(+1T)</span>
        )}
        {player.ailanDaylilyPrimed && (
          <span className="font-mono-num text-[#FFFFFF] font-medium">日光蘭待發</span>
        )}
        {isImprisoned && (
          <span className="font-mono-num text-[#FFFFFF] font-bold">日光蘭禁錮</span>
        )}
        {(player.ineOpeningStacks ?? 0) > 0 && (
          <span className="font-mono-num text-[#F9A8D4] font-bold">起手</span>
        )}
        {(player.ineIntoArrayStacks ?? 0) > 0 && (
          <span className="font-mono-num text-[#F472B6] font-bold">入陣</span>
        )}
        {(player.ineMeteorRounds ?? 0) > 0 && (
          <span className="font-mono-num text-[#FDE047] font-bold">
            流星({player.ineMeteorRounds}T)
          </span>
        )}
        {(player.luoDelusionCharges ?? 0) > 0 && (
          <span className="font-mono-num text-[#C4B5FD] font-bold">
            妄想成真×{player.luoDelusionCharges}
          </span>
        )}
        {player.luoDoubleGuessNext && (
          <span className="font-mono-num text-[#E2E8F0] font-bold">明鏡雙倍</span>
        )}
        {player.luoFreeSwapActive && (
          <span className="font-mono-num text-[#5EEAD4] font-bold">明鏡換位</span>
        )}
        {player.luoFreeSwapPending && (
          <span className="font-mono-num text-[#94A3B8] font-medium">下回明鏡換位</span>
        )}
        {(player.luoNextDmgHalvedStacks ?? 0) > 0 && (
          <span className="font-mono-num text-[#FB7185] font-bold">
            指物降傷50%×{player.luoNextDmgHalvedStacks}
          </span>
        )}
        {player.luoEliminateWrongNext && (
          <span className="font-mono-num text-[#FCD34D] font-bold">下次刪一錯項</span>
        )}
        {player.nextPlayFumble && (
          <span className="font-mono-num text-[#FB7185] font-bold">下次出牌失手</span>
        )}
        {pyramidSealedHandCount > 0 && (
          <span className="font-mono-num text-[#FBBF24] font-bold">
            金字塔封牌×{pyramidSealedHandCount}
          </span>
        )}
        {player.nitonaTombAppliedThisRound && (
          <span className="font-mono-num text-[#F59E0B] font-medium">已中三角陵墓</span>
        )}
        {player.nitonaNextTombDoubleDuration && (
          <span className="font-mono-num text-[#FDE047] font-bold">聖棺雙倍</span>
        )}
        {player.nitonaSunBlessingActive && (
          <span className="font-mono-num text-[#FBBF24] font-bold">太陽庇佑(+2%)</span>
        )}
        {nitonaPendingEntombTriggers > 0 && (
          <span className="font-mono-num text-[#FCD34D] font-bold">
            神封待發×{nitonaPendingEntombTriggers}
          </span>
        )}
        {(player.daioshukeSignalFloodRounds ?? 0) > 0 && (
          <span className="font-mono-num text-[#38BDF8] font-bold">
            洪流({player.daioshukeSignalFloodRounds}T)
          </span>
        )}
        {player.daioshukeFreeSwapActive && (
          <span className="font-mono-num text-[#38BDF8] font-bold">＆＊＃無限換位</span>
        )}
        {player.daioshukeFreeSwapPending && (
          <span className="font-mono-num text-[#7DD3FC] font-medium">下回＆＊＃換位</span>
        )}
        {player.daioshukeExtraPlayNext && (
          <span className="font-mono-num text-[#7DD3FC] font-bold">下次多出1張</span>
        )}
        {(player.vaAnastasiaGuardCharges ?? 0) > 0 && (
          <span className="font-mono-num text-[#E2E8F0] font-bold">
            異世庇佑×{player.vaAnastasiaGuardCharges}
            {(player.vaAnastasiaGuardRounds ?? 0) > 0 ? `(${player.vaAnastasiaGuardRounds}T)` : ''}
          </span>
        )}
        {isTwin &&
          !isNegativeMirror &&
          player.twinMode === 'anastasia' &&
          (player.vaChaosAtkBuffs ?? []).some((b) => b.remainingPlays > 0) && (
            <span className="font-mono-num text-[#C084FC] font-bold">
              天紊攻+
              {(player.vaChaosAtkBuffs ?? []).reduce(
                (s, b) => s + (b.remainingPlays > 0 ? b.amount : 0),
                0
              )}
              (
              {(player.vaChaosAtkBuffs ?? []).reduce(
                (m, b) => Math.max(m, b.remainingPlays),
                0
              )}
              次)
            </span>
          )}
        {isTwin && !isNegativeMirror && (player.vaOrderEnergy ?? 0) > 0 && (
          <span className="font-mono-num text-[#E2E8F0] font-bold">
            秩序{player.vaOrderEnergy ?? 0}/10
          </span>
        )}
        {isTwin && !isNegativeMirror && (player.vaChaosEnergy ?? 0) > 0 && (
          <span className="font-mono-num text-[#C4B5FD] font-bold">
            渾沌{player.vaChaosEnergy ?? 0}/10
          </span>
        )}
        {player.charId === 'author' && !player.isSummon && (player.authorMood ?? 0) > 0 && (
          <span className="font-mono-num text-[#FCD34D] font-bold">
            好心情 {player.authorMood ?? 0}%
          </span>
        )}
        {player.iaiParryStacks === 0 &&
          player.halfDamageShieldStacks === 0 &&
          player.sotetsuHealRecorded === 0 &&
          player.weigoStacks === 0 &&
          player.marchStacks === 0 &&
          player.dodgeStacks === 0 &&
          player.eagleEyeStacks === 0 &&
          player.rapidFireStacks === 0 &&
          player.timeRotationStacks === 0 &&
          !player.rememberPlayedCardsThisRound &&
          !player.shulkDoubleSpeedActive &&
          !player.shulkFreeSwapActive &&
          player.shulkJumpDodgeCharges === 0 &&
          player.shulkJumpDeputyCharges === 0 &&
          player.shulkShieldCharges === 0 &&
          !player.shulkSlashBoostActive &&
          player.shulkStunCharges === 0 &&
          player.liWaterShieldCharges === 0 &&
          player.karmaBloodDebtBonus === 0 &&
          player.karmaEyeForEyeCharges === 0 &&
          player.karmaBoneArmor === 0 &&
          player.karmaBoneAtkStacks === 0 &&
          !player.karmaAttackCurseActive &&
          player.karmaCurseVulnStacks === 0 &&
          player.karmaDescentLockPlays === 0 &&
          player.manasStreamArmor === 0 &&
          player.lushadelaMoonBoostCount === 0 &&
          !player.lushadelaPrayerActive &&
          player.charId !== 'ailan' &&
          player.ailanDeathErosionStacks === 0 &&
          player.ailanDeathPriceAtkBoostPct === 0 &&
          player.ailanPendingReviveRounds === 0 &&
          !player.ailanNextReviveReincarnation &&
          !player.ailanNextReviveCoffin &&
          !player.ailanDaylilyPrimed &&
          !isImprisoned &&
          !(player.charId === 'celesa' && !player.isSummon) &&
          player.celesaRetreatDrCharges === 0 &&
          !isProtectedBySummons &&
          (player.ineOpeningStacks ?? 0) === 0 &&
          (player.ineIntoArrayStacks ?? 0) === 0 &&
          (player.ineMeteorRounds ?? 0) === 0 &&
          (player.luoDelusionCharges ?? 0) === 0 &&
          !player.luoDoubleGuessNext &&
          !player.luoFreeSwapActive &&
          !player.luoFreeSwapPending &&
          (player.luoNextDmgHalvedStacks ?? 0) === 0 &&
          !player.luoEliminateWrongNext &&
          !player.nextPlayFumble &&
          pyramidSealedHandCount === 0 &&
          !player.nitonaTombAppliedThisRound &&
          !player.nitonaNextTombDoubleDuration &&
          !player.nitonaSunBlessingActive &&
          nitonaPendingEntombTriggers === 0 &&
          (player.daioshukeSignalFloodRounds ?? 0) === 0 &&
          !player.daioshukeFreeSwapActive &&
          !player.daioshukeFreeSwapPending &&
          !player.daioshukeExtraPlayNext &&
          (player.vaAnastasiaGuardCharges ?? 0) === 0 &&
          !(
            isTwin &&
            !isNegativeMirror &&
            player.twinMode === 'anastasia' &&
            (player.vaChaosAtkBuffs ?? []).some((b) => b.remainingPlays > 0)
          ) &&
          !(isTwin && !isNegativeMirror && ((player.vaOrderEnergy ?? 0) > 0 || (player.vaChaosEnergy ?? 0) > 0)) &&
          !(player.charId === 'author' && !player.isSummon && (player.authorMood ?? 0) > 0) &&
          !player.isSummon &&
          !player.discardSpeedBoostActive &&
          pendingMonadoArts.length === 0 &&
          player.stunSkipActions === 0 &&
          player.tenkoRecords.length === 0 &&
          player.pendingFollowUps.length === 0 &&
          player.bladeRecords.length === 0 &&
          player.bleedStacks === 0 &&
          player.poisonStacks === 0 &&
          player.timedModifiers.length === 0 && (
            <span className="text-[#64748B]">無特殊狀態</span>
          )}
      </div>

      {/* HP Bar Hover Tooltip (Portal to document.body to prevent clipping) */}
      {hpTooltipPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            className="fixed z-[90] w-[296px] max-h-[70vh] overflow-y-auto pointer-events-none rounded-xl bg-[#0B0F17]/96 border border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.72)] backdrop-blur-md p-3.5 text-left"
            style={{
              left: hpTooltipPos.left,
              top: hpTooltipPos.top,
              transform: hpTooltipPos.placement === 'above' ? 'translateY(-100%)' : 'none',
            }}
          >
            {/* Header */}
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-white/10">
              <div className="min-w-0">
                <span className="font-display text-sm font-bold text-[#F4F1EA]">{player.name}</span>
                <span className="text-[11px] text-[#94A3B8] ml-1.5">{slotLabel}</span>
              </div>
              <div className="font-mono-num text-xs font-bold text-[#F4F1EA] shrink-0">
                {player.hp}
                {player.charId === 'nitona' ? '%' : ''}/{player.maxHp}
                {player.charId === 'nitona' ? '%' : ''}
                {player.charId !== 'nitona' && (
                  <span className="text-[10px] text-[#94A3B8] font-normal ml-1">
                    ({Math.round(hpPercent)}%)
                  </span>
                )}
              </div>
            </div>

            {/* Armor Remaining */}
            <div className="py-2 border-b border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#94A3B8] font-medium flex items-center gap-1">
                  <Shield className="w-3 h-3 text-[#60A5FA]" aria-hidden="true" />
                  護甲剩餘量
                </span>
                <span className="font-mono-num font-bold text-[#60A5FA]">
                  {player.armor}
                  <span className="text-[10px] text-[#93C5FD] font-normal ml-1">
                    （免傷 {armorDrPct}%）
                  </span>
                </span>
              </div>
              {armorBreakdownParts.length > 0 && (
                <div className="mt-1 text-[10px] text-[#94A3B8] font-mono-num leading-snug">
                  {armorBreakdownParts.join(' · ')}
                </div>
              )}
            </div>

            {/* Abnormal Statuses / Debuffs */}
            <div className="py-2 border-b border-white/10">
              <div className="text-[10px] font-bold tracking-wide text-[#FDA4AF] mb-1">
                異常狀態
              </div>
              {tooltipDebuffs.length > 0 ? (
                <ul className="space-y-1">
                  {tooltipDebuffs.map((item, idx) => (
                    <li
                      key={`${item.label}-${idx}`}
                      className="text-[11px] leading-snug flex flex-col"
                    >
                      <span className="font-mono-num font-semibold text-[#F87171]">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-[#CBD5E1] font-mono-num">{item.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-[11px] text-[#64748B]">無異常狀態</div>
              )}
            </div>

            {/* Buffs / ATK Boosts / Shields */}
            <div className="py-2 border-b border-white/10">
              <div className="text-[10px] font-bold tracking-wide text-[#7DD3FC] mb-1">
                增益與強化
              </div>
              {tooltipBuffs.length > 0 ? (
                <ul className="space-y-1">
                  {tooltipBuffs.map((item, idx) => (
                    <li
                      key={`${item.label}-${idx}`}
                      className="text-[11px] leading-snug flex flex-col"
                    >
                      <span className="font-mono-num font-semibold text-[#34D399]">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-[#CBD5E1] font-mono-num">{item.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-[11px] text-[#64748B]">無增益狀態</div>
              )}
            </div>

            {/* Passive & Cooldown Status */}
            <div className="pt-2">
              <div className="text-[10px] font-bold tracking-wide text-[#F5C563] mb-1">
                被動與冷卻狀態
              </div>
              <ul className="space-y-1">
                {passiveCooldownLines.map((line, idx) => (
                  <li key={idx} className="text-[11px] text-[#E2E8F0] leading-snug font-mono-num">
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            {/* Active Scene Climate Effects */}
            {!isNegativeMirror && climate && (() => {
              const climateEffects = getCharacterClimateEffects(player.charId, climate);
              if (climateEffects.length === 0) return null;
              return (
                <div className="pt-2 mt-2 border-t border-white/10">
                  <div className="text-[10px] font-bold tracking-wide text-amber-300 mb-1">
                    氣候影響（{getClimateHeadline(climate)}）
                  </div>
                  <ul className="space-y-1">
                    {climateEffects.map((item, idx) => (
                      <li
                        key={idx}
                        className={`text-[11px] leading-snug ${
                          item.tone === 'buff'
                            ? 'text-emerald-300'
                            : item.tone === 'debuff'
                              ? 'text-rose-300'
                              : 'text-amber-200'
                        }`}
                      >
                        {item.label}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </div>,
          document.body
        )}
    </motion.div>
  );
};
