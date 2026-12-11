import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudSun,
  Compass,
  Crown,
  Globe,
  Lock,
  Music,
  RefreshCw,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  ADVENTURE_CHARACTER_COOLDOWN_STAGES,
  getAdventureStageCharAvailabilityMap,
} from '../data/adventureStages';
import { CHARACTER_LIST, CHARACTERS } from '../data/characters';
import { LORE_UNLOCK_MATCHES } from '../data/characterCodexLore';
import type { AdventureLeaderboardEntry, AdventureRunState } from '../types/adventure';
import type { CharacterClass, CharacterId } from '../types/game';
import {
  fetchAdventureLeaderboard,
  formatLeaderboardErrorMessage,
  getSavedAdventurePlayerName,
  renameAdventureLeaderboardEntry,
  submitAdventureLeaderboardEntry,
  subscribeAdventureLeaderboard,
} from '../utils/adventureLeaderboard';
import {
  AdventureOutcomeTransition,
  type AdventureOutcomeType,
} from './AdventureOutcomeTransition';
import { AdventureCharacterCodexModal } from './AdventureCharacterCodexModal';
import { usePlayerProfile } from '../utils/achievements';
import { AmbientClimateBackground, useAmbientClimate } from './AmbientClimateBackground';
import { AudioSettingsControl } from './AudioSettingsControl';

const completedOutcomeTransitions = new Set<string>();

const CLASS_FILTER_OPTIONS: Array<{ id: 'ALL' | CharacterClass; label: string }> = [
  { id: 'ALL', label: '全部職業' },
  { id: '戰士', label: '戰士' },
  { id: '坦克', label: '坦克' },
  { id: '輔助', label: '輔助' },
  { id: '刺客', label: '刺客' },
];

const CLASS_BADGE_STYLE: Record<CharacterClass, string> = {
  戰士: 'border-[#F59E0B]/45 bg-[#78350F]/35 text-[#FDE68A]',
  坦克: 'border-[#38BDF8]/45 bg-[#0C4A6E]/35 text-[#BAE6FD]',
  輔助: 'border-[#34D399]/45 bg-[#064E3B]/35 text-[#A7F3D0]',
  刺客: 'border-[#FB7185]/45 bg-[#881337]/35 text-[#FECDD3]',
};

interface AdventureModeViewProps {
  run: AdventureRunState;
  onLaunchStageBattle: (stageIndex: number, playerTeam: [CharacterId, CharacterId]) => void;
  onRestartRun: () => void;
  onBackToTitle: () => void;
  bgmMuted: boolean;
  soundMuted: boolean;
  onToggleBgm: () => void;
  onToggleSound: () => void;
}

