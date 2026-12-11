import React, { useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import type { SceneClimateState } from '../types/game';
import {
  isBlazingSun,
  isEternalNight,
  isFullMoon,
  isMeteorShower,
  isMoonlessNight,
  isRainClimate,
  isStormClimate,
} from '../utils/climate';

export type StageThemeKind = 'snow' | 'leaves' | 'sword_ripples' | 'embers' | 'chrono_stardust';
export type StageThemeVariant =
  | 'frost'
  | 'jade'
  | 'autumn'
  | 'daylily'
  | 'azure'
  | 'crimson'
  | 'gold'
  | 'violet';

export interface StageThemeSpec {
  kind: StageThemeKind;
  variant: StageThemeVariant;
  label: string;
}

interface StageThemeCanvasLayerProps {
  climate: SceneClimateState;
  stageId?: string;
  stageName?: string;
}

export function resolveArenaStageTheme(
  stageId: string | undefined,
  stageName: string | undefined,
  climate: SceneClimateState
): StageThemeSpec {
  const storm = isStormClimate(climate);
  const rain = isRainClimate(climate);
  const blazing = isBlazingSun(climate);
  const fullMoon = isFullMoon(climate);
  const eternalNight = isEternalNight(climate);
  const moonless = isMoonlessNight(climate);
  const meteor = isMeteorShower(climate);

  if (meteor) {
    return { kind: 'chrono_stardust', variant: 'violet', label: '流星星塵' };
  }

  // Adventure stage-specific atmospheric themes
  switch (stageId) {
    case 'mist_gate':
    case 'white_hair_wasteland':
      return storm
        ? { kind: 'snow', variant: 'azure', label: '凜風暴雪' }
        : { kind: 'snow', variant: 'frost', label: '寒月風雪' };

    case 'whispering_forest':
      return { kind: 'leaves', variant: 'jade', label: '翠林落葉' };

    case 'dead_daylily_realm':
      return { kind: 'leaves', variant: 'daylily', label: '冥華飄落' };

    case 'challengers_town':
      return blazing
        ? { kind: 'embers', variant: 'gold', label: '砂鎮熱浪' }
        : { kind: 'leaves', variant: 'autumn', label: '古鎮落葉' };

    case 'blade_dojo':
    case 'lost_blade_resonance':
      return { kind: 'sword_ripples', variant: 'azure', label: '劍氣漣漪' };

    case 'citadel_antechamber':
    case 'citadel_main_hall':
    case 'citadel_throne':
      return {
        kind: 'sword_ripples',
        variant: stageId === 'citadel_throne' ? 'crimson' : 'gold',
        label: '王座劍域',
      };

    case 'chrono_fortress':
    case 'creator_realm_439':
      return { kind: 'chrono_stardust', variant: 'azure', label: '時空星塵' };

    case 'hell_altar':
      return { kind: 'embers', variant: 'violet', label: '冥焰火星' };

    case 'iron_bastion':
    case 'steel_arsenal':
    case 'mythic_ruins':
      return storm
        ? { kind: 'sword_ripples', variant: 'azure', label: '暴風氣浪' }
        : { kind: 'embers', variant: 'gold', label: '熾光餘燼' };

    default:
      break;
  }

  // Fallback keyword matching if only stageName is provided
  if (stageName) {
    if (stageName.includes('雪') || stageName.includes('霜') || stageName.includes('霧')) {
      return { kind: 'snow', variant: 'frost', label: '寒霜風雪' };
    }
    if (stageName.includes('森') || stageName.includes('蘭') || stageName.includes('鎮')) {
      return {
        kind: 'leaves',
        variant: stageName.includes('森') ? 'jade' : stageName.includes('蘭') ? 'daylily' : 'autumn',
        label: '落葉紛飛',
      };
    }
    if (stageName.includes('刃') || stageName.includes('劍') || stageName.includes('決戰')) {
      return { kind: 'sword_ripples', variant: 'azure', label: '劍氣漣漪' };
    }
    if (stageName.includes('時空') || stageName.includes('439')) {
      return { kind: 'chrono_stardust', variant: 'azure', label: '時空星塵' };
    }
  }

  // Standard 1v1 / 2v2 / Online Arena: smoothly adapt to dynamic match climate
  if (storm) {
    return { kind: 'sword_ripples', variant: 'azure', label: '風暴氣浪' };
  }
  if (blazing) {
    return { kind: 'embers', variant: 'gold', label: '烈陽火星' };
  }
  if (fullMoon || eternalNight || moonless) {
    return { kind: 'snow', variant: 'frost', label: '夜寒風雪' };
  }
  if (climate.isChaos) {
    return { kind: 'chrono_stardust', variant: 'violet', label: '紊亂星塵' };
  }
  if (rain) {
    return { kind: 'sword_ripples', variant: 'azure', label: '雨幕漣漪' };
  }
  return { kind: 'leaves', variant: 'autumn', label: '微風落葉' };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  spin: number;
  spinSpeed: number;
  color: string;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  alpha: number;
  tilt: number;
  color: string;
  isSlashArc: boolean;
  arcAngle: number;
}

interface ThemeSimulation {
  spec: StageThemeSpec;
  particles: Particle[];
  ripples: Ripple[];
  spawnCooldown: number;
}

function getPaletteForSpec(spec: StageThemeSpec): string[] {
  if (spec.kind === 'snow') {
    return spec.variant === 'azure'
      ? ['#E0F2FE', '#BAE6FD', '#FFFFFF', '#7DD3FC']
      : ['#F8FAFC', '#E2E8F0', '#E0F2FE', '#CBD5E1'];
  }
  if (spec.kind === 'leaves') {
    if (spec.variant === 'jade') {
      return ['#86EFAC', '#4ADE80', '#A7F3D0', '#34D399'];
    }
    if (spec.variant === 'daylily') {
      return ['#F8FAFC', '#E2E8F0', '#CBD5E1', '#F1F5F9'];
    }
    return ['#FBBF24', '#F59E0B', '#FB923C', '#FDE68A'];
  }
  if (spec.kind === 'sword_ripples') {
    if (spec.variant === 'crimson') {
      return ['#FCA5A5', '#EF4444', '#FDE68A', '#FFFFFF'];
    }
    if (spec.variant === 'gold') {
      return ['#FDE68A', '#F59E0B', '#FEF3C7', '#FFFFFF'];
    }
    return ['#BAE6FD', '#38BDF8', '#7DD3FC', '#E0F2FE'];
  }
  if (spec.kind === 'embers') {
    return spec.variant === 'violet'
      ? ['#E9D5FF', '#C084FC', '#A855F7', '#F472B6']
      : ['#FEF08A', '#FBBF24', '#F97316', '#FB923C'];
  }
  // chrono_stardust
  return spec.variant === 'violet'
    ? ['#F472B6', '#C084FC', '#38BDF8', '#FEF08A']
    : ['#7DD3FC', '#BAE6FD', '#FDE68A', '#C4B5FD'];
}

function createParticle(
  kind: StageThemeKind,
  palette: string[],
  width: number,
  height: number,
  scatterEverywhere: boolean
): Particle {
  const color = palette[Math.floor(Math.random() * palette.length)];
  const phase = Math.random() * Math.PI * 2;
  const spin = Math.random() * Math.PI * 2;

  if (kind === 'snow') {
    const size = 1.6 + Math.random() * 3.4;
    return {
      x: Math.random() * (width + 120) - 60,
      y: scatterEverywhere ? Math.random() * height : -12 - Math.random() * 40,
      vx: -38 - Math.random() * 52,
      vy: 42 + Math.random() * 68,
      size,
      alpha: 0.28 + Math.random() * 0.56,
      phase,
      spin,
      spinSpeed: (Math.random() - 0.5) * 1.4,
      color,
    };
  }

  if (kind === 'leaves') {
    const size = 5 + Math.random() * 6.5;
    return {
      x: Math.random() * (width + 140) - 70,
      y: scatterEverywhere ? Math.random() * height : -18 - Math.random() * 50,
      vx: -18 + Math.random() * 42,
      vy: 28 + Math.random() * 36,
      size,
      alpha: 0.34 + Math.random() * 0.48,
      phase,
      spin,
      spinSpeed: (Math.random() - 0.5) * 2.2,
      color,
    };
  }

  if (kind === 'embers') {
    const size = 1.5 + Math.random() * 3.2;
    return {
      x: Math.random() * width,
      y: scatterEverywhere ? Math.random() * height : height + 12 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 24,
      vy: -(28 + Math.random() * 54),
      size,
      alpha: 0.35 + Math.random() * 0.55,
      phase,
      spin,
      spinSpeed: (Math.random() - 0.5) * 1.8,
      color,
    };
  }

  if (kind === 'chrono_stardust') {
    const size = 1.5 + Math.random() * 2.8;
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 20,
      vy: -12 + (Math.random() - 0.5) * 22,
      size,
      alpha: 0.28 + Math.random() * 0.54,
      phase,
      spin,
      spinSpeed: (Math.random() - 0.5) * 1.6,
      color,
    };
  }

  // sword_ripples ambient sparks
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: 45 + Math.random() * 75,
    vy: -14 + (Math.random() - 0.5) * 24,
    size: 1.4 + Math.random() * 2.2,
    alpha: 0.24 + Math.random() * 0.42,
    phase,
    spin,
    spinSpeed: 0,
    color,
  };
}

