import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ActionMotionStyle,
  getActionPortraitConfig,
} from '../data/actionPortraits';
import {
  CardInstance,
  CharacterId,
  FighterStance,
  PlayerSide,
} from '../types/game';

export interface ActiveCutIn {
  id: string;
  side: PlayerSide;
  charId: CharacterId;
  stance?: FighterStance;
  playerName: string;
  portraitUrl: string;
  accentColor: string;
  card: CardInstance;
  subtitle: string;
}

interface ActionCutInOverlayProps {
  leftCutIn: ActiveCutIn | null;
  rightCutIn: ActiveCutIn | null;
  speedMultiplier?: 1 | 2;
}

interface SlashTrajectoryTheme {
  primary: string;
  core: string;
  glow: string;
  hardEdge?: boolean;
  style: 'knight' | 'hell' | 'standard' | 'water' | 'holy' | 'chrono' | 'monado' | 'gun' | 'curse';
}

function getSlashTrajectoryTheme(cutIn: ActiveCutIn): SlashTrajectoryTheme | null {
  const { card, charId, stance } = cutIn;
  if (card.category !== 'attack' && card.category !== 'ultimate') {
    return null;
  }
  const defId = card.defId;
  if (charId === 'endarat') {
    if (stance === 'hell' || defId === 'end_hell_cleave' || defId === 'end_demon_grasp') {
      return {
        primary: '#9333EA',
        core: '#F5D0FE',
        glow: 'rgba(147, 51, 234, 0.85)',
        style: 'hell',
      };
    }
    return {
      primary: '#E2E8F0',
      core: '#FFFFFF',
      glow: 'rgba(226, 232, 240, 0.85)',
      hardEdge: true,
      style: 'knight',
    };
  }
  if (charId === 'idiyas') {
    return {
      primary: '#FACC15',
      core: '#FEF9C3',
      glow: 'rgba(250, 204, 21, 0.85)',
      hardEdge: true,
      style: 'holy',
    };
  }
  if (charId === 'li') {
    return {
      primary: '#38BDF8',
      core: '#E0F2FE',
      glow: 'rgba(56, 189, 248, 0.85)',
      style: 'water',
    };
  }
  if (charId === 'yuyuchen') {
    return {
      primary: '#06B6D4',
      core: '#CFFAFE',
      glow: 'rgba(6, 182, 212, 0.85)',
      style: 'chrono',
    };
  }
  if (charId === 'shulk') {
    return {
      primary: '#38BDF8',
      core: '#FFFFFF',
      glow: 'rgba(56, 189, 248, 0.9)',
      hardEdge: true,
      style: 'monado',
    };
  }
  if (charId === 'calaway') {
    return {
      primary: '#F59E0B',
      core: '#FEF3C7',
      glow: 'rgba(245, 158, 11, 0.85)',
      hardEdge: true,
      style: 'gun',
    };
  }
  if (charId === 'karma') {
    return {
      primary: '#DC2626',
      core: '#FCA5A5',
      glow: 'rgba(220, 38, 38, 0.9)',
      style: 'curse',
    };
  }
  if (charId === 'kagetsuki') {
    return {
      primary: '#10B981',
      core: '#D1FAE5',
      glow: 'rgba(16, 185, 129, 0.85)',
      style: 'standard',
    };
  }
  if (charId === 'sotetsu') {
    return {
      primary: '#3B82F6',
      core: '#DBEAFE',
      glow: 'rgba(59, 130, 246, 0.85)',
      hardEdge: true,
      style: 'knight',
    };
  }
  if (charId === 'ailan') {
    return {
      primary: '#CBD5E1',
      core: '#FFFFFF',
      glow: 'rgba(226, 232, 240, 0.85)',
      style: 'standard',
    };
  }
  if (charId === 'celesa') {
    return {
      primary: '#F59E0B',
      core: '#FEF3C7',
      glow: 'rgba(245, 158, 11, 0.9)',
      hardEdge: true,
      style: 'gun',
    };
  }
  if (charId === 'ine') {
    return {
      primary: '#38BDF8',
      core: '#F8FAFC',
      glow: 'rgba(125, 211, 252, 0.92)',
      hardEdge: true,
      style: 'knight',
    };
  }
  return {
    primary: '#EF4444',
    core: '#FFFFFF',
    glow: 'rgba(239, 68, 68, 0.85)',
    style: 'standard',
  };
}

