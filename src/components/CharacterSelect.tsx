import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Link2,
  Lock,
  LogOut,
  Music,
  QrCode,
  RefreshCw,
  RotateCcw,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  CELESA_SUMMON_META,
  CHARACTER_LIST,
  CHARACTERS,
  DAI_CAPACITOR_COMBOS,
} from '../data/characters';
import {
  CARD_CATEGORY_META,
  getCharacterCombatBonuses,
} from '../data/characterCombatBonuses';
import {
  getEffectiveAkatsukiEdgeDeck,
  getEffectiveAnastasiaChaosDeck,
  getEffectiveCharacterDefinition,
  getEffectiveEndaratHellDeck,
  isCharacterSelectableInDifficulty,
} from '../data/difficultyRules';
import { ClimateCompendiumModal } from './ClimateCompendiumModal';
import { CharacterGalleryModal } from './CharacterGalleryModal';
import { AmbientClimateBackground, useAmbientClimate } from './AmbientClimateBackground';
import { AudioSettingsControl } from './AudioSettingsControl';
import {
  AchievementModal,
  AchievementToast,
  ProfileAchievementStrip,
} from './AchievementUI';
import { BeginnerTutorialModal } from './BeginnerTutorialModal';
import {
  ACHIEVEMENTS,
  type AchievementDefinition,
  getUnlockedAchievements,
  recordTutorialCompleted,
  usePlayerProfile,
} from '../utils/achievements';
import { extractRoomCode, type ConnectionStatus } from '../hooks/useOnlineRoom';
import type {
  BattleFormat,
  CharacterClass,
  CharacterDefinition,
  CharacterId,
  GameDifficulty,
  PlayerSide,
} from '../types/game';
import type { DraftState, MatchMode, RoomPublicState, RoomSummary } from '../types/multiplayer';

