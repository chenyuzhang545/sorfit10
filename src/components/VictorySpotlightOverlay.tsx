import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, RotateCcw, Swords, Trophy } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import {
  resolveVictoryAttributeTheme,
  type VictoryAttributeFamily,
  type VictoryParticleKind,
} from '../data/victorySpotlightThemes';
import { isFighterAlive } from '../engine/combatEngine';
import type { BattleFormat, PlayerSide, PlayerState } from '../types/game';

interface VictorySpotlightOverlayProps {
  winnerSide: 'left' | 'right';
  winnerFighter: PlayerState;
  teammateFighter?: PlayerState | null;
  format: BattleFormat;
  round: number;
  isOnline: boolean;
  yourSide?: PlayerSide;
  isAdventure: boolean;
  speedMultiplier?: 1 | 2;
  onContinueToSummary: () => void;
  onQuickRematch?: () => void;
  onFinishAdventureStage?: () => void;
  adventureFinishLabel?: string;
}

interface SpotlightParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
  color: string;
}

const EASE_CINEMATIC: [number, number, number, number] = [0.22, 1, 0.36, 1];

function createParticles(
  width: number,
  height: number,
  kind: VictoryParticleKind,
  primary: string,
  secondary: string,
  count: number
): SpotlightParticle[] {
  const out: SpotlightParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const isUpward =
      kind === 'ember' || kind === 'spark' || kind === 'droplet' || kind === 'wisp' || kind === 'ray';
    const baseSpeedY = isUpward
      ? -(0.45 + Math.random() * 1.15)
      : kind === 'leaf' || kind === 'petal'
        ? 0.45 + Math.random() * 0.9
        : (Math.random() - 0.5) * 0.45;
    const baseSpeedX =
      kind === 'sand'
        ? 0.7 + Math.random() * 1.1
        : kind === 'leaf' || kind === 'petal'
          ? 0.25 + Math.random() * 0.55
          : (Math.random() - 0.5) * 0.5;
    out.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: baseSpeedX,
      vy: baseSpeedY,
      size:
        kind === 'leaf' || kind === 'petal'
          ? 4 + Math.random() * 5.5
          : kind === 'ray' || kind === 'star'
            ? 2.2 + Math.random() * 3.8
            : 1.8 + Math.random() * 3.6,
      alpha: 0.28 + Math.random() * 0.62,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.035,
      color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? secondary : primary,
    });
  }
  return out;
}

function drawSpotlightParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: SpotlightParticle[],
  kind: VictoryParticleKind,
  timeSec: number,
  animate: boolean
) {
  ctx.clearRect(0, 0, width, height);

  for (const p of particles) {
    if (animate) {
      p.x += p.vx + Math.sin(timeSec * 1.4 + p.phase) * 0.28;
      p.y += p.vy;
      p.rotation += p.rotSpeed;

      if (p.y < -20) {
        p.y = height + 16;
        p.x = Math.random() * width;
      } else if (p.y > height + 20) {
        p.y = -16;
        p.x = Math.random() * width;
      }
      if (p.x < -20) {
        p.x = width + 16;
      } else if (p.x > width + 20) {
        p.x = -16;
      }
    }

    const flicker = 0.65 + 0.35 * Math.sin(timeSec * 2.6 + p.phase);
    ctx.save();
    ctx.globalAlpha = Math.max(0.1, Math.min(0.95, p.alpha * flicker));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;

    switch (kind) {
      case 'leaf':
      case 'petal': {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'star':
      case 'prism': {
        const r = p.size * 1.35;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.32, -r * 0.32);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * 0.32, r * 0.32);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.32, r * 0.32);
        ctx.lineTo(-r, 0);
        ctx.lineTo(-r * 0.32, -r * 0.32);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'spark': {
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-p.size * 1.5, 0);
        ctx.lineTo(p.size * 1.5, 0);
        ctx.stroke();
        break;
      }
      case 'droplet': {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha *= 0.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 1.7, 0, Math.PI * 2);
        ctx.lineWidth = 0.8;
        ctx.stroke();
        break;
      }
      default: {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }
}

