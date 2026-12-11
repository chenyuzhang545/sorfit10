import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { isFighterAlive } from '../engine/combatEngine';
import { PlayerSide, PlayerState } from '../types/game';
import type { FighterCombatVfx } from './FighterStageCard';

export type FighterEmotionKind =
  | 'massiveDamage'
  | 'parry'
  | 'debuffBurst'
  | 'healBurst'
  | 'stunned'
  | 'criticalHp'
  | 'debuffed'
  | 'empowered';

export interface ResolvedEmotion {
  kind: FighterEmotionKind;
  key: string;
  label: string;
  shortMark: string;
  borderColor: string;
  glowColor: string;
  bgGradient: string;
  markBg: string;
  markText: string;
}

export function hasActiveNegativeStatus(player: PlayerState): boolean {
  if (
    player.bleedStacks > 0 ||
    player.poisonStacks > 0 ||
    player.karmaCurseVulnStacks > 0 ||
    player.karmaAttackCurseActive
  ) {
    return true;
  }
  return player.timedModifiers.some(
    (m) =>
      m.type === 'wet' ||
      m.type === 'heal_reduction' ||
      m.type === 'speed_debuff' ||
      m.type === 'demon_grasp'
  );
}

export function hasActiveEmpoweredState(player: PlayerState): boolean {
  if (
    player.weigoStacks > 0 ||
    player.shulkSlashBoostActive ||
    player.shulkDoubleSpeedActive ||
    player.karmaBloodDebtBonus > 0 ||
    player.karmaBoneAtkStacks > 0
  ) {
    return true;
  }
  return player.timedModifiers.some(
    (m) =>
      m.type === 'karma_descent' ||
      m.type === 'manas_breeze' ||
      m.type === 'debuff_immunity' ||
      m.type === 'heal_boost' ||
      m.type === 'manas_vitality' ||
      m.type === 'barrier'
  );
}

export function resolveFighterEmotion(
  player: PlayerState,
  combatVfx?: FighterCombatVfx
): ResolvedEmotion | null {
  if (!isFighterAlive(player)) return null;

  // 1. Reactive burst: dealt massive damage
  if (combatVfx && combatVfx.massiveDealSeq > 0) {
    return {
      kind: 'massiveDamage',
      key: `massive-${combatVfx.massiveDealSeq}`,
      label: `${player.name}：勢如破竹（造成巨大傷害）`,
      shortMark: '燃',
      borderColor: '#F59E0B',
      glowColor: 'rgba(245, 158, 11, 0.55)',
      bgGradient: 'linear-gradient(145deg, #2A120A 0%, #150A0A 100%)',
      markBg: '#DC2626',
      markText: '#FEF3C7',
    };
  }

  // 2. Reactive burst: parried / dodged attack
  if (combatVfx && combatVfx.parrySeq > 0) {
    return {
      kind: 'parry',
      key: `parry-${combatVfx.parrySeq}`,
      label: `${player.name}：從容看破（格檔／閃避）`,
      shortMark: '破',
      borderColor: '#38BDF8',
      glowColor: 'rgba(56, 189, 248, 0.5)',
      bgGradient: 'linear-gradient(145deg, #0A1E33 0%, #09131F 100%)',
      markBg: '#0284C7',
      markText: '#E0F2FE',
    };
  }

  // 3. Reactive burst: newly inflicted with debuff / speed-down
  if (combatVfx && (combatVfx.debuffSeq > 0 || combatVfx.speedDownSeq > 0)) {
    const seq = Math.max(combatVfx.debuffSeq, combatVfx.speedDownSeq);
    return {
      kind: 'debuffBurst',
      key: `debuff-burst-${seq}`,
      label: `${player.name}：陷入負面狀態`,
      shortMark: '厄',
      borderColor: '#A855F7',
      glowColor: 'rgba(168, 85, 247, 0.52)',
      bgGradient: 'linear-gradient(145deg, #220F38 0%, #110A1C 100%)',
      markBg: '#7E22CE',
      markText: '#F3E8FF',
    };
  }

  // 4. Reactive burst: healed HP
  if (combatVfx && combatVfx.healSeq > 0) {
    return {
      kind: 'healBurst',
      key: `heal-${combatVfx.healSeq}`,
      label: `${player.name}：氣血回復`,
      shortMark: '癒',
      borderColor: '#34D399',
      glowColor: 'rgba(52, 211, 153, 0.48)',
      bgGradient: 'linear-gradient(145deg, #09261E 0%, #091412 100%)',
      markBg: '#059669',
      markText: '#D1FAE5',
    };
  }

  // 5. Persistent: stunned
  if (player.stunSkipActions > 0) {
    return {
      kind: 'stunned',
      key: 'stunned',
      label: `${player.name}：暈眩失神`,
      shortMark: '眩',
      borderColor: '#FBBF24',
      glowColor: 'rgba(251, 191, 36, 0.42)',
      bgGradient: 'linear-gradient(145deg, #261C09 0%, #141009 100%)',
      markBg: '#B45309',
      markText: '#FEF3C7',
    };
  }

  // 6. Persistent: critical low HP (< 30%)
  const hpRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
  if (hpRatio < 0.3) {
    return {
      kind: 'criticalHp',
      key: 'critical-hp',
      label: `${player.name}：生命值低於 30%（瀕危）`,
      shortMark: '危',
      borderColor: '#EF4444',
      glowColor: 'rgba(239, 68, 68, 0.5)',
      bgGradient: 'linear-gradient(145deg, #2C0B10 0%, #16090B 100%)',
      markBg: '#B91C1C',
      markText: '#FEE2E2',
    };
  }

  // 7. Persistent: afflicted with negative statuses (bleed / poison / wet / curse / slow)
  if (hasActiveNegativeStatus(player)) {
    return {
      kind: 'debuffed',
      key: 'debuffed',
      label: `${player.name}：身負負面狀態`,
      shortMark: '鬱',
      borderColor: '#9333EA',
      glowColor: 'rgba(147, 51, 234, 0.4)',
      bgGradient: 'linear-gradient(145deg, #1D0F2E 0%, #100A19 100%)',
      markBg: '#6B21A8',
      markText: '#E9D5FF',
    };
  }

  // 8. Persistent: empowered / battle momentum
  if (hasActiveEmpoweredState(player)) {
    return {
      kind: 'empowered',
      key: 'empowered',
      label: `${player.name}：蓄勢待發（增益強化）`,
      shortMark: '勢',
      borderColor: '#D4A853',
      glowColor: 'rgba(212, 168, 83, 0.42)',
      bgGradient: 'linear-gradient(145deg, #261D0D 0%, #130F09 100%)',
      markBg: '#A16207',
      markText: '#FEF3C7',
    };
  }

  return null;
}