/** Lightweight cross-arena slash trace for attack/ultimate moves (no 2D sprite stage) */
function renderArenaSlashArc(cutIn: ActiveCutIn) {
  const theme = getSlashTrajectoryTheme(cutIn);
  if (!theme) return null;
  const isRight = cutIn.side === 'right';
  const pathD =
    theme.style === 'knight'
      ? isRight
        ? 'M 920 120 L 280 240'
        : 'M 280 120 L 920 240'
      : theme.style === 'hell' || theme.style === 'curse'
        ? isRight
          ? 'M 930 95 C 720 195, 510 110, 270 250'
          : 'M 270 95 C 480 195, 690 110, 930 250'
        : theme.style === 'water'
          ? isRight
            ? 'M 930 220 Q 620 75 270 195'
            : 'M 270 220 Q 580 75 930 195'
          : isRight
            ? 'M 920 105 Q 600 175 280 235'
            : 'M 280 105 Q 600 175 920 235';

  return (
    <svg
      viewBox="0 0 1200 340"
      preserveAspectRatio="none"
      className="pointer-events-none fixed inset-x-0 top-[36%] sm:top-[38%] -translate-y-1/2 h-40 sm:h-52 w-full z-30"
    >
      <motion.path
        d={pathD}
        fill="none"
        stroke={theme.primary}
        strokeWidth="16"
        strokeLinecap={theme.hardEdge ? 'square' : 'round'}
        style={{ filter: `drop-shadow(0 0 14px ${theme.glow})` }}
        initial={{ pathLength: 0, opacity: 0.9 }}
        animate={{ pathLength: 1, opacity: [0.95, 0.8, 0] }}
        transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.path
        d={pathD}
        fill="none"
        stroke={theme.core}
        strokeWidth="5.5"
        strokeLinecap={theme.hardEdge ? 'square' : 'round'}
        initial={{ pathLength: 0, opacity: 1 }}
        animate={{ pathLength: 1, opacity: [1, 1, 0] }}
        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}

/** Vertical-canvas (360×480) card-specific VFX choreography layered over the character action portrait */
function renderVerticalMoveVfx(defId: string, isRight: boolean, accentGlow: string) {
  const dir = isRight ? -1 : 1;

  if (defId === 'aki_battou' || defId === 'aki_full_moon' || defId === 'aki_chasing_flash') {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.path
          d={
            defId === 'aki_full_moon'
              ? 'M 40 370 A 170 170 0 1 1 320 350'
              : isRight
                ? 'M 340 90 Q 170 215 20 355'
                : 'M 20 90 Q 190 215 340 355'
          }
          fill="none"
          stroke={accentGlow}
          strokeWidth="18"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.9 }}
          animate={{ pathLength: 1, opacity: [0.95, 0.6, 0] }}
          transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.path
          d={
            defId === 'aki_full_moon'
              ? 'M 46 364 A 164 164 0 1 1 314 344'
              : isRight
                ? 'M 340 90 Q 170 215 20 355'
                : 'M 20 90 Q 190 215 340 355'
          }
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: [1, 1, 0] }}
          transition={{ duration: 0.44, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
    );
  }

  if (defId === 'aki_three_step' || defId === 'kag_twin_slash' || defId === 'yuy_flash_strike') {
    const lines = [
      { d: 'M 35 120 L 325 230', delay: 0.04 },
      { d: 'M 325 180 L 35 300', delay: 0.14 },
      { d: 'M 45 270 L 330 370', delay: 0.24 },
    ];
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        {lines.map((l, idx) => (
          <React.Fragment key={idx}>
            <motion.path
              d={l.d}
              fill="none"
              stroke={accentGlow}
              strokeWidth="12"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.85 }}
              animate={{ pathLength: 1, opacity: 0 }}
              transition={{ duration: 0.34, delay: l.delay, ease: 'easeOut' }}
            />
            <motion.path
              d={l.d}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 1 }}
              animate={{ pathLength: 1, opacity: [1, 1, 0] }}
              transition={{ duration: 0.28, delay: l.delay, ease: 'easeOut' }}
            />
          </React.Fragment>
        ))}
      </svg>
    );
  }

  if (defId === 'aki_sakura' || defId.startsWith('manas_')) {
    const isManas = defId.startsWith('manas_');
    const petals = [
      { cx: 70, cy: 360, d: 0 },
      { cx: 145, cy: 270, d: 0.06 },
      { cx: 230, cy: 320, d: 0.1 },
      { cx: 290, cy: 210, d: 0.15 },
      { cx: 110, cy: 170, d: 0.08 },
      { cx: 260, cy: 390, d: 0.18 },
    ];
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.path
          d={isRight ? 'M 330 370 Q 170 250 30 140' : 'M 30 370 Q 190 250 330 140'}
          fill="none"
          stroke={isManas ? '#4ADE80' : '#FDA4AF'}
          strokeWidth="9"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.85 }}
          animate={{ pathLength: 1, opacity: [0.9, 0.5, 0] }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
        />
        {petals.map((p, idx) => (
          <motion.ellipse
            key={idx}
            cx={p.cx}
            cy={p.cy}
            rx="9"
            ry="4.5"
            fill={isManas ? (idx % 2 === 0 ? '#86EFAC' : '#ECFDF5') : idx % 2 === 0 ? '#FDA4AF' : '#F472B6'}
            initial={{ x: -dir * 25, y: 24, rotate: 0, opacity: 0 }}
            animate={{ x: dir * 65, y: -70, rotate: 180, opacity: [0, 0.95, 0] }}
            transition={{ duration: 0.72, delay: p.d, ease: 'easeOut' }}
          />
        ))}
      </svg>
    );
  }

  if (defId === 'idy_white_shadow') {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.circle
          cx="180"
          cy="210"
          r="92"
          fill="none"
          stroke="#FACC15"
          strokeWidth="4.5"
          strokeDasharray="16 8"
          initial={{ scale: 0.35, rotate: 0, opacity: 0 }}
          animate={{ scale: [0.35, 1.3, 1.7], rotate: [0, 140, 280], opacity: [0, 0.95, 0] }}
          transition={{ duration: 2.3, ease: 'easeInOut' }}
        />
        <motion.line
          x1="180"
          y1="20"
          x2="180"
          y2="460"
          stroke="#FFFFFF"
          strokeWidth="12"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.4, delay: 0.7, ease: 'easeOut' }}
        />
        <motion.line
          x1="20"
          y1="210"
          x2="340"
          y2="210"
          stroke="#FEF08A"
          strokeWidth="12"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.4, delay: 0.85, ease: 'easeOut' }}
        />
      </svg>
    );
  }

  if (defId.startsWith('li_')) {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.path
          d={isRight ? 'M 340 360 Q 170 250 25 135' : 'M 20 360 Q 190 250 335 135'}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="14"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.9 }}
          animate={{ pathLength: 1, opacity: [0.95, 0.7, 0] }}
          transition={{ duration: 0.56, ease: 'easeOut' }}
        />
        <motion.circle
          cx="180"
          cy="220"
          r="70"
          fill="none"
          stroke="#BAE6FD"
          strokeWidth="3.5"
          initial={{ scale: 0.4, opacity: 0.9 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
        />
      </svg>
    );
  }

  if (defId.startsWith('karma_') || defId.startsWith('end_')) {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.circle
          cx="180"
          cy="220"
          r="78"
          fill="none"
          stroke={accentGlow}
          strokeWidth="4.5"
          strokeDasharray="14 8"
          initial={{ scale: 0.4, rotate: 0, opacity: 0.95 }}
          animate={{ scale: 1.75, rotate: isRight ? -90 : 90, opacity: 0 }}
          transition={{ duration: 0.72, ease: 'easeOut' }}
        />
        <motion.path
          d={isRight ? 'M 335 85 Q 190 220 25 380' : 'M 25 85 Q 170 220 335 380'}
          fill="none"
          stroke="#EF4444"
          strokeWidth="9"
          strokeDasharray="16 8"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.95 }}
          animate={{ pathLength: 1, opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        />
      </svg>
    );
  }

  if (defId.startsWith('ailan_')) {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.path
          d={isRight ? 'M 335 350 Q 175 210 20 110' : 'M 25 350 Q 185 210 340 110'}
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="12"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.92 }}
          animate={{ pathLength: 1, opacity: [0.95, 0.72, 0] }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.path
          d={isRight ? 'M 335 350 Q 175 210 20 110' : 'M 25 350 Q 185 210 340 110'}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: [1, 1, 0] }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.circle
          cx="180"
          cy="215"
          r="66"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="3"
          strokeDasharray="12 7"
          initial={{ scale: 0.4, opacity: 0.88 }}
          animate={{ scale: 1.75, opacity: 0 }}
          transition={{ duration: 0.62, ease: 'easeOut' }}
        />
      </svg>
    );
  }

  if (defId.startsWith('celesa_') || defId.startsWith('summon_')) {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.circle
          cx="180"
          cy="210"
          r="84"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeDasharray="14 8"
          initial={{ scale: 0.4, rotate: 0, opacity: 0.95 }}
          animate={{ scale: 1.75, rotate: isRight ? -110 : 110, opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
        {[145, 205, 265].map((y, idx) => (
          <motion.line
            key={y}
            x1={isRight ? 335 : 25}
            y1={y}
            x2={isRight ? 25 : 335}
            y2={y + (idx - 1) * 26}
            stroke={idx === 1 ? '#FEF3C7' : '#EF4444'}
            strokeWidth={idx === 1 ? '6' : '4'}
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 1 }}
            animate={{ pathLength: 1, opacity: [1, 0.85, 0] }}
            transition={{ duration: 0.36, delay: idx * 0.06, ease: 'easeOut' }}
          />
        ))}
      </svg>
    );
  }

  if (defId.startsWith('ine_')) {
    const isStar = defId === 'ine_starbreaker' || defId === 'ine_uppercut';
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.line
          x1={isRight ? 340 : 20}
          y1={isStar ? 360 : 230}
          x2={isRight ? 20 : 340}
          y2={isStar ? 95 : 195}
          stroke="#38BDF8"
          strokeWidth={isStar ? '14' : '10'}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.95 }}
          animate={{ pathLength: 1, opacity: [1, 0.85, 0] }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.line
          x1={isRight ? 340 : 20}
          y1={isStar ? 360 : 230}
          x2={isRight ? 20 : 340}
          y2={isStar ? 95 : 195}
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: [1, 1, 0] }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        />
        {isStar && (
          <motion.circle
            cx="180"
            cy="210"
            r="68"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="3.5"
            strokeDasharray="10 6"
            initial={{ scale: 0.35, opacity: 1 }}
            animate={{ scale: 1.85, opacity: 0 }}
            transition={{ duration: 0.56, ease: 'easeOut' }}
          />
        )}
      </svg>
    );
  }

  if (defId.startsWith('shulk_') || defId.startsWith('yuy_')) {
    return (
      <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
        <motion.circle
          cx="180"
          cy="210"
          r="76"
          fill="none"
          stroke={accentGlow}
          strokeWidth="5"
          initial={{ scale: 0.35, opacity: 1 }}
          animate={{ scale: 1.85, opacity: 0 }}
          transition={{ duration: 0.62, ease: 'easeOut' }}
        />
        <motion.circle
          cx="180"
          cy="210"
          r="48"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeDasharray="10 6"
          initial={{ scale: 1.4, rotate: 0, opacity: 0.9 }}
          animate={{ scale: 0.7, rotate: 160, opacity: 0 }}
          transition={{ duration: 0.56, ease: 'easeOut' }}
        />
      </svg>
    );
  }

  // Default radiant strike / guard ring
  return (
    <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
      <motion.circle
        cx="180"
        cy="215"
        r="68"
        fill="none"
        stroke={accentGlow}
        strokeWidth="4"
        initial={{ scale: 0.45, opacity: 0.95 }}
        animate={{ scale: 1.75, opacity: 0 }}
        transition={{ duration: 0.58, ease: 'easeOut' }}
      />
      <motion.line
        x1={isRight ? 330 : 30}
        y1="110"
        x2={isRight ? 30 : 330}
        y2="340"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0.95 }}
        animate={{ pathLength: 1, opacity: 0 }}
        transition={{ duration: 0.42, ease: 'easeOut' }}
      />
    </svg>
  );
}

