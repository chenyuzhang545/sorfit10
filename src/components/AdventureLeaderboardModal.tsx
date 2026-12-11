import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Crown,
  Globe,
  RefreshCw,
  Trophy,
  X,
} from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import type { AdventureLeaderboardEntry } from '../types/adventure';
import {
  fetchAdventureLeaderboard,
  formatLeaderboardErrorMessage,
  subscribeAdventureLeaderboard,
} from '../utils/adventureLeaderboard';

interface AdventureLeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdventureLeaderboardModal: React.FC<AdventureLeaderboardModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [entries, setEntries] = useState<AdventureLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'cleared'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setErrorMsg(null);
    const unsubscribe = subscribeAdventureLeaderboard(
      (nextEntries) => {
        setEntries(nextEntries);
        setLoading(false);
        setErrorMsg(null);
      },
      (err) => {
        setErrorMsg(formatLeaderboardErrorMessage(err));
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [isOpen]);

  const handleManualRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const next = await fetchAdventureLeaderboard();
      setEntries(next);
    } catch (err) {
      setErrorMsg(formatLeaderboardErrorMessage(err));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [refreshing]);

  const championCount = useMemo(
    () => entries.filter((entry) => entry.clearedAll).length,
    [entries]
  );

  const visibleEntries = useMemo(
    () => (filter === 'cleared' ? entries.filter((entry) => entry.clearedAll) : entries),
    [entries, filter]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-1.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="title-leaderboard-modal-title"
        className="w-full max-w-4xl max-h-[88vh] phone-landscape:max-h-[94dvh] phone-landscape:max-w-[95vw] flex flex-col rounded-xl bg-[#131823] border border-[#D4A853]/35 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 phone-landscape:px-4 phone-landscape:py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="space-y-1 phone-landscape:space-y-0 min-w-0">
            <div className="flex items-center gap-2 text-xs phone-landscape:text-[11px] font-semibold text-[#D4A853]">
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>跨裝置即時雲端同步 · 冒險模式英雄榜</span>
            </div>
            <h2
              id="title-leaderboard-modal-title"
              className="font-display text-xl phone-landscape:text-base font-black text-[#F4F1EA] truncate"
            >
              冒險模式英雄排行榜
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 phone-landscape:px-2.5 phone-landscape:py-1 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#F5C563]' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? '同步中…' : '重新整理'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 phone-landscape:p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="關閉冒險排行榜視窗"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Metrics & Filter */}
        <div className="px-5 py-3 phone-landscape:px-4 phone-landscape:py-2 bg-[#0D1118] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs phone-landscape:text-[11px] text-[#CBD5E1]">
            <span>
              總登錄戰績{' '}
              <strong className="font-mono-num tabular-nums text-[#F4F1EA]">
                {entries.length}
              </strong>{' '}
              筆
            </span>
            <span className="text-white/20" aria-hidden="true">
              ·
            </span>
            <span>
              制霸全關{' '}
              <strong className="font-mono-num tabular-nums text-[#34D399]">
                {championCount}
              </strong>{' '}
              人
            </span>
            <span className="hidden sm:inline text-white/20" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-[#94A3B8]">
              依通過關卡（多→少）、失敗次數（少→多）、總回合（少→多）排序
            </span>
          </div>

          <div className="flex items-center gap-1 bg-[#141A26] p-1 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 phone-landscape:px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[#D4A853] text-[#0B0E14]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              全部 ({entries.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('cleared')}
              className={`px-3 py-1 phone-landscape:px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'cleared'
                  ? 'bg-[#D4A853] text-[#0B0E14]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              全數通關 ({championCount})
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 phone-landscape:p-3 overflow-y-auto arena-scroll flex-1 min-h-0">
          {errorMsg && (
            <div className="mb-4 rounded-xl border border-[#F87171]/45 bg-[#7F1D1D]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#FECACA]">
              <span className="inline-flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </span>
              <button
                type="button"
                onClick={handleManualRefresh}
                className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                重新連線
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-14 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-[#F5C563] animate-spin mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#94A3B8]">正在同步全球冒險排行榜…</p>
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Trophy className="w-8 h-8 text-[#64748B] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#CBD5E1] font-semibold">
                {filter === 'cleared'
                  ? '目前尚無全數通關的劍士紀錄'
                  : '目前尚無冒險排行榜紀錄'}
              </p>
              <p className="text-xs text-[#94A3B8]">
                進入「冒險模式」完成挑戰並登錄戰績，全球玩家皆可於此見證您的名次。
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {visibleEntries.map((entry, idx) => {
                const isExpanded = expandedId === entry.id;
                const hasStageDetails =
                  Array.isArray(entry.stageRoundRecords) && entry.stageRoundRecords.length > 0;
                const completedDate = (() => {
                  const d = new Date(entry.completedAt);
                  return Number.isNaN(d.getTime())
                    ? ''
                    : d.toLocaleString('zh-TW', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                })();

                return (
                  <div key={entry.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex items-start sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span
                          className={`w-9 pt-0.5 sm:pt-0 text-center font-mono-num tabular-nums text-base font-black shrink-0 ${
                            idx === 0
                              ? 'text-[#FACC15]'
                              : idx === 1
                                ? 'text-[#E2E8F0]'
                                : idx === 2
                                  ? 'text-[#FB923C]'
                                  : 'text-[#64748B]'
                          }`}
                        >
                          #{idx + 1}
                        </span>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-display text-base font-bold text-[#F4F1EA] truncate max-w-[220px] sm:max-w-xs">
                              {entry.playerName}
                            </span>
                            {entry.clearedAll && (
                              <Crown
                                className="w-4 h-4 text-[#FACC15] shrink-0"
                                aria-label="全數通關"
                              />
                            )}
                            {completedDate && (
                              <span className="text-[11px] font-mono-num tabular-nums text-[#64748B]">
                                · {completedDate}
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              {entry.clearedAll
                                ? `制霸全部 ${entry.totalStages} 關`
                                : entry.failedStageName
                                  ? `止步於「${entry.failedStageName}」`
                                  : `通過 ${entry.stagesCleared} 關`}
                            </span>
                            {entry.usedCharacters.length > 0 && (
                              <span className="text-[#94A3B8]">
                                ·{' '}
                                {entry.usedCharacters
                                  .map((id) => CHARACTERS[id]?.name ?? id)
                                  .join(' / ')}
                              </span>
                            )}
                          </div>

                          {hasStageDetails && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId((prev) => (prev === entry.id ? null : entry.id))
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F5C563] transition-colors cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {isExpanded
                                  ? '收合各關卡回合明細'
                                  : `檢視 ${entry.stageRoundRecords!.length} 場關卡明細`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-right font-mono-num tabular-nums shrink-0 space-y-0.5">
                        <div
                          className={`text-sm font-black ${
                            entry.clearedAll ? 'text-[#34D399]' : 'text-[#F5C563]'
                          }`}
                        >
                          {entry.stagesCleared}/{entry.totalStages} 關
                        </div>
                        <div
                          className={`text-xs font-semibold ${
                            (entry.failuresCount ?? 0) === 0 ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                          }`}
                        >
                          失敗 {entry.failuresCount ?? 0} 次
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          累計 {entry.totalRounds} 回合
                        </div>
                      </div>
                    </div>

                    {isExpanded && hasStageDetails && (
                      <div className="mt-2.5 ml-12 rounded-lg bg-[#0B0F17] border border-white/8 px-3 py-2.5 space-y-2">
                        {entry.usedCharacters.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.usedCharacters.map((cid, cIdx) => {
                              const ch = CHARACTERS[cid];
                              if (!ch) return null;
                              return (
                                <span
                                  key={`${entry.id}_${cid}_${cIdx}`}
                                  className="inline-flex items-center gap-1.5 pr-2 py-0.5 rounded bg-white/5 text-[11px] text-[#E2E8F0]"
                                >
                                  <img
                                    src={ch.portraitUrl}
                                    alt={ch.name}
                                    referrerPolicy="no-referrer"
                                    className="w-5 h-5 rounded-sm object-cover object-top"
                                  />
                                  <span>{ch.name}</span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-num tabular-nums text-[#94A3B8]">
                          {entry.stageRoundRecords!.map((rec, rIdx) => (
                            <span
                              key={`${entry.id}_rec_${rIdx}`}
                              className={rec.cleared ? 'text-[#A7F3D0]' : 'text-[#FECACA]'}
                            >
                              第{rec.stageIndex + 1}關「{rec.stageName}」{rec.rounds}R
                              {rec.cleared ? '' : '(敗)'}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