const EmotionSvgArtwork: React.FC<{ kind: FighterEmotionKind; reduced: boolean }> = ({
  kind,
  reduced,
}) => {
  switch (kind) {
    case 'massiveDamage':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Blazing crimson-gold shock burst */}
          <motion.g
            animate={
              reduced
                ? undefined
                : { scale: [0.92, 1.12, 0.96, 1.08, 1], rotate: [-4, 4, -3, 3, 0] }
            }
            transition={{ duration: 0.55, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '18px', originY: '18px' }}
          >
            <path
              d="M18 3 L21.5 11.5 L31 8 L25.5 16.5 L33 21.5 L24 23 L26.5 32 L18 26.5 L9.5 32 L12 23 L3 21.5 L10.5 16.5 L5 8 L14.5 11.5 Z"
              fill="#F59E0B"
              fillOpacity="0.28"
              stroke="#FBBF24"
              strokeWidth="1.4"
              strokeLinejoin="miter"
            />
          </motion.g>
          {/* Fierce manga glaring eyes & battle spark */}
          <path d="M8.5 14 L15.5 17.5 L10 18.5 Z" fill="#FEF3C7" />
          <path d="M27.5 14 L20.5 17.5 L26 18.5 Z" fill="#FEF3C7" />
          <path
            d="M12.5 24 Q18 20.5 23.5 24"
            fill="none"
            stroke="#FCA5A5"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="18" cy="10" r="1.8" fill="#FFFFFF" />
        </svg>
      );

    case 'parry':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Crisp gleaming cross-star samurai glint */}
          <motion.g
            animate={reduced ? undefined : { scale: [0.85, 1.18, 0.95, 1.1, 1], opacity: [0.85, 1, 0.9, 1] }}
            transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '18px', originY: '16px' }}
          >
            <path
              d="M18 4 L20.4 13.6 L30 16 L20.4 18.4 L18 28 L15.6 18.4 L6 16 L15.6 13.6 Z"
              fill="#E0F2FE"
              stroke="#38BDF8"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </motion.g>
          {/* Confident cool smirk */}
          <path
            d="M13 28.5 Q19 29.5 23.5 26"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'debuffBurst':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Vertical gloom lines */}
          <motion.g
            animate={reduced ? undefined : { y: [-1, 1.8, -1] }}
            transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut' }}
          >
            <line x1="9" y1="6" x2="9" y2="15" stroke="#C084FC" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="13" y1="5" x2="13" y2="12" stroke="#A855F7" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="27" y1="6" x2="27" y2="15" stroke="#C084FC" strokeWidth="1.8" strokeLinecap="round" />
          </motion.g>
          {/* Swirling toxic / curse vortex */}
          <motion.path
            d="M18 18 C18 15.2 21.5 15.2 21.5 18 C21.5 21.5 14 21.8 14 17.5 C14 12.6 24.5 12.2 24.5 18.5 C24.5 25 11 25.2 11 18"
            fill="none"
            stroke="#E9D5FF"
            strokeWidth="2.1"
            strokeLinecap="round"
            animate={reduced ? undefined : { rotate: [0, 360] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
            style={{ originX: '18px', originY: '18.5px' }}
          />
          {/* Grimace zigzag */}
          <path
            d="M12 28.5 L15 26.5 L18 28.5 L21 26.5 L24 28.5"
            fill="none"
            stroke="#D8B4FE"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'healBurst':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Relieved happy curved eyes ^ ^ */}
          <path
            d="M9.5 19 Q13 14.5 16.5 19"
            fill="none"
            stroke="#D1FAE5"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M19.5 19 Q23 14.5 26.5 19"
            fill="none"
            stroke="#D1FAE5"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Soft warm smile */}
          <path
            d="M14.5 24 Q18 27.5 21.5 24"
            fill="none"
            stroke="#6EE7B7"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Rising emerald sparkle cross */}
          <motion.g
            animate={reduced ? undefined : { y: [1.5, -2.5, 1.5], opacity: [0.65, 1, 0.65] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d="M27.5 6 L28.5 9 L31.5 10 L28.5 11 L27.5 14 L26.5 11 L23.5 10 L26.5 9 Z"
              fill="#34D399"
            />
            <path
              d="M9 7 L9.7 9 L11.7 9.7 L9.7 10.4 L9 12.4 L8.3 10.4 L6.3 9.7 L8.3 9 Z"
              fill="#A7F3D0"
            />
          </motion.g>
        </svg>
      );

    case 'stunned':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Orbiting dizzy ring & stars */}
          <ellipse
            cx="18"
            cy="12"
            rx="11"
            ry="4.2"
            fill="none"
            stroke="#FBBF24"
            strokeOpacity="0.55"
            strokeWidth="1.4"
            strokeDasharray="3 2.5"
          />
          <motion.g
            animate={reduced ? undefined : { rotate: [0, 360] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
            style={{ originX: '18px', originY: '12px' }}
          >
            <path
              d="M8.5 8 L9.6 10.6 L12.4 11 L10.2 12.8 L10.8 15.5 L8.5 14.1 L6.2 15.5 L6.8 12.8 L4.6 11 L7.4 10.6 Z"
              fill="#FDE68A"
            />
            <path
              d="M27.5 8.5 L28.4 10.6 L30.7 10.9 L29 12.4 L29.4 14.6 L27.5 13.5 L25.6 14.6 L26 12.4 L24.3 10.9 L26.6 10.6 Z"
              fill="#F59E0B"
            />
          </motion.g>
          {/* Dizzy X eyes */}
          <path d="M11 21 L15.5 25.5 M15.5 21 L11 25.5" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
          <path d="M20.5 21 L25 25.5 M25 21 L20.5 25.5" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'criticalHp':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Pulsing urgent exclamation mark */}
          <motion.g
            animate={reduced ? undefined : { scale: [1, 1.14, 1], y: [0, -1, 0] }}
            transition={{ duration: 0.72, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '14px', originY: '18px' }}
          >
            <path
              d="M12.2 7.5 L16.2 7.5 L15.4 20.5 L13 20.5 Z"
              fill="#FCA5A5"
              stroke="#EF4444"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <circle cx="14.2" cy="25.5" r="2.2" fill="#FEE2E2" />
          </motion.g>
          {/* Trembling anime sweatdrop */}
          <motion.path
            d="M25 9.5 C25 9.5 30 16.2 30 19.8 C30 22.7 27.8 25 25 25 C22.2 25 20 22.7 20 19.8 C20 16.2 25 9.5 25 9.5 Z"
            fill="#38BDF8"
            fillOpacity="0.9"
            stroke="#E0F2FE"
            strokeWidth="1.2"
            animate={reduced ? undefined : { y: [0, 2.2, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
          />
          <path d="M23.5 18.5 Q24.2 21 25.8 21.8" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'debuffed':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Gloomy forehead shadow stripes */}
          <line x1="9" y1="6.5" x2="9" y2="14.5" stroke="#A855F7" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="13" y1="6.5" x2="13" y2="12.5" stroke="#C084FC" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="23" y1="6.5" x2="23" y2="12.5" stroke="#C084FC" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="27" y1="6.5" x2="27" y2="14.5" stroke="#A855F7" strokeWidth="1.8" strokeLinecap="round" />
          {/* Heavy brooding swirl */}
          <motion.path
            d="M18 19.5 C18 17.2 21 17.2 21 19.5 C21 22.2 15 22.4 15 19.2 C15 15.2 23.2 15 23.2 19.8 C23.2 24.8 12.8 25 12.8 19.5"
            fill="none"
            stroke="#D8B4FE"
            strokeWidth="2"
            strokeLinecap="round"
            animate={reduced ? undefined : { rotate: [0, -18, 0, 18, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '18px', originY: '20px' }}
          />
        </svg>
      );

    case 'empowered':
      return (
        <svg viewBox="0 0 36 36" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Rising golden battle flame */}
          <motion.path
            d="M18 5.5 C21.5 11 26.5 14 26.5 21 C26.5 26 22.8 29.5 18 29.5 C13.2 29.5 9.5 26 9.5 21 C9.5 16.5 12.2 13.8 14 12 C13.8 15 15.3 16.3 15.8 16.5 C15.2 12.5 16.4 8.5 18 5.5 Z"
            fill="#F59E0B"
            fillOpacity="0.35"
            stroke="#FBBF24"
            strokeWidth="1.8"
            strokeLinejoin="round"
            animate={reduced ? undefined : { scaleY: [0.94, 1.08, 0.96], y: [0, -1, 0] }}
            transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '18px', originY: '28px' }}
          />
          <path
            d="M18 15 C20.2 18.2 21.8 20.2 21.8 23.2 C21.8 25.5 20.1 27.2 18 27.2 C15.9 27.2 14.2 25.5 14.2 23.2 C14.2 20.2 15.8 18.2 18 15 Z"
            fill="#FEF3C7"
          />
        </svg>
      );
  }
};