function getPortraitMotionProps(
  motionStyle: ActionMotionStyle,
  isRight: boolean,
  baseZoom: number,
  reducedMotion: boolean
) {
  if (reducedMotion) {
    return {
      initial: { opacity: 0, scale: baseZoom },
      animate: { opacity: 1, scale: baseZoom },
      transition: { duration: 0.2 },
    };
  }
  const dir = isRight ? -1 : 1;
  switch (motionStyle) {
    case 'slashLunge':
      return {
        initial: { x: -dir * 42, scale: baseZoom * 1.14, rotate: -dir * 3 },
        animate: { x: [null, dir * 10, 0], scale: baseZoom, rotate: 0 },
        transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'overheadSlam':
      return {
        initial: { y: -38, scale: baseZoom * 1.16 },
        animate: { y: [null, 10, 0], scale: baseZoom },
        transition: { duration: 0.46, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'quickDraw':
      return {
        initial: { x: dir * 24, scale: baseZoom * 1.12, rotate: dir * 2.5 },
        animate: { x: [null, -dir * 12, 0], scale: baseZoom, rotate: 0 },
        transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'guardHold':
      return {
        initial: { scale: baseZoom * 1.1 },
        animate: { scale: baseZoom },
        transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'mysticRise':
      return {
        initial: { y: 32, scale: baseZoom * 1.06 },
        animate: { y: 0, scale: baseZoom * 1.02 },
        transition: { duration: 0.56, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'phantomBlink':
      return {
        initial: { x: -dir * 48, opacity: 0.3, scale: baseZoom * 1.12 },
        animate: { x: [null, dir * 14, 0], opacity: [0.3, 1, 0.72, 1], scale: baseZoom },
        transition: { duration: 0.44, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'waveSweep':
      return {
        initial: { x: -dir * 28, y: 16, scale: baseZoom * 1.1, rotate: -dir * 2 },
        animate: { x: 0, y: 0, scale: baseZoom, rotate: 0 },
        transition: { duration: 0.52, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'cursePulse':
      return {
        initial: { scale: baseZoom * 1.18, opacity: 0.55 },
        animate: { scale: [baseZoom * 1.18, baseZoom * 0.99, baseZoom * 1.04], opacity: 1 },
        transition: { duration: 0.54, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'breezeBloom':
      return {
        initial: { y: 20, scale: baseZoom * 1.08 },
        animate: { y: 0, scale: baseZoom },
        transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] as const },
      };
  }
}

const SideCutInPanel: React.FC<{
  cutIn: ActiveCutIn;
  isDual?: boolean;
  speedMultiplier?: 1 | 2;
}> = ({
  cutIn,
  isDual = false,
  speedMultiplier = 1,
}) => {
  const reducedMotion = useReducedMotion() ?? false;
  const isRight = cutIn.side === 'right';
  const pose = getActionPortraitConfig(
    cutIn.charId,
    cutIn.card.defId,
    cutIn.stance,
    cutIn.portraitUrl
  );
  const [imgSrc, setImgSrc] = useState<string>(pose.imageUrl);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  const portraitMotion = getPortraitMotionProps(
    pose.motionStyle,
    isRight,
    pose.zoomScale ?? 1.03,
    reducedMotion
  );

  // Subtle fighting-game parallelogram silhouette balanced for center-stage presentation
  const clipPath = isRight
    ? 'polygon(0% 0%, 95% 0%, 100% 100%, 5% 100%)'
    : 'polygon(5% 0%, 100% 0%, 95% 100%, 0% 100%)';

  return (
    <motion.div
      key={cutIn.id}
      initial={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, x: isRight ? 76 : -76, scale: 0.92 }
      }
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, x: isRight ? -44 : 44, scale: 0.95 }
      }
      transition={{ duration: speedMultiplier === 2 ? 0.12 : 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={`pointer-events-none relative shrink-0 ${
        isDual
          ? 'w-[min(236px,45vw)] sm:w-[272px] lg:w-[304px]'
          : 'w-[min(264px,82vw)] sm:w-[292px] lg:w-[324px]'
      } h-[240px] sm:h-[316px] lg:h-[368px] max-h-full`}
    >
      {/* Ambient outer rim glow */}
      <div
        className="absolute inset-0 blur-xl opacity-55"
        style={{
          clipPath,
          background: `radial-gradient(circle at 50% 45%, ${pose.accentGlow}, transparent 75%)`,
        }}
      />

      {/* Main clipped centered portrait card */}
      <div
        className="relative w-full h-full overflow-hidden bg-[#090C12] shadow-[0_24px_64px_rgba(0,0,0,0.88)]"
        style={{
          clipPath,
          boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.14)`,
        }}
      >
        {/* Dynamic Action-Pose Portrait Illustration */}
        <motion.div
          initial={portraitMotion.initial}
          animate={portraitMotion.animate}
          transition={portraitMotion.transition}
          className="absolute inset-0"
        >
          {!imgFailed ? (
            <img
              src={imgSrc}
              alt={`${cutIn.playerName} ${cutIn.card.name} 動作立繪`}
              referrerPolicy="no-referrer"
              onError={() => {
                if (imgSrc !== cutIn.portraitUrl) {
                  setImgSrc(cutIn.portraitUrl);
                } else {
                  setImgFailed(true);
                }
              }}
              className={`w-full h-full object-cover ${isRight ? '-scale-x-100' : ''}`}
              style={{ objectPosition: pose.focalPoint }}
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                background: `linear-gradient(155deg, ${pose.accentGlow}44 0%, #0B0E14 75%)`,
              }}
            >
              <span className="font-display text-4xl font-black text-[#F4F1EA]/80">
                {cutIn.playerName}
              </span>
            </div>
          )}
        </motion.div>

        {/* Soft edge tint blending into screen edge */}
        <div
          className="absolute inset-0"
          style={{
            background: isRight
              ? `linear-gradient(270deg, ${pose.accentGlow}28 0%, transparent 45%, rgba(8,11,16,0.55) 100%)`
              : `linear-gradient(90deg, ${pose.accentGlow}28 0%, transparent 45%, rgba(8,11,16,0.55) 100%)`,
          }}
        />

        {/* Move-specific SVG VFX choreography */}
        {!reducedMotion && renderVerticalMoveVfx(cutIn.card.defId, isRight, pose.accentGlow)}

        {/* Top subtle accent border line */}
        <div
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{
            background: isRight
              ? `linear-gradient(270deg, ${pose.accentGlow}, #D4A853, transparent)`
              : `linear-gradient(90deg, ${pose.accentGlow}, #D4A853, transparent)`,
          }}
        />

        {/* Bottom measured contrast scrim + crisp typography */}
        <div
          className={`absolute inset-x-0 bottom-0 pt-16 sm:pt-20 pb-3.5 sm:pb-4 px-5 sm:px-6 flex flex-col justify-end bg-gradient-to-t from-[#07090E]/96 via-[#07090E]/82 to-transparent ${
            isRight ? 'items-end text-right pl-7' : 'items-start text-left pr-7'
          }`}
        >
          {/* Unboxed clean metadata line (Zero-Pill Discipline) */}
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#F5C563] mb-1">
            <span>{isRight ? '右方' : '左方'}</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span className="text-[#F4F1EA]">{cutIn.playerName}</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span style={{ color: pose.accentGlow }}>{pose.poseLabel}</span>
          </div>

          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.05 }}
            className="font-display font-black text-2xl sm:text-[26px] leading-tight text-[#F4F1EA] tracking-tight drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]"
          >
            {cutIn.card.name}
          </motion.div>

          <p className="mt-1 text-xs leading-snug text-[#CBD5E1] line-clamp-2 max-w-[240px]">
            {cutIn.subtitle}
          </p>
        </div>

        {/* Bottom crisp accent line */}
        <div
          className="absolute bottom-0 inset-x-0 h-[3px]"
          style={{
            background: isRight
              ? `linear-gradient(270deg, ${pose.accentGlow}, #D4A853, transparent)`
              : `linear-gradient(90deg, ${pose.accentGlow}, #D4A853, transparent)`,
          }}
        />
      </div>
    </motion.div>
  );
};

export const ActionCutInOverlay: React.FC<ActionCutInOverlayProps> = ({
  leftCutIn,
  rightCutIn,
  speedMultiplier = 1,
}) => {
  const reducedMotion = useReducedMotion() ?? false;
  return (
    <>
      {/* Attack / Ultimate cross-arena slash trajectory flash */}
      {!reducedMotion && (
        <AnimatePresence>
          {leftCutIn && (
            <React.Fragment key={`arc-l-${leftCutIn.id}`}>
              {renderArenaSlashArc(leftCutIn)}
            </React.Fragment>
          )}
          {rightCutIn && (
            <React.Fragment key={`arc-r-${rightCutIn.id}`}>
              {renderArenaSlashArc(rightCutIn)}
            </React.Fragment>
          )}
        </AnimatePresence>
      )}

      {/* Centered Arena Action Portrait Cut-In (positioned above hand panels) */}
      <div className="pointer-events-none fixed inset-x-0 top-14 sm:top-16 bottom-[265px] sm:bottom-[308px] z-40 flex items-center justify-center gap-3 sm:gap-5 px-3">
        <AnimatePresence mode="wait">
          {leftCutIn && (
            <SideCutInPanel
              key={leftCutIn.id}
              cutIn={leftCutIn}
              isDual={Boolean(rightCutIn)}
              speedMultiplier={speedMultiplier}
            />
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {rightCutIn && (
            <SideCutInPanel
              key={rightCutIn.id}
              cutIn={rightCutIn}
              isDual={Boolean(leftCutIn)}
              speedMultiplier={speedMultiplier}
            />
          )}
        </AnimatePresence>
      </div>
    </>
  );
};