const CLASS_FILTER_OPTIONS: Array<{ id: 'ALL' | CharacterClass; label: string }> = [
  { id: 'ALL', label: '全部' },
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

interface CharacterSelectProps {
  difficulty: GameDifficulty;
  battleFormat: BattleFormat;
  leftCharIds: [CharacterId, CharacterId];
  rightCharIds: [CharacterId, CharacterId];
  draft: DraftState | null;
  matchMode: MatchMode;
  turnTimerEnabled: boolean;
  onToggleTurnTimer: (enabled: boolean) => void;
  onChangeBattleFormat: (format: BattleFormat) => void;
  onSelectLeft: (ids: [CharacterId, CharacterId]) => void;
  onSelectRight: (ids: [CharacterId, CharacterId]) => void;
  onDraftPick: (charId: CharacterId) => void;
  onResetDraft: () => void;
  onChangeMatchMode: (mode: MatchMode) => void;
  onStartBattle: () => void;
  bgmMuted: boolean;
  soundMuted: boolean;
  onToggleBgm: () => void;
  onToggleSound: () => void;
  // Online multiplayer props
  onlineStatus: ConnectionStatus;
  onlineRoom: RoomPublicState | null;
  yourSide: PlayerSide | null;
  onlineError: string | null;
  onlineNotice: string | null;
  openRooms: RoomSummary[];
  latencyMs: number | null;
  isJoiningOrCreating: boolean;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onRefreshRooms: () => void;
  onForceReconnect: () => void;
  onSetReady: (ready: boolean) => void;
  onBackToTitle?: () => void;
  onOpenAdventure?: () => void;
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  difficulty,
  battleFormat,
  leftCharIds,
  rightCharIds,
  draft,
  matchMode,
  turnTimerEnabled,
  onToggleTurnTimer,
  onChangeBattleFormat,
  onSelectLeft,
  onSelectRight,
  onDraftPick,
  onResetDraft,
  onChangeMatchMode,
  onStartBattle,
  bgmMuted,
  soundMuted,
  onToggleBgm,
  onToggleSound,
  onlineStatus,
  onlineRoom,
  yourSide,
  onlineError,
  onlineNotice,
  openRooms,
  latencyMs,
  isJoiningOrCreating,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onRefreshRooms,
  onForceReconnect,
  onSetReady,
  onBackToTitle,
  onOpenAdventure,
}) => {
  const [lobbyStep, setLobbyStep] = useState<1 | 2 | 3>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('room')) {
      return 3;
    }
    return onlineRoom ? 3 : 1;
  });
  const profile = usePlayerProfile();
  const unlockedAchievementCount = getUnlockedAchievements(profile).length;
  const [showAchievements, setShowAchievements] = useState(false);
  const [pendingModePrompt, setPendingModePrompt] = useState<MatchMode | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialGoToStep2, setTutorialGoToStep2] = useState(false);
  const [unlockedToast, setUnlockedToast] = useState<AchievementDefinition[]>([]);
  const [inspectChar, setInspectChar] = useState<CharacterDefinition | null>(null);
  const [showGallery, setShowGallery] = useState(false);
  const [galleryCharId, setGalleryCharId] = useState<CharacterId>('akatsuki');
  const [showClimateCompendium, setShowClimateCompendium] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<{ left: 0 | 1; right: 0 | 1 }>({
    left: 0,
    right: 0,
  });
  const [draftClassFilter, setDraftClassFilter] = useState<'ALL' | CharacterClass>('ALL');
  const [rosterClassFilter, setRosterClassFilter] = useState<Record<PlayerSide, 'ALL' | CharacterClass>>({
    left: 'ALL',
    right: 'ALL',
  });
  const [draftPreviewCharId, setDraftPreviewCharId] = useState<CharacterId>('akatsuki');
  const [floatingSelection, setFloatingSelection] = useState<{
    charId: CharacterId;
    contextLabel: string;
  } | null>(null);
  const [isFloatingCollapsed, setIsFloatingCollapsed] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const openFloatingCharInfo = (charId: CharacterId, contextLabel: string) => {
    setFloatingSelection({ charId, contextLabel });
    setIsFloatingCollapsed(false);
  };

  const getMatchModeLabel = (mode: MatchMode) =>
    mode === 'ONLINE' ? '跨裝置連線對戰' : mode === 'AI' ? '對戰電腦 AI' : '單機雙人對戰';

  useEffect(() => {
    if (onlineRoom) {
      setLobbyStep(3);
    }
  }, [onlineRoom]);

  useEffect(() => {
    if (lobbyStep !== 3) {
      setFloatingSelection(null);
    }
  }, [lobbyStep]);

  useEffect(() => {
    if (!floatingSelection) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !inspectChar &&
        !showGallery &&
        !showClimateCompendium &&
        !showRules &&
        !showQrModal &&
        !showTutorial &&
        !showAchievements &&
        !pendingModePrompt
      ) {
        setFloatingSelection(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    floatingSelection,
    inspectChar,
    showGallery,
    showClimateCompendium,
    showRules,
    showQrModal,
    showTutorial,
    showAchievements,
    pendingModePrompt,
  ]);

  const is2v2 = battleFormat === '2v2';
  const isOnline = matchMode === 'ONLINE';
  const activeDifficulty: GameDifficulty = isOnline && onlineRoom ? onlineRoom.difficulty : difficulty;
  const effectiveLeftIds = isOnline && onlineRoom ? onlineRoom.leftCharIds : leftCharIds;
  const effectiveRightIds = isOnline && onlineRoom ? onlineRoom.rightCharIds : rightCharIds;

  const leftTeam = [
    getEffectiveCharacterDefinition(effectiveLeftIds[0], activeDifficulty),
    getEffectiveCharacterDefinition(effectiveLeftIds[1], activeDifficulty),
  ] as const;
  const rightTeam = [
    getEffectiveCharacterDefinition(effectiveRightIds[0], activeDifficulty),
    getEffectiveCharacterDefinition(effectiveRightIds[1], activeDifficulty),
  ] as const;

  const isDraftComplete = !is2v2 || Boolean(draft && draft.step >= 4);
  const onlineBothConnected = Boolean(
    onlineRoom && onlineRoom.leftConnected && onlineRoom.rightConnected
  );

  const getInviteUrl = (roomCode: string): string => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  };

  useEffect(() => {
    if (!onlineRoom?.roomCode) {
      setQrDataUrl(null);
      setShowQrModal(false);
      setManualCopyUrl(null);
      return;
    }
    let cancelled = false;
    const inviteUrl = getInviteUrl(onlineRoom.roomCode);
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0B0E14', light: '#F4F1EA' },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [onlineRoom?.roomCode]);

  const copyTextSafely = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyInvite = async (kind: 'code' | 'link') => {
    if (!onlineRoom) return;
    const text = kind === 'code' ? onlineRoom.roomCode : getInviteUrl(onlineRoom.roomCode);
    const copied = await copyTextSafely(text);
    if (copied) {
      setManualCopyUrl(null);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } else {
      setManualCopyUrl(text);
    }
  };

  const handleNativeShare = async () => {
    if (!onlineRoom || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: '刃鳴決鬥 · 跨裝置連線對戰邀請',
        text: `來一場刃鳴決鬥吧！房號：${onlineRoom.roomCode}`,
        url: getInviteUrl(onlineRoom.roomCode),
      });
    } catch {
      // user cancelled share sheet
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const renderRosterColumn = (
    teamKey: PlayerSide,
    sideLabel: string,
    teamIds: [CharacterId, CharacterId],
    onChangeTeam: (ids: [CharacterId, CharacterId]) => void
  ) => {
    const isRightColumn = teamKey === 'right';
    const editingSlot = is2v2 ? activeSlot[teamKey] : 0;
    const selectedId = teamIds[editingSlot];
    const selected = getEffectiveCharacterDefinition(selectedId, activeDifficulty);

    // Before joining a room, let user pre-pick their Left team characters smoothly;
    // in AI mode, computer picks its own character(s) and locks the right column
    const isLockedInOnline =
      isOnline &&
      (onlineRoom
        ? yourSide !== null && yourSide !== teamKey
        : isRightColumn);
    const isLockedByAi = !isOnline && matchMode === 'AI' && isRightColumn;
    const isColumnLocked = isLockedInOnline || isLockedByAi;
    const isMyOnlineColumn = isOnline && onlineRoom && yourSide === teamKey;
    const isSlotReady =
      isOnline && onlineRoom
        ? teamKey === 'left'
          ? onlineRoom.leftReady
          : onlineRoom.rightReady
        : false;
    const isSlotConnected =
      isOnline && onlineRoom
        ? teamKey === 'left'
          ? onlineRoom.leftConnected
          : onlineRoom.rightConnected
        : true;

    const handlePickChar = (charId: CharacterId) => {
      if (isColumnLocked) return;
      if (!isCharacterSelectableInDifficulty(charId, activeDifficulty)) return;
      const next: [CharacterId, CharacterId] = [...teamIds] as [CharacterId, CharacterId];
      next[editingSlot] = charId;
      onChangeTeam(next);
      const teamName = teamKey === 'left' ? '左方' : '右方';
      const slotName = is2v2 ? (editingSlot === 0 ? '前鋒' : '副將') : '出戰';
      openFloatingCharInfo(charId, `${teamName}${slotName}已選`);
    };

    const subtitle = isOnline
      ? onlineRoom
        ? yourSide === teamKey
          ? is2v2
            ? '由你操控這 2 名劍士（點擊角色即可即時切換）'
            : '由你操控這位劍士（點擊角色即可即時切換）'
          : isSlotConnected
            ? '對手已連線 · 陣容即時同步中'
            : '等待對手加入此位置…'
        : isRightColumn
          ? '待加入房間後由對手操控'
          : '可先預選你的出戰角色，再建立或加入房間'
      : isRightColumn
        ? matchMode === 'AI'
          ? '由電腦 AI 自動挑選角色並控制出牌'
          : is2v2
            ? '由玩家 2 操控 2 名角色出牌與選取目標'
            : '由玩家 2 操控出牌'
        : is2v2
          ? '由玩家 1 操控 2 名角色出牌與選取目標'
          : '由玩家 1 操控出牌';

    return (
      <section
        className={`flex flex-col gap-4 phone-landscape:gap-2 rounded-xl border p-5 phone-landscape:p-2.5 transition-colors ${
          isMyOnlineColumn
            ? 'bg-[#151C29]/95 border-[#D4A853]/70'
            : 'bg-[#131822]/90 border-white/10'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 phone-landscape:pb-1.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA]">{sideLabel}</h2>
              {isMyOnlineColumn && (
                <span className="text-[11px] font-bold text-[#F5C563]">（你的隊伍）</span>
              )}
            </div>
            <p className="text-xs phone-landscape:text-[11px] text-[#94A3B8]">{subtitle}</p>
          </div>

          {isLockedByAi && (
            <div className="inline-flex items-center gap-1 text-xs font-bold text-[#F5C563] whitespace-nowrap shrink-0">
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI 自動選定</span>
            </div>
          )}

          {isOnline && onlineRoom && (
            <div className="text-right shrink-0">
              <div
                className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${
                  !isSlotConnected
                    ? 'text-[#64748B]'
                    : isSlotReady
                      ? 'text-[#34D399]'
                      : 'text-[#F5C563]'
                }`}
              >
                {isSlotReady && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                {!isSlotConnected ? '等待加入' : isSlotReady ? '已準備就緒' : '選角中'}
              </div>
            </div>
          )}
        </div>

        {/* 2-Slot Team Selector (shown only in 2v2 mode) */}
        {is2v2 && (
          <div className="grid grid-cols-2 gap-2.5 phone-landscape:gap-1.5">
            {([0, 1] as const).map((slotIdx) => {
              const slotChar = getEffectiveCharacterDefinition(teamIds[slotIdx], activeDifficulty);
              const isEditing = editingSlot === slotIdx && !isColumnLocked;
              return (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => setActiveSlot((prev) => ({ ...prev, [teamKey]: slotIdx }))}
                  className={`flex items-center gap-3 phone-landscape:gap-2 rounded-lg p-2.5 phone-landscape:p-1.5 border text-left transition-all cursor-pointer ${
                    isEditing
                      ? 'bg-[#1E2636] border-[#D4A853] shadow-md'
                      : 'bg-[#0D1118]/80 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="w-11 h-14 phone-landscape:w-9 phone-landscape:h-11 rounded overflow-hidden border border-white/15 bg-[#0B0E14] shrink-0">
                    <img
                      src={slotChar.portraitUrl}
                      alt={slotChar.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-top ${
                        isRightColumn ? '-scale-x-100' : ''
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-[#F5C563] whitespace-nowrap">
                        {slotIdx === 0 ? '1號位 · 前鋒' : '2號位 · 副將'}
                      </span>
                      {isEditing && (
                        <span className="text-[10px] text-[#34D399] font-medium whitespace-nowrap">
                          選取中
                        </span>
                      )}
                    </div>
                    <div className="font-display font-bold text-base text-[#F4F1EA] truncate">
                      {slotChar.name}
                    </div>
                    <div className="font-mono-num text-[11px] text-[#94A3B8] truncate">
                      {slotChar.id === 'nitona'
                        ? `日光 ${slotChar.maxHp}%`
                        : slotChar.id === 'vivian_anastasia'
                          ? '命 450+450'
                          : `命 ${slotChar.maxHp}`}{' '}
                      · 攻 {slotChar.id === 'vivian_anastasia' ? '45/55' : slotChar.baseAtk} · 速{' '}
                      {slotChar.baseSpeed}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Character Selector Grid */}
        <div className={isColumnLocked ? 'opacity-65' : ''}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="text-[11px] text-[#94A3B8]">
              {isLockedByAi ? (
                <span>電腦 AI 已自動選定對手角色（僅供檢視數值與牌組）</span>
              ) : isLockedInOnline ? (
                <span>
                  {is2v2
                    ? '對手角色選擇區域（點擊上方 1/2 號位可檢視對方角色數值與牌組）'
                    : '對手角色（僅供檢視數值與牌組）'}
                </span>
              ) : is2v2 ? (
                <>
                  點擊下方劍士指派至{' '}
                  <strong className="text-[#F5C563]">
                    {editingSlot === 0 ? '1號位（前鋒）' : '2號位（副將）'}
                  </strong>
                  （可重複選取同角色）
                </>
              ) : (
                <span>點擊下方劍士選擇出戰角色</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {CLASS_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setRosterClassFilter((prev) => ({ ...prev, [teamKey]: opt.id }))
                  }
                  className={`px-2 py-0.5 rounded border text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    rosterClassFilter[teamKey] === opt.id
                      ? 'bg-[#D4A853] border-[#D4A853] text-[#090C12] font-bold'
                      : 'bg-[#0D1118] border-white/12 text-[#CBD5E1] hover:border-white/30'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 phone-landscape:grid-cols-4 gap-2 phone-landscape:gap-1.5 phone-landscape:max-h-[155px] phone-landscape:overflow-y-auto arena-scroll phone-landscape:pr-0.5">
            {CHARACTER_LIST.filter(
              (char) =>
                rosterClassFilter[teamKey] === 'ALL' ||
                char.characterClass === rosterClassFilter[teamKey]
            ).map((char) => {
              const active = char.id === selectedId;
              const alsoInOtherSlot = is2v2 && teamIds[editingSlot === 0 ? 1 : 0] === char.id;
              const disabledByDifficulty = !isCharacterSelectableInDifficulty(
                char.id,
                activeDifficulty
              );
              const isTileDisabled = isColumnLocked || disabledByDifficulty;
              return (
                <button
                  key={char.id}
                  type="button"
                  disabled={isTileDisabled}
                  title={disabledByDifficulty ? '簡單模式無法選擇此角色出戰' : undefined}
                  onClick={() => handlePickChar(char.id)}
                  className={`relative group flex flex-col items-center text-center rounded-lg p-2 phone-landscape:p-1.5 border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#D4A853] ${
                    disabledByDifficulty
                      ? 'bg-[#0B0E14]/60 border-white/5 opacity-45 cursor-not-allowed'
                      : isColumnLocked
                        ? 'cursor-default'
                        : 'cursor-pointer'
                  } ${
                    !disabledByDifficulty && active
                      ? 'bg-[#1D2432] border-[#D4A853] shadow-lg'
                      : !disabledByDifficulty
                        ? 'bg-[#0D1118]/70 border-white/10 hover:border-white/30'
                        : ''
                  }`}
                >
                  {disabledByDifficulty ? (
                    <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FCA5A5]">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                      禁用
                    </span>
                  ) : (
                    alsoInOtherSlot && (
                      <span className="absolute top-1.5 right-1.5 text-[10px] font-bold text-[#94A3B8]">
                        另一位
                      </span>
                    )
                  )}
                  <span
                    className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-1 py-0.5 rounded border leading-none ${
                      CLASS_BADGE_STYLE[char.characterClass]
                    }`}
                  >
                    {char.characterClass}
                  </span>
                  <div className="w-14 h-16 phone-landscape:w-10 phone-landscape:h-11 rounded overflow-hidden border border-white/10 mb-1.5 phone-landscape:mb-0.5 bg-[#0B0E14]">
                    <img
                      src={char.portraitUrl}
                      alt={char.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-top ${
                        isRightColumn ? '-scale-x-100' : ''
                      } ${disabledByDifficulty ? 'grayscale' : ''}`}
                    />
                  </div>
                  <span className="font-display font-bold text-sm phone-landscape:text-xs text-[#F4F1EA]">
                    {char.name}
                  </span>
                  <span className="text-[11px] phone-landscape:text-[9px] text-[#CBD5E1] truncate max-w-full">
                    {disabledByDifficulty ? '簡單模式禁用' : char.selectIntro}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Focused Slot Character Detail Preview */}
        <div className="flex flex-col sm:flex-row phone-landscape:flex-row gap-4 phone-landscape:gap-2.5 pt-2 phone-landscape:pt-1.5 border-t border-white/10">
          <div className="w-28 h-36 phone-landscape:w-16 phone-landscape:h-20 rounded-lg overflow-hidden border border-white/15 bg-[#0B0E14] shrink-0 mx-auto sm:mx-0 phone-landscape:mx-0">
            <img
              src={selected.portraitUrl}
              alt={`${selected.name} 全身立繪`}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-top ${
                isRightColumn ? '-scale-x-100' : ''
              }`}
            />
          </div>

          <div className="flex-1 flex flex-col justify-between gap-2 phone-landscape:gap-1 min-w-0">
            <div className="space-y-1.5 phone-landscape:space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h3 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA] truncate">
                    {selected.name}
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                      CLASS_BADGE_STYLE[selected.characterClass]
                    }`}
                  >
                    {selected.characterClass}
                  </span>
                  <span className="text-xs text-[#94A3B8] truncate">{selected.selectIntro}</span>
                </div>
                <span className="text-xs font-semibold text-[#D4A853] whitespace-nowrap shrink-0">
                  {selected.roleTag ?? selected.epithet}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#CBD5E1] font-mono-num tabular-nums">
                <span>
                  {selected.id === 'nitona'
                    ? '日光能量'
                    : selected.id === 'vivian_anastasia'
                      ? '雙子生命'
                      : '生命'}{' '}
                  <strong className="text-[#F4F1EA]">
                    {selected.id === 'nitona'
                      ? `${selected.maxHp}%`
                      : selected.id === 'vivian_anastasia'
                        ? '450 + 450'
                        : selected.maxHp}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="inline-flex items-center gap-1">
                  <Swords className="w-3 h-3 text-[#C83E37]" aria-hidden="true" />
                  <strong className="text-[#F4F1EA]">
                    {selected.id === 'vivian_anastasia' ? '45 / 55' : selected.baseAtk}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="inline-flex items-center gap-1">
                  <Zap className="w-3 h-3 text-[#F5C563]" aria-hidden="true" />
                  <strong className="text-[#F4F1EA]">{selected.baseSpeed}</strong>
                </span>
                {selected.baseArmor > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Shield className="w-3 h-3 text-[#60A5FA]" aria-hidden="true" />
                      <strong className="text-[#F4F1EA]">{selected.baseArmor}</strong>
                    </span>
                  </>
                )}
              </div>

              <div className="text-xs leading-snug text-[#E2E8F0]">
                <span className="font-bold text-[#F5C563]">{selected.passiveName}：</span>
                {selected.shortPassive ?? selected.passiveDescription}
              </div>

              {selected.keyMechanic && (
                <div className="text-[11px] text-[#94A3B8] truncate">
                  特色：{selected.keyMechanic}
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between gap-3 border-t border-white/10">
              <span className="text-xs text-[#94A3B8] font-mono-num tabular-nums">
                牌庫 {selected.deckSpec.reduce((s, c) => s + c.count, 0)} 張
              </span>
              <button
                type="button"
                onClick={() => setInspectChar(selected)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5C563] hover:text-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                詳細被動與牌組
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const render2v2DraftWorkspace = () => {
    const getSideDisplayName = (side: PlayerSide): string => {
      if (isOnline) {
        if (yourSide === side) {
          return side === 'left' ? '左方（你）' : '右方（你）';
        }
        return side === 'left' ? '左方（房主）' : '右方（挑戰方）';
      }
      if (side === 'left') return '左方（玩家 1）';
      return matchMode === 'AI' ? '右方（電腦 AI）' : '右方（玩家 2）';
    };

    const getStepSlotIndex = (stepIndex: number): 0 | 1 => (stepIndex < 2 ? 0 : 1);

    const activeDraftSide: PlayerSide | null =
      draft && draft.step < 4 ? draft.order[draft.step] : null;
    const activeDraftSlot: 0 | 1 = draft ? getStepSlotIndex(Math.min(draft.step, 3)) : 0;

    const canActOnDraftNow = Boolean(
      draft &&
        draft.step < 4 &&
        activeDraftSide &&
        (isOnline
          ? onlineRoom && onlineBothConnected && yourSide === activeDraftSide
          : matchMode === 'HUMAN' || activeDraftSide === 'left')
    );

    const opponentPicksForActive: (CharacterId | null)[] =
      draft && activeDraftSide
        ? activeDraftSide === 'left'
          ? draft.rightPicks
          : draft.leftPicks
        : [];

    const previewChar = getEffectiveCharacterDefinition(draftPreviewCharId, activeDifficulty);
    const isPreviewDisabledByDifficulty = !isCharacterSelectableInDifficulty(
      draftPreviewCharId,
      activeDifficulty
    );
    const isPreviewBlockedByOpponent = Boolean(
      activeDraftSide && opponentPicksForActive.includes(draftPreviewCharId)
    );

    const canConfirmPreviewPick =
      canActOnDraftNow && !isPreviewBlockedByOpponent && !isPreviewDisabledByDifficulty;

    const renderTeamDraftCard = (side: PlayerSide) => {
      const picks = draft ? (side === 'left' ? draft.leftPicks : draft.rightPicks) : [null, null];
      const isLeft = side === 'left';
      const isMySide = isOnline && onlineRoom && yourSide === side;
      const isTurnHere = Boolean(
        draft &&
          draft.step < 4 &&
          activeDraftSide === side &&
          (!isOnline || onlineBothConnected)
      );
      const isSlotReady =
        isOnline && onlineRoom
          ? isLeft
            ? onlineRoom.leftReady
            : onlineRoom.rightReady
          : false;
      const isSlotConnected =
        isOnline && onlineRoom
          ? isLeft
            ? onlineRoom.leftConnected
            : onlineRoom.rightConnected
          : true;

      return (
        <div
          className={`rounded-xl border p-4 phone-landscape:p-2.5 transition-colors ${
            isTurnHere
              ? 'bg-[#171F2E]/95 border-[#D4A853] shadow-lg'
              : isMySide
                ? 'bg-[#151C29]/95 border-[#D4A853]/45'
                : 'bg-[#131822]/90 border-white/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 phone-landscape:pb-1.5 mb-3 phone-landscape:mb-2 border-b border-white/10">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3
                  className={`font-display text-lg phone-landscape:text-sm font-bold truncate ${
                    isLeft ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
                  }`}
                >
                  {getSideDisplayName(side)}
                </h3>
                {draft && draft.firstSide === side && (
                  <span className="text-[11px] font-bold text-[#F5C563] whitespace-nowrap">
                    先手
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                {!isSlotConnected
                  ? '等待對手加入此位置…'
                  : isTurnHere
                    ? `正在挑選 ${activeDraftSlot === 0 ? '1號位 · 前鋒' : '2號位 · 副將'}`
                    : draft && draft.step >= 4
                      ? isOnline
                        ? isSlotReady
                          ? '陣容已鎖定 · 準備就緒'
                          : '陣容已鎖定 · 等待確認開始'
                        : '陣容已鎖定'
                      : '等待對手選角…'}
              </p>
            </div>

            {isOnline && onlineRoom && (
              <div
                className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 ${
                  !isSlotConnected
                    ? 'text-[#64748B]'
                    : isSlotReady
                      ? 'text-[#34D399]'
                      : isTurnHere
                        ? 'text-[#F5C563]'
                        : 'text-[#94A3B8]'
                }`}
              >
                {isSlotReady && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                {!isSlotConnected ? '等待加入' : isSlotReady ? '已就緒' : isTurnHere ? '選角中' : '待機'}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 phone-landscape:gap-1.5">
            {([0, 1] as const).map((slotIdx) => {
              const pickedId = picks[slotIdx];
              const pickedChar = pickedId
                ? getEffectiveCharacterDefinition(pickedId, activeDifficulty)
                : null;
              const isPickingThisSlot = isTurnHere && activeDraftSlot === slotIdx;

              if (!pickedChar) {
                return (
                  <div
                    key={slotIdx}
                    className={`rounded-lg border p-2.5 phone-landscape:p-1.5 flex items-center gap-3 phone-landscape:gap-2 min-h-[76px] phone-landscape:min-h-[54px] transition-colors ${
                      isPickingThisSlot
                        ? 'bg-[#1D2638] border-[#D4A853] border-dashed'
                        : 'bg-[#0B0E14]/70 border-white/10 border-dashed'
                    }`}
                  >
                    <div className="w-11 h-14 phone-landscape:w-8 phone-landscape:h-10 rounded bg-[#131822] border border-white/10 flex items-center justify-center text-xs font-mono-num text-[#64748B] shrink-0">
                      ?
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#F5C563]">
                        {slotIdx === 0 ? '1號位 · 前鋒' : '2號位 · 副將'}
                      </div>
                      <div className="text-xs phone-landscape:text-[11px] text-[#94A3B8] mt-0.5">
                        {isPickingThisSlot ? '請從下方角色池選擇' : '尚未選擇'}
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => {
                    setDraftPreviewCharId(pickedChar.id);
                    openFloatingCharInfo(
                      pickedChar.id,
                      `${isLeft ? '左方' : '右方'}${slotIdx === 0 ? '前鋒' : '副將'}已選`
                    );
                  }}
                  className="rounded-lg border border-white/15 hover:border-[#D4A853]/60 bg-[#0D1118]/90 p-2.5 phone-landscape:p-1.5 flex items-center gap-3 phone-landscape:gap-2 text-left transition-colors cursor-pointer min-h-[76px] phone-landscape:min-h-[54px]"
                >
                  <div className="w-11 h-14 phone-landscape:w-8 phone-landscape:h-10 rounded overflow-hidden border border-white/15 bg-[#0B0E14] shrink-0">
                    <img
                      src={pickedChar.portraitUrl}
                      alt={pickedChar.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-top ${
                        !isLeft ? '-scale-x-100' : ''
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-[#F5C563] whitespace-nowrap">
                      {slotIdx === 0 ? '1號位 · 前鋒' : '2號位 · 副將'}
                    </div>
                    <div className="font-display font-bold text-base text-[#F4F1EA] truncate">
                      {pickedChar.name}
                    </div>
                    <div className="font-mono-num tabular-nums text-[11px] text-[#94A3B8] truncate">
                      {pickedChar.id === 'nitona'
                        ? `日光 ${pickedChar.maxHp}%`
                        : pickedChar.id === 'vivian_anastasia'
                          ? '命 450+450'
                          : `命 ${pickedChar.maxHp}`}{' '}
                      · 攻 {pickedChar.id === 'vivian_anastasia' ? '45/55' : pickedChar.baseAtk} · 速{' '}
                      {pickedChar.baseSpeed}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-4 phone-landscape:space-y-2">
        {/* Draft Order & Status Bar */}
        <section className="rounded-xl bg-[#131822]/95 border border-[#D4A853]/40 p-4 sm:p-5 phone-landscape:p-2.5 space-y-4 phone-landscape:space-y-2">
          <div className="flex flex-col sm:flex-row phone-landscape:flex-row sm:items-center phone-landscape:items-center justify-between gap-3 phone-landscape:gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg phone-landscape:text-sm font-bold text-[#F4F1EA]">
                  2v2 隨機先手 · 輪流禁重選角
                </h2>
                <span className="font-mono-num tabular-nums text-xs font-semibold text-[#F5C563]">
                  進度 {draft ? `${draft.step}/4` : '待連線'}
                </span>
              </div>
              <p className="text-xs phone-landscape:text-[11px] text-[#CBD5E1] mt-1 phone-landscape:mt-0.5">
                {isOnline && !onlineRoom
                  ? '請先建立或加入上方房間，雙方連線後將由系統隨機抽籤決定先手，依序輪流選擇 4 名角色（任一方已選角色對手無法再選）。'
                  : isOnline && !onlineBothConnected
                    ? '等待對手加入房間…雙方連線後即依下方順序開始輪流選角。'
                    : draft && draft.step >= 4
                      ? '雙方陣容皆已鎖定！確認無誤後即可進入 2v2 決鬥場，或點擊右側重新抽籤選角。'
                      : activeDraftSide
                        ? isOnline
                          ? yourSide === activeDraftSide
                            ? `輪到你為「${activeDraftSlot === 0 ? '1號位 · 前鋒' : '2號位 · 副將'}」選角（點擊角色預覽，按確認或雙擊鎖定）`
                            : `等待 ${getSideDisplayName(activeDraftSide)} 選擇 ${activeDraftSlot === 0 ? '前鋒' : '副將'}…`
                          : matchMode === 'AI' && activeDraftSide === 'right'
                            ? '電腦 AI 正在挑選角色…'
                            : `現在輪到 ${getSideDisplayName(activeDraftSide)} 選擇「${activeDraftSlot === 0 ? '1號位 · 前鋒' : '2號位 · 副將'}」`
                        : '準備選角中…'}
              </p>
            </div>

            {(!isOnline || (onlineRoom && onlineBothConnected)) && draft && (
              <button
                type="button"
                onClick={onResetDraft}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 phone-landscape:px-2.5 py-2 phone-landscape:py-1 rounded-lg bg-[#1E2636] hover:bg-[#2A354B] border border-white/15 text-xs font-medium text-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#F5C563]" aria-hidden="true" />
                重新抽籤選角
              </button>
            )}
          </div>

          {/* 4-Step Alternating Pick Timeline */}
          {draft && (
            <div className="grid grid-cols-2 md:grid-cols-4 phone-landscape:grid-cols-4 gap-2.5 phone-landscape:gap-1.5">
              {draft.order.map((stepSide, idx) => {
                const slotIdx = getStepSlotIndex(idx);
                const pickedId =
                  stepSide === 'left' ? draft.leftPicks[slotIdx] : draft.rightPicks[slotIdx];
                const pickedChar = pickedId
                  ? getEffectiveCharacterDefinition(pickedId, activeDifficulty)
                  : null;
                const isDone = idx < draft.step;
                const isCurrent =
                  idx === draft.step && (!isOnline || onlineBothConnected);
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                      isCurrent
                        ? 'bg-[#1E2636] border-[#D4A853] shadow'
                        : isDone
                          ? 'bg-[#0D1118]/90 border-white/15'
                          : 'bg-[#0B0E14]/60 border-white/10 opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono-num tabular-nums">
                        <span className={isCurrent ? 'text-[#F5C563] font-bold' : 'text-[#64748B]'}>
                          第 {idx + 1} 選
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span
                          className={`font-sans font-semibold truncate ${
                            stepSide === 'left' ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
                          }`}
                        >
                          {stepSide === 'left' ? '左方' : '右方'} {slotIdx === 0 ? '前鋒' : '副將'}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#F4F1EA] truncate mt-0.5">
                        {pickedChar ? pickedChar.name : isCurrent ? '選取中…' : '待選'}
                      </div>
                    </div>

                    {pickedChar ? (
                      <img
                        src={pickedChar.portraitUrl}
                        alt={pickedChar.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded object-cover object-top border border-white/20 shrink-0"
                      />
                    ) : (
                      <span
                        className={`text-[10px] font-mono-num font-bold shrink-0 ${
                          isCurrent ? 'text-[#F5C563]' : 'text-[#475569]'
                        }`}
                      >
                        {isCurrent ? 'NOW' : `#${idx + 1}`}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Left & Right Team Lineup Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 phone-landscape:grid-cols-2 gap-4 phone-landscape:gap-2">
          {renderTeamDraftCard('left')}
          {renderTeamDraftCard('right')}
        </div>

        {/* Shared Character Draft Pool + Focused Inspector */}
        <section className="rounded-xl bg-[#131822]/95 border border-white/10 p-4 sm:p-5 phone-landscape:p-2.5">
          <div className="grid grid-cols-1 lg:grid-cols-12 phone-landscape:grid-cols-12 gap-5 phone-landscape:gap-2.5 items-start">
            {/* Character Pool Grid */}
            <div className="lg:col-span-7 phone-landscape:col-span-7 space-y-2.5 phone-landscape:space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base phone-landscape:text-sm font-bold text-[#F4F1EA]">
                  共用劍士池（{CHARACTER_LIST.length} 名角色）
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CLASS_FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftClassFilter(opt.id)}
                      className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        draftClassFilter === opt.id
                          ? 'bg-[#D4A853] border-[#D4A853] text-[#090C12] font-bold'
                          : 'bg-[#0D1118] border-white/12 text-[#CBD5E1] hover:border-white/30'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-[11px] phone-landscape:hidden text-[#94A3B8]">
                單擊檢視詳情 · {canActOnDraftNow ? '雙擊或按右側按鈕鎖定選擇' : '對手已選角色不可重複選取'}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 phone-landscape:grid-cols-5 gap-2.5 phone-landscape:gap-1.5 phone-landscape:max-h-[185px] phone-landscape:overflow-y-auto arena-scroll phone-landscape:pr-0.5">
                {CHARACTER_LIST.filter(
                  (char) =>
                    draftClassFilter === 'ALL' || char.characterClass === draftClassFilter
                ).map((char) => {
                  const pickedByLeft = Boolean(draft && draft.leftPicks.includes(char.id));
                  const pickedByRight = Boolean(draft && draft.rightPicks.includes(char.id));
                  const disabledByDifficulty = !isCharacterSelectableInDifficulty(
                    char.id,
                    activeDifficulty
                  );
                  const isBlockedForActive = Boolean(
                    canActOnDraftNow && opponentPicksForActive.includes(char.id)
                  );
                  const isSelectedPreview = draftPreviewCharId === char.id;

                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        setDraftPreviewCharId(char.id);
                        openFloatingCharInfo(char.id, '2v2 選角預覽');
                      }}
                      onDoubleClick={() => {
                        if (canActOnDraftNow && !isBlockedForActive && !disabledByDifficulty) {
                          onDraftPick(char.id);
                          openFloatingCharInfo(char.id, '2v2 確認選角');
                        }
                      }}
                      className={`relative group flex flex-col items-center text-center rounded-lg p-2.5 phone-landscape:p-1.5 border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#D4A853] cursor-pointer ${
                        disabledByDifficulty || isBlockedForActive
                          ? isSelectedPreview
                            ? 'bg-[#0B0E14]/90 border-[#EF4444]/60 opacity-60'
                            : 'bg-[#0B0E14]/70 border-white/5 opacity-45 hover:opacity-65'
                          : isSelectedPreview
                            ? 'bg-[#1D2638] border-[#D4A853] shadow-lg'
                            : 'bg-[#0D1118]/80 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <span
                        className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-1 py-0.5 rounded border leading-none ${
                          CLASS_BADGE_STYLE[char.characterClass]
                        }`}
                      >
                        {char.characterClass}
                      </span>
                      {disabledByDifficulty ? (
                        <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-[#F87171]">
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                          禁用
                        </span>
                      ) : (
                        (pickedByLeft || pickedByRight) && (
                          <span
                            className={`absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold ${
                              isBlockedForActive
                                ? 'text-[#F87171]'
                                : pickedByLeft
                                  ? 'text-[#93C5FD]'
                                  : 'text-[#FCA5A5]'
                            }`}
                          >
                            {isBlockedForActive && <Lock className="w-2.5 h-2.5" aria-hidden="true" />}
                            {isBlockedForActive
                              ? '對方已選'
                              : pickedByLeft
                                ? '左方已選'
                                : '右方已選'}
                          </span>
                        )
                      )}

                      <div className="w-14 h-16 sm:w-16 sm:h-20 phone-landscape:w-10 phone-landscape:h-11 rounded overflow-hidden border border-white/10 mb-1.5 phone-landscape:mb-0.5 bg-[#0B0E14]">
                        <img
                          src={char.portraitUrl}
                          alt={char.name}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover object-top ${
                            isBlockedForActive || disabledByDifficulty ? 'grayscale' : ''
                          }`}
                        />
                      </div>
                      <span className="font-display font-bold text-sm phone-landscape:text-xs text-[#F4F1EA]">
                        {char.name}
                      </span>
                      <span className="text-[11px] phone-landscape:hidden text-[#CBD5E1] truncate max-w-full">
                        {disabledByDifficulty ? '簡單模式禁用' : char.selectIntro}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Focused Character Inspector + Confirm Pick CTA */}
            <div className="lg:col-span-5 phone-landscape:col-span-5 rounded-xl bg-[#0D1118]/90 border border-white/10 p-4 phone-landscape:p-2.5 flex flex-col justify-between gap-4 phone-landscape:gap-2">
              <div className="space-y-3 phone-landscape:space-y-1.5">
                <div className="flex gap-3.5 phone-landscape:gap-2">
                  <div className="w-24 h-32 phone-landscape:w-16 phone-landscape:h-20 rounded-lg overflow-hidden border border-white/15 bg-[#0B0E14] shrink-0">
                    <img
                      src={previewChar.portraitUrl}
                      alt={`${previewChar.name} 立繪`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA] truncate">
                          {previewChar.name}
                        </h4>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                            CLASS_BADGE_STYLE[previewChar.characterClass]
                          }`}
                        >
                          {previewChar.characterClass}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#D4A853] whitespace-nowrap shrink-0">
                        {previewChar.roleTag ?? previewChar.epithet}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      {previewChar.selectIntro} · {previewChar.title}
                    </p>

                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs text-[#CBD5E1] font-mono-num tabular-nums">
                      <span>
                        {previewChar.id === 'nitona'
                          ? '日光能量'
                          : previewChar.id === 'vivian_anastasia'
                            ? '雙子生命'
                            : '生命'}{' '}
                        <strong className="text-[#F4F1EA]">
                          {previewChar.id === 'nitona'
                            ? `${previewChar.maxHp}%`
                            : previewChar.id === 'vivian_anastasia'
                              ? '450 + 450'
                              : previewChar.maxHp}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Swords className="w-3 h-3 text-[#C83E37]" aria-hidden="true" />
                        攻擊{' '}
                        <strong className="text-[#F4F1EA]">
                          {previewChar.id === 'vivian_anastasia' ? '45 / 55' : previewChar.baseAtk}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Zap className="w-3 h-3 text-[#F5C563]" aria-hidden="true" />
                        速度 <strong className="text-[#F4F1EA]">{previewChar.baseSpeed}</strong>
                      </span>
                      {previewChar.baseArmor > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Shield className="w-3 h-3 text-[#60A5FA]" aria-hidden="true" />
                          護甲 <strong className="text-[#F4F1EA]">{previewChar.baseArmor}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2.5 border-t border-white/10">
                  <div className="text-xs leading-snug text-[#E2E8F0]">
                    <span className="font-bold text-[#F5C563]">{previewChar.passiveName}：</span>
                    {previewChar.shortPassive ?? previewChar.passiveDescription}
                  </div>
                  {previewChar.keyMechanic && (
                    <div className="text-[11px] text-[#94A3B8]">
                      主打特色：{previewChar.keyMechanic}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="text-xs text-[#94A3B8] font-mono-num tabular-nums">
                    牌庫 {previewChar.deckSpec.reduce((s, c) => s + c.count, 0)} 張
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectChar(previewChar)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5C563] hover:text-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    詳細被動與牌組
                  </button>
                </div>
              </div>

              {/* Lock-in Button */}
              <div className="pt-2 border-t border-white/10">
                {draft && draft.step >= 4 ? (
                  <div className="text-center text-xs font-semibold text-[#34D399] py-2.5 rounded-lg bg-[#059669]/15 border border-[#059669]/40">
                    雙方 4 名角色皆已選畢，可點擊下方按鈕開始決鬥
                  </div>
                ) : !canActOnDraftNow ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 rounded-lg bg-white/5 border border-white/10 text-xs font-bold text-[#94A3B8] cursor-not-allowed"
                  >
                    {isOnline && !onlineRoom
                      ? '請先建立或加入房間以開始選角'
                      : isOnline && !onlineBothConnected
                        ? '等待對手加入房間…'
                        : matchMode === 'AI' && activeDraftSide === 'right'
                          ? '電腦 AI 選角中…'
                          : '等待對手完成本次選角…'}
                  </button>
                ) : isPreviewDisabledByDifficulty ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 rounded-lg bg-[#7F1D1D]/30 border border-[#EF4444]/40 text-xs font-bold text-[#FCA5A5] cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    簡單模式無法選擇「{previewChar.name}」出戰
                  </button>
                ) : isPreviewBlockedByOpponent ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 rounded-lg bg-[#7F1D1D]/30 border border-[#EF4444]/40 text-xs font-bold text-[#FCA5A5] cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    對手已選擇「{previewChar.name}」，無法重複選取
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canConfirmPreviewPick}
                    onClick={() => {
                      onDraftPick(previewChar.id);
                      openFloatingCharInfo(previewChar.id, '2v2 確認選角');
                    }}
                    className="w-full py-3 px-4 rounded-lg bg-[#C83E37] hover:bg-[#D94A43] active:scale-[0.99] text-white font-display font-bold text-sm tracking-wide shadow-lg transition-all cursor-pointer"
                  >
                    確認選擇「{previewChar.name}」（
                    {activeDraftSide === 'left' ? '左方' : '右方'}{' '}
                    {activeDraftSlot === 0 ? '前鋒' : '副將'}）
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  };

  const myReady =
    isOnline && onlineRoom && yourSide
      ? yourSide === 'left'
        ? onlineRoom.leftReady
        : onlineRoom.rightReady
      : false;

  const { preset: ambientPreset, cycleClimate } = useAmbientClimate(8500);

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden">
      {/* Auto-Cycling Dynamic Climate Backdrop */}
      <AmbientClimateBackground
        preset={ambientPreset}
        scrimClassName="bg-gradient-to-b from-[#0b101b]/32 via-[#0c1220]/22 to-[#090d16]/54"
      />

      {/* Top Bar */}
      <header className="w-full max-w-[1280px] mx-auto px-6 phone-landscape:px-3 py-4 phone-landscape:py-1.5 flex items-center justify-between gap-4 phone-landscape:gap-2 border-b border-white/10">
        <div className="flex items-center gap-3 phone-landscape:gap-2 shrink-0">
          {onBackToTitle && (
            <button
              type="button"
              onClick={onBackToTitle}
              className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-[#F5C563] transition-colors cursor-pointer whitespace-nowrap"
              title="回到初始主畫面"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>主畫面</span>
            </button>
          )}
          <div className="font-display text-xl phone-landscape:text-base font-bold tracking-tight text-[#F4F1EA] whitespace-nowrap shrink-0">
            {lobbyStep === 3
              ? is2v2
                ? '刃鳴決鬥 · 2v2 雙劍聯手'
                : '刃鳴決鬥 · 1v1 真劍單挑'
              : '刃鳴決鬥'}
          </div>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded border whitespace-nowrap shrink-0 ${
              activeDifficulty === 'simple'
                ? 'border-[#38BDF8]/45 bg-[#0284C7]/20 text-[#BAE6FD]'
                : 'border-[#D4A853]/45 bg-[#D4A853]/15 text-[#F5C563]'
            }`}
          >
            {activeDifficulty === 'simple' ? '簡單模式' : '一般模式'}
          </span>
          {onOpenAdventure && (
            <button
              type="button"
              disabled={activeDifficulty === 'simple'}
              onClick={() => {
                if (activeDifficulty !== 'simple') onOpenAdventure();
              }}
              title={
                activeDifficulty === 'simple'
                  ? '冒險模式僅限「一般模式」遊玩，請回主畫面切換難度'
                  : '進入冒險模式'
              }
              className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold transition-colors whitespace-nowrap ${
                activeDifficulty === 'simple'
                  ? 'border-white/15 bg-white/5 text-[#64748B] cursor-not-allowed'
                  : 'border-[#D4A853]/35 bg-[#D4A853]/10 hover:bg-[#D4A853]/20 text-[#F5C563] cursor-pointer'
              }`}
            >
              <Swords className="w-3 h-3" aria-hidden="true" />
              <span>{activeDifficulty === 'simple' ? '冒險(一般限定)' : '冒險模式'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={cycleClimate}
            title="點擊立即切換背景天候"
            className={`hidden xl:inline-flex items-center gap-1 text-xs font-medium ${ambientPreset.accentClass} opacity-85 hover:opacity-100 transition-opacity cursor-pointer whitespace-nowrap`}
          >
            <span>· 天象：{ambientPreset.label}</span>
          </button>
        </div>

        <nav className="flex items-center gap-5 phone-landscape:gap-2.5 text-sm phone-landscape:text-xs text-[#CBD5E1] overflow-x-auto arena-scroll">
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            對戰規則
          </button>
          <button
            type="button"
            onClick={() => setShowClimateCompendium(true)}
            className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            氣候圖鑑
          </button>
          <button
            type="button"
            onClick={() => {
              setGalleryCharId('akatsuki');
              setShowGallery(true);
            }}
            className="inline-flex items-center gap-1.5 text-[#F5C563] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 font-semibold"
          >
            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>畫廊</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAchievements(true)}
            className="inline-flex items-center gap-1.5 text-[#CBD5E1] hover:text-[#F5C563] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trophy className="w-3.5 h-3.5 text-[#F5C563]" aria-hidden="true" />
            <span>
              成就{' '}
              <span className="font-mono-num tabular-nums text-[#F5C563]">
                {unlockedAchievementCount}/{ACHIEVEMENTS.length}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTutorialGoToStep2(false);
              setShowTutorial(true);
            }}
            className="inline-flex items-center gap-1.5 text-[#CBD5E1] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>新手教學</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleBgm}
            aria-pressed={!bgmMuted && !soundMuted}
            title={bgmMuted || soundMuted ? '開啟日式背景音樂' : '靜音背景音樂'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              bgmMuted || soundMuted
                ? 'text-[#64748B] hover:text-white hover:bg-white/10'
                : 'text-[#F5C563] hover:bg-white/10'
            }`}
          >
            <Music className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {bgmMuted || soundMuted ? '音樂靜音' : '道場雅樂'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundMuted}
            aria-label={soundMuted ? '取消靜音' : '全部靜音'}
            title={soundMuted ? '取消全部靜音' : '全部靜音'}
            className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
              soundMuted
                ? 'text-[#F87171] hover:text-white hover:bg-white/10'
                : 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
            }`}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <AudioSettingsControl compact />

          {lobbyStep === 3 && !isOnline ? (
            <button
              type="button"
              disabled={!isDraftComplete}
              onClick={onStartBattle}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                isDraftComplete
                  ? 'bg-[#C83E37] hover:bg-[#D94A43] text-white cursor-pointer'
                  : 'bg-white/10 text-[#64748B] cursor-not-allowed'
              }`}
            >
              {is2v2
                ? isDraftComplete
                  ? '開始 2v2 決鬥'
                  : `選角中 (${draft?.step ?? 0}/4)`
                : '開始 1v1 決鬥'}
            </button>
          ) : isOnline && onlineStatus === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399] whitespace-nowrap">
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              <span>已連線</span>
              {latencyMs !== null && (
                <span className="font-mono-num text-[11px] text-[#94A3B8]">· {latencyMs}ms</span>
              )}
            </span>
          ) : isOnline ? (
            <button
              type="button"
              onClick={onForceReconnect}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#7F1D1D]/60 hover:bg-[#991B1B]/80 border border-[#EF4444]/40 text-xs font-medium text-[#FCA5A5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{onlineStatus === 'reconnecting' ? '重連中…點此重試' : '連線中…'}</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Main Selection Content */}
      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 phone-landscape:px-3 py-5 phone-landscape:py-2 flex-1 flex flex-col justify-center phone-landscape:justify-start gap-5 phone-landscape:gap-2.5">
        {lobbyStep === 1 && (
          <div className="max-w-4xl w-full mx-auto space-y-8 phone-landscape:space-y-2.5 py-4 phone-landscape:py-1">
            <div className="text-center space-y-2 phone-landscape:space-y-0.5">
              <div className="text-xs font-mono-num uppercase tracking-[0.2em] text-[#D4A853]">
                步驟 1 / 3 · 選擇遊玩對象
              </div>
              <h1 className="font-display text-3xl sm:text-4xl phone-landscape:text-xl font-black text-[#F4F1EA] tracking-tight text-balance">
                今日欲與何者交鋒？
              </h1>
              <p className="text-sm phone-landscape:hidden text-[#94A3B8]">
                先選擇對戰模式，接著決定一對一或二對二編制，再進入劍士選角畫面
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 phone-landscape:grid-cols-3 gap-4 phone-landscape:gap-2.5">
              {[
                {
                  mode: 'AI' as MatchMode,
                  title: '對戰電腦 AI',
                  subtitle: '單人即時挑戰',
                  desc: '由電腦自動挑選對手陣容與出牌決策，隨時開戰磨練牌技。',
                  icon: Bot,
                  accent: 'hover:border-[#D4A853]/80',
                },
                {
                  mode: 'HUMAN' as MatchMode,
                  title: '單機雙人對戰',
                  subtitle: '同機面對面對決',
                  desc: '兩位玩家於同一裝置輪流操刀，支援待機時蓋牌防窺視。',
                  icon: Users,
                  accent: 'hover:border-[#60A5FA]/80',
                },
                {
                  mode: 'ONLINE' as MatchMode,
                  title: '跨裝置連線對戰',
                  subtitle: '房號 / 連結 / QR 邀請',
                  desc: '建立或加入 6 碼房間，與遠端好友跨裝置同步出牌對決。',
                  icon: Globe,
                  accent: 'hover:border-[#C83E37]/80',
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const isSelected = matchMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => {
                      setPendingModePrompt(opt.mode);
                    }}
                    className={`group rounded-2xl border p-6 phone-landscape:p-3 text-left transition-all duration-150 cursor-pointer flex flex-col justify-between gap-5 phone-landscape:gap-2 min-h-[210px] phone-landscape:min-h-0 ${
                      isSelected
                        ? 'bg-[#171E2C]/95 border-[#D4A853] shadow-[0_14px_34px_rgba(0,0,0,0.5)]'
                        : `bg-[#121722]/90 border-white/12 ${opt.accent} hover:bg-[#161C29]`
                    }`}
                  >
                    <div className="space-y-3 phone-landscape:space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 phone-landscape:w-8 phone-landscape:h-8 rounded-xl bg-[#0B0E14] border border-white/12 flex items-center justify-center text-[#F5C563] group-hover:scale-105 transition-transform">
                          <Icon className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4" aria-hidden="true" />
                        </div>
                        <ChevronRight
                          className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#64748B] group-hover:text-[#F5C563] group-hover:translate-x-0.5 transition-all"
                          aria-hidden="true"
                        />
                      </div>
                      <div>
                        <h2 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA]">
                          {opt.title}
                        </h2>
                        <div className="text-xs phone-landscape:text-[11px] font-medium text-[#D4A853] mt-0.5">
                          {opt.subtitle}
                        </div>
                      </div>
                      <p className="text-xs phone-landscape:text-[11px] phone-landscape:line-clamp-2 leading-relaxed text-[#CBD5E1]">{opt.desc}</p>
                    </div>
                    <div className="text-xs font-bold text-[#F5C563] inline-flex items-center gap-1">
                      <span>選擇此模式</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Landing Page Character Gallery Banner */}
            <button
              type="button"
              onClick={() => {
                setGalleryCharId('akatsuki');
                setShowGallery(true);
              }}
              className="group w-full rounded-2xl border border-[#D4A853]/35 hover:border-[#D4A853] bg-[#121722]/90 hover:bg-[#171E2C]/95 px-6 phone-landscape:px-4 py-5 phone-landscape:py-2.5 text-left transition-all duration-150 cursor-pointer flex flex-col sm:flex-row phone-landscape:flex-row sm:items-center phone-landscape:items-center justify-between gap-4 phone-landscape:gap-3 shadow-[0_10px_28px_rgba(0,0,0,0.4)]"
            >
              <div className="flex items-center gap-4 phone-landscape:gap-3 min-w-0">
                <div className="w-12 h-12 phone-landscape:w-9 phone-landscape:h-9 rounded-xl bg-[#0B0E14] border border-[#D4A853]/40 flex items-center justify-center text-[#F5C563] shrink-0 group-hover:scale-105 transition-transform">
                  <ImageIcon className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl phone-landscape:text-base font-bold text-[#F4F1EA]">
                      畫廊
                    </h2>
                    <span className="text-[11px] font-mono-num font-semibold text-[#D4A853] px-2 py-0.5 rounded bg-[#D4A853]/12 border border-[#D4A853]/30">
                      全 {CHARACTER_LIST.length} 位角色收錄
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm phone-landscape:text-xs text-[#CBD5E1] mt-1 phone-landscape:mt-0.5">
                    自由鑑賞所有角色的美術圖、奧義動畫、角色介紹與完整牌組
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#F5C563] whitespace-nowrap shrink-0 self-end sm:self-center phone-landscape:self-center">
                <span>開啟畫廊</span>
                <ChevronRight
                  className="w-4 h-4 group-hover:translate-x-0.5 transition-transform"
                  aria-hidden="true"
                />
              </div>
            </button>

            {/* Player Profile & Unlocked Achievement Badges Showcase */}
            <div className="phone-landscape:hidden">
              <ProfileAchievementStrip
                profile={profile}
                onOpenModal={() => setShowAchievements(true)}
              />
            </div>
          </div>
        )}

        {lobbyStep === 2 && (
          <div className="max-w-3xl w-full mx-auto space-y-8 phone-landscape:space-y-3 py-4 phone-landscape:py-1">
            <div className="text-center space-y-2 phone-landscape:space-y-0.5">
              <div className="text-xs font-mono-num uppercase tracking-[0.2em] text-[#D4A853]">
                步驟 2 / 3 · 選擇對戰規模（
                {matchMode === 'ONLINE'
                  ? '跨裝置連線對戰'
                  : matchMode === 'AI'
                    ? '對戰電腦 AI'
                    : '單機雙人對戰'}
                ）
              </div>
              <h1 className="font-display text-3xl sm:text-4xl phone-landscape:text-xl font-black text-[#F4F1EA] tracking-tight text-balance">
                選擇一對一或二對二
              </h1>
              <p className="text-sm phone-landscape:hidden text-[#94A3B8]">
                決定出戰人數後，將進入對應的角色選角畫面
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 phone-landscape:grid-cols-2 gap-5 phone-landscape:gap-3">
              {[
                {
                  format: '1v1' as BattleFormat,
                  title: '1v1 真劍單挑',
                  subtitle: '單騎正面交鋒',
                  desc: '雙方各派 1 名劍士上場決鬥，純粹比拚速度壓制、反制防禦與卡組節奏。',
                  icon: Swords,
                },
                {
                  format: '2v2' as BattleFormat,
                  title: '2v2 雙人聯手',
                  subtitle: '前鋒分擔 · 輪流禁重選角',
                  desc: '雙方依序輪流挑選 2 名角色作戰；支援前鋒／副將自由鎖定與換位，前鋒存活時可為副將分擔 65% 傷害。',
                  icon: Users,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const isSelected = battleFormat === opt.format;
                return (
                  <button
                    key={opt.format}
                    type="button"
                    onClick={() => {
                      onChangeBattleFormat(opt.format);
                      setLobbyStep(3);
                    }}
                    className={`group rounded-2xl border p-6 phone-landscape:p-3.5 text-left transition-all duration-150 cursor-pointer flex flex-col justify-between gap-5 phone-landscape:gap-2 min-h-[210px] phone-landscape:min-h-0 ${
                      isSelected
                        ? 'bg-[#171E2C]/95 border-[#D4A853] shadow-[0_14px_34px_rgba(0,0,0,0.5)]'
                        : 'bg-[#121722]/90 border-white/12 hover:border-[#D4A853]/75 hover:bg-[#161C29]'
                    }`}
                  >
                    <div className="space-y-3 phone-landscape:space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 phone-landscape:w-8 phone-landscape:h-8 rounded-xl bg-[#0B0E14] border border-white/12 flex items-center justify-center text-[#F5C563] group-hover:scale-105 transition-transform">
                          <Icon className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4" aria-hidden="true" />
                        </div>
                        <ChevronRight
                          className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#64748B] group-hover:text-[#F5C563] group-hover:translate-x-0.5 transition-all"
                          aria-hidden="true"
                        />
                      </div>
                      <div>
                        <h2 className="font-display text-2xl phone-landscape:text-lg font-bold text-[#F4F1EA]">
                          {opt.title}
                        </h2>
                        <div className="text-xs font-medium text-[#D4A853] mt-0.5">
                          {opt.subtitle}
                        </div>
                      </div>
                      <p className="text-xs phone-landscape:text-[11px] leading-relaxed text-[#CBD5E1]">{opt.desc}</p>
                    </div>
                    <div className="text-xs font-bold text-[#F5C563]">進入選角畫面 →</div>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setLobbyStep(1)}
                className="inline-flex items-center gap-2 px-4 py-2 phone-landscape:py-1.5 rounded-lg bg-[#131822]/90 hover:bg-[#1C2433] border border-white/15 text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                返回重選對戰對象
              </button>
            </div>
          </div>
        )}

        {lobbyStep === 3 && (
          <>
            <div className="flex flex-col items-center text-center gap-3 phone-landscape:gap-1">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="font-mono-num text-[#D4A853] font-semibold">
                  步驟 3 / 3
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="text-[#CBD5E1]">
                  {matchMode === 'ONLINE'
                    ? '跨裝置連線對戰'
                    : matchMode === 'AI'
                      ? '對戰電腦 AI'
                      : '單機雙人對戰'}
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="text-[#F4F1EA] font-bold">
                  {is2v2 ? '2v2 雙打' : '1v1 單挑'}
                </span>
                <button
                  type="button"
                  onClick={() => setLobbyStep(2)}
                  className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#131822] hover:bg-[#1E2636] border border-white/15 text-[11px] text-[#CBD5E1] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                  更改 1v1 / 2v2
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isOnline && onlineRoom) {
                      onLeaveRoom();
                    }
                    setLobbyStep(1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#131822] hover:bg-[#1E2636] border border-white/15 text-[11px] text-[#CBD5E1] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  更改遊玩對象
                </button>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl phone-landscape:text-xl font-black text-[#F4F1EA] tracking-tight text-balance">
                {is2v2 ? '組建雙人小隊 · 二對二決鬥' : '選擇決鬥劍士 · 一對一單挑'}
              </h1>
            </div>

            <div className="phone-landscape:hidden">
              <ProfileAchievementStrip
                profile={profile}
                onOpenModal={() => setShowAchievements(true)}
                compact
              />
            </div>

        {/* Cross-Device Room Lobby Bar */}
        {isOnline && (
          <section className="rounded-xl bg-[#131A26]/95 border border-[#D4A853]/45 p-4 sm:p-5 shadow-xl space-y-4">
            {!onlineRoom ? (
              <>
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
                      跨裝置連線大廳（目前：{difficulty === 'simple' ? '簡單模式' : '一般模式'}）
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      建立房間可產生 6 碼房號、邀請連結與 QR Code；僅能與同難度（{difficulty === 'simple' ? '簡單模式' : '一般模式'}）的玩家連線對戰。
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={isJoiningOrCreating}
                      onClick={onCreateRoom}
                      className="px-5 py-2.5 rounded-lg bg-[#C83E37] hover:bg-[#D94A43] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isJoiningOrCreating ? '連線處理中…' : '建立新房間（當房主）'}
                    </button>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onJoinRoom(joinCodeInput);
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw.includes('://') || raw.includes('room=')) {
                            setJoinCodeInput(extractRoomCode(raw));
                          } else {
                            setJoinCodeInput(raw.toUpperCase());
                          }
                        }}
                        maxLength={64}
                        placeholder="輸入房號或貼上連結"
                        className="w-44 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/20 text-sm font-mono-num font-bold tracking-wider text-[#F4F1EA] placeholder:text-[#64748B] placeholder:font-sans placeholder:tracking-normal placeholder:text-xs focus:outline-none focus:border-[#D4A853]"
                      />
                      <button
                        type="submit"
                        disabled={isJoiningOrCreating}
                        className="px-4 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] disabled:opacity-60 border border-white/15 text-[#F4F1EA] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        加入房間
                      </button>
                    </form>
                  </div>
                </div>

                {/* Live Open Waiting Rooms Discovery */}
                <div className="pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="text-xs font-bold text-[#CBD5E1] flex items-center gap-2">
                      <span>等待對手的公開房間</span>
                      <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-white/10 text-[#F5C563]">
                        {openRooms.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      重新整理
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="rounded-lg bg-[#0B0E14]/70 border border-white/5 px-3.5 py-2.5 text-xs text-[#64748B]">
                      目前尚無等待中的房間——由一台裝置點擊「建立新房間」後，另一台裝置即可在此畫面一鍵加入！
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {openRooms.map((item) => {
                        const c0 = CHARACTERS[item.leftCharIds[0]];
                        const c1 = CHARACTERS[item.leftCharIds[1]];
                        const roomDiff = item.difficulty ?? 'normal';
                        const difficultyMismatch = roomDiff !== difficulty;
                        return (
                          <div
                            key={item.roomCode}
                            className={`flex items-center justify-between gap-3 rounded-lg bg-[#0D1118]/90 border px-3 py-2.5 transition-colors ${
                              difficultyMismatch
                                ? 'border-white/5 opacity-60'
                                : 'border-white/10 hover:border-[#D4A853]/50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="flex -space-x-2 shrink-0">
                                <img
                                  src={c0.portraitUrl}
                                  alt={c0.name}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-8 rounded-full object-cover object-top border border-[#D4A853]/60 bg-[#0B0E14]"
                                />
                                {item.format === '2v2' && (
                                  <img
                                    src={c1.portraitUrl}
                                    alt={c1.name}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 rounded-full object-cover object-top border border-white/30 bg-[#0B0E14]"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono-num text-sm font-black tracking-wider text-[#F5C563]">
                                    {item.roomCode}
                                  </span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#D4A853]/15 text-[#F5C563]">
                                    {item.format}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                      roomDiff === 'simple'
                                        ? 'bg-[#0284C7]/25 text-[#BAE6FD]'
                                        : 'bg-[#D4A853]/20 text-[#FDE68A]'
                                    }`}
                                  >
                                    {roomDiff === 'simple' ? '簡單' : '一般'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#94A3B8] truncate">
                                  房主：{item.format === '2v2' ? `${c0.name}＋${c1.name}` : c0.name}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isJoiningOrCreating || difficultyMismatch}
                              onClick={() => onJoinRoom(item.roomCode)}
                              title={
                                difficultyMismatch
                                  ? '不同難度的玩家無法連線對戰，請回主畫面切換難度'
                                  : undefined
                              }
                              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                difficultyMismatch
                                  ? 'bg-white/10 text-[#94A3B8] cursor-not-allowed'
                                  : 'bg-[#C83E37] hover:bg-[#D94A43] disabled:opacity-60 text-white cursor-pointer'
                              }`}
                            >
                              {difficultyMismatch ? '難度不符' : '一鍵加入'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <div>
                      <div className="text-[11px] text-[#94A3B8]">目前連線房號</div>
                      <div className="font-mono-num text-2xl font-black tracking-widest text-[#F5C563]">
                        {onlineRoom.roomCode}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyInvite('code')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/10 border border-white/15 text-xs text-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedType === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-[#34D399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                      )}
                      {copiedType === 'code' ? '已複製房號' : '複製房號'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyInvite('link')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] hover:bg-[#334155] border border-[#D4A853]/40 text-xs font-medium text-[#F5C563] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedType === 'link' ? (
                        <Check className="w-3.5 h-3.5 text-[#34D399]" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      {copiedType === 'link' ? '已複製邀請連結！' : '複製邀請連結'}
                    </button>

                    {qrDataUrl && (
                      <button
                        type="button"
                        onClick={() => setShowQrModal(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/10 border border-[#D4A853]/40 text-xs font-medium text-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#F5C563]" />
                        QR Code 掃碼加入
                      </button>
                    )}

                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={handleNativeShare}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/10 border border-white/15 text-xs font-medium text-[#CBD5E1] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        分享給手機
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-xs font-mono-num text-[#CBD5E1]">
                      左方：{onlineRoom.leftConnected ? '已連線' : '離線'}{' '}
                      {onlineRoom.leftReady ? '(已就緒)' : '(選角中)'}
                      <span className="mx-2 text-[#475569]">|</span>
                      右方：{onlineRoom.rightConnected ? '已連線' : '等待加入'}{' '}
                      {onlineRoom.rightConnected
                        ? onlineRoom.rightReady
                          ? '(已就緒)'
                          : '(選角中)'
                        : ''}
                    </div>

                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-[#FCA5A5] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      離開房間
                    </button>
                  </div>
                </div>

                {manualCopyUrl && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg bg-[#0B0E14] border border-[#D4A853]/40 px-3 py-2 text-xs">
                    <span className="text-[#F5C563] whitespace-nowrap">請手動複製下方邀請內容：</span>
                    <input
                      type="text"
                      readOnly
                      value={manualCopyUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 bg-transparent text-[#F4F1EA] font-mono-num text-xs focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {onlineNotice && !onlineError && (
              <div className="text-xs font-medium text-[#BAE6FD] bg-[#0C4A6E]/40 border border-[#38BDF8]/40 rounded-lg px-3 py-2">
                {onlineNotice}
              </div>
            )}

            {onlineError && (
              <div className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#EF4444]/40 rounded-lg px-3 py-2">
                {onlineError}
              </div>
            )}
          </section>
        )}

        {/* 2v2 Alternating Draft OR 1v1 Direct Columns */}
        {is2v2 ? (
          render2v2DraftWorkspace()
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 phone-landscape:grid-cols-2 gap-5 phone-landscape:gap-2.5 items-stretch">
            {renderRosterColumn(
              'left',
              isOnline ? '左方小隊 · 房主方' : '左方小隊 · 玩家 1',
              effectiveLeftIds,
              onSelectLeft
            )}
            {renderRosterColumn(
              'right',
              isOnline
                ? '右方小隊 · 挑戰方'
                : matchMode === 'AI'
                  ? '右方小隊 · 電腦 AI'
                  : '右方小隊 · 玩家 2',
              effectiveRightIds,
              onSelectRight
            )}
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="flex flex-col sm:flex-row phone-landscape:flex-row items-center justify-between gap-4 phone-landscape:gap-2 rounded-xl bg-[#131822]/90 border border-white/10 px-5 phone-landscape:px-3.5 py-4 phone-landscape:py-2">
          <div className="flex flex-wrap items-center gap-4 phone-landscape:gap-2.5 text-xs text-[#CBD5E1]">
            <span>
              對戰陣容（{battleFormat}）：
              {is2v2 ? (
                <>
                  <strong className="text-[#F4F1EA]">
                    {draft?.leftPicks[0] ? CHARACTERS[draft.leftPicks[0]].name : '待選'} ＋{' '}
                    {draft?.leftPicks[1] ? CHARACTERS[draft.leftPicks[1]].name : '待選'}
                  </strong>{' '}
                  vs{' '}
                  <strong className="text-[#F4F1EA]">
                    {draft?.rightPicks[0] ? CHARACTERS[draft.rightPicks[0]].name : '待選'} ＋{' '}
                    {draft?.rightPicks[1] ? CHARACTERS[draft.rightPicks[1]].name : '待選'}
                  </strong>
                </>
              ) : (
                <>
                  <strong className="text-[#F4F1EA]">{leftTeam[0].name}</strong> vs{' '}
                  <strong className="text-[#F4F1EA]">{rightTeam[0].name}</strong>
                </>
              )}
            </span>

            <span aria-hidden="true" className="text-[#475569]">·</span>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={turnTimerEnabled}
                onChange={(e) => onToggleTurnTimer(e.target.checked)}
                className="accent-[#C83E37] w-4 h-4 rounded cursor-pointer"
              />
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#F5C563]" aria-hidden="true" />
                套用每輪 15 秒計時
              </span>
            </label>

          </div>

          {!isOnline ? (
            <button
              type="button"
              disabled={!isDraftComplete}
              onClick={onStartBattle}
              className={`w-full sm:w-auto phone-landscape:w-auto px-8 phone-landscape:px-5 py-3 phone-landscape:py-2 rounded-lg font-display font-bold text-base phone-landscape:text-sm tracking-wide shadow-lg transition-all whitespace-nowrap shrink-0 ${
                isDraftComplete
                  ? 'bg-[#C83E37] hover:bg-[#D94A43] active:scale-[0.99] text-white cursor-pointer'
                  : 'bg-white/10 text-[#64748B] cursor-not-allowed'
              }`}
            >
              {is2v2
                ? isDraftComplete
                  ? '進入 2v2 決鬥場'
                  : `輪流選角進行中 (${draft?.step ?? 0}/4)`
                : '進入 1v1 決鬥場'}
            </button>
          ) : onlineRoom && yourSide ? (
            <button
              type="button"
              disabled={is2v2 && !isDraftComplete}
              onClick={() => onSetReady(!myReady)}
              className={`w-full sm:w-auto px-8 py-3 rounded-lg font-display font-bold text-base tracking-wide shadow-lg transition-all whitespace-nowrap shrink-0 ${
                is2v2 && !isDraftComplete
                  ? 'bg-white/10 text-[#64748B] cursor-not-allowed'
                  : myReady
                    ? 'bg-[#059669] hover:bg-[#10B981] text-white cursor-pointer'
                    : 'bg-[#C83E37] hover:bg-[#D94A43] text-white cursor-pointer'
              }`}
            >
              {is2v2 && !isDraftComplete
                ? onlineBothConnected
                  ? `請先完成輪流選角 (${draft?.step ?? 0}/4)`
                  : '等待對手加入以開始輪流選角'
                : myReady
                  ? onlineRoom.leftConnected && onlineRoom.rightConnected
                    ? '已準備！等待對手確認…（點擊取消）'
                    : '已準備！等待另一台裝置加入…'
                  : '確認陣容 · 準備就緒'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateRoom}
              className="w-full sm:w-auto px-8 py-3 rounded-lg bg-[#C83E37] hover:bg-[#D94A43] text-white font-display font-bold text-base tracking-wide shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              先建立房間開始連線
            </button>
          )}
        </div>
          </>
        )}
      </main>

      {/* Deck Inspector Modal */}
      {inspectChar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 phone-landscape:p-2"
          onClick={() => setInspectChar(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] phone-landscape:max-h-[94dvh] flex flex-col rounded-xl bg-[#141923] border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 phone-landscape:px-4 py-4 phone-landscape:py-2.5 border-b border-white/10 shrink-0">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA]">
                    {inspectChar.name} · {inspectChar.title}
                  </h3>
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                      CLASS_BADGE_STYLE[inspectChar.characterClass]
                    }`}
                  >
                    {inspectChar.characterClass}
                  </span>
                  {inspectChar.id === 'lushadela' && (
                    <span className="text-xs font-mono-num text-[#BAE6FD] font-normal">
                      （最大手牌數 5 張）
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  被動「{inspectChar.passiveName}」：{inspectChar.passiveDescription}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectChar(null)}
                className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="關閉牌組視窗"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 phone-landscape:p-3.5 overflow-y-auto arena-scroll space-y-5 phone-landscape:space-y-3">
              <div>
                {(inspectChar.id === 'akatsuki' ||
                  inspectChar.id === 'endarat' ||
                  inspectChar.id === 'vivian_anastasia') && (
                  <h4 className="font-display font-bold text-sm text-[#F5C563] mb-2.5">
                    {inspectChar.id === 'akatsuki'
                      ? '初始牌組 · 「心合」流派'
                      : inspectChar.id === 'endarat'
                        ? '初始牌組 · 「騎士」形態'
                        : '初始牌組 · 「Vivian（秩序）」形態（450 命 / 45 攻 / 33 速）'}
                  </h4>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {inspectChar.deckSpec.map((card) => {
                    const colorBadge =
                      card.colorTheme === 'sky'
                        ? { border: 'border-[#38BDF8]/50', dot: 'bg-[#38BDF8]', label: '天藍色' }
                        : card.colorTheme === 'teal'
                          ? { border: 'border-[#2DD4BF]/50', dot: 'bg-[#2DD4BF]', label: '青綠色' }
                          : card.colorTheme === 'yellow'
                            ? { border: 'border-[#FACC15]/50', dot: 'bg-[#FACC15]', label: '黃色' }
                            : card.colorTheme === 'purple'
                              ? { border: 'border-[#C084FC]/50', dot: 'bg-[#C084FC]', label: '紫色' }
                              : card.colorTheme === 'red'
                                ? { border: 'border-[#F87171]/50', dot: 'bg-[#F87171]', label: '紅色' }
                                : null;
                    return (
                      <div
                        key={card.id}
                        className={`rounded-lg bg-[#0D1118] border p-3.5 flex flex-col gap-1.5 ${
                          colorBadge ? colorBadge.border : 'border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-display font-bold text-base text-[#F4F1EA]">
                            {card.capacitorSymbol && (
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded text-[11px] font-black font-mono-num bg-[#0284C7] text-white border border-[#7DD3FC] shrink-0">
                                {card.capacitorSymbol}
                              </span>
                            )}
                            {colorBadge && (
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorBadge.dot}`}
                                title={colorBadge.label}
                              />
                            )}
                            {card.name}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                            × {card.count} 張
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#CBD5E1]">{card.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {inspectChar.id === 'akatsuki' && (
                <div className="pt-3 border-t border-white/10">
                  <h4 className="font-display font-bold text-sm text-[#FCA5A5] mb-2.5">
                    解放牌組 · 「鋒刃」流派（使用「鋒刃解放」後切換）
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {getEffectiveAkatsukiEdgeDeck(activeDifficulty).map((card) => (
                      <div
                        key={card.id}
                        className="rounded-lg bg-[#0D1118] border border-[#C83E37]/30 p-3.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-base text-[#F4F1EA]">
                            {card.name}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                            × {card.count} 張
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#CBD5E1]">{card.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {inspectChar.id === 'endarat' && (
                <div className="pt-3 border-t border-white/10">
                  <h4 className="font-display font-bold text-sm text-[#FB7185] mb-2.5">
                    覺醒牌組 · 「地獄」形態（700 命 / 120 攻 / 16 速）
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {getEffectiveEndaratHellDeck(activeDifficulty).map((card) => (
                      <div
                        key={card.id}
                        className="rounded-lg bg-[#0D1118] border border-[#E11D48]/30 p-3.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-base text-[#F4F1EA]">
                            {card.name}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                            × {card.count} 張
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#CBD5E1]">{card.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {inspectChar.id === 'vivian_anastasia' && (
                <div className="pt-3 border-t border-white/10">
                  <h4 className="font-display font-bold text-sm text-[#CBD5E1] mb-2.5">
                    渾沌牌組 · 「Anastasia（渾沌）」形態（450 命 / 55 攻 / 33 速 · 僅於反世界出牌）
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {getEffectiveAnastasiaChaosDeck(activeDifficulty).map((card) => (
                      <div
                        key={card.id}
                        className="rounded-lg bg-[#0D1118] border border-zinc-400/35 p-3.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-base text-[#F4F1EA]">
                            {card.name}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                            × {card.count} 張
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#CBD5E1]">{card.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {inspectChar.id === 'celesa' && (
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <h4 className="font-display font-bold text-sm text-[#F59E0B]">
                    軍團召喚物與專屬牌組（場上最多 3 隻 · 手牌上限 4 張 · 下回合啟動）
                  </h4>
                  {Object.values(CELESA_SUMMON_META).map((summon) => (
                    <div
                      key={summon.kind}
                      className="rounded-lg bg-[#0D1118] border border-[#F59E0B]/30 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={summon.portraitUrl}
                          alt={summon.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded object-cover border border-white/15 bg-[#080B10] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-display font-bold text-sm text-[#F4F1EA]">
                              {summon.name}
                            </span>
                            <span className="font-mono-num text-[11px] text-[#F5C563]">
                              {summon.durationLabel}
                            </span>
                          </div>
                          <div className="font-mono-num text-[11px] text-[#94A3B8]">
                            繼承：{summon.hpRatioLabel} · {summon.atkRatioLabel} · {summon.speedRatioLabel}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {summon.deck.map((sc) => (
                          <div
                            key={sc.id}
                            className="rounded bg-[#131926] border border-white/10 p-2.5 flex flex-col gap-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-xs text-[#F4F1EA]">
                                {sc.name}
                              </span>
                              <span className="font-mono-num text-[11px] font-bold text-[#F5C563] whitespace-nowrap">
                                × {sc.count} 張
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-[#CBD5E1]">
                              {sc.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {inspectChar.id === 'daioshuke' && (
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <h4 className="font-display font-bold text-sm text-[#38BDF8]">
                    機械授軀 · 電容空位符號效果表（由左往右填滿 3 格觸發）
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DAI_CAPACITOR_COMBOS.map((combo) => (
                      <div
                        key={combo.code}
                        className="rounded-lg bg-[#0D1118] border border-[#38BDF8]/30 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-mono-num text-sm font-black tracking-widest text-[#7DD3FC]">
                          {combo.displayCode}
                        </span>
                        <span className="text-xs text-[#E2E8F0] text-right">{combo.effect}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 phone-landscape:p-2"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-xl max-h-[88dvh] phone-landscape:max-h-[94dvh] flex flex-col rounded-xl bg-[#141923] border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 phone-landscape:px-4 py-4 phone-landscape:py-2.5 border-b border-white/10 shrink-0">
              <h3 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA]">遊戲規則說明</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="關閉規則視窗"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 phone-landscape:p-3.5 space-y-3 phone-landscape:space-y-2 text-sm phone-landscape:text-xs leading-relaxed text-[#CBD5E1] overflow-y-auto arena-scroll">
              <p>
                <strong className="text-[#F4F1EA]">1. 跨裝置即時連線：</strong>
                選擇「跨裝置連線對戰」並建立房間，分享 6 碼房號或邀請連結給另一台手機或電腦；雙方可隨時於大廳切換 1v1 單挑或 2v2 雙打，準備就緒後同步開打，對手手牌全程保密。
              </p>
              <p>
                <strong className="text-[#F4F1EA]">2. 1v1 單挑與 2v2 自由鎖定／前鋒副將陣位：</strong>
                2v2 採「隨機先手、雙方輪流禁重選角」。戰鬥中可自由選擇敵方「前鋒」或「副將」作為出牌目標；當我方「前鋒」存活時，敵方對「副將」造成的傷害將由「前鋒」分擔 65%，副將僅承受剩餘 35%。羅恩賽斯特「襲」可使接下來 2 次對副將的攻擊傷害 +20%；輪到我方任意角色行動時，皆可消耗 1 次出牌機會交換我方前鋒與副將位置。
              </p>
              <p>
                <strong className="text-[#F4F1EA]">3. 速度排序、計時秒、護甲／異常與流星雨：</strong>
                回合開始依速度排定順位，速度達目標 1.5 / 2 / 3 倍可連出 2 / 3 / 4 張牌。開戰前可選擇是否套用「計時秒」（預設開啟，每位角色每次出牌輪次限時 15 秒，若時間結束仍未出牌將隨機丟棄 1 張手牌）。任意角色棄牌後速度提升 2 點（持續至下次出牌，不可疊加）。每點「護甲」提供 0.7% 傷害減免；「潮濕」失手機率上限為 60%。第 31 回合起氣候將永久轉為「流星雨」，每回合對全體造成遞增的無視護甲真實傷害。
              </p>
              <p>
                <strong className="text-[#F4F1EA]">4. 勝負條件：</strong>
                當敵方場上所有角色皆戰敗時，存活方獲得勝利。
              </p>
            </div>
          </div>
        </div>
      )}
      {/* QR Code Invite Modal */}
      {showQrModal && onlineRoom && qrDataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-2 backdrop-blur-sm"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm max-h-[92dvh] phone-landscape:max-h-[94dvh] overflow-y-auto arena-scroll rounded-xl bg-[#141923] border border-[#D4A853]/60 p-6 phone-landscape:p-3.5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 phone-landscape:mb-2">
              <h3 className="font-display text-lg phone-landscape:text-base font-bold text-[#F4F1EA]">
                掃描 QR Code 加入對戰
              </h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="關閉 QR Code 視窗"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="inline-block rounded-xl bg-[#F4F1EA] p-3 phone-landscape:p-2 shadow-inner">
              <img
                src={qrDataUrl}
                alt={`房間 ${onlineRoom.roomCode} QR Code`}
                className="w-52 h-52 phone-landscape:w-36 phone-landscape:h-36 block"
              />
            </div>
            <div className="mt-3 phone-landscape:mt-2 font-mono-num text-xl phone-landscape:text-base font-black tracking-widest text-[#F5C563]">
              {onlineRoom.roomCode}
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              使用另一台手機或平板的相機掃描上方條碼，即可直接進入房間！
            </p>
          </div>
        </div>
      )}
      <ClimateCompendiumModal
        isOpen={showClimateCompendium}
        onClose={() => setShowClimateCompendium(false)}
      />
      <CharacterGalleryModal
        isOpen={showGallery}
        onClose={() => setShowGallery(false)}
        initialCharId={galleryCharId}
        initialDifficulty={activeDifficulty}
      />

      {/* Played Before? Prompt Modal (after selecting who to play with) */}
      {pendingModePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-2 backdrop-blur-sm"
          onClick={() => setPendingModePrompt(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="played-before-title"
            className="w-full max-w-md max-h-[92dvh] phone-landscape:max-h-[94dvh] overflow-y-auto arena-scroll rounded-xl bg-[#141923] border border-[#D4A853]/55 p-6 phone-landscape:p-4 shadow-2xl space-y-5 phone-landscape:space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#D4A853]">
                  已選擇 · {getMatchModeLabel(pendingModePrompt)}
                </div>
                <h3
                  id="played-before-title"
                  className="font-display text-2xl font-bold text-[#F4F1EA]"
                >
                  是否遊玩過？
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingModePrompt(null)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="取消選擇"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              若您是初次接觸《刃鳴決鬥》，我們準備了約 1 分鐘的互動式新手教學，帶您快速掌握速度順位、出牌反制與 2v2 陣型站位。
              {profile.tutorialCompleted && (
                <span className="block mt-1.5 text-xs text-[#94A3B8]">
                  （您先前已完成過新手教學，仍可選擇重新溫習）
                </span>
              )}
            </p>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const chosen = pendingModePrompt;
                  setPendingModePrompt(null);
                  onChangeMatchMode(chosen);
                  setTutorialGoToStep2(true);
                  setShowTutorial(true);
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-lg bg-[#D4A853] hover:bg-[#E5BA64] text-[#0B0E14] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>尚未遊玩過，進入新手教學</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = pendingModePrompt;
                  setPendingModePrompt(null);
                  onChangeMatchMode(chosen);
                  setLobbyStep(2);
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-lg bg-white/8 hover:bg-white/14 border border-white/15 text-[#F4F1EA] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Swords className="w-4 h-4 text-[#F5C563]" aria-hidden="true" />
                <span>已經遊玩過，直接開始</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Beginner Tutorial Modal */}
      <BeginnerTutorialModal
        isOpen={showTutorial}
        modeLabel={tutorialGoToStep2 ? getMatchModeLabel(matchMode) : undefined}
        onComplete={() => {
          const { newlyUnlocked } = recordTutorialCompleted();
          if (newlyUnlocked.length > 0) {
            setUnlockedToast(newlyUnlocked);
          }
          setShowTutorial(false);
          if (tutorialGoToStep2) {
            setTutorialGoToStep2(false);
            setLobbyStep(2);
          }
        }}
        onSkip={() => {
          setShowTutorial(false);
          if (tutorialGoToStep2) {
            setTutorialGoToStep2(false);
            setLobbyStep(2);
          }
        }}
      />

      {/* Full Achievements Modal */}
      <AchievementModal
        isOpen={showAchievements}
        onClose={() => setShowAchievements(false)}
        profile={profile}
      />

      {/* Achievement Unlocked Toast */}
      <AchievementToast
        achievements={unlockedToast}
        onDismiss={() => setUnlockedToast([])}
      />

      {/* Non-blocking Floating Character Info Window */}
      <AnimatePresence>
        {lobbyStep === 3 &&
          floatingSelection &&
          !inspectChar &&
          (() => {
            const floatingChar = getEffectiveCharacterDefinition(
              floatingSelection.charId,
              activeDifficulty
            );
            const { bonuses, stanceNote } = getCharacterCombatBonuses(
              floatingSelection.charId,
              activeDifficulty
            );
            const totalDeckCount = floatingChar.deckSpec.reduce((sum, c) => sum + c.count, 0);

            return (
              <motion.aside
                key={floatingChar.id}
                role="region"
                aria-label={`${floatingChar.name} 戰鬥數值加成與專屬技能視窗`}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
                animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:right-5 sm:bottom-5 z-40 sm:w-[420px] max-w-[440px] sm:max-w-[calc(100vw-2.5rem)] mx-auto sm:mx-0 max-h-[min(72dvh,610px)] phone-landscape:max-h-[82dvh] flex flex-col rounded-xl bg-[#121824]/95 backdrop-blur-md border border-[#D4A853]/50 border-t-2 border-t-[#D4A853] shadow-[0_20px_50px_rgba(0,0,0,0.68)] overflow-hidden"
              >
                {/* Floating Header */}
                <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-white/10 bg-[#0D121B]/85 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-12 rounded-md overflow-hidden border border-white/15 bg-[#0B0E14] shrink-0">
                      <img
                        src={floatingChar.portraitUrl}
                        alt={`${floatingChar.name} 立繪`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#F5C563] truncate">
                        {floatingSelection.contextLabel} ·{' '}
                        {activeDifficulty === 'simple' ? '簡單模式' : '一般模式'}
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                        <h3 className="font-display text-base font-bold text-[#F4F1EA] truncate">
                          {floatingChar.name}
                        </h3>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
                            CLASS_BADGE_STYLE[floatingChar.characterClass]
                          }`}
                        >
                          {floatingChar.characterClass}
                        </span>
                        <span className="text-xs text-[#94A3B8] truncate">
                          {floatingChar.title}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsFloatingCollapsed((prev) => !prev)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F4F1EA] hover:bg-white/10 transition-colors cursor-pointer"
                      aria-label={isFloatingCollapsed ? '展開角色詳細視窗' : '收合角色詳細視窗'}
                      title={isFloatingCollapsed ? '展開' : '收合'}
                    >
                      {isFloatingCollapsed ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFloatingSelection(null)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      aria-label="關閉角色浮動視窗"
                      title="關閉 (Esc)"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Floating Scrollable Body */}
                {!isFloatingCollapsed && (
                  <>
                    <div className="p-3.5 overflow-y-auto arena-scroll space-y-3.5">
                      {/* Combat Stats & Bonuses */}
                      <section className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#F5C563]">
                            <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                            戰鬥數值與屬性加成
                          </h4>
                          <span className="text-[11px] text-[#94A3B8] font-mono-num tabular-nums">
                            1.5× / 2× / 3× 速 → 連出 2 / 3 / 4 張
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#0B0F17] border border-white/10 p-2 text-center font-mono-num tabular-nums">
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">
                              {floatingChar.id === 'nitona'
                                ? '日光能量'
                                : floatingChar.id === 'vivian_anastasia'
                                  ? '雙子生命'
                                  : '生命'}
                            </div>
                            <div className="text-sm font-bold text-[#F4F1EA]">
                              {floatingChar.id === 'nitona'
                                ? `${floatingChar.maxHp}%`
                                : floatingChar.id === 'vivian_anastasia'
                                  ? '450+450'
                                  : floatingChar.maxHp}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">攻擊</div>
                            <div className="text-sm font-bold text-[#FCA5A5]">
                              {floatingChar.id === 'vivian_anastasia'
                                ? '45 / 55'
                                : floatingChar.baseAtk}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">速度</div>
                            <div className="text-sm font-bold text-[#FDE68A]">
                              {floatingChar.baseSpeed === -999
                                ? '反擊'
                                : floatingChar.baseSpeed}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">護甲</div>
                            <div className="text-sm font-bold text-[#93C5FD]">
                              {floatingChar.baseArmor > 0
                                ? `${floatingChar.baseArmor} (-${(floatingChar.baseArmor * 0.7).toFixed(1)}%)`
                                : '0'}
                            </div>
                          </div>
                        </div>

                        <ul className="space-y-1.5 rounded-lg bg-[#0B0F17]/80 border border-white/10 p-2.5">
                          {bonuses.map((bonus, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs leading-relaxed text-[#E2E8F0]"
                            >
                              <span
                                aria-hidden="true"
                                className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#F5C563] shrink-0"
                              />
                              <span>{bonus}</span>
                            </li>
                          ))}
                        </ul>
                      </section>

                      {/* Exclusive Skills & Passive */}
                      <section className="space-y-2 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#6EE7B7]">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            專屬技能介紹
                          </h4>
                          <span className="text-[11px] text-[#94A3B8]">
                            {floatingChar.selectIntro} · {floatingChar.roleTag ?? floatingChar.epithet}
                          </span>
                        </div>

                        <div className="rounded-lg bg-[#0B0F17]/90 border border-[#D4A853]/30 p-2.5 space-y-1">
                          <div className="text-xs font-bold text-[#F5C563]">
                            核心被動 · {floatingChar.passiveName}
                          </div>
                          <p className="text-xs leading-relaxed text-[#CBD5E1]">
                            {floatingChar.shortPassive ?? floatingChar.passiveDescription}
                          </p>
                          {floatingChar.keyMechanic && (
                            <div className="text-[11px] text-[#94A3B8]">
                              主打特色：{floatingChar.keyMechanic}
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          {floatingChar.deckSpec.map((card) => {
                            const catMeta = CARD_CATEGORY_META[card.category];
                            return (
                              <div
                                key={card.id}
                                className="rounded-lg bg-[#0B0F17]/75 border border-white/10 px-2.5 py-2 space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className={`text-[10px] font-bold shrink-0 ${catMeta.colorClass}`}
                                    >
                                      {catMeta.label}
                                    </span>
                                    <span aria-hidden="true" className="text-[#475569]">·</span>
                                    {card.capacitorSymbol && (
                                      <span className="inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-black font-mono-num bg-[#0284C7] text-white border border-[#7DD3FC] shrink-0">
                                        {card.capacitorSymbol}
                                      </span>
                                    )}
                                    <span className="font-display font-bold text-sm text-[#F4F1EA] truncate">
                                      {card.name}
                                    </span>
                                  </div>
                                  <span className="font-mono-num tabular-nums text-[11px] font-bold text-[#F5C563] whitespace-nowrap shrink-0">
                                    ×{card.count} 張
                                  </span>
                                </div>
                                <p className="text-xs leading-snug text-[#CBD5E1]">
                                  {card.summary}
                                </p>
                              </div>
                            );
                          })}
                        </div>

                        {stanceNote && (
                          <div className="rounded-lg bg-[#172033]/80 border border-[#38BDF8]/30 px-2.5 py-2 text-[11px] leading-relaxed text-[#BAE6FD]">
                            {stanceNote}
                          </div>
                        )}
                      </section>
                    </div>

                    {/* Floating Footer */}
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t border-white/10 bg-[#0D121B]/90 shrink-0">
                      <span className="text-xs text-[#94A3B8] font-mono-num tabular-nums">
                        專屬牌庫 共 {totalDeckCount} 張
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectChar(floatingChar)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] border border-[#D4A853]/45 text-xs font-medium text-[#F5C563] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        查看完整圖鑑與全牌組
                      </button>
                    </div>
                  </>
                )}
              </motion.aside>
            );
          })()}
      </AnimatePresence>
    </div>
  );
};