interface FighterEmotionBadgeProps {
  player: PlayerState;
  combatVfx?: FighterCombatVfx;
  side: PlayerSide;
  size?: 'sm' | 'md';
  className?: string;
}

export const FighterEmotionBadge: React.FC<FighterEmotionBadgeProps> = ({
  player,
  combatVfx,
  side,
  size = 'sm',
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const emotion = resolveFighterEmotion(player, combatVfx);

  const isBurst =
    emotion?.kind === 'massiveDamage' ||
    emotion?.kind === 'parry' ||
    emotion?.kind === 'debuffBurst' ||
    emotion?.kind === 'healBurst';

  const dimClass = size === 'md' ? 'w-9 h-9 p-1' : 'w-7 h-7 p-0.5';
  const markSizeClass =
    size === 'md'
      ? 'text-[9px] leading-none px-1 py-0.5 -bottom-1.5'
      : 'text-[8px] leading-none px-1 py-[1px] -bottom-1';

  return (
    <AnimatePresence mode="wait">
      {emotion && (
        <motion.div
          key={emotion.key}
          role="img"
          title={emotion.label}
          aria-label={emotion.label}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  scale: isBurst ? 0.35 : 0.65,
                  y: 6,
                }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : {
                  opacity: 1,
                  scale: isBurst ? [1.18, 0.96, 1] : 1,
                  y:
                    emotion.kind === 'criticalHp'
                      ? [0, -1.5, 0]
                      : emotion.kind === 'debuffed'
                        ? [0, 1.5, 0]
                        : 0,
                }
          }
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: -4 }}
          transition={
            isBurst
              ? { duration: 0.28, ease: 'easeOut' }
              : emotion.kind === 'criticalHp' || emotion.kind === 'debuffed'
                ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.22, ease: 'easeOut' }
          }
          className={`pointer-events-auto select-none relative flex items-center justify-center rounded-xl border-[1.5px] ${dimClass} ${className}`}
          style={{
            background: emotion.bgGradient,
            borderColor: emotion.borderColor,
            boxShadow: `0 4px 12px rgba(0, 0, 0, 0.62), 0 0 12px ${emotion.glowColor}`,
          }}
        >
          {/* Speech/thought bubble pointer tail aimed toward character head */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-1 w-2 h-2 rotate-45 border-r-[1.5px] border-b-[1.5px] ${
              side === 'left' ? 'left-1.5' : 'right-1.5'
            }`}
            style={{
              backgroundColor: '#130D14',
              borderColor: emotion.borderColor,
            }}
          />

          <div className="relative z-10 w-full h-full flex items-center justify-center">
            <EmotionSvgArtwork kind={emotion.kind} reduced={prefersReducedMotion} />
          </div>

          {/* Crisp 1-character Japanese/Chinese mood stamp for non-color readability */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute z-20 font-display font-black rounded-sm border border-black/50 shadow-sm ${markSizeClass} ${
              side === 'left' ? '-right-1' : '-left-1'
            }`}
            style={{
              backgroundColor: emotion.markBg,
              color: emotion.markText,
            }}
          >
            {emotion.shortMark}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