function createRipple(
  kind: StageThemeKind,
  palette: string[],
  width: number,
  height: number,
  prewarm: boolean
): Ripple {
  const color = palette[Math.floor(Math.random() * palette.length)];
  const maxRadius =
    kind === 'sword_ripples'
      ? 110 + Math.random() * 190
      : 75 + Math.random() * 130;
  return {
    x: width * (0.1 + Math.random() * 0.8),
    y: height * (0.16 + Math.random() * 0.68),
    radius: prewarm ? Math.random() * maxRadius * 0.7 : 8,
    maxRadius,
    speed: kind === 'sword_ripples' ? 68 + Math.random() * 58 : 34 + Math.random() * 32,
    alpha: kind === 'sword_ripples' ? 0.48 : 0.32,
    tilt: 0.38 + Math.random() * 0.28,
    color,
    isSlashArc: kind === 'sword_ripples' && Math.random() < 0.45,
    arcAngle: (Math.random() - 0.5) * 0.9,
  };
}

function createSimulation(spec: StageThemeSpec, width: number, height: number): ThemeSimulation {
  const palette = getPaletteForSpec(spec);
  const count =
    spec.kind === 'snow'
      ? 68
      : spec.kind === 'leaves'
        ? 38
        : spec.kind === 'embers'
          ? 52
          : spec.kind === 'chrono_stardust'
            ? 56
            : 28;
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    particles.push(createParticle(spec.kind, palette, width, height, true));
  }

  const ripples: Ripple[] = [];
  if (spec.kind === 'sword_ripples' || spec.kind === 'chrono_stardust') {
    const rCount = spec.kind === 'sword_ripples' ? 7 : 4;
    for (let i = 0; i < rCount; i++) {
      ripples.push(createRipple(spec.kind, palette, width, height, true));
    }
  }

  return {
    spec,
    particles,
    ripples,
    spawnCooldown: 0.4,
  };
}

