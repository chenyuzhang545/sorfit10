import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Award, Flame, Shield, Skull, Sparkles, Swords, Zap } from 'lucide-react';
import type { BattleSummaryReport, TeamPerformanceMetrics } from '../utils/battleSummaryAnalyzer';

interface BattleSummaryCanvasProps {
  report: BattleSummaryReport;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

function MetricSplitBar({
  label,
  leftValue,
  rightValue,
  leftSubtext,
  rightSubtext,
  reducedMotion,
}: {
  label: string;
  leftValue: number;
  rightValue: number;
  leftSubtext?: string;
  rightSubtext?: string;
  reducedMotion: boolean;
}) {
  const total = leftValue + rightValue;
  const leftPct = total > 0 ? Math.max(8, Math.min(92, Math.round((leftValue / total) * 100))) : 50;
  const rightPct = 100 - leftPct;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono-num tabular-nums">
        <span className="font-bold text-[#93C5FD]">
          {leftValue}
          {leftSubtext ? <span className="text-[#64748B] font-normal ml-1">{leftSubtext}</span> : null}
        </span>
        <span className="font-sans text-[11px] font-medium text-[#94A3B8]">{label}</span>
        <span className="font-bold text-[#FCA5A5]">
          {rightSubtext ? <span className="text-[#64748B] font-normal mr-1">{rightSubtext}</span> : null}
          {rightValue}
        </span>
      </div>
      <div className="relative h-2 w-full rounded-full bg-[#090C12] overflow-hidden flex border border-white/5">
        <motion.div
          initial={reducedMotion ? { width: `${leftPct}%` } : { width: '50%' }}
          animate={{ width: `${leftPct}%` }}
          transition={{ duration: reducedMotion ? 0 : 0.45, ease: EASE_OUT }}
          className="h-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA]"
        />
        <div className="w-[2px] h-full bg-[#0D1118] shrink-0" />
        <motion.div
          initial={reducedMotion ? { width: `${rightPct}%` } : { width: '50%' }}
          animate={{ width: `${rightPct}%` }}
          transition={{ duration: reducedMotion ? 0 : 0.45, ease: EASE_OUT }}
          className="h-full bg-gradient-to-r from-[#F87171] to-[#DC2626]"
        />
      </div>
    </div>
  );
}