const AttributeHaloCrest: React.FC<{
  family: VictoryAttributeFamily;
  primaryColor: string;
  secondaryColor: string;
  reducedMotion: boolean;
}> = ({ family, primaryColor, secondaryColor, reducedMotion }) => {
  return (
    <motion.div
      aria-hidden="true"
      initial={reducedMotion ? { opacity: 0.45 } : { opacity: 0, scale: 0.78, rotate: -12 }}
      animate={
        reducedMotion
          ? { opacity: 0.45 }
          : { opacity: 0.56, scale: 1, rotate: 0 }
      }
      transition={{ duration: 0.7, ease: EASE_CINEMATIC }}
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <motion.svg
        viewBox="0 0 420 420"
        className="w-[460px] h-[460px] sm:w-[620px] sm:h-[620px] max-w-[92vw] max-h-[92vh]"
        animate={
          reducedMotion
            ? undefined
            : {
                rotate: family === 'chrono' || family === 'holy' || family === 'prism' ? 360 : 12,
                scale: [1, 1.035, 1],
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                rotate: {
                  duration: family === 'chrono' || family === 'holy' || family === 'prism' ? 34 : 14,
                  repeat: Infinity,
                  repeatType: family === 'chrono' || family === 'holy' || family === 'prism' ? 'loop' : 'reverse',
                  ease: 'linear',
                },
                scale: {
                  duration: 5.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                },
              }
        }
      >
        <defs>
          <radialGradient id="victory-crest-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.34" />
            <stop offset="55%" stopColor={primaryColor} stopOpacity="0.14" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="210" cy="210" r="196" fill="url(#victory-crest-glow)" />
        <circle
          cx="210"
          cy="210"
          r="176"
          fill="none"
          stroke={primaryColor}
          strokeOpacity="0.36"
          strokeWidth="1.2"
          strokeDasharray={family === 'chrono' ? '6 8' : family === 'steel' ? '18 10' : undefined}
        />
        <circle
          cx="210"
          cy="210"
          r="146"
          fill="none"
          stroke={secondaryColor}
          strokeOpacity="0.28"
          strokeWidth="1"
          strokeDasharray="3 11"
        />

        {(family === 'flame' || family === 'hellfire' || family === 'sunset') && (
          <>
            <polygon
              points="210,18 232,172 386,210 232,248 210,402 188,248 34,210 188,172"
              fill="none"
              stroke={secondaryColor}
              strokeOpacity="0.32"
              strokeWidth="1.2"
            />
            <polygon
              points="210,56 364,210 210,364 56,210"
              fill="none"
              stroke={primaryColor}
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
          </>
        )}

        {(family === 'holy' || family === 'lunar' || family === 'chrono' || family === 'prism') && (
          <>
            <polygon
              points="210,36 360,296 60,296"
              fill="none"
              stroke={primaryColor}
              strokeOpacity="0.32"
              strokeWidth="1.2"
            />
            <polygon
              points="210,384 60,124 360,124"
              fill="none"
              stroke={secondaryColor}
              strokeOpacity="0.28"
              strokeWidth="1.2"
            />
          </>
        )}

        {(family === 'water' || family === 'nature' || family === 'ether') && (
          <>
            <ellipse
              cx="210"
              cy="210"
              rx="186"
              ry="118"
              fill="none"
              stroke={secondaryColor}
              strokeOpacity="0.3"
              strokeWidth="1.1"
              transform="rotate(-24 210 210)"
            />
            <ellipse
              cx="210"
              cy="210"
              rx="186"
              ry="118"
              fill="none"
              stroke={primaryColor}
              strokeOpacity="0.32"
              strokeWidth="1.1"
              transform="rotate(24 210 210)"
            />
          </>
        )}

        {(family === 'steel' || family === 'shadow') && (
          <>
            <polygon
              points="210,32 364,121 364,299 210,388 56,299 56,121"
              fill="none"
              stroke={primaryColor}
              strokeOpacity="0.38"
              strokeWidth="1.3"
            />
            <polygon
              points="210,70 331,140 331,280 210,350 89,280 89,140"
              fill="none"
              stroke={secondaryColor}
              strokeOpacity="0.26"
              strokeWidth="1"
            />
          </>
        )}
      </motion.svg>
    </motion.div>
  );
};