export const AdventureModeView: React.FC<AdventureModeViewProps> = ({
  run,
  onLaunchStageBattle,
  onRestartRun,
  onBackToTitle,
  bgmMuted,
  soundMuted,
  onToggleBgm,
  onToggleSound,
}) => {
  const [inspectedStageIdx, setInspectedStageIdx] = useState<number>(run.currentStageIndex);
  const [selectedPair, setSelectedPair] = useState<CharacterId[]>([]);
  const [classFilter, setClassFilter] = useState<'ALL' | CharacterClass>('ALL');
  const [playerNameInput, setPlayerNameInput] = useState<string>(() => getSavedAdventurePlayerName());
  const [submittedRunId, setSubmittedRunId] = useState<string | null>(null);
  const [renamedAutoRunId, setRenamedAutoRunId] = useState<string | null>(null);
  const [submittingScore, setSubmittingScore] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<AdventureLeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState<boolean>(false);
  const [refreshingBoard, setRefreshingBoard] = useState<boolean>(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [showLeaderboardOnly, setShowLeaderboardOnly] = useState<boolean>(false);
  const [showCodex, setShowCodex] = useState<boolean>(false);
  const [codexInitialCharId, setCodexInitialCharId] = useState<CharacterId>('akatsuki');
  const profile = usePlayerProfile();

  const openCodexForChar = useCallback((charId: CharacterId) => {
    setCodexInitialCharId(charId);
    setShowCodex(true);
  }, []);

  const codexLoreUnlockedCount = useMemo(
    () =>
      CHARACTER_LIST.filter(
        (c) => (profile.charUsageCounts?.[c.id] ?? 0) >= LORE_UNLOCK_MATCHES
      ).length,
    [profile.charUsageCounts]
  );

  const activeAssignment = run.stages[run.currentStageIndex] ?? run.stages[0];
  const inspectedAssignment = run.stages[inspectedStageIdx] ?? run.stages[0];
  const isViewingCurrentStage = inspectedStageIdx === run.currentStageIndex;
  const retriesRemaining = run.retriesRemaining ?? 2;
  const failuresCount = run.failuresCount ?? 0;
  const isFinished = run.status !== 'IN_PROGRESS';
  const finishTransitionKey = isFinished ? `${run.runId}:${run.status}` : null;
  const [activeOutcomeTransition, setActiveOutcomeTransition] =
    useState<AdventureOutcomeType | null>(() =>
      finishTransitionKey && !completedOutcomeTransitions.has(finishTransitionKey)
        ? (run.status as AdventureOutcomeType)
        : null
    );
  const hasSubmittedThisRun = submittedRunId === run.runId;
  const hasRenamedAutoEntry = renamedAutoRunId === run.runId;

  useEffect(() => {
    if (!finishTransitionKey) {
      setActiveOutcomeTransition(null);
      return;
    }
    if (!completedOutcomeTransitions.has(finishTransitionKey)) {
      setActiveOutcomeTransition(run.status as AdventureOutcomeType);
    }
  }, [finishTransitionKey, run.status]);

  const handleCompleteOutcomeTransition = useCallback(() => {
    if (finishTransitionKey) {
      completedOutcomeTransitions.add(finishTransitionKey);
    }
    setActiveOutcomeTransition(null);
  }, [finishTransitionKey]);

  const availabilityMap = useMemo(
    () =>
      getAdventureStageCharAvailabilityMap(
        activeAssignment.stage,
        run.currentStageIndex,
        run.lastUsedStageByChar
      ),
    [activeAssignment.stage, run.currentStageIndex, run.lastUsedStageByChar]
  );

  const cooldownLockedCount = useMemo(
    () => CHARACTER_LIST.filter((c) => availabilityMap[c.id]?.cooldownLocked).length,
    [availabilityMap]
  );

  const stageSelectableCount = useMemo(
    () => CHARACTER_LIST.filter((c) => availabilityMap[c.id]?.selectable).length,
    [availabilityMap]
  );

  // Reset selected pair when entering a new stage or run
  useEffect(() => {
    setInspectedStageIdx(run.currentStageIndex);
    setSelectedPair([]);
  }, [run.runId, run.currentStageIndex]);

  // Sync saved name when entering finished state
  useEffect(() => {
    if (isFinished && !playerNameInput.trim()) {
      const saved = getSavedAdventurePlayerName();
      if (saved) setPlayerNameInput(saved);
    }
  }, [isFinished, playerNameInput]);

  // Subscribe to shared online leaderboard when run finishes or leaderboard panel toggled
  useEffect(() => {
    if (run.status === 'IN_PROGRESS' && !showLeaderboardOnly) return;
    setLoadingBoard(true);
    setBoardError(null);
    const unsubscribe = subscribeAdventureLeaderboard(
      (entries) => {
        setLeaderboard(entries);
        setLoadingBoard(false);
        setBoardError(null);
      },
      (err) => {
        setBoardError(formatLeaderboardErrorMessage(err));
        setLoadingBoard(false);
      }
    );
    return unsubscribe;
  }, [run.status, run.autoRecordedEntryId, showLeaderboardOnly]);

  const handleRefreshBoard = useCallback(async () => {
    if (refreshingBoard) return;
    setRefreshingBoard(true);
    setBoardError(null);
    try {
      const entries = await fetchAdventureLeaderboard();
      setLeaderboard(entries);
    } catch (err) {
      setBoardError(formatLeaderboardErrorMessage(err));
    } finally {
      setRefreshingBoard(false);
      setLoadingBoard(false);
    }
  }, [refreshingBoard]);

  const handleToggleCharacter = (charId: CharacterId) => {
    if (!availabilityMap[charId]?.selectable || isFinished) {
      return;
    }
    setSelectedPair((prev) => {
      if (prev.includes(charId)) {
        return prev.filter((id) => id !== charId);
      }
      if (prev.length >= 2) {
        return [prev[1], charId];
      }
      return [...prev, charId];
    });
  };

  const handleLaunch = () => {
    if (selectedPair.length !== 2 || isFinished) return;
    onLaunchStageBattle(run.currentStageIndex, [selectedPair[0], selectedPair[1]]);
  };

  const handleSubmitLeaderboard = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = playerNameInput.trim();
    if (!trimmed || submittingScore) return;
    setSubmitError(null);

    if (run.abortedMidBattle) {
      if (hasRenamedAutoEntry) return;
      setSubmittingScore(true);
      try {
        const updated = run.autoRecordedEntryId
          ? await renameAdventureLeaderboardEntry(run.autoRecordedEntryId, trimmed)
          : await submitAdventureLeaderboardEntry({
              playerName: trimmed,
              stagesCleared: run.clearedStages,
              totalStages: run.stages.length,
              clearedAll: false,
              failuresCount,
              totalRounds: run.totalRounds,
              stageRoundRecords: run.stageRoundRecords,
              usedCharacters: run.usedCharacters,
              failedStageName: run.failedStageName,
              canRename: false,
            });
        setLeaderboard(updated);
        setRenamedAutoRunId(run.runId);
      } catch (err) {
        setSubmitError(formatLeaderboardErrorMessage(err));
      } finally {
        setSubmittingScore(false);
      }
      return;
    }

    if (hasSubmittedThisRun) return;
    setSubmittingScore(true);
    try {
      const updated = await submitAdventureLeaderboardEntry({
        playerName: trimmed,
        stagesCleared: run.clearedStages,
        totalStages: run.stages.length,
        clearedAll: run.status === 'VICTORY',
        failuresCount,
        totalRounds: run.totalRounds,
        stageRoundRecords: run.stageRoundRecords,
        usedCharacters: run.usedCharacters,
        failedStageName: run.failedStageName,
        canRename: false,
      });
      setLeaderboard(updated);
      setSubmittedRunId(run.runId);
    } catch (err) {
      setSubmitError(formatLeaderboardErrorMessage(err));
    } finally {
      setSubmittingScore(false);
    }
  };

  const { preset: ambientPreset, cycleClimate } = useAmbientClimate(8500);

  return (
    <div className="relative min-h-screen w-full flex flex-col text-[#F4F1EA]">
      {/* Auto-Cycling Dynamic Climate Backdrop */}
      <AmbientClimateBackground
        preset={ambientPreset}
        scrimClassName="bg-gradient-to-b from-[#0c121e]/34 via-[#0f1626]/24 to-[#090d16]/54"
      />

      {/* Header */}
      <motion.header
        initial={false}
        animate={{
          opacity: activeOutcomeTransition ? 0 : 1,
          y: activeOutcomeTransition ? -10 : 0,
        }}
        transition={{ duration: 0.48, delay: activeOutcomeTransition ? 0 : 0.14, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[1320px] mx-auto px-5 sm:px-8 phone-landscape:px-3 py-4 phone-landscape:py-1.5 flex items-center justify-between gap-4 phone-landscape:gap-2 border-b border-white/10"
      >
        <div className="flex items-center gap-4 phone-landscape:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToTitle}
            className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#F5C563] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>返回主畫面</span>
          </button>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-[#F5C563] shrink-0" aria-hidden="true" />
            <h1 className="font-display text-lg sm:text-xl phone-landscape:text-base font-black text-[#F4F1EA] truncate">
              冒險模式 · {run.stages.length} 關征途
            </h1>
          </div>
          <button
            type="button"
            onClick={cycleClimate}
            title="點擊立即切換背景天候"
            className={`hidden lg:inline-flex items-center gap-1 text-xs font-medium ${ambientPreset.accentClass} opacity-90 hover:opacity-100 transition-opacity cursor-pointer whitespace-nowrap`}
          >
            <span>· 天象：{ambientPreset.label}</span>
          </button>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 phone-landscape:gap-2 text-xs shrink-0">
          <span className="font-mono-num tabular-nums text-[#CBD5E1] hidden sm:inline phone-landscape:inline">
            已通過 {run.clearedStages}/{run.stages.length} 關 · 重來 {retriesRemaining}/2 · 累計{' '}
            {run.totalRounds} 回合
          </span>
          <button
            type="button"
            onClick={() => openCodexForChar(selectedPair[0] ?? 'akatsuki')}
            className="inline-flex items-center gap-1.5 px-3 phone-landscape:px-2 py-1.5 phone-landscape:py-1 rounded-md border border-[#38BDF8]/40 bg-[#0C4A6E]/35 hover:bg-[#0C4A6E]/55 text-[#BAE6FD] transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>
              角色圖鑑{' '}
              <span className="font-mono-num tabular-nums text-[#F5C563]">
                {codexLoreUnlockedCount}/{CHARACTER_LIST.length}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowLeaderboardOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 phone-landscape:px-2 py-1.5 phone-landscape:py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              showLeaderboardOnly
                ? 'bg-[#D4A853]/20 border-[#D4A853] text-[#F5C563]'
                : 'border-white/15 bg-white/5 hover:bg-white/10 text-[#CBD5E1]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-[#F5C563]" aria-hidden="true" />
            <span>{showLeaderboardOnly ? '返回關卡整裝' : '冒險排行榜'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleBgm}
            className={`p-1.5 rounded transition-colors cursor-pointer ${
              bgmMuted || soundMuted ? 'text-[#64748B]' : 'text-[#F5C563]'
            }`}
            aria-label="切換背景音樂"
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className={`p-1.5 rounded transition-colors cursor-pointer ${
              soundMuted ? 'text-[#F87171]' : 'text-[#CBD5E1]'
            }`}
            aria-label="切換音效靜音"
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <AudioSettingsControl compact />
        </div>
      </motion.header>

      {/* Full-Screen Victory / Defeat Transition Curtain */}
      <AnimatePresence>
        {activeOutcomeTransition && (
          <AdventureOutcomeTransition
            key={finishTransitionKey ?? activeOutcomeTransition}
            outcome={activeOutcomeTransition}
            clearedStages={run.clearedStages}
            totalStages={run.stages.length}
            failuresCount={failuresCount}
            totalRounds={run.totalRounds}
            failedStageName={run.failedStageName ?? activeAssignment.stage.name}
            abortedMidBattle={run.abortedMidBattle}
            onComplete={handleCompleteOutcomeTransition}
          />
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="w-full max-w-[1320px] mx-auto px-4 sm:px-8 phone-landscape:px-3 py-6 phone-landscape:py-2 flex-1 space-y-6 phone-landscape:space-y-2.5">
        {/* Finished Run Summary + Name Input + Leaderboard OR Standalone Leaderboard Toggle */}
        {(isFinished || showLeaderboardOnly) ? (
          activeOutcomeTransition && !showLeaderboardOnly ? (
            <div className="min-h-[60vh]" aria-hidden="true" />
          ) : (
            <motion.div
              initial={{
                opacity: 0,
                y: showLeaderboardOnly ? 10 : run.status === 'VICTORY' ? 28 : -20,
                scale: showLeaderboardOnly ? 1 : 0.985,
              }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: showLeaderboardOnly ? 0.28 : 0.62,
                delay: showLeaderboardOnly ? 0 : 0.14,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="max-w-3xl mx-auto space-y-6 phone-landscape:space-y-3"
            >
            {isFinished && (
              <section className="rounded-2xl border border-[#D4A853]/55 bg-[#121824]/95 p-6 sm:p-7 phone-landscape:p-3.5 space-y-5 phone-landscape:space-y-2.5 shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
                  <div className="space-y-1">
                    <div
                      className={`text-xs font-bold tracking-wider ${
                        run.status === 'VICTORY' ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      {run.status === 'VICTORY'
                        ? '冒險全數通關'
                        : run.abortedMidBattle
                          ? '中途退出戰役 · 已直接紀錄排行榜'
                          : '冒險挑戰結束'}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black text-[#F4F1EA]">
                      {run.status === 'VICTORY'
                        ? `制霸 ${run.stages.length} 關！傳奇劍士凱旋`
                        : `止步於「${run.failedStageName ?? activeAssignment.stage.name}」`}
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      {run.abortedMidBattle
                        ? `本次中途退出已自動以「${run.autoRecordedPlayerName ?? '無名挑戰者'}」登錄排行榜，可於下方修改紀錄顯示名稱。`
                        : '無論通關或止步，皆可留下大名登錄至冒險排行榜，見證本次遠征戰績。'}
                    </p>
                  </div>

                  <div className="flex items-center gap-5 font-mono-num tabular-nums shrink-0">
                    <div>
                      <div className="text-[11px] text-[#94A3B8]">通關數</div>
                      <div className="text-2xl font-black text-[#F5C563]">
                        {run.clearedStages}/{run.stages.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#94A3B8]">失敗次數</div>
                      <div
                        className={`text-2xl font-black ${
                          failuresCount === 0 ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        {failuresCount} 次
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#94A3B8]">總回合</div>
                      <div className="text-2xl font-black text-[#F4F1EA]">{run.totalRounds}</div>
                    </div>
                  </div>
                </div>

                {run.stageRoundRecords && run.stageRoundRecords.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#CBD5E1]">各關卡回合紀錄明細</span>
                      <span className="font-mono-num text-[#F5C563] font-bold">
                        加總合計：{run.totalRounds} 回合
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {run.stageRoundRecords.map((rec, idx) => (
                        <span
                          key={`${rec.stageId}_${idx}`}
                          className={`inline-flex flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-mono-num tabular-nums ${
                            rec.cleared
                              ? 'border-[#34D399]/35 bg-[#064E3B]/25 text-[#A7F3D0]'
                              : 'border-[#F87171]/35 bg-[#7F1D1D]/25 text-[#FECACA]'
                          }`}
                        >
                          <span>
                            第 {rec.stageIndex + 1} 關「{rec.stageName}」{rec.rounds} 回合
                            {rec.cleared ? '' : '（未過關）'}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {run.usedCharacters.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#CBD5E1]">本次遠征出戰陣容</div>
                    <div className="flex flex-wrap gap-2">
                      {run.usedCharacters.map((cid, idx) => {
                        const c = CHARACTERS[cid];
                        return (
                          <div
                            key={`${cid}_${idx}`}
                            className="flex items-center gap-2 rounded-lg bg-[#0B0F17] border border-white/10 px-2.5 py-1.5"
                          >
                            <img
                              src={c.portraitUrl}
                              alt={c.name}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded object-cover object-top"
                            />
                            <span className="text-xs font-semibold text-[#F4F1EA]">{c.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Name Input Form (Submit for normal finish OR Update Name for immediate mid-battle abort record) */}
                {run.abortedMidBattle ? (
                  !hasRenamedAutoEntry ? (
                    <form
                      onSubmit={handleSubmitLeaderboard}
                      className="flex flex-col sm:flex-row gap-3 pt-1"
                    >
                      <input
                        type="text"
                        maxLength={24}
                        value={playerNameInput}
                        onChange={(e) => setPlayerNameInput(e.target.value)}
                        placeholder={`已以「${run.autoRecordedPlayerName ?? '無名挑戰者'}」寫入排行，可輸入新名稱更新`}
                        className="flex-1 rounded-lg bg-[#090D14] border border-white/20 focus:border-[#D4A853] focus:outline-none px-4 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#64748B]"
                        required
                      />
                      <button
                        type="submit"
                        disabled={!playerNameInput.trim() || submittingScore}
                        className="px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E5B85E] disabled:opacity-50 text-[#090C12] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {submittingScore ? '更新中…' : '更新排行榜名稱'}
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-[#064E3B]/35 border border-[#34D399]/40 px-4 py-3 text-xs text-[#A7F3D0]">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
                        已將排行榜紀錄名稱更新為「{playerNameInput.trim()}」！
                      </span>
                    </div>
                  )
                ) : !hasSubmittedThisRun ? (
                  <form
                    onSubmit={handleSubmitLeaderboard}
                    className="flex flex-col sm:flex-row gap-3 pt-1"
                  >
                    <input
                      type="text"
                      maxLength={24}
                      value={playerNameInput}
                      onChange={(e) => setPlayerNameInput(e.target.value)}
                      placeholder="請輸入你的名字（最多 24 字）"
                      className="flex-1 rounded-lg bg-[#090D14] border border-white/20 focus:border-[#D4A853] focus:outline-none px-4 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#64748B]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={!playerNameInput.trim() || submittingScore}
                      className="px-5 py-2.5 rounded-lg bg-[#C83E37] hover:bg-[#D94A43] disabled:opacity-50 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {submittingScore ? '登錄中…' : '登錄戰績至排行榜'}
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-[#064E3B]/35 border border-[#34D399]/40 px-4 py-3 text-xs text-[#A7F3D0]">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
                      已成功登錄「{playerNameInput.trim()}」的冒險紀錄！
                    </span>
                  </div>
                )}

                {submitError && (
                  <div className="rounded-lg border border-[#F87171]/45 bg-[#7F1D1D]/25 px-4 py-2.5 flex items-center gap-2 text-xs text-[#FECACA]">
                    <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeaderboardOnly(false);
                      onRestartRun();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E5B85E] text-[#090C12] text-sm font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>開啟新一輪冒險（共 {run.stages.length} 關）</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackToTitle}
                    className="px-5 py-2.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] border border-white/15 text-[#F4F1EA] text-sm font-bold transition-colors cursor-pointer"
                  >
                    回到主畫面
                  </button>
                </div>
              </section>
            )}

            {/* Leaderboard Table */}
            <section className="rounded-2xl border border-white/12 bg-[#111622]/95 p-6 phone-landscape:p-3.5 space-y-4 phone-landscape:space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-[#F5C563]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
                      冒險模式英雄排行榜
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#34D399]">
                      <Globe className="w-3 h-3" aria-hidden="true" />
                      <span>跨裝置同步</span>
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] font-mono-num">
                    依通過關卡數（多→少）、失敗次數（少→多）、總回合數（少→多）排序
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshBoard}
                  disabled={refreshingBoard || loadingBoard}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshingBoard ? 'animate-spin text-[#F5C563]' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{refreshingBoard ? '同步中…' : '重新整理'}</span>
                </button>
              </div>

              {boardError && (
                <div className="rounded-xl border border-[#F87171]/45 bg-[#7F1D1D]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#FECACA]">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" aria-hidden="true" />
                    <span>{boardError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshBoard}
                    className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    重新連線
                  </button>
                </div>
              )}

              {loadingBoard ? (
                <p className="text-center text-sm text-[#94A3B8] py-8">正在同步線上排行榜…</p>
              ) : leaderboard.length === 0 ? (
                <p className="text-center text-sm text-[#94A3B8] py-8">
                  尚無冒險排行榜紀錄。
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {leaderboard.map((entry, idx) => {
                    const isJustRecorded =
                      run.autoRecordedEntryId && entry.id === run.autoRecordedEntryId;
                    return (
                      <div
                        key={entry.id}
                        className={`py-3 flex items-center justify-between gap-4 text-sm ${
                          isJustRecorded ? 'bg-[#D4A853]/10 -mx-3 px-3 rounded-lg' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 text-center font-mono-num font-black ${
                              idx === 0
                                ? 'text-[#FACC15]'
                                : idx === 1
                                  ? 'text-[#CBD5E1]'
                                  : idx === 2
                                    ? 'text-[#FB923C]'
                                    : 'text-[#64748B]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#F4F1EA] truncate">
                                {entry.playerName}
                              </span>
                              {entry.clearedAll && (
                                <Crown className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                              )}
                              {isJustRecorded && (
                                <span className="text-[11px] font-semibold text-[#F5C563]">
                                  · 本次紀錄
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#94A3B8] truncate">
                              {entry.clearedAll
                                ? `制霸全部 ${entry.totalStages} 關`
                                : entry.failedStageName
                                  ? `止步於「${entry.failedStageName}」`
                                  : `通關 ${entry.stagesCleared} 關`}
                              {entry.usedCharacters.length > 0 && (
                                <span className="ml-2 text-[#64748B]">
                                  ·{' '}
                                  {entry.usedCharacters
                                    .map((id) => CHARACTERS[id]?.name ?? id)
                                    .join(' / ')}
                                </span>
                              )}
                            </div>
                            {entry.stageRoundRecords && entry.stageRoundRecords.length > 0 && (
                              <div className="text-[11px] font-mono-num text-[#64748B] truncate mt-0.5">
                                各關回合：
                                {entry.stageRoundRecords
                                  .map((r) => `第${r.stageIndex + 1}關 ${r.rounds}R`)
                                  .join(' + ')}{' '}
                                ＝ {entry.totalRounds} 回合
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="text-right font-mono-num tabular-nums shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              entry.clearedAll ? 'text-[#34D399]' : 'text-[#F5C563]'
                            }`}
                          >
                            {entry.stagesCleared}/{entry.totalStages} 關
                          </div>
                          <div
                            className={`text-[11px] font-semibold ${
                              (entry.failuresCount ?? 0) === 0
                                ? 'text-[#34D399]'
                                : 'text-[#FCA5A5]'
                            }`}
                          >
                            失敗 {entry.failuresCount ?? 0} 次
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">
                            累計 {entry.totalRounds} 回合
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </motion.div>
          )
        ) : (
          <>
            {run.lastStageFailedRetry &&
              run.lastStageFailedRetry.stageIndex === run.currentStageIndex && (
                <div className="rounded-xl border border-[#F59E0B]/55 bg-[#451A03]/65 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#FEF3C7]">
                  <div className="flex items-center gap-2 font-semibold">
                    <RotateCcw className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                    <span>
                      第 {run.lastStageFailedRetry.stageIndex + 1} 關「
                      {run.lastStageFailedRetry.stageName}」挑戰失敗，已消耗 1 次重來機會！請重新挑選陣容再次挑戰。
                    </span>
                  </div>
                  <span className="font-mono-num tabular-nums text-[#FDE68A] font-bold shrink-0">
                    剩餘重來 {retriesRemaining}/2 次 · 累計失敗 {failuresCount} 次
                  </span>
                </div>
              )}

            {/* Stage Sequence Roadmap (5x3 symmetrical grid on desktop, single-row scroll on phone-landscape) */}
            <section className="space-y-2.5 phone-landscape:space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base phone-landscape:text-xs font-bold text-[#F4F1EA]">
                  本輪冒險關卡進程（共 {run.stages.length} 關 · 最後三關為決戰之城連戰 · 剩餘重來{' '}
                  {retriesRemaining}/2 次）
                </h2>
                <button
                  type="button"
                  onClick={onRestartRun}
                  className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-[#F5C563] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>重開一輪冒險</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 phone-landscape:flex phone-landscape:flex-nowrap phone-landscape:overflow-x-auto phone-landscape:pb-1 arena-scroll gap-2.5 phone-landscape:gap-2">
                {run.stages.map((assignment, idx) => {
                  const isCleared = idx < run.clearedStages;
                  const isCurrent = idx === run.currentStageIndex;
                  const isLocked = idx > run.currentStageIndex;
                  const isInspected = idx === inspectedStageIdx;
                  const isFinale = Boolean(assignment.stage.isFinale);
                  const stageRoundRecord = (run.stageRoundRecords ?? []).find(
                    (rec) => rec.stageIndex === idx
                  );

                  return (
                    <button
                      key={assignment.stage.id}
                      type="button"
                      onClick={() => setInspectedStageIdx(idx)}
                      className={`rounded-xl p-3 phone-landscape:p-2 phone-landscape:w-40 phone-landscape:shrink-0 border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        isInspected
                          ? 'bg-[#182133] border-[#D4A853] shadow-lg'
                          : isCurrent
                            ? 'bg-[#151D2C] border-[#D4A853]/60'
                            : isCleared
                              ? 'bg-[#0F1E1A]/85 border-[#34D399]/35 opacity-95'
                              : isFinale
                                ? 'bg-[#191118]/90 border-[#F87171]/25 opacity-85 hover:opacity-100'
                                : 'bg-[#0D1119]/85 border-white/10 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                          <span
                            className={
                              isCurrent
                                ? 'text-[#F5C563] font-bold'
                                : isCleared
                                  ? 'text-[#34D399] font-bold'
                                  : isFinale
                                    ? 'text-[#FCA5A5] font-semibold'
                                    : 'text-[#64748B]'
                            }
                          >
                            第 {idx + 1} 關{isFinale ? ' · 終戰' : ''}
                          </span>
                          <div className="flex items-center gap-1">
                            {isCleared ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
                            ) : isLocked ? (
                              <Lock className="w-3.5 h-3.5 text-[#64748B]" />
                            ) : (
                              <Swords className="w-3.5 h-3.5 text-[#F5C563]" />
                            )}
                          </div>
                        </div>
                        <div className="font-display font-bold text-sm text-[#F4F1EA] mt-1 leading-snug">
                          {assignment.stage.name}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                          {isCleared
                            ? stageRoundRecord
                              ? `已通關 · ${stageRoundRecord.rounds} 回合`
                              : '已通關'
                            : isCurrent
                              ? '當前挑戰關卡'
                              : '通過前關解鎖'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Stage Info Panel + 2v2 Roster Selection */}
            <div className="grid grid-cols-1 lg:grid-cols-12 phone-landscape:grid-cols-12 gap-5 phone-landscape:gap-2.5 items-start">
              {/* Left: Detailed Stage Info Card */}
              <section className="lg:col-span-5 phone-landscape:col-span-5 phone-landscape:max-h-[calc(100dvh-145px)] phone-landscape:overflow-y-auto arena-scroll rounded-2xl border border-white/12 bg-[#111723]/95 p-5 phone-landscape:p-3 space-y-4 phone-landscape:space-y-2.5">
                <div className="border-b border-white/10 pb-3.5 phone-landscape:pb-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-semibold"
                      style={{ color: inspectedAssignment.stage.accentColor }}
                    >
                      第 {inspectedStageIdx + 1} 關 · {inspectedAssignment.stage.subtitle}
                    </span>
                    <span className="font-mono-num text-[#94A3B8]">2v2 對戰電腦</span>
                  </div>
                  <h3 className="font-display text-2xl phone-landscape:text-lg font-black text-[#F4F1EA] mt-1 phone-landscape:mt-0.5">
                    {inspectedAssignment.stage.name}
                  </h3>
                  <p className="text-xs text-[#CBD5E1] mt-2 leading-relaxed">
                    {inspectedAssignment.stage.description}
                  </p>
                </div>

                {/* Stage Special Modifiers / Roster Rules */}
                {inspectedAssignment.stage.stageRulesText &&
                  inspectedAssignment.stage.stageRulesText.length > 0 && (
                    <div className="space-y-2 border-b border-white/10 pb-3.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FCA5A5]">
                        <Swords className="w-4 h-4" aria-hidden="true" />
                        <span>關卡特殊規則與禁限限制</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-[#FECACA]">
                        {inspectedAssignment.stage.stageRulesText.map((rule, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-[#F87171] font-bold">·</span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Climate Rules */}
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5C563]">
                    <CloudSun className="w-4 h-4" aria-hidden="true" />
                    <span>關卡天象規則</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#E2E8F0]">
                    {inspectedAssignment.stage.climateRulesText.map((rule, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-[#D4A853] font-bold">·</span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Enemy Roster / Candidate Pool */}
                <div className="space-y-2.5 border-t border-white/10 pt-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#FCA5A5]">
                      <Skull className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {inspectedAssignment.stage.fixedEnemies
                          ? '敵方出戰陣容（固定 2v2）'
                          : `敵方出戰候選（${
                              inspectedAssignment.stage.enemyPool.length === CHARACTER_LIST.length
                                ? `全體 ${CHARACTER_LIST.length} 名角色任選 2 名`
                                : `${inspectedAssignment.stage.enemyPool.length} 選 2`
                            }）`}
                      </span>
                    </span>
                    <span className="text-[#94A3B8]">
                      {inspectedAssignment.stage.fixedEnemies ? '先鋒 ＋ 副將' : '將隨機指派 2 名對手'}
                    </span>
                  </div>

                  {inspectedAssignment.stage.fixedEnemies ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      {inspectedAssignment.stage.fixedEnemies.map((eid, slotIdx) => {
                        const enemy = CHARACTERS[eid];
                        return (
                          <button
                            key={`${eid}_${slotIdx}`}
                            type="button"
                            onClick={() => openCodexForChar(eid)}
                            title={`檢視 ${enemy.name} 角色圖鑑`}
                            className="rounded-lg bg-[#0A0E15] border border-[#FCA5A5]/20 hover:border-[#F5C563]/60 p-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                          >
                            <img
                              src={enemy.portraitUrl}
                              alt={enemy.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-12 rounded object-cover object-top shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold text-[#FCA5A5]">
                                {slotIdx === 0 ? '先鋒' : '副將'}
                              </div>
                              <div className="font-display text-sm font-bold text-[#F4F1EA] truncate">
                                {enemy.name}
                              </div>
                              <div className="text-[10px] text-[#94A3B8] truncate">
                                {enemy.roleTag ?? enemy.title}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : inspectedAssignment.stage.enemyPool.length === CHARACTER_LIST.length ? (
                    <div className="rounded-xl bg-[#0A0E15] border border-white/10 px-4 py-3 text-xs text-[#CBD5E1] leading-relaxed">
                      所有 {CHARACTER_LIST.length} 名參戰角色皆可能於此鎮守，進入關卡後將隨機派出其中 2 位強敵迎戰。
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {inspectedAssignment.stage.enemyPool.map((eid) => {
                        const enemy = CHARACTERS[eid];
                        return (
                          <button
                            key={eid}
                            type="button"
                            onClick={() => openCodexForChar(eid)}
                            title={`檢視 ${enemy.name} 角色圖鑑`}
                            className="rounded-lg bg-[#0A0E15] border border-white/10 hover:border-[#F5C563]/60 p-2 flex items-center gap-2 text-left transition-colors cursor-pointer"
                          >
                            <img
                              src={enemy.portraitUrl}
                              alt={enemy.name}
                              referrerPolicy="no-referrer"
                              className="w-9 h-11 rounded object-cover object-top shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-display text-xs font-bold text-[#F4F1EA] truncate">
                                {enemy.name}
                              </div>
                              <div className="text-[10px] text-[#94A3B8] truncate">
                                {enemy.roleTag ?? enemy.title}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Selected Player Team Preview & Enter Stage CTA */}
                <div className="border-t border-white/10 pt-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#93C5FD]">
                      第 {run.currentStageIndex + 1} 關我方出戰陣容（{selectedPair.length}/2）
                    </span>
                    <span className="text-[#94A3B8] font-mono-num">
                      先鋒 ＋ 副將
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {([0, 1] as const).map((slotIdx) => {
                      const cid = selectedPair[slotIdx];
                      const c = cid ? CHARACTERS[cid] : null;
                      return c ? (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => openCodexForChar(c.id)}
                          title={`檢視 ${c.name} 角色圖鑑`}
                          className="rounded-lg border border-[#D4A853]/35 hover:border-[#F5C563] bg-[#0B0F17] p-2.5 flex items-center gap-2.5 min-h-[62px] text-left transition-colors cursor-pointer"
                        >
                          <img
                            src={c.portraitUrl}
                            alt={c.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-12 rounded object-cover object-top shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[10px] text-[#93C5FD]">
                              {slotIdx === 0 ? '先鋒' : '副將'}
                            </div>
                            <div className="font-display text-sm font-bold text-[#F4F1EA] truncate">
                              {c.name}
                            </div>
                          </div>
                        </button>
                      ) : (
                        <div
                          key={slotIdx}
                          className="rounded-lg border border-white/12 bg-[#0B0F17] p-2.5 flex items-center gap-2.5 min-h-[62px]"
                        >
                          <span className="text-xs text-[#64748B]">
                            點擊右側選取{slotIdx === 0 ? '先鋒' : '副將'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {!isViewingCurrentStage && (
                    <button
                      type="button"
                      onClick={() => setInspectedStageIdx(run.currentStageIndex)}
                      className="w-full py-2 rounded-lg border border-[#D4A853]/40 text-xs font-semibold text-[#F5C563] hover:bg-[#D4A853]/10 transition-colors cursor-pointer"
                    >
                      切換回當前關卡：第 {run.currentStageIndex + 1} 關「{activeAssignment.stage.name}」
                    </button>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] pt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                      <span>冒險模式不套用 15 秒出牌計時（不限時思考）</span>
                    </span>
                    <span
                      className={`font-mono-num tabular-nums font-semibold ${
                        retriesRemaining > 0 ? 'text-[#FDE68A]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      重來機會 {retriesRemaining}/2
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={selectedPair.length !== 2}
                    onClick={handleLaunch}
                    className={`w-full py-3 rounded-xl text-sm font-black transition-all ${
                      selectedPair.length === 2
                        ? 'bg-[#C83E37] hover:bg-[#D94A43] text-white cursor-pointer shadow-lg'
                        : 'bg-white/10 text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {selectedPair.length === 2
                      ? `進入第 ${run.currentStageIndex + 1} 關「${activeAssignment.stage.name}」`
                      : `請先選擇 2 名本關出戰角色 (${selectedPair.length}/2)`}
                  </button>
                </div>
              </section>

              {/* Right: Character Selection Grid with Cross-Stage Lockout & Stage Restrictions */}
              <section className="lg:col-span-7 phone-landscape:col-span-7 rounded-2xl border border-white/12 bg-[#111723]/95 p-5 phone-landscape:p-3 space-y-4 phone-landscape:space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 phone-landscape:pb-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg phone-landscape:text-sm font-bold text-[#F4F1EA]">
                        挑選第 {run.currentStageIndex + 1} 關「{activeAssignment.stage.name}」出戰劍士（2 名）
                      </h3>
                      <button
                        type="button"
                        onClick={() => openCodexForChar(selectedPair[0] ?? 'akatsuki')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#38BDF8]/40 bg-[#0C4A6E]/35 hover:bg-[#0C4A6E]/55 text-[11px] font-semibold text-[#BAE6FD] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3 h-3 text-[#F5C563]" aria-hidden="true" />
                        <span>角色圖鑑 · 秘聞 {codexLoreUnlockedCount}/{CHARACTER_LIST.length}</span>
                      </button>
                    </div>
                    <p className="text-xs phone-landscape:text-[11px] text-[#94A3B8]">
                      每名角色選用出戰後需 {ADVENTURE_CHARACTER_COOLDOWN_STAGES} 關後才能再次選取（本關冷卻中 {cooldownLockedCount} 名 · 本關可選 {stageSelectableCount} 名）
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CLASS_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setClassFilter(opt.id)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          classFilter === opt.id
                            ? 'bg-[#D4A853] border-[#D4A853] text-[#090C12] font-bold'
                            : 'bg-[#0B0F17] border-white/12 text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 phone-landscape:grid-cols-4 gap-2.5 phone-landscape:gap-1.5 phone-landscape:max-h-[calc(100dvh-215px)] phone-landscape:overflow-y-auto arena-scroll phone-landscape:pr-0.5">
                  {CHARACTER_LIST.filter(
                    (char) => classFilter === 'ALL' || char.characterClass === classFilter
                  ).map((char) => {
                    const avail = availabilityMap[char.id];
                    const isCooldownLocked = Boolean(avail?.cooldownLocked);
                    const isAllowedByStage = Boolean(avail?.allowedByStage);
                    const isDisabled = !avail?.selectable;
                    const pickedOrder = selectedPair.indexOf(char.id);
                    const isPicked = pickedOrder !== -1;
                    const usageCount = profile.charUsageCounts?.[char.id] ?? 0;
                    const loreUnlocked = usageCount >= LORE_UNLOCK_MATCHES;

                    return (
                      <div
                        key={char.id}
                        className={`relative rounded-xl border p-2.5 phone-landscape:p-1.5 transition-all flex flex-col gap-2 phone-landscape:gap-1 ${
                          isDisabled
                            ? 'bg-[#090C12] border-white/5 opacity-55'
                            : isPicked
                              ? 'bg-[#1A2438] border-[#D4A853] shadow-lg'
                              : 'bg-[#0C111B] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <button
                          type="button"
                          aria-disabled={isDisabled}
                          onClick={() => {
                            if (!isDisabled) {
                              handleToggleCharacter(char.id);
                            }
                          }}
                          className={`text-left flex flex-col gap-2 phone-landscape:gap-1 w-full ${
                            isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <div className="relative h-28 phone-landscape:h-14 rounded-lg overflow-hidden bg-[#07090E] border border-white/10">
                            <img
                              src={char.portraitUrl}
                              alt={char.name}
                              referrerPolicy="no-referrer"
                              className={`w-full h-full object-cover object-top ${
                                isDisabled ? 'grayscale' : ''
                              }`}
                            />
                            {!isAllowedByStage ? (
                              <div className="absolute inset-0 bg-black/72 flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#FCA5A5] text-center px-1">
                                <Ban className="w-4 h-4" aria-hidden="true" />
                                <span>本關禁選</span>
                              </div>
                            ) : isCooldownLocked ? (
                              <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#94A3B8] text-center px-1">
                                <Lock className="w-4 h-4" aria-hidden="true" />
                                <span>冷卻中（還需 {avail.remainingCooldownStages} 關）</span>
                                {avail.unlockStageNumber !== null && (
                                  <span className="text-[10px] text-[#CBD5E1]">
                                    第 {avail.unlockStageNumber} 關解鎖
                                  </span>
                                )}
                              </div>
                            ) : (
                              avail?.emergencyUnlocked && (
                                <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500/90 text-[#090C12] text-[10px] font-black">
                                  池額豁免
                                </div>
                              )
                            )}
                            {isPicked && (
                              <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#D4A853] text-[#090C12] text-[10px] font-black">
                                {pickedOrder === 0 ? '先鋒' : '副將'}
                              </div>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-display text-sm font-bold text-[#F4F1EA] truncate">
                                {char.name}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                                  CLASS_BADGE_STYLE[char.characterClass]
                                }`}
                              >
                                {char.characterClass}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#CBD5E1] truncate mt-0.5">
                              {char.selectIntro}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-[10px] font-mono-num tabular-nums text-[#94A3B8]">
                              <span>
                                {char.id === 'nitona'
                                  ? `日光 ${char.maxHp}%`
                                  : `HP ${char.maxHp}`}
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                <Zap className="w-2.5 h-2.5 text-[#F5C563]" />
                                {char.baseSpeed}
                              </span>
                              {char.baseArmor > 0 && (
                                <span className="inline-flex items-center gap-0.5">
                                  <Shield className="w-2.5 h-2.5 text-[#60A5FA]" />
                                  {char.baseArmor}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/8 text-[10px]">
                          <span className="font-mono-num tabular-nums text-[#94A3B8] truncate">
                            出戰 {usageCount} 場
                            {loreUnlocked ? ' · 秘聞開' : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => openCodexForChar(char.id)}
                            title={`檢視 ${char.name} 隱藏背景故事與角色圖鑑`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/5 hover:bg-[#38BDF8]/20 border border-white/10 hover:border-[#38BDF8]/50 text-[#BAE6FD] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <BookOpen className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>圖鑑</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      <AdventureCharacterCodexModal
        isOpen={showCodex}
        onClose={() => setShowCodex(false)}
        initialCharId={codexInitialCharId}
      />
    </div>
  );
};
