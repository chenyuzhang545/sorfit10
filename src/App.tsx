/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { TitleScreen } from './components/TitleScreen';

const AdventureModeView = lazy(() =>
  import('./components/AdventureModeView').then((m) => ({ default: m.AdventureModeView }))
);
const BattleArena = lazy(() =>
  import('./components/BattleArena').then((m) => ({ default: m.BattleArena }))
);
const CharacterSelect = lazy(() =>
  import('./components/CharacterSelect').then((m) => ({ default: m.CharacterSelect }))
);
import {
  createNewAdventureRun,
  getAdventureStageCharAvailabilityMap,
} from './data/adventureStages';
import {
  getSelectableCharacters,
  isCharacterSelectableInDifficulty,
  sanitizeCharTupleForDifficulty,
} from './data/difficultyRules';
import { createInitialBattleState } from './engine/combatEngine';
import { getInitialRoomCodeFromUrl, useOnlineRoom } from './hooks/useOnlineRoom';
import type {
  AdventureRunState,
  AdventureStageRoundRecord,
} from './types/adventure';
import {
  getSavedAdventurePlayerName,
  submitAdventureLeaderboardEntryWithResult,
} from './utils/adventureLeaderboard';
import {
  BattleFormat,
  BattleState,
  CharacterId,
  GameDifficulty,
  GamePhase,
  PlayerSide,
} from './types/game';
import type { DraftState, MatchMode } from './types/multiplayer';
import {
  getAudioSettingsSnapshot,
  getBgmMuted,
  getSoundMuted,
  setBgmMuted,
  setBgmTheme,
  setSoundMuted,
  subscribeAudioSettings,
} from './utils/sound';

function createLocalDraft(): DraftState {
  const firstSide: PlayerSide = Math.random() < 0.5 ? 'left' : 'right';
  const secondSide: PlayerSide = firstSide === 'left' ? 'right' : 'left';
  return {
    firstSide,
    order: [firstSide, secondSide, firstSide, secondSide],
    step: 0,
    leftPicks: [null, null],
    rightPicks: [null, null],
  };
}

function pickAiRightTeam(
  excludeLeft?: CharacterId,
  difficulty: GameDifficulty = 'normal'
): [CharacterId, CharacterId] {
  const selectable = getSelectableCharacters(difficulty);
  const pool = excludeLeft ? selectable.filter((c) => c.id !== excludeLeft) : selectable;
  const first = pool[Math.floor(Math.random() * pool.length)] ?? selectable[0];
  const remaining = selectable.filter((c) => c.id !== first.id);
  const second = remaining[Math.floor(Math.random() * remaining.length)] ?? first;
  return [first.id, second.id];
}