export const VictorySpotlightOverlay: React.FC<VictorySpotlightOverlayProps> = ({
  winnerSide,
  winnerFighter,
  teammateFighter,
  format,
  round,
  isOnline,
  yourSide,
  isAdventure,
  speedMultiplier = 1,
  onContinueToSummary,
  onQuickRematch,
  onFinishAdventureStage,
  adventureFinishLabel,
}) => {
  const reducedMotion = useReducedMotion() ?? false;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const charDef = CHARACTERS[winnerFighter.charId];
  const theme = useMemo(
    () => resolveVictoryAttributeTheme(winnerFighter.charId, winnerFighter.stance),
    [winnerFighter.charId, winnerFighter.stance]
  );

  const victoryQuote = charDef.battleIntro;

  const sideHeadline = useMemo(() => {
    if (isOnline && yourSide) {
      if (winnerSide === yourSide) {
        return format === '1v1' ? '己方獲勝' : '我方小隊獲勝';
      }
      return format === '1v1' ? '對手獲勝' : '敵方小隊獲勝';
    }
    if (winnerSide === 'left') {
      return format === '1v1' ? '左方勝利' : '左方小隊勝利';
    }
    return format === '1v1' ? '右方勝利' : '右方小隊勝利';
  }, [isOnline, yourSide, winnerSide, format]);

  const remainHpLabel = isFighterAlive(winnerFighter)
    ? `${winnerFighter.hp}${winnerFighter.charId === 'nitona' ? '%' : ''}`
    : '0';

  // Keyboard navigation to continue cleanly
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinueToSummary();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onContinueToSummary]);

  // Attribute-themed Canvas floating particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: SpotlightParticle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 640 ? 28 : 48;
      particles = createParticles(
        width,
        height,
        theme.particleKind,
        theme.primaryColor,
        theme.secondaryColor,
        count
      );
    };

    resize();
    window.addEventListener('resize', resize);

    if (reducedMotion) {
      drawSpotlightParticles(ctx, width, height, particles, theme.particleKind, 0, false);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const startTime = performance.now();
    const renderLoop = (now: number) => {
      const elapsedSec = ((now - startTime) / 1000) * speedMultiplier;
      drawSpotlightParticles(ctx, width, height, particles, theme.particleKind, elapsedSec, true);
      rafId = window.requestAnimationFrame(renderLoop);
    };
    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    theme.particleKind,
    theme.primaryColor,
    theme.secondaryColor,
    reducedMotion,
    speedMultiplier,
  ]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${winnerFighter.name} 勝利特寫`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.16 : 0.34, ease: EASE_CINEMATIC }}
      onClick={onContinueToSummary}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#04060B]/82 backdrop-blur-md p-3 sm:p-6 phone-landscape:p-3"
    >
      {/* Attribute Background Light Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{ background: theme.backdropGradient }}
      />

      {/* Attribute Volumetric Light Shafts */}
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? { opacity: 0.7 } : { opacity: 0, x: '-8%' }}
        animate={
          reducedMotion
            ? { opacity: 0.7 }
            : { opacity: [0.55, 0.85, 0.55], x: ['-4%', '4%', '-4%'] }
        }
        transition={
          reducedMotion
            ? { duration: 0.2 }
            : {
                opacity: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
                x: { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        className="pointer-events-none fixed inset-0"
        style={{ background: theme.beamGradient }}
      />

      {/* Floor Shadow & Rim Reflection Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 translate-y-[26%] w-[min(92vw,760px)] h-[240px] blur-2xl"
        style={{ background: theme.floorShadowGradient }}
      />

      {/* Attribute Rotating Geometric Halo Crest */}
      <AttributeHaloCrest
        family={theme.family}
        primaryColor={theme.primaryColor}
        secondaryColor={theme.secondaryColor}
        reducedMotion={reducedMotion}
      />

      {/* Attribute Floating Particles Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full"
      />

      {/* Main Close-Up Victory Showcase Card */}
      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88, y: 24 }}
        animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
        transition={{
          duration: reducedMotion ? 0.16 : 0.48 / speedMultiplier,
          ease: EASE_CINEMATIC,
        }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[460px] phone-landscape:max-w-[680px] max-h-[92dvh] flex flex-col phone-landscape:flex-row rounded-2xl bg-[#0B0F17]/95 overflow-hidden"
        style={{
          border: `1px solid ${theme.primaryColor}66`,
          boxShadow: `0 28px 80px -16px rgba(0,0,0,0.88), 0 0 48px -10px ${theme.rimGlowColor}`,
        }}
      >
        {/* Close-Up Portrait Frame */}
        <div className="relative w-full phone-landscape:w-[44%] h-[250px] sm:h-[300px] phone-landscape:h-auto phone-landscape:min-h-[260px] overflow-hidden shrink-0 bg-[#0D131F]">
          {!imgFailed && winnerFighter.portraitUrl ? (
            <motion.img
              src={winnerFighter.portraitUrl}
              alt={`${winnerFighter.name} 勝利特寫立繪`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              initial={reducedMotion ? { scale: 1.03 } : { scale: 1.16, y: 8 }}
              animate={reducedMotion ? { scale: 1.03 } : { scale: 1.03, y: 0 }}
              transition={{
                duration: reducedMotion ? 0.2 : 2.6 / speedMultiplier,
                ease: EASE_CINEMATIC,
              }}
              className={`w-full h-full object-cover object-[50%_18%] ${
                winnerSide === 'right' ? '-scale-x-100' : ''
              }`}
            />
          ) : (
            <div
              className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center"
              style={{ background: theme.backdropGradient }}
            >
              <Swords className="w-9 h-9" style={{ color: theme.secondaryColor }} aria-hidden="true" />
              <span className="font-display text-2xl font-black text-[#F8FAFC]">
                {winnerFighter.name}
              </span>
            </div>
          )}

          {/* Measured Portrait Contrast Scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/25 to-transparent phone-landscape:bg-gradient-to-r phone-landscape:from-transparent phone-landscape:via-transparent phone-landscape:to-[#0B0F17]"
          />

          {/* Diagonal Specular Light Sheen Sweep */}
          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ x: '-130%', opacity: 0 }}
              animate={{ x: '220%', opacity: [0, 0.48, 0] }}
              transition={{
                duration: 1.05 / speedMultiplier,
                delay: 0.2 / speedMultiplier,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="pointer-events-none absolute inset-y-0 w-1/2 skew-x-[-20deg]"
              style={{
                background: `linear-gradient(90deg, transparent, ${theme.secondaryColor}44, rgba(255,255,255,0.28), transparent)`,
              }}
            />
          )}

          {/* Subtle Top Attribute Rim Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${theme.secondaryColor}, ${theme.primaryColor}, transparent)`,
            }}
          />

          {/* Portrait Bottom Title Overlay (Portrait / Tablet Layout) */}
          <div className="phone-landscape:hidden absolute inset-x-0 bottom-0 px-5 pb-3.5 pt-10 flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-[#E2E8F0]">
              <Trophy className="w-3.5 h-3.5 shrink-0" style={{ color: theme.secondaryColor }} aria-hidden="true" />
              <span>{sideHeadline}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span style={{ color: theme.secondaryColor }}>{theme.attributeLabel}</span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-3xl sm:text-[34px] leading-tight font-black text-[#F8FAFC] tracking-tight">
                {winnerFighter.name}
              </h2>
              <span className="text-xs sm:text-sm font-medium text-[#CBD5E1] shrink-0">
                {charDef.title}
              </span>
            </div>
          </div>
        </div>

        {/* Details, Quote & Actions Panel */}
        <div className="flex-1 min-w-0 px-5 sm:px-6 pb-5 pt-3 phone-landscape:py-4 flex flex-col justify-between gap-3.5 overflow-y-auto arena-scroll">
          <div className="space-y-3">
            {/* Landscape Header (shown only on phone-landscape where portrait is side-by-side) */}
            <div className="hidden phone-landscape:block space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#E2E8F0]">
                <Trophy className="w-3.5 h-3.5 shrink-0" style={{ color: theme.secondaryColor }} aria-hidden="true" />
                <span>{sideHeadline}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span style={{ color: theme.secondaryColor }}>{theme.attributeLabel}</span>
              </div>
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-display text-2xl font-black text-[#F8FAFC]">
                  {winnerFighter.name}
                </h2>
                <span className="text-xs text-[#CBD5E1]">{charDef.title}</span>
              </div>
            </div>

            {/* 2v2 Teammate Line (Clean Unboxed Metadata) */}
            {format === '2v2' && teammateFighter && (
              <div className="flex items-center gap-2.5 text-xs text-[#CBD5E1]">
                <img
                  src={teammateFighter.portraitUrl}
                  alt={`${teammateFighter.name} 頭像`}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover object-top border border-white/25 shrink-0"
                />
                <span>
                  並肩勝利 <span className="text-white/40" aria-hidden="true">·</span>{' '}
                  <strong className="font-semibold text-[#F8FAFC]">{teammateFighter.name}</strong>
                </span>
              </div>
            )}

            {/* Character Victory Quote */}
            <p className="text-xs sm:text-sm leading-relaxed text-[#E2E8F0] pt-2.5 border-t border-white/10 line-clamp-2">
              「{victoryQuote}」
            </p>

            {/* Clean 3-Metric Tabular Strip (No Inner Boxes) */}
            <div className="grid grid-cols-3 gap-3 pt-2.5 border-t border-white/10 text-left">
              <div>
                <div className="text-[11px] text-[#94A3B8]">剩餘生命</div>
                <div className="font-mono-num tabular-nums text-base sm:text-lg font-bold text-[#F8FAFC] mt-0.5">
                  {remainHpLabel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">造成傷害</div>
                <div
                  className="font-mono-num tabular-nums text-base sm:text-lg font-bold mt-0.5"
                  style={{ color: theme.secondaryColor }}
                >
                  {winnerFighter.stats.totalDamageDealt}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">決戰回合</div>
                <div className="font-mono-num tabular-nums text-base sm:text-lg font-bold text-[#F8FAFC] mt-0.5">
                  {round} 回合
                </div>
              </div>
            </div>
          </div>

          {/* Primary + Optional Quick Action Row */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onContinueToSummary}
              className="flex-1 min-h-[44px] px-5 py-2.5 rounded-lg text-sm font-bold text-[#090C12] transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              style={{
                background: `linear-gradient(135deg, ${theme.secondaryColor}, ${theme.primaryColor})`,
              }}
            >
              <span>查看戰報結算</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            {isAdventure && onFinishAdventureStage ? (
              <button
                type="button"
                onClick={onFinishAdventureStage}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#161D2B] hover:bg-[#1E293B] border border-white/15 text-xs sm:text-sm font-semibold text-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {adventureFinishLabel ?? '推進冒險關卡'}
              </button>
            ) : !isOnline && onQuickRematch ? (
              <button
                type="button"
                onClick={onQuickRematch}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#161D2B] hover:bg-[#1E293B] border border-white/15 text-xs sm:text-sm font-semibold text-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>再戰一局</span>
              </button>
            ) : null}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