function stepAndDrawSimulation(
  ctx: CanvasRenderingContext2D,
  sim: ThemeSimulation,
  dt: number,
  elapsed: number,
  width: number,
  height: number,
  layerAlpha: number
) {
  if (layerAlpha <= 0.005) return;
  const { kind } = sim.spec;
  const palette = getPaletteForSpec(sim.spec);

  // Update & draw particles
  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    p.phase += dt * 1.9;
    p.spin += p.spinSpeed * dt;

    if (kind === 'snow') {
      p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
      p.y += p.vy * dt;
      if (p.y > height + 20 || p.x < -80) {
        const fresh = createParticle(kind, palette, width, height, false);
        p.x = Math.random() < 0.3 ? width + 18 : fresh.x;
        p.y = Math.random() < 0.3 ? Math.random() * height * 0.7 : -16;
      }
      ctx.save();
      ctx.globalAlpha = p.alpha * layerAlpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      if (p.size > 3.1) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 0.7;
        ctx.globalAlpha = p.alpha * 0.45 * layerAlpha;
        ctx.beginPath();
        ctx.moveTo(p.x - p.size * 1.7, p.y - p.size * 0.6);
        ctx.lineTo(p.x + p.size * 1.7, p.y + p.size * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    } else if (kind === 'leaves') {
      p.x += (p.vx + Math.sin(p.phase) * 28) * dt;
      p.y += (p.vy + Math.cos(p.phase * 0.8) * 10) * dt;
      if (p.y > height + 24 || p.x < -80 || p.x > width + 80) {
        const fresh = createParticle(kind, palette, width, height, false);
        p.x = fresh.x;
        p.y = -20;
      }
      const flipScale = 0.35 + Math.abs(Math.sin(p.phase * 1.15)) * 0.65;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.scale(1, flipScale);
      ctx.globalAlpha = p.alpha * layerAlpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.quadraticCurveTo(0, -p.size * 0.62, p.size, 0);
      ctx.quadraticCurveTo(0, p.size * 0.62, -p.size, 0);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'embers') {
      p.x += (p.vx + Math.sin(p.phase * 1.4) * 18) * dt;
      p.y += p.vy * dt;
      if (p.y < -20) {
        p.x = Math.random() * width;
        p.y = height + 16;
      }
      const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 4 + p.phase);
      ctx.save();
      ctx.globalAlpha = p.alpha * twinkle * layerAlpha;
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.8);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.35, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'chrono_stardust') {
      p.x += (p.vx + Math.cos(p.phase) * 8) * dt;
      p.y += (p.vy + Math.sin(p.phase) * 8) * dt;
      if (p.x < -20) p.x = width + 20;
      if (p.x > width + 20) p.x = -20;
      if (p.y < -20) p.y = height + 20;
      if (p.y > height + 20) p.y = -20;

      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 2.2 + p.phase));
      ctx.save();
      ctx.globalAlpha = p.alpha * twinkle * layerAlpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      if (p.size > 2.6) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x - p.size * 2.1, p.y);
        ctx.lineTo(p.x + p.size * 2.1, p.y);
        ctx.moveTo(p.x, p.y - p.size * 2.1);
        ctx.lineTo(p.x, p.y + p.size * 2.1);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // sword_ripples ambient wind-blade glints
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x > width + 50) {
        p.x = -30;
        p.y = Math.random() * height;
      }
      ctx.save();
      ctx.globalAlpha = p.alpha * layerAlpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 14, p.y + 3);
      ctx.lineTo(p.x + 14, p.y - 3);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Update & draw ripples (for sword_ripples & chrono_stardust)
  if (kind === 'sword_ripples' || kind === 'chrono_stardust') {
    sim.spawnCooldown -= dt;
    const maxActive = kind === 'sword_ripples' ? 9 : 5;
    if (sim.spawnCooldown <= 0 && sim.ripples.length < maxActive) {
      sim.ripples.push(createRipple(kind, palette, width, height, false));
      sim.spawnCooldown = kind === 'sword_ripples' ? 0.55 + Math.random() * 0.45 : 1.1 + Math.random() * 0.7;
    }

    for (let i = sim.ripples.length - 1; i >= 0; i--) {
      const r = sim.ripples[i];
      r.radius += r.speed * dt;
      const progress = r.radius / r.maxRadius;
      if (progress >= 1) {
        sim.ripples.splice(i, 1);
        continue;
      }
      const fade = (1 - progress) * Math.min(1, progress * 4.5);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.arcAngle);
      ctx.globalAlpha = r.alpha * fade * layerAlpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.isSlashArc ? 2.1 : 1.35;

      if (r.isSlashArc) {
        // Sharp blade-qi arc ripple + trailing harmonic wave
        ctx.beginPath();
        ctx.ellipse(0, 0, r.radius, r.radius * r.tilt, 0, -0.75, 0.75);
        ctx.stroke();
        ctx.globalAlpha = r.alpha * 0.48 * fade * layerAlpha;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, r.radius * 0.76, r.radius * r.tilt * 0.76, 0, -0.95, 0.95);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, r.radius, r.radius * r.tilt, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

export const StageThemeCanvasLayer: React.FC<StageThemeCanvasLayerProps> = ({
  climate,
  stageId,
  stageName,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const themeSpec = useMemo(
    () => resolveArenaStageTheme(stageId, stageName, climate),
    [stageId, stageName, climate]
  );

  const themeKey = `${themeSpec.kind}:${themeSpec.variant}`;
  const activeSimRef = useRef<ThemeSimulation | null>(null);
  const outgoingSimRef = useRef<ThemeSimulation | null>(null);
  const transitionStartRef = useRef<number>(0);
  const lastThemeKeyRef = useRef<string>(themeKey);
  const sizeRef = useRef<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  // Trigger smooth Canvas crossfade whenever stage theme changes
  useEffect(() => {
    const { width, height } = sizeRef.current;
    if (!activeSimRef.current) {
      activeSimRef.current = createSimulation(themeSpec, width, height);
      lastThemeKeyRef.current = themeKey;
      return;
    }
    if (lastThemeKeyRef.current !== themeKey) {
      lastThemeKeyRef.current = themeKey;
      outgoingSimRef.current = activeSimRef.current;
      activeSimRef.current = createSimulation(themeSpec, width, height);
      transitionStartRef.current = performance.now();
    }
  }, [themeKey, themeSpec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, window.innerWidth);
      const h = Math.max(240, window.innerHeight);
      sizeRef.current = { width: w, height: h };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    if (!activeSimRef.current) {
      activeSimRef.current = createSimulation(
        themeSpec,
        sizeRef.current.width,
        sizeRef.current.height
      );
    }

    if (prefersReducedMotion) {
      ctx.clearRect(0, 0, sizeRef.current.width, sizeRef.current.height);
      if (activeSimRef.current) {
        stepAndDrawSimulation(
          ctx,
          activeSimRef.current,
          0,
          0,
          sizeRef.current.width,
          sizeRef.current.height,
          0.75
        );
      }
      return () => {
        window.removeEventListener('resize', resizeCanvas);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const { width, height } = sizeRef.current;

      ctx.clearRect(0, 0, width, height);

      let incomingAlpha = 1;
      if (outgoingSimRef.current) {
        const rawProgress = Math.min(1, (now - transitionStartRef.current) / 950);
        // Smooth cubic ease-in-out crossfade
        const eased =
          rawProgress < 0.5
            ? 4 * rawProgress * rawProgress * rawProgress
            : 1 - Math.pow(-2 * rawProgress + 2, 3) / 2;
        incomingAlpha = eased;
        const outgoingAlpha = 1 - eased;

        stepAndDrawSimulation(
          ctx,
          outgoingSimRef.current,
          dt,
          elapsed,
          width,
          height,
          outgoingAlpha
        );
        if (rawProgress >= 1) {
          outgoingSimRef.current = null;
        }
      }

      if (activeSimRef.current) {
        stepAndDrawSimulation(
          ctx,
          activeSimRef.current,
          dt,
          elapsed,
          width,
          height,
          incomingAlpha
        );
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [prefersReducedMotion, themeKey]);

  const activeKind = themeSpec.kind;
  const variant = themeSpec.variant;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-[5] pointer-events-none overflow-hidden"
    >
      {/* Smooth CSS Animation Crossfade Layers per Stage Theme */}
      <div
        className={`absolute inset-0 stage-css-layer ${
          activeKind === 'snow' ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
        }`}
      >
        <div
          className="absolute inset-0 stage-theme-snow-veil"
          style={{
            background:
              variant === 'azure'
                ? 'radial-gradient(ellipse 90% 55% at 50% 10%, rgba(125,211,252,0.16) 0%, transparent 72%)'
                : 'radial-gradient(ellipse 90% 55% at 50% 10%, rgba(226,232,240,0.16) 0%, transparent 72%)',
          }}
        />
      </div>

      <div
        className={`absolute inset-0 stage-css-layer ${
          activeKind === 'leaves' ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
        }`}
      >
        <div
          className="absolute inset-0 stage-theme-leaf-canopy"
          style={{
            background:
              variant === 'jade'
                ? 'radial-gradient(ellipse 85% 50% at 30% 15%, rgba(52,211,153,0.15) 0%, rgba(16,185,129,0.06) 45%, transparent 75%)'
                : variant === 'daylily'
                  ? 'radial-gradient(ellipse 85% 50% at 70% 15%, rgba(226,232,240,0.14) 0%, transparent 74%)'
                  : 'radial-gradient(ellipse 85% 50% at 50% 15%, rgba(251,191,36,0.13) 0%, rgba(245,158,11,0.05) 45%, transparent 74%)',
          }}
        />
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center stage-css-layer ${
          activeKind === 'sword_ripples' ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        {[0, 1, 2].map((ringIdx) => (
          <div
            key={ringIdx}
            className="absolute rounded-full border stage-theme-sword-ring"
            style={{
              width: `${340 + ringIdx * 160}px`,
              height: `${150 + ringIdx * 72}px`,
              animationDelay: `${ringIdx * -1.6}s`,
              borderColor:
                variant === 'crimson'
                  ? 'rgba(248,113,113,0.22)'
                  : variant === 'gold'
                    ? 'rgba(250,204,21,0.2)'
                    : 'rgba(125,211,252,0.22)',
            }}
          />
        ))}
        <div
          className="absolute inset-y-0 w-44 blur-2xl stage-theme-sword-sweep"
          style={{
            background:
              variant === 'crimson'
                ? 'linear-gradient(90deg, transparent 0%, rgba(248,113,113,0.14) 50%, transparent 100%)'
                : variant === 'gold'
                  ? 'linear-gradient(90deg, transparent 0%, rgba(250,204,21,0.14) 50%, transparent 100%)'
                  : 'linear-gradient(90deg, transparent 0%, rgba(186,230,253,0.14) 50%, transparent 100%)',
          }}
        />
      </div>

      <div
        className={`absolute inset-0 stage-css-layer ${
          activeKind === 'embers' ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
        }`}
      >
        <div
          className="absolute inset-x-0 bottom-0 h-56 blur-2xl stage-theme-ember-haze"
          style={{
            background:
              variant === 'violet'
                ? 'linear-gradient(0deg, rgba(168,85,247,0.22) 0%, rgba(192,132,252,0.08) 52%, transparent 100%)'
                : 'linear-gradient(0deg, rgba(249,115,22,0.22) 0%, rgba(251,191,36,0.08) 52%, transparent 100%)',
          }}
        />
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center stage-css-layer ${
          activeKind === 'chrono_stardust' ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        <div
          className="w-[74vw] max-w-[780px] aspect-square rounded-full blur-3xl stage-theme-chrono-aura"
          style={{
            background:
              variant === 'violet'
                ? 'conic-gradient(from 0deg, rgba(244,114,182,0.14), transparent 35%, rgba(56,189,248,0.14), transparent 75%)'
                : 'conic-gradient(from 0deg, rgba(56,189,248,0.14), transparent 40%, rgba(250,204,21,0.12), transparent 80%)',
          }}
        />
      </div>

      {/* Dynamic Canvas Particle & Ripple Layer */}
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
};