export default function App() {
  const initialRoomFromUrl = getInitialRoomCodeFromUrl();
  const [phase, setPhase] = useState<GamePhase>(() => (initialRoomFromUrl ? 'SELECT' : 'TITLE'));
  const [battleFormat, setBattleFormat] = useState<BattleFormat>('2v2');
  const [leftCharIds, setLeftCharIds] = useState<[CharacterId, CharacterId]>([
    'akatsuki',
    'sotetsu',
  ]);
  const [rightCharIds, setRightCharIds] = useState<[CharacterId, CharacterId]>([
    'kagetsuki',
    'idiyas',
  ]);
  const [localDraft, setLocalDraft] = useState<DraftState>(() => createLocalDraft());
  const [matchMode, setMatchMode] = useState<MatchMode>(() =>
    initialRoomFromUrl ? 'ONLINE' : 'ONLINE'
  );
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const [turnTimerEnabled, setTurnTimerEnabled] = useState<boolean>(true);
  const [battleState, setBattleState] = useState<BattleState | null>(null);
  const [matchNonce, setMatchNonce] = useState<number>(0);
  const [bgmMuted, setBgmMutedState] = useState<boolean>(() => getBgmMuted());
  const [soundMuted, setSoundMutedState] = useState<boolean>(() => getSoundMuted());
  const [adventureRun, setAdventureRun] = useState<AdventureRunState>(() =>
    createNewAdventureRun()
  );
  const [activeAdventureStageIdx, setActiveAdventureStageIdx] = useState<number | null>(null);
  const [activeAdventureTeam, setActiveAdventureTeam] = useState<
    [CharacterId, CharacterId] | null
  >(null);

  const online = useOnlineRoom(matchMode === 'ONLINE');
  const autoJoinedRef = useRef<boolean>(false);

  useEffect(() => {
    return subscribeAudioSettings(() => {
      const snap = getAudioSettingsSnapshot();
      setBgmMutedState(snap.bgmMuted);
      setSoundMutedState(snap.soundMuted);
    });
  }, []);

  const handleToggleBgm = () => {
    if (bgmMuted || soundMuted) {
      setBgmMutedState(false);
      setBgmMuted(false);
      if (soundMuted) {
        setSoundMutedState(false);
        setSoundMuted(false);
      }
    } else {
      setBgmMutedState(true);
      setBgmMuted(true);
    }
  };

  const handleToggleSound = () => {
    const next = !soundMuted;
    setSoundMutedState(next);
    setSoundMuted(next);
  };

  const isOnlineBattle = Boolean(
    matchMode === 'ONLINE' &&
      online.room &&
      online.room.phase === 'BATTLE' &&
      online.room.battle &&
      online.yourSide
  );
  const isLocalBattle = Boolean(matchMode !== 'ONLINE' && phase === 'BATTLE' && battleState);
  const isBattleView = isOnlineBattle || isLocalBattle;

  // Automatically switch Japanese BGM theme between Character Select and Battle phases
  useEffect(() => {
    setBgmTheme(isBattleView ? 'battle' : 'select');
  }, [isBattleView]);

  // Clean up BGM on root unmount
  useEffect(() => {
    return () => {
      setBgmTheme(null);
    };
  }, []);

  // Auto-join room when opened from an invite URL (?room=XXXXXX)
  useEffect(() => {
    if (
      initialRoomFromUrl &&
      !autoJoinedRef.current &&
      matchMode === 'ONLINE' &&
      online.status === 'connected' &&
      !online.room
    ) {
      autoJoinedRef.current = true;
      online.joinRoom(initialRoomFromUrl, leftCharIds, difficulty);
    }
  }, [initialRoomFromUrl, matchMode, online, leftCharIds, difficulty]);

  // Sync local battleFormat with server room format when inside an online room
  useEffect(() => {
    if (matchMode === 'ONLINE' && online.room) {
      setBattleFormat(online.room.format);
    }
  }, [matchMode, online.room]);

  const handleLocalDraftPick = useCallback(
    (charId: CharacterId) => {
      if (!isCharacterSelectableInDifficulty(charId, difficulty)) return;
      setLocalDraft((prev) => {
        if (prev.step >= 4) return prev;
        const activeSide = prev.order[prev.step];
        const opponentPicks = activeSide === 'left' ? prev.rightPicks : prev.leftPicks;
        if (opponentPicks.includes(charId)) {
          return prev;
        }

      const nextLeft: [CharacterId | null, CharacterId | null] = [...prev.leftPicks];
      const nextRight: [CharacterId | null, CharacterId | null] = [...prev.rightPicks];
      const targetPicks = activeSide === 'left' ? nextLeft : nextRight;
      const slotIdx = targetPicks[0] === null ? 0 : 1;
      targetPicks[slotIdx] = charId;

      return {
        ...prev,
        step: prev.step + 1,
        leftPicks: nextLeft,
        rightPicks: nextRight,
      };
    });
  },
  [difficulty]
  );

  useEffect(() => {
    if (
      localDraft.step === 4 &&
      localDraft.leftPicks[0] &&
      localDraft.leftPicks[1] &&
      localDraft.rightPicks[0] &&
      localDraft.rightPicks[1]
    ) {
      setLeftCharIds([localDraft.leftPicks[0], localDraft.leftPicks[1]]);
      setRightCharIds([localDraft.rightPicks[0], localDraft.rightPicks[1]]);
    }
  }, [localDraft]);

  const handleResetLocalDraft = useCallback(() => {
    setLocalDraft(createLocalDraft());
  }, []);

  // AI auto-pick during offline 2v2 alternating draft
  useEffect(() => {
    if (
      matchMode !== 'AI' ||
      phase !== 'SELECT' ||
      battleFormat !== '2v2' ||
      localDraft.step >= 4
    ) {
      return;
    }
    const activeSide = localDraft.order[localDraft.step];
    if (activeSide !== 'right') return;

    const timer = window.setTimeout(() => {
      const opponentPicks = new Set(
        localDraft.leftPicks.filter((id): id is CharacterId => id !== null)
      );
      const ownPicks = new Set(
        localDraft.rightPicks.filter((id): id is CharacterId => id !== null)
      );
      const selectable = getSelectableCharacters(difficulty);
      const allowed = selectable.filter((c) => !opponentPicks.has(c.id));
      const distinctPool = allowed.filter((c) => !ownPicks.has(c.id));
      const pool = distinctPool.length > 0 ? distinctPool : allowed;
      if (pool.length === 0) return;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      handleLocalDraftPick(chosen.id);
    }, 600);

    return () => window.clearTimeout(timer);
  }, [matchMode, phase, battleFormat, localDraft, handleLocalDraftPick, difficulty]);

  const handleChangeDifficulty = (nextDifficulty: GameDifficulty) => {
    setDifficulty(nextDifficulty);
    if (nextDifficulty === 'simple') {
      const safeLeft = sanitizeCharTupleForDifficulty(leftCharIds, 'simple');
      const safeRight = sanitizeCharTupleForDifficulty(rightCharIds, 'simple');
      setLeftCharIds(safeLeft);
      setRightCharIds(safeRight);
      if (
        localDraft.leftPicks.some((id) => id && !isCharacterSelectableInDifficulty(id, 'simple')) ||
        localDraft.rightPicks.some((id) => id && !isCharacterSelectableInDifficulty(id, 'simple'))
      ) {
        setLocalDraft(createLocalDraft());
      }
      if (phase === 'ADVENTURE') {
        setPhase('TITLE');
      }
    }
    if (online.room && online.room.difficulty !== nextDifficulty) {
      online.leaveRoom();
    }
  };

  const handleChangeMatchMode = (nextMode: MatchMode) => {
    if (matchMode === 'ONLINE' && nextMode !== 'ONLINE' && online.room) {
      online.leaveRoom();
    }
    setMatchMode(nextMode);
    if (nextMode === 'AI') {
      setRightCharIds(pickAiRightTeam(leftCharIds[0], difficulty));
    }
    if (nextMode !== 'ONLINE' && battleFormat === '2v2') {
      setLocalDraft(createLocalDraft());
    }
  };

  const handleChangeBattleFormat = (nextFormat: BattleFormat) => {
    setBattleFormat(nextFormat);
    if (nextFormat === '2v2' && matchMode !== 'ONLINE') {
      setLocalDraft(createLocalDraft());
    }
    if (nextFormat === '1v1' && matchMode === 'AI') {
      setRightCharIds(pickAiRightTeam(leftCharIds[0], difficulty));
    }
    if (matchMode === 'ONLINE' && online.room && online.room.phase === 'SELECT') {
      online.updateFormat(nextFormat);
    }
  };

  const handleSelectLeft = (ids: [CharacterId, CharacterId]) => {
    setLeftCharIds(ids);
    if (matchMode === 'ONLINE' && online.room && online.yourSide === 'left') {
      online.updateTeam(ids);
    }
  };

  const handleSelectRight = (ids: [CharacterId, CharacterId]) => {
    setRightCharIds(ids);
    if (matchMode === 'ONLINE' && online.room && online.yourSide === 'right') {
      online.updateTeam(ids);
    }
  };

  const startNewLocalBattle = () => {
    if (battleFormat === '2v2') {
      if (
        localDraft.step < 4 ||
        !localDraft.leftPicks[0] ||
        !localDraft.leftPicks[1] ||
        !localDraft.rightPicks[0] ||
        !localDraft.rightPicks[1]
      ) {
        return;
      }
      const lTeam = sanitizeCharTupleForDifficulty(
        [localDraft.leftPicks[0], localDraft.leftPicks[1]],
        difficulty
      );
      const rTeam = sanitizeCharTupleForDifficulty(
        [localDraft.rightPicks[0], localDraft.rightPicks[1]],
        difficulty
      );
      setLeftCharIds(lTeam);
      setRightCharIds(rTeam);
      const initial = createInitialBattleState(lTeam, rTeam, '2v2', {
        turnTimerEnabled,
        difficulty,
      });
      setBattleState(initial);
      setMatchNonce((n) => n + 1);
      setPhase('BATTLE');
      return;
    }

    const safeLeft = sanitizeCharTupleForDifficulty(leftCharIds, difficulty);
    const safeRight = sanitizeCharTupleForDifficulty(rightCharIds, difficulty);
    const initial = createInitialBattleState(safeLeft, safeRight, battleFormat, {
      turnTimerEnabled,
      difficulty,
    });
    setBattleState(initial);
    setMatchNonce((n) => n + 1);
    setPhase('BATTLE');
  };

  const handleLocalBackToSelect = () => {
    setPhase('SELECT');
    setBattleState(null);
    setActiveAdventureStageIdx(null);
    setActiveAdventureTeam(null);
    if (battleFormat === '2v2') {
      setLocalDraft(createLocalDraft());
    } else if (matchMode === 'AI') {
      setRightCharIds(pickAiRightTeam(leftCharIds[0], difficulty));
    }
  };

  const handleOpenAdventure = () => {
    if (difficulty !== 'normal') {
      return;
    }
    if (matchMode === 'ONLINE' && online.room) {
      online.leaveRoom();
    }
    setActiveAdventureStageIdx(null);
    setActiveAdventureTeam(null);
    setBattleState(null);
    if (adventureRun.status !== 'IN_PROGRESS') {
      setAdventureRun(createNewAdventureRun());
    }
    setPhase('ADVENTURE');
  };

  const handleStartAdventureBattle = (
    stageIndex: number,
    playerTeam: [CharacterId, CharacterId]
  ) => {
    const assignment = adventureRun.stages[stageIndex];
    if (!assignment) return;
    if (playerTeam[0] === playerTeam[1]) return;
    const availability = getAdventureStageCharAvailabilityMap(
      assignment.stage,
      stageIndex,
      adventureRun.lastUsedStageByChar
    );
    if (!availability[playerTeam[0]]?.selectable || !availability[playerTeam[1]]?.selectable) {
      return;
    }
    if (matchMode === 'ONLINE' && online.room) {
      online.leaveRoom();
    }
    setMatchMode('AI');
    setBattleFormat('2v2');
    setLeftCharIds(playerTeam);
    setRightCharIds(assignment.enemies);
    setActiveAdventureStageIdx(stageIndex);
    setActiveAdventureTeam(playerTeam);
    const initial = createInitialBattleState(playerTeam, assignment.enemies, '2v2', {
      climateProfile: assignment.stage.climateProfile,
      turnTimerEnabled: false,
      difficulty: 'normal',
      enemyBaseSpeedBonus: assignment.stage.enemyBaseSpeedBonus,
      enemyAtkBonus: assignment.stage.enemyAtkBonus,
    });
    setBattleState(initial);
    setMatchNonce((n) => n + 1);
    setPhase('BATTLE');
  };

  const handleFinishAdventureStageBattle = (
    winner: PlayerSide | 'DRAW',
    rounds: number
  ) => {
    const teamUsed = activeAdventureTeam ?? leftCharIds;
    const stageRoundsUsed = Math.max(1, rounds);

    setAdventureRun((prev) => {
      const currentAssignment = prev.stages[prev.currentStageIndex];
      const nextUsed = Array.from(new Set([...prev.usedCharacters, teamUsed[0], teamUsed[1]]));
      const nextLastUsed: Partial<Record<CharacterId, number>> = {
        ...(prev.lastUsedStageByChar ?? {}),
        [teamUsed[0]]: prev.currentStageIndex,
        [teamUsed[1]]: prev.currentStageIndex,
      };
      const record: AdventureStageRoundRecord = {
        stageIndex: prev.currentStageIndex,
        stageId: currentAssignment?.stage.id ?? `stage_${prev.currentStageIndex}`,
        stageName: currentAssignment?.stage.name ?? `第 ${prev.currentStageIndex + 1} 關`,
        rounds: stageRoundsUsed,
        cleared: winner === 'left',
      };
      const nextStageRoundRecords = [...(prev.stageRoundRecords ?? []), record];
      const nextRounds = nextStageRoundRecords.reduce((sum, item) => sum + item.rounds, 0);
      if (winner === 'left') {
        const nextCleared = prev.clearedStages + 1;
        const clearedAll = nextCleared >= prev.stages.length;
        return {
          ...prev,
          clearedStages: nextCleared,
          currentStageIndex: clearedAll ? prev.currentStageIndex : prev.currentStageIndex + 1,
          lastStageFailedRetry: null,
          usedCharacters: nextUsed,
          lastUsedStageByChar: nextLastUsed,
          stageRoundRecords: nextStageRoundRecords,
          totalRounds: nextRounds,
          status: clearedAll ? 'VICTORY' : 'IN_PROGRESS',
        };
      }

      const currentRetries = prev.retriesRemaining ?? 2;
      const nextFailures = (prev.failuresCount ?? 0) + 1;
      const stageName = currentAssignment?.stage.name ?? `第 ${prev.currentStageIndex + 1} 關`;

      if (currentRetries > 0) {
        const nextRetries = currentRetries - 1;
        return {
          ...prev,
          retriesRemaining: nextRetries,
          failuresCount: nextFailures,
          lastStageFailedRetry: {
            stageIndex: prev.currentStageIndex,
            stageName,
            retriesRemaining: nextRetries,
            attemptNumber: nextFailures,
          },
          usedCharacters: nextUsed,
          lastUsedStageByChar: nextLastUsed,
          stageRoundRecords: nextStageRoundRecords,
          totalRounds: nextRounds,
          status: 'IN_PROGRESS',
        };
      }

      return {
        ...prev,
        retriesRemaining: 0,
        failuresCount: nextFailures,
        lastStageFailedRetry: null,
        usedCharacters: nextUsed,
        lastUsedStageByChar: nextLastUsed,
        stageRoundRecords: nextStageRoundRecords,
        totalRounds: nextRounds,
        status: 'DEFEAT',
        failedStageName: stageName,
      };
    });
    setBattleState(null);
    setActiveAdventureStageIdx(null);
    setActiveAdventureTeam(null);
    setPhase('ADVENTURE');
  };

  const handleAbortAdventureBattle = (rounds: number) => {
    const teamUsed = activeAdventureTeam ?? leftCharIds;
    const runIdSnapshot = adventureRun.runId;
    const currentAssignment = adventureRun.stages[adventureRun.currentStageIndex];
    const stageName = currentAssignment?.stage.name ?? '未知關卡';
    const nextUsed = Array.from(
      new Set([...adventureRun.usedCharacters, teamUsed[0], teamUsed[1]])
    );
    const nextLastUsed: Partial<Record<CharacterId, number>> = {
      ...(adventureRun.lastUsedStageByChar ?? {}),
      [teamUsed[0]]: adventureRun.currentStageIndex,
      [teamUsed[1]]: adventureRun.currentStageIndex,
    };
    const abortRecord: AdventureStageRoundRecord = {
      stageIndex: adventureRun.currentStageIndex,
      stageId: currentAssignment?.stage.id ?? `stage_${adventureRun.currentStageIndex}`,
      stageName,
      rounds: Math.max(1, rounds),
      cleared: false,
    };
    const nextStageRoundRecords = [...(adventureRun.stageRoundRecords ?? []), abortRecord];
    const nextRounds = nextStageRoundRecords.reduce((sum, item) => sum + item.rounds, 0);
    const recordedName = getSavedAdventurePlayerName() || '無名挑戰者';

    setAdventureRun((prev) => ({
      ...prev,
      lastStageFailedRetry: null,
      usedCharacters: nextUsed,
      lastUsedStageByChar: nextLastUsed,
      stageRoundRecords: nextStageRoundRecords,
      totalRounds: nextRounds,
      status: 'DEFEAT',
      failedStageName: `${stageName}（中途退出）`,
      abortedMidBattle: true,
      autoRecordedPlayerName: recordedName,
    }));

    void submitAdventureLeaderboardEntryWithResult({
      playerName: recordedName,
      stagesCleared: adventureRun.clearedStages,
      totalStages: adventureRun.stages.length,
      clearedAll: false,
      failuresCount: adventureRun.failuresCount ?? 0,
      totalRounds: nextRounds,
      stageRoundRecords: nextStageRoundRecords,
      usedCharacters: nextUsed,
      failedStageName: `${stageName}（中途退出）`,
      canRename: true,
    })
      .then(({ entry }) => {
        setAdventureRun((prev) =>
          prev.runId === runIdSnapshot ? { ...prev, autoRecordedEntryId: entry.id } : prev
        );
      })
      .catch((err) => {
        console.error('Mid-battle adventure leaderboard submit error:', err);
      });

    setBattleState(null);
    setActiveAdventureStageIdx(null);
    setActiveAdventureTeam(null);
    setPhase('ADVENTURE');
  };

  // Online active battle view
  if (
    isOnlineBattle &&
    online.room &&
    online.room.battle &&
    online.yourSide
  ) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0B0E14]" />}>
        <BattleArena
          key={`online_${online.room.roomCode}_${online.room.matchSeq}`}
        initialBattle={online.room.battle}
        matchMode="ONLINE"
        onRematch={online.voteRematch}
        onBackToSelect={online.backToSelect}
        bgmMuted={bgmMuted}
        soundMuted={soundMuted}
        onToggleBgm={handleToggleBgm}
        onToggleSound={handleToggleSound}
        onlineCtx={{
          yourSide: online.yourSide,
          room: online.room,
          connectionStatus: online.status,
          latencyMs: online.latencyMs,
          errorMsg: online.errorMsg,
          noticeMsg: online.noticeMsg,
          lastBattleEvent: online.lastBattleEvent,
          onSelectTarget: online.selectTarget,
          onSelectAllyTarget: online.selectAllyTarget,
          onSwapPositions: online.swapPositions,
          onPassTurn: online.passTurn,
          onPlayCard: online.playOnlineCard,
          onDiscardCard: online.discardOnlineCard,
          onSubmitShulkVision: online.submitShulkVision,
          onSubmitAilanImprison: online.submitAilanImprison,
          onVoteRematch: online.voteRematch,
          onBackToSelect: online.backToSelect,
          onForceReconnect: online.forceReconnect,
          onClearError: online.clearError,
        }}
        />
      </Suspense>
    );
  }

  // Offline local / AI / Adventure battle view
  if (isLocalBattle && battleState) {
    const activeAdventureAssignment =
      activeAdventureStageIdx !== null ? adventureRun.stages[activeAdventureStageIdx] : null;
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0B0E14]" />}>
        <BattleArena
          key={matchNonce}
        initialBattle={battleState}
        matchMode={matchMode}
        onRematch={startNewLocalBattle}
        onBackToSelect={handleLocalBackToSelect}
        bgmMuted={bgmMuted}
        soundMuted={soundMuted}
        onToggleBgm={handleToggleBgm}
        onToggleSound={handleToggleSound}
        adventureCtx={
          activeAdventureAssignment && activeAdventureStageIdx !== null
            ? {
                stageIndex: activeAdventureStageIdx,
                totalStages: adventureRun.stages.length,
                stageId: activeAdventureAssignment.stage.id,
                stageName: activeAdventureAssignment.stage.name,
                climateRulesText: activeAdventureAssignment.stage.climateRulesText,
                retriesRemaining: adventureRun.retriesRemaining ?? 2,
                onFinishStageBattle: handleFinishAdventureStageBattle,
                onAbortAdventure: handleAbortAdventureBattle,
              }
            : undefined
        }
      />
      </Suspense>
    );
  }

  if (phase === 'TITLE') {
    return (
      <TitleScreen
        difficulty={difficulty}
        onChangeDifficulty={handleChangeDifficulty}
        onStartAdventure={handleOpenAdventure}
        onEnterBattleLobby={() => setPhase('SELECT')}
        bgmMuted={bgmMuted}
        soundMuted={soundMuted}
        onToggleBgm={handleToggleBgm}
        onToggleSound={handleToggleSound}
      />
    );
  }

  if (phase === 'ADVENTURE') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0B0E14]" />}>
        <AdventureModeView
          run={adventureRun}
          onLaunchStageBattle={handleStartAdventureBattle}
          onRestartRun={() => setAdventureRun(createNewAdventureRun())}
          onBackToTitle={() => setPhase('TITLE')}
          bgmMuted={bgmMuted}
          soundMuted={soundMuted}
          onToggleBgm={handleToggleBgm}
          onToggleSound={handleToggleSound}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0B0E14]" />}>
      <CharacterSelect
        difficulty={difficulty}
        battleFormat={matchMode === 'ONLINE' && online.room ? online.room.format : battleFormat}
        leftCharIds={leftCharIds}
        rightCharIds={rightCharIds}
        draft={matchMode === 'ONLINE' ? (online.room?.draft ?? null) : localDraft}
        matchMode={matchMode}
        turnTimerEnabled={
          matchMode === 'ONLINE' && online.room ? online.room.turnTimerEnabled : turnTimerEnabled
        }
        onToggleTurnTimer={(enabled) => {
          setTurnTimerEnabled(enabled);
          if (matchMode === 'ONLINE' && online.room && online.room.phase === 'SELECT') {
            online.updateTimer(enabled);
          }
        }}
        onChangeBattleFormat={handleChangeBattleFormat}
        onSelectLeft={handleSelectLeft}
        onSelectRight={handleSelectRight}
        onDraftPick={matchMode === 'ONLINE' ? online.draftPick : handleLocalDraftPick}
        onResetDraft={matchMode === 'ONLINE' ? online.resetDraft : handleResetLocalDraft}
        onChangeMatchMode={handleChangeMatchMode}
        onStartBattle={startNewLocalBattle}
        bgmMuted={bgmMuted}
        soundMuted={soundMuted}
        onToggleBgm={handleToggleBgm}
        onToggleSound={handleToggleSound}
        onlineStatus={online.status}
        onlineRoom={online.room}
        yourSide={online.yourSide}
        onlineError={online.errorMsg}
        onlineNotice={online.noticeMsg}
        openRooms={online.openRooms}
        latencyMs={online.latencyMs}
        isJoiningOrCreating={online.isJoiningOrCreating}
        onCreateRoom={() => online.createRoom(leftCharIds, battleFormat, turnTimerEnabled, difficulty)}
        onJoinRoom={(code) => online.joinRoom(code, leftCharIds, difficulty)}
        onLeaveRoom={online.leaveRoom}
        onRefreshRooms={online.refreshRooms}
        onForceReconnect={online.forceReconnect}
        onSetReady={online.setReady}
        onBackToTitle={() => setPhase('TITLE')}
        onOpenAdventure={handleOpenAdventure}
      />
    </Suspense>
  );
}