function TeamCompactRoster({
  team,
  isWinner,
}: {
  team: TeamPerformanceMetrics;
  isWinner: boolean;
}) {
  const isLeft = team.side === 'left';
  return (
    <div
      className={`rounded-lg border p-3 bg-[#090D14]/85 space-y-2.5 ${
        isWinner
          ? isLeft
            ? 'border-[#60A5FA]/45'
            : 'border-[#F87171]/45'
          : 'border-white/10'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`text-xs font-bold truncate ${
              isLeft ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
            }`}
          >
            {team.label}
          </span>
          {isWinner && (
            <span className="text-[10px] font-bold tracking-wider text-[#F5C563] whitespace-nowrap">
              · 勝方
            </span>
          )}
        </div>
        <span className="font-mono-num tabular-nums text-[11px] text-[#94A3B8] whitespace-nowrap">
          存活 {team.aliveCount}/{team.teamSize} · 殘血 {team.remainingHpPct}%
        </span>
      </div>

      <div className="space-y-2">
        {team.fighters.map((f) => (
          <div key={f.id} className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-md overflow-hidden border shrink-0 bg-[#0D1118]"
              style={{ borderColor: f.alive ? `${f.accentColor}88` : 'rgba(255,255,255,0.12)' }}
            >
              <img
                src={f.portraitUrl}
                alt={f.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover object-top ${!f.alive ? 'grayscale opacity-50' : ''}`}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1 text-xs">
                <span className="font-semibold text-[#F4F1EA] truncate">
                  {f.slotLabel} · {f.name}
                </span>
                <span
                  className={`font-mono-num tabular-nums text-[10px] whitespace-nowrap ${
                    f.alive ? 'text-[#34D399]' : 'text-[#64748B]'
                  }`}
                >
                  {f.alive ? `${f.hp}/${f.maxHp}` : '戰敗'}
                </span>
              </div>
              <div className="font-mono-num tabular-nums text-[10px] text-[#94A3B8] flex flex-wrap gap-x-2.5 gap-y-0.5 mt-0.5">
                <span>輸出 {f.damageDealt}</span>
                <span>減傷 {f.damageBlocked}</span>
                {f.reflectDamageDealt > 0 && <span>反彈 {f.reflectDamageDealt}</span>}
                <span>出牌 {f.cardsPlayed}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const BattleSummaryCanvas: React.FC<BattleSummaryCanvasProps> = ({ report }) => {
  const reducedMotion = useReducedMotion() ?? false;
  const { leftTeam, rightTeam, mvp, keyKills, comboHighlights, winner } = report;

  const leftDefenseTotal = leftTeam.totalDamageBlocked + leftTeam.reflectDamageDealt;
  const rightDefenseTotal = rightTeam.totalDamageBlocked + rightTeam.reflectDamageDealt;

  return (
    <div className="space-y-4 phone-landscape:space-y-2.5 text-left">
      {/* 1. Tactical Performance Comparison Canvas */}
      <div className="relative rounded-xl border border-[#D4A853]/30 bg-[#0B0F17] overflow-hidden p-3.5 sm:p-4 phone-landscape:p-3">
        {/* Subtle decorative tactical backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-65"
          style={{
            background:
              'radial-gradient(circle at 12% 18%, rgba(59, 130, 246, 0.14) 0%, transparent 48%), radial-gradient(circle at 88% 18%, rgba(239, 68, 68, 0.14) 0%, transparent 48%), radial-gradient(circle at 50% 88%, rgba(212, 168, 83, 0.08) 0%, transparent 55%)',
          }}
        />

        <div className="relative z-10 space-y-3.5">
          {/* Header & MVP Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="inline-flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-[#D4A853]" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
                對戰表現總結畫布
              </h3>
            </div>
            <div className="text-[11px] font-mono-num tabular-nums text-[#94A3B8]">
              {leftTeam.label} vs {rightTeam.label} · 共 {report.totalRounds} 回合
            </div>
          </div>

          {mvp && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D4A853]/35 bg-[#121824]/90 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg overflow-hidden border shrink-0 bg-[#0D1118]"
                  style={{ borderColor: `${mvp.accentColor}aa` }}
                >
                  <img
                    src={mvp.portraitUrl}
                    alt={mvp.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#F5C563] font-bold">
                    <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{mvp.roleTag}</span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className={mvp.side === 'left' ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'}>
                      {mvp.side === 'left' ? leftTeam.label : rightTeam.label}
                    </span>
                  </div>
                  <div className="text-sm font-display font-black text-[#F4F1EA] truncate">
                    {mvp.name}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono-num tabular-nums text-[11px] text-[#CBD5E1] shrink-0">
                <div className="font-bold text-[#FDE68A]">總傷 {mvp.damageDealt}</div>
                <div className="text-[10px] text-[#94A3B8]">
                  減傷 {mvp.damageBlocked} · 出牌 {mvp.cardsPlayed}
                </div>
              </div>
            </div>
          )}

          {/* Side-by-side Split Comparison Bars */}
          <div className="space-y-2.5 pt-0.5">
            <MetricSplitBar
              label="團隊總輸出"
              leftValue={leftTeam.totalDamageDealt}
              rightValue={rightTeam.totalDamageDealt}
              leftSubtext={`(${leftTeam.avgDamagePerCard}/牌)`}
              rightSubtext={`(${rightTeam.avgDamagePerCard}/牌)`}
              reducedMotion={reducedMotion}
            />
            <MetricSplitBar
              label="護甲減傷與反傷"
              leftValue={leftDefenseTotal}
              rightValue={rightDefenseTotal}
              leftSubtext={leftTeam.parriesTriggered > 0 ? `格檔${leftTeam.parriesTriggered}` : undefined}
              rightSubtext={rightTeam.parriesTriggered > 0 ? `格檔${rightTeam.parriesTriggered}` : undefined}
              reducedMotion={reducedMotion}
            />
            <MetricSplitBar
              label="總出牌節奏"
              leftValue={leftTeam.cardsPlayed}
              rightValue={rightTeam.cardsPlayed}
              reducedMotion={reducedMotion}
            />
          </div>

          {/* Roster Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-2.5 pt-1">
            <TeamCompactRoster team={leftTeam} isWinner={winner === 'left'} />
            <TeamCompactRoster team={rightTeam} isWinner={winner === 'right'} />
          </div>
        </div>
      </div>

      {/* 2. Key Kills & Turning Points Canvas Timeline */}
      <div className="rounded-xl border border-white/10 bg-[#0D1118] p-3.5 sm:p-4 phone-landscape:p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
          <div className="inline-flex items-center gap-1.5">
            <Skull className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
              關鍵擊殺點與轉折瞬間
            </h3>
          </div>
          <span className="font-mono-num tabular-nums text-[11px] text-[#94A3B8]">
            {keyKills.length} 個關鍵節點
          </span>
        </div>

        {keyKills.length === 0 ? (
          <p className="text-xs text-[#64748B] py-3 text-center">
            本場未發生陣亡或高額重創事件，依局勢判定收尾。
          </p>
        ) : (
          <div className="relative pl-4 space-y-2.5">
            {/* Hairline vertical track */}
            <div
              aria-hidden="true"
              className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-[#D4A853]/70 via-white/20 to-[#F87171]/60"
            />
            {keyKills.map((kill, index) => {
              const isTurnPoint = kill.kind === 'turningPoint';
              const isSpecialWin = kill.kind === 'specialWin';
              const nodeColor = isSpecialWin
                ? 'bg-[#FACC15] border-[#FEF08A]'
                : isTurnPoint
                  ? 'bg-[#38BDF8] border-[#BAE6FD]'
                  : 'bg-[#EF4444] border-[#FCA5A5]';

              return (
                <motion.div
                  key={kill.id}
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: reducedMotion ? 0 : index * 0.05 }}
                  className="relative rounded-lg border border-white/10 bg-[#121822]/90 px-3 py-2"
                >
                  {/* Diamond Node Marker */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[13px] top-3.5 w-2.5 h-2.5 rotate-45 border ${nodeColor}`}
                  />
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-0.5">
                    <span className="font-mono-num tabular-nums font-bold text-[#F5C563]">
                      R{kill.round}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span
                      className={`font-bold ${
                        isSpecialWin
                          ? 'text-[#FDE047]'
                          : isTurnPoint
                            ? 'text-[#7DD3FC]'
                            : 'text-[#FCA5A5]'
                      }`}
                    >
                      {kill.badgeLabel}
                    </span>
                    {kill.side !== 'system' && (
                      <>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span
                          className={
                            kill.side === 'left' ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
                          }
                        >
                          {kill.side === 'left' ? leftTeam.label : rightTeam.label}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#F4F1EA] leading-snug">
                    {kill.headline}
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-relaxed mt-0.5 line-clamp-2">
                    {kill.detail}
                  </p>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Combo & Burst Recaps Canvas */}
      <div className="rounded-xl border border-white/10 bg-[#0D1118] p-3.5 sm:p-4 phone-landscape:p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
          <div className="inline-flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
              連擊與爆發回顧
            </h3>
          </div>
          <span className="font-mono-num tabular-nums text-[11px] text-[#94A3B8]">
            精選 {comboHighlights.length} 段高光連攜
          </span>
        </div>

        {comboHighlights.length === 0 ? (
          <div className="rounded-lg border border-white/5 bg-[#090C12] px-3 py-4 text-center text-xs text-[#64748B]">
            本場節奏迅速俐落，未出現長鏈多段連擊組合。
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-2.5">
            {comboHighlights.map((combo, idx) => (
              <motion.div
                key={combo.id}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: reducedMotion ? 0 : idx * 0.05 }}
                className="relative rounded-lg border border-white/10 bg-[#121822]/90 p-2.5 flex items-start gap-2.5 overflow-hidden"
              >
                <div
                  className="w-9 h-9 rounded-md overflow-hidden border shrink-0 bg-[#090D14]"
                  style={{ borderColor: `${combo.accentColor}88` }}
                >
                  {combo.portraitUrl ? (
                    <img
                      src={combo.portraitUrl}
                      alt={combo.actorName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#F5C563]">
                      <Zap className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num tabular-nums">
                    <div className="flex items-center gap-1 truncate">
                      <span className="font-bold text-[#F5C563]">R{combo.round}</span>
                      <span aria-hidden="true" className="text-white/25">·</span>
                      <span className="font-sans font-semibold text-[#FDE68A] inline-flex items-center gap-0.5">
                        {combo.comboLabel === '奧義連攜' ? (
                          <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                        ) : combo.comboLabel === '格檔反擊' ? (
                          <Shield className="w-2.5 h-2.5" aria-hidden="true" />
                        ) : (
                          <Zap className="w-2.5 h-2.5" aria-hidden="true" />
                        )}
                        {combo.comboLabel}
                      </span>
                    </div>
                    {combo.totalDamage > 0 && (
                      <span className="font-bold text-[#FCA5A5] shrink-0">
                        {combo.totalDamage} 傷
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-bold text-[#F4F1EA] truncate mt-0.5">
                    {combo.headline}
                    {combo.hitCount > 1 ? (
                      <span className="ml-1 font-mono-num text-[10px] text-[#38BDF8]">
                        ({combo.hitCount}連貫)
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-snug mt-0.5 line-clamp-2">
                    {combo.detail}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
