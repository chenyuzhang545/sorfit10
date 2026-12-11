import React, { useMemo, useState } from 'react';
import {
  CloudLightning,
  CloudRain,
  EyeOff,
  Flame,
  Info,
  Moon,
  MoonStar,
  Orbit,
  Sparkles,
  Sun,
} from 'lucide-react';
import { BattleFormat, FighterId, PlayerState, SceneClimateState } from '../types/game';
import {
  getCharacterClimateEffects,
  getDayPhaseLabel,
  getMeteorShowerDamagePctText,
  getMoonLabel,
  getRainLabel,
  isBlazingSun,
  isDayClimate,
  isEternalNight,
  isFullMoon,
  isMeteorShower,
  isMoonlessNight,
  isRainClimate,
  isStormClimate,
} from '../utils/climate';
import { getAllFighterIds } from '../engine/combatEngine';

interface ClimateHudBarProps {
  climate: SceneClimateState;
  fighters: Record<FighterId, PlayerState>;
  format: BattleFormat;
  round: number;
  onOpenClimateCompendium?: () => void;
}

export const ClimateHudBar: React.FC<ClimateHudBarProps> = ({
  climate,
  fighters,
  format,
  round,
  onOpenClimateCompendium,
}) => {
  const [open, setOpen] = useState(false);

  const dayLabel = getDayPhaseLabel(climate);
  const moonLabel = getMoonLabel(climate);
  const rainLabel = getRainLabel(climate);
  const meteorActive = isMeteorShower(climate);
  const meteorPctText = getMeteorShowerDamagePctText(round);

  const activeFighterEffects = useMemo(() => {
    const ids = getAllFighterIds(format);
    return ids
      .map((fid) => fighters[fid])
      .filter((f) => f && f.hp > 0)
      .map((f) => ({
        id: f.id,
        name: f.name,
        side: f.side,
        effects: getCharacterClimateEffects(f.charId, climate),
      }))
      .filter((entry) => entry.effects.length > 0);
  }, [climate, fighters, format]);

  const dayIcon = meteorActive ? (
    <Sparkles className="w-3.5 h-3.5 text-pink-300" />
  ) : isBlazingSun(climate) ? (
    <Flame className="w-3.5 h-3.5 text-orange-400" />
  ) : isDayClimate(climate) ? (
    <Sun className="w-3.5 h-3.5 text-amber-300" />
  ) : isEternalNight(climate) ? (
    <MoonStar className="w-3.5 h-3.5 text-violet-300" />
  ) : (
    <Moon className="w-3.5 h-3.5 text-indigo-300" />
  );

  const dayTextColor = meteorActive
    ? 'text-pink-300'
    : isBlazingSun(climate)
      ? 'text-orange-300'
      : isDayClimate(climate)
        ? 'text-amber-200'
        : isEternalNight(climate)
          ? 'text-violet-300'
          : 'text-indigo-200';

  const hudBorderAccent = meteorActive
    ? 'border-pink-400/50 bg-[#240b22]/85 shadow-[0_0_18px_rgba(244,114,182,0.24)]'
    : isStormClimate(climate)
      ? 'border-cyan-400/45 bg-[#0a1829]/82 shadow-[0_0_16px_rgba(34,211,238,0.18)]'
      : isBlazingSun(climate)
        ? 'border-orange-400/45 bg-[#22100a]/82 shadow-[0_0_16px_rgba(249,115,22,0.18)]'
        : isRainClimate(climate)
          ? 'border-sky-400/40 bg-[#0b1626]/80 shadow-[0_0_14px_rgba(56,189,248,0.14)]'
          : isEternalNight(climate)
            ? 'border-violet-400/40 bg-[#150d26]/82 shadow-[0_0_14px_rgba(168,85,247,0.16)]'
            : isFullMoon(climate)
              ? 'border-sky-200/35 bg-[#0e1529]/80'
              : 'border-white/12 bg-[#0c111a]/75';

  const hasIntenseClimate =
    meteorActive ||
    isStormClimate(climate) ||
    isBlazingSun(climate) ||
    isRainClimate(climate) ||
    isEternalNight(climate) ||
    isMoonlessNight(climate) ||
    climate.isChaos;

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="檢視當前場景氣候與角色影響"
        className={`relative overflow-hidden flex items-center gap-2 phone-landscape:gap-1 px-3 phone-landscape:px-2 py-1 phone-landscape:py-0.5 rounded border hover:border-amber-300/50 transition-all duration-500 text-xs phone-landscape:text-[11px] cursor-pointer ${hudBorderAccent}`}
      >
        {hasIntenseClimate && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] climate-hud-accent-ring"
            style={{
              background: meteorActive
                ? 'linear-gradient(90deg, transparent, #F472B6, #FDE047, transparent)'
                : isStormClimate(climate)
                  ? 'linear-gradient(90deg, transparent, #22D3EE, transparent)'
                  : isBlazingSun(climate)
                    ? 'linear-gradient(90deg, transparent, #FB923C, transparent)'
                    : isRainClimate(climate)
                      ? 'linear-gradient(90deg, transparent, #38BDF8, transparent)'
                      : isEternalNight(climate)
                        ? 'linear-gradient(90deg, transparent, #C084FC, transparent)'
                        : 'linear-gradient(90deg, transparent, #E879F9, transparent)',
            }}
          />
        )}
        <span className={`inline-flex items-center gap-1 font-bold ${dayTextColor}`}>
          {dayIcon}
          <span>{dayLabel}</span>
        </span>

        {moonLabel && (
          <>
            <span className="text-white/25">·</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                isFullMoon(climate) ? 'text-sky-200' : 'text-slate-300'
              }`}
            >
              {isFullMoon(climate) ? (
                <MoonStar className="w-3 h-3 text-sky-200" />
              ) : (
                <EyeOff className="w-3 h-3 text-slate-400" />
              )}
              <span>{moonLabel}</span>
            </span>
          </>
        )}

        {rainLabel && (
          <>
            <span className="text-white/25">·</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                isStormClimate(climate) ? 'text-cyan-300' : 'text-sky-300'
              }`}
            >
              {isStormClimate(climate) ? (
                <CloudLightning className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <CloudRain className="w-3.5 h-3.5 text-sky-300" />
              )}
              <span>{rainLabel}</span>
            </span>
          </>
        )}

        {meteorActive ? (
          <>
            <span className="text-white/25">·</span>
            <span className="font-mono-num text-pink-200 font-semibold">
              每回傷 {meteorPctText} 最大命
            </span>
          </>
        ) : (
          climate.isChaos && (
            <>
              <span className="text-white/25">·</span>
              <span className="inline-flex items-center gap-1 text-fuchsia-300 font-semibold">
                <Orbit className="w-3 h-3" />
                <span>晝夜紊亂</span>
              </span>
            </>
          )
        )}

        <span className="hidden md:inline text-white/20">|</span>
        <span className="hidden md:inline font-mono-num text-[11px] text-[#9b968d]">
          {meteorActive
            ? '永久異象'
            : climate.isChaos
              ? `剩餘 ${climate.phaseRoundsRemaining} 回合`
              : `餘 ${climate.phaseRoundsRemaining} 回合交替`}
        </span>
        <Info className="w-3 h-3 text-[#8c877e]" />
      </button>

      {open && (
        <div className="absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 top-full mt-2 phone-landscape:mt-1 w-[310px] sm:w-[350px] phone-landscape:w-[340px] phone-landscape:max-h-[75dvh] phone-landscape:overflow-y-auto arena-scroll z-50 rounded-lg border border-amber-300/25 bg-[#0c111b]/96 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.72)] p-3.5 phone-landscape:p-2.5 text-left">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2.5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-amber-300/80">
                場景氣候狀態
              </p>
              <p className="font-display text-sm font-bold text-[#f4f1ea] mt-0.5">
                {dayLabel}
                {moonLabel ? ` · ${moonLabel}` : ''}
                {rainLabel ? ` · ${rainLabel}` : ''}
                {meteorActive ? '（永久異象）' : climate.isChaos ? '（晝夜紊亂）' : ''}
              </p>
            </div>
            <span className="font-mono-num text-[11px] text-[#a9a49b]">
              {meteorActive
                ? `第 ${round} 回合 · 永久`
                : `第 ${round} 回合 · 餘 ${climate.phaseRoundsRemaining} 回合`}
            </span>
          </div>

          {/* Global climate rules currently active */}
          <div className="space-y-1 text-[11px] text-[#d5d0c7] mb-3">
            {meteorActive ? (
              <>
                <p className="text-pink-300 font-medium">
                  • 流星雨（第 31 回合起永久）：每回合對所有角色造成 {meteorPctText} 最大生命值的傷害，無視護甲、屏障與任何減傷。
                </p>
                <p className="text-amber-200/90">
                  • 第 31 回合起，此傷害每回合再提升 20%（下回合為 {getMeteorShowerDamagePctText(round + 1)}）。
                </p>
              </>
            ) : (
              <>
                {isBlazingSun(climate) && (
                  <p className="text-orange-200/95">• 烈陽（白晝系）：本輪白晝延長 1 回合。</p>
                )}
                {isEternalNight(climate) && (
                  <p className="text-violet-200/95">• 永夜（黑夜系）：本輪黑夜延長 1 回合。</p>
                )}
                {isFullMoon(climate) && (
                  <p className="text-sky-200/95">• 滿月：附著於黑夜的月相氣候。</p>
                )}
                {isMoonlessNight(climate) && (
                  <p className="text-slate-300">• 無月暗夜：與滿月互斥，可與永夜並存。</p>
                )}
                {isRainClimate(climate) && (
                  <p className="text-sky-300">• 降雨系：回合開始時全員獲得 1 層「潮濕」（2回合）。</p>
                )}
                {isStormClimate(climate) && (
                  <p className="text-cyan-200">• 暴風雨：任意角色出牌時，全員額外獲得 1 層「潮濕」。</p>
                )}
                {climate.isChaos ? (
                  <p className="text-fuchsia-300">• 第 15 回合起晝夜紊亂：每輪 50% 隨機白晝或黑夜（第 31 回合後轉永久流星雨）。</p>
                ) : (
                  <p className="text-[#9e9990]">
                    • 每 2 回合晝夜交替；第 3 回合起有降雨，第 7 回合起有烈陽/永夜，第 15 回合起晝夜紊亂，第 31 回合起永久流星雨。
                  </p>
                )}
              </>
            )}
          </div>

          {/* Active fighter-specific climate effects */}
          <div className="border-t border-white/10 pt-2.5">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#a6a197] mb-1.5">
              場上角色氣候加護 / 影響
            </p>
            {activeFighterEffects.length === 0 ? (
              <p className="text-[11px] text-[#847f77]">目前場上角色無特殊氣候加成。</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto arena-scroll pr-1">
                {activeFighterEffects.map((f) => (
                  <div key={f.id} className="text-[11px] leading-snug">
                    <span
                      className={`font-bold mr-1.5 ${
                        f.side === 'left' ? 'text-rose-300' : 'text-sky-300'
                      }`}
                    >
                      {f.name}
                    </span>
                    <div className="pl-2 mt-0.5 space-y-0.5">
                      {f.effects.map((eff, idx) => (
                        <p
                          key={idx}
                          className={
                            eff.tone === 'buff'
                              ? 'text-emerald-300/95'
                              : eff.tone === 'debuff'
                                ? 'text-rose-300/95'
                                : 'text-amber-200/90'
                          }
                        >
                          {eff.label}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {onOpenClimateCompendium && (
            <div className="border-t border-white/10 mt-2.5 pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenClimateCompendium();
                }}
                className="text-[11px] font-medium text-[#F5C563] hover:underline cursor-pointer"
              >
                開啟完整氣候圖鑑 →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
